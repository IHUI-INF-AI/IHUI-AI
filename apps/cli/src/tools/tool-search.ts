// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具检索(Tool Search) —— 延迟工具目录的唯一开口。
 *
 * 设计取向:
 *   - 不引第三方检索库:工具名与描述都是**短文本**,大小写不敏感的子串 + 分词打分
 *     足够覆盖"我记得有个叫 xxx 的工具"这种真实查询;引入 BM25/向量库会把启动成本
 *     和离线可用性拖进反方向。
 *   - 命中即揭示:`revealed` 是**会话局部** Set,由调用方(setupAgentTools)持有,
 *     不落盘、不做全局单例 —— 否则同一进程里的两个会话会互相污染工具面。
 *   - 空结果不报错:列出可检索的延迟工具名,让模型改词再试(报错只会让它放弃)。
 */

import { listTools, type Tool, type ToolResult, type ToolContext } from './index.js';
import { renderToolSchema } from './tool-surface.js';
import { shouldDeferTool } from './defer-policy.js';
import { suggestToolNames } from './tool-name-resolve.js';
import type { ToolEmbedder } from './tool-embedding.js';
import {
  TOOL_VECTOR_NEIGHBOR_MIN_COSINE,
  TOOL_VECTOR_NEIGHBOR_RELATIVE,
  TOOL_VECTOR_TAKEOVER_MAX,
  TOOL_VECTOR_TAKEOVER_MIN_COSINE,
  cosineSimilarity,
  toolEmbeddingsEnabled,
  vectorScoreForCosine,
} from './tool-vectors.js';

const TOOL_SEARCH_TOOL_NAME = 'tool_search';

/**
 * `top_k` 默认 5 的理由:
 * 命中工具的完整 schema 平均 200-600 字符,5 枚约 1-3k 字符,在单轮预算内可接受;
 * 再高会把"检索"变成"又塞一份小工具表",延迟装载的收益被抵消。
 */
const DEFAULT_TOP_K = 5;
const MAX_TOP_K = 20;

/**
 * 揭示预算(字节,2026-11-28 立)。
 *
 * 立因:`revealed` 只增不减 —— 实测 15 次检索揭示 63 枚后，默认面从 15,475B 涨到 25,378B
 * (+64%)，延迟装载的收益被"越检索越常驻"吃掉一半。长会话里这条曲线没有上限。
 *
 * 口径:只对**本来就会被延迟**的工具计费(`deferLoading`/dangerous 决定);常驻工具被命中
 * 不占额度、留着也不花钱。预算满时按**最久未命中**回收，当前这次命中的一律不动。
 * 被回收的工具**仍可按名直接调用**(注册表里没删)，只是参数 schema 不再占前缀。
 */
export const REVEAL_BUDGET_BYTES = 6000;

/**
 * 按字节预算回收最久未命中的揭示项。
 *
 * @param revealed 会话级已揭示集合(原地修改)
 * @param keep     本次刚命中的名字:无论如何不许回收 —— 回收刚给出去的 schema 等于白检索
 * @param budget   预算字节数(缺省即 `REVEAL_BUDGET_BYTES`)
 * @returns 被回收的工具名(供回给模型一句可核对的说明)
 */
function pruneRevealed(
  revealed: Set<string>,
  tools: readonly Tool[],
  keep: ReadonlySet<string>,
  budget: number,
): string[] {
  const byName = new Map(tools.map((tool) => [tool.name, tool] as const));
  const costOf = (name: string): number => {
    const tool = byName.get(name);
    return tool === undefined ? 0 : renderToolSchema(tool).length;
  };
  const isDeferred = (name: string): boolean => {
    const tool = byName.get(name);
    return tool === undefined ? false : shouldDeferTool(tool.name, tool);
  };
  let total = 0;
  for (const name of revealed) total += isDeferred(name) ? costOf(name) : 0;
  const evicted: string[] = [];
  if (total <= budget) return evicted;
  for (const name of [...revealed]) {
    if (total <= budget) break;
    if (keep.has(name)) continue;
    if (!isDeferred(name)) {
      // 常驻工具本来就不花钱:顺手清掉，避免集合无限长。
      revealed.delete(name);
      continue;
    }
    revealed.delete(name);
    total -= costOf(name);
    evicted.push(name);
  }
  return evicted;
}

export interface ToolSearchOptions {
  /** 会话级已揭示集合(命中后写入) */
  revealed: Set<string>;
  /** 工具来源(测试注入用;缺省取全局注册表 `listTools()`) */
  tools?: () => readonly Tool[];
  /** 揭示预算(字节);缺省 `REVEAL_BUDGET_BYTES`。测试用注入，生产不传。 */
  revealBudgetBytes?: number;
  /** 语义向量通道（第五轮）；不注入＝纯词法，零网络、零行为变化。 */
  embed?: ToolEmbedder;
}

export interface ToolSearchHit {
  tool: Tool;
  score: number;
}

const NAME_EXACT_SCORE = 100;
const NAME_SUBSTRING_SCORE = 60;
const DESCRIPTION_SUBSTRING_SCORE = 25;
const NAME_TOKEN_SCORE = 10;
const DESCRIPTION_TOKEN_SCORE = 4;
/** CJK 二元组:中文没有空格分词,整串"合并分支"在描述里常不连续出现,用二元组兜住。 */
const CJK_GRAM_SCORE_NAME = 6;
const CJK_GRAM_SCORE_DESCRIPTION = 3;
/** 二元组分数的上限:防止一句长中文(十几个二元组)靠零散命中压过直接命中。 */
const CJK_GRAM_CAP = 12;
/**
 * 参数面(2026-11-28 立):查询里的"超时/偏移/行数"这类词只出现在**参数名/参数描述**里,
 * 名字与工具描述都不含 —— 旧打分对此完全瞎。权重压在描述命中(25/4)之下:
 * 参数只是佐证,不能盖过"名字/描述已明说"的工具。
 */
