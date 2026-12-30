// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 下载栏外部链接不落「白页」回归锁(2026-12-30)。
 *
 * 病象(李总反馈):下载栏里的安卓安装包点了之后「下载不了、白页」。
 * 根因:
 *  ① 侧栏下载项对所有外链无条件 `window.open(href, '_blank')` —— 桌面壳主窗
 *     没有新窗口回调,WebView2 会把 window.open 直接拦掉(点了没反应);
 *  ② 浏览器里给带 Content-Disposition 的附件新开标签页,只会留下一个空白页;
 *  ③ 下载详情卡片的 `<a target="_blank">` 在桌面壳里同样被拦。
 * 判据:
 *  - 侧栏与详情卡片的桌面端都必须走统一的 openExternalUrl(shell → 系统浏览器);
 *  - 安卓安装包在普通浏览器里必须同页发起下载,不得再 open 空白标签页。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const SIDEBAR = readFileSync(join(HERE, '..', 'SidebarUserRow.tsx'), 'utf8')
const ASSET_CARD = readFileSync(
  join(HERE, '..', '..', 'download', 'DownloadAssetCard.tsx'),
  'utf8',
)

describe('下载栏外链不落白页', () => {
  it('① 侧栏下载项:桌面端走 openExternalUrl,浏览器里安卓包同页下载', () => {
    expect(SIDEBAR).toMatch(/import\s*\{[^}]*openExternalUrl[^}]*\}\s*from\s*'@\/lib\/tauri-bridge'/)
    expect(SIDEBAR).toContain('if (isTauri()) {\n              void openExternalUrl(href)')
    expect(SIDEBAR).toContain("else if (dl.platform === 'android-apk') {")
    expect(SIDEBAR).toContain('window.location.assign(href)')
  })

  it('② 下载详情卡片:桌面端与安卓包同样不走被拦的 target=_blank', () => {
    expect(ASSET_CARD).toMatch(/import\s*\{[^}]*openExternalUrl[^}]*\}\s*from\s*'@\/lib\/tauri-bridge'/)
    expect(ASSET_CARD).toContain('void openExternalUrl(new URL(legHref, window.location.origin).toString())')
    expect(ASSET_CARD).toContain("if (platform === 'android-apk') {")
    expect(ASSET_CARD).toContain('window.location.assign(legHref)')
  })
})
