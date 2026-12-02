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
export async function fetchHtmlDirect(
  url: string,
  opts: { timeoutMs?: number; retries?: number } = {},
): Promise<string> {
  const timeoutMs = opts.timeoutMs ?? FETCH_TIMEOUT_MS
  const retries = opts.retries ?? 2
  let lastErr: unknown
  for (let attempt = 1; attempt <= retries; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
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

/**
 * 反爬兜底：r.jina.ai 文本代理（返回渲染后的 HTML）。
 *
 * 为什么需要：openai / grok / cursor 这类站在国内直连被 TLS 阻断；本机无头 Edge 过
 * Cloudflare 挑战实测要 70+ 秒、拿到的还是「请稍候」挑战页。jina 用自己的出口与浏览器
 * 渲染，实测 16 秒返回正文。只在静态直连拿不到正文时才走，不把能直连的 URL 扩散给第三方。
 */
export async function fetchViaJina(url: string, timeoutMs = 25_000): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await undiciFetch(`https://r.jina.ai/${url}`, {
      signal: controller.signal,
      dispatcher: directDispatcher,
      headers: { 'User-Agent': UA, Accept: 'text/html', 'X-Return-Format': 'html' },
    } as Parameters<typeof undiciFetch>[1])
    if (!res.ok) throw new Error(`jina HTTP ${res.status}`)
    const body = await res.text()
    return body
  } finally {
    clearTimeout(timer)
  }
}

/** 去掉脚本样式、导航框架与压缩空白后的正文。 */
export function readablePageText(html: string): string {
  const $ = cheerio.load(html)
  const cloned = $('body').clone()
  // nav/header/footer/aside 里是「产品 模型 价格 文档 登录」这类站牌，不是活动内容。
  // 2026-12-01 加：不剔掉它们，整页正文前 1800 字永远被导航占满。
  cloned
    .find('script,style,noscript,svg,iframe,nav,header,footer,aside,[role="navigation"]')
    .remove()
  // HTML 的 .text() 不认块级边界，定价卡片会连成「…免费 Free ¥0每月 500 积分所有功能…」
  // 一整串，句子切分器只能看到一句超长文本。给块级元素与 <br> 补回换行。
  cloned.find('br').replaceWith('\n')
  cloned.find('p,div,li,tr,h1,h2,h3,h4,h5,h6,section,article,ul,ol,table,dd,dt').each((_, el) => {
    $(el).append('\n')
  })
  // 2026-12-03：保留换行。此前把所有空白压成空格，纯文本（llms.txt / markdown）
  // 的结构被压成一整行——「## 免费额度政策」下面的每条 bullet 再也切不出来，
  // WorkBuddy 的免费政策就是这么丢的。只压行内空白与多余空行，段落/列表边界留下。
  return cloned
    .text()
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim()
}

/**
 * 从长正文里取一段围绕关键词的窗口。
 *
 * 只从头截会让「免费额度」被导航和产品介绍挤到 1800 字以外；这里以第一个
 * 羊毛关键词为锚点向前留一点上下文，保证模型看到的是活动段落而不是站牌。
 */
export function keywordWindow(text: string, size: number): string {
  if (text.length <= size) return text
  const keys = [
    '免费',
    '赠送',
    '领取',
    '额度',
    '代金券',
    '体验金',
    '试用',
    '限时',
    'free',
    'credit',
    'quota',
    'trial',
  ]
  const lower = text.toLowerCase()
  const hits = keys.map((k) => lower.indexOf(k.toLowerCase())).filter((i) => i >= 0)
  if (hits.length === 0) return text.slice(0, size)
  const at = Math.min(...hits)
  const start = Math.max(0, at - Math.floor(size / 4))
  return text.slice(start, start + size)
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

  // 扫链接前先剔掉导航框架。不剔的话，每个站牌链接的「父父级上下文」都是同一段
  // 全站菜单，抽出来的 5 条候选长得一模一样（实测硅基活动页就是这样）。
  const $root = $('body').clone()
  $root
    .find('script,style,noscript,svg,iframe,nav,header,footer,aside,[role="navigation"]')
    .remove()

  // 整页条目固定占一格，避免被链接条目挤满后丢掉正文里的额度说明。
  const linkLimit = pageText.length >= 200 ? Math.max(1, maxItems - 1) : maxItems

  $root.find('a[href]').each((_, el) => {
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
      // 用关键词窗口而不是从头截（理由见 keywordWindow 注释）。
      text: keywordWindow(pageText, 1800),
    })
  }
  return items
}

