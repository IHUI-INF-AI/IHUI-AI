// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第三十三轮：单块预检。
 *
 * 失败路径不该先付一次快照的成本 —— 快照是把整份文件复制进快照目录，SEARCH 命中 0 处
 * 或多处命中时，这份快照下一秒就被丢掉。预检用的判据必须与执行期同源（同一套
 * countOccurrences / seekSequence / 文案函数），否则会变成"预检说不行、执行期其实能行"。
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { createEditFileTool, createWriteFileTool } from '../src/tools/file-edit.js';
import type { ToolContext } from '../src/tools/index.js';

describe('edit_file 单块预检', () => {
  let workDir: string;
  let ctx: ToolContext;
  let origHooksConfig: string | undefined;

  beforeEach(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-precheck-'));
    ctx = { workspacePath: workDir };
    origHooksConfig = process.env.IHUI_HOOKS_CONFIG;
    process.env.IHUI_HOOKS_CONFIG = path.join(workDir, 'no-hooks.json');
  });

  afterEach(() => {
    if (origHooksConfig === undefined) delete process.env.IHUI_HOOKS_CONFIG;
    else process.env.IHUI_HOOKS_CONFIG = origHooksConfig;
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  // 第三十五轮后：仍能被自动定位救的那类（《const port = 3001;》）已改为直接应用，见 file-edit-auto-locate.test.ts。
  // 这条锁的是**四道闸不满足时**（这里 SEARCH 少了行尾分号，行尾不同类）仍必须拦下、仍给指路。
  it('零命中且行尾不同类：拦在执行前，文案指出最像的第 2 行，文件不动', async () => {
    const content = ['export const A = 1;', 'const port = 3000;', 'export const B = 2;'].join('\n');
    const writeTool = createWriteFileTool(ctx);
    await writeTool.execute({ path: 'config.ts', content }, ctx);
    const target = path.join(workDir, 'config.ts');

    const r = await createEditFileTool(ctx).execute(
      { path: 'config.ts', search: 'const port = 3001', replace: 'const port = 4000;' },
      ctx,
    );
    expect(r.success).toBe(false);
    expect(r.errorType).toBe('OLD_STRING_NOT_FOUND');
    expect(r.error).toContain('最像的是第 2 行');
    expect(r.error).toContain('const port = 3000;');
    expect(fs.readFileSync(target, 'utf-8')).toBe(content);
  });

  it('多处命中：拦在执行前，文案带行号与可唯一化的块', async () => {
    const content = ['const port = 3000;', 'const other = 1;', 'const port = 3000;'].join('\n');
    const writeTool = createWriteFileTool(ctx);
    await writeTool.execute({ path: 'dup.ts', content }, ctx);

    const r = await createEditFileTool(ctx).execute(
      { path: 'dup.ts', search: 'const port = 3000;', replace: 'const port = 4000;' },
      ctx,
    );
    expect(r.success).toBe(false);
    expect(r.errorType).toBe('AMBIGUOUS_REPLACE');
    expect(r.error).toContain('Lines: 1, 3');
  });

  it('replace_all 放行多处命中：预检不得误拦', async () => {
    const content = ['const port = 3000;', 'const other = 1;', 'const port = 3000;'].join('\n');
    const writeTool = createWriteFileTool(ctx);
    await writeTool.execute({ path: 'dup2.ts', content }, ctx);

    const r = await createEditFileTool(ctx).execute(
      { path: 'dup2.ts', search: 'const port = 3000;', replace: 'const port = 4000;', replace_all: true },
      ctx,
    );
    expect(r.success).toBe(true);
    expect(fs.readFileSync(path.join(workDir, 'dup2.ts'), 'utf-8')).toBe(
      ['const port = 4000;', 'const other = 1;', 'const port = 4000;'].join('\n'),
    );
  });

  it('模糊兜底仍生效：行尾空白差异照样命中（预检不能把它切掉）', async () => {
    const content = 'line1   \nline2\n';
    const writeTool = createWriteFileTool(ctx);
    await writeTool.execute({ path: 'tail.txt', content }, ctx);

    const r = await createEditFileTool(ctx).execute(
      { path: 'tail.txt', search: 'line1\nline2', replace: 'L1\nL2' },
      ctx,
    );
    expect(r.success).toBe(true);
    expect(r.output).toContain('模糊匹配');
  });
});