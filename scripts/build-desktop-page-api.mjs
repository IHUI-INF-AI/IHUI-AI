// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成桌面端 WebView2 初始化脚本 `apps/desktop/src-tauri/resources/ihui-page-api.js`。
 *
 * 唯一实现源是 `@ihui/dom-actions` 的页内 API（CLI/Chrome 扩展/桌面内置浏览器共用同一套
 * 快照与句柄语义，端内不复制第二份规则）。必须先生成 `@ihui/dom-actions` 的 dist：
 *   pnpm --filter @ihui/dom-actions build
 * 再运行：
 *   node scripts/build-desktop-page-api.mjs          # 写资源
 *   node scripts/build-desktop-page-api.mjs --check  # 只校验是否与共享包一致
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distEntry = path.join(root, 'packages/dom-actions/dist/index.js')
const target = path.join(root, 'apps/desktop/src-tauri/resources/ihui-page-api.js')

if (!fs.existsSync(distEntry)) {
  console.error('[desktop-page-api] 缺少 packages/dom-actions/dist，先运行 pnpm --filter @ihui/dom-actions build')
  process.exit(2)
}

const { buildPageApiOptions, pageApiInstallerSource, wrapInstallerSource } = await import(
  pathToFileURL(distEntry).href
)

const opts = buildPageApiOptions('__IHUI_SCOPE__')
const expr = wrapInstallerSource(pageApiInstallerSource(), '__IHUI_OPTS__')
const optsJson = JSON.stringify(opts).replace('"__IHUI_SCOPE__"', 'scope')
const output = [
  '// GENERATED FILE — 由 scripts/build-desktop-page-api.mjs 从 @ihui/dom-actions 生成，禁止手改。',
  '// 桌面端 WebView2 窗口初始化脚本：把共享页内核（语义快照 + 活句柄 API）装到每个文档（含跨域 iframe）。',
  '(function () {',
  '  try {',
  '    var useLex = false;',
  '    try { useLex = (typeof __ihuiLexical !== "undefined" && __ihuiLexical === true); } catch (e) {}',
  '    if (window.top !== window) __ihuiFrameAssist = true;',
  '    var scope = "";',
  '    try {',
  '      var pool = "abcdefghijklmnopqrstuvwxyz0123456789";',
  '      var bytes = new Uint8Array(8);',
  '      if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);',
  '      for (var i = 0; i < bytes.length; i++) scope += pool.charAt(bytes[i] % pool.length);',
  '    } catch (e) { scope = String(Date.now()) + String(Math.random()).slice(2, 6); }',
  `    var __IHUI_OPTS__ = ${optsJson};`,
  '    if (useLex) { try { if (__ihuiPageApiV1 && !globalThis.__ihuiPageApiV1) globalThis.__ihuiPageApiV1 = __ihuiPageApiV1; } catch (e) {} }',
  `    var result = ${expr};`,
  '    if (useLex) { try { __ihuiPageApiV1 = globalThis.__ihuiPageApiV1 || __ihuiPageApiV1 || null; delete globalThis.__ihuiPageApiV1; } catch (e) {} }',
  '    __ihuiAgentPageApiInstall = result;',
  '  } catch (e) {',
  '    __ihuiAgentPageApiError = String((e && e.message) || e);',
  '  }',
  '})();',
  '',
].join('\n')

if (process.argv.includes('--check')) {
  if (!fs.existsSync(target)) {
    console.error('[desktop-page-api] 资源不存在，请运行 node scripts/build-desktop-page-api.mjs')
    process.exit(1)
  }
  const current = fs.readFileSync(target, 'utf8')
  if (current !== output) {
    console.error('[desktop-page-api] 资源与 @ihui/dom-actions 不一致，请重新生成')
    process.exit(1)
  }
  console.log('[desktop-page-api] OK，与共享包一致')
  process.exit(0)
}

fs.mkdirSync(path.dirname(target), { recursive: true })
fs.writeFileSync(target, output, 'utf8')
console.log(`[desktop-page-api] 已生成 ${path.relative(root, target)} (${output.length} 字符)`)