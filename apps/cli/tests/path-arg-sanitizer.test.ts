// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest';
import {
  PATH_FIELD_NAMES,
  formatPathSanitizeLine,
  pathSanitizeStats,
  recordPathSanitize,
  resetPathSanitizeStats,
  sanitizePathArgs,
  sanitizePathString,
} from '../src/tools/path-arg-sanitizer.js';

describe('sanitizePathString（第五十一轮）', () => {
  it('去首尾空白', () => {
    const r = sanitizePathString('  src/a.ts  ');
    expect(r.value).toBe('src/a.ts');
    expect(r.rules).toEqual(['trim']);
  });

  it('剥成对引号（双引号 / 单引号 / 反引号），不成对不动', () => {
    expect(sanitizePathString('"src/a.ts"').value).toBe('src/a.ts');
    expect(sanitizePathString("'src/a.ts'").value).toBe('src/a.ts');
    expect(sanitizePathString('`src/a.ts`').value).toBe('src/a.ts');
    expect(sanitizePathString('"src/a.ts').value).toBe('"src/a.ts');
    expect(sanitizePathString('""').value).toBe('');
  });

  it('file:// 前缀三种形态都落到平台路径', () => {
    expect(sanitizePathString('file:///C:/Users/x').value).toBe('C:/Users/x');
    expect(sanitizePathString('file://src/a.ts').value).toBe('src/a.ts');
    expect(sanitizePathString('file://localhost/C:/x').value).toBe('C:/x');
    expect(sanitizePathString('FILE:///D:/y').value).toBe('D:/y');
  });

  it('反斜杠改正斜杠', () => {
    const r = sanitizePathString('C:\\Users\\x\\a.ts');
    expect(r.value).toBe('C:/Users/x/a.ts');
    expect(r.rules).toContain('backslash');
  });

  it('多重斜杠压成一条，UNC 前导双斜杠保留', () => {
    expect(sanitizePathString('src//a///b.ts').value).toBe('src/a/b.ts');
    expect(sanitizePathString('//server/share/file').value).toBe('//server/share/file');
    expect(sanitizePathString('\\\\server\\share').value).toBe('//server/share');
  });

  it('尾随斜杠去掉，根与盘符根保留', () => {
    expect(sanitizePathString('src/dir/').value).toBe('src/dir');
    expect(sanitizePathString('/').value).toBe('/');
    expect(sanitizePathString('C:/').value).toBe('C:/');
  });

  it('幂等：结果再跑一次不再命中任何规则', () => {
    const cases = ['  "file:///C:/Users//x/"', 'src//a/', "'~/a'"];
    for (const raw of cases) {
      const once = sanitizePathString(raw);
      const twice = sanitizePathString(once.value);
      expect(twice.rules).toEqual([]);
      expect(twice.value).toBe(once.value);
    }
  });

  it('中间空白不动（文件名里本来就可能有空格）', () => {
    const r = sanitizePathString('src/a b.ts');
    expect(r.value).toBe('src/a b.ts');
    expect(r.rules).toEqual([]);
  });

  it('合法路径零改动（反向守卫）', () => {
    for (const raw of ['src/a.ts', '../x/y.ts', 'C:/Users/x', '//srv/share/a', './a/../b.ts']) {
      expect(sanitizePathString(raw).rules).toEqual([]);
    }
  });

  it('不展开 ~（刻意不做的事，写进判据）', () => {
    const r = sanitizePathString('~/a.ts');
    expect(r.value).toBe('~/a.ts');
    expect(r.rules).toEqual([]);
  });
});

describe('sanitizePathArgs', () => {
  it('只改路径类字段，其它字段一个字节都不动', () => {
    const r = sanitizePathArgs({ path: '"src\\a.ts"', pattern: 'foo//bar', limit: 20 });
    expect(r.args.path).toBe('src/a.ts');
    expect(r.args.pattern).toBe('foo//bar');
    expect(r.args.limit).toBe(20);
    expect(r.fields).toEqual(['path']);
  });

  it('字符串数组字段逐项规范，字段名带下标', () => {
    const r = sanitizePathArgs({ paths: ['src//a.ts', 'ok/b.ts', '"c.ts"'] });
    expect(r.args.paths).toEqual(['src/a.ts', 'ok/b.ts', 'c.ts']);
    expect(r.fields).toEqual(['paths[0]', 'paths[2]']);
  });

  it('没有 schema 时按字段名白名单判，非白名单字段不动', () => {
    expect(PATH_FIELD_NAMES.includes('path')).toBe(true);
    const r = sanitizePathArgs({ target: 'a//b', message: 'x//y' });
    expect(r.fields).toEqual(['target']);
  });

  it('schema 声明为 object 的 path 字段不动（形状校验归校验器）', () => {
    const schema = {
      name: 't',
      description: '',
      parameters: {
        type: 'object' as const,
        required: [] as string[],
        properties: { path: { type: 'object' as const, description: '路径' } },
      },
    };
    const r = sanitizePathArgs({ path: { a: 'x//y' } }, schema);
    expect(r.fields).toEqual([]);
  });

  it('schema 里描述含"路径"的别名字段也纳入', () => {
    const schema = {
      name: 't',
      description: '',
      parameters: {
        type: 'object' as const,
        required: [] as string[],
        properties: { where: { type: 'string' as const, description: '目标路径' } },
      },
    };
    const r = sanitizePathArgs({ where: 'a//b' }, schema);
    expect(r.args.where).toBe('a/b');
  });

  it('全部合法时返回同一引用（不做无意义的复制）', () => {
    const args = { path: 'src/a.ts', limit: 10 };
    const r = sanitizePathArgs(args);
    expect(r.args).toBe(args);
    expect(r.fields).toEqual([]);
  });

  it('非字符串值的路径字段不碰', () => {
    const r = sanitizePathArgs({ path: 42, paths: 'not-array' });
    expect(r.fields).toEqual([]);
  });
});

describe('计数与读数', () => {
  it('recordPathSanitize 记调用数、改写数与规则命中', () => {
    resetPathSanitizeStats();
    recordPathSanitize(sanitizePathArgs({ path: 'src/a.ts' }));
    recordPathSanitize(sanitizePathArgs({ path: '"src//a.ts"' }));
    const stats = pathSanitizeStats();
    expect(stats.calls).toBe(2);
    expect(stats.fixedCalls).toBe(1);
    expect(stats.fixedFields).toBe(1);
    expect(stats.rules.quotes).toBe(1);
  });

  it('读数行列出字段与规则', () => {
    resetPathSanitizeStats();
    const r = sanitizePathArgs({ path: '  "a//b"  ' });
    expect(formatPathSanitizeLine(r)).toContain('改写 1 个字段：path');
    expect(formatPathSanitizeLine(r)).toContain('去成对引号');
    expect(formatPathSanitizeLine(sanitizePathArgs({ path: 'a/b' }))).toContain('无改写');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
