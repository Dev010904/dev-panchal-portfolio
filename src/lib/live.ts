'use client';

import { useEffect, useState } from 'react';
import { create } from 'zustand';

/**
 * LIVE — what /api/live found, shared by everything that prints it: the chip in
 * the hero, the status line under each project, and the board on the sheet.
 *
 * The wording is the whole feature. It is only worth having if it is true, so
 * there is no "up" until something has answered, a sleeping dashboard is called
 * asleep, and when the check itself fails the page says nothing at all rather
 * than guessing.
 */

export type LiveState = 'up' | 'asleep' | 'silent';

export interface LiveCheck {
  id: string;
  state: LiveState;
  /** Time to the first byte of the answer; null when there was none. */
  ms: number | null;
}

export interface LivePush {
  repo: string;
  at: number;
}

export interface LiveReport {
  at: number;
  /** The data centre that made the calls, e.g. 'iad1', or 'local'. */
  from: string;
  checks: LiveCheck[];
  push: LivePush | null;
}

const EVERY_MS = 60_000;

const useLiveStore = create<{ report: LiveReport | null }>(() => ({ report: null }));

let users = 0;
let timer: ReturnType<typeof setInterval> | null = null;

async function refresh() {
  if (document.hidden) return;
  try {
    const res = await fetch('/api/live');
    if (res.ok) useLiveStore.setState({ report: (await res.json()) as LiveReport });
  } catch {
    // Offline, or the check failed. The last true answer stays, with its age.
  }
}

/** The latest report, refreshed once a minute while anything is showing it. */
export function useLive(enabled = true): LiveReport | null {
  useEffect(() => {
    if (!enabled) return;
    if (users++ === 0) {
      void refresh();
      timer = setInterval(refresh, EVERY_MS);
    }
    return () => {
      if (--users === 0 && timer) {
        clearInterval(timer);
        timer = null;
      }
    };
  }, [enabled]);
  return useLiveStore((s) => s.report);
}

/** A clock for "checked 14 s ago". Null until mounted, so nothing mismatches. */
export function useNow(everyMs = 1000): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

/** '14 S AGO', '3 MIN AGO', '2 H AGO', '5 DAYS AGO' */
export function ago(at: number, now: number): string {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 90) return `${s} S AGO`;
  if (s < 5400) return `${Math.round(s / 60)} MIN AGO`;
  if (s < 129_600) return `${Math.round(s / 3600)} H AGO`;
  return `${Math.round(s / 86_400)} DAYS AGO`;
}

/** What a state is called on the page. */
export function stateLine(c: LiveCheck): string {
  if (c.state === 'up') return c.ms === null ? 'LIVE' : `LIVE · ${c.ms} MS`;
  if (c.state === 'asleep') return 'ASLEEP · ONE CLICK WAKES IT';
  return 'NO ANSWER JUST NOW';
}
