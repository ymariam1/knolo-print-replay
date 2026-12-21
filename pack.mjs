import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('.', import.meta.url));
export const bin = (tool, name) => join(root, 'node_modules', '@knolo', tool, 'bin', name + '.mjs');
export const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
export const save = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n');

export async function isolated(task) {
  const home = mkdtempSync(join(tmpdir(), 'press replay-'));
  const env = { HOME: home, USERPROFILE: home, PATH: process.env.PATH };
  if (process.platform === 'win32') env.SystemRoot = process.env.SystemRoot;
  const run = (exe, args) => execFileSync(process.execPath, [exe, ...args], {
    timeout: 30000, cwd: home, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  });
  const cli = (...args) => run(bin('cli', 'knolo'), args);
  try {
    await task({ home, env, run, cli });
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

export function build({ home, run, cli }) {
  const config = join(home, 'box.json');
  const out = join(home, 'export');
  const managed = join(home, 'empty');
  mkdirSync(managed);
  mkdirSync(out);
  const box = (...args) => run(bin('box', 'knolo-box'), [...args, '--config', config]);
  box('init', '--skills', join(root, 'runbook'), '--managed-skills', managed, '--agent', 'publisher');
  box('build');
  box('export', '--out', out, '--license', 'Apache-2.0');
  const image = join(out, 'skills.v5');
  cli('verify', image);
  const { sha256, stateRoot } = read(join(home, '.knolo', 'box', 'pins.json')).scopes.skills;
  assert.match(sha256, /^[a-f0-9]{64}$/);
  assert.match(stateRoot, /^sha256-[a-f0-9]{64}$/);
  return { image, pin: { sha256, stateRoot }, policy: join(home, '.knolo', 'box', 'policy.json') };
}
