// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Tool 调用入参校验器(P48-1)。
 *
 * 简化策略(做减法):
 *   - 零新依赖(无 zod / ajv 等 npm 包,纯 TypeScript 类型守卫)
 *   - 不做完整 JSON Schema 草案支持,只覆盖 IHUI 内置 5 种 type + enum + required
 *   - 校验失败返回详细 ValidationError[],便于 LLM 一次性修正
 *   - 校验通过时返回 coerced 参数(number 字符串自动转 number 等)
 *
 * 设计原则:
 *   - 纯函数:判定本体不抛异常,所有错误以 ValidationError 形式返回
 *     (唯一例外是 schema 解析出口 `resolveSchemaOrThrow`,G-712:schema 推不出必须硬失败,
 *      不得返回一张空表冒充"已经校验过")
 *   - 容错优先:coercion 优先(LLM 经常 number 传成 string,自动转)
 *   - 早失败:required 缺失/类型不匹配 → valid=false,不让坏参数穿透到工具执行
 *
 * 使用场景:
 *   - parseToolCalls 后做 args 校验(LLM 输出坏 JSON 修复后,再校验参数)
 *   - executeToolCall 早期 fail-fast(避免在工具内部才发现参数错)
 *   - 错误反馈:formatValidationErrors() 生成 LLM 可读的提示文本
 */

import type { Tool, ToolParameter, ToolSchema } from './index.js';
import { guidanceFor } from './arg-error-guidance.js';
import { appendArgRejectionLedger } from './argument-validation-report.js';

// ==================== 类型定义 ====================

/** 校验错误。 */
export interface ValidationError {
  /** 字段路径(支持嵌套如 'config.timeout') */
  field: string;
  /** 错误原因分类 */
  reason:
    | 'missing_required'
    | 'type_mismatch'
    | 'enum_mismatch'
    | 'unknown_field'
    | 'array_item_type_mismatch'
    | 'object_missing_required'
    /** P1-3(2026-11-27):字符串 pattern 不符(含声明方写了非法正则 —— 不静默跳过) */
    | 'pattern_mismatch'
    /** P1-3:minLength / maxLength 越界 */
    | 'length_mismatch'
    /** P1-3:number 的 minimum / maximum 越界(闭区间) */
    | 'range_mismatch'
    /** 第二十二轮:参数组一条都没满足(声明在 `Tool.argGroups`,只走本地校验器,不投影) */
    | 'missing_group';
  /** 期望类型/值的描述 */
  expected: string;
  /** 实际收到的值描述(类型/字面值) */
  actual: string;
}

/** 校验结果。 */
export interface ValidationResult {
  /** 是否全部通过 */
  valid: boolean;
  /** 校验后的参数(已做 coercion,如 '42' → 42) */
  coerced: Record<string, unknown>;
  /** 错误列表(valid=true 时为空) */
  errors: ValidationError[];
  /** Coercion 应用情况(给埋点用):key 列表 */
  coercedFields: string[];
}

// ==================== schema 缺席 ⇒ 硬失败(G-712)====================

/**
 * 票面指定的错误码。三个消费点(影子计数 / enforce 决策 / 离线回放)都按这枚码认账,
 * 所以它是导出的常量而不是散落的字面量 —— 文案会被改写,码不会。
 */
export const SCHEMA_MISSING_CODE = 'SchemaMissing' as const;

/** 为什么推不出(三态各有不同处置,所以逐条点名,不给一句"schema 有问题")。 */
export type SchemaMissingReason =
  /** 传进来的根本不是 Tool 对象 —— 连"这是哪个工具的参数"都答不出 */
  | 'tool-not-an-object'
  /** `parameters` 整块缺席:描述面根本没写 */
  | 'parameters-not-declared'
  /** `parameters` 在场但不是属性表(null / 数组 / 字符串 / 函数……) */
  | 'parameters-not-a-property-table';

