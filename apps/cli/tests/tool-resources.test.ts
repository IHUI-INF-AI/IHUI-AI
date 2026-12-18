// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资源指纹（tool-resources.ts）守门。
 *
 * 这一层唯一要防的事：把"会改文件的工具"误判成无资源 —— 那会让 DAG 调度
 * 把它与后续读取并行，模型读到半截。所以写工具必须拿到路径；拿不到就降级成
 * 全局写屏障，绝不静默放行。
 */

import { describe, expect, it } from 'vitest';

import { GLOBAL_RESOURCE_KEY, classifyCallResources } from '../src/tools/tool-resources.js';

describe('classifyCallResources：文件读写', () => {
  it('read_file / grep 取 path 作为读资源', () => {
    expect(classifyCallResources({ name: 'read_file', arguments: { path: 'a.ts' } })).toEqual({
      read: ['a.ts'],
      write: [],
    });
    expect(classifyCallResources({ name: 'grep', arguments: { path: 'src' } }).read).toEqual(['src']);
  });

  it('write_file / edit_file 取 path 作为写资源', () => {
    expect(classifyCallResources({ name: 'write_file', arguments: { path: 'b.ts' } })).toEqual({
      read: [],
      write: ['b.ts'],
    });
    expect(classifyCallResources({ name: 'edit_file', arguments: { file_path: 'c.ts' } }).write).toEqual([
      'c.ts',
    ]);
  });

  it('filePath / target 等别名键也能取到路径', () => {
    expect(classifyCallResources({ name: 'read_file', arguments: { filePath: 'd.ts' } }).read).toEqual([
      'd.ts',
    ]);
    expect(classifyCallResources({ name: 'edit_file', arguments: { target: 'e.ts' } }).write).toEqual([
      'e.ts',
    ]);
  });
});

describe('classifyCallResources：保守降级', () => {
  it('写工具缺路径 ⇒ 全局写屏障（不许静默放行）', () => {
    expect(classifyCallResources({ name: 'write_file', arguments: {} })).toEqual({
      read: [],
      write: [GLOBAL_RESOURCE_KEY],
    });
  });

  it('读工具缺路径（可能扫全库）⇒ 全局读', () => {
    expect(classifyCallResources({ name: 'grep', arguments: { pattern: 'foo' } }).read).toEqual([
      GLOBAL_RESOURCE_KEY,
    ]);
  });

  it('命令 / git / 浏览器族 ⇒ 全局写屏障', () => {
    for (const name of ['run_command', 'git_commit', 'git_push', 'browser_navigate', 'docker_run']) {
      expect(classifyCallResources({ name, arguments: {} }), name).toEqual({
        read: [],
        write: [GLOBAL_RESOURCE_KEY],
      });
    }
  });

  it('无关副作用工具（todo / ask / dispatch）⇒ 空资源，允许并行', () => {
    for (const name of ['todo_write', 'ask_user_question', 'dispatch_subagent', 'web_fetch']) {
      expect(classifyCallResources({ name, arguments: {} }), name).toEqual({ read: [], write: [] });
    }
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
