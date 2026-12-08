// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 中文企业单轮工具调用评测：工具选择 + 关键参数匹配。
// 用法：MODEL=glm-5.4 LIMIT=200 CONC=4 node fc-bench/enterprise/enterprise-bench.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname);
const tools = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools.json'), 'utf8'));
const cases = JSON.parse(fs.readFileSync(path.join(ROOT, 'cases.json'), 'utf8'));
const MODEL = process.env.MODEL || 'glm-5.4';
const BASE = (process.env.OPENROUTER_API_BASE || 'http://127.0.0.1:8802/v1').replace(/\/$/, '');
const LIMIT = Number(process.env.LIMIT || cases.length);
const CONC = Math.max(1, Number(process.env.CONC || 4));
const MIN_INTERVAL_MS = Math.max(0, Number(process.env.MIN_INTERVAL_MS || 0));
const TIMEOUT_MS = Number(process.env.TIMEOUT_MS || 120000);
const OUT = process.env.OUT || path.join(ROOT, `enterprise-${Date.now()}.json`);

function loadKey() {
  if (process.env.OPENROUTER_API_KEY) return process.env.OPENROUTER_API_KEY;
  const file = process.env.RELAY_KEY_FILE || 'C:/IHUI-AI/.DevEnv/Temp/relay_eval_key.json';
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  return `${raw.key}.${raw.secret}`;
}
const API_KEY = loadKey();

const toolPayload = tools.map((t) => ({ type: 'function', function: t }));

