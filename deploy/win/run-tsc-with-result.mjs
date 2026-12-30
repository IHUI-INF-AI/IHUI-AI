#!/usr/bin/env node
// 2026-12-31:部署并行类型检查包装器。
// 原部署脚本直接起 tsc 并在 next build 结束后阻塞等待;现在 next build 一结束就继续做
// 静态搬运/目标色启动/边缘预构建,类型检查结果改由切流前置闸在换流前 fail-closed 校验。
// 本包装器把最终退出码原子写入 result JSON(含输出尾部),并承接原脚本的 TS6053 增量缓存
// 失效自愈:删 buildinfo 后全量复检一次,避免把陈旧缓存误报成类型错误。
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const args = process.argv.slice(2);
function val(flag) {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : '';
}
const resultPath = val('--result');
const buildInfo = val('--buildinfo');
const failLog = val('--faillog');
if (!resultPath || !buildInfo) {
  console.error('用法: node run-tsc-with-result.mjs --result <result.json> --buildinfo <file.tsbuildinfo>');
  process.exit(2);
}

function writeResult(exitCode, extra = {}) {
  try {
    fs.mkdirSync(path.dirname(resultPath), { recursive: true });
    const tmp = `${resultPath}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify({ exitCode, finishedAt: new Date().toISOString(), ...extra }));
    fs.renameSync(tmp, resultPath);
  } catch (e) {
    console.error(`[TSC-WRAP] WARN 结果未落盘:${e?.message || e}`);
  }
}

function runTsc() {
  return new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      [
        '--max-old-space-size=8192',
        'node_modules/typescript/bin/tsc',
        '-p', 'tsconfig.build.json',
        '--noEmit',
        '--incremental',
        '--tsBuildInfoFile', buildInfo,
        '--pretty', 'false',
      ],
      { cwd: process.cwd(), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }
    );
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => {
      process.stdout.write(d);
      if (out.length < 2 * 1024 * 1024) out += d.toString('utf8');
    });
    child.stderr.on('data', (d) => {
      process.stderr.write(d);
      if (err.length < 2 * 1024 * 1024) err += d.toString('utf8');
    });
    child.on('error', (e) => {
      const msg = String(e?.message || e);
      process.stderr.write(`${msg}\n`);
      resolve({ code: 1, signal: null, out: '', err: msg });
    });
    child.on('close', (code, signal) => resolve({ code: code ?? 1, signal: signal || null, out, err }));
  });
}

const startedAt = Date.now();
let r = await runTsc();
let retried = false;
if (r.code !== 0 && /TS6053/.test(`${r.out}\n${r.err}`)) {
  retried = true;
  console.error('[TSC-WRAP] TS6053 命中:清除增量缓存后全量复检');
  try { fs.rmSync(buildInfo, { force: true }); } catch { /* 清不掉就让 tsc 自己报 */ }
  r = await runTsc();
}
const ok = r.code === 0;
const tail = `${r.err}\n${r.out}`.trim().slice(-1500);
writeResult(ok ? 0 : 1, { ms: Date.now() - startedAt, retried, signal: r.signal, tail });
if (!ok && failLog) {
  try {
    fs.mkdirSync(path.dirname(failLog), { recursive: true });
    fs.appendFileSync(failLog, `${JSON.stringify({ at: new Date().toISOString(), ms: Date.now() - startedAt, retried, tail })}\n`);
  } catch { /* 失败记录写不了也不掩盖退出码 */ }
}
console.log(`[TSC-WRAP] 类型检查${ok ? '通过' : `失败(exit=${r.code})`} ${((Date.now() - startedAt) / 1000).toFixed(1)}s${retried ? ' (已复检)' : ''}`);
process.exit(ok ? 0 : 1);
