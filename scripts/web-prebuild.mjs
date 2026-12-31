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
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkUiRedlinesForBuild } from './lib/ui-redline-range.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const pnpm = isWin ? 'pnpm.cmd' : 'pnpm';
const webDir = resolve(root, 'apps/web');
const extDir = resolve(root, 'apps/extension');

function fingerprintExtensionSource() {
  const hash = createHash('sha256');
  const skipNames = new Set(['node_modules', '.wxt', '.turbo']);
  const walk = (dir) => {
    let entries = [];
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      if (skipNames.has(ent.name) || ent.name.startsWith('.output')) continue;
      const full = join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(full);
      } else if (ent.isFile()) {
        hash.update(relative(extDir, full).replace(/\\/g, '/'));
        hash.update('\0');
        try { hash.update(readFileSync(full)); } catch {}
        hash.update('\0');
      }
    }
  };
  walk(extDir);
  return hash.digest('hex');
}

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
// 2026-12-31 李总复验:全站液态玻璃零残留纳入构建硬门,任何产品面回潮直接中止构建
run('no-glass-check', process.execPath, [resolve(root, 'scripts/check-no-glass.mjs')], { cwd: root })
// 2026-12-31 李总"所有可能都要堵死":生产净面构建按干净提交对象复核 UI 红线(分割线/Button 高度档),
// 本地钩子被 --no-verify/commit-tree 绕开也漏不到线上;普通开发/CI 无净面标记时跳过,不误伤浅克隆。
{
  let redline;
  try {
    redline = checkUiRedlinesForBuild({ root, env: process.env });
  } catch (e) {
    console.error(`[web-prebuild] ui-redline-check 未判定(模块异常),拒绝构建: ${e?.message ?? e}`);
    process.exit(2);
  }
  if (!redline.ok) {
    console.error('[web-prebuild] UI 红线守门未通过,拒绝构建:');
    for (const line of redline.errors || []) console.error(`  - ${line}`);
    process.exit(redline.undetermined ? 2 : 1);
  }
  if (redline.skipped) {
    console.log('[web-prebuild] ui-redline-check 跳过(普通开发/CI 构建无净面标记)');
  } else {
    console.log(
      `[web-prebuild] ui-redline-check 通过(审计 ${String(redline.base).slice(0, 10)}..${String(redline.target).slice(0, 10)})`,
    );
  }
}
// 2026-12-31 李总定规:中文截断文字禁止 leading-none 叠加 truncate/overflow-hidden(会裁掉字顶),构建硬门无跳过变量
run(
  'text-glyph-clip-check',
  process.execPath,
  [resolve(root, 'scripts/check-text-glyph-clip.mjs'), '--worktree'],
  { cwd: root }
)
// 2026-12-18 构建提速:部署净面已在 Build-Web 前按指纹重建过全部 workspace 包的 dist,
// 这里跳过 `@ihui/extension...` 的依赖闭包(此前每轮重复重建 7 个包 ≈39s),只构建扩展本体(≈13s)。
// 独立/手工构建不设该环境变量时仍走完整闭包,行为不变。
// 2026-12-31：部署链把扩展构建与下载同步移到 web 切流之后补跑（不再占切换关键路径），
// 主 prebuild 用 IHUI_PREBUILD_SKIP_EXTENSION=1 跳过这两条腿；手工构建不设变量时行为不变。
if (process.env.IHUI_PREBUILD_SKIP_EXTENSION !== '1') {
const extFilter = process.env.IHUI_PREBUILD_EXT_ONLY === '1' ? '@ihui/extension' : '@ihui/extension...';
const extStampFile = process.env.IHUI_EXT_BUILD_STAMP || '';
run('ensure-lobehub-lucide', process.execPath, [resolve(webDir, 'scripts/ensure-lobehub-lucide.mjs')], { cwd: webDir });
if (process.env.IHUI_DEFER_I18N_PREFLIGHT === '1') {
  // 部署链路已先行同步净面路由词库映射，并把 i18n 预检放到与 next build 并行执行；
  // 这里不再串行等 24s，只确保构建使用的生成物已稳定落盘。
  console.log('[web-prebuild] i18n-preflight 延后与 next build 并行执行（映射已同步）');
} else {
  run('i18n-preflight', process.execPath, [resolve(root, 'scripts/check-i18n-production-preflight.mjs')], { cwd: root });
}
let extSkip = false;
let extFp = '';
if (extFilter === '@ihui/extension' && extStampFile) {
  try {
    extFp = fingerprintExtensionSource();
    const prev = existsSync(extStampFile) ? readFileSync(extStampFile, 'utf8').trim() : '';
    const outputOk = existsSync(resolve(extDir, '.output/chrome-mv3/manifest.json'));
    if (prev && prev === extFp && outputOk) {
      extSkip = true;
      console.log(`[web-prebuild] extension-build 跳过 扩展源码指纹未变(${extFp.slice(0, 12)})且产物在位`);
    }
  } catch (err) {
    console.warn(`[web-prebuild] extension-build 指纹判定失败(继续正常构建):${err?.message || err}`);
  }
}
if (!extSkip) {
  if (!run('extension-build', pnpm, ['--filter', extFilter, 'build'], { optional: true })) {
    degraded.push('extension-build');
  } else if (extFilter === '@ihui/extension' && extStampFile && extFp) {
    try {
      mkdirSync(dirname(extStampFile), { recursive: true });
      writeFileSync(extStampFile, `${extFp}\n`, 'utf8');
    } catch {}
  }
}
if (!run('sync-downloads', process.execPath, [resolve(root, 'scripts/sync-downloads.mjs'), '--platform=extension'], { optional: true, cwd: webDir })) {
  degraded.push('sync-downloads');
}
}
run('stamp-sw-version', process.execPath, [resolve(root, 'scripts/stamp-sw-version.mjs')], { cwd: webDir });
if (!run('sync-pdfjs-worker', process.execPath, [resolve(webDir, 'scripts/sync-pdfjs-worker.mjs')], { optional: true, cwd: webDir })) {
  degraded.push('sync-pdfjs-worker');
}

if (degraded.length > 0) {
  console.warn(`[web-prebuild] 降级腿: ${degraded.join(', ')} —— 主站构建继续;扩展下载项可能暂时缺失,依赖恢复后自动补齐`);
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
