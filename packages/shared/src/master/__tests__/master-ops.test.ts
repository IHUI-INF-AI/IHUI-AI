// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'

import {
  buildKitRoleDefinition,
  buildLedgerEmployees,
  buildLedgerStaff,
  buildListingDraftPrefill,
  buildMasterLedger,
  buildMonetizePrompt,
  buildTeamRoleDefinition,
  buildWakeIdlePrompt,
  checkListingDraft,
  draftPriceRangeText,
  draftToText,
  foldLedgerSchedule,
  idleLedgerEmployees,
  MASTER_EXPAND_KITS,
  parseArtifactSummary,
  parseMarketSummary,
  teamProposalsOf,
  type LedgerEmployee,
  type LedgerSummary,
  type LedgerUnifiedItem,
} from '../index'

const SUMMARY: LedgerSummary = {
  windowDays: 7,
  since: '2026-12-10T00:00:00.000Z',
  total: 12,
  succeeded: 10,
  failed: 1,
  canceled: 1,
  inFlight: 0,
  successRate: 0.83,
  avgDurationMs: 1200,
  p90DurationMs: 3000,
  totalTokens: 23000,
  totalCostPoints: 12.5,
  byMode: [
    { mode: 'single', total: 12, succeeded: 10, failed: 1, successRate: 0.83, avgDurationMs: 1200 },
  ],
}

const ITEMS: LedgerUnifiedItem[] = [
  {
    id: 'm',
    source: 'registry',
    sourceLabel: '注册表',
    name: 'master',
    displayName: '总管',
    description: '',
    status: 'active',
    role: 'custom',
    stats: null,
  },
  {
    id: 'w',
    source: 'workspace',
    sourceLabel: '工作台',
    name: 'shop',
    displayName: '小店助手',
    status: 'active',
    role: 'custom',
    stats: null,
  },
  {
    id: 'low',
    source: 'registry',
    sourceLabel: '注册表',
    name: 'copy-writer',
    displayName: '文案撰稿',
    status: 'active',
    role: 'custom',
    stats: { runs7d: 2, runsTotal: 4, successRate: 1, costPoints7d: '1.5' },
  },
  {
    id: 'high',
    source: 'registry',
    sourceLabel: '注册表',
    name: 'researcher',
    displayName: '行业研究员',
    status: 'active',
    role: 'researcher',
    stats: { runs7d: 5, runsTotal: 9, successRate: 0.8, costPoints7d: '8' },
  },
]

describe('@ihui/shared/master 账本折算', () => {
  it('总账读不到就是 unavailable，但花名册与排班仍照常给出', () => {
    const ledger = buildMasterLedger({
      summary: null,
      unified: {
        items: ITEMS,
        counts: { registry: 3, workspace: 1, subagentRole: 0, total: 4 },
      },
      scheduleItems: [
        { enabled: true, nextRunAt: '2026-12-18T08:00:00Z' },
        { enabled: false, nextRunAt: '2026-12-17T07:00:00Z' },
      ],
    })
    expect(ledger.unavailable).toBe(true)
    expect(ledger.settled).toBe(true)
    // 总账读不到只影响总账指标（屏上写读不到），按员工战绩排的明细照常给出
    expect(ledger.employees.map((e) => e.title)).toEqual(['行业研究员', '文案撰稿'])
    expect(ledger.staff.map((s) => s.title)).toEqual(['小店助手', '文案撰稿', '行业研究员'])
    expect(ledger.roster).toEqual({ registry: 3, workspace: 1, subagentRole: 0, total: 4 })
    expect(ledger.schedule).toEqual({ total: 2, enabled: 1, nextRunAt: '2026-12-17T07:00:00Z' })
  })

  it('员工账本只收注册表定义、剔除总管，并按近 7 天消耗从高到低排', () => {
    const employees = buildLedgerEmployees(ITEMS)
    expect(employees.map((e) => e.title)).toEqual(['行业研究员', '文案撰稿'])
    expect(employees[0]).toMatchObject({ runs7d: 5, successRate: 0.8, costPoints7d: 8 })
  })

  it('在编花名册剔除总管但保留三套体系', () => {
    const staff = buildLedgerStaff(ITEMS)
    expect(staff.map((s) => s.source)).toEqual(['workspace', 'registry', 'registry'])
  })

  it('排班折叠：缺 enabled 按启用算，没有下一次时间给 null', () => {
    expect(foldLedgerSchedule([{ enabled: true }, { nextRunAt: null }])).toEqual({
      total: 2,
      enabled: 2,
      nextRunAt: null,
    })
  })

  it('有总账时 unavailable=false', () => {
    const ledger = buildMasterLedger({ summary: SUMMARY, unified: null, scheduleItems: null })
    expect(ledger.unavailable).toBe(false)
    expect(ledger.employees).toEqual([])
    expect(ledger.staff).toEqual([])
    expect(ledger.roster).toBeNull()
    expect(ledger.schedule).toBeNull()
  })
})

