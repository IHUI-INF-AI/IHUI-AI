// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { VipBenefitEntry, VipBenefitHeaderInfo, VipBenefitMatrixRow } from '../../types'

/** i18n 取词:key 缺失时用 fallback(与小程序 useTt 同签名) */
export type VipBenefitTt = (key: string, fallback: string) => string

type ValueSpec = { key?: string; fallback?: string; text?: string }

const MATRIX_COLUMNS: ReadonlyArray<{ key: string; fallback: string }> = [
  { key: 'vip.privilege.matrixBenefit', fallback: '' },
  { key: 'vip.privilege.levelNormal', fallback: '' },
  { key: 'vip.privilege.levelMonth', fallback: '' },
  { key: 'vip.privilege.levelQuarter', fallback: '' },
  { key: 'vip.privilege.levelYear', fallback: '' },
]

const MATRIX_ROWS: ReadonlyArray<{
  id: string
  labelKey: string
  labelFallback: string
  values: ReadonlyArray<ValueSpec>
}> = [
  {
    id: 'chats',
    labelKey: 'vip.privilege.matrixDailyChats',
    labelFallback: '',
    values: [{ text: '10' }, { text: '100' }, { text: '300' }, { text: '∞' }],
  },
  {
    id: 'model',
    labelKey: 'vip.privilege.matrixModelAccess',
    labelFallback: '',
    values: [
      { key: 'vip.privilege.matrixBasic', fallback: '' },
      { key: 'vip.privilege.matrixAdvanced', fallback: '' },
      { key: 'vip.privilege.matrixAdvanced', fallback: '' },
      { key: 'vip.privilege.matrixAll', fallback: '' },
    ],
  },
  {
    id: 'service',
    labelKey: 'vip.privilege.matrixExclusiveService',
    labelFallback: '',
    values: [{ text: '×' }, { text: '×' }, { text: '✓' }, { text: '✓' }],
  },
  {
    id: 'discount',
    labelKey: 'vip.privilege.matrixCourseDiscount',
    labelFallback: '',
    values: [
      { key: 'vip.privilege.matrixNone', fallback: '' },
      { text: '9' },
      { text: '8' },
      { text: '7' },
    ],
  },
  {
    id: 'agents',
    labelKey: 'vip.privilege.matrixAgentCount',
    labelFallback: '',
    values: [{ text: '3' }, { text: '10' }, { text: '30' }, { text: '∞' }],
  },
  {
    id: 'price',
    labelKey: 'vip.privilege.matrixPrice',
    labelFallback: '',
    values: [
      { key: 'vip.privilege.matrixFree', fallback: '' },
      { text: '¥30' },
      { text: '¥88' },
      { text: '¥299' },
    ],
  },
]

const TRADER_BENEFITS: ReadonlyArray<{ key: string; fallback: string }> = [
  { key: 'vip.privilege.traderBenefit1', fallback: '' },
  { key: 'vip.privilege.traderBenefit2', fallback: '' },
  { key: 'vip.privilege.traderBenefit3', fallback: '' },
  { key: 'vip.privilege.traderBenefit4', fallback: '' },
  { key: 'vip.privilege.traderBenefit5', fallback: '' },
]

const PRIVATE_BENEFITS: ReadonlyArray<{ key: string; fallback: string }> = [
  { key: 'vip.privilege.privateBenefit1', fallback: '' },
  { key: 'vip.privilege.privateBenefit2', fallback: '' },
  { key: 'vip.privilege.privateBenefit3', fallback: '' },
  { key: 'vip.privilege.privateBenefit4', fallback: '' },
  { key: 'vip.privilege.privateBenefit5', fallback: '' },
]

function resolveValue(value: ValueSpec, tt: VipBenefitTt): string {
  if (value.text !== undefined) return value.text
  return tt(value.key ?? '', value.fallback ?? '')
}

/** 等级对比矩阵(4 档 × 6 行) */
export function resolveVipBenefitMatrix(tt: VipBenefitTt): {
  columns: string[]
  rows: VipBenefitMatrixRow[]
} {
  return {
    columns: MATRIX_COLUMNS.map((column) => tt(column.key, column.fallback)),
    rows: MATRIX_ROWS.map((row) => ({
      id: row.id,
      label: tt(row.labelKey, row.labelFallback),
      values: row.values.map((value) => resolveValue(value, tt)),
    })),
  }
}

/** 3 个入口卡片(回调由壳页注入) */
export function resolveVipBenefitEntries(tt: VipBenefitTt): Omit<VipBenefitEntry, 'onPress'>[] {
  return [
    { id: 'level', label: tt('vip.privilege.levelIntro', '') },
    { id: 'trader', label: tt('vip.privilege.traderIntro', '') },
    { id: 'privateAdvisory', label: tt('vip.privilege.privateAdvisory', '') },
  ]
}

/** 头部等级信息:name 优先,其次按 level 映射,最后未开通 */
export function resolveVipBenefitHeader(
  info: { level?: number; name?: string; expireTime?: string } | null,
  tt: VipBenefitTt,
): VipBenefitHeaderInfo {
  const level = info?.level ?? 0
  const isOpened = level > 0
  const name = info?.name?.trim()
  const levelMap: Record<number, string> = {
    1: tt('vip.privilege.levelMonth', ''),
    2: tt('vip.privilege.levelQuarter', ''),
    3: tt('vip.privilege.levelYear', ''),
  }
  const levelName = isOpened
    ? name || levelMap[level] || tt('vip.privilege.levelNormal', '')
    : tt('vip.privilege.notOpened', '')
  return {
    levelName,
    isOpened,
    title: tt('vip.privilege.title', ''),
    expireText:
      isOpened && info?.expireTime
        ? `${tt('vip.privilege.expireTime', '')}：${info.expireTime}`
        : undefined,
    activateHint: tt('vip.privilege.openHint', ''),
  }
}

/** 弹层内容(不含回调);kind 与入口 id 一一对应 */
export function resolveVipBenefitPopup(
  kind: VipBenefitEntry['id'],
  tt: VipBenefitTt,
):
  | {
      kind: 'matrix'
      title: string
      primaryLabel: string
      columns: string[]
      rows: VipBenefitMatrixRow[]
      desc: string
      highlightColumn: number
    }
  | {
      kind: 'benefits'
      title: string
      primaryLabel: string
      intro: string
      items: string[]
    } {
  const primaryLabel = tt('vip.privilege.goOpen', '')
  if (kind === 'level') {
    const matrix = resolveVipBenefitMatrix(tt)
    return {
      kind: 'matrix',
      title: tt('vip.privilege.levelIntro', ''),
      primaryLabel,
      columns: matrix.columns,
      rows: matrix.rows,
      desc: tt('vip.privilege.matrixDesc', ''),
      highlightColumn: 3,
    }
  }
  if (kind === 'trader') {
    return {
      kind: 'benefits',
      title: tt('vip.privilege.traderIntro', ''),
      primaryLabel,
      intro: tt('vip.privilege.traderDesc', ''),
      items: TRADER_BENEFITS.map((item) => tt(item.key, item.fallback)),
    }
  }
  return {
    kind: 'benefits',
    title: tt('vip.privilege.privateAdvisory', ''),
    primaryLabel,
    intro: tt('vip.privilege.privateAdvisoryDesc', ''),
    items: PRIVATE_BENEFITS.map((item) => tt(item.key, item.fallback)),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
