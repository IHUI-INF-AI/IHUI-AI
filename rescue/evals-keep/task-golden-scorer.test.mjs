// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * task-golden-scorer.test.mjs — 打分器与守门判据的自证（2026-12-09）
 *
 * 钉住四件事：必须点全命中才算过；禁止词命中即失败；全角/空白归一；
 * 用例集自查能抓住「少于 20 条 / 缺 must / id 重复」三种坏形态。
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateCase, checkCases, normalizeText } from '../evals/score-task-golden.mjs';

test('normalizeText 归一去空白与全角', () => {
  assert.equal(normalizeText(' Ａ  B '), 'ab');
});

test('evaluateCase：必须点全命中才通过', () => {
  const c = { id: 'X1', must: ['李总', '中文'], mustNot: [] };
  assert.equal(evaluateCase(c, '李总，这里用中文说明').pass, true);
  const miss = evaluateCase(c, '李总，这里说明一下');
  assert.equal(miss.pass, false);
  assert.deepEqual(miss.missing, ['中文']);
});

test('evaluateCase：禁止词出现即失败', () => {
  const c = { id: 'X2', must: [], mustNot: ['模拟器'] };
  const bad = evaluateCase(c, '用模拟器截图即可');
  assert.equal(bad.pass, false);
  assert.deepEqual(bad.forbidden, ['模拟器']);
});

test('checkCases：不足 20 条判不合格', () => {
  const doc = { cases: [{ id: 'A', category: 'c', input: 'i', must: ['x'], mustNot: [], why: 'w' }] };
  const r = checkCases(doc);
  assert.equal(r.ok, false);
  assert.ok(r.problems.some((p) => p.includes('少于')));
});

test('checkCases：缺 must 与 id 重复都能抓住', () => {
  const row = { id: 'DUP', category: 'c', input: 'i', must: [], mustNot: [], why: 'w' };
  const cases = Array.from({ length: 20 }, () => ({ ...row }));
  const r = checkCases({ cases });
  assert.equal(r.ok, false);
  assert.ok(r.problems.some((p) => p.includes('must')));
  assert.ok(r.problems.some((p) => p.includes('id 重复')));
});

test('checkCases：真实黄金集合格', async () => {
  const { readFileSync } = await import('node:fs');
  const { join, dirname } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const here = dirname(fileURLToPath(import.meta.url));
  const doc = JSON.parse(readFileSync(join(here, '..', 'evals', 'task-golden', 'cases.json'), 'utf8'));
  const r = checkCases(doc);
  assert.equal(r.ok, true, r.problems.join('; '));
  assert.ok(r.total >= 20);
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