describe('@ihui/shared/master 扩编套件', () => {
  it('五套班组每套五岗，岗位名不重复', () => {
    expect(MASTER_EXPAND_KITS).toHaveLength(5)
    const names = new Set<string>()
    for (const kit of MASTER_EXPAND_KITS) {
      expect(kit.roles).toHaveLength(5)
      for (const role of kit.roles) {
        expect(names.has(role.displayName)).toBe(false)
        names.add(role.displayName)
        expect(role.systemPrompt).toContain('交老板在页面上确认')
      }
    }
  })

  it('建岗请求体：个人作用域、机器名 slug、现成套件带安全边界', () => {
    const body = buildKitRoleDefinition(MASTER_EXPAND_KITS[0]!.roles[0]!)
    expect(body.scope).toBe('personal')
    expect(body.name).toMatch(/^agent-[a-z0-9]+-[a-z0-9]+$/)
    expect(body.displayName).toBe('选题策划')
    expect(body.systemPrompt).toContain('交老板在页面上确认')
  })

  it('拆岗位清洗：去重、截到 6 个、非法 role 落 custom、提示词统一补边界', () => {
    const raw = [
      { displayName: 'A', role: 'researcher', goal: 'g', systemPrompt: '写报告' },
      { displayName: 'A', role: 'researcher', goal: 'g', systemPrompt: '重名丢掉' },
      { displayName: 'B', role: 'not-a-role', goal: '', systemPrompt: '写文案' },
      { displayName: 'C', role: 'custom', goal: 'g', systemPrompt: '' },
      ...Array.from({ length: 8 }, (_, i) => ({
        displayName: `岗位${i}`,
        role: 'custom',
        goal: 'g',
        systemPrompt: '干活',
      })),
    ]
    const list = teamProposalsOf(raw)
    expect(list).toHaveLength(6)
    expect(list[0]).toMatchObject({ displayName: 'A', role: 'researcher' })
    expect(list[1]).toMatchObject({ displayName: 'B', role: 'custom' })
    const body = buildTeamRoleDefinition(list[0]!)
    expect(body.systemPrompt).toContain('写报告')
    expect(body.systemPrompt).toContain('交老板在页面上确认')
    expect(body.systemPrompt.split('交老板在页面上确认')).toHaveLength(2)
  })

  it('拆岗位遇到非数组返回空表', () => {
    expect(teamProposalsOf(null)).toEqual([])
    expect(teamProposalsOf({ agents: [] })).toEqual([])
  })
})

