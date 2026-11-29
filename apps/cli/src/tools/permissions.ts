// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Permission Rules — 工具白名单/黑名单控制 + 5 种 permission mode。
 *
 * 灵感来源:Claude Code 的 --permission-mode + 参考行业 Agent 框架的 Permission Rules。
 * 简化策略(做减法):
 *   - 5 种 mode:default / acceptEdits / bypassPermissions / plan / manual
 *   - allow/deny/ask 三态规则列表,规则优先级高于 mode
 *   - checkPermission 函数重载:2 参数(向后兼容,仅规则)/ 4 参数(mode-aware)
 *
 * CLI 用法:
 *   ihui --permission-mode plan "..."           # plan 模式:只读,禁止写/危险
 *   ihui --permission-mode acceptEdits "..."    # 自动允许写操作
 *   ihui --tools read_file,grep,glob "..."       # 白名单(规则,优先级高于 mode)
 *   ihui --disallowed-tools delete_file "..."    # 黑名单(规则)
 */

// 走子路径而非包根:packages/types 内部是无扩展名相对导入,node 运行时解析不了包根
// (实测 import('@ihui/types') → ERR_MODULE_NOT_FOUND './user'),而本文件所在包
// 需要**运行时值**导入。permission-mode.ts 零依赖,可被 node 直接加载(已实测)。
// ⚠️ 上面那句"解析不了包根"的前提**在本枚提交里被现测推翻**(2026-09-29 D142):
// 现读 `packages/types/src/index.ts` 的 barrel 全部带 `.js` 扩展,且
// `apps/cli/src/tools/index.ts` 长期从包根运行时值导入 `projectToolInputSchema` 而生产可跑。
// 故下面这条包根运行时值导入(权限轴投影 `humanApprovalMandated`,D142 的唯一判据出口)成立;
// 它必须由 `node --test`/vitest 之外的**裸 node** 再验一次(已验,见该票交付报告),
// 不得只凭这段注释否掉。`normalizePermissionMode` 仍走子路径:改它不在本票射程。
import { humanApprovalMandated, type EffectScopeCarrier, type ToolMatchSource } from '@ihui/types'
import { normalizePermissionMode, type PermissionModeId } from '@ihui/types/permission-mode'
import { noteLeaseCall, resolveLeaseRelaxationDetail, type PermissionLease } from './permission-lease.js';

/** 5 种权限模式:取值以 @ihui/types 的唯一真源为准(G-161 前本文件自抄了一份字面量联合)。 */
export type PermissionMode = PermissionModeId

/** 三态权限决策 */
export type PermissionDecision = 'allow' | 'deny' | 'ask'

/**
 * 注册声明/规则值是否为 `ask` 的唯一判定出口。
 *
 * 为什么单独出这一枚:租约放宽的判定只能落在本文件 `applyLeaseToDecision`;
 * 任何引用租约符号的文件若自己写 `=== 'ask'`,守门 297 的 L2 即判红。
 * 把字面量比较收在这里,调用方拿语义、不拿写法。
 */
export function isAskApproval(value: unknown): boolean {
  return value === 'ask'
}

/**
 * 解析字符串为 PermissionMode,非法值返回 undefined。
 *
 * 归一化交注册表:除 5 个规范档外,历史/kebab 拼写(auto / accept-edits /
 * bypass-permissions / read-only / plan-only / accept-all)也认 —— 此前本函数
 * 精确匹配 camelCase,用户照 web 界面或文档写 `accept-edits` 会被判非法,
 * 然后**静默**回落到 settings 里的 default(CLI 端"发了≠生效"的同一类事故)。
 */
export function parsePermissionMode(s: string | undefined): PermissionMode | undefined {
  if (!s || typeof s !== 'string') return undefined
  return normalizePermissionMode(s) ?? undefined
}

export interface PermissionRules {
  /** 白名单:非空时只允许这些工具(其余全部拒绝) */
  allow?: string[];
  /** 黑名单:无论 allow 是否设置,这些工具始终被拒绝 */
  deny?: string[];
  /** 询问列表:这些工具需要用户确认(优先级低于 allow/deny) */
  ask?: string[];
  /** 权限模式(对齐 Claude Code --permission-mode) */
  mode?: PermissionMode;
}

