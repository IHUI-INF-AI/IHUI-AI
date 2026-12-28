// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AskUserQuestion 工具 — Agent 向用户提问的多选/单选工具。
 *
 * 灵感来源:自研 IDE 的 AskUserQuestion + 参考行业 Agent 框架的 ask_user 工具。
 * 简化策略(做减法):
 *   - 基于 inquirer 的 list/rawlist prompt(已有依赖,不引入新库)
 *   - 支持单选/multiselect/select-or-input 三种模式
 *   - REPL 模式直接弹窗;headless 模式拒绝(无交互)并返回错误
 *
 * 调用格式:
 *   {
 *     "question": "选择部署策略?",
 *     "header": "Deploy",
 *     "multiSelect": false,
 *     "options": [
 *       { "label": "蓝绿", "description": "..." },
 *       { "label": "滚动", "description": "..." }
 *     ]
 *   }
 *   返回:{ "selected": ["蓝绿"] } 或 { "selected": ["蓝绿","滚动"], "custom": "..." }
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { randomUUID } from 'node:crypto';
import chalk from 'chalk';
import type { Tool, ToolContext, ToolResult } from './index.js';
import { runHook, surfaceHookOutcome } from '../hooks/index.js';

interface AskOption {
  label: string;
  description?: string;
}

interface AskUserArgs {
  question: string;
  header?: string;
  multiSelect?: boolean;
  options?: AskOption[];
  allowCustom?: boolean;
}

/** 检测是否在交互式终端(非 headless) */
function isInteractive(): boolean {
  return process.stdin.isTTY === true && process.stdout.isTTY === true;
}

/**
 * elicitationResult 的唯一派发口:与 elicitation 用同一个 elicitationId 配对。
 * 三档 action 与上游 elicitation 收口语义对齐(accept / decline / cancel);
 * 非成功终态喊到 stderr —— 这是"钩子坏了"的唯一可见通道。
 */
async function fireElicitationResult(params: {
  workspacePath: string;
  elicitationId: string;
  action: 'accept' | 'decline' | 'cancel';
  content?: string;
}): Promise<void> {
  const res = await runHook('elicitationResult', {
    workspacePath: params.workspacePath,
    elicitationId: params.elicitationId,
    elicitationAction: params.action,
    ...(params.content !== undefined ? { elicitationContent: params.content } : {}),
  });
  surfaceHookOutcome('elicitationResult', res);
}

// ───────────────── escalation budget (mechanism twin of upstream escalate) ─────────────────
// 上游机制(escalate: timeout kind:"none" + per-ask 上限 3 次,refused 是普通结果不是 error)
// 的机制等价落点:
//  - 等待面:本工具的 execBudget.notInterruptible 已表达"墙钟不代答"——预算框架对它连
//    定时器都不建(取消除外),等待不设超时这一半由既有结构面承担,不在此重复;
//  - 预算面:每个 ask(= 一次 dispatch_subagent 子任务,对应上游工作流的一次 ask)内最多
//    ASK_USER_ESCALATION_BUDGET 次求助;第 4 次返回**普通结果**(非 error):把"预算耗尽"
//    渲染成错误只会让模型反复撞同一堵墙,而自行判断正是预算要引导的行为。
//  - 预算窗口只在子代理 ask 域生效(上游只有工作流 actor 才有 escalate;主 loop 的提问
//    不设预算)。窗口由 dispatch_subagent 开/关,见 subagent.ts 的开窗点。
export const ASK_USER_ESCALATION_BUDGET = 3;

let budgetWindowActive = false;
let budgetUsedInWindow = 0;

/**
 * Open the per-ask budget window (called when a dispatch_subagent ask starts).
 * Already-active window is left untouched: concurrent sibling dispatches share
 * the same ask window instead of silently resetting each other's count.
 */
export function beginAskUserEscalationBudget(): void {
  if (budgetWindowActive) return;
  budgetWindowActive = true;
  budgetUsedInWindow = 0;
}

/** Close the window (called when the whole top-level ask has settled). */
export function endAskUserEscalationBudget(): void {
  budgetWindowActive = false;
}

