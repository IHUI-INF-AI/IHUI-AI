// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

/**
 * 统一办公新建模板单一真相源（2026-12-28 立）。
 *
 * 服务端按 id 生成真实 Office Open XML 模板，前端新建弹窗按同一份清单展示模板；
 * 不新增数据库表与路由，模板随 /workspace/projects/:id/files/blank 的 template 参数提交。
 */

export type OfficeTemplateKind = 'docx' | 'xlsx' | 'pptx'

export interface OfficeTemplateDefinition {
  readonly id: string
  readonly kind: OfficeTemplateKind
  readonly labelKey: string
  readonly descriptionKey: string
  readonly defaultNameKey: string
}

export const OFFICE_TEMPLATES = [
  {
    id: 'weekly-report',
    kind: 'docx',
    labelKey: 'templateWeeklyReport',
    descriptionKey: 'templateWeeklyReportDesc',
    defaultNameKey: 'templateWeeklyReportName',
  },
  {
    id: 'meeting-minutes',
    kind: 'docx',
    labelKey: 'templateMeetingMinutes',
    descriptionKey: 'templateMeetingMinutesDesc',
    defaultNameKey: 'templateMeetingMinutesName',
  },
  {
    id: 'project-plan',
    kind: 'docx',
    labelKey: 'templateProjectPlan',
    descriptionKey: 'templateProjectPlanDesc',
    defaultNameKey: 'templateProjectPlanName',
  },
  {
    id: 'budget',
    kind: 'xlsx',
    labelKey: 'templateBudget',
    descriptionKey: 'templateBudgetDesc',
    defaultNameKey: 'templateBudgetName',
  },
  {
    id: 'project-tracker',
    kind: 'xlsx',
    labelKey: 'templateProjectTracker',
    descriptionKey: 'templateProjectTrackerDesc',
    defaultNameKey: 'templateProjectTrackerName',
  },
  {
    id: 'pitch-deck',
    kind: 'pptx',
    labelKey: 'templatePitchDeck',
    descriptionKey: 'templatePitchDeckDesc',
    defaultNameKey: 'templatePitchDeckName',
  },
  {
    id: 'quarterly-report',
    kind: 'pptx',
    labelKey: 'templateQuarterlyReport',
    descriptionKey: 'templateQuarterlyReportDesc',
    defaultNameKey: 'templateQuarterlyReportName',
  },
] as const satisfies readonly OfficeTemplateDefinition[]

export type OfficeTemplateId = (typeof OFFICE_TEMPLATES)[number]['id']

export function officeTemplatesForKind(kind: OfficeTemplateKind): readonly OfficeTemplateDefinition[] {
  return OFFICE_TEMPLATES.filter((template) => template.kind === kind)
}

export function officeTemplateById(id: string): OfficeTemplateDefinition | undefined {
  return OFFICE_TEMPLATES.find((template) => template.id === id)
}

export function isOfficeTemplateForKind(
  kind: string,
  template: string,
): template is OfficeTemplateId {
  return OFFICE_TEMPLATES.some((item) => item.kind === kind && item.id === template)
}