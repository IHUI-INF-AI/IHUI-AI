// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 2026-12-12 真实端到端验收发现的缺陷（总管建智能体失败只回「操作失败,请稍后重试」）：
 *
 * 用户在总管里说「帮我建一个智能体『打卡小助手』」，注册表回 VALIDATION_FAILED，
 * 而界面只有一句「操作失败,请稍后重试」—— 既不知道漏了哪一项，总管也转述不出
 * 可整改的话（与 AGENTS.md §5e-1「告警可整改性」同一条病灶）。
 *
 * 根因：`parseOrThrow` 把 zod 的英文原文（"Required" / "Invalid input: expected ..."）
 * 直接当 message 抛给全局 errorHandler，而 errorHandler 对英文一律兜底成「参数错误」/
 * 「操作失败,请稍后重试」，issue.path 当场丢失。字段路径是这里唯一能被整改的信息，
 * 必须在抛错那一刻就拼进 message，不能指望展示层从英文原文里猜回来。
 *
 * 本文件只钉 `parseOrThrow` 这一条出口的契约（internal ops 与大量路由共用它）：
 * ① 缺字段点名到字段 ② 类型错点名到字段 ③ 顶层无路径错误保持笼统（不硬凑字段名）。
 */

import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { AppError } from '../src/errors/AppError.js'
import { parseOrThrow } from '../src/utils/response.js'

function catchAppError(run: () => unknown): AppError {
  try {
    run()
  } catch (error) {
    if (error instanceof AppError) return error
    throw error
  }
  throw new Error('预期抛 AppError，实际没有抛')
}

describe('parseOrThrow 的 400 必须可整改', () => {
  it('缺必填字段时点名到字段，而不是只说「参数错误」', () => {
    const schema = z
      .object({ action: z.string(), scope: z.string(), systemPrompt: z.string() })
      .strict()

    const error = catchAppError(() => parseOrThrow(schema, { action: 'create' }))

    expect(error.errorCode).toBe('VALIDATION_FAILED')
    expect(error.statusCode).toBe(400)
    expect(error.message).toContain('scope')
    expect(error.message).not.toBe('参数错误')
  })

  it('类型不符同样点名到字段', () => {
    const schema = z.object({ price: z.number() })

    const error = catchAppError(() => parseOrThrow(schema, { price: 'not-a-number' }))

    expect(error.message).toContain('price')
    expect(error.message).toContain('不合法')
  })

  it('顶层错误没有字段路径时保持笼统，不硬编一个假字段名', () => {
    const error = catchAppError(() => parseOrThrow(z.number(), 'not-a-number'))

    expect(error.errorCode).toBe('VALIDATION_FAILED')
    expect(error.message).toBe('参数错误')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
