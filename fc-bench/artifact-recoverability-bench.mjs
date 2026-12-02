// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 第五十四轮基准：引用的可取回性闸
// 跑法：pnpm -C apps/cli exec tsx '<绝对路径>\fc-bench\artifact-recoverability-bench.mjs'
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createArtifactRecoverability,
  describeUnrecoverable,
  nodeArtifactProbe,
  verifyArtifactRecoverable,
} from '../apps/cli/src/tools/artifact-recoverability.ts';
import { ReadResultDedup, formatDedupStats } from '../apps/cli/src/tools/result-dedup.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const checks = [];
const push = (name, ok, detail) => checks.push({ name, ok: ok === true, detail: String(detail) });
const t0 = Date.now();

const WS = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-bench-recov-'));
const write = (rel, body) => {
  const abs = path.join(WS, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, body, 'utf8');
  return abs;
};

// ── 真实磁盘：正常产物 ───────────────────────────────────
const artifact = write('.ihui/artifacts/a1.txt', 'x'.repeat(48_000));
{
  const verdict = verifyArtifactRecoverable(artifact, { workspacePath: WS, probe: nodeArtifactProbe() });
  push('真实 48KB 产物可取回', verdict.ok === true && verdict.reason === 'ok', `${verdict.reason} ${path.basename(verdict.absPath)}`);
}

// ── 真实磁盘：删除后不可取回 ─────────────────────────────
{
  const gone = write('.ihui/artifacts/gone.txt', 'body');
  fs.unlinkSync(gone);
  const verdict = verifyArtifactRecoverable(gone, { workspacePath: WS, probe: nodeArtifactProbe() });
  push('产物被删除后判 missing', verdict.reason === 'missing', verdict.reason);
}

// ── 真实磁盘：0 字节 ─────────────────────────────────────
{
  const empty = write('.ihui/artifacts/empty.txt', '');
  const verdict = verifyArtifactRecoverable(empty, { workspacePath: WS, probe: nodeArtifactProbe() });
  push('0 字节产物判 empty', verdict.reason === 'empty', verdict.reason);
}

// ── 真实磁盘：目录冒充产物 ───────────────────────────────
{
  const dir = path.join(WS, '.ihui/artifacts/subdir');
  fs.mkdirSync(dir, { recursive: true });
  const verdict = verifyArtifactRecoverable(dir, { workspacePath: WS, probe: nodeArtifactProbe() });
  push('目录判 not-a-file', verdict.reason === 'not-a-file', verdict.reason);
}

// ── 真实磁盘：越界 ───────────────────────────────────────
{
  const outside = verifyArtifactRecoverable('../../outside.txt', { workspacePath: WS, probe: nodeArtifactProbe() });
  const absOutside = verifyArtifactRecoverable(process.platform === 'win32' ? 'C:/Windows/win.ini' : '/etc/hostname', {
    workspacePath: WS,
    probe: nodeArtifactProbe(),
  });
  push('越界路径一律拒绝（相对 .. 与绝对路径）', outside.reason === 'outside-workspace' && absOutside.reason === 'outside-workspace',
    `${outside.reason} / ${absOutside.reason}`);
}

// ── 保留期：真实 mtime 倒退 30 小时 ──────────────────────
{
  const old = write('.ihui/artifacts/old.txt', 'legacy');
  const past = new Date(Date.now() - 30 * 60 * 60 * 1000);
  fs.utimesSync(old, past, past);
  const verdict = verifyArtifactRecoverable(old, { workspacePath: WS, probe: nodeArtifactProbe() });
  push('超 24h 保留期判 expired', verdict.reason === 'expired', verdict.reason);
}

// ── 接线：产物被清理后，第二次同样的 read 不再折叠 ────────
{
  const target = write('docs/report.md', '# 报告\n' + 'y'.repeat(12_000));
  const body = fs.readFileSync(target, 'utf8');
  const dedup = new ReadResultDedup(200, { recoverable: createArtifactRecoverability({ workspacePath: WS }) });
  const arts = write('.ihui/artifacts/report@1.txt', body);
  dedup.commit({
    toolName: 'read_file', args: { path: 'docs/report.md' }, output: body, ok: true, turn: 3,
    artifactPath: arts, chars: body.length, lines: body.split('\n').length,
  });
  const first = dedup.probe({ toolName: 'read_file', args: { path: 'docs/report.md' }, output: body, ok: true, turn: 5 });
  fs.unlinkSync(arts);
  const second = dedup.probe({ toolName: 'read_file', args: { path: 'docs/report.md' }, output: body, ok: true, turn: 9 });
  push('产物在时折叠、产物被删后退全量', first.hit === true && second.hit === false && second.reason === 'artifact-unrecoverable',
    `第一次 ${first.hit ? '折叠' : '未折叠'}，删除后 ${second.hit ? '仍折叠' : second.reason}`);
  push('退全量计数如实累加', dedup.stats().unrecoverableRetreats === 1 && dedup.stats().records === 0,
    `retreats=${dedup.stats().unrecoverableRetreats} records=${dedup.stats().records}`);
  push('统计行如实写退全量次数', formatDedupStats(dedup.stats()).includes('退回全量 1 次'), formatDedupStats(dedup.stats()));
}

// ── 文案 ─────────────────────────────────────────────────
{
  const words = ['missing', 'expired', 'outside-workspace', 'not-a-file', 'empty'].map((reason) =>
    describeUnrecoverable({ ok: false, reason, absPath: '' }),
  );
  push('五种失败原因都有中文说明', words.every((w) => w.length > 3), words.join(' / '));
}

// ── 性能：1000 次真查盘 ──────────────────────────────────
{
  const can = createArtifactRecoverability({ workspacePath: WS, probe: nodeArtifactProbe() });
  const p0 = Date.now();
  for (let i = 0; i < 1000; i += 1) can(artifact);
  const elapsed = Date.now() - p0;
  push('1000 次真查盘 < 200ms', elapsed < 200, `${elapsed}ms`);
}

try {
  fs.rmSync(WS, { recursive: true, force: true });
} catch {}

const elapsedMs = Date.now() - t0;
const passed = checks.filter((c) => c.ok).length;
const report = { bench: 'artifact-recoverability', round: 54, startedAt: new Date(t0).toISOString(), elapsedMs, pass: passed, total: checks.length, checks };
fs.writeFileSync(path.join(here, `artifact-recoverability-${t0}.json`), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ pass: passed, total: checks.length, elapsedMs }));
for (const c of checks) if (!c.ok) console.log(`FAIL ${c.name} — ${c.detail}`);
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
