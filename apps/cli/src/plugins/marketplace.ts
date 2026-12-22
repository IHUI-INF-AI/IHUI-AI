// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Plugins Marketplace 索引解析 — 读取 marketplace.json 并提供插件查找/类型守卫。
 *
 * 灵感来源:参考行业 Agent 框架的 .ihui-plugin/marketplace.json + Claude Code 的 .claude-plugin/。
 * 设计:
 *   - 三态 source:相对路径字符串 / { type: 'local', path } / { source: 'url', url, ref?, sha?, path? }
 *   - scanMarketplace 按优先级查找索引文件:.ihui-plugin > .claude-plugin > 根
 *   - findPluginInIndex 按 name 匹配,可选 qualifier(tags/keywords/domains/category 别名)
 *   - 类型守卫 isLocalSource / isGitSource 便于 installer 分流
 *
 * 索引文件格式:
 *   {
 *     "name": "my-marketplace",
 *     "owner": { "name": "alice" },
 *     "plugins": [
 *       { "name": "foo", "source": "./plugins/foo" },
 *       { "name": "bar", "source": { "type": "local", "path": "./plugins/bar" } },
 *       { "name": "baz", "source": { "source": "url", "url": "https://github.com/x/baz.git" } }
 *     ]
 *   }
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { isDefinitePathAbsence } from './path-safety.js';

/** Marketplace 索引根结构 */
export interface MarketplaceIndex {
  name: string;
  owner?: { name: string };
  plugins: MarketplacePluginEntry[];
}

/** Marketplace 单个插件条目 */
export interface MarketplacePluginEntry {
  name: string;
  version?: string;
  description?: string;
  category?: string;
  /** 三态来源:相对路径字符串 / 本地对象 / Git URL 对象 */
  source: MarketplaceSource;
  tags?: string[];
  keywords?: string[];
  domains?: string[];
}

/**
 * 三态插件来源:
 *   - string:相对路径(如 './plugins/foo')
 *   - { type: 'local', path: string }:显式本地路径
 *   - { source: 'url', url, ref?, sha?, path? }:Git URL
 */
export type MarketplaceSource =
  | string
  | { type: 'local'; path: string }
  | { source: 'url'; url: string; ref?: string; sha?: string; path?: string };

/** scanMarketplace 返回结构 */
interface MarketplaceScan {
  found: boolean;
  index?: MarketplaceIndex;
  /** 命中时为索引文件路径;未找到为空字符串;损坏或读不到时为该文件路径 */
  indexPath: string;
  /** 高优先级索引在,但这次没读到。不能改用下一份。 */
  unreadable?: boolean;
}

/** 候选索引文件相对路径(按优先级排序,前者优先) */
const CANDIDATE_PATHS: readonly (readonly string[])[] = [
  ['.ihui-plugin', 'marketplace.json'],
  ['.claude-plugin', 'marketplace.json'],
  ['marketplace.json'],
];

/** 校验解析对象是否符合 MarketplaceIndex 最小约束 */
function isValidIndex(obj: unknown): obj is MarketplaceIndex {
  if (!obj || typeof obj !== 'object') return false;
  const o = obj as Record<string, unknown>;
  if (typeof o.name !== 'string' || o.name.length === 0) return false;
  if (!Array.isArray(o.plugins)) return false;
  return true;
}

/**
 * 扫描 marketplace 根目录,按优先级查找并解析索引文件。
 *
 * 优先级:.ihui-plugin/marketplace.json > .claude-plugin/marketplace.json > 根 marketplace.json
 *
 * 返回:
 *   - 命中且解析成功:{ found: true, index, indexPath }
 *   - 未找到任何候选:{ found: false, indexPath: '' }
 *   - 候选存在但损坏:{ found: false, indexPath: '<损坏文件路径>' }
 *   - 候选读不到:{ found: false, indexPath, unreadable: true }(不改用下一份)
 */
export function scanMarketplace(root: string, stat?: (path: string) => fs.Stats): MarketplaceScan {
  const look = stat ?? ((target: string) => fs.statSync(target));
  for (const segments of CANDIDATE_PATHS) {
    const p = path.join(root, ...segments);
    let missing = false;
    try {
      look(p);
    } catch (err) {
      if (!isDefinitePathAbsence(err)) return { found: false, indexPath: p, unreadable: true };
      missing = true;
    }
    if (missing) continue;
    try {
      const raw = fs.readFileSync(p, 'utf-8');
      const parsed = JSON.parse(raw) as unknown;
      if (isValidIndex(parsed)) {
        return { found: true, index: parsed, indexPath: p };
      }
      // 校验失败视为损坏
      return { found: false, indexPath: p };
    } catch {
      // JSON 解析异常视为损坏
      return { found: false, indexPath: p };
    }
  }
  return { found: false, indexPath: '' };
}

/**
 * 在索引中按 name 查找插件条目,可选 qualifier 限定别名。
 *
 * qualifier 匹配规则:与 plugin 的 tags/keywords/domains/category 任一匹配则命中。
 * 不传 qualifier 时按 name 精确匹配返回首个。
 */
