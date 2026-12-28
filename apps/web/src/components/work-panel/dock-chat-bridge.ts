// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { ADD_TEXT_REFERENCE_EVENT } from '@/components/chat/annotation-anchor'
import type { DockedBrowserPageContext } from '@/lib/tauri-bridge'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useFileHandoffStore } from '@/stores/file-handoff'

const MAX_SELECTION_CHARS = 4000
const MAX_BODY_CHARS = 4000
const MAX_DESCRIPTION_CHARS = 500

function clean(value: string | undefined | null): string {
  return (value || '').replace(/\s+/g, ' ').trim()
}

function clip(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max).trimEnd()}…` : value
}

/**
 * 把当前页上下文整理成一条文本引用（走既有 `ihui:add-text-reference` 通道）。
 * 有用户选区时优先发送选区，没选区时发送正文摘录；空页返回空串由调用方提示。
 */
export interface DockedReferenceLabels {
  readonly pageHeader: string
  readonly title: string
  readonly url: string
  readonly description: string
  readonly selectionHeader: string
  readonly bodyHeader: string
}

const DEFAULT_REFERENCE_LABELS: DockedReferenceLabels = {
  pageHeader: '[浏览器页面]',
  title: '标题：{value}',
  url: '网址：{value}',
  description: '简介：{value}',
  selectionHeader: '[页面选中文本]',
  bodyHeader: '[页面正文摘录]',
}

function formatLabel(template: string, value: string): string {
  return template.replace('{value}', value)
}

export function buildDockedPageReference(
  context: DockedBrowserPageContext | null | undefined,
  fallback?: { title?: string; url?: string },
  labels: DockedReferenceLabels = DEFAULT_REFERENCE_LABELS,
): string {
  if (!context && !fallback) return ''
  const title = clip(clean(context?.title || fallback?.title), 200)
  const url = clip(clean(context?.url || fallback?.url), 1000)
  const description = clip(clean(context?.description), MAX_DESCRIPTION_CHARS)
  const selection = clip(clean(context?.selection), MAX_SELECTION_CHARS)
  const body = clip(clean(context?.text), MAX_BODY_CHARS)
  if (!title && !url && !description && !selection && !body) return ''
  const lines = [labels.pageHeader]
  if (title) lines.push(formatLabel(labels.title, title))
  if (url) lines.push(formatLabel(labels.url, url))
  if (description) lines.push(formatLabel(labels.description, description))
  if (selection) {
    lines.push('', labels.selectionHeader, selection)
  } else if (body) {
    lines.push('', labels.bodyHeader, body)
  }
  return lines.join('\n')
}

/** 把页面右键菜单里的选中文本整理成文本引用（只带选区，不抓整页正文）。 */
export function buildDockedSelectionReference(
  selection: string,
  fallback?: { title?: string; url?: string },
  labels: DockedReferenceLabels = DEFAULT_REFERENCE_LABELS,
): string {
  const selected = clip(clean(selection), MAX_SELECTION_CHARS)
  if (!selected) return ''
  const title = clip(clean(fallback?.title), 200)
  const url = clip(clean(fallback?.url), 1000)
  const lines = [labels.pageHeader]
  if (title) lines.push(formatLabel(labels.title, title))
  if (url) lines.push(formatLabel(labels.url, url))
  lines.push('', labels.selectionHeader, selected)
  return lines.join('\n')
}

/** 打开 AI 面板并等待输入区就绪；失败（输入区未挂载）返回 false。 */
function ensureComposerReady(): Promise<boolean> {
  const ai = useAiPanelStore.getState()
  if (ai.workAreaFullscreen) ai.setWorkAreaFullscreen(false)
  if (!ai.open) ai.openPanel()
  const composerReady = () =>
    Boolean(document.querySelector('[data-testid="ai-input-toolbar"], [data-testid="send-button"]'))
  if (composerReady()) return Promise.resolve(true)
  return new Promise((resolve) => {
    let tries = 0
    const tick = () => {
      if (composerReady()) {
        resolve(true)
        return
      }
      if (tries >= 20) {
        resolve(false)
        return
      }
      tries += 1
      window.setTimeout(tick, 50)
    }
    window.setTimeout(tick, 0)
  })
}

/** 把文本引用投递给主对话输入区（页面内容 / 元素点选共用）。 */
export async function deliverDockedReferenceToChat(text: string): Promise<boolean> {
  if (!text.trim()) return false
  if (!(await ensureComposerReady())) return false
  window.dispatchEvent(new CustomEvent(ADD_TEXT_REFERENCE_EVENT, { detail: { text } }))
  return true
}

/** 把 base64 页面截图转成聊天附件文件（可兼容 data URL 前缀与换行）。 */
export function dockedScreenshotFile(base64: string, fileName: string): File {
  const raw = base64.includes(',') ? base64.slice(base64.indexOf(',') + 1) : base64
  const binary = atob(raw.replace(/\s+/g, ''))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return new File([bytes], fileName, { type: 'image/png', lastModified: Date.now() })
}

/**
 * 把页面截图作为图片附件交给主对话（走既有文件交接队列，面板未挂载也不丢）。
 * 返回 false 表示对话输入区无法就绪（调用方提示用户）。
 */
export async function deliverDockedScreenshotToChat(
  base64: string,
  fileName: string,
): Promise<boolean> {
  if (!base64.trim()) return false
  let file: File
  try {
    file = dockedScreenshotFile(base64, fileName)
  } catch {
    return false
  }
  if (file.size === 0) return false
  if (!(await ensureComposerReady())) return false
  useFileHandoffStore.getState().enqueue({ file })
  return true
}