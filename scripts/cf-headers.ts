/**
 * cf-headers.ts - write apps/web/dist/_headers from vercel.json's "headers", so the
 * static files Cloudflare serves carry the same headers (the Content-Security-Policy
 * included). Run after `npm run web:build`; `npm run deploy:cf` does both.
 */
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const vj = JSON.parse(await readFile(join(ROOT, "vercel.json"), "utf8")) as {
  headers: { source: string; headers: { key: string; value: string }[] }[];
};

/** vercel.json's regex sources, as Cloudflare _headers paths. */
function paths(source: string): string[] {
  if (source === "/(.*)") return ["/*"];
  const alt = /^\/\(([^()]+)\)$/.exec(source);
  if (alt) return alt[1]!.split("|").map((p) => "/" + p.replace(/\\\./g, "."));
  throw new Error(`cf-headers: no _headers form for ${source}`);
}

let out = "";
for (const rule of vj.headers)
  for (const p of paths(rule.source)) out += `${p}\n${rule.headers.map((h) => `  ${h.key}: ${h.value}`).join("\n")}\n`;
await writeFile(join(ROOT, "apps", "web", "dist", "_headers"), out);
console.log("wrote apps/web/dist/_headers");
