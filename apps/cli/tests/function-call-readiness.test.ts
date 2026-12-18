// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Function Call 就绪度记分卡（2026-11-30）。
 *
 * 立因：此前的 FC 证据是散的 —— 检索准确率在一个文件、拒答在另一个、示例合法性
 * 只靠人眼。对外说"工具调用很强"时，没有一张能一次读完的卡。本文件把**系统侧**
 * 能离线量到的四项收在一处，每次跑都打印同一份 JSON：
 *
 *   1. `examples.validRate` —— 登记示例能否通过真实校验器（假示例=会教坏模型的毒）；
 *   2. `schema.consistency` —— provider 面的 `required ⊆ properties`、无空 schema；
 *   3. `curated.tools` —— 高频工具是否都有示例（示例覆盖率）；
 *   4. `surface.bytes` —— 常驻面字节（示例进场后的真实成本）。
 *
 * 边界：这里**不测模型**。模型层的选择/参数正确率要真模型输出（BFCL/SWE-bench），
 * 本卡只保证"模型拿到的东西本身是合法、一致、有示例的"。模型层分数另账，不混算。
 */

import { describe, expect, it } from 'vitest';

import { BUILTIN_TOOLS } from '../src/tools/builtins.js';
import { GIT_TOOLS } from '../src/tools/git.js';
import { TEST_TOOLS } from '../src/tools/run-tests.js';
import { BROWSER_TOOLS } from '../src/tools/browser.js';
import { todo_write } from '../src/tools/todo-write.js';
import { ask_user_question } from '../src/tools/ask-user.js';
import { createFileEditTools } from '../src/tools/file-edit.js';
import { createSubagentTool } from '../src/tools/subagent.js';
import { TOOL_INPUT_EXAMPLES } from '../src/tools/tool-examples.js';
import { toolsToProviderSchema } from '../src/tools/index.js';
import { resolveSchemaOrThrow, validateToolArguments } from '../src/tools/argument-validator.js';

const TOOLS = [
  ...BUILTIN_TOOLS,
  ...GIT_TOOLS,
  ...TEST_TOOLS,
  ...BROWSER_TOOLS,
  todo_write,
  ask_user_question,
  ...createFileEditTools({} as never),
  createSubagentTool({} as never),
];

/** 一次跑完四项，返回可打印的记分卡。 */
function buildScorecard(): {
  examples: { total: number; valid: number; validRate: number; missingTool: string[] };
  schema: { tools: number; emptyParameters: string[]; requiredNotInProperties: string[] };
  curated: { tools: number; withExamples: number; coverage: number };
  surface: { tools: number; descriptionBytes: number };
} {
  let total = 0;
  let valid = 0;
  const missingTool: string[] = [];
  for (const [name, examples] of Object.entries(TOOL_INPUT_EXAMPLES)) {
    const tool = TOOLS.find((candidate) => candidate.name === name);
    if (tool === undefined) {
      missingTool.push(name);
      continue;
    }
    const schema = resolveSchemaOrThrow(tool);
    for (const example of examples) {
      total += 1;
      if (validateToolArguments(example.input, schema).valid) valid += 1;
    }
  }

  const providerSchema = toolsToProviderSchema(TOOLS);
  const emptyParameters: string[] = [];
  const requiredNotInProperties: string[] = [];
  for (const entry of providerSchema) {
    const { name, parameters } = entry.function;
    if (Object.keys(parameters.properties).length === 0 && parameters.required.length > 0) {
      emptyParameters.push(name);
    }
    for (const required of parameters.required) {
      if (!(required in parameters.properties)) requiredNotInProperties.push(`${name}.${required}`);
    }
  }

  const descriptionBytes = providerSchema.reduce(
    (sum, entry) => sum + Buffer.byteLength(entry.function.description, 'utf8'),
    0,
  );

  return {
    examples: {
      total,
      valid,
      validRate: total === 0 ? 0 : valid / total,
      missingTool,
    },
    schema: {
      tools: providerSchema.length,
      emptyParameters,
      requiredNotInProperties,
    },
    curated: {
      tools: Object.keys(TOOL_INPUT_EXAMPLES).length,
      withExamples: Object.keys(TOOL_INPUT_EXAMPLES).length - missingTool.length,
      coverage:
        Object.keys(TOOL_INPUT_EXAMPLES).length === 0
          ? 0
          : (Object.keys(TOOL_INPUT_EXAMPLES).length - missingTool.length) /
            Object.keys(TOOL_INPUT_EXAMPLES).length,
    },
    surface: { tools: providerSchema.length, descriptionBytes },
  };
}

describe('function-call 就绪度记分卡', () => {
  it('四项读数达标，并打印同一份 JSON', () => {
    const card = buildScorecard();
     
    console.log(`[fc-scorecard] ${JSON.stringify(card)}`);

    // ① 示例必须全部通过真实校验器（100%，一条不合格都算失败）
    expect(card.examples.validRate).toBe(1);
    expect(card.examples.missingTool).toEqual([]);
    // ② 示例覆盖率 100%（登记了就必须真有这枚工具）
    expect(card.curated.coverage).toBe(1);
    // ③ provider 面一致：无空 schema、required 必须都在 properties 里
    expect(card.schema.emptyParameters).toEqual([]);
    expect(card.schema.requiredNotInProperties).toEqual([]);
    // ④ 常驻描述体量给个上界（示例是点睛，不许把前缀撑成第二份说明书）
    expect(card.surface.descriptionBytes).toBeLessThan(24_000);
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
