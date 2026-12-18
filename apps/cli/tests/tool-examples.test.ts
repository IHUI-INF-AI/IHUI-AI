// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Tool Use Examples 的三道守门。
 *
 *  1) **无假示例**：示例里出现的每个键，必须真实存在于该工具的 `parameters`；
 *     必填键一个都不能少 —— 假示例比没示例更坏（会教模型填 schema 里没有的参数）。
 *  2) **有预算**：单工具 ≤ 600B / ≤ 3 条，超预算按「整条丢弃」，绝不切半条 JSON。
 *  3) **可回退**：`IHUI_TOOL_EXAMPLES=0` 时渲染为空串，provider schema 的 description
 *     与改动前逐字相同（有开关的能力才敢默认开）。
 */

import { describe, expect, it } from 'vitest';

import { BUILTIN_TOOLS } from '../src/tools/builtins.js';
import { GIT_TOOLS } from '../src/tools/git.js';
import { TEST_TOOLS } from '../src/tools/run-tests.js';
import { BROWSER_TOOLS } from '../src/tools/browser.js';
import { todo_write } from '../src/tools/todo-write.js';
import { ask_user_question } from '../src/tools/ask-user.js';
import { createFileEditTools } from '../src/tools/file-edit.js';
import { toolsToProviderSchema, registerTools, listTools } from '../src/tools/index.js';
import {
  TOOL_EXAMPLE_BLOCK_MAX_BYTES,
  TOOL_EXAMPLE_MAX_ITEMS,
  TOOL_INPUT_EXAMPLES,
  isToolExamplesEnabled,
  lookupToolInputExamples,
  renderToolExampleBlock,
  type ToolInputExample,
} from '../src/tools/tool-examples.js';

/** 工厂工具在测试里用最小 ctx 构造（只读 name/parameters/required，不执行）。 */
const fileEditTools = createFileEditTools({} as never);

/**
 * 测试拿不到构造上下文的工具（dispatch_subagent 需要 parentOpts），
 * 用静态合法键表兜底；这张表与 schema 的一致性由 `e2e` 用例在真实装配时再核。
 */
const STATIC_KEYS: Record<string, { keys: string[]; required: string[] }> = {
  dispatch_subagent: {
    keys: [
      'task',
      'persona',
      'tools',
      'maxIterations',
      'isolation',
      'resumeFrom',
      'capabilityMode',
      'keepWorktree',
    ],
    required: ['task'],
  },
};

function schemaOf(name: string): { keys: string[]; required: string[] } | null {
  for (const tool of [...BUILTIN_TOOLS, ...GIT_TOOLS, ...TEST_TOOLS, ...BROWSER_TOOLS, todo_write, ask_user_question, ...fileEditTools]) {
    if (tool.name === name) return { keys: Object.keys(tool.parameters), required: [...tool.required] };
  }
  return STATIC_KEYS[name] ?? null;
}

function assertExampleFitsSchema(name: string, example: ToolInputExample): void {
  const schema = schemaOf(name);
  expect(schema, `示例指向了不存在的工具：${name}`).not.toBeNull();
  if (!schema) return;
  for (const key of Object.keys(example.input)) {
    expect(schema.keys, `${name} 的示例出现了 schema 里没有的键：${key}`).toContain(key);
  }
  for (const requiredKey of schema.required) {
    expect(
      Object.prototype.hasOwnProperty.call(example.input, requiredKey),
      `${name} 的示例缺必填键：${requiredKey}（when=${example.when}）`,
    ).toBe(true);
  }
}

describe('tool-examples：无假示例', () => {
  it('登记表里的每个工具都真实存在，且示例键全部落在 schema 内', () => {
    const names = Object.keys(TOOL_INPUT_EXAMPLES);
    expect(names.length).toBeGreaterThanOrEqual(12);
    for (const name of names) {
      const list = TOOL_INPUT_EXAMPLES[name] ?? [];
      expect(list.length, `${name} 至少要有 1 条示例`).toBeGreaterThan(0);
      for (const example of list) assertExampleFitsSchema(name, example);
    }
  });

  it('示例值类型与声明的 type 不打架（string/number/boolean/array/object）', () => {
    const typeByName = new Map<string, Record<string, string>>();
    for (const tool of [...BUILTIN_TOOLS, ...GIT_TOOLS, ...TEST_TOOLS, ...BROWSER_TOOLS, todo_write, ask_user_question, ...fileEditTools]) {
      const types: Record<string, string> = {};
      for (const [key, param] of Object.entries(tool.parameters)) types[key] = param.type;
      typeByName.set(tool.name, types);
    }
    for (const [name, list] of Object.entries(TOOL_INPUT_EXAMPLES)) {
      const types = typeByName.get(name);
      if (!types) continue; // 走静态键表的工具不参与类型断言
      for (const example of list) {
        for (const [key, value] of Object.entries(example.input)) {
          const declared = types[key];
          if (!declared) continue;
          if (declared === 'string') expect(typeof value).toBe('string');
          if (declared === 'number') expect(typeof value).toBe('number');
          if (declared === 'boolean') expect(typeof value).toBe('boolean');
          if (declared === 'array') expect(Array.isArray(value)).toBe(true);
          if (declared === 'object') expect(value !== null && typeof value === 'object' && !Array.isArray(value)).toBe(true);
        }
      }
    }
  });
});

