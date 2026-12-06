// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * BFCL multi_turn_base 真跑基准（第六十三轮）
 *
 * 干什么：把 Berkerley Function Calling Leaderboard 的多轮题交给真模型跑，按官方
 * possible_answer 的 ground_truth 判分（每轮 tool_calls 集合是否与标准答案一致）。
 *
 * 不干什么：不做 BFCL 官方的「状态执行校验」（那要跑 Python 的 func_source_code，
 * 逐轮执行工具并比对最终状态）。所以这里得到的是**轮级工具选择准确率**，比官方
 * 分数偏宽松，读数里已标注。
 *
 * 数据自取：首次运行会自动从 gorilla 仓库拉题面、函数文档与标准答案到 BFCL_DATA_DIR。
 *
 * 用法：
 *   BFCL_LIMIT=40 BFCL_CONC=2 node fc-bench/bfcl-multi-turn-bench.mjs
 *   BFCL_MODEL=xxx 可换模型（默认 ernie free 档，走 OPENROUTER_API_KEY）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIR = process.env.BFCL_DATA_DIR || path.join(__dirname, 'bfcl-data');
const ENV_FILE = `${ROOT}/apps/ai-service/.env`;

function loadEnv(p) {
  if (!fs.existsSync(p)) return {};
  return Object.fromEntries(
    fs.readFileSync(p, 'utf8').split('\n').filter((l) => /^[A-Za-z_][A-Za-z0-9_]*=/.test(l))
      .map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim()]; }),
  );
}
const env = loadEnv(ENV_FILE);
// 进程环境优先于 .env：CI/本地换供应商（OpenRouter / NVIDIA / 中转）时不改生产 .env。
const KEY = process.env.OPENROUTER_API_KEY || env.OPENROUTER_API_KEY;
const BASE = (
  process.env.OPENROUTER_API_BASE || env.OPENROUTER_API_BASE || 'https://openrouter.ai/api/v1'
).replace(/\/$/, '');
const MODEL = process.env.BFCL_MODEL || 'baidu/ernie-5.5-flash-preview:free';
// 通道链（2026-12-06）：BFCL_ENDPOINTS="base|key|model,base|key|model"。
// 同一个模型可以挂多个上游；主通道 429/5xx/404 时自动切下一条，避免上游抖动
// 把对照打碎（企业多轮那次上游 503，只能降级换模型，读数就没法直接比）。
const ENDPOINTS = (() => {
  const raw = (process.env.BFCL_ENDPOINTS || '').trim()
  if (!raw) return [{ base: BASE, key: KEY, model: MODEL, label: MODEL }]
  return raw
    .split(',')
    .map((entry) => {
      const [base, key, model] = entry.split('|')
      return {
        base: String(base || '').replace(/\/$/, ''),
        key: key || KEY,
        model: model || MODEL,
        label: model || MODEL,
      }
    })
    .filter((entry) => entry.base)
})()
let activeEndpoint = 0
let endpointSwitches = 0
const LIMIT = Number(process.env.BFCL_LIMIT || 20);
const CONC = Number(process.env.BFCL_CONC || 2);
const MAX_TOKENS = Number(process.env.BFCL_MAX_TOKENS || 1024);
// 免费档常有硬性 RPM 限制：串行 + 最小间隔，避免 4 次退避后仍被 429 打成 ERR。
const MIN_INTERVAL = Number(process.env.BFCL_MIN_INTERVAL_MS || 0);
let nextSlotAt = 0;
async function throttle() {
  if (!MIN_INTERVAL) return;
  const now = Date.now();
  const wait = Math.max(0, nextSlotAt - now);
  nextSlotAt = Math.max(now, nextSlotAt) + MIN_INTERVAL;
  if (wait) await new Promise((res) => setTimeout(res, wait));
}

const GH = 'https://raw.githubusercontent.com/ShishirPatil/gorilla/main/berkeley-function-call-leaderboard/bfcl_eval/data';
const DOCS = ['gorilla_file_system', 'math_api', 'message_api', 'posting_api', 'ticket_api', 'trading_bot', 'travel_booking', 'vehicle_control'];

async function ensureData() {
  fs.mkdirSync(path.join(DIR, 'func_doc'), { recursive: true });
  const must = [
    ['BFCL_v4_multi_turn_base.json', `${GH}/BFCL_v4_multi_turn_base.json`],
    ['possible_answer_multi_turn_base.json', `${GH}/possible_answer/BFCL_v4_multi_turn_base.json`],
    ...DOCS.map((d) => [`func_doc/${d}.json`, `${GH}/multi_turn_func_doc/${d}.json`]),
  ];
  for (const [rel, url] of must) {
    const p = path.join(DIR, rel);
    if (fs.existsSync(p) && fs.statSync(p).size > 0) continue;
    const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`拉取失败 ${rel}: HTTP ${r.status}`);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, await r.text());
  }
}