export interface PermissionCheckResult {
  allowed: boolean;
  reason?: string;
}

/** 解析逗号分隔字符串为工具名数组(去重 + trim) */
export function parseToolList(raw: string | undefined): string[] | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const list = raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return list.length > 0 ? Array.from(new Set(list)) : undefined;
}

/**
 * 规则上下文:内容来源匹配(`permission.matchSources` 的消费者)。
 *
 * 规则项从此支持 `<source>:<pattern>` 前缀(如 `command:git commit*`)。
 * 三条纪律:
 *  ① 只有工具契约**声明**过的来源(`matchSources`)才能被内容规则命中 ——
 *    未声明 ⇒ 该前缀规则恒不命中(与"规则写错了"同形,绝不因笔误放开);
 *  ② `tool-name:` 前缀等价于裸名;不认识的"前缀"(含冒号的旧名/路径串)按裸名整体精确匹配;
 *  ③ **不传 context ⇒ 与改前逐字同结论**(既有调用点默认不传,内容规则不命中)。
 * 模式只认尾部 `*` 作前缀通配,其余精确 —— 不解析更复杂的 glob。
 */
export interface RuleMatchContext {
  /** 工具契约的 `permission.matchSources`;缺席 ⇒ 内容前缀规则恒不命中 */
  matchSources?: readonly ToolMatchSource[]
  /** 本次调用入参;缺席时按 `missingArgs` 策略处理内容规则(广告面用) */
  invocationArguments?: Record<string, unknown>
}

/** 内容规则在"拿不到入参"时的取态:deny 面宁可不摘,allow/ask 面宁可保留。 */
type MissingArgsPolicy = 'assume-match' | 'assume-miss'

const RULE_SOURCE_PREFIXES: readonly ToolMatchSource[] = ['tool-name', 'input', 'path', 'command', 'url']

/** 模式匹配:`**` 是目录前缀(含多层),`*` 是普通前缀,其余精确。 */
function matchRulePattern(pattern: string, value: string): boolean {
  if (pattern === '*') return true
  if (pattern.endsWith('**')) return value.startsWith(pattern.slice(0, -2))
  if (pattern.endsWith('*')) return value.startsWith(pattern.slice(0, -1))
  return value === pattern
}

/** 从入参提取某来源的待匹配值;取不到 ⇒ 空数组(规则不命中,不是报错)。 */
function extractSourceValues(
  source: ToolMatchSource,
  args: Record<string, unknown> | undefined,
): string[] {
  if (!args) return []
  if (source === 'input') {
    try {
      return [JSON.stringify(args)]
    } catch {
      return []
    }
  }
  if (source === 'command') {
    const v = args.command ?? args.cmd ?? args.script
    return typeof v === 'string' ? [v] : []
  }
  if (source === 'url') {
    const v = args.url ?? args.uri
    return typeof v === 'string' ? [v] : []
  }
  if (source === 'path') {
    const out: string[] = []
    const push = (v: unknown): void => {
      if (typeof v === 'string' && v.length > 0) out.push(v)
    }
    for (const key of ['path', 'filePath', 'file_path', 'file', 'target', 'dir', 'directory']) {
      push(args[key])
    }
    const files = args.files ?? args.paths
    if (Array.isArray(files)) {
      for (const item of files) {
        if (typeof item === 'string') push(item)
        else if (item !== null && typeof item === 'object') {
          const rec = item as Record<string, unknown>
          push(rec.path ?? rec.filePath)
        }
      }
    }
    return out
  }
  return []
}

/** 单条规则匹配:裸名对名单精确;带来源前缀则按声明来源 + 入参提取值匹配。 */
function ruleMatches(
  rule: string,
  names: readonly string[],
  ctx: RuleMatchContext | undefined,
  missingArgs: MissingArgsPolicy,
): boolean {
  const colon = rule.indexOf(':')
  if (colon < 0) return names.includes(rule)
  const source = rule.slice(0, colon)
  const pattern = rule.slice(colon + 1)
  if (!RULE_SOURCE_PREFIXES.includes(source as ToolMatchSource)) {
    // 不认识的"前缀":按裸名整体精确匹配(含冒号的旧名/路径串不得被误解析)
    return names.includes(rule)
  }
  if (source === 'tool-name') return names.some((n) => matchRulePattern(pattern, n))
  if (!ctx?.matchSources?.includes(source as ToolMatchSource)) return false
  if (!ctx.invocationArguments) return missingArgs === 'assume-match'
  const values = extractSourceValues(source as ToolMatchSource, ctx.invocationArguments)
  return values.some((v) => matchRulePattern(pattern, v))
}

