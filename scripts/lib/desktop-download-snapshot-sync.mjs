// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官网下载页快照(desktop-feed.generated.ts) 跟随桌面端 v2 更新源同号的同步器。
 *
 * 立因(2026-12-31):v2 更新链发版只烘焙 desktop-feed-v2.generated.ts,官网下载页读的
 * desktop-feed.generated.ts 快照要靠人另补 —— 一天连发 1.46.5 / 1.46.6 / 1.46.7 三次都漏,
 * 官网下载页总是慢半拍(历史上还长期停在 1.40.9 那个没有 net-accel 运行时的旧包)。
 * 现在 desktop-feed-v2.mjs 用 --ts-out 烘焙 v2 时会调用本模块,把同目录快照里的 Windows
 * 资产与 updater 条目同步成同一版本号,发版即同号,不再靠手补。
 *
 * 只做文本级最小改写:文件头(版权/水印)与 macOS 等其它资产字节原样保留;
 * 幂等 —— 同版本再跑不改文件、不刷 resolvedAt。
 */

const VERSION_RE = /^[0-9A-Za-z.-]{1,64}$/
const SHA256_RE = /^[0-9a-f]{64}$/

/** 比较两个点分数字版本(a>b 返回 1,a<b 返回 -1,相等 0)。 */
function compareVersions(a, b) {
  const pa = String(a)
    .split('.')
    .map((x) => Number.parseInt(x, 10) || 0)
  const pb = String(b)
    .split('.')
    .map((x) => Number.parseInt(x, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pa[i] || 0) - (pb[i] || 0)
    if (d !== 0) return d > 0 ? 1 : -1
  }
  return 0
}

/** 校验 v2 feed 必备字段(防半截/伪造 feed 把快照写坏),返回规整后的值。 */
function normalizeFeed(feed) {
  const version = String(feed?.version ?? '').trim()
  const payload = feed?.payload ?? {}
  const url = String(payload.url ?? '').trim()
  const signature = String(payload.signature ?? '').trim()
  const sha256 = String(payload.sha256 ?? '').trim()
  const size = Number(payload.size)
  if (!VERSION_RE.test(version)) throw new Error(`非法版本号：${version}`)
  if (!/^https:\/\//.test(url)) throw new Error(`payload.url 必须是 https：${url}`)
  if (!url.includes('-windows-x86_64.zip')) {
    throw new Error(`payload.url 不是 Windows zip 载荷：${url}`)
  }
  if (!signature) throw new Error('payload.signature 为空')
  if (!SHA256_RE.test(sha256)) throw new Error(`payload.sha256 非 64 位小写十六进制：${sha256}`)
  if (!Number.isInteger(size) || size <= 0) throw new Error(`payload.size 非法：${payload.size}`)
  for (const [name, v] of [
    ['url', url],
    ['signature', signature],
    ['sha256', sha256],
  ]) {
    if (/['\r\n]/.test(v)) throw new Error(`payload.${name} 含引号或换行，无法安全写入快照`)
  }
  return { version, url, signature, sha256, size }
}

/** 重写官网下载页快照里那一条 Windows 资产行(href/sizeBytes/signature/sha256)。 */
function rewriteAssetLine(line, p) {
  if (
    !/href: '[^']*'/.test(line) ||
    !/sizeBytes: \d+/.test(line) ||
    !/signature: '[^']*'/.test(line)
  ) {
    throw new Error('Windows 资产行结构不可识别，拒绝改写')
  }
  let out = line.replace(/href: '[^']*'/, `href: '${p.url}'`)
  out = out.replace(/sizeBytes: \d+/, `sizeBytes: ${p.size}`)
  out = out.replace(/signature: '[^']*'/, `signature: '${p.signature}'`)
  if (/sha256: '[^']*'/.test(out)) out = out.replace(/sha256: '[^']*'/, `sha256: '${p.sha256}'`)
  else out = out.replace(/(signature: '[^']*')\s*\},?\s*$/, `$1, sha256: '${p.sha256}' },`)
  return out
}

/** 重写 updaterPlatforms 里的 'windows-x86_64' 条目(url/signature/size/sha256)。 */
function rewriteUpdaterLine(line, p) {
  if (!/url: '[^']*'/.test(line) || !/signature: '[^']*'/.test(line)) {
    throw new Error('windows-x86_64 更新器条目结构不可识别，拒绝改写')
  }
  let out = line.replace(/url: '[^']*'/, `url: '${p.url}'`)
  out = out.replace(/signature: '[^']*'/, `signature: '${p.signature}'`)
  const hasSize = /\bsize: \d+/.test(out)
  const hasSha = /sha256: '[^']*'/.test(out)
  if (hasSize) out = out.replace(/\bsize: \d+/, `size: ${p.size}`)
  if (hasSha) out = out.replace(/sha256: '[^']*'/, `sha256: '${p.sha256}'`)
  if (!hasSize || !hasSha) {
    // 历史快照可能没有 size/sha256 字段:在原条目收尾前补齐(保留原有尾逗号)
    const adds = []
    if (!hasSize) adds.push(`size: ${p.size}`)
    if (!hasSha) adds.push(`sha256: '${p.sha256}'`)
    const tail = out.match(/\s*\},?\s*$/)
    if (!tail) throw new Error('windows-x86_64 更新器条目缺少收尾括号')
    const trailingComma = /,\s*$/.test(tail[0]) ? ',' : ''
    out = `${out.slice(0, tail.index)}, ${adds.join(', ')} }${trailingComma}`
  }
  return out
}