const PARAM_TOKEN_SCORE = 6;
const PARAM_DESCRIPTION_SCORE = 3;
const PARAM_CJK_GRAM_SCORE = 2;
/**
 * 示例面命中权重（2026-11-30）：低于参数名/参数描述，高于零。
 * 示例是"用户怎么说"的语料，不是工具的正式契约 —— 它帮召回，不许翻盘。
 */
const EXAMPLE_TOKEN_SCORE = 2;
const PARAM_SCORE_CAP = 10;

const CJK_CHAR = /[\u3400-\u4dbf\u4e00-\u9fff]/;

/**
 * 中文概念 → 英文词根(工具名里的实际用词)。**不是工具清单**,是词法桥:
 * 中文查询"剪贴板读取"里没有空格,整串既不命中名字也不命中描述;但"剪贴板→clipboard"
 * "读取→read"各自命中 `clipboard_read`。表只钉"中文说法 ↔ 英文实现用词"这一层,
 * 新增工具不需要登记;新增说法才需要加一行。
 */
const CJK_NAME_ALIASES: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['读取', ['read']],
  ['读', ['read']],
  ['写入', ['write']],
  ['写', ['write']],
  ['编辑', ['edit']],
  ['修改', ['edit']],
  ['删除', ['delete']],
  ['文件', ['file']],
  ['目录', ['dir', 'list']],
  ['搜索', ['search', 'grep']],
  ['查找', ['glob']],
  ['代码', ['code', 'grep']],
  ['合并', ['merge']],
  ['分支', ['branch']],
  ['提交', ['commit']],
  ['暂存', ['stash']],
  ['冲突', ['conflict']],
  ['标签', ['tag']],
  ['远端', ['remote']],
  ['日志', ['log']],
  ['差异', ['diff']],
  ['测试', ['test']],
  ['命令', ['command']],
  ['运行', ['run', 'exec']],
  ['执行', ['run', 'exec']],
  ['调试', ['debug']],
  ['断点', ['breakpoint']],
  ['终端', ['terminal']],
  ['浏览器', ['browser']],
  ['网页', ['browser', 'navigate']],
  ['页面', ['page']],
  ['点击', ['click']],
  ['截图', ['screenshot']],
  ['剪贴板', ['clipboard']],
  ['记忆', ['memory']],
  ['图谱', ['codegraph']],
  ['引用', ['reference', 'find']],
  ['定义', ['definition']],
  ['跳转', ['goto']],
  ['批量', ['batch']],
  ['预览', ['preview']],
  ['撤销', ['undo']],
  ['发布', ['release']],
  ['问题', ['issue']],
  ['代理', ['subagent', 'agent']],
  ['诊断', ['diagnostic']],
  ['重命名', ['rename']],
  ['符号', ['symbol']],
  ['会话', ['session']],
  ['安装', ['install']],
  ['并行', ['parallel']],
  ['子任务', ['subagent']],
  // ==== 动作词(2026-11-28):中文查询里的动词是分辨"同一族里哪一个"的关键 ====
  // 例:解决↔resolve、进入↔enter、打开↔open;没有这层,`打开终端` 会跟 `terminal_close` 同分。
  ['解决', ['resolve']],
  ['创建', ['create']],
  ['新建', ['create']],
  ['添加', ['add']],
  ['进入', ['enter']],
  ['退出', ['exit']],
  ['召回', ['recall']],
  ['保存', ['save']],
  ['打开', ['open', 'navigate', 'launch']],
  ['启动', ['launch', 'start']],
  ['查看', ['view', 'list', 'log']],
  ['历史', ['log', 'history']],
  ['待办', ['todo', 'pending']],
  // ==== 自然说法(2026-11-28 自然说法集暴露):同族工具同分时,只有意图词能分辨 ====
  // `看下有哪些分支` 与 `新开分支` 共享 "分支",差别全在 `看下/有哪些` 与 `新建`。
  ['看下', ['view', 'list']],
  ['有哪些', ['list']],
  ['列出', ['list']],
  ['列一下', ['list']],
  ['删掉', ['delete']],
  ['取回', ['pop', 'restore']],
  ['恢复', ['restore', 'pop']],
  ['状态', ['status']],
  ['工作区', ['status', 'worktree']],
  ['内容', ['file']],
  ['覆盖', ['write', 'overwrite']],
  ['单测', ['test']],
  ['跑', ['run', 'test']],
  ['存', ['save']],
  ['搜', ['search', 'recall']],
  ['建', ['create']],
  ['待', ['pending']],
  ['参数', ['param', 'parameter', 'describe']],
  ['找', ['glob', 'find']],
  ['代码里', ['grep']],
  ['代码里找', ['grep']],
  ['代码内容', ['grep']],
  ['文件名', ['glob']],
  ['工作树', ['worktree', 'enter']],
  ['新建工作树', ['worktree', 'enter']],
  ['退出工作树', ['worktree', 'exit']],
  ['提交差异', ['diff']],
  ['打个标签', ['tag', 'create']],
  ['截个图', ['screenshot']],
  ['点一下', ['click']],
  ['按钮', ['click', 'button']],
  ['放', ['write', 'put']],
  ['拿', ['read', 'get']],
  ['忘掉', ['forget']],
  ['说说', ['describe']],
  ['通过', ['decide', 'approve']],
  // ==== 业务域族(人事考勤 / 号池 / API 桥)====
  // 这些族默认延迟(见 defer-policy),延迟之后**只能靠检索找回**,所以中文说法必须先命中。
  // 2026-11-28 立:此前这几族无条件常驻,模型的检索退路并不成立;补词法桥才敢延。
  ['考勤', ['attendance']],
  ['打卡', ['check_in', 'punch']],
  ['签到', ['check_in']],
  ['签退', ['check_out']],
  ['补卡', ['punch', 'fix']],
  ['请假', ['leave']],
  ['休假', ['leave']],
  ['审批', ['approval', 'approve']],
  ['部门', ['department']],
  ['员工', ['employee']],
  ['人事', ['hr']],
  ['招聘', ['job']],
  ['岗位', ['job']],
  ['列表', ['list']],
  ['记录', ['records']],
  ['统计', ['stats']],
  ['号池', ['pool']],
  ['账号', ['account']],
  ['巡检', ['sweep']],
  ['重认证', ['reauth']],
  ['端点', ['endpoint', 'api']],
  ['说明', ['describe']],
  ['申请', ['submit']],
  ['改动', ['push']],
  ['接口', ['endpoint', 'api']],
  // ==== 参数语义(2026-11-28):这些词只出现在参数名/参数描述里 ====
  ['超时', ['timeout']],
  ['偏移', ['offset', 'skip']],
  ['行数', ['limit', 'lines']],
  ['限制', ['limit']],
  ['正则', ['pattern', 'regex']],
];

