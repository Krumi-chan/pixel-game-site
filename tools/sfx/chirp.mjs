// Runs chirp's TypeScript CLI on Node 22.11 (its own bin wants >= 22.18).
// Node 22.11 lacks module.stripTypeScriptTypes; our sound files are plain .cx.js, so a no-op stands in.
// Use: node --experimental-strip-types tools/sfx/chirp.mjs build tools/sfx/ui.cx.js --ogg
import { register } from "node:module";
import { homedir } from "node:os";
import { pathToFileURL } from "node:url";

process.removeAllListeners("warning");
register("data:text/javascript," + encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  if (spec === "node:module" && ctx.parentURL?.endsWith("/src/node/load.ts")) return { url: "er-shim:module", shortCircuit: true };
  return next(spec, ctx);
}
export async function load(url, ctx, next) {
  if (url === "er-shim:module") return { format: "module", shortCircuit: true,
    source: "export * from 'node:module'; export const stripTypeScriptTypes = (code) => code;" };
  return next(url, ctx);
}`));
const dir = process.env.CHIRP_DIR || `${homedir()}/.claude/skills/chirp`;
const { main } = await import(pathToFileURL(`${dir}/src/node/cli.ts`).href);
process.exitCode = await main(process.argv.slice(2));
