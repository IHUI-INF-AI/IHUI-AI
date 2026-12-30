#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * push-gate-hook — 本地 bare 中继仓的 pre-receive 入口。
 * 1) 对 main 做不可跳过的语法/导入导出解析门；2) 通过后把本次更新转发到真实远端。
 * 客户端 --no-verify 只能跳客户端钩子，跳不过这里的服务端钩子。
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runPreReceive } from './lib/push-gate-check.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MAIN_REPO = path.resolve(HERE, '..');
const LOG_FILE = path.join(MAIN_REPO, 'deploy', 'run', 'push-gate.log');
const EMPTY_GITCONFIG = path.join(MAIN_REPO, 'deploy', 'run', 'push-gate', 'empty.gitconfig');
const PEER_COOLDOWN_FILE = path.join(MAIN_REPO, '.ihui-agent', 'state', 'push-gate-peer-cooldown.json');
const PEER_PENDING_FILE = path.join(MAIN_REPO, '.ihui-agent', 'state', 'push-gate-peer-pending.json');
const PEER_SYNC_WORKER = path.join(MAIN_REPO, 'scripts', 'push-peer-sync.mjs');
// GitHub 网络抖动时每次推送都要白等 8s 超时探测；对端补推由后台 worker 独立重试，
// 因此网络失败后的阻塞预检冷却设 5 分钟（此前 60s 在并发开发节奏下几乎每次推送都过期重等）。
const PEER_COOLDOWN_MS = Math.max(5000, Number(process.env.IHUI_PUSH_GATE_PEER_COOLDOWN_MS) || 300000);
const GITEE_SNAPSHOT_MODE_FILE = path.join(MAIN_REPO, 'deploy', 'run', 'gitee-snapshot-mode.enabled');

function isGiteeUrl(url) {
  return /(?:^|[\/:@])gitee\.com(?:[\/:]|$)/i.test(String(url || ''));
}

function spawnGiteeCoreSync(sha) {
  try {
    const script = path.join(MAIN_REPO, 'scripts', 'gitee-core-sync.mjs');
    if (!fs.existsSync(script)) {
      log(`GITEE-CORE-SYNC-SKIP script-missing ${sha.slice(0, 10)}`);
      return;
    }
    const logFile = path.join(MAIN_REPO, 'deploy', 'run', 'gitee-core-sync.log');
    fs.mkdirSync(path.dirname(logFile), { recursive: true });
    const fd = fs.openSync(logFile, 'a');
    const child = spawn(process.execPath, [script, '--source', sha, '--apply'], {
      cwd: MAIN_REPO,
      env: cleanGitEnv(),
      detached: true,
      stdio: ['ignore', fd, fd],
      windowsHide: true,
    });
    child.unref();
    fs.closeSync(fd);
    log(`GITEE-CORE-SYNC-SPAWN ${sha.slice(0, 10)} pid=${child.pid || 0}`);
  } catch (e) {
    log(`GITEE-CORE-SYNC-SPAWN-FAIL ${sha.slice(0, 10)} :: ${e?.message || e}`);
  }
}

