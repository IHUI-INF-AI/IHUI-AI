// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 网关/边缘「机器错误页」判据 + 非文本正文的友好兜底文案(单一真相源)。
 *
 * 2026-12-18 事故:cloudflared 隧道假死时,Cloudflare 对动态请求回 530 + 整页 HTML
 * (`<!doctype html>...<title>Cloudflare Tunnel error | www.aizhs.top</title>...`),
 * 共享 api-client 的 deriveFailureFromBody 把响应原文当 message 透传给所有端,
 * www /news 的错误态把整段源码显示给用户。机器文档只能进日志/排查字段,绝不作
 * 用户可见文案 —— 这里给出判据 + 按状态码兜底的中文提示(措辞与 shared 的
 * STATUS_TO_ZH 同一套),api-client 各回落腿与 shared 错误归一化共用这一份。
 */

/** 5xx 两档复用句(表内与 5xx 归类兜底共用,避免索引取值在 noUncheckedIndexedAccess 下变 undefined)。 */
const SERVER_ERROR_ZH = '服务器开小差了,请稍后重试'
const SERVICE_UNAVAILABLE_ZH = '服务暂不可用,请稍后重试'

/** 中文兜底文案(键集与 `@ihui/shared` error-messages 的 STATUS_TO_ZH 对齐;520-530 按 503 档)。 */
const HTTP_STATUS_FALLBACK_ZH: Record<number, string> = {
  400: '提交的信息有误,请检查后重试',
  401: '登录已过期,请重新登录',
  403: '没有权限执行此操作',
  404: '找不到对应的资源',
  409: '操作冲突,请刷新后重试',
  413: '请求内容过大,请精简后重试',
  422: '提交的内容无法处理,请检查后重试',
  429: '操作过于频繁,请稍后再试',
  500: SERVER_ERROR_ZH,
  502: '网关异常,请稍后重试',
  503: SERVICE_UNAVAILABLE_ZH,
  504: '网关超时,请稍后重试',
}

/** HTML/XML 文档或标签开头(<!doctype、<html>、<head>、<body>、<title>、<?xml、任意起始标签)。 */
const RAW_DOCUMENT_START_RE =
  /^<(?:!doctype\b|html\b|head\b|body\b|title\b|\?xml\b|[a-z][\w:-]*(?:\s[^>]*)?>)/i
/** 正文中夹带文档结构标记(网关在 HTML 前拼了空白/注释时仍判得出)。 */
const RAW_DOCUMENT_MARKER_RE = /<(?:!doctype\s+html|html|head|body|title)\b[\s>]/i
/** Cloudflare 边缘纯文本错误页(例:HTTP 530 时 body 只有一句 `error code: 1033`)。 */
const EDGE_PLAIN_ERROR_RE = /^error code:\s*\d{3,4}\b/i

/** 这段正文是不是「机器错误页」?是则不得当用户文案透传。普通纯文本(如 `404 Not Found`)返回 false。 */
export function isRawErrorDocumentText(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed) return false
  return (
    RAW_DOCUMENT_START_RE.test(trimmed) ||
    RAW_DOCUMENT_MARKER_RE.test(trimmed) ||
    EDGE_PLAIN_ERROR_RE.test(trimmed)
  )
}

/** 非文本错误体(或结构化 message 仍是机器文档)按 HTTP status 换成的中文兜底文案。 */
export function fallbackMessageForHttpStatus(status: number): string {
  const direct = HTTP_STATUS_FALLBACK_ZH[status]
  if (direct) return direct
  // Cloudflare 边缘错误码 52x–530(530/1033 即隧道异常)按 503 同一句话给用户看
  if (status >= 520 && status <= 530) return SERVICE_UNAVAILABLE_ZH
  if (status >= 500 && status <= 599) return SERVER_ERROR_ZH
  return `请求失败（${status}）`
}

/**
 * 面向 Error.message 的正文净化:普通纯文本逐字保留(如 `404: not found`);
 * 机器错误页换成状态码对应的友好文案(不再把 HTML 源码拼进错误串)。
 */
export function sanitizeHttpErrorBodyForMessage(text: string, status: number): string {
  return isRawErrorDocumentText(text) ? fallbackMessageForHttpStatus(status) : text
}
