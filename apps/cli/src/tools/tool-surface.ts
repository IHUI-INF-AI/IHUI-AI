// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具面切分(Tool Surface) —— 把"注册表里的全部工具"切成
 * 「常驻 schema 集」与「延迟目录集」,并产出目录文本。
 *
 * 判据单一来源:`shouldDeferTool`(defer-policy.ts)。本文件只做形状投影,
 * 不另写第二套"哪些工具算低频"的判断。
 *
 * 第四十二轮扩了两件事(此前这块只管"常驻/延迟"二分):
 *
 *   ① **预算**。工具超过 40 枚时,常驻面不再无限膨胀 —— 全量塞给模型不只是烧 token,
 *      还会让它选错(候选越多,判别负担越重)。超出的进目录,仍可被 tool_search 找到。
 *      危险工具与 tool_search 自身**永不因预算出局**:前者是安全底线,后者是目录的唯一开口。
 *
 *   ② **弃用生命周期**。声明了 `deprecation` 的工具默认不进常驻面(仍留在目录里、仍可显式调用,
 *      并标出"建议用 X"),避免"旧工具还挂在最显眼的位置,新工具没人用"。
 *
 * 两个动作都产出点名清单(`droppedByBudget` / `deprecatedHidden`),不许静默挤掉任何工具
 * (§0.9 静默 = 没判)。
 */

import type { Tool } from './index.js';
import { shouldDeferTool } from './defer-policy.js';
import { isToolExamplesEnabled, renderToolExampleBlock } from './tool-examples.js';

/** `tool_search` 自身不允许被延迟:它是延迟目录的**唯一开口**,延迟它等于把钥匙锁进箱子。 */
const TOOL_SEARCH_NAME = 'tool_search';

/** 目录单行描述的最大字符数。取 60:一行目录只承担"要不要进一步检索"的判断,超出的细节由命中后的完整 schema 提供。 */
const CATALOGUE_DESCRIPTION_MAX = 60;

/** 常驻面默认上限(第四十二轮)。40 是经验值:再往上,模型选错的收益已经超过多看到几枚 schema 的收益。 */
export const DEFAULT_TOOL_SURFACE_BUDGET = 40;

/**
 * 会话级"最近使用"记录(第四十二轮)。
 *
 * 用途只有一个:预算不够时,优先保住**这台会话真的在用**的工具,而不是按注册序从后往前砍。
 * 容量 20 是够用的 —— 一次会话真正常用到的工具很难超过这个数,超出的部分本来就是
 * "偶发用一次",让它走目录检索更划算。
 */
const RECENTLY_USED_LIMIT = 20;
const recentlyUsedTools = new Set<string>();

/** 执行一次工具后登记(由 `executeToolCall` 的 noteToolUsage 回调转调;失败也登记 —— 失败说明模型在试它)。 */
export function recordToolSurfaceUsage(name: string): void {
  if (!name) return;
  recentlyUsedTools.delete(name);
  recentlyUsedTools.add(name);
  if (recentlyUsedTools.size > RECENTLY_USED_LIMIT) {
    const oldest = recentlyUsedTools.values().next().value;
    if (typeof oldest === 'string') recentlyUsedTools.delete(oldest);
  }
}

/** 只读快照(测试与会话之间不共享可变引用) */
export function recentlyUsedSnapshot(): ReadonlySet<string> {
  return new Set(recentlyUsedTools);
}

/** 清空(测试用;生产不在会话之间清,进程即会话) */
export function resetRecentlyUsedTools(): void {
  recentlyUsedTools.clear();
}
/** 工具弃用声明 */
export interface ToolDeprecation {
  /** 从哪个版本/时间起弃用(自由文本,只用于展示) */
  since?: string;
  /** 建议改用的工具名 */
  replacement?: string;
  /** 为什么弃用 */
  reason?: string;
}

export interface ToolSurface {
  /** 常驻 prompt 的工具(完整 schema 会逐条渲染) */
  promptTools: Tool[];
  /** 延迟工具(只出现在目录里,不带参数 schema) */
  deferred: Tool[];
  /** 目录文本:每行「名字 — 一句话描述」,不含参数 schema */
  catalogueText: string;
  /** 因预算被挤进目录的工具名(可观测;不是"不存在",是"不在常驻面") */
  droppedByBudget: string[];
  /** 因弃用被移出常驻面的工具名 */
  deprecatedHidden: string[];
}

