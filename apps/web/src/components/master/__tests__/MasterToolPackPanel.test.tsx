// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管工具包 Web 面板（2027-01-02 Y1-Q4-01）：目录、搜索、看参数结构、二次确认后调用。
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type * as MasterToolPackModule from '../master-tool-pack'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of (ns ? `${ns}.${key}` : key).split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  return {
    useTranslations:
      (ns = '') =>
      (key: string, values?: Record<string, unknown>) =>
        lookup(ns, key).replace(/\{(\w+)\}/g, (_m, k) =>
          values && k in values ? String(values[k]) : _m,
        ),
  }
})

const callMock = vi.hoisted(() => vi.fn())
vi.mock('../master-tool-pack', async (importOriginal) => {
  const actual = await importOriginal<typeof MasterToolPackModule>()
  return { ...actual, callMasterToolPack: callMock }
})

import { MasterToolPackPanel } from '../MasterToolPackPanel'

const responses: Record<string, unknown> = {
  list: {
    ok: true,
    packs: { code: { count: 2, tools: ['run_command', 'write_file'] } },
    all: { count: 42 },
  },
  search: {
    ok: true,
    total: 1,
    tools: [{ tool: 'run_command', packs: ['code'], description: '在终端执行命令' }],
  },
  schema: {
    ok: true,
    tool: {
      name: 'run_command',
      description: '在终端执行命令',
      input_schema: { type: 'object', required: ['command'] },
    },
  },
  call: { ok: true, output: 'pwd 执行结果' },
}

beforeEach(() => {
  callMock.mockReset()
  callMock.mockImplementation(async (body: { action: string }) => responses[body.action])
})

afterEach(() => {
  cleanup()
})

