// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 记忆分层与注入预算（memory budget + tiering，2026-11-30）。
 *
 * 现状盘点（如实）：本仓已有记忆的**来源分层**（global / project）、occasion 选择
 * （selectMemoryForOccasion）、格式化注入（formatMemoryForPrompt），但注入段**没有字节预算**、
 * 没有跨层去重、没有优先级排序 —— MEMORY.md 涨到几百条时，系统提示会被整段撑大，
 * 而模型侧只看得到"全部"，看不到"哪些被裁了、为什么"。
 *
 * 本模块补齐这三件（纯函数，零 IO）：
 *   1. 分层：always（全局身份/偏好，必进）/ working（项目事实，按预算进）/ ondemand（只走工具检索，不进提示）；
 *   2. 去重：同 key 只留一条 —— 层更高者胜，同层 updatedAt 更新者胜，再同则 priority 高者胜；
 *   3. 预算：先保 always，再给 working；逐条计费，超预算即停并逐条留痕（dropped 带原因），
 *      单条本身超预算时截断到可用空间并打 `…[truncated:true 原长 N]`。
 *
 * 顺序纪律：always 在前、working 在后，同层按 category/text 字典序 —— 稳定顺序让
 * 提示前缀尽量不变，利于 provider 侧前缀缓存命中（Anthropic prompt caching 的同一纪律）。
 */

export const DEFAULT_MEMORY_PROMPT_MAX_BYTES = 2400;

/**
 * 标题开销："## Memory(跨会话记忆)\n" + 可能的两节标题（长期/项目）—— 实测约 50 字节，
 * 预留 96 留够余量（中文标题按字节计，写小了会让最终拼接溢出预算）。
 */
export const MEMORY_HEADER_RESERVE_BYTES = 96;

export type MemoryTier = 'always' | 'working' | 'ondemand';

const TIER_RANK: Record<MemoryTier, number> = { always: 0, working: 1, ondemand: 2 };

export interface MemoryCandidate {
  /** 稳定标识；缺省用归一化后的 key（同 key 即视为同一事实的多份拷贝） */
  id?: string;
  text: string;
  /** 显式分层；不传按 source 推：global→always / project→working / 其他→working */
  tier?: MemoryTier;
  /** 去重键；不传用 text 归一化（小写 + 空白折叠） */
  key?: string;
  /** 分类（来自 MEMORY.md 的 ## 标题），进提示时显示为 `[分类]` */
  category?: string;
  source?: 'global' | 'project';
  /** 更新时间（ms）：同 key 同层时，新的胜 */
  updatedAt?: number;
  /** 同层排序权重，大的靠前（默认 0） */
  priority?: number;
}

export interface MemoryDropRecord {
  id: string;
  text: string;
  reason: 'empty' | 'ondemand' | 'duplicate' | 'budget';
}

export interface MemoryIncludedRecord {
  id: string;
  text: string;
  tier: MemoryTier;
  category: string;
}

export interface MemoryInjectionPlan {
  /** 可直接拼进系统提示的文本；无可用条目时为空串（调用方据此不注入） */
  text: string;
  bytes: number;
  included: MemoryIncludedRecord[];
  dropped: MemoryDropRecord[];
  /** 是否有条目被截断（截断不静默，模型侧能看见 truncated 标记） */
  truncated: boolean;
  budgetBytes: number;
}

function byteLength(text: string): number {
  return Buffer.byteLength(text, 'utf8');
}

function normalizeKeyText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

function tierOf(candidate: MemoryCandidate): MemoryTier {
  if (candidate.tier !== undefined) return candidate.tier;
  if (candidate.source === 'global') return 'always';
  return 'working';
}

function compareCandidates(a: MemoryCandidate, b: MemoryCandidate): number {
  const rank = TIER_RANK[tierOf(a)] - TIER_RANK[tierOf(b)];
  if (rank !== 0) return rank;
  const priority = (b.priority ?? 0) - (a.priority ?? 0);
  if (priority !== 0) return priority;
  const category = (a.category ?? '').localeCompare(b.category ?? '');
  if (category !== 0) return category;
  return a.text.localeCompare(b.text);
}

/**
 * 规划一次记忆注入。纯函数：不读文件、不读环境，输入相同则输出逐字相同。
 */
