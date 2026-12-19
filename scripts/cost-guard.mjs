import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// Fail a pull request if a visit would need a server, or if images would be
// optimized on demand. The site is a static export.
const root = process.cwd();
const errors = [];

const SKIP_DIRS = new Set([
  ".git",
  ".next",
  "node_modules",
  "out",
  "coverage",
  "playwright-report",
  "test-results",
  "blob-report",
]);

const SOURCE_EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
const MIDDLEWARE_NAMES = ["middleware", "proxy"];
const MIDDLEWARE_EXTS = [".ts", ".tsx", ".js", ".jsx", ".mjs"];

for (const dir of ["", "src", "app"]) {
  for (const name of MIDDLEWARE_NAMES) {
    for (const ext of MIDDLEWARE_EXTS) {
      const file = join(root, dir, `${name}${ext}`);
      if (existsSync(file)) {
        errors.push(`${relative(root, file) || file} runs on every visit. Remove it.`);
      }
    }
  }
}

function walk(dir, files) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    const info = statSync(full);
    if (info.isDirectory()) walk(full, files);
    else files.push(full);
  }
}

const files = [];
walk(root, files);

const forceDynamic = /(?:export\s+)?(?:const|let|var)\s+dynamic\s*=\s*['"]force-dynamic['"]|dynamic\s*:\s*['"]force-dynamic['"]/;
const nextImageImport = /from\s+['"]next\/image['"]|require\(\s*['"]next\/image['"]\s*\)/;
const imageFiles = [];

for (const file of files) {
  const ext = file.slice(file.lastIndexOf("."));
  if (!SOURCE_EXT.has(ext)) continue;
  const text = readFileSync(file, "utf8");
  const shown = relative(root, file);
  if (forceDynamic.test(text)) {
    errors.push(`${shown} sets force-dynamic, which renders on demand.`);
  }
  if (nextImageImport.test(text)) imageFiles.push(shown);
}

const configFile = ["next.config.ts", "next.config.mjs", "next.config.js"].find((file) =>
  existsSync(join(root, file)),
);
let imagesUnoptimized = false;
if (!configFile) {
  errors.push("Missing next.config. The site must keep images.unoptimized.");
} else {
  const config = readFileSync(join(root, configFile), "utf8");
  imagesUnoptimized = /unoptimized\s*:\s*true/.test(config);
  if (!imagesUnoptimized) {
    errors.push(`${configFile} must set images.unoptimized to true.`);
  }
  if (/unoptimized\s*:\s*false/.test(config)) {
    errors.push(`${configFile} turns image optimization back on.`);
  }
}

if (!imagesUnoptimized) {
  for (const file of imageFiles) {
    errors.push(`${file} imports next/image without images.unoptimized.`);
  }
}

if (errors.length > 0) {
  console.error("Cost guard failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log("Cost guard passed. No middleware or proxy, no force-dynamic, images stay unoptimized.");
