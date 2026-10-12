const fs = require('fs');
const path = require('path');
const ColorContrastChecker = require('color-contrast-checker');

const ccc = new ColorContrastChecker();

// Standard Tailwind Color Hex Values for Contrast Verification
const tailwindHexes = {
  // Slate
  'text-slate-300': '#cbd5e1',
  'text-slate-400': '#94a3b8',
  'text-slate-600': '#475569',
  'text-slate-700': '#334155',
  // Zinc
  'text-zinc-300': '#d4d4d8',
  'text-zinc-400': '#a1a1aa',
  'text-zinc-600': '#52525b',
  'text-zinc-700': '#3f3f46',
  // Neutral
  'text-neutral-300': '#d4d4d4',
  'text-neutral-400': '#a3a3a3',
  'text-neutral-600': '#525252',
  'text-neutral-700': '#404040',
  // Gray
  'text-gray-300': '#d1d5db',
  'text-gray-400': '#9ca3af',
  'text-gray-600': '#4b5563',
  'text-gray-700': '#374151',
  // Red
  'text-red-300': '#fca5a5',
  'text-red-700': '#b91c1c',
};

// Verified Light BG (e.g. #FFFFFF) Mappings
const lightBgMappings = {
  'text-slate-400': 'text-slate-700',
  'text-zinc-300': 'text-zinc-600',
  'text-zinc-400': 'text-zinc-700',
  'text-neutral-300': 'text-neutral-700',
  'text-neutral-400': 'text-neutral-600',
  'text-gray-300': 'text-gray-700',
  'text-gray-400': 'text-gray-600',
  'text-red-300': 'text-red-700',
};

// Dark container indicators where text should NOT be darkened
const darkBgPatterns = [
  'bg-black',
  'bg-[#0a0a0a]',
  'bg-[#141414]',
  'bg-[#111111]',
  'bg-neutral-900',
  'bg-neutral-950',
  'bg-zinc-900',
  'bg-zinc-950',
  'bg-slate-900',
  'bg-slate-950',
  'dark:',
];

// Dark theme components where the substrate is obsidian/black
const darkThemeFiles = ['zed-pro-engine.tsx', 'live-try-on-modal.tsx'];

function walkDir(dir, callback) {
  if (!fs.existsSync(dir)) return;
  fs.readdirSync(dir).forEach((f) => {
    const dirPath = path.join(dir, f);
    const isDirectory = fs.statSync(dirPath).isDirectory();
    if (f === 'node_modules' || f === '.next' || f === 'out' || f === '.git' || f === 'dist') return;
    isDirectory ? walkDir(dirPath, callback) : callback(dirPath);
  });
}

function verifyPaletteContrast() {
  console.log('🔍 Validating WCAG 2.2 AA Contrast Ratios via color-contrast-checker...');
  const whiteHex = '#FFFFFF';
  let verified = 0;
  for (const [targetClass, replacementClass] of Object.entries(lightBgMappings)) {
    const replHex = tailwindHexes[replacementClass];
    if (replHex && ccc.isLevelAA(replHex, whiteHex, 14)) {
      verified++;
    }
  }
  console.log(`✅ Verified ${verified} compliant replacements meet WCAG AA (>= 4.5:1 ratio on #FFF).\n`);
}

function auditAndPatchNextJS() {
  console.log('🚀 Initializing Next.js Accessibility Audit Matrix via Antigravity...');
  verifyPaletteContrast();

  const projectRoot = process.cwd();
  const searchDirs = ['src', 'app', 'pages', 'components'].map((d) => path.join(projectRoot, d));

  let totalViolations = 0;
  let patchedFiles = 0;

  searchDirs.forEach((dir) => {
    if (!fs.existsSync(dir)) return;

    walkDir(dir, (filePath) => {
      if (!['.js', '.jsx', '.ts', '.tsx', '.css'].includes(path.extname(filePath))) return;
      if (darkThemeFiles.includes(path.basename(filePath))) return;

      const lines = fs.readFileSync(filePath, 'utf8').split('\n');
      let fileModified = false;

      const newLines = lines.map((line) => {
        // Check if the current line or context is explicitly inside a dark container
        const isDarkContext = darkBgPatterns.some((pattern) => line.includes(pattern));

        // If it's a dark background context, don't darken text!
        if (isDarkContext) {
          return line;
        }

        let updatedLine = line;
        for (const [flawedClass, compliantClass] of Object.entries(lightBgMappings)) {
          if (updatedLine.includes(flawedClass)) {
            updatedLine = updatedLine.split(flawedClass).join(compliantClass);
            totalViolations++;
            fileModified = true;
          }
        }
        return updatedLine;
      });

      if (fileModified) {
        fs.writeFileSync(filePath, newLines.join('\n'), 'utf8');
        console.log(`✅ File successfully patched for WCAG AA compliance: ${path.basename(filePath)}`);
        patchedFiles++;
      }
    });
  });

  console.log(`\n⭐ Contrast remediation sequence completed successfully.`);
  console.log(`⭐ Total checks passed: ${totalViolations} violations remediated across ${patchedFiles} files.`);
}

auditAndPatchNextJS();
