// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第四十二轮：工具面管理（冲突消解 + 生命周期 + 动态收缩）。
 *
 * 这一批用例守四件事：
 *   ① 注册期能把"归一化同名"说出来 —— 此前这一档完全静默，模型发变体名永远解析不到。
 *   ② 预算真的会收缩可见面，但**不会**砍掉安全底线（危险工具）、目录开口（tool_search）、
 *      以及被显式揭示的工具。
 *   ③ 弃用工具默认退出常驻面、留在目录里、可被显式揭示，调用时在结果尾部收到迁移提示。
 *   ④ 优先级：最近用过的工具在预算紧张时优先留下。
 */

// 必须先触发 index.js 完整加载（tools/index ↔ lsp 循环依赖）。
import '../src/tools/index.js';
import { describe, expect, it } from 'vitest';
import {
  executeToolCall,
  getToolRegistrationConflicts,
  registerTools,
  type Tool,
} from '../src/tools/index.js';
import {
  DEFAULT_TOOL_SURFACE_BUDGET,
  buildToolSurface,
  deprecationNotice,
  recordToolSurfaceUsage,
  renderToolSchema,
} from '../src/tools/tool-surface.js';
import { detectToolNameConflicts, formatToolNameConflictReport } from '../src/tools/tool-name-conflicts.js';
import { resolveToolName } from '../src/tools/tool-name-resolve.js';

function makeTool(overrides: Partial<Tool> & Pick<Tool, 'name' | 'description'>): Tool {
  return {
    parameters: {},
    required: [],
    execute: async () => ({ success: true, output: 'ok' }),
    ...overrides,
  };
}

function names(tools: readonly Tool[]): string[] {
  return tools.map((tool) => tool.name);
}

describe('注册期冲突检测（纯函数）', () => {
  it('无冲突时返回空数组', () => {
    const conflicts = detectToolNameConflicts([
      { name: 'read_file', owner: 'builtin' },
      { name: 'write_file', owner: 'builtin' },
      { name: 'git_merge', owner: 'mcp:git' },
    ]);
    expect(conflicts).toEqual([]);
  });

  it('完全同名 + 不同归属 ⇒ error（后到者会被 registerTool 拒收）', () => {
    const conflicts = detectToolNameConflicts([
      { name: 'search', owner: 'builtin' },
      { name: 'search', owner: 'mcp:web' },
    ]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]!.kind).toBe('exact');
    expect(conflicts[0]!.severity).toBe('error');
    expect(conflicts[0]!.names).toContain('search');
    // 确定性改名建议：非 builtin 的一侧加来源前缀
    const suggestion = conflicts[0]!.suggestions.find((s) => s.renameTo !== s.name);
    expect(suggestion?.renameTo).toBe('mcp_web__search');
  });

  it('同归属同名（MCP 重连刷新）不算冲突', () => {
    const conflicts = detectToolNameConflicts([
      { name: 'search', owner: 'mcp:web' },
      { name: 'search', owner: 'mcp:web' },
    ]);
    expect(conflicts).toEqual([]);
  });

  it('归一化同名 ⇒ warn（大小写/连字符/下划线差异）', () => {
    const conflicts = detectToolNameConflicts([
      { name: 'read_file', owner: 'builtin' },
      { name: 'readFile', owner: 'mcp:fs' },
    ]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]!.kind).toBe('normalized');
    expect(conflicts[0]!.severity).toBe('warn');
    expect(conflicts[0]!.names.sort()).toEqual(['readFile', 'read_file']);
  });

  it('归一化冲突的运行时后果：非精确写法解析不到，精确名仍可用', () => {
    const candidates = ['read_file', 'readFile'];
    // 两个精确名各自都还能用 —— 这一点必须钉住，别把病灶说大。
    expect(resolveToolName('read_file', candidates)).toBe('read_file');
    expect(resolveToolName('readFile', candidates)).toBe('readFile');
    // 但模型最常写的那些"非精确变体"全部撞歧义 ⇒ undefined（模型发它必失败）。
    expect(resolveToolName('read-file', candidates)).toBeUndefined();
    expect(resolveToolName('readfile', candidates)).toBeUndefined();
    expect(resolveToolName('Read_File', candidates)).toBeUndefined();
  });

  it('报告文本点名冲突成员与改名建议', () => {
    const report = formatToolNameConflictReport(
      detectToolNameConflicts([
        { name: 'search', owner: 'builtin' },
        { name: 'search', owner: 'mcp:web' },
        { name: 'read_file', owner: 'builtin' },
        { name: 'readFile', owner: 'mcp:fs' },
      ]),
    );
    expect(report).toContain('同名');
    expect(report).toContain('归一化同名');
    expect(report).toContain('mcp_web__search');
  });

  it('registerTools 真的把归一化冲突写进注册冲突台账', () => {
    const probe = makeTool({
      name: 'zz_probe_readFile',
      description: '归一化冲突探针',
      dangerLevel: 'read',
      registrationOwner: 'mcp:zz',
    });
    const probe2 = makeTool({
      name: 'zz_probe_read_file',
      description: '归一化冲突探针二',
      dangerLevel: 'read',
      registrationOwner: 'mcp:zz2',
    });
    registerTools([probe]);
    registerTools([probe2]);
    const ledger = getToolRegistrationConflicts();
    expect(ledger.some((line) => line.includes('归一化冲突') && line.includes('zz_probe_read_file'))).toBe(true);
  });
});

