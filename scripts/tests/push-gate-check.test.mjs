import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkPush, runPreReceive } from '../lib/push-gate-check.mjs';

function makeRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-push-gate-'));
  const git = (args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  git(['init', '-q']);
  git(['config', 'user.email', 'gate-test@example.com']);
  git(['config', 'user.name', 'gate-test']);
  return { dir, git };
}

function write(dir, rel, content) {
  const p = path.join(dir, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content, 'utf8');
}

async function cleanup(dir) {
  for (let i = 0; i < 30; i++) {
    try { fs.rmSync(dir, { recursive: true, force: true }); return; } catch (e) {
      if (i === 29) throw e;
      await new Promise((r) => setTimeout(r, 50));
    }
  }
}

function commitFiles(repo, files, msg) {
  for (const [rel, content] of Object.entries(files)) {
    if (content == null) fs.rmSync(path.join(repo.dir, rel), { force: true });
    else write(repo.dir, rel, content);
  }
  repo.git(['add', '-A']);
  repo.git(['commit', '-q', '-m', msg]);
  return repo.git(['rev-parse', 'HEAD']);
}

test('移除仍被别处导入的导出 → 接收端直接拦截', async () => {
  const repo = makeRepo();
  try {
    const base = commitFiles(repo, {
      'apps/web/src/a.ts': 'export function foo() { return 1; }\nexport const keep = 1;\n',
      'apps/web/src/use.ts': "import { foo } from './a';\nexport const v = foo();\n",
    }, 'base');
    const bad = commitFiles(repo, {
      'apps/web/src/a.ts': 'export const keep = 1;\n',
    }, 'remove exported foo');
    const r = await checkPush({ cwd: repo.dir, oldrev: base, newrev: bad, ref: 'refs/heads/main' });
    assert.equal(r.ok, false);
    assert.match(r.errors.join('\n'), /foo/);
    assert.match(r.errors.join('\n'), /use\.ts/);
  } finally {
    await cleanup(repo.dir);
  }
});

test('语法错误与不存在的本地模块 → 拦截；正常改动 → 放行', async () => {
  const repo = makeRepo();
  try {
    const base = commitFiles(repo, { 'apps/web/src/a.ts': 'export const a = 1;\n' }, 'base');
    const syntaxBad = commitFiles(repo, { 'apps/web/src/a.ts': 'export const a = ;\n' }, 'syntax');
    const r1 = await checkPush({ cwd: repo.dir, oldrev: base, newrev: syntaxBad, ref: 'refs/heads/main' });
    assert.equal(r1.ok, false);

    const missingMod = commitFiles(repo, {
      'apps/web/src/a.ts': "import { x } from './missing';\nexport const a = x;\n",
    }, 'missing module');
    const r2 = await checkPush({ cwd: repo.dir, oldrev: syntaxBad, newrev: missingMod, ref: 'refs/heads/main' });
    assert.equal(r2.ok, false);
    assert.match(r2.errors.join('\n'), /missing/);

    const good = commitFiles(repo, {
      'apps/web/src/a.ts': "import { b } from './b';\nexport const a = b + 1;\n",
      'apps/web/src/b.ts': 'export const b = 2;\n',
    }, 'good');
    const r3 = await checkPush({ cwd: repo.dir, oldrev: missingMod, newrev: good, ref: 'refs/heads/main' });
    assert.equal(r3.ok, true, r3.errors.join('\n'));

    const docOnly = commitFiles(repo, { 'docs/note.md': '# hi\n' }, 'docs');
    const r4 = await checkPush({ cwd: repo.dir, oldrev: good, newrev: docOnly, ref: 'refs/heads/main' });
    assert.equal(r4.ok, true);
  } finally {
    await cleanup(repo.dir);
  }
});

test('拒绝非快进更新与删除 main；非 main 分支不做代码门', async () => {
  const repo = makeRepo();
  try {
    const a = commitFiles(repo, { 'apps/web/src/a.ts': 'export const a = 1;\n' }, 'a');
    const b = commitFiles(repo, { 'apps/web/src/a.ts': 'export const a = 2;\n' }, 'b');
    const r = await checkPush({ cwd: repo.dir, oldrev: b, newrev: a, ref: 'refs/heads/main' });
    assert.equal(r.ok, false);
    assert.match(r.errors.join('\n'), /非快进|强推/);
    const del = await checkPush({ cwd: repo.dir, oldrev: b, newrev: '0'.repeat(40), ref: 'refs/heads/main' });
    assert.equal(del.ok, false);
    const other = await checkPush({ cwd: repo.dir, oldrev: a, newrev: b, ref: 'refs/heads/feature' });
    assert.equal(other.ok, true);
  } finally {
    await cleanup(repo.dir);
  }
});

test('runPreReceive 在转发前拦截；通过时按顺序转发一次', async () => {
  const repo = makeRepo();
  try {
    const base = commitFiles(repo, {
      'apps/web/src/a.ts': 'export const foo = 1;\n',
      'apps/web/src/use.ts': "import { foo } from './a';\nexport const v = foo;\n",
    }, 'base');
    const bad = commitFiles(repo, { 'apps/web/src/a.ts': 'export const bar = 1;\n' }, 'bad');
    const oldrev = base;
    const inputBad = `${oldrev} ${bad} refs/heads/main\n`;
    let forwarded = 0;
    const rBad = await runPreReceive({
      cwd: repo.dir, env: process.env, input: inputBad,
      onForward: () => { forwarded++; return { ok: true }; },
    });
    assert.equal(rBad.ok, false);
    assert.equal(forwarded, 0);

    const good = commitFiles(repo, { 'apps/web/src/a.ts': 'export const foo = 2;\n' }, 'good');
    const rGood = await runPreReceive({
      cwd: repo.dir, env: process.env, input: `${bad} ${good} refs/heads/main\n`,
      onForward: () => { forwarded++; return { ok: true }; },
    });
    assert.equal(rGood.ok, true, rGood.errors.join('\n'));
    assert.equal(forwarded, 1);
  } finally {
    await cleanup(repo.dir);
  }
});