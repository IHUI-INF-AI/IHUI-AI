// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「全部（三套）」状态档判据（2026-12-14）。
 *
 * 钉住三件事：三套体系的 status 词汇各自怎么归到「能派活/已停用」、
 * 总管本人永远不算可派、最近结局按公司口径（含 timeout 与两种拼写的 cancel）。
 * 纯函数，不渲染、不连接口。
 */

import { describe, expect, it } from 'vitest'

import {
  HIDDEN_STATUS,
  matchesUnifiedFilter,
  matchesUnifiedKeyword,
  unifiedStatusOf,
} from '@/components/master/created-agents-unified-label'

describe('unifiedStatusOf 三套体系归口', () => {
  it('注册表项没被停、不是总管 → 能派活', () => {
    const flags = unifiedStatusOf({ source: 'registry', name: 'code-helper', status: 'published' })
    expect(flags).toEqual({ dispatchable: true, stopped: false, failed: false })
  })

  it('注册表里的总管本人不算能派活', () => {
    const flags = unifiedStatusOf({ source: 'registry', name: 'master', status: 'published' })
    expect(flags.dispatchable).toBe(false)
  })

  it('归档/软删/停用都归到已停用，且不再算能派活', () => {
    for (const status of HIDDEN_STATUS) {
      const flags = unifiedStatusOf({ source: 'registry', name: 'x', status })
      expect(flags.stopped).toBe(true)
      expect(flags.dispatchable).toBe(false)
    }
  })

  it('状态为空不误判成已停用（宁可当可派，也不能凭空判死）', () => {
    const flags = unifiedStatusOf({ source: 'registry', name: 'x' })
    expect(flags.stopped).toBe(false)
    expect(flags.dispatchable).toBe(true)
  })

  it('工作台项只看 dispatchable 开关，不看 status 字样', () => {
    expect(
      unifiedStatusOf({ source: 'workspace', status: 'active', dispatchable: true }),
    ).toMatchObject({ dispatchable: true })
    expect(
      unifiedStatusOf({ source: 'workspace', status: 'active', dispatchable: false }),
    ).toMatchObject({ dispatchable: false })
    // 没带这个字段（旧接口/未接调度）一律不算能派活，避免点出一个必然失败的按钮。
    expect(unifiedStatusOf({ source: 'workspace', status: 'active' })).toMatchObject({
      dispatchable: false,
    })
  })

  it('子智能体角色永远不算能派活（没有定义可派）', () => {
    expect(
      unifiedStatusOf({ source: 'subagent-role', name: 'reviewer', status: 'active' }),
    ).toMatchObject({ dispatchable: false })
  })
})

describe('最近跑挂的判定', () => {
  it('failed / timeout / 两种 cancel 拼写都算跑挂', () => {
    for (const status of ['failed', 'timeout', 'canceled', 'cancelled']) {
      expect(unifiedStatusOf({ stats: { lastRunStatus: status } }).failed).toBe(true)
    }
  })

  it('成功、排队中、从没跑过都不算跑挂', () => {
    expect(unifiedStatusOf({ stats: { lastRunStatus: 'success' } }).failed).toBe(false)
    expect(unifiedStatusOf({ stats: { lastRunStatus: 'running' } }).failed).toBe(false)
    expect(unifiedStatusOf({}).failed).toBe(false)
  })
})

describe('matchesUnifiedFilter', () => {
  const failedItem = {
    source: 'registry' as const,
    name: 'a',
    status: 'published',
    stats: { lastRunStatus: 'failed' },
  }
  const stoppedItem = { source: 'registry' as const, name: 'b', status: 'disabled' }

  it('「全部」恒真，不看任何字段', () => {
    for (const item of [failedItem, stoppedItem, {}]) {
      expect(matchesUnifiedFilter(item, 'all')).toBe(true)
    }
  })

  it('各档只放行自己那一类', () => {
    expect(matchesUnifiedFilter(failedItem, 'failed')).toBe(true)
    expect(matchesUnifiedFilter(failedItem, 'stopped')).toBe(false)
    expect(matchesUnifiedFilter(stoppedItem, 'stopped')).toBe(true)
    expect(matchesUnifiedFilter(stoppedItem, 'dispatchable')).toBe(false)
  })
})

describe('matchesUnifiedKeyword', () => {
  const item = {
    displayName: '内容策划助手',
    name: 'content-planner',
    description: '负责选题与脚本',
    sourceLabel: '工作台',
    source: 'workspace',
    role: 'writer',
    tools: ['web_search', 'docx'],
  }

  it('空关键词与纯空白一律命中', () => {
    expect(matchesUnifiedKeyword(item, '')).toBe(true)
    expect(matchesUnifiedKeyword(item, '   ')).toBe(true)
  })

  it('命中展示名、原始名、描述、来源、角色与工具，且忽略大小写', () => {
    expect(matchesUnifiedKeyword(item, '策划')).toBe(true)
    expect(matchesUnifiedKeyword(item, 'CONTENT-PLANNER')).toBe(true)
    expect(matchesUnifiedKeyword(item, '脚本')).toBe(true)
    expect(matchesUnifiedKeyword(item, '工作台')).toBe(true)
    expect(matchesUnifiedKeyword(item, 'workspace')).toBe(true)
    expect(matchesUnifiedKeyword(item, 'writer')).toBe(true)
    expect(matchesUnifiedKeyword(item, 'docx')).toBe(true)
  })

  it('翻译后的角色名由调用方传入，不传就不命中', () => {
    expect(matchesUnifiedKeyword(item, '写作')).toBe(false)
    expect(matchesUnifiedKeyword(item, '写作', '写作')).toBe(true)
  })

  it('不相关的词不命中', () => {
    expect(matchesUnifiedKeyword(item, '财务')).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
