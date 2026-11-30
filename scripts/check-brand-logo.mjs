#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/**
 * 项目品牌图标统一官方 Logo 守门(2026-11-30 立,blocking)。
 *
 * 背景:离线页、移动端图标、AI 世界应用图标曾多次回潮成“智”字纯文字占位图 ——
 *   根因不是页面手改,而是生成器把占位图当品牌源(favicon.svg / logo-icon.svg)。
 * 判据(任一不通过 exit 1):
 *   1) 官方 Logo 唯一源 = apps/web/public/images/logo.png 存在且非空;
 *   2) 项目自有品牌图标 SVG 必须内嵌同一张官方 Logo,且不得出现 <text> 文字标;
 *   3) 离线页成品官方 Logo ≥ 2 处(AI 面板头图 + 空态头像),且不得出现 <text> 元素;
 *   4) 移动端图标生成器必须读 images/logo.png,禁止回退 favicon.svg / logo-icon.svg;
 *   5) 带“智汇 AI”/“智汇AI社区”底部文字的组合锁已废弃:RN/Web 副本不得存在,
 *      RN 登录页必须改用纯图标 assets/images/logo.png。
 * 取证面:默认 worktree;guardian 传 --staged / --head,统一走 scripts/lib/face-reader.mjs。
 * 退出码:0 = 全部合规;1 = 违规;2 = 官方 Logo 取不到(未判定)。
 */
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { catBatch, catBatchBinary, readWorktreeFile, selectFace } from './lib/face-reader.mjs'

const ROOT = process.env.IHUI_GUARDIAN_ROOT || resolve(dirname(fileURLToPath(import.meta.url)), '..')
const picked = selectFace({
  staged: process.argv.includes('--staged'),
  worktree: process.argv.includes('--worktree'),
  def: 'worktree',
})
if (picked.error) {
  console.error(`[brand-logo] ❌ 未判定:${picked.error}`)
  process.exit(2)
}
const FACE = picked.face

/** 按判定面读文本;取不到返回 null。 */
function readText(rel) {
  if (FACE === 'worktree') return readWorktreeFile(ROOT, rel)
  const spec = FACE === 'head' ? `HEAD:${rel}` : `:${rel}`
  return catBatch(ROOT, [spec]).get(spec) ?? null
}

/** 官方 PNG 只用于比对 base64;staged/head 走 blob,worktree 走索引(人工档)。 */
function readPng(rel) {
  const spec = FACE === 'head' ? `HEAD:${rel}` : `:${rel}`
  return catBatchBinary(ROOT, [spec]).get(spec) ?? null
}

const failures = []