/** 规则表任一条命中(deny 面与 allow/ask 面的缺参取态由 `missingArgs` 区分)。 */
function anyRuleMatches(
  list: readonly string[] | undefined,
  names: readonly string[],
  ctx: RuleMatchContext | undefined,
  missingArgs: MissingArgsPolicy,
): boolean {
  if (!list || list.length === 0) return false
  return list.some((rule) => ruleMatches(rule, names, ctx, missingArgs))
}

/**
 * 规则匹配的第三类名字:契约能力键。
 *
 * 名单由三类组成 —— 工具名、`aliases`(旧名,见 `Tool.nameAliases`)、
 * `permission.permissionKey`(能力键)。调用点用本函数把能力键并进 `aliases`,
 * 于是 allow/deny/ask 三条规则都能用 `fs.write`/`git.commit` 这类**能力键**精确命中,
 * 工具改名也不再让已保存的规则静默失效。
 *
 * 纪律:精确匹配(不解析通配),不改 deny > allow > ask 的优先级;
 * 无能力键 / 能力键已在名单里 ⇒ 原样返回,与不传逐字等价。
 */
export function withPermissionKeyAliases(
  aliases: readonly string[] | undefined,
  permissionKey: string | undefined,
): readonly string[] | undefined {
  if (!permissionKey) return aliases;
  if (aliases?.includes(permissionKey)) return aliases;
  return [...(aliases ?? []), permissionKey];
}

/**
 * 仅规则匹配(向后兼容,2 参数 checkPermission 使用)。
 * 返回 allowed/reason,不走 mode 矩阵。
 */
function matchRulesOnly(
  toolName: string,
  rules?: PermissionRules,
  aliases?: readonly string[],
  context?: RuleMatchContext,
): PermissionDecision {
  if (!rules) return 'allow';
  const names = aliases && aliases.length > 0 ? [toolName, ...aliases] : [toolName];
  if (anyRuleMatches(rules.deny, names, context, 'assume-miss')) return 'deny';
  if (anyRuleMatches(rules.ask, names, context, 'assume-match')) return 'ask';
  if (rules.allow && rules.allow.length > 0 && !anyRuleMatches(rules.allow, names, context, 'assume-match')) return 'deny';
  return 'allow';
}

/**
 * 发往服务端的权限档类型 == 规范档本身(G-161 归一,2026-09-22)。
 *
 * 此前这里是第 6 套词表 `default|plan|auto`,并把
 * `acceptEdits`/`bypassPermissions` **都折叠成 `auto`** —— 那是"静默降档"陷阱:
 * 用户选的"全档免批"到服务端变成"只读免批"。第 68 项收口后服务端直接收规范档,
 * 折叠层已无必要(且有害),故改为恒等。函数保留是为了让"cli 档 ≠ 线上档"
 * 这类差异再次出现时,单测会先红。
 */
export type BackendPermissionMode = PermissionModeId

export function mapCliModeToBackendMode(mode: PermissionMode): BackendPermissionMode {
  return mode
}

/**
 * mode-aware 决策(4 参数 checkPermission 使用)。
 * 优先级链:deny 规则 → allow 规则 → ask 规则 → 白名单兜底 → switch mode。
 *
 * 第 5 参 `permissionAxis`(D142,2026-09-29)是**只升不降**的一档:契约声明过
 * "必须由人批准"(`@ihui/types` 的 `humanApprovalMandated`,判据只那一份,本文件不重写)时,
 * 把矩阵给出的 `'allow'` 升成 `'ask'`。**永远不动 `'deny'`** —— 静态拒绝优先
 * (规格 = `tool-contract.ts` 的 `alwaysAsk` 那条"绝不覆盖拒绝分支")。
 * 缺席 ⇒ 判据完全不参与 ⇒ 与改前逐字节同结论(本票禁止翻缺省语义)。
 */