/**
 * schema 缺席时抛的错误。
 *
 * 立因(G-712):把 `Tool` 的扁平描述拼成 `ToolSchema` 的那两处
 * (`argument-validation-telemetry.ts` 的 `buildShadowSchema` 与
 * `argument-validation-replay.ts` 的旧 `toSchema`)此前对"参数面取不到"的处理是
 * **兜一张空表** —— `properties: {}` + `required: []` ⇒ 任何入参都判"通过",于是
 * 影子计数落进 `shadowRuns/invalidRuns` 的通过侧、enforce 落进 `passedPlain`、
 * 离线回放落进 `totals.valid`。三处读报表的人都会以为"这个工具的参数被验过了",
 * 而实际上校验整块消失了 —— 与上游那句"查不到就当 untyped 的兜底会把 typed 静默降级"同形。
 *
 * 为什么它不改今天的执行行为:
 *   ① 显式设 IHUI_TOOL_ARG_VALIDATION=off 时一次都不调用校验器(mode === 'off' 处就 return,
 *      telemetry:181);但**今天的默认档是 shadow**(DEFAULT_TOOL_ARG_VALIDATION_MODE,telemetry:56)——
 *      它确实进消费点,只是只累加计数、返回值与不接这段代码时逐字相同,所以「不改今天的执行行为」仍成立;
 *   ② shadow / enforce / 回放都把这枚错误落进**独立的未判定档**,既不计通过也不计违规;
 *   ③ enforce 沿用**既有**的 `status:'undetermined'` fail-open 语义,executor 那一条
 *      分支(只有 `reject` 才拒)一字未动 ⇒ 同一条调用的返回值、`call.arguments` 的引用
 *      与改前逐字相同(由 `tests/g-712-schema-missing.test.ts` 的 off/enforce 对照钉住)。
 */
export class SchemaResolutionError extends Error {
  readonly code: typeof SCHEMA_MISSING_CODE = SCHEMA_MISSING_CODE;
  /** 缺席发生在哪个工具身上(只带名字,不带任何入参值) */
  readonly tool: string;
  readonly reason: SchemaMissingReason;

  constructor(tool: string, reason: SchemaMissingReason) {
    // 输出面一律 ASCII:这枚 message 会进日志与影子台账,中文串会让守门 70 把本文件判成新增硬编码中文。
    super(`SchemaMissing: tool "${tool}" has no resolvable parameters declaration (reason=${reason})`);
    this.name = 'SchemaResolutionError';
    this.tool = tool;
    this.reason = reason;
  }
}

/**
 * 认这枚错误**按码**判,`instanceof` 只是快路径。
 * 为什么不能只靠 instanceof:跨模块热重载 / 台账 JSON 回读时构造身份会失效,而
 * "认不出就当别的异常"的表现为这条未判定档静默归零 —— 正是本票要消灭的那个形态。
 */
export function isSchemaMissingError(err: unknown): err is SchemaResolutionError {
  if (err instanceof SchemaResolutionError) return true;
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: unknown }).code === SCHEMA_MISSING_CODE
  );
}

/**
 * `Tool` ⇒ `ToolSchema` 的**唯一**解析出口:解析不到即抛 `SchemaMissing`,绝不返回空表冒充已校验。
 *
 * 判"缺席"的口径(刻意窄,宁漏不误判 —— 假阳会指使人去修没坏的描述):
 *   红:`parameters` 整块没写,或写的根本不是属性表 ⇒ 类型/枚举/嵌套约束这一族**全部**无从判定;
 *   不红:`parameters: {}`(空表)。今天有 8 个内建工具**如实**声明零参数
 *         (`browser_close` / `list_background_tasks` / `memory_dream` / `git_stash_list` 等),
 *         静态上无法把"这工具确实不收参数"和"参数面丢了"分开 —— 把它判成缺席就是一台会喊错的尺子。
 *         这一格因此**留作已知盲区并在报告里点名**,不得读成"已确认没有"。
 *   不红:`required` 不是数组。属性表(类型/枚举/嵌套)仍然是真的,校验仍有意义;
 *         而"必填这一维判不了"早有具名档 `undeterminedRequired`(`argument-validation-report.ts`
 *         用它剔证)。把它并进缺席会让那一档静默归零 —— 那是移动别人的读数,不是补判据。
 *
 * 另注:描述面本身是"一取就抛的 getter"(坏对象/恶意插件)时,异常**原样上抛**,由消费点
 * 落进既有的 `validatorThrew` 档。"有毒"与"缺席"是两件事,处置动作也不同,不得在这里合并。
 */
