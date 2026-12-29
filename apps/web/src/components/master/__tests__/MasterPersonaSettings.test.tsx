// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// next-intl：真站有 provider，组件单测没有；按 zh-CN 真词条解析，断言照旧读中文。
vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import { MasterPersonaSettings } from '../MasterPersonaSettings'

afterEach(cleanup)

const EMPTY = {
  style: null,
  proactivity: null,
  preferredName: null,
  modelTier: null,
  modelTierModels: { auto: null, fast: null, strong: null },
}

describe('MasterPersonaSettings', () => {
  it('收起时一行摘要说清当前偏好', () => {
    render(
      <MasterPersonaSettings
        value={{ style: 'brief', proactivity: 'proactive', preferredName: '李总', modelTier: null }}
        onSave={vi.fn()}
      />,
    )
    expect(screen.getByTestId('master-persona-toggle').textContent).toContain(
      '沟通偏好：简短 · 主动 · 称呼「李总」',
    )
    expect(screen.queryByLabelText('怎么称呼你（留空按默认）')).toBeNull()
  })

  it('点选风格与称呼后保存，回调收到完整偏好', async () => {
    const onSave = vi.fn().mockResolvedValue({
      style: 'brief',
      proactivity: null,
      preferredName: '李总',
      modelTier: null,
    })
    render(<MasterPersonaSettings value={EMPTY} onSave={onSave} />)

    fireEvent.click(screen.getByTestId('master-persona-toggle'))
    fireEvent.click(screen.getByRole('button', { name: '简短' }))
    fireEvent.change(screen.getByLabelText('怎么称呼你（留空按默认）'), {
      target: { value: '李总' },
    })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({
        style: 'brief',
        proactivity: null,
        preferredName: '李总',
        modelTier: null,
        modelTierModels: { auto: null, fast: null, strong: null },
      }),
    )
  })

  it('打开设置期间档位模型被别处更新，保存其它偏好不会把它回滚', async () => {
    const onSave = vi.fn().mockResolvedValue(EMPTY)
    const { rerender } = render(<MasterPersonaSettings value={EMPTY} onSave={onSave} />)

    fireEvent.click(screen.getByTestId('master-persona-toggle'))
    fireEvent.click(screen.getByRole('button', { name: '简短' }))
    rerender(
      <MasterPersonaSettings
        value={{
          ...EMPTY,
          modelTierModels: { auto: null, fast: null, strong: 'qoder/gfmodel' },
        }}
        onSave={onSave}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          style: 'brief',
          modelTierModels: { auto: null, fast: null, strong: 'qoder/gfmodel' },
        }),
      ),
    )
  })

  it('点「恢复默认」立即落库，不再要求二次保存', async () => {
    const onSave = vi.fn().mockResolvedValue(EMPTY)
    render(
      <MasterPersonaSettings
        value={{
          style: 'detailed',
          proactivity: 'passive',
          preferredName: '李总',
          modelTier: null,
        }}
        onSave={onSave}
      />,
    )

    fireEvent.click(screen.getByTestId('master-persona-toggle'))
    fireEvent.click(screen.getByRole('button', { name: '恢复默认' }))

    await waitFor(() => expect(onSave).toHaveBeenCalledWith(EMPTY))
  })

  it('保存失败如实报错，不假装成功', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('网络断了'))
    render(<MasterPersonaSettings value={EMPTY} onSave={onSave} />)

    fireEvent.click(screen.getByTestId('master-persona-toggle'))
    fireEvent.click(screen.getByRole('button', { name: '简短' }))
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => expect(screen.getByText('网络断了')).toBeTruthy())
    expect(screen.getByTestId('master-persona-toggle').textContent).toContain('沟通偏好：默认')
  })

  it('选中后把选项说明写在下面，触屏也看得到', () => {
    render(<MasterPersonaSettings value={EMPTY} onSave={vi.fn()} />)

    fireEvent.click(screen.getByTestId('master-persona-toggle'))
    fireEvent.click(screen.getByRole('button', { name: '简短' }))
    expect(screen.getByText('先给结论，细节按需展开')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '主动' }))
    expect(screen.getByText('小事直接做，做完回报')).toBeTruthy()
  })

  it('三组选项用 aria-pressed 暴露选中态，再点一次即取消', () => {
    render(
      <MasterPersonaSettings
        value={{ style: 'brief', proactivity: 'proactive', preferredName: null, modelTier: 'fast' }}
        onSave={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByTestId('master-persona-toggle'))

    const brief = screen.getByRole('button', { name: '简短' })
    const detailed = screen.getByRole('button', { name: '详细' })
    const proactive = screen.getByRole('button', { name: '主动' })
    const passive = screen.getByRole('button', { name: '先问再做' })
    const fast = screen.getByRole('button', { name: '快档' })
    const auto = screen.getByRole('button', { name: '自动' })
    expect(brief.getAttribute('aria-pressed')).toBe('true')
    expect(detailed.getAttribute('aria-pressed')).toBe('false')
    expect(proactive.getAttribute('aria-pressed')).toBe('true')
    expect(passive.getAttribute('aria-pressed')).toBe('false')
    expect(fast.getAttribute('aria-pressed')).toBe('true')
    expect(auto.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(brief)
    expect(brief.getAttribute('aria-pressed')).toBe('false')
    expect(detailed.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(fast)
    expect(fast.getAttribute('aria-pressed')).toBe('false')
    expect(auto.getAttribute('aria-pressed')).toBe('true')
  })

  it('保存成功收起后焦点回到偏好开关，并用状态区播报结果', async () => {
    const onSave = vi.fn().mockResolvedValue({ ...EMPTY, style: 'brief' })
    render(<MasterPersonaSettings value={EMPTY} onSave={onSave} />)
    const toggle = screen.getByTestId('master-persona-toggle')

    fireEvent.click(toggle)
    fireEvent.click(screen.getByRole('button', { name: '简短' }))
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => expect(document.activeElement).toBe(toggle))
    expect(screen.queryByLabelText('怎么称呼你（留空按默认）')).toBeNull()
    expect(screen.getByRole('status').textContent).toContain('已保存')
  })

  it('恢复默认收起后焦点同样回到偏好开关', async () => {
    const onSave = vi.fn().mockResolvedValue(EMPTY)
    render(
      <MasterPersonaSettings
        value={{
          style: 'detailed',
          proactivity: 'passive',
          preferredName: '李总',
          modelTier: 'strong',
        }}
        onSave={onSave}
      />,
    )
    const toggle = screen.getByTestId('master-persona-toggle')

    fireEvent.click(toggle)
    fireEvent.click(screen.getByRole('button', { name: '恢复默认' }))

    await waitFor(() => expect(document.activeElement).toBe(toggle))
    expect(screen.getByRole('status').textContent).toContain('已恢复默认')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
