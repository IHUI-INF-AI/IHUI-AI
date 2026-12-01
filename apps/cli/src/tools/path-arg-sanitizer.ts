// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 路径参数的卫生层（第五十一轮）。
 *
 * 立因：参数校验器管的是**类型**（string 是不是 string、必填有没有给），
 * `normalizeToolArguments` 管的是**形状**（字符串化的对象/数组要不要解一次）。
 * 两者都不管**内容长什么样**。而模型给的路径经常带着一层"人类习惯"的壳：
 *
 *   读 "src/a.ts" 这样的写法带引号、带 `file://`、Windows 上反斜杠、多重斜杠、
 *   带尾随斜杠、前面多了空格 —— 工具拿到就 ENOENT，模型看到"文件不存在"，
 *   于是一本正经地再读一遍同一个错误路径。
 *
 * 这一层只做**确定、幂等、不猜语义**的规范化，六条规则：
 *
 *   ① 首尾空白                      ② 成对引号 / 反引号
 *   ③ `file://` 前缀                ④ 反斜杠 → 正斜杠
 *   ⑤ 中间多重斜杠压成一条（保留 UNC 前导双斜杠）
 *   ⑥ 尾随斜杠（根 `/` 与 `C:/` 除外）
 *
 * 三条**刻意不做**的事，写在这里是为了让后来的人不用重新争论：
 *   - 不展开 `~`：CLI 的根是工作区，`~` 到底是家目录还是工作区没有确定答案，猜错比不改更糟；
 *   - 不补全、不纠大小写：那是"猜"，猜错会把一次明确的失败变成一次悄悄写错文件；
 *   - 不动中间的空白：文件名里本来就可能有空格，只能去首尾。
 */

// 类型只借用、不运行时依赖（type-only import 编译后消失，不构成运行期环）
import type { ToolParameter, ToolSchema } from './index.js';

/** 视为"路径"的字段名（按参数名判，schema 描述里写"路径"也算） */
export const PATH_FIELD_NAMES: readonly string[] = Object.freeze([
  'path',
  'paths',
  'cwd',
  'dir',
  'directory',
  'file',
  'target',
  'source',
  'root',
  'workdir',
  'pattern_path',
]);

/** 单条字段被改写的记录（回给模型，让它知道我动了什么） */
export interface PathSanitizeNote {
  field: string;
  from: string;
  to: string;
  rules: string[];
}

export interface PathSanitizeResult {
  args: Record<string, unknown>;
  notes: PathSanitizeNote[];
  /** 被改写的字段路径（含数组下标，如 `paths[0]`） */
  fields: string[];
}

interface StringSanitize {
  value: string;
  rules: string[];
}

const RULE_NAMES: Record<string, string> = {
  trim: '去首尾空白',
  quotes: '去成对引号',
  fileUrl: '去 file:// 前缀',
  backslash: '反斜杠改正斜杠',
  collapse: '多重斜杠压成一条',
  trailing: '去尾随斜杠',
};

/**
 * 单条路径字符串的规范化。
 *
 * 幂等：对同一输入跑两次，第二次不产生任何规则命中（`rules` 为空）。
 */
