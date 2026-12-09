// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 公司十大部门的唯一元数据源（2026-12-09 李总定稿）。
 *
 * Web 公司大厅、小程序公司页、RN 承载页的部门名称与摘要都从这里取，
 * 避免三端各写一份、改名时漏改一端。summary 用于部门详情/大厅，
 * cardSummary 用于手机窄卡片，只缩短展示、不改变语义。
 */
export type CompanyDepartmentId =
  | 'gm'
  | 'edu'
  | 'content'
  | 'marketing'
  | 'sales'
  | 'finance'
  | 'hr'
  | 'tech'
  | 'ops'
  | 'cs'

export interface CompanyDepartmentMeta {
  readonly id: CompanyDepartmentId
  readonly name: string
  readonly summary: string
  readonly cardSummary: string
}

export const COMPANY_DEPARTMENT_META = [
  {
    id: 'gm',
    name: '总经办',
    summary: '看经营、定方向、管制度。所有部门的最终结果都汇总到这里。',
    cardSummary: '看经营、定方向、管制度。',
  },
  {
    id: 'edu',
    name: '教育部',
    summary: '课程、直播、考试、教务与家校沟通，一条教学链路跑通。',
    cardSummary: '课程、直播、考试、教务与家校。',
  },
  {
    id: 'content',
    name: '内容部',
    summary: '从选题、创作、发布到社区运营，内容资产统一归口。',
    cardSummary: '选题、创作、发布与社区运营。',
  },
  {
    id: 'marketing',
    name: '市场部',
    summary: '增长、品牌、市场洞察与销售线索，一条线拉新到转化。',
    cardSummary: '增长、品牌、市场洞察与线索。',
  },
  {
    id: 'sales',
    name: '销售部',
    summary: '订单、会员、权益、佣金与智能外呼，成交结果统一看。',
    cardSummary: '订单、会员、权益、佣金与成交。',
  },
  {
    id: 'finance',
    name: '财务部',
    summary: '账套、收支、发票、订阅与申报，钱的事一处闭环。',
    cardSummary: '账套、收支、发票、订阅与申报。',
  },
  {
    id: 'hr',
    name: '人事行政部',
    summary: '员工自助、人事全周期、组织协作与行政服务。',
    cardSummary: '员工自助、人事全周期与行政。',
  },
  {
    id: 'tech',
    name: '技术研发部',
    summary: '开发者平台、AI 工程、知识检索与运维设备，全部技术资产归口。',
    cardSummary: '开发平台、AI 工程、知识检索与运维。',
  },
  {
    id: 'ops',
    name: '平台运营部',
    summary: '经营看板、内容审核、社区活动、系统发布与 API 运维。',
    cardSummary: '经营看板、内容审核、社区与发布。',
  },
  {
    id: 'cs',
    name: '客服与合规部',
    summary: '工单、售后、退款、安全风控与数据合规。',
    cardSummary: '工单、售后、退款、风控与合规。',
  },
] as const satisfies readonly CompanyDepartmentMeta[]

export const COMPANY_DEPARTMENT_META_BY_ID = Object.fromEntries(
  COMPANY_DEPARTMENT_META.map((department) => [department.id, department]),
) as Record<CompanyDepartmentId, (typeof COMPANY_DEPARTMENT_META)[number]>