function decideWithMode(
  toolName: string,
  rules: PermissionRules | undefined,
  mode: PermissionMode,
  dangerLevel: 'read' | 'write' | 'dangerous',
  permissionAxis?: EffectScopeCarrier,
  aliases?: readonly string[],
  context?: RuleMatchContext,
): PermissionDecision {
  // 1. 规则优先级高于 mode:deny > allow > ask(多名 + 能力键 + 内容来源并查,见 anyRuleMatches)
  const names = aliases && aliases.length > 0 ? [toolName, ...aliases] : [toolName];
  if (anyRuleMatches(rules?.deny, names, context, 'assume-miss')) return 'deny';
  if (anyRuleMatches(rules?.allow, names, context, 'assume-match')) return 'allow';
  if (anyRuleMatches(rules?.ask, names, context, 'assume-match')) return 'ask';
  // 白名单非空但工具(含旧名)不在白名单 → deny(规则优先)
  if (rules?.allow && rules.allow.length > 0 && !anyRuleMatches(rules.allow, names, context, 'assume-match')) return 'deny';

  // 2. 无规则匹配,按 mode 矩阵决策
  let decision: PermissionDecision
  switch (mode) {
    case 'bypassPermissions':
      decision = 'allow';
      break;
    case 'default':
      decision = dangerLevel === 'read' ? 'allow' : 'ask';
      break;
    case 'acceptEdits':
      decision = dangerLevel === 'dangerous' ? 'ask' : 'allow';
      break;
    case 'plan':
      decision = dangerLevel === 'read' ? 'allow' : 'deny';
      break;
    case 'manual':
      decision = 'ask';
      break;
  }
  // 3. 契约权限轴:只能把"自动放行"升成"要人批准",不能反向(也不碰 deny)。
  return decision === 'allow' && humanApprovalMandated(permissionAxis) ? 'ask' : decision;
}

/**
 * 该权限判定下,这个工具**该不该出现在发给模型的清单里**(2026-11-05 立)。
 *
 * 为什么需要这一格:`checkPermission` 只在调用时生效,而下发给模型的 tools 清单是整份注册表
 * —— 于是无头会话(结构性 `approverAvailable:false`)会反复调用它**永远执行不了**的工具
 * (自主派发环实测 `run_command` 40 次、几乎全 success:false,每次烧掉一整轮迭代)。
 * 判据仍归 `checkPermission` 那一份,本函数只做"三档 → 广告与否"的投影,不重算权限。
 *
 * 真值表(成对,不许合并):
 *  · `allow`            ⇒ 广告(两档同)
 *  · `deny`             ⇒ 不广告(两档同:白名单外 / plan 档写类 / 黑名单命中,都结构上不可能执行)
 *  · `ask` + 有人可问    ⇒ 广告(人会在确认窗上答)
 *  · `ask` + 没人可问    ⇒ 不广告(没人会答 ⇒ 这一枚永远 denied)
 * `nobodyToAsk` 的取值纪律:只有当会话**既声明没有审批人、又没有 `--allow-dangerous`** 时才为 true;
 * 开了旁路档时危险工具是真能执行的,摘掉它就是削能力。
 */
export function isAdvertisableDecision(
  decision: PermissionDecision,
  nobodyToAsk: boolean,
): boolean {
  if (decision === 'allow') return true;
  if (decision === 'deny') return false;
  return !nobodyToAsk;
}

/**
 * 仅规则判定(2 参重载的**带上下文**版本):执行漏斗在无租约时用它 ——
 * 2 参重载没有第 4 参位,内容匹配(`matchSources` + 入参)只能从这里进。
 */
export function checkPermissionRules(
  toolName: string,
  rules: PermissionRules | undefined,
  aliases?: readonly string[],
  context?: RuleMatchContext,
): PermissionCheckResult {
  const decision = matchRulesOnly(toolName, rules, aliases, context);
  if (decision === 'deny') {
    const names = aliases && aliases.length > 0 ? [toolName, ...aliases] : [toolName];
    return {
      allowed: false,
      reason: anyRuleMatches(rules?.deny, names, context, 'assume-miss')
        ? `工具 ${toolName} 在 --disallowed-tools 黑名单中`
        : `工具 ${toolName} 不在 --tools 白名单中`,
    };
  }
  return { allowed: true };
}

