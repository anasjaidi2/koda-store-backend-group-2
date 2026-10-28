// Syntax-check every project JavaScript file, not only app.js and index.js.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const exclude = new Set(['node_modules', '.git', 'coverage', 'dist', 'build']);
const files = [];

function scan(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (exclude.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) scan(fullPath);
    else if (entry.isFile() && entry.name.endsWith('.js')) files.push(fullPath);
  }
}

scan(root);
files.sort();
let failures = 0;
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  if (result.status !== 0) {
    failures++;
    console.error('Syntax failed:', path.relative(root, file));
  }
}
console.log(`Checked ${files.length} JavaScript files; failures: ${failures}`);
if (failures) process.exitCode = 1;
