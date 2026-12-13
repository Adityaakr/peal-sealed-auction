/**
 * Cloudflare Worker for the hosted site: serves apps/web/dist (static assets)
 * and does what vercel.json's rewrites and headers do, read from vercel.json
 * itself so the two hosts cannot drift. Only the /rest/... and /rpc routes
 * vercel.json names reach this code (see run_worker_first in wrangler.jsonc);
 * every other path is a static asset whose headers come from the _headers file
 * scripts/cf-headers.ts writes. It holds no keys and forwards nowhere else.
 */
import vercel from "../vercel.json";

/** Vercel's ":name" and ":name*" path patterns, as a regex with named groups. */
function pattern(source) {
  const re = source
    .replace(/[.]/g, "\\.")
    .replace(/:(\w+)\*/g, "(?<$1>.*)")
    .replace(/:(\w+)/g, "(?<$1>[^/]+)");
  return new RegExp(`^${re}$`);
}

const rewrites = vercel.rewrites.map((r) => ({ re: pattern(r.source), destination: r.destination }));
const headerRules = vercel.headers.map((h) => ({ re: new RegExp(`^${h.source}$`), headers: h.headers }));

function withHeaders(res, pathname) {
  const out = new Response(res.body, res);
  for (const h of headerRules) if (h.re.test(pathname)) for (const { key, value } of h.headers) out.headers.set(key, value);
  return out;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    for (const r of rewrites) {
      const m = r.re.exec(url.pathname);
      if (!m) continue;
      let dest = r.destination;
      for (const [k, v] of Object.entries(m.groups ?? {})) dest = dest.replace(`:${k}*`, v).replace(`:${k}`, v);
      if (dest.startsWith("/")) break; // a page of this site: the assets binding serves it
      const hasBody = request.method !== "GET" && request.method !== "HEAD";
      try {
        const up = await fetch(dest + url.search, {
          method: request.method,
          headers: { "content-type": request.headers.get("content-type") ?? "application/json" },
          body: hasBody ? request.body : undefined,
        });
        const res = new Response(up.body, {
          status: up.status,
          headers: { "content-type": up.headers.get("content-type") ?? "application/json" },
        });
        return withHeaders(res, url.pathname);
      } catch (e) {
        return withHeaders(new Response(String(e), { status: 502 }), url.pathname);
      }
    }
    return withHeaders(await env.ASSETS.fetch(request), url.pathname);
  },
};
