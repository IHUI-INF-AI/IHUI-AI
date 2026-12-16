// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 管理后台审批 / 处置动作配置（原生）。
 *
 * 单一真相源：Web 路由键 → 处置类型 → 读列表端点 / 行字段 / 审批中心入口。
 * 详情面板与列表复用同一份配置，避免页面、审批中心、深链三处各写一张映射表。
 */

export type LegacyAdminActionKind = 'demand-audit' | 'demand-square' | 'refund'

export type AdminActionKind =
  | LegacyAdminActionKind
  | 'agents-examine'
  | 'withdrawal'
  | 'realname-audit'
  | 'member-unaudited'
  | 'teacher-review'
  | 'invoice-applications'
  | 'course-audit'
  | 'hr-approval'
  | 'shop-withdrawals'
  | 'menu-permission'
  | 'gen-apps-reports'
  | 'circles-dynamics'
  | 'skill-market-refunds'
  | 'hr-attendance-leave'
  | 'hr-attendance-punch-fix'
  | 'hr-expense'

export type ActionRow = Record<string, unknown>

export const LEGACY_ACTION_KINDS: readonly LegacyAdminActionKind[] = [
  'demand-audit',
  'demand-square',
  'refund',
]

export function isLegacyActionKind(kind: AdminActionKind): kind is LegacyAdminActionKind {
  return kind === 'demand-audit' || kind === 'demand-square' || kind === 'refund'
}

/** 处置类型 → 面板标题 */
export const ACTION_TITLES: Record<AdminActionKind, string> = {
  'demand-audit': '需求审核详情',
  'agents-examine': '智能体审核详情',
  'demand-square': '需求广场详情',
  refund: '退款详情',
  withdrawal: '提现审核详情',
  'realname-audit': '实名审核详情',
  'member-unaudited': '会员审核详情',
  'teacher-review': '教师审核详情',
  'invoice-applications': '发票申请详情',
  'course-audit': '课程审核详情',
  'hr-approval': '请假审批详情',
  'shop-withdrawals': '提现管理详情',
  'menu-permission': '菜单权限审核详情',
  'gen-apps-reports': '广场举报详情',
  'circles-dynamics': '圈子动态详情',
  'skill-market-refunds': '技能市场退款详情',
  'hr-attendance-leave': '请假单审批',
  'hr-attendance-punch-fix': '补卡审批',
  'hr-expense': '报销审批',
}

/** Web 路由键（已去掉 admin/ 前缀）→ 处置类型 */
const PAGE_KIND_MAP: Record<string, AdminActionKind> = {
  'demand-audit': 'demand-audit',
  'demand-audit/[id]': 'demand-audit',
  'agents/examine': 'agents-examine',
  'demand-square': 'demand-square',
  'demand-square/[id]': 'demand-square',
  refund: 'refund',
  'refund/[id]': 'refund',
  withdrawal: 'withdrawal',
  'realname-audit': 'realname-audit',
  'member/unaudited': 'member-unaudited',
  'edu/teacher/review': 'teacher-review',
  'invoices/applications': 'invoice-applications',
  'edu/course/audit': 'course-audit',
  'hr-approval': 'hr-approval',
  'shop/withdrawals': 'shop-withdrawals',
  'distribution/withdrawals': 'shop-withdrawals',
  'menu-permission': 'menu-permission',
  'gen-apps/reports': 'gen-apps-reports',
  'circles/dynamics': 'circles-dynamics',
  'skill-market': 'skill-market-refunds',
}

export function actionKindOfPage(pageKey: string): AdminActionKind | null {
  return PAGE_KIND_MAP[pageKey] ?? null
}

/** 处置类型 → 待办列表端点（与 Web 列表页同一端点；待审队列尽量带 status 过滤） */
export function actionListEndpointByKind(kind: AdminActionKind, userId?: string): string {
  switch (kind) {
    case 'demand-audit':
    case 'agents-examine':
      return '/api/admin/examine?page=1&pageSize=30'
    case 'demand-square':
      return '/api/admin/demand-square?page=1&pageSize=30'
    case 'refund':
      return '/api/refunds?page=1&pageSize=30'
    case 'withdrawal':
      return '/api/admin/finance/withdrawal?page=1&pageSize=30&status=pending'
    case 'realname-audit':
      return '/api/auth/realname/list?page=1&pageSize=30&status=pending'
    case 'member-unaudited':
      return '/api/admin/users?page=1&pageSize=30&status=pending'
    case 'teacher-review':
      return '/api/admin/users?page=1&pageSize=30&role=teacher&status=pending'
    case 'invoice-applications':
      // 与 Web 默认「全部状态」一致：通过后还要能回来看并推进开票中 / 已开票
      return '/api/admin/invoices/applications?page=1&pageSize=30'
    case 'course-audit':
      return '/api/admin/course-audit?page=1&pageSize=30'
    case 'hr-approval':
      return `/api/hr-approval/instances?approverId=${encodeURIComponent(userId ?? '')}&limit=50`
    case 'shop-withdrawals':
      // 与 Web 默认全部状态一致：审批通过后还要能找回「已通过待打款」登记回单号 / 失败
      return '/api/admin/shop/withdrawals?page=1&pageSize=30'
    case 'menu-permission':
      return '/api/admin/sys-menu/list?page=1&pageSize=30'
    case 'gen-apps-reports':
      return '/api/admin/gen-apps/reports?status=pending&page=1&pageSize=30'
    case 'circles-dynamics':
      return '/api/admin/circles/posts?page=1&pageSize=30&status=pending'
    case 'skill-market-refunds':
      return '/api/admin/skills-market/refund-requests?page=1&pageSize=30&status=pending'
    case 'hr-attendance-leave':
      return '/api/hr-attendance/leave'
    case 'hr-attendance-punch-fix':
      return '/api/hr-daily/punch-fix?limit=100&status=pending'
    case 'hr-expense':
      return '/api/hr-expense?status=submitted'
  }
}

