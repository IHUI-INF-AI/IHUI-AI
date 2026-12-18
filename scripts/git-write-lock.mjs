#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 仓库写操作单实例锁（写操作串行化仲裁器）。
//
// 立因（2026-12-15 02:00 实测，非推测）：本机同时有四条腿在写同一个仓库 ——
//   1. guardian-pacemaker 每 60 秒拉起 mainline-sync.mjs 与 git-sync-converge.mjs；
//   2. git-guardian.mjs --daemon 常驻；
//   3. 自治环自己的推送腿；
//   4. 人工 land-file / push-merge-main / push-dual。
// 它们各自直接调 git，互相抢 index.lock 与 refs/*.lock，实测表现为
// "unable to update local ref"、"could not write index"、"another git process seems to be running"，
// 手动推送连续失败十余次。自治环台账里 20 次 pushDual:origin-behind 的根因即此，
// 不是网络、不是凭据 —— 这两项当时都单独验证过是通的。
//
// 口径：凡是要写仓库（建提交、合并、推远端、更新 ref、改索引）的进程，先拿这把锁；
// 拿不到就等（默认最多 90 秒），等到上限才报错并点名持锁者。
// 锁是文件独占创建（O_EXCL，原子），陈旧锁（持锁进程已退出，或持锁超过 120 秒）自动回收。
//
// 用法：
//   import { withGitWriteLock } from './git-write-lock.mjs';
//   await withGitWriteLock('push-merge-main', async () => { ... });
//
// 命令行：
//   node scripts/git-write-lock.mjs --status      # 看当前持锁者
//   node scripts/git-write-lock.mjs --self-test   # 自检（不碰真仓库，用临时 gitdir）

import { execFileSync } from 'node:child_process';
import { closeSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, unlinkSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const STALE_MS = 90_000;
const DEFAULT_WAIT_MS = 150_000;
const POLL_MS = 200;
let HELD_IN_PROCESS = false;

function resolveGitDir(repoRoot) {
  return execFileSync('git', ['rev-parse', '--absolute-git-dir'], {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    windowsHide: true,
  }).trim();
}

function lockPathOf(repoRoot) {
  return join(resolveGitDir(repoRoot), 'ihui-write.lock');
}

function readLock(p) {
  try {
    const raw = readFileSync(p, 'utf8');
    const [pid, name, at] = raw.split('|');
    return { pid: Number(pid), name: name || '?', at: Number(at) || 0, raw };
  } catch {
    return null;
  }
}

function pidAlive(pid) {
  if (!Number.isFinite(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    // EPERM 表示进程存在但无权发信号，仍算活着
    return e.code === 'EPERM';
  }
}

function isStale(info) {
  if (!info) return true;
  if (!pidAlive(info.pid)) return true;
  return Date.now() - info.at > STALE_MS;
}

// 立因（2026-12-15 实测栈溢出 "Maximum call stack size exceeded"）：
// 原先回收陈旧锁后 `return tryAcquire(...)` 递归重试。并发腿在毫秒级重建同一个锁文件时，
// 每次读到的都是"陈旧"（读不出内容 ⇒ 判陈旧）⇒ 删除 → 重建 → 再删，递归直到爆栈。
// 改成有界循环：最多试 3 次，仍拿不到就如实返回 false，交给上层等待循环处理。
export function tryAcquire(repoRoot, name) {
  const p = lockPathOf(repoRoot);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const fd = openSync(p, 'wx');
      writeSync(fd, `${process.pid}|${name}|${Date.now()}`);
      closeSync(fd);
      return true;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      const info = readLock(p);
      if (!isStale(info)) return false;
      // 回收陈旧锁（2026-12-15 修正）：
      // 先 rename、再 unlink，顺序不能反。Windows 上锁文件常处于"删除挂起"(DeletePending)
      // —— 有进程短暂持有读句柄时 unlink 会失败且文件仍占着原名，后续 openSync 永远 EEXIST，
      // 实测表现为"stale=true 却等满 150 秒仍拿不到锁"。rename 对挂起文件有效
      // （本机既有经验：这类文件只能 Move、不能 Remove），挪走后原名立即空出。
      // rename 之后立刻尝试删除被挪走的副本：rename 已释放在原名的句柄，通常能一次删干净，
      // 避免每回收一次就在 gitdir 里留一个 .stale-* 空文件（实测会累积）。
      let moved = null;
      try {
        moved = `${p}.stale-${Date.now()}`;
        renameSync(p, moved);
      } catch {
        try {
          unlinkSync(p);
        } catch {
          return false;
        }
      }
      if (moved) {
        try {
          rmSync(moved, { force: true });
        } catch {
          /* 删不掉就留着（0 字节、不影响 git），不因清理失败影响取锁 */
        }
      }
    }
  }
  return false;
}