const GIT_LOCAL_ENV_KEYS = ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_COMMON_DIR', 'GIT_QUARANTINE_PATH', 'GIT_NAMESPACE', 'GIT_PREFIX', 'GIT_CEILING_DIRECTORIES']
function cleanGitEnv() {
  // pre-receive 钩子里 GIT_DIR=. 等局部变量会随子进程继承，导致后台 worker 在仓库根执行 git 时报 not a git repository
  const e = { ...process.env }
  for (const k of GIT_LOCAL_ENV_KEYS) delete e[k]
  return e
}
function readPeerPending() {
  try { return JSON.parse(fs.readFileSync(PEER_PENDING_FILE, 'utf8')) || {}; } catch { return {}; }
}
function writePeerPending(map) {
  try {
    fs.mkdirSync(path.dirname(PEER_PENDING_FILE), { recursive: true });
    const tmp = `${PEER_PENDING_FILE}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify(map, null, 2), 'utf8');
    fs.renameSync(tmp, PEER_PENDING_FILE);
  } catch {}
}
function queuePeerPending(url, update) {
  try {
    const map = readPeerPending();
    const key = `${url}|${update.ref}`;
    map[key] = {
      url,
      ref: update.ref,
      newrev: update.newrev,
      queuedAt: new Date().toISOString(),
      attempts: Number(map[key]?.attempts || 0),
    };
    writePeerPending(map);
    if (fs.existsSync(PEER_SYNC_WORKER)) {
      const child = spawn(process.execPath, [PEER_SYNC_WORKER], {
        cwd: MAIN_REPO,
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
        env: cleanGitEnv(),
      });
      child.unref();
    }
    log(`PEER-QUEUED ${update.ref} ${update.newrev.slice(0, 10)} -> ${url}`);
  } catch {}
}
function clearPeerPending(url, update) {
  try {
    const map = readPeerPending();
    const key = `${url}|${update.ref}`;
    if (!(key in map)) return;
    delete map[key];
    writePeerPending(map);
  } catch {}
}

function readPeerCooldowns() {
  try { return JSON.parse(fs.readFileSync(PEER_COOLDOWN_FILE, 'utf8')) || {}; } catch { return {}; }
}
function peerCoolingDown(url) {
  const entry = readPeerCooldowns()[url];
  return Boolean(entry && Number(entry.until) > Date.now());
}
function setPeerCooldown(url, reason) {
  try {
    const map = readPeerCooldowns();
    map[url] = { until: Date.now() + PEER_COOLDOWN_MS, reason: String(reason || '').slice(0, 120), at: new Date().toISOString() };
    fs.mkdirSync(path.dirname(PEER_COOLDOWN_FILE), { recursive: true });
    fs.writeFileSync(PEER_COOLDOWN_FILE, JSON.stringify(map, null, 2), 'utf8');
  } catch { /* 冷却缓存写失败只退化为逐次限时探测，不影响门禁 */ }
}
function clearPeerCooldown(url) {
  try {
    const map = readPeerCooldowns();
    if (!(url in map)) return;
    delete map[url];
    fs.writeFileSync(PEER_COOLDOWN_FILE, JSON.stringify(map, null, 2), 'utf8');
  } catch {}
}
function isPeerNetworkFailure(detail) {
  return /spawn_error=ETIMEDOUT|spawn_error=ENOTFOUND|spawn_error=ECONNRESET|Could not connect|Failed to connect|timed out|Connection reset/i.test(detail || '');
}

function log(line) {
  try {
    fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
    fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${line}\n`, 'utf8');
  } catch { /* 日志写失败不影响门禁判定 */ }
}

function readStdin() {
  try { return fs.readFileSync(0, 'utf8'); } catch { return ''; }
}

function gitCwd(args) {
  const r = spawnSync('git', args, { cwd: process.cwd(), env: process.env, encoding: 'utf8' });
  return r.status === 0 ? (r.stdout || '').trim() : '';
}

function pushTo(url, refspec, extraArgs = [], timeoutMs = 120000) {
  try {
    fs.mkdirSync(path.dirname(EMPTY_GITCONFIG), { recursive: true });
    if (!fs.existsSync(EMPTY_GITCONFIG)) fs.writeFileSync(EMPTY_GITCONFIG, '', 'utf8');
  } catch {}
  const started = Date.now();
  const r = spawnSync('git', ['-c', 'credential.helper=store', '-c', 'credential.interactive=never', 'push', '--no-verify', '-q', ...extraArgs, url, refspec], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      GIT_CONFIG_GLOBAL: fs.existsSync(EMPTY_GITCONFIG) ? EMPTY_GITCONFIG : process.env.GIT_CONFIG_GLOBAL,
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_TERMINAL_PROMPT: '0',
      IHUI_PUSH_GATE_FORWARDED: '1',
      GIT_ASKPASS: process.env.GIT_ASKPASS || '',
    },
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    timeout: timeoutMs,
    killSignal: 'SIGKILL',
  });
  const ms = Date.now() - started;
  const errLine = r.error ? `spawn_error=${r.error.code || r.error.message}` : '';
  const detail = [errLine, `${r.stderr || ''}\n${r.stdout || ''}`.trim()].filter(Boolean).join('\n').split(/\r?\n/).filter(Boolean).slice(-12).join('\n');
  return { ok: r.status === 0, status: r.status, detail, ms };
}

