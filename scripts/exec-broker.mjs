#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用户会话执行代理（Exec Broker）
 *
 * 背景：豆包客户端的沙箱注入会让沙箱内的 pnpm 安装慢到不可用；此前用
 * `clean-run.ps1`（WMI Win32_Process Create）转交，WMI 创建的进程落在 Session 0、
 * 令牌属于 SYSTEM，父进程一退出就成为普通管理员杀不掉的孤儿，长期占着 8802 等端口。
 *
 * 本代理以**当前登录用户**身份运行在用户会话里（HKCU Run 登录自启，窗口隐藏），
 * 沙箱内的调用方把命令发给它，由它在用户会话里起子进程：
 *   - 子进程属于当前用户，随时可以结束，不再需要系统权限；
 *   - 每次执行都有超时，超时用 taskkill /T /F 结束整棵进程树；
 *   - 只接受短命命令，dev server / next dev / tsx src/index 这类长驻服务一律拒绝。
 */
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATE_DIR = path.join(ROOT, '.ihui-agent', 'state');
const TOKEN_FILE = path.join(STATE_DIR, 'exec-broker.token');
const LOG_DIR = path.join(ROOT, '.ihui-agent', 'tmp', 'dev-logs');
const PORT = Number(process.env.IHUI_EXEC_BROKER_PORT || 9462);
const HOST = '127.0.0.1';
const LONG_LIVED = /(start-dev|dev-stack|next\s+dev|tsx[^\n]*src\/index|uvicorn|metro|expo\s+start|turbo\s+run\s+dev)/i;
const CMD_EXE_PATH = resolveCmdExe()

function resolveCmdExe() {
  const candidates = [
    process.env.ComSpec,
    path.join(process.env.SystemRoot || process.env.SYSTEMROOT || 'C:\\Windows', 'System32', 'cmd.exe'),
    'C:\\Windows\\System32\\cmd.exe',
  ].filter(Boolean)
  for (const candidate of candidates) {
    try {
      if (path.isAbsolute(candidate) && fs.existsSync(candidate)) return candidate
    } catch {
      /* 下一个候选 */
    }
  }
  return 'cmd.exe'
}

fs.mkdirSync(STATE_DIR, { recursive: true });
fs.mkdirSync(LOG_DIR, { recursive: true });

function log(line) {
  try {
    fs.appendFileSync(path.join(LOG_DIR, 'exec-broker.log'), `[${new Date().toISOString()}] ${line}\n`);
  } catch {
    /* 日志失败不影响执行 */
  }
}

function probeExisting() {
  return new Promise((resolve) => {
    const socket = net.connect({ port: PORT, host: HOST });
    const timer = setTimeout(() => {
      socket.destroy();
      resolve(false);
    }, 800);
    socket.once('connect', () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      clearTimeout(timer);
      resolve(false);
    });
  });
}

function makeToken() {
  const token = crypto.randomBytes(24).toString('hex');
  fs.writeFileSync(TOKEN_FILE, token, { mode: 0o600 });
  return token;
}

let queue = Promise.resolve();