/** 从 openIdx 的 '{' 起找到配对的 '}' 下标(跳过字符串字面量里的括号)。 */
function findObjectEnd(text, openIdx) {
  let depth = 0
  let quote = ''
  for (let i = openIdx; i < text.length; i += 1) {
    const ch = text[i]
    if (quote) {
      if (ch === '\\') i += 1
      else if (ch === quote) quote = ''
      continue
    }
    if (ch === "'" || ch === '"') quote = ch
    else if (ch === '{') depth += 1
    else if (ch === '}') {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return -1
}

/** 在多行对象收尾 '}' 前补字段(保持缩进与尾逗号风格,用于历史缺字段快照)。 */
function insertFieldsBeforeClose(block, fields) {
  const closeIdx = block.lastIndexOf('}')
  if (closeIdx < 0) throw new Error('条目缺少收尾括号')
  const headRaw = block.slice(0, closeIdx)
  const closeIndentMatch = headRaw.match(/\n([ \t]*)$/)
  const closeIndent = closeIndentMatch ? closeIndentMatch[1] : ''
  const fieldIndentMatch = block.match(/\n([ \t]+)(?:href|url):/)
  const fieldIndent = fieldIndentMatch ? fieldIndentMatch[1] : `${closeIndent}  `
  let head = headRaw.replace(/\s*$/, '')
  if (!/,$/.test(head)) head += ','
  return `${head}\n${fields.map((f) => `${fieldIndent}${f}`).join('\n')}\n${closeIndent}}`
}

/** 多行(Prettier 排版)的 Windows 资产块改写:保留原有换行/缩进,只替换字段值。 */
function rewriteAssetBlockMultiline(block, p) {
  if (
    !/href:\s*'[^']*'/.test(block) ||
    !/sizeBytes:\s*\d+/.test(block) ||
    !/signature:\s*'[^']*'/.test(block)
  ) {
    throw new Error('Windows 资产块结构不可识别，拒绝改写')
  }
  let out = block.replace(/(href:\s*)'[^']*'/, (_, pre) => `${pre}'${p.url}'`)
  out = out.replace(/(sizeBytes:\s*)\d+/, (_, pre) => `${pre}${p.size}`)
  out = out.replace(/(signature:\s*)'[^']*'/, (_, pre) => `${pre}'${p.signature}'`)
  if (/sha256:\s*'[^']*'/.test(out)) {
    out = out.replace(/(sha256:\s*)'[^']*'/, (_, pre) => `${pre}'${p.sha256}'`)
  } else {
    out = insertFieldsBeforeClose(out, [`sha256: '${p.sha256}',`])
  }
  return out
}

/** 多行(Prettier 排版)的 windows-x86_64 更新器块改写:只替换字段值/缺字段补行。 */
function rewriteUpdaterBlockMultiline(block, p) {
  if (!/url:\s*'[^']*'/.test(block) || !/signature:\s*'[^']*'/.test(block)) {
    throw new Error('windows-x86_64 更新器块结构不可识别，拒绝改写')
  }
  let out = block.replace(/(url:\s*)'[^']*'/, (_, pre) => `${pre}'${p.url}'`)
  out = out.replace(/(signature:\s*)'[^']*'/, (_, pre) => `${pre}'${p.signature}'`)
  const hasSize = /\bsize:\s*\d+/.test(out)
  const hasSha = /sha256:\s*'[^']*'/.test(out)
  if (hasSize) out = out.replace(/(\bsize:\s*)\d+/, (_, pre) => `${pre}${p.size}`)
  if (hasSha) out = out.replace(/(sha256:\s*)'[^']*'/, (_, pre) => `${pre}'${p.sha256}'`)
  if (!hasSize || !hasSha) {
    const adds = []
    if (!hasSize) adds.push(`size: ${p.size},`)
    if (!hasSha) adds.push(`sha256: '${p.sha256}',`)
    out = insertFieldsBeforeClose(out, adds)
  }
  return out
}

/**
 * 把官网下载页快照文本同步到 v2 更新源版本。
 * @param {string} text desktop-feed.generated.ts 原文
 * @param {{version: string, payload: {url: string, size: number, sha256: string, signature: string}}} feed v2 feed
 * @param {{now?: Date}} [opts]
 * @returns {{changed: boolean, reason: string, text: string, fromVersion: string, toVersion: string}}
 */