function forward(update) {
  if (process.env.IHUI_PUSH_GATE_FORWARDED === '1' || process.env.GIT_PUSH_GATE_FORWARDED === '1') {
    return { ok: false, error: '转发保护触发：门禁转发不允许再次进入门禁' };
  }
  const url = process.env.IHUI_PUSH_GATE_FORWARD_URL || gitCwd(['config', '--get', 'ihui.forwardUrl']);
  if (!url) return { ok: false, error: '中继仓缺少 ihui.forwardUrl，拒绝放行（无法确认代码真的到达远端）' };
  const peerUrl = process.env.IHUI_PUSH_GATE_PEER_URL || gitCwd(['config', '--get', 'ihui.peerForwardUrl']);
  const refspec = /^0+$/.test(update.newrev) ? `:${update.ref}` : `${update.newrev}:${update.ref}`;
  const isMain = update.ref === 'refs/heads/main';
  if (fs.existsSync(GITEE_SNAPSHOT_MODE_FILE)) {
    const deleting = /^0+$/.test(update.newrev);
    if (!isMain) {
      if (isGiteeUrl(url)) {
        return { ok: false, error: 'Gitee 核心快照模式：只接收 main 核心快照，拒绝直接推送其他分支或标签' };
      }
      const r = pushTo(url, refspec);
      if (!r.ok) return { ok: false, error: `转发 GitHub 失败（exit=${r.status}）：\n${r.detail}` };
      log(`FWD-OK-GITHUB-NONMAIN ${update.ref} ${update.newrev.slice(0, 10)} ${r.ms}ms`);
      return { ok: true };
    }
    if (deleting) return { ok: false, error: 'Gitee 核心快照模式：拒绝删除 main' };
    const githubUrl = isGiteeUrl(url) ? peerUrl : url;
    if (!githubUrl || isGiteeUrl(githubUrl)) {
      return { ok: false, error: 'Gitee 核心快照模式缺少 GitHub 全量备份远端，拒绝放行' };
    }
    const r = pushTo(githubUrl, refspec);
    if (!r.ok) {
      log(`FWD-FAIL-GITHUB ${update.ref} ${update.newrev.slice(0, 10)} ${r.ms}ms :: ${r.detail.replace(/\n/g, ' | ').slice(0, 600)}`);
      return { ok: false, error: `已通过本地检查，但转发 GitHub 全量备份失败（exit=${r.status}）：\n${r.detail}` };
    }
    log(`FWD-OK-GITHUB ${update.ref} ${update.oldrev.slice(0, 10)}->${update.newrev.slice(0, 10)} ${r.ms}ms`);
    spawnGiteeCoreSync(update.newrev);
    return { ok: true };
  }
  const peerPrecheckTimeoutMs = Math.max(1000, Number(process.env.IHUI_PUSH_GATE_PEER_TIMEOUT_MS) || 8000);
  // 对端同步腿不该把主干推送拖到 30s：成功实测 5~11s，超过 12s 说明网络已抖动/卡住，
  // 立即收手并交给后台补推 worker 继续重试，主干推送先返回。
  const peerTimeoutMs = Math.max(1000, Number(process.env.IHUI_PUSH_GATE_PEER_PUSH_TIMEOUT_MS) || 12000);
  let skipPeer = false;
  // 双远端同源：主远端转发前先确认对端也能快进接收，避免 Gitee/GitHub 各自接受并发提交后分叉。
  // 对端网络不可达/鉴权异常属于暂时性未判定：先推主远端并尝试补推对端，留 PEER-DEFER 待恢复后补齐；
  // 只有对端明确快进拒绝（已有未合并提交）才拦截，防止把历史推成分叉。
  // 对端预检必须限时，且网络失败后进入 60s 冷却：GitHub 不可达时每次推送白等 4s×2 会把主干前移竞态放大到必败。
  if (isMain && peerUrl && !/^0+$/.test(update.newrev)) {
    if (peerCoolingDown(peerUrl)) {
      skipPeer = true;
      log(`PEER-SKIP ${update.ref} ${update.newrev.slice(0, 10)} cooling-down`);
    } else {
      const pre = pushTo(peerUrl, refspec, ['--dry-run'], peerPrecheckTimeoutMs);
      if (!pre.ok) {
        const detail = pre.detail || '';
        const nonFastForward = /non-fast-forward|\[rejected\].*(fetch first|non-fast-forward)|Updates were rejected because the tip|cannot fast-forward|is behind/i.test(detail);
        if (nonFastForward) {
          log(`PEER-PRECHECK-FAIL ${update.ref} ${update.newrev.slice(0, 10)} ${pre.ms}ms :: ${detail.replace(/\n/g, ' | ').slice(0, 600)}`);
          return {
            ok: false,
            error: `对端远端(${peerUrl})有未合并提交，不能快进接收本次提交，为避免双远端分叉已拦截。请先 git fetch 合并最新 main 后再推：\n${detail}`,
          };
        }
        log(`PEER-PRECHECK-DEFER ${update.ref} ${update.newrev.slice(0, 10)} ${pre.ms}ms :: ${detail.replace(/\n/g, ' | ').slice(0, 600)}`);
        if (isPeerNetworkFailure(detail)) { skipPeer = true; setPeerCooldown(peerUrl, detail); }
      }
    }
  }
  const r = pushTo(url, refspec);
  if (r.ok) {
    log(`FWD-OK ${update.ref} ${update.oldrev.slice(0, 10)}->${update.newrev.slice(0, 10)} ${r.ms}ms`);
  } else {
    log(`FWD-FAIL ${update.ref} ${update.newrev.slice(0, 10)} ${r.ms}ms :: ${r.detail.replace(/\n/g, ' | ').slice(0, 600)}`);
    return {
      ok: false,
      error: `已通过本地检查，但转发到真实远端失败（exit=${r.status}）。这通常意味着远端刚被别的会话推进，或凭据失效；请 fetch 后重新基于最新 main 提交再推：\n${r.detail}`,
    };
  }
  if (isMain && peerUrl && !skipPeer) {
    const peer = pushTo(peerUrl, refspec, [], peerTimeoutMs);
    if (peer.ok) {
      clearPeerCooldown(peerUrl);
      clearPeerPending(peerUrl, update);
      log(`PEER-OK ${update.ref} ${update.newrev.slice(0, 10)} ${peer.ms}ms -> ${peerUrl}`);
    } else {
      if (isPeerNetworkFailure(peer.detail)) setPeerCooldown(peerUrl, peer.detail);
      log(`PEER-DEFER ${update.ref} ${update.newrev.slice(0, 10)} ${peer.ms}ms :: ${peer.detail.replace(/\n/g, ' | ').slice(0, 600)}`);
      queuePeerPending(peerUrl, update);
      process.stderr.write(`\n[主干推送门] 提示：主远端已更新为 ${update.newrev.slice(0, 10)}，但对端远端暂时未同步（${peerUrl}），已转入后台自动补推；无需重复提交。\n`);
    }
  } else if (isMain && peerUrl && skipPeer) {
    // 冷却期内跳过对端会让主远端单边前进：记待办并拉后台工人，网络恢复后自动快进补推。
    log(`PEER-SKIPPED-PENDING ${update.ref} ${update.newrev.slice(0, 10)} -> ${peerUrl}`);
    queuePeerPending(peerUrl, update);
  }
  return { ok: true };
}