export interface ToolSurfaceOptions {
  /** 会话级已揭示集合(命中即回到常驻面) */
  revealed?: ReadonlySet<string>;
  /** 常驻面上限;0 或 undefined 走默认 `DEFAULT_TOOL_SURFACE_BUDGET`,-1 = 不限 */
  budget?: number;
  /** 本会话最近使用过的工具(预算内优先保留) */
  recentlyUsed?: ReadonlySet<string>;
  /** 显式允许进入常驻面的弃用工具(缺省:弃用工具一律只进目录) */
  allowDeprecated?: ReadonlySet<string>;
}

/**
 * 稳定前缀 —— 与工具集合**无关**的固定文本。
 *
 * 它刻意不列举任何工具名/参数:工具集只会改变前缀**之后**的段落,
 * 于是同一会话里插件/MCP 增删工具不会移动前缀字节(缓存友好)。
 */
export function renderStablePrefix(): string {
  return `你是一个强大的编码助手。你可以使用工具来完成任务。

## 工具调用格式

当需要使用工具时,在回复中输出以下格式的代码块:

\`\`\`tool_call
{"name":"工具名","arguments":{"参数名":"参数值"}}
\`\`\`

可以连续调用多个工具(每个占一个代码块)。工具执行后,结果会以 user 消息形式返回,你可以继续处理。

当任务完成或无需工具时,正常回复即可(不包含 tool_call 块)。

## 注意事项

- 优先使用工具获取信息,不要猜测文件内容
- 文件路径相对于工作区根目录
- 一次只调用必要的工具,避免冗余操作
- 修改/创建文件必须使用 edit_file / write_file 工具,禁止通过 run_command 执行内嵌脚本(如 node -e / sed -i)改文件——跨 shell 引号转义极易失败且错误不易察觉
- 声称完成前,用 read_file 复核关键改动确实落盘`;
}

/** 一句话描述:取第一句,截断到上限;不含参数 schema。 */
function oneLineDescription(description: string): string {
  const firstLine = description.split(/\r?\n/, 1)[0] ?? '';
  const firstSentence = firstLine.split(/[。.!?！？]/, 1)[0] ?? firstLine;
  const text = firstSentence.trim();
  if (text.length <= CATALOGUE_DESCRIPTION_MAX) return text;
  return `${text.slice(0, CATALOGUE_DESCRIPTION_MAX - 1)}…`;
}

/** 工具是否声明了弃用 */
export function isDeprecatedTool(tool: Pick<Tool, 'deprecation'>): boolean {
  return tool.deprecation !== undefined;
}

/** 一句弃用提示(调用该工具时注入;没有弃用声明就返回 null) */
export function deprecationNotice(tool: Pick<Tool, 'name' | 'deprecation'>): string | null {
  const d = tool.deprecation;
  if (!d) return null;
  const parts = [`工具 ${tool.name} 已弃用`];
  if (d.reason) parts.push(`原因:${d.reason}`);
  if (d.replacement) parts.push(`请改用 ${d.replacement}`);
  return parts.join(';');
}

/** 目录里的弃用标记 */
function catalogueSuffix(tool: Tool): string {
  if (!tool.deprecation) return '';
  return tool.deprecation.replacement ? ` ⚠已弃用 → ${tool.deprecation.replacement}` : ' ⚠已弃用';
}

/** 必须常驻的工具:进了目录就等于坏了(安全或结构性依赖) */
function isPinned(tool: Tool): boolean {
  return tool.name === TOOL_SEARCH_NAME || tool.dangerLevel === 'dangerous';
}

/**
 * 切分工具面。
 *
 * 顺序(优先级从高到低):
 *   1. pinned(`tool_search` / 危险工具)—— 永不因预算出局
 *   2. 本可常驻、且最近用过 / 被显式揭示的工具
 *   3. 其余本可常驻的工具,按注册序
 * 超预算者进目录,并记进 `droppedByBudget`。
 *
 * @param tools  注册表顺序(保持原序:常驻集的渲染顺序与注册顺序一致,便于人读核对)
 */
