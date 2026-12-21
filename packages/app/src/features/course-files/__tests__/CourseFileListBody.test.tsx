// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CourseAnnexItem, CourseResourceItem, TFunction } from '@ihui/types'
import { CourseAnnexScreen } from '../../course-annex/CourseAnnexScreen'
import { CourseResourceScreen } from '../../course-resource/CourseResourceScreen'

vi.mock('../../../components/ErrorToast', () => ({
  ErrorToast: ({ message }: { message?: string | null }) =>
    message && message.trim() ? <div>{message}</div> : null,
}))

const t = ((key: string) => key) as unknown as TFunction

const annexItems: CourseAnnexItem[] = [
  { id: 'a1', name: '讲义.pdf', size: 2048, url: 'https://x/a.pdf' },
  { id: 'a2', name: '无链接.pdf', size: 1024, url: '' },
]

const resourceItems: CourseResourceItem[] = [
  { id: 'r1', name: '实验数据.zip', size: 4096, type: '压缩包' },
]

const TEST_COLOR_SCHEME = 'light' as const

const common = {
  t,
  loading: false,
  refreshing: false,
  error: '',
  onRefresh: vi.fn(),
  onBack: vi.fn(),
  colorScheme: TEST_COLOR_SCHEME,
}

afterEach(cleanup)

describe('课程附件(共用正文)', () => {
  it('文件名与大小文案都在', () => {
    render(<CourseAnnexScreen {...common} items={annexItems} />)
    expect(screen.getByText('讲义.pdf')).toBeTruthy()
    expect(screen.getByText('courseAnnex.size: 2.0 KB')).toBeTruthy()
  })

  it('有 url 且注入 onOpen 时可点,回调带 url', () => {
    const onOpen = vi.fn()
    render(<CourseAnnexScreen {...common} items={annexItems} onOpen={onOpen} />)
    const actions = screen.getAllByText('courseAnnex.download')
    fireEvent.click(actions[0])
    expect(onOpen).toHaveBeenCalledWith('https://x/a.pdf')
  })

  it('url 为空的行点了也不触发(保持纯文案语义)', () => {
    const onOpen = vi.fn()
    render(<CourseAnnexScreen {...common} items={annexItems} onOpen={onOpen} />)
    const actions = screen.getAllByText('courseAnnex.download')
    fireEvent.click(actions[1])
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('空列表出附件空态', () => {
    render(<CourseAnnexScreen {...common} items={[]} />)
    expect(screen.getByText('courseAnnex.empty')).toBeTruthy()
  })
})

describe('课程资源(共用正文)', () => {
  it('类型 + 大小拼一行,动作文案用资源自己的词条', () => {
    render(<CourseResourceScreen {...common} items={resourceItems} />)
    expect(screen.getByText('实验数据.zip')).toBeTruthy()
    expect(
      screen.getByText('courseResource.type: 压缩包 · courseResource.size: 4.0 KB'),
    ).toBeTruthy()
    expect(screen.getByText('courseResource.open')).toBeTruthy()
  })

  it('错误文案原样展示', () => {
    render(<CourseResourceScreen {...common} error="网络异常" items={[]} />)
    expect(screen.getByText('网络异常')).toBeTruthy()
  })
})

describe('不得各自长回一份排布', () => {
  const APP = path.resolve(__dirname, '../../../..')

  it.each([
    'src/features/course-annex/CourseAnnexScreen.tsx',
    'src/features/course-resource/CourseResourceScreen.tsx',
  ])('%s 只剩页头与取值口径', (rel) => {
    const src = fs.readFileSync(path.join(APP, rel), 'utf8')
    expect(src).not.toContain('FlatList')
    expect(src).not.toContain('StyleSheet')
    expect(src).not.toContain('createStyles')
    expect(src).not.toContain('PressableCard')
    expect(src).toContain('<PageShell')
    expect(src).toContain('CourseFileListBody')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
