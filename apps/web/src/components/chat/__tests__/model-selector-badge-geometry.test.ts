// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const SELECTOR_SRC = readFileSync(
  resolve(process.cwd(), 'src/components/chat/model-selector.tsx'),
  'utf8',
)
const PARTS_SRC = readFileSync(
  resolve(process.cwd(), 'src/components/chat/model-selector-parts.tsx'),
  'utf8',
)

/**
 * 模型行徽章单一出口回归锁(2026-12-15 立)。
 *
 * 模型行曾经自己维护 `MODEL_ROW_BADGE_CLASS`(py-0.5 + leading-tight 的旧几何),
 * 导致字号一放大就露出中文墨迹偏上。现在所有模型行徽章统一走
 * `<ModelRowBadge>` → `<Badge size="md">`;本测试防止有人再把局部几何加回来。
 */
describe('模型行徽章单一出口', () => {
  it('不再出现本地 MODEL_ROW_BADGE_CLASS', () => {
    expect(SELECTOR_SRC).not.toContain('MODEL_ROW_BADGE_CLASS')
    expect(PARTS_SRC).not.toContain('MODEL_ROW_BADGE_CLASS')
  })

  it('ModelRowBadge 使用共享 Badge 的 md 档', () => {
    const start = PARTS_SRC.indexOf('function ModelRowBadge')
    const end = PARTS_SRC.indexOf('\n}\n', start)
    const wrapper = start >= 0 && end > start ? PARTS_SRC.slice(start, end + 3) : ''
    expect(wrapper).toContain('size="md"')
    expect(wrapper).toContain('variant="outline"')
    expect(wrapper).toContain('border-transparent')
  })

  it('所有模型行徽章都走 ModelRowBadge', () => {
    const opens = (PARTS_SRC.match(/<ModelRowBadge\b/g) ?? []).length
    const closes = (PARTS_SRC.match(/<\/ModelRowBadge>/g) ?? []).length
    // 2026-12-22:用途大分类后每行用途徽章已撤掉,当前共 7 处模型行徽章
    expect(opens).toBeGreaterThanOrEqual(7)
    expect(closes).toBe(opens)
  })

  it('弹层在按钮正上方居中,不再左右贴边', () => {
    const menu = SELECTOR_SRC.slice(SELECTOR_SRC.indexOf('<DropdownMenu.Content'))
    expect(menu.slice(0, 200)).toContain('align="center"')
  })

  it('自动行与自定义配置入口共用 24px 图标容器左对齐,选中勾不再占左侧空位', () => {
    const settingsAt = SELECTOR_SRC.indexOf("router.push('/settings/llm')")
    const autoAt = SELECTOR_SRC.indexOf('onChange(AUTO_OPTION.value)')
    expect(settingsAt).toBeGreaterThan(-1)
    expect(autoAt).toBeGreaterThan(settingsAt)
    const settingsRow = SELECTOR_SRC.slice(settingsAt, autoAt)
    const autoRow = SELECTOR_SRC.slice(autoAt, autoAt + 1400)
    expect(settingsRow).toContain('inline-flex h-6 w-6 shrink-0')
    expect(autoRow).toContain('inline-flex h-6 w-6 shrink-0')
    expect(autoRow).not.toContain('opacity-0')
  })

  it('详情面板与模型名共用左对齐基线(图标 22px + 间距 10px = pl-8)', () => {
    expect(PARTS_SRC).toContain('pl-8 pr-1')
  })

  it('活动划线原价采用中间字号 15px(text-strong),比现价 16px 略小', () => {
    expect(PARTS_SRC).not.toMatch(/text-body[^"']*line-through/)
    expect(PARTS_SRC).not.toMatch(/text-title[^"']*line-through/)
    expect(
      PARTS_SRC.match(/text-strong font-normal tabular-nums text-muted-foreground line-through/g)
        ?.length,
    ).toBe(2)
  })

  it('原倍率与现倍率同行展示，模型行纵向间距收紧', () => {
    const rowStart = PARTS_SRC.indexOf('export function ModelOptionRow')
    const rowEnd = PARTS_SRC.indexOf('\n}\n', rowStart)
    const row = PARTS_SRC.slice(rowStart, rowEnd)
    expect(row).toContain('px-2.5 py-1 text-title')
    const priceStart = PARTS_SRC.indexOf('export function ModelTierTags')
    const priceBlock = PARTS_SRC.slice(priceStart)
    expect(priceBlock.match(/flex shrink-0 items-baseline gap-1\.5/g)?.length).toBe(2)
    expect(priceBlock).not.toContain('flex-col items-end gap-0.5')
  })

  it('详情面板不暴露内部模型 ID 与冗余模型池标签，仅保留多通道计数', () => {
    expect(PARTS_SRC).not.toContain('ID: {opt.value}')
    const start = PARTS_SRC.indexOf('export function ModelDetailPanel')
    const end = PARTS_SRC.indexOf('\n}\n', start)
    const panel = PARTS_SRC.slice(start, end)
    expect(panel).not.toContain('opt.value')
    expect(panel).not.toContain('modelPoolPersonal')
    expect(panel).not.toContain('modelPoolOps')
    expect(panel).not.toContain('showScope')
    expect(panel).toContain('routeCount > 1')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
