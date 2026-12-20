// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

import { afterEach, describe, expect, it } from 'vitest'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useFileHandoffStore } from '@/stores/file-handoff'
import {
  buildDockedPageReference,
  buildDockedSelectionReference,
  deliverDockedReferenceToChat,
  deliverDockedScreenshotToChat,
  dockedScreenshotFile,
} from '../dock-chat-bridge'

function mountComposerStub(): HTMLButtonElement {
  const button = document.createElement('button')
  button.dataset.testid = 'send-button'
  document.body.appendChild(button)
  return button
}

afterEach(() => {
  document.querySelectorAll('[data-testid="send-button"]').forEach((el) => el.remove())
  useFileHandoffStore.getState().clear()
  useAiPanelStore.setState({ open: false, workAreaFullscreen: false })
})

describe('dock-chat-bridge', () => {
  it('有选区时发送选区而不是正文摘录', () => {
    const text = buildDockedPageReference({
      title: '示例标题',
      url: 'https://example.com/a',
      description: '页面简介',
      selection: '  选中的   重点  ',
      text: '很长的正文'.repeat(100),
    })
    expect(text).toContain('[浏览器页面]')
    expect(text).toContain('标题：示例标题')
    expect(text).toContain('网址：https://example.com/a')
    expect(text).toContain('简介：页面简介')
    expect(text).toContain('[页面选中文本]')
    expect(text).toContain('选中的 重点')
    expect(text).not.toContain('[页面正文摘录]')
  })

  it('无选区时发送正文摘录并裁剪长度', () => {
    const text = buildDockedPageReference({
      title: '文章',
      url: 'https://example.com/post',
      text: '正'.repeat(5000),
    })
    expect(text).toContain('[页面正文摘录]')
    expect(text).toContain('…')
    expect(text.length).toBeLessThan(4300)
  })

  it('上下文缺字段时用当前标签标题和地址兜底，空页返回空串', () => {
    const text = buildDockedPageReference(
      { url: '' },
      { title: '标签标题', url: 'https://example.com/fallback' },
    )
    expect(text).toContain('标题：标签标题')
    expect(text).toContain('网址：https://example.com/fallback')
    expect(buildDockedPageReference({}, { title: '', url: '' })).toBe('')
  })

  it('右键选区引用只带标题、网址和选中文本，空选区返回空串', () => {
    const text = buildDockedSelectionReference('  第一行\n第二行  ', {
      title: '当前标题',
      url: 'https://example.com/current',
    })
    expect(text).toBe(
      '[浏览器页面]\n标题：当前标题\n网址：https://example.com/current\n\n[页面选中文本]\n第一行 第二行',
    )
    expect(buildDockedSelectionReference('   ')).toBe('')
    expect(buildDockedSelectionReference('长'.repeat(4500))).toContain('…')
  })

  it('base64 截图转成 png 附件并兼容 data URL 前缀', () => {
    const file = dockedScreenshotFile('data:image/png;base64,iVBORw0KGgo=', '网页截图-示例.png')
    expect(file.name).toBe('网页截图-示例.png')
    expect(file.type).toBe('image/png')
    expect(file.size).toBeGreaterThan(0)
  })

  it('发送文本引用前会退出工作区全屏、打开对话并派发引用事件', async () => {
    mountComposerStub()
    useAiPanelStore.setState({ open: false, workAreaFullscreen: true })
    const received: string[] = []
    const listener = (e: Event) => {
      received.push((e as CustomEvent<{ text: string }>).detail.text)
    }
    window.addEventListener('ihui:add-text-reference', listener)
    try {
      const ok = await deliverDockedReferenceToChat('页面上下文')
      expect(ok).toBe(true)
      expect(received).toEqual(['页面上下文'])
      expect(useAiPanelStore.getState().open).toBe(true)
      expect(useAiPanelStore.getState().workAreaFullscreen).toBe(false)
    } finally {
      window.removeEventListener('ihui:add-text-reference', listener)
    }
  })

  it('截图按附件入队交给对话，空数据直接失败', async () => {
    mountComposerStub()
    const ok = await deliverDockedScreenshotToChat('data:image/png;base64,iVBORw0KGgo=', '截图.png')
    expect(ok).toBe(true)
    const pending = useFileHandoffStore.getState().pending
    expect(pending).toHaveLength(1)
    expect(pending[0]?.file.name).toBe('截图.png')
    expect(pending[0]?.file.type).toBe('image/png')
    expect(await deliverDockedScreenshotToChat('', '空.png')).toBe(false)
  })
})
