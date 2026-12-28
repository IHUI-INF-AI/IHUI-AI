// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'

import {
  auditActionLabel,
  auditActionTone,
  summarizeMasterAudit,
  type MasterServerAuditEntry,
} from '../master-operation-log-model'

function entry(partial: Partial<MasterServerAuditEntry> = {}): MasterServerAuditEntry {
  return {
    id: 'log-1',
    action: 'agent.definition.created',
    result: 'success',
    timestamp: '2026-12-20T02:00:00.000Z',
    agentName: '周报助手',
    version: 1,
    changeSummary: null,
    fromVersion: null,
    toVersion: null,
    ...partial,
  }
}

describe('master-operation-log-model', () => {
  it('十二种注册表动作都说成人话，未知动作有兜底', () => {
    expect(auditActionLabel('agent.definition.created')).toBe('新增了智能体')
    expect(auditActionLabel('agent.definition.rolled_back')).toBe('回滚了智能体')
    expect(auditActionLabel('agent.definition.something_new')).toBe('操作了智能体')
  })

  it('语气分档覆盖成功、提醒、危险与中性', () => {
    expect(auditActionTone('agent.definition.created')).toBe('success')
    expect(auditActionTone('agent.definition.disabled')).toBe('warning')
    expect(auditActionTone('agent.definition.purged')).toBe('danger')
    expect(auditActionTone('agent.definition.updated')).toBe('neutral')
  })

  it('摘要按改动说明、版本变化、失败结果的顺序拼接', () => {
    expect(
      summarizeMasterAudit(
        entry({ changeSummary: '调整了提示词', fromVersion: 2, toVersion: 3, result: 'failure' }),
      ),
    ).toBe('调整了提示词 · 第 2 版 → 第 3 版 · 这次没有执行成功')
    expect(summarizeMasterAudit(entry({ version: 4 }))).toBe('第 4 版')
    expect(summarizeMasterAudit(entry({ version: null }))).toBe('')
  })
})
