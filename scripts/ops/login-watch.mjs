// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 登录链路常驻哨兵（Node 版，由 NSSM 服务 IHUI-LOGIN-WATCH 托管）
// 为什么不用 PowerShell：Invoke-WebRequest 在会话 0 的服务上下文里会卡在代理解析上，
// 而 Node 的 fetch（与 API 服务同一运行时）在服务里已验证可用。
//
// 判据（只看本机 + 服务状态，公网探测在服务上下文里不稳定，不作判据）：
//   本机 /api/auth/oauth-status 必须 200 且 <8s；
//   Cloudflared 服务必须 Running。
// 防误杀：服务 START_PENDING/STOP_PENDING 时跳过；连续 3 轮不达标才动服务；
//         每次重启后冷却 150 秒。单实例锁：已有存活实例则直接退出。
import { execFile } from 'node:child_process';
import { sleep } from '../lib/sleep.mjs'
import { NSSM_EXE, decodeNssmOutput } from '../lib/nssm-path.mjs'
import fs from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '..', '..');
const LOGS = process.env.IHUI_LOGS_DIR?.trim() || resolve(REPO, '..', 'logs');
const LOG = join(LOGS, 'login-health-watch.log');
const STATE = join(LOGS, 'login-health-watch.state.json');
const LOCK = join(LOGS, 'login-health-watch.pid');
const BG_STATE = process.env.IHUI_API_BG_STATE?.trim() || join(REPO, 'deploy', 'run', 'api-bluegreen.json');
const NSSM = NSSM_EXE;
const API_PORTS = { blue: 8842, green: 8843 };
const API_SVCS = { blue: 'IHUI-API-BLUE', green: 'IHUI-API-GREEN' };
// 支付宝授权回调地址必须与开放平台后台登记的完全一致，否则登录 100% 失败且很难察觉。
// 这里只做漂移告警（改配置才能修，重启服务没用，所以不触发重启）。
const ALIPAY_EXPECT = 'redirect_uri=https://aizhs.top/callback?platform=alipay';

// 蓝绿感知：只探、只重启当前活跃色；状态文件读不出就按未判定跳过，绝不猜固定颜色。
function readActive() {
  try {
    const s = JSON.parse(fs.readFileSync(BG_STATE, 'utf8'));
    const color = s.active === 'blue' ? 'blue' : s.active === 'green' ? 'green' : null;
    if (!color) return null;
    const port = Number(s[color]) || API_PORTS[color];
    if (!port) return null;
    return { color, port, svc: API_SVCS[color] };
  } catch {
    return null;
  }
}

// ---- 单实例锁 ----
try {
  fs.mkdirSync(LOGS, { recursive: true });
  if (fs.existsSync(LOCK)) {
    const oldPid = Number(fs.readFileSync(LOCK, 'utf8').trim());
    if (oldPid && oldPid !== process.pid) {
      try {
        process.kill(oldPid, 0);
        // 旧实例还活着 → 退出，避免两个哨兵互相抢着重启
        process.exit(0);
      } catch {}
    }
  }
  fs.writeFileSync(LOCK, String(process.pid), 'utf8');
} catch {}

const pad = (n) => String(n).padStart(2, '0');

function log(line) {
  const d = new Date();
  const ts = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  try {
    fs.appendFileSync(LOG, `${ts} ${line}\n`, 'utf8');
    if (fs.statSync(LOG).size > 512 * 1024) {
      const lines = fs.readFileSync(LOG, 'utf8').split('\n').slice(-800).join('\n');
      fs.writeFileSync(LOG, lines, 'utf8');
    }
  } catch {}
}

async function probe(url, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const t0 = Date.now();
  try {
    const res = await fetch(url, { signal: controller.signal, redirect: 'manual' });
    return { ok: res.status >= 200 && res.status < 300, status: res.status, ms: Date.now() - t0 };
  } catch {
    return { ok: false, status: 0, ms: Date.now() - t0 };
  } finally {
    clearTimeout(timer);
  }
}

function nssm(args) {
  // nssm status 输出是 UTF-16LE(每个字母夹 NUL):原样 String(stdout) 会让 /RUNNING/ 永假 ⇒ tunnelFail 持续累加、
  // 每轮都判「隧道没起来」并反复 start Cloudflared;PENDING 防误杀同样失效。统一走 decodeNssmOutput。
  return new Promise((resolve) => {
    execFile(NSSM, args, { timeout: 60000, encoding: 'buffer' }, (err, stdout) =>
      resolve({ ok: !err, out: decodeNssmOutput(Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout ?? '')).trim() }),
    );
  });
}

