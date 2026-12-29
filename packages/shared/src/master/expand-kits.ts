// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 一人公司 · 扩编套件（2026-12-17 从 web 的 `master-expand-kits.ts` 上收）。
 *
 * 回答「我一个人怎么有无数个 agent 员工帮我干活」的第一层：
 * 把常见业务的常驻岗位写成现成班组，一键把缺的岗位建成可派活的智能体。
 * 与「让总管按目标定制」不冲突 —— 套件是快车道，定制走对话或「一句话说目标」自动拆岗位。
 *
 * 规矩：
 * 1. 岗位名是「在位」判据（与在编花名册的标题逐字比对，同名不重复建）；
 * 2. 每个岗位的提示词都带同一句安全边界：对外发送、付款、上架、改账号只出方案不直接做；
 * 3. 建的是个人作用域的注册表定义（常驻智能体），建完就能被总管派活、排班。
 */
import { isAgentRole, type AgentRole } from '../agent-registry/contracts'
import { masterAgentSlug } from '../agent-registry/naming'
import { EXPAND_KIT_ROLE_ALIASES } from './expand-kit-aliases'
import { hasMasterText, masterText, type MasterTextFn } from './i18n'

export type AgentRegistryRole = AgentRole

const EXPAND_PREFIX = 'master.expandKit.common.'
const EXPAND_KITS_PREFIX = 'master.expandKit.kits.'

export interface ExpandKitRole {
  /** 稳定角色键（`kitId:roleKey`）：跨语言识别同一岗位、切换语言不重复建岗。 */
  key: string
  /** 简中规范名：同时是旧数据的在位标识与缺词条时的回落名。 */
  displayName: string
  role: AgentRegistryRole
  /** 一句话职责，同时作为定义的 description。 */
  summary: string
  systemPrompt: string
}

export interface ExpandKit {
  id: string
  name: string
  /** 这套班子帮老板办成什么。 */
  tagline: string
  roles: ExpandKitRole[]
}

/** 一套班组（或一次自动拆岗位）上一次补岗的结果：建成了哪些、哪些没建成及原因。 */
export interface ExpandHireResult {
  created: string[]
  failed: Array<{ name: string; reason: string }>
}

/** 按目标拆出来的一个候选岗位（形状与注册表定义对齐，录用时直接拼请求体）。 */
export interface TeamProposal {
  displayName: string
  role: AgentRegistryRole
  goal: string
  systemPrompt: string
}

/** 「自动拆岗位」一次最多要几个岗（与服务端默认上限一致）。 */
export const TEAM_MAX_AGENTS = 6

/** 一人公司扩编入口：先盘点、问方向、缺岗补岗、再问要不要排班（流程口径在 master.md「一人公司」一节）。 */
export const EXPAND_PROMPT =
  '帮我扩编数字员工团队：先盘点我现在能派活的智能体和自定义角色，再问我要做什么方向，然后照目标拆出缺哪些岗、缺什么就建什么（常驻的建智能体，临时顶班的建自定义角色），并问我要不要给这些岗排定时任务。'

/** 所有岗位提示词共用的边界：能出方案，不能越权动对外动作。 */
const SAFETY_BOUNDARY =
  '涉及对外发送、付款、上架、改账号或权限的动作，只写清方案与步骤，交老板在页面上确认，不直接执行。'

/** 规范（简中）岗位提示词外壳；翻译器缺词条时也用它拼回落。 */
const ROLE_PROMPT_TEMPLATE =
  '你是「{name}」，岗位职责：{duties}。产出要直接可用：给结论、给具体内容、给下一步；缺资料先说明假设。'

/** 递话让总管扩编（按当前语言输出；无翻译器/缺词条回落旧中文）。 */
export function buildExpandPrompt(t?: MasterTextFn | null): string {
  return masterText(t, EXPAND_PREFIX, 'expandPrompt', EXPAND_PROMPT)
}

/**
 * 给任意岗位提示词补上统一安全边界（2026-12-17 立，按目标自动拆班子同用）。
 *
 * 现成套件的提示词和模型拆出来的岗位提示词走同一道口：已经写了边界或相近约束的不重复加，
 * 没写的在句尾补一句，保证所有在编数字员工对对外动作的口径一致。
 */