export function resolveSchemaOrThrow(tool: Tool): ToolSchema {
  if (tool === null || tool === undefined || typeof tool !== 'object') {
    throw new SchemaResolutionError('(not-a-tool)', 'tool-not-an-object');
  }
  const name = typeof tool.name === 'string' && tool.name !== '' ? tool.name : '(unnamed)';
  // 这一行读取本身可能抛(见上方 getter 注):不 try 它,让它原样冒到消费点去。
  const rawParams: unknown = tool.parameters;
  if (rawParams === undefined) {
    throw new SchemaResolutionError(name, 'parameters-not-declared');
  }
  if (rawParams === null || typeof rawParams !== 'object' || Array.isArray(rawParams)) {
    throw new SchemaResolutionError(name, 'parameters-not-a-property-table');
  }
  const required = Array.isArray(tool.required) ? tool.required : [];
  return {
    name,
    description: typeof tool.description === 'string' ? tool.description : '',
    parameters: {
      type: 'object',
      properties: rawParams as Record<string, ToolParameter>,
      required,
    },
    // 第二十二轮:组约束原样带过来(只给 runValidation 用,不进任何 provider 投影)
    ...(tool.argGroups ? { argGroups: tool.argGroups } : {}),
  };
}

// ==================== 主入口 ====================

/**
 * 内容级相等判定(仅用于"重建过的值是否真的变了")。
 *
 * 用 JSON 序列化比对而不是手写深比较:校验器面对的输入来自模型输出的 JSON,
 * 本就无函数 / 无循环;而比较失败(意外形态)一律返回 false,
 * 让调用方按"确实发生了转换"处理 —— 宁可多记一条,也不要把真转换漏成没转。
 */
