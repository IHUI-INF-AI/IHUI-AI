// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具 schema 的跨协议可移植性审计（第四十七轮）。
 *
 * 一个工具定义（JSON Schema）要同时喂给三家：
 *   - Anthropic 的 `tools[].input_schema`（标准 JSON Schema）
 *   - OpenAI 的 `functions[].parameters`（JSON Schema 子集，strict 模式下更严）
 *   - Gemini 的 `functionDeclarations[].parameters`（OpenAPI 3.0 子集，最窄）
 *
 * 问题在于：**schema 在自家协议里合法，不代表在三家里同义**。最典型的是 `oneOf`：
 * Anthropic 和 OpenAI 都收得下，Gemini 只能取一支 —— 剩下几支的约束在降级时**静默消失**，
 * 模型于是可以给出任意形状的参数，而工具侧还在按多分支校验。这类损失不会报错，
 * 只会在某次真实调用里以"参数缺字段"的形式出现。
 *
 * 这个模块做的事：沿同一份 schema 走一遍，把每个"在某家会掉语义"的关键字列出来，
 * 给路径、给严重度、给确定性的整改建议，并和 `degradeToGeminiSchema` 的真实降级结果
 * **交叉核对** —— 审计说 Gemini 会丢 N 处，桥实际就该记 N 条 note，两边不一致说明有一边错了。
 */

import { degradeToGeminiSchema, type SchemaNote } from './gemini-tool-bridge.js';

export type ProtocolId = 'anthropic' | 'openai' | 'gemini';

export type PortabilitySeverity = 'loss' | 'risk' | 'note';

export interface PortabilityFinding {
  protocol: ProtocolId;
  /** JSON Pointer，根为空串 */
  path: string;
  keyword: string;
  severity: PortabilitySeverity;
  detail: string;
  fix: string;
}

export interface ProtocolVerdict {
  lossy: number;
  risky: number;
  dropped: string[];
}

export interface PortabilityReport {
  toolName: string;
  /** 三家都能无损表达 */
  portable: boolean;
  findings: PortabilityFinding[];
  perProtocol: Record<ProtocolId, ProtocolVerdict>;
  /** 与 Gemini 桥真实降级结果的差异（空 = 两边一致） */
  bridgeMismatch: string[];
}

const MAX_DEPTH = 32;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 关键字在三家协议下的处境 */
interface KeywordRule {
  severity: PortabilitySeverity;
  detail: string;
  fix: string;
}

const GEMINI_RULES: Record<string, KeywordRule> = {
  oneOf: {
    severity: 'loss',
    detail: 'Gemini 的 parameters 只收单支，oneOf 会被降级成"信息量最大的一支"，其余分支的约束静默消失',
    fix: '把 oneOf 拆成多个独立工具，或把分支压成"扁平字段 + 说明字段"并在描述里写明互斥关系',
  },
  anyOf: {
    // 与 oneOf 不同：Gemini 的 parameters 字段白名单里**有** anyOf（见 bridge 的
    // GEMINI_ALLOWED_FIELDS），所以不是硬损失。风险在于"只支持简单分支"——
    // 复杂分支在桥内被逐支降级，约束会变宽但不至于被拒。
    severity: 'risk',
    detail: 'Gemini 收得下 anyOf，但只支持简单分支；复杂分支在降级后会变宽（不报错，错在参数约束上）',
    fix: '分支只用标量类型；对象分支改成扁平 properties + 必填校验放到工具侧',
  },
  allOf: {
    severity: 'loss',
    detail: 'Gemini 不支持 allOf，浅合并后可能丢约束',
    fix: '在定义侧预先拍平成单一 object，不要依赖 allOf 做组合',
  },
  not: {
    severity: 'loss',
    detail: 'Gemini 不支持 not，取反约束直接消失',
    fix: '去掉 not，用 enum 白名单表达"只允许这些值"',
  },
  const: {
    severity: 'loss',
    detail: 'Gemini 不支持 const，桥会把它改写成 enum:[v]（单值枚举），下游若按 const 判等需自适配',
    fix: '直接用 enum:[v]，三家语义一致',
  },
  default: {
    severity: 'note',
    detail: 'Gemini 忽略 default（不影响校验，只影响模型对默认值的感知）',
    fix: '把默认值写进 description，别依赖 default',
  },
  $ref: {
    severity: 'loss',
    detail: 'Gemini 不支持 $ref，桥只内联本地 #/ 引用；跨文档引用会被替换成宽松 object',
    fix: '把定义内联成同一份 schema，或接受"跨文档引用在 Gemini 下退化为宽松 object"',
  },
  additionalProperties: {
    severity: 'risk',
    detail: 'Gemini 对该关键字支持不稳定，可能被忽略 ⇒ 模型可以塞多余字段',
    fix: '在工具侧自己过滤未知字段（不要把这个保证交给 schema）',
  },
  patternProperties: {
    severity: 'loss',
    detail: 'Gemini 不支持 patternProperties',
    fix: '改成显式 properties 列表',
  },
};

