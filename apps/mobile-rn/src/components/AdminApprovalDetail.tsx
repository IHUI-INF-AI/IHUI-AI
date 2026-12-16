// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 管理后台审批 / 处置详情面板（原生）。
 *
 * 覆盖审批类与关键处置类后台页：提现审核、实名审核、会员/教师审核、发票申请、
 * 课程审核、请假审批、商城/分销提现、菜单权限、广场举报、圈子动态、技能市场退款、
 * 考勤请假单、补卡审批、报销审批。
 * 请求方法 / 路径 / 请求体与 Web 对应页面逐项同源，列表点一行即可在手机端批完。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { getTokens } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { formatMoney } from '@ihui/shared/utils'
import { Button, Input } from '@ihui/ui-native'
import {
  ACTION_TITLES,
  actionListEndpointByKind,
  actionRowIdOf,
  asActionRows,
  type ActionRow,
  type AdminActionKind,
  type LegacyAdminActionKind,
} from './admin-approval-config'

type ApprovalKind = Exclude<AdminActionKind, LegacyAdminActionKind>

export interface AdminApprovalDetailProps {
  kind: ApprovalKind
  id: string
  initialRow?: ActionRow | null
  /** 当前登录用户 id（请假审批决定接口必须带 approverId） */
  userId?: string
  colorScheme: 'light' | 'dark'
  onBack: () => void
  onChanged?: () => void
}

const STATUS_LABELS: Record<string, string> = {
  pending: '待审核',
  approved: '已通过',
  rejected: '已驳回',
  published: '已发布',
  draft: '草稿',
  offline: '已下架',
  featured: '精选',
  processing: '处理中',
  completed: '已完成',
  paid: '已打款',
  failed: '失败',
  invoicing: '开票中',
  invoiced: '已开票',
  canceled: '已取消',
  submitted: '已提交',
  resolved: '已处置',
  escalated: '已超时升级',
  deleted: '已删除',
  rectified: '已退回整改',
}

function str(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—'
  return String(v)
}

