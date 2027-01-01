// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管运行账本的视图契约 + 人类可读规则（2026-12-09 从 Web 上收）。
 *
 * 这批形状原先只活在 `apps/web/src/components/master/master-types.ts` 与
 * `master-utils.ts` 里：Web 总管有完整「我的任务 / 注册台账 / 已建智能体 / 审批收件箱」，
 * 而 `packages/app/src/features/master` 没有任何 run 视图类型 —— 手机端因此看不到
 * 自己发起过的运行。文案表也在 Web 内部按面板各存一份，同一个「进行中」在不同卡片
 * 里穿不同颜色、同一个 reviewer 在「审查 / 调试 / 研究」三处叫三个名字。
 *
 * 现在全端（Web / RN / 小程序）只从本文件取：类型、中文名、色档语义、脱敏规则、机器名生成。
 *
 * 分层原则：本文件只产「语义色档」(`MasterStatusTone`)，不产 Tailwind class，也不产 RN 样式对象。
 * Web 把 tone 映射到 class 串、RN 映射到 theme tokens，各自在宿主里做 —— 平台样式不进契约层。
 */

// ---------------------------------------------------------------------------
// 运行账本视图（读 `GET /api/agent-registry/runs` 及其 logs 子资源）
// ---------------------------------------------------------------------------

/** 运行账本一行。字段与 api `AgentRunView` 对齐，不多造。 */
export interface MasterRunView {
  id: string
  definitionName: string
  /** 定义的中文显示名；老 run 的 definitionName 是机器名，界面优先用这一个。 */
  definitionDisplayName?: string | null
  goal: string
  status: string
  mode: string
  /** 两级编排里这一条是某个对话任务的独立子 run；父 run 也有自己的记录。 */
  parentRunId?: string | null
  createdAt: string
  startedAt: string | null
  endedAt: string | null
  artifactCount: number
  errorMessage: string | null
  metadata?: {
    source?: string
    hierarchy?: string
    requestedMode?: string
    conversationTaskIndex?: number
    conversationTaskId?: string
    leadAgent?: string
    masterSessionId?: string
    dispatchPayload?: {
      goal?: string
      maxConversationTasks?: number
      maxSubTasks?: number
    }
  } | null
}

/**
 * 总管派发层级（2026-12-09 立）。
 *
 * 总管把一句需求拆成 N 个对话任务，每个任务再拉一组子智能体并行。
 * Web 端原先在自己面板里算父子关系并逐条拉步骤，移动端完全看不到；
 * 上收成契约后，三端用同一份数据形状，宿主只负责取、屏只负责画。
 */
export interface MasterHierarchyView {
  parent: MasterRunView
  children: Array<{ run: MasterRunView; steps: MasterRunStep[]; stepsError?: string }>
}

/** 日志里 `type='step'` 的 payload：一个执行步骤。 */
export interface MasterRunStep {
  agent?: string
  status?: string
  durationMs?: number
  runId?: string
}

/** 运行日志一行。 */
export interface MasterRunLogItem {
  seq?: number
  type: string
  payload?: MasterRunStep
}

/**
 * 统一视图里一个智能体的运行战绩（2026-12-06 立）。
 *
 * 用户问「这个智能体到底干过活吗、靠不靠谱」，答案不能只靠一次运行记录：
 * 近 7 天跑了多少、总成功率、最近一次是什么结局，三样一起给。
 * 全部来自 api 侧的 group by 聚合，前端不做二次计算。
 */
export interface UnifiedAgentStats {
  runs7d: number
  runsTotal: number
  /** 近 7 天成功率（0–1）；runs7d=0 时无意义，别显示。 */
  successRate: number
  costPoints7d: string
  lastRunAt: string | null
  lastRunStatus: string | null
}

/**
 * 三套体系合并后的统一项（`GET /api/agent-registry/unified`）。
 * 只读总览：合并的是「看」，写动作仍回各自页面。
 */