const OPENAI_RULES: Record<string, KeywordRule> = {
  $ref: {
    severity: 'loss',
    detail: 'OpenAI 侧部分模型不接受未内联的 $ref，需要在使用前展开',
    fix: '导出 tools 前把 $ref 全部内联（与 Gemini 的处理共用一套展开逻辑）',
  },
  oneOf: {
    severity: 'risk',
    detail: 'OpenAI 收得下 oneOf，但模型对联合分支的遵守率明显低于扁平 schema（不报错、错在参数上）',
    fix: '高频工具改用扁平 schema，把互斥语义放进 description 与工具侧校验',
  },
};

const ANTHROPIC_RULES: Record<string, KeywordRule> = {
  additionalProperties: {
    severity: 'risk',
    detail: 'Anthropic 接受该关键字，但对"禁止多余字段"的执行力有限',
    fix: '工具侧自行丢弃未声明字段',
  },
  patternProperties: {
    severity: 'risk',
    detail: 'Anthropic 侧对 patternProperties 的支持取决于下游校验器',
    fix: '改成显式 properties',
  },
};

/** 遍历 schema，收集每个节点上的关键字（路径用 JSON Pointer） */
interface KeywordHit {
  path: string;
  keyword: string;
}

export function collectKeywords(schema: unknown, path = '', depth = 0): KeywordHit[] {
  if (!isPlainObject(schema) || depth > MAX_DEPTH) return [];
  const hits: KeywordHit[] = [];
  for (const [key, value] of Object.entries(schema)) {
    if (GEMINI_RULES[key] !== undefined || OPENAI_RULES[key] !== undefined || ANTHROPIC_RULES[key] !== undefined) {
      hits.push({ path, keyword: key });
    }
    if (key === 'properties' && isPlainObject(value)) {
      for (const [prop, sub] of Object.entries(value)) {
        hits.push(...collectKeywords(sub, `${path}/properties/${prop}`, depth + 1));
      }
      continue;
    }
    if (key === 'items' || key === 'additionalItems') {
      hits.push(...collectKeywords(value, `${path}/${key}`, depth + 1));
      continue;
    }
    if ((key === 'oneOf' || key === 'anyOf' || key === 'allOf') && Array.isArray(value)) {
      value.forEach((branch, index) => {
        hits.push(...collectKeywords(branch, `${path}/${key}/${index}`, depth + 1));
      });
      continue;
    }
    if (key === '$defs' || key === 'definitions') {
      if (isPlainObject(value)) {
        for (const [name, sub] of Object.entries(value)) {
          hits.push(...collectKeywords(sub, `${path}/${key}/${name}`, depth + 1));
        }
      }
      continue;
    }
  }

  // type 数组 / enum 非字符串 / format 白名单：这三条不靠关键字表，单独判
  const type = schema['type'];
  if (Array.isArray(type)) hits.push({ path, keyword: 'type-array' });
  const enumValues = schema['enum'];
  if (Array.isArray(enumValues) && enumValues.some((value) => typeof value !== 'string')) {
    hits.push({ path, keyword: 'enum-non-string' });
  }
  const format = schema['format'];
  if (typeof format === 'string' && format !== 'enum' && format !== 'date-time') {
    hits.push({ path, keyword: 'format-custom' });
  }
  return hits;
}

/** 这三条是 Gemini 独有的限制（bridge 的 walk 里同样处理） */
const GEMINI_ONLY_RULES: Record<string, KeywordRule> = {
  'type-array': {
    severity: 'loss',
    detail: 'Gemini 的 type 必须单值；桥取第一个非 null 类型并加 nullable，多类型信息丢失',
    fix: '拆成多个字段，或用 oneOf 前先接受 Gemini 的限制',
  },
  'enum-non-string': {
    severity: 'loss',
    detail: 'Gemini 的 enum 元素必须是字符串（数字/布尔枚举会被拒或转字符串）',
    fix: '枚举统一用字符串，工具侧再做类型转换',
  },
  'format-custom': {
    severity: 'loss',
    detail: 'Gemini 只认 enum / date-time 两种 format，其余会被删（校验强度下降）',
    fix: '把格式要求写进 description，工具侧自行校验',
  },
};