function sameContent(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

/**
 * 校验 tool call 入参。
 *
 * @param args LLM 输出的原始入参(可能含有 string 数字 / null 等)
 * @param schema 工具定义的参数 schema
 * @returns 校验结果(valid + coerced + errors)
 */
export function validateToolArguments(
  args: unknown,
  schema: ToolSchema,
): ValidationResult {
  const result = runValidation(args, schema);
  // 台账出口(G-240 第②步的数据源):env `IHUI_TOOL_ARG_VALIDATION_LEDGER` 未设或显式关词
  // (`0|off|false|no`)⇒ **一次都不写盘**;开关词 `1|on|true|yes|default` 即开账、落默认台账
  // (三态解析唯一实现 = report 侧 `interpretLedgerEnv`,本处不复算)。
  // 内部吞掉所有 IO 失败 ⇒ 判定结果与引入前逐字相同。影子档默认关,所以这条在默认配置下不执行。
  appendArgRejectionLedger(schema, args, result);
  return result;
}

/**
 * 判定本体的**唯一**实现。为什么不是 `validateToolArguments` 本身:
 * 守门 115 的镜像测试钉"定义文件不贡献 `validateToolArguments(` 调用行"(防头注解释文字骗绿),
 * 而 `normalizeToolArguments` 与公开入口同住在定义文件里、必须复用同一判据 —— 拆出私有核,
 * 两个公开出口(`validateToolArguments` / `normalizeToolArguments`)都投影到它,判据仍只有一份。
 */
function runValidation(
  args: unknown,
  schema: ToolSchema,
): ValidationResult {
  const errors: ValidationError[] = [];
  const coerced: Record<string, unknown> = {};
  const coercedFields: string[] = [];

  // args 必须为对象
  if (args === null || args === undefined) {
    return {
      valid: false,
      coerced: {},
      errors: [
        {
          field: '(root)',
          reason: 'type_mismatch',
          expected: 'object',
          actual: String(args),
        },
      ],
      coercedFields: [],
    };
  }
  if (typeof args !== 'object' || Array.isArray(args)) {
    return {
      valid: false,
      coerced: {},
      errors: [
        {
          field: '(root)',
          reason: 'type_mismatch',
          expected: 'object',
          actual: Array.isArray(args) ? 'array' : typeof args,
        },
      ],
      coercedFields: [],
    };
  }

  const argObj = args as Record<string, unknown>;

  // 1. 检查 required 字段缺失
  //    ToolSchema 的 required 嵌套在 parameters 内(schema.parameters.required)
  for (const req of schema.parameters.required) {
    if (!(req in argObj) || argObj[req] === undefined) {
      errors.push({
        field: req,
        reason: 'missing_required',
        expected: schema.parameters.properties[req]?.type ?? 'any',
        actual: 'undefined',
      });
    }
  }

  // 2. 校验每个声明的字段
  //    ToolSchema 的 properties 嵌套在 parameters 内(schema.parameters.properties)
  for (const [key, paramSchema] of Object.entries(schema.parameters.properties)) {
    if (!(key in argObj)) continue; // 缺失已在上一步报告
    const value = argObj[key];
    if (value === undefined) continue; // 显式 undefined 等同缺失
    // 与 checkObject 同一条规则:非 required 的顶层属性传 null 等同缺席(见 checkObject 注释)
    if (value === null && !schema.parameters.required.includes(key)) continue;
    const coercedValue = coerceAndCheck(key, value, paramSchema, errors);
    coerced[key] = coercedValue;
    // 判"是否发生转换"不能只看引用:checkArray 只要带 items 约束就**必然**返回新数组
    // (它逐项重建;实测 checkObject 在无改动时原样返回同一引用,所以这一型只有数组)。
    // 于是每个带 items 的 array 字段每次调用都被记成一次 coercion,而内容逐字没变。
    // 这个假阳性会同时灌满两处读数:影子遥测的 coercedRuns(它是第③步 enforce
    // 爆炸半径的预估依据)与离线偏差台账。改判内容:内容相同 ⇒ 没转换;
    // 比较本身失败(意外形态)⇒ 按"转换了"算,宁可多记一条也不漏。
    if (coercedValue !== value && !sameContent(coercedValue, value)) coercedFields.push(key);
  }

  // 3. 未知字段 —— 默认档忽略,严格档(G-937978 机制对齐)收集进同一次 errors:
  //    工具调用面"多打一个字段就整个调用失败"会把正当调用打成事故,这是本文件落地的
  //    原始设计决定,默认档不翻。但 schema 可以自我声明为闭集
  //    (`schema.parameters.additionalProperties === false`,即上游 saved-workflows 的
  //    "声明了哪些参数就收哪些"那一格),此时未声明字段**一律违规**,并且与缺失/类型
  //    错误**收集齐再一次返回** —— 模型拿到「缺了 b,还多了 zz」能一次改对,拿到
  //    「缺了 b」只会改一次再撞一次(收集式,绝不遇首错即停)。
  //    嵌套层同律由 checkObject 递归执行(b76-14 G-998176):闭集声明**递归到每一层**,
  //    本格只管顶层 parameters(第 0 层)。
  if (schema.parameters.additionalProperties === false) {
    for (const key of Object.keys(argObj)) {
      if (key in schema.parameters.properties) continue;
      errors.push({
        field: key,
        reason: 'unknown_field',
        expected: '(not declared)',
        // actual 只装形态类别(describeType),不装原值 —— 与台账的隐私口径同一条线
        actual: describeType(argObj[key]),
      });
    }
  }

  // 4. 参数组(第二十二轮):"多字段之间怎么取舍"这条约束,类型面表达不了。
  //    与第 1 步(required)分工明确:required 管"某个字段必须有",这里管"几组里必须凑齐一组"。
  //    不进 schema、不进投影面 —— 加进 schema 会撞 A13 逐字节等价(第十九轮实测判红)。
  //    空串算"在场":`replace: ""` 是合法的删除动作,不能因看着像没填而被判漏组;
  //    `null` 算缺席,与第 2 步"可选字段传 null 等同缺席"同一条规则。
  if (schema.argGroups && schema.argGroups.length > 0) {
    const present = (key: string): boolean =>
      key in argObj && argObj[key] !== undefined && argObj[key] !== null;
    const satisfied = schema.argGroups.some((group) =>
      group.anyOf.some((keys) => keys.every((key) => present(key))),
    );
    if (!satisfied) {
      errors.push({
        field: '(args)',
        reason: 'missing_group',
        // 多组时把各自的提示拼起来:模型一次就能看清"要凑哪几组里的哪一组"
        expected: schema.argGroups.map((group) => group.hint).join(' / '),
        // 只写"一个组都没凑齐"这个结论,不重复列缺哪几个字段 —— 那由 hint 表达
        actual: 'none-of-groups-satisfied',
      });
    }
  }

  return {
    valid: errors.length === 0,
    coerced,
    errors,
    coercedFields,
  };
}

// ==================== Coercion + 类型校验 ====================

/**
 * 对单个字段做 coercion + 类型校验。
 * 失败时把错误 push 到 errors[],返回最终 coerced 值。
 */
function coerceAndCheck(
  field: string,
  value: unknown,
  param: ToolParameter,
  errors: ValidationError[],
): unknown {
  switch (param.type) {
    case 'string':
      return checkString(field, value, param, errors);
    case 'number':
      return checkNumber(field, value, param, errors);
    case 'boolean':
      return checkBoolean(field, value, param, errors);
    case 'array':
      return checkArray(field, value, param, errors);
    case 'object':
      return checkObject(field, value, param, errors);
    default:
      // 未知类型:原样返回(不抛错)
      return value;
  }
}

function checkString(
  field: string,
  value: unknown,
  param: ToolParameter,
  errors: ValidationError[],
): string {
  let text: string;
  if (typeof value === 'string') {
    text = value;
  } else if (typeof value === 'number' && Number.isFinite(value)) {
    text = String(value);
  } else if (typeof value === 'boolean') {
    text = String(value);
  } else {
    errors.push({
      field,
      reason: 'type_mismatch',
      expected: 'string',
      actual: describeType(value),
    });
    return value as string; // 保留原值,即便无效
  }
  text = checkEnum(field, text, param, errors);
  // P1-3(2026-11-27):声明了才校验。**非法正则不放过** —— 写成坏 pattern 的声明方
  // 拿不到"静默跳过",该字段一律 pattern_mismatch(与 effectScope 认不出即不可信同一条禁令)。
  if (param.pattern !== undefined && param.pattern !== '') {
    let re: RegExp | null = null;
    try {
      re = new RegExp(param.pattern);
    } catch {
      re = null;
    }
    if (re === null || !re.test(text)) {
      errors.push({
        field,
        reason: 'pattern_mismatch',
        expected: `pattern(${param.pattern})`,
        actual: text.length > 80 ? `${text.slice(0, 80)}…` : text,
      });
    }
  }
  if (param.minLength !== undefined && text.length < param.minLength) {
    errors.push({
      field,
      reason: 'length_mismatch',
      expected: `minLength(${param.minLength})`,
      actual: `length(${text.length})`,
    });
  }
  if (param.maxLength !== undefined && text.length > param.maxLength) {
    errors.push({
      field,
      reason: 'length_mismatch',
      expected: `maxLength(${param.maxLength})`,
      actual: `length(${text.length})`,
    });
  }
  return text;
}

function checkNumber(
  field: string,
  value: unknown,
  param: ToolParameter,
  errors: ValidationError[],
): number {
  let n: number;
  if (typeof value === 'number' && Number.isFinite(value)) {
    n = value;
  } else if (typeof value === 'string') {
    // 严格解析:拒绝 '1.5abc' 这种半数字
    const strict = Number(value);
    if (Number.isFinite(strict) && String(strict) === value.trim()) {
      n = strict;
    } else if (value.trim() !== '' && Number.isFinite(Number(value.trim()))) {
      // 容错:LLM 经常 '42' 直接当 number(trim 后)
      n = Number(value.trim());
    } else {
      errors.push({
        field,
        reason: 'type_mismatch',
        expected: 'number',
        actual: describeType(value),
      });
      // 原样回传(即便无效);string 与 number 无交叉,须经 unknown 中转
      return value as unknown as number;
    }
  } else if (typeof value === 'boolean') {
    n = value ? 1 : 0;
  } else {
    errors.push({
      field,
      reason: 'type_mismatch',
      expected: 'number',
      actual: describeType(value),
    });
    return value as number;
  }
  // P1-3(2026-11-27):闭区间范围,声明了才校验
  if (param.minimum !== undefined && n < param.minimum) {
    errors.push({
      field,
      reason: 'range_mismatch',
      expected: `minimum(${param.minimum})`,
      actual: String(n),
    });
  }
  if (param.maximum !== undefined && n > param.maximum) {
    errors.push({
      field,
      reason: 'range_mismatch',
      expected: `maximum(${param.maximum})`,
      actual: String(n),
    });
  }
  return n;
}

function checkBoolean(
  field: string,
  value: unknown,
  _param: ToolParameter,
  errors: ValidationError[],
): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'true' || lower === '1' || lower === 'yes') return true;
    if (lower === 'false' || lower === '0' || lower === 'no') return false;
  }
  if (typeof value === 'number') return value !== 0;
  errors.push({
    field,
    reason: 'type_mismatch',
    expected: 'boolean',
    actual: describeType(value),
  });
  return value as boolean;
}

