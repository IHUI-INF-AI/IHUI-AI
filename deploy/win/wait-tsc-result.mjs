#!/usr/bin/env node
// 2026-12-31:切流前置闸里的类型检查结果等待器。
// 由部署脚本接到 --gate-cmd 链尾(边缘预构建/预热之后、对照闸之前):tsc 尚未结束时才等待,
// 已结束则立即读结果;失败/超时一律非 0 ⇒ 前置闸判红、拒绝换流(fail-closed)。
import fs from 'node:fs';

const args = process.argv.slice(2);
function val(flag) {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : '';
}
const resultPath = val('--result');
const timeoutSec = Math.max(10, Number(val('--timeout') || 1200) || 1200);
if (!resultPath) {
  console.error('用法: node wait-tsc-result.mjs --result <result.json> [--timeout 1200]');
  process.exit(2);
}
const started = Date.now();
const deadline = started + timeoutSec * 1000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
while (Date.now() < deadline) {
  let raw = '';
  try { raw = fs.readFileSync(resultPath, 'utf8'); } catch { /* 结果尚未落盘 */ }
  if (raw) {
    let j = null;
    try { j = JSON.parse(raw); } catch { j = null; }
    if (j && typeof j.exitCode === 'number') {
      if (j.exitCode === 0) {
        console.log(`[TSC-GATE] 类型检查通过(等待 ${((Date.now() - started) / 1000).toFixed(1)}s,tsc 总耗时 ${((Number(j.ms) || 0) / 1000).toFixed(1)}s)⇒ 允许对照与换流`);
        process.exit(0);
      }
      console.error(`[TSC-GATE] 类型检查失败(等待 ${((Date.now() - started) / 1000).toFixed(1)}s,exit=${j.exitCode})⇒ 拒绝换流`);
      if (j.tail) console.error(String(j.tail).split(/\r?\n/).slice(-8).join('\n'));
      process.exit(1);
    }
  }
  await sleep(200);
}
console.error(`[TSC-GATE] 等待类型检查结果超时(${timeoutSec}s)⇒ 拒绝换流`);
process.exit(1);
