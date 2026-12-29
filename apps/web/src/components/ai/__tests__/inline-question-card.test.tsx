// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 内联提问卡(2026-11-08 立)的判据测试:
// - 单选提交只发一次(双击第二发被吞)
// - 多选 / 自由输入的结构化 payload
// - expiresAt 到点 → 超时只读 + 禁用提交
// - 键盘:Enter 选选项、自由输入框 Enter 提交
// 文案一律走 key(与 business-form-card.test 同一套 mock),不绑定具体措辞。

import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { PendingQuestion } from '@/stores/chat'
import type { QuestionAnswerPayload } from '@/hooks/use-chat/question-response'

import { InlineQuestionCard } from '../inline-question-card'

vi.mock('next-intl', () => ({
  useTranslations: (ns: string) => (key: string, values?: Record<string, unknown>) =>
    values ? `${ns}.${key}(${JSON.stringify(values)})` : `${ns}.${key}`,
}))

// 图标只做装饰,不参与断言;组件库用轻量透传替身,避免把整包登录/图标依赖拖进单测。
vi.mock('lucide-react', () => {
  const Icon = () => null
  return {
    Check: Icon,
    ChevronDown: Icon,
    ChevronUp: Icon,
    Lightbulb: Icon,
    Loader2: Icon,
  }
})

vi.mock('@ihui/ui-react', () => ({
  Loading: () => <span data-testid="loading" />,
  StatusPill: ({ children, ...props }: any) => <span {...props}>{children}</span>,
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
  Input: (props: any) => <input {...props} />,
  Checkbox: ({ checked, disabled, onCheckedChange, onClick, ...props }: any) => (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked === 'indeterminate' ? 'mixed' : Boolean(checked)}
      disabled={disabled}
      onClick={(event) => {
        onClick?.(event)
        if (!disabled) onCheckedChange?.(!checked)
      }}
      {...props}
    />
  ),
}))

afterEach(() => cleanup())

function makeQuestion(overrides: Partial<PendingQuestion> = {}): PendingQuestion {
  return {
    questionId: 'q_test',
    prompt: 'Pick one to continue',
    options: [
      { id: 'a', label: 'Option A', description: 'first option' },
      { id: 'b', label: 'Option B' },
    ],
    allowCustom: false,
    allowMultiple: false,
    ...overrides,
  }
}

function optionControl(container: HTMLElement, id: string): HTMLElement {
  const control = container.querySelector<HTMLElement>(
    `[role="radio"][data-value="${id}"], [role="checkbox"][value="${id}"]`,
  )
  if (!control) throw new Error(`missing option control: ${id}`)
  return control
}

function isOptionChecked(control: HTMLElement): boolean {
  return control.getAttribute('aria-checked') === 'true'
}

function isOptionDisabled(control: HTMLElement): boolean {
  return control.hasAttribute('disabled') || control.getAttribute('aria-disabled') === 'true'
}

function submitButton(container: HTMLElement): HTMLButtonElement {
  const button = container.querySelector<HTMLButtonElement>('[data-question-submit]')
  if (!button) throw new Error('missing submit button')
  return button
}

describe('InlineQuestionCard / 单选与防重', () => {
  it('单选提交只发一次:双击第二发被吞,提交后进入已回答只读态', async () => {
    let release: (() => void) | undefined
    const onSubmit = vi.fn(
      (_response: QuestionAnswerPayload) =>
        new Promise<void>((resolve) => {
          release = resolve
        }),
    )
    const { container } = render(
      <InlineQuestionCard question={makeQuestion()} onSubmit={onSubmit} />,
    )

    fireEvent.click(optionControl(container, 'a'))
    const submit = submitButton(container)
    fireEvent.click(submit)
    fireEvent.click(submit)

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]![0]).toEqual({
      questionId: 'q_test',
      action: 'answer',
      selectedOptionIds: ['a'],
    })
    expect(submit.disabled).toBe(true)

    await act(async () => {
      release?.()
    })
    await waitFor(() => {
      expect(container.querySelector('[data-question-phase="answered"]')).not.toBeNull()
    })
    // 终态只读:选项与提交都禁用,但仍展示选中的那一项
    expect(isOptionDisabled(optionControl(container, 'a'))).toBe(true)
    expect(isOptionChecked(optionControl(container, 'a'))).toBe(true)
    expect(submitButton(container).disabled).toBe(true)
  })

  it('单选是互斥的:再点另一项只保留最后一项', () => {
    const onSubmit = vi.fn(async (_response: QuestionAnswerPayload) => {})
    const { container } = render(
      <InlineQuestionCard question={makeQuestion()} onSubmit={onSubmit} />,
    )
    fireEvent.click(optionControl(container, 'a'))
    fireEvent.click(optionControl(container, 'b'))
    fireEvent.click(submitButton(container))
    const payload = onSubmit.mock.calls[0]![0] as QuestionAnswerPayload
    expect(payload.selectedOptionIds).toEqual(['b'])
  })
})