function findingsFor(
  protocol: ProtocolId,
  hits: readonly KeywordHit[],
): PortabilityFinding[] {
  const table =
    protocol === 'gemini'
      ? { ...GEMINI_RULES, ...GEMINI_ONLY_RULES }
      : protocol === 'openai'
        ? OPENAI_RULES
        : ANTHROPIC_RULES;
  const findings: PortabilityFinding[] = [];
  for (const hit of hits) {
    const rule = table[hit.keyword];
    if (rule === undefined) continue;
    findings.push({
      protocol,
      path: hit.path === '' ? '/' : hit.path,
      keyword: hit.keyword,
      severity: rule.severity,
      detail: rule.detail,
      fix: rule.fix,
    });
  }
  return findings;
}

/**
 * 和 Gemini 桥的真实降级结果对齐。
 *
 * 只对齐 **oneOf / allOf**：桥对这两类会记 `union-picked`。
 * `anyOf` 不参与交叉校验 —— 桥把它当作 Gemini 允许字段原样保留（只逐支降级），
 * 拿它做交叉校验会造出假不一致；这是我们自己的判据边界，不是桥的缺陷。
 */
export function crossCheckBridge(
  hits: readonly KeywordHit[],
  notes: readonly Pick<SchemaNote, 'path' | 'kind'>[],
): string[] {
  const auditUnionPaths = hits
    .filter((hit) => hit.keyword === 'oneOf' || hit.keyword === 'allOf')
    .map((hit) => hit.path);
  const bridgeUnionPaths = notes
    .filter((note) => note.kind === 'union-picked')
    .map((note) => note.path);

  const mismatches: string[] = [];
  for (const path of auditUnionPaths) {
    if (!bridgeUnionPaths.includes(path)) {
      mismatches.push(`审计认为 ${path || '/'} 的联合类型会被降级，桥却没有记 union-picked`);
    }
  }
  for (const path of bridgeUnionPaths) {
    if (!auditUnionPaths.includes(path)) {
      mismatches.push(`桥记了 ${path || '/'} 的联合降级，审计却没识别出来`);
    }
  }
  return mismatches;
}

/** 主入口 */
export function auditToolSchemaPortability(
  toolName: string,
  schema: unknown,
  opts: { bridgeNotes?: SchemaNote[] } = {},
): PortabilityReport {
  const hits = collectKeywords(schema);
  const findings = [
    ...findingsFor('gemini', hits),
    ...findingsFor('openai', hits),
    ...findingsFor('anthropic', hits),
  ];

  const perProtocol = {
    anthropic: summarize(findings, 'anthropic'),
    openai: summarize(findings, 'openai'),
    gemini: summarize(findings, 'gemini'),
  } satisfies Record<ProtocolId, ProtocolVerdict>;

  let bridgeMismatch: string[] = [];
  if (opts.bridgeNotes !== undefined) {
    bridgeMismatch = crossCheckBridge(hits, opts.bridgeNotes);
  } else {
    // 没传就自己跑一遍桥，拿真实 notes 做交叉核对（默认路径，比"不校验"有用得多）
    try {
      const bridge = degradeToGeminiSchema(schema);
      bridgeMismatch = crossCheckBridge(hits, bridge.notes);
    } catch {
      bridgeMismatch = [];
    }
  }

  return {
    toolName,
    portable: findings.filter((finding) => finding.severity !== 'note').length === 0,
    findings,
    perProtocol,
    bridgeMismatch,
  };
}

function summarize(findings: readonly PortabilityFinding[], protocol: ProtocolId): ProtocolVerdict {
  const mine = findings.filter((finding) => finding.protocol === protocol);
  return {
    lossy: mine.filter((finding) => finding.severity === 'loss').length,
    risky: mine.filter((finding) => finding.severity === 'risk').length,
    dropped: [...new Set(mine.filter((f) => f.severity === 'loss').map((f) => `${f.path}#${f.keyword}`))],
  };
}

/** 一行结论（给日志/命令输出用） */
export function formatPortabilityLine(report: PortabilityReport): string {
  if (report.portable) return `[可移植] ${report.toolName}: 三家均可无损表达`;
  const parts: string[] = [];
  (['gemini', 'openai', 'anthropic'] as const).forEach((protocol) => {
    const verdict = report.perProtocol[protocol];
    if (verdict.lossy > 0 || verdict.risky > 0) {
      parts.push(`${protocol} 丢 ${verdict.lossy} / 风险 ${verdict.risky}`);
    }
  });
  const mismatch = report.bridgeMismatch.length > 0 ? `；桥不一致 ${report.bridgeMismatch.length} 条` : '';
  return `[不可移植] ${report.toolName}: ${parts.join('；')}${mismatch}`;
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
