// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 首次运行引导 — 检测无 ~/.ihui/settings.json 时自动跑交互式问答,
 * 生成开箱即用的配置文件,对齐 `claude` / `codex` CLI 首次启动体验。
 *
 * 触发条件:`~/.ihui/settings.json` 不存在。
 * 跳过条件:非 TTY(headless/CI)直接用默认值生成;--no-setup 跳过。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import inquirer from 'inquirer';
import chalk from 'chalk';
import { getSettingsPath, type Settings } from './settings.js';
import { writePrivateFile } from '../lib/private-file.js';
import { SUPPORTED_LOCALES } from '@ihui/types'
import { DEFAULT_POLICY_OPTIONS } from '../config/defaults.js';
import { DEFAULT_SANDBOX_PROFILE } from '../config/sandbox-profile.js';

type SettingsStat = (path: string) => fs.Stats;

function settingsPresence(p: string, stat: SettingsStat): 'missing' | 'present' {
  try {
    stat(p);
    return 'present';
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === 'ENOENT' || code === 'ENOTDIR') return 'missing';
    throw new Error(`配置读不到,不能把它当成没有再生成一份新的 (${code ?? 'unknown'})`);
  }
}

/** 检测是否需要首次引导。文件确实不存在才需要;读不到则抛错,不能当成没有。 */
export function needsFirstRunSetup(stat: SettingsStat = (p) => fs.statSync(p)): boolean {
  return settingsPresence(getSettingsPath(), stat) === 'missing';
}

/**
 * 跑首次运行引导。返回 true 表示已生成配置文件。
 *
 * - TTY:交互式问 4 个问题(API 地址 / Key / 模型 / 语言)
 * - 非 TTY:用默认值静默生成(headless 模式不阻塞 CI)
 * - 用户 Ctrl+C:进程退出
 */
export async function runFirstRunSetup(stat: SettingsStat = (p) => fs.statSync(p)): Promise<boolean> {
  const settingsPath = getSettingsPath();
  if (settingsPresence(settingsPath, stat) === 'present') return false;
  const dir = path.dirname(settingsPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  // 非 TTY(headless/CI):用默认值静默生成
  if (!process.stdin.isTTY) {
    const defaults = buildDefaultSettings();
    writePrivateFile(settingsPath, JSON.stringify(defaults, null, 2) + '\n');
    console.info(chalk.dim('已生成默认配置(非交互模式):' + settingsPath));
    return true;
  }

  console.info(chalk.cyan('\n欢迎使用 IHUI CLI!首次运行,需要配置以下信息:\n'));

  const answers = await inquirer.prompt<FirstRunAnswers>([
    {
      type: 'input',
      name: 'apiUrl',
      message: '后端 API 地址:',
      default: 'http://localhost:8803',
      filter: (input: string) => input.trim().replace(/\/+$/, ''),
    },
    {
      type: 'password',
      name: 'apiKey',
      message: 'API 密钥(可留空,稍后用 ihui settings 或环境变量配置):',
      default: '',
    },
    {
      type: 'input',
      name: 'defaultModel',
      message: '默认模型 ID(回车用 default,由后端路由决定):',
      default: 'default',
    },
    {
      type: 'select',
      name: 'locale',
      message: '界面语言:',
      choices: [...SUPPORTED_LOCALES],
      default: 'zh-CN',
    },
  ]);

  const settings = buildDefaultSettings({
    apiUrl: answers.apiUrl,
    apiKey: answers.apiKey || undefined,
    defaultModel: answers.defaultModel,
    locale: answers.locale,
  });

  writePrivateFile(settingsPath, JSON.stringify(settings, null, 2) + '\n');
  console.info(chalk.green('\n✓ 配置已生成:' + settingsPath));
  console.info(chalk.dim('  修改配置:ihui settings init --force 重新生成模板,或在 REPL 内用 /config 修改\n'));

  // P0 CLI 友好度优化(2026-07-31):完成后展示能力摘要 + 快速入门提示
  // 遵循统一工程规范
  printOnboardingSummary(settings);
  return true;
}

/** 首次配置完成后的能力摘要 + 快速入门引导 */
function printOnboardingSummary(settings: Settings): void {
  console.info(chalk.cyan('╭─ 入门指南 ' + '─'.repeat(40)));
  console.info(chalk.cyan('│'));
  console.info(`│  ${chalk.dim('当前配置:')}`);
  console.info(`│    · 模型: ${chalk.green(settings.defaultModel ?? 'default')}`);
  console.info(`│    · API:  ${chalk.green(settings.apiUrl ?? 'http://localhost:8803')}`);
  console.info(`│    · 语言: ${chalk.green(settings.locale ?? 'zh-CN')}`);
  console.info(`│    · 权限: ${chalk.green(settings.permissionMode ?? 'default')}`);
  console.info(chalk.cyan('│'));
  console.info(`│  ${chalk.dim('试试这些命令:')}`);
  console.info(`│    ${chalk.cyan('/quickstart')}     查看 5 个典型场景示例(修复 bug/重构/测试/文档/性能)`);
  console.info(`│    ${chalk.cyan('/help')}            查看全部 slash 命令`);
  console.info(`│    ${chalk.cyan('/models')}          列出所有可用模型(支持 /model #N 快捷切换)`);
  console.info(`│    ${chalk.cyan('/status')}          查看当前 REPL 综合状态`);
  console.info(`│    ${chalk.cyan('/tasks')}           管理任务清单(持久化,跨会话保留)`);
  console.info(`│    ${chalk.cyan('/config')}          在 REPL 内修改配置(无需重启)`);
  console.info(chalk.cyan('│'));
  console.info(`│  ${chalk.dim('快捷键:')}`);
  console.info(`│    ${chalk.dim('· 输入 / 后按 Tab 自动补全 slash 命令')}`);
  console.info(`│    ${chalk.dim('· 直接输入问题开始对话')}`);
  console.info(`│    ${chalk.dim('· Ctrl+C 中断当前任务 · Ctrl+D 或 /exit 退出')}`);
  console.info(chalk.cyan('╰─ 现在输入回车进入 REPL 开始使用 👇\n'));
}

interface FirstRunAnswers {
  apiUrl: string;
  apiKey: string;
  defaultModel: string;
  locale: string;
}

/** 构建默认 settings(用户输入覆盖默认值) */
function buildDefaultSettings(overrides?: Partial<FirstRunAnswers>): Settings {
  return {
    apiUrl: overrides?.apiUrl ?? 'http://localhost:8803',
    apiKey: overrides?.apiKey,
    defaultModel: overrides?.defaultModel ?? 'default',
    maxIterations: 25,
    ...DEFAULT_POLICY_OPTIONS,
    sandbox: { profile: DEFAULT_SANDBOX_PROFILE },
    sampler: {
      temperature: 0.7,
      maxTokens: 4096,
    },
    folderTrust: {
      '.env': 'forbidden',
      '.env.*': 'forbidden',
      'package.json': 'read-only',
      'package-lock.json': 'read-only',
      'pnpm-lock.yaml': 'read-only',
      'src/*': 'trusted',
      'tests/*': 'trusted',
    },
    locale: overrides?.locale ?? 'zh-CN',
    permissionMode: 'default',
  };
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
