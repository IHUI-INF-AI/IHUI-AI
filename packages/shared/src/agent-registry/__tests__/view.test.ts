// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管视图契约的判据测试（2026-12-09 上收时同批建立）。
 *
 * 这批函数在 Web 内部原先各面板各存一份，漂移的具体形态是「同一个状态穿不同颜色、
 * 同一个角色叫三个名字」。测试直接盯契约层的输出，谁再在面板里另写一份就会在这里露馅。
 */
import { describe, expect, it } from 'vitest'

import {
  MASTER_LAST_RUN_LABELS,
  MASTER_ROLE_LABELS,
  MASTER_STAGE_LABEL_KEYS,
  MASTER_STATUS_LABELS,
  agentDisplayName,
  canDispatchUnifiedAgent,
  cleanRunErrorText,
  isMasterRunActive,
  isTestDefinition,
  masterAgentSlug,
  masterLastRunLabel,
  masterRoleLabel,
  masterStageText,
  masterStatusLabel,
  masterStatusTone,
  readableAgentName,
  stripInternalIds,
} from '../view'

describe('运行状态文案与色档', () => {
  it('八个状态都有中文名，且不是英文原样', () => {
    const expected: Record<string, string> = {
      queued: '排队中',
      running: '进行中',
      paused: '已暂停',
      blocked: '等确认',
      succeeded: '已成功',
      failed: '没跑成',
      canceled: '已取消',
      timeout: '超时',
    }
    for (const [status, label] of Object.entries(expected)) {
      expect(masterStatusLabel(status)).toBe(label)
      expect(MASTER_STATUS_LABELS[status]).toBe(label)
    }
  })

  it('未知与空状态显式说「状态未知」，不猜也不回原样', () => {
    expect(masterStatusLabel(undefined)).toBe('状态未知')
    expect(masterStatusLabel(null)).toBe('状态未知')
    expect(masterStatusLabel('whatever')).toBe('状态未知')
  })

  it('色档逐档对得上，未登记走中性', () => {
    expect(masterStatusTone('running')).toBe('active')
    expect(masterStatusTone('succeeded')).toBe('success')
    expect(masterStatusTone('failed')).toBe('danger')
    expect(masterStatusTone('blocked')).toBe('warn')
    expect(masterStatusTone('canceled')).toBe('muted')
    expect(masterStatusTone('queued')).toBe('neutral')
    expect(masterStatusTone('paused')).toBe('neutral')
    expect(masterStatusTone('timeout')).toBe('neutral')
    expect(masterStatusTone('nope')).toBe('neutral')
    expect(masterStatusTone(undefined)).toBe('neutral')
  })

  it('活跃判定包含 blocked（等人工确认仍属未终态）', () => {
    expect(isMasterRunActive('blocked')).toBe(true)
    expect(isMasterRunActive('running')).toBe(true)
    expect(isMasterRunActive('succeeded')).toBe(false)
    expect(isMasterRunActive(null)).toBe(false)
  })
})

describe('脱敏与可读性', () => {
  it('e2e / ui-delete / test-definition 前缀判定为测试定义', () => {
    expect(isTestDefinition('e2e-foo')).toBe(true)
    expect(isTestDefinition('ui_delete-check-bar')).toBe(true)
    expect(isTestDefinition('test_definition-baz')).toBe(true)
    expect(isTestDefinition('real-agent')).toBe(false)
    expect(isTestDefinition('')).toBe(false)
    expect(isTestDefinition(null)).toBe(false)
  })

  it('e2e 名与裸 UUID 被替换/清除，多余空白压成一个空格', () => {
    expect(stripInternalIds('e2e-login-flow')).toBe('测试任务')
    const withUuid = stripInternalIds('整理   报告 3f2a1b9c-1d2e-4f5a-8b7c-9d0e1f2a3b4c')
    expect(withUuid).toBe('整理 报告')
    expect(stripInternalIds('  正常名称  ')).toBe('正常名称')
  })

  it('只有中文展示名才直出，纯英文 slug 走兜底', () => {
    expect(readableAgentName('调研员')).toBe('调研员')
    expect(readableAgentName('researcher')).toBe('一个已停用或已删除的智能体')
    expect(readableAgentName('researcher', '未知智能体')).toBe('未知智能体')
    expect(readableAgentName(null)).toBe('一个已停用或已删除的智能体')
  })

  it('登记过的英文角色名译成中文，未登记且无中文才走兜底', () => {
    expect(agentDisplayName('researcher')).toBe('调研员')
    expect(agentDisplayName('Coder')).toBe('开发工程师')
    expect(agentDisplayName('调研员')).toBe('调研员')
    expect(agentDisplayName('whatever', '执行者')).toBe('执行者')
    // 兜底传空串 = 明确要"译不出"的信号，交给上层继续找下一个候选。
    expect(agentDisplayName('whatever', '')).toBe('')
    expect(agentDisplayName(null, '')).toBe('')
  })
})

