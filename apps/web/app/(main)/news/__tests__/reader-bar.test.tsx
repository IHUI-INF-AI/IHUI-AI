// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import {
  NEWS_READING_PREFERENCES_DEFAULT,
  type NewsArticleDetail,
  type NewsReadingPreferences,
} from '@ihui/shared/news'
import { NewsReaderBar } from '../[id]/NewsReaderBar'
import { NEWS_READER_BODY_ID, computeReaderProgress } from '../[id]/news-reader'
import { drawNewsPoster } from '../[id]/news-reader-poster'
import { annotationStorageKey } from '../[id]/news-reader-notes'

const article: NewsArticleDetail = {
  id: 'article-1',
  title: 'OpenAI 发布新一代推理模型',
  summary: '新模型在推理与工具调用上提升明显，面向开发者开放。',
  content:
    '<h2>关键进展</h2><p>OpenAI 发布新模型，新模型支持工具调用，推理速度更快。</p><h3>价格与开放时间</h3><p>开发者本周即可通过接口使用。</p>',
  coverImage: null,
  authorName: '智汇 AI',
  categoryId: 'models',
  categoryName: '模型',
  viewCount: 128,
  publishedAt: '2026-12-20T03:00:00.000Z',
  isPinned: false,
  tags: ['openai', '推理模型'],
  aiScore: 88,
  recommendReason: '推理与工具调用能力提升明显。',
  sourceUrl: 'https://example.com/openai',
  originalTitle: null,
  originalPublishedAt: '2026-12-20T03:00:00.000Z',
  isSelected: true,
  storyPublicId: 'story-1',
  topicTags: ['openai'],
}

function Harness() {
  const [prefs, setPrefs] = useState<NewsReadingPreferences>({
    ...NEWS_READING_PREFERENCES_DEFAULT,
  })
  const [focus, setFocus] = useState(false)
  return (
    <>
      <output data-testid="focus-state">{focus ? 'on' : 'off'}</output>
      <NewsReaderBar
        article={article}
        readingHtml={article.content}
        focusMode={focus}
        onFocusModeChange={setFocus}
        prefs={prefs}
        onPrefsChange={setPrefs}
      />
    </>
  )
}

let bodyHost: HTMLDivElement

beforeEach(() => {
  window.localStorage.clear()
  bodyHost = document.createElement('div')
  bodyHost.id = NEWS_READER_BODY_ID
  bodyHost.innerHTML = article.content
  document.body.appendChild(bodyHost)
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  })
})

afterEach(() => {
  cleanup()
  bodyHost.remove()
  vi.restoreAllMocks()
})

