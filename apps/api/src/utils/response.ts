// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 统一 API 响应辅助函数,所有路由共享。 */

import type { ZodSchema } from 'zod'
import { AppError } from '../errors/AppError.js'

export interface ApiSuccess<T> {
  code: 0
  message: 'success'
  data: T
}

export interface ApiError {
  code: number
  message: string
  errorCode?: string
}

export function success<T>(data: T): ApiSuccess<T> {
  return { code: 0, message: 'success', data }
}

export interface PaginatedData<T> {
  list: T[]
  total: number
  page?: number
  pageSize?: number
}

export function paginatedSuccess<T>(
  list: T[],
  total: number,
  meta?: { page?: number; pageSize?: number },
): ApiSuccess<PaginatedData<T>> {
  return success<PaginatedData<T>>({
    list,
    total,
    page: meta?.page,
    pageSize: meta?.pageSize,
  })
}

/**
 * 构造标准错误体。errorCode 可选(票 L7648):带 AppError.errorCode 的错误在
 * 手工 catch 出栈时不再被剥掉(如 ACCOUNT_STATE_CHECK_FAILED / UPSTREAM_AUTH_FAILED),
 * 端上据此分型而非按 HTTP 401 猜。传 undefined 时保持两参形状(不带 errorCode 键)。
 */
export function error(code: number, message: string, errorCode?: string): ApiError {
  return errorCode === undefined ? { code, message } : { code, message, errorCode }
}

export function emptyToUndefined(v: unknown): unknown {
  if (v === '' || v === null || v === undefined) return undefined
  return v
}

/**
 * Zod 校验 + 抛 AppError。
 * 失败时抛出 AppError(statusCode=400, errorCode='VALIDATION_FAILED')，由全局 errorHandler 统一返回 400。
 * 用于替代路由中重复的 safeParse + 手动 reply.status(400).send(error(400, ...)) 模板。
 */
export function parseOrThrow<T>(schema: ZodSchema<T>, input: unknown): T {
  const result = schema.safeParse(input)
  if (!result.success) {
    const issue = result.error.issues[0]
    // 2026-12-15 实测:`.strict()` 挡下多余键时,issue.path 是**空数组**,键名只写在
    // `keys` 里。下面那段"字段路径是唯一可整改信息"的兜底于是落成光秃秃的「参数错误」——
    // 总管收 `run_list` 多带了 `async` 时,模型拿到的就是这两个字,只能盲试下一轮。
    // 这里把多余键名抬进 message,模型一轮就能自己删掉那个键。
    const rawKeys = (issue as unknown as { keys?: unknown })?.keys
    const unknownKeys = Array.isArray(rawKeys)
      ? rawKeys.filter((key): key is string => typeof key === 'string')
      : []
    if (unknownKeys.length > 0) {
      throw new AppError(`参数 ${unknownKeys.join('、')} 不是可用字段`, 400, 'VALIDATION_FAILED')
    }
    const path = Array.isArray(issue?.path) && issue.path.length > 0 ? issue.path.join('.') : ''
    const raw = issue?.message ?? ''
    // 2026-12-12 实测：这里原先把 zod 英文原文当 message 抛给全局 errorHandler，
    // 英文被判为不可展示 ⇒ 统一兜底成「操作失败,请稍后重试」。总管建智能体漏传字段时
    // 用户只看到这句话，既不知道改哪一项，总管也无从转述。字段路径是唯一可整改的信息。
    const asciiOnly = /^[\x20-\x7E\s]*$/.test(raw)
    const message = path
      ? `参数 ${path} 不合法${asciiOnly || !raw ? '' : `：${raw}`}`
      : asciiOnly || !raw
        ? '参数错误'
        : raw
    throw new AppError(message, 400, 'VALIDATION_FAILED')
  }
  return result.data
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
