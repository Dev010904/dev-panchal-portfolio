import { NextResponse } from 'next/server';

import { primaryLink, projects } from '@/data/projects';
import type { LiveCheck, LivePush, LiveReport, LiveState } from '@/lib/live';

/**
 * GET /api/live — is the work on this page actually up, right now?
 *
 * Calls the primary address of every project marked live, times the answer and
 * says what it found. The list comes from data/projects.ts and from nowhere
 * else: nothing in the request is read, so this cannot be pointed at any other
 * address.
 *
 * Two caches keep it cheap for the sites being called. The CDN serves one
 * answer for a minute, and each running instance keeps its last report for the
 * same minute, which also covers a caller who dodges the CDN by adding junk to
 * the address.
 */

export const dynamic = 'force-dynamic';
export const maxDuration = 15;

const FRESH_MS = 60_000;
const TIMEOUT_MS = 7_000;
const GITHUB_USER = 'Dev010904';

/** Streamlit's own codes for a hosted dashboard. */
const STREAMLIT = { running: 5, asleep: 12 } as const;

const call = (url: string, init?: RequestInit) =>
  fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS), ...init });

async function check(id: string, href: string): Promise<LiveCheck> {
  // A dashboard nobody has opened for a while is put to sleep by its host, and
  // a sleeping one still answers 200 with a "wake it up" page. Calling that UP
  // would send a visitor to a button, so its status is asked for by name.
  const streamlit = new URL(href).hostname.endsWith('.streamlit.app');
  const target = streamlit ? new URL('/api/v2/app/status', href).href : href;

  const t0 = performance.now();
  try {
    const res = await call(target);
    const ms = Math.round(performance.now() - t0);
    let state: LiveState = res.ok ? 'up' : 'silent';
    if (streamlit && res.ok) {
      const { status } = (await res.json()) as { status?: number };
      if (status === STREAMLIT.asleep) state = 'asleep';
      else if (status !== STREAMLIT.running) state = 'silent';
    } else {
      // Only the answer matters, not the page.
      await res.body?.cancel();
    }
    return { id, state, ms: state === 'silent' ? null : ms };
  } catch {
    return { id, state: 'silent', ms: null };
  }
}

/** The last push to a public repository. GitHub's public feed, no key. */
async function lastPush(): Promise<LivePush | null> {
  try {
    const res = await call(
      `https://api.github.com/users/${GITHUB_USER}/repos?type=owner&sort=pushed&per_page=5`,
      // Slower than the rest on purpose: GitHub allows 60 of these an hour.
      { cache: 'force-cache', next: { revalidate: 900 }, headers: { 'User-Agent': 'portfolio' } },
    );
    if (!res.ok) return null;
    const repos = (await res.json()) as { name: string; pushed_at: string; private?: boolean }[];
    const latest = repos.find((r) => !r.private);
    return latest ? { repo: latest.name, at: Date.parse(latest.pushed_at) } : null;
  } catch {
    return null;
  }
}

let last: LiveReport | null = null;
let running: Promise<LiveReport> | null = null;

async function report(): Promise<LiveReport> {
  if (last && Date.now() - last.at < FRESH_MS) return last;
  // Visitors who arrive together share one round of calls.
  running ??= (async () => {
    const targets = projects
      .filter((p) => p.status === 'live' && p.id !== 'portfolio')
      .flatMap((p) => {
        const link = primaryLink(p);
        return link ? [{ id: p.id, href: link.href }] : [];
      });
    const [checks, push] = await Promise.all([
      Promise.all(targets.map((t) => check(t.id, t.href))),
      lastPush(),
    ]);
    last = { at: Date.now(), from: process.env.VERCEL_REGION ?? 'local', checks, push };
    return last;
  })().finally(() => {
    running = null;
  });
  return running;
}

export async function GET() {
  return NextResponse.json(await report(), {
    headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=120' },
  });
}
