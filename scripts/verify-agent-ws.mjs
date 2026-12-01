// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生产绿端口 WS 通道复验：/ws/agent/chat 本地执行（人格/流式/落库/计费）
import WebSocket from 'ws'

const BASE = process.env.BASE ?? 'http://127.0.0.1:8842'
const AGENT_ID = process.env.AGENT_ID ?? 'a9751e32-6341-496e-b562-d9a00b32369e'

function cookieFrom(res) {
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : []
  return raw.map((c) => c.split(';')[0]).join('; ')
}

const r1 = await fetch(`${BASE}/api/csrf-token`)
const csrf = (await r1.json()).data.csrfToken
const cookie1 = cookieFrom(r1)
const r2 = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-csrf-token': csrf, cookie: cookie1 },
  body: JSON.stringify({ account: '18600001234', password: 'Ihui@2026' }),
})
if (!r2.ok) { console.error('login failed', r2.status, await r2.text()); process.exit(1) }
const login = await r2.json()
const accessToken = login.data.accessToken
const cookie2 = [cookie1, cookieFrom(r2)].filter(Boolean).join('; ')
const r3 = await fetch(`${BASE}/ws/ticket`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: `Bearer ${accessToken}`, 'x-csrf-token': csrf, cookie: cookie2 },
  body: '{}',
})
if (!r3.ok) { console.error('ticket failed', r3.status, await r3.text()); process.exit(1) }
const wsToken = (await r3.json()).data.wsToken
console.log('ticket ok, len', wsToken.length)

const url = `${BASE.replace('http', 'ws')}/ws/agent/chat?token=${encodeURIComponent(wsToken)}&agent_id=${AGENT_ID}`
const ws = new WebSocket(url)
const collected = []
let answer = ''
ws.on('open', () => {
  console.log('ws open')
  ws.send(JSON.stringify({ type: 'chat.start' }))
  setTimeout(() => ws.send(JSON.stringify({ type: 'chat.message', content: '用一句话介绍你自己' })), 300)
})
ws.on('message', (buf) => {
  let msg
  try { msg = JSON.parse(buf.toString()) } catch { return }
  collected.push(msg.event ?? msg.type ?? 'unknown')
  if (msg.event === 'conversation.message.delta' && msg.data?.content) answer += msg.data.content
  if (msg.event === 'conversation.chat.completed') {
    console.log('completed. events=', collected.length, 'answer=', answer.slice(0, 200))
    ws.close()
    process.exit(0)
  }
})
ws.on('error', (e) => { console.error('ws error', e.message); process.exit(1) })
setTimeout(() => { console.log('timeout events=', collected.slice(0, 8), 'answer=', answer.slice(0, 100)); process.exit(2) }, 60000)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
