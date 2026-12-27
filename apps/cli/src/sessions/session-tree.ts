// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 本地会话树与支线（WP3，设计借鉴自 Pi 的「单文件树形会话 + 任意消息处开分支」）。
 *
 * 纯函数模块：零 IO、零全局状态，所有函数返回新对象、不改入参。
 * 会话文件里的 `tree` 字段由本模块的 `SessionTree` 形状承载；旧会话没有 tree 时由
 * `buildTreeFromHistory` 从线性历史惰性建树（不迁移旧文件、不丢旧数据）。
 *
 * 与既有能力的分工（不删不改既有功能）：
 *   - `/fork`（repl.ts forkHistory）：保留原语义，截断拷贝历史生成新会话；
 *   - `/branch`（branch-ops.ts）：保留原语义，服务端远端会话分叉；
 *   - `/tree`（本模块将来接入 REPL）：本地会话树，支持任意节点开支线、切换、合并摘要。
 */

export const MAIN_BRANCH_ID = 'main';
export const MAIN_BRANCH_NAME = 'main';
/** 支线名最大码位数（按字符串迭代器计，代理对算 1） */
export const BRANCH_NAME_MAX_CHARS = 40;

export interface SessionTreeNode {
  id: string;
  parentId: string | null;
  role: string;
  content: string;
  ts: string;
}

export interface SessionTreeBranch {
  id: string;
  name: string;
  headId: string | null;
  createdAt: string;
}

export interface SessionTree {
  nodes: SessionTreeNode[];
  branches: SessionTreeBranch[];
  activeBranchId: string;
  /** 下一个节点/分支编号，单调递增，保证 id 不与历史冲突 */
  nextSeq: number;
}

export interface SessionTreeMessage {
  role: string;
  content: string;
}

export type TreeMutationResult =
  | { ok: true; tree: SessionTree; branch: SessionTreeBranch }
  | { ok: false; error: string };

/** 会话文件里持久化的 `tree` 扩展字段形状校验：坏数据一律判否，由调用方回退重建。 */
export function isSessionTree(value: unknown): value is SessionTree {
  if (typeof value !== 'object' || value === null) return false;
  const t = value as Record<string, unknown>;
  if (!Array.isArray(t.nodes) || !Array.isArray(t.branches)) return false;
  if (typeof t.activeBranchId !== 'string' || typeof t.nextSeq !== 'number') return false;
  if (!Number.isInteger(t.nextSeq) || t.nextSeq < 1) return false;
  const nodesOk = t.nodes.every((n) => {
    if (typeof n !== 'object' || n === null) return false;
    const r = n as Record<string, unknown>;
    return (
      typeof r.id === 'string' &&
      (r.parentId === null || typeof r.parentId === 'string') &&
      typeof r.role === 'string' &&
      typeof r.content === 'string' &&
      typeof r.ts === 'string'
    );
  });
  if (!nodesOk) return false;
  const branchesOk = t.branches.every((b) => {
    if (typeof b !== 'object' || b === null) return false;
    const r = b as Record<string, unknown>;
    return (
      typeof r.id === 'string' &&
      typeof r.name === 'string' &&
      (r.headId === null || typeof r.headId === 'string') &&
      typeof r.createdAt === 'string'
    );
  });
  if (!branchesOk) return false;
  return t.branches.some((b) => (b as SessionTreeBranch).id === t.activeBranchId);
}

/**
 * 校验持久化的树能否无损承载一份线性历史：树形状合法、激活支线路径长度与消息条数一致、
 * 且路径上每条消息的角色与正文逐条相等。任一不满足都判否，调用方回退按历史重建线性树。
 */
export function sessionTreeMatchesHistory(
  tree: unknown,
  messages: ReadonlyArray<{ role?: unknown; content?: unknown }>,
): tree is SessionTree {
  if (!isSessionTree(tree)) return false;
  const path = pathOf(tree, tree.activeBranchId);
  if (path.length !== messages.length) return false;
  return path.every((node, i) => {
    const msg = messages[i];
    return msg !== undefined && node.role === msg.role && node.content === msg.content;
  });
}

function cloneTree(tree: SessionTree): SessionTree {
  return {
    nodes: tree.nodes.map((n) => ({ ...n })),
    branches: tree.branches.map((b) => ({ ...b })),
    activeBranchId: tree.activeBranchId,
    nextSeq: tree.nextSeq,
  };
}

