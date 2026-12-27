#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * score-task-golden.mjs — 真实任务回归黄金集的规则打分器（2026-12-09 立）
 *
 * 为什么是规则而不是模型判分：零付费红线。判分只做三件事——
 *   ① 用例集自身是否合格（--check）；
 *   ② 给定一份回答，逐条查「必须命中」与「禁止出现」；
 *   ③ 把没拿到回答的条目单列 unjudged，不许冒充通过。
 *
 * 用法：
 *   node scripts/evals/score-task-golden.mjs --check
 *   node scripts/evals/score-task-golden.mjs --answers answers.json
 *   node scripts/evals/score-task-golden.mjs --answers answers.json --json
 *
 * answers.json 形状：{ "G01": "回答正文", "G02": "..." }
 * 退出码：0 全过；1 有失败；2 有未判定（且无失败）。
 */

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_CASES = join(HERE, 'task-golden', 'cases.json');
const MIN_CASES = 20;

/** 回答与关键词统一到可比较形态：小写、去空白、全角转半角。 */
export function normalizeText(value) {
  return String(value ?? '')
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/\s+/g, '')
    .toLowerCase();
}

/** 单条用例打分：must 全命中且 mustNot 全不出现才算通过。 */
export function evaluateCase(testCase, answer) {
  const text = normalizeText(answer);
  const missing = (testCase.must || []).filter(
    (needle) => !text.includes(normalizeText(needle)),
  );
  const forbidden = (testCase.mustNot || []).filter(
    (needle) => text.includes(normalizeText(needle)),
  );
  return {
    id: testCase.id,
    pass: missing.length === 0 && forbidden.length === 0,
    missing,
    forbidden,
  };
}

/** 用例集自查：条数、唯一 id、必填字段、必须点非空。 */
export function checkCases(doc) {
  const problems = [];
  const cases = Array.isArray(doc?.cases) ? doc.cases : null;
  if (!cases) {
    return { ok: false, total: 0, problems: ['cases 不是数组'] };
  }
  if (cases.length < MIN_CASES) {
    problems.push(`用例仅 ${cases.length} 条，少于 ${MIN_CASES} 条下限`);
  }
  const seen = new Set();
  for (const [index, item] of cases.entries()) {
    const where = `第 ${index + 1} 条(${item?.id || '无 id'})`;
    if (!item?.id) problems.push(`${where} 缺 id`);
    else if (seen.has(item.id)) problems.push(`${where} id 重复`);
    else seen.add(item.id);
    if (!item?.category) problems.push(`${where} 缺 category`);
    if (!item?.input) problems.push(`${where} 缺 input`);
    if (!Array.isArray(item?.must) || item.must.length === 0) {
      problems.push(`${where} must 必须是非空数组`);
    }
    if (!Array.isArray(item?.mustNot)) problems.push(`${where} mustNot 必须是数组`);
    if (!item?.why) problems.push(`${where} 缺 why`);
  }
  return { ok: problems.length === 0, total: cases.length, problems };
}

function loadCases(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function parseArgs(argv) {
  const out = { cases: DEFAULT_CASES, answers: null, json: false, check: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--check') out.check = true;
    else if (arg === '--json') out.json = true;
    else if (arg === '--cases') out.cases = resolve(argv[++i]);
    else if (arg === '--answers') out.answers = resolve(argv[++i]);
  }
  return out;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  let doc;
  try {
    doc = loadCases(args.cases);
  } catch (error) {
    console.error(`[task-golden] 读不到用例集 ${args.cases}: ${error.message}`);
    return 2;
  }

  const checked = checkCases(doc);
  if (!checked.ok) {
    if (args.json) console.info(JSON.stringify({ mode: 'check', ...checked }, null, 2));
    else {
      console.error(`[task-golden] 用例集不合格（共 ${checked.total} 条）：`);
      for (const problem of checked.problems) console.error(`  - ${problem}`);
    }
    return 1;
  }
  if (args.check) {
    if (args.json) console.info(JSON.stringify({ mode: 'check', ...checked }, null, 2));
    else console.info(`[task-golden] 用例集合格：${checked.total} 条`);
    return 0;
  }
  if (!args.answers) {
    console.error('[task-golden] 需 --check 或 --answers <文件>');
    return 2;
  }

  let answers;
  try {
    answers = JSON.parse(readFileSync(args.answers, 'utf8'));
  } catch (error) {
    console.error(`[task-golden] 读不到回答文件 ${args.answers}: ${error.message}`);
    return 2;
  }

  const results = [];
  let failed = 0;
  let unjudged = 0;
  for (const testCase of doc.cases) {
    const answer = answers[testCase.id];
    if (typeof answer !== 'string' || answer.trim() === '') {
      unjudged += 1;
      results.push({ id: testCase.id, pass: false, unjudged: true });
      continue;
    }
    const scored = evaluateCase(testCase, answer);
    if (!scored.pass) failed += 1;
    results.push(scored);
  }

  const passed = results.length - failed - unjudged;
  const report = { mode: 'score', total: results.length, passed, failed, unjudged, results };
  if (args.json) console.info(JSON.stringify(report, null, 2));
  else {
    for (const row of results) {
      if (row.unjudged) console.info(`  ${row.id} 未判定（无回答）`);
      else if (row.pass) console.info(`  ${row.id} 通过`);
      else console.info(`  ${row.id} 失败 缺:${row.missing.join('|') || '-'} 禁:${row.forbidden.join('|') || '-'}`);
    }
    console.info(`[task-golden] 通过 ${passed}/${results.length}，失败 ${failed}，未判定 ${unjudged}`);
  }
  if (failed > 0) return 1;
  if (unjudged > 0) return 2;
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  process.exitCode = main();
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
