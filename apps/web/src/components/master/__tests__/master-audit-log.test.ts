// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it } from 'vitest'

import {
  clearMasterAuditLog,
  getMasterAuditSnapshot,
  logMasterOperation,
  reloadMasterAuditLog,
  resetMasterAuditLogForTests,
} from '../master-audit-log'

beforeEach(() => {
  resetMasterAuditLogForTests()
})

describe('master-audit-log', () => {
  it('新记录排在最前，并截断过长明细', () => {
    logMasterOperation({ action: '删除会话', detail: '会话 123' })
    logMasterOperation({ action: '忘记记忆', detail: '长'.repeat(200), tone: 'danger' })

    const list = getMasterAuditSnapshot()
    expect(list).toHaveLength(2)
    expect(list[0]?.action).toBe('忘记记忆')
    expect(list[0]?.tone).toBe('danger')
    expect(list[0]?.detail).toHaveLength(120)
    expect(list[1]?.action).toBe('删除会话')
  })

  it('最多保留 50 条，超过后从最旧开始丢弃', () => {
    for (let i = 0; i < 60; i += 1) {
      logMasterOperation({ action: `动作 ${i}` })
    }
    const list = getMasterAuditSnapshot()
    expect(list).toHaveLength(50)
    expect(list[0]?.action).toBe('动作 59')
    expect(list[49]?.action).toBe('动作 10')
  })

  it('写入浏览器 localStorage，可重新载入；清空后同步清掉存储', () => {
    logMasterOperation({ action: '删除智能体', detail: '测试智能体', tone: 'danger' })
    reloadMasterAuditLog()
    expect(getMasterAuditSnapshot()[0]?.detail).toBe('测试智能体')

    clearMasterAuditLog()
    expect(getMasterAuditSnapshot()).toHaveLength(0)
    expect(window.localStorage.getItem('ihui.master.audit.v1')).toBe('[]')
  })
})