export function syncDownloadSnapshotText(text, feed, opts = {}) {
  if (typeof text !== 'string' || !text) throw new Error('快照文本为空')
  if (!text.includes('export const DESKTOP_FEED')) throw new Error('快照文本缺少 DESKTOP_FEED 导出')
  const p = normalizeFeed(feed)
  const curMatch = text.match(/export const DESKTOP_FEED[\s\S]*?\n\s*version: '([^']+)'/)
  if (!curMatch) throw new Error('快照文本读不出版本号')
  const fromVersion = curMatch[1]

  const cmp = compareVersions(p.version, fromVersion)
  if (cmp < 0) {
    return {
      changed: false,
      reason: 'snapshot-newer',
      text,
      fromVersion,
      toVersion: fromVersion,
    }
  }

  const lines = text.split('\n')
  const assetIdx = lines.findIndex(
    (l) =>
      /^\s*\{\s*href:/.test(l) &&
      (l.includes("format: 'Windows ZIP'") || l.includes('windows-x86_64.zip')),
  )
  const updaterIdx = lines.findIndex((l) => /^\s*'windows-x86_64':\s*\{/.test(l))
  // 单行老形态:沿用逐行改写(错误文案与输出格式与历史测试逐字节一致);
  // Prettier 排版后的多行形态:按对象块边界定位后改写块内字段(2026-12-31 修)。
  const singleLine =
    assetIdx >= 0 &&
    updaterIdx >= 0 &&
    lines[assetIdx].includes('signature:') &&
    lines[assetIdx].includes('sizeBytes:') &&
    lines[updaterIdx].includes('signature:') &&
    lines[updaterIdx].includes('url:')
  let next
  if (singleLine) {
    const out = [...lines]
    out[assetIdx] = rewriteAssetLine(out[assetIdx], p)
    out[updaterIdx] = rewriteUpdaterLine(out[updaterIdx], p)
    next = out.join('\n')
  } else {
    const updaterMatch = text.match(/'windows-x86_64'\s*:\s*\{/)
    if (!updaterMatch) throw new Error('快照文本找不到 windows-x86_64 更新器条目')
    const updaterOpen = updaterMatch.index + updaterMatch[0].lastIndexOf('{')
    const updaterEnd = findObjectEnd(text, updaterOpen)
    if (updaterEnd < 0) throw new Error('windows-x86_64 更新器条目缺少收尾括号')
    const head = text.slice(0, updaterMatch.index)
    const markerMatch =
      head.match(/format:\s*'Windows ZIP'/) || head.match(/href:\s*'[^']*windows-x86_64\.zip'/)
    if (!markerMatch) throw new Error('快照文本找不到 Windows 资产行')
    const assetMarkerIdx = markerMatch.index
    const assetOpen = head.lastIndexOf('{', assetMarkerIdx)
    const assetEnd = assetOpen >= 0 ? findObjectEnd(text, assetOpen) : -1
    if (assetOpen < 0 || assetEnd < 0) throw new Error('Windows 资产块缺少收尾括号')
    const assetBlock = text.slice(assetOpen, assetEnd + 1)
    const updaterBlock = text.slice(updaterOpen, updaterEnd + 1)
    if (!assetBlock.includes('\n') || !updaterBlock.includes('\n')) {
      if (assetIdx < 0) throw new Error('快照文本找不到 Windows 资产行')
      if (updaterIdx < 0) throw new Error('快照文本找不到 windows-x86_64 更新器条目')
      const out = [...lines]
      out[assetIdx] = rewriteAssetLine(out[assetIdx], p)
      out[updaterIdx] = rewriteUpdaterLine(out[updaterIdx], p)
      next = out.join('\n')
    } else {
      const newAsset = rewriteAssetBlockMultiline(assetBlock, p)
      const newUpdater = rewriteUpdaterBlockMultiline(updaterBlock, p)
      next =
        text.slice(0, assetOpen) +
        newAsset +
        text.slice(assetEnd + 1, updaterOpen) +
        newUpdater +
        text.slice(updaterEnd + 1)
    }
  }

  if (cmp > 0) {
    const bump = (re, repl, label) => {
      if (!re.test(next)) throw new Error(`快照文本找不到${label}字段`)
      next = next.replace(re, repl)
    }
    bump(/^(\s*)version: '[^']*',\s*$/m, `$1version: '${p.version}',`, ' version ')
    bump(
      /^(\s*)resolvedFromTag: '[^']*',\s*$/m,
      `$1resolvedFromTag: 'desktop-v${p.version}',`,
      ' resolvedFromTag ',
    )
    const now = opts.now instanceof Date ? opts.now : new Date()
    bump(/^(\s*)resolvedAt: '[^']*',\s*$/m, `$1resolvedAt: '${now.toISOString()}',`, ' resolvedAt ')
  }

  const changed = next !== text
  return {
    changed,
    reason: changed ? (cmp > 0 ? 'updated' : 'fields-updated') : 'already-synced',
    text: next,
    fromVersion,
    toVersion: p.version,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
