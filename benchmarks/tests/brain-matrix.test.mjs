// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { strict as assert } from 'node:assert';
import test from 'node:test';

import { parseBrainMatrixResult } from '../lib/brain-matrix.mjs';

test('模型矩阵：拿到可归因分数才记 scored', () => {
  const result = parseBrainMatrixResult({
    status: 0,
    output: '完成: 有分数 2 / 未判定 1；报告 model-matrix.md（同名 .json）',
    durationMs: 1234,
  });
  assert.equal(result.verdict, 'scored');
  assert.equal(result.passed, 2);
  assert.equal(result.unjudgedModels, 1);
  assert.equal(result.durationMs, 1234);
});

test('模型矩阵：成功但没解析到计数时兜底记 1，不记 0', () => {
  const result = parseBrainMatrixResult({ status: 0, output: 'done' });
  assert.equal(result.verdict, 'scored');
  assert.equal(result.passed, 1);
});

test('模型矩阵：exit 2 判未判定，不写 0 分', () => {
  const result = parseBrainMatrixResult({
    status: 2,
    output: '没有任何模型拿到有效分数：判未判定（exit 2），不写 0 分结论。',
  });
  assert.equal(result.verdict, 'unjudged');
  assert.match(result.reason, /不写 0 分/);
  assert.match(result.reason, /exit 2/);
});

test('模型矩阵：exit 2 且无输出也不返回空理由', () => {
  const result = parseBrainMatrixResult({ status: 2, output: '' });
  assert.equal(result.verdict, 'unjudged');
  assert.match(result.reason, /无输出/);
});

test('模型矩阵：脚本自身坏了判 fail，而不是未判定', () => {
  const result = parseBrainMatrixResult({
    status: 1,
    output: 'Traceback\nValueError: bad args\nexit 1',
  });
  assert.equal(result.verdict, 'fail');
  assert.equal(result.exitCode, 1);
  assert.match(result.reason, /ValueError/);
});

test('模型矩阵：剥掉 ANSI 颜色后再解析', () => {
  const result = parseBrainMatrixResult({
    status: 0,
    output: '\u001b[32m完成: 有分数 3 / 未判定 0\u001b[0m',
  });
  assert.equal(result.verdict, 'scored');
  assert.equal(result.passed, 3);
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
