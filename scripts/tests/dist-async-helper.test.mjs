// 2026-12-20 回归锁:deploy/win/ihui-dist-async.mjs(此前缺失导致部署每轮同步重建 44s)
// 1) stamp 命中且主仓 dist 在位 ⇒ 镜像复用,不调 pnpm
// 2) stamp 不命中 ⇒ 调 pnpm --filter <pkg> run build 并在净面 dist 落 stamp
// 3) 构建失败 ⇒ 非 0 退出(调用方拒绝交换)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const helper = path.resolve(here, '..', '..', 'deploy', 'win', 'ihui-dist-async.mjs');
const STAMP = '.ihui-dist-stamp';

function makeFixture({ mainStamp = 'v1:hit', fakeExit = 0 } = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-distasync-'));
  const root = path.join(base, 'root');
  const wt = path.join(base, 'wt');
  const mainDist = path.join(root, 'packages', 'a', 'dist');
  fs.mkdirSync(mainDist, { recursive: true });
  fs.mkdirSync(path.join(wt, 'packages', 'a'), { recursive: true });
  fs.writeFileSync(path.join(mainDist, 'index.js'), 'main-dist');
  if (mainStamp !== null) fs.writeFileSync(path.join(mainDist, STAMP), mainStamp);
  const fakeJs = path.join(base, 'fake-pnpm.mjs');
  fs.writeFileSync(fakeJs, `
    import fs from 'node:fs'; import path from 'node:path';
    const args = process.argv.slice(2);
    const i = args.indexOf('--filter');
    const pkg = args[i + 1];
    fs.writeFileSync(path.join(process.env.FAKE_WT, 'called.txt'), [pkg, ...args].join(' '));
    if (${fakeExit} !== 0) { console.error('fake build boom'); process.exit(${fakeExit}); }
    const rel = pkg === '@ihui/t1' ? 'packages/a' : null;
    const d = path.join(process.env.FAKE_WT, rel, 'dist');
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, 'index.js'), 'rebuilt-dist');
  `);
  const fakeCmd = path.join(base, 'fake-pnpm.cmd');
  fs.writeFileSync(fakeCmd, `@echo off\r\n"${process.execPath}" "${fakeJs}" %*\r\n`);
  const logFile = path.join(base, 'async.log');
  const cfgFile = path.join(base, 'cfg.json');
  fs.writeFileSync(cfgFile, JSON.stringify({
    root, wt, pnpm: fakeCmd, outLog: logFile,
    packages: [{ pkg: '@ihui/t1', rel: 'packages/a', stamp: 'v1:want' }],
  }));
  const run = () => spawnSync(process.execPath, [helper, '--config', `"${cfgFile}"`], {
    cwd: wt, encoding: 'utf8', env: { ...process.env, FAKE_WT: wt },
  });
  return { base, root, wt, run, logFile };
}

test('stamp 命中 ⇒ 镜像复用主仓 dist,不调用 pnpm', () => {
  const fx = makeFixture({ mainStamp: 'v1:want' });
  try {
    const r = fx.run();
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(fs.existsSync(path.join(fx.wt, 'called.txt')), false, '不应触发 pnpm 重建');
    assert.equal(fs.readFileSync(path.join(fx.wt, 'packages', 'a', 'dist', 'index.js'), 'utf8'), 'main-dist');
    assert.equal(fs.readFileSync(path.join(fx.wt, 'packages', 'a', 'dist', STAMP), 'utf8').trim(), 'v1:want');
  } finally { fs.rmSync(fx.base, { recursive: true, force: true }); }
});

test('stamp 不命中 ⇒ 重建并落 stamp', () => {
  const fx = makeFixture({ mainStamp: 'v1:old' });
  try {
    const r = fx.run();
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(fs.readFileSync(path.join(fx.wt, 'called.txt'), 'utf8'), /^@ihui\/t1 --filter @ihui\/t1 run build$/);
    assert.equal(fs.readFileSync(path.join(fx.wt, 'packages', 'a', 'dist', 'index.js'), 'utf8'), 'rebuilt-dist');
    assert.equal(fs.readFileSync(path.join(fx.wt, 'packages', 'a', 'dist', STAMP), 'utf8'), 'v1:want');
  } finally { fs.rmSync(fx.base, { recursive: true, force: true }); }
});

test('构建失败 ⇒ 非 0 退出', () => {
  const fx = makeFixture({ mainStamp: null, fakeExit: 3 });
  try {
    const r = fx.run();
    assert.notEqual(r.status, 0);
    assert.equal(fs.existsSync(path.join(fx.wt, 'packages', 'a', 'dist', STAMP)), false);
  } finally { fs.rmSync(fx.base, { recursive: true, force: true }); }
});