describe('InlineQuestionCard / 多选与自由输入', () => {
  it('多选按勾选顺序收集全部 optionId,并带上自由输入', () => {
    const onSubmit = vi.fn(async (_response: QuestionAnswerPayload) => {})
    const { container } = render(
      <InlineQuestionCard
        question={makeQuestion({ allowMultiple: true, allowCustom: true })}
        onSubmit={onSubmit}
      />,
    )
    fireEvent.click(optionControl(container, 'b'))
    fireEvent.click(optionControl(container, 'a'))
    const custom = container.querySelector<HTMLInputElement>('[data-question-custom-input]')
    if (!custom) throw new Error('missing custom input')
    fireEvent.change(custom, { target: { value: '  extra note  ' } })
    fireEvent.click(submitButton(container))

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]![0]).toEqual({
      questionId: 'q_test',
      action: 'answer',
      selectedOptionIds: ['b', 'a'],
      customText: 'extra note',
    })
  })

  it('无选项时仅自由输入也能提交', () => {
    const onSubmit = vi.fn(async (_response: QuestionAnswerPayload) => {})
    const { container } = render(
      <InlineQuestionCard
        question={makeQuestion({ options: [], allowCustom: true })}
        onSubmit={onSubmit}
      />,
    )
    const submit = submitButton(container)
    expect(submit.disabled).toBe(true)
    const custom = container.querySelector<HTMLInputElement>('[data-question-custom-input]')
    if (!custom) throw new Error('missing custom input')
    fireEvent.change(custom, { target: { value: 'custom only' } })
    expect(submit.disabled).toBe(false)
    fireEvent.click(submit)
    expect(onSubmit.mock.calls[0]![0]).toEqual({
      questionId: 'q_test',
      action: 'answer',
      selectedOptionIds: [],
      customText: 'custom only',
    })
  })
})