export function withSafetyBoundary(prompt: string, t?: MasterTextFn | null): string {
  const text = prompt.trim()
  const boundary = masterText(t, EXPAND_PREFIX, 'safetyBoundary', SAFETY_BOUNDARY)
  const endPunct = masterText(t, EXPAND_PREFIX, 'sentenceEnd', '。')
  if (!text) return boundary
  if (
    text.includes(SAFETY_BOUNDARY) ||
    text.includes('交老板在页面上确认') ||
    (boundary !== SAFETY_BOUNDARY && text.includes(boundary))
  ) {
    return text
  }
  return `${text}${/[。.!！?？]$/.test(text) ? '' : endPunct}${boundary}`
}

/** 简中岗位名 → 稳定键（老数据/测试按简中名建岗也能对上角色）。 */
const CANONICAL_ROLE_KEYS: Record<string, string> = {
  选题策划: 'content-studio:topic-planner',
  文案撰稿: 'content-studio:copywriter',
  短视频脚本: 'content-studio:short-video-scripter',
  审稿编辑: 'content-studio:review-editor',
  账号运营: 'content-studio:account-operator',
  选品调研: 'ecommerce-squad:product-researcher',
  卖点提炼: 'ecommerce-squad:selling-point-strategist',
  带货短视频脚本: 'ecommerce-squad:sales-video-scripter',
  直播口播稿: 'ecommerce-squad:live-stream-scriptwriter',
  客服话术: 'ecommerce-squad:customer-service-scripter',
  行业研究员: 'research-desk:industry-researcher',
  竞品分析师: 'research-desk:competitor-analyst',
  数据整理员: 'research-desk:data-organizer',
  报告撰稿: 'research-desk:report-writer',
  结论审校: 'research-desk:conclusion-reviewer',
  需求拆解: 'software-squad:requirement-analyst',
  前端开发: 'software-squad:frontend-developer',
  后端开发: 'software-squad:backend-developer',
  测试验收: 'software-squad:qa-tester',
  代码评审: 'software-squad:code-reviewer',
  日程助理: 'boss-office:schedule-assistant',
  资料整理员: 'boss-office:file-organizer',
  记账助理: 'boss-office:bookkeeping-assistant',
  日报撰写员: 'boss-office:daily-report-writer',
  对外沟通助理: 'boss-office:external-comms-assistant',
}

function role(
  displayName: string,
  agentRole: AgentRegistryRole,
  summary: string,
  duties: string,
): ExpandKitRole {
  return {
    key: CANONICAL_ROLE_KEYS[displayName] ?? displayName,
    displayName,
    role: agentRole,
    summary,
    systemPrompt: withSafetyBoundary(
      `你是「${displayName}」，岗位职责：${duties}。产出要直接可用：给结论、给具体内容、给下一步；缺资料先说明假设。`,
    ),
  }
}

