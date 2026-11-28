const ts = require("typescript");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const mobileRoot = path.resolve(__dirname, "..");
const outDir = path.join(mobileRoot, ".test-dist");
fs.rmSync(outDir, { recursive: true, force: true });

const filesToCompile = [
  "src/utils/format.ts",
  "src/utils/validation.ts",
  "__tests__/mobile-core.test.ts",
];

for (const rel of filesToCompile) {
  const srcPath = path.join(mobileRoot, rel);
  const targetPath = path.join(outDir, rel.replace(/\.tsx?$/, ".js"));
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const raw = fs.readFileSync(srcPath, "utf8");
  const out = ts.transpileModule(raw, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
      skipLibCheck: true,
    },
  });
  fs.writeFileSync(targetPath, out.outputText, "utf8");
}

const testJs = path.join(outDir, "__tests__/mobile-core.test.js");
const res = spawnSync(process.execPath, ["--test", testJs], { stdio: "inherit" });
process.exit(res.status ?? 1);