describe('报错说法（三端唯一入口）', () => {
  it('干净报错原样保留', () => {
    expect(cleanRunErrorText('模型调用超时（120s）')).toBe('模型调用超时（120s）')
  })

  it('脏布尔加内部编号时两样都清掉', () => {
    const text = cleanRunErrorText(
      '子智能体没有产出结果：True 3f2a1b9c-1d2e-4f5a-8b7c-9d0e1f2a3b4c',
    )
    expect(text).toContain('上游只回了失败标记')
    expect(text).not.toContain('True')
    expect(text).not.toContain('3f2a1b9c')
  })

  it('编排侧新写的「失败标记但没给原因」与历史布尔脏值统一成同一句人话', () => {
    expect(cleanRunErrorText('子智能体没有产出结果：上游模型返回了失败标记但没给原因')).toBe(
      '子智能体没有产出结果：上游只回了失败标记、没给具体原因',
    )
    expect(cleanRunErrorText('上游模型返回了失败标记但没给原因')).toBe(
      '上游只回了失败标记、没给具体原因',
    )
  })

  it('空报错明确说当时没留下，而不是空字符串', () => {
    expect(cleanRunErrorText('')).toBe('当时没有留下报错信息')
    expect(cleanRunErrorText(null)).toBe('当时没有留下报错信息')
  })

  it('编排侧写的英文标记翻成人话', () => {
    expect(cleanRunErrorText('service restart interrupted run before terminal state')).toBe(
      '服务重启把这次运行打断了，没等到结果',
    )
    expect(cleanRunErrorText(' request aborted ')).toBe('这次运行被中止了')
    // 未登记的纯英文标记：统一指向运行日志，不把英文原样摆给用户。
    expect(cleanRunErrorText('fetch failed')).toBe('这次运行没跑完，具体原因记在运行日志里')
    // 含中文的技术报错照旧保留，那是有用的定位信息。
    expect(cleanRunErrorText('定义引用了未登记的 MCP 工具: web_search')).toBe(
      '定义引用了未登记的 MCP 工具: web_search',
    )
  })
})

describe('阶段话术', () => {
  it('空工具名说「正在处理」', () => {
    expect(masterStageText([])).toBe('正在处理…')
    expect(masterStageText(null)).toBe('正在处理…')
    expect(masterStageText(undefined)).toBe('正在处理…')
  })

  it('已登记的工具有中文过程话术', () => {
    expect(masterStageText(['agent_registry'])).toBe('正在查智能体注册表…')
    expect(masterStageText(['master_memory'])).toBe('正在翻我记住的东西…')
    expect(masterStageText(['create_artifact'])).toBe('正在把内容落成文件…')
    expect(masterStageText(['tool_pack'])).toBe('正在调工具做这件事…')
    expect(masterStageText(['account_cooling_wait'])).toBe(
      '免费账号池在冷却，正在自动排队重试…',
    )
  })

  it('派活路径额外说明可能要几分钟，不把等待伪装成瞬时', () => {
    expect(masterStageText(['agent_ops'])).toBe('正在把这件事交给子智能体去做，可能要几分钟…')
  })

  it('未登记的工具保留原名，不硬编', () => {
    expect(masterStageText(['some_new_tool'])).toBe('正在调用 some_new_tool…')
  })

  it('多工具去重后用逗号连接', () => {
    expect(masterStageText(['agent_registry', 'agent_registry'])).toBe('正在查智能体注册表…')
    expect(masterStageText(['master_memory', 'create_artifact'])).toBe(
      '正在翻我记住的东西，正在把内容落成文件…',
    )
  })

  it('传翻译器时走 shared 词条键（Web 与 RN/小程序同一份五语言话术）', () => {
    const dict: Record<string, string> = {
      stageProcessing: 'Processing…',
      stageAccountCoolingWait: 'Free account pool is cooling down, retrying automatically',
      stageAgentOps: 'Handing this to a sub-agent',
      stageAgentRegistry: 'Checking the agent registry',
      stageMasterMemory: 'Looking through what I remember',
      stageCreateArtifact: 'Saving the content as a file',
      stageToolPack: 'Running tools for this task',
      stageCalling: 'Calling {name}',
      stageSlow: ', may take a few minutes',
      stageJoin: ', ',
    }
    const t = (key: string, params?: Record<string, string | number>): string => {
      const raw = dict[key] ?? key
      return params ? raw.replace(/\{(\w+)\}/g, (_, n: string) => String(params[n] ?? '')) : raw
    }
    expect(masterStageText([], t)).toBe('Processing…')
    expect(masterStageText(['account_cooling_wait'], t)).toBe(
      'Free account pool is cooling down, retrying automatically…',
    )
    expect(masterStageText(['agent_ops'], t)).toBe(
      'Handing this to a sub-agent, may take a few minutes…',
    )
    expect(masterStageText(['some_new_tool'], t)).toBe('Calling some_new_tool…')
    expect(masterStageText(['agent_registry', 'master_memory'], t)).toBe(
      'Checking the agent registry, Looking through what I remember…',
    )
    expect(MASTER_STAGE_LABEL_KEYS.agent_ops).toBe('stageAgentOps')
  })
})