function fmtDate(v: unknown): string {
  if (!v) return '—'
  const n = typeof v === 'number' ? v : Number.NaN
  const d = Number.isFinite(n) ? new Date(n) : new Date(String(v))
  if (Number.isNaN(d.getTime())) return String(v)
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

function fmtYuan(v: unknown): string {
  const n = Number(v)
  return Number.isFinite(n) ? `¥${formatMoney(n)}` : '—'
}

function maskIdCard(v: unknown): string {
  const s = String(v ?? '')
  if (!s) return '—'
  if (s.length <= 10) return s
  return `${s.slice(0, 6)}********${s.slice(-4)}`
}

function statusLabelOf(kind: ApprovalKind, value: unknown): string {
  const s = String(value ?? '')
  if (kind === 'realname-audit') {
    if (s === 'pending') return '审核中'
    if (s === 'approved') return '已通过'
    if (s === 'rejected') return '已驳回'
  }
  if (kind === 'course-audit') {
    if (s === '0') return '待审核'
    if (s === '1') return '已退回整改'
    if (s === '3') return '已通过'
  }
  if (kind === 'shop-withdrawals') {
    if (s === 'approved') return '待打款'
    if (s === 'completed') return '已打款'
    if (s === 'failed') return '打款失败'
  }
  if (kind === 'hr-expense') {
    if (s === 'submitted') return '待审批'
    if (s === 'approved') return '已通过'
    if (s === 'rejected') return '已驳回'
    if (s === 'paid') return '已付款'
    if (s === 'voided') return '已作废'
  }
  return STATUS_LABELS[s] ?? (s || '—')
}

function detailFieldsOf(kind: ApprovalKind, row: ActionRow): Array<{ label: string; value: string }> {
  const status = statusLabelOf(kind, kind === 'realname-audit' ? row.authStatus : row.status)
  switch (kind) {
    case 'agents-examine':
      return [
        { label: '智能体名称', value: str(row.agentName ?? row.name) },
        { label: '状态', value: status },
        { label: '提交人', value: str(row.startName) },
        { label: '提交时间', value: fmtDate(row.startTime) },
        { label: '审核时间', value: fmtDate(row.examineTime) },
        { label: '需求描述', value: str(row.desc) },
        { label: '审批意见', value: str(row.opinion) },
      ]
    case 'withdrawal':
      return [
        { label: '申请人', value: str(row.userName ?? row.userId) },
        { label: '提现金额', value: fmtYuan(row.amount) },
        { label: '提现渠道', value: str(row.channel) },
        { label: '状态', value: status },
        { label: '审核备注', value: str(row.remark) },
        { label: '申请时间', value: fmtDate(row.createdAt) },
      ]
    case 'realname-audit':
      return [
        { label: '真实姓名', value: str(row.realName) },
        { label: '手机号', value: str(row.phone) },
        { label: '身份证号', value: maskIdCard(row.idCard ?? row.idNumber ?? row.idNo) },
        { label: '状态', value: status },
        { label: '核验方式', value: str(row.authSource) },
        { label: '拒绝原因', value: str(row.rejectReason) },
        { label: '提交时间', value: fmtDate(row.createdAt ?? row.submittedAt) },
      ]
    case 'member-unaudited': {
      const levels = ['普通', '白银', '黄金', '钻石']
      const lv = Number(row.level)
      return [
        { label: '昵称', value: str(row.nickname) },
        { label: '手机号', value: str(row.phone) },
        { label: '邮箱', value: str(row.email) },
        { label: '申请等级', value: Number.isFinite(lv) ? (levels[lv] ?? `等级 ${lv}`) : str(row.level) },
        { label: '状态', value: status },
        { label: '申请时间', value: fmtDate(row.createdAt) },
      ]
    }
    case 'teacher-review':
      return [
        { label: '申请人', value: str(row.nickname) },
        { label: '手机号', value: str(row.phone) },
        { label: '头衔', value: str(row.title) },
        { label: '简介', value: str(row.intro) },
        { label: '状态', value: status },
        { label: '审核备注', value: str(row.reviewNote) },
        { label: '申请时间', value: fmtDate(row.appliedAt ?? row.createdAt) },
      ]
    case 'invoice-applications':
      return [
        { label: '发票类型', value: str(row.invoiceType) },
        { label: '开票金额', value: fmtYuan(row.amount) },
        { label: '接收邮箱', value: str(row.email) },
        { label: '状态', value: status },
        { label: '关联订单', value: str(row.orderId) },
        { label: '用户 ID', value: str(row.userId) },
        { label: '备注', value: str(row.remark) },
        { label: '申请时间', value: fmtDate(row.createdAt) },
      ]
    case 'course-audit': {
      const ops: Record<string, string> = {
        '0': '创建课程',
        '1': '更新课程',
        '2': '删除课程',
        '3': '发布',
        '4': '下架',
        '5': '归档',
        '6': '恢复',
      }
      const types: Record<string, string> = { '0': '课程', '1': '视频' }
      return [
        { label: '操作类型', value: ops[String(row.operate)] ?? str(row.operate) },
        { label: '对象类型', value: types[String(row.type)] ?? str(row.type) },
        { label: '状态', value: status },
        { label: '原对象 ID', value: str(row.sourceId) },
        { label: '临时对象 ID', value: str(row.targetId) },
        { label: '提交人', value: str(row.creatorName ?? row.userName ?? row.userId) },
        { label: '备注', value: str(row.remark) },
        { label: '提交时间', value: fmtDate(row.createdAt) },
      ]
    }
    case 'hr-approval': {
      const chain = Array.isArray(row.chainSnapshot) ? row.chainSnapshot.length : 0
      const step = Number(row.currentStep)
      return [
        { label: '请假单 ID', value: str(row.leaveRequestId) },
        {
          label: '当前节点',
          value: Number.isFinite(step) ? `${step + 1}${chain ? ` / ${chain}` : ''}` : '—',
        },
        { label: '状态', value: status },
        { label: '截止时间', value: fmtDate(row.dueAt) },
        { label: '创建时间', value: fmtDate(row.createdAt) },
      ]
    }
    case 'shop-withdrawals':
      return [
        { label: '用户', value: str(row.userName ?? row.user) },
        { label: '提现金额', value: fmtYuan(row.amount) },
        { label: '渠道', value: str(row.channel) },
        { label: '收款账户', value: str(row.account) },
        { label: '状态', value: status },
        { label: '出款单号', value: str(row.outBillNo) },
        { label: '回单号', value: str(row.paymentNo) },
        { label: '备注 / 失败原因', value: str(row.notes ?? row.failureReason ?? row.failureKind) },
        { label: '申请时间', value: fmtDate(row.createdAt) },
      ]
    case 'menu-permission':
      return [
        { label: '名称', value: str(row.name) },
        { label: '权限编码', value: str(row.code) },
        { label: '路径', value: str(row.path) },
        { label: '类型', value: str(row.type) },
        { label: '状态', value: status },
      ]
    case 'gen-apps-reports': {
      const result = (row.result ?? null) as { action?: string; note?: string | null } | null
      return [
        { label: '被举报应用', value: str(row.appName) },
        { label: '应用短码', value: str(row.shortCode) },
        { label: '举报原因', value: str(row.reason) },
        { label: '举报人', value: str(row.reporterName) },
        { label: '状态', value: status },
        {
          label: '处理结果',
          value: result
            ? `${result.action === 'takedown' ? '已强制下架' : '已驳回举报'}${result.note ? ` · ${result.note}` : ''}`
            : '—',
        },
        { label: '提交时间', value: fmtDate(row.createdAt) },
      ]
    }
    case 'circles-dynamics': {
      const author = row.author as { nickname?: string } | null | undefined
      const circle = row.circle as { name?: string } | null | undefined
      return [
        { label: '动态内容', value: str(row.content) },
        { label: '作者', value: str(author?.nickname ?? row.userId) },
        { label: '所属圈子', value: str(circle?.name) },
        { label: '状态', value: status },
        { label: '点赞 / 评论', value: `${str(row.likeCount)} / ${str(row.commentCount)}` },
        { label: '发布时间', value: fmtDate(row.createdAt) },
      ]
    }
    case 'skill-market-refunds':
      return [
        { label: '技能名称', value: str(row.skillName) },
        { label: '买家', value: str(row.buyerNickname ?? row.buyerUserId) },
        { label: '卖家', value: str(row.sellerNickname ?? row.sellerUserId) },
        { label: '订单金额', value: fmtYuan(Number(row.priceCents ?? 0) / 100) },
        { label: '申请原因', value: str(row.reason) },
        { label: '状态', value: status },
        { label: '审核备注', value: str(row.reviewNote) },
        { label: '申请时间', value: fmtDate(row.createdAt) },
      ]
    case 'hr-attendance-leave':
      return [
        { label: '员工工号 / ID', value: str(row.employeeId) },
        { label: '开始日期', value: str(row.startDate) },
        { label: '结束日期', value: str(row.endDate) },
        { label: '请假事由', value: str(row.reason) },
        { label: '状态', value: status },
      ]
    case 'hr-attendance-punch-fix':
      return [
        { label: '员工工号 / ID', value: str(row.employeeId) },
        { label: '补卡日期', value: str(row.date) },
        { label: '打卡类型', value: row.punchType === 'check_in' ? '上班卡' : '下班卡' },
        { label: '补卡时刻', value: fmtDate(row.punchTime) },
        { label: '补卡原因', value: str(row.reason) },
        { label: '状态', value: status },
        { label: '审批备注', value: str(row.approveRemark) },
      ]
    case 'hr-expense':
      return [
        { label: '报销标题', value: str(row.title) },
        { label: '申请人', value: str(row.employeeId) },
        { label: '报销类别', value: str(row.category) },
        { label: '金额（元）', value: str(row.amount) },
        { label: '状态', value: status },
        { label: '审批意见', value: str(row.comment) },
        { label: '提交时间', value: fmtDate(row.createdAt) },
      ]
  }
}

interface OpResult {
  ok: boolean
  error?: string
  patch?: ActionRow
}

interface OpSpec {
  key: string
  label: string
  variant?: 'outline' | 'destructive'
  confirm?: boolean
  validate?: () => string | null
  run: () => Promise<OpResult>
}

async function apiSend(
  method: 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<OpResult> {
  const res = await fetchApi<Record<string, unknown>>(path, {
    method,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  if (!res.success) return { ok: false, error: res.error || '操作失败' }
  return { ok: true }
}

const apiPut = (path: string, body?: unknown) => apiSend('PUT', path, body)
const apiPost = (path: string, body?: unknown) => apiSend('POST', path, body)

function fieldStyleOf(op: OpSpec): 'default' | 'outline' | 'destructive' {
  return op.variant ?? 'default'
}

export function AdminApprovalDetail({
  kind,
  id,
  initialRow = null,
  userId,
  colorScheme,
  onBack,
  onChanged,
}: AdminApprovalDetailProps) {
  const tk = useMemo(() => getTokens(colorScheme), [colorScheme])
  const [row, setRow] = useState<ActionRow | null>(initialRow)
  const [loading, setLoading] = useState(!initialRow)
  const [loadError, setLoadError] = useState('')
  const [reason, setReason] = useState('')
  const [extra, setExtra] = useState('')
  const [busy, setBusy] = useState('')
  const [confirming, setConfirming] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionOk, setActionOk] = useState('')

  const load = useCallback(
    async (seed: ActionRow | null) => {
      setLoadError('')
      if (seed) {
        setRow(seed)
        setLoading(false)
        return
      }
      if (kind === 'hr-approval' && !userId) {
        setRow(null)
        setLoading(false)
        setLoadError('请先登录后再查看请假审批待办')
        return
      }
      setLoading(true)
      try {
        const res = await fetchApi<unknown>(actionListEndpointByKind(kind, userId))
        if (!res.success) throw new Error(res.error || '加载失败')
        const found = asActionRows(res.data).find((r) => actionRowIdOf(kind, r) === id) ?? null
        if (!found) throw new Error('未找到该记录（可能已被他人处理或链接已失效）')
        setRow(found)
      } catch (e) {
        setRow(null)
        setLoadError(e instanceof Error ? e.message : '加载失败')
      } finally {
        setLoading(false)
      }
    },
    [id, kind, userId],
  )

  useEffect(() => {
    setReason('')
    setExtra('')
    setActionError('')
    setActionOk('')
    setConfirming('')
    void load(initialRow)
  }, [initialRow, load])

  const card = { backgroundColor: tk.surface.card, borderColor: tk.stroke.default, borderWidth: 1 }
  const inputStyle = [
    styles.input,
    {
      backgroundColor: tk.surface.inputBg,
      borderColor: tk.stroke.field,
      borderWidth: 1,
      color: tk.text.primary,
    },
  ]

  const encId = encodeURIComponent(id)
  const cleanReason = reason.trim()
  const cleanExtra = extra.trim()
  const status = row ? String(row.status ?? '') : ''
  const authStatus = row ? String(row.authStatus ?? '') : ''

  const operationsFor = (r: ActionRow): OpSpec[] => {
    const ops: OpSpec[] = []
    switch (kind) {
      case 'agents-examine':
        if (status === 'pending') {
          ops.push({
            key: 'pass',
            label: '通过',
            run: () => apiPut(`/api/admin/examine/${encId}/pass`),
          })
          ops.push({
            key: 'reject',
            label: '驳回',
            variant: 'destructive',
            validate: () => (cleanReason ? null : '驳回必须填写原因'),
            run: () =>
              apiPut(`/api/admin/examine/${encId}/reject`, { reason: cleanReason }),
          })
        }
        break
      case 'withdrawal':
        if (status === 'pending') {
          ops.push({
            key: 'approve',
            label: '通过',
            run: () =>
              apiPut(`/api/admin/finance/withdrawal/${encId}/audit`, {
                status: 'approved',
                ...(cleanReason ? { remark: cleanReason } : {}),
              }),
          })
          ops.push({
            key: 'reject',
            label: '驳回',
            variant: 'destructive',
            run: () =>
              apiPut(`/api/admin/finance/withdrawal/${encId}/audit`, {
                status: 'rejected',
                ...(cleanReason ? { remark: cleanReason } : {}),
              }),
          })
        }
        break
      case 'realname-audit':
        if (authStatus === 'pending') {
          ops.push({
            key: 'approve',
            label: '通过',
            run: () =>
              apiPut(`/api/auth/realname/${encodeURIComponent(String(r.userUuid ?? id))}/audit`, {
                action: 'approve',
              }),
          })
          ops.push({
            key: 'reject',
            label: '拒绝',
            variant: 'destructive',
            run: () =>
              apiPut(`/api/auth/realname/${encodeURIComponent(String(r.userUuid ?? id))}/audit`, {
                action: 'reject',
                ...(cleanReason ? { rejectReason: cleanReason } : {}),
              }),
          })
        }
        break
      case 'member-unaudited':
        if (!r._acted && status !== 'approved' && status !== 'rejected') {
          ops.push({
            key: 'approve',
            label: '通过',
            run: () => apiPost(`/api/admin/users/${encId}/audit`, { action: 'approve' }),
          })
          ops.push({
            key: 'reject',
            label: '拒绝',
            variant: 'destructive',
            run: () => apiPost(`/api/admin/users/${encId}/audit`, { action: 'reject' }),
          })
        }
        break
      case 'teacher-review':
        if (!r._acted && status !== 'approved' && status !== 'rejected') {
          ops.push({
            key: 'approve',
            label: '通过',
            run: () => apiPost(`/api/admin/users/${encId}/review`, { approved: true }),
          })
          ops.push({
            key: 'reject',
            label: '驳回',
            variant: 'destructive',
            run: () => apiPost(`/api/admin/users/${encId}/review`, { approved: false }),
          })
        }
        break
      case 'invoice-applications':
        if (status === 'pending') {
          ops.push({
            key: 'approve',
            label: '通过',
            run: () =>
              apiPut(`/api/admin/invoices/applications/${encId}/status`, {
                status: 'approved',
              }),
          })
          ops.push({
            key: 'reject',
            label: '驳回',
            variant: 'destructive',
            run: () =>
              apiPut(`/api/admin/invoices/applications/${encId}/status`, {
                status: 'rejected',
              }),
          })
        } else if (status === 'approved') {
          ops.push({
            key: 'invoicing',
            label: '标记开票中',
            variant: 'outline',
            run: () =>
              apiPut(`/api/admin/invoices/applications/${encId}/status`, {
                status: 'invoicing',
              }),
          })
        } else if (status === 'invoicing') {
          ops.push({
            key: 'invoiced',
            label: '标记已开票',
            run: () =>
              apiPut(`/api/admin/invoices/applications/${encId}/status`, {
                status: 'invoiced',
              }),
          })
        }
        break
      case 'course-audit':
        if (status !== '3' && status !== 'deleted') {
          ops.push({
            key: 'approve',
            label: '通过',
            run: () =>
              apiPut(`/api/admin/course-audit/${encId}`, {
                status: 3,
                remark: cleanReason,
              }),
          })
          ops.push({
            key: 'rectify',
            label: '退回整改',
            variant: 'destructive',
            validate: () => (cleanReason ? null : '退回整改必须填写审核备注'),
            run: () =>
              apiPut(`/api/admin/course-audit/${encId}`, {
                status: 1,
                remark: cleanReason,
              }),
          })
        }
        break
      case 'hr-approval':
        if (status === 'pending' || status === 'escalated') {
          const decide = (action: 'approved' | 'rejected') => {
            if (!userId) return Promise.resolve<OpResult>({ ok: false, error: '请先登录后再审批' })
            return apiPut(`/api/hr-approval/leave/${encId}/decide`, {
              instanceId: id,
              approverId: userId,
              action,
              ...(cleanReason ? { remark: cleanReason } : {}),
            })
          }
          ops.push({ key: 'approve', label: '通过', run: () => decide('approved') })
          ops.push({
            key: 'reject',
            label: '驳回',
            variant: 'destructive',
            validate: () => (cleanReason ? null : '驳回请假审批需填写审批意见'),
            run: () => decide('rejected'),
          })
        }
        break
      case 'shop-withdrawals':
        if (status === 'pending') {
          ops.push({
            key: 'approve',
            label: '通过',
            confirm: true,
            run: () =>
              apiPost(`/api/admin/shop/withdrawals/${encId}/approve`, {}),
          })
          ops.push({
            key: 'reject',
            label: '驳回',
            variant: 'destructive',
            run: () =>
              apiPost(`/api/admin/shop/withdrawals/${encId}/reject`, {
                ...(cleanReason ? { notes: cleanReason } : {}),
              }),
          })
        } else if (status === 'approved') {
          ops.push({
            key: 'complete',
            label: '完成打款',
            confirm: true,
            validate: () => {
              if (cleanExtra.length < 4 || cleanExtra.length > 64)
                return '回单号需为 4-64 位'
              return null
            },
            run: () =>
              apiPost(`/api/admin/shop/withdrawals/${encId}/complete`, {
                paymentNo: cleanExtra,
              }),
          })
          ops.push({
            key: 'fail',
            label: '登记失败',
            variant: 'destructive',
            confirm: true,
            validate: () => {
              if (cleanReason.length < 4 || cleanReason.length > 200)
                return '失败原因需为 4-200 字'
              return null
            },
            run: () =>
              apiPost(`/api/admin/shop/withdrawals/${encId}/fail`, {
                reason: cleanReason,
                ...(cleanExtra ? { returnReference: cleanExtra } : {}),
              }),
          })
        }
        break
      case 'menu-permission':
        if (status === 'pending') {
          ops.push({
            key: 'publish',
            label: '通过',
            run: () =>
              apiPut(`/api/admin/sys-menu/${encId}/audit`, { status: 'published' }),
          })
          ops.push({
            key: 'reject',
            label: '拒绝',
            variant: 'destructive',
            run: () =>
              apiPut(`/api/admin/sys-menu/${encId}/audit`, { status: 'rejected' }),
          })
        }
        break
      case 'gen-apps-reports':
        if (status === 'pending') {
          ops.push({
            key: 'takedown',
            label: '强制下架',
            variant: 'destructive',
            confirm: true,
            run: () =>
              apiPost(`/api/admin/gen-apps/reports/${encId}/resolve`, {
                action: 'takedown',
                ...(cleanReason ? { note: cleanReason } : {}),
              }),
          })
          ops.push({
            key: 'dismiss',
            label: '驳回举报',
            variant: 'outline',
            run: () =>
              apiPost(`/api/admin/gen-apps/reports/${encId}/resolve`, {
                action: 'dismiss',
                ...(cleanReason ? { note: cleanReason } : {}),
              }),
          })
        }
        break
      case 'circles-dynamics':
        if (status === 'pending') {
          ops.push({
            key: 'publish',
            label: '通过发布',
            run: () =>
              apiPut(`/api/admin/circles/posts/${encId}/audit`, { status: 'published' }),
          })
          ops.push({
            key: 'reject',
            label: '驳回',
            variant: 'destructive',
            run: () =>
              apiPut(`/api/admin/circles/posts/${encId}/audit`, { status: 'rejected' }),
          })
        }
        break
      case 'skill-market-refunds':
        if (status === 'pending') {
          const review = (action: 'approve' | 'reject') =>
            action === 'approve'
              ? apiPost(`/api/admin/skills-market/refund-requests/${encId}/approve`, {
                  ...(cleanReason ? { note: cleanReason } : {}),
                })
              : apiPost(`/api/admin/skills-market/refund-requests/${encId}/reject`, {
                  ...(cleanReason ? { note: cleanReason } : {}),
                })
          ops.push({
            key: 'approve',
            label: '通过退款',
            confirm: true,
            run: () => review('approve'),
          })
          ops.push({
            key: 'reject',
            label: '拒绝申请',
            variant: 'destructive',
            run: () => review('reject'),
          })
        }
        break
      case 'hr-attendance-leave':
        if (status === 'pending') {
          ops.push({
            key: 'approve',
            label: '通过',
            run: () =>
              apiPut(`/api/hr-attendance/leave/${encId}/approve`, { decision: 'approved' }),
          })
          ops.push({
            key: 'reject',
            label: '驳回',
            variant: 'destructive',
            run: () =>
              apiPut(`/api/hr-attendance/leave/${encId}/approve`, { decision: 'rejected' }),
          })
        }
        break
      case 'hr-attendance-punch-fix':
        if (status === 'pending') {
          ops.push({
            key: 'approve',
            label: '通过',
            run: () =>
              apiPut(`/api/hr-daily/punch-fix/${encId}/approve`, {
                approve: true,
                ...(cleanReason ? { approveRemark: cleanReason } : {}),
              }),
          })
          ops.push({
            key: 'reject',
            label: '驳回',
            variant: 'destructive',
            validate: () => (cleanReason ? null : '驳回补卡申请需填写原因'),
            run: () =>
              apiPut(`/api/hr-daily/punch-fix/${encId}/approve`, {
                approve: false,
                approveRemark: cleanReason,
              }),
          })
        }
        break
      case 'hr-expense':
        if (status === 'submitted') {
          const decide = (action: 'approve' | 'reject') =>
            apiPost(`/api/hr-expense/${encId}/decide`, {
              action,
              ...(cleanReason ? { comment: cleanReason } : {}),
            })
          ops.push({ key: 'approve', label: '通过', run: () => decide('approve') })
          ops.push({
            key: 'reject',
            label: '驳回',
            variant: 'destructive',
            run: () => decide('reject'),
          })
        }
        break
    }
    return ops
  }

  const patchAfter = (opKey: string): ActionRow => {
    switch (kind) {
      case 'agents-examine':
        return { status: opKey === 'reject' ? 'rejected' : 'approved' }
      case 'withdrawal':
        return { status: opKey === 'reject' ? 'rejected' : 'approved' }
      case 'realname-audit':
        return { authStatus: opKey === 'reject' ? 'rejected' : 'approved' }
      case 'member-unaudited':
      case 'teacher-review':
        return { _acted: opKey, status: opKey === 'reject' ? 'rejected' : 'approved' }
      case 'invoice-applications':
        if (opKey === 'approve') return { status: 'approved' }
        if (opKey === 'reject') return { status: 'rejected' }
        if (opKey === 'invoicing') return { status: 'invoicing' }
        return { status: 'invoiced' }
      case 'course-audit':
        return { status: opKey === 'approve' ? 3 : 1 }
      case 'hr-approval':
      case 'hr-attendance-leave':
        return { status: opKey === 'reject' ? 'rejected' : 'approved' }
      case 'shop-withdrawals':
        if (opKey === 'approve') return { status: 'approved' }
        if (opKey === 'reject') return { status: 'rejected' }
        if (opKey === 'complete') return { status: 'completed', paymentNo: cleanExtra }
        return { status: 'failed', failureReason: cleanReason }
      case 'menu-permission':
      case 'circles-dynamics':
        return { status: opKey === 'reject' ? 'rejected' : 'published' }
      case 'gen-apps-reports':
        return { status: 'resolved', _acted: opKey }
      case 'skill-market-refunds':
        return { status: opKey === 'reject' ? 'rejected' : 'approved' }
      case 'hr-attendance-punch-fix':
        return {
          status: opKey === 'reject' ? 'rejected' : 'approved',
          approveRemark: opKey === 'reject' ? cleanReason : cleanReason || null,
        }
      case 'hr-expense':
        return { status: opKey === 'reject' ? 'rejected' : 'approved' }
    }
  }

  const runAction = async (op: OpSpec) => {
    const invalid = op.validate?.() ?? null
    if (invalid) {
      setActionError(invalid)
      return
    }
    if (op.confirm && confirming !== op.key) {
      setConfirming(op.key)
      setActionError('')
      return
    }
    setConfirming('')
    setBusy(op.key)
    setActionError('')
    setActionOk('')
    try {
      const result = await op.run()
      if (!result.ok) {
        setActionError(result.error || '操作失败')
        return
      }
      setRow((prev) => (prev ? { ...prev, ...patchAfter(op.key) } : prev))
      setActionOk('已处理')
      setReason('')
      setExtra('')
      onChanged?.()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : '操作失败')
    } finally {
      setBusy('')
    }
  }

  const ops = row ? operationsFor(row) : []
  const fields = row ? detailFieldsOf(kind, row) : []

  const reasonHint: Partial<Record<ApprovalKind, string>> = {
    'agents-examine': '驳回原因（驳回必填）',
    withdrawal: '审核备注（可选）',
    'realname-audit': '拒绝原因（可选）',
    'course-audit': '审核备注（通过可选，退回整改必填）',
    'hr-approval': '审批意见（驳回必填）',
    'shop-withdrawals': '备注 / 失败原因（驳回可选；登记失败需 4-200 字）',
    'gen-apps-reports': '处理备注（可选）',
    'skill-market-refunds': '审核备注（可选）',
    'hr-attendance-punch-fix': '审批备注（驳回必填）',
    'hr-expense': '审批意见（可选）',
  }
  const reasonLabel = reasonHint[kind]

  const extraLabel =
    kind === 'shop-withdrawals'
      ? status === 'approved'
        ? '打款回单号（4-64 位，完成打款必填）'
        : status === 'pending'
          ? ''
          : '退回凭证号（可选，4-64 位）'
      : ''

  const fieldRow = (label: string, value: string) => (
    <View key={label} style={styles.field}>
      <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>{label}</Text>
      <Text
        style={{
          color: tk.text.primary,
          fontSize: rnType.bodySm.size,
          lineHeight: rnType.bodySm.lineHeight,
        }}
      >
        {value}
      </Text>
    </View>
  )

  return (
    <View style={[styles.card, card]}>
      <View style={styles.head}>
        <View style={styles.flex1}>
          <Text
            style={{
              color: tk.text.primary,
              fontSize: rnType.body.size,
              fontWeight: FONT_WEIGHTS.semibold,
            }}
          >
            {ACTION_TITLES[kind]}
          </Text>
        </View>
        <Button variant="outline" size="sm" onPress={onBack}>
          返回列表
        </Button>
      </View>

      {loading ? (
        <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>加载中…</Text>
      ) : loadError ? (
        <View style={styles.block}>
          <Text style={{ color: tk.danger.deepText, fontSize: rnType.bodySm.size }}>
            {loadError}
          </Text>
          <Button variant="outline" size="sm" onPress={() => void load(null)}>
            重试
          </Button>
        </View>
      ) : !row ? (
        <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>没有数据。</Text>
      ) : (
        <>
          {actionOk ? (
            <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
              ✓ 已处理，列表已刷新
            </Text>
          ) : null}
          {actionError ? (
            <Text style={{ color: tk.danger.deepText, fontSize: rnType.bodySm.size }}>
              {actionError}
            </Text>
          ) : null}
          {fields.map((f) => fieldRow(f.label, f.value))}
          {ops.length > 0 && reasonLabel ? (
            <View style={styles.block}>
              <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>
                {reasonLabel}
              </Text>
              <Input
                plain
                multiline
                value={reason}
                onChangeText={(v: string) => {
                  setReason(v)
                  setConfirming('')
                }}
                placeholder="填写原因 / 备注，便于申请人知道怎么改"
                placeholderTextColor={tk.text.tertiary}
                maxLength={500}
                style={[...inputStyle, styles.textarea]}
              />
            </View>
          ) : null}
          {ops.length > 0 && extraLabel ? (
            <View style={styles.block}>
              <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>
                {extraLabel}
              </Text>
              <Input
                plain
                value={extra}
                onChangeText={(v: string) => {
                  setExtra(v)
                  setConfirming('')
                }}
                placeholder="填写凭证号 / 回单号"
                placeholderTextColor={tk.text.tertiary}
                maxLength={64}
                style={inputStyle}
              />
            </View>
          ) : null}
          {ops.length > 0 ? (
            <View style={styles.actions}>
              {ops.map((op) => (
                <View key={op.key} style={styles.flex1}>
                  <Button
                    variant={fieldStyleOf(op)}
                    size="sm"
                    loading={busy === op.key}
                    disabled={busy !== ''}
                    onPress={() => void runAction(op)}
                  >
                    {confirming === op.key ? `再次点击确认${op.label}` : op.label}
                  </Button>
                </View>
              ))}
            </View>
          ) : (
            <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
              当前状态无需审批 / 处置操作。
            </Text>
          )}
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: rnRadiusFor.card,
    gap: rnSpacing.xs,
    padding: rnSpacing.md,
  },
  head: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: rnSpacing.xs,
  },
  flex1: { flex: 1 },
  field: { gap: rnSpacing['2xs'] },
  block: { gap: rnSpacing.xs },
  actions: { flexDirection: 'row', gap: rnSpacing.xs },
  input: {
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  textarea: { minHeight: 72, textAlignVertical: 'top' },
})