try {
  const ICON_REL = 'apps/web/public/images/logo-icon.svg'
  const iconText = readText(ICON_REL)
  if (!iconText) {
    console.error(`[brand-logo] ❌ 未判定:面=${FACE} 读不到 ${ICON_REL}`)
    process.exit(2)
  }
  const uriMatch = iconText.match(/data:image\/png;base64,[A-Za-z0-9+/=]+/)
  if (!uriMatch) {
    console.error(`[brand-logo] ❌ ${ICON_REL} 未内嵌任何 PNG 品牌图,无法确定统一官方 Logo`)
    process.exit(1)
  }
  const officialUri = uriMatch[0]
  const png = readPng('apps/web/public/images/logo.png')
  if (png) {
    const pngUri = `data:image/png;base64,${png.toString('base64')}`
    if (pngUri !== officialUri) {
      failures.push(`${ICON_REL} 内嵌图与 apps/web/public/images/logo.png 不一致`)
    }
  } else if (FACE !== 'worktree') {
    console.error('[brand-logo] ❌ 未判定:取不到 apps/web/public/images/logo.png')
    process.exit(2)
  }

  const SVG_ASSETS = [
    ICON_REL,
    'apps/web/public/favicon.svg',
    'apps/web/public/icon.svg',
    'apps/web/public/brands/ai-world/apps/ihui-ai.svg',
  ]
  for (const rel of SVG_ASSETS) {
    const text = readText(rel)
    if (!text) {
      failures.push(`缺文件: ${rel}`)
      continue
    }
    if (/<text[\s>]/i.test(text)) {
      failures.push(`${rel}: 出现 <text> 纯文字图标 —— 项目品牌图标只允许统一官方 Logo`)
    }
    if (!text.includes(officialUri)) {
      failures.push(`${rel}: 未内嵌统一官方 Logo —— 禁止散装图标`)
    }
  }

  const BANNED_BRAND_ASSETS = [
    'apps/mobile-rn/assets/images/logo.svg',
    'apps/web/public/images/common/promotion-logo.svg',
  ]
  for (const rel of BANNED_BRAND_ASSETS) {
    if (readText(rel)) {
      failures.push(`${rel}: 带文字组合 Logo 已废弃,必须删除,统一改用纯图标 logo.png`)
    }
  }

  const LOGIN = 'apps/mobile-rn/src/screens/LoginScreen.tsx'
  const login = readText(LOGIN)
  if (!login) {
    failures.push(`缺文件: ${LOGIN}`)
  } else {
    if (login.includes('assets/images/logo.svg') || login.includes('promotion-logo')) {
      failures.push(`${LOGIN}: 仍引用已废弃的带文字组合 Logo`)
    }
    if (!login.includes("require('../../assets/images/logo.png')")) {
      failures.push(`${LOGIN}: 页头未引用统一纯图标 assets/images/logo.png`)
    }
    if (!/logoNode=\{[\s\S]{0,160}<Image/.test(login)) {
      failures.push(`${LOGIN}: logoNode 未改用纯图标 <Image>`)
    }
  }

  const OFFLINE = 'apps/desktop/src-tauri/offline/index.html'
  const html = readText(OFFLINE)
  if (!html) {
    failures.push(`缺文件: ${OFFLINE}`)
  } else {
    const uses = html.split(`src="${officialUri}"`).length - 1
    if (uses < 2) failures.push(`离线页官方 Logo 注入 ${uses} 处,低于 2 处(头图 + 空态头像)`)
    if (/<text[\s>]/i.test(html)) failures.push('离线页出现 <text> 纯文字图标 —— 必须使用统一官方 Logo')
  }

  const BUILD = 'apps/desktop/scripts/build-offline-page.mjs'
  const build = readText(BUILD)
  if (!build) {
    failures.push(`缺文件: ${BUILD}`)
  } else {
    if (!/const\s+logoIcon\s*=\s*logoPng/.test(build)) {
      failures.push(`${BUILD}: 离线页 {{LOGO_ICON}} 未固定为官方 logoPng`)
    }
    if (!/logoPng\s*=\s*dataUri\(\s*path\.join\([^;]*'images',\s*'logo\.png'/.test(build)) {
      failures.push(`${BUILD}: 官方 Logo 未指向 images/logo.png`)
    }
  }

  const GEN = 'apps/mobile-cap/scripts/gen-assets.mjs'
  const gen = readText(GEN)
  if (!gen) {
    failures.push(`缺文件: ${GEN}`)
  } else {
    if (!/const\s+logoPath\s*=\s*path\.join\([^;]*'images',\s*'logo\.png'/.test(gen)) {
      failures.push(`${GEN}: 未以 images/logo.png 为源`)
    }
  }
} catch (e) {
  console.error(`[brand-logo] ❌ 未判定:面=${FACE} ${e.message}`)
  process.exit(2)
}

if (failures.length) {
  console.error(`[brand-logo] ❌ 品牌图标不合规(${failures.length} 项):`)
  for (const f of failures) console.error(`  - ${f}`)
  console.error('  唯一品牌源:apps/web/public/images/logo.png(黑底蝴蝶 + IHUI INF)')
  console.error('  禁止 <text> 纯文字图标,禁止 favicon.svg / logo-icon.svg 作为品牌源。')
  process.exit(1)
}

console.log(`[brand-logo] ✔ 项目品牌 SVG + 离线页 + 移动端图标源全部使用统一官方 Logo(面=${FACE})`)