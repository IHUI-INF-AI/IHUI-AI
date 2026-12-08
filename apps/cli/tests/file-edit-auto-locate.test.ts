// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第三十五轮：零命中的自动定位。
 *
 * 盲测实测 41 条零命中样本里，27% 的 SEARCH 与文件里某一行高度相似（前缀一致、只差一个值），
 * 交给模型重发只有 33% 能救回。能算出来的位置就自己改，但四道闸必须全开：
 * 单行、相似度 ≥ 0.65、与第二名差距 ≥ 0.12、行尾同类。
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { createEditFileTool, createWriteFileTool } from '../src/tools/file-edit.js';
import type { ToolContext } from '../src/tools/index.js';

describe('edit_file 零命中自动定位', () => {
  let workDir: string;
  let ctx: ToolContext;
  let origHooksConfig: string | undefined;

  beforeEach(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-autolocate-'));
    ctx = { workspacePath: workDir };
    origHooksConfig = process.env.IHUI_HOOKS_CONFIG;
    process.env.IHUI_HOOKS_CONFIG = path.join(workDir, 'no-hooks.json');
  });

  afterEach(() => {
    if (origHooksConfig === undefined) delete process.env.IHUI_HOOKS_CONFIG;
    else process.env.IHUI_HOOKS_CONFIG = origHooksConfig;
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  it('唯一高分单行：自动改那一行，并在输出最前面告警', async () => {
    const content = ['const x = 1;', 'const port = 3000;', 'const y = 2;'].join('\n');
    const writeTool = createWriteFileTool(ctx);
    await writeTool.execute({ path: 'a.ts', content }, ctx);

    const r = await createEditFileTool(ctx).execute(
      { path: 'a.ts', search: 'const port = 3001;', replace: 'const port = 4000;' },
      ctx,
    );
    expect(r.success).toBe(true);
    expect(r.output).toContain('非逐字命中');
    expect(r.output).toContain('第 2 行');
    expect(fs.readFileSync(path.join(workDir, 'a.ts'), 'utf-8')).toBe(
      ['const x = 1;', 'const port = 4000;', 'const y = 2;'].join('\n'),
    );
  });

  it('两处同样像（差距不足）：不猜，回零命中指路', async () => {
    const content = ['const port = 3000;', 'const port = 3000;'].join('\n');
    const writeTool = createWriteFileTool(ctx);
    await writeTool.execute({ path: 'dup.ts', content }, ctx);

    const r = await createEditFileTool(ctx).execute(
      { path: 'dup.ts', search: 'const port = 3001;', replace: 'const port = 4000;' },
      ctx,
    );
    expect(r.success).toBe(false);
    expect(r.errorType).toBe('OLD_STRING_NOT_FOUND');
    expect(fs.readFileSync(path.join(workDir, 'dup.ts'), 'utf-8')).toBe(content);
  });

  it('多行 SEARCH：不在自动定位里做，回零命中指路', async () => {
    const content = ['function g() {', '  return 1;', '}'].join('\n');
    const writeTool = createWriteFileTool(ctx);
    await writeTool.execute({ path: 'b.ts', content }, ctx);

    const r = await createEditFileTool(ctx).execute(
      { path: 'b.ts', search: 'export function g(): number {\n  return 1', replace: 'export function g(): number {\n  return 2' },
      ctx,
    );
    expect(r.success).toBe(false);
    expect(r.errorType).toBe('OLD_STRING_NOT_FOUND');
  });

  it('行尾不同类（要改的那行有分号、SEARCH 没有）：不应用', async () => {
    const content = ['const x = 1;', 'const port = 3000;'].join('\n');
    const writeTool = createWriteFileTool(ctx);
    await writeTool.execute({ path: 'c.ts', content }, ctx);

    const r = await createEditFileTool(ctx).execute(
      { path: 'c.ts', search: 'const port = 3001', replace: 'const port = 4000;' },
      ctx,
    );
    expect(r.success).toBe(false);
    expect(r.errorType).toBe('OLD_STRING_NOT_FOUND');
  });
});