// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { extractMasterAgentLinks, MasterAgentLinks } from '../master-agent-links'

afterEach(() => {
  cleanup()
  window.history.pushState({}, '', '/')
})

describe('extractMasterAgentLinks', () => {
  it('从 agent_registry inspect 回执取出定义 id 与中文名', () => {
    const links = extractMasterAgentLinks([
      {
        toolName: 'agent_registry',
        status: 'success',
        result: {
          action: 'inspect',
          data: { displayName: '前端开发专家', meta: { id: 'def-1' } },
        },
      },
    ])
    expect(links).toEqual([{ id: 'def-1', displayName: '前端开发专家' }])
  })

  it('从 agent_ops 派单预演回执取出参与者与主责（并按 id 去重）', () => {
    const links = extractMasterAgentLinks([
      {
        toolName: 'agent_ops',
        status: 'success',
        result: {
          data: {
            planOnly: true,
            plan: {
              participants: [
                { id: 'a', displayName: '架构师' },
                { id: 'b', displayName: '前端开发专家' },
              ],
              lead: { id: 'a', displayName: '架构师' },
            },
          },
        },
      },
    ])
    expect(links).toEqual([
      { id: 'a', displayName: '架构师' },
      { id: 'b', displayName: '前端开发专家' },
    ])
  })

  it('只认成功回执；列表回执等没有定义 id 的形状不硬猜', () => {
    const links = extractMasterAgentLinks([
      {
        toolName: 'agent_registry',
        status: 'error',
        result: { data: { displayName: 'X', meta: { id: 'bad' } } },
      },
      {
        toolName: 'agent_registry',
        status: 'success',
        result: { action: 'list', data: { items: [{ displayName: '只有名字' }] } },
      },
    ])
    expect(links).toEqual([])
  })
})

describe('MasterAgentLinks', () => {
  it('渲染可点名字，链接落到 /master?talk=<id>', () => {
    render(
      <MasterAgentLinks
        toolCalls={[
          {
            toolName: 'agent_registry',
            status: 'success',
            result: JSON.stringify({
              action: 'inspect',
              data: { displayName: '架构师', meta: { id: 'def-a' } },
            }),
          },
        ]}
      />,
    )
    const link = screen.getByTestId('master-agent-link')
    expect(link.textContent).toContain('架构师')
    expect(link.getAttribute('href')).toBe('/master?talk=def-a')
  })

  it('在总管页点击时不跳转，改广播 master:talk-definition', () => {
    window.history.pushState({}, '', '/master')
    const handler = vi.fn()
    window.addEventListener('master:talk-definition', handler)
    render(
      <MasterAgentLinks
        toolCalls={[
          {
            toolName: 'agent_registry',
            status: 'success',
            result: { action: 'inspect', data: { displayName: '架构师', meta: { id: 'def-a' } } },
          },
        ]}
      />,
    )
    fireEvent.click(screen.getByTestId('master-agent-link'))
    expect(handler).toHaveBeenCalledTimes(1)
    const detail = (handler.mock.calls[0]?.[0] as CustomEvent<{ id: string }>).detail
    expect(detail).toEqual({ id: 'def-a' })
    window.removeEventListener('master:talk-definition', handler)
  })

  it('没有命中任何智能体时不渲染', () => {
    render(<MasterAgentLinks toolCalls={[]} />)
    expect(screen.queryByTestId('master-agent-links')).toBeNull()
  })
})
