// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
// @ts-expect-error 无类型 JS 扫描器;判据与生产构建前置守门共用同一份实现
import { scanNoGlass } from '../../../../scripts/lib/no-glass-scan.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..', '..', '..', '..')

/**
 * 液态玻璃实现禁入守卫(2026-12-15 立,2026-12-31 扩扫描面并改由生产构建共用同一判据)。
 *
 * 扫描面 = 全部产品面(web / RN 共享包 / ui-native / ui-react / 小程序 / public 静态页 /
 * 产物模板与运行时注入样式 / 桌面 HUD 与内嵌影院 HTML)。真实玻璃实现四类:
 *   - `backdrop-blur*` 工具类
 *   - `backdrop-filter` / `backdropFilter` 声明或条件
 *   - `<BlurView` 组件调用
 *   - `from 'expo-blur'` 依赖导入
 *
 * 不算玻璃、有意放行的:
 *   - 注释(说明历史改造或解释为何不做)
 *   - 测试文件(断言"不得出现"的防回潮用例本身要写这些词)
 *   - `filter: blur()` 入场动画与装饰光斑(元素自身模糊,不透出背后内容)
 *   - 原生模块目录 apps/mobile-rn/modules 的 .kt/.java/.swift/.m/.mm/.h 也在扫描域,
 *     原生背景模糊 API(含自研 GlassBlurView / UIBlurEffect / Windows DWM 模糊)一律判红
 *   - `apps/desktop/scripts/**` 的去玻璃工具(它的工作就是识别并剥掉这些词)
 */
describe('液态玻璃实现禁入', () => {
  it('产品面不得出现任何 backdrop 模糊 / BlurView / expo-blur', () => {
    const violations = scanNoGlass(repoRoot)
    expect(
      violations,
      `液态玻璃实现回潮(李总 2026-12-14 定案:彻底不用,纯色):\n${violations.join('\n')}`,
    ).toEqual([])
  })
})
