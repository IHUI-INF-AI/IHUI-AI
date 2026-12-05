#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * pnpm-safe-install.mjs — 串行化 + 安装后自愈的 pnpm install 包装器
 *
 * 背景(2026-12-05 两次生产事故):
 *  1) 生产仓 storeDir 曾指向 C:/IHUI-PNPM-STORE(C 盘根,Everyone DENY ADD 子目录),
 *     install 建 store 子目录必 EPERM,非交互中断后 node_modules 留下成批 .ignored_* 半成品:
 *     api 的 tsx 缺失 => 接口服务启动即崩;web 的 next 缺失 => 网页服务重启即崩。
 *  2) 多个会话并发跑 pnpm install/--filter,互相把包改名 .ignored_*,后跑的又把前跑的踩断。
 *  3) pnpm 11.18.0 的 symlink 降级补丁(corepack 发行文件)会在 pnpm 升级/重装后丢失,
 *     install 随机以 -1 中断(与依赖完整性无关)。
 *
 * 本脚本做三件事:
 *  A. 文件锁:同一时刻只允许一个 install;陈旧锁(进程已死/超 2h)自动清理。
 *  B. 透传执行 pnpm install <args...>(默认 --frozen-lockfile)。
 *  C. 结束后自愈:
 *     - 各 node_modules 下的 .ignored_<pkg> => 恢复为 <pkg>(目标已存在则删旧留新);
 *     - tsx / next 缺失时从 .pnpm 实体重建 junction;
 *     - 校验 .bin 关键工具(prettier/tsc/next/tsx)存在,缺失只告警(需重装才能重建)。
 *
 * 用法:
 *   node scripts/pnpm-safe-install.mjs                 # 等价 pnpm install --frozen-lockfile
 *   node scripts/pnpm-safe-install.mjs -- --filter @ihui/api
 *   node scripts/pnpm-safe-install.mjs --repair-only   # 不安装,只做 B/C 中的自愈
 *   node scripts/pnpm-safe-install.mjs --force-repair  # 自愈失败也继续(默认继续,仅标记)
 *
 * 退出码:0 成功;1 install 失败;2 锁被占用;3 自愈有未修复项(install 本身成功时)
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const repairOnly = args.includes('--repair-only');
const passthrough = args.includes('--') ? args.slice(args.indexOf('--') + 1) : args.filter((a) => !a.startsWith('--repair-only')).filter((a) => a !== '--force-repair');

const ROOT = process.cwd();
const LOCK_DIR = path.join(ROOT, '.ihui-agent', 'state');
const LOCK_FILE = path.join(LOCK_DIR, 'pnpm-install.lock');
const LOCK_STALE_MS = 2 * 60 * 60 * 1000;

function log(msg) {
  process.stdout.write(`[pnpm-safe] ${msg}\n`);
}