function normalize(value) {
  if (typeof value === 'number') return String(value);
  // 中文里的空格常是排版差异（"3 楼" vs "3楼"），判定时折叠，不把排版当能力。
  if (typeof value === 'string') return value.replace(/\s+/g, '');
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalize(v)]));
  }
  return value;
}
const EXACT_KEYS = new Set([
  'priority', 'decision', 'status', 'field',
  'start_time', 'date', 'month', 'start_date', 'end_date', 'expense_date',
  'sku', 'warehouse', 'customer_id', 'employee_id', 'document_id',
  'request_id', 'expense_id', 'contract_id', 'ticket_id', 'spreadsheet_id', 'range',
]);
function bigrams(text) {
  const clean = text.replace(/[\s，。！？、；：,.!?;:"'“”‘’（）()]/g, '');
  const out = new Set();
  for (let i = 0; i < clean.length - 1; i += 1) out.add(clean.slice(i, i + 2));
  return out;
}
function textMatches(want, got) {
  if (got.includes(want) || want.includes(got)) return true;
  const expected = bigrams(want);
  if (!expected.size) return false;
  const actual = bigrams(got);
  let hit = 0;
  for (const gram of expected) if (actual.has(gram)) hit += 1;
  return hit / expected.size >= 0.6;
}
function argsMatch(expected, actual) {
  if (!actual || typeof actual !== 'object') return { ok: false, reason: 'args 不是对象' };
  const e = normalize(actual);
  for (const [key, rawWant] of Object.entries(expected)) {
    const want = normalize(rawWant);
    if (!(key in e)) return { ok: false, reason: `缺参数 ${key}` };
    const got = e[key];
    if (key === 'warehouse' && typeof got === 'string' && `${got}仓` === want) continue;
    const exact = EXACT_KEYS.has(key) || typeof want !== 'string';
    if (exact) {
      if (JSON.stringify(got) !== JSON.stringify(want)) {
        return { ok: false, reason: `参数 ${key} 期望 ${JSON.stringify(want)} 实际 ${JSON.stringify(got)}` };
      }
      continue;
    }
    // 自由文本允许模型补主语/礼貌语，但关键事实必须能被语义覆盖。
    if (typeof got !== 'string' || !textMatches(want, got)) {
      return { ok: false, reason: `参数 ${key} 未覆盖期望事实 ${JSON.stringify(want)}，实际 ${JSON.stringify(got)}` };
    }
  }
  return { ok: true };
}

let lastCall = 0;
async function throttle() {
  if (!MIN_INTERVAL_MS) return;
  const wait = lastCall + MIN_INTERVAL_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
}

async function runCase(testCase) {
  const started = Date.now();
  await throttle();
  try {
    const res = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${API_KEY}` },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: '你是企业办公助手。必须调用最合适的工具完成用户请求；参数按 schema 填全，不要编造工具。' },
          { role: 'user', content: testCase.prompt },
        ],
        tools: toolPayload,
        tool_choice: 'auto',
        temperature: 0,
        max_tokens: 512,
        stream: false,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await res.text();
    let body = null;
    try { body = JSON.parse(text); } catch {}
    const message = body?.choices?.[0]?.message || {};
    const call = message.tool_calls?.[0];
    const name = call?.function?.name || null;
    let args = null;
    try { args = call?.function?.arguments ? JSON.parse(call.function.arguments) : null; } catch {}
    const duration = Date.now() - started;
    if (res.status !== 200) {
      return { ...testCase, status: res.status, duration, pass: false, infra: true, error: body?.message || text.slice(0, 160) };
    }
    if (!call) {
      return { ...testCase, status: res.status, duration, pass: false, infra: false, actualTool: null, error: '没有返回 tool_calls' };
    }
    if (name !== testCase.expected.tool) {
      return { ...testCase, status: res.status, duration, pass: false, infra: false, actualTool: name, actualArgs: args, error: `工具选错：期望 ${testCase.expected.tool}` };
    }
    const match = argsMatch(testCase.expected.args, args);
    return {
      ...testCase,
      status: res.status,
      duration,
      pass: match.ok,
      infra: false,
      actualTool: name,
      actualArgs: args,
      error: match.ok ? null : match.reason,
    };
  } catch (error) {
    return { ...testCase, status: 0, duration: Date.now() - started, pass: false, infra: true, error: String(error?.message || error).slice(0, 160) };
  }
}

const selected = cases.slice(0, LIMIT);
const results = [];
let cursor = 0;
async function worker() {
  while (cursor < selected.length) {
    const index = cursor++;
    results[index] = await runCase(selected[index]);
  }
}
await Promise.all(Array.from({ length: Math.min(CONC, selected.length) }, worker));

const infra = results.filter((r) => r.infra);
const valid = results.filter((r) => !r.infra);
const pass = valid.filter((r) => r.pass);
const byDomain = {};
for (const r of valid) {
  const bucket = (byDomain[r.domain] ||= { total: 0, pass: 0 });
  bucket.total += 1;
  if (r.pass) bucket.pass += 1;
}
const failures = results.filter((r) => !r.pass).map((r) => ({
  id: r.id,
  domain: r.domain,
  prompt: r.prompt,
  expected: r.expected,
  actualTool: r.actualTool ?? null,
  actualArgs: r.actualArgs ?? null,
  status: r.status,
  infra: r.infra,
  error: r.error,
}));
const summary = {
  model: MODEL,
  base: BASE,
  total: results.length,
  valid: valid.length,
  pass: pass.length,
  passRate: valid.length ? pass.length / valid.length : null,
  infraFailures: infra.length,
  infraRate: results.length ? infra.length / results.length : null,
  avgLatencyMs: valid.length ? Math.round(valid.reduce((s, r) => s + r.duration, 0) / valid.length) : null,
  generatedAt: new Date().toISOString(),
  byDomain: Object.fromEntries(Object.entries(byDomain).map(([k, v]) => [k, { ...v, passRate: v.pass / v.total }])),
  results,
  failures,
};
fs.writeFileSync(OUT, JSON.stringify(summary, null, 2), 'utf8');
console.log(JSON.stringify({ ...summary, results: undefined, failures: undefined }, null, 2));
console.log(`\n结果已写入 ${OUT}`);
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
