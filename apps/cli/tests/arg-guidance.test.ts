// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第五十五轮测试：两类"处方"—— 参数错误建议、工具失败建议。
 *
 * 共同纪律：认不出就不说（返回 null / 空串），原文一个字不改，建议必须指向可执行动作。
 */

import { describe, expect, it } from 'vitest';

import { formatValidationErrors } from '../src/tools/argument-validator.js';
import { formatGuidedErrors, guidanceFor } from '../src/tools/arg-error-guidance.js';
import { formatFailureGuidance, guidanceForToolFailure } from '../src/tools/tool-failure-guidance.js';

describe('参数错误建议', () => {
  it('number 期望但拿到字符串 ⇒ 提示去掉引号', () => {
    const text = guidanceFor({ field: 'timeout', reason: 'type_mismatch', expected: 'number', actual: 'string' });
    expect(text).toContain('不要加引号');
    expect(text).toContain('42');
  });

  it('string 期望但拿到数字 ⇒ 给出可直接照抄的字符串形状', () => {
    const text = guidanceFor({ field: 'path', reason: 'type_mismatch', expected: 'string', actual: 'number' });
    expect(text).toContain('"');
  });

  it('array 期望但拿到字符串 ⇒ 明确禁止序列化', () => {
    const text = guidanceFor({ field: 'files', reason: 'type_mismatch', expected: 'array', actual: 'string' });
    expect(text).toContain('不要');
    expect(text).toContain('[');
  });

  it('object 期望但拿到字符串 ⇒ 给对象示例并允许合法 JSON 字符串', () => {
    const text = guidanceFor({ field: 'payload', reason: 'type_mismatch', expected: 'object', actual: 'string' });
    expect(text).toContain('{');
    expect(text).toContain('合法 JSON');
  });

  it('boolean 期望但拿到字符串 ⇒ 提示 true/false 不加引号', () => {
    const text = guidanceFor({ field: 'force', reason: 'type_mismatch', expected: 'boolean', actual: 'string' });
    expect(text).toContain('true');
  });

  it('缺必填 ⇒ 带上 schema 描述', () => {
    const text = guidanceFor(
      { field: 'path', reason: 'missing_required', expected: 'string', actual: 'undefined' },
      { name: 'path', type: 'string', description: '要读取的文件路径，相对于工作区根' } as never,
    );
    expect(text).toContain('必填');
    expect(text).toContain('相对于工作区根');
  });

  it('缺必填但没有描述 ⇒ 仍给出"没有默认值"的确定事实', () => {
    const text = guidanceFor({ field: 'path', reason: 'missing_required', expected: 'string', actual: 'undefined' });
    expect(text).toContain('没有默认值');
  });

  it('枚举不符 ⇒ 列出可选值并指出大小写敏感', () => {
    const text = guidanceFor({ field: 'mode', reason: 'enum_mismatch', expected: 'enum(read|write)', actual: 'Read' });
    expect(text).toContain('read|write');
    expect(text).toContain('大小写敏感');
  });

  it('未知字段 ⇒ 明确"传了也不生效"', () => {
    const text = guidanceFor({ field: 'extra', reason: 'unknown_field', expected: '-', actual: 'x' });
    expect(text).toContain('不认识');
  });

  it('数值越界 / 长度越界 / 格式不符 各有具体说法', () => {
    expect(guidanceFor({ field: 'n', reason: 'range_mismatch', expected: '>=1', actual: '0' })).toContain('>=1');
    expect(guidanceFor({ field: 's', reason: 'length_mismatch', expected: '<=200', actual: '300' })).toContain('<=200');
    expect(guidanceFor({ field: 'p', reason: 'pattern_mismatch', expected: '/^[a-z]+$/', actual: 'A' })).toContain('格式');
  });

  it('参数组没凑齐 ⇒ 说明是组合参数', () => {
    expect(guidanceFor({ field: 'g', reason: 'missing_group', expected: '2', actual: '1' })).toContain('一起给');
  });

  it('给了 params 时，整段诊断后面跟着建议行', () => {
    const text = formatValidationErrors(
      [{ field: 'timeout', reason: 'type_mismatch', expected: 'number', actual: 'string' }],
      { timeout: { name: 'timeout', type: 'number' } } as never,
    );
    expect(text.split('\n')[2]).toContain('建议：');
    expect(text).toContain('类型不匹配');
  });

  it('不给 params 时行为与旧版逐字一致（不补建议）', () => {
    const text = formatValidationErrors([
      { field: 'timeout', reason: 'type_mismatch', expected: 'number', actual: 'string' },
    ]);
    expect(text).not.toContain('建议');
  });

  it('formatGuidedErrors 只输出建议行，不重复诊断', () => {
    const text = formatGuidedErrors([
      { field: 'a', reason: 'type_mismatch', expected: 'number', actual: 'string' },
    ]);
    expect(text).toContain('建议：');
    expect(text).not.toContain('参数校验失败');
  });
});

