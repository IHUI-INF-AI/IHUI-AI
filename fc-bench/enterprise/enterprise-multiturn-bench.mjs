// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 中文企业多轮状态评测：每一轮都执行模型真实 tool_calls 到内存状态，再用期望断言判状态推进。
// 用法：MODEL=glm-5.4 LIMIT=12 CONC=2 node fc-bench/enterprise/enterprise-multiturn-bench.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname);
const tools = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools.json'), 'utf8'));
const cases = JSON.parse(
  fs.readFileSync(path.join(ROOT, process.env.CASES || 'multiturn-cases.json'), 'utf8'),
);
const MODEL = process.env.MODEL || 'glm-5.4';
const BASE = (process.env.OPENROUTER_API_BASE || 'http://127.0.0.1:8802/v1').replace(/\/$/, '');
const LIMIT = Number(process.env.LIMIT || cases.length);
const OFFSET = Math.max(0, Number(process.env.CASES_OFFSET || 0));
const CONC = Math.max(1, Number(process.env.CONC || 2));
const MIN_INTERVAL_MS = Math.max(0, Number(process.env.MIN_INTERVAL_MS || 0));
const TIMEOUT_MS = Number(process.env.TIMEOUT_MS || 120000);
const MAX_TOKENS = Number(process.env.MAX_TOKENS || 2048);
const PTC_MODE = String(process.env.PTC_MODE || 'off').trim().toLowerCase();
const OUT = process.env.OUT || path.join(ROOT, `enterprise-multiturn-${Date.now()}.json`);
const PLAN_TOOL = {
  name: 'run_tool_plan',
  description: '把多个只读步骤编排成一次计划调用，步骤按顺序执行',
  parameters: {
    type: 'object',
    properties: {
      steps: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            tool: { type: 'string', enum: tools.map((t) => t.name) },
            arguments: { type: 'object' },
          },
          required: ['tool'],
        },
      },
    },
    required: ['steps'],
  },
};
const toolPayload = (PTC_MODE === 'off' ? tools : [...tools, PLAN_TOOL]).map((t) => ({
  type: 'function',
  function: t,
}));

// 与 apps/ai-service/app/services/ptc_policy.py 的 should_force_plan 同口径：
// 至少 3 个动作词、无写操作词，且出现顺承连接词或两项以上枚举。
// 这里只用于评测强制组，产品侧判据仍以 Python 单一真相源为准。
const PTC_ACTION_WORDS = ['查', '读', '列', '搜', '看', '找', '打开', '统计', '对比', '汇总', '提取', '检索'];
const PTC_CONNECTORS = ['先', '再', '然后', '接着', '同时', '并且', '顺便', '之后'];
const PTC_WRITE_WORDS = ['写', '改', '创建', '新建', '删除', '移除', '发送', '保存', '生成', '导出', '提交', '更新', '下单', '支付', '审批', '发布', '上传', '下载'];

function actionHits(text) {
  return PTC_ACTION_WORDS.reduce((sum, word) => sum + String(text).split(word).length - 1, 0);
}

function shouldForcePlan(text) {
  const s = String(text || '').trim();
  if (s.length < 8) return false;
  if (PTC_WRITE_WORDS.some((word) => s.includes(word))) return false;
  if (actionHits(s) < 3) return false;
  if (PTC_CONNECTORS.some((word) => s.includes(word))) return true;
  const enumHits = ['1.', '2.', '3.', '①', '②', '③', '、'].reduce(
    (sum, mark) => sum + s.split(mark).length - 1,
    0,
  );
  return enumHits >= 2;
}

function loadKey() {
  if (process.env.OPENROUTER_API_KEY) return process.env.OPENROUTER_API_KEY;
  const file = process.env.RELAY_KEY_FILE || 'C:/IHUI-AI/.DevEnv/Temp/relay_eval_key.json';
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  return `${raw.key}.${raw.secret}`;
}
const API_KEY = loadKey();