function checkArray(
  field: string,
  value: unknown,
  param: ToolParameter,
  errors: ValidationError[],
): unknown[] {
  if (!Array.isArray(value)) {
    errors.push({
      field,
      reason: 'type_mismatch',
      expected: 'array',
      actual: describeType(value),
    });
    return value as unknown[];
  }
  if (!param.items) return value; // 无 items 约束,放行
  // 校验每个 item 类型
  const result: unknown[] = [];
  for (let i = 0; i < value.length; i++) {
    const item = value[i];
    const coercedItem = coerceAndCheck(`${field}[${i}]`, item, param.items, errors);
    result.push(coercedItem);
  }
  return result;
}

function checkObject(
  field: string,
  value: unknown,
  param: ToolParameter,
  errors: ValidationError[],
): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    errors.push({
      field,
      reason: 'type_mismatch',
      expected: 'object',
      actual: describeType(value),
    });
    return value as Record<string, unknown>;
  }
  const obj = value as Record<string, unknown>;
  // 检查 object 内部 required
  if (param.required) {
    for (const req of param.required) {
      if (!(req in obj) || obj[req] === undefined) {
        errors.push({
          field: `${field}.${req}`,
          reason: 'object_missing_required',
          expected: param.properties?.[req]?.type ?? 'any',
          actual: 'undefined',
        });
      }
    }
  }
  // 校验每个属性
  if (param.properties) {
    for (const [k, subSchema] of Object.entries(param.properties)) {
      if (!(k in obj) || obj[k] === undefined) continue;
      // 可选属性上的显式 `null` = "这一项不适用",与缺席同义。
      // 实测依据(A36 第①步离线台账):851 条历史工具调用里唯一的偏差就是
      // `todo_write.todos[].summary` 被填成 null —— 那个字段本就写着"(可选)"。
      // 模型用 null 表达"没有",校验器若判它违规,第③步 enforce 一开就会拒绝掉
      // 一批完全正当的调用(与本仓"运行时版恒红"那条禁令同型)。
      // 只豁免**不在本层 required 里**的属性;required 属性传 null 照旧违规。
      if (obj[k] === null && !(param.required ?? []).includes(k)) continue;
      obj[k] = coerceAndCheck(`${field}.${k}`, obj[k], subSchema, errors);
    }
  }
  // —— 嵌套层闭集(b76-14 G-998176):闭合声明必须**递归到每一层**,补齐本函数当年在
  // 顶层格注释里点名留下的"嵌套对象的未知键仍按原有规则放行"那一格。三态与上游同形:
  //   声明 `false` ⇒ 未声明键记一条 unknown_field(field 用 `${field}.${k}`,沿用既有
  //   键路径约定,不新造分隔符),并与缺失/类型错收集齐再一次返回;
  //   声明子 schema ⇒ **按值类型判**而不是按未知键判(undeclared 键走 coerceAndCheck
  //   递归,受值约束;值类型对 ⇒ 放行,不合 ⇒ type_mismatch);
  //   缺席 ⇒ 放过(默认档"多传字段照旧忽略"不翻,argument-validator.test.ts:491-503)。
  // 隐私口径与顶层同一条线:actual 只装 describeType 形态类别,绝不装原值。
  const additional = param.additionalProperties;
  if (additional !== undefined) {
    for (const k of Object.keys(obj)) {
      if (param.properties && k in param.properties) continue;
      if (additional === false) {
        errors.push({
          field: `${field}.${k}`,
          reason: 'unknown_field',
          expected: '(not declared)',
          actual: describeType(obj[k]),
        });
      } else if (typeof additional === 'object') {
        obj[k] = coerceAndCheck(`${field}.${k}`, obj[k], additional, errors);
      }
    }
  }
  return obj;
}

