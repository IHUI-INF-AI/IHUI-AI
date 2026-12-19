#!/usr/bin/env node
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
  for (const name of ['origin', 'github']) {
    const url = git(['remote', 'get-url', name], { allowFail: true }).out;
    if (!url || !/^https?:\/\//i.test(url)) continue;
    out.push({ name, url });
  }
  return out;
}

function gateDirOf(remoteName) {
  return path.join(GATE_ROOT, remoteName === 'origin' ? 'gitee.git' : `${remoteName}.git`);
}

function hookBody(url) {
  return `#!/bin/sh\n# IHUI 主干推送中继门（由 scripts/setup-push-gate.mjs 生成，勿手改）\nexport IHUI_PUSH_GATE_FORWARD_URL=${JSON.stringify(url)}\nexec ${JSON.stringify(msys(NODE_EXE))} ${JSON.stringify(posix(HOOK_ENTRY))}\n`;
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

function install() {
  const commonObj = getAlternatesMain();
  const targets = remoteTargets();
  if (!targets.length) throw new Error('没有找到可门禁的 origin/github 远端');
  fs.mkdirSync(GATE_ROOT, { recursive: true });
  const originMain = git(['rev-parse', '--verify', 'refs/remotes/origin/main'], { allowFail: true }).out
    || git(['rev-parse', '--verify', 'HEAD'], { allowFail: true }).out;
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
    const hookFile = path.join(dir, 'hooks', 'pre-receive');
    fs.mkdirSync(path.dirname(hookFile), { recursive: true });
    fs.writeFileSync(hookFile, hookBody(t.url), 'utf8');
    // 补齐中继 ref 基线，避免首次推送把全历史当成变更检查
    if (originMain) {
      const hasRef = git(['show-ref', '--verify', '--quiet', 'refs/heads/main'], { cwd: dir, allowFail: true }).ok;
      if (!hasRef) git(['update-ref', 'refs/heads/main', originMain], { cwd: dir });
    }
    console.log(`[gate] 中继仓已就绪: ${dir} -> ${t.url}`);
  }
  // 最后一步才改主仓 url 重写，避免门禁半成品就接管推送
  // 同时写全局 config：并行会话若从其他工作目录/临时检出推送，同样被中继门接管。
  for (const t of targets) {
    const dir = posix(gateDirOf(t.name));
    const prefixes = new Set([t.url, t.url.replace(/\.git$/, '')]);
    for (const prefix of prefixes) {
      const key = `url.${dir}.pushInsteadOf`;
      if (!listConfig(key, '--local').includes(prefix)) git(['config', '--local', '--add', key, prefix]);
      if (!listConfig(key, '--global').includes(prefix)) git(['config', '--global', '--add', key, prefix]);
    }
  }
  // 显示新增配置
  const all = git(['config', '--local', '--get-regexp', '^url\\..*pushinsteadof$'], { allowFail: true }).out;
  console.log('[gate] 已启用推送重写(本仓 + 全局):\n' + all);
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
  console.log('[gate] 已移除本仓与全局指向本机中继仓的 pushInsteadOf 配置（中继目录与日志保留，便于审计）');
}

function status() {
  console.log(`主仓: ${MAIN}`);
  console.log(`中继根: ${GATE_ROOT}`);
  for (const scope of ['--local', '--global']) {
    const r = git(['config', scope, '--get-regexp', '^url\\..*pushinsteadof$'], { allowFail: true });
    console.log(`pushInsteadOf(${scope}):\n` + (r.out || '(无)'));
  }
  for (const t of remoteTargets()) {
    const dir = gateDirOf(t.name);
    const hook = path.join(dir, 'hooks', 'pre-receive');
    const mainRef = git(['rev-parse', '--verify', 'refs/heads/main'], { cwd: dir, allowFail: true }).out;
    const fwd = git(['config', '--get', 'ihui.forwardUrl'], { cwd: dir, allowFail: true }).out;
    console.log(`${t.name}: gate=${dir} exists=${fs.existsSync(hook)} forward=${fwd || '(缺)'} ref=${mainRef.slice(0, 12) || '(无)'}`);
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
else {
  console.error('用法: node scripts/setup-push-gate.mjs [--install|--status|--uninstall]');
  process.exit(2);
}