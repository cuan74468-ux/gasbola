'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync, execFileSync } = require('node:child_process');
const { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');

test('syntax check covers tracked JS, GS, CJS and MJS and fails on invalid syntax', () => {
  const root = mkdtempSync(join(tmpdir(), 'gasbola-syntax-'));
  try {
    execFileSync('git', ['init', '-q'], { cwd: root });
    mkdirSync(join(root, 'scripts'));
    const checker = join(root, 'scripts', 'check-syntax.cjs');
    copyFileSync(join(__dirname, '..', 'scripts', 'check-syntax.cjs'), checker);
    const fixtures = {
      'with space.js': 'const x = 1;\n',
      'Backend.gs': 'function doGet() { return 1; }\n',
      'test.cjs': 'module.exports = 1;\n',
      'module.mjs': 'export const x = 1;\n',
    };
    for (const [name, source] of Object.entries(fixtures)) writeFileSync(join(root, name), source);
    execFileSync('git', ['add', '--', '.'], { cwd: root });
    writeFileSync(join(root, 'untracked.js'), 'const = ;\n');
    const run = () => spawnSync(process.execPath, [checker], { cwd: root, encoding: 'utf8' });
    const good = run();
    assert.equal(good.status, 0, good.stderr);
    assert.match(good.stdout, /Jumlah file yang diperiksa: 5\. Gagal: 0\./);
    for (const [name, source] of Object.entries(fixtures)) {
      writeFileSync(join(root, name), 'const = ;\n');
      const bad = run();
      assert.equal(bad.status, 1, bad.stdout + bad.stderr);
      assert.ok(bad.stderr.includes('Gagal memeriksa ' + name));
      assert.match(bad.stdout, /Jumlah file yang diperiksa: 5\. Gagal: 1\./);
      writeFileSync(join(root, name), source);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
