// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import {
  MASTER_ATTACHMENT_MAX_FILES,
  MASTER_ATTACHMENT_MAX_SIZE_BYTES,
  extractMasterAgentLinks,
  readMasterAttachmentContext,
  screenMasterAttachmentCandidates,
} from '../attachments'
import { masterToolDisplayName } from '../../agent-registry/view'

describe('screenMasterAttachmentCandidates', () => {
  it('按 类型 → 大小 → 数量 三档筛，并保留可收部分', () => {
    const { accepted, rejections } = screenMasterAttachmentCandidates(
      [
        { name: 'report.pdf', size: 1024 },
        { name: 'virus.exe', size: 1024 },
        { name: 'huge.zip', size: MASTER_ATTACHMENT_MAX_SIZE_BYTES + 1 },
        { name: 'notes.md', size: 10 },
      ],
      0,
    )
    expect(accepted.map((file) => file.name)).toEqual(['report.pdf', 'notes.md'])
    expect(rejections).toEqual([
      { code: 'accept', fileNames: ['virus.exe'] },
      { code: 'max_file_size', fileNames: ['huge.zip'] },
    ])
  })

  it('数量超上限时收满后把多余项按 max_files 聚合成一条', () => {
    const candidates = Array.from({ length: MASTER_ATTACHMENT_MAX_FILES + 2 }, (_, i) => ({
      name: `a${i}.txt`,
      size: 1,
    }))
    const { accepted, rejections } = screenMasterAttachmentCandidates(candidates, 0)
    expect(accepted).toHaveLength(MASTER_ATTACHMENT_MAX_FILES)
    expect(rejections).toEqual([{ code: 'max_files', fileNames: ['a30.txt', 'a31.txt'] }])
  })
})

describe('readMasterAttachmentContext', () => {
  const translate = (key: string) => key

  it('图片如实报不可读，文档转换成功拼进正文块', async () => {
    const block = await readMasterAttachmentContext(
      [
        { fileId: 'f1', name: 'a.pdf', mimeType: 'application/pdf' },
        { fileId: 'f2', name: 'p.png', mimeType: 'image/png' },
      ],
      async () => ({ success: true, markdown: '# 标题' }),
      translate,
    )
    expect(block.context).toBe('【附件:a.pdf】\n# 标题')
    expect(block.failures).toEqual(['p.png:attachmentImageUnreadable'])
  })

  it('转换失败不抛错，写进 failures 并继续后面的附件', async () => {
    const block = await readMasterAttachmentContext(
      [
        { fileId: 'f1', name: 'broken.pdf', mimeType: 'application/pdf' },
        { fileId: 'f2', name: 'ok.txt', mimeType: 'text/plain' },
      ],
      async (fileId) =>
        fileId === 'f1'
          ? { success: false, error: '解析失败' }
          : { success: true, markdown: '正文' },
      translate,
    )
    expect(block.context).toBe('【附件:ok.txt】\n正文')
    expect(block.failures).toEqual(['broken.pdf:解析失败'])
  })
})

describe('extractMasterAgentLinks + masterToolDisplayName', () => {
  it('从 agent_registry 回执提取相关智能体并去重', () => {
    const links = extractMasterAgentLinks([
      {
        toolName: 'agent_registry',
        status: 'success',
        result: {
          data: {
            displayName: '运营官',
            definition: { id: 'def-1' },
          },
        },
      },
      {
        toolName: 'agent_registry',
        status: 'error',
        result: { data: { displayName: '失败的', definition: { id: 'def-x' } } },
      },
    ])
    expect(links).toEqual([{ id: 'def-1', displayName: '运营官' }])
  })

  it('工具动作名对已知工具给中文，未知工具兜底不露英文', () => {
    expect(masterToolDisplayName('agent_registry')).toBe('查智能体注册表')
    expect(masterToolDisplayName('unknown_tool')).toBe('调用工具')
  })
})