/**
 * 动作词根(2026-11-28 立):中文查询通常"动词在前、名词在后",动词才是区分
 * 同族实现的判据(`合并分支` vs `列出分支`)。命中名字时在原名命中分之上再加一档。
 */
const CJK_ACTION_ALIASES: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['合并', ['merge']],
  ['搜索', ['grep']],
  ['创建', ['create']],
  ['新建', ['create']],
  ['切换', ['switch']],
  ['解决', ['resolve']],
  ['进入', ['enter']],
  ['召回', ['recall']],
  ['打开', ['open', 'navigate']],
  ['读取', ['read']],
  ['写入', ['write']],
  ['编辑', ['edit']],
  ['删除', ['delete']],
  ['运行', ['run']],
  ['执行', ['exec', 'run']],
  ['保存', ['save']],
  ['启动', ['launch']],
  ['申请', ['submit']],
  ['看下', ['view', 'list']],
  ['有哪些', ['list']],
  ['列出', ['list']],
  ['删掉', ['delete']],
  ['取回', ['pop', 'restore']],
  ['状态', ['status']],
  ['单测', ['test']],
  ['跑', ['run', 'test']],
  ['存', ['save']],
  ['搜', ['search', 'recall']],
  ['建', ['create']],
  ['待', ['pending']],
  ['参数', ['describe']],
  ['找', ['find']],
  ['代码里', ['grep']],
  ['代码里找', ['grep']],
  ['代码内容', ['grep']],
  ['文件名', ['glob']],
  ['差异', ['diff']],
  ['打个标签', ['tag', 'create']],
  ['截个图', ['screenshot']],
  ['点一下', ['click']],
  ['按钮', ['click']],
  ['放', ['write']],
  ['拿', ['read']],
  ['忘掉', ['forget']],
  ['说说', ['describe']],
  ['通过', ['decide']],
  ['新建工作树', ['worktree', 'enter']],
  ['退出工作树', ['worktree', 'exit']],
  ['预览', ['preview']],
  ['安装', ['install']],
];
const ACTION_NAME_SCORE = 6;
/** 英文查询词本身就是动作词根时同样加档(`merge branch` 与 `合并分支` 对齐)。 */
const ACTION_ROOTS = new Set(CJK_ACTION_ALIASES.flatMap(([, terms]) => terms));
/** 跨域护栏:`gh_pr_*` 是 PR 专用族,查询里没有 PR 语义时不该压过 git 原生实现。 */
const PR_TOOL_PREFIX = 'gh_pr_';
const PR_QUERY = /(pr|pull|request|github|合并请求)/;
/** 破坏性族:`delete_*` 只能在查询明说要删除时参选(`查找文件` 不该由 delete_file 夺冠)。 */
const DESTRUCTIVE_TOOL_PREFIX = /^(delete|remove)_/;
const DESTRUCTIVE_QUERY = /(删除|删掉|删|delete|remove)/;
/** 写族:`edit_` 与 `write_` 族只在查询带写语义时才该夺冠(`查找文件` 不该由 edit_file 夺冠)。 */
const MUTATING_TOOL_PREFIX = /^(edit|write)_/;
const MUTATING_QUERY = /(编辑|修改|写入|写|新增|edit|write|modify)/;
/**
 * 短语 → 规范工具(2026-11-28):少数查询的意图是**整句**而不是词根组合,
 * 例如"文件名"就该是 glob、"搜索代码内容"就该是 grep。只有整句命中才给分,
 * 不做模糊匹配 —— 这类表是兜底,不应该扩张成工具清单。
 */
const CJK_TOOL_HINTS: ReadonlyArray<readonly [string, string]> = [
  ['找文件', 'glob'],
  ['文件名', 'glob'],
  ['搜索代码内容', 'grep'],
  ['超时', 'run_command'],
];
const TOOL_HINT_SCORE = 16;

