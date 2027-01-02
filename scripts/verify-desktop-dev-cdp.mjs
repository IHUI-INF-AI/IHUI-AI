// 独立开发桌面实例真实鼠键交互复核（仅连接开发实例 WebView2 调试口，不触碰生产客户端）。
// 用法：以 IHUI_DEV_CDP_PORT=9333 启动 scripts/desktop-dev-saas.mjs --keep-dev-server --visible 后运行本脚本。
const port = Number(process.env.IHUI_DEV_CDP_PORT || 9333)
const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
const page = list.find((item) => item.type === 'page')
if (!page) throw new Error('未发现开发桌面实例页面目标')

const ws = new WebSocket(page.webSocketDebuggerUrl)
let seq = 0
const pending = new Map()
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data)
  if (!msg.id || !pending.has(msg.id)) return
  const { resolve, reject } = pending.get(msg.id)
  pending.delete(msg.id)
  if (msg.error) reject(new Error(JSON.stringify(msg.error)))
  else resolve(msg.result)
})
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true })
  ws.addEventListener('error', reject, { once: true })
})
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq
    pending.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })
const evaluate = async (expression) => {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || '页面求值失败')
  return result.result.value
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const click = async (point) => {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: point.y })
  await send('Input.dispatchMouseEvent', {
    type: 'mousePressed', x: point.x, y: point.y, button: 'left', clickCount: 1,
  })
  await send('Input.dispatchMouseEvent', {
    type: 'mouseReleased', x: point.x, y: point.y, button: 'left', clickCount: 1,
  })
}

await send('Runtime.enable')
await send('Page.enable')
const title = await evaluate('document.title')
const url = await evaluate('location.href')
const toggleBefore = await evaluate(`(() => {
  const el = document.querySelector('[data-sidebar-toggle]')
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, aria: el.getAttribute('aria-label') }
})()`)
if (!toggleBefore) throw new Error('未找到侧栏折叠按钮')

await click(toggleBefore)
await sleep(600)
const toggleAfter = await evaluate(`(() => {
  const el = document.querySelector('[data-sidebar-toggle]')
  return { aria: el?.getAttribute('aria-label') ?? null }
})()`)
if (toggleAfter.aria === toggleBefore.aria) throw new Error('真实鼠标点击后侧栏折叠按钮状态未变化')
await click(toggleBefore)
await sleep(300)

await evaluate('document.activeElement && document.activeElement.blur(); void 0')
const activeBefore = await evaluate('document.activeElement ? document.activeElement.tagName : null')
await send('Input.dispatchKeyEvent', {
  type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9,
})
await send('Input.dispatchKeyEvent', {
  type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9,
})
await sleep(300)
const activeAfter = await evaluate(`(() => {
  const a = document.activeElement
  return a ? { tag: a.tagName, text: (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 80) } : null
})()`)
if (!activeAfter || activeAfter.tag === activeBefore) throw new Error('真实 Tab 按键后焦点未移动')

console.log(JSON.stringify({
  title,
  url,
  mouse: { before: toggleBefore.aria, after: toggleAfter.aria },
  keyboard: { before: activeBefore, after: activeAfter },
}, null, 2))
ws.close()
