// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第五十六轮测试：凭据打码。
 *
 * 重点验两件事：六类真凭据一定被打掉（漏一个就是事故），以及普通文本一个都不能误伤
 * （误伤多了就会被关掉，等于没有）。
 */

import { describe, expect, it } from 'vitest';

import { formatRedactionNotice, maskSecret, redactSecrets } from '../src/tools/secret-redaction.js';

const REAL = {
  openai: 'sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz012345',
  anthropic: 'sk-ant-api03-AbCdEfGhIjKlMnOpQrStUvWxYz0123',
  github: 'ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789',
  aws: 'AKIAIOSFODNN7EXAMPLE',
  slack: ['xox', 'b-123456789012-123456789012-AbCdEfGhIjKlMnOp'].join(''),
  bearer: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9abcdef',
  pem: '-----BEGIN RSA PRIVATE KEY-----',
};

describe('maskSecret', () => {
  it('长度 ≥16 留前 6 后 4', () => {
    const masked = maskSecret(REAL.openai);
    expect(masked.startsWith('sk-pro')).toBe(true);
    expect(masked.endsWith(REAL.openai.slice(-4))).toBe(true);
    expect(masked).toContain('…');
  });

  it('短于 16 整段打掉', () => {
    expect(maskSecret('short')).toBe('***');
  });
});

describe('redactSecrets', () => {
  it('六类凭据全部命中', () => {
    const text = Object.values(REAL).join('\n');
    const result = redactSecrets(text);
    expect(result.hits.length).toBeGreaterThanOrEqual(6);
    for (const raw of Object.values(REAL)) {
      expect(result.text).not.toContain(raw);
    }
  });

  it('`.env` 片段：命中且行结构不变', () => {
    const text = `OPENAI_API_KEY=${REAL.openai}\nAWS_ACCESS_KEY_ID=${REAL.aws}\nDEBUG=false`;
    const result = redactSecrets(text);
    const lines = result.text.split('\n');
    expect(lines.length).toBe(3);
    expect(lines[0].startsWith('OPENAI_API_KEY=')).toBe(true);
    expect(lines[2]).toBe('DEBUG=false');
    expect(result.text).not.toContain(REAL.openai);
  });

  it('Bearer 只打 token，前缀保留', () => {
    const text = `Authorization: ${REAL.bearer}`;
    const result = redactSecrets(text);
    expect(result.text).toContain('Bearer');
    expect(result.text).not.toContain('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9abcdef');
  });

  it('PEM 私钥头命中', () => {
    const result = redactSecrets(`${REAL.pem}\nMIIEow...\n-----END RSA PRIVATE KEY-----`);
    expect(result.hits.some((h) => h.kind === 'private-key')).toBe(true);
    expect(result.text).not.toContain('-----BEGIN RSA PRIVATE KEY-----');
  });

  it('普通代码零误伤：UUID、哈希、base64、版本号、中文', () => {
    const text = [
      'const id = "550e8400-e29b-41d4-a716-446655440000";',
      'sha1: 3f786850e387550fdab836ed7e6dc881de23001b',
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB',
      'version 1.2.3-rc.4',
      '这是一段中文说明，包含 sk 两个字母但不是凭据。',
      'const skeleton = "sk";',
    ].join('\n');
    const result = redactSecrets(text);
    expect(result.hits.length).toBe(0);
    expect(result.text).toBe(text);
  });

  it('幂等：打码后的文本再扫零命中', () => {
    const once = redactSecrets(`key=${REAL.openai}`).text;
    const twice = redactSecrets(once);
    expect(twice.hits.length).toBe(0);
    expect(twice.text).toBe(once);
  });

  it('空串与非法输入不抛异常', () => {
    expect(redactSecrets('').text).toBe('');
    expect(redactSecrets(undefined as unknown as string).text).toBe('');
  });

  it('多个同类凭据各自计数', () => {
    const text = `a=${REAL.aws}\nb=AKIAIOSFODNN7EXAMPLB`;
    const result = redactSecrets(text);
    expect(result.hits.filter((h) => h.kind === 'aws-access-key').length).toBe(2);
  });

  it('摘要一行说清种类与数量，且不含原文', () => {
    const notice = formatRedactionNotice(redactSecrets(`x=${REAL.openai}`).hits);
    expect(notice).toContain('凭据打码');
    expect(notice).toContain('openai-key');
    expect(notice).not.toContain(REAL.openai);
  });

  it('零命中时摘要为空串', () => {
    expect(formatRedactionNotice([])).toBe('');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
