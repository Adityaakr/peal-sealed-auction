# Deploying the site

Live: <https://peal-sealed-auction.08quant.workers.dev> (Cloudflare Workers, free plan; the Worker is `peal-sealed-auction`).

Redeploy from a clean checkout, logged in with `npx wrangler login`:

```sh
npm ci
npm run deploy:cf
```

`deploy:cf` runs `npm run web:build`, writes `apps/web/dist/_headers` from `vercel.json` (`scripts/cf-headers.ts`), then `wrangler deploy` with `wrangler.jsonc`.

How it is served:
- Static files in `apps/web/dist` are served by Workers static assets; `/judge` serves `judge.html`, and `/page.html` redirects to `/page` with the query kept.
- Only `/rest/*`, `/rpc` and `/rpc/*` run the Worker (`cloudflare/worker.js`). It forwards exactly the rewrites in `vercel.json` to the public testnet REST and CometBFT RPC; any other `/rest` path is a 404. It holds no keys.
- Headers (the Content-Security-Policy included) come from `vercel.json` on both static files and proxied responses.

Environment variables: none. The build reads only the optional `QORE_REST_URL`, `QORE_EVM_RPC_URL` and `QORE_COMET_RPC_URL` for the local dev server; the hosted build uses the public testnet defaults.

Vercel: the old site (`peal-sealed-auction.vercel.app`) is off; `vercel.json` sets `"git": { "deploymentEnabled": false }` so pushes no longer build there. `vercel.json` stays as the source of the rewrites and headers, and for `npm run web:preview`.