const readJsonl = (p) => fs.readFileSync(p, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));

const TYPE_MAP = { dict: 'object', tuple: 'array', float: 'number', int: 'integer', bool: 'boolean', list: 'array' };
function fixNode(node) {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map(fixNode);
  const out = {};
  for (const [k, v] of Object.entries(node)) {
    if (k === 'type' && typeof v === 'string') { const m = TYPE_MAP[v]; if (m) out.type = m; continue; }
    out[k] = fixNode(v);
  }
  if (out.type === 'array' && !out.items) out.items = { type: 'string' };
  if (out.type === 'object' && !out.properties) out.properties = {};
  return out;
}

const CLASSDOC = {
  GorillaFileSystem: 'gorilla_file_system', MathAPI: 'math_api', MessageAPI: 'message_api',
  TwitterAPI: 'posting_api', TicketAPI: 'ticket_api', TradingBot: 'trading_bot',
  TravelAPI: 'travel_booking', VehicleControlAPI: 'vehicle_control',
};

const docCache = {};
function toolsOf(classes) {
  const out = [];
  for (const c of classes || []) {
    const doc = CLASSDOC[c];
    if (!doc) continue;
    docCache[doc] ??= readJsonl(path.join(DIR, 'func_doc', `${doc}.json`));
    for (const f of docCache[doc]) {
      out.push({ type: 'function', function: { name: f.name, description: f.description, parameters: fixNode(f.parameters) } });
    }
  }
  return out;
}