export interface UnifiedAgentItem {
  id: string
  source: 'registry' | 'workspace' | 'subagent-role'
  sourceLabel: string
  name: string
  displayName: string
  description: string
  status: string
  role: string
  updatedAt: string
  tools: string[]
  actions: string[]
  /** 工作台项：已接进派单面（有对应 agent_definitions，总管可直接派活）。 */
  dispatchable?: boolean
  definitionName?: string | null
  /** 已接调度时给出对应定义 id，用于打开智能体编辑器。 */
  definitionId?: string | null
  /** 注册表项才有：近 7 天/累计战绩与最近结局。 */
  stats?: UnifiedAgentStats
}

export interface UnifiedAgentPayload {
  items: UnifiedAgentItem[]
  counts: { registry: number; workspace: number; subagentRole: number; total: number }
  degraded: string[]
  note: string
}

/**
 * 总管能不能直接给这只智能体派活（Web 履历抽屉与 RN/小程序组织详情共用同一判据）：
 * - 注册表条目天生可被调度；
 * - 工作台条目必须已接进派单面（dispatchable === true）；
 * - 自定义子智能体角色只存角色模板，不能直接派活。
 */
export function canDispatchUnifiedAgent(item: {
  source: string
  dispatchable?: boolean | null
}): boolean {
  return item.source === 'registry' || (item.source === 'workspace' && item.dispatchable === true)
}

// ---------------------------------------------------------------------------
// 脱敏与可读性
// ---------------------------------------------------------------------------

/**
 * 内部标识（e2e-xxx、ui-delete-check-xxx、UUID）只用于机器和日志，
 * 不应直接出现在用户的任务、审批或智能体列表里。
 */

/** 自动化/验收专用定义名，不能进入用户列表。 */
export function isTestDefinition(name?: string | null): boolean {
  return Boolean(
    name && /^(?:e2e|ui[-_]delete(?:[-_]?check)?|test[-_]definition)[-_]/i.test(name.trim()),
  )
}

/** 名称里是否有中文；没有中文的内部 slug 不直接展示。 */
export function hasHan(value?: string | null): boolean {
  return Boolean(value && /[\u3400-\u9fff]/u.test(value))
}

