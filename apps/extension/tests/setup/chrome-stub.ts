// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// 扩展单测跑在 happy-dom/node,没有 chrome 运行时。ChatPage 渲染会经 model-brand 取
// chrome.runtime.getURL;此前该票在 CI 直接 ReferenceError。这里只补最小可用介质,
// 不改变任何业务判据,也不把真实扩展 API 行为伪造进断言。
const listeners = {
  addListener() {},
  removeListener() {},
  hasListener() {
    return false
  },
}
const storageArea = {
  get: async () => ({}),
  set: async () => undefined,
  remove: async () => undefined,
  clear: async () => undefined,
}
const chromeStub = {
  runtime: {
    id: 'ihui-test',
    getURL: (p: string) => `chrome-extension://ihui-test/${p}`,
    sendMessage: async () => ({ ok: true }),
    onMessage: listeners,
    onConnect: listeners,
  },
  storage: { local: storageArea, sync: storageArea, session: storageArea, onChanged: listeners },
  tabs: { query: async () => [], sendMessage: async () => ({ ok: true }) },
  alarms: { create() {}, clear: async () => true, onAlarm: listeners },
  action: { onClicked: listeners },
  commands: { onCommand: listeners },
}
if (!(globalThis as { chrome?: unknown }).chrome) {
  ;(globalThis as { chrome?: unknown }).chrome = chromeStub
}