function codePointLength(text: string): number {
  let n = 0;
  for (const _ch of text) n += 1;
  return n;
}

function normalizeBranchName(name: string): string {
  return name.trim();
}

/** 从线性历史惰性建树：n1..nN 单链挂在 main 分支下。 */
export function buildTreeFromHistory(
  history: readonly SessionTreeMessage[],
  now: () => string = () => new Date().toISOString(),
): SessionTree {
  const nodes: SessionTreeNode[] = [];
  let prevId: string | null = null;
  const createdAt = now();
  for (let i = 0; i < history.length; i += 1) {
    const msg = history[i]!;
    const id = `n${i + 1}`;
    nodes.push({
      id,
      parentId: prevId,
      role: String(msg.role),
      content: String(msg.content ?? ''),
      ts: createdAt,
    });
    prevId = id;
  }
  const headId = nodes.length > 0 ? nodes[nodes.length - 1]!.id : null;
  return {
    nodes,
    branches: [{ id: MAIN_BRANCH_ID, name: MAIN_BRANCH_NAME, headId, createdAt }],
    activeBranchId: MAIN_BRANCH_ID,
    nextSeq: nodes.length + 1,
  };
}

export function findBranch(
  tree: SessionTree,
  idOrName: string,
): SessionTreeBranch | undefined {
  const key = idOrName.trim();
  return (
    tree.branches.find((b) => b.id === key) ??
    tree.branches.find((b) => b.name === key)
  );
}

/** 取某分支从根到 head 的节点序列（分支不存在 / head 为空返回空数组）。 */
export function pathOf(tree: SessionTree, branchId: string = tree.activeBranchId): SessionTreeNode[] {
  const branch = tree.branches.find((b) => b.id === branchId);
  if (!branch || !branch.headId) return [];
  const byId = new Map(tree.nodes.map((n) => [n.id, n] as const));
  const out: SessionTreeNode[] = [];
  const seen = new Set<string>();
  let cursor: string | null = branch.headId;
  while (cursor) {
    if (seen.has(cursor)) break; // 防坏数据成环
    seen.add(cursor);
    const node = byId.get(cursor);
    if (!node) break;
    out.push(node);
    cursor = node.parentId;
  }
  out.reverse();
  return out;
}

/** 分支路径投影回对话历史（{role, content} 列表，可直接喂给模型）。 */
export function historyOf(tree: SessionTree, branchId?: string): SessionTreeMessage[] {
  return pathOf(tree, branchId).map((n) => ({ role: n.role, content: n.content }));
}

export function activeHistory(tree: SessionTree): SessionTreeMessage[] {
  return historyOf(tree, tree.activeBranchId);
}

/** 在当前分支 head 后追加一条消息，返回新树（不改入参）。 */
export function appendNode(
  tree: SessionTree,
  msg: SessionTreeMessage,
  now: () => string = () => new Date().toISOString(),
): SessionTree {
  const next = cloneTree(tree);
  const active = next.branches.find((b) => b.id === next.activeBranchId);
  if (!active) return next;
  const id = `n${next.nextSeq}`;
  next.nextSeq += 1;
  next.nodes.push({
    id,
    parentId: active.headId,
    role: String(msg.role),
    content: String(msg.content ?? ''),
    ts: now(),
  });
  active.headId = id;
  return next;
}

/** 向指定支线末尾追加节点（不改当前激活支线）；支线不存在时原样返回副本。 */
export function appendNodeToBranch(
  tree: SessionTree,
  branchId: string,
  msg: SessionTreeMessage,
  now: () => string = () => new Date().toISOString(),
): SessionTree {
  const next = cloneTree(tree);
  const branch = next.branches.find((b) => b.id === branchId);
  if (!branch) return next;
  const id = `n${next.nextSeq}`;
  next.nextSeq += 1;
  next.nodes.push({
    id,
    parentId: branch.headId,
    role: String(msg.role),
    content: String(msg.content ?? ''),
    ts: now(),
  });
  branch.headId = id;
  return next;
}

