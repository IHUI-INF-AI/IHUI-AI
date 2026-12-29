// 回归锁：部署构建进程只允许 AboveNormal（高于并发会话、低于线上服务 High）。
// 立因：2026-12-24 09:48 构建期间 23 个 High 子进程与生产服务平权抢核，Web 活跃色 /health 探针出现 3s 超时。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DEPLOY = readFileSync(resolve(ROOT, 'deploy/win/ihui-deploy.ps1'), 'utf8');

test('回归锁：构建树（tsc/build/后代）统一 AboveNormal，禁止与线上 High 服务平权抢 CPU', () => {
  const highMatches = DEPLOY.match(/ProcessPriorityClass\]::High/g) || [];
  assert.equal(highMatches.length, 0, '部署脚本不得把构建或 tsc 进程设成 High（必须让位于线上 High 服务）');
  const aboveMatches = DEPLOY.match(/ProcessPriorityClass\]::AboveNormal/g) || [];
  assert.ok(aboveMatches.length >= 3, 'tsc 进程、构建进程与后代进程补提都必须是 AboveNormal');
  assert.ok(DEPLOY.includes('构建后代进程补提 AboveNormal 优先级'), '构建日志要如实记录 AboveNormal 档位');
  assert.ok(DEPLOY.includes('生产入口/路由/活跃色/看门可随时抢占 CPU'), '注释要写明稳产优先的立因，防止后续又以“提速”为名改回 High');
});