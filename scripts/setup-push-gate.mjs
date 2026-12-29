#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * setup-push-gate — 安装/查看本机主干推送中继门。
 * 原理：pushInsteadOf 把对 Gitee/GitHub 的 push 改写到本机 bare 中继仓；
 * 中继仓 pre-receive 在接收端跑语法/导入导出检查，通过后才转发真实远端。
 * 客户端 --no-verify 跳不过 pre-receive。零额外克隆（alternates 共享主仓对象）。
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GATE_ROOT = path.join(MAIN, 'deploy', 'run', 'push-gate');
const HOOK_ENTRY = path.join(MAIN, 'scripts', 'push-gate-hook.mjs').replace(/\\/g, '/');
const NODE_CANDIDATES = [
  path.join(MAIN, '..', 'runtimes', 'node', 'node.exe'),
  'C:/DevEnv/runtimes/node/node.exe',
  process.execPath,
];
const NODE_EXE = NODE_CANDIDATES.map((p) => path.resolve(p)).find((p) => fs.existsSync(p)) || process.execPath;

function git(args, { cwd = MAIN, allowFail = false } = {}) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (r.status !== 0 && !allowFail) {
    throw new Error(`git ${args.join(' ')} 失败(exit=${r.status}): ${(r.stderr || '').trim().slice(0, 500)}`);
  }
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() };
}