export function actionListEndpointOf(pageKey: string, userId?: string): string | null {
  const kind = actionKindOfPage(pageKey)
  return kind ? actionListEndpointByKind(kind, userId) : null
}

/** 从深链/路由参数取单条 id：只认 3 条原生单条详情路由（其余列表页没有 [id] 承载） */
export function actionDetailFromPath(
  pageKey: string,
  rawPath: string | null | undefined,
): { kind: LegacyAdminActionKind; id: string } | null {
  const kind = actionKindOfPage(pageKey)
  if (!kind || !isLegacyActionKind(kind) || !rawPath) return null
  const clean = rawPath
    .trim()
    .replace(/^\/+/, '')
    .replace(/^admin\//, '')
    .replace(/\/+$/, '')
  const prefix = `${kind}/`
  if (!clean.startsWith(prefix)) return null
  const rest = clean.slice(prefix.length)
  if (!rest || rest.includes('/') || rest === '[id]') return null
  try {
    return { kind, id: decodeURIComponent(rest) }
  } catch {
    return { kind, id: rest }
  }
}

function text(row: ActionRow, keys: readonly string[]): string {
  for (const key of keys) {
    const value = row[key]
    if (value === null || value === undefined || value === '') continue
    return String(value)
  }
  return '—'
}

/** 行主键：实名审核的 id 字段叫 userUuid，其余一律取 id */
export function actionRowIdOf(kind: AdminActionKind, row: ActionRow): string {
  return kind === 'realname-audit'
    ? text(row, ['userUuid', 'id'])
    : text(row, ['id', 'uuid'])
}

/** 列表行主/副字段（按处置类型取，避免把不同接口的字段硬拼成一条长链） */
export function actionRowKeysOf(kind: AdminActionKind): {
  primary: readonly string[]
  secondary: readonly string[]
} {
  switch (kind) {
    case 'demand-audit':
      return { primary: ['agentName', 'startName', 'id'], secondary: ['status', 'examineTime', 'startTime'] }
    case 'agents-examine':
      return { primary: ['agentName', 'startName', 'id'], secondary: ['status', 'examineTime', 'startTime'] }
    case 'demand-square':
      return { primary: ['title', 'id'], secondary: ['status', 'type', 'createdAt'] }
    case 'refund':
      return { primary: ['orderNo', 'id'], secondary: ['status', 'refundAmount', 'createdAt'] }
    case 'withdrawal':
      return {
        primary: ['userName', 'userId', 'id'],
        secondary: ['status', 'amount', 'channel', 'createdAt'],
      }
    case 'realname-audit':
      return {
        primary: ['realName', 'phone', 'userUuid'],
        secondary: ['authStatus', 'authSource', 'createdAt'],
      }
    case 'member-unaudited':
      return {
        primary: ['nickname', 'phone', 'email', 'id'],
        secondary: ['status', 'level', 'createdAt'],
      }
    case 'teacher-review':
      return {
        primary: ['nickname', 'phone', 'id'],
        secondary: ['status', 'title', 'appliedAt'],
      }
    case 'invoice-applications':
      return {
        primary: ['invoiceType', 'email', 'orderId', 'id'],
        secondary: ['status', 'amount', 'createdAt'],
      }
    case 'course-audit':
      return {
        primary: ['operate', 'type', 'id'],
        secondary: ['status', 'sourceId', 'createdAt'],
      }
    case 'hr-approval':
      return {
        primary: ['leaveRequestId', 'id'],
        secondary: ['status', 'currentStep', 'dueAt'],
      }
    case 'shop-withdrawals':
      return {
        primary: ['userName', 'user', 'id'],
        secondary: ['status', 'amount', 'channel', 'createdAt'],
      }
    case 'menu-permission':
      return { primary: ['name', 'code', 'id'], secondary: ['status', 'type', 'path'] }
    case 'gen-apps-reports':
      return {
        primary: ['appName', 'shortCode', 'id'],
        secondary: ['status', 'reason', 'createdAt'],
      }
    case 'circles-dynamics':
      return {
        primary: ['content', 'id'],
        secondary: ['status', 'createdAt', 'likeCount'],
      }
    case 'skill-market-refunds':
      return {
        primary: ['skillName', 'buyerNickname', 'id'],
        secondary: ['status', 'priceCents', 'createdAt'],
      }
    case 'hr-attendance-leave':
      return {
        primary: ['employeeId', 'reason', 'id'],
        secondary: ['status', 'startDate', 'endDate'],
      }
    case 'hr-attendance-punch-fix':
      return {
        primary: ['employeeId', 'reason', 'id'],
        secondary: ['status', 'date', 'punchType'],
      }
    case 'hr-expense':
      return {
        primary: ['title', 'employeeId', 'id'],
        secondary: ['status', 'amount', 'category'],
      }
  }
}

/** 后端列表信封解析：数组 / {rows} / {list} / {items} */
export function asActionRows(value: unknown): ActionRow[] {
  if (Array.isArray(value)) return value as ActionRow[]
  const box = value as { rows?: ActionRow[]; list?: ActionRow[]; items?: ActionRow[] } | null
  return box?.rows ?? box?.list ?? box?.items ?? []
}

/** 审批中心入口（pageKey 有值 → 跳到对应后台页复用通用列表；无 → 审批中心内嵌队列） */
export interface ApprovalHubEntry {
  kind: AdminActionKind
  label: string
  description: string
  pageKey?: string
}

export const APPROVAL_HUB: readonly ApprovalHubEntry[] = [
  {
    kind: 'demand-audit',
    label: '需求审核',
    description: '审核需求提交记录，待审核可点开通过或驳回',
    pageKey: 'demand-audit',
  },
  {
    kind: 'agents-examine',
    label: '智能体审核',
    description: '审核智能体上架 / 变更记录',
    pageKey: 'agents/examine',
  },
  {
    kind: 'demand-square',
    label: '需求广场',
    description: '审核广场需求，通过、下架、删除两步确认',
    pageKey: 'demand-square',
  },
  {
    kind: 'refund',
    label: '退款审核',
    description: '审核退款申请并填写审核意见',
    pageKey: 'refund',
  },
  {
    kind: 'withdrawal',
    label: '提现审核',
    description: '审核财务提现申请，通过或驳回并留备注',
    pageKey: 'withdrawal',
  },
  {
    kind: 'realname-audit',
    label: '实名审核',
    description: '审核用户实名认证记录，可附拒绝原因',
    pageKey: 'realname-audit',
  },
  {
    kind: 'member-unaudited',
    label: '会员未审核',
    description: '审核待通过的会员注册申请',
    pageKey: 'member/unaudited',
  },
  {
    kind: 'teacher-review',
    label: '教师审核',
    description: '审核教师入驻申请资料',
    pageKey: 'edu/teacher/review',
  },
  {
    kind: 'invoice-applications',
    label: '发票申请',
    description: '审核发票申请，并推进开票中 / 已开票状态',
    pageKey: 'invoices/applications',
  },
  {
    kind: 'course-audit',
    label: '课程审核',
    description: '审核课程 / 视频变更，通过或退回整改',
    pageKey: 'edu/course/audit',
  },
  {
    kind: 'hr-approval',
    label: '请假审批',
    description: '当前审批链指向我的请假待办，通过或驳回',
    pageKey: 'hr-approval',
  },
  {
    kind: 'shop-withdrawals',
    label: '商城 / 分销提现',
    description: '审批商城与分销提现；待打款可登记回单号或打款失败',
    pageKey: 'shop/withdrawals',
  },
  {
    kind: 'menu-permission',
    label: '菜单权限审核',
    description: '审核后台菜单 / 按钮权限变更',
    pageKey: 'menu-permission',
  },
  {
    kind: 'gen-apps-reports',
    label: '广场举报',
    description: '处置应用广场举报：强制下架或驳回举报',
    pageKey: 'gen-apps/reports',
  },
  {
    kind: 'circles-dynamics',
    label: '圈子动态',
    description: '审核圈子动态，通过发布或驳回',
    pageKey: 'circles/dynamics',
  },
  {
    kind: 'skill-market-refunds',
    label: '技能市场退款',
    description: '审核技能退款申请，可填写处理备注',
    pageKey: 'skill-market',
  },
  {
    kind: 'hr-attendance-leave',
    label: '考勤请假单',
    description: '人事考勤里的请假单直接通过或驳回',
  },
  {
    kind: 'hr-attendance-punch-fix',
    label: '补卡审批',
    description: '审批补卡申请，通过后回写考勤记录',
  },
  {
    kind: 'hr-expense',
    label: '报销审批',
    description: '审批员工报销单，填写审批意见',
  },
]