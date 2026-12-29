// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 一人公司总管运营目录（2026-12-26）。
 *
 * 总管与公司页读同一份 `COMPANY_PLAN_DEPARTMENTS`：这里只做模型友好的结构化投影、
 * 关键词检索和「每个部门可调哪些现有工具包/工具」的通道说明，不复制第二份部门能力数据。
 * 纯数据与纯函数，不依赖 DOM、数据库或任何端上视图。
 */

import { COMPANY_DEPARTMENT_META, type CompanyDepartmentId } from '../constants/company-departments'
import {
  COMPANY_PLAN_DEPARTMENTS,
  COMPANY_PLAN_REGISTERED_PAGES,
  COMPANY_PLAN_TOTAL_CAPABILITIES,
  COMPANY_PLAN_TOTAL_PAGES,
  COMPANY_PUBLIC_ASSETS,
} from '../data/company'

export interface CompanyOpsDepartmentExecution {
  /** 可直接交给 tool_pack 的工具包。 */
  packs: readonly string[]
  /** 最常用、已注册的总管直连或工具包内动作。 */
  tools: readonly string[]
  /** 给总管的调用口径：哪类工作走哪里，避免把已接入说成只能手工点页面。 */
  note: string
}

/**
 * 部门 → 现有执行通道的单一说明表。
 * 只引用已经注册的工具/工具包，不发明新工具名；具体参数以 tool_pack.schema 为准。
 */
export const COMPANY_OPS_DEPARTMENT_GUIDE: Record<
  CompanyDepartmentId,
  CompanyOpsDepartmentExecution
> = {
  gm: {
    packs: ['ops'],
    tools: [
      'agent_registry',
      'agent_teams',
      'agent_ops',
      'master_schedule',
      'create_artifact',
      'workflow_trigger',
    ],
    note: '经营总览、目标拆解和跨部门统筹由总管直接派活、建角色/团队、排定时任务与汇总产物。',
  },
  finance: {
    packs: ['business', 'data'],
    tools: [
      'finance_ledger_ops',
      'finance_tax_ops',
      'ai_bookkeeping',
      'ai_tax_filing',
      'ai_reimbursement',
      'social_insurance_calc',
      'special_deduction_calc',
    ],
    note: '账套、银行流水、票据、凭证、结账、申报、缴款与完税凭证走业务工具包里的财务动作；查询分析可配数据包。',
  },
  hr: {
    packs: ['business', 'data'],
    tools: [
      'hr_lifecycle_ops',
      'hr_payout_ops',
      'hr_gap_ops',
      'hr_payroll_calc',
      'hr_org_ops',
      'hr_import_ops',
      'hr_settle_ops',
      'hr_insurance_readiness',
      'ai_payroll_handoff',
    ],
    note: '人事全周期、劳动合同、入转调离、考勤薪资、社保与人员缺口走业务工具包的人事动作；流程待办由公司统筹入口统一管理。',
  },
  edu: {
    packs: ['business', 'content', 'media'],
    tools: [
      'ai_tutor',
      'edu_list_students',
      'edu_list_tuition_fees',
      'edu_payment_summary',
      'edu_list_arrears',
      'edu_list_payment_records',
      'edu_list_refunds',
      'edu_send_fee_reminder',
      'generate_content',
    ],
    note: '课程教学用助教工具，收费、欠费、退款与提醒用教务业务动作，课程内容与配图走内容/媒体包。',
  },
  content: {
    packs: ['content', 'publish', 'media'],
    tools: [
      'generate_content',
      'precheck_content',
      'prepare_publish_draft',
      'create_publish_draft',
      'generate_report',
      'image_generation',
      'video_generation',
    ],
    note: '选题、写作、审核与发布草稿走内容/发布包，图片、视频与配音走媒体包；对外发布前仍需用户确认。',
  },
  marketing: {
    packs: ['search', 'content', 'publish', 'media', 'data'],
    tools: [
      'search_web',
      'aihot_search',
      'generate_content',
      'prepare_publish_draft',
      'get_publish_stats',
      'generate_chart',
    ],
    note: '市场洞察与热点检索用搜索包，投放素材与文案用内容/媒体包，发布与数据复盘用发布/数据包。',
  },
  sales: {
    packs: ['business', 'content', 'data', 'ops'],
    tools: [
      'edu_list_payment_records',
      'edu_payment_summary',
      'generate_content',
      'generate_chart',
      'agent_ops',
    ],
    note: '订单、会员、权益与佣金页面提供实时台账；成交分析用数据包，客户跟进与批量动作交给总管派活，对外发送前确认。',
  },
  tech: {
    packs: ['code', 'data', 'ops', 'search'],
    tools: [
      'read_file',
      'write_file',
      'file_edit',
      'run_command',
      'run_python',
      'search_codebase',
      'db_query',
      'workflow_trigger',
    ],
    note: '开发、测试、代码检索与命令执行走代码包，数据分析走数据包，自动化和批量编排走编排包。',
  },
  ops: {
    packs: ['ops', 'publish', 'data', 'search'],
    tools: [
      'agent_ops',
      'workflow_trigger',
      'workflow_instance_status',
      'create_artifact',
      'create_publish_draft',
      'generate_chart',
      'search_web',
    ],
    note: '经营看板、内容审核、社区活动、系统发布与自动化运行由编排包统筹，数据与对外发布按对应包执行。',
  },
  cs: {
    packs: ['search', 'content', 'productivity', 'browser', 'office'],
    tools: [
      'search_knowledge',
      'search_web',
      'generate_content',
      'generate_report',
      'send_to_session',
      'team_task',
      'browser_navigate',
    ],
    note: '工单、售后、退款、风控与合规工单页面提供台账；查知识、回应用户、整理记录走搜索/内容/办公包，页面操作可用浏览器包。',
  },
}

