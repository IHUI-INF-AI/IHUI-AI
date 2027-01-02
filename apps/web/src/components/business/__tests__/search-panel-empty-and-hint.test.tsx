// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 搜索面板的三件"没人看着就会退回去"的事(2026-12-18):
// ① 空态 —— 没有联想词时不能只剩一张空卡片;② 热门去重 —— 历史里已有的词不重复列;
// ③ 底部提示 —— ↑↓ 按得动才写 ↑↓。
// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { render, screen, cleanup } from '@testing-library/react'

const { SEARCH_COMMON } = vi.hoisted(() => {
  const map: Record<string, string> = {
    searchHistory: '搜索历史',
    clear: '清空',
    searchPopular: '热门搜索',
    searchAllCount: '全部 {count} 条',
    searchEmptyHint: '输入关键词，按 Enter 搜索',
    searchNoMatch: '没有找到「{query}」· 按 Enter 直接搜索',
    searchPanelHintNav: '↑↓ 选择 · Enter 搜索 · Esc 关闭',
    searchPanelHintSubmit: 'Enter 搜索 · Esc 关闭',
  }
  return { SEARCH_COMMON: map }
})

vi.mock('next-intl', () => ({
  useTranslations: (_ns: string) => (key: string, values?: Record<string, unknown>) => {
    const raw = SEARCH_COMMON[key] ?? key
    return raw.replace(/\{(\w+)\}/g, (_, k: string) => String(values?.[k] ?? `{${k}}`))
  },
}))

// 「全部 N 条」用 next/link:测试里不挂 app router,换成普通 a 保持可渲染
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock('@ihui/ui-react/search-input', () => ({
  SearchInput: (props: {
    value?: string
    onChange?: (event: { target: { value: string }; currentTarget: { value: string } }) => void
    panelExtra?: React.ReactNode
    panelHint?: string
  }): React.ReactElement => {
    ;(globalThis as { __searchInputProps?: typeof props }).__searchInputProps = props
    return (
      <input
        type="search"
        value={props.value}
        onChange={(e) =>
          props.onChange?.({
            target: { value: e.target.value },
            currentTarget: { value: e.target.value },
          })
        }
        data-testid="search-input"
      />
    )
  },
}))

import {
  EmptyHint,
  HISTORY_VISIBLE_MAX,
  HistorySection,
  dedupePopular,
  panelHintFor,
} from '../search-suggestions'
import { SearchPanel } from '../SearchPanel'

type CapturedProps = { panelExtra?: React.ReactNode; panelHint?: string }
const captured = () => (globalThis as { __searchInputProps?: CapturedProps }).__searchInputProps

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  delete (globalThis as { __searchInputProps?: CapturedProps }).__searchInputProps
})

describe('面板空态文案', () => {
  it('EmptyHint 带 role=status,读屏能播报"搜索没结果"', () => {
    render(<EmptyHint>没有找到「xyz」</EmptyHint>)
    const status = screen.getByRole('status')
    expect(status.textContent).toBe('没有找到「xyz」')
  })
})

describe('热门去重', () => {
  it('历史里已有的词不再出现在热门', () => {
    expect(dedupePopular(['alpha', 'beta'], ['beta', 'gamma'])).toEqual(['gamma'])
  })

  it('历史为空时热门原样保留', () => {
    expect(dedupePopular([], ['alpha', 'beta'])).toEqual(['alpha', 'beta'])
  })
})

describe('底部提示只写按得动的键', () => {
  const labels = {
    withNav: SEARCH_COMMON.searchPanelHintNav!,
    submitOnly: SEARCH_COMMON.searchPanelHintSubmit!,
  }
  it('有词条时才提 ↑↓', () => {
    expect(panelHintFor(3, labels)).toContain('↑↓')
    expect(panelHintFor(3, labels)).toContain('Esc')
  })

  it('一个词条都没有时不提 ↑↓', () => {
    expect(panelHintFor(0, labels)).not.toContain('↑↓')
    expect(panelHintFor(0, labels)).toContain('Enter')
  })
})