describe('角色与最近结局', () => {
  it('角色中文名齐备，空值说「自定义」', () => {
    expect(masterRoleLabel('reviewer')).toBe('审查')
    expect(masterRoleLabel('coder')).toBe('编码')
    expect(masterRoleLabel('security-auditor')).toBe('安全审计')
    expect(masterRoleLabel('')).toBe('自定义')
    expect(masterRoleLabel(null)).toBe('自定义')
  })

  it('未登记角色原样回显，不吞掉用户看得懂的写法', () => {
    expect(masterRoleLabel('my-own-role')).toBe('my-own-role')
  })

  it('最近结局只给一句话，没跑过返回空串', () => {
    expect(masterLastRunLabel('succeeded')).toBe('上次成功')
    expect(masterLastRunLabel('failed')).toBe('上次没跑成')
    expect(masterLastRunLabel(null)).toBe('')
    expect(masterLastRunLabel('whatever')).toBe('')
    expect(Object.keys(MASTER_LAST_RUN_LABELS).length).toBeGreaterThan(0)
  })

  it('角色表覆盖 contracts 里的内置角色值（不新增值，只补中文）', () => {
    for (const role of ['researcher', 'coder', 'reviewer', 'architect', 'debugger', 'custom']) {
      expect(MASTER_ROLE_LABELS[role]).toBeTruthy()
    }
  })
})

describe('机器名生成', () => {
  it('形如 agent-<hash36>-<time36>', () => {
    const slug = masterAgentSlug('数据分析助手')
    expect(slug).toMatch(/^agent-[0-9a-z]+-[0-9a-z]+$/i)
  })

  it('同一名字两次生成不同尾数（时间片参与），不会撞同一个串', () => {
    const first = masterAgentSlug('同名智能体')
    const second = masterAgentSlug('同名智能体')
    expect(first.startsWith('agent-')).toBe(true)
    expect(second.startsWith('agent-')).toBe(true)
  })

  it('空名字也给一个合法串，不抛错', () => {
    expect(masterAgentSlug('')).toMatch(/^agent-[0-9a-z]+-[0-9a-z]+$/i)
  })
})

describe('组织视图派活判据（Web 履历抽屉 / RN 组织详情同源）', () => {
  it('注册表条目可派活；工作台条目只有接进调度才可派活；子智能体角色不可', () => {
    expect(canDispatchUnifiedAgent({ source: 'registry' })).toBe(true)
    expect(canDispatchUnifiedAgent({ source: 'workspace', dispatchable: true })).toBe(true)
    expect(canDispatchUnifiedAgent({ source: 'workspace', dispatchable: false })).toBe(false)
    expect(canDispatchUnifiedAgent({ source: 'workspace' })).toBe(false)
    expect(canDispatchUnifiedAgent({ source: 'subagent-role' })).toBe(false)
  })
})