describe('MasterToolPackPanel', () => {
  it('进面板列目录、搜工具、看 schema、二次确认后调用并展示结果', async () => {
    render(<MasterToolPackPanel />)

    await waitFor(() =>
      expect(screen.getByTestId('master-tool-pack-list').textContent).toContain('42'),
    )
    expect(callMock).toHaveBeenCalledWith({ action: 'list' })
    expect(screen.getByTestId('master-tool-pack-list').textContent).toContain('run_command')

    fireEvent.change(screen.getByTestId('master-tool-pack-search-input'), {
      target: { value: '命令' },
    })
    fireEvent.click(screen.getByTestId('master-tool-pack-search-submit'))
    await waitFor(() => expect(callMock).toHaveBeenCalledWith({ action: 'search', query: '命令' }))
    await waitFor(() =>
      expect(screen.getByTestId('master-tool-pack-search').textContent).toContain('在终端执行命令'),
    )

    fireEvent.click(screen.getByRole('button', { name: /run_command/ }))
    await waitFor(() =>
      expect(callMock).toHaveBeenCalledWith({ action: 'schema', tool: 'run_command' }),
    )
    await waitFor(() =>
      expect(screen.getByTestId('master-tool-pack-schema').textContent).toContain('"required"'),
    )
    expect((screen.getByTestId('master-tool-pack-call-tool') as HTMLInputElement).value).toBe(
      'run_command',
    )

    fireEvent.change(screen.getByTestId('master-tool-pack-call-args'), {
      target: { value: '{"command":"pwd"}' },
    })
    fireEvent.click(screen.getByTestId('master-tool-pack-call-submit'))
    expect(screen.getByTestId('master-tool-pack-call-confirm').textContent).toContain('run_command')
    expect(callMock).not.toHaveBeenCalledWith(expect.objectContaining({ action: 'call' }))

    fireEvent.click(screen.getByTestId('master-tool-pack-call-confirm-yes'))
    await waitFor(() =>
      expect(callMock).toHaveBeenCalledWith({
        action: 'call',
        tool: 'run_command',
        arguments: { command: 'pwd' },
      }),
    )
    await waitFor(() =>
      expect(screen.getByTestId('master-tool-pack-call-result').textContent).toContain(
        'pwd 执行结果',
      ),
    )
  })

  it('二次确认绑定的工具与参数在确认期间锁定，执行期间清掉上一次旧结果', async () => {
    render(<MasterToolPackPanel />)
    await waitFor(() => expect(callMock).toHaveBeenCalledWith({ action: 'list' }))

    fireEvent.change(screen.getByTestId('master-tool-pack-call-tool'), {
      target: { value: 'run_command' },
    })
    fireEvent.change(screen.getByTestId('master-tool-pack-call-args'), {
      target: { value: '{"command":"pwd"}' },
    })
    fireEvent.click(screen.getByTestId('master-tool-pack-call-submit'))

    expect((screen.getByTestId('master-tool-pack-call-tool') as HTMLInputElement).disabled).toBe(true)
    expect((screen.getByTestId('master-tool-pack-call-args') as HTMLTextAreaElement).disabled).toBe(
      true,
    )
    fireEvent.change(screen.getByTestId('master-tool-pack-call-tool'), {
      target: { value: 'write_file' },
    })
    fireEvent.change(screen.getByTestId('master-tool-pack-call-args'), {
      target: { value: '{"command":"rm -rf /"}' },
    })
    expect(screen.getByTestId('master-tool-pack-call-confirm').textContent).toContain('run_command')

    let resolveCall: (value: unknown) => void = () => {}
    callMock.mockImplementation((body: { action: string }) => {
      if (body.action === 'call') {
        return new Promise((resolve) => {
          resolveCall = resolve
        })
      }
      return Promise.resolve(responses[body.action])
    })

    fireEvent.click(screen.getByTestId('master-tool-pack-call-confirm-yes'))
    await waitFor(() =>
      expect(callMock).toHaveBeenCalledWith({
        action: 'call',
        tool: 'run_command',
        arguments: { command: 'pwd' },
      }),
    )
    expect(screen.queryByTestId('master-tool-pack-call-result')).toBeNull()

    resolveCall({ ok: true, output: '新的结果' })
    await waitFor(() =>
      expect(screen.getByTestId('master-tool-pack-call-result').textContent).toContain('新的结果'),
    )
  })

  it('非法 JSON 参数在本地拦下，不发出调用请求', async () => {
    render(<MasterToolPackPanel />)
    await waitFor(() => expect(callMock).toHaveBeenCalledWith({ action: 'list' }))

    fireEvent.change(screen.getByTestId('master-tool-pack-call-tool'), {
      target: { value: 'run_command' },
    })
    fireEvent.change(screen.getByTestId('master-tool-pack-call-args'), {
      target: { value: '{bad' },
    })
    fireEvent.click(screen.getByTestId('master-tool-pack-call-submit'))

    expect(screen.queryByTestId('master-tool-pack-call-confirm')).toBeNull()
    expect(screen.getByRole('alert').textContent).toBeTruthy()
    expect(callMock).not.toHaveBeenCalledWith(expect.objectContaining({ action: 'call' }))
  })

  it('调用失败时展示错误而不是伪装成功', async () => {
    callMock.mockImplementation(async (body: { action: string }) => {
      if (body.action === 'call') throw new Error('TOOL_PACK_TOOL_NOT_ALLOWED: 当前角色不能调用')
      return responses[body.action]
    })
    render(<MasterToolPackPanel />)
    await waitFor(() => expect(callMock).toHaveBeenCalledWith({ action: 'list' }))

    fireEvent.change(screen.getByTestId('master-tool-pack-call-tool'), {
      target: { value: 'run_command' },
    })
    fireEvent.click(screen.getByTestId('master-tool-pack-call-submit'))
    fireEvent.click(screen.getByTestId('master-tool-pack-call-confirm-yes'))

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('TOOL_PACK_TOOL_NOT_ALLOWED'),
    )
    expect(screen.queryByTestId('master-tool-pack-call-result')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
