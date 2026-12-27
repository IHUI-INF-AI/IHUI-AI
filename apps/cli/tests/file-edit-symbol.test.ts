// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第三十六轮：按符号定位的编辑。
 *
 * 这一层的判据全是确定的（括号配对 + 声明形态），所以测试不测"像不像"，
 * 只测三件事：块边界算得对、同名不替模型挑、块内唯一性不越界。
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { createEditFileTool, createWriteFileTool } from '../src/tools/file-edit.js';
import type { ToolContext } from '../src/tools/index.js';

describe('edit_file 按符号定位', () => {
  let workDir: string;
  let ctx: ToolContext;
  let origHooksConfig: string | undefined;

  beforeEach(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-symbol-'));
    ctx = { workspacePath: workDir };
    origHooksConfig = process.env.IHUI_HOOKS_CONFIG;
    process.env.IHUI_HOOKS_CONFIG = path.join(workDir, 'no-hooks.json');
  });

  afterEach(() => {
    if (origHooksConfig === undefined) delete process.env.IHUI_HOOKS_CONFIG;
    else process.env.IHUI_HOOKS_CONFIG = origHooksConfig;
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  async function seed(name: string, content: string): Promise<void> {
    await createWriteFileTool(ctx).execute({ path: name, content }, ctx);
  }

  function readBack(name: string): string {
    return fs.readFileSync(path.join(workDir, name), 'utf-8');
  }

  it('块内替换：同一段代码在两个函数里各有一份，只改指名的那一个', async () => {
    const content = ['function f() {', '  return 1;', '}', '', 'function g() {', '  const t = 0;', '  return 1;', '}'].join(
      '\n',
    );
    await seed('a.ts', content);
    const r = await createEditFileTool(ctx).execute(
      { path: 'a.ts', symbol: 'g', search: 'return 1;', replace: 'return 2;' },
      ctx,
    );
    expect(r.success).toBe(true);
    expect(r.output).toContain('定位 "g"');
    const out = readBack('a.ts').split('\n');
    expect(out[1]).toBe('  return 1;');
    expect(out[6]).toBe('  return 2;');
  });

  it('整体替换：只给符号和新块，缩进按原块自动对齐', async () => {
    const content = ['class A {', '  run() {', '    return 1;', '  }', '}'].join('\n');
    await seed('b.ts', content);
    const r = await createEditFileTool(ctx).execute(
      {
        path: 'b.ts',
        symbol: 'A.run',
        replace: ['run() {', '  return 2;', '}'].join('\n'),
      },
      ctx,
    );
    expect(r.success).toBe(true);
    expect(readBack('b.ts')).toBe(['class A {', '  run() {', '    return 2;', '  }', '}'].join('\n'));
  });

  it('符号不存在：不猜，报错并列出文件里能识别的声明名', async () => {
    const content = ['function alpha() {', '  return 1;', '}', '', 'const beta = () => 1;'].join('\n');
    await seed('c.ts', content);
    const r = await createEditFileTool(ctx).execute(
      { path: 'c.ts', symbol: 'gamma', replace: 'x' },
      ctx,
    );
    expect(r.success).toBe(false);
    expect(r.errorType).toBe('SYMBOL_NOT_FOUND');
    expect(r.error ?? '').toContain('alpha');
  });

  it('同名两处：列出行号后拒绝，不替模型挑一个', async () => {
    const content = [
      'class A {',
      '  handle() {',
      '    return 1;',
      '  }',
      '}',
      '',
      'class B {',
      '  handle() {',
      '    return 2;',
      '  }',
      '}',
    ].join('\n');
    await seed('d.ts', content);
    const r = await createEditFileTool(ctx).execute({ path: 'd.ts', symbol: 'handle', replace: 'x' }, ctx);
    expect(r.success).toBe(false);
    expect(r.errorType).toBe('SYMBOL_AMBIGUOUS');
    expect(r.error ?? '').toContain('第 2 行');
    expect(r.error ?? '').toContain('第 8 行');
    expect(readBack('d.ts')).toBe(content);
  });

  it('Class.method 写法：在指定类里找，类名不存在时直接说清楚', async () => {
    const content = ['class A {', '  handle() {', '    return 1;', '  }', '}', '', 'class B {', '  handle() {', '    return 2;', '  }', '}'].join('\n');
    await seed('e.ts', content);
    const r = await createEditFileTool(ctx).execute(
      { path: 'e.ts', symbol: 'B.handle', search: 'return 2;', replace: 'return 3;' },
      ctx,
    );
    expect(r.success).toBe(true);
    expect(readBack('e.ts').split('\n')[8]).toBe('    return 3;');

    const bad = await createEditFileTool(ctx).execute({ path: 'e.ts', symbol: 'Z.handle', replace: 'x' }, ctx);
    expect(bad.success).toBe(false);
    expect(bad.errorType).toBe('SYMBOL_NOT_FOUND');
  });

  it('块内零命中：文案必须落在块范围内，不能把模型引回整份文件', async () => {
    const content = ['function f() {', '  const port = 3000;', '  return port;', '}'].join('\n');
    await seed('f.ts', content);
    const r = await createEditFileTool(ctx).execute(
      { path: 'f.ts', symbol: 'f', search: 'const port = 3001;', replace: 'const port = 4000;' },
      ctx,
    );
    expect(r.success).toBe(false);
    expect(r.errorType).toBe('OLD_STRING_NOT_FOUND');
    expect(r.error ?? '').toContain('"f"');
    expect(r.error ?? '').toContain('第 1–4 行');
  });

  it('花括号飞了：报 SYMBOL_UNCLOSED，不硬改', async () => {
    const content = ['function broken() {', '  const a = 1;'].join('\n');
    await seed('g.ts', content);
    const r = await createEditFileTool(ctx).execute({ path: 'g.ts', symbol: 'broken', replace: 'x' }, ctx);
    expect(r.success).toBe(false);
    expect(r.errorType).toBe('SYMBOL_UNCLOSED');
    expect(readBack('g.ts')).toBe(content);
  });

  it('模板字符串里的 } 不会提前截断块边界', async () => {
    const content = ['function render() {', '  const tpl = `a } b`;', '  return tpl;', '}', '', 'function other() {', '  return 1;', '}'].join('\n');
    await seed('h.ts', content);
    const r = await createEditFileTool(ctx).execute(
      { path: 'h.ts', symbol: 'render', search: 'return tpl;', replace: 'return tpl + "!";' },
      ctx,
    );
    expect(r.success).toBe(true);
    const out = readBack('h.ts').split('\n');
    expect(out[2]).toBe('  return tpl + "!";');
    expect(out[6]).toBe('  return 1;');
  });
});
