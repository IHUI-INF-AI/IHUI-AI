// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
// D56 额度与权益元素族 · FallbackBanner 续跑询问用例:
// 覆盖 ①额度恢复后"是否继续刚才中断的任务?"续跑询问 + 心智边界(免费仍可用,不暗示充值)。
// 断言使用 zh-CN 词表真实取词结果。

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { FallbackBanner } from '@/components/chat/message-list/FallbackBanner'
import type { FallbackEvent } from '@ihui/api-client'

const ZH_CHAT = (
  JSON.parse(
    readFileSync(
      resolve(__dirname, '../../../../../../../packages/i18n/messages/web/zh-CN.json'),
      'utf8',
    ),
  ) as { chat: Record<string, unknown> }
).chat

function makeT(): (key: string, values?: Record<string, string | number | Date>) => string {
  return (key: string, values?: Record<string, string | number | Date>): string => {
    const hit = key
      .split('.')
      .reduce<unknown>(
        (acc, part) => (acc as Record<string, unknown> | undefined)?.[part],
        ZH_CHAT,
      )
    const raw = typeof hit === 'string' ? hit : key
    return values
      ? raw.replace(/\{(\w+)\}/g, (_match: string, name: string) => String(values[name] ?? ''))
      : raw
  }
}

function notice(): FallbackEvent {
  return { primaryModel: 'gpt-a', backupModel: 'gpt-b', reason: 'timeout' }
}

afterEach(() => {
  cleanup()
})

const FORBIDDEN_RECHARGE_WORDS: string[] = ['充值', '购买', '付费', '升级']

describe('FallbackBanner D56① 续跑询问', () => {
  it('额度恢复后出现续跑询问,确认/稍后回调各自触发', () => {
    const onResume = vi.fn()
    const onDismiss = vi.fn()
    render(
      <FallbackBanner
        fallbackNotice={notice()}
        t={makeT()}
        resumePrompt={{ visible: true, taskLabel: '刚才中断的长任务' }}
        onResumeInterrupted={onResume}
        onDismissResume={onDismiss}
      />,
    )
    const prompt = screen.getByTestId('fallback-resume-prompt')
    expect(prompt.textContent).toContain('额度已恢复')
    expect(prompt.textContent).toContain('继续刚才中断的任务')
    expect(prompt.textContent).toContain('刚才中断的长任务')
    fireEvent.click(screen.getByTestId('fallback-resume-confirm'))
    expect(onResume).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByTestId('fallback-resume-dismiss'))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('缺省不传 resumePrompt → 无续跑询问(旧横幅形态不变)', () => {
    render(<FallbackBanner fallbackNotice={notice()} t={makeT()} />)
    expect(screen.queryByTestId('fallback-resume-prompt')).toBeNull()
    expect(document.body.textContent).toContain('已切换到备用模型')
  })

  // 2026-11-26(用户定档):「我的号池」通道换号要交代 —— reason=account_switch 走账号口径文案,
  // 不能被普通模型换腿的 fallbackNotice 兜住(两条文案语义不同:一条换号,一条换模型)。
  it('reason=account_switch → 走 fallbackAccountSwitch 账号口径,而不是 fallbackNotice', () => {
    render(
      <FallbackBanner
        fallbackNotice={{ primaryModel: '号A', backupModel: '号B', reason: 'account_switch' }}
        t={makeT()}
      />,
    )
    expect(document.body.textContent).toContain('本次由备用账号 号B 作答')
    expect(document.body.textContent).not.toContain('已切换到备用模型')
  })

  it('心智边界:续跑区明示免费仍可用,且全树不暗示充值', () => {
    render(
      <FallbackBanner fallbackNotice={notice()} t={makeT()} resumePrompt={{ visible: true }} />,
    )
    const hint = screen.getByTestId('fallback-resume-free-hint')
    expect(hint.textContent).toContain('免费额度仍可使用')
    const all = document.body.textContent ?? ''
    for (const w of FORBIDDEN_RECHARGE_WORDS) {
      expect(all).not.toContain(w)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