export function sanitizePathString(raw: string): StringSanitize {
  if (typeof raw !== 'string' || raw.length === 0) return { value: raw, rules: [] };
  const rules: string[] = [];
  let value = raw;

  const trimmed = value.trim();
  if (trimmed !== value) {
    rules.push('trim');
    value = trimmed;
  }

  // 成对引号：只剥**首尾成对**的一层，中间引号属于文件名的一部分
  if (value.length >= 2) {
    const first = value.charAt(0);
    const last = value.charAt(value.length - 1);
    const pairs: Record<string, string> = { '"': '"', "'": "'", '`': '`' };
    if (pairs[first] === last) {
      value = value.slice(1, -1).trim();
      rules.push('quotes');
    }
  }

  if (/^file:\/\//i.test(value)) {
    value = value.replace(/^file:\/\//i, '');
    // file:///C:/x → C:/x（file://localhost/C:/x 同样落到 C:/x）
    value = value.replace(/^localhost/i, '');
    if (/^\/[A-Za-z]:/.test(value)) value = value.slice(1);
    rules.push('fileUrl');
  }

  if (value.includes('\\')) {
    value = value.replace(/\\/g, '/');
    rules.push('backslash');
  }

  // 中间多重斜杠：保留开头的 `//`（UNC 语义），其后压缩
  const collapsed = value.replace(/([^/:])[\/]{2,}/g, '$1/').replace(/^([/]{3,})/, '//');
  if (collapsed !== value) {
    value = collapsed;
    rules.push('collapse');
  }

  if (value.length > 1 && value.endsWith('/')) {
    const stripped = value.replace(/[\/]+$/, '');
    const keepsRoot = stripped === '' || /^[A-Za-z]:$/.test(stripped) || stripped === '/';
    value = keepsRoot ? (stripped === '' ? '/' : `${stripped}/`) : stripped;
    if (!keepsRoot) rules.push('trailing');
  }

  return { value, rules };
}

function declaredStringLike(param: ToolParameter): 'string' | 'array-of-string' | null {
  if (param.type === 'string') return 'string';
  if (param.type === 'array' && param.items?.type === 'string') return 'array-of-string';
  return null;
}

function looksLikePathField(name: string, param: ToolParameter | undefined): boolean {
  if (PATH_FIELD_NAMES.includes(name)) return true;
  const description = param?.description ?? '';
  return description.includes('路径') || description.includes('目录') || description.includes('文件');
}

/**
 * 对一整组参数做事前卫生。
 *
 * 只处理 schema 声明为字符串（或字符串数组）且字段名/描述像路径的字段；
 * 没有 schema 时按字段名白名单判，**不**凭描述猜（没有 schema 就没有描述）。
 */
export function sanitizePathArgs(
  args: Record<string, unknown>,
  schema?: ToolSchema,
): PathSanitizeResult {
  const notes: PathSanitizeNote[] = [];
  const fields: string[] = [];
  if (!args || typeof args !== 'object') return { args, notes, fields };

  const out: Record<string, unknown> = { ...args };

  for (const [name, raw] of Object.entries(args)) {
    const param = schema?.parameters?.properties?.[name];
    if (!looksLikePathField(name, param)) continue;

    if (typeof raw === 'string') {
      const literal = param ? declaredStringLike(param) : 'string';
      if (param && literal === null) continue;
      const result = sanitizePathString(raw);
      if (result.rules.length === 0) continue;
      out[name] = result.value;
      notes.push({ field: name, from: raw, to: result.value, rules: result.rules });
      fields.push(name);
      continue;
    }

    if (Array.isArray(raw)) {
      const literal = param ? declaredStringLike(param) : 'array-of-string';
      if (literal !== 'array-of-string') continue;
      const replaced: unknown[] = [...raw];
      let touched = false;
      raw.forEach((item, index) => {
        if (typeof item !== 'string') return;
        const result = sanitizePathString(item);
        if (result.rules.length === 0) return;
        replaced[index] = result.value;
        notes.push({ field: `${name}[${index}]`, from: item, to: result.value, rules: result.rules });
        fields.push(`${name}[${index}]`);
        touched = true;
      });
      if (touched) out[name] = replaced;
    }
  }

  return { args: fields.length > 0 ? out : args, notes, fields };
}

/** 一行读数：给台账与诊断用 */
export function formatPathSanitizeLine(result: PathSanitizeResult): string {
  if (result.notes.length === 0) return '[路径卫生] 无改写';
  const rules = [...new Set(result.notes.flatMap((note) => note.rules))]
    .map((rule) => RULE_NAMES[rule] ?? rule)
    .join('、');
  return `[路径卫生] 改写 ${result.fields.length} 个字段：${result.fields.join(',')}（${rules}）`;
}

export { RULE_NAMES as PATH_SANITIZE_RULE_NAMES };

/** 会话级计数：改写了多少次、命中了哪几条规则（诊断与台账用） */
interface PathSanitizeStats {
  calls: number;
  fixedCalls: number;
  fixedFields: number;
  rules: Map<string, number>;
}

const stats: PathSanitizeStats = { calls: 0, fixedCalls: 0, fixedFields: 0, rules: new Map() };

/** 每次调用前记一笔（无论有没有改写都计入 calls） */
export function recordPathSanitize(result: PathSanitizeResult): PathSanitizeResult {
  stats.calls += 1;
  if (result.fields.length === 0) return result;
  stats.fixedCalls += 1;
  stats.fixedFields += result.fields.length;
  for (const note of result.notes) {
    for (const rule of note.rules) stats.rules.set(rule, (stats.rules.get(rule) ?? 0) + 1);
  }
  return result;
}

export function pathSanitizeStats(): {
  calls: number;
  fixedCalls: number;
  fixedFields: number;
  rules: Record<string, number>;
} {
  return {
    calls: stats.calls,
    fixedCalls: stats.fixedCalls,
    fixedFields: stats.fixedFields,
    rules: Object.fromEntries(stats.rules),
  };
}

export function resetPathSanitizeStats(): void {
  stats.calls = 0;
  stats.fixedCalls = 0;
  stats.fixedFields = 0;
  stats.rules.clear();
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
