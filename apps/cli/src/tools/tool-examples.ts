// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具入参示例（Tool Use Examples）—— 「schema 之外的用法说明」的单一数据源。
 *
 * 立因（2026-11-30，对标 Anthropic 2025-11 发布、2026-02 GA 的 tool use examples）：
 * JSON schema 只能表达「结构合法」，表达不了「什么时候该填哪个可选参数」「同族工具怎么选」。
 * 实测缺口：本仓 12 枚高频工具的参数说明全是散文，模型只能靠猜；Anthropic 官方数据表明
 * 给示例能把复杂工具的一次通过率显著抬高。
 *
 * 三条纪律：
 *  1) 示例是**数据**不是代码：本文件不 import 任何工具模块，避免与 tools/index.ts 成环；
 *  2) 示例的每个键必须真实存在于该工具的 parameters（由 `tool-examples.test.ts` 逐条核对），
 *     宁可少写一条，也不写 schema 里没有的键 —— 假示例比没有示例更坏；
 *  3) 只在投影/渲染层消费，不改 Tool 对象、不改注册表：关掉 `IHUI_TOOL_EXAMPLES=0` 即逐字节回到旧行为。
 *
 * 预算：单工具示例块 ≤ 600 字节、≤ 3 条。前缀预算已经很紧（常驻面 15.5KB），
 * 示例只能做「点睛」，不能变成第二份说明书。
 */

export interface ToolInputExample {
  /** 什么时候该用这条形态（一句话，给模型判断用）。 */
  readonly when: string;
  /** 真实入参；键必须在工具 schema 的 parameters 里存在。 */
  readonly input: Readonly<Record<string, unknown>>;
}

/** 单工具示例块字节上限（含标题与换行）。 */
export const TOOL_EXAMPLE_BLOCK_MAX_BYTES = 600;
/** 单工具示例条数上限。 */
export const TOOL_EXAMPLE_MAX_ITEMS = 3;

/**
 * 高频工具示例表。
 *
 * 覆盖口径：一次编码任务里调用频次最高的 12 枚（读/写/改/搜/跑/提交/测试/待办/提问/派活/开网页）。
 * 低频长尾族（debug_/browser_page_/git_branch_ 等）不登记 —— 它们本来就走延迟装载，
 * 命中后再给完整 schema，示例对它们没有边际收益。
 */
