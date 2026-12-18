// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 免费额度雷达 —— 抓取与页面解析（雷达与巡查共用）。
 *
 * 为什么单独抽出来：上架要抓厂商页取原话、巡查要再抓一次比对，两处必须用同一套
 * 解析口径；各写一份迟早出现「上架时能取到、巡查时取不到」的假失配。
 */

import { Agent, fetch as undiciFetch } from 'undici'
import * as cheerio from 'cheerio'

const FETCH_TIMEOUT_MS = 20_000
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'

/** 国内厂商页面直连，不跟随进程级代理。 */
const directDispatcher = new Agent({
  connect: { timeout: 12_000 },
  keepAliveTimeout: 60_000,
})

/** 抓取单页，带超时与单次重试。 */
export async function fetchHtmlDirect(url: string): Promise<string> {
  let lastErr: unknown
  for (let attempt = 1; attempt <= 2; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
    try {
      const res = await undiciFetch(url, {
        signal: controller.signal,
        dispatcher: directDispatcher,
        headers: {
          'User-Agent': UA,
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Encoding': 'gzip, deflate, br',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.6',
        },
      } as Parameters<typeof undiciFetch>[1])
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.text()
    } catch (err) {
      lastErr = err
    } finally {
      clearTimeout(timer)
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr))
}

/** 去掉脚本样式与压缩空白后的正文。 */
export function readablePageText(html: string): string {
  const $ = cheerio.load(html)
  const cloned = $('body').clone()
  cloned.find('script,style,noscript,svg,iframe').remove()
  return cloned.text().replace(/\s+/g, ' ').trim()
}

/** 页面抽出来的一条候选。 */
export interface PageItem {
  title: string
  url: string
  text: string
}

/**
 * 从页面里抽候选条目。
 *
 * 两种口径都要：链接粒度（链接文字 + 父级两层上下文）捞活动入口，
 * 整页正文一条兜召回 —— 实测大量厂商把「免费额度 / 赠金 / 代金券」写在正文里，
 * 链接文字全是「产品」「定价」「文档」这类无信息词，只按链接抽会整站零命中。
 * 只保留与信源同域（含子域）的链接，挡掉导航跳第三方带来的噪声。
 */
export function extractPageItems(html: string, baseUrl: string, maxItems = 24): PageItem[] {
  const $ = cheerio.load(html)
  const pageTitle = ($('title').first().text() || '').trim()
  const origin = new URL(baseUrl)
  const baseHost = origin.hostname.replace(/^www\./, '')
  const items: PageItem[] = []
  const seen = new Set<string>()
  const pageText = readablePageText(html)

  // 整页条目固定占一格，避免被链接条目挤满后丢掉正文里的额度说明。
  const linkLimit = pageText.length >= 200 ? Math.max(1, maxItems - 1) : maxItems

  $('a[href]').each((_, el) => {
    if (items.length >= linkLimit) return
    const href = ($(el).attr('href') ?? '').trim()
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return
    let absolute: URL
    try {
      absolute = new URL(href, baseUrl)
    } catch {
      return
    }
    if (!/^https?:$/.test(absolute.protocol)) return
    const host = absolute.hostname.replace(/^www\./, '')
    if (host !== baseHost && !host.endsWith(`.${baseHost}`)) return
    absolute.hash = ''
    const url = absolute.toString()
    if (seen.has(url)) return

    const linkText = ($(el).text() || '').replace(/\s+/g, ' ').trim()
    if (linkText.length < 6) return
    const context = ($(el).parent().parent().text() || '').replace(/\s+/g, ' ').trim()
    seen.add(url)
    items.push({ title: linkText.slice(0, 200), url, text: `${linkText} ${context}`.slice(0, 600) })
  })

  // 整页正文优先入列；页面几乎是空壳（<200 字）时才退回「够长就整页一条」的老口径。
  if (pageText.length >= 200 || (items.length === 0 && pageText.length >= 20)) {
    items.push({
      title: (pageTitle || origin.hostname).slice(0, 200),
      url: baseUrl,
      text: pageText.slice(0, 1800),
    })
  }
  return items
}

/**
 * 从页面里抽客户端深链（例如 workbuddy://）。
 *
 * 只认自定义协议：http(s)、data、javascript 都不算，file/mailto/tel 这类也不是「唤起客户端」。
 * 抽不到就返回 null——宁可不给唤起按钮，也不要给一个点了没反应的假按钮。
 */
export function extractDeepLink(html: string): string | null {
  const candidates = html.match(/[a-z][a-z0-9+.-]{1,20}:\/\/[^\s"'<>)\\]*/gi) ?? []
  for (const raw of candidates) {
    const link = raw.trim()
    const scheme = link.slice(0, link.indexOf(':')).toLowerCase()
    if (
      [
        'http',
        'https',
        'data',
        'javascript',
        'file',
        'mailto',
        'tel',
        'ftp',
        'ws',
        'wss',
        'blob',
      ].includes(scheme)
    ) {
      continue
    }
    // 太短的协议头多半是正文里的误命中（如 `a://` 这种占位符）
    if (link.length < scheme.length + 5) continue
    return link.slice(0, 300)
  }
  return null
}

/**
 * 从页面里抽官网下载页。
 *
 * 只认同域（含子域）的链接：跳到第三方应用商店、或者某个不相干博客的「下载」链接，
 * 都不是「厂商官网下载页」，拿来兜底只会把用户带偏。
 */
export function extractDownloadUrl(html: string, baseUrl: string): string | null {
  const $ = cheerio.load(html)
  const baseHost = new URL(baseUrl).hostname.replace(/^www\./, '').toLowerCase()
  let found: string | null = null
  $('a[href]').each((_, el) => {
    if (found) return
    const href = ($(el).attr('href') ?? '').trim()
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return
    const text = ($(el).text() || '').replace(/\s+/g, ' ').trim()
    if (!/(download|下载|客户端|桌面端|desktop)/i.test(`${href} ${text}`)) return
    let abs: URL
    try {
      abs = new URL(href, baseUrl)
    } catch {
      return
    }
    if (!/^https?:$/.test(abs.protocol)) return
    const host = abs.hostname.replace(/^www\./, '').toLowerCase()
    if (host !== baseHost && !host.endsWith(`.${baseHost}`)) return
    found = abs.toString()
  })
  return found
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
