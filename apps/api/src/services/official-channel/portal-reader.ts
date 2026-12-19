// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​‌​​‌‌​‍‍​‌​‌‌‌‌​‍‍​‌​​‌‌‌​‍‍​‌​​‌‌​‌‍‍​​‌​‌​​‌‍‍​​‌​‌‌‌​‍‍​​‌​‌‌​​‍‍​​‌​‌‌​​‍‍​‌​‌‌​​​‍‍​‌​‌‌‌‌​‍‍​‌​‌​​‌​‍‍​​‌​‌‌​​‍‍​‌​‌‌​‌​‍‍​‌​‌‌‌‌​‍‍​‌‌​‌‌‌​‍‍​‌​‌​‌‌​‍‍​‌‌​‌​‌​‍‍​​‌​‌​​‍‍​‌​‌‌‌‌​‍‍​‌​​‌‌‌​‍‍​‌​‌‌​‌​‍‍​‌​​‌‌‌​‍‍​‌​‌​​‌​‍‍​‌‌​‌‌​​‍‍​‌​‌‌‌‌​‍‍​​‌‌​‌​‍‍​​‌‌‌​​‍‍​​‌​‌‌​​‍‍​‌​​‌‌​​‍‍​‌​‌‌‌‌​‍‍​‌​‌​‌‌​‍‍​﻿

/**
 * 官方个人网厅只读页面探针(2026-12-20)。
 *
 * 在用户已登录的内置浏览器官方页面里,按业务菜单文字找到“缴费记录/欠费查询/
 * 我的办件/办理进度”等只读页面,抓取正文后恢复原页面。绝不点击提交、保存、
 * 缴费、停保申请等动作按钮,也不改官方页面里的数据。
 */
import { CdpSession, listCdpTargets } from './cdp-client.js'
import { isOfficialChannelUrl, OFFICIAL_CHANNEL_LABELS, type OfficialChannel } from './official-domains.js'
import { classifyOfficialLogin } from './profile-hints.js'

const OFFICIAL_PAGE_TEXT_EXPRESSION = `(() => {
  const chunks = [];
  const seen = new Set();
  const collect = (doc) => {
    if (!doc || seen.has(doc)) return;
    seen.add(doc);
    try { if (doc.body) chunks.push(doc.body.innerText || ''); } catch (e) {}
    try {
      Array.from(doc.querySelectorAll('iframe')).forEach((frame) => {
        try { collect(frame.contentDocument); } catch (e) {}
      });
    } catch (e) {}
  };
  collect(document);
  return chunks.join('\\n').slice(0, 60000);
})()`

const FORBIDDEN_MENU_WORDS = /提交|保存|删除|支付|申报|停保|申请停保|暂停缴费|缴费办理|立即缴费/

function isSafeQueryMenu(text: string): boolean {
  if (!text || text.length > 16) return false
  if (FORBIDDEN_MENU_WORDS.test(text)) return false
  return /查询|记录|明细|进度|办件|结果|欠费|缴费|审核|已办|在办/.test(text)
}

export interface OfficialQueryPage {
  channel: OfficialChannel
  channelLabel: string
  url: string
  title: string
  text: string
  matchedQuery: string | null
}

export interface OfficialQueryReaderResult {
  available: boolean
  loggedIn: boolean
  pages: OfficialQueryPage[]
  sources: string[]
  screenshot: { buffer: Buffer; sourceUrl: string } | null
  message: string
}

export interface OfficialQueryReaderOptions {
  queries: string[]
  /** 命中指定页面正文时抓取当前结果页截图留痕 */
  captureWhenText?: (text: string, url: string) => boolean
}

let portalQueue: Promise<unknown> = Promise.resolve()

