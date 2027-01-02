// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 智能体协作团队(agent-teams)领域模型(2026-12-08 立)。
 *
 * 为什么单独抽这一层:这个域的数据形状与两条判据(未读归属、派单失败)此前
 * 在 web 的 `apps/web/src/lib/agent-team.ts` 与组件里各写一份,RN 侧还没有实现;
 * 一旦移动端补界面就必然抄出第二份,以后口径改动要改两处。这里把类型与纯判据
 * 一次定死,两端(以及小程序)只许从本模块取,禁止端内重定义。
 *
 * 本文件必须保持平台无关:不 import react / react-native / 任何端内模块。
 */

export type AgentTeamStatus = 'active' | 'dissolved'
export type AgentTeamMemberKind = 'agent' | 'human'
export type AgentTeamRole = 'lead' | 'member'
export type AgentTeamInboxKind = 'message' | 'handoff' | 'system'

export interface AgentTeam {
  id: string
  ownerId: string
  name: string
  status: AgentTeamStatus
  createdAt: string
  dissolvedAt: string | null
}

export interface AgentTeamMember {
  id: string
  teamId: string
  memberKind: AgentTeamMemberKind
  memberId: string
  role: AgentTeamRole
  joinedAt: string
  leftAt: string | null
}

export interface AgentTeamView {
  team: AgentTeam
  members: AgentTeamMember[]
}

export interface AgentTeamListRow {
  team: AgentTeam
  memberCount: number
}

/** 团队树视图：本团队 + 直接子团队（与 apps/api 的 TeamTreeView 同形）。 */
export interface AgentTeamTreeView {
  team: AgentTeam
  memberCount: number
  childCount: number
  children: Array<{ team: AgentTeam; memberCount: number }>
}

/** 全树广播结果：total = 去重后的收件人数；inserted + duplicated = total。 */
export interface AgentTeamTreeBroadcastResult {
  rootTeamId: string
  teamCount: number
  total: number
  inserted: number
  duplicated: number
}

/** 收件箱条目:文本消息、产物转交(handoff)、系统消息三种都落在这张表。 */
export interface AgentTeamInboxEntry {
  id: string
  teamId: string
  fromMemberKind: AgentTeamMemberKind
  fromMemberId: string
  toMemberKind: AgentTeamMemberKind
  toMemberId: string
  kind: AgentTeamInboxKind
  payload: Record<string, unknown>
  readAt: string | null
  createdAt: string
}

/** 当前观看者的身份。收件方向与未读归属都按它判,不看登录人以外的东西。 */
interface AgentTeamViewer {
  memberKind: AgentTeamMemberKind
  memberId: string
}

/** 一条条目在时间线里的朝向。 */
type AgentTeamInboxDirection = 'out' | 'in' | 'system'

interface ClassifiedInboxEntry {
  direction: AgentTeamInboxDirection
  /** 派单失败的系统回执(服务端写 kind='system' + payload.dispatchFailed=true)。 */
  failed: boolean
  /** 正文;handoff 没有 text 时退回产物路径摘要。 */
  text: string
  /** 只对「投给本观看者且未读」为真 —— 投给智能体的条目不该在人的界面亮红点。 */
  unread: boolean
}

/** 派单失败标记的唯一判据:服务端在 payload 里写布尔真值,容错接受 'true'。 */
export function isDispatchFailed(payload: Record<string, unknown> | null | undefined): boolean {
  if (!payload) return false
  const raw = payload.dispatchFailed
  return raw === true || raw === 'true'
}

/** 条目正文。文本消息在 payload.text;handoff 退回 artifactPath。 */
export function inboxEntryText(entry: AgentTeamInboxEntry): string {
  const text = entry.payload.text
  if (typeof text === 'string' && text.trim()) return text
  const artifact = entry.payload.artifactPath
  if (typeof artifact === 'string' && artifact.trim()) return artifact
  return ''
}

/**
 * 未读归属:必须同时满足三件事 —— 未读、投给人、投给「我」这个人。
 *
 * 2026-12-08 的真实 bug:此前只判 `readAt === null`,于是投给智能体的那条
 * 永远亮红点、批量已读也永远清不掉(它本来就不属于人的收件箱)。
 */
export function isOwnUnread(entry: AgentTeamInboxEntry, viewer: AgentTeamViewer): boolean {
  return (
    entry.readAt === null &&
    entry.toMemberKind === viewer.memberKind &&
    entry.toMemberId === viewer.memberId
  )
}

/** 本人未读数 —— 与 isOwnUnread 同一判据,禁止在渲染层另写一份条件。 */
export function countOwnUnread(entries: AgentTeamInboxEntry[], viewer: AgentTeamViewer): number {
  let total = 0
  for (const entry of entries) {
    if (isOwnUnread(entry, viewer)) total += 1
  }
  return total
}

/** 一条条目的完整呈现分类(方向 / 失败 / 正文 / 未读)。 */
export function classifyInboxEntry(
  entry: AgentTeamInboxEntry,
  viewer: AgentTeamViewer,
): ClassifiedInboxEntry {
  const direction: AgentTeamInboxDirection =
    entry.kind === 'system'
      ? 'system'
      : entry.fromMemberKind === viewer.memberKind && entry.fromMemberId === viewer.memberId
        ? 'out'
        : 'in'
  return {
    direction,
    failed: isDispatchFailed(entry.payload),
    text: inboxEntryText(entry),
    unread: isOwnUnread(entry, viewer),
  }
}

/**
 * 时间线排序:按 createdAt 升序;同刻按 id 字典序稳定收口,
 * 保证两端(服务端返回顺序可能不同)看到同一条时间线。
 */
export function sortInboxTimeline(entries: AgentTeamInboxEntry[]): AgentTeamInboxEntry[] {
  return [...entries].sort((a, b) => {
    const at = Date.parse(a.createdAt)
    const bt = Date.parse(b.createdAt)
    if (Number.isFinite(at) && Number.isFinite(bt) && at !== bt) return at - bt
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  })
}

/**
 * 派单幂等键:同一条重试不应发第二条。调用方一次点击生成一次,重试沿用同一个值。
 * 时间戳 + 随机段,不依赖 crypto(小程序与 RN 两侧都拿得到)。
 */
export function makeIdempotencyKey(prefix = 'team'): string {
  const rand = Math.random().toString(36).slice(2, 10)
  return `${prefix}-${Date.now().toString(36)}-${rand}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