export function buildToolSurface(
  tools: readonly Tool[],
  opts: ToolSurfaceOptions = {},
): ToolSurface {
  const revealed = opts.revealed ?? new Set<string>();
  const recentlyUsed = opts.recentlyUsed ?? recentlyUsedSnapshot();
  const allowDeprecated = opts.allowDeprecated ?? new Set<string>();
  const budget = opts.budget === -1 ? Infinity : opts.budget ?? DEFAULT_TOOL_SURFACE_BUDGET;

  const promptTools: Tool[] = [];
  const deferred: Tool[] = [];
  const droppedByBudget: string[] = [];
  const deprecatedHidden: string[] = [];

  // 弃用优先判:未显式允许 / 未揭示的弃用工具,一律只进目录(仍可被 tool_search 找到)
  const deprecatedOnly: Tool[] = [];
  const exempt: Tool[] = [];
  const candidates: Tool[] = [];
  const pinned: Tool[] = [];

  for (const tool of tools) {
    if (isDeprecatedTool(tool) && !allowDeprecated.has(tool.name) && !revealed.has(tool.name)) {
      deprecatedOnly.push(tool);
      deprecatedHidden.push(tool.name);
      continue;
    }
    if (isPinned(tool)) {
      pinned.push(tool);
      continue;
    }
    if (!shouldDeferTool(tool.name, tool, revealed)) {
      // 被显式揭示的工具**不占预算**:揭示的语义是"我已经要看它了",
      // 预算再把它砍掉,就把"揭示"变成了假的。最近用过只提高保留优先级(仍占预算)。
      if (revealed.has(tool.name)) exempt.push(tool);
      else candidates.push(tool);
      continue;
    }
    deferred.push(tool);
  }

  // 预算只约束"默认常驻、既没被揭示也没被允许"的普通工具。
  // pinned（安全/结构底线）与 exempt（已揭示 —— 用户已经明确要看）都**不占**预算：
  // 它们的数量由各自的机制约束（危险级别、揭示字节预算），不该被这里的 40 顺手砍掉。
  const capacity = budget === Infinity ? Infinity : budget;
  const priority = (tool: Tool): number => (recentlyUsed.has(tool.name) ? 0 : 1);
  const ordered = [...candidates].sort((a, b) => {
    const pa = priority(a);
    const pb = priority(b);
    if (pa !== pb) return pa - pb;
    return tools.indexOf(a) - tools.indexOf(b);
  });
  for (const tool of ordered) {
    if (promptTools.length < capacity) {
      promptTools.push(tool);
    } else {
      deferred.push(tool);
      droppedByBudget.push(tool.name);
    }
  }

  // 常驻面按注册序排(优先级只决定"谁进",不搅乱阅读顺序)
  promptTools.push(...pinned, ...exempt);
  promptTools.sort((a, b) => tools.indexOf(a) - tools.indexOf(b));

  const deferredAll = [...deprecatedOnly, ...deferred].sort((a, b) => tools.indexOf(a) - tools.indexOf(b));
  const catalogueText = deferredAll
    .map((tool) => `- ${tool.name} — ${oneLineDescription(tool.description)}${catalogueSuffix(tool)}`)
    .join('\n');

  return {
    promptTools,
    deferred: deferredAll,
    catalogueText,
    droppedByBudget: droppedByBudget.sort(),
    deprecatedHidden: deprecatedHidden.sort(),
  };
}

/** 单枚工具的完整 schema 文本(与 buildSystemPrompt 的渲染同形,供 tool_search 命中后返回)。 */
export function renderToolSchema(tool: Tool): string {
  const params = Object.entries(tool.parameters)
    .map(([name, p]) => {
      const req = tool.required.includes(name) ? ' (必填)' : '';
      const enumStr = p.enum ? ` 可选值: ${p.enum.join('|')}` : '';
      return `    - ${name}: ${p.type}${req} — ${p.description}${enumStr}`;
    })
    .join('\n');
  // 示例与参数同源、同预算：命中后返回的这份 schema 里也带示例，
  // 否则模型 Modal 拿到参数说明仍不知道「什么时候该填哪个可选参数」。
  const examples = isToolExamplesEnabled()
    ? renderToolExampleBlock(tool.name, { examples: tool.inputExamples ?? [] })
    : '';
  const deprecated = deprecationNotice(tool);
  return `### ${tool.name}\n${tool.description}\n参数:\n${params}${examples}${deprecated ? `\n${deprecated}` : ''}`;
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