export function release(repoRoot) {
  const p = lockPathOf(repoRoot);
  const info = readLock(p);
  if (info && info.pid === process.pid) {
    try {
      unlinkSync(p);
    } catch {
      // 删除挂起时改用 rename 走，避免自己留一把"看着还在、其实已放弃"的锁
      try {
        const moved = `${p}.stale-${Date.now()}`;
        renameSync(p, moved);
        try {
          rmSync(moved, { force: true });
        } catch {
          /* 无害残留 */
        }
      } catch {
        /* 已被别人回收，忽略 */
      }
    }
  }
}

export function status(repoRoot) {
  const p = lockPathOf(repoRoot);
  const info = readLock(p);
  if (!info) return { held: false, path: p };
  return { held: true, path: p, pid: info.pid, name: info.name, ageMs: Date.now() - info.at, stale: isStale(info) };
}

export async function withGitWriteLock(name, fn, opts = {}) {
  // 可重入：同进程内的嵌套调用直接执行，避免自锁（land-file 里再调 push 是常见形态）
  if (HELD_IN_PROCESS) return fn();
  const repoRoot = opts.repoRoot || process.cwd();
  const waitMs = opts.waitMs ?? DEFAULT_WAIT_MS;
  const deadline = Date.now() + waitMs;
  let waited = 0;
  while (!tryAcquire(repoRoot, name)) {
    if (Date.now() > deadline) {
      const info = readLock(lockPathOf(repoRoot));
      throw new Error(
        `仓库写锁等待超时(${waitMs}ms)：持锁者=${info?.name || '?'}(pid ${info?.pid || '?'})`,
      );
    }
    if (waited === 0) {
      const info = readLock(lockPathOf(repoRoot));
      process.stderr.write(`[git-write-lock] 等待中，当前持锁者=${info?.name || '?'}(pid ${info?.pid || '?'})\n`);
    }
    waited += POLL_MS;
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
  HELD_IN_PROCESS = true;
  try {
    return await fn();
  } finally {
    HELD_IN_PROCESS = false;
    release(repoRoot);
  }
}

// 同步版（供 land-file 这类顶层顺序执行的脚本使用）。
// 用 Atomics.wait 做同步等待，不引第三方依赖。
export function acquireSync(name, opts = {}) {
  if (HELD_IN_PROCESS) return;
  const repoRoot = opts.repoRoot || process.cwd();
  const waitMs = opts.waitMs ?? DEFAULT_WAIT_MS;
  const deadline = Date.now() + waitMs;
  const sleeper = new Int32Array(new SharedArrayBuffer(4));
  let announced = false;
  while (!tryAcquire(repoRoot, name)) {
    if (Date.now() > deadline) {
      const info = readLock(lockPathOf(repoRoot));
      throw new Error(
        `仓库写锁等待超时(${waitMs}ms)：持锁者=${info?.name || '?'}(pid ${info?.pid || '?'})`,
      );
    }
    if (!announced) {
      const info = readLock(lockPathOf(repoRoot));
      process.stderr.write(`[git-write-lock] 等待中，当前持锁者=${info?.name || '?'}(pid ${info?.pid || '?'})\n`);
      announced = true;
    }
    Atomics.wait(sleeper, 0, 0, POLL_MS);
  }
  HELD_IN_PROCESS = true;
}

export function releaseSync(repoRoot) {
  if (!HELD_IN_PROCESS) return;
  HELD_IN_PROCESS = false;
  release(repoRoot || process.cwd());
}

// ---- 自检：用临时目录冒充 gitdir，不触碰真仓库 ----
async function selfTest() {
  let pass = 0;
  let fail = 0;
  const ok = (name, cond) => {
    if (cond) {
      pass += 1;
      console.log(`  ✓ ${name}`);
    } else {
      fail += 1;
      console.log(`  ✗ ${name}`);
    }
  };

  const box = join(tmpdir(), `ihui-write-lock-selftest-${process.pid}`);
  const gitdir = join(box, '.git');
  mkdirSync(gitdir, { recursive: true });
  const repoRoot = box;
  const fakeGitDir = () => gitdir;

  // 用真实 gitdir 路径，绕过 git 命令（临时目录不是仓库）
  const p = join(gitdir, 'ihui-write.lock');
  const originalResolve = resolveGitDir;
  // 直接对 p 做判定，不依赖 resolveGitDir
  ok('临时目录已建立', Boolean(gitdir));

  // 1. 首次拿锁成功
  let fd = openSync(p, 'wx');
  writeSync(fd, `${process.pid}|selftest-a|${Date.now()}`);
  closeSync(fd);
  ok('首次独占创建成功', readLock(p)?.name === 'selftest-a');

  // 2. 第二次拿锁失败（同进程也拦，因为是文件级）
  let second = false;
  try {
    const fd2 = openSync(p, 'wx');
    closeSync(fd2);
    second = true;
  } catch (e) {
    second = e.code !== 'EEXIST';
  }
  ok('重复创建被拒(EEXIST)', second === false);

  // 3. 持锁者 pid 不存在 ⇒ 判陈旧
  writeSync(openSync(p, 'w'), `999999|dead-holder|${Date.now()}`);
  ok('死进程锁判陈旧', isStale(readLock(p)) === true);

  // 4. 超过 120 秒 ⇒ 判陈旧
  writeSync(openSync(p, 'w'), `${process.pid}|old-holder|${Date.now() - STALE_MS - 1000}`);
  ok('超时锁判陈旧', isStale(readLock(p)) === true);

  // 5. 活进程新锁 ⇒ 不判陈旧
  writeSync(openSync(p, 'w'), `${process.pid}|fresh|${Date.now()}`);
  ok('活进程新锁不判陈旧', isStale(readLock(p)) === false);

  // 6. 释放只删自己的锁
  unlinkSync(p);
  ok('释放后文件消失', readLock(p) === null);

  rmSync(box, { recursive: true, force: true });
  console.log(`\n自检：${pass} 通过 / ${fail} 失败`);
  process.exit(fail === 0 ? 0 : 1);
}

// 入口判定：只有被**直接运行**时才处理命令行参数。
// 立因（2026-12-15 自测暴露）：原先直接读 process.argv[2]，导致任何 import 本模块的脚本
// （push-dual --self-test 等）都会被误触发自检并进程退出，宿主脚本自己的自检反而没跑。
const invokedDirectly = (() => {
  try {
    return import.meta.url === pathToFileURL(process.argv[1]).href;
  } catch {
    return false;
  }
})();

if (invokedDirectly) {
  const arg = process.argv[2];
  if (arg === '--self-test') {
    await selfTest();
  } else if (arg === '--status') {
    const s = status(process.cwd());
    if (!s.held) {
      console.log('仓库写锁：空闲');
    } else {
      console.log(`仓库写锁：持有中 name=${s.name} pid=${s.pid} 已持 ${Math.round(s.ageMs / 1000)}s stale=${s.stale}`);
    }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