export const ask_user_question: Tool = {
  name: 'ask_user_question',
  description: '向用户提问以获取决策(单选/多选)。参数:question(问题文本),header(简短标签,可选),multiSelect(是否多选,默认 false),options(选项数组,每项含 label + description)。REPL 模式弹 inquirer 选择;headless 模式拒绝并返回错误。适用于:在多路径方案中让用户决定、确认 destructive 操作的细节、获取缺失的配置参数。',
  dangerLevel: 'read',
  contract: {
    shape: { visibleToProvider: true, input: { type: 'object' } },
    permission: {
      permissionKey: 'user.ask',
      reason: '只向用户取输入(单选/多选),本端无副作用,无需批准',
      riskLevel: 'read',
      effectScope: 'ask-user',
      requiresApproval: false,
    },
    resultBudget: {
      inlineLimitBytes: 16 * 1024,
      providerVisibleLimitBytes: 8 * 1024,
      policy: 'truncate',
      preview: { bytes: 2048, lines: 40, from: 'head' },
    },
  },
  /**
   * 结构性声明(不是豁免账):本工具的全部工作就是**等人回答**,墙钟打断它等于
   * "用户还没想完,系统替他选了失败"。headless 分支在进 prompt 之前就已返回,不占用这一档。
   *
   * 用 `notInterruptible` 而不是 `*-exempt:` 注释,是刻意的两件事:
   * ① 守门 108 管的是"带到期日的豁免账",而这一条是**结构性定性**(位置性质不随时间改变),
   *    给它挂到期日只会逼人删标记、删了又被预算门判红(两道门互咬);
   * ② 理由写在数据里而不是注释里 —— 注释能被下一次编辑顺手带走,字段不能,且缺 reason 直接不合法。
   */
  execBudget: {
    notInterruptible: true,
    reason: 'Waits for a human answer at the inquirer prompt; a wall-clock abort would answer on their behalf.',
  },
  parameters: {
    question: { type: 'string', description: '问题文本' },
    header: { type: 'string', description: '简短标签(最多 12 字符,如 "Auth method")' },
    multiSelect: { type: 'boolean', description: '是否多选(默认 false 单选)' },
    options: {
      type: 'array',
      description: '选项数组(2-4 项);不给则只让用户自由输入一段文字',
      items: {
        type: 'object',
        description: '单个选项',
        properties: {
          label: { type: 'string', description: '选项文本(1-5 字)' },
          description: { type: 'string', description: '说明(可选,描述含义或权衡)' },
        },
        required: ['label'],
      },
    },
    allowCustom: {
      type: 'boolean',
      description: '为 true 时单选附“(Other)自定义输入”入口(默认 true)',
    },
  },
  // timeout_s 刻意不接：inquirer 的 prompt 无法中途干净取消，Promise.race 超时会把
  // 残留的输入框留在 TUI 里、吞掉用户下一次按键。服务端那侧是 HTTP 请求超时，
  // 语义不同（见 scripts/tool-surface-diff.mjs 的 executionModelOnly 白名单）。
  required: ['question'],
  async execute(args: Record<string, unknown>, ctx: ToolContext): Promise<ToolResult> {
    const opts = args as unknown as AskUserArgs;
    if (!opts.question || typeof opts.question !== 'string') {
      return { success: false, output: '', error: 'question 参数必须为非空字符串' };
    }
    // options 从"必填"放开为"可选"：服务端 schema 本来就允许只问一句、让用户自由回答
    // （2026-12-06 双栈对齐）。给了就必须是 2-4 项，不给就走自由输入分支。
    const rawOptions = (opts as { options?: AskOption[] }).options;
    if (rawOptions !== undefined) {
      if (!Array.isArray(rawOptions) || rawOptions.length < 2 || rawOptions.length > 4) {
        return { success: false, output: '', error: 'options 给了就必须是 2-4 项数组' };
      }
      for (let i = 0; i < rawOptions.length; i++) {
        const o = rawOptions[i]!;
        if (!o || typeof o.label !== 'string' || o.label.length === 0) {
          return { success: false, output: '', error: `options[${i}].label 必须为非空字符串` };
        }
      }
    }
    opts.options = rawOptions ?? [];
    if (!isInteractive()) {
      return {
        success: false,
        output: '',
        error: 'headless 模式不支持 ask_user_question(无交互终端)。请改用默认值或在 REPL 模式运行,或通过 --allow-dangerous 跳过询问。',
        errorType: 'not_interactive',
      };
    }
    // Per-ask escalation budget: the 4th ask within an open window is REFUSED as
    // a plain result (not an error) — same shape as upstream escalate refused.
    // Headless branch above returned before this, so it never consumes budget.
    if (budgetWindowActive) {
      budgetUsedInWindow++;
      if (budgetUsedInWindow > ASK_USER_ESCALATION_BUDGET) {
        return {
          success: true,
          output:
            `Escalation budget for this ask is spent (${ASK_USER_ESCALATION_BUDGET}/${ASK_USER_ESCALATION_BUDGET}). ` +
            'No answer is coming; proceed on your own best judgement and state the assumption you are proceeding on.',
        };
      }
    }
    // elicitation 的真实事件源:校验 / 预算都通过、真正把问题弹给人**之前**派发一次,
    // elicitationId 与随后的 elicitationResult 成对配对。headless 与预算耗尽两档已经
    // 在此之前返回 —— 没弹窗就不存在一次征询,不许报成事件。
    const elicitationId = randomUUID();
    const elicitRes = await runHook('elicitation', {
      workspacePath: ctx.workspacePath,
      elicitationId,
      elicitationMessage: opts.question,
    });
    surfaceHookOutcome('elicitation', elicitRes);
    // 动态导入 inquirer(避免 headless 模式启动时也加载)
    const inquirer = (await import('inquirer')).default;
    const headerPrefix = opts.header ? chalk.cyan(`[${opts.header}] `) : '';
    const multiSelect = opts.multiSelect === true;
    const options = opts.options ?? [];
    // 无选项 = 只问一句让人自由回答（对齐服务端“options 可省略”的契约）。
    if (options.length === 0) {
      const answers = await inquirer.prompt([
        {
          type: 'input',
          name: 'value',
          message: `${headerPrefix}${opts.question}`,
          validate: (v: string) => (v.trim().length > 0 ? true : '不能为空'),
        },
      ]);
      const value = (answers.value as string).trim();
      await fireElicitationResult({
        workspacePath: ctx.workspacePath,
        elicitationId,
        action: 'accept',
        content: JSON.stringify({ custom: value }),
      });
      return {
        success: true,
        output: `用户回答: ${value}\n继续基于该回答执行。`,
      };
    }
    const choices = options.map((o) => {
      const desc = o.description ? chalk.dim(` — ${o.description}`) : '';
      return { name: `${o.label}${desc}`, value: o.label, short: o.label };
    });
    try {
      if (multiSelect) {
        const answers = await inquirer.prompt([
          {
            type: 'checkbox',
            name: 'selected',
            message: `${headerPrefix}${opts.question}`,
            choices,
            validate: (val: unknown) => Array.isArray(val) && val.length > 0 ? true : '至少选择一项',
          },
        ]);
        const selected = answers.selected as string[];
        await fireElicitationResult({
          workspacePath: ctx.workspacePath,
          elicitationId,
          action: 'accept',
          content: JSON.stringify({ selected }),
        });
        return {
          success: true,
          output: `用户选择(多选): ${selected.join(', ')}\n继续基于这些选择执行。`,
        };
      }
      // 单选 + "Other(自定义输入)" 选项(对齐 AI 工作台 AskUserQuestion 行为);
      // allowCustom=false 时不给这个入口，选项即全部可选答案。
      const allowCustom = opts.allowCustom !== false;
      const otherChoice = { name: chalk.dim('Other(自定义输入)'), value: '__OTHER__', short: 'Other' };
      const answers = await inquirer.prompt([
        {
          type: 'select',
          name: 'selected',
          message: `${headerPrefix}${opts.question}`,
          choices: allowCustom ? [...choices, otherChoice] : choices,
        },
      ]);
      if (answers.selected === '__OTHER__') {
        const custom = await inquirer.prompt([
          {
            type: 'input',
            name: 'value',
            message: '输入自定义答案:',
            validate: (v: string) => v.trim().length > 0 ? true : '不能为空',
          },
        ]);
        await fireElicitationResult({
          workspacePath: ctx.workspacePath,
          elicitationId,
          action: 'accept',
          content: JSON.stringify({ selected: '__OTHER__', custom: custom.value as string }),
        });
        return {
          success: true,
          output: `用户自定义输入: ${custom.value as string}\n继续基于该输入执行。`,
        };
      }
      await fireElicitationResult({
        workspacePath: ctx.workspacePath,
        elicitationId,
        action: 'accept',
        content: JSON.stringify({ selected: answers.selected as string }),
      });
      return {
        success: true,
        output: `用户选择: ${answers.selected as string}\n继续基于该选择执行。`,
      };
    } catch (error) {
      // 用户在 prompt 里取消(Ctrl+C / prompt 被拆):先落 cancel 收口,再把**原始错误**
      // 原样抛给调用链 —— hook 侧的异常由 runHook/surfaceHookOutcome 自身兜住,绝不覆盖它。
      await fireElicitationResult({
        workspacePath: ctx.workspacePath,
        elicitationId,
        action: 'cancel',
        content: errorMessage(error),
      });
      throw error;
    }
  },
};
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
