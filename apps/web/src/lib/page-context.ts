// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 页面上下文采集 —— 让全局 AI 面板知道"用户现在在哪一页"。
 *
 * 为什么需要:AI 侧栏是全站常驻的,但它此前只拿到一句通用欢迎语。用户在订单页
 * 遇到空态、在支付页失败时,AI 不知道自己在看什么 ⇒ 只能反问"请问你在哪个页面"。
 * 本模块把"当前路由 + 页面标题 + 可见提示 + 非敏感查询参数"收成一份结构化上下文,
 * 由面板一键带进输入框。
 *
 * 边界(宁可少采,不可越界):
 *  - 只读 DOM 里已经展示给用户看的文本(h1 / role=alert),不读表单值、不读 localStorage;
 *  - 查询参数剔除 token/code/secret/password/auth 等敏感键(URL 里可能带一次性凭据);
 *  - 所有文本截断到固定上限,避免把整页正文塞进提示词。
 *
 * 2026-12-05:路由词典与两个纯解析函数已下沉 `@ihui/shared/chat/page-names`(三端单源)。
 * 本文件只保留 Web 端采集(DOM/查询串),函数签名与对外导出保持不变。
 */

import { buildPageAssistPrompt as buildSharedPageAssistPrompt } from '@ihui/shared/chat/page-assist'
import { entityIdFromPath, pageNameFromPath } from '@ihui/shared/chat/page-names'

export { entityIdFromPath, pageNameFromPath } from '@ihui/shared/chat/page-names'

export interface PageContext {
  /** 当前路径(不含查询串) */
  pathname: string
  /** 面向用户的中文页面名(路由词典命中,未命中则取末段可读化) */
  pageName: string
  /** 页面主标题(<main> 内 h1,退回全页 h1 / document.title) */
  heading: string | null
  /** 页面当前可见的错误/提示原文(role=alert 或 data-ai-error,截断) */
  alert: string | null
  /** 当前页面正在查看的记录 ID(如 /orders/12345 的 12345);没有则为 null */
  entityId: string | null
  /** 非敏感查询参数(已过滤 token/code 等;值截断) */
  query: Record<string, string>
  /** 采集时刻 ISO */
  capturedAt: string
}

const MAX_HEADING = 120
const MAX_ALERT = 300
const MAX_QUERY_VALUE = 80

/** 敏感查询键:URL 可能携带一次性凭据,绝不进提示词。 */
const SENSITIVE_QUERY_KEYS = new Set([
  'token',
  'access_token',
  'refresh_token',
  'id_token',
  'code',
  'secret',
  'password',
  'passwd',
  'pwd',
  'auth',
  'authorization',
  'key',
  'apikey',
  'api_key',
  'signature',
  'sig',
  'session',
  'sessionid',
  'ticket',
])

function truncate(input: string, max: number): string {
  const text = input.replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  return `${text.slice(0, max)}…`
}

function readQuery(search: string): Record<string, string> {
  const out: Record<string, string> = {}
  if (!search) return out
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`)
  params.forEach((value, key) => {
    if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) return
    if (!value) return
    out[key] = truncate(value, MAX_QUERY_VALUE)
  })
  return out
}

function readDocument(doc: Document | undefined): { heading: string | null; alert: string | null } {
  if (!doc) return { heading: null, alert: null }
  const mainHeading =
    doc.querySelector('main h1')?.textContent ?? doc.querySelector('h1')?.textContent
  const heading = mainHeading ? truncate(mainHeading, MAX_HEADING) : null
  const alertEl = doc.querySelector('[role="alert"], [data-ai-error]')
  const alert = alertEl?.textContent ? truncate(alertEl.textContent, MAX_ALERT) : null
  return { heading: heading || null, alert }
}

/**
 * 采集当前页面上下文。
 * @param pathname 当前路由(必传,便于在测试里构造)
 * @param doc      文档对象(默认取浏览器 document;测试可注入)
 * @param search   查询串(默认取 window.location.search)
 */
export function collectPageContext(pathname: string, doc?: Document, search?: string): PageContext {
  const effectiveDoc = doc ?? (typeof document !== 'undefined' ? document : undefined)
  const effectiveSearch = search ?? (typeof window !== 'undefined' ? window.location.search : '')
  const { heading, alert } = readDocument(effectiveDoc)
  return {
    pathname: pathname.split('?')[0] ?? pathname,
    pageName: pageNameFromPath(pathname),
    heading,
    alert,
    entityId: entityIdFromPath(pathname),
    query: readQuery(effectiveSearch),
    capturedAt: new Date().toISOString(),
  }
}

/**
 * 把上下文拼成一段可直接发送的中文提示词。
 *
 * 模板已下沉到 `@ihui/shared/chat/page-assist`(三端单源),本函数只做 Web 采集形状
 * (PageContext)到共享入参的映射;以后 RN/小程序接自己的采集时,话术不会再漂一份。
 */
export function buildPageAssistPrompt(ctx: PageContext): string {
  return buildSharedPageAssistPrompt({
    pageName: ctx.pageName,
    pathname: ctx.pathname,
    heading: ctx.heading,
    entityId: ctx.entityId,
    alert: ctx.alert,
    query: ctx.query,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