function checkEnum(
  field: string,
  value: string,
  param: ToolParameter,
  errors: ValidationError[],
): string {
  if (!param.enum) return value;
  if (!param.enum.includes(value)) {
    errors.push({
      field,
      reason: 'enum_mismatch',
      expected: `enum(${param.enum.join('|')})`,
      actual: value,
    });
  }
  return value;
}

// ==================== 工具函数 ====================

/** 简短类型描述,用于错误信息。 */
function describeType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (Number.isNaN(value)) return 'NaN';
  return typeof value;
}

/**
 * 格式化 ValidationError[] 为 LLM 可读文本。
 * 用于在 tool_result 错误回传时给 LLM 一次性修正所有问题。
 *
 * @example
 *   formatValidationErrors([
 *     { field: 'path', reason: 'missing_required', expected: 'string', actual: 'undefined' },
 *     { field: 'timeout', reason: 'type_mismatch', expected: 'number', actual: 'string' },
 *   ])
 *   // → "参数校验失败:\n- 字段 'path' 缺失(期望 string)\n- 字段 'timeout' 类型不匹配(期望 number,实际 string)"
 */
export function formatValidationErrors(
  errors: readonly ValidationError[],
  params?: Record<string, ToolParameter>,
): string {
  if (errors.length === 0) return '';
  const lines: string[] = [];
  lines.push('参数校验失败:');
  for (const e of errors) {
    const reasonText = REASON_TEXT[e.reason] ?? e.reason;
    lines.push(`- 字段 '${e.field}' ${reasonText}(期望 ${e.expected},实际 ${e.actual})`);
    // 第五十五轮：诊断之后补一行处方。只在调用方给了 schema 参数表时补 ——
    // 没有 schema 就只能说"哪里错"，说"怎么改"会变成猜测。诊断行一个字不改。
    if (params) {
      const guidance = guidanceFor(e, params[e.field]);
      if (guidance) lines.push(`  建议：${guidance}`);
    }
  }
  return lines.join('\n');
}