async function probeLocation(url, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller.signal, redirect: 'manual' });
    const raw = res.headers.get('location') || '';
    let decoded = raw;
    try { decoded = decodeURIComponent(raw); } catch {}
    return { status: res.status, location: decoded };
  } catch {
    return { status: 0, location: '' };
  } finally {
    clearTimeout(timer);
  }
}

function readState() {
  try {
    return JSON.parse(fs.readFileSync(STATE, 'utf8'));
  } catch {
    return { apiFail: 0, tunnelFail: 0, cooldownUntil: 0 };
  }
}


while (true) {
  const state = readState();
  const now = Date.now();

  if (state.cooldownUntil && now < state.cooldownUntil) {
    await sleep(60000);
    continue;
  }

  const active = readActive();
  if (!active) {
    log('skip(无法判定 API 活跃色：状态文件缺失或非法，不重启任何颜色)');
    state.cooldownUntil = now + 60000;
    try { fs.writeFileSync(STATE, JSON.stringify(state), 'utf8'); } catch {}
    await sleep(60000);
    continue;
  }

  const svc = await nssm(['status', active.svc]);
  if (/PENDING/.test(svc.out)) {
    log(`skip(api ${active.color}:${active.port} ${svc.out})`);
    state.cooldownUntil = now + 90000;
    try { fs.writeFileSync(STATE, JSON.stringify(state), 'utf8'); } catch {}
    await sleep(60000);
    continue;
  }

  const localUrl = `http://127.0.0.1:${active.port}/api/auth/oauth-status`;
  const local = await probe(localUrl, 10000);
  const tunnelSvc = await nssm(['status', 'Cloudflared']);
  const localOk = local.ok && local.ms < 8000;
  const tunnelRunning = /RUNNING/.test(tunnelSvc.out);

  state.apiFail = localOk ? 0 : (state.apiFail || 0) + 1;
  state.tunnelFail = tunnelRunning ? 0 : (state.tunnelFail || 0) + 1;

  log(
    `active=${active.color}:${active.port} local=${local.ok}/${local.ms}ms apiFail=${state.apiFail} cloudflared=${tunnelRunning ? 'running' : tunnelSvc.out} tunnelFail=${state.tunnelFail}`,
  );

  // 支付宝回调地址漂移检测（只告警，不重启）
  const ali = await probeLocation(`http://127.0.0.1:${active.port}/api/auth/alipay/pc/wxCode?state=watch`, 8000);
  const aliOk = ali.status === 302 && ali.location.includes(ALIPAY_EXPECT);
  if (!aliOk && !state.alipayWarned) {
    log(`ALERT alipay redirect drift status=${ali.status} loc=${ali.location || '-'}`);
    state.alipayWarned = true;
  } else if (aliOk && state.alipayWarned) {
    log('ALERT-CLEAR alipay redirect back to expected');
    state.alipayWarned = false;
  }

  if (state.apiFail >= 3) {
    const nowActive = readActive();
    if (!nowActive || nowActive.color !== active.color || nowActive.port !== active.port) {
      log(`skip(判定与动作间活跃色已变化 ${active.color}:${active.port} -> ${nowActive ? `${nowActive.color}:${nowActive.port}` : '未知'})`);
      state.apiFail = 0;
    } else {
      log(`ACTION restart ${active.svc} (active=${active.color}:${active.port})`);
      await nssm(['restart', active.svc]);
      state.apiFail = 0;
      state.cooldownUntil = Date.now() + 150000;
      await sleep(30000);
      const after = await probe(localUrl, 12000);
      log(`AFTER restart ${active.svc} ok=${after.ok} ms=${after.ms}`);
    }
  } else if (state.tunnelFail >= 3) {
    log('ACTION start Cloudflared');
    await nssm(['start', 'Cloudflared']);
    state.tunnelFail = 0;
    state.cooldownUntil = Date.now() + 120000;
    await sleep(8000);
    const after = await nssm(['status', 'Cloudflared']);
    log(`AFTER tunnel ${after.out}`);
  }

  try { fs.writeFileSync(STATE, JSON.stringify(state), 'utf8'); } catch {}
  await sleep(120000);
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