describe('历史段只铺几行', () => {
  // 10 条历史全铺实测能把面板顶到 612px 高 —— 一张"独立小弹窗"不该是一堵墙。
  it('超过上限只渲染前 6 行,其余走「全部 N 条」入口', () => {
    const items = Array.from({ length: 10 }, (_, i) => `kw${i}`)
    render(<HistorySection items={items} onItemClick={() => {}} />)

    const rows = screen.getAllByRole('button')
    expect(rows).toHaveLength(HISTORY_VISIBLE_MAX)
    expect(screen.getByText(`全部 ${items.length} 条`)).toBeTruthy()
    expect(screen.queryByText('kw6')).toBeNull()
  })

  it('刚好等于上限时不出现多余入口', () => {
    const items = Array.from({ length: HISTORY_VISIBLE_MAX }, (_, i) => `kw${i}`)
    render(<HistorySection items={items} onItemClick={() => {}} />)

    expect(screen.getAllByRole('button')).toHaveLength(HISTORY_VISIBLE_MAX)
    expect(screen.queryByText(/^全部/)).toBeNull()
  })

  it('上限本身保持克制的档位(6 行 * 40px + 热门两列仍在整卡 510 以内)', () => {
    expect(HISTORY_VISIBLE_MAX).toBe(6)
  })
})

describe('SearchPanel 把空态与提示接到唯一搜索框上', () => {
  it('静默态且无历史无热门:panelExtra 给"输入关键词"提示,panelHint 不含 ↑↓', () => {
    render(<SearchPanel history={[]} popular={[]} suggestions={[]} />)
    const props = captured()
    expect(props?.panelHint).not.toContain('↑↓')

    render(<div data-testid="panel-extra">{props?.panelExtra}</div>)
    const host = screen.getByTestId('panel-extra')
    expect(host.textContent).toContain('输入关键词')
    expect(host.querySelector('[role="status"]')).not.toBeNull()
  })

  it('有历史时不给空态:panelExtra 出分组且提示含 ↑↓', () => {
    render(<SearchPanel history={['alpha']} suggestions={[]} />)
    const props = captured()
    expect(props?.panelHint).toContain('↑↓')

    render(<div data-testid="panel-extra2">{props?.panelExtra}</div>)
    const host = screen.getByTestId('panel-extra2')
    expect(host.querySelector('[role="status"]')).toBeNull()
    expect(host.querySelectorAll('[role="group"]').length).toBeGreaterThan(0)
  })
})

describe('面板输入行是无框大字号(2026-12-19 第 12 轮)', () => {
  const src = readFileSync(
    path.resolve(__dirname, '../../../../../../packages/app/src/components/SearchInput.tsx'),
    'utf8',
  )

  it('字号 17、输入行独立样式键 panelInputArea,不再套浅灰输入井 panelWell', () => {
    expect(src).toMatch(/const PANEL_ROW_HEIGHT = 44\b/)
    expect(src).toMatch(/fontSize:\s*rnType\.titleLg\.size/)
    expect(src).toMatch(/panelInputArea\s*:/)
    expect(src).not.toMatch(/panelWell\s*:/)
    expect(src).not.toMatch(/styles\.panelWell/)
  })

  it('Web 兜底样式对象不写死字号(排在 panelInput 之后,写死会把 17 压回 14)', () => {
    const start = src.indexOf('const WEB_INPUT_STYLE')
    const end = src.indexOf('export function SearchInput')
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    expect(src.slice(start, end)).not.toMatch(/fontSize\s*:/)
  })

  it('输入行与卡片同底:panelInputArea 透明无描边,放大镜用 xl 档(20)', () => {
    const start = src.indexOf('panelInputArea:')
    const end = src.indexOf('panelInput:', start)
    const block = src.slice(start, end)
    expect(block).toMatch(/backgroundColor:\s*'transparent'/)
    expect(block).toMatch(/borderWidth:\s*0/)
    expect(src).toMatch(/<Search size=\{ICON_SIZES\.xl\}/)
  })

  it('面板输入行不接页面 containerStyle(只服务常驻触发条,防止 RN 页内高度/底色带偏面板样式)', () => {
    const start = src.indexOf('styles.panelInputArea,')
    const end = src.indexOf('disabled ? styles.disabled', start)
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    const codeOnly = src
      .slice(start, end)
      .split('\n')
      .filter((line) => !line.trim().startsWith('//'))
      .join('\n')
    expect(codeOnly).not.toMatch(/\bcontainerStyle\b/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
