// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Slash 命令注册表 — 元数据驱动,用于 /help 自动渲染 + 未知命令建议。
 *
 * 灵感来源:参考行业 Agent 框架的 SlashCommand 注册表设计。
 * 简化策略(做减法):只存元数据,handler 仍走 switch,避免大重写。
 * 价值:(1) /help 文本单一来源,新增命令只改注册表;
 *       (2) 未知命令给相似度建议(Levenshtein ≤ 2),降低用户记忆负担。
 */

import chalk from 'chalk';

import { t } from '../i18n/index.js';

type SlashCommandCategory = 'basic' | 'session' | 'task' | 'checkpoint' | 'file';

interface SlashCommandMeta {
  name: string;
  aliases?: string[];
  description: string;
  usage: string;
  category: SlashCommandCategory;
}

const SLASH_COMMANDS: readonly SlashCommandMeta[] = [
  { name: 'help', description: '显示帮助', usage: '/help', category: 'basic' },
  { name: 'exit', aliases: ['quit'], description: '退出', usage: '/exit', category: 'basic' },
  { name: 'clear', description: '清除对话历史', usage: '/clear', category: 'basic' },
  { name: 'model', description: '切换模型(列表选择或指定 id)', usage: '/model [id]', category: 'basic' },
  { name: 'thinking', description: t('cli.thinking.menu'), usage: t('cli.thinking.usage'), category: 'basic' },
  { name: 'models', description: '列出所有可用模型(按 provider 分组)', usage: '/models', category: 'basic' },
  { name: 'workspace', description: '显示当前工作区', usage: '/workspace', category: 'basic' },
  { name: 'tools', description: '列出可用工具', usage: '/tools', category: 'basic' },
  { name: 'init', description: '创建 AGENTS.md 模板', usage: '/init', category: 'basic' },
  { name: 'mcp', description: '列出已配置的 MCP 服务器', usage: '/mcp', category: 'basic' },
  // P0 CLI 友好度优化(2026-07-31):4 个新命令,遵循统一工程规范
  { name: 'config', description: 'REPL 内查看/修改 settings.json 配置', usage: '/config [list|get <key>|set <key> <value>|path|edit|help]', category: 'basic' },
  { name: 'tasks', description: '持久化任务列表(全局 ~/.ihui/tasks.json + 项目隔离)', usage: '/tasks [list|add <内容>|done <id>|undone <id>|remove <id>|clear|help]', category: 'basic' },
  { name: 'status', description: '综合状态面板(模型/权限/MCP/skills/memory/todo/context)', usage: '/status', category: 'basic' },
  { name: 'reload', description: t('cli.reload.menu'), usage: t('cli.reload.usage'), category: 'basic' },
  { name: 'quickstart', description: '5 个典型场景示例(修复 bug/重构/测试/文档/性能)', usage: '/quickstart [1-5|help]', category: 'basic' },
  // 保存自定义命令的屏幕入口(与 `custom-commands.ts` 的 saveCustomCommand 一对一接线)。
  // 本行含 `description:` ⇒ 在守门 70 的豁免判据内(SKIP_TOKEN_RE),新增行不加命中数。
  { name: 'custom', description: '保存自定义命令(存好即可直接 /<name> 调用)', usage: '/custom save <name> [正文…]', category: 'basic' },
  { name: 'skills', description: '列出已加载的 skills', usage: '/skills', category: 'session' },
  { name: 'skill', description: '查看 skill 内容', usage: '/skill <name>', category: 'session' },
  { name: 'memory', description: '管理跨会话记忆', usage: '/memory [on|off|show|add|clear|search]', category: 'session' },
  { name: 'todo', description: '管理任务清单(显示/清除)', usage: '/todo [clear]', category: 'session' },
  { name: 'tool', description: '回看最近工具调用完整输出(diff 着色)', usage: '/tool [倒数第N次]', category: 'session' },
  { name: 'plan', description: 'Plan Mode 控制', usage: '/plan [on|off|approve|reject|edit|show]', category: 'session' },
  // ZCode 吸收线收尾票:REPL 内第二档租约授予来源(grantor:'repl-command')。
  // 描述/用法取词 —— 本文件在守门 70(硬编码中文棘轮)射程内,新增行不得加命中数。
  { name: 'lease', description: t('cliEntry.replLeaseDesc'), usage: t('cliEntry.replLeaseUsage'), category: 'session' },
  { name: 'context', description: '显示当前会话 token 用量', usage: '/context', category: 'session' },
  { name: 'session', description: t('cli.sessionInfo.menu'), usage: t('cli.sessionInfo.usage'), category: 'session' },
  { name: 'resume', description: t('cli.resume.menu'), usage: t('cli.resume.usage'), category: 'session' },
  { name: 'compact', description: t('cli.compact.menu'), usage: t('cli.compact.usage'), category: 'session' },
  { name: 'announcements', aliases: ['announce'], description: '查看公告', usage: '/announcements [list|unread|read <id>|read-all|refresh]', category: 'session' },
  { name: 'voice', description: '语音输入(录音+转写)', usage: '/voice [秒数]', category: 'session' },
  { name: 'queue', description: '提示词排队(agent 完成后自动执行)', usage: '/queue [list|clear|rm <id>|<prompt>]', category: 'session' },
  { name: 'rewind', description: '回退 N 步(无参数弹出快照选择列表)', usage: '/rewind [N]', category: 'session' },
  { name: 'fork', description: '从指定消息位置 fork 新 session', usage: '/fork [msg-index]', category: 'session' },
  // D44 服务端会话分叉(cli 宿主;判据与文案见 src/commands/branch-ops.ts)。
  // 与 /fork 不重叠:/fork 切的是本地 session 历史,本命令走 @ihui/api-client 的 branchConversation。
  // 描述取词而非硬编码 —— 本文件在守门 70(硬编码中文棘轮)射程内,新增行不得加命中数。
  { name: 'branch', description: t('cli.branch.menu'), usage: t('cli.branch.usageShort'), category: 'session' },
  // WP3 本地会话树(与 /branch 服务端分叉、/fork 截断拷贝互不重叠;纯函数见 src/sessions/session-tree.ts)。
  { name: 'tree', description: t('cli.tree.menu'), usage: t('cli.tree.usageShort'), category: 'session' },
  { name: 'clone', description: t('cli.clone.menu'), usage: t('cli.clone.usage'), category: 'session' },
  { name: 'copy', description: t('cli.copy.menu'), usage: t('cli.copy.usage'), category: 'session' },
  { name: 'new', description: t('cli.new.menu'), usage: t('cli.new.usage'), category: 'session' },
  { name: 'name', description: t('cli.name.menu'), usage: t('cli.name.usage'), category: 'session' },
  { name: 'export', description: t('cli.export.menu'), usage: t('cli.export.usage'), category: 'session' },
  { name: 'repair', description: '自愈当前会话历史', usage: '/repair', category: 'session' },
  { name: 'bg', aliases: ['background'], description: '启动/管理后台任务', usage: '/bg <cmd> | /bg list|live <id>|out <id>|wait <id>|kill <id>', category: 'task' },
  { name: 'loop', description: '周期执行命令', usage: '/loop <intvl> <cmd> | /loop list|stop <id>|clear', category: 'task' },
  { name: 'checkpoint', aliases: ['cp'], description: '创建/列出检查点', usage: '/checkpoint [files...]', category: 'checkpoint' },
  { name: 'rollback', aliases: ['rb'], description: '回滚到检查点', usage: '/rollback <id|auto>', category: 'checkpoint' },
  { name: 'diff', description: '对比检查点与当前工作区', usage: '/diff [id]', category: 'checkpoint' },
  { name: 'read', description: '读取文件 (带行号)', usage: '/read <file>', category: 'file' },
  { name: 'ls', description: '列出目录内容', usage: '/ls [dir]', category: 'file' },
  { name: 'grep', description: '递归搜索内容', usage: '/grep <pat> [path]', category: 'file' },
  { name: 'glob', description: '匹配文件名', usage: '/glob <pattern>', category: 'file' },
  { name: 'bash', aliases: ['sh'], description: '执行 shell 命令', usage: '/bash <cmd>', category: 'file' },
];

