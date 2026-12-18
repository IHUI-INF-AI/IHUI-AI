// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 申报准备指南(2026-12-17 立)。
 *
 * 解决「用户不知道该准备什么」:每个税种配一份提前备料清单 + 建议提前几天开始准备
 * (月报 5 天 / 季报 10 天 / 年报 20 天,企业所得税年度汇算 30 天)。
 * 纯规则,不碰数据库,看板与提醒共用同一份口径。
 */

import type { FilingCycle } from './tax-period.js'
import type { TaxType } from './tax-service.js'

const TAX_TYPE_NAMES: Record<TaxType, string> = {
  VAT: '增值税',
  CIT: '企业所得税',
  IIT: '个人所得税',
  SURTAX: '附加税费',
  STAMP: '印花税',
  CONSUMPTION: '消费税',
  PROPERTY: '房产税',
  LAND_USE: '城镇土地使用税',
  VEHICLE_VESSEL: '车船税',
  CULTURE: '文化事业建设费',
  OTHER: '其他 / 非税收入',
}

export function taxTypeLabel(taxType: string): string {
  return (TAX_TYPE_NAMES as Record<string, string>)[taxType] ?? taxType
}

const MATERIALS: Record<TaxType, string[]> = {
  VAT: [
    '销项：本期开票数据汇总（专用发票、普通发票）',
    '进项：已勾选/认证的进项发票清单',
    '未开票收入与视同销售明细',
    '银行流水回单（用收款核对收入）',
    '上期增值税申报表（核对留抵税额）',
  ],
  CIT: [
    '利润表 / 科目余额表（本年累计数）',
    '成本费用发票与凭证（暂估费用要注明）',
    '工资表及社保缴纳明细',
    '固定资产折旧表',
    '上期企业所得税申报表',
  ],
  IIT: [
    '员工工资表（含本月入职/离职名单）',
    '专项附加扣除信息更新',
    '社保、公积金缴纳明细',
  ],
  SURTAX: [
    '无需单独备料：以同期增值税、消费税税额为计税依据自动计算',
    '确认同期增值税申报数据已定稿即可',
  ],
  STAMP: [
    '合同台账：购销、借款、租赁、运输等应税凭证',
    '实收资本 / 资本公积变动（营业账簿）',
    '产权转移书据（如有）',
  ],
  CONSUMPTION: [
    '应税消费品销售明细（数量、销售额）',
    '已缴消费税完税凭证',
    '自产自用、受托加工情况说明（如有）',
  ],
  PROPERTY: ['房产原值或租金收入资料', '房产税完税凭证（如有）'],
  LAND_USE: ['土地面积、等级与坐落信息', '土地使用权证或租赁合同'],
  VEHICLE_VESSEL: ['车辆/船舶登记信息与排量', '交强险保单（车船税代收）'],
  CULTURE: ['广告服务收入明细（含差额扣除项）'],
  OTHER: ['经办事项对应资料（如残保金：上年在职职工人数、工资总额、残疾人就业人数）'],
}

/** 从任务期间反推周期:YYYY → 年,YYYY-Qn → 季,其余按月度。 */
export function cycleOfPeriod(period: string): FilingCycle {
  if (/^\d{4}$/.test(period)) return 'annual'
  if (/^\d{4}-Q[1-4]$/.test(period)) return 'quarterly'
  return 'monthly'
}

/** 建议提前几天开始备料。 */
export function prepareLeadDays(taxType: TaxType, cycle: FilingCycle): number {
  if (cycle === 'annual') return taxType === 'CIT' ? 30 : 20
  if (cycle === 'quarterly') return 10
  return 5
}

export interface PrepGuide {
  taxType: TaxType
  taxName: string
  materials: string[]
  prepareLeadDays: number
}

export function prepGuideFor(taxType: TaxType, cycle: FilingCycle): PrepGuide {
  return {
    taxType,
    taxName: taxTypeLabel(taxType),
    materials: MATERIALS[taxType] ?? MATERIALS.OTHER,
    prepareLeadDays: prepareLeadDays(taxType, cycle),
  }
}

/** 截止日前推 N 天(UTC 计算,避免时区漂移):返回建议开始准备日 YYYY-MM-DD。 */
export function prepareStartDate(dueDate: string, leadDays: number): string {
  const t = Date.parse(`${dueDate.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(t)) return dueDate.slice(0, 10)
  return new Date(t - leadDays * 86_400_000).toISOString().slice(0, 10)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