const REASON_TEXT: Record<ValidationError['reason'], string> = {
  missing_required: '缺失',
  type_mismatch: '类型不匹配',
  enum_mismatch: '枚举值不匹配',
  unknown_field: '未知字段',
  array_item_type_mismatch: '数组元素类型不匹配',
  object_missing_required: '对象必填字段缺失',
  pattern_mismatch: '格式不符(pattern)',
  length_mismatch: '长度越界',
  range_mismatch: '数值越界',
  missing_group: '参数组没凑齐',
};

// ==================== enforce 档:schema-aware 单次容错解析 ====================
//
// 为什么 enforce 必须带这一半,而不是只做严格拒绝:真实模型经常把 object/array 型参数
// **整体 stringify**(该传 {"a":1} 却传了字符串 '{"a":1}')。只做拒绝的症状是
// "昨天能跑今天全被拒" —— 那是制造事故,不是收紧安全(守门 115 头注同一条理由)。
// 三条不可动摇的判序(与本仓"参数描述准确度未知"的前提配套):
//   ① **原值先过校验就绝不 re-parse** —— 合法 string 值与 union 里的 string 分支
//     (`string | null` 传 "42")必须原样通过,不得被 parse 成别的类型;
//   ② 只有"原值不过 ∧ 该位置 schema 期望 object/array ∧ 实得是 string"才做**一次**
//     JSON.parse 复验;parse 结果形状不符(object 档 parse 出数组/标量、array 档 parse 出
//     对象)视同 parse 失败,不复验;
//   ③ parse 后**再校验一次**,不过即**维持原判**(报原树的错误,不改原参数)——
//     容错的出口只有"复验通过"这一条,不存在"parse 出来就放行"。
// 归一树**保留全部原键**(浅拷贝逐层重建),不得用 `ValidationResult.coerced` 顶替 ——
// coerced 只含声明过的字段,拿它替换会把 schema 外的在途字段静默丢掉。

/** 复递归下降深度上限:超过即不再下探(描述面再深也不值得无界递归,宁可不修)。 */
const NORMALIZE_MAX_DEPTH = 16;

/** normalizeToolArguments 的返回。 */
export interface ArgumentNormalization {
  /** 判定所依据的参数树:未触发容错 / 复验不过 ⇒ 与入参同一引用(原样) */
  args: unknown;
  /** 被成功解开并复验通过的完整路径('payload' / 'payload.filters' / '(root)');空数组 = 未发生容错 */
  normalizedFields: string[];
  /** 对返回树生效的校验结果(pass 时为原树或复验通过的结果;reject 时为**原判**) */
  result: ValidationResult;
}

/** 该位置的 schema 是否"期望容器而实得字符串"—— 容错解析唯一的准入条件。 */
function isStringifiedContainer(param: ToolParameter, value: unknown): boolean {
  return typeof value === 'string' && (param.type === 'object' || param.type === 'array');
}

/** 一次 JSON.parse;形状不符(或缺失)返回 undefined,绝不二次猜测。 */
function parseContainer(text: string, want: 'object' | 'array'): unknown | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (want === 'array') return Array.isArray(parsed) ? parsed : undefined;
  return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : undefined;
}

/** 与校验器同一套路径拼法:对象属性用 `a.b`,数组元素用 `a[0]`(见 checkArray/checkObject)。 */
function childPath(parent: string, key: string): string {
  return parent === '' ? key : `${parent}.${key}`;
}

