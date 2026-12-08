// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 第五十七轮：真实对标取证扫描器（Claude Code / Cursor 能力面 vs 本仓代码）
// 只做一件事：把"能力项 -> 本仓真实文件与行号"的对应关系跑出来，产 JSON 供报告引用。
// 反方向也扫：本仓独有、竞品公开文档里没有明说的工程闸。
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
// 扫描面按「工具能力住哪」定，不按「哪个 app 名字像 CLI」定（2026-12-07 修）。
// 原实现只扫 apps/cli/src，导致服务端工具实现（run_python / run_command_background /
// bg_command_output 全在 apps/ai-service/app/services）永远命中不了，把已具备的能力
// 判成 absent。判据衡量能力是否存在，就得扫到能力真正落地的目录。
const SRC_ROOTS = [
  join(ROOT, 'apps/cli/src'),
  join(ROOT, 'apps/ai-service/app'),
];
const TESTS = join(ROOT, 'apps/cli/tests');

function walk(dir, out = [], ext = '.ts') {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out, ext);
    else if (p.endsWith(ext)) out.push(p);
  }
  return out;
}

const srcFiles = SRC_ROOTS.flatMap((dir) => [
  ...walk(dir),
  ...walk(dir, [], '.py'),
]);
const testFiles = walk(TESTS);

// 竞品能力项（出处：本轮抓取的官方文档 URL，见 report 引用）
const COMPETITOR = [
  { id: 'cc-subagent', vendor: 'Claude Code', name: '子代理（独立上下文 / tools 限定 / model 路由）', source: 'https://code.claude.com/docs/en/sub-agents' },
  { id: 'cc-hooks', vendor: 'Claude Code', name: 'Hooks 生命周期（PreToolUse/PostToolUse/SessionStart/Stop/PreCompact）', source: 'https://code.claude.com/docs/en/plugins-reference' },
  { id: 'cc-permissions', vendor: 'Claude Code', name: '权限规则 allow/deny/ask + auto 分类器', source: 'https://code.claude.com/docs/en/tools-reference' },
  { id: 'cc-mcp', vendor: 'Claude Code', name: 'MCP（stdio/http/sse/ws + OAuth + resources）', source: 'https://code.claude.com/docs/en/tools-reference' },
  { id: 'cc-lsp', vendor: 'Claude Code', name: 'LSP 工具（跳定义/找引用/类型错误）', source: 'https://code.claude.com/docs/en/tools-reference' },
  { id: 'cc-monitor', vendor: 'Claude Code', name: 'Monitor：后台命令逐行回喂', source: 'https://code.claude.com/docs/en/tools-reference' },
  { id: 'cc-worktree', vendor: 'Claude Code', name: 'EnterWorktree/ExitWorktree 隔离工作树', source: 'https://code.claude.com/docs/en/tools-reference' },
  { id: 'cc-skills', vendor: 'Claude Code', name: 'Skill 工具（按需加载流程文档）', source: 'https://code.claude.com/docs/en/tools-reference' },
  { id: 'cur-checkpoint', vendor: 'Cursor', name: 'Checkpoints：改前快照 + 一键 restore 文件', source: 'https://cursor.com/docs/agent/overview' },
  { id: 'cur-queue', vendor: 'Cursor', name: 'Queued messages / steer at next tool call', source: 'https://cursor.com/docs/agent/overview' },
  { id: 'cur-nolimit', vendor: 'Cursor', name: '工具调用次数无上限（刻意不设预算）', source: 'https://cursor.com/docs/agent/overview' },
  { id: 'cur-browser', vendor: 'Cursor', name: 'Browser 工具（截图/交互/视觉验证）', source: 'https://cursor.com/docs/agent/overview' },
  { id: 'cur-imggen', vendor: 'Cursor', name: 'Image generation 工具', source: 'https://cursor.com/docs/agent/overview' },
  { id: 'cur-grep', vendor: 'Cursor', name: 'Instant Grep 索引检索 + Explore 子代理', source: 'https://cursor.com/docs/agent/overview' },
  { id: 'cur-cloud', vendor: 'Cursor', name: 'Cloud Agent（隔离 VM / 多仓 / artifacts）', source: 'https://cursor.com/docs/cloud-agent' },
  { id: 'cur-hooks', vendor: 'Cursor', name: 'hooks.json（preToolUse/beforeShellExecution/afterFileEdit/stop）', source: 'https://cursor.com/docs/agent/overview' },
];