describe('资讯精读工作台', () => {
  it('展示阅读统计，并可通过设置弹层切换字号、行距与版心宽度', async () => {
    render(<Harness />)
    expect(screen.getByText(/约 \d+ 分钟/)).toBeTruthy()
    expect(screen.getByText(/字/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '设置' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('阅读设置')).toBeTruthy()

    fireEvent.click(within(dialog).getByRole('button', { name: '大' }))
    fireEvent.click(within(dialog).getByRole('button', { name: '宽松' }))
    fireEvent.click(within(dialog).getByRole('button', { name: '宽屏' }))

    expect(within(dialog).getByRole('button', { name: '大' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(within(dialog).getByRole('button', { name: '宽松' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(within(dialog).getByRole('button', { name: '宽屏' }).getAttribute('aria-pressed')).toBe(
      'true',
    )

    fireEvent.click(within(dialog).getByRole('button', { name: '恢复默认' }))
    const widthGroup = within(dialog).getByRole('group', { name: '版心宽度' })
    expect(
      within(widthGroup).getByRole('button', { name: '标准' }).getAttribute('aria-pressed'),
    ).toBe('true')
    const sizeGroup = within(dialog).getByRole('group', { name: '正文字号' })
    expect(
      within(sizeGroup).getByRole('button', { name: '标准' }).getAttribute('aria-pressed'),
    ).toBe('true')
    fireEvent.click(within(dialog).getByRole('button', { name: '完成' }))
  })

  it('目录提取正文标题，文内查找可前后跳转并统计匹配数', async () => {
    render(<Harness />)

    fireEvent.click(screen.getByRole('button', { name: '目录' }))
    const outline = await screen.findByRole('dialog')
    expect(within(outline).getByText('关键进展')).toBeTruthy()
    expect(within(outline).getByText('价格与开放时间')).toBeTruthy()
    fireEvent.click(within(outline).getByText('关键进展'))
    await waitFor(() => expect(document.getElementById('news-reader-heading-1')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: '查找' }))
    const input = screen.getByLabelText('文内查找')
    fireEvent.change(input, { target: { value: '新模型' } })
    await waitFor(() => expect(screen.getByText('1 / 2')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: '下一处匹配' }))
    expect(screen.getByText('2 / 2')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '上一处匹配' }))
    expect(screen.getByText('1 / 2')).toBeTruthy()

    fireEvent.change(input, { target: { value: '不存在的关键词' } })
    await waitFor(() => expect(screen.getByText('未找到')).toBeTruthy())
  })

  it('复制 Markdown、切换专注模式并生成分享海报画布', async () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: /复制 MD/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: /已复制/ })).toBeTruthy())
    const writeText = navigator.clipboard.writeText as unknown as ReturnType<typeof vi.fn>
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('# OpenAI 发布新一代推理模型'))
    expect(writeText.mock.calls[0]?.[0]).toContain('## 推荐理由')

    fireEvent.click(screen.getByRole('button', { name: '专注' }))
    expect(screen.getByTestId('focus-state').textContent).toBe('on')
    expect(screen.getByRole('button', { name: '退出专注' }).getAttribute('aria-pressed')).toBe(
      'true',
    )

    const texts: string[] = []
    const gradient = { addColorStop: vi.fn() }
    const ctx = {
      clearRect: vi.fn(),
      createLinearGradient: vi.fn(() => gradient),
      createRadialGradient: vi.fn(() => gradient),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      roundRect: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      fillText: vi.fn((text: string) => texts.push(text)),
      measureText: vi.fn((text: string) => ({ width: text.length * 20 })),
    }
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ctx),
    } as unknown as HTMLCanvasElement
    expect(drawNewsPoster(canvas, article)).toBe(true)
    expect(canvas.width).toBe(1080)
    expect(canvas.height).toBe(1440)
    expect(texts.join(' ')).toContain(article.title)
    expect(texts.join(' ')).toContain('www.aizhs.top/news/article-1')

    fireEvent.click(screen.getByRole('button', { name: '海报' }))
    const posterDialog = await screen.findByRole('dialog')
    expect(within(posterDialog).getByText('分享海报')).toBeTruthy()
    expect(within(posterDialog).getByRole('img', { name: /分享海报预览/ })).toBeTruthy()
  })

  it('批注从本地存储恢复，重放高亮到正文并可编辑想法', async () => {
    const text = bodyHost.textContent ?? ''
    const start = text.indexOf('OpenAI')
    window.localStorage.setItem(
      annotationStorageKey(article.id),
      JSON.stringify([
        {
          id: 'ann-openai',
          start,
          end: start + 6,
          quote: 'OpenAI',
          note: '',
          color: 'yellow',
          createdAt: 1,
          updatedAt: 1,
        },
      ]),
    )
    render(<Harness />)
    const button = await screen.findByRole('button', { name: /批注 1/ })
    await waitFor(() =>
      expect(bodyHost.querySelector('mark[data-news-annotation-id="ann-openai"]')).toBeTruthy(),
    )
    fireEvent.click(button)
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('精读批注')).toBeTruthy()
    const note = within(dialog).getByLabelText('批注想法') as HTMLTextAreaElement
    fireEvent.change(note, { target: { value: '这是一条精读想法' } })
    await waitFor(() => expect(note.value).toBe('这是一条精读想法'))
    expect(window.localStorage.getItem(annotationStorageKey(article.id))).toContain(
      '这是一条精读想法',
    )
  })

  it('朗读支持开始、暂停、继续、切换语速与停止', async () => {
    class FakeUtterance {
      text: string
      lang = ''
      rate = 1
      onend: (() => void) | null = null
      onerror: (() => void) | null = null
      constructor(text: string) {
        this.text = text
      }
    }
    const synth = {
      speak: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      cancel: vi.fn(),
    }
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: FakeUtterance,
      configurable: true,
    })

    render(<Harness />)
    const start = screen.getByRole('button', { name: '朗读' })
    await waitFor(() => expect((start as HTMLButtonElement).disabled).toBe(false))

    fireEvent.click(start)
    expect(synth.speak).toHaveBeenCalledTimes(1)
    expect(screen.getByText(/正在朗读/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '暂停' }))
    expect(synth.pause).toHaveBeenCalledTimes(1)
    expect(screen.getByText(/朗读已暂停/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '继续' }))
    expect(synth.resume).toHaveBeenCalledTimes(1)
    expect(screen.getByText(/正在朗读/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '切换朗读语速' }))
    expect(screen.getByRole('button', { name: '切换朗读语速' }).textContent).toContain('语速 1.2x')

    fireEvent.click(screen.getByRole('button', { name: '停止朗读' }))
    expect(screen.queryByText(/正在朗读|朗读已暂停/)).toBeNull()
    expect(screen.getByRole('button', { name: '朗读' })).toBeTruthy()

    Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: undefined,
      configurable: true,
    })
  })
})

describe('资讯精读阅读进度', () => {
  it('按滚动容器坐标系计算进度并夹在 0-100 之间', () => {
    expect(computeReaderProgress(0, 900, 400, 2400)).toBe(0)
    expect(computeReaderProgress(2500, 900, 400, 2400)).toBe(100)
    expect(computeReaderProgress(1000, 900, 400, 2400)).toBeGreaterThan(0)
    expect(computeReaderProgress(1000, 900, 400, 2400)).toBeLessThan(100)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
