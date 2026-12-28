// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第三十七轮：结构闸。
 *
 * 判据是确定的（括号配对 + 字符串闭合），所以这里不测"像不像"，
 * 只测三件事：该拦的拦住、不该拦的放过、原文本来就坏时不添乱。
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { createEditFileTool, createWriteFileTool } from '../src/tools/file-edit.js';
import { checkStructure } from '../src/tools/structure-check.js';
import type { ToolContext } from '../src/tools/index.js';

describe('edit_file 结构闸', () => {
  let workDir: string;
  let ctx: ToolContext;
  let origHooksConfig: string | undefined;

  beforeEach(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-structure-'));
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

  it('整块替换漏了闭括号：拦下，文件一个字没动', async () => {
    const content = ['class A {', '  run() {', '    return 1;', '  }', '}'].join('\n');
    await seed('a.ts', content);
    const r = await createEditFileTool(ctx).execute(
      { path: 'a.ts', symbol: 'A.run', replace: ['run() {', '  return 2;'].join('\n') },
      ctx,
    );
    expect(r.success).toBe(false);
    expect(r.errorType).toBe('EDIT_BREAKS_STRUCTURE');
    expect(r.error ?? '').toContain('没闭合');
    expect(readBack('a.ts')).toBe(content);
  });

  it('块内替换把对象的 } 删掉：同样拦下', async () => {
    const content = ['function f() {', '  const x = { a: 1 };', '  return x;', '}'].join('\n');
    await seed('b.ts', content);
    const r = await createEditFileTool(ctx).execute(
      { path: 'b.ts', search: 'const x = { a: 1 };', replace: 'const x = { a: 1 ;' },
      ctx,
    );
    expect(r.success).toBe(false);
    expect(r.errorType).toBe('EDIT_BREAKS_STRUCTURE');
  });

  it('原文本来就坏：不拦，让人能修', async () => {
    const content = ['function f() {', '  return 1;'].join('\n');
    await seed('c.ts', content);
    const r = await createEditFileTool(ctx).execute({ path: 'c.ts', search: 'return 1;', replace: 'return 2;' }, ctx);
    expect(r.success).toBe(true);
    expect(readBack('c.ts')).toContain('return 2;');
  });

  it('非 JS/TS 文件不设闸：markdown 里的半截括号不该被管', async () => {
    const content = ['# 标题', '', '```ts', 'function f() {', '```'].join('\n');
    await seed('d.md', content);
    const r = await createEditFileTool(ctx).execute({ path: 'd.md', search: '# 标题', replace: '# 新标题' }, ctx);
    expect(r.success).toBe(true);
  });

  it('字符串里的 } 不算括号：合法编辑照过', async () => {
    const content = ['const s = "}";', 'const t = 1;'].join('\n');
    await seed('e.ts', content);
    const r = await createEditFileTool(ctx).execute(
      { path: 'e.ts', search: 'const s = "}";', replace: 'const s = "}]";' },
      ctx,
    );
    expect(r.success).toBe(true);
    expect(readBack('e.ts')).toContain('"}]"');
  });

  it('正则里的花括号不干扰配对', () => {
    expect(checkStructure('const re = /a{2,3}/;\nconst n = 1;')).toEqual([]);
    expect(checkStructure('const re = /a{2,3}/;')).toEqual([]);
  });
});