/** 把中文串切成二元组(只保留"两字都是汉字"的相邻对);英文/数字不参与。 */
function cjkBigrams(token: string): string[] {
  const chars = Array.from(token);
  const grams: string[] = [];
  for (let i = 0; i + 1 < chars.length; i += 1) {
    const a = chars[i];
    const b = chars[i + 1];
    if (a !== undefined && b !== undefined && CJK_CHAR.test(a) && CJK_CHAR.test(b)) grams.push(a + b);
  }
  return grams;
}

/** 单字"写"的歧义护栏（第七轮）：闲聊"帮我写一首诗/写篇文章"里"写"只是动词，
 *  不该把 write 族当成对口工具灌进 hits；只有查询里出现写目标（文件/内容/代码/文本/
 *  文档/正文/覆盖/保存/写入/写到/写进）时才认这条别名。 */
const WRITE_TARGET = /(文件|内容|代码|文本|文档|正文|覆盖|保存|写入|写到|写进)/;

/** 中文 token 命中的英文词根(去重);纯英文 token 返回空(它自己就是词根)。 */
function aliasTermsFor(token: string): string[] {
  if (!CJK_CHAR.test(token)) return [];
  const terms: string[] = [];
  for (const [zh, en] of CJK_NAME_ALIASES) {
    if (zh === '写' && !WRITE_TARGET.test(token)) continue;
    if (token.includes(zh)) terms.push(...en);
  }
  return Array.from(new Set(terms));
}

/** 中文 token 里的动作词根(只用于"名字命中加档",不参与描述/参数面)。
 *  纯英文 token 若本身是动作词根(merge/read/…)也原样返回。 */
function actionTermsFor(token: string): string[] {
  if (!CJK_CHAR.test(token)) return ACTION_ROOTS.has(token) ? [token] : [];
  const terms: string[] = [];
  for (const [zh, en] of CJK_ACTION_ALIASES) {
    if (token.includes(zh)) terms.push(...en);
  }
  return Array.from(new Set(terms));
}

/** 分词:空白与常见标点切开;保留原词,便于中文整词子串命中。
 * 中文与英文/数字相邻处也切开("创建PR" → "创建"+"pr"),否则混合串会整体落空。 */
