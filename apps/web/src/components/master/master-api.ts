// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管前端唯一请求壳（2026-12-06 抽取）。
 *
 * 原先这段会话壳只写在 MasterRegistryConsole 里，新建表单抽成独立组件后
 * 若各自再抄一份，cookie 鉴权头、CSRF 头、错误信封解包就会各处漂移。
 * 只保留这一个出口；组件要发请求就 import 这里。
 */
'use client'

import { apiOrThrow } from '@ihui/api-client'

/**
 * 2026-12-12 门 73：本壳原先自带一份 fetch + 信封解包，属「端内绕开 @ihui/api-client
 * 直连后端」。归并到客户端库的 apiOrThrow 后，Bearer 注入、CSRF 头(X-Requested-With)、
 * 401 静默续期、设备指纹、30s 超时全部由库承担，本壳只保留 cookie 语义与错误文案格式。
 * 错误文案保持 `<errorCode>: <message>` 前缀，调用方按原样解析，行为零变化。
 */
export async function masterApi<T>(path: string, init?: RequestInit): Promise<T> {
  return requestOnce<T>(path, init)
}

/**
 * 2026-12-15 请求合流：总管页多个面板各自取同一份数据（实测一次加载
 * `definitions/<id>` 同 id 打 2 次、`unified` 打 2 次、`capability` 打 2 次），
 * 单页调用量被抬到 60~90 次，配合按用户限流桶（默认 600/min）几十秒就见 429。
 *
 * 只合并**正在飞行中**的相同 GET：后到的调用直接等前一次的结果，
 * 请求一结束就从表里摘掉 —— 不留 TTL 缓存，所以下一拍轮询仍然拿新数据，
 * 不会出现「停用成功了卡片还是旧状态」。写请求（POST/PATCH/DELETE）一律不合流。
 */
const inflightReads = new Map<string, Promise<unknown>>()

function requestOnce<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? 'GET').toUpperCase()
  // 带 body/自定义头的 GET 语义不保证一致（少），一律不合并
  const coalescable = method === 'GET' && init?.body === undefined && !init?.headers
  if (!coalescable) return send<T>(path, init)

  const existing = inflightReads.get(path)
  if (existing) return existing as Promise<T>

  const run = send<T>(path, init)
  inflightReads.set(path, run)
  const clear = () => {
    if (inflightReads.get(path) === run) inflightReads.delete(path)
  }
  // 成功与失败都要摘牌；catch 只为吞掉 finally 链自身的未处理拒绝
  void run.then(clear, clear).catch(() => {})
  return run
}

async function send<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    return await apiOrThrow<T>(path, { credentials: 'include', ...init })
  } catch (err) {
    const e = err as Error & { errorCode?: string }
    if (e.errorCode) throw new Error(`${e.errorCode}: ${e.message}`)
    throw err
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
