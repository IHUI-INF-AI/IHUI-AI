// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第四十七轮：工具 schema 跨协议可移植性审计。
 *
 * 断言分两层：
 *   ① 审计判据本身（哪个关键字在哪家会掉语义）；
 *   ② 审计与 Gemini 桥的**一致性** —— 两边对同一份 schema 的判断必须对得上，
 *      对不上就说明有一边错了，这比任何单边断言都硬。
 */

import { describe, expect, it } from 'vitest';

import { degradeToGeminiSchema } from '../src/services/gemini-tool-bridge.js';
import {
  auditToolSchemaPortability,
  collectKeywords,
  crossCheckBridge,
  formatPortabilityLine,
} from '../src/services/tool-schema-portability.js';

const cleanSchema = {
  type: 'object',
  properties: {
    path: { type: 'string', description: '文件路径' },
    line: { type: 'number' },
  },
  required: ['path'],
};

describe('collectKeywords', () => {
  it('能走到嵌套 properties 与 items', () => {
    const hits = collectKeywords({
      type: 'object',
      properties: {
        items: { type: 'array', items: { oneOf: [{ type: 'string' }, { type: 'number' }] } },
      },
    });
    expect(hits.map((hit) => hit.path)).toContain('/properties/items/items');
  });

  it('联合分支的每个分支路径都被展开', () => {
    const hits = collectKeywords({
      oneOf: [{ properties: { a: { const: 1 } } }, { properties: { b: { const: 2 } } }],
    });
    expect(hits.some((hit) => hit.path === '/oneOf/0/properties/a')).toBe(true);
    expect(hits.some((hit) => hit.path === '/oneOf/1/properties/b')).toBe(true);
  });

  it('type 数组 / 非字符串 enum / 自定义 format 被单独识别', () => {
    const hits = collectKeywords({
      type: ['string', 'null'],
      enum: [1, 2],
      format: 'email',
    });
    expect(hits.map((hit) => hit.keyword).sort()).toEqual(['enum-non-string', 'format-custom', 'type-array']);
  });
});

describe('auditToolSchemaPortability', () => {
  it('干净 schema ⇒ 三家均可无损表达', () => {
    const report = auditToolSchemaPortability('read_file', cleanSchema);
    expect(report.portable).toBe(true);
    expect(report.findings).toEqual([]);
    expect(report.bridgeMismatch).toEqual([]);
  });

  it('oneOf ⇒ Gemini 判 loss，且与桥的 union-picked 对得上（不报不一致）', () => {
    const report = auditToolSchemaPortability('pick_one', {
      type: 'object',
      properties: {
        value: { oneOf: [{ type: 'string' }, { type: 'object' }] },
      },
    });
    expect(report.portable).toBe(false);
    const gemini = report.findings.filter((f) => f.protocol === 'gemini');
    expect(gemini.some((f) => f.keyword === 'oneOf' && f.severity === 'loss')).toBe(true);
    expect(report.bridgeMismatch).toEqual([]);
  });

  it('多层嵌套的 oneOf 路径与桥完全一致', () => {
    const schema = {
      type: 'object',
      properties: {
        a: {
          type: 'object',
          properties: {
            b: { oneOf: [{ type: 'string' }, { type: 'number' }] },
          },
        },
      },
    };
    const report = auditToolSchemaPortability('nested', schema);
    const bridge = degradeToGeminiSchema(schema);
    expect(report.bridgeMismatch).toEqual([]);
    expect(bridge.notes.some((note) => note.kind === 'union-picked')).toBe(true);
  });

  it('type 数组 ⇒ Gemini 判 loss（桥会记 nullable-flattened）', () => {
    const report = auditToolSchemaPortability('nullable', {
      type: 'object',
      properties: { note: { type: ['string', 'null'] } },
    });
    const gemini = report.findings.filter((f) => f.protocol === 'gemini');
    expect(gemini.some((f) => f.keyword === 'type-array')).toBe(true);
    // 这条不参与交叉校验（桥记的是 nullable-flattened，不是 union-picked），不该冒假不一致
    expect(report.bridgeMismatch).toEqual([]);
  });

  it('$ref ⇒ Gemini 与 OpenAI 都判 loss', () => {
    const report = auditToolSchemaPortability('refy', {
      type: 'object',
      properties: { target: { $ref: '#/$defs/Path' } },
      $defs: { Path: { type: 'string' } },
    });
    const protocols = report.findings.filter((f) => f.keyword === '$ref').map((f) => f.protocol);
    expect(protocols).toContain('gemini');
    expect(protocols).toContain('openai');
  });

  it('default 只算 note，不影响 portable', () => {
    const report = auditToolSchemaPortability('defaults', {
      type: 'object',
      properties: { depth: { type: 'number', default: 3 } },
    });
    expect(report.portable).toBe(true);
    expect(report.findings.every((f) => f.severity === 'note')).toBe(true);
  });

  it('additionalProperties 在三家都是风险而不是硬损失', () => {
    const report = auditToolSchemaPortability('open_ended', {
      type: 'object',
      additionalProperties: false,
    });
    const hits = report.findings.filter((f) => f.keyword === 'additionalProperties');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((f) => f.severity === 'risk')).toBe(true);
    expect(report.portable).toBe(false);
  });

  it('enum 非字符串 / 自定义 format ⇒ Gemini 各记一条 loss', () => {
    const report = auditToolSchemaPortability('formats', {
      type: 'object',
      properties: {
        level: { type: 'number', enum: [1, 2, 3] },
        mail: { type: 'string', format: 'email' },
      },
    });
    const gemini = report.findings.filter((f) => f.protocol === 'gemini');
    expect(gemini.some((f) => f.keyword === 'enum-non-string')).toBe(true);
    expect(gemini.some((f) => f.keyword === 'format-custom')).toBe(true);
  });

  it('perProtocol 的 dropped 去重且带路径', () => {
    const report = auditToolSchemaPortability('two_unions', {
      oneOf: [{ oneOf: [{ type: 'string' }] }, { type: 'number' }],
    });
    const dropped = report.perProtocol.gemini.dropped;
    expect(new Set(dropped).size).toBe(dropped.length);
    expect(dropped.every((item) => item.includes('#oneOf'))).toBe(true);
  });

  it('桥没记 union-picked 而审计识别出联合 ⇒ 报不一致（两边都要能被审出来）', () => {
    const hits = collectKeywords({ oneOf: [{ type: 'string' }] });
    const mismatches = crossCheckBridge(hits, []);
    expect(mismatches).toHaveLength(1);
    expect(mismatches[0]).toContain('桥却没有记');
  });

  it('桥记了而审计没识别 ⇒ 反向不一致也要报', () => {
    const mismatches = crossCheckBridge(
      [],
      [{ path: '/properties/x', kind: 'union-picked' }],
    );
    expect(mismatches).toHaveLength(1);
    expect(mismatches[0]).toContain('审计却没识别');
  });
});

describe('formatPortabilityLine', () => {
  it('可移植时一行说清', () => {
    expect(formatPortabilityLine(auditToolSchemaPortability('ok', cleanSchema))).toContain('三家均可无损表达');
  });

  it('不可移植时把每家的丢/风险数摆出来', () => {
    const line = formatPortabilityLine(
      auditToolSchemaPortability('bad', {
        type: 'object',
        properties: { v: { oneOf: [{ type: 'string' }] }, extra: { type: 'object', additionalProperties: false } },
      }),
    );
    expect(line).toContain('gemini 丢');
    expect(line).toContain('风险');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