export const TOOL_INPUT_EXAMPLES: Readonly<Record<string, readonly ToolInputExample[]>> = {
  read_file: [
    { when: '读整个小文件', input: { path: 'src/config.ts' } },
    { when: '文件很长、只想看报错附近', input: { path: 'src/app.ts', offset: 120, limit: 80 } },
  ],
  write_file: [
    {
      when: '新建一个此前不存在的文件',
      input: { path: 'src/utils/date.ts', content: 'export function pad(n: number): string {\n  return String(n).padStart(2, "0");\n}\n' },
    },
    {
      when: '整体重写已有文件（必须先 read_file 读过）',
      input: { path: 'src/utils/date.ts', content: '// 新全文\n' },
    },
  ],
  edit_file: [
    {
      when: '改一行常量（search 必须与磁盘逐字符一致）',
      input: { path: 'src/config.ts', search: 'const TIMEOUT = 30;', replace: 'const TIMEOUT = 60;' },
    },
    {
      when: '同一段文本在多处出现、确认都要替换',
      input: { path: 'src/legacy.ts', search: 'oldName(', replace: 'newName(', replace_all: true },
    },
    {
      when: '一次改多处（patch 里每个块独立匹配）',
      input: { path: 'src/api.ts', patch: '<<<<<<< SEARCH\nconst BASE = "http://a";\n=======\nconst BASE = "https://b";\n>>>>>>> REPLACE' },
    },
  ],
  grep: [
    { when: '按正则搜代码内容', input: { pattern: 'TODO\\(' } },
    { when: '只搜某类文件、限定目录', input: { pattern: 'export class', glob: 'src/**/*.ts' } },
  ],
  glob: [
    { when: '按文件名通配找文件', input: { pattern: '**/*.test.ts' } },
    { when: '只在某个目录下找（把目录写进 pattern）', input: { pattern: 'apps/cli/**/package.json' } },
  ],
  run_command: [
    { when: '跑一次性校验命令（前台，带超时）', input: { command: 'pnpm --dir apps/cli exec vitest run tests/tool-search-quality.test.ts', timeout_ms: 120000 } },
    { when: '跑长任务、不阻塞当前回合', input: { command: 'pnpm --dir apps/cli typecheck', background: true } },
  ],
  git_commit: [
    { when: '提交已暂存内容', input: { message: 'fix(cli): 修正工具检索的 CJK 二元组上限' } },
    {
      when: '只提交指定路径（不动其它已暂存文件）',
      input: { message: 'feat(cli): 工具示例', paths: ['apps/cli/src/tools/tool-examples.ts'] },
    },
  ],
  run_tests: [
    { when: '跑全部测试', input: {} },
    { when: '只跑某个测试文件', input: { filter: 'tool-search-quality' } },
  ],
  todo_write: [
    {
      when: '把多步任务拆成清单（首次写入，全量替换）',
      input: {
        todos: [
          { id: '1', content: '补工具示例', status: 'in_progress', priority: 'high' },
          { id: '2', content: '跑回归', status: 'pending', priority: 'medium' },
        ],
      },
    },
    { when: '只更新某一条、保留其余', input: { merge: true, todos: [{ id: '1', content: '补工具示例', status: 'completed', priority: 'high' }] } },
  ],
  ask_user_question: [
    {
      when: '两条路都可行、需要用户拍板',
      input: {
        question: '这次改造先动哪条线？',
        header: '选择范围',
        options: [
          { label: '先拉平双栈', description: '两周内补检索/流式/示例，收益最快' },
          { label: '先补评测', description: '先出 BFCL 风格分数，再谈优化' },
        ],
      },
    },
  ],
  dispatch_subagent: [
    {
      when: '把一个可独立验证的子任务派出去（隔离工作区，避免抢文件）',
      input: { task: '在 apps/cli 内补 tool-examples 单测，跑 vitest 并回报结果', persona: 'coder', isolation: 'worktree' },
    },
    {
      when: '只读调研，不改任何文件',
      input: { task: '梳理 tool-search.ts 的打分权重与现有质量用例', persona: 'researcher', capabilityMode: 'read-only' },
    },
  ],
  browser_navigate: [
    { when: '打开一个页面做后续操作', input: { url: 'https://example.com/login' } },
  ],
};

/** 环境开关：`IHUI_TOOL_EXAMPLES=0` 关闭（逐字节回到无示例的旧行为）。 */
export function isToolExamplesEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = env.IHUI_TOOL_EXAMPLES;
  if (raw === undefined) return true;
  return !['0', 'off', 'false', 'no'].includes(raw.trim().toLowerCase());
}

/** 按工具名取示例（无登记返回空数组，调用方不必判 undefined）。 */
export function lookupToolInputExamples(
  name: string,
  examples: Readonly<Record<string, readonly ToolInputExample[]>> = TOOL_INPUT_EXAMPLES,
): readonly ToolInputExample[] {
  return examples[name] ?? [];
}

/** 示例入参的单行 JSON（键序保持登记顺序，便于人读与快照比对）。 */
function toInputJson(input: Readonly<Record<string, unknown>>): string {
  return JSON.stringify(input);
}

/**
 * 渲染示例块（供 prompt 模式的 `renderToolSchema` 与 provider 的 description 共用）。
 *
 * 返回空串 = 无示例或开关关闭；调用方拼接时不额外加空行。
 * 超预算时按「整条丢弃」截断，绝不切半条 —— 半条 JSON 会教坏模型。
 */
export function renderToolExampleBlock(
  name: string,
  options: {
    readonly examples?: readonly ToolInputExample[];
    readonly maxBytes?: number;
    readonly maxItems?: number;
    readonly enabled?: boolean;
  } = {},
): string {
  if (options.enabled === false) return '';
  const list = options.examples ?? lookupToolInputExamples(name);
  if (list.length === 0) return '';

  const maxBytes = options.maxBytes ?? TOOL_EXAMPLE_BLOCK_MAX_BYTES;
  const maxItems = options.maxItems ?? TOOL_EXAMPLE_MAX_ITEMS;
  const header = '\n\n示例:';
  let block = header;
  let used = Buffer.byteLength(header, 'utf8');
  let count = 0;
  for (const example of list) {
    if (count >= maxItems) break;
    const line = `\n- ${example.when}: ${name}(${toInputJson(example.input)})`;
    const lineBytes = Buffer.byteLength(line, 'utf8');
    if (used + lineBytes > maxBytes) break;
    block += line;
    used += lineBytes;
    count += 1;
  }
  return count === 0 ? '' : block;
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
