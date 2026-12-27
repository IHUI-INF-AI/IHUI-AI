import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import JSZip from 'jszip'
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
  const translators = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  return {
    useTranslations: (ns: string) => {
      let stable = translators.get(ns)
      if (!stable) {
        stable = (key: string, values?: Record<string, unknown>) => {
          const tpl = lookup(ns, key)
          return values
            ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`))
            : tpl
        }
        translators.set(ns, stable)
      }
      return stable
    },
  }
})

import { PptxEditPanel } from '../pptx-edit-panel'

function textShapeXml(id: number, name: string, text: string): string {
  return `<p:sp>
    <p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
    <p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="6858000"/></a:xfrm></p:spPr>
    <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN" sz="2000"/><a:t>${text}</a:t></a:r></a:p></p:txBody>
  </p:sp>`
}

async function makePptx(): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
      <Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
    </Types>`,
  )
  zip.file(
    'ppt/presentation.xml',
    `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
  )
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/slides/slide1.xml',
    `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:cSld><p:spTree>${textShapeXml(2, '标题 1', '第一页标题')}</p:spTree></p:cSld></p:sld>`,
  )
  return zip.generateAsync({ type: 'arraybuffer' })
}

const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'

describe('PptxEditPanel 多人实时协同', () => {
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

  it('在线头像可见,备注与幻灯片状态变化上报,远端状态实时应用且不回放', async () => {
    const bytes = await makePptx()
    const file = new File([bytes], '协同.pptx', { type: PPTX_MIME })
    render(
      <PptxEditPanel
        file={file}
        name="协同.pptx"
        collabFileId="file-1"
        onClose={() => undefined}
      />,
    )
    const presence = await screen.findByTestId('pptx-collab-presence')
    expect(presence.textContent).toContain('1 人在线')
    const notes = (await screen.findByTestId('pptx-edit-notes-1')) as HTMLTextAreaElement
    expect(notes.value).toBe('')
    expect(
      mocks.fetchApi.mock.calls.filter(([url]) => String(url).endsWith('/collab/state')),
    ).toHaveLength(0)

    fireEvent.change(notes, { target: { value: '本地备注' } })
    await waitFor(() => {
      const calls = mocks.fetchApi.mock.calls.filter(([url]) =>
        String(url).endsWith('/collab/state'),
      )
      expect(calls).toHaveLength(1)
    })
    const firstStateCall = mocks.fetchApi.mock.calls.find(([url]) =>
      String(url).endsWith('/collab/state'),
    )!
    const firstBody = JSON.parse(firstStateCall[1].body as string) as {
      scope: string
      fields: { notesDrafts?: Record<string, string> }
    }
    expect(firstBody.scope).toBe('pptx')
    const slideKeys = Object.keys(firstBody.fields.notesDrafts ?? {})
    expect(slideKeys).toHaveLength(1)

    await waitFor(() => expect(mocks.handlers).not.toBeNull())
    act(() => {
      mocks.handlers?.['office:collab']?.({
        event: 'office:collab',
        data: {
          fileId: 'file-1',
          kind: 'state',
          scope: 'pptx',
          peerId: 'peer-remote',
          fields: { notesDrafts: { [slideKeys[0]!]: '远端备注' } },
          seq: 2,
          at: new Date().toISOString(),
        },
      })
    })
    await waitFor(() => expect(notes.value).toBe('远端备注'))
    await new Promise((resolve) => setTimeout(resolve, 250))
    expect(
      mocks.fetchApi.mock.calls.filter(([url]) => String(url).endsWith('/collab/state')),
    ).toHaveLength(1)

    // 本地复制幻灯片 → 上报含 slides 的状态补丁
    fireEvent.click(screen.getByTestId('pptx-edit-duplicate-slide'))
    await waitFor(() => {
      const calls = mocks.fetchApi.mock.calls.filter(([url]) =>
        String(url).endsWith('/collab/state'),
      )
      expect(calls.length).toBe(2)
    })
    const secondStateCall = mocks.fetchApi.mock.calls.filter(([url]) =>
      String(url).endsWith('/collab/state'),
    )[1]!
    const secondBody = JSON.parse(secondStateCall[1].body as string) as {
      fields: { slides?: Array<Record<string, unknown>> }
    }
    expect(secondBody.fields.slides?.length).toBe(2)
    const remoteSlides = [
      ...secondBody.fields.slides!,
      { ...secondBody.fields.slides![0]!, key: 'remote-added-slide' },
    ]
    act(() => {
      mocks.handlers?.['office:collab']?.({
        event: 'office:collab',
        data: {
          fileId: 'file-1',
          kind: 'state',
          scope: 'pptx',
          peerId: 'peer-remote',
          fields: { slides: remoteSlides },
          seq: 4,
          at: new Date().toISOString(),
        },
      })
    })
    await waitFor(() => expect(screen.getByTestId('pptx-edit-slide-3')).toBeTruthy())
  })
})