describe('工具失败建议', () => {
  const run = (toolName: string, args: Record<string, unknown>, errorText: string) =>
    guidanceForToolFailure({ toolName, args, errorText });

  it('ENOENT + 路径 ⇒ 指向父目录并提醒大小写', () => {
    const text = run('read_file', { path: 'src/App.tsx' }, "ENOENT: no such file or directory, open 'src/App.tsx'");
    expect(text).toContain('list_dir');
    expect(text).toContain('src');
    expect(text).toContain('大小写');
  });

  it('ENOENT 无路径 ⇒ 仍指向 list_dir，不编造文件名', () => {
    const text = run('read_file', {}, 'ENOENT: no such file');
    expect(text).toContain('list_dir');
  });

  it('EISDIR ⇒ 告诉它这是目录，换工具', () => {
    const text = run('read_file', { path: 'src' }, 'EISDIR: illegal operation on a directory');
    expect(text).toContain('目录');
    expect(text).toContain('list_dir');
  });

  it('EACCES ⇒ 指向权限与工作区', () => {
    const text = run('read_file', { path: 'C:/Windows/system.ini' }, 'EACCES: permission denied');
    expect(text).toContain('工作区');
  });

  it('命令不存在 ⇒ 点名那条命令', () => {
    const text = run('spawn', { command: 'rg --version' }, 'command not found: rg');
    expect(text).toContain('rg');
    expect(text).toContain('where');
  });

  it('Windows 中文错误也认', () => {
    const text = run('spawn', { command: 'pnpm build' }, "'pnpm' 不是内部或外部命令，也不是可运行的程序");
    expect(text).toContain('pnpm');
  });

  it('超时 ⇒ 要求缩小范围而不是重跑', () => {
    const text = run('spawn', { command: 'npm test' }, 'ETIMEDOUT');
    expect(text).toContain('超时');
    expect(text).toContain('缩小');
  });

  it('体积过大 ⇒ 指向分页与过滤', () => {
    const text = run('read_file', { path: 'huge.log' }, 'Cannot create a string longer than 0x1fffffe8 characters');
    expect(text).toContain('分页');
  });

  it('编码问题 ⇒ 指向二进制处理', () => {
    const text = run('read_file', { path: 'blob.bin' }, 'invalid utf-8 byte sequence');
    expect(text).toContain('UTF-8');
  });

  it('认不出的错误 ⇒ 一个字都不加', () => {
    expect(run('read_file', { path: 'a.txt' }, 'weird internal failure #42')).toBeNull();
    expect(run('read_file', { path: 'a.txt' }, '')).toBeNull();
  });

  it('多条规则同时命中时按固定优先级（路径不存在先于超时）', () => {
    const text = run('spawn', { command: 'x' }, 'ENOENT ... timed out');
    expect(text).toContain('list_dir');
    expect(text).not.toContain('缩小');
  });

  it('formatFailureGuidance 以"建议："开头，且不含原始错误串', () => {
    const line = formatFailureGuidance({
      toolName: 'read_file',
      args: { path: 'a.ts' },
      errorText: 'ENOENT: no such file or directory',
    });
    expect(line.startsWith('建议：')).toBe(true);
    expect(line).not.toContain('ENOENT');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