const CATEGORY_LABELS: Record<SlashCommandCategory, string> = {
  basic: '基础',
  session: '会话',
  task: '后台任务',
  checkpoint: '检查点',
  file: '文件操作',
};

const CATEGORY_ICONS: Record<SlashCommandCategory, string> = {
  basic: '◆',
  session: '◐',
  task: '◈',
  checkpoint: '▣',
  file: '▤',
};

const CATEGORY_COLORS: Record<SlashCommandCategory, (s: string) => string> = {
  basic: chalk.cyan,
  session: chalk.magenta,
  task: chalk.yellow,
  checkpoint: chalk.green,
  file: chalk.blue,
};

const CATEGORY_ORDER: SlashCommandCategory[] = ['basic', 'session', 'task', 'checkpoint', 'file'];

/** 查找命令(支持别名) */
export function findSlashCommand(name: string): SlashCommandMeta | undefined {
  return SLASH_COMMANDS.find((c) => c.name === name || c.aliases?.includes(name));
}

/** 渲染帮助文本(分类色带 + 图标 + 别名对齐,单一来源) */
export function renderSlashHelp(): string {
  const lines: string[] = [];
  const totalCmds = SLASH_COMMANDS.length;
  lines.push(chalk.cyan(`╭─ 可用命令 (${totalCmds}) `) + chalk.dim('─'.repeat(40)));
  for (const cat of CATEGORY_ORDER) {
    const cmds = SLASH_COMMANDS.filter((c) => c.category === cat);
    if (cmds.length === 0) continue;
    const color = CATEGORY_COLORS[cat];
    const icon = CATEGORY_ICONS[cat];
    // 分类色带
    lines.push(color(`\n${icon} ${CATEGORY_LABELS[cat]} · ${cmds.length} 项`));
    lines.push(color('─'.repeat(46)));
    for (const c of cmds) {
      const aliases = c.aliases ? chalk.dim(`  /${c.aliases.join(' /')}`) : '';
      const usage = color(c.usage.padEnd(26));
      lines.push(`  ${usage} ${chalk.gray(c.description)}${aliases}`);
    }
  }
  lines.push(chalk.cyan('╰─ 输入命令开始 · Tab 自动补全 · 未知命令给相似度建议 '));
  lines.push('');
  return lines.join('\n');
}

