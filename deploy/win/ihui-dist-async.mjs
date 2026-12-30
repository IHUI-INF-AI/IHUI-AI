#!/usr/bin/env node
// 2026-12-20:补齐缺失的后台助手。ihui-deploy.ps1 原本把 @ihui/shared/@ihui/auth/@ihui/ui-react
// 的 dist 重建交给本文件后台执行(与 next build / tsc 并行),但仓库里一直没有这个文件 ⇒ 每轮都
// 静默回退到同步重建,实测白占 44s 关键路径(04:52:47→04:53:31)。语义与 deploy 脚本的同步回退逐条对齐:
//   stamp 命中 ∧ 主仓 dist 在位 ⇒ 直接镜像复用(免重建)
//   否则 pnpm --filter <pkg> run build ⇒ 成功后写净面+主仓 stamp 并镜像主仓(2026-12-30 修复)
// 2026-12-30 二次提速:shared 构建完成后,auth 与 ui-react 互不依赖,并行构建(省约 11s)。
// 退出码:0 全部完成;1 任一包失败;2 用法/配置错误。
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const STAMP_NAME = '.ihui-dist-stamp';
const args = process.argv.slice(2);
const ci = args.indexOf('--config');
if (ci < 0 || !args[ci + 1]) {
  console.error('用法: node ihui-dist-async.mjs --config <json>');
  process.exit(2);
}
const cfgPath = args[ci + 1].replace(/^"+|"+$/g, '');
let cfg;
try {
  cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8').replace(/^\uFEFF/, ''));
} catch (e) {
  console.error(`配置读取失败(${cfgPath}):${e?.message || e}`);
  process.exit(2);
}
if (!cfg?.root || !cfg?.wt || !cfg?.pnpm || !Array.isArray(cfg?.packages)) {
  console.error('配置缺字段(root/wt/pnpm/packages 必填)');
  process.exit(2);
}

const logFile = cfg.outLog || '';
function log(msg) {
  const line = `[${new Date().toISOString()}] [dist-async] ${msg}`;
  console.log(line);
  if (logFile) {
    try { fs.appendFileSync(logFile, line + '\n'); } catch { /* 日志落盘失败不影响构建结论 */ }
  }
}
function readStamp(dir) {
  try { return fs.readFileSync(path.join(dir, STAMP_NAME), 'utf8').replace(/\r/g, '').trim(); } catch { return ''; }
}
function writeStamp(dir, stamp) {
  if (!stamp || !fs.existsSync(dir)) return;
  try { fs.writeFileSync(path.join(dir, STAMP_NAME), String(stamp)); } catch (e) { log(`WARN stamp 未落盘(${dir}):${e?.message || e}`); }
}
function mirrorDist(from, to) {
  if (!fs.existsSync(from)) return false;
  try {
    fs.rmSync(to, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.cpSync(from, to, { recursive: true });
    return true;
  } catch (e) {
    log(`WARN 镜像复用失败(${from} → ${to}):${e?.message || e}`);
    return false;
  }
}
function runBuild(pkg) {
  return new Promise((resolve) => {
    const child = spawn(`"${cfg.pnpm}" --filter "${pkg}" run build`, {
      cwd: cfg.wt,
      shell: true,
      windowsHide: true,
      maxBuffer: 32 * 1024 * 1024,
    });
    let out = '';
    let err = '';
    child.stdout?.on('data', (d) => { if (out.length < 8 * 1024 * 1024) out += d.toString('utf8'); });
    child.stderr?.on('data', (d) => { if (err.length < 8 * 1024 * 1024) err += d.toString('utf8'); });
    child.on('error', (e) => resolve({ ok: false, detail: `${e?.message || e}` }));
    child.on('close', (code) => {
      if (code === 0) return resolve({ ok: true });
      const tail = `${out}\n${err}`.trim().split(/\r?\n/).slice(-8).join(' | ');
      resolve({ ok: false, detail: `exit=${code} ${tail}` });
    });
  });
}

async function processItem(item) {
  const pkg = String(item?.pkg || '');
  const rel = String(item?.rel || '');
  const stamp = item?.stamp ? String(item.stamp) : '';
  if (!pkg || !rel) { log(`配置项非法:${JSON.stringify(item)}`); return false; }
  const mainDist = path.join(cfg.root, rel, 'dist');
  const cleanDist = path.join(cfg.wt, rel, 'dist');
  if (stamp && fs.existsSync(mainDist) && readStamp(mainDist) === stamp && mirrorDist(mainDist, cleanDist)) {
    log(`复用主仓 dist:${pkg}(免重建)`);
    return true;
  }
  log(`重建 dist:${pkg}`);
  const r = await runBuild(pkg);
  if (!r.ok) {
    log(`重建失败:${pkg}(${r.detail})`);
    return false;
  }
  if (!fs.existsSync(cleanDist)) {
    log(`重建后 dist 不在位:${pkg}(${cleanDist})`);
    return false;
  }
  writeStamp(cleanDist, stamp);
  // 2026-12-30 修复：此前只写净面 dist 的 stamp，主仓 dist 既没同步也没 stamp ⇒
  // 下一轮清源码层后主仓永远判不中缓存、三个包每轮重编；同时主仓（API 读它）可能滞留旧 dist。
  // 这里顺手镜像回主仓并落同一指纹。
  if (stamp) {
    if (mirrorDist(cleanDist, mainDist)) {
      writeStamp(mainDist, stamp);
    } else {
      log(`WARN 主仓 dist 镜像失败:${pkg}（下一轮会重编）`);
    }
  }
  log(`完成 dist:${pkg}`);
  return true;
}

const items = cfg.packages;
let ok = true;
const sharedIdx = items.findIndex((it) => it?.pkg === '@ihui/shared');
if (sharedIdx >= 0) {
  // shared 是所有异步包的前置依赖，先串行处理到 shared（通常只有它自己）
  for (let i = 0; i <= sharedIdx; i++) {
    if (!(await processItem(items[i]))) { ok = false; break; }
  }
  if (ok) {
    // auth / ui-react 只依赖 shared 与同步完成的 types/design-tokens，可并行构建
    const rest = items.slice(sharedIdx + 1);
    if (rest.length) {
      const results = await Promise.all(rest.map((it) => processItem(it)));
      if (results.some((r) => !r)) ok = false;
    }
  }
} else {
  const results = await Promise.all(items.map((it) => processItem(it)));
  if (results.some((r) => !r)) ok = false;
}
if (!ok) process.exit(1);
log(`全部完成(${items.length} 个包)`);
process.exit(0);
