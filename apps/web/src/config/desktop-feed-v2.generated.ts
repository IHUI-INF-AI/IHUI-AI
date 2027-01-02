// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AUTO-GENERATED — 由 scripts/desktop-feed-v2.mjs 从已签名 zip 生成。
// 发版步骤见 docs/desktop-update-v2.md。

export interface DesktopFeedV2Payload {
  schema: 2
  version: string
  channel?: string
  rollout?: { percent: number; salt?: string }
  minSupported?: string | null
  revoked?: string[]
  rollbackTo?: string | null
  notes?: string | null
  payload: {
    url: string
    size: number
    sha256: string
    signature: string
    format: string
    platform?: string
    minLauncher?: string
  }
}

export const DESKTOP_FEED_V2: DesktopFeedV2Payload = {
  "schema": 2,
  "version": "1.52.9",
  "channel": "stable",
  "rollout": {
    "percent": 100
  },
  "minSupported": null,
  "revoked": [],
  "rollbackTo": null,
  "notes": "智汇AI 桌面端 1.52.9：继续把「常驻热壳」真正做到开机即热——①开机自启常驻壳改为先热主界面：cloak 后立刻在主线程预启动主界面 WebView2 控制器，并与 700ms 静默窗口重叠，挂载时直接复用已就绪控制器（实测 add_child 等待从约 600ms 降到约 15～20ms）；不再等外链预暖池建满才 cloak/预挂（旧逻辑高负载下建池可拖到 30s 并直接跳过，导致首次点击仍走冷加载）。②停靠外链预暖池改到主界面加载完成后再后台补齐，开机阶段不再让主界面与停靠两套 WebView2 环境互抢主线程。③低内存保护：可用物理内存低于 900MB 时跳过重预暖，保内存优先；环境预热保活线程加 180s 超时避免句柄常驻。实测开机常驻壳约 1.6～2.1 秒完成主界面加载（高负载下旧版常驻壳长时间没热好），静置后从桌面图标/托盘唤起重现完整界面约 5.5～6 毫秒；普通冷启动原生窗约 0.13～0.19 秒可见、首屏预览约 0.46～0.55 秒、首页完成约 1.45～1.92 秒。保留 1.52.8 控制器预启动/直连 IP 缓存/预览定点解码与 1.52.1 关闭三键压层修复；完全离线、零付费。",
  "payload": {
    "url": "https://fast.aizhs.top:8443/dl/update?file=ihui-1.52.9-windows-x86_64.zip",
    "size": 334768969,
    "sha256": "90e2e668b976fd6d5208d37f7bf703ff46c600a2a27af3d75dcf3c00b0aa809f",
    "signature": "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVSaGVaMTIzUVVPcFBQcCtTTG5ydTB3SWloTjRVM1AzUGZ3ZTlHYVFKdmlERmJjOW5KUkxoNDl6Z2lFdmxBa2xNWWZNUitHcTNXZEtKVE9RZEFmTHVZOVNMVlc0SEJaN2djPQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk4OTA2NzE5CWZpbGU6aWh1aS0xLjUyLjktd2luZG93cy14ODZfNjQuemlwCjM0MDVlaEZnU0FvS1JDWWNEK0pVM29uS25wL1lsb3JRa0xWaEFYbTJadEw3cWRVejNqTXBreUxxNzF4V0hxNlNLbVN0TE85cUduODEzVzVtQS9wZ0FRPT0K",
    "format": "zip",
    "platform": "windows-x86_64",
    "minLauncher": "0.1.0"
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