/** 模糊查找建议(Levenshtein 距离 ≤ 2),用于未知命令提示 */
export function suggestSlashCommands(input: string, max = 3): SlashCommandMeta[] {
  const lower = input.toLowerCase();
  const scored = SLASH_COMMANDS.map((c) => {
    const candidates = [c.name, ...(c.aliases ?? [])];
    const best = Math.min(...candidates.map((s) => levenshtein(lower, s.toLowerCase())));
    return { cmd: c, score: best };
  });
  return scored
    .filter((s) => s.score <= 2)
    .sort((a, b) => a.score - b.score)
    .slice(0, max)
    .map((s) => s.cmd);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = new Array(b.length + 1);
  const curr = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length]!;
}

// === P0 CLI 友好度优化(2026-07-31):Tab 补全 completer ===

/** 获取所有 slash 命令名(含别名),用于 Tab 补全 */
export function getAllSlashNames(): string[] {
  const names: string[] = [];
  for (const c of SLASH_COMMANDS) {
    names.push('/' + c.name);
    if (c.aliases) {
      for (const a of c.aliases) names.push('/' + a);
    }
  }
  return names.sort();
}

/**
 * readline completer:Tab 自动补全 slash 命令 + 别名。
 *
 * 行为:
 *   - 输入 "/" 或 "/m" → 列出所有以 /m 开头的命令(/model /models /memory /mcp ...)
 *   - 输入 "/tasks " → 已匹配到 /tasks,不再补全(返回空,让 readline 默认行为)
 *   - 无 "/" 前缀 → 返回空(让 readline 用默认文件名补全)
 */
export function slashCompleter(line: string): { completions: string[]; hits: string[] } {
  if (!line.startsWith('/')) {
    return { completions: [], hits: [] };
  }
  const prefix = line.slice(1).toLowerCase();
  // 已输入空格,说明命令名已结束,不补全命令名
  if (prefix.includes(' ')) {
    return { completions: [], hits: [] };
  }
  const allNames = getAllSlashNames();
  const hits = allNames.filter((n) => n.toLowerCase().startsWith('/' + prefix));
  return { completions: allNames, hits };
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
