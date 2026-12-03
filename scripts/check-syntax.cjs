'use strict';

const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');

const root = resolve(__dirname, '..');
const files = execFileSync('git', [
  'ls-files', '--cached', '--deduplicate', '-z', '--', '*.js', '*.gs', '*.cjs', '*.mjs',
], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);

if (files.length === 0) {
  throw new Error('Jumlah file yang diperiksa: 0. Periksa daftar file Git.');
}

let failures = 0;
for (const file of files) {
  const path = resolve(root, file);
  const appsScript = file.endsWith('.gs');

  try {
    execFileSync(process.execPath, appsScript ? ['--check'] : ['--check', path], {
      cwd: root,
      input: appsScript ? readFileSync(path) : undefined,
      stdio: ['pipe', 'inherit', 'inherit'],
    });
  } catch (error) {
    failures++;
    console.error(`Gagal memeriksa ${file}: ${error.message}`);
  }
}

console.log(`Jumlah file yang diperiksa: ${files.length}. Gagal: ${failures}.`);
if (failures > 0) process.exitCode = 1;