function parseTruth(s) {
  const m = /^([A-Za-z_][A-Za-z0-9_]*)(?:\((.*)\))?$/.exec(s.trim());
  if (!m) return null;
  const args = {};
  const body = m[2] ?? '';
  if (body.trim()) {
    const re = /([A-Za-z_][A-Za-z0-9_]*)=('[^']*'|"[^"]*"|[^,]+)/g;
    let hit;
    while ((hit = re.exec(body))) args[hit[1]] = hit[2].replace(/^['"]|['"]$/g, '').trim();
  }
  return { name: m[1], args };
}

const norm = (v) => String(v ?? '').replace(/^['"]|['"]$/g, '').trim();

function roundMatch(calls, truth) {
  const want = truth.map(parseTruth).filter(Boolean);
  if (calls.length !== want.length) return false;
  const left = [...want];
  for (const c of calls) {
    const i = left.findIndex((w) => {
      if (w.name !== c.name) return false;
      const keys = Object.keys(w.args);
      const mine = c.args || {};
      if (keys.length !== Object.keys(mine).length) return false;
      return keys.every((k) => norm(w.args[k]) === norm(mine[k]));
    });
    if (i < 0) return false;
    left.splice(i, 1);
  }
  return left.length === 0;
}

const USE_STREAM = process.env.BFCL_STREAM === '1'

/** 把 OpenAI SSE 帧聚合成一个 chat.completion（账号池非流式入口会丢 tool_calls，必须走流式）。 */
function aggregateSse(text, fallbackModel = MODEL) {
  let content = ''
  let reasoning = ''
  let finishReason = null
  let usage = null
  let model = fallbackModel
  const calls = new Map()
  for (const line of text.split('\n')) {
    const s = line.trim()
    if (!s.startsWith('data:')) continue
    const payload = s.slice(5).trim()
    if (!payload || payload === '[DONE]') continue
    let chunk
    try { chunk = JSON.parse(payload) } catch { continue }
    if (chunk.model) model = chunk.model
    if (chunk.usage) usage = chunk.usage
    const choice = chunk.choices?.[0]
    if (!choice) continue
    if (choice.finish_reason) finishReason = choice.finish_reason
    const delta = choice.delta || choice.message || {}
    if (typeof delta.content === 'string') content += delta.content
    if (typeof delta.reasoning_content === 'string') reasoning += delta.reasoning_content
    for (let i = 0; i < (delta.tool_calls || []).length; i += 1) {
      const tc = delta.tool_calls[i] || {}
      const idx = typeof tc.index === 'number' ? tc.index : i
      const slot = calls.get(idx) || { id: '', type: 'function', name: '', args: '' }
      if (tc.id) slot.id = tc.id
      if (tc.type) slot.type = tc.type
      if (tc.function?.name) slot.name = tc.function.name
      if (typeof tc.function?.arguments === 'string') slot.args += tc.function.arguments
      calls.set(idx, slot)
    }
  }
  const message = { role: 'assistant', content }
  if (reasoning) message.reasoning_content = reasoning
  if (calls.size) {
    message.tool_calls = [...calls.entries()].sort((a, b) => a[0] - b[0]).map(([, s]) => ({
      id: s.id || 'call_0', type: s.type || 'function',
      function: { name: s.name, arguments: s.args },
    }))
  }
  return { model, choices: [{ index: 0, message, finish_reason: finishReason || 'stop' }], usage }
}

async function chat(messages, tools) {
  const attempts = Math.max(4, ENDPOINTS.length * 2)
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const endpoint = ENDPOINTS[activeEndpoint] ?? ENDPOINTS[0]
    const body = { model: endpoint.model, messages, tools, tool_choice: 'auto', temperature: 0, max_tokens: MAX_TOKENS }
    if (USE_STREAM) body.stream = true
    await throttle();
    let r
    try {
      r = await fetch(`${endpoint.base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${endpoint.key}` },
        body: JSON.stringify(body),
        // 没有超时的 fetch 一旦连接挂住就永不返回，整批会被一条卡死。
        signal: AbortSignal.timeout(120000),
      })
    } catch (netErr) {
      // 连接级失败（端口死、DNS、超时）同样切下一条上游；没有备用就如实抛出。
      if (ENDPOINTS.length > 1) {
        activeEndpoint = (activeEndpoint + 1) % ENDPOINTS.length
        endpointSwitches += 1
        continue
      }
      throw netErr
    }
    if (r.ok) {
      const text = await r.text()
      if (USE_STREAM) return aggregateSse(text, endpoint.model)
      return JSON.parse(text)
    }
    if ((r.status === 429 || r.status >= 500 || r.status === 404) && ENDPOINTS.length > 1) {
      // 切通道不算一次退避：先把同一模型的其他上游轮一遍，再决定退避。
      activeEndpoint = (activeEndpoint + 1) % ENDPOINTS.length
      endpointSwitches += 1
      continue
    }
    if (r.status === 429 || r.status >= 500) {
      await new Promise((res) => setTimeout(res, Math.min(20000, 2000 * 2 ** attempt)));
      continue;
    }
    throw new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 160)}`);
  }
  throw new Error('rate-limited after all attempts');
}

const safeParse = (s) => { try { return JSON.parse(s || '{}') } catch { return {} } };

// 状态机（2026-12-03）：工具返回真实输出，并按回合结束后的文件系统状态评分。
// 这是把“调用集合字符串相等”升级成“状态执行校验”的最小实现。
import { applyCall, cloneState, createState, statesEqual } from './lib/gorilla-fs.mjs'

// ground_truth 是 Python 调用串：既有 cd(folder='workspace')，也有 sort('a.pdf') 这种位置参数。
const POSITIONAL = {
  cd: ['folder'], mkdir: ['dir_name'], touch: ['file_name'], mv: ['source', 'destination'],
  cp: ['source', 'destination'], rm: ['file_name'], cat: ['file_name'], echo: ['content', 'file_name'],
  grep: ['file_name', 'pattern'], sort: ['file_name'], tail: ['file_name', 'lines'],
  diff: ['file_name1', 'file_name2'], find: ['name'], pwd: [], ls: ['a'],
}
function parseGtCall(call) {
  const m = String(call).match(/^([A-Za-z0-9_]+)\((.*)\)$/s)
  if (!m) return null
  const [, name, raw] = m
  const body = raw.trim()
  if (!body) return { name, args: {} }
  if (body.includes('=')) {
    return { name, args: safeParse(`{${body.replace(/'/g, '"')}}`) }
  }
  const values = [...body.matchAll(/'([^']*)'|"([^"]*)"|([^,]+)/g)]
    .map((x) => (x[1] ?? x[2] ?? x[3] ?? '').trim())
    .filter((x) => x !== '')
  const keys = POSITIONAL[name] ?? []
  const args = {}
  values.forEach((v, i) => { if (keys[i]) args[keys[i]] = v })
  return { name, args }
}

await ensureData();

const items = readJsonl(path.join(DIR, 'BFCL_v4_multi_turn_base.json'));
const answers = readJsonl(path.join(DIR, 'possible_answer_multi_turn_base.json'));
const gtById = Object.fromEntries(answers.map((a) => [a.id, a.ground_truth]));
const picked = items.slice(0, LIMIT);

const results = [];
let idx = 0;

async function worker() {
  while (idx < picked.length) {
    const my = idx; idx += 1;
    const item = picked[my];
    const gt = gtById[item.id];
    const messages = [];
    const tools = toolsOf(item.involved_classes);
    const rounds = [];
    const baseState = createState(item.initial_config);
    const actualState = cloneState(baseState);
    const expectedState = cloneState(baseState);
    let passed = 0;
    try {
      for (let t = 0; t < item.question.length; t += 1) {
        for (const msg of item.question[t]) messages.push({ role: msg.role, content: msg.content });
        const resp = await chat(messages, tools);
        const msgOut = resp.choices?.[0]?.message ?? {};
        const rawCalls = (msgOut.tool_calls || []).map((tc) => ({ name: tc.function?.name ?? '', args: safeParse(tc.function?.arguments) }));
        // 期望状态：把官方 ground_truth 依次应用；实际状态：把模型调用依次应用。
        for (const call of gt?.[t] ?? []) {
          const parsed = parseGtCall(call);
          if (parsed) applyCall(expectedState, parsed.name, parsed.args);
        }
        const toolOutputs = [];
        for (const call of rawCalls) {
          const result = applyCall(actualState, call.name, call.args);
          toolOutputs.push(result.output);
        }
        const callsOk = gt?.[t] ? roundMatch(rawCalls, gt[t]) : false;
        const stateOk = statesEqual(actualState, expectedState);
        // 防“空调用也满分”：有标准答案的回合，模型一个工具都没调不能算状态通过。
        const ok = stateOk && (rawCalls.length > 0 || (gt?.[t] ?? []).length === 0);
        if (ok) passed += 1;
        rounds.push({ turn: t, ok, stateOk, callsOk, calls: rawCalls, truth: gt?.[t] ?? [] });
        messages.push({
          role: 'assistant', content: msgOut.content ?? '',
          tool_calls: (msgOut.tool_calls || []).map((tc, i) => ({
            id: tc.id ?? `c${t}_${i}`, type: 'function',
            function: { name: tc.function?.name ?? '', arguments: tc.function?.arguments ?? '{}' },
          })),
        });
        for (let i = 0; i < (msgOut.tool_calls || []).length; i += 1) {
          const tc = msgOut.tool_calls[i];
          messages.push({ role: 'tool', tool_call_id: tc.id ?? `c${t}_${i}`, content: toolOutputs[i] ?? 'ok' });
        }
      }
    } catch (e) {
      rounds.push({ turn: rounds.length, ok: false, error: String(e && e.message).slice(0, 160) });
    }
    results.push({ id: item.id, turns: item.question.length, passed, error: rounds.find((r) => r.error)?.error, rounds });
    // 增量落盘：中途被限流拖死也只是少几条，不会整批归零。
    fs.writeFileSync(path.join(DIR, 'bfcl-mt-partial.json'), JSON.stringify({ done: results.length, results }, null, 2));
    console.log(`${results.length}/${picked.length} ${item.id} ${passed}/${item.question.length}${rounds.find((r) => r.error) ? ' ERR' : ''}`);
  }
}

const t0 = Date.now();
await Promise.all(Array.from({ length: Math.min(CONC, picked.length) }, () => worker()));
const elapsedMs = Date.now() - t0;

const totalTurns = results.reduce((a, r) => a + (r.turns || 0), 0);
const passedTurns = results.reduce((a, r) => a + (r.passed || 0), 0);
const fullPass = results.filter((r) => r.passed === r.turns && r.turns > 0).length;

const out = {
  bench: 'bfcl-multi-turn-base',
  model: MODEL,
  endpoints: ENDPOINTS.map((entry) => entry.label),
  endpointSwitches,
  scope: '回合结束后的文件系统状态与官方 ground_truth 状态相等（含 cwd/目录/文件内容）；callsOk 为调用集合精确匹配，仅诊断用',
  startedAt: new Date().toISOString(),
  elapsedMs,
  items: results.length,
  plannedItems: picked.length,
  totalTurns,
  passedTurns,
  turnAccuracy: totalTurns ? Number((passedTurns / totalTurns).toFixed(4)) : 0,
  fullItemPass: fullPass,
  itemAccuracy: results.length ? Number((fullPass / results.length).toFixed(4)) : 0,
  rateLimitedItems: results.filter((r) => r.error).length,
  results,
};
const file = path.join(DIR, `bfcl-mt-${Date.now()}.json`);
fs.writeFileSync(file, JSON.stringify(out, null, 2));
console.log(`\nitems=${results.length}/${picked.length} turnsPass=${passedTurns}/${totalTurns} (${out.turnAccuracy}) fullPass=${fullPass} rateLimited=${out.rateLimitedItems} in ${elapsedMs}ms`);
console.log('->', file);
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
