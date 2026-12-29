// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 空记忆判定单测（2026-12-13 立）。
 *
 * 真相源 = apps/ai-service/app/data/empty_memory_markers.json，
 * Python 侧 app/services/memory_noise.py 用同一份；这里钉住两件事：
 * 1. TS 侧读到的就是真相源那份（每个 exact/marker 都能命中），文件挪了或结构坏了会红；
 * 2. 不许误杀真实记忆。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { countNoiseMemories, emptyMemoryMarkersPath, isLikelyEmptyMemory } from '../empty-memory-detect.js'

interface MarkerFile {
  exact: string[]
  markers: string[]
  maxCharsForMarker: number
}

const truth = JSON.parse(readFileSync(emptyMemoryMarkersPath(), 'utf8')) as MarkerFile

describe('isLikelyEmptyMemory', () => {
  it('空串与纯空白判空', () => {
    expect(isLikelyEmptyMemory('')).toBe(true)
    expect(isLikelyEmptyMemory('   ')).toBe(true)
  })

  it('真相源的每个 exact 都判空（大小写不敏感）', () => {
    expect(truth.exact.length).toBeGreaterThan(0)
    for (const item of truth.exact) {
      expect(isLikelyEmptyMemory(item)).toBe(true)
      expect(isLikelyEmptyMemory(item.toUpperCase())).toBe(true)
    }
  })

  it('真相源的每个 marker 都判空（包进模型口吻的整句里）', () => {
    expect(truth.markers.length).toBeGreaterThan(0)
    for (const marker of truth.markers) {
      expect(isLikelyEmptyMemory(`${marker}可提炼出值得长期记住的用户信息。`)).toBe(true)
    }
  })

  it('真实记忆不误杀', () => {
    expect(isLikelyEmptyMemory('用户称呼为李总')).toBe(false)
    expect(isLikelyEmptyMemory('用户在长春，做全栈开发，主用 TypeScript 与 Python。')).toBe(false)
    expect(isLikelyEmptyMemory('已完成：记忆面板改读引擎四层。')).toBe(false)
  })

  it('超过 maxCharsForMarker 的长句即便含 marker 也放过', () => {
    const long = '没有足够的对话内容。' + '这是用户真实的长篇需求与结论记录。'.repeat(8)
    expect(long.length).toBeGreaterThan(truth.maxCharsForMarker)
    expect(isLikelyEmptyMemory(long)).toBe(false)
  })
})

describe('countNoiseMemories', () => {
  it('全量计数：本页之外的空话也要算进去', () => {
    // 面板原先只数接口本页 60 条，导致「库里 4 条、面板报 1 条」
    const contents = [
      '用户称呼为李总',
      '无',
      '用户在长春，做全栈开发',
      '当前没有足够的对话内容可提炼',
      '',
    ]
    expect(countNoiseMemories(contents)).toBe(3)
  })

  it('空列表记 0，不因没有数据就报 1', () => {
    expect(countNoiseMemories([])).toBe(0)
    expect(countNoiseMemories(['用户偏好直接、简洁地汇报结果'])).toBe(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
