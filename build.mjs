// Copies the static site into dist/ and bundles the sign-in script
// (which depends on @netlify/identity) into a single browser file.
import { build } from "esbuild";
import { cp, mkdir, rm } from "node:fs/promises";

const outdir = "dist";

await rm(outdir, { recursive: true, force: true });
await mkdir(outdir, { recursive: true });

for (const file of ["index.html", "style.css", "script.js"]) {
    await cp(file, `${outdir}/${file}`);
}

await build({
    entryPoints: ["src/auth.js"],
    bundle: true,
    minify: true,
    format: "esm",
    target: "es2020",
    outfile: `${outdir}/auth.js`
});

console.log("Site built into dist/");
