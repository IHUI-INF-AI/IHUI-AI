// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { CrudSpec } from './schema'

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
  processing: '处理中',
  completed: '已完成',
  cancelled: '已取消',
  canceled: '已取消',
}

/** 常见列名 → 业务中文。只覆盖确定性映射，不懂的列名不硬翻。 */
const FIELD_LABELS: Record<string, string> = {
  id: '编号',
  name: '名称',
  title: '标题',
  status: '状态',
  score: '分数',
  enabled: '是否启用',
  disabled: '是否禁用',
  remark: '备注',
  note: '备注',
  notes: '备注',
  description: '描述',
  desc: '描述',
  content: '内容',
  type: '类型',
  category: '分类',
  tag: '标签',
  tags: '标签',
  email: '邮箱',
  phone: '手机号',
  mobile: '手机号',
  address: '地址',
  url: '链接',
  link: '链接',
  image: '图片',
  avatar: '头像',
  icon: '图标',
  price: '价格',
  amount: '金额',
  quantity: '数量',
  count: '数量',
  stock: '库存',
  sort: '排序',
  order: '排序',
  level: '级别',
  priority: '优先级',
  start_at: '开始时间',
  end_at: '结束时间',
  start_date: '开始日期',
  end_date: '结束日期',
  created_at: '创建时间',
  updated_at: '更新时间',
  deleted_at: '删除时间',
  created_by: '创建人',
  updated_by: '更新人',
  user_id: '用户',
  tenant_id: '租户',
  parent_id: '上级',
  password: '密码',
  username: '用户名',
  nickname: '昵称',
  gender: '性别',
  age: '年龄',
  birthday: '生日',
  department: '部门',
  position: '职位',
  company: '公司',
  industry: '行业',
  province: '省份',
  city: '城市',
  district: '区县',
  longitude: '经度',
  latitude: '纬度',
  remark_text: '备注',
  score_value: '分数',
  biz_status: '业务状态',
  is_enabled: '是否启用',
  is_deleted: '是否删除',
  is_default: '是否默认',
  published_version: '发布版本',
  publish_status: '发布状态',
}

const TABLE_LABELS: Record<string, string> = {
  e2e_gen_widget: '端到端测试组件',
  gen_widget: '测试组件',
  users: '用户',
  user: '用户',
  orders: '订单',
  order: '订单',
  products: '商品',
  product: '商品',
  customers: '客户',
  customer: '客户',
  articles: '文章',
  article: '文章',
  courses: '课程',
  course: '课程',
  students: '学生',
  student: '学生',
  teachers: '教师',
  teacher: '教师',
  signups: '报名记录',
  signup: '报名',
  activities: '活动',
  activity: '活动',
}

const HAS_CHINESE = /[\u4e00-\u9fff]/
const IDENTIFIER = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/i
const SENTENCE = /\s/

function normalize(value: string): string {
  return value.trim().toLowerCase()
}

function humanizeIdentifier(value: string): string {
  const words = value.split('_').filter(Boolean)
  if (words.length === 0) return value
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
}

/** 枚举值在前端展示时的统一中文映射；未知值原样返回。 */
export function localizeOptionLabel(value: string, fallback?: string): string {
  const key = normalize(value)
  // 布尔列的“公开/私有”等业务语义由 spec.valueLabels 明确给出，优先于通用的“是/否”。
  if (key === 'true' || key === 'false') {
    if (fallback && HAS_CHINESE.test(fallback)) return fallback
    return OPTION_LABELS[key] ?? fallback ?? value
  }
  return OPTION_LABELS[key] ?? fallback ?? value
}

/**
 * 列名/字段名转业务中文。
 * 已有中文标签优先保留；未知英文标识符退化为可读词，不把技术名直接暴露给用户。
 */
export function localizeFieldLabel(value: string, fallback?: string): string {
  const fallbackText = (fallback ?? '').trim()
  if (fallbackText && HAS_CHINESE.test(fallbackText)) return fallbackText
  const key = normalize(value)
  const mapped = FIELD_LABELS[key]
  if (mapped) return mapped
  const fallbackKey = normalize(fallbackText)
  const fallbackMapped = FIELD_LABELS[fallbackKey]
  if (fallbackMapped) return fallbackMapped
  if (fallbackText && !IDENTIFIER.test(fallbackText)) return fallbackText
  if (IDENTIFIER.test(value)) return humanizeIdentifier(value)
  return fallbackText || value
}