export interface CompanyOpsCapability {
  id: string
  departmentId: CompanyDepartmentId
  departmentName: string
  sectionId: string
  sectionTitle: string
  name: string
  summary: string
  href: string
  pages: Array<{ name: string; href: string; adminOnly?: boolean; permission?: string }>
  adminOnly?: boolean
  permission?: string
}

export interface CompanyOpsSection {
  id: string
  title: string
  summary: string
  capabilities: CompanyOpsCapability[]
}

export interface CompanyOpsDepartment {
  id: CompanyDepartmentId
  name: string
  codename: string
  lead: string
  summary: string
  domainHref?: string
  domainName?: string
  capabilityCount: number
  pageCount: number
  sectionCount: number
  execution: CompanyOpsDepartmentExecution
  sections: CompanyOpsSection[]
}

/** 公司页一并展示的公共资源（不属于某个部门，但同样属于一人公司可调用的能力入口）。 */
export interface CompanyOpsPublicAsset {
  href: string
  labelKey: string
  name: string
}

/** 公共资源中文名与 Web 端 i18n 文案同义，供总管总览与检索直接使用。 */
const PUBLIC_ASSET_LABELS: Record<string, string> = {
  market: '智能体市场',
  plaza: '广场',
  pluginMarket: '插件市场',
  allFeatures: '全部功能',
  settings: '设置',
}

export interface CompanyOpsCatalog {
  totals: {
    departments: number
    capabilities: number
    registeredPages: number
    listedPages: number
  }
  publicAssets: CompanyOpsPublicAsset[]
  departments: CompanyOpsDepartment[]
}

export interface CompanyOpsCatalogSearchInput {
  query?: string
  department?: string
  limit?: number
  offset?: number
}

export interface CompanyOpsCatalogSearchResult {
  total: number
  limit: number
  offset: number
  items: CompanyOpsCapability[]
}

function guideOf(departmentId: CompanyDepartmentId): CompanyOpsDepartmentExecution {
  const guide = COMPANY_OPS_DEPARTMENT_GUIDE[departmentId]
  return {
    packs: [...guide.packs],
    tools: [...guide.tools],
    note: guide.note,
  }
}

