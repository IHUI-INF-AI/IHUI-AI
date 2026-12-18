#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// =============================================================================
// web-prebuild.mjs — @ihui/web prebuild 的容错编排器
//
// 背景(2026-12-08 实测): 生产净面与开发机都出现过 `apps/extension/node_modules/.bin/wxt`
// 缺失(pnpm 链接半成品),导致 `pnpm --filter @ihui/web build` 在 prebuild 阶段整体失败:
// 扩展产物只是主站的下载项,不该把整个网站的发布拖死 —— 线上因此长期停在旧构建。
//
// 判据分层:
//   · 必需腿(sw 版本戳 / pdfjs worker 同步)失败 => 整条 prebuild 失败(web 自身正确性)
//   · 可选腿(扩展构建 / 扩展下载产物同步)失败 => 打 WARN 降级继续,并在末尾汇总
//
// 正常环境下两条可选腿都会成功,行为与旧 prebuild 串行命令完全一致;只有缺依赖时才降级。
// =============================================================================
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const pnpm = isWin ? 'pnpm.cmd' : 'pnpm';
const webDir = resolve(root, 'apps/web');

function run(label, command, args, { optional = false, cwd = root } = {}) {
  const startedAt = Date.now();
  // 只有 .cmd/.bat 包装器才需要 shell;node.exe 绝对路径含空格,走 shell 会被拆词
  const useShell = isWin && /\.(cmd|bat)$/i.test(command);
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    shell: useShell,
    env: process.env,
  });
  const elapsed = Math.round((Date.now() - startedAt) / 1000);
  if (result.status !== 0) {
    const message = `[web-prebuild] ${label} 退出码=${result.status ?? 'null'} 耗时=${elapsed}s`;
    if (optional) {
      console.warn(`${message} —— 可选腿失败,降级继续`);
      return false;
    }
    console.error(`${message} —— 必需腿失败,中止 prebuild`);
    process.exit(result.status ?? 1);
  }
  console.log(`[web-prebuild] ${label} 完成 耗时=${elapsed}s`);
  return true;
}

const degraded = [];
// 2026-12-18 构建提速:部署净面已在 Build-Web 前按指纹重建过全部 workspace 包的 dist,
// 这里跳过 `@ihui/extension...` 的依赖闭包(此前每轮重复重建 7 个包 ≈39s),只构建扩展本体(≈13s)。
// 独立/手工构建不设该环境变量时仍走完整闭包,行为不变。
const extFilter = process.env.IHUI_PREBUILD_EXT_ONLY === '1' ? '@ihui/extension' : '@ihui/extension...';
run('ensure-lobehub-lucide', process.execPath, [resolve(webDir, 'scripts/ensure-lobehub-lucide.mjs')], { cwd: webDir });
if (!run('extension-build', pnpm, ['--filter', extFilter, 'build'], { optional: true })) {
  degraded.push('extension-build');
}
if (!run('sync-downloads', process.execPath, [resolve(root, 'scripts/sync-downloads.mjs'), '--platform=extension'], { optional: true, cwd: webDir })) {
  degraded.push('sync-downloads');
}
run('stamp-sw-version', process.execPath, [resolve(root, 'scripts/stamp-sw-version.mjs')], { cwd: webDir });
if (!run('sync-pdfjs-worker', process.execPath, [resolve(webDir, 'scripts/sync-pdfjs-worker.mjs')], { optional: true, cwd: webDir })) {
  degraded.push('sync-pdfjs-worker');
}

if (degraded.length > 0) {
  console.warn(`[web-prebuild] 降级腿: ${degraded.join(', ')} —— 主站构建继续;扩展下载项可能暂时缺失,依赖恢复后自动补齐`);
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
