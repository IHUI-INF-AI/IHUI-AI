// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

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
