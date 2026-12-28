// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('@ihui/ui-react', () => ({
  Switch: () => <button type="button" role="switch" aria-checked="false" />,
}))

import { SourceList } from '../src/components/context/SourceList'
import type { ContextSource } from '@ihui/shared/context/index'

describe('SourceList', () => {
  it('renders backend context sources with history/codebase/mention types without crashing', () => {
    const sources = [
      { type: 'history', label: '历史对话', description: 'd', budgetPercent: 40, enabled: true },
      { type: 'codebase', label: '代码库', description: 'd', budgetPercent: 30, enabled: true },
      { type: 'mention', label: '@ 提及', description: 'd', budgetPercent: 20, enabled: true },
      { type: 'web', label: 'Web 搜索', description: 'd', budgetPercent: 5, enabled: true },
      { type: 'database', label: 'DB Schema', description: 'd', budgetPercent: 5, enabled: true },
    ] as ContextSource[]

    render(<SourceList sources={sources} />)

    for (const source of sources) {
      expect(screen.getByText(source.label)).toBeTruthy()
    }
  })

  it('falls back to a default icon for unknown future source types', () => {
    const sources = [
      {
        type: 'future-source',
        label: '未来来源',
        description: 'd',
        budgetPercent: 10,
        enabled: true,
      },
    ] as unknown as ContextSource[]

    render(<SourceList sources={sources} />)

    expect(screen.getByText('未来来源')).toBeTruthy()
  })
})