function tokenizeQuery(query: string): string[] {
  const normalized = query
    .toLowerCase()
    .replace(/([\u3400-\u4dbf\u4e00-\u9fff])([a-z0-9])/g, '$1 $2')
    .replace(/([a-z0-9])([\u3400-\u4dbf\u4e00-\u9fff])/g, '$1 $2');
  return normalized
    .split(/[\s,，;；:：/|()[\]{}"'`]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
}

/** 参数面文本(参数名 + 参数描述):"超时"只出现在 `timeout` 的说明里，靠它才找得到 run_command。 */
function parameterText(tool: Pick<Tool, 'parameters'>): { keys: string; text: string } {
  const keyParts: string[] = [];
  const descParts: string[] = [];
  for (const [key, schema] of Object.entries(tool.parameters ?? {})) {
    keyParts.push(key.toLowerCase());
    const description = (schema as { description?: unknown })?.description;
    if (typeof description === 'string' && description.length > 0) {
      descParts.push(description.toLowerCase());
    }
  }
  return { keys: keyParts.join(' '), text: `${keyParts.join(' ')} ${descParts.join(' ')}` };
}

/**
 * 示例面文本（2026-11-30）：把已注入的 tool use examples 并进检索语料。
 *
 * 立因：用户不会用 schema 的词说话。他要"把这段在好几处都换掉"，`edit_file` 的
 * description 里只有"replace_all"这个英文参数名，词法桥够不到；而示例里的
 * 「多处替换 / replace_all」正是这种说法的落点。示例是数据，谁有示例谁多一条召回腿。
 *
 * 只取 `when` + 入参的键名（不取长文本值，避免把示例里的样板内容当关键词）。
 * 来源只认 `tool.inputExamples`（注册入口注入），无则为空 —— 不在检索层二次查表。
 */
function exampleText(tool: Pick<Tool, 'inputExamples'>): string {
  const examples = tool.inputExamples ?? [];
  if (examples.length === 0) return '';
  const parts: string[] = [];
  for (const example of examples) {
    parts.push(example.when.toLowerCase());
    parts.push(Object.keys(example.input).join(' ').toLowerCase());
  }
  return parts.join(' ');
}

/** 单条查询对单枚工具的得分(大小写不敏感)。 */
function scoreTool(tool: Pick<Tool, 'name' | 'description' | 'parameters' | 'inputExamples'>, query: string): number {
  const q = query.trim().toLowerCase();
  if (q === '') return 0;
  const name = tool.name.toLowerCase();
  const description = tool.description.toLowerCase();
  const params = parameterText(tool);
  const examples = exampleText(tool);
  let score = 0;
  if (name === q) score += NAME_EXACT_SCORE;
  else if (name.includes(q)) score += NAME_SUBSTRING_SCORE;
  if (description.includes(q)) score += DESCRIPTION_SUBSTRING_SCORE;
  let paramScore = 0;
  let aliasNameHits = 0;
  for (const token of tokenizeQuery(q)) {
    const nameHit = name.includes(token);
    const descriptionHit = description.includes(token);
    if (nameHit) score += NAME_TOKEN_SCORE;
    if (descriptionHit) score += DESCRIPTION_TOKEN_SCORE;
    if (!nameHit && !descriptionHit) {
      if (params.keys.includes(token)) paramScore += PARAM_TOKEN_SCORE;
      else if (params.text.includes(token)) paramScore += PARAM_DESCRIPTION_SCORE;
      else if (examples.includes(token)) paramScore += EXAMPLE_TOKEN_SCORE;
    }
    // 整串不命中时退回二元组:中文查询"合并分支"在描述里找不到整串,但"合并""分支"都在。
    if (!nameHit && !descriptionHit) {
      let gramScore = 0;
      for (const gram of new Set(cjkBigrams(token))) {
        if (name.includes(gram)) gramScore += CJK_GRAM_SCORE_NAME;
        else if (description.includes(gram)) gramScore += CJK_GRAM_SCORE_DESCRIPTION;
        else if (params.text.includes(gram)) paramScore += PARAM_CJK_GRAM_SCORE;
      }
      score += Math.min(gramScore, CJK_GRAM_CAP);
    }
    // 词法桥:中文 token 里的概念词回落到英文词根("剪贴板读取" ⇒ clipboard + read)。
    const actionTerms = actionTermsFor(token);
    for (const term of aliasTermsFor(token)) {
      if (name.includes(term)) {
        aliasNameHits += 1;
        score += NAME_TOKEN_SCORE + (actionTerms.includes(term) ? ACTION_NAME_SCORE : 0);
      } else if (description.includes(term)) score += DESCRIPTION_TOKEN_SCORE;
      else if (params.text.includes(term)) paramScore += PARAM_TOKEN_SCORE;
    }
    if (!CJK_CHAR.test(token)) {
      for (const term of actionTerms) if (name.includes(term)) score += ACTION_NAME_SCORE;
    }
  }
  // 词法桥命中名字的**词根条数**做极小加成:同分时偏向"动词+名词都落在名字里"的专用工具
  // (`合并分支`→git_merge 命中 merge+branch,而非只命中 merge 的 gh_pr_merge)。
  const aliasNameBonus = Math.min(Math.max(aliasNameHits - 1, 0), 3);
  if (name.startsWith(PR_TOOL_PREFIX) && !PR_QUERY.test(q)) score -= 4;
  if (DESTRUCTIVE_TOOL_PREFIX.test(name) && !DESTRUCTIVE_QUERY.test(q)) score -= 4;
  if (MUTATING_TOOL_PREFIX.test(name) && !MUTATING_QUERY.test(q)) score -= 4;
  let hintBonus = 0;
  for (const [phrase, target] of CJK_TOOL_HINTS) {
    if (q.includes(phrase) && name === target) {
      hintBonus = TOOL_HINT_SCORE;
      break;
    }
  }
  // 参数面总分封顶:防止"参数多"的工具靠零散词堆分压过真正对口的工具。
  return score + aliasNameBonus + hintBonus + Math.min(paramScore, PARAM_SCORE_CAP);
}

/**
 * BM25 词法支路：与手工词法/概念桥并列，作为"混合检索"的第二路信号。
 *
 * 立因（2026-11-28）：纯子串+分词在"描述很长、关键词只出现一次"的工具上会
 * 被短描述工具压过；BM25 的 tf 饱和 + 文档长度归一 + 逆文档频率正好补这一格。
 * 权重刻意压到 1.0：它只改近分排序，不让长描述靠词频翻盘名字/概念桥的强命中。
 */
const BM25_K1 = 1.2
const BM25_B = 0.75
const BM25_WEIGHT = 1.0

function bm25Scores(
  tools: readonly Pick<Tool, 'name' | 'description' | 'parameters' | 'inputExamples'>[],
  query: string,
): Map<string, number> {
  const tokens = Array.from(new Set(tokenizeQuery(query.toLowerCase())))
  const docs = tools.map((tool) =>
    `${tool.name} ${tool.description} ${parameterText(tool)} ${exampleText(tool)}`.toLowerCase(),
  )
  const avgLength = docs.reduce((sum, doc) => sum + doc.length, 0) / Math.max(docs.length, 1)
  const documentFrequency = new Map<string, number>()
  for (const token of tokens) {
    let df = 0
    for (const doc of docs) if (doc.includes(token)) df += 1
    documentFrequency.set(token, df)
  }
  const scores = new Map<string, number>()
  for (let i = 0; i < tools.length; i++) {
    const doc = docs[i]!
    let score = 0
    for (const token of tokens) {
      let tf = 0
      let index = doc.indexOf(token)
      while (index !== -1) {
        tf += 1
        index = doc.indexOf(token, index + token.length)
      }
      if (tf === 0) continue
      const df = documentFrequency.get(token) ?? 0
      const idf = Math.log(1 + (tools.length - df + 0.5) / (df + 0.5))
      const lengthNorm = 1 - BM25_B + BM25_B * (doc.length / Math.max(avgLength, 1))
      score += (idf * tf * (BM25_K1 + 1)) / (tf + BM25_K1 * lengthNorm)
    }
    if (score > 0) scores.set(tools[i]!.name, score * BM25_WEIGHT)
  }
  return scores
}
/**
 * 相关性下限:低于 本次最高分 × 该比例 的**查询命中**不进结果。
 *
 * 立因(2026-11-28):49 条 golden 查询里,期望工具的分/最高分最低 0.65、中位 1.00 ——
 * 真正对口的工具从不会靠零散词垫底。而 top_k=5 会被"列表/list"这类泛词匹配的
 * 无关工具填满(实测 705 条命中里 150 条低于最高分 20%),它们一旦被揭示就占住前缀预算。
 * 名字来源的命中(name/前缀)不受此限:那是模型点名要的,分低也得给。
 */
const RELEVANCE_FLOOR_RATIO = 0.5;

/**
 * 词法命中的**绝对地板**（2026-12-01，第七轮）：分数低于它的查询命中直接丢弃。
 *
 * 立因：相对地板只管"别被最高分甩太远"，管不住"最高分本身只有 2~3 分"的噪声 ——
 * 全量工具面（185 枚）下实测三条闲聊被硬塞："你叫什么名字"→`ai_delete` 3.0 /
 * `hr_job_list` 3.0 / `subagent_message` 2.0、"解释一下什么是熵"→`subagent_message` 2.0。
 * 这些分数来自零散中文二元组撞词，模型拿去只会多一次无效往返。
 *
 * 定 8 的依据：49 条 golden 的期望工具**最低分实测 13.0**（"打标签"→`git_tag_create`），
 * 余量 5 分；而噪声簇在 2~3 分。名字命中（`viaName`）不受此限 —— 那是模型点名。
 */
const MIN_LEXICAL_SCORE = 8;

/**
 * 语义向量的输入（2026-11-30，第五轮）。
 *
 * 只吃**已经算好的数字**：向量从哪来（远端 embedding 服务 / 测试桩）不归检索层管，
 * 这样 `searchTools` 保持纯函数、可复现、可离线测；网络与缓存都在 `tool-embedding.ts`。
 */
export interface ToolSearchVectors {
  /** 查询向量（一条，通常由多条 queries 拼接而成） */
  queryVector?: readonly number[];
  /** 工具名 → 工具语料向量 */
  toolVectors?: ReadonlyMap<string, readonly number[]>;
}

/** 逐工具余弦；没有完整输入时返回 null（不猜、不补零）。 */
function vectorCosines(
  tools: readonly Tool[],
  vectors: ToolSearchVectors | undefined,
): Map<string, number> | null {
  const query = vectors?.queryVector;
  const toolVectors = vectors?.toolVectors;
  if (query === undefined || query.length === 0 || toolVectors === undefined) return null;
  const result = new Map<string, number>();
  for (const tool of tools) {
    const vector = toolVectors.get(tool.name);
    if (vector === undefined || vector.length === 0) continue;
    result.set(tool.name, cosineSimilarity(query, vector));
  }
  return result;
}

/** 纯检索:查询串与精确名并集打分,按分数降序、同分按名字升序(结果可复现)。
 *  查询命中低于 `RELEVANCE_FLOOR_RATIO × 最高分` 者丢弃;名字命中不设下限。
 *
 *  向量支路（第五轮立、第七轮补齐接管）两种用法，互斥：
 *   - **全空接管**：词法一条都没命中时（整句大白话的场景），余弦 ≥ `TOOL_VECTOR_TAKEOVER_MIN_COSINE`
 *     的工具按余弦取前 `TOOL_VECTOR_TAKEOVER_MAX` 条，直接作为 hits 返回（带 schema）。
 *     这条不占地板规则 —— 地板是为"词法命中里筛掉噪声"设的，全空时没有词法最高分可比。
 *   - **近分微调**：词法有命中时，只给余弦达标的命中工具加 `≤20` 分，
 *     不改变"谁命中"的集合，只调整同档内的先后。 */
export function searchTools(
  tools: readonly Tool[],
  queries: readonly string[],
  toolNames: readonly string[],
  topK: number,
  vectors?: ToolSearchVectors,
): ToolSearchHit[] {
  const hits = new Map<string, ToolSearchHit & { viaName?: boolean }>();
  const pick = (tool: Tool, score: number, viaName = false): void => {
    if (score <= 0) return;
    const prev = hits.get(tool.name);
    if (prev === undefined) {
      hits.set(tool.name, { tool, score, viaName });
      return;
    }
    if (prev.score < score) prev.score = score;
    if (viaName) prev.viaName = true;
  };
  const bm25ByQuery = queries.map((query) => bm25Scores(tools, query));
  for (const tool of tools) {
    const name = tool.name.toLowerCase();
    for (const rawName of toolNames) {
      const wanted = rawName.trim().toLowerCase();
      if (wanted === '') continue;
      if (name === wanted) pick(tool, NAME_EXACT_SCORE, true);
      else if (name.startsWith(wanted)) pick(tool, NAME_SUBSTRING_SCORE, true);
    }
    for (let i = 0; i < queries.length; i++) {
      const score = scoreTool(tool, queries[i]!) + (bm25ByQuery[i]!.get(tool.name) ?? 0);
      if (score > 0) pick(tool, score);
    }
  }

  const cosines = vectorCosines(tools, vectors);
  // 只接管"按描述检索"："模型点名了一个不存在的工具名 + 描述也没命中"时不接管 ——
  // 那种场景真问题是名字写错，该走空结果分支的"最接近的名字"，用余弦硬塞别的工具只会误导。
  if (cosines !== null && hits.size === 0 && toolNames.length === 0) {
    // 全空接管（第七轮）：词法五路一条都没命中 —— 整句大白话的典型场景。
    // 门槛见 `TOOL_VECTOR_TAKEOVER_MIN_COSINE`（实测无关输入 top1 ≤0.165，0.30 留余量）。
    // 直接返回、不过地板：地板是"词法命中里筛噪声"的规则，全空时没有词法最高分可比。
    const byName = new Map(tools.map((item) => [item.name, item] as const));
    const takeover = Array.from(cosines.entries())
      .filter(([, cosine]) => cosine >= TOOL_VECTOR_TAKEOVER_MIN_COSINE)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, Math.min(topK, TOOL_VECTOR_TAKEOVER_MAX))
      .flatMap(([name, cosine]) => {
        const tool = byName.get(name);
        // 分数用余弦百分制：接管时它是唯一信号，不参与任何词法比较。
        return tool === undefined ? [] : [{ tool, score: Math.round(cosine * 100) }];
      });
    if (takeover.length > 0) return takeover;
  }
  if (cosines !== null) {
    // 近分微调：只加不减、上限 20，低于地板（0.5×最高分 ≈ 30）——
    // 结构上不会把纯向量分抬进榜，只让"既词法命中、语义也像"的工具往前站。
    // 注意：接管已在上面处理全空场景；这里 `hit === undefined` 的仍然跳过，
    // 语义上新工具只能通过接管或 `semanticNeighbors` 参考区露面，绝不靠加分混进榜。
    for (const [name, cosine] of cosines) {
      const hit = hits.get(name);
      if (hit === undefined) continue;
      const bonus = vectorScoreForCosine(cosine);
      if (bonus > 0) hit.score += bonus;
    }
  }

  const ranked = Array.from(hits.values());

  ranked.sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name));
  const top = ranked[0]?.score ?? 0;
  const floor = top * RELEVANCE_FLOOR_RATIO;
  return ranked
    .filter((hit) => hit.viaName === true || (hit.score >= floor && hit.score >= MIN_LEXICAL_SCORE))
    .slice(0, topK)
    .map(({ tool, score }) => ({ tool, score }));
}