/** 可选文案：中文原样保留；明确英文句子不硬翻；技术表名映射成业务词。 */
export function localizeOptionalText(text?: string | null): string | undefined {
  const value = (text ?? '').trim()
  if (!value) return undefined
  if (HAS_CHINESE.test(value)) return value
  const key = normalize(value)
  if (TABLE_LABELS[key]) return TABLE_LABELS[key]
  if (SENTENCE.test(value)) return undefined
  if (IDENTIFIER.test(value)) {
    const cleaned = key.replace(/^(e2e_|gen_|tb_|tbl_)/, '')
    if (TABLE_LABELS[cleaned]) return TABLE_LABELS[cleaned]
    return humanizeIdentifier(cleaned)
  }
  return undefined
}

/** 页面/表标题转业务中文，优先使用中文 fallback。 */
export function localizeTitle(title?: string | null, fallback?: string | null): string {
  const fallbackText = (fallback ?? '').trim()
  if (fallbackText && HAS_CHINESE.test(fallbackText)) return fallbackText
  const localized = localizeOptionalText(title) ?? localizeOptionalText(fallbackText)
  if (localized) return localized
  const source = (title ?? fallbackText).trim()
  return source ? humanizeIdentifier(source) : '数据管理'
}

/** 把巡检/报错文本里的真实列名换成界面上的中文标签。 */
export function localizeFieldNamesInText(text: string, spec: CrudSpec): string {
  const labels = new Map<string, string>()
  for (const column of spec.columns ?? []) {
    const label = localizeFieldLabel(column.key, column.label?.fallback)
    labels.set(column.key, label)
  }
  for (const field of spec.form?.fields ?? []) {
    const label = localizeFieldLabel(field.key, field.label?.fallback)
    labels.set(field.key, label)
  }
  const keys = [...labels.keys()].filter(Boolean).sort((a, b) => b.length - a.length)
  if (keys.length === 0) return text
  const pattern = new RegExp(
    `(?<![A-Za-z0-9_])(${keys.map(escapeRegExp).join('|')})(?![A-Za-z0-9_])`,
    'g',
  )
  return text.replace(pattern, (matched) => labels.get(matched) ?? matched)
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** 每个字段给一句能照着填的说明，避免用户面对空白表单靠猜。 */
export function fieldHint(key: string, label: string, kind: string): string {
  const normalized = normalize(key)
  const kindText = normalize(kind)
  if (normalized === 'name' || normalized.endsWith('_name')) {
    return '填写一个能一眼认出的名称，例如：周报自动汇总。'
  }
  if (normalized === 'enabled' || (normalized.startsWith('is_') && kindText === 'boolean')) {
    return '开启后立即生效；关闭后该功能停止使用，历史数据仍会保留。'
  }
  if (normalized === 'status') return '从下拉选项中选择当前状态，保存后可在列表中筛选。'
  if (kindText === 'boolean') return '按实际情况选择“是”或“否”，默认关闭。'
  if (kindText === 'select' || kindText === 'radio') return `请选择${label}，选项来自预设范围。`
  if (kindText === 'date' || kindText === 'datetime') return `选择${label}，格式为年-月-日。`
  if (kindText === 'number' || kindText === 'integer') return `填写${label}的数字，不要带单位。`
  if (normalized.includes('remark') || normalized.includes('note') || normalized.includes('desc')) {
    return '补充说明可留空；写清楚背景，方便后续查看。'
  }
  return '按实际情况填写；不确定可先留空，之后仍可修改。'
}

/** 输入框占位提示：给出可照抄的例子或明确动作。 */
export function fieldPlaceholder(key: string, label: string, kind: string): string {
  const normalized = normalize(key)
  const kindText = normalize(kind)
  if (normalized === 'name' || normalized.endsWith('_name')) return '例如：周报自动汇总'
  if (kindText === 'select' || kindText === 'radio') return `请选择${label}`
  if (kindText === 'boolean') return '请选择'
  if (kindText === 'date') return '例如：2026-01-01'
  if (kindText === 'datetime') return '例如：2026-01-01 09:00'
  if (kindText === 'number' || kindText === 'integer') return `请输入${label}`
  if (normalized.includes('phone')) return '例如：13800000000'
  if (normalized.includes('email')) return '例如：name@example.com'
  return `请输入${label}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