describe('可见面预算（动态收缩）', () => {
  /** 120 枚"默认常驻"的普通工具（名字不命中延迟模式表） */
  function manyTools(count: number): Tool[] {
    return Array.from({ length: count }, (_, index) =>
      makeTool({ name: `zz_bulk_${index}`, description: `批量工具 ${index}` }),
    );
  }

  it('默认预算下 120 枚工具只留 40 枚常驻，其余进目录并点名', () => {
    const tools = manyTools(120);
    const surface = buildToolSurface(tools, { revealed: new Set(), recentlyUsed: new Set(), budget: DEFAULT_TOOL_SURFACE_BUDGET });
    expect(surface.promptTools).toHaveLength(DEFAULT_TOOL_SURFACE_BUDGET);
    expect(surface.deferred).toHaveLength(120 - DEFAULT_TOOL_SURFACE_BUDGET);
    expect(surface.droppedByBudget).toHaveLength(120 - DEFAULT_TOOL_SURFACE_BUDGET);
    // 没有工具凭空消失：常驻 + 目录 = 输入总数
    expect(surface.promptTools.length + surface.deferred.length).toBe(120);
  });

  it('预算不砍基础工具：它们排在注册序前面，40 枚之内一定在', () => {
    const basics = [
      makeTool({ name: 'read_file', description: '读文件' }),
      makeTool({ name: 'write_file', description: '写文件' }),
      makeTool({ name: 'edit_file', description: '编辑文件' }),
      makeTool({ name: 'list_dir', description: '列目录' }),
      makeTool({ name: 'run_command', description: '跑命令' }),
    ];
    const tools = [...basics, ...manyTools(90)];
    const surface = buildToolSurface(tools, { revealed: new Set(), recentlyUsed: new Set(), budget: 20 });
    for (const base of basics) expect(names(surface.promptTools)).toContain(base.name);
  });

  it('危险工具永不因预算出局（即便它排在最后、预算只有 3）', () => {
    const many = manyTools(50);
    const dangerous = makeTool({
      name: 'zz_dangerous_last',
      description: '危险工具',
      dangerLevel: 'dangerous',
    });
    const surface = buildToolSurface([...many, dangerous], {
      revealed: new Set(),
      recentlyUsed: new Set(),
      budget: 3,
    });
    expect(names(surface.promptTools)).toContain('zz_dangerous_last');
    // 它也没有被重复塞进目录
    expect(names(surface.deferred)).not.toContain('zz_dangerous_last');
  });

  it('tool_search 永不因预算出局', () => {
    const surface = buildToolSurface(
      [makeTool({ name: 'tool_search', description: '检索工具' }), ...manyTools(30)],
      { revealed: new Set(), recentlyUsed: new Set(), budget: 2 },
    );
    expect(names(surface.promptTools)).toContain('tool_search');
  });

  it('被揭示的工具不占预算（揭示不能是假的）', () => {
    const tools = manyTools(50);
    const revealed = new Set(['zz_bulk_45', 'zz_bulk_46', 'zz_bulk_47']);
    const surface = buildToolSurface(tools, { revealed, recentlyUsed: new Set(), budget: 5 });
    for (const name of revealed) expect(names(surface.promptTools)).toContain(name);
    // 预算仍然只保证 5 枚普通工具（揭示的 3 枚额外）。
    const plain = surface.promptTools.filter((tool) => !revealed.has(tool.name));
    expect(plain).toHaveLength(5);
  });

  it('最近用过的工具在预算紧张时优先留下', () => {
    const tools = manyTools(50);
    // 只登记"最后 5 枚"为最近使用；它们注册序靠后，按纯注册序会被砍掉。
    for (let index = 45; index < 50; index += 1) recordToolSurfaceUsage(`zz_bulk_${index}`);
    const surface = buildToolSurface(tools, { revealed: new Set(), recentlyUsed: undefined, budget: 5 });
    for (let index = 45; index < 50; index += 1) {
      expect(names(surface.promptTools)).toContain(`zz_bulk_${index}`);
    }
  });

  it('budget = -1 关闭预算（全部常驻）', () => {
    const surface = buildToolSurface(manyTools(60), { revealed: new Set(), recentlyUsed: new Set(), budget: -1 });
    expect(surface.promptTools).toHaveLength(60);
    expect(surface.droppedByBudget).toEqual([]);
  });
});