export function planMemoryInjection(
  candidates: readonly MemoryCandidate[],
  opts: { maxBytes?: number } = {},
): MemoryInjectionPlan {
  const budgetBytes =
    typeof opts.maxBytes === 'number' && Number.isFinite(opts.maxBytes) && opts.maxBytes > MEMORY_HEADER_RESERVE_BYTES
      ? Math.floor(opts.maxBytes)
      : DEFAULT_MEMORY_PROMPT_MAX_BYTES;

  const dropped: MemoryDropRecord[] = [];
  // ① 归一化 + 空条目剔除 + ondemand 剔除
  const prepared: MemoryCandidate[] = [];
  candidates.forEach((candidate, index) => {
    const text = typeof candidate?.text === 'string' ? candidate.text.trim() : '';
    const id = candidate?.id ?? `memory-${index}`;
    if (text === '') {
      dropped.push({ id, text: '', reason: 'empty' });
      return;
    }
    const tier = tierOf(candidate);
    if (tier === 'ondemand') {
      dropped.push({ id, text, reason: 'ondemand' });
      return;
    }
    prepared.push({ ...candidate, id, text, tier });
  });

  // ② 去重：同 key 只留一条（层更高 → 更新 → 权重更大）
  const byKey = new Map<string, MemoryCandidate>();
  for (const candidate of prepared) {
    const key = candidate.key !== undefined && candidate.key.trim() !== ''
      ? candidate.key.trim()
      : normalizeKeyText(candidate.text);
    const existing = byKey.get(key);
    if (existing === undefined) {
      byKey.set(key, candidate);
      continue;
    }
    const winner = (() => {
      const rankA = TIER_RANK[tierOf(existing)];
      const rankB = TIER_RANK[tierOf(candidate)];
      if (rankA !== rankB) return rankA < rankB ? existing : candidate;
      const timeA = existing.updatedAt ?? 0;
      const timeB = candidate.updatedAt ?? 0;
      if (timeA !== timeB) return timeA > timeB ? existing : candidate;
      return (existing.priority ?? 0) >= (candidate.priority ?? 0) ? existing : candidate;
    })();
    const loser = winner === existing ? candidate : existing;
    dropped.push({
      id: loser.id ?? normalizeKeyText(loser.text),
      text: loser.text,
      reason: 'duplicate',
    });
    byKey.set(key, winner);
  }

  // ③ 稳定排序
  const ordered = [...byKey.values()].sort(compareCandidates);

  // ④ 预算：header 先扣，逐条计费
  let used = MEMORY_HEADER_RESERVE_BYTES;
  const included: MemoryIncludedRecord[] = [];
  let truncated = false;
  for (const candidate of ordered) {
    const tier = tierOf(candidate);
    const category = candidate.category ?? '未分类';
    const line = `- [${category}] ${candidate.text}\n`;
    const lineBytes = byteLength(line);
    if (used + lineBytes <= budgetBytes) {
      included.push({ id: candidate.id ?? normalizeKeyText(candidate.text), text: candidate.text, tier, category });
      used += lineBytes;
      continue;
    }
    // 单条超预算：只有"一条都没进"时才截断塞入（否则整条放弃，避免碎屑挤占后面更重要的条目）
    const prefix = `- [${category}] `;
    const note = `…[truncated:true 原长 ${candidate.text.length}]`;
    // 可用字节 = 总预算 - 已用 - 前缀 - 标记 - 换行；按字节逐字回退裁剪（中文 3 字节/字，不能按字符数估）
    const avail = budgetBytes - used - byteLength(prefix) - byteLength(note) - 1;
    if (included.length === 0 && avail >= 24) {
      let cut = Math.min(candidate.text.length, avail);
      while (cut > 0 && byteLength(candidate.text.slice(0, cut)) > avail) cut -= 1;
      if (cut > 0) {
        const clippedText = `${candidate.text.slice(0, cut)}${note}`;
        included.push({ id: candidate.id ?? normalizeKeyText(candidate.text), text: clippedText, tier, category });
        truncated = true;
        used += byteLength(`${prefix}${clippedText}\n`);
        continue;
      }
    }
    dropped.push({ id: candidate.id ?? normalizeKeyText(candidate.text), text: candidate.text, reason: 'budget' });
  }

  if (included.length === 0) {
    return { text: '', bytes: 0, included, dropped, truncated: false, budgetBytes };
  }

  const buildText = (entries: readonly MemoryIncludedRecord[]): string => {
    const lines: string[] = ['## Memory(跨会话记忆)'];
    const alwaysEntries = entries.filter((entry) => entry.tier === 'always');
    const workingEntries = entries.filter((entry) => entry.tier === 'working');
    if (alwaysEntries.length > 0) {
      lines.push(`### 长期记忆(${alwaysEntries.length} 条)`);
      for (const entry of alwaysEntries) lines.push(`- [${entry.category}] ${entry.text}`);
    }
    if (workingEntries.length > 0) {
      lines.push(`### 项目记忆(${workingEntries.length} 条)`);
      for (const entry of workingEntries) lines.push(`- [${entry.category}] ${entry.text}`);
    }
    return lines.join('\n');
  };
  let text = buildText(included);
  // 标题开销是"最后拼装才出现"的，逐条预算只算了预留；这里做尾部收敛：
  // 超出预算就从尾部丢（排序已让尾部是低优先/低层条目），直到装得下或只剩 1 条。
  while (byteLength(text) > budgetBytes && included.length > 1) {
    const removed = included.pop();
    if (removed === undefined) break;
    dropped.push({ id: removed.id, text: removed.text, reason: 'budget' });
    text = buildText(included);
  }
  return { text, bytes: byteLength(text), included, dropped, truncated, budgetBytes };
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
