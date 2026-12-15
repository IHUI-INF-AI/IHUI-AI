// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { formatModelDisplayLabel } from '../model-tier-utils'

/**
 * 回归锁（2026-12-15 李总定档）：
 * 选择器里再出现裸代号、裸路由档、带平台前缀的裸 id，就是这条链断了。
 */
describe('模型行展示名', () => {
  it('账号池内部代号拼通道，不出现裸 dmodel / jmodel', () => {
    expect(formatModelDisplayLabel(undefined, 'dmodel', 'qoder')).toBe('Qoder · D 模型')
    expect(formatModelDisplayLabel(undefined, 'jmodel', 'qoder')).toBe('Qoder · J 模型')
    expect(formatModelDisplayLabel(undefined, 'kmodel_latest', 'qoder')).toBe(
      'Qoder · K 模型（最新）',
    )
    expect(formatModelDisplayLabel(undefined, 'qfmodel', 'qoder')).toBe('Qoder · QF 模型')
  })

  it('路由档位拼通道，显示中文语义', () => {
    expect(formatModelDisplayLabel(undefined, 'auto', 'qoder')).toBe('Qoder · 自动选择')
    expect(formatModelDisplayLabel(undefined, 'default', 'cursor')).toBe('Cursor · 默认')
    expect(formatModelDisplayLabel(undefined, 'fast', 'qoder')).toBe('Qoder · 快速')
    expect(formatModelDisplayLabel(undefined, 'balanced-model', 'workbuddy')).toBe(
      'WorkBuddy · 均衡模式',
    )
    expect(formatModelDisplayLabel(undefined, 'deep-model', 'workbuddy')).toBe(
      'WorkBuddy · 深度模式',
    )
  })

  it('平台前缀包装拼通道，正文按官方写法美化', () => {
    expect(formatModelDisplayLabel(undefined, 'sn-glm-5-3', 'raccoon')).toBe('小浣熊 · GLM 5.3')
    expect(formatModelDisplayLabel(undefined, 'person-qwen4-max', 'doubao')).toBe(
      '豆包 · Qwen4 Max',
    )
    // 日期戳不是模型名，不能出现在界面上
    expect(formatModelDisplayLabel(undefined, 'person-deepseek-v4-1-flash-261017', 'doubao')).toBe(
      '豆包 · DeepSeek V4.1 Flash',
    )
  })

  it('品牌大小写混写的裸 id 也要美化（旧判据只认全小写，整片漏过）', () => {
    expect(formatModelDisplayLabel(undefined, 'MiniMax-M2.7')).toBe('MiniMax M2.7')
    expect(formatModelDisplayLabel(undefined, 'Doubao-Seed-Code')).toBe('Doubao Seed Code')
    expect(formatModelDisplayLabel(undefined, 'GLM-5.3')).toBe('GLM 5.3')
    expect(formatModelDisplayLabel(undefined, 'claude-opus-5')).toBe('Claude Opus 5')
  })

  it('4 位 MMDD 日期戳要剥掉，但版本号不能被误伤', () => {
    expect(formatModelDisplayLabel(undefined, 'deepseek-v4-flash-0731')).toBe('DeepSeek V4 Flash')
    expect(formatModelDisplayLabel(undefined, 'deepseek-v4.1-flash-1017')).toBe(
      'DeepSeek V4.1 Flash',
    )
    // 25 不是月份，不能被当成日期戳
    expect(formatModelDisplayLabel(undefined, 'glm-2508-test')).toBe('GLM 2508 Test')
  })

  it('已经可读的展示名原样保留，不被二次加工', () => {
    expect(formatModelDisplayLabel('Claude Opus 5.5', 'claude-opus-5-5')).toBe('Claude Opus 5.5')
    expect(formatModelDisplayLabel('Hunyuan 4 Flash Free', 'hy4flash-free')).toBe(
      'Hunyuan 4 Flash Free',
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
