import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  fetchApi: vi.fn(),
  close: vi.fn(),
  handlers: null as Record<string, ((evt: unknown) => void) | undefined> | null,
  auth: { token: 'token-1', user: { nickname: '张三', username: 'zhangsan' } },
}))

vi.mock('@/lib/download', () => ({ downloadBlob: vi.fn() }))
vi.mock('@/components/common', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/api', () => ({ fetchApi: mocks.fetchApi }))
vi.mock('@/lib/api-base-url', () => ({ resolveWsApiBaseUrl: () => 'ws://localhost:8800' }))
vi.mock('@ihui/api-client', () => ({
  subscribeUserBroadcast: (
    _config: unknown,
    handlers: Record<string, ((evt: unknown) => void) | undefined>,
  ) => {
    mocks.handlers = handlers
    return { close: mocks.close }
  },
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: Object.assign(
    (selector: (state: typeof mocks.auth) => unknown) => selector(mocks.auth),
    { getState: () => mocks.auth },
  ),
}))
vi.mock('next-intl', async () => {
  const mod = await import('@ihui/i18n/messages/web/zh-CN.json')
  const data = (mod.default ?? mod) as Record<string, unknown>
  const lookup = (ns: string, key: string): string => {
    if (ns === 'officeCollab') {
      const fallback: Record<string, string> = {
        online: '{count} 人在线',
        connected: '协同编辑已连接',
        self: '我',
      }
      if (fallback[key]) return fallback[key]!
    }
    let cur: unknown = data
    for (const part of `${ns}.${key}`.split('.')) {
      if (cur && typeof cur === 'object' && part in cur) {
        cur = (cur as Record<string, unknown>)[part]
      } else {
        return `${ns}.${key}`
      }
    }
    return typeof cur === 'string' ? cur : `${ns}.${key}`
  }
  const translator =
    (ns: string) =>
    (key: string, values?: Record<string, unknown>): string => {
      const tpl = lookup(ns, key)
      return values
        ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`))
        : tpl
    }
  const translators = new Map<string, ReturnType<typeof translator>>()
  return {
    useTranslations: (ns: string) => {
      let stable = translators.get(ns)
      if (!stable) {
        stable = translator(ns)
        translators.set(ns, stable)
      }
      return stable
    },
  }
})
vi.mock('@/components/editor/RichTextEditor', async () => {
  const React = await import('react')
  return {
    RichTextEditor: React.forwardRef(function MockRichTextEditor(
      props: { value?: string; onChange?: (html: string) => void },
      ref: React.ForwardedRef<{ getHTML: () => string }>,
    ) {
      const value = props.value ?? ''
      React.useImperativeHandle(ref, () => ({ getHTML: () => value }))
      return React.createElement('textarea', {
        value,
        'aria-label': '文档正文',
        onChange: (event: { target: { value: string } }) => props.onChange?.(event.target.value),
      })
    }),
  }
})

import { DocEditPanel } from '../doc-edit-panel'
import { makeDocx } from '@/lib/__tests__/fixtures/make-docx'

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

function docxFile(bytes: Uint8Array): File {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new File([copy], '协同.docx', { type: DOCX_MIME })
}

describe('DocEditPanel 多人实时协同', () => {
  beforeEach(() => {
    mocks.fetchApi.mockReset()
    mocks.handlers = null
    mocks.fetchApi.mockImplementation((url: string) => {
      if (url.endsWith('/heartbeat')) {
        return Promise.resolve({
          success: true,
          data: {
            seq: 1,
            peers: [{ peerId: 'peer-remote', name: '李四', sheetName: null, ref: null }],
            cells: [],
          },
        })
      }
      return Promise.resolve({ success: true, data: {} })
    })
  })

  afterEach(() => cleanup())

  it('在线头像可见,远端正文实时写入编辑器且不回放,本地编辑上报状态补丁', async () => {
    const bytes = await makeDocx(['原始正文'])
    const file = docxFile(bytes)
    render(
      <DocEditPanel file={file} name="协同.docx" collabFileId="file-1" onClose={() => undefined} />,
    )
    const presence = await screen.findByTestId('doc-collab-presence')
    expect(presence.textContent).toContain('1 人在线')
    const editor = (await screen.findByLabelText('文档正文')) as HTMLTextAreaElement
    await waitFor(() => expect(editor.value).toContain('原始正文'))
    expect(editor.value).not.toContain('远端正文')
    expect(
      mocks.fetchApi.mock.calls.filter(([url]) => String(url).endsWith('/collab/state')),
    ).toHaveLength(0)

    await waitFor(() => expect(mocks.handlers).not.toBeNull())
    act(() => {
      mocks.handlers?.['office:collab']?.({
        event: 'office:collab',
        data: {
          fileId: 'file-1',
          kind: 'state',
          scope: 'docx',
          peerId: 'peer-remote',
          fields: { html: '<p>远端正文</p>' },
          seq: 2,
          at: new Date().toISOString(),
        },
      })
    })
    await waitFor(() => expect(editor.value).toBe('<p>远端正文</p>'))
    expect(
      mocks.fetchApi.mock.calls.filter(([url]) => String(url).endsWith('/collab/state')),
    ).toHaveLength(0)

    fireEvent.change(editor, { target: { value: '<p>本地协作修改</p>' } })
    await waitFor(() => {
      const calls = mocks.fetchApi.mock.calls.filter(([url]) =>
        String(url).endsWith('/collab/state'),
      )
      expect(calls).toHaveLength(1)
      expect(JSON.parse(calls[0]![1].body as string)).toMatchObject({
        scope: 'docx',
        fields: { html: '<p>本地协作修改</p>' },
      })
    })
  })
})