export function checkPermission(
  toolName: string,
  rules?: PermissionRules,
  aliases?: readonly string[],
): PermissionCheckResult;
export function checkPermission(
  toolName: string,
  rules: PermissionRules | undefined,
  mode: PermissionMode,
  dangerLevel: 'read' | 'write' | 'dangerous',
  permissionAxis?: EffectScopeCarrier,
  aliases?: readonly string[],
  context?: RuleMatchContext,
): PermissionDecision;
export function checkPermission(
  toolName: string,
  rules?: PermissionRules,
  // 第 3 参在两档重载里同格复用:4 参档是 mode,2 参档是**旧名别名**(实现签名取并集,
  // 按类型分流)。这样 2 参档可在不改 4 参调用点的前提下把新旧两名并查带进来。
  mode?: PermissionMode | readonly string[],
  dangerLevel?: 'read' | 'write' | 'dangerous',
  permissionAxis?: EffectScopeCarrier,
  aliases?: readonly string[],
  context?: RuleMatchContext,
): PermissionCheckResult | PermissionDecision {
  const modeAliases = mode !== undefined && typeof mode !== 'string' ? mode : undefined;
  // 4 参数重载:mode-aware 决策
  if (typeof mode === 'string' && dangerLevel !== undefined) {
    return decideWithMode(toolName, rules, mode, dangerLevel, permissionAxis, aliases, context);
  }
  // 2 参数重载(可选旧名别名):仅规则匹配(向后兼容)
  return checkPermissionRules(toolName, rules, modeAliases, context);
}

/**
 * 租约放宽的**唯一落点**(强制:任何消费点都不得自己写 `if (lease) return 'allow'`)。
 *
 * 三条判序按安全性排序,顺序本身是判据:
 *  1. 只有 `'ask'` 可能被放宽 —— `'deny'`(黑名单 / 不在白名单)**永远**赢,
 *     所以租约放宽的是"是否还要人批准",结构上放宽不了"能不能做";
 *  2. `dangerLevel === 'dangerous'` 一律不放宽(AGENTS §8 高危清单仍在);
 *  3. 到期/撤销/轮次/次数/能力覆盖/**槽位指纹(摘要)**的判定全部委托给
 *     `resolveLeaseRelaxationDetail` —— 一份实现,不在这里再算一遍时间比较或摘要比对。
 *
 * `lease` 为 null/undefined、或租约未做摘要绑定且未提供 `invocationContent` 时
 * **逐字返回原 decision**,即默认档行为不变。
 */
interface LeaseApplyResult {
  decision: PermissionDecision;
  /** true = 该槽位摘要绑定而调用内容已漂移:旧批准失效,待再审(不并入"从未批准")。 */
  contentDrifted?: boolean;
}

function applyLeaseToDecision(
  decision: PermissionDecision,
  toolName: string,
  dangerLevel: 'read' | 'write' | 'dangerous',
  lease?: PermissionLease | null,
  invocationContent?: string | null,
): LeaseApplyResult {
  if (decision !== 'ask') return { decision };
  const applied = resolveLeaseRelaxationDetail(lease ?? null, toolName, dangerLevel, invocationContent ?? null);
  if (!applied) return { decision };
  if (applied.contentDrifted) return { decision: 'ask', contentDrifted: true };
  noteLeaseCall(applied.lease, toolName);
  return { decision: 'allow' };
}

/**
 * 带租约的 mode-aware 判定(与 `checkPermission` 4 参重载同一份 `decideWithMode`,
 * 只是把结果再交给 `applyLeaseToDecision`)。无租约时与旧实现等价;
 * `invocationContent` 只对摘要绑定的槽位生效,缺省 ⇒ 走旧语义。
 */
