// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 第五十八轮基准：第三方 hooks 配置互操作
// 用 Cursor / Claude Code 官方文档里的真实配置样例，验"双向都认、降级写明、认不出不丢、重复去重"。
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectSource, mergeNormalized, normalizeHooksConfig } from '../apps/cli/src/hooks/interop.ts';
import { makeThunkCasePusher } from '../scripts/lib/selftest-registrant.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const cases = [];
const check = makeThunkCasePusher(cases)

// Cursor 官方样例：.cursor/hooks.json
const CURSOR_SAMPLE = {
  version: 1,
  hooks: {
    preToolUse: [{ command: '.cursor/hooks/validate.sh', matcher: 'Shell' }],
    postToolUse: [{ command: '.cursor/hooks/audit.sh' }],
    beforeShellExecution: [{ command: '.cursor/hooks/sql-guard.sh', timeout: 5, failClosed: true }],
    afterFileEdit: [{ command: '.cursor/hooks/fmt.sh' }],
    beforeTabFileRead: [{ command: '.cursor/hooks/tab.sh' }],
  },
};

// Claude Code 官方样例：.claude/settings.json
const CLAUDE_SAMPLE = {
  hooks: {
    PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: './hooks/validate-shell.sh' }] }],
    PostToolUse: [{ matcher: '*', hooks: [{ type: 'command', command: './hooks/audit.sh' }] }],
    UserPromptSubmit: [{ hooks: [{ type: 'command', command: './hooks/prompt.sh', timeout: 10 }] }],
  },
};

// 第六十轮：三态事件的落点选择（默认覆盖优先，显式开启才换保真三态）
check('三态事件默认落 preToolCall（覆盖面优先）', () => {
  const r = normalizeHooksConfig({ version: 1, hooks: { beforeShellExecution: [{ command: 'g.sh' }] } });
  return r.config.preToolCall?.length === 1 && r.config.permissionRequest === undefined;
});

check('显式开启后落 permissionRequest，谓词跟随', () => {
  const r = normalizeHooksConfig(
    {
      version: 1,
      hooks: {
        beforeShellExecution: [{ command: 'g.sh' }],
        beforeMCPExecution: [{ command: 'm.sh' }],
      },
    },
    undefined,
    { cursorTripleState: true },
  );
  return (
    r.config.permissionRequest?.length === 2 &&
    r.config.permissionRequest[0].matchTool === 'Bash' &&
    r.config.permissionRequest[1].matchTool === 'mcp:*' &&
    r.config.preToolCall === undefined
  );
});

check('默认关闭时降级记录带出开关', () => {
  const r = normalizeHooksConfig({ version: 1, hooks: { beforeShellExecution: [{ command: 'g.sh' }] } });
  return r.degraded[0]?.switchHint === 'IHUI_HOOKS_CURSOR_TRIPLE=1';
});

check('Cursor 样例可识别', () => {
  const r = normalizeHooksConfig(CURSOR_SAMPLE);
  return r.source === 'cursor' && r.config.preToolCall?.length === 2 && r.config.preToolCall[0].command.includes('validate');
});

check('Claude 样例可识别', () => {
  const r = normalizeHooksConfig(CLAUDE_SAMPLE);
  return r.source === 'claude' && r.config.preToolCall?.length === 1 && r.config.postToolCall?.length === 1;
});

check('timeout 秒 → 毫秒', () => {
  const r = normalizeHooksConfig(CLAUDE_SAMPLE);
  return r.config.userPromptSubmit?.[0].timeout === 10000;
});

check('beforeShellExecution 降级到 Bash 谓词', () => {
  const r = normalizeHooksConfig(CURSOR_SAMPLE);
  const entry = r.config.preToolCall?.find((e) => e.matchTool === 'Bash');
  return Boolean(entry) && r.degraded.some((d) => d.from === 'beforeShellExecution');
});

check('beforeShellExecution 如实标注 ask 不可表达', () => {
  const r = normalizeHooksConfig(CURSOR_SAMPLE);
  const d = r.degraded.find((x) => x.from === 'beforeShellExecution');
  return d?.suggestEvent === 'permissionRequest' && Array.isArray(d?.expressible);
});

check('failClosed → blockOnError', () => {
  const r = normalizeHooksConfig(CURSOR_SAMPLE);
  return r.config.preToolCall?.some((e) => e.blockOnError === true) === true;
});

check('Tab 钩子如实报 unknown 不静默丢', () => {
  const r = normalizeHooksConfig(CURSOR_SAMPLE);
  return r.unknownEvents.includes('beforeTabFileRead');
});

check('双源同机合并去重（官方自陈会重复触发）', () => {
  const a = normalizeHooksConfig({ version: 1, hooks: { preToolUse: [{ command: 'same.sh' }] } });
  const b = normalizeHooksConfig({ hooks: { PreToolUse: [{ hooks: [{ command: 'same.sh' }] }] } });
  const m = mergeNormalized([a, b]);
  return m.config.preToolCall?.length === 1 && m.duplicateRemoved >= 1;
});

check('type=prompt 计不支持', () => {
  const r = normalizeHooksConfig({ version: 1, hooks: { preToolUse: [{ type: 'prompt', command: 'x' }] } });
  return r.unsupportedEntries === 1 && !r.config.preToolCall;
});

check('幂等：同输入两次同输出', () => {
  const r1 = normalizeHooksConfig(CLAUDE_SAMPLE);
  const r2 = normalizeHooksConfig(CLAUDE_SAMPLE);
  return JSON.stringify(r1) === JSON.stringify(r2);
});

check('100 事件批量归一 < 15ms', () => {
  const hooks = {};
  for (let i = 0; i < 100; i += 1) hooks[`preToolUse`] = [{ command: `cmd-${i}.sh` }];
  const big = { version: 1, hooks: { preToolUse: Array.from({ length: 100 }, (_, i) => ({ command: `cmd-${i}.sh` })) } };
  void hooks;
  const t0 = Date.now();
  const r = normalizeHooksConfig(big);
  const ms = Date.now() - t0;
  return r.config.preToolCall?.length === 100 && ms < 15;
});

check('来源判定三档', () => {
  return detectSource(CURSOR_SAMPLE) === 'cursor'
    && detectSource(CLAUDE_SAMPLE) === 'claude'
    && detectSource({ hooks: { preToolCall: [] } }) === 'native';
});

let passed = 0;
const results = [];
const t0 = Date.now();
for (const c of cases) {
  let ok = false; let msg = '';
  try { ok = c.fn() === true; } catch (e) { ok = false; msg = String(e && e.message); }
  if (ok) passed += 1;
  results.push({ name: c.name, ok, msg });
}
const elapsedMs = Date.now() - t0;
const out = { bench: 'hooks-interop', startedAt: new Date().toISOString(), elapsedMs, pass: passed, total: cases.length, checks: results };
const file = join(__dirname, `hooks-interop-${Date.now()}.json`);
writeFileSync(file, JSON.stringify(out, null, 2));
console.log(`${passed}/${cases.length} in ${elapsedMs}ms -> ${file}`);
for (const r of results) if (!r.ok) console.log('FAIL', r.name, r.msg);
process.exit(passed === cases.length ? 0 : 1);
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