describe('InlineQuestionCard / 推荐项', () => {
  it('合法推荐项默认预选,显示推荐徽章与理由,但不自动提交', () => {
    const onSubmit = vi.fn(async (_response: QuestionAnswerPayload) => {})
    const { container } = render(
      <InlineQuestionCard
        question={makeQuestion({
          allowCustom: true,
          recommendedOptionId: 'b',
          recommendedReason: '最省时间',
        })}
        onSubmit={onSubmit}
      />,
    )
    expect(isOptionChecked(optionControl(container, 'b'))).toBe(true)
    expect(
      container.querySelector('[data-testid="question-recommended-badge"]')?.textContent,
    ).toContain('recommended')
    expect(container.textContent).toContain('chat.question.recommendedReasonLabel')
    expect(container.textContent).toContain('最省时间')
    expect(container.textContent).toContain('chat.question.recommendedHint')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('单选推荐项可再次点击取消,随后只提交自定义文本', () => {
    const onSubmit = vi.fn(async (_response: QuestionAnswerPayload) => {})
    const { container } = render(
      <InlineQuestionCard
        question={makeQuestion({
          allowCustom: true,
          recommendedOptionId: 'b',
          recommendedReason: '最省时间',
        })}
        onSubmit={onSubmit}
      />,
    )
    const recommended = optionControl(container, 'b')
    expect(isOptionChecked(recommended)).toBe(true)
    fireEvent.click(recommended)
    expect(isOptionChecked(recommended)).toBe(false)
    const custom = container.querySelector<HTMLInputElement>('[data-question-custom-input]')
    if (!custom) throw new Error('missing custom input')
    fireEvent.change(custom, { target: { value: '  自己填的  ' } })
    fireEvent.click(submitButton(container))
    expect(onSubmit.mock.calls[0]![0]).toEqual({
      questionId: 'q_test',
      action: 'answer',
      selectedOptionIds: [],
      customText: '自己填的',
    })
  })

  it('非法推荐 id 不预选、不显示徽章与理由', () => {
    const onSubmit = vi.fn(async (_response: QuestionAnswerPayload) => {})
    const { container } = render(
      <InlineQuestionCard
        question={makeQuestion({
          recommendedOptionId: 'missing',
          recommendedReason: '不该显示',
        })}
        onSubmit={onSubmit}
      />,
    )
    expect(isOptionChecked(optionControl(container, 'a'))).toBe(false)
    expect(isOptionChecked(optionControl(container, 'b'))).toBe(false)
    expect(container.querySelector('[data-testid="question-recommended-badge"]')).toBeNull()
    expect(container.textContent).not.toContain('不该显示')
  })
})

describe('InlineQuestionCard / 多题批', () => {
  const batchQuestion = makeQuestion({
    questionId: 'q_batch',
    prompt: 'Scope?',
    options: [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' },
    ],
    questions: [
      {
        id: 'scope',
        prompt: 'Scope?',
        header: '范围',
        options: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' },
        ],
        allowMultiple: false,
        recommendedOptionId: 'b',
        recommendedReason: '最小改动',
      },
      {
        id: 'timeline',
        prompt: 'Timeline?',
        header: '节奏',
        options: [
          { id: 'c', label: 'C' },
          { id: 'd', label: 'D' },
        ],
        allowMultiple: true,
      },
    ],
  })

  function subControl(container: HTMLElement, subId: string, value: string): HTMLElement {
    const control = container.querySelector<HTMLElement>(
      `[data-question-sub-id="${subId}"] [role="radio"][data-value="${value}"], [data-question-sub-id="${subId}"] [role="checkbox"][value="${value}"]`,
    )
    if (!control) throw new Error(`missing ${subId}/${value} option control`)
    return control
  }

  it('逐题渲染,每题推荐项独立预选;答案全部齐了才允许提交,answers[] 与 questions[] 同序', () => {
    const onSubmit = vi.fn(async (_response: QuestionAnswerPayload) => {})
    const { container } = render(
      <InlineQuestionCard question={batchQuestion} onSubmit={onSubmit} />,
    )

    expect(container.querySelectorAll('[data-question-sub-id]')).toHaveLength(2)
    expect(isOptionChecked(subControl(container, 'scope', 'b'))).toBe(true)
    expect(isOptionChecked(subControl(container, 'timeline', 'c'))).toBe(false)
    expect(submitButton(container).disabled).toBe(true)

    fireEvent.click(subControl(container, 'timeline', 'c'))
    expect(submitButton(container).disabled).toBe(false)
    fireEvent.click(subControl(container, 'timeline', 'd'))
    fireEvent.click(submitButton(container))

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]![0]).toEqual({
      questionId: 'q_batch',
      action: 'answer',
      selectedOptionIds: ['b'],
      answers: [
        { id: 'scope', selectedOptionIds: ['b'] },
        { id: 'timeline', selectedOptionIds: ['c', 'd'] },
      ],
    })
  })

  it('多题批每题的推荐理由/徽章只落在对应子题', () => {
    const { container } = render(
      <InlineQuestionCard question={batchQuestion} onSubmit={vi.fn()} />,
    )
    const scope = container.querySelector('[data-question-sub-id="scope"]')
    const timeline = container.querySelector('[data-question-sub-id="timeline"]')
    expect(scope?.textContent).toContain('最小改动')
    expect(scope?.querySelector('[data-testid="question-recommended-badge"]')).not.toBeNull()
    expect(timeline?.textContent).not.toContain('最小改动')
    expect(timeline?.querySelector('[data-testid="question-recommended-badge"]')).toBeNull()
  })
})

describe('InlineQuestionCard / 收起与展开', () => {
  it('收起后只剩等待窄条,展开还原整卡且作答不丢', () => {
    const { container } = render(
      <InlineQuestionCard question={makeQuestion()} onSubmit={vi.fn()} />,
    )
    fireEvent.click(optionControl(container, 'a'))
    expect(isOptionChecked(optionControl(container, 'a'))).toBe(true)

    const collapse = container.querySelector<HTMLElement>('[data-question-collapse]')
    if (!collapse) throw new Error('missing collapse button')
    fireEvent.click(collapse)
    const bar = container.querySelector('[data-question-collapsed="true"]')
    expect(bar).not.toBeNull()
    expect(bar?.textContent).toContain('chat.question.expand')
    expect(container.querySelector('[data-question-sub-id]')).toBeNull()

    const expand = container.querySelector<HTMLElement>('[data-question-expand]')
    if (!expand) throw new Error('missing expand button')
    fireEvent.click(expand)
    expect(container.querySelector('[data-question-collapsed="true"]')).toBeNull()
    expect(isOptionChecked(optionControl(container, 'a'))).toBe(true)
  })

  it('收起条摘要取题干而不是分类小标题', () => {
    const { container } = render(
      <InlineQuestionCard
        question={makeQuestion({ header: '范围', prompt: 'Pick one to continue' })}
        onSubmit={vi.fn()}
      />,
    )
    const collapse = container.querySelector<HTMLElement>('[data-question-collapse]')
    if (!collapse) throw new Error('missing collapse button')
    fireEvent.click(collapse)
    const bar = container.querySelector('[data-question-collapsed="true"]')
    expect(bar?.textContent).toContain('Pick one to continue')
    expect(bar?.textContent).not.toContain('范围')
  })
})