describe('tool-examples：预算与整条截断', () => {
  it('默认渲染 ≤ 600 字节、≤ 3 条', () => {
    for (const name of Object.keys(TOOL_INPUT_EXAMPLES)) {
      const block = renderToolExampleBlock(name);
      expect(Buffer.byteLength(block, 'utf8')).toBeLessThanOrEqual(TOOL_EXAMPLE_BLOCK_MAX_BYTES);
      const lines = block.split('\n').filter((line) => line.startsWith('- '));
      expect(lines.length).toBeLessThanOrEqual(TOOL_EXAMPLE_MAX_ITEMS);
    }
  });

  it('预算不足时整条丢弃，不产出半条 JSON', () => {
    const examples: ToolInputExample[] = [
      { when: '第一条完整', input: { path: 'a.ts' } },
      { when: '这条应当被整条丢掉', input: { path: 'b.ts', content: 'x'.repeat(400) } },
    ];
    const block = renderToolExampleBlock('read_file', { examples, maxBytes: 160, maxItems: 3 });
    expect(block).toContain('第一条完整');
    expect(block).not.toContain('整条丢掉');
    // 每条都是可解析的完整 JSON 调用
    for (const line of block.split('\n').filter((item) => item.startsWith('- '))) {
      const open = line.indexOf('read_file(');
      expect(open).toBeGreaterThan(0);
      const json = line.slice(open + 'read_file('.length, -1);
      expect(() => JSON.parse(json)).not.toThrow();
    }
  });

  it('无登记 / 显式关闭时返回空串', () => {
    expect(renderToolExampleBlock('__not_a_tool__')).toBe('');
    expect(renderToolExampleBlock('read_file', { enabled: false })).toBe('');
    expect(lookupToolInputExamples('__not_a_tool__')).toEqual([]);
  });
});

describe('tool-examples：开关可回退到旧字节', () => {
  const readTool = BUILTIN_TOOLS.find((tool) => tool.name === 'read_file');
  if (!readTool) throw new Error('read_file 不在 BUILTIN_TOOLS');
  // 示例由注册入口注入（tool.inputExamples），这里显式挂上，等价于 registerTools 之后的形态。
  const readToolWithExamples = { ...readTool, inputExamples: TOOL_INPUT_EXAMPLES.read_file };

  it('IHUI_TOOL_EXAMPLES=0 时 provider description 与原始描述逐字相同', () => {
    const previous = process.env.IHUI_TOOL_EXAMPLES;
    process.env.IHUI_TOOL_EXAMPLES = '0';
    try {
      const entry = toolsToProviderSchema([readToolWithExamples])[0];
      expect(entry?.function.description).toBe(readTool.description);
    } finally {
      if (previous === undefined) delete process.env.IHUI_TOOL_EXAMPLES;
      else process.env.IHUI_TOOL_EXAMPLES = previous;
    }
  });

  it('默认开启时 provider description 追加示例块，且 schema 结构不变', () => {
    const previous = process.env.IHUI_TOOL_EXAMPLES;
    delete process.env.IHUI_TOOL_EXAMPLES;
    try {
      expect(isToolExamplesEnabled()).toBe(true);
      const entry = toolsToProviderSchema([readToolWithExamples])[0];
      expect(entry?.function.description).toContain('示例:');
      expect(entry?.function.description).toContain('read_file(');
      expect(Object.keys(entry?.function ?? {})).toEqual(expect.arrayContaining(['name', 'description', 'parameters']));
    } finally {
      if (previous !== undefined) process.env.IHUI_TOOL_EXAMPLES = previous;
    }
  });

  it('未经注册入口的裸工具不带示例（同名假工具不会被误挂）', () => {
    const entry = toolsToProviderSchema([readTool])[0];
    expect(entry?.function.description).toBe(readTool.description);
  });

  it('registerTools 是唯一注入点：注册后工具带上 inputExamples', () => {
    registerTools([readTool]);
    const registered = listTools().find((tool) => tool.name === 'read_file');
    expect(registered?.inputExamples?.length).toBeGreaterThan(0);
    const entry = toolsToProviderSchema([registered!])[0];
    expect(entry?.function.description).toContain('示例:');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
