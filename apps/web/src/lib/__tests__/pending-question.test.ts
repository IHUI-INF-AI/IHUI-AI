// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi, afterEach } from 'vitest'

import { parsePendingQuestion } from '../pending-question'

describe('parsePendingQuestion', () => {
  /** 合法 pendingQuestion 数据 */
  const valid = {
    questionId: 'q-1',
    prompt: '请选择一种方式',
    options: [
      { id: 'a', label: '选项A' },
      { id: 'b', label: '选项B' },
    ],
    allowCustom: true,
    allowMultiple: false,
  }

  // 静默 console.warn(非法数据 case 会触发 dev-only warn)
  const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  afterEach(() => {
    warnSpy.mockClear()
  })

  it('合法数据 → 返回 PendingQuestion', () => {
    const result = parsePendingQuestion(valid)
    expect(result).toEqual(valid)
  })

  it('带可选 assistantMessageId → 返回时保留该字段', () => {
    const result = parsePendingQuestion({ ...valid, assistantMessageId: 'msg-1' })
    expect(result).toEqual({ ...valid, assistantMessageId: 'msg-1' })
  })

  it('推荐项、推荐理由与选项说明 → 返回时保留', () => {
    const withRecommendation = {
      ...valid,
      options: [
        { id: 'a', label: '选项A', description: '说明A' },
        { id: 'b', label: '选项B', description: '说明B' },
      ],
      recommendedOptionId: 'b',
      recommendedReason: '最省时间',
    }
    const result = parsePendingQuestion(withRecommendation)
    expect(result).toEqual(withRecommendation)
  })

  it('options 默认空数组时仍合法', () => {
    const result = parsePendingQuestion({ ...valid, options: [] })
    expect(result).toEqual({ ...valid, options: [] })
  })

  it('null → 返回 null(无挂起提问,静默不 warn)', () => {
    expect(parsePendingQuestion(null)).toBeNull()
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('undefined → 返回 null(静默不 warn)', () => {
    expect(parsePendingQuestion(undefined)).toBeNull()
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('空对象 → 返回 null(缺所有必填字段,触发 warn)', () => {
    expect(parsePendingQuestion({})).toBeNull()
    expect(warnSpy).toHaveBeenCalledTimes(1)
  })

  it('缺 questionId → 返回 null(触发 warn)', () => {
    expect(parsePendingQuestion({ ...valid, questionId: undefined })).toBeNull()
    expect(warnSpy).toHaveBeenCalledTimes(1)
  })

  it('缺 prompt → 返回 null(触发 warn)', () => {
    expect(parsePendingQuestion({ ...valid, prompt: undefined })).toBeNull()
    expect(warnSpy).toHaveBeenCalledTimes(1)
  })

  it('缺 allowCustom → 返回 null(触发 warn)', () => {
    expect(parsePendingQuestion({ ...valid, allowCustom: undefined })).toBeNull()
    expect(warnSpy).toHaveBeenCalledTimes(1)
  })

  it('缺 allowMultiple → 返回 null(触发 warn)', () => {
    expect(parsePendingQuestion({ ...valid, allowMultiple: undefined })).toBeNull()
    expect(warnSpy).toHaveBeenCalledTimes(1)
  })

  it('allowCustom 类型错误(string 而非 boolean) → 返回 null(触发 warn)', () => {
    expect(parsePendingQuestion({ ...valid, allowCustom: 'true' })).toBeNull()
    expect(warnSpy).toHaveBeenCalledTimes(1)
  })

  it('options 类型错误(string 而非 array) → 返回 null(触发 warn)', () => {
    expect(parsePendingQuestion({ ...valid, options: 'not-an-array' })).toBeNull()
    expect(warnSpy).toHaveBeenCalledTimes(1)
  })

  it('options 内部元素缺 label → 返回 null(触发 warn)', () => {
    expect(
      parsePendingQuestion({
        ...valid,
        options: [{ id: 'a' }], // 缺 label
      }),
    ).toBeNull()
    expect(warnSpy).toHaveBeenCalledTimes(1)
  })

  it('options 内部元素 id 类型错误(number 而非 string) → 返回 null(触发 warn)', () => {
    expect(
      parsePendingQuestion({
        ...valid,
        options: [{ id: 123, label: '选项A' }],
      }),
    ).toBeNull()
    expect(warnSpy).toHaveBeenCalledTimes(1)
  })

  it('questionId 类型错误(number 而非 string) → 返回 null(触发 warn)', () => {
    expect(parsePendingQuestion({ ...valid, questionId: 123 })).toBeNull()
    expect(warnSpy).toHaveBeenCalledTimes(1)
  })

  it('questions 多题批 → 返回时保留逐题选项、说明与推荐', () => {
    const withQuestions = {
      ...valid,
      questions: [
        {
          id: 'scope',
          prompt: '先做哪块?',
          header: '范围',
          options: [{ id: 'a', label: '选项A', description: '说明A' }],
          allowMultiple: false,
          recommendedOptionId: 'a',
          recommendedReason: '最小改动',
        },
        {
          id: 'pace',
          prompt: '节奏?',
          options: [
            { id: 'c', label: '选项C' },
            { id: 'd', label: '选项D' },
          ],
          allowMultiple: true,
        },
      ],
    }
    const result = parsePendingQuestion(withQuestions)
    expect(result).toEqual(withQuestions)
  })

  it('questions 内部缺 prompt → 返回 null(触发 warn)', () => {
    expect(
      parsePendingQuestion({
        ...valid,
        questions: [{ id: 'scope', options: [], allowMultiple: false }],
      }),
    ).toBeNull()
    expect(warnSpy).toHaveBeenCalledTimes(1)
  })

  it('extra 字段被 Zod strip 默认剥离(不影响校验)', () => {
    // Zod object schema 默认 strip 模式:未知字段被移除,result.data 只含 schema 声明的字段
    const result = parsePendingQuestion({ ...valid, extra: 'unknown-field' })
    expect(result).toEqual(valid)
    expect(result).not.toHaveProperty('extra')
  })

  it('warn 消息包含 Zod error issues + 原始 data(辅助调试)', () => {
    parsePendingQuestion({ questionId: 'q-1' }) // 缺多个必填字段
    expect(warnSpy).toHaveBeenCalledTimes(1)
    const warnCall = warnSpy.mock.calls[0]!
    // warnCall 结构:[message, zodIssues, data]
    expect(warnCall[0]).toContain('parsePendingQuestion')
    expect(Array.isArray(warnCall[1])).toBe(true) // Zod error issues 数组
    expect(warnCall[2]).toEqual({ questionId: 'q-1' }) // 原始 data
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
