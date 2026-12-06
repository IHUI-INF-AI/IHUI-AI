// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 诊断工具 — 让 Agent 获取 TypeScript 类型错误和 ESLint 诊断。
 *
 * 灵感来源:参考行业 Agent 框架的 LSP diagnostic 查询 + cargo clippy 集成设计。
 * 做减法:直接 spawnSync 调项目自带的 tsc/eslint,解析输出,零依赖。
 */

import { spawnSync } from 'node:child_process';
import * as path from 'node:path';
import type { Tool, ToolResult } from './index.js';
import { runPreToolCall, runPostToolCall } from '../hooks/index.js';
import { tryParseJson, isRecord, isJsonArray } from '../util/json.js';

export interface Diagnostic {
  file: string;
  line: number;
  column: number;
  severity: 'error' | 'warning';
  message: string;
  ruleId?: string;
}

/** 导出供 auto-review 复用 —— 诊断调用只此一份,另写必然漂移。 */
export function runTsc(cwd: string): Diagnostic[] {
  const result = spawnSync('npx', ['tsc', '--noEmit', '--pretty', 'false'], {
    cwd,
    encoding: 'utf-8',
    timeout: 60_000,
    maxBuffer: 10 * 1024 * 1024,
    windowsHide: true,
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const stdout = (result.stdout as string) ?? '';
  const diags: Diagnostic[] = [];
  const re = /^(.+?)\((\d+),(\d+)\): (error|warning) (TS\d+): (.+)$/;
  for (const line of stdout.split('\n')) {
    const m = re.exec(line.trim());
    if (m) {
      diags.push({
        file: path.relative(cwd, m[1]!),
        line: Number(m[2]!),
        column: Number(m[3]!),
        severity: m[4] as 'error' | 'warning',
        ruleId: m[5]!,
        message: m[6]!,
      });
    }
  }
  return diags;
}

export function runEslint(cwd: string, targetPath?: string): Diagnostic[] {
  const args = ['eslint', '--format', 'json', targetPath || '.'];
  const result = spawnSync('npx', args, {
    cwd,
    encoding: 'utf-8',
    timeout: 60_000,
    maxBuffer: 10 * 1024 * 1024,
    windowsHide: true,
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const stdout = (result.stdout as string) ?? '';
  try {
    const data = tryParseJson(stdout);
    if (!isJsonArray(data)) return [];
    const diags: Diagnostic[] = [];
    for (const file of data) {
      if (!isRecord(file)) continue;
      for (const m of isJsonArray(file.messages) ? file.messages : []) {
        if (!isRecord(m)) continue;
        diags.push({
          file: path.relative(cwd, typeof file.filePath === 'string' ? file.filePath : String(file.filePath ?? '')),
          line: typeof m.line === 'number' ? m.line : 0,
          column: typeof m.column === 'number' ? m.column : 0,
          severity: m.severity === 2 ? 'error' : 'warning',
          message: typeof m.message === 'string' ? m.message : '',
          ruleId: typeof m.ruleId === 'string' ? m.ruleId : undefined,
        });
      }
    }
    return diags;
  } catch {
    return [];
  }
}

export const get_diagnostics: Tool = {
  name: 'get_diagnostics',
  description: '获取 TypeScript 类型错误和 ESLint 诊断。参数:path/file(限定路径,可选,file 是服务端同义名),linter(tsc|eslint|auto,默认 auto 两个都跑),severity(error|warning|all,默认 all),limit(最多返回条数,默认 50),workspacePath(诊断根目录,默认当前工作区)。',
  dangerLevel: 'read',
  contract: {
    shape: { visibleToProvider: true, input: { type: 'object' } },
    permission: {
      permissionKey: 'diag.get',
      reason: '只读获取 TypeScript/ESLint 诊断,不修改文件,无需批准',
      riskLevel: 'read',
      effectScope: 'workspace',
      requiresApproval: false,
    },
    resultBudget: {
      inlineLimitBytes: 16 * 1024,
      providerVisibleLimitBytes: 8 * 1024,
      policy: 'truncate',
      preview: { bytes: 2048, lines: 40, from: 'head' },
    },
  },
  parameters: {
    path: { type: 'string', description: '限定检查路径(可选,仅 eslint 生效)' },
    file: { type: 'string', description: '同 path,服务端叫 file;两者给一个即可' },
    linter: { type: 'string', description: 'tsc | eslint | auto(默认 auto)' },
    severity: {
      type: 'string',
      enum: ['error', 'warning', 'all'],
      description: '只返回该级别(默认 all)',
    },
    limit: { type: 'number', description: '最多返回条数(默认 50,上限 500)' },
    workspacePath: { type: 'string', description: '诊断根目录(可选,默认当前工作区)' },
  },
  required: [],
  async execute(args, ctx): Promise<ToolResult> {
    const targetPath = (args.path as string | undefined) ?? (args.file as string | undefined);
    const linter = (args.linter as string) || 'auto';
    const severity = (args.severity as string) || 'all';
    const limit =
      typeof args.limit === 'number' && args.limit > 0 ? Math.min(args.limit, 500) : 50;
    // 诊断根：给了 workspacePath 就用它（必须是存在的目录），否则用当前工作区。
    const root =
      typeof args.workspacePath === 'string' && args.workspacePath.trim()
        ? path.resolve(ctx.workspacePath, args.workspacePath)
        : ctx.workspacePath;
    const preResult = await runPreToolCall('get_diagnostics', { linter, path: targetPath }, ctx.signal);
    if (!preResult.proceed) return { success: false, output: '', error: preResult.reason };

    const diags: Diagnostic[] = [];
    if (linter === 'tsc' || linter === 'auto') diags.push(...runTsc(root));
    if (linter === 'eslint' || linter === 'auto') diags.push(...runEslint(root, targetPath));

    await runPostToolCall('get_diagnostics', { count: diags.length }, ctx.signal);

    const errors = diags.filter((d) => d.severity === 'error');
    const warnings = diags.filter((d) => d.severity === 'warning');
    const kept = severity === 'all' ? diags : diags.filter((d) => d.severity === severity);

    if (kept.length === 0) {
      return {
        success: true,
        output: `无诊断(总计 ${errors.length} 错误, ${warnings.length} 警告;当前筛选 ${severity})`,
      };
    }

    const lines: string[] = [`总计: ${errors.length} 错误, ${warnings.length} 警告`];
    for (const d of kept.slice(0, limit)) {
      const icon = d.severity === 'error' ? '✗' : '⚠';
      const rule = d.ruleId ? ` [${d.ruleId}]` : '';
      lines.push(`  ${icon} ${d.file}:${d.line}:${d.column}${rule} ${d.message}`);
    }
    if (kept.length > limit) lines.push(`  ...(还有 ${kept.length - limit} 条)`);
    return {
      success: errors.length === 0,
      output: lines.join('\n'),
      error: errors.length > 0 ? `${errors.length} 个错误` : undefined,
    };
  },
};

export const DIAGNOSTIC_TOOLS: Tool[] = [get_diagnostics];
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
