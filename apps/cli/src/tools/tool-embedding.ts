// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具检索的向量索引客户端（2026-11-30 立，第五轮）。
 *
 * 职责边界：**只负责把工具语料变成向量**，不参与打分与排序（那是 `searchTools` 的事）。
 *
 * 设计四条硬约束：
 *   1. **可注入**：不写死厂商。`endpoint` / `apiKey` / `model` 从调用方或环境变量来，
 *      三者不全就返回 `null` —— 检索层拿到 null 直接走纯词法，不留任何网络尝试。
 *   2. **失败即退化**：任何异常（超时 / 4xx / 5xx / 结构不对 / 维度漂移）都返回 `null`，
 *      绝不抛到 `tool_search` 的调用链上。检索不能因为向量挂了而不可用。
 *   3. **增量缓存**：每枚工具一个内容指纹（name+description+parameters+examples 的 sha1），
 *      只有指纹变了才重算；缓存落盘（原子写），进程重启不用重新付费。
 *   4. **维度守卫**：一批向量里维度不一致（换模型残留）整段丢弃，不混算。
 *
 * 环境变量（都可以不设，不设＝纯词法）：
 *   IHUI_TOOL_EMBED_ENDPOINT  e.g. https://integrate.api.nvidia.com/v1/embeddings
 *   IHUI_TOOL_EMBED_KEY       对应的 key
 *   IHUI_TOOL_EMBED_MODEL     e.g. nvidia/nemotron-3.5-embed-1b
 *   IHUI_TOOL_EMBED_CACHE     缓存文件路径；`0` 表示只用内存
 *   IHUI_TOOL_EMBEDDINGS=0    总开关（关闭时不发任何请求）
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { Tool } from './index.js';
import { toolEmbeddingsEnabled } from './tool-vectors.js';

export interface ToolEmbedderOptions {
  endpoint?: string;
  apiKey?: string;
  model?: string;
  cachePath?: string;
  timeoutMs?: number;
  batchSize?: number;
}

export interface ToolEmbedder {
  readonly model: string;
  /** 为工具面补齐向量；缺的批量补算。任何失败返回 null（调用方退回纯词法）。 */
  prepare(tools: readonly Tool[]): Promise<Map<string, number[]> | null>;
  /** 查询向量；失败返回 null。带 128 条内存 LRU。 */
  embedQuery(query: string): Promise<number[] | null>;
  stats(): { requests: number; failures: number; cachedTools: number };
}

interface CacheEntry {
  sig: string;
  vector: number[];
}

interface CacheFile {
  model: string;
  entries: Record<string, CacheEntry>;
}

const DEFAULT_MODEL = 'nvidia/nemotron-3.5-embed-8b';
const DEFAULT_TIMEOUT_MS = 20_000;
const DEFAULT_BATCH_SIZE = 32;
const QUERY_CACHE_LIMIT = 128;

/** 内容指纹：只认会影响语义的东西；工具加了示例或改了描述都要重算。 */
function signatureOf(tool: Tool, model: string): string {
  const payload = JSON.stringify([
    model,
    tool.name,
    tool.description,
    tool.parameters ?? {},
    tool.inputExamples ?? [],
  ]);
  return createHash('sha1').update(payload).digest('hex').slice(0, 16);
}

/** 工具 → 送去 embedding 的语料（名字 + 描述 + 参数名/说明 + 示例），与词法语料同源。 */
function corpusOf(tool: Tool): string {
  const params = Object.entries(tool.parameters ?? {}).map(([key, schema]) => {
    const description = (schema as { description?: unknown })?.description;
    return typeof description === 'string' ? `${key} ${description}` : key;
  });
  const examples = (tool.inputExamples ?? []).map((example) => example.when);
  return [tool.name, tool.description, ...params, ...examples].join(' ');
}

function defaultCachePath(): string {
  return path.join(os.homedir(), '.ihui', 'state', 'tool-embeddings.json');
}

function readCache(cachePath: string, model: string): Map<string, CacheEntry> {
  const entries = new Map<string, CacheEntry>();
  if (cachePath === '' || cachePath === '0') return entries;
  try {
    const parsed = JSON.parse(fs.readFileSync(cachePath, 'utf8')) as CacheFile;
    if (parsed.model !== model) return entries;
    for (const [name, entry] of Object.entries(parsed.entries ?? {})) {
      if (typeof entry?.sig === 'string' && Array.isArray(entry.vector) && entry.vector.length > 0) {
        entries.set(name, { sig: entry.sig, vector: entry.vector });
      }
    }
  } catch {
    // 首次运行 / 文件损坏：当空缓存处理，不影响检索
  }
  return entries;
}

function writeCache(cachePath: string, model: string, entries: Map<string, CacheEntry>): void {
  if (cachePath === '' || cachePath === '0') return;
  try {
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    // 原子写：先落同目录临时文件，再 rename —— 进程被杀也不会留半截 JSON
    const temp = `${cachePath}.${process.pid}.tmp`;
    const payload: CacheFile = { model, entries: Object.fromEntries(entries) };
    fs.writeFileSync(temp, JSON.stringify(payload), 'utf8');
    fs.renameSync(temp, cachePath);
  } catch {
    // 缓存写失败不影响本次检索（向量已在内存里）
  }
}