describe('@ihui/shared/master 变现路径', () => {
  it('话术只带读得到的真实情况，读不到的整段不写', () => {
    const text = buildMonetizePrompt({
      artifacts: {
        status: 'ok',
        data: {
          total: 2,
          latestName: '口播稿第 3 版',
          items: [
            { name: '口播稿第 3 版', kind: 'doc', createdAt: '2026-12-16T09:00:00Z' },
            { name: '报价单', kind: 'sheet', createdAt: '2026-12-15T09:00:00Z' },
          ],
        },
      },
      staffTotal: 5,
      market: { status: 'ok', data: { published: 1, pending: 2 } },
      focusName: '口播稿第 3 版',
    })
    expect(text).toContain('我点名主推的产物：《口播稿第 3 版》')
    expect(text).toContain('《报价单》（sheet，2026-12-15）')
    expect(text).toContain('已上架 1 个，待审 2 个')
    expect(text).toContain('在编数字员工：5 个')

    const bare = buildMonetizePrompt({
      artifacts: { status: 'error' },
      staffTotal: null,
      market: { status: 'error' },
    })
    expect(bare).not.toContain('【我这边的真实情况】')
  })

  it('解析产物与市场上架：脏数据不炸，状态只认 published / pending', () => {
    expect(
      parseArtifactSummary({
        total: 3,
        list: [{ name: '稿子', kind: 'doc', created_at: '2026-12-16' }, { name: '' }, null],
      }),
    ).toEqual({
      total: 3,
      latestName: '稿子',
      items: [{ name: '稿子', kind: 'doc', createdAt: '2026-12-16' }],
    })
    expect(parseArtifactSummary(undefined)).toEqual({ total: 0, latestName: '', items: [] })
    expect(
      parseMarketSummary({
        list: [{ status: 'published' }, { status: 'pending' }, { status: 'draft' }, {}],
      }),
    ).toEqual({ published: 1, pending: 1 })
  })

  it('草案转纯文本、转预填、检查清单三处同一口径', () => {
    const draft = {
      title: '口播稿代写助手',
      summary: '把商品卖点写成顺口的口播稿。',
      priceMinYuan: 9.9,
      priceMaxYuan: 29,
      priceBasis: '同类工具 9–39 元',
      tags: ['口播稿', '带货'],
      copy: '把卖点交给我，30 秒给你一版能直接念的稿。',
      delivery: ['口播稿一版', '修改一次'],
    }
    expect(draftPriceRangeText(draft)).toBe('¥9.9 – ¥29')
    const text = draftToText(draft)
    expect(text).toContain('【上架名称】口播稿代写助手')
    expect(text).toContain('1. 口播稿一版')

    const prefill = buildListingDraftPrefill(draft)
    expect(prefill.name).toBe('口播稿代写助手')
    expect(prefill.price).toBe('9.9')
    expect(prefill.isFree).toBe(false)
    expect(prefill.remark).toContain('【发布文案】')
    expect(prefill.remark).toContain('【交付清单】')
    expect(prefill.tags).toEqual(['口播稿', '带货'])

    const checklist = checkListingDraft(draft)
    expect(checklist.every((item) => item.ok)).toBe(true)

    const empty = checkListingDraft({
      title: '',
      summary: '',
      priceMinYuan: null,
      priceMaxYuan: null,
      priceBasis: '',
      tags: [],
      copy: '',
      delivery: [],
    })
    const missing = empty.filter((item) => !item.ok).map((item) => item.key)
    expect(missing).toEqual(['name', 'summary', 'price', 'copy', 'delivery'])
    expect(empty.every((item) => item.key === 'tags' || !!item.hint)).toBe(true)
  })

  it('无正价草案按免费预填', () => {
    const prefill = buildListingDraftPrefill({
      title: '免费诊断',
      summary: '先免费诊断再谈合作',
      priceMinYuan: null,
      priceMaxYuan: null,
      priceBasis: '',
      tags: [],
      copy: '',
      delivery: [],
    })
    expect(prefill.isFree).toBe(true)
    expect(prefill.price).toBe('0')
  })

  it('空闲员工只挑近 7 天没派过活且未停用的，话术带上真实名单与边界', () => {
    const employees: LedgerEmployee[] = [
      {
        id: 'a',
        title: '冷板凳写手',
        sourceLabel: '注册表',
        status: 'active',
        runs7d: 0,
        runsTotal: 0,
        successRate: 0,
        costPoints7d: 0,
        lastRunStatus: null,
        lastRunAt: null,
      },
      {
        id: 'b',
        title: '干活的运营',
        sourceLabel: '注册表',
        status: 'active',
        runs7d: 3,
        runsTotal: 5,
        successRate: 0.6,
        costPoints7d: 3,
        lastRunStatus: 'succeeded',
        lastRunAt: null,
      },
      {
        id: 'c',
        title: '停用的旧员工',
        sourceLabel: '注册表',
        status: 'disabled',
        runs7d: 0,
        runsTotal: 2,
        successRate: 0,
        costPoints7d: 0,
        lastRunStatus: null,
        lastRunAt: null,
      },
      {
        id: 'd',
        title: '刚入职的剪辑',
        sourceLabel: '注册表',
        status: 'active',
        runs7d: 0,
        runsTotal: 0,
        successRate: 0,
        costPoints7d: 0,
        lastRunStatus: null,
        lastRunAt: null,
      },
    ]

    expect(idleLedgerEmployees(employees).map((emp) => emp.title)).toEqual([
      '冷板凳写手',
      '刚入职的剪辑',
    ])

    const prompt = buildWakeIdlePrompt(employees)
    expect(prompt).toContain('有 2 个员工')
    expect(prompt).toContain('《冷板凳写手》')
    expect(prompt).toContain('《刚入职的剪辑》')
    expect(prompt).not.toContain('干活的运营')
    expect(prompt).not.toContain('停用的旧员工')
    expect(prompt).toContain('挑 1 到 3 个')
    expect(prompt).toContain('不要替我停用、删除或改配置')
    expect(buildWakeIdlePrompt([employees[1]!, employees[2]!])).toBeNull()
  })
})