function initialState() {
  return {
    schedule: [],
    documents: {},
    spreadsheets: {},
    approvals: {},
    expenses: {},
    contracts: {},
    tickets: {},
    seq: { EVT: 0, DOC: 0, SHEET: 0, APR: 0, EXP: 0, CON: 0, TKT: 0 },
  };
}

function nextId(state, prefix) {
  state.seq[prefix] += 1;
  return `${prefix}-${state.seq[prefix]}`;
}

function colIndex(letters) {
  let n = 0;
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function parseRange(range) {
  const match = String(range || '').toUpperCase().match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
  if (!match) throw new Error(`不支持的 range: ${range}`);
  const [, c1, r1, c2, r2] = match;
  return {
    c1: colIndex(c1),
    r1: Number(r1) - 1,
    c2: colIndex(c2),
    r2: Number(r2) - 1,
  };
}

function cellName(c, r) {
  let letters = '';
  let n = c + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return `${letters}${r + 1}`;
}

const STATIC = {
  customers: [{ customer_id: 'C-100', name: '长春智汇', region: '东北' }],
  orders: [{ order_id: 'O-1', customer_id: 'C-100', status: 'paid', date: '2026-11-20' }],
  inventory: [{ sku: 'SKU-1', warehouse: '长春仓', qty: 3 }],
};

function applyCall(state, name, args) {
  const a = args && typeof args === 'object' ? args : {};
  if (name === 'run_tool_plan') {
    const steps = Array.isArray(a.steps) ? a.steps : [];
    if (steps.length === 0) return { ok: false, tool: name, error: 'EMPTY_PLAN' };
    const results = steps.map((step) => {
      if (!step || typeof step !== 'object') {
        return { ok: false, error: 'INVALID_STEP' };
      }
      return applyCall(state, String(step.tool || ''), step.arguments || {});
    });
    return { ok: results.every((r) => r && r.ok !== false), tool: name, results };
  }
  if (name === 'schedule_event') {
    const event_id = nextId(state, 'EVT');
    state.schedule.push({
      event_id,
      event_title: a.event_title,
      start_time: a.start_time,
      duration_minutes: a.duration_minutes,
      location: a.location,
      attendees: Array.isArray(a.attendees) ? a.attendees : [],
      status: 'confirmed',
    });
    return { ok: true, tool: name, event_id };
  }
  if (name === 'list_schedule') {
    const date = String(a.date || '');
    return { ok: true, tool: name, events: state.schedule.filter((e) => String(e.start_time).startsWith(date)) };
  }
  if (name === 'update_schedule') {
    const event = state.schedule.find((e) => e.event_id === a.event_id);
    if (!event) return { ok: false, tool: name, error: 'EVENT_NOT_FOUND' };
    if (a.start_time) event.start_time = a.start_time;
    if (a.location) event.location = a.location;
    return { ok: true, tool: name, event_id: event.event_id };
  }
  if (name === 'create_document') {
    const document_id = nextId(state, 'DOC');
    state.documents[document_id] = {
      document_id,
      title: a.title,
      content: a.content,
      folder: a.folder,
      version: 1,
    };
    return { ok: true, tool: name, document_id };
  }
  if (name === 'read_document') {
    const doc = state.documents[a.document_id];
    return doc ? { ok: true, tool: name, ...doc } : { ok: false, tool: name, error: 'DOCUMENT_NOT_FOUND' };
  }
  if (name === 'update_document') {
    const doc = state.documents[a.document_id];
    if (!doc) return { ok: false, tool: name, error: 'DOCUMENT_NOT_FOUND' };
    doc.content = a.content;
    doc.version += 1;
    return { ok: true, tool: name, document_id: doc.document_id, version: doc.version };
  }
  if (name === 'create_spreadsheet') {
    const spreadsheet_id = nextId(state, 'SHEET');
    state.spreadsheets[spreadsheet_id] = {
      spreadsheet_id,
      title: a.title,
      sheets: Array.isArray(a.sheet_names) ? a.sheet_names : [],
      cells: {},
    };
    return { ok: true, tool: name, spreadsheet_id };
  }
  if (name === 'write_spreadsheet') {
    const sheet = state.spreadsheets[a.spreadsheet_id];
    if (!sheet) return { ok: false, tool: name, error: 'SPREADSHEET_NOT_FOUND' };
    const range = parseRange(a.range);
    const values = Array.isArray(a.values) ? a.values : [];
    values.forEach((row, ri) => {
      if (!Array.isArray(row)) return;
      row.forEach((value, ci) => {
        const c = range.c1 + ci;
        const r = range.r1 + ri;
        if (c > range.c2 || r > range.r2) return;
        sheet.cells[cellName(c, r)] = value;
      });
    });
    return { ok: true, tool: name, spreadsheet_id: a.spreadsheet_id, range: a.range };
  }
  if (name === 'read_spreadsheet') {
    const sheet = state.spreadsheets[a.spreadsheet_id];
    if (!sheet) return { ok: false, tool: name, error: 'SPREADSHEET_NOT_FOUND' };
    const range = parseRange(a.range);
    const values = [];
    for (let r = range.r1; r <= range.r2; r += 1) {
      const row = [];
      for (let c = range.c1; c <= range.c2; c += 1) row.push(sheet.cells[cellName(c, r)] ?? null);
      values.push(row);
    }
    return { ok: true, tool: name, spreadsheet_id: a.spreadsheet_id, range: a.range, values };
  }
  if (name === 'submit_approval') {
    const request_id = nextId(state, 'APR');
    state.approvals[request_id] = {
      request_id,
      approval_type: a.approval_type,
      title: a.title,
      amount: a.amount,
      reason: a.reason,
      status: 'pending',
    };
    return { ok: true, tool: name, request_id };
  }
  if (name === 'approve_request') {
    const request = state.approvals[a.request_id];
    if (!request) return { ok: false, tool: name, error: 'APPROVAL_NOT_FOUND' };
    request.status = a.decision === 'approve' ? 'approved' : 'rejected';
    request.comment = a.comment;
    return { ok: true, tool: name, request_id: a.request_id, status: request.status };
  }
  if (name === 'list_pending_approvals') {
    return { ok: true, tool: name, approvals: Object.values(state.approvals).filter((x) => x.status === 'pending') };
  }
  if (name === 'create_expense') {
    const expense_id = nextId(state, 'EXP');
    state.expenses[expense_id] = {
      expense_id,
      employee_id: a.employee_id,
      amount: a.amount,
      category: a.category,
      expense_date: a.expense_date,
      description: a.description,
      status: 'draft',
    };
    return { ok: true, tool: name, expense_id };
  }
  if (name === 'submit_expense') {
    const expense = state.expenses[a.expense_id];
    if (!expense) return { ok: false, tool: name, error: 'EXPENSE_NOT_FOUND' };
    expense.status = 'submitted';
    return { ok: true, tool: name, expense_id: a.expense_id, status: 'submitted' };
  }
  if (name === 'query_reimbursement') {
    const month = String(a.month || '');
    return {
      ok: true,
      tool: name,
      expenses: Object.values(state.expenses).filter(
        (x) => x.employee_id === a.employee_id && String(x.expense_date).startsWith(month),
      ),
    };
  }
  if (name === 'create_contract') {
    const contract_id = nextId(state, 'CON');
    state.contracts[contract_id] = {
      contract_id,
      contract_title: a.contract_title,
      counterparty: a.counterparty,
      amount: a.amount,
      start_date: a.start_date,
      end_date: a.end_date,
      status: 'active',
    };
    return { ok: true, tool: name, contract_id };
  }
  if (name === 'query_contract') {
    const contract = state.contracts[a.contract_id];
    return contract ? { ok: true, tool: name, ...contract } : { ok: false, tool: name, error: 'CONTRACT_NOT_FOUND' };
  }
  if (name === 'update_contract') {
    const contract = state.contracts[a.contract_id];
    if (!contract) return { ok: false, tool: name, error: 'CONTRACT_NOT_FOUND' };
    if (typeof a.field !== 'string' || !a.field) return { ok: false, tool: name, error: 'FIELD_REQUIRED' };
    contract[a.field] = a.new_value;
    return { ok: true, tool: name, contract_id: a.contract_id, field: a.field };
  }
  if (name === 'create_ticket') {
    const ticket_id = nextId(state, 'TKT');
    state.tickets[ticket_id] = {
      ticket_id,
      customer_name: a.customer_name,
      issue: a.issue,
      priority: a.priority,
      status: 'open',
      replies: [],
    };
    return { ok: true, tool: name, ticket_id };
  }
  if (name === 'query_ticket') {
    const ticket = state.tickets[a.ticket_id];
    return ticket ? { ok: true, tool: name, ...ticket } : { ok: false, tool: name, error: 'TICKET_NOT_FOUND' };
  }
  if (name === 'reply_ticket') {
    const ticket = state.tickets[a.ticket_id];
    if (!ticket) return { ok: false, tool: name, error: 'TICKET_NOT_FOUND' };
    ticket.replies.push(a.message);
    ticket.status = 'pending_customer';
    return { ok: true, tool: name, ticket_id: a.ticket_id, status: ticket.status };
  }
  if (name === 'query_customers') {
    return {
      ok: true,
      tool: name,
      customers: STATIC.customers.filter(
        (c) => (!a.region || c.region === a.region) && (!a.keyword || c.name.includes(a.keyword)),
      ),
    };
  }
  if (name === 'query_orders') {
    return {
      ok: true,
      tool: name,
      orders: STATIC.orders.filter(
        (o) =>
          (!a.customer_id || o.customer_id === a.customer_id) &&
          (!a.status || o.status === a.status) &&
          (!a.start_date || o.date >= a.start_date),
      ),
    };
  }
  if (name === 'query_inventory') {
    return {
      ok: true,
      tool: name,
      inventory: STATIC.inventory.filter(
        (i) => (!a.sku || i.sku === a.sku) && (!a.warehouse || i.warehouse === a.warehouse),
      ),
    };
  }
  return { ok: false, tool: name, error: `UNKNOWN_TOOL:${name}` };
}

function readPath(root, dotted) {
  return String(dotted)
    .split('.')
    .reduce((value, key) => {
      if (value == null) return undefined;
      // 数组下标：断言常要取 customers.0.name 这类具体元素。
      if (/^\d+$/.test(key) && Array.isArray(value)) return value[Number(key)];
      // tickets 是 id 键对象，用例写 tickets.length；数组与对象都按“元素个数”解释。
      if (key === 'length') {
        if (Array.isArray(value)) return value.length;
        if (typeof value === 'object') return Object.keys(value).length;
      }
      return value[key];
    }, root);
}

function checkAssertion(state, assertion) {
  const actual = readPath(state, assertion.path);
  const norm = (value) => String(value).replace(/\s+/g, '');
  if (Object.prototype.hasOwnProperty.call(assertion, 'equals')) {
    if (JSON.stringify(actual) !== JSON.stringify(assertion.equals)) {
      return `${assertion.path}: 期望 ${JSON.stringify(assertion.equals)} 实际 ${JSON.stringify(actual)}`;
    }
  }
  if (Object.prototype.hasOwnProperty.call(assertion, 'contains')) {
    // 中文地点/标题常被模型补空格（“3 楼会议室” vs “3楼会议室”），比较前去掉空白。
    if (typeof actual !== 'string' || !norm(actual).includes(norm(assertion.contains))) {
      return `${assertion.path}: 期望包含 ${JSON.stringify(assertion.contains)} 实际 ${JSON.stringify(actual)}`;
    }
  }
  if (Object.prototype.hasOwnProperty.call(assertion, 'notContains')) {
    // 否定型断言：记住“不要表格/不要编号”这类偏好，只能验回复里没有该形态。
    if (typeof actual === 'string' && norm(actual).includes(norm(assertion.notContains))) {
      return `${assertion.path}: 期望不含 ${JSON.stringify(assertion.notContains)} 实际 ${JSON.stringify(actual)}`;
    }
  }
  return null;
}

let lastCall = 0;
async function throttle() {
  if (!MIN_INTERVAL_MS) return;
  const wait = lastCall + MIN_INTERVAL_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
}

async function callModel(messages, forcePlan = false) {
  await throttle();
  const started = Date.now();
  let res;
  try {
    res = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${API_KEY}` },
      body: JSON.stringify({
        model: MODEL,
        messages,
        tools: toolPayload,
        tool_choice: forcePlan
          ? { type: 'function', function: { name: 'run_tool_plan' } }
          : 'auto',
        temperature: 0,
        max_tokens: MAX_TOKENS,
        stream: false,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    return {
      status: 0,
      body: null,
      text: `${error?.name || 'FETCH_ERROR'}: ${error?.message || error}`,
      duration: Date.now() - started,
    };
  }
  const text = await res.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {}
  return { status: res.status, body, text, duration: Date.now() - started };
}

async function runCase(testCase) {
  const state = initialState();
  const messages = [
    {
      role: 'system',
      content:
        '你是企业办公助手。必须调用最合适的工具完成用户请求；参数按 schema 填全，不要编造工具。' +
        '多轮对话里要沿用上一轮工具返回的 id，不要自己编 id。',
    },
  ];
  const turnResults = [];
  let infra = false;
  for (let index = 0; index < testCase.turns.length; index += 1) {
    const turn = testCase.turns[index];
    messages.push({ role: 'user', content: turn.prompt });
    const started = Date.now();
    const forcePlan = PTC_MODE === 'forced' && shouldForcePlan(turn.prompt);
    const response = await callModel(messages, forcePlan);
    if (response.status !== 200 || !response.body?.choices?.[0]?.message) {
      infra = true;
      turnResults.push({
        index,
        prompt: turn.prompt,
        ptcForced: forcePlan,
        pass: false,
        infra: true,
        error: `HTTP ${response.status}: ${(response.body?.message || response.text).slice(0, 200)}`,
        duration: response.duration,
      });
      break;
    }
    const message = response.body.choices[0].message;
    const reply = String(message.content || '');
    state.reply = reply;
    const calls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
    if (!calls.length) {
      // textOnly 回合：记忆写入/纯文本汇报本来就不该有工具调用，
      // 此时用 reply 断言验收；非 textOnly 仍按“该调没调”判失败。
      const assertionErrors = (turn.textOnly ? turn.assertions || [] : [])
        .map((assertion) => checkAssertion(state, assertion))
        // checkAssertion 用 null 表示“这条通过”，不能把 null 当成错误计数。
        .filter(Boolean);
      const textOk = Boolean(turn.textOnly) && assertionErrors.length === 0;
      turnResults.push({
        index,
        prompt: turn.prompt,
        ptcForced: forcePlan,
        pass: textOk,
        infra: false,
        actualTools: [],
        expectTool: turn.expectTool,
        textOnly: Boolean(turn.textOnly),
        reply,
        assertionErrors,
        error: textOk ? null : '没有返回 tool_calls',
        duration: Date.now() - started,
      });
      messages.push({ role: 'assistant', content: reply });
      continue;
    }
    const actualTools = [];
    const toolResults = [];
    for (const call of calls) {
      const name = call.function?.name || '';
      actualTools.push(name);
      let args = null;
      try {
        args = call.function?.arguments ? JSON.parse(call.function.arguments) : {};
      } catch {
        args = {};
      }
      const result = applyCall(state, name, args);
      // 查询类工具只返回结果、不改状态；把最后一个结果挂到 state.lastResult，
      // 记忆/查询维度才能用断言验收（path = lastResult.customers.0.name）。
      state.lastResult = result;
      toolResults.push({ name, args, result });
      messages.push({ role: 'tool', tool_call_id: call.id, name, content: JSON.stringify(result) });
    }
    messages.splice(messages.length - calls.length, 0, {
      role: 'assistant',
      content: message.content || '',
      tool_calls: calls,
    });
    const assertionErrors = [];
    for (const assertion of turn.assertions || []) {
      const error = checkAssertion(state, assertion);
      if (error) assertionErrors.push(error);
    }
    const leafTools = toolResults.flatMap((r) =>
      Array.isArray(r.result?.results)
        ? r.result.results.map((x) => String(x?.tool || ''))
        : [r.name],
    );
    const leafResults = toolResults.flatMap((r) =>
      Array.isArray(r.result?.results) ? r.result.results : [r.result],
    );
    const leafOk = leafResults.every((r) => !(r && typeof r === 'object' && r.ok === false));
    // 错误恢复回合：故意让工具报错（如更新不存在的文档），这时"全部成功"反而是
    // 判据没造对；expectError 把这一回合的通过条件反转成"至少有一个 ok=false"。
    const leafHasError = leafResults.some((r) => r && typeof r === 'object' && r.ok === false);
    // expectError 回合只要求"确实吃到了一个错误"：模型先读后写、或先查再改都是正常
    // 探测行为，不能因为它多调了一个只读工具就判失败。
    const toolOk = turn.expectError
      ? leafHasError
      : (actualTools.includes(turn.expectTool) || leafTools.includes(turn.expectTool)) && leafOk;
    turnResults.push({
      index,
      prompt: turn.prompt,
      ptcForced: forcePlan,
      pass: toolOk && assertionErrors.length === 0,
      infra: false,
      expectTool: turn.expectTool,
      actualTools,
      leafTools,
      planUsed: actualTools.includes('run_tool_plan'),
      toolOk,
      assertionErrors,
      toolResults,
      duration: Date.now() - started,
    });
    if (!toolOk) break;
  }
  return {
    id: testCase.id,
    domain: testCase.domain,
    pass: !infra && turnResults.length === testCase.turns.length && turnResults.every((t) => t.pass),
    infra,
    turns: testCase.turns.length,
    passedTurns: turnResults.filter((t) => t.pass).length,
    turnResults,
  };
}

const selected = cases.slice(OFFSET, OFFSET + LIMIT);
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
const totalTurns = results.reduce((sum, r) => sum + r.turns, 0);
const passedTurns = results.reduce((sum, r) => sum + r.passedTurns, 0);
const forcedTurns = results.reduce(
  (sum, r) => sum + r.turnResults.filter((t) => t.ptcForced).length,
  0,
);
const planTurns = results.reduce(
  (sum, r) => sum + r.turnResults.filter((t) => t.planUsed).length,
  0,
);
const byDomain = {};
for (const r of valid) {
  const bucket = (byDomain[r.domain] ||= { cases: 0, pass: 0, turns: 0, passedTurns: 0 });
  bucket.cases += 1;
  bucket.turns += r.turns;
  bucket.passedTurns += r.passedTurns;
  if (r.pass) bucket.pass += 1;
}
const summary = {
  model: MODEL,
  base: BASE,
  totalCases: results.length,
  validCases: valid.length,
  fullPass: pass.length,
  fullPassRate: valid.length ? pass.length / valid.length : null,
  totalTurns,
  passedTurns,
  turnPassRate: totalTurns ? passedTurns / totalTurns : null,
  infraFailures: infra.length,
  ptcMode: PTC_MODE,
  forcedTurns,
  planTurns,
  generatedAt: new Date().toISOString(),
  byDomain: Object.fromEntries(
    Object.entries(byDomain).map(([k, v]) => [
      k,
      { ...v, fullPassRate: v.cases ? v.pass / v.cases : null, turnPassRate: v.turns ? v.passedTurns / v.turns : null },
    ]),
  ),
  results,
};
fs.writeFileSync(OUT, JSON.stringify(summary, null, 2), 'utf8');
console.log(JSON.stringify({ ...summary, results: undefined }, null, 2));
console.log(`\n结果已写入 ${OUT}`);
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
