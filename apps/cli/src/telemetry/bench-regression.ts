// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 基准读数的回归闸（第五十三轮）。
 *
 * 立因：到这一轮，`fc-bench/` 下已经躺着二十份读数 JSON，每份都是某一轮的快照。
 * 但它们只是**快照** —— 没有一处机制会回答"这个能力现在比上一轮差了吗"。
 * 一次改动悄悄把某个基准从 20/20 打到 18/20，只要没人手动比对，它就过去了；
 * 而分数账本记的是"我声称多少"，不是"跑出来多少"。
 *
 * 这一层把读数变成**基线**：按基准名聚合历史，取最新一条当"当前"、取当前之前的
 * 最好那条当"基线"，逐项判 改进 / 持平 / 回归 / 新增。
 *
 * 五条判据，都是为了既不吓自己、也不放过真退化：
 *
 *  ① **比较对象不含当前**：当前若正好是历史最好，含当前的比法永远只能判 ok，
 *     改进根本显示不出来（第一版就是这么错的）。
 *  ② **有逐条证据时按用例名比对**：读数的 `checks` 里就是每条断言的名字与结果。
 *     只有它才能回答"到底掉了哪一条"，也才能区分"新增用例没过"与"原有用例掉了"。
 *  ③ **没有逐条证据时退回比率**，并且**分母变大、通过条数没减少 ⇒ 判 ok**：
 *     那是加了更严的用例，不是能力退步。
 *  ④ **比率下降且有理有据才算回归**：pass 从 20 掉到 18 但 total 也从 20 掉到 18，
 *     比率没变，不算回归。
 *  ⑤ **变慢只提示不改判**：Windows 上每次进程启动 60–300ms，耗时波动本来就有噪声，
 *     拿它判回归会让闸门天天红。只有"慢 3 倍以上且绝对值超过 500ms"才进说明。
 */

export interface BenchCheck {
  name: string;
  ok: boolean;
}

export interface BenchReading {
  bench: string;
  round?: number;
  pass: number;
  total: number;
  elapsedMs: number;
  /** ISO 时间；缺失时用 0 参与排序（视为最旧） */
  at: string;
  file?: string;
  /** 逐条断言（读数字段 `checks`）；有它才能说清"到底掉了哪一条" */
  checks?: BenchCheck[];
}

export type BenchStatus = 'ok' | 'improved' | 'regressed' | 'new' | 'invalid';

export interface BenchVerdict {
  bench: string;
  status: BenchStatus;
  current: BenchReading | null;
  best: BenchReading | null;
  currentRatio: number;
  bestRatio: number;
  /** 通过条数差（current.pass - best.pass）；比率之外的辅助读数 */
  deltaChecks: number;
  /** 用例数是否变了（分母变化 ⇒ 比率不可直接比） */
  scopeChanged: boolean;
  /** 慢了多少倍（相对基线；<1 表示更快） */
  slowDownFactor: number;
  /** 曾经通过、现在不过（或消失）的用例名 */
  brokenChecks: string[];
  detail: string;
}

export interface RegressionReport {
  verdicts: BenchVerdict[];
  summary: {
    benches: number;
    improved: number;
    ok: number;
    regressed: number;
    new: number;
    invalid: number;
  };
  /** 整体结论：有任何一条 regressed 就是 'regressed' */
  overallStatus: 'clean' | 'regressed';
}

function ratioOf(pass: number, total: number): number {
  if (!Number.isFinite(pass) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(1, pass / total));
}