/**
 * 语义近邻（第五轮）—— 只在主检索**空结果**时给出的低置信参考。
 *
 * 为什么不并进主结果：拒答基线（无关输入不硬塞工具，9/10）与"整句大白话召回"
 * 是两条反向指标。硬把低相似度候选塞进 hits 会把拒答打回原形；而完全不给落点，
 * 模型只能改词重试。折中是把它当"参考区"：不进 hits、不占 top_k、不写 revealed，
 * 只报"接近度"，让模型自己决定要不要按名调用（按名调用不需要 schema 也合法）。
 *
 * 门槛双条件：接近度 ≥ `TOOL_VECTOR_NEIGHBOR_MIN_COSINE`（挡纯噪声）
 * 且 ≥ 本轮最高 × `TOOL_VECTOR_NEIGHBOR_RELATIVE`（只留第一梯队）。
 */
export interface SemanticNeighbor {
  name: string;
  cosine: number;
}

export function semanticNeighbors(
  tools: readonly Tool[],
  vectors: ToolSearchVectors | undefined,
  limit = 5,
): SemanticNeighbor[] {
  const cosines = vectorCosines(tools, vectors);
  if (cosines === null || cosines.size === 0) return [];
  const ranked = Array.from(cosines.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const top = ranked[0]![1];
  if (top < TOOL_VECTOR_NEIGHBOR_MIN_COSINE) return [];
  const floor = Math.max(TOOL_VECTOR_NEIGHBOR_MIN_COSINE, top * TOOL_VECTOR_NEIGHBOR_RELATIVE);
  return ranked
    .filter(([, cosine]) => cosine >= floor)
    .slice(0, limit)
    .map(([name, cosine]) => ({ name, cosine }));
}

function readStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function readTopK(value: unknown): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isFinite(n)) return DEFAULT_TOP_K;
  return Math.min(MAX_TOP_K, Math.max(1, Math.floor(n)));
}

