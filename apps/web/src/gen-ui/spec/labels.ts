// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

const OPTION_LABELS: Record<string, string> = {
  true: '是',
  false: '否',
  yes: '是',
  no: '否',
  active: '启用',
  inactive: '停用',
  enabled: '已启用',
  disabled: '已禁用',
  draft: '草稿',
  published: '已发布',
  archived: '已归档',
  pending: '待处理',
  approved: '已通过',
  rejected: '已驳回',
  paid: '已支付',
  unpaid: '未支付',
  success: '成功',
  failed: '失败',
}

/** 枚举值在前端展示时的统一中文映射；未知值原样返回。 */
export function localizeOptionLabel(value: string, fallback?: string): string {
  const key = value.trim().toLowerCase()
  return OPTION_LABELS[key] ?? fallback ?? value
}