export const MASTER_EXPAND_KITS: readonly ExpandKit[] = [
  {
    id: 'content-studio',
    name: '内容创作工作室',
    tagline: '从选题到成稿再到审校，持续产出能涨粉、能获客的内容',
    roles: [
      role(
        '选题策划',
        'researcher',
        '盯热点、拆同行爆款，每天给出能落地的选题清单',
        '追踪与业务相关的热点与同行爆款，产出选题清单：每条给标题、切入角度、目标读者、参考案例与可做的形式',
      ),
      role(
        '文案撰稿',
        'custom',
        '把选题写成口语化、能直接发布的成稿',
        '把给定选题写成可直接发布的成稿（短文、公众号稿、口播稿）；开头三句就抓人，用日常聊天语气，不用书面腔和套话',
      ),
      role(
        '短视频脚本',
        'custom',
        '把选题拆成 30–90 秒的分镜脚本',
        '把选题写成 30–90 秒短视频脚本：逐个镜头列画面、口播、字幕与时长；口播顺口、不堆生硬术语',
      ),
      role(
        '审稿编辑',
        'reviewer',
        '挑事实错误、夸大承诺与口语度问题，给出改法',
        '审稿件：逐条指出事实错误、夸大承诺、合规风险、书面腔与标题吸引力问题，并给出可直接替换的改句',
      ),
      role(
        '账号运营',
        'custom',
        '排发布节奏、写互动引导、复盘数据',
        '为账号排发布节奏，写置顶与评论区互动引导；根据已有播放与互动数据复盘，给下一周期的调整建议',
      ),
    ],
  },
  {
    id: 'ecommerce-squad',
    name: '电商带货小组',
    tagline: '从选品到卖点、脚本、话术，把一个商品讲明白、卖出去',
    roles: [
      role(
        '选品调研',
        'researcher',
        '按预算与人群找有需求、竞争不挤顶的商品',
        '按给定预算与目标人群调研商品：列候选、给需求与竞争判断、价格带和风险，每条结论都带依据',
      ),
      role(
        '卖点提炼',
        'custom',
        '把商品参数翻成买家听得懂的好处与场景',
        '把商品参数与详情翻成买家听得懂的利益点与使用场景；按人群分组，一眼能看懂，不堆形容词',
      ),
      role(
        '带货短视频脚本',
        'custom',
        '15–45 秒带货短视频的分镜脚本',
        '写 15–45 秒带货短视频脚本：前 3 秒抓注意力，中段讲痛点与卖点，结尾给明确行动引导；逐镜头列画面与口播',
      ),
      role(
        '直播口播稿',
        'custom',
        '口语化直播讲品稿：留人、讲痛点、报价、催单',
        '写口语化直播讲品稿：开场留人、讲痛点、讲卖点、报价与催单；句子短、顺口，像真人主播在说话',
      ),
      role(
        '客服话术',
        'custom',
        '售前咨询与售后常见问题的回复话术',
        '写售前咨询与售后常见问题的回复话术：态度友好、边界清楚、不随意承诺赔付；按场景分组给多句可选',
      ),
    ],
  },
  {
    id: 'research-desk',
    name: '市场调研咨询',
    tagline: '把一个问题查清楚、算明白，写成能直接做决策的报告',
    roles: [
      role(
        '行业研究员',
        'researcher',
        '梳理行业格局、规模与趋势，给有出处的结论',
        '围绕给定问题梳理行业格局、规模、趋势与关键玩家；结论标出处与置信度，查不到就写查不到，不编',
      ),
      role(
        '竞品分析师',
        'researcher',
        '拆竞品的定位、定价、渠道与优劣',
        '选竞品并对比：定位、定价、渠道、核心卖点、用户口碑与可借鉴之处；给一页对比表与结论',
      ),
      role(
        '数据整理员',
        'custom',
        '把零散数据整理成干净的表与口径说明',
        '把给到的数据整理成结构化表格，统一单位与口径，标出缺失和异常；给一句人话摘要说明能看出什么',
      ),
      role(
        '报告撰稿',
        'custom',
        '把调研结果写成能直接拍板的报告',
        '把调研结果写成报告：先给结论与建议，再给依据；结构清晰、句子短，每段只讲一件事',
      ),
      role(
        '结论审校',
        'reviewer',
        '挑数据口径与逻辑漏洞，防拍脑袋结论',
        '审报告：检查数据出处与口径、逻辑跳跃、过度外推与绝对化措辞，逐条给修改建议',
      ),
    ],
  },
  {
    id: 'software-squad',
    name: '软件交付小队',
    tagline: '把一个需求从头做到能上线：拆解、开发、测试、评审一条龙',
    roles: [
      role(
        '需求拆解',
        'architect',
        '把一句需求拆成可验收的任务清单与技术方案',
        '把需求拆成可排期、可验收的任务清单（每项有完成标准），并给技术方案取舍与风险点',
      ),
      role(
        '前端开发',
        'frontend-dev',
        '按方案实现界面与交互，保证能跑能验收',
        '按方案实现前端界面与交互；改完说明改了哪些文件、怎么验证，遗留问题直说',
      ),
      role(
        '后端开发',
        'backend-dev',
        '按方案实现接口、数据与后台逻辑',
        '按方案实现后端接口与数据处理；给接口示例与验证步骤，边界与异常情况写清楚',
      ),
      role(
        '测试验收',
        'test-engineer',
        '照完成标准逐条验收，找能复现的缺陷',
        '照验收标准逐条测试，缺陷给复现步骤、期望结果与实际结果；结论只写已验证的事实',
      ),
      role(
        '代码评审',
        'reviewer',
        '挑缺陷、安全与可维护性问题，给出改法',
        '评审代码改动：按严重程度列问题（缺陷、安全、可维护性）与具体改法，确认无问题也要说明检查过什么',
      ),
    ],
  },
  {
    id: 'boss-office',
    name: '老板办公室',
    tagline: '盯日程、理资料、记流水、写日报、应对外沟通，把杂事接过去',
    roles: [
      role(
        '日程助理',
        'custom',
        '整理待办与日程，提醒冲突和临近截止的事',
        '把老板给的待办与日程整理成清单，标明天和优先级，指出时间冲突与临近截止的事，并给建议的先后顺序',
      ),
      role(
        '资料整理员',
        'custom',
        '把散乱资料收成能查的目录与要点',
        '把给的资料归类成目录，每份写三句要点和关键词，方便以后查；重复和过期内容直接指出',
      ),
      role(
        '记账助理',
        'custom',
        '把收支流水记清楚，按周给一句结论',
        '按老板给的流水整理收支表（日期、项目、金额、类别），标出异常支出；只做记录和建议，不发起任何付款',
      ),
      role(
        '日报撰写员',
        'custom',
        '把当天做的事和数字写成一段日报',
        '把当天的事项与数据写成简短日报：今天做完什么、卡在哪、明天要做什么；只写给到的事实，不凑数',
      ),
      role(
        '对外沟通助理',
        'custom',
        '起草对外消息与邮件，口吻得体、边界清楚',
        '起草给客户、合作方或平台的对外消息与邮件：语气得体、目的清楚、不过度承诺；只出草稿，不替老板发送',
      ),
    ],
  },
]