function posix(p) { return p.replace(/\\/g, '/'); }
function msys(p) { return posix(p).replace(/^([A-Za-z]):\//, (_, d) => `/${d.toLowerCase()}/`); }

function remoteTargets() {
  const out = [];
  // 实际远端名可能是 origin/gitee/github,地址也可能是 ssh:// 或 git@host:repo 形态;
  // 早先只认 origin/github + https,导致当前 origin(ssh GitHub) 与 gitee 都没被接入中继。
  for (const name of ['origin', 'gitee', 'github']) {
    const url = git(['remote', 'get-url', name], { allowFail: true }).out;
    if (!url || !/^(?:https?:\/\/|ssh:\/\/|git@[^:]+:)/i.test(url)) continue;
    if (!out.some((t) => t.url === url)) out.push({ name, url });
  }
  return out;
}

function gateDirOf(remoteName) {
  return path.join(GATE_ROOT, `${remoteName}.git`);
}

function hookBody(url, peerUrl) {
  const peerLine = peerUrl ? `export IHUI_PUSH_GATE_PEER_URL=${JSON.stringify(peerUrl)}\n` : '';
  return `#!/bin/sh\n# IHUI 主干推送中继门（由 scripts/setup-push-gate.mjs 生成，勿手改）\nexport IHUI_PUSH_GATE_FORWARD_URL=${JSON.stringify(url)}\n${peerLine}exec ${JSON.stringify(msys(NODE_EXE))} ${JSON.stringify(posix(HOOK_ENTRY))}\n`;
}

function listConfig(key, scope = '--local') {
  const r = git(['config', scope, '--get-all', key], { allowFail: true });
  return r.out ? r.out.split(/\r?\n/).filter(Boolean) : [];
}

function unsetAll(key, scope = '--local') {
  for (;;) {
    const r = git(['config', scope, '--unset-all', key], { allowFail: true });
    if (!r.ok) break;
  }
}

function getAlternatesMain() {
  const common = git(['rev-parse', '--git-common-dir']).out;
  return posix(path.resolve(MAIN, common, 'objects'));
}

function syncRelayBaseline(dir, remoteName) {
  const track = git(['rev-parse', '--verify', `refs/remotes/${remoteName}/main`], { allowFail: true }).out;
  if (!/^[0-9a-f]{40}$/.test(track)) return { changed: false, note: '本机没有远端 main 跟踪引用，保留中继原值' };
  const cur = git(['rev-parse', '--verify', 'refs/heads/main'], { cwd: dir, allowFail: true }).out;
  if (cur === track) return { changed: false, note: '中继与远端跟踪引用一致' };
  if (!cur) {
    git(['update-ref', 'refs/heads/main', track], { cwd: dir });
    return { changed: true, note: `中继基线补齐 ${track.slice(0, 10)}` };
  }
  if (/^[0-9a-f]{40}$/.test(cur) && git(['merge-base', '--is-ancestor', cur, track], { cwd: dir, allowFail: true }).ok) {
    git(['update-ref', 'refs/heads/main', track], { cwd: dir });
    return { changed: true, note: `中继基线快进 ${cur.slice(0, 10)} -> ${track.slice(0, 10)}` };
  }
  return { changed: false, note: `中继基线(${cur.slice(0, 10)})与远端跟踪(${track.slice(0, 10)})分叉，未自动改，请先核对远端历史` };
}

function withScope(scope, fn) {
  try {
    return { ok: true, value: fn() };
  } catch (e) {
    return { ok: false, error: String(e && e.message ? e.message : e) };
  }
}

function install() {
  const commonObj = getAlternatesMain();
  const targets = remoteTargets();
  if (!targets.length) throw new Error('没有找到可门禁的 origin/github 远端');
  fs.mkdirSync(GATE_ROOT, { recursive: true });
  for (const t of targets) {
    const dir = gateDirOf(t.name);
    if (!fs.existsSync(path.join(dir, 'HEAD'))) {
      fs.mkdirSync(dir, { recursive: true });
      git(['init', '--bare', '-q', dir], { cwd: MAIN });
      fs.writeFileSync(path.join(dir, 'HEAD'), 'ref: refs/heads/main\n');
    }
    const altFile = path.join(dir, 'objects', 'info', 'alternates');
    fs.mkdirSync(path.dirname(altFile), { recursive: true });
    fs.writeFileSync(altFile, commonObj + '\n');
    git(['config', 'core.logAllRefUpdates', 'true'], { cwd: dir });
    git(['config', '--unset', 'receive.denyNonFastForwards'], { cwd: dir, allowFail: true });
    git(['config', '--unset', 'receive.denyDeletes'], { cwd: dir, allowFail: true });
    git(['config', 'ihui.forwardUrl', t.url], { cwd: dir });
    const peer = targets.find((x) => x.name !== t.name);
    const peerUrl = peer ? peer.url : '';
    if (peerUrl) git(['config', 'ihui.peerForwardUrl', peerUrl], { cwd: dir });
    else git(['config', '--unset', 'ihui.peerForwardUrl'], { cwd: dir, allowFail: true });
    const hookFile = path.join(dir, 'hooks', 'pre-receive');
    fs.mkdirSync(path.dirname(hookFile), { recursive: true });
    fs.writeFileSync(hookFile, hookBody(t.url, peerUrl), 'utf8');
    // 补齐/快进中继 ref 基线：避免把历史上已上线的提交当成本次变更重查，也避免中继长期落后。
    const sync = syncRelayBaseline(dir, t.name);
    console.log(`[gate] 中继仓已就绪: ${dir} -> ${t.url}（${sync.note}）`);
  }
  // 只写全局/系统级 pushInsteadOf，本仓不写：
  // 本仓 origin/github 的 pushurl 已指向中继仓；本仓再写 url.*.pushInsteadOf 会让
  // GIT_CONFIG_GLOBAL=空 的直连转发/补推工人（push-gate-hook / push-peer-sync）仍被
  // 本仓 .git/config 改写回中继仓，形成“转发又进中继”的回环，超时后留下大批孤儿进程。
  for (const t of targets) {
    const dir = posix(gateDirOf(t.name));
    const key = `url.${dir}.pushInsteadOf`;
    unsetAll(key, '--local');
    // 覆盖 https/http 与 SSH(scp 形 + ssh:// 形)全部常见推送地址:只写 https 前缀时,
    // `git push git@gitee.com:...` / `git push ssh://git@...` 会直连托管平台绕过中继门。
    const prefixes = new Set([t.url, t.url.replace(/\.git$/, '')]);
    const m = t.url.match(/^https?:\/\/([^/]+)\/(.+?)(?:\.git)?$/i);
    if (m) {
      const [, host, repo] = m;
      for (const p of [
        `http://${host}/${repo}`,
        `http://${host}/${repo}.git`,
        `git@${host}:${repo}`,
        `git@${host}:${repo}.git`,
        `ssh://git@${host}/${repo}`,
        `ssh://git@${host}/${repo}.git`,
      ]) prefixes.add(p);
    }
    for (const prefix of prefixes) {
      if (!listConfig(key, '--global').includes(prefix)) git(['config', '--global', '--add', key, prefix]);
      const sys = withScope('--system', () => {
        if (!listConfig(key, '--system').includes(prefix)) git(['config', '--system', '--add', key, prefix]);
      });
      if (!sys.ok) console.log(`[gate] WARN 系统级 pushInsteadOf 未写入（权限不足或不可写）：${sys.error.slice(0, 120)}`);
    }
  }
  // 显示新增配置
  const all = git(['config', '--global', '--get-regexp', '^url\\..*pushinsteadof$'], { allowFail: true }).out;
  console.log('[gate] 已启用推送重写(全局 + 系统可用时；本仓不再重复写入):\n' + all);
  console.log('[gate] 说明：只影响 git push，不影响 git fetch/pull；检查逻辑在 scripts/lib/push-gate-check.mjs');
}

function uninstall() {
  for (const scope of ['--local', '--global']) {
    const r = git(['config', scope, '--get-regexp', '^url\\..*pushinsteadof$'], { allowFail: true });
    if (!r.out) continue;
    for (const line of r.out.split(/\r?\n/).filter(Boolean)) {
      const key = line.split(/\s+/)[0];
      if (key.includes('deploy/run/push-gate')) unsetAll(key, scope);
    }
  }
  const sys = withScope('--system', () => {
    const r = git(['config', '--system', '--get-regexp', '^url\\..*pushinsteadof$'], { allowFail: true });
    if (!r.out) return;
    for (const line of r.out.split(/\r?\n/).filter(Boolean)) {
      const key = line.split(/\s+/)[0];
      if (key.includes('deploy/run/push-gate')) unsetAll(key, '--system');
    }
  });
  if (!sys.ok) console.log(`[gate] WARN 系统级配置未能清理：${sys.error.slice(0, 120)}`);
  console.log('[gate] 已移除本仓、全局与系统级指向本机中继仓的 pushInsteadOf 配置（中继目录与日志保留，便于审计）');
}

function syncOnly() {
  for (const t of remoteTargets()) {
    const dir = gateDirOf(t.name);
    if (!fs.existsSync(path.join(dir, 'HEAD'))) {
      console.log(`[gate] ${t.name}: 中继仓不存在，先跑 --install`);
      continue;
    }
    const sync = syncRelayBaseline(dir, t.name);
    console.log(`[gate] ${t.name}: ${sync.note}`);
  }
  console.log('提示：同步前先 git fetch origin main / git fetch github main，基线只读本机远端跟踪引用。');
}

function status() {
  console.log(`主仓: ${MAIN}`);
  console.log(`中继根: ${GATE_ROOT}`);
  for (const scope of ['--local', '--global', '--system']) {
    const r = git(['config', scope, '--get-regexp', '^url\\..*pushinsteadof$'], { allowFail: true });
    console.log(`pushInsteadOf(${scope}):\n` + (r.out || '(无或不可读)'));
  }
  for (const t of remoteTargets()) {
    const dir = gateDirOf(t.name);
    const hook = path.join(dir, 'hooks', 'pre-receive');
    const mainRef = git(['rev-parse', '--verify', 'refs/heads/main'], { cwd: dir, allowFail: true }).out;
    const fwd = git(['config', '--get', 'ihui.forwardUrl'], { cwd: dir, allowFail: true }).out;
    const trackRef = git(['rev-parse', '--verify', `refs/remotes/${t.name}/main`], { allowFail: true }).out;
    const same = mainRef && trackRef ? (mainRef === trackRef ? '与远端跟踪一致' : '与远端跟踪不一致（可能有人绕过中继推送；先 fetch 再 --sync）') : '基线未判定';
    console.log(`${t.name}: gate=${dir} exists=${fs.existsSync(hook)} forward=${fwd || '(缺)'} ref=${mainRef.slice(0, 12) || '(无)'} ${same}`);
  }
  const logFile = path.join(MAIN, 'deploy', 'run', 'push-gate.log');
  if (fs.existsSync(logFile)) {
    const lines = fs.readFileSync(logFile, 'utf8').trim().split(/\r?\n/);
    console.log('最近门禁日志:\n' + lines.slice(-5).join('\n'));
  }
}

const cmd = process.argv[2] || '--status';
if (cmd === '--install') install();
else if (cmd === '--uninstall') uninstall();
else if (cmd === '--status') status();
else if (cmd === '--sync') syncOnly();
else {
  console.error('用法: node scripts/setup-push-gate.mjs [--install|--status|--sync|--uninstall]');
  process.exit(2);
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