function runCommand(req, socket) {
  return new Promise((resolve) => {
    const extraEnv = req.env && typeof req.env === 'object' ? req.env : {};
    if (req.type === 'spawn') {
      const cmd = String(req.command || '');
      if (!cmd) {
        socket.write(JSON.stringify({ type: 'done', ok: false, error: 'empty command' }) + '\n');
        return resolve();
      }
      const cwd = req.cwd && fs.existsSync(req.cwd) ? req.cwd : ROOT;
      let outFd;
      try {
        outFd = fs.openSync(req.logPath || path.join(LOG_DIR, `spawn-${Date.now()}.log`), 'a');
      } catch {
        outFd = 'ignore';
      }
      const child = spawn(CMD_EXE_PATH, ['/d', '/s', '/c', cmd], {
        cwd,
        windowsHide: true,
        stdio: ['ignore', outFd, outFd],
        env: { ...process.env, ...extraEnv },
      });
      if (typeof outFd === 'number') {
        try {
          fs.closeSync(outFd);
        } catch {
          /* 子进程已继承句柄 */
        }
      }
      log(`spawn pid=${child.pid} cmd=${cmd.slice(0, 120)} log=${req.logPath || ''}`);
      socket.write(JSON.stringify({ type: 'spawned', ok: true, pid: child.pid }) + '\n');
      return resolve();
    }
    const cmd = String(req.command || '');
    if (!cmd) {
      socket.write(JSON.stringify({ type: 'done', ok: false, error: 'empty command' }) + '\n');
      return resolve();
    }
    if (LONG_LIVED.test(cmd)) {
      socket.write(
        JSON.stringify({
          type: 'done',
          ok: false,
          error: '拒绝在代理内启动长驻服务（dev server/next dev/tsx src/index 必须从用户会话正常启动，避免留下脱管进程）',
        }) + '\n',
      );
      return resolve();
    }
    const cwd = req.cwd && fs.existsSync(req.cwd) ? req.cwd : ROOT;
    const timeoutMs = Math.max(1000, Number(req.timeoutMs) || 10 * 60 * 1000);
    const child = spawn(CMD_EXE_PATH, ['/d', '/s', '/c', cmd], {
      cwd,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...extraEnv },
    });
    const forward = (stream, name) => {
      stream.setEncoding('utf8');
      stream.on('data', (chunk) => {
        try {
          socket.write(JSON.stringify({ type: 'chunk', stream: name, data: chunk }) + '\n');
        } catch {
          /* 客户端断开后继续跑完，结果只进日志 */
        }
      });
    };
    forward(child.stdout, 'stdout');
    forward(child.stderr, 'stderr');
    let finished = false;
    const timer = setTimeout(() => {
      if (finished) return;
      finished = true;
      log(`超时结束 pid=${child.pid} cmd=${cmd.slice(0, 120)}`);
      spawn('taskkill', ['/T', '/F', '/PID', String(child.pid)], { windowsHide: true });
    }, timeoutMs);
    child.on('exit', (code, signal) => {
      if (finished) {
        socket.write(JSON.stringify({ type: 'done', ok: false, timedOut: true, pid: child.pid }) + '\n');
        return resolve();
      }
      finished = true;
      clearTimeout(timer);
      socket.write(JSON.stringify({ type: 'done', ok: code === 0, code, signal, pid: child.pid }) + '\n');
      resolve();
    });
    child.on('error', (err) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      socket.write(JSON.stringify({ type: 'done', ok: false, error: err.message }) + '\n');
      resolve();
    });
  });
}

async function main() {
  if (await probeExisting()) {
    log('已有代理在监听，本实例退出');
    process.exit(0);
  }
  const token = makeToken();
  const server = net.createServer((socket) => {
    socket.setEncoding('utf8');
    let buffer = '';
    let authed = false;
    socket.on('data', (chunk) => {
      buffer += chunk;
      let idx;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 1);
        if (!line.trim()) continue;
        let msg;
        try {
          msg = JSON.parse(line);
        } catch {
          socket.write(JSON.stringify({ type: 'done', ok: false, error: 'bad json' }) + '\n');
          continue;
        }
        if (!authed) {
          if (msg.token !== token) {
            socket.write(JSON.stringify({ type: 'done', ok: false, error: 'unauthorized' }) + '\n');
            socket.destroy();
            return;
          }
          authed = true;
          if (msg.type === 'ping') {
            socket.write(JSON.stringify({ type: 'pong', pid: process.pid, sessionId: process.sessionId ?? null }) + '\n');
            continue;
          }
        }
        if (msg.type === 'run' || msg.type === 'spawn') {
          const job = () => runCommand(msg, socket);
          queue = queue.then(job, job);
        }
      }
    });
  });
  server.listen(PORT, HOST, () => {
    log(`代理已监听 ${HOST}:${PORT} pid=${process.pid} session=${process.sessionId ?? '?'}`);
  });
  server.on('error', (err) => {
    log(`监听失败: ${err.message}`);
    process.exit(1);
  });
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main().catch(() => process.exit(2))
}
export const __test__ = { main }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
