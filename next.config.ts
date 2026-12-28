import type { NextConfig } from 'next';

/**
 * SECURITY HEADERS.
 *
 * These live here and NOT in netlify.toml, and that distinction is the whole
 * point. Netlify applies `[[headers]]` to responses it serves from the CDN as
 * static files. Every HTML document on this site is produced by the Next server
 * handler instead, and that response never passes through the toml rules — so
 * the first version of this shipped a CSP that was present on every .js chunk
 * and absent on every page, which is exactly backwards. A CSP on a script file
 * constrains nothing; the document is the only place it does any work.
 *
 * Verified on the deployed site, not assumed: fetch the document and read the
 * headers back.
 */
const SECURITY_HEADERS = [
  {
    // connect-src is the one that earns its keep: it pins every outbound
    // request to this origin and nothing else, so a compromised dependency
    // trying to exfiltrate somewhere is refused by the browser.
    //
    // It used to name a Supabase project as well, for the visitor-trace
    // section. That section is gone and so is the origin — the site now makes
    // no cross-origin requests at all, in any section, which is the strongest
    // form this header can take.
    //
    // 'unsafe-inline' in script-src is a recorded trade-off, not an oversight.
    // Next's App Router inlines its own bootstrap and flight payload, and
    // removing it needs nonce plumbing through middleware. The injection
    // surface it would protect is not reachable here: nothing on this site
    // renders user-authored HTML. style-src needs it because GSAP writes inline
    // styles every frame, which is the entire animation layer.
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      // 'unsafe-eval' IS ADDED IN DEVELOPMENT ONLY, and it is not optional
      // there. Next's React Refresh runtime evaluates its hot-update payloads
      // as strings, so a CSP without it throws EvalError before the app
      // bootstraps — the page loads, the preloader paints, and then nothing
      // ever advances because the module that would drive it never ran. That
      // is exactly what happened here, and it looks like a hung scene rather
      // than a policy error until you read the console.
      //
      // Production never evaluates strings, so the shipped policy stays strict.
      // Keyed off NODE_ENV at build time, so the relaxed form cannot survive
      // into a production build.
      process.env.NODE_ENV === 'development'
        ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
        : "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      // The websocket is the dev server's hot-reload channel. Same-origin ws:
      // is not reliably covered by 'self' across browsers, so it is named
      // explicitly — and only in development, where it exists.
      process.env.NODE_ENV === 'development'
        ? "connect-src 'self' ws: wss:"
        : "connect-src 'self'",
      "worker-src 'self' blob:",
      "child-src 'self' blob:",
      "media-src 'self'",
      "manifest-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      'upgrade-insecure-requests',
    ].join('; '),
  },
  // frame-ancestors above is the modern control; this is the legacy header for
  // browsers that predate it. Both say the same thing.
  { key: 'X-Frame-Options', value: 'DENY' },
  // Stop the browser second-guessing a declared Content-Type.
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Full URL to this origin only; cross-origin gets the bare origin, which
  // keeps interior route paths out of third-party referrer logs.
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Nothing here uses a sensor, a camera or a payment API. Denying them
  // outright means a future dependency cannot quietly start asking. Autoplay is
  // open to this site only: the BORÉAL loop is a muted video.
  {
    key: 'Permissions-Policy',
    value:
      'accelerometer=(), autoplay=(self), camera=(), display-capture=(), encrypted-media=(), fullscreen=(self), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), midi=(), payment=(), usb=(), xr-spatial-tracking=()',
  },
  // Two years, subdomains included. Netlify terminates TLS for this domain, so
  // there is no plaintext path worth preserving.
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  // Nothing on this site is meant to be embedded by another origin — not the
  // screenshots, not the CV — so a browser on someone else's page is refused
  // them. Link-preview crawlers fetch server-side and are unaffected.
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  // Its own agent cluster: the page does not share a process-level heap with
  // other same-site documents it never talks to.
  { key: 'Origin-Agent-Cluster', value: '?1' },
  // Legacy Flash/PDF cross-domain policy files: there are none, so say so.
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // No `X-Powered-By: Next.js` — it tells a scanner which framework's
  // advisories to try before it has looked at anything else.
  poweredByHeader: false,
  transpilePackages: ['three'],

  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }];
  },

  // GLSL is authored as real .glsl files in /src/shaders and imported as strings.
  // webpack path uses the built-in asset/source (no loader dependency).
  webpack(config) {
    config.module.rules.push({
      test: /\.(glsl|vert|frag)$/,
      type: 'asset/source',
    });
    return config;
  },

  // Turbopack path (next dev --turbopack) uses raw-loader for the same files.
  turbopack: {
    rules: {
      '*.glsl': { loaders: ['raw-loader'], as: '*.js' },
      '*.vert': { loaders: ['raw-loader'], as: '*.js' },
      '*.frag': { loaders: ['raw-loader'], as: '*.js' },
    },
  },

  images: {
    formats: ['image/webp'],
  },
};

export default nextConfig;
