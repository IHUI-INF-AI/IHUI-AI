// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * F-039 / F-071 的回归钉。
 *
 * F-039(`src/audit.ts`):审计文件住着工具入参与输出 ⇒ 目录 0700、文件 0600;
 *   `mkdir`/`appendFile` 的 mode 只管新建,所以**已存在**的 0755/0644 也必须在写日志时被收紧,
 *   且既有行逐字不动(追加语义不变)。POSIX-only:Windows 上只钉"不抛、照常追加"。
 *
 * F-071(`src/plugins/update-plan.ts`):`stagingRoot/pluginName` 不再靠字符串拼 ——
 *   名字过 F-069 的统一校验(`assertSafePluginName`),落点再按 resolve 后的相对关系断言在根内;
 *   校验失败给出 `plugin-name-unusable` 的明确结论;取源失败/抛错时本次新建的暂存子目录必被清掉。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

import { mkScratch, rmScratch } from '../../../scripts/lib/scratch-dir.mjs'; // arch-exempt: 测试夹具只能取 §26 唯一落点(禁 os.tmpdir/裸 mkdtemp),属测试面而非生产依赖边;正解=给"测试支持层"在策略表建档并降到 apps 之下 until 2026-12-28

// 避免读真实 ~/.ihui/settings.json(审计默认开关以 mock 为准)
vi.mock('../src/commands/settings.js', () => ({
  loadSettings: () => ({ auditEnabled: true }),
}));

import { auditLog } from '../src/audit.js';

const IS_POSIX = process.platform !== 'win32';
const SHA = 'a'.repeat(40);

let scratch = '';
let homeDir = '';
let auditFile = '';

let origUserProfile: string | undefined;
let origHome: string | undefined;
let origIhuiHome: string | undefined;

beforeEach(() => {
  scratch = mkScratch('f-039-071-');
  homeDir = path.join(scratch, 'home');
  fs.mkdirSync(homeDir, { recursive: true });
  auditFile = path.join(homeDir, '.ihui', 'audit.jsonl');

  origUserProfile = process.env.USERPROFILE;
  origHome = process.env.HOME;
  origIhuiHome = process.env.IHUI_HOME;
  process.env.USERPROFILE = homeDir;
  process.env.HOME = homeDir;
  delete process.env.IHUI_PLUGIN_UPDATE_STAGING;
});

afterEach(() => {
  const restore = (key: string, value: string | undefined): void => {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  };
  restore('USERPROFILE', origUserProfile);
  restore('HOME', origHome);
  restore('IHUI_HOME', origIhuiHome);
  rmScratch(scratch, { bestEffort: true });
});

function modeOf(target: string): number {
  return fs.statSync(target).mode & 0o777;
}

// ==================== F-039 审计文件/目录权限 ====================

describe('F-039 审计落盘收紧权限', () => {
  it('跨平台:收紧语义不改变追加行为(写入成功且是合法 JSONL)', () => {
    auditLog({ timestamp: '2026-02-02T00:00:00.000Z', tool: 'plain', input: { a: 1 } });
    const lines = fs.readFileSync(auditFile, 'utf-8').split('\n').filter((l) => l.length > 0);
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]!)).toMatchObject({ tool: 'plain', input: { a: 1 } });
  });

  it.skipIf(!IS_POSIX)('新建目录 0700、新建文件 0600(不受 umask 影响)', () => {
    auditLog({ timestamp: '2026-02-02T00:00:00.000Z', tool: 'fresh', input: {} });
    expect(modeOf(path.dirname(auditFile))).toBe(0o700);
    expect(modeOf(auditFile)).toBe(0o600);
  });

  it.skipIf(!IS_POSIX)('已存在的 0755/0644 被收紧,且既有行逐字不动', () => {
    const dir = path.dirname(auditFile);
    fs.mkdirSync(dir, { recursive: true, mode: 0o755 });
    fs.chmodSync(dir, 0o755);
    const existing = '{"timestamp":"2026-01-01T00:00:00.000Z","tool":"old","input":{}}';
    fs.writeFileSync(auditFile, `${existing}\n`, { encoding: 'utf-8', mode: 0o644 });
    fs.chmodSync(auditFile, 0o644);

    auditLog({ timestamp: '2026-02-02T00:00:00.000Z', tool: 'new', input: {} });

    expect(modeOf(dir)).toBe(0o700);
    expect(modeOf(auditFile)).toBe(0o600);
    const lines = fs.readFileSync(auditFile, 'utf-8').split('\n').filter((l) => l.length > 0);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(existing);
    expect(JSON.parse(lines[1]!).tool).toBe('new');
  });
});
