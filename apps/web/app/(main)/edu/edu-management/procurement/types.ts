// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export interface SupplierRow {
  id: string
  name: string
  category: string | null
  contactPerson: string | null
  phone: string | null
  address: string | null
  licenseInfo: string | null
  status: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export interface VerificationSummary {
  round: number
  type: string
  model: string | null
  at: string
  confidence: number | null
  ok: boolean
  differences: number
}

export interface ProcurementRow {
  id: string
  procurementDate: string
  supplierId: string | null
  supplierName: string | null
  receiptNo: string | null
  totalAmount: number | null
  itemCount: number
  /** 列表端点返回 '__stored__' 占位(省流量);详情端点返回完整 data URI。 */
  receiptImageUrl: string | null
  status: string
  aiRounds: number
  aiVerifications: VerificationSummary[]
  aiConfidence: number | null
  confirmedAt: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface ProcurementItem {
  id: string
  procurementId: string
  itemName: string
  category: string | null
  quantity: number | null
  unit: string | null
  unitPrice: number | null
  amount: number | null
  verifyStatus: string | null
  sortOrder: number
}

export interface ReceiptCheck {
  name: string
  passed: boolean
  detail: string
}

export interface ReceiptDifference {
  field: string
  previous: string
  current: string
  resolution: string | null
}

export interface VerificationFull {
  round: number
  type: string
  model: string | null
  at: string
  confidence: number | null
  ok: boolean
  receipt: {
    supplierName: string | null
    receiptDate: string | null
    receiptNo: string | null
    totalAmount: number | null
    items: Array<{
      name: string
      category: string | null
      quantity: number | null
      unit: string | null
      unitPrice: number | null
      amount: number | null
    }> | null
  } | null
  checks: ReceiptCheck[] | null
  differences: ReceiptDifference[] | null
  error: string | null
}

export interface SupplierOption {
  id: string
  name: string
  category: string | null
  phone: string | null
}

export interface StatsResp {
  scope: string
  dateRange: { startDate: string | null; endDate: string | null }
  summary: {
    totalAmount: number
    procurementCount: number
    itemCount: number
    avgAmount: number
  }
  byCategory: Array<{ category: string; amount: number; itemCount: number }>
  bySupplier: Array<{ supplierName: string; amount: number; procurementCount: number }>
  byMonth: Array<{ month: string; amount: number; procurementCount: number }>
}

export interface Paged<T> {
  list: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}