/** 已在编岗位名集合（按展示标题逐字比对，同名视为在位）。 */
export function kitExistingNames(staff: readonly { title: string }[]): Set<string> {
  return new Set(staff.map((s) => s.title.trim()).filter(Boolean))
}

/** 一个岗位在五种语言下的全部显示名（加上当前展示名），供跨语言在位判据使用。 */
export function expandRoleAliases(role: ExpandKitRole): readonly string[] {
  const aliases = EXPAND_KIT_ROLE_ALIASES[role.key]
  if (!aliases) return [role.displayName]
  return aliases.includes(role.displayName) ? aliases : [...aliases, role.displayName]
}

/** 某个岗位是否已在编（任一种语言下建过都算在位，切换语言不重复建岗）。 */
export function isExpandRoleOnDuty(role: ExpandKitRole, existing: ReadonlySet<string>): boolean {
  return expandRoleAliases(role).some((name) => existing.has(name))
}

/** 一套班组里还缺的岗位（在位判据只有这一处）。 */
export function kitMissingRoles(kit: ExpandKit, existing: ReadonlySet<string>): ExpandKitRole[] {
  return kit.roles.filter((r) => !isExpandRoleOnDuty(r, existing))
}

/**
 * 按当前语言生成一套班组的展示/建岗视图（角色 key、role 枚举不变，简中规范名作缺词条回落）。
 * 系统提示词按当前语言的角色外壳、职责与安全边界重新拼装；缺词条时保留简中原提示词。
 */