/** 空结果提示用:只列名字,不带 schema。 */
function availableDeferredNames(tools: readonly Tool[], revealed: ReadonlySet<string>): string[] {
  return tools
    .filter((tool) => tool.name !== TOOL_SEARCH_TOOL_NAME)
    .filter((tool) => shouldDeferTool(tool.name, tool, revealed))
    .map((tool) => tool.name);
}

/**
 * **热使用**上报(2026-11-28):工具被成功调用一次 ⇒ 视为"最近用到",纳入揭示集合并刷新 LRU 序。
 *
 * 立因:预算回收只按"被检索"排序,按名直调(名字来自延迟目录)不算热使用 ⇒ 常用工具被回收、
 * 搜过没用过的反而留着。这里把"用过"并入同一套顺序;代价由预算封顶(超了照样回收最久未用的)。
 *
 * @returns promoted = 本次是不是新升为揭示;evicted = 为腾预算被回收的名字
 */
export function noteRevealedToolUsage(
  name: string,
  tools: readonly Tool[],
  revealed: Set<string>,
  budgetBytes: number = REVEAL_BUDGET_BYTES,
): { promoted: boolean; evicted: string[] } {
  const tool = tools.find((candidate) => candidate.name === name);
  if (tool === undefined) return { promoted: false, evicted: [] };
  // 常驻工具本就在前缀,升不升都不占预算、也不该挤掉延迟工具。
  if (!shouldDeferTool(name, tool, new Set<string>())) return { promoted: false, evicted: [] };
  const already = revealed.has(name);
  revealed.delete(name);
  revealed.add(name);
  const evicted = pruneRevealed(revealed, tools, new Set([name]), budgetBytes);
  return { promoted: !already, evicted };
}