describe('InlineQuestionCard / 纯自定义占位', () => {
  it('没有选项时占位说"请输入你的回答",有选项时才是"或输入自定义回答"', () => {
    const { container, unmount } = render(
      <InlineQuestionCard
        question={makeQuestion({ options: [], allowCustom: true })}
        onSubmit={vi.fn()}
      />,
    )
    const customOnly = container.querySelector<HTMLInputElement>('[data-question-custom-input]')
    expect(customOnly?.placeholder).toBe('chat.question.customOnlyPlaceholder')
    unmount()

    const { container: withOptions } = render(
      <InlineQuestionCard question={makeQuestion({ allowCustom: true })} onSubmit={vi.fn()} />,
    )
    const custom = withOptions.querySelector<HTMLInputElement>('[data-question-custom-input]')
    expect(custom?.placeholder).toBe('chat.question.customPlaceholder')
  })
})

describe('InlineQuestionCard / 超时', () => {
  it('expiresAt 已过 → 超时只读态,禁用提交与选择', async () => {
    const onSubmit = vi.fn(async (_response: QuestionAnswerPayload) => {})
    const { container } = render(
      <InlineQuestionCard
        question={makeQuestion({ expiresAt: Date.now() - 1000 })}
        onSubmit={onSubmit}
      />,
    )
    await waitFor(() => {
      expect(container.querySelector('[data-question-phase="timeout"]')).not.toBeNull()
    })
    expect(submitButton(container).disabled).toBe(true)
    expect(isOptionDisabled(optionControl(container, 'a'))).toBe(true)
    fireEvent.click(submitButton(container))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('有推荐项 → 超时是「正在按推荐项继续」过渡态,不是报错红', async () => {
    const onSubmit = vi.fn(async (_response: QuestionAnswerPayload) => {})
    const { container } = render(
      <InlineQuestionCard
        question={makeQuestion({ expiresAt: Date.now() - 1000, recommendedOptionId: 'b' })}
        onSubmit={onSubmit}
      />,
    )
    await waitFor(() => {
      expect(container.querySelector('[data-question-phase="timeout"]')).not.toBeNull()
    })
    const badge = container.querySelector('[data-question-terminal="timeout"]')
    expect(badge?.textContent).toBe('chat.question.statusAutoAdopting')
    expect(badge?.className).not.toContain('destructive')
  })

  it('有推荐项 → 倒计时文案预告"到点自动按推荐项继续"', async () => {
    const onSubmit = vi.fn(async (_response: QuestionAnswerPayload) => {})
    const { container } = render(
      <InlineQuestionCard
        question={makeQuestion({ expiresAt: Date.now() + 10 * 60 * 1000, recommendedOptionId: 'b' })}
        onSubmit={onSubmit}
      />,
    )
    await waitFor(() => {
      expect(container.querySelector('[data-question-waiting]')?.textContent).toContain(
        'chat.question.expiresAdoptInMinutes',
      )
    })
  })

  it('无推荐项 → 倒计时仍是普通失效文案', async () => {
    const onSubmit = vi.fn(async (_response: QuestionAnswerPayload) => {})
    const { container } = render(
      <InlineQuestionCard
        question={makeQuestion({ expiresAt: Date.now() + 10 * 60 * 1000 })}
        onSubmit={onSubmit}
      />,
    )
    await waitFor(() => {
      const waiting = container.querySelector('[data-question-waiting]')?.textContent ?? ''
      expect(waiting).toContain('chat.question.expiresInMinutes')
      expect(waiting).not.toContain('expiresAdoptInMinutes')
    })
  })
})

describe('InlineQuestionCard / 键盘可达', () => {
  it('Enter 可选中选项,自由输入框 Enter 直接提交', async () => {
    const onSubmit = vi.fn(async (_response: QuestionAnswerPayload) => {})
    const { container } = render(
      <InlineQuestionCard question={makeQuestion({ allowCustom: true })} onSubmit={onSubmit} />,
    )
    const option = optionControl(container, 'a')
    fireEvent.keyDown(option, { key: 'Enter' })
    expect(isOptionChecked(option)).toBe(true)

    const custom = container.querySelector<HTMLInputElement>('[data-question-custom-input]')
    if (!custom) throw new Error('missing custom input')
    fireEvent.change(custom, { target: { value: 'typed' } })
    fireEvent.keyDown(custom, { key: 'Enter' })

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0]![0]).toEqual({
      questionId: 'q_test',
      action: 'answer',
      selectedOptionIds: ['a'],
      customText: 'typed',
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