function repairValue(
  value: unknown,
  param: ToolParameter,
  path: string,
  touched: string[],
  depth: number,
): unknown {
  let current = value;
  if (isStringifiedContainer(param, current)) {
    const parsed = parseContainer(current as string, param.type === 'array' ? 'array' : 'object');
    if (parsed !== undefined) {
      touched.push(path === '' ? '(root)' : path);
      current = parsed;
    }
  }
  if (depth >= NORMALIZE_MAX_DEPTH) return current;
  if (
    param.type === 'object' &&
    param.properties &&
    current !== null &&
    typeof current === 'object' &&
    !Array.isArray(current)
  ) {
    const out: Record<string, unknown> = { ...(current as Record<string, unknown>) };
    for (const [k, sub] of Object.entries(param.properties)) {
      if (!(k in out) || out[k] === undefined) continue;
      out[k] = repairValue(out[k], sub, childPath(path, k), touched, depth + 1);
    }
    return out;
  }
  if (param.type === 'array' && param.items && Array.isArray(current)) {
    const items = param.items;
    return current.map((item, i) =>
      item === undefined ? item : repairValue(item, items, `${path === '' ? '' : path}[${i}]`, touched, depth + 1),
    );
  }
  return current;
}

/**
 * schema-aware 单次容错解析 + 复验(enforce 档的唯一判定入口)。
 *
 * 与 validateToolArguments 的关系:这是它**外面**的一层,不是第二份校验实现 ——
 * 判定本体仍是 validateToolArguments,parse 只在原判不过时对容器位发生一次,再喂回同一判据。
 */
export function normalizeToolArguments(args: unknown, schema: ToolSchema): ArgumentNormalization {
  const first = runValidation(args, schema);
  // 判序①:原值过了就到此为止,一次 parse 都不做。
  if (first.valid) return { args, normalizedFields: [], result: first };
  // enforce 路径的台账记录点(与 validateToolArguments 同一个出口,不另写一份拼装逻辑)。
  // 记的是**原判不通过**的样本 —— 包括后来被容错解析救回的那些:"模型发的形状需要救"
  // 本身就是第②步要的描述线索;硬拒次数另有 telemetry 的 enforce.rejected 单独记账,两条不串。
  appendArgRejectionLedger(schema, args, first);
  const touched: string[] = [];
  // 根位置按 object 档处理:`ToolSchema.parameters` 与 `ToolParameter` 只差一个
  // `description` 字段(根没有描述面),这里就地补空串,**不**新增第二种 schema 形状。
  const rootParam: ToolParameter = {
    type: 'object',
    description: '',
    properties: schema.parameters.properties,
    required: schema.parameters.required,
  };
  const repaired = repairValue(args, rootParam, '', touched, 0);
  if (touched.length === 0) return { args, normalizedFields: [], result: first };
  const second = runValidation(repaired, schema);
  // 判序③:复验不过 ⇒ 维持原判(错误与参数树都回到原值)。
  if (!second.valid) return { args, normalizedFields: [], result: first };
  return { args: repaired, normalizedFields: touched, result: second };
}

// ==================== 单行违规清单(进 tool_result 的那一形态)====================

/** 单行清单最多展开的违规条数,超出折叠为 `(+N more)` —— 违规行本身不能变成第二个大结果。 */
export const VALIDATION_LINE_MAX_ERRORS = 12;
/** 单段(expected/actual/field)的字符上限;actual 在 enum_mismatch 分支装的是模型自报原值,回灌给模型无隐私问题,但必须限界。 */
export const VALIDATION_LINE_MAX_SEGMENT_CHARS = 80;

/** 把任意描述压成行内安全片段:折行/制表归一为空格,超长截断。保证结果里绝不出现换行。 */
function toLineSegment(text: string): string {
  const flat = text.replace(/[\r\n\t]+/g, ' ').trim();
  if (flat.length <= VALIDATION_LINE_MAX_SEGMENT_CHARS) return flat;
  return `${flat.slice(0, VALIDATION_LINE_MAX_SEGMENT_CHARS - 3)}...`;
}

/**
 * ValidationError[] → **单行** ASCII 清单(tool_result 的 error 字段不能带换行;
 * 多行版 formatValidationErrors 保留给人读,两者是同一份 errors 的两个投影)。
 *
 * 例:`arg_validation_failed: payload=type_mismatch(expected=object; got=string) | todos[0].summary=enum_mismatch(expected=enum(a|b); got=x)`
 */
export function formatValidationErrorsLine(errors: readonly ValidationError[]): string {
  if (errors.length === 0) return 'arg_validation_failed';
  const shown = errors.slice(0, VALIDATION_LINE_MAX_ERRORS);
  const parts = shown.map(
    (e) =>
      `${toLineSegment(e.field)}=${e.reason}(expected=${toLineSegment(e.expected)}; got=${toLineSegment(String(e.actual))})`,
  );
  const tail = errors.length > shown.length ? ` (+${errors.length - shown.length} more)` : '';
  return `arg_validation_failed: ${parts.join(' | ')}${tail}`;
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
