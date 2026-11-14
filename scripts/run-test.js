const ts = require('typescript');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const testFile = process.argv[2];
if (!testFile) {
  console.error("Usage: node scripts/run-test.js <path-to-test-file>");
  process.exit(1);
}

const outDir = path.resolve('.test-dist');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

function compileFile(srcPath) {
  const rel = path.relative(path.resolve('.'), srcPath);
  const targetPath = path.join(outDir, rel.replace(/\.tsx?$/, '.js'));
  const targetDir = path.dirname(targetPath);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const code = fs.readFileSync(srcPath, 'utf8');
  
  // Transform imports of @/ to relative paths
  const transformedCode = code.replace(/from\s+["']@\/([^"']+)["']/g, (m, p1) => {
    const fullTarget = path.resolve('src', p1);
    let relToTarget = path.relative(path.dirname(srcPath), fullTarget).replace(/\\/g, '/');
    if (!relToTarget.startsWith('.')) relToTarget = './' + relToTarget;
    return `from "${relToTarget}"`;
  }).replace(/require\(["']@\/([^"']+)["']\)/g, (m, p1) => {
    const fullTarget = path.resolve('src', p1);
    let relToTarget = path.relative(path.dirname(srcPath), fullTarget).replace(/\\/g, '/');
    if (!relToTarget.startsWith('.')) relToTarget = './' + relToTarget;
    return `require("${relToTarget}")`;
  });

  const output = ts.transpileModule(transformedCode, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
      skipLibCheck: true,
      allowJs: true,
    },
  });

  fs.writeFileSync(targetPath, output.outputText, 'utf8');
  return targetPath;
}

function compileDir(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      compileDir(full);
    } else if (e.isFile() && (e.name.endsWith('.ts') || e.name.endsWith('.tsx'))) {
      compileFile(full);
    }
  }
}

function compileLibRoot() {
  const entries = fs.readdirSync(path.resolve('src/lib'), { withFileTypes: true });
  for (const e of entries) {
    if (e.isFile() && (e.name.endsWith('.ts') || e.name.endsWith('.tsx'))) {
      compileFile(path.join(path.resolve('src/lib'), e.name));
    }
  }
}

// Transpile entire src/lib recursively to ensure all dependencies resolve
compileDir(path.resolve('src/lib'));

const testRel = path.relative(path.resolve('.'), path.resolve(testFile));
const testJs = path.join(outDir, testRel.replace(/\.tsx?$/, '.js'));

console.log(`Executing: ${testJs}`);
const result = spawnSync(process.execPath, ['--test', testJs], {
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'test' },
});

process.exit(result.status || 0);