/** 去掉 goal/名称里的 e2e 测试标识和裸 UUID，避免用户看到乱码。 */
export function stripInternalIds(value: string): string {
  return value
    .replace(/\b(?:e2e|ui[-_]delete(?:[-_]?check)?|test[-_]definition)[-_][\w-]*/gi, '测试任务')
    .replace(/\b[0-9a-f]{8,}(?:-[0-9a-f]{4,}){1,4}\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const BOOL_TAIL = /([:：])\s*(true|false)\s*$/i
const BOOL_ONLY = /^(true|false)$/i
const BOOL_REASON = '上游只回了失败标记、没给具体原因'
/**
 * 编排侧（agent_orchestrator.py）新写入的措辞——说的是同一件事，但字面与上面不同。
 * 历史记录里是「True」，新记录里是这句；展示层统一成 BOOL_REASON，否则同一份体检名单里
 * 同一类失败会并排出现两种说法（2026-12-23）。
 */
const RAW_FAILURE_REASON = '上游模型返回了失败标记但没给原因'

/**
 * 机器写的英文原因 → 人话（2026-12-15）。
 *
 * 病灶：编排侧服务重启、请求中止时直接把内部标记写进 error_message，历史记录不会重写，
 * 用户就在任务行里读到「service restart interrupted run before terminal state」。
 * 只在展示层翻译，不动库字段；新增标记先在这里登记，别在页面里另写一张表。
 */
const MACHINE_REASONS: ReadonlyArray<readonly [RegExp, string]> = [
  [
    /^service restart interrupted run before terminal state\.?$/i,
    '服务重启把这次运行打断了，没等到结果',
  ],
  [/^request (?:was )?aborted\.?$/i, '这次运行被中止了'],
]

/** 一个汉字都没有、只有 ASCII 的报错，对用户等于没有信息量。 */
const ASCII_ONLY = /^[\x20-\x7E]+$/
const HAS_WORD = /[A-Za-z]{3}/
const LOST_REASON = '这次运行没跑完，具体原因记在运行日志里'

/**
 * 把运行失败原因里的人话化（2026-12-14，全端共用唯一实现）。
 *
 * 病灶：上游模型有时只回 `error=true` 不给详情，编排侧早先直接把布尔拼进文案，
 * 库里就留下了「子智能体没有产出结果：True」。编排侧已改，但**历史记录不会重写**，
 * 每一条旧任务、每一端都会把英文布尔摆到用户面前。
 *
 * 只在展示层清洗，不动库字段；Web、RN 与共享屏都从这一处取，
 * 否则同一条失败记录在三个端会是三种说法。
 */
export function humanizeRunError(value?: string | null): string {
  const one = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!one) return '当时没有留下报错信息'
  if (BOOL_ONLY.test(one)) return BOOL_REASON
  const tail = one.replace(BOOL_TAIL, `：${BOOL_REASON}`).replace(RAW_FAILURE_REASON, BOOL_REASON)
  for (const [pattern, words] of MACHINE_REASONS) if (pattern.test(tail)) return words
  // 纯英文的机器标记（ETIMEDOUT、fetch failed 之类）翻不出更多信息，
  // 与其把英文甩给用户，不如说清"没跑完"并指向日志。
  if (ASCII_ONLY.test(tail) && HAS_WORD.test(tail)) return LOST_REASON
  return tail
}

/**
 * 一段报错该怎么说（三端唯一入口）。
 *
 * 顺序是先剥内部 id、再人话化：库里常见「子智能体没有产出结果：True 0f3c2a9e-…」，
 * 反过来的顺序只在布尔恰好在整串末尾时才认得出，那一串编号反而会被当成原因留下。
 * 弹层、抽屉、任务行、体检面板、右下角提醒都从这里取，谁另写一份就会出现两种说法。
 */
export function cleanRunErrorText(value?: string | null): string {
  return humanizeRunError(stripInternalIds(String(value ?? '').trim()))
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
 * 编排角色的英文 slug → 中文称呼（2026-12-15 从 Web 的 AGENT_LABELS 上收）。
 *
 * 病灶：同一批运行，Web「我的任务」详情能译成「调研员」，共享屏列表却译不出，
 * 因为这张表只长在 Web 一个文件里。三端要同一套说法，所以唯一源放这里。
 */
const AGENT_ROLE_LABELS: Record<string, string> = {
  master: '总管',
  researcher: '调研员',
  architect: '架构师',
  coder: '开发工程师',
  reviewer: '审核员',
  debugger: '调试员',
  'test-engineer': '测试工程师',
  tester: '测试员',
  writer: '文案',
  'conversation-task': '任务执行',
}

/**
 * 一个智能体标识该显示成什么（三端唯一入口）。
 *
 * 顺序：登记过的英文角色名 → 原名里本来就有中文 → 调用方给的兜底话术。
 * 兜底传 `''` 就能拿到"译不出"的空串，交给上层继续找下一个候选（如定义名）。
 */
export function agentDisplayName(value?: string | null, fallback = '智能体'): string {
  const raw = String(value ?? '').trim()
  if (!raw) return fallback
  return AGENT_ROLE_LABELS[raw.toLowerCase()] ?? (hasHan(raw) ? raw : fallback)
}

// ---------------------------------------------------------------------------
// 状态 → 中文名 + 语义色档
// ---------------------------------------------------------------------------

/**
 * 状态色档的语义枚举（跨端唯一）。
 *
 * 此前 Web 各面板各存一份 Tailwind class 串，同一个「进行中」在不同卡片里穿不同颜色。
 * 现在契约层只说「这属于哪一档语义」，具体颜色由宿主决定：
 * - Web → Tailwind class
 * - RN → theme tokens（brand / danger / success / muted）
 */
export type MasterStatusTone = 'neutral' | 'active' | 'warn' | 'danger' | 'success' | 'muted'

/** 运行状态 → 中文名的唯一真相源。 */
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

/** 运行状态 → 语义色档。未登记的状态走中性档。 */
const MASTER_STATUS_TONES: Record<string, MasterStatusTone> = {
  queued: 'neutral',
  running: 'active',
  paused: 'neutral',
  blocked: 'warn',
  succeeded: 'success',
  failed: 'danger',
  canceled: 'muted',
  timeout: 'neutral',
}

/** 状态中文名；未知状态显式说「状态未知」，不猜。 */
export function masterStatusLabel(status?: string | null): string {
  return MASTER_STATUS_LABELS[status ?? ''] ?? '状态未知'
}

/** 状态语义色档；未登记的状态走中性档。 */
export function masterStatusTone(status?: string | null): MasterStatusTone {
  return MASTER_STATUS_TONES[status ?? ''] ?? 'neutral'
}

/** 该状态是否可直接「暂停/继续」：blocked 是等人工确认，对它显暂停按钮只会误导。 */

/**
 * 哪些编排模式支持暂停/续跑（与 ai-service `ops._PAUSABLE_RUN_MODES` 同一份白名单，
 * 后端测试 `test_master_multimode_resume.py` 钉住 Python 侧；这里供 UI 提前收起注定报错的「暂停」按钮）。
 * team / recursive 扇出没有可序列化的参与者边界，只能停止或补一句话。
 */
export const PAUSABLE_RUN_MODES: readonly string[] = [
  'single',
  'parallel',
  'pipeline',
  'debate',
  'vote',
  'critique',
  'decomposed',
  'hierarchical',
]

/** 这条运行的模式是否可暂停/续跑；未知模式按「不可暂停」处理，按钮不冒充能暂停。 */
export function isPausableRunMode(mode?: string | null): boolean {
  return !!mode && PAUSABLE_RUN_MODES.includes(mode)
}

/** 运行状态是否参与「活跃」计数（与 contracts 的 ACTIVE_RUN_STATUSES 同一套值，仅供 UI 判断）。 */
export function isMasterRunActive(status?: string | null): boolean {
  return status === 'queued' || status === 'running' || status === 'paused' || status === 'blocked'
}

/** 总管三态的原始计数；null = 这一路没取到，不等于 0。 */
export interface MasterPulseCounts {
  active: number | null
  failed: number | null
  pending: number | null
}

/**
 * 三态判定的唯一真相源（Web 悬浮窗、侧栏胶囊、移动端总管头共用）。
 *
 * - 任一维有非零值 → busy：如实显示那几个数（其余没取到就不显示，不补 0）；
 * - 全维显式 0 → quiet：才可以说「空闲」；
 * - 没有非零值、但有维度没取到 → unknown：说「未同步」，不拿 0 冒充一切正常。
 */
export function judgeMasterPulse(counts: MasterPulseCounts): 'busy' | 'quiet' | 'unknown' {
  const nonzero = (counts.active ?? 0) > 0 || (counts.failed ?? 0) > 0 || (counts.pending ?? 0) > 0
  if (nonzero) return 'busy'
  const allKnown = counts.active !== null && counts.failed !== null && counts.pending !== null
  return allKnown ? 'quiet' : 'unknown'
}

// ---------------------------------------------------------------------------
// 阶段话术（流式 stage 事件）
// ---------------------------------------------------------------------------

/**
 * 工具名 → 用户看得懂的过程话术。
 *
 * 此前流式阶段直接显示「正在调用 agent_ops…」这类内部工具名，对用户等于黑话；
 * 派活的 single dispatch 又是同步等待，一等等几分钟，界面上只有一行英文名。
 * 只翻译总管链路上真会出现的那几个；没登记的保留原名，不硬编。
 */
const MASTER_STAGE_LABELS: Record<string, string> = {
  account_cooling_wait: '免费账号池在冷却，正在自动排队重试',
  agent_ops: '正在把这件事交给子智能体去做',
  agent_registry: '正在查智能体注册表',
  master_memory: '正在翻我记住的东西',
  create_artifact: '正在把内容落成文件',
  tool_pack: '正在调工具做这件事',
}

/** 工具回执折叠条上的简短动作名（完成态，不再带「正在」）。 */
const MASTER_TOOL_ACTION_LABELS: Record<string, string> = {
  agent_ops: '派活给子智能体',
  agent_registry: '查智能体注册表',
  master_memory: '翻记忆',
  create_artifact: '生成文件',
  tool_pack: '调工具',
}

export function masterToolDisplayName(tool?: string | null): string {
  const name = String(tool ?? '').trim()
  return MASTER_TOOL_ACTION_LABELS[name] ?? '调用工具'
}

/** tool → shared 词库 `master.chatFeed` 下的相对词条键（与 MASTER_TOOL_ACTION_LABELS 同名一组）。 */
export const MASTER_TOOL_ACTION_KEYS: Record<string, string> = {
  agent_ops: 'toolAgentOps',
  agent_registry: 'toolAgentRegistry',
  master_memory: 'toolMasterMemory',
  create_artifact: 'toolCreateArtifact',
  tool_pack: 'toolToolPack',
}

/** 多语言工具动作名：key 为完整词条路径 `master.chatFeed.tool*`，三端共用一份。 */
export function getMasterToolDisplayName(
  tool: string | null | undefined,
  translate: (key: string, values?: Record<string, string | number>) => string,
): string {
  const key = MASTER_TOOL_ACTION_KEYS[String(tool ?? '').trim()]
  return translate(`master.chatFeed.${key ?? 'toolCallFallback'}`)
}

/**
 * tool → shared 词库 `master.chatFeed` 下的相对词条键（2026-12-29 跨端统一）。
 * Web 与 RN/小程序都走这一张表，不再各写一份映射；五语言词条在
 * `packages/i18n/messages/shared/*.json` 的 `master.chatFeed` 下。
 */
export const MASTER_STAGE_LABEL_KEYS: Record<string, string> = {
  account_cooling_wait: 'stageAccountCoolingWait',
  agent_ops: 'stageAgentOps',
  agent_registry: 'stageAgentRegistry',
  master_memory: 'stageMasterMemory',
  create_artifact: 'stageCreateArtifact',
  tool_pack: 'stageToolPack',
}

/** 阶段话术翻译器：key 是 `master.chatFeed` 下的相对键，调用方自行补 namespace 前缀。 */
export type MasterStageTranslate = (key: string, params?: Record<string, string | number>) => string

/**
 * @param tools 流式 stage 事件里的工具名。
 * @param translate 可选翻译器（接 shared 词库 `master.chatFeed`）：
 *   - 传了：五语言阶段话术（Web 与 RN/小程序同一份，判据只在 shared）；
 *   - 不传：中文兜底（旧调用方/单测），行为与之前逐字一致。
 *   派活（agent_ops）额外说明「可能要几分钟」：该路径是同步执行，
 *   子智能体跑多久，总管这一轮就等多久，不把等待伪装成瞬间完成。
 */
export function masterStageText(
  tools?: readonly string[] | null,
  translate?: MasterStageTranslate | null,
): string {
  const names = (tools ?? []).map((name) => String(name).trim()).filter(Boolean)
  if (translate) {
    if (names.length === 0) return translate('stageProcessing')
    const labels = Array.from(
      new Set(
        names.map((name) => {
          const key = MASTER_STAGE_LABEL_KEYS[name]
          return key ? translate(key) : translate('stageCalling', { name })
        }),
      ),
    )
    const slow = names.includes('agent_ops') ? translate('stageSlow') : ''
    return `${labels.join(translate('stageJoin'))}${slow}…`
  }
  if (names.length === 0) return '正在处理…'
  const labels = Array.from(
    new Set(names.map((name) => MASTER_STAGE_LABELS[name] ?? `正在调用 ${name}`)),
  )
  const slow = names.includes('agent_ops') ? '，可能要几分钟' : ''
  return `${labels.join('，')}${slow}…`
}

// ---------------------------------------------------------------------------
// 角色中文名
// ---------------------------------------------------------------------------

/**
 * 智能体角色 → 中文。
 *
 * 此前注册表控制台写「审查/调试」、编辑抽屉写「评审/排障」、派单实况写「研究员/编码员」，
 * 同一个 reviewer 在三处穿三件衣服。枚举真源是 `AGENT_ROLE_VALUES`（contracts），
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

// ---------------------------------------------------------------------------
// 最近一次结局
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// 机器名生成
// ---------------------------------------------------------------------------

/**
 * 新建智能体时机器名的唯一生成处 —— 实现住在 `./naming`(根桶从那里转出)。
 *
 * 本文件此前另抄了一份逐字相同的 FNV-1a 实现(2026-12-15 收敛):两处都在,
 * 改算法就会漂移出一批新旧混用的机器名。这里只做同源转出,不得再写第二份。
 */
export { masterAgentSlug } from './naming'

// ---------------------------------------------------------------------------
// 后端原始行 → 视图契约
// ---------------------------------------------------------------------------

/** 后端 `AgentRunView` 里三端列表都认得的字段；其余记账字段（token/成本/trace）不进视图。 */
export interface RawAgentRunRow {
  id?: unknown
  definitionName?: unknown
  definitionDisplayName?: unknown
  goal?: unknown
  status?: unknown
  mode?: unknown
  parentRunId?: unknown
  createdAt?: unknown
  startedAt?: unknown
  endedAt?: unknown
  artifactCount?: unknown
  errorMessage?: unknown
  metadata?: unknown
}

/**
 * 把后端运行行收敛成 `MasterRunView`。
 *
 * 收在 shared 的理由：Web（`/api/agent-registry/runs`）与移动端（`/api/v1/ai/master/runs`）
 * 打的是两个口径不同、形状相同的接口。两端各写一份映射必然漂移（Web 早先那份还额外挑
 * `dispatchPayload`），所以映射只留这一处；metadata 只挑契约声明过的键，不整体透传。
 */
export function toMasterRunView(row: RawAgentRunRow): MasterRunView {
  const meta = (row.metadata ?? null) as Record<string, unknown> | null
  const pick = <T>(value: unknown, fallback: T): T =>
    value === null || value === undefined ? fallback : (value as T)
  return {
    id: pick(row.id, ''),
    definitionName: pick(row.definitionName, ''),
    definitionDisplayName: pick(row.definitionDisplayName, null),
    goal: pick(row.goal, ''),
    status: pick(row.status, 'queued'),
    mode: pick(row.mode, 'single'),
    parentRunId: pick(row.parentRunId, null),
    createdAt: pick(row.createdAt, ''),
    startedAt: pick(row.startedAt, null),
    endedAt: pick(row.endedAt, null),
    artifactCount: pick(row.artifactCount, 0),
    errorMessage: pick(row.errorMessage, null),
    metadata: meta
      ? {
          source: pick(meta.source, undefined),
          hierarchy: pick(meta.hierarchy, undefined),
          requestedMode: pick(meta.requestedMode, undefined),
          conversationTaskIndex: pick(meta.conversationTaskIndex, undefined),
          conversationTaskId: pick(meta.conversationTaskId, undefined),
          leadAgent: pick(meta.leadAgent, undefined),
          masterSessionId: pick(meta.masterSessionId, undefined),
          dispatchPayload: meta.dispatchPayload
            ? (meta.dispatchPayload as NonNullable<MasterRunView['metadata']>['dispatchPayload'])
            : undefined,
        }
      : null,
  }
}