describe('弃用生命周期', () => {
  const OLD = makeTool({
    name: 'zz_old_search',
    description: '旧的检索工具',
    deprecation: { since: '2026-12', replacement: 'zz_new_search', reason: '新工具支持结构化过滤' },
  });
  const NEW = makeTool({ name: 'zz_new_search', description: '新的检索工具' });

  it('弃用工具默认不进常驻面，但仍留在目录里', () => {
    const surface = buildToolSurface([OLD, NEW], { revealed: new Set(), recentlyUsed: new Set() });
    expect(names(surface.promptTools)).toEqual(['zz_new_search']);
    expect(names(surface.deferred)).toContain('zz_old_search');
    expect(surface.deprecatedHidden).toEqual(['zz_old_search']);
  });

  it('目录行标出替代工具', () => {
    const surface = buildToolSurface([OLD, NEW], { revealed: new Set(), recentlyUsed: new Set() });
    expect(surface.catalogueText).toContain('zz_old_search');
    expect(surface.catalogueText).toContain('已弃用');
    expect(surface.catalogueText).toContain('zz_new_search');
  });

  it('显式揭示后回到常驻面，且不会同时出现两份', () => {
    const surface = buildToolSurface([OLD, NEW], {
      revealed: new Set(['zz_old_search']),
      recentlyUsed: new Set(),
    });
    expect(names(surface.promptTools)).toContain('zz_old_search');
    expect(names(surface.deferred)).not.toContain('zz_old_search');
    expect(surface.deprecatedHidden).toEqual([]);
  });

  it('allowDeprecated 可放行而不依赖揭示', () => {
    const surface = buildToolSurface([OLD], {
      revealed: new Set(),
      recentlyUsed: new Set(),
      allowDeprecated: new Set(['zz_old_search']),
    });
    expect(names(surface.promptTools)).toContain('zz_old_search');
  });

  it('弃用提示文本含原因与替代工具', () => {
    expect(deprecationNotice(OLD)).toBe(
      '工具 zz_old_search 已弃用;原因:新工具支持结构化过滤;请改用 zz_new_search',
    );
    expect(deprecationNotice(NEW)).toBeNull();
  });

  it('renderToolSchema 在命中/常驻时也带弃用提示', () => {
    expect(renderToolSchema(OLD)).toContain('请改用 zz_new_search');
  });

  it('真有调用时，结果尾部收到迁移提示（output 原内容不丢）', async () => {
    registerTools([OLD]);
    const result = await executeToolCall(
      { name: 'zz_old_search', arguments: {} } as never,
      { workspacePath: process.cwd(), turnId: 'round42-test' },
    );
    expect(result.success).toBe(true);
    expect(result.output).toContain('ok');
    expect(result.output).toContain('[提示]');
    expect(result.output).toContain('zz_new_search');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
