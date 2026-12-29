// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局公司身份切换接口抓包（只记录，不自动点击/切换）。
 *
 * 用途：在智汇AI桌面端内置浏览器登录后，运行本脚本，再手动点一次“切换”，
 * 把 /authtax/tax/changeIdentity、/mhzx/api/mh/tpass/changeIdentity 等
 * 请求体、响应状态和响应正文完整落盘，供开发接口级切换客户端。
 *
 * 必须过滤 data: 图片 URL，并把结果写文件；禁止把大段 base64 打到终端。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../package.json', import.meta.url));
const WebSocket = require('ws');

const PORT = Number(process.env.IHUI_CDP_PORT || 9335);
const OUT = process.env.TAX_SWITCH_CAPTURE_OUT || path.join(
  process.env.LOCALAPPDATA || os.tmpdir(),
  'com.ihui.desktop', 'logs', 'tax-switch-capture.json',
);
const DURATION_MS = Number(process.env.TAX_SWITCH_CAPTURE_MS || 60000);
const KEY_RE = /changeIdentity|identitySwitch|authtax|mhzx|tpass.*api/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const target = targets.find((t) => t.type === 'page' && /etax\.jilin|tpass\.jilin/.test(t.url));
if (!target) {
  console.error('未找到税局页面，请先在智汇AI内置浏览器打开电子税务局');
  process.exit(2);
}

const ws = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false });
let seq = 0;
const pending = new Map();
const inflight = new Map();
const rows = [];

ws.on('message', (chunk) => {
  let msg;
  try { msg = JSON.parse(chunk.toString()); } catch { return; }
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
    return;
  }
  if (msg.method === 'Network.requestWillBeSent') {
    const r = msg.params.request;
    if (!/^https?:/i.test(r.url) || !/changeIdentity|identitySwitch|authtax|mhzx|tpass.*api/i.test(r.url)) return;
    const row = {
      at: new Date().toISOString(),
      requestId: msg.params.requestId,
      url: r.url,
      method: r.method,
      postData: r.postData || '',
      status: null,
    };
    inflight.set(msg.params.requestId, row);
    if (KEY_RE.test(r.url)) {
      rows.push(row);
      // 每拿到请求先落一次盘，哪怕后面响应还没回来也不丢。
      fs.mkdirSync(path.dirname(OUT), { recursive: true });
      fs.writeFileSync(OUT, JSON.stringify(rows, null, 2));
      console.log(`[请求] ${r.method} ${r.url}`);
      if (r.postData) console.log(`[请求体] ${r.postData.slice(0, 2000)}`);
    }
  } else if (msg.method === 'Network.responseReceived') {
    const row = inflight.get(msg.params.requestId);
    if (row) row.status = msg.params.response.status;
  } else if (msg.method === 'Network.loadingFinished') {
    const row = inflight.get(msg.params.requestId);
    if (!row) return;
    inflight.delete(msg.params.requestId);
    send('Network.getResponseBody', { requestId: msg.params.requestId }).then((res) => {
      row.responseBody = res.result?.body || '';
      fs.mkdirSync(path.dirname(OUT), { recursive: true });
      fs.writeFileSync(OUT, JSON.stringify(rows, null, 2));
      console.log(`[响应] ${row.status} ${row.url.split('?')[0]} body=${row.responseBody.slice(0, 1000)}`);
    }).catch(() => {});
  }
});

function send(method, params = {}) {
  return new Promise((resolve) => {
    const id = ++seq;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
    setTimeout(() => { if (pending.delete(id)) resolve({}); }, 5000);
  });
}

await new Promise((resolve, reject) => {
  ws.once('open', resolve);
  ws.once('error', reject);
});
await send('Network.enable');
console.log(`已开始监听税局切换接口，${DURATION_MS / 1000} 秒内请手动点一次“切换”。结果落盘：${OUT}`);
await sleep(DURATION_MS);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(rows, null, 2));
console.log(`抓包结束：${rows.length} 条，已保存 ${OUT}`);
ws.close();
process.exit(0);
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
