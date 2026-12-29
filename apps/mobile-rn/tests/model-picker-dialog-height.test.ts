// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 首页模型选择弹窗:高度按内容自适应、到 70% 上限后内部滚动。
 *
 * 2026-12-25 起首页与对话页已统一委托 ModelPickerDialog → ListDialog 唯一底座,
 * 旧首页自持的 modelModalSheet / ModelList / AgentList 样式与回传已全部删除。
 *
 * 本套件两条腿:
 * ① 纯函数:内容小取内容高、内容大取上限、未测量先给上限(保证列表有确定高度可渲染并上报)。
 * ② 源码接线:首页只保留 ModelPickerDialog 调用,不再自绘旧弹层/百分比上限;
 *    共用底座 ListDialog 继续按 standard 70% 比例档产出确定高度。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DIALOG_MAX_HEIGHT_RATIO,
  adaptiveDialogContentHeight,
  dialogContentHeight,
} from '../src/lib/dialog-geometry'

/** vitest 的 root 固定在本包目录,用 cwd 取源码(import.meta.url 在 jsdom 下非 file 协议) */
const homeSrc = readFileSync(resolve(process.cwd(), 'src/screens/HomeScreen.tsx'), 'utf8')
const pickerSrc = readFileSync(
  resolve(process.cwd(), 'src/components/ModelPickerDialog.tsx'),
  'utf8',
)
const listDialogSrc = readFileSync(
  resolve(process.cwd(), 'src/components/common/ListDialog.tsx'),
  'utf8',
)

describe('adaptiveDialogContentHeight(纯函数)', () => {
  it('内容小于上限时按内容撑开(内容小则矮)', () => {
    expect(adaptiveDialogContentHeight(180, 560)).toBe(180)
  })
  it('内容超过上限时封顶(内部滚动)', () => {
    expect(adaptiveDialogContentHeight(1200, 560)).toBe(560)
  })
  it('尚未测得内容高度时先返回上限,保证列表有确定高度可渲染并上报', () => {
    expect(adaptiveDialogContentHeight(0, 560)).toBe(560)
    expect(adaptiveDialogContentHeight(Number.NaN, 560)).toBe(560)
  })
  it('上限无效时返回 null,不产出 0 高弹层', () => {
    expect(adaptiveDialogContentHeight(180, 0)).toBeNull()
    expect(adaptiveDialogContentHeight(180, -1)).toBeNull()
    expect(adaptiveDialogContentHeight(180, Number.NaN)).toBeNull()
  })
  it('高度取整,且上限沿用统一比例 0.7', () => {
    expect(adaptiveDialogContentHeight(180.6, 560)).toBe(181)
    expect(dialogContentHeight(800)).toBe(Math.round(800 * DIALOG_MAX_HEIGHT_RATIO))
  })
})

describe('首页模型弹窗接线(防回归)', () => {
  it('首页只调用共用 ModelPickerDialog,不再自持旧弹层/百分比上限', () => {
    expect(homeSrc).toContain('<ModelPickerDialog')
    expect(homeSrc).not.toContain('modelModalSheet:')
    expect(homeSrc).not.toContain('modelModalListBody:')
    expect(homeSrc).not.toContain("maxHeight: '70%'")
    expect(homeSrc).not.toContain('setModelModalContentHeight')
  })

  it('ModelPickerDialog 只做外壳委托,列表与高度统一交 ListDialog', () => {
    expect(pickerSrc).toContain('<ListDialog')
    expect(pickerSrc).toContain('widthPercent={96}')
    expect(pickerSrc).not.toContain('maxHeight')
    expect(pickerSrc).not.toContain('onContentSizeChange')
  })

  it('ListDialog 用统一 standard 70% 档产出确定高度,不写裸百分比', () => {
    expect(listDialogSrc).toContain('heightRatio ?? DIALOG_HEIGHT_RATIOS.standard')
    expect(listDialogSrc).toContain('useDialogHeightStyle(ratio)')
    expect(listDialogSrc).not.toMatch(/\bmaxHeight:\s*'\d+%'/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