const DEPLOY_NOW_MARKER = path.join(MAIN_REPO, 'deploy', 'win', '.deploy-now.request')
function writeLocalHotMain(update) {
  // 2026-12-31 本地热源指针：只在主干推送通过服务端门禁后落盘；部署机据此免网络取源。
  try {
    const hotFile = path.join(MAIN_REPO, 'deploy', 'run', 'local-hot-main.json')
    if (!fs.existsSync(path.dirname(hotFile))) return
    const tmp = `${hotFile}.tmp-${process.pid}`
    fs.writeFileSync(tmp, `${JSON.stringify({ sha: update.newrev, ref: update.ref, updatedAt: new Date().toISOString(), source: 'push-gate-hook' })}\n`, 'utf8')
    fs.renameSync(tmp, hotFile)
    log(`LOCAL-HOT-MAIN ${update.newrev.slice(0, 10)}`)
  } catch (e) {
    log(`LOCAL-HOT-MAIN-FAIL ${e?.message || e}`)
  }
}

function requestImmediateDeploy(updates) {
  // 推送成功即唤醒部署守护，跳过兜底攒批间隔；旧守护进程内存里仍是 30 分钟配置，
  // 只改脚本默认值不生效，marker 是它一定会轮询到的即时通道（部署锁在持时它会自动让路）。
  try {
    const main = (updates || []).find((u) => u.ref === 'refs/heads/main' && u.newrev && !/^0+$/.test(u.newrev))
    if (!main) return
    writeLocalHotMain(main)
    if (!fs.existsSync(path.dirname(DEPLOY_NOW_MARKER))) return
    // 推送不覆盖尚未被消费的旧请求：保留较早 requestedAt 即可，内容无实质差异。
    if (fs.existsSync(DEPLOY_NOW_MARKER)) return
    const payload = {
      requestedAt: new Date().toISOString(),
      reason: `push accepted ${main.newrev.slice(0, 10)}`,
      by: 'push-gate-hook',
      sha: main.newrev,
    }
    const tmp = `${DEPLOY_NOW_MARKER}.tmp-${process.pid}`
    fs.writeFileSync(tmp, `${JSON.stringify(payload)}\n`, 'utf8')
    fs.renameSync(tmp, DEPLOY_NOW_MARKER)
    log(`DEPLOY-NOW-REQUESTED ${main.newrev.slice(0, 10)}`)
  } catch (e) {
    log(`DEPLOY-NOW-REQUEST-FAIL ${e?.message || e}`)
  }
}

