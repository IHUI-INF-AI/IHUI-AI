// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管前端共用的人类可读规则。
 *
 * 内部标识（e2e-xxx、ui-delete-check-xxx、UUID）只用于机器和日志，
 * 不应直接出现在用户的任务、审批或智能体列表里。
 */

/** 自动化/验收专用定义名，不能进入用户列表。 */
export function isTestDefinition(name?: string | null): boolean {
  // 2026-12-07：__e2e_del_ / _e2e_del_ 这类下划线包裹的机器名曾漏网，列表里裸显。
  // 前导下划线不参与判据（机器名习惯用 _ 包裹），剥掉后仍按原前缀规则判。
  return Boolean(
    name &&
    /^(?:e2e|ui[-_]delete(?:[-_]?check)?|test[-_]definition)[-_]/i.test(
      name.trim().replace(/^_+/, ''),
    ),
  )
}

/** 名称里是否有中文；没有中文的内部 slug 不直接展示。 */
export function hasHan(value?: string | null): boolean {
  return Boolean(value && /[\u3400-\u9fff]/u.test(value))
}

/** 去掉 goal/名称里的 e2e 测试标识和裸 UUID，避免用户看到乱码。 */
export function stripInternalIds(value: string): string {
  return (
    value
      // 2026-12-07：__e2e_del_xxx 这类下划线包裹的机器名同样要洗掉，\b 对 _ 不成立，改看前导字符。
      .replace(
        /(?<![\w])(?:_+)?(?:e2e|ui[-_]delete(?:[-_]?check)?|test[-_]definition)[-_][\w-]*/gi,
        '测试任务',
      )
      .replace(/\b[0-9a-f]{8,}(?:-[0-9a-f]{4,}){1,4}\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim()
  )
}

/** 智能体展示名：优先中文展示名，其次中文原名的回退，不显示英文 slug。 */
export function readableAgentName(
  displayName?: string | null,
  fallback = '一个已停用或已删除的智能体',
): string {
  const display = String(displayName ?? '').trim()
  if (hasHan(display)) return display
  return fallback
}

/**
 * 运行状态 → 中文与色档的唯一真相源（2026-12-05 立）。
 *
 * 此前「我的任务」面板内部各存一份 LABELS/STYLES，状态条与对话任务坞再各抄一份，
 * 同一个「进行中」在不同卡片里会穿不同颜色。凡要展示运行状态，一律走这里。
 * 活跃集合不在这里另列：直接用共享契约 `ACTIVE_RUN_STATUSES`（queued/running/paused/blocked）。
 */
export const MASTER_STATUS_LABELS: Record<string, string> = {
  queued: '排队中',
  running: '进行中',
  paused: '已暂停',
  blocked: '等确认',
  succeeded: '已成功',
  failed: '没跑成',
  canceled: '已取消',
  timeout: '超时',
}

export const MASTER_STATUS_STYLES: Record<string, string> = {
  queued: 'bg-master-soft text-master-ink-muted',
  running: 'bg-master-gold-soft text-master-gold',
  paused: 'bg-master-soft text-master-ink-muted',
  blocked: 'bg-master-red-soft text-master-red',
  succeeded: 'bg-master-green-soft text-master-green',
  failed: 'bg-master-red-soft text-master-red',
  canceled: 'bg-master-soft text-master-ink-faint',
  timeout: 'bg-master-soft text-master-ink-muted',
}

/** 状态中文名；未知状态显式说「状态未知」，不猜。 */
export function masterStatusLabel(status?: string | null): string {
  return MASTER_STATUS_LABELS[status ?? ''] ?? '状态未知'
}

/** 状态色档；未登记的状态走中性档。 */
export function masterStatusStyle(status?: string | null): string {
  return MASTER_STATUS_STYLES[status ?? ''] ?? 'bg-master-soft text-master-ink-muted'
}

/**
 * 工具名 → 用户看得懂的过程话术（2026-12-05 立）。
 *
 * 此前流式阶段直接显示「正在调用 agent_ops…」这类内部工具名，对用户等于黑话；
 * 派活的 single dispatch 又是同步等待，一等等几分钟，界面上只有一行英文名。
 * 只翻译总管链路上真会出现的那几个；没登记的保留原名，不硬编。
 */
const MASTER_STAGE_LABELS: Record<string, string> = {
  agent_ops: '正在把这件事交给子智能体去做',
  agent_registry: '正在查智能体注册表',
  workspace_agents: '正在看智能体市场',
  subagent_roles: '正在管自定义角色',
  agent_teams: '正在管协作团队',
  master_memory: '正在翻我记住的东西',
  create_artifact: '正在把内容落成文件',
  tool_pack: '正在调工具做这件事',
}

/**
 * @param tools 流式 stage 事件里的工具名。
 *   派活（agent_ops）额外说明「可能要几分钟」：该路径是同步执行，
 *   子智能体跑多久，总管这一轮就等多久，不把等待伪装成瞬间完成。
 */
export function masterStageText(tools?: readonly string[] | null): string {
  const names = (tools ?? []).map((name) => String(name).trim()).filter(Boolean)
  if (names.length === 0) return '正在处理…'
  const labels = Array.from(
    new Set(names.map((name) => MASTER_STAGE_LABELS[name] ?? `正在调用 ${name}`)),
  )
  const slow = names.includes('agent_ops') ? '，可能要几分钟' : ''
  return `${labels.join('，')}${slow}…`
}

/**
 * 智能体角色 → 中文（2026-12-06 统一三份漂移的翻译）。
 *
 * 此前注册表控制台写「审查/调试」、编辑抽屉写「评审/排障」、派单实况写「研究员/编码员」，
 * 同一个 reviewer 在三处穿三件衣服。枚举真源是 @ihui/shared 的 AGENT_ROLE_VALUES，
 * 这里只负责中文，不新增值。
 */
export const MASTER_ROLE_LABELS: Record<string, string> = {
  researcher: '研究',
  coder: '编码',
  reviewer: '审查',
  architect: '架构',
  debugger: '调试',
  'frontend-dev': '前端',
  'backend-dev': '后端',
  devops: '运维',
  'security-auditor': '安全审计',
  'test-engineer': '测试',
  custom: '自定义',
}

/** 角色中文名；未登记的角色原样回显，空值说「自定义」，不显示英文黑话。 */
export function masterRoleLabel(role?: string | null): string {
  const key = String(role ?? '').trim()
  if (!key) return '自定义'
  return MASTER_ROLE_LABELS[key] ?? key
}

/** 最近一次运行的结局 → 一句人话；没跑过返回空串，由调用方决定是否显示。 */
export const MASTER_LAST_RUN_LABELS: Record<string, string> = {
  succeeded: '上次成功',
  failed: '上次没跑成',
  canceled: '上次已取消',
  timeout: '上次超时',
  running: '正在跑',
  queued: '排队中',
  paused: '已暂停',
  blocked: '等确认',
}

export function masterLastRunLabel(status?: string | null): string {
  return MASTER_LAST_RUN_LABELS[String(status ?? '').trim()] ?? ''
}

/**
 * 新建智能体时机器名的唯一生成处（2026-12-06）。
 *
 * 用户只填中文名，不再手输英文 slug 或团队 UUID；机器名由这里出，保证形如 `agent-xxx`。
 * 中文没有拼音依赖，用 FNV-1a 哈希 + 时间尾数，碰撞概率足够低；真撞了由调用方报「换个名字」。
 */
export function masterAgentSlug(displayName: string): string {
  const text = String(displayName ?? '').trim()
  let hash = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619) >>> 0
  }
  return `agent-${hash.toString(36)}-${Date.now().toString(36).slice(-4)}`
}

/** 总管对话专属 pane 身份；派活草稿必须写进这个 pane 的 store，输入框才看得到。 */
export const MASTER_CHAT_PANE_ID = 'master-chat-panel'

/**
 * 新建智能体后的第一条派活草稿（2026-12-07）。
 *
 * 只写“交给谁 + 请用户补任务”的半句，不替用户决定任务内容。
 */
export function masterFirstJobDraft(displayName: string): string {
  const name = String(displayName ?? '').trim() || '新智能体'
  return `用「${name}」这个智能体，帮我：`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
