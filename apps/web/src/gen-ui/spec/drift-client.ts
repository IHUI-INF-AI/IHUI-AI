// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
/** 按表名读取 gen_table 结构；管理台与 AI 页共用，避免两处拼 URL */
import { apiOrThrow } from '@/lib/api'
import type { GenTablePayload } from '@/gen-ui/generator/from-gen-table'

export async function fetchGenTableByName(tableName: string): Promise<GenTablePayload> {
  return apiOrThrow<GenTablePayload>(
    `/api/gen-table/tables/by-name/${encodeURIComponent(tableName)}`,
  )
}
