// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  isTestDefinition,
  masterFirstJobDraft,
  masterStageText,
  readableAgentName,
  stripInternalIds,
} from '../master-utils'

describe('masterFirstJobDraft', () => {
  it('把智能体名字写进草稿，任务内容留给用户补', () => {
    const draft = masterFirstJobDraft('周报整理员')
    expect(draft).toContain('「周报整理员」')
    expect(draft).toContain('帮我')
    expect(draft.endsWith('：')).toBe(true)
  })

  it('名字为空时给中性称呼，不出现空引号', () => {
    expect(masterFirstJobDraft('   ')).toContain('「新智能体」')
  })
})

describe('masterStageText', () => {
  it('派活说成人话，并说明要等几分钟', () => {
    const text = masterStageText(['agent_ops'])
    expect(text).toContain('子智能体')
    expect(text).toContain('可能要几分钟')
    expect(text).not.toContain('agent_ops')
  })

  it('多个工具去重后按人类话术拼接', () => {
    expect(masterStageText(['agent_registry', 'agent_registry', 'master_memory'])).toBe(
      '正在查智能体注册表，正在翻我记住的东西…',
    )
  })

  it('没登记的工具保留原名，不静默吞掉', () => {
    expect(masterStageText(['some_new_tool'])).toContain('some_new_tool')
  })

  it('协作团队与角色工具都说人话', () => {
    expect(masterStageText(['agent_teams'])).toContain('协作团队')
    expect(masterStageText(['subagent_roles'])).toContain('自定义角色')
  })

  it('空工具列表说正在处理，不说空话', () => {
    expect(masterStageText([])).toBe('正在处理…')
    expect(masterStageText(undefined)).toBe('正在处理…')
  })

  it('只有 agent_ops 带等待提示，别的工具不吓人', () => {
    expect(masterStageText(['create_artifact'])).not.toContain('几分钟')
    expect(masterStageText(['create_artifact', 'agent_ops'])).toContain('几分钟')
  })
})

describe('isTestDefinition 下划线包裹的机器名（2026-12-07 补漏）', () => {
  it('__e2e_del_xxx / _e2e_del_xxx 都算测试定义', () => {
    expect(isTestDefinition('__e2e_del_01fd4e6e')).toBe(true)
    expect(isTestDefinition('_e2e_del_01fd4e6e')).toBe(true)
    expect(isTestDefinition('e2e-del-01fd4e6e')).toBe(true)
  })

  it('原有前缀判据不受影响，正常名字不误伤', () => {
    expect(isTestDefinition('ui-delete-check-1796537725612')).toBe(true)
    expect(isTestDefinition('test-definition-abc')).toBe(true)
    expect(isTestDefinition('周报整理员')).toBe(false)
    expect(isTestDefinition('weekly-report-agent')).toBe(false)
    expect(isTestDefinition('')).toBe(false)
    expect(isTestDefinition(null)).toBe(false)
  })
})

describe('readableAgentName / stripInternalIds 不裸显机器名', () => {
  it('没有中文的展示名回落成人类可读文案', () => {
    expect(readableAgentName('__e2e_del_01fd4e6e', '未命名智能体')).toBe('未命名智能体')
    expect(readableAgentName('weekly-report-agent', '未命名智能体')).toBe('未命名智能体')
    expect(readableAgentName('周报整理员', '未命名智能体')).toBe('周报整理员')
  })

  it('下划线包裹的 e2e 标识在文本里被洗成测试任务', () => {
    expect(stripInternalIds('跑一下 __e2e_del_01fd4e6e 这个')).toBe('跑一下 测试任务 这个')
    expect(stripInternalIds('顺手修 ui-delete-check-123456')).toBe('顺手修 测试任务')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