export function createToolSearchTool(opts: ToolSearchOptions): Tool {
  const provider = opts.tools ?? listTools;
  return {
    name: TOOL_SEARCH_TOOL_NAME,
    description: '按关键词或工具名检索工具,返回命中工具的完整参数 schema;用于按需揭示延迟装载的工具。',
    dangerLevel: 'read',
    contract: {
      shape: { visibleToProvider: true, input: { type: 'object' } },
      permission: {
        permissionKey: 'tool.search',
        reason: '只读内存中的工具目录并返回 schema:不碰文件、不触网、不改任何状态',
        riskLevel: 'read',
        effectScope: 'none',
        requiresApproval: false,
      },
      resultBudget: {
        inlineLimitBytes: 32 * 1024,
        providerVisibleLimitBytes: 16 * 1024,
        policy: 'truncate',
        preview: { bytes: 4096, lines: 120, from: 'head' },
      },
    },
    // 显式声明:它是延迟目录的开口,自身永远常驻。
    deferLoading: false,
    parameters: {
      queries: {
        type: 'array',
        description: '关键词列表(按工具名与描述做大小写不敏感匹配)',
        items: { type: 'string', description: '关键词' },
      },
      tool_names: {
        type: 'array',
        description: '精确或前缀工具名列表(优先于关键词)',
        items: { type: 'string', description: '工具名' },
      },
      top_k: {
        type: 'number',
        description: `返回条数上限(默认 ${DEFAULT_TOP_K},最多 ${MAX_TOP_K})`,
      },
    },
    required: [],
    async execute(args: Record<string, unknown>, _ctx: ToolContext): Promise<ToolResult> {
      const tools = provider();
      const queries = readStringList(args.queries);
      const toolNames = readStringList(args.tool_names);
      const topK = readTopK(args.top_k);
      if (queries.length === 0 && toolNames.length === 0) {
        return {
          success: true,
          output: `未提供检索条件。可检索的延迟工具:\n${availableDeferredNames(tools, opts.revealed).join('\n') || '(当前没有可检索的延迟工具)'}`,
        };
      }
      // 语义向量（第五轮）：只在注入 embedder、且有查询词时才尝试。
      // 任何一步失败（没配端点 / 服务不可达 / 维度漂移）都退回纯词法，检索永不因向量挂掉。
      let searchVectors: ToolSearchVectors | undefined;
      if (opts.embed !== undefined && queries.length > 0 && toolEmbeddingsEnabled()) {
        const toolVectors = await opts.embed.prepare(tools);
        if (toolVectors !== null) {
          const queryVector = await opts.embed.embedQuery(queries.join(' '));
          if (queryVector !== null) searchVectors = { queryVector, toolVectors };
        }
      }
      const hits = searchTools(tools, queries, toolNames, topK, searchVectors);
      if (hits.length === 0) {
        // 空结果也要给落点:光列 113 个名字,模型改不出一个"看起来对"的词;
        // 用同一套相似度（含错拼档）给 3 个近名,它下一句就能改对。
        const near = suggestToolNames(toolNames[0] ?? queries[0] ?? '', tools.map((tool) => tool.name), 3);
        const nearNote = near.length === 0 ? '' : `\n\n最接近的名字:${near.join(', ')}(可直接按名调用)`;
        // 语义近邻（第五轮）：词法一字不中时，给"接近度"级别的低置信参考。
        // 刻意不进 hits、不写 revealed、不占 top_k —— 拒答语义（不硬塞工具）不变，
        // 只是让模型知道"这几个可能沾边，可以按名试"。
        const neighbors = searchVectors === undefined ? [] : semanticNeighbors(tools, searchVectors, 5);
        const neighborNote =
          neighbors.length === 0
            ? ''
            : `\n\n语义近邻(低置信参考,未验证;可按名直接调用试):\n${neighbors
                .map((item) => `- ${item.name}(接近度 ${Math.round(item.cosine * 100)}%)`)
                .join('\n')}`;
        return {
          success: true,
          output: `未命中任何工具。可检索的延迟工具:\n${availableDeferredNames(tools, opts.revealed).join('\n') || '(当前没有可检索的延迟工具)'}${nearNote}${neighborNote}`,
        };
      }
      // 重复检索保护:已经在本会话前缀里的工具不再整段返回 schema。
      // 命中里常常是"几枚已揭示 + 一枚新的";原实现只要有一枚新的就把整批 schema 重发一遍。
      const alreadyVisible = hits.filter((hit) => !shouldDeferTool(hit.tool.name, hit.tool, opts.revealed));
      const fresh = hits.filter((hit) => shouldDeferTool(hit.tool.name, hit.tool, opts.revealed));
      // 命中即揭示,并把"最久未命中"的顺序刷新到队尾(Set 的插入顺序就是回收顺序)。
      const hitNames = new Set(hits.map((hit) => hit.tool.name));
      for (const hit of hits) {
        opts.revealed.delete(hit.tool.name);
        opts.revealed.add(hit.tool.name);
      }
      const budgetUsed = opts.revealBudgetBytes ?? REVEAL_BUDGET_BYTES;
      const evicted = pruneRevealed(opts.revealed, tools, hitNames, budgetUsed);
      const budgetNote =
        evicted.length === 0
          ? ''
          : `\n\n(揭示预算 ${budgetUsed}B 已满,回收最早揭示的 ${evicted.length} 个:${evicted.join(', ')};` +
            '它们仍可按名直接调用,需要参数细节时再检索)';
      if (fresh.length === 0) {
        return {
          success: true,
          output: `${hits.length} 个工具的参数 schema 已在本会话前缀里(重复检索不重复返回):${hitNames.size === 0 ? '-' : Array.from(hitNames).join(', ')}${budgetNote}`,
        };
      }
      const alreadyNote =
        alreadyVisible.length === 0
          ? ''
          : `\n\n另有 ${alreadyVisible.length} 个工具的 schema 已在前缀,未重复返回:${alreadyVisible.map((hit) => hit.tool.name).join(', ')}`;
      return {
        success: true,
        output:
          `已揭示 ${fresh.length} 个工具,本轮起参数 schema 常驻:\n\n` +
          `${fresh.map((hit) => renderToolSchema(hit.tool)).join('\n\n')}` +
          `${alreadyNote}${budgetNote}`,
      };
    },
  };
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
