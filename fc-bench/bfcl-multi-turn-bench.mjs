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
const KEY = env.OPENROUTER_API_KEY;
const BASE = (env.OPENROUTER_API_BASE || 'https://openrouter.ai/api/v1').replace(/\/$/, '');
const MODEL = process.env.BFCL_MODEL || 'baidu/ernie-5.5-flash-preview:free';
const LIMIT = Number(process.env.BFCL_LIMIT || 20);
const CONC = Number(process.env.BFCL_CONC || 2);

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

async function chat(messages, tools) {
  const body = { model: MODEL, messages, tools, tool_choice: 'auto', temperature: 0, max_tokens: 1024 };
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const r = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
      body: JSON.stringify(body),
      // 没有超时的 fetch 一旦连接挂住就永不返回，整批会被一条卡死。
      signal: AbortSignal.timeout(45000),
    });
    if (r.ok) return await r.json();
    if (r.status === 429 || r.status >= 500) {
      await new Promise((res) => setTimeout(res, Math.min(20000, 2000 * 2 ** attempt)));
      continue;
    }
    throw new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 160)}`);
  }
  throw new Error('rate-limited after 4 attempts');
}

const safeParse = (s) => { try { return JSON.parse(s || '{}'); } catch { return {}; } };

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
    let passed = 0;
    try {
      for (let t = 0; t < item.question.length; t += 1) {
        for (const msg of item.question[t]) messages.push({ role: msg.role, content: msg.content });
        const resp = await chat(messages, tools);
        const msgOut = resp.choices?.[0]?.message ?? {};
        const rawCalls = (msgOut.tool_calls || []).map((tc) => ({ name: tc.function?.name ?? '', args: safeParse(tc.function?.arguments) }));
        const ok = gt?.[t] ? roundMatch(rawCalls, gt[t]) : false;
        if (ok) passed += 1;
        rounds.push({ turn: t, ok, calls: rawCalls, truth: gt?.[t] ?? [] });
        messages.push({
          role: 'assistant', content: msgOut.content ?? '',
          tool_calls: (msgOut.tool_calls || []).map((tc, i) => ({
            id: tc.id ?? `c${t}_${i}`, type: 'function',
            function: { name: tc.function?.name ?? '', arguments: tc.function?.arguments ?? '{}' },
          })),
        });
        for (const tc of msgOut.tool_calls || []) messages.push({ role: 'tool', tool_call_id: tc.id ?? `c${t}_0`, content: 'ok' });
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
  scope: '轮级 tool_calls 集合与官方 ground_truth 相等；不含官方状态执行校验',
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