/** 把共享部门能力数据投影成总管可读目录（包含执行通道）。 */
export function buildCompanyOpsCatalog(): CompanyOpsCatalog {
  const departments: CompanyOpsDepartment[] = COMPANY_PLAN_DEPARTMENTS.map((dept) => {
    let sequence = 0
    const sections: CompanyOpsSection[] = dept.sections.map((section) => ({
      id: section.id,
      title: section.title,
      summary: section.summary,
      capabilities: section.capabilities.map((capability) => {
        sequence += 1
        return {
          id: `${dept.id}.${section.id}.${sequence}`,
          departmentId: dept.id,
          departmentName: dept.name,
          sectionId: section.id,
          sectionTitle: section.title,
          name: capability.name,
          summary: capability.summary,
          href: capability.href,
          pages: (capability.pages ?? []).map((page) => ({
            name: page.name,
            href: page.href,
            ...(page.adminOnly ? { adminOnly: true } : {}),
            ...(page.permission ? { permission: page.permission } : {}),
          })),
          ...(capability.adminOnly ? { adminOnly: true } : {}),
          ...(capability.permission ? { permission: capability.permission } : {}),
        }
      }),
    }))
    const capabilityCount = sections.reduce((sum, section) => sum + section.capabilities.length, 0)
    return {
      id: dept.id,
      name: dept.name,
      codename: dept.codename,
      lead: dept.lead,
      summary: dept.summary,
      ...(dept.domainHref ? { domainHref: dept.domainHref } : {}),
      ...(dept.domainName ? { domainName: dept.domainName } : {}),
      capabilityCount,
      pageCount: dept.pageCount,
      sectionCount: sections.length,
      execution: guideOf(dept.id),
      sections,
    }
  })
  return {
    totals: {
      departments: departments.length,
      capabilities: COMPANY_PLAN_TOTAL_CAPABILITIES,
      registeredPages: COMPANY_PLAN_REGISTERED_PAGES,
      listedPages: COMPANY_PLAN_TOTAL_PAGES,
    },
    publicAssets: COMPANY_PUBLIC_ASSETS.map((item) => ({
      href: item.href,
      labelKey: item.labelKey,
      name: PUBLIC_ASSET_LABELS[item.labelKey] ?? item.labelKey,
    })),
    departments,
  }
}

/** 部门名称与能力元数据同源校对：确保目录不会漏掉共享层里的任一部门。 */
export const COMPANY_OPS_DEPARTMENT_NAMES: Readonly<Record<CompanyDepartmentId, string>> =
  Object.fromEntries(COMPANY_DEPARTMENT_META.map((dept) => [dept.id, dept.name])) as Record<
    CompanyDepartmentId,
    string
  >

function normalize(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

function haystackOf(department: CompanyOpsDepartment, capability: CompanyOpsCapability): string {
  return [
    department.id,
    department.name,
    department.codename,
    department.lead,
    department.summary,
    department.execution.note,
    ...department.execution.packs,
    ...department.execution.tools,
    capability.sectionId,
    capability.sectionTitle,
    capability.name,
    capability.summary,
    capability.href,
    ...capability.pages.flatMap((page) => [page.name, page.href]),
  ]
    .join(' ')
    .toLowerCase()
}

function departmentMatches(department: CompanyOpsDepartment, filter: string): boolean {
  const wanted = normalize(filter)
  if (!wanted) return true
  return (
    normalize(department.id) === wanted ||
    normalize(department.name).includes(wanted) ||
    normalize(department.codename).includes(wanted) ||
    normalize(department.lead).includes(wanted)
  )
}

/**
 * 检索部门能力；不区分大小写，多个关键词按「都出现」匹配，匹配面包含页面名与入口路径。
 */
export function searchCompanyOpsCatalog(
  catalog: CompanyOpsCatalog,
  input: CompanyOpsCatalogSearchInput = {},
): CompanyOpsCatalogSearchResult {
  const limit = Math.min(100, Math.max(1, Math.trunc(input.limit ?? 20)))
  const offset = Math.max(0, Math.trunc(input.offset ?? 0))
  const tokens = normalize(input.query).split(/\s+/).filter(Boolean)
  const departmentFilter = normalize(input.department)
  const items: CompanyOpsCapability[] = []
  for (const department of catalog.departments) {
    if (departmentFilter && !departmentMatches(department, departmentFilter)) continue
    for (const section of department.sections) {
      for (const capability of section.capabilities) {
        if (tokens.length > 0) {
          const haystack = haystackOf(department, capability)
          if (!tokens.every((token) => haystack.includes(token))) continue
        }
        items.push(capability)
      }
    }
  }
  return {
    total: items.length,
    limit,
    offset,
    items: items.slice(offset, offset + limit),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