function timeOf(at: string): number {
  const parsed = Date.parse(at);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function fmt(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

/** 读数的 `checks` 数组：结构化解析，任一条形状不对就整组丢弃（不做部分信任） */
function parseChecks(raw: unknown): BenchCheck[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const out: BenchCheck[] = [];
  for (const item of raw) {
    if (item === null || typeof item !== 'object') return undefined;
    const record = item as Record<string, unknown>;
    if (typeof record.name !== 'string' || record.name === '') return undefined;
    if (typeof record.ok !== 'boolean') return undefined;
    out.push({ name: record.name, ok: record.ok });
  }
  return out;
}

/**
 * 从文件名推基准名（早期读数没有 `bench` 字段，只有 `generatedAt` / `passed` / `results`）。
 *
 * 三十轮里读数格式漂移过两种：早先 `{bench?, generatedAt, passed, total|scenarios, results}`，
 * 本轮起 `{bench, startedAt, elapsedMs, pass, total, checks}`。回归闸必须吃得下两种，
 * 否则基线里只剩最近五份，所谓"历史比较"就是假的历史。
 */
export function benchNameFromFile(file: string | undefined): string {
  if (!file) return '';
  const base = file.replace(/\\/g, '/').split('/').pop() ?? '';
  return base.replace(/-\d{10,}(?:\.json)?$/i, '').replace(/\.json$/i, '').trim();
}

/** 读数的 `results` 数组（早期格式）：形状对得上就转成 checks，对不上就丢弃整组 */
function parseLegacyResults(raw: unknown): BenchCheck[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const out: BenchCheck[] = [];
  for (const item of raw) {
    if (item === null || typeof item !== 'object') return undefined;
    const record = item as Record<string, unknown>;
    const name = typeof record.name === 'string' ? record.name : typeof record.scenario === 'string' ? record.scenario : '';
    const ok = typeof record.ok === 'boolean' ? record.ok : typeof record.pass === 'boolean' ? record.pass : undefined;
    if (name === '' || ok === undefined) return undefined;
    out.push({ name, ok });
  }
  return out;
}

/**
 * 把一份读数 JSON 解析成 `BenchReading`。
 *
 * 兼容两种历史格式（见 `benchNameFromFile` 的注释）；字段不合法一律返回 `null` ——
 * 宁可不计入基线，也不要把脏数据当证据。
 */
export function parseReading(json: unknown, file?: string): BenchReading | null {
  if (json === null || typeof json !== 'object' || Array.isArray(json)) return null;
  const raw = json as Record<string, unknown>;
  const bench = (typeof raw.bench === 'string' && raw.bench.trim() !== '' ? raw.bench.trim() : '') || benchNameFromFile(file);
  if (bench === '') return null;
  const pass = typeof raw.pass === 'number' ? raw.pass : typeof raw.passed === 'number' ? raw.passed : undefined;
  const total =
    typeof raw.total === 'number' ? raw.total : typeof raw.scenarios === 'number' ? raw.scenarios : undefined;
  if (typeof pass !== 'number' || typeof total !== 'number') return null;
  if (!Number.isFinite(pass) || !Number.isFinite(total)) return null;
  if (pass < 0 || total <= 0 || pass > total) return null;
  const elapsedMs = typeof raw.elapsedMs === 'number' && Number.isFinite(raw.elapsedMs) ? raw.elapsedMs : 0;
  const at =
    typeof raw.startedAt === 'string'
      ? raw.startedAt
      : typeof raw.generatedAt === 'string'
        ? raw.generatedAt
        : typeof raw.at === 'string'
          ? raw.at
          : '';
  const round = typeof raw.round === 'number' && Number.isFinite(raw.round) ? raw.round : undefined;
  const checks = parseChecks(raw.checks) ?? parseLegacyResults(raw.results);
  return { bench, round, pass, total, elapsedMs, at, ...(file ? { file } : {}), ...(checks ? { checks } : {}) };
}

/**
 * 基线上通过、当前不过（或整条消失）的用例名。
 *
 * `nameMap` 是**显式**的改名表（旧名 → 新名）。为什么必须有它：上面这条判据上线第一跑，
 * 就在本仓自己的历史上抓到一次"疑似回归" —— `freshness` 从 11/11 扩到 13/13 时，
 * 有一条用例被顺手改了措辞（`原子替换 → inode 变 ⇒ stale` 改成 `原子替换（内容变）⇒ stale`），
 * 名字对不上就被判成"掉了"。真相是那条用例一直都在、而且仍然通过。
 *
 * 修法刻意不做相似度猜测 —— "名字像"既可能是改名，也可能是把强断言换成弱断言，
 * 自动放过会把真退化一起放过。所以只认这张**手写**的表：谁改名，谁在这里补一行，
 * 补的那一行本身就是要人看一眼的地方。
 */
export function brokenChecksBetween(
  best: BenchReading,
  current: BenchReading,
  nameMap: Record<string, string> = {},
): string[] {
  const bestChecks = best.checks;
  const currentChecks = current.checks;
  if (!bestChecks || !currentChecks || bestChecks.length === 0) return [];
  const currentByName = new Map<string, boolean>();
  for (const check of currentChecks) currentByName.set(check.name, check.ok);
  const broken: string[] = [];
  for (const check of bestChecks) {
    if (!check.ok) continue;
    const target = nameMap[check.name] ?? check.name;
    if (currentByName.get(target) !== true) broken.push(check.name);
  }
  return broken;
}

/** 单条基准的历史判定 */
export function evaluateBenchHistory(
  readings: readonly BenchReading[],
  options: { aliases?: Record<string, Record<string, string>> } = {},
): BenchVerdict {
  const bench = readings[0]?.bench ?? '(unknown)';
  const empty: BenchVerdict = {
    bench,
    status: 'invalid',
    current: null,
    best: null,
    currentRatio: 0,
    bestRatio: 0,
    deltaChecks: 0,
    scopeChanged: false,
    slowDownFactor: 1,
    brokenChecks: [],
    detail: '没有读数',
  };
  if (readings.length === 0) return empty;

  const sorted = [...readings].sort((a, b) => timeOf(b.at) - timeOf(a.at));
  const current = sorted[0]!;
  if (readings.some((reading) => reading.pass < 0 || reading.total <= 0 || reading.pass > reading.total)) {
    return { ...empty, current, detail: '读数非法（pass/total 越界）' };
  }

  // ① 比较对象是"当前之前的基线"，不含当前 —— 否则当前若正好是历史最好，改进显示不出来。
  const others = sorted.slice(1);
  if (others.length === 0) {
    return {
      ...empty,
      status: 'new',
      current,
      best: current,
      currentRatio: ratioOf(current.pass, current.total),
      bestRatio: ratioOf(current.pass, current.total),
      detail: `首次读数 ${current.pass}/${current.total}`,
    };
  }

  let best = others[0]!;
  let bestRatio = ratioOf(best.pass, best.total);
  for (const reading of others) {
    const ratio = ratioOf(reading.pass, reading.total);
    // 用 >=：相遇时让更早的那条胜出（遍历是从新到旧，最后一枚同分的就是最早达到的那条）。
    // 第一版写的是严格大于，结果"最早达到"只用在不加分的那次比较上，等于没生效。
    if (ratio >= bestRatio) {
      best = reading;
      bestRatio = ratio;
    }
  }

  const currentRatio = ratioOf(current.pass, current.total);
  const scopeChanged = current.total !== best.total;
  const deltaChecks = current.pass - best.pass;
  const slowDownFactor =
    best.elapsedMs > 0 && current.elapsedMs > 0 ? current.elapsedMs / best.elapsedMs : 1;
  // ② 有逐条证据就按用例名比对（改名表只对声明过的名字生效）
  const brokenChecks = brokenChecksBetween(best, current, options.aliases?.[bench] ?? {});

  let status: BenchStatus;
  let detail: string;

  if (brokenChecks.length > 0) {
    status = 'regressed';
    const listed = brokenChecks.slice(0, 3).join('、');
    detail =
      `掉了 ${brokenChecks.length} 条：${listed}${brokenChecks.length > 3 ? '…' : ''}` +
      `（${best.pass}/${best.total} → ${current.pass}/${current.total}）`;
  } else if (currentRatio > bestRatio) {
    status = 'improved';
    detail = `${best.pass}/${best.total} → ${current.pass}/${current.total}（+${deltaChecks} 条）`;
  } else if (currentRatio < bestRatio) {
    // ③ 分母变了且通过条数没减少 ⇒ 加了更严的用例，不算回归
    if (scopeChanged && deltaChecks >= 0) {
      status = 'ok';
      detail = `用例数 ${best.total}→${current.total}，比率 ${fmt(bestRatio)}→${fmt(currentRatio)}（覆盖面变了，不算回归）`;
    } else {
      status = 'regressed';
      detail = `${best.pass}/${best.total} → ${current.pass}/${current.total}（${deltaChecks} 条）`;
    }
  } else {
    status = 'ok';
    detail = `${current.pass}/${current.total}`;
  }

  if (slowDownFactor >= 3 && current.elapsedMs >= 500) {
    detail += `；耗时 ${best.elapsedMs}ms → ${current.elapsedMs}ms（${slowDownFactor.toFixed(1)}×）`;
  }

  return {
    bench,
    status,
    current,
    best,
    currentRatio,
    bestRatio,
    deltaChecks,
    scopeChanged,
    slowDownFactor,
    brokenChecks,
    detail,
  };
}

/** 按基准名聚合后统一判定 */
export function evaluateBenchHistoryGrouped(
  grouped: Record<string, readonly BenchReading[]>,
  options: { aliases?: Record<string, Record<string, string>> } = {},
): RegressionReport {
  const verdicts: BenchVerdict[] = Object.keys(grouped)
    .sort()
    .map((bench) => evaluateBenchHistory(grouped[bench] ?? [], options));

  const summary = {
    benches: verdicts.length,
    improved: verdicts.filter((v) => v.status === 'improved').length,
    ok: verdicts.filter((v) => v.status === 'ok').length,
    regressed: verdicts.filter((v) => v.status === 'regressed').length,
    new: verdicts.filter((v) => v.status === 'new').length,
    invalid: verdicts.filter((v) => v.status === 'invalid').length,
  };

  return {
    verdicts,
    summary,
    overallStatus: summary.regressed > 0 ? 'regressed' : 'clean',
  };
}

/** 扁平列表入口（内部按 bench 分组） */
export function evaluateReadings(
  readings: readonly BenchReading[],
  options: { aliases?: Record<string, Record<string, string>> } = {},
): RegressionReport {
  const grouped: Record<string, BenchReading[]> = {};
  for (const reading of readings) {
    (grouped[reading.bench] ??= []).push(reading);
  }
  return evaluateBenchHistoryGrouped(grouped, options);
}

/** 渲染成人类可读的报表（回归项排在最前） */
export function formatRegressionReport(report: RegressionReport, options: { showOk?: boolean } = {}): string {
  const lines: string[] = [];
  const s = report.summary;
  lines.push(
    `[基准回归] ${s.benches} 个基准 ｜ 改进 ${s.improved} / 持平 ${s.ok} / 回归 ${s.regressed} / 新增 ${s.new}` +
      (s.invalid > 0 ? ` / 非法 ${s.invalid}` : '') +
      ` ｜ 结论: ${report.overallStatus === 'regressed' ? '有回归' : '干净'}`,
  );

  const order: BenchStatus[] = ['regressed', 'invalid', 'improved', 'new', 'ok'];
  const sorted = [...report.verdicts].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  for (const verdict of sorted) {
    if (verdict.status === 'ok' && !options.showOk) continue;
    const mark =
      verdict.status === 'regressed'
        ? '✗'
        : verdict.status === 'improved'
          ? '↑'
          : verdict.status === 'invalid'
            ? '!'
            : verdict.status === 'new'
              ? '+'
              : '·';
    lines.push(`  ${mark} ${verdict.bench}  ${verdict.detail}`);
  }
  return lines.join('\n');
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