/**
 * 构造 embedder。三要素（endpoint / apiKey / model）任一缺失返回 `null`：
 * 这不是错误，而是"本机没配向量通道"的正常状态，调用方按纯词法工作。
 */
export function createToolEmbedder(options: ToolEmbedderOptions = {}): ToolEmbedder | null {
  if (!toolEmbeddingsEnabled()) return null;
  const endpoint = (options.endpoint ?? process.env.IHUI_TOOL_EMBED_ENDPOINT ?? '').trim();
  const apiKey = (options.apiKey ?? process.env.IHUI_TOOL_EMBED_KEY ?? '').trim();
  const model = (options.model ?? process.env.IHUI_TOOL_EMBED_MODEL ?? DEFAULT_MODEL).trim();
  if (endpoint === '' || apiKey === '' || model === '') return null;
  const cachePath = options.cachePath ?? process.env.IHUI_TOOL_EMBED_CACHE ?? defaultCachePath();
  const timeoutMs = Math.max(options.timeoutMs ?? DEFAULT_TIMEOUT_MS, 1);
  const batchSize = Math.max(options.batchSize ?? DEFAULT_BATCH_SIZE, 1);

  const entries = readCache(cachePath, model);
  const queryCache = new Map<string, number[]>();
  let dimension = 0;
  for (const entry of entries.values()) {
    dimension = entry.vector.length;
    break;
  }
  const stats = { requests: 0, failures: 0, cachedTools: 0 };
  let inFlight: Promise<Map<string, number[]> | null> | null = null;

  async function requestEmbeddings(texts: string[], inputType: 'query' | 'passage'): Promise<number[][] | null> {
    stats.requests += 1;
    try {
      // 非对称模型（如 nvidia/nemotron-3.5-embed-1b）强制要求 input_type，且只认
      // query/passage 两档（实测 2026-11-30：传 'document' 直接 400，不传也 400）。
      // 对 OpenAI 兼容端点这个多余字段会被忽略，因此只按型号特征带上，不无脑发。
      const payload: Record<string, unknown> = { model, input: texts };
      if (model.includes('nemotron')) payload.input_type = inputType;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        stats.failures += 1;
        return null;
      }
      const body = (await response.json()) as { data?: Array<{ embedding?: number[] }> };
      const vectors = (body.data ?? []).map((item) => item.embedding ?? []);
      if (vectors.length !== texts.length || vectors.some((vector) => vector.length === 0)) {
        stats.failures += 1;
        return null;
      }
      const size = vectors[0]!.length;
      if (vectors.some((vector) => vector.length !== size)) {
        stats.failures += 1;
        return null;
      }
      if (dimension !== 0 && size !== dimension) {
        // 换了模型/端点但缓存还是旧维度：整段丢弃，等下一轮重建
        entries.clear();
        dimension = 0;
        stats.failures += 1;
        return null;
      }
      dimension = size;
      return vectors;
    } catch {
      stats.failures += 1;
      return null;
    }
  }

  async function prepareOnce(tools: readonly Tool[]): Promise<Map<string, number[]> | null> {
    const wanted = tools.map((tool) => ({ tool, sig: signatureOf(tool, model) }));
    const missing = wanted.filter((item) => entries.get(item.tool.name)?.sig !== item.sig);
    if (missing.length > 0) {
      for (let start = 0; start < missing.length; start += batchSize) {
        const batch = missing.slice(start, start + batchSize);
        const vectors = await requestEmbeddings(batch.map((item) => corpusOf(item.tool)), 'passage');
        if (vectors === null) return null;
        for (let i = 0; i < batch.length; i++) {
          entries.set(batch[i]!.tool.name, { sig: batch[i]!.sig, vector: vectors[i]! });
        }
      }
      writeCache(cachePath, model, entries);
    }
    stats.cachedTools = entries.size;
    const ready = new Map<string, number[]>();
    for (const { tool, sig } of wanted) {
      const entry = entries.get(tool.name);
      if (entry !== undefined && entry.sig === sig) ready.set(tool.name, entry.vector);
    }
    // 有任何一枚（按名字去重后）缺向量就整段返回 null：半套混合比纯词法更危险（排序会偏）。
    // 注意键是工具名，注册面里同名工具（不同族重名）共用一条向量，去重后比较才对。
    const required = new Set(wanted.map((item) => item.tool.name));
    return ready.size === required.size ? ready : null;
  }

  return {
    model,
    prepare(tools) {
      if (tools.length === 0) return Promise.resolve(new Map());
      // 并发去重：两次检索同时预热时只算一遍
      inFlight ??= prepareOnce(tools).finally(() => {
        inFlight = null;
      });
      return inFlight;
    },
    async embedQuery(query) {
      const text = query.trim();
      if (text === '') return null;
      const cached = queryCache.get(text);
      if (cached !== undefined) {
        queryCache.delete(text);
        queryCache.set(text, cached);
        return cached;
      }
      const vectors = await requestEmbeddings([text], 'query');
      if (vectors === null) return null;
      const vector = vectors[0]!;
      queryCache.set(text, vector);
      if (queryCache.size > QUERY_CACHE_LIMIT) {
        const oldest = queryCache.keys().next().value;
        if (oldest !== undefined) queryCache.delete(oldest);
      }
      return vector;
    },
    stats() {
      return { ...stats };
    },
  };
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
