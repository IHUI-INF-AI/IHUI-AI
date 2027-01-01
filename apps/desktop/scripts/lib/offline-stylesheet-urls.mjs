// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// 桌面端离线壳同步的样式表 URL 判据单一真相源。
//
// 背景(2027-01-01):线上入口 https://www.aizhs.top/ 会 302 到边缘节点
// https://fast.aizhs.top:8443/,页面里的 <link rel="stylesheet" href="/__edge/css/..."> 是相对路径。
// 旧版 autoCheck 既写死 /_next/static/css/* 前缀,又拿重定向前的 SOURCE_URL 解析相对 href;
// 抓取端(Playwright 的 el.href)得到的是重定向后的绝对 URL,于是 local 与 remote 永远不相等,
// 每次桌面端构建都误判换版重抓。此处统一按「最终响应 URL」解析并去重排序,抓取与核对共用一套判据。

function readAttribute(tag, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')
  const m = re.exec(tag)
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : ''
}

/** 从 HTML 提取全部 <link rel="stylesheet" href> 并在给定基准 URL 上解析为绝对地址(去重排序)。 */
export function extractStylesheetUrls(html, baseUrl) {
  const base = String(baseUrl || '')
  const out = []
  for (const tag of String(html || '').matchAll(/<link\b[^>]*>/gi)) {
    const rel = readAttribute(tag[0], 'rel')
    if (!rel || !rel.toLowerCase().split(/\s+/).includes('stylesheet')) continue
    const href = readAttribute(tag[0], 'href')
    if (!href) continue
    try {
      out.push(new URL(href, base).href)
    } catch {
      // 无效 href 忽略,由调用方以「remote 为空 ⇒ 需重抓」处理,不把畸形链接带进版本判据。
    }
  }
  return [...new Set(out)].sort()
}

/** 把已保存的 cssUrls(可能是相对或绝对地址)按同一基准归一化,用于与当前线上集合比对。 */
export function normalizeStylesheetUrls(urls, baseUrl) {
  const base = String(baseUrl || '')
  const out = []
  for (const raw of Array.isArray(urls) ? urls : []) {
    if (!raw) continue
    try {
      out.push(new URL(String(raw), base).href)
    } catch {
      // 同上:畸形历史值直接跳过。
    }
  }
  return [...new Set(out)].sort()
}

/** 样式表版本键 = pathname + search(忽略 www / 边缘节点域名与端口差异;同一路径即同一构建产物)。 */
function stylesheetVersionKey(raw, baseUrl) {
  try {
    const u = new URL(String(raw), String(baseUrl || ''))
    return `${u.pathname}${u.search}`
  } catch {
    return null
  }
}

/** 两个样式表集合是否表示同一版(按路径+查询串比较,空集合永不算同版,必须触发重抓)。 */
export function sameStylesheetUrls(a, b, baseUrl) {
  const toKeys = (list) =>
    [...new Set((Array.isArray(list) ? list : []).map((u) => stylesheetVersionKey(u, baseUrl)).filter(Boolean))].sort()
  const left = toKeys(a)
  const right = toKeys(b)
  return left.length > 0 && left.length === right.length && left.every((u, i) => u === right[i])
}