/**
 * RSS/Atom 源解析。
 *
 * 媒体站的 HTML 首页抓出来全是栏目导航，但同一家的 RSS 里每条都是完整文章标题
 * 与摘要，是「新活动被媒体报道」最快出现的地方（实测 IT之家 RSS 60 条里有 9 处
 * 免费/额度字样，而它的 HTML 首页一条都抽不出）。
 */
export function parseRssItems(xml: string, baseUrl: string, maxItems = 20): PageItem[] {
  const $ = cheerio.load(xml, { xmlMode: true })
  const items: PageItem[] = []
  const push = (title: string, link: string, desc: string) => {
    if (items.length >= maxItems) return
    const cleanTitle = title
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (!cleanTitle) return
    const cleanDesc = desc
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    items.push({
      title: cleanTitle.slice(0, 200),
      url: (link || baseUrl).slice(0, 500),
      text: `${cleanTitle} ${cleanDesc}`.slice(0, 900),
    })
  }
  $('item').each((_, el) => {
    push(
      $(el).find('title').first().text(),
      $(el).find('link').first().text(),
      $(el).find('description').first().text(),
    )
  })
  // Atom 格式用的是 entry/content。
  $('entry').each((_, el) => {
    const link = $(el).find('link').first().attr('href') ?? ''
    push(
      $(el).find('title').first().text(),
      link,
      $(el).find('summary').first().text() || $(el).find('content').first().text(),
    )
  })
  return items
}

/** 判断一条信源是不是 RSS/Atom 订阅地址。 */
export function isFeedUrl(url: string): boolean {
  return /(feed|rss|atom)(\b|\/|\.)/i.test(url)
}

/**
 * 判断是不是纯文本文档（GitHub 上的 markdown 清单这类）。
 *
 * 全网免费额度最全的清单不在任何一家官网上，而在 GitHub 仓库的 README 里
 * （cheahjs/free-llm-api-resources 一份就覆盖几十家）。这类地址返回的是纯文本，
 * 拿 HTML 解析器抽只会得到一棵没有链接的树。
 */
export function isMarkdownUrl(url: string): boolean {
  return /\.(md|markdown|txt)(\b|\?|#|$)/i.test(url) || /raw\.githubusercontent\.com/i.test(url)
}

/**
 * 「整篇说明文档」而不是「一列条目」（2026-12-03 立）。
 *
 * `llms.txt` 是给模型读的产品说明：免费政策是 `## 免费额度政策` 底下的几条 bullet，
 * 标题里的「免费」二字只出现在小节名上。按 `##` 切条会把政策拆成
 * 「新用户首登：2300 积分」「每日签到：100 积分/天」这种单独看没有「免费」的碎片，
 * 判定时全部被判成「原文没有免费额度」。这类文档必须整页当一条判。
 */
export function isSingleDocUrl(url: string): boolean {
  return /\/llms(-full)?\.txt(\?|#|$)/i.test(url)
}

/**
 * 把 markdown 按二级标题切成条目：一个 `## Groq` 就是一个条目，
 * 正文取到下一个二级标题之前。清单类仓库正是这个结构，切完一条厂商一条候选。
 */
export function parseMarkdownItems(md: string, baseUrl: string, maxItems = 60): PageItem[] {
  const lines = md.split(/\r?\n/)
  const items: PageItem[] = []
  let title = ''
  let body: string[] = []
  const flush = () => {
    if (!title) return
    const text = body.join(' ').replace(/\s+/g, ' ').trim()
    if (text.length < 10) return
    items.push({
      title: title.slice(0, 200),
      url: baseUrl,
      text: `${title} ${text}`.slice(0, 1200),
    })
  }
  for (const line of lines) {
    const h = line.match(/^#{2,3}\s+(.+)$/)
    if (h) {
      flush()
      title = (h[1] ?? '').replace(/[*`]/g, '').trim()
      body = []
      if (items.length >= maxItems) break
      continue
    }
    if (title) body.push(line.replace(/[*`>|]/g, ' '))
  }
  flush()
  return items.slice(0, maxItems)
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