function readLock() {
  try {
    const raw = fs.readFileSync(LOCK_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function pidAlive(pid) {
  if (!pid || typeof pid !== 'number') return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function acquireLock() {
  fs.mkdirSync(LOCK_DIR, { recursive: true });
  const existing = readLock();
  if (existing) {
    const stale = !pidAlive(existing.pid) || Date.now() - (existing.ts || 0) > LOCK_STALE_MS;
    if (!stale) {
      log(`已被占用: pid=${existing.pid} since=${new Date(existing.ts).toISOString()} cmd=${existing.cmd || '?'}`);
      log('如有疑问确认该进程已结束后删除 ' + LOCK_FILE);
      process.exit(2);
    }
    log(`清理陈旧锁: pid=${existing.pid} (进程已退出或超时)`);
    try { fs.unlinkSync(LOCK_FILE); } catch {}
  }
  fs.writeFileSync(LOCK_FILE, JSON.stringify({ pid: process.pid, ts: Date.now(), cmd: process.argv.join(' ') }, null, 2));
}

function releaseLock() {
  const cur = readLock();
  if (cur && cur.pid === process.pid) {
    try { fs.unlinkSync(LOCK_FILE); } catch {}
  }
}

// ---------- 自愈 ----------

function healIgnoredEntry(dir, ent, counters) {
  const target = ent.name.replace(/^\.ignored_/, '');
  if (!target) return;
  const src = path.join(dir, ent.name);
  const dst = path.join(dir, target);
  try {
    if (fs.existsSync(dst)) {
      fs.rmSync(src, { recursive: true, force: true });
      counters.removed++;
    } else {
      fs.renameSync(src, dst);
      counters.restored++;
    }
  } catch (err) {
    counters.failed++;
    log(`  恢复失败 ${src} -> ${target}: ${err.message}`);
  }
}

function restoreIgnored(nodeModulesDir) {
  const counters = { restored: 0, removed: 0, failed: 0 };
  if (!fs.existsSync(nodeModulesDir)) return counters;
  let entries = [];
  try {
    entries = fs.readdirSync(nodeModulesDir, { withFileTypes: true });
  } catch {
    return counters;
  }
  for (const ent of entries) {
    // pnpm 的包目录在 Windows 上是 junction/symlink,Dirent.isDirectory() 对它们
    // 一律返回 false —— 只认 isDirectory 会把全部 .ignored_ 漏掉,还自报"无残留"
    // (2026-12-05 实测:12 个漏 12 个)。symlink 必须同列。
    const isPkgDir = ent.isDirectory() || ent.isSymbolicLink();
    if (ent.name.startsWith('.ignored_')) {
      if (isPkgDir) healIgnoredEntry(nodeModulesDir, ent, counters);
      continue;
    }
    // scope 目录(@opentelemetry/@types)里也会出现 .ignored_,只扫一层同样会漏。
    if (ent.name.startsWith('@') && ent.isDirectory()) {
      const scopeDir = path.join(nodeModulesDir, ent.name);
      let scopeEntries = [];
      try {
        scopeEntries = fs.readdirSync(scopeDir, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const sub of scopeEntries) {
        if (!sub.name.startsWith('.ignored_')) continue;
        if (!sub.isSymbolicLink() && !sub.isDirectory()) continue;
        healIgnoredEntry(scopeDir, sub, counters);
      }
    }
  }
  return counters;
}

/**
 * pnpm 解包是"写 <pkg>_tmp_<pid>_<n> 再改名"两步走,中断时留下 tmp 目录:
 * 正式目录可能残缺(少 package.json),此时用 tmp 顶上;正式完整就清掉 tmp。
 * 2026-12-05 实测全仓 143 个 tmp 残留,其中 keyv@4.5.4 只有 src 没有 package.json,
 * 直接导致 eslint 的 flat-cache 报 "Keyv is not a constructor"。
 */
function healTmpInNodeModules(dir, counters) {
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of entries) {
    const matched = /^(.*)_tmp_\d+_\d+$/.exec(ent.name);
    if (!matched) continue;
    const base = matched[1];
    if (!base) continue;
    const tmpPath = path.join(dir, ent.name);
    const realPath = path.join(dir, base);
    const tmpHasPkg = fs.existsSync(path.join(tmpPath, 'package.json'));
    const realHasPkg = fs.existsSync(path.join(realPath, 'package.json'));
    try {
      if (realHasPkg) {
        fs.rmSync(tmpPath, { recursive: true, force: true });
        counters.removed++;
      } else if (tmpHasPkg) {
        fs.rmSync(realPath, { recursive: true, force: true });
        fs.renameSync(tmpPath, realPath);
        counters.replaced++;
      } else {
        counters.skipped++;
      }
    } catch (err) {
      counters.failed++;
      log(`  tmp 残留处理失败 ${tmpPath}: ${err.message}`);
    }
  }
}

function healTmpEntries(pnpmDir, counters) {
  let pkgDirs = [];
  try {
    pkgDirs = fs.readdirSync(pnpmDir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const pkgDir of pkgDirs) {
    if (!pkgDir.isDirectory()) continue;
    const nm = path.join(pnpmDir, pkgDir.name, 'node_modules');
    if (!fs.existsSync(nm)) continue;
    healTmpInNodeModules(nm, counters);
    // scope 包(@scope/pkg)在下一层
    let entries = [];
    try {
      entries = fs.readdirSync(nm, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      if (!ent.name.startsWith('@') || !ent.isDirectory()) continue;
      healTmpInNodeModules(path.join(nm, ent.name), counters);
    }
  }
}

/** 从 .pnpm 里找包实体,建立 junction(Windows)或 symlink */
function ensurePkgLink(nodeModulesDir, pkgName, pnpmDir) {
  const linkPath = path.join(nodeModulesDir, pkgName);
  if (fs.existsSync(path.join(linkPath, 'package.json'))) return true;
  if (!fs.existsSync(pnpmDir)) return false;
  let candidate = null;
  try {
    for (const d of fs.readdirSync(pnpmDir, { withFileTypes: true })) {
      if (!d.isDirectory()) continue;
      const prefix = pkgName.replace('/', '+') + '@';
      if (d.name.startsWith(prefix)) {
        const probe = path.join(pnpmDir, d.name, 'node_modules', pkgName, 'package.json');
        if (fs.existsSync(probe)) { candidate = path.join(pnpmDir, d.name, 'node_modules', pkgName); break; }
      }
    }
  } catch {
    return false;
  }
  if (!candidate) return false;
  try {
    if (fs.existsSync(linkPath)) fs.rmSync(linkPath, { recursive: true, force: true });
    fs.symlinkSync(candidate, linkPath, 'junction');
    log(`  重建链接 ${pkgName} -> ${candidate}`);
    return true;
  } catch (err) {
    log(`  建链失败 ${pkgName}: ${err.message}`);
    return false;
  }
}

function hasBin(binDir, tool) {
  return fs.existsSync(path.join(binDir, tool + '.cmd')) || fs.existsSync(path.join(binDir, tool));
}

function selfHeal() {
  log('开始安装后自愈...');
  let unresolved = 0;
  const nodeModulesDirs = [
    path.join(ROOT, 'node_modules'),
    path.join(ROOT, 'apps', 'api', 'node_modules'),
    path.join(ROOT, 'apps', 'web', 'node_modules'),
    path.join(ROOT, 'apps', 'ai-service', 'node_modules'),
    path.join(ROOT, 'packages', 'i18n', 'node_modules'),
    path.join(ROOT, 'packages', 'api-client', 'node_modules'),
  ];
  let totalRestored = 0;
  let totalRemoved = 0;
  let totalFailed = 0;
  for (const dir of nodeModulesDirs) {
    const r = restoreIgnored(dir);
    totalRestored += r.restored;
    totalRemoved += r.removed;
    totalFailed += r.failed;
  }
  if (totalRestored || totalRemoved || totalFailed) {
    log(`  .ignored_* 恢复: restored=${totalRestored} removed_dup=${totalRemoved} failed=${totalFailed}`);
  } else {
    log('  .ignored_*: 无残留');
  }
  unresolved += totalFailed;

  const pnpmDir = path.join(ROOT, 'node_modules', '.pnpm');
  if (fs.existsSync(pnpmDir)) {
    const tmpCounters = { replaced: 0, removed: 0, skipped: 0, failed: 0 };
    healTmpEntries(pnpmDir, tmpCounters);
    if (tmpCounters.replaced || tmpCounters.removed || tmpCounters.failed) {
      log(`  .tmp 残留: 补全=${tmpCounters.replaced} 清多余=${tmpCounters.removed} 跳过=${tmpCounters.skipped} 失败=${tmpCounters.failed}`);
    } else {
      log('  .tmp 残留: 无');
    }
    unresolved += tmpCounters.failed;
    if (!ensurePkgLink(path.join(ROOT, 'apps', 'api', 'node_modules'), 'tsx', pnpmDir)) {
      // tsx 不一定在 api 顶层,可能通过 .pnpm 传递;只告警
      if (!fs.existsSync(path.join(ROOT, 'apps', 'api', 'node_modules', 'tsx', 'dist', 'preflight.cjs'))) {
        log('  ⚠ apps/api 的 tsx/dist/preflight.cjs 缺失且无法从 .pnpm 重建');
        unresolved++;
      }
    }
    if (!ensurePkgLink(path.join(ROOT, 'apps', 'web', 'node_modules'), 'next', pnpmDir)) {
      if (!fs.existsSync(path.join(ROOT, 'apps', 'web', 'node_modules', 'next', 'package.json'))) {
        log('  ⚠ apps/web 的 next/package.json 缺失且无法从 .pnpm 重建');
        unresolved++;
      }
    }
  }

  const checks = [
    ['根 .bin/prettier', hasBin(path.join(ROOT, 'node_modules', '.bin'), 'prettier')],
    ['根 .bin/tsc', hasBin(path.join(ROOT, 'node_modules', '.bin'), 'tsc')],
    ['web .bin/next', hasBin(path.join(ROOT, 'apps', 'web', 'node_modules', '.bin'), 'next')],
  ];
  for (const [name, ok] of checks) {
    if (!ok) { log(`  ⚠ ${name} 不存在(重装依赖后才能重建)`); }
  }

  if (unresolved > 0) {
    log(`自愈完成,存在 ${unresolved} 项未修复`);
    return 1;
  }
  log('自愈完成,全部正常');
  return 0;
}

// ---------- 主流程 ----------

if (!repairOnly) {
  acquireLock();
}

try {
  let installRc = 0;
  if (!repairOnly) {
    const pnpmBin = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
    const finalArgs = ['install'];
    if (passthrough.length === 0) finalArgs.push('--frozen-lockfile');
    finalArgs.push(...passthrough);
    log('执行: pnpm ' + finalArgs.join(' '));
    // Windows 上 .cmd 不能直接 spawn,必须经 shell;参数数组交给 shell 会按空格转义,
    // --filter @ihui/api 这类带空格参数也安全。
    const res = spawnSync(pnpmBin, finalArgs, { stdio: 'inherit', cwd: ROOT, env: process.env, shell: process.platform === 'win32' });
    installRc = res.status ?? 1;
    log(`install 退出码: ${installRc}`);
  }
  const healRc = selfHeal();
  if (installRc !== 0) process.exit(installRc);
  process.exit(healRc === 0 ? 0 : 3);
} finally {
  if (!repairOnly) releaseLock();
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
