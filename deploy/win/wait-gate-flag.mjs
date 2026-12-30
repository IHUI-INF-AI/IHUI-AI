#!/usr/bin/env node
// 2026-12-31:切流前置闸内的通用完成标记等待器(如后台静态搬运完成标记)。
// 轮询等待指定文件出现,出现即放行;超时非 0 ⇒ 前置闸判红、拒绝换流(fail-closed)。
const fs = require('node:fs');
const args = process.argv.slice(2);
function val(flag) {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : '';
}
const file = val('--file');
const label = val('--label') || 'flag';
const timeoutSec = Math.max(1, Number(val('--timeout') || 120) || 120);
if (!file) {
  console.error('用法: node wait-gate-flag.mjs --file <flag> [--timeout 120] [--label name]');
  process.exit(2);
}
const started = Date.now();
const deadline = started + timeoutSec * 1000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  while (Date.now() < deadline) {
    if (fs.existsSync(file)) {
      console.log(`[GATE-FLAG] ${label} 已完成(等待 ${((Date.now() - started) / 1000).toFixed(1)}s)⇒ 放行`);
      process.exit(0);
    }
    await sleep(100);
  }
  console.error(`[GATE-FLAG] 等待 ${label} 标记超时(${timeoutSec}s)⇒ 拒绝换流`);
  process.exit(1);
})();