// 我方能力项（本轮 57 轮真实改造产物，逐条给模块名）
const OURS_UNIQUE = [
  { id: 'u-rate-budget', name: '窗口级工具调用速率预算（read/write/spawn 分档 + 不对称超限语义）', file: 'apps/cli/src/tools/tool-call-rate-budget.ts' },
  { id: 'u-dedup', name: '只读结果去重与引用化（哈希+长度+产物可取回）', file: 'apps/cli/src/tools/result-dedup.ts' },
  { id: 'u-diff', name: '结果差集视图（行多重集 + 变化量阈值）', file: 'apps/cli/src/tools/result-diff-view.ts' },
  { id: 'u-path', name: '路径参数卫生层（六条确定规则 + 三条刻意不做）', file: 'apps/cli/src/tools/path-arg-sanitizer.ts' },
  { id: 'u-inject', name: '工具结果指令注入检测（只标记不拦截）', file: 'apps/cli/src/tools/result-injection-guard.ts' },
  { id: 'u-recover', name: '引用可取回性闸（四项判据 + 注入式钩子）', file: 'apps/cli/src/tools/artifact-recoverability.ts' },
  { id: 'u-argguide', name: '参数错误可执行建议（十类）', file: 'apps/cli/src/tools/arg-error-guidance.ts' },
  { id: 'u-failguide', name: '工具失败可执行建议（七类）', file: 'apps/cli/src/tools/tool-failure-guidance.ts' },
  { id: 'u-secret', name: '结果凭据打码（六类高置信形态）', file: 'apps/cli/src/tools/secret-redaction.ts' },
  { id: 'u-benchgate', name: '基准读数回归闸（五判据 + 别名表）', file: 'apps/cli/src/telemetry/bench-regression.ts' },
  // u-portability 已摘（2026-12-07）：apps/cli/src/tools/schema-portability.ts 从不存在，
  // 之前这条一直以 exists:false 挂在清单里、却仍被报告读成"12 项独有"，属自吹读数。
  // 跨协议 schema 可移植性真正落地的只有 MCP inputSchema → 内部 ToolParameter 的
  // convertSchema（apps/cli/src/mcp-runtime.ts），不是 OpenAI/Anthropic/Gemini 互转那一层。
  { id: 'u-pool', name: '子代理池内收割 / 扇出合并计划', file: 'apps/cli/src/tools/subagent.ts' },
];

// 竞品关键词 -> 本仓证据（命中文件 + 行号 + 截断行文本）
const PROBES = {
  'cc-subagent': /subagent|spawn_parallel|subagentSpawn/,
  'cc-hooks': /runSessionStartHooks|runHook\(|loadHooks/, 
  'cc-permissions': /permission|allowlist|denyRule|allowRule/,
  'cc-mcp': /mcpServer|McpClient|mcp["']|stdio.*mcp/i,
  'cc-lsp': /languageServer|LspClient|textDocument\/definition/,
  // cc-monitor 补两条本仓锚点（2026-12-07）：能力同形但命名不同 —— 竞品叫 Monitor /
  // BashOutput，本仓叫 run_command_background / bg_command_output（apps/ai-service/
  // app/services/bg_commands.py）。判据衡量的是"后台命令 + 增量回喂"这个能力是否存在，
  // 锚点就该按能力收，不能只认竞品那套命名。原四个关键词保留，兼容对竞品的直接检索。
  'cc-monitor': /monitorCommand|feedLines|tailFollow|streamLinesToModel|run_command_background|bg_command_output/,
  'cc-worktree': /worktree/,
  'cc-skills': /skillDir|SkillManifest|loadSkill/,
  'cur-checkpoint': /snapshot-store|CheckpointStore|restoreSnapshot/, 
  'cur-queue': /delivery_mode|steered|queueMessage|onSteer/, 
  'cur-nolimit': /noToolCallLimit|unlimitedToolCalls/,
  'cur-browser': /browserNavigate|screenshot|playwright/,
  'cur-imggen': /image_gen|generateImage|imageGeneration/, 
  'cur-grep': /hybrid-search|VectorSearch|embedding-cache/, 
  'cur-cloud': /remote-adapter|sandbox\/policy/, 
  'cur-hooks': /beforeShellExecution|afterFileEdit|preToolUse/,
};

function probe(files, re, max = 3) {
  const hits = [];
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i += 1) {
      if (re.test(lines[i])) {
        hits.push({ file: relative(ROOT, f).replace(/\\/g, '/'), line: i + 1, text: lines[i].trim().slice(0, 120) });
        break; // 每文件只记首条，避免噪音
      }
    }
    if (hits.length >= max) break;
  }
  return hits;
}

const matrix = COMPETITOR.map((c) => {
  const re = PROBES[c.id];
  const ev = re ? probe(srcFiles, re, 3) : [];
  return { ...c, ours: ev, verdict: ev.length > 0 ? 'present' : 'absent' };
});

const ours = OURS_UNIQUE.map((u) => {
  const p = join(ROOT, u.file);
  let exists = false; let lines = 0;
  try { exists = statSync(p).isFile(); lines = readFileSync(p, 'utf8').split('\n').length; } catch { exists = false; }
  const testRe = new RegExp(u.file.split('/').pop().replace('.ts', ''));
  const tests = testFiles.filter((t) => testRe.test(readFileSync(t, 'utf8'))).map((t) => relative(ROOT, t).replace(/\\/g, '/'));
  return { ...u, exists, lines, tests };
});

const out = {
  bench: 'competitor-parity',
  startedAt: new Date().toISOString(),
  srcFiles: srcFiles.length,
  testFiles: testFiles.length,
  competitorItems: matrix,
  oursUnique: ours,
};
const file = join(__dirname, `competitor-parity-${Date.now()}.json`);
writeFileSync(file, JSON.stringify(out, null, 2));
const present = matrix.filter((m) => m.verdict === 'present').length;
console.log(`parity: ${present}/${matrix.length} present; ours-unique: ${ours.filter((o) => o.exists).length}/${ours.length}`);
console.log(`src=${srcFiles.length} tests=${testFiles.length} -> ${file}`);
for (const m of matrix) if (m.verdict === 'absent') console.log('ABSENT', m.id, m.name);
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
