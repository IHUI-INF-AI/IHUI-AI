// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 工作区详情屏「上传修复计划」插槽锁(2026-12-06,O45 第二消费点)。
//
// 钉住两件会静默坏掉的事:
//   1. 上传失败时宿主传进来的可执行计划卡必须出现在文件区,不能被错误检查挡掉;
//   2. 计划卡执行成功后上传错误已清空,卡片仍要留在原位展示「修复完成」回执 ——
//      若插槽跟着 uploadError 一起消失,用户就看不到到底修没修好。
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

vi.mock('lucide-react-native', () => ({
  Calendar: () => null,
  CheckCircle2: () => null,
  FileText: () => null,
  Sparkles: () => null,
  Trash2: () => null,
  Upload: () => null,
  Users: () => null,
  X: () => null,
}))

vi.mock('react-native', () => {
  const flatten = (style: unknown): Record<string, unknown> => {
    if (style === null || style === undefined) return {}
    if (Array.isArray(style))
      return style.reduce<Record<string, unknown>>((acc, s) => Object.assign(acc, flatten(s)), {})
    if (typeof style === 'object') return style as Record<string, unknown>
    return {}
  }
  const domProps = (p: Record<string, unknown>): Record<string, unknown> => {
    const { style, children, ...rest } = p
    return { ...rest, 'data-style': JSON.stringify(flatten(style)), children: children as never }
  }
  const el = (tag: string) => (p: Record<string, unknown>) => createElement(tag, domProps(p))
  const TouchableOpacity = (p: Record<string, unknown>) =>
    createElement('button', {
      ...domProps(p),
      onClick: p.disabled === true ? undefined : (p.onPress as (() => void) | undefined),
    })
  return {
    useColorScheme: () => 'light',
    View: el('div'),
    Text: el('span'),
    ScrollView: el('div'),
    FlatList: () => null,
    TouchableOpacity,
    StyleSheet: { create: <T,>(s: T) => s, flatten: (s: unknown) => s },
  }
})

vi.mock('../src/components/GlassHeader', () => ({
  GlassHeader: ({ children }: { children?: unknown }) =>
    createElement('div', null, children as never),
  // GlassPage 统一入口会取玻璃壳表面;缺这个出口会在模块求值期直接抛。
  GlassHeaderSurface: ({ children }: { children?: unknown }) =>
    createElement('div', null, children as never),
}))
vi.mock('../src/components/BackChevron', () => ({
  BackChevron: () => createElement('i', { 'data-back': '' }),
}))
vi.mock('../src/components/ScreenStates', () => ({
  ScreenSkeleton: () => createElement('div', { 'data-testid': 'skeleton' }),
  ErrorState: () => createElement('div', { 'data-testid': 'error-state' }),
}))

import { AiWorkspaceProjectScreen } from '../src/features/ai-workspace/AiWorkspaceProjectScreen'

const t = ((key: string) => key) as never

const project = {
  id: 'p1',
  name: '测试项目',
  description: '项目描述',
  fileCount: 0,
  memberCount: 0,
}

function renderScreen(uploadError: string, uploadExtra: unknown) {
  return render(
    createElement(AiWorkspaceProjectScreen, {
      t,
      project,
      loading: false,
      error: '',
      files: [],
      uploadError,
      uploadExtra,
      onBack: () => undefined,
      onRetry: () => undefined,
      onUpload: () => undefined,
    } as never),
  )
}

afterEach(cleanup)

describe('AiWorkspaceProjectScreen uploadExtra', () => {
  it('上传失败时把宿主计划卡渲染在文件区', () => {
    renderScreen('文件过大', createElement('div', { 'data-testid': 'upload-plan' }, 'plan'))
    expect(screen.getByTestId('upload-plan')).toBeTruthy()
  })

  it('修复成功后 uploadError 已清空,完成回执仍在原位', () => {
    renderScreen('', createElement('div', { 'data-testid': 'upload-plan' }, 'done'))
    expect(screen.getByTestId('upload-plan')).toBeTruthy()
  })

  it('未传插槽时不渲染空白容器', () => {
    const { container } = renderScreen('文件过大', null)
    expect(container.querySelector('[data-testid="upload-plan"]')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