/** 官方网厅页面串行访问:多个只读查询/回查同时触发时依次进行,避免互相抢页面 */
export function withOfficialPortalLock<T>(task: () => Promise<T>): Promise<T> {
  const run = portalQueue.then(task, task)
  portalQueue = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

async function readPageInfo(session: CdpSession) {
  return session.evaluate<{ url?: string; title?: string; text?: string }>(
    `(() => ({ url: location.href, title: document.title, text: ${OFFICIAL_PAGE_TEXT_EXPRESSION} }))()`,
  )
}

async function clickQueryMenu(session: CdpSession, query: string): Promise<boolean> {
  if (!isSafeQueryMenu(query)) return false
  const result = await session.evaluate<string>(
    `(() => {
      const clean = (value) => String(value || '').replace(/\\s+/g, ' ').trim();
      const visible = (el) => {
        try {
          const style = getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden') return false;
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        } catch (e) { return false; }
      };
      const docs = [document];
      try {
        Array.from(document.querySelectorAll('iframe')).forEach((frame) => {
          try { if (frame.contentDocument) docs.push(frame.contentDocument); } catch (e) {}
        });
      } catch (e) {}
      const want = clean(${JSON.stringify(query)});
      const nodes = [];
      for (const doc of docs) {
        try {
          nodes.push(...Array.from(doc.querySelectorAll('a,button,[role=menuitem],[role=tab],li,span,div,p')));
        } catch (e) {}
      }
      let best = null;
      let bestScore = 1e9;
      for (const el of nodes) {
        if (!visible(el)) continue;
        const text = clean(el.innerText || el.textContent || '');
        if (!text || text.length > want.length + 10) continue;
        if (!text.includes(want)) continue;
        const tag = (el.tagName || '').toLowerCase();
        const role = el.getAttribute('role') || '';
        let score = text.length;
        if (text === want) score -= 500;
        if (tag === 'a' || tag === 'button' || role === 'menuitem' || role === 'tab') score -= 200;
        if (el.closest('a,button,[role=menuitem],[role=tab]')) score -= 100;
        if (score < bestScore) { best = el; bestScore = score; }
      }
      if (!best) return 'MISSING';
      const target = best.closest('a,button,[role=menuitem],[role=tab],li') || best;
      try { target.scrollIntoView({ block: 'center' }); } catch (e) {}
      target.click();
      return 'OK';
    })()`,
  ).catch(() => 'MISSING')
  return result === 'OK'
}

async function wait(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * 在已登录的人社/医保个人网厅中打开只读查询页并读取正文。
 * 只点击菜单类元素;结束后恢复用户原来的页面地址。
 */
export async function readOfficialQueryPages(
  options: OfficialQueryReaderOptions,
): Promise<OfficialQueryReaderResult> {
  return withOfficialPortalLock(async () => {
    const targets = await listCdpTargets()
    const pages: OfficialQueryPage[] = []
    const sources: string[] = []
    let available = false
    let loggedIn = false
    let screenshot: { buffer: Buffer; sourceUrl: string } | null = null
    const seenKeys = new Set<string>()

    for (const channel of ['hrss', 'medical'] as const) {
      const channelTargets = targets
        .filter((target) => target.type === 'page' && isOfficialChannelUrl(channel, target.url))
        .slice(0, 2)
      if (channelTargets.length > 0) available = true
      for (const target of channelTargets) {
        let session: CdpSession | null = null
        let navigated = false
        try {
          session = await CdpSession.open(target)
          const original = await readPageInfo(session)
          const originalUrl = original?.url || target.url
          const originalTitle = original?.title || target.title
          const originalText = original?.text || ''
          if (classifyOfficialLogin({ url: originalUrl, title: originalTitle, text: originalText }) !== true) {
            continue
          }
          loggedIn = true
          const label = OFFICIAL_CHANNEL_LABELS[channel]
          if (!sources.includes(label)) sources.push(label)
          const pushPage = async (
            info: { url?: string; title?: string; text?: string },
            matchedQuery: string | null,
          ) => {
            const url = info.url || target.url
            const title = info.title || target.title
            const text = info.text || ''
            if (text.trim().length < 20) return
            if (options.captureWhenText && !screenshot && options.captureWhenText(text, url)) {
              try {
                const buffer = await session!.captureScreenshot()
                if (!screenshot && buffer.length > 0) screenshot = { buffer, sourceUrl: url }
              } catch {
                // 截图失败不影响正文识别
              }
            }
            const key = `${channel}:${url}:${text.slice(0, 120)}`
            if (seenKeys.has(key)) return
            seenKeys.add(key)
            pages.push({ channel, channelLabel: label, url, title, text, matchedQuery })
          }
          await pushPage({ url: originalUrl, title: originalTitle, text: originalText }, null)
          for (const query of options.queries) {
            if (!isSafeQueryMenu(query)) continue
            const clicked = await clickQueryMenu(session, query)
            if (!clicked) continue
            navigated = true
            await wait(1400)
            const next = await readPageInfo(session)
            await pushPage(next, query)
          }
          if (navigated && originalUrl) {
            await session.send('Page.navigate', { url: originalUrl }).catch(() => undefined)
            await wait(900)
          }
        } catch {
          // 单个渠道/页面读不到不影响其它渠道,由调用方按已读结果给提示
        } finally {
          session?.close()
        }
      }
    }

    const message = !available
      ? '内置浏览器里还没有打开人社或医保官方个人网厅，请先在右侧工作区打开网厅并完成登录'
      : !loggedIn
        ? '已打开官方网厅页面，但尚未检测到已登录的个人网厅，请先完成扫码登录'
        : pages.some((page) => page.matchedQuery)
          ? `已读取${sources.join('、')}官方查询页面`
          : `已读取${sources.join('、')}当前页面；如需更完整数据，请先在官方网厅打开对应查询页`
    return { available, loggedIn, pages, sources, screenshot, message }
  })
}

export const PAYMENT_QUERY_MENUS = [
  '缴费记录',
  '缴费明细',
  '参保缴费查询',
  '缴费查询',
  '应缴实缴',
  '欠费查询',
  '欠费记录',
  '历史缴费',
]

export const JOB_RESULT_QUERY_MENUS = [
  '我的办件',
  '办件查询',
  '办理进度',
  '业务进度',
  '审核结果',
  '办件结果',
  '在办事项',
  '已办事项',
]