// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CANVAS_FILE_NODE_TYPE,
  CanvasStore,
  addCanvasNode,
  createCanvasNode,
  createEmptyCanvasDocument,
} from '@ihui/shared/canvas'

const uploadFileMultipartMock = vi.fn()

vi.mock('@ihui/api-client', () => ({
  resolveFileUrl: (path: string) => path,
  uploadFileMultipart: (...args: unknown[]) => uploadFileMultipartMock(...args),
}))

vi.mock('@/components/common/Toaster', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

vi.mock('next/dynamic', () => ({
  default: () =>
    function MockViewer() {
      return null
    },
}))

import { CanvasFileNodeBody } from '@/components/canvas/canvas-file-node-body'
import { CanvasWorkbenchContext } from '@/components/canvas/canvas-context'

afterEach(() => {
  cleanup()
  uploadFileMultipartMock.mockReset()
})

function createHarness() {
  const node = createCanvasNode(CANVAS_FILE_NODE_TYPE, { x: 0, y: 0 })
  const store = new CanvasStore(addCanvasNode(createEmptyCanvasDocument('画布'), node))

  function Harness() {
    const state = useSyncExternalStore(store.subscribe, store.getState)
    const current = state.doc.nodes.find((item) => item.id === node.id)!
    return (
      <CanvasWorkbenchContext.Provider value={{ store, beginEdit: () => {}, endEdit: () => {} }}>
        <CanvasFileNodeBody node={current} />
      </CanvasWorkbenchContext.Provider>
    )
  }

  render(<Harness />)
  return { node, store }
}

describe('CanvasFileNodeBody · 画布文件节点', () => {
  it('粘贴文件地址后写入节点元数据,并展示统一查看器入口', () => {
    const { node, store } = createHarness()
    const input = screen.getByTestId('canvas-file-url-input')

    fireEvent.change(input, { target: { value: 'https://example.com/reports/annual.pdf?id=7' } })
    fireEvent.click(screen.getByTestId('canvas-file-bind-url'))

    const saved = store.getState().doc.nodes.find((item) => item.id === node.id)!
    expect(saved.data).toMatchObject({
      url: 'https://example.com/reports/annual.pdf?id=7',
      filename: 'annual.pdf',
      source: 'url',
    })
    expect(screen.getByTestId('canvas-file-name').textContent).toBe('annual.pdf')
    expect(screen.getByTestId('canvas-file-open')).toBeTruthy()
  })

  it('触发上传后把上传返回的站内地址与文件 ID 写回节点', async () => {
    uploadFileMultipartMock.mockResolvedValue({
      success: true,
      data: {
        id: 'file-42',
        name: '方案.docx',
        path: 'https://file.aizhs.top/uploads/plan.docx',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        size: 2048,
      },
    })
    const { node, store } = createHarness()
    const file = new File(['PK\x03\x04'], '方案.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })

    await act(async () => {
      fireEvent.change(screen.getByTestId('canvas-file-input'), { target: { files: [file] } })
    })

    await waitFor(() => {
      const saved = store.getState().doc.nodes.find((item) => item.id === node.id)!
      expect(saved.data).toMatchObject({
        url: '/uploads/plan.docx',
        filename: '方案.docx',
        size: 2048,
        workspaceFileId: 'file-42',
      })
    })
    expect(uploadFileMultipartMock).toHaveBeenCalledTimes(1)
  })
})