export function findPluginInIndex(
  index: MarketplaceIndex,
  name: string,
  qualifier?: string,
): MarketplacePluginEntry | undefined {
  for (const p of index.plugins) {
    if (p.name !== name) continue;
    if (!qualifier) return p;
    // 收集所有别名
    const aliases: string[] = [];
    if (Array.isArray(p.tags)) aliases.push(...p.tags);
    if (Array.isArray(p.keywords)) aliases.push(...p.keywords);
    if (Array.isArray(p.domains)) aliases.push(...p.domains);
    if (typeof p.category === 'string') aliases.push(p.category);
    if (aliases.includes(qualifier)) return p;
  }
  return undefined;
}

/** 类型守卫:source 是本地(相对路径字符串或 { type: 'local' }) */
export function isLocalSource(s: MarketplaceSource): s is string | { type: 'local'; path: string } {
  if (typeof s === 'string') return true;
  if (s && typeof s === 'object' && 'type' in s && (s as { type: unknown }).type === 'local') return true;
  return false;
}

/**
 * 类型守卫:source 是 Git URL({ source: 'url', url })。
 *
 * G-786 扩了这一条守卫的**形态判定**:`url` 必须是非空字符串。旧实现只判 `source === 'url'`,
 * 于是 manifest 里 `"url":123` / `"url":""` 都能通过守卫并一路流到 `cache.ts::performClone` 的 argv
 * (空串在位置参数位上是"没有仓库却像有",非字符串则在 execFileSync 里炸成无归属的 TypeError)。
 *
 * **这里刻意不判 scheme 白名单**,不是漏掉:守卫在 `installer.ts::installFromMarketplaceEntry` 里
 * 承担的是**分流**职责(false 会落到 `未知的 source 类型` 分支)。若按 scheme 在这一层拒绝,恶意条目
 * 虽然照样不会被 clone,但结构化 `reasonCode` 会被降级成一句拼出来的文案 —— 而 AGENTS 与本仓守门
 * 67/135 反复记过"流程判断不得依赖错误文案"。形状白名单问责点收敛在 clone 的唯一咽喉点
 * (`cache.ts::performClone` → `assertGitCloneInputs`),它同时覆盖"直接调 installPlugin(url)"这条
 * 不经 marketplace 的入口,所以判一遍就够,且两处共用同一份实现。
 */
export function isGitSource(s: MarketplaceSource): s is { source: 'url'; url: string; ref?: string; sha?: string; path?: string } {
  if (!s || typeof s !== 'object') return false;
  if (!('source' in s)) return false;
  if ((s as { source: unknown }).source !== 'url') return false;
  const url = (s as { url?: unknown }).url;
  return typeof url === 'string' && url.length > 0;
}

/**
 * Git 入参形状白名单的转发出口(唯一实现在 `./url-shape.ts`,与 `cache.ts` 同一份)。
 * marketplace 侧做预检、cache 侧做咽喉点,两边都必须从这里取判据 —— 不得在端内各抄一遍正则。
 */
type MarketplaceMetaPlan = {
  disposition: 'accept' | 'refused' | 'unjudged';
  reason:
    | 'accept'
    | 'etag-unmeasured'
    | 'digest-unmeasured'
    | 'digest-mismatch'
    | 'source-unmeasured'
    | 'source-invalid';
};

const MARKETPLACE_SHA256 = /^[a-f0-9]{64}$/;
const MARKETPLACE_SOURCE_KEY = /^[a-z0-9][a-z0-9._:-]{0,127}$/;

/**
 * 市场清单要同时对上传输标识、内容摘要和来源身份。
 * 只有 etag 不算验过正文；摘要或来源没量到就不收。本函数不发请求。
 */
export function admitMarketplaceMeta(input: {
  etag: unknown;
  sha256: unknown;
  sourceKey: unknown;
  bodySha256: unknown;
}): MarketplaceMetaPlan {
  const none = (
    reason: MarketplaceMetaPlan['reason'],
    disposition: MarketplaceMetaPlan['disposition'] = 'unjudged',
  ): MarketplaceMetaPlan => ({ disposition, reason });
  if (typeof input.etag !== 'string' || input.etag.trim() === '' || /\s/.test(input.etag)) {
    return none('etag-unmeasured');
  }
  if (input.sha256 === null || input.sha256 === undefined || input.bodySha256 === null || input.bodySha256 === undefined) {
    return none('digest-unmeasured');
  }
  if (typeof input.sha256 !== 'string' || !MARKETPLACE_SHA256.test(input.sha256)) return none('digest-unmeasured');
  if (typeof input.bodySha256 !== 'string' || !MARKETPLACE_SHA256.test(input.bodySha256)) {
    return none('digest-unmeasured');
  }
  if (input.sha256 !== input.bodySha256) return none('digest-mismatch', 'refused');
  if (input.sourceKey === null || input.sourceKey === undefined) return none('source-unmeasured');
  if (typeof input.sourceKey !== 'string' || !MARKETPLACE_SOURCE_KEY.test(input.sourceKey)) {
    return none('source-invalid', 'refused');
  }
  return none('accept', 'accept');
}

export {
  assertGitCloneInputs,
  evaluateGitRef,
  evaluateGitSha,
  evaluateGitUrl,
  GitCloneInputRejectedError,
  type GitUrlKind,
  type GitUrlVerdict,
  type GitRefVerdict,
  type GitShaVerdict,
} from './url-shape.js';
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