export function checkPermissionWithLease(
  toolName: string,
  rules: PermissionRules | undefined,
  mode: PermissionMode,
  dangerLevel: 'read' | 'write' | 'dangerous',
  lease?: PermissionLease | null,
  invocationContent?: string | null,
  permissionAxis?: EffectScopeCarrier,
  context?: RuleMatchContext,
): PermissionDecision {
  const base = decideWithMode(toolName, rules, mode, dangerLevel, permissionAxis, undefined, context);
  // 租约与 `--allow-dangerous` 是同一类档:**都是替人预先回答**。契约声明过"必须由人批准"
  // (D142 的 `humanApprovalMandated`,判据只那一份)⇒ 这一格不交给租约放宽,与 danger-gate
  // 里 flag 不得放行同形。契约缺席 ⇒ 下面逐字走改前那条路径。
  if (humanApprovalMandated(permissionAxis)) return base;
  return applyLeaseToDecision(base, toolName, dangerLevel, lease, invocationContent).decision;
}

/**
 * 带租约的"仅规则"判定 —— 执行漏斗(`executeToolCall`)用它,因为该处**同时**知道
 * 工具清单判定与 dangerLevel,而这两者在旧 2 参重载里拿不到一起。
 * 无租约 ⇒ 走 `matchRulesOnly` 原路径(返回体逐字同旧实现)。
 */
export interface LeaseAwareCheckResult extends PermissionCheckResult {
  /** true = 这一格仍需人来批准(租约没覆盖到 / 已到期 / 属高危 / 内容已漂移) */
  requiresApproval?: boolean;
  /** true = 本次放行来自租约(审计与 UI 披露读它,不读它 = 来自旧语义) */
  viaLease?: boolean;
  /**
   * 只在摘要维度出现:`'content-drifted'` = 该槽位曾被批准、调用内容已变、待再审。
   * 与 `requiresApproval:true 且无本字段`(该槽从未有过批准记录)必须可区分 ——
   * 前者要向用户披露"这一条被改过",后者是常规首次征询,处置动作不同。
   */
  approvalState?: 'content-drifted';
}

export function checkRulesWithLease(
  toolName: string,
  rules: PermissionRules | undefined,
  dangerLevel: 'read' | 'write' | 'dangerous',
  lease?: PermissionLease | null,
  invocationContent?: string | null,
  aliases?: readonly string[],
  context?: RuleMatchContext,
): LeaseAwareCheckResult {
  // 无租约 ⇒ 直接交回旧实现,返回体形状与改造前逐字相同(默认档不变的第一道保证)
  if (!lease) return checkPermissionRules(toolName, rules, aliases, context);
  const base = matchRulesOnly(toolName, rules, aliases, context);
  const applied = applyLeaseToDecision(base, toolName, dangerLevel, lease, invocationContent);
  const decision = applied.decision;
  if (decision === 'deny') {
    const names = aliases && aliases.length > 0 ? [toolName, ...aliases] : [toolName];
    return {
      allowed: false,
      requiresApproval: false,
      reason: anyRuleMatches(rules?.deny, names, context, 'assume-miss')
        ? `工具 ${toolName} 在 --disallowed-tools 黑名单中`
        : `工具 ${toolName} 不在 --tools 白名单中`,
    };
  }
  if (applied.contentDrifted) {
    return {
      allowed: true,
      requiresApproval: true,
      viaLease: false,
      approvalState: 'content-drifted',
      reason: '租约批准过的命令内容已变(摘要不符),旧批准失效,需重新审核',
    };
  }
  return {
    allowed: true,
    requiresApproval: decision === 'ask',
    viaLease: base === 'ask' && decision === 'allow',
  };
}

/** 合并 PermissionRules(后者覆盖前者,deny/ask 取并集,mode 后者覆盖) */
export function mergePermissions(
  base?: PermissionRules,
  override?: PermissionRules,
): PermissionRules | undefined {
  if (!base && !override) return undefined;
  if (!base) return override;
  if (!override) return base;
  const allow = override.allow ?? base.allow;
  const denySet = new Set([...(base.deny ?? []), ...(override.deny ?? [])]);
  const askSet = new Set([...(base.ask ?? []), ...(override.ask ?? [])]);
  return {
    allow: allow ? Array.from(allow) : undefined,
    deny: Array.from(denySet),
    ask: Array.from(askSet),
    mode: override.mode ?? base.mode,
  };
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