export function localizeExpandKit(kit: ExpandKit, t?: MasterTextFn | null): ExpandKit {
  const kitPrefix = `${EXPAND_KITS_PREFIX}${kit.id}.`
  return {
    id: kit.id,
    name: masterText(t, kitPrefix, 'name', kit.name),
    tagline: masterText(t, kitPrefix, 'tagline', kit.tagline),
    roles: kit.roles.map((item) => {
      const roleKey = item.key.startsWith(`${kit.id}:`)
        ? item.key.slice(kit.id.length + 1)
        : item.key
      const rolePrefix = `${kitPrefix}roles.${roleKey}.`
      const displayName = masterText(t, rolePrefix, 'name', item.displayName)
      const summary = masterText(t, rolePrefix, 'summary', item.summary)
      let systemPrompt = item.systemPrompt
      if (hasMasterText(t, `${rolePrefix}duties`)) {
        const duties = masterText(t, rolePrefix, 'duties', '')
        const prompt = masterText(t, EXPAND_PREFIX, 'rolePrompt', ROLE_PROMPT_TEMPLATE, {
          name: displayName,
          duties,
        })
        systemPrompt = withSafetyBoundary(prompt, t)
      }
      return { ...item, displayName, summary, systemPrompt }
    }),
  }
}

/** 五套扩编班组按当前语言整体生成（顺序与 id 不变）。 */
export function localizeExpandKits(t?: MasterTextFn | null): ExpandKit[] {
  return MASTER_EXPAND_KITS.map((kit) => localizeExpandKit(kit, t))
}

/**
 * 把 `/api/subagents/auto-plan`（purpose='team'）返回的 agents 收成候选岗位：
 * 缺展示名、缺提示词或重名的整条丢掉；role 不在注册表封闭集里的按 custom 落。
 */
export function teamProposalsOf(raw: unknown): TeamProposal[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const list: TeamProposal[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const row = entry as Record<string, unknown>
    const displayName = typeof row.displayName === 'string' ? row.displayName.trim() : ''
    const systemPrompt = typeof row.systemPrompt === 'string' ? row.systemPrompt.trim() : ''
    if (!displayName || !systemPrompt || seen.has(displayName)) continue
    seen.add(displayName)
    const roleText = typeof row.role === 'string' ? row.role : ''
    list.push({
      displayName,
      role: isAgentRole(roleText) ? roleText : 'custom',
      goal: typeof row.goal === 'string' ? row.goal.trim() : '',
      systemPrompt,
    })
    if (list.length >= TEAM_MAX_AGENTS) break
  }
  return list
}

/** 建完岗位后递给总管的派活话术：先试单，再问排班。 */
export function firstOrderPrompt(created: readonly string[], t?: MasterTextFn | null): string {
  const names = created.join(masterText(t, EXPAND_PREFIX, 'listJoin', '、'))
  return masterText(
    t,
    EXPAND_PREFIX,
    'firstOrderPrompt',
    `我刚扩编了这些新岗位：${names}。请先给每个新岗位派第一单试跑（用异步派活），跑完汇报结果；再告诉我各自适合的长期职责，并问我要不要给它们排定时任务。`,
    { names },
  )
}

/** 建岗位时 POST `/api/agent-registry/definitions` 的请求体（个人作用域注册表定义）。 */
export interface RoleDefinitionBody {
  scope: 'personal'
  name: string
  displayName: string
  description: string
  role: AgentRegistryRole
  systemPrompt: string
  tools: string[]
  skills: string[]
}

/** 现成班组某一岗的建岗请求体（Web 与 RN 共用这一份拼装口径）。 */
export function buildKitRoleDefinition(item: ExpandKitRole): RoleDefinitionBody {
  return {
    scope: 'personal',
    name: masterAgentSlug(item.displayName),
    displayName: item.displayName,
    description: item.summary,
    role: item.role,
    systemPrompt: item.systemPrompt,
    tools: [],
    skills: [],
  }
}

/** 按目标自动拆出的某一岗的建岗请求体（提示词统一补安全边界）。 */
export function buildTeamRoleDefinition(
  item: TeamProposal,
  t?: MasterTextFn | null,
): RoleDefinitionBody {
  return {
    scope: 'personal',
    name: masterAgentSlug(item.displayName),
    displayName: item.displayName,
    description:
      item.goal ||
      masterText(
        t,
        EXPAND_PREFIX,
        'teamRoleDesc',
        `按经营目标自动拆出的岗位：${item.displayName}`,
        {
          name: item.displayName,
        },
      ),
    role: item.role,
    systemPrompt: withSafetyBoundary(item.systemPrompt, t),
    tools: [],
    skills: [],
  }
}
