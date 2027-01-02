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
  return {
    useTranslations: (ns: string) => (key: string, values?: Record<string, unknown>) => {
      const tpl = lookup(ns, key)
      return values
        ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`))
        : tpl
    },
  }
})

import { XlsxEditPanel } from '../xlsx-edit-panel'

async function makeWorkbook(): Promise<Uint8Array<ArrayBuffer>> {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
  )
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  )
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="销售表" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  )
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
  )
  zip.file(
    'xl/worksheets/sheet1.xml',
    `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><dimension ref="A1:B2"/><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>月份</t></is></c><c r="B1" t="inlineStr"><is><t>销量</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>一月</t></is></c><c r="B2"><v>100</v></c></row></sheetData></worksheet>`,
  )
  return (await zip.generateAsync({ type: 'uint8array' })) as unknown as Uint8Array<ArrayBuffer>
}

describe('XlsxEditPanel 多人实时协同', () => {
  beforeEach(() => {
    mocks.fetchApi.mockReset()
    mocks.close.mockReset()
    mocks.handlers = null
    mocks.fetchApi.mockImplementation((url: string) => {
      if (url.endsWith('/heartbeat')) {
        return Promise.resolve({
          success: true,
          data: {
            seq: 0,
            peers: [{ peerId: 'peer-remote', name: '李四', sheetName: null, ref: null }],
            cells: [],
          },
        })
      }
      return Promise.resolve({ success: true, data: {} })
    })
  })

  afterEach(() => {
    cleanup()
  })

  it('结构与样式变化走状态补丁同步,远端表格状态可合并到当前工作簿', async () => {
    const bytes = await makeWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(
      <XlsxEditPanel
        file={file}
        name="销售.xlsx"
        collabFileId="file-1"
        onClose={() => undefined}
      />,
    )
    await screen.findByTestId('xlsx-collab-presence')
    await waitFor(() => expect(screen.getByText('月份')).toBeTruthy())
    fireEvent.click(screen.getByTestId('xlsx-edit-sheet-duplicate'))
    await waitFor(() => {
      const stateCalls = mocks.fetchApi.mock.calls.filter(([url]) =>
        String(url).endsWith('/collab/state'),
      )
      expect(stateCalls.length).toBeGreaterThan(0)
    })
    const stateCalls = mocks.fetchApi.mock.calls.filter(([url]) =>
      String(url).endsWith('/collab/state'),
    )
    const body = JSON.parse(stateCalls[0]![1].body as string) as {
      scope: string
      fields: { sheets: Array<{ rows: string[][]; raws: string[][] }> }
    }
    expect(body.scope).toBe('xlsx')
    expect(body.fields.sheets.length).toBe(2)

    const remoteSheets = body.fields.sheets.map((sheet, index) => ({
      ...sheet,
      ...(index === 0 ? { name: '远端表' } : {}),
      rows: sheet.rows.map((row, r) =>
        r === 0 ? row.map((v, c) => (c === 0 ? '远端样式' : v)) : row,
      ),
      raws: sheet.raws.map((row, r) =>
        r === 0 ? row.map((v, c) => (c === 0 ? '远端样式' : v)) : row,
      ),
    }))
    await waitFor(() => expect(mocks.handlers).not.toBeNull())
    act(() => {
      mocks.handlers?.['office:collab']?.({
        event: 'office:collab',
        data: {
          fileId: 'file-1',
          kind: 'state',
          scope: 'xlsx',
          peerId: 'peer-remote',
          fields: { sheets: remoteSheets },
          seq: 3,
          at: new Date().toISOString(),
        },
      })
    })
    await waitFor(() => expect(screen.getByText('远端样式')).toBeTruthy())
    expect(screen.getByText('远端表')).toBeTruthy()
  })

  it('显示在线协作者、合并远端单元格改动并上报本地改值', async () => {
    const bytes = await makeWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(
      <XlsxEditPanel
        file={file}
        name="销售.xlsx"
        collabFileId="file-1"
        onClose={() => undefined}
      />,
    )
    const presence = await screen.findByTestId('xlsx-collab-presence')
    expect(presence.textContent).toContain('1 人在线')
    expect(screen.getByTestId('xlsx-collab-peer').textContent).toBe('李')

    await waitFor(() => expect(mocks.handlers).not.toBeNull())
    act(() => {
      mocks.handlers?.['office:collab']?.({
        event: 'office:collab',
        data: {
          fileId: 'file-1',
          kind: 'op',
          peerId: 'peer-remote',
          sheetName: '销售表',
          ref: 'A2',
          raw: '远端一月',
          seq: 1,
          at: new Date().toISOString(),
        },
      })
    })
    await waitFor(() => expect(screen.getByText('远端一月')).toBeTruthy())

    const a1Cell = screen.getByText('月份').closest('td')
    expect(a1Cell).toBeTruthy()
    fireEvent.mouseDown(a1Cell!, { button: 0 })
    await waitFor(() => {
      const inputs = screen.getAllByRole('textbox') as HTMLInputElement[]
      expect(inputs.find((input) => input.value === '月份')).toBeTruthy()
    })
    const a1 = (screen.getAllByRole('textbox') as HTMLInputElement[]).find(
      (input) => input.value === '月份',
    )
    fireEvent.change(a1!, { target: { value: '新月份' } })
    await waitFor(() => {
      const opCalls = mocks.fetchApi.mock.calls.filter(([url]) =>
        String(url).endsWith('/collab/op'),
      )
      expect(opCalls.length).toBeGreaterThan(0)
      expect(JSON.parse(opCalls[opCalls.length - 1]![1].body as string)).toMatchObject({
        sheetName: '销售表',
        ref: 'A1',
        raw: '新月份',
      })
    })
  })
})