/** 在指定节点处开一条新支线；默认切到新支线（原分支节点与 head 原样保留）。 */
export function forkAt(
  tree: SessionTree,
  nodeId: string,
  name: string,
  now: () => string = () => new Date().toISOString(),
): TreeMutationResult {
  if (!tree.nodes.some((n) => n.id === nodeId)) {
    return { ok: false, error: `节点不存在：${nodeId}` };
  }
  const trimmed = normalizeBranchName(name);
  if (trimmed === '') return { ok: false, error: '支线名不能为空' };
  if (codePointLength(trimmed) > BRANCH_NAME_MAX_CHARS) {
    return { ok: false, error: `支线名超过 ${BRANCH_NAME_MAX_CHARS} 字上限` };
  }
  if (tree.branches.some((b) => b.name === trimmed)) {
    return { ok: false, error: `支线名已存在：${trimmed}` };
  }
  const next = cloneTree(tree);
  const id = `b${next.nextSeq}`;
  next.nextSeq += 1;
  const branch: SessionTreeBranch = {
    id,
    name: trimmed,
    headId: nodeId,
    createdAt: now(),
  };
  next.branches.push(branch);
  next.activeBranchId = id;
  return { ok: true, tree: next, branch };
}

/** 按当前分支路径上的 1-based 消息序号开新支线（`/tree new <序号> <名字>` 用）。 */
export function forkAtMessageIndex(
  tree: SessionTree,
  messageIndex: number,
  name: string,
  now: () => string = () => new Date().toISOString(),
): TreeMutationResult {
  const path = pathOf(tree);
  if (path.length === 0) return { ok: false, error: '当前分支没有消息，无法开分支' };
  if (!Number.isInteger(messageIndex) || messageIndex < 1 || messageIndex > path.length) {
    return { ok: false, error: `消息序号越界（1-${path.length}），got ${messageIndex}` };
  }
  const target = path[messageIndex - 1]!;
  return forkAt(tree, target.id, name, now);
}

/** 切换活动分支（支持按 id 或名字）。 */
export function switchBranch(tree: SessionTree, idOrName: string): TreeMutationResult {
  const branch = findBranch(tree, idOrName);
  if (!branch) return { ok: false, error: `支线不存在：${idOrName}` };
  const next = cloneTree(tree);
  next.activeBranchId = branch.id;
  return {
    ok: true,
    tree: next,
    branch: next.branches.find((b) => b.id === branch.id)!,
  };
}

/**
 * 支线收尾摘要提示词：把支线路径折叠成一段可追加回主线的摘要请求。
 * 纯函数，只返回提示词文本，不调模型（调用方拿到后走既有模型通道生成摘要）。
 */
export function buildSideQuestSummaryPrompt(branchPath: readonly SessionTreeMessage[]): string {
  const lines: string[] = [
    '请把下面这条侧支线对话折叠成一段简短摘要，供主线继续使用。',
    '要求：只保留结论、已做出的决定、未解决的问题与下一步；不要复述过程，不要编造未出现的事实。',
    '',
    '--- 支线对话开始 ---',
  ];
  for (const msg of branchPath) {
    const role = msg.role === 'assistant' ? '助手' : msg.role === 'user' ? '用户' : msg.role;
    lines.push(`【${role}】${msg.content}`);
  }
  lines.push('--- 支线对话结束 ---', '', '请直接输出摘要正文：');
  return lines.join('\n');
}

/**
 * 切换分支时要折叠进目标分支的「离开支线增量」：从旧分支路径末尾去掉与新分支路径的
 * 最长公共前缀（即共同祖先及其之前节点），只保留旧分支独有的节点。
 * 旧分支是新分支前缀（没有独有工作）时返回空数组，调用方不应发起摘要模型调用。
 */
export function branchSummaryPath(
  tree: SessionTree,
  fromBranchId: string,
  toBranchId: string = tree.activeBranchId,
): SessionTreeNode[] {
  const fromPath = pathOf(tree, fromBranchId);
  const toPath = pathOf(tree, toBranchId);
  let shared = 0;
  while (
    shared < fromPath.length &&
    shared < toPath.length &&
    fromPath[shared]!.id === toPath[shared]!.id
  ) {
    shared += 1;
  }
  return fromPath.slice(shared);
}

/** 分支摘要（给 `/tree list` 这类只读展示用的稳定投影）。 */
export function describeBranches(tree: SessionTree): Array<{
  id: string;
  name: string;
  headId: string | null;
  messageCount: number;
  active: boolean;
}> {
  return tree.branches.map((b) => ({
    id: b.id,
    name: b.name,
    headId: b.headId,
    messageCount: pathOf(tree, b.id).length,
    active: b.id === tree.activeBranchId,
  }));
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
