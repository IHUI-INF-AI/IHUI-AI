// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 记忆来源判定单测（2026-12-13 立）。
 *
 * 钉住四件事：
 * 1. TS 侧读到的就是真相源那份前缀（文件挪了/结构坏了会红）；
 * 2. 评测来源必须被判成 internal —— 放过一条就等于把测试用例编的事实当用户画像；
 * 3. 真会话必须判成 conversation，并且给得出标题与跳转 id；
 * 4. 无 sessionId 的旧条目算 unknown —— 不臆造来源。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  classifyMemorySource,
  internalSessionPrefixesPath,
  isInternalSessionId,
  listInternalSessionLikePatterns,
  listInternalSessionPrefixes,
  sessionIdOfMetadata,
} from '../memory-provenance.js'

const truth = JSON.parse(readFileSync(internalSessionPrefixesPath(), 'utf8')) as {
  prefixes: string[]
}

describe('isInternalSessionId', () => {
  it('真相源的每个前缀都判内部（大小写不敏感、容忍前后空白）', () => {
    expect(truth.prefixes.length).toBeGreaterThan(0)
    for (const prefix of truth.prefixes) {
      expect(isInternalSessionId(`${prefix}3d50cc54`)).toBe(true)
      expect(isInternalSessionId(`  ${prefix.toUpperCase()}ABC  `)).toBe(true)
    }
  })

  it('真对话 id 不误判（uuid 与中文标题都不算内部）', () => {
    expect(isInternalSessionId('afe82bd8-15a3-4f8b-9c2d-123456789abc')).toBe(false)
    expect(isInternalSessionId('如何使用 React Hooks 管理状态')).toBe(false)
  })

  it('空值与缺省不算内部（旧条目不能被当成评测数据清掉）', () => {
    expect(isInternalSessionId('')).toBe(false)
    expect(isInternalSessionId(null)).toBe(false)
    expect(isInternalSessionId(undefined)).toBe(false)
  })

  it('清理接口用的前缀清单与判据同源', () => {
    expect(listInternalSessionPrefixes()).toEqual(truth.prefixes)
  })
})

describe('classifyMemorySource', () => {
  it('评测来源 → internal（不给标题、不给跳转 id）', () => {
    const source = classifyMemorySource('task-suite-3d50cc54', '任意标题')
    expect(source).toEqual({ kind: 'internal' })
  })

  it('真会话 + 有标题 → conversation，带标题与对话 id', () => {
    const source = classifyMemorySource('afe82bd8-15a3-4f8b', '薪酬测算')
    expect(source).toEqual({
      kind: 'conversation',
      conversationId: 'afe82bd8-15a3-4f8b',
      title: '薪酬测算',
    })
  })

  it('会话存在但标题为空 → 仍是 conversation（可以回看，只是没标题）', () => {
    const source = classifyMemorySource('afe82bd8-15a3-4f8b', '')
    expect(source.kind).toBe('conversation')
    expect(source.conversationId).toBe('afe82bd8-15a3-4f8b')
    expect(source.title).toBeUndefined()
  })

  it('查不到会话 → unknown（不臆造）', () => {
    expect(classifyMemorySource('afe82bd8-15a3-4f8b', null).kind).toBe('unknown')
  })

  it('没有 sessionId → unknown', () => {
    expect(classifyMemorySource(null, '标题').kind).toBe('unknown')
    expect(classifyMemorySource(undefined, '标题').kind).toBe('unknown')
    expect(classifyMemorySource('  ', '标题').kind).toBe('unknown')
  })
})

describe('listInternalSessionLikePatterns', () => {
  // 2026-12-13 事故：SQL 里写成 sql`${prefix}%` 会渲染成 `$1%`，PostgreSQL 只认 $1，
  // 紧跟的 % 直接 syntax error at or near ","，GET /memory/layers 整页 500。
  // 这里把"百分号必须在参数值内部"钉成契约，回退即红。
  it('每个模式串都以 % 结尾，前缀与判据真相源逐条对应', () => {
    const patterns = listInternalSessionLikePatterns()
    expect(patterns).toEqual(truth.prefixes.map((prefix) => `${prefix}%`))
    expect(patterns.length).toBe(truth.prefixes.length)
    expect(patterns.every((pattern) => pattern.endsWith('%'))).toBe(true)
    expect(patterns.every((pattern) => !pattern.startsWith('%'))).toBe(true)
  })

  it('路由源码里不再出现「占位符后面直接挂 %」的写法（PG 不认 $1%）', () => {
    // drizzle 的 sql 片段结构在 3.x 里不是公开稳定面，断言内部形状容易假红；
    // 这里直接盯源码：sql`${x}%` 渲染出来就是 `$1%`，PG 报 syntax error at or near ","，
    // 2026-12-13 实测让 GET /memory/layers 整页 500。要写 LIKE，百分号必须进参数值。
    const memoryRoutePath = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'routes', 'memory.ts')
    const source = readFileSync(memoryRoutePath, 'utf8')
    expect(source).not.toMatch(/sql`\$\{[^`]*\}%`/)
    expect(source).toContain('listInternalSessionLikePatterns')
  })
})

describe('sessionIdOfMetadata', () => {
  it('取得出字符串形态的 sessionId，其余一律 null', () => {
    expect(sessionIdOfMetadata({ sessionId: 'abc' })).toBe('abc')
    expect(sessionIdOfMetadata({ sessionId: '  abc  ' })).toBe('abc')
    expect(sessionIdOfMetadata({ sessionId: 123 })).toBeNull()
    expect(sessionIdOfMetadata({})).toBeNull()
    expect(sessionIdOfMetadata(null)).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
