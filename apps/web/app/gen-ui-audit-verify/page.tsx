import type { Metadata } from 'next'
import { VerifyClient } from './verify-client'

export const metadata: Metadata = {
  title: '生成式 UI 审计导出包 · 公开验签',
  description: '无需登录，上传生成式 UI 审计导出包，使用 Ed25519 公钥独立验证哈希与签名。',
}

export default function GenUiAuditVerifyPage() {
  return <VerifyClient />
}
