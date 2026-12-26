// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import {
  CANVAS_FILE_NODE_TYPE,
  canvasFileExtOf,
  canvasFileNameFromUrl,
  canvasFileNodeData,
  canvasFileNodeInfoOf,
  canvasFileNodeSummaryOf,
  canvasNodeSummaryOf,
  createCanvasNode,
  formatCanvasFileSize,
  normalizeCanvasFileUrl,
} from '../index'

describe('通用文件节点(file:asset)数据契约', () => {
  it('规范化站内上传与 CDN 地址,拒绝危险或不可持久化地址', () => {
    expect(normalizeCanvasFileUrl('/uploads/report.pdf')).toBe('/uploads/report.pdf')
    expect(normalizeCanvasFileUrl('https://file.aizhs.top/uploads/report.pdf?x=1')).toBe(
      '/uploads/report.pdf?x=1',
    )
    expect(normalizeCanvasFileUrl('https://example.com/a/b.docx')).toBe(
      'https://example.com/a/b.docx',
    )
    expect(normalizeCanvasFileUrl('https://example.com/uploads/report.pdf')).toBe(
      'https://example.com/uploads/report.pdf',
    )
    expect(normalizeCanvasFileUrl('http://localhost:3005/uploads/report.pdf')).toBe(
      '/uploads/report.pdf',
    )
    expect(normalizeCanvasFileUrl('javascript:alert(1)')).toBe('')
    expect(normalizeCanvasFileUrl('data:text/html,hi')).toBe('')
    expect(normalizeCanvasFileUrl('blob:https://aizhs.top/1')).toBe('')
    expect(normalizeCanvasFileUrl('//evil.example/file')).toBe('')
    expect(normalizeCanvasFileUrl('  /uploads/a b.pdf  ')).toBe('')
  })

  it('从上传结果与 URL 生成统一元数据与摘要', () => {
    expect(canvasFileNameFromUrl('/uploads/%E5%B9%B4%E6%8A%A5.pdf?t=1')).toBe('年报.pdf')
    expect(canvasFileExtOf('年报.PDF')).toBe('pdf')
    expect(canvasFileExtOf('.env')).toBe('')
    expect(formatCanvasFileSize(512)).toBe('512 B')
    expect(formatCanvasFileSize(2048)).toBe('2.0 KB')
    expect(formatCanvasFileSize(2 * 1024 * 1024)).toBe('2.0 MB')

    const data = canvasFileNodeData({
      url: 'https://file.aizhs.top/uploads/report.pdf',
      filename: '年度报告.pdf',
      mimeType: 'application/pdf',
      size: '2048',
      fileId: 'upload-1',
      source: 'upload',
    })
    expect(data).toEqual({
      url: '/uploads/report.pdf',
      filename: '年度报告.pdf',
      mimeType: 'application/pdf',
      size: 2048,
      workspaceFileId: 'upload-1',
      source: 'upload',
    })
    const node = createCanvasNode(CANVAS_FILE_NODE_TYPE, { x: 0, y: 0 }, { data })
    expect(canvasFileNodeInfoOf(node)).toMatchObject({
      url: '/uploads/report.pdf',
      filename: '年度报告.pdf',
      size: 2048,
    })
    expect(canvasFileNodeSummaryOf(node)).toBe('年度报告.pdf · PDF · 2.0 KB')
    expect(canvasNodeSummaryOf(node)).toBe('年度报告.pdf · PDF · 2.0 KB')
  })

  it('未绑定文件时给出可执行空态摘要', () => {
    const node = createCanvasNode(CANVAS_FILE_NODE_TYPE, { x: 0, y: 0 })
    expect(canvasFileNodeSummaryOf(node)).toContain('上传文件')
    expect(canvasNodeSummaryOf(node)).toContain('上传文件')
  })
})
