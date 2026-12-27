// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型积分倍率「单一来源」回归锁(2026-11-23 立)。
 *
 * 背景: 前端曾维护两份展示倍率(KNOWN_MODEL_META 手写小数 + TIER_TO_DISPLAY
 * 0.05/0.12/0.40/0.77 映射),与后端真实扣分 `points_multiplier` 各算各的。
 * 本测直接读模型选择器拆分后的源码面(model-selector.tsx / -parts / -options),
 * 钉住三条:
 *  ① 展示刻度表必须消失;
 *  ② 已知模型表不再保存任何价格;
 *  ③ 平台目录 / 号池 / 兜底三条路径都把后端值直接作为展示值。
 */
import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const read = (name: string) => fs.readFileSync(path.resolve(HERE, '..', name), 'utf8')
const SELECTOR_SRC = read('model-selector.tsx')
const PARTS_SRC = read('model-selector-parts.tsx')
const OPTIONS_SRC = read('model-selector-options.ts')
const ALL_SRC = [SELECTOR_SRC, PARTS_SRC, OPTIONS_SRC].join('\n')

describe('模型积分倍率·单一来源', () => {
  it('展示刻度映射表不得复活', () => {
    expect(ALL_SRC).not.toContain('TIER_TO_DISPLAY')
    expect(ALL_SRC).not.toContain('tierToDisplayMultiplier')
  })

  it('已知模型表只留徽章,不再写积分倍率', () => {
    const start = PARTS_SRC.indexOf('const KNOWN_MODEL_META')
    const end = PARTS_SRC.indexOf('const KNOWN_META_BY_NORMALIZED')
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    const block = PARTS_SRC.slice(start, end)
    expect(block).not.toContain('pointsMultiplier')
  })

  it('前端兜底不再自留关键词表/IHUI 映射,统一委托共享规则源', () => {
    expect(ALL_SRC).not.toContain('IHUI_MAP')
    expect(ALL_SRC).not.toContain('function inferPointsMultiplier(')
    expect(PARTS_SRC).toContain('inferPointsMultiplierFromRules')
    expect(OPTIONS_SRC).toContain('inferPointsMultiplierFromRules')
  })

  it('号池/目录/兜底三条路径都直接使用后端倍率', () => {
    expect(PARTS_SRC).toContain("typeof m.pointsMultiplier === 'number'")
    expect(OPTIONS_SRC).toContain("typeof m.points_multiplier === 'number'")
    expect(PARTS_SRC).toContain('pointsMultiplier: tier')
    expect(OPTIONS_SRC).toContain('pointsMultiplier: routeTier')
    expect(ALL_SRC).not.toContain('known.pointsMultiplier')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
