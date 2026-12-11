// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 采购页缓存键：列表、供应商下拉、统计共用，避免各组件写错字符串导致不刷新。 */
export const PROC_KEY = 'edu-canteen-procurement'
export const SUP_KEY = 'edu-canteen-supplier'
export const OPT_KEY = 'edu-canteen-supplier-options'

/** 台账与供应商列表统一分页大小。 */
export const PAGE_SIZE = 20

/** 采购单状态徽章：标签 key 与配色同源，页面和结果卡共用。 */
export const STATUS_META: Record<string, { labelKey: string; className: string }> = {
  draft: { labelKey: 'status.draft', className: 'bg-muted text-muted-foreground' },
  ai_extracted: {
    labelKey: 'status.aiExtracted',
    className: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  },
  ai_verified: {
    labelKey: 'status.aiVerified',
    className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  },
  ai_conflict: {
    labelKey: 'status.aiConflict',
    className: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  },
  confirmed: { labelKey: 'status.confirmed', className: 'bg-green-600 text-white' },
  voided: { labelKey: 'status.voided', className: 'bg-zinc-200 text-zinc-500 line-through' },
}

/** 台账状态筛选：'all' 为不过滤哨兵，其余与 STATUS_META 同键。 */
export const STATUS_OPTIONS: Array<{ value: string; labelKey: string }> = [
  { value: 'all', labelKey: 'statusFilter.all' },
  { value: 'ai_extracted', labelKey: 'status.aiExtracted' },
  { value: 'ai_verified', labelKey: 'status.aiVerified' },
  { value: 'ai_conflict', labelKey: 'status.aiConflict' },
  { value: 'confirmed', labelKey: 'status.confirmed' },
  { value: 'voided', labelKey: 'status.voided' },
]

/** AI 核对轮次类型 → 文案 key。 */
export const VERIFY_TYPE_KEYS: Record<string, string> = {
  extract: 'verifyType.extract',
  verify: 'verifyType.verify',
  arbitrate: 'verifyType.arbitrate',
}

/** 台账操作确认框标题 / 说明，按操作类型取词。 */
export const CONFIRM_TITLE_KEYS: Record<'confirm' | 'void' | 'delete', string> = {
  confirm: 'confirm.titleConfirm',
  void: 'confirm.titleVoid',
  delete: 'confirm.titleDelete',
}

export const CONFIRM_DESC_KEYS: Record<'void' | 'delete', string> = {
  void: 'confirm.descVoid',
  delete: 'confirm.descDelete',
}

export const SUPPLIER_CATEGORIES: Array<{ value: string; labelKey: string }> = [
  { value: '蔬菜', labelKey: 'supplierCategory.vegetable' },
  { value: '肉禽', labelKey: 'supplierCategory.meatPoultry' },
  { value: '水产', labelKey: 'supplierCategory.aquatic' },
  { value: '粮油', labelKey: 'supplierCategory.grainOil' },
  { value: '调味', labelKey: 'supplierCategory.seasoning' },
  { value: '冻品', labelKey: 'supplierCategory.frozen' },
  { value: '其他', labelKey: 'supplierCategory.other' },
]
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
