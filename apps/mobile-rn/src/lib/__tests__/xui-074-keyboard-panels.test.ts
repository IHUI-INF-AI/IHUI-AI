// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * XUI-074:小屏 + 键盘弹出时,审批卡片与标注输入行必须可滚动/避让。
 * 旧码:ToolApprovalSheet 的卡片无 maxHeight、无 ScrollView;ImageAnnotator 的
 * autoFocus 输入行裸放在全屏 Modal,键盘一弹就遮住输入框。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const APP_ROOT = join(__dirname, '..', '..', '..')
const read = (p: string) => readFileSync(join(APP_ROOT, p), 'utf8')

describe('XUI-074:审批卡片与标注输入行的键盘/高度处理', () => {
  it('ToolApprovalSheet 卡片限高走 useDialogMaxHeightStyle(extraTall) 且整卡可滚动', () => {
    const src = read('src/components/ai/ToolApprovalSheet.tsx')
    expect(src).toContain('ScrollView')
    expect(src).toContain('KeyboardAware')
    // 契约变更:百分比 maxHeight 在 RN 0.86 Fabric 下不给 ScrollView 确定测量边界,
    // 已改为数值上限 hook。原断言的是「百分比上限 = 85%」这一旧写法,故改断言新契约:
    // 比例仍是 extraTall(0.85),在调用处叠加到卡片样式数组上。
    const geometry = read('src/lib/dialog-geometry.ts')
    expect(geometry).toMatch(/extraTall:\s*0\.85/)
    expect(src).toMatch(/useDialogMaxHeightStyle\(DIALOG_HEIGHT_RATIOS\.extraTall\)/)
    expect(src).toContain('style={[styles.card, cardMaxHeightStyle]}')
    // 旧写法不得回流:百分比上限已明令禁用(见 dialog-geometry 文件头)。
    expect(src).not.toMatch(/maxHeight:\s*'\d+%'/)
    expect(src).toMatch(/contentContainerStyle=\{styles\.cardContent\}/)
    expect(src).toContain('keyboardShouldPersistTaps="handled"')
  })

  it('ToolApprovalSheet 的 padding/gap 落在滚动内容层而非卡片外壳', () => {
    const src = read('src/components/ai/ToolApprovalSheet.tsx')
    const card = src.match(/card:\s*\{[\s\S]*?\n {2}\}/)
    const content = src.match(/cardContent:\s*\{([\s\S]*?)\n {2}\}/)
    expect(card?.[0]).not.toMatch(/padding:\s*rpx\(32\)/)
    expect(content?.[1]).toContain('padding: rpx(32)')
    expect(content?.[1]).toContain('gap: rpx(16)')
  })

  it('ImageAnnotator 根容器改用 KeyboardAware(保留 autoFocus 输入行)', () => {
    const src = read('src/components/chat/ImageAnnotator.tsx')
    expect(src).toContain('<KeyboardAware')
    // behavior 由唯一出口的默认值决定(iOS padding / 安卓交给 adjustResize),屏里不再各写一套
    expect(src).not.toContain('behavior={Platform.OS ===')
    expect(src).not.toMatch(/<View style=\{styles\.root\}>/)
    expect(src).toContain('autoFocus')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
