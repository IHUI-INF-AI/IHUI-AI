// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 公司能力数据（部门 → 能力 → 页面）的唯一出口。
 *
 * Web 公司大厅/能力库/部门详情与 RN「我的公司」屏读同一份，
 * 图标由各端按 `iconName` 自行映射。
 */
export {
  COMPANY_PLAN_DEPARTMENTS,
  COMPANY_PLAN_REGISTERED_PAGES,
  COMPANY_PLAN_TOTAL_CAPABILITIES,
  COMPANY_PLAN_TOTAL_PAGES,
  COMPANY_PUBLIC_ASSETS,
  companyPlanCapabilityCount,
  companyPlanDepartment,
  companyPlanPageCount,
} from './departments'
export type {
  CompanyCapability,
  CompanyPageLink,
  CompanyPlanDepartment,
  CompanyPlanIconName,
  CompanySection,
} from './departments'
