// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ChatMessage } from '@/stores/chat'
import { MasterDefinitionLink } from '../master-definition-link'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

const toolCalls = [
  {
    toolName: 'agent_registry',
    status: 'success',
    result: { action: 'inspect', data: { definition: { id: 'agent/1' } } },
  },
] as unknown as ChatMessage['toolCalls']

afterEach(() => {
  cleanup()
  window.history.replaceState({}, '', '/')
})

describe('总管配置入口', () => {
  it('普通页面走站内链接，不再整页刷新', () => {
    window.history.replaceState({}, '', '/')
    render(<MasterDefinitionLink toolCalls={toolCalls} labelNamespace="quickKey" />)
    const link = screen.getByRole('link', { name: 'openFullConfig' })
    expect(link.getAttribute('href')).toBe('/master?edit=agent%2F1')
  })

  it('已在总管页时就地广播定义 id，由抽屉接管', () => {
    window.history.replaceState({}, '', '/master')
    const listener = vi.fn()
    window.addEventListener('master:open-definition', listener)
    render(<MasterDefinitionLink toolCalls={toolCalls} />)
    fireEvent.click(screen.getByRole('link', { name: 'openFullConfig' }))
    expect(listener).toHaveBeenCalledTimes(1)
    expect((listener.mock.calls[0]?.[0] as CustomEvent).detail).toEqual({ id: 'agent/1' })
    window.removeEventListener('master:open-definition', listener)
  })
})