const input = readStdin();
// 转发腿使用 GIT_CONFIG_GLOBAL=空 直连真实远端；若本仓 .git/config 又写入 pushInsteadOf，
// git 会把转发 URL 改回中继仓，再次触发整轮门禁并超时堆积（2026-12-20 实测 69 个挂起进程）。
// 这里在进门前就识别并拒绝，宁可明确报错也不空转烧资源。
if (process.env.IHUI_PUSH_GATE_FORWARDED === '1' || process.env.GIT_PUSH_GATE_FORWARDED === '1') {
  const head = input.trim().replace(/\s+/g, ' ');
  log(`REJECT-FORWARD-LOOP ${head.slice(0, 200)}`);
  process.stderr.write('\n[主干推送门] 检测到转发再次命中本地中继（pushInsteadOf 配置回环），已立即拦截；请检查本仓 .git/config 的 url.*.pushInsteadOf。\n\n');
  process.exit(1);
}
const started = Date.now();
const result = await runPreReceive({
  cwd: process.cwd(),
  env: process.env,
  input,
  onForward: forward,
});
const ms = Date.now() - started;
if (!result.ok) {
  const head = input.trim().replace(/\s+/g, ' ');
  log(`REJECT (${ms}ms) ${head.slice(0, 200)} :: ${result.errors.slice(0, 8).join(' || ').slice(0, 800)}`);
  process.stderr.write('\n[主干推送门] 已拦截本次推送（跳过客户端 --no-verify 无效，这里在接收端执行）：\n');
  for (const e of result.errors.slice(0, 20)) process.stderr.write(`  - ${e}\n`);
  if (result.errors.length > 20) process.stderr.write(`  - …另有 ${result.errors.length - 20} 条\n`);
  process.stderr.write('请修复后重新提交；此门只读提交对象，不会改写你的工作区。\n\n');
  process.exit(1);
}
const ups = (result.updates || []).map((u) => `${u.ref} ${u.oldrev.slice(0, 10)}->${u.newrev.slice(0, 10)}`).join('; ');
log(`ACCEPT (${ms}ms) ${ups}${result.stats ? ` changed=${result.stats.changed ?? 0} code=${result.stats.code ?? 0}` : ''}`);
requestImmediateDeploy(result.updates);
process.exit(0);
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
