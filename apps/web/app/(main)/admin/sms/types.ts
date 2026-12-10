// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

export interface SmsTemplate {
  id: string
  code: string
  channel: string
  title: string
  content: string
  status: number
  createdAt: string
  updatedAt: string
}

export interface SmsListData {
  list: SmsTemplate[]
  total: number
  page: number
  pageSize: number
}

export interface SmsForm {
  code: string
  title: string
  content: string
  status: string
}
