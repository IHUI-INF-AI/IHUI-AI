#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Exec Broker 客户端：沙箱内的调用方用它与用户会话里的代理通信。
 * 退出码：0=命令成功；非 0=命令失败；3=代理不可用；4=鉴权失败。
 */
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOKEN_FILE = path.join(ROOT, '.ihui-agent', 'state', 'exec-broker.token');
const PORT = Number(process.env.IHUI_EXEC_BROKER_PORT || 9462);
const HOST = '127.0.0.1';

const argv = process.argv.slice(2);
const getFlag = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const ping = argv.includes('--ping');
const spawnMode = argv.includes('--spawn');
const cwd = getFlag('--cwd') || process.cwd();
const timeoutMs = Number(getFlag('--timeout') || 600000);
const logPath = getFlag('--log');
const envPairs = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--env' && argv[i + 1]) {
    envPairs.push(argv[i + 1]);
    i++;
  }
}
const env = Object.fromEntries(
  envPairs
    .map((s) => {
      const eq = s.indexOf('=');
      return eq > 0 ? [s.slice(0, eq), s.slice(eq + 1)] : null;
    })
    .filter(Boolean),
);
const rest = argv.indexOf('--');
const command = rest >= 0 ? argv.slice(rest + 1).join(' ') : '';

function readToken() {
  try {
    return fs.readFileSync(TOKEN_FILE, 'utf8').trim();
  } catch {
    return '';
  }
}

function fail(code, message) {
  console.error(message);
  process.exit(code);
}

const token = readToken();
if (!token) fail(3, '[exec-broker] 代理令牌不存在：代理未启动');

const socket = net.connect({ port: PORT, host: HOST });
let done = false;
let exitCode = 0;
const timeout = setTimeout(() => {
  if (!done) fail(3, '[exec-broker] 连接代理超时');
}, 5000);

socket.setEncoding('utf8');
socket.on('connect', () => {
  clearTimeout(timeout);
  if (ping) {
    socket.write(JSON.stringify({ token, type: 'ping' }) + '\n');
  } else {
    if (!command) fail(2, '[exec-broker] 缺少命令（用 -- 分隔）');
    socket.write(JSON.stringify({ token, type: spawnMode ? 'spawn' : 'run', command, cwd, timeoutMs, logPath, env }) + '\n');
  }
});

let buffer = '';
socket.on('data', (chunk) => {
  buffer += chunk;
  let idx;
  while ((idx = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, idx).trim();
    buffer = buffer.slice(idx + 1);
    if (!line) continue;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      continue;
    }
    if (msg.type === 'pong') {
      console.log(`[exec-broker] 在线 pid=${msg.pid} session=${msg.sessionId ?? '?'}`);
      done = true;
      socket.destroy();
      process.exit(0);
    } else if (msg.type === 'spawned') {
      console.log(`[exec-broker] 已启动 pid=${msg.pid}`);
      done = true;
      socket.destroy();
      process.exit(msg.ok ? 0 : 1);
    } else if (msg.type === 'chunk') {
      (msg.stream === 'stderr' ? process.stderr : process.stdout).write(msg.data);
    } else if (msg.type === 'done') {
      done = true;
      if (!msg.ok) {
        const reason = msg.timedOut ? '超时被结束' : msg.error || `退出码 ${msg.code}`;
        console.error(`\n[exec-broker] 命令失败：${reason}`);
      }
      exitCode = msg.ok ? 0 : msg.code && Number.isInteger(msg.code) ? msg.code : 1;
      socket.destroy();
      process.exit(exitCode);
    }
  }
});

socket.on('error', (err) => {
  clearTimeout(timeout);
  if (!done) fail(3, `[exec-broker] 无法连接代理：${err.message}`);
});
socket.on('close', () => {
  clearTimeout(timeout);
  if (!done) fail(3, '[exec-broker] 连接被关闭，未拿到执行结果');
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
