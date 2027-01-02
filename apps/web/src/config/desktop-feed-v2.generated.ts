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
  "version": "1.52.8",
  "channel": "stable",
  "rollout": {
    "percent": 100
  },
  "minSupported": null,
  "revoked": [],
  "rollbackTo": null,
  "notes": "智汇AI 桌面端 1.52.8：继续把冷启动最后几段硬开销啃掉——①主界面 WebView2 控制器提前异步预启动：纯原生主窗亮窗后立刻用可见极小 8x8 预热容器发起 CreateCoreWebView2ControllerWithOptions（返回即走，不堵主线程），把约 430～530ms 的浏览器/渲染器初始化与原生三键、首屏预览绘制完整重叠；wry add_child 认领预启动容器/环境/回调直接接管，不再等控制器冷建；隐藏容器会触发 WebView2 后台节流把控制器拖到 568ms、首个脚本拖到 147ms，已改可见极小窗规避。②直连入口 IP 缓存：首次 DNS+TCP 探测成功后把可用 IPv4 原子写入应用数据目录，后续冷启动直接连缓存 IP（~1ms）再后台校验，连接失败自动回落完整 DNS 探测并重写缓存，每次冷启动再省约 40～60ms。③首屏预览解码再提速：定点 8-bit 双线性替代逐通道浮点，去掉整幅 4.6M 像素 alpha 复写循环，后台预解码实测 72ms（此前约 126ms）。同机高负载交替 A/B 实测（同 CPU 负载、每轮全新隔离 profile）：1.52.7 真实首页加载完成 1.70～2.74 秒（一次抖动 3.04 秒），1.52.8 压到 1.15～1.53 秒；最快 1.145 秒；预览 0.43～0.51 秒可见，原生窗 0.18～0.23 秒可见。保留 1.52.5 常驻壳热唤起 5.5 毫秒、1.52.6 两段式原生窗与内置/缓存预览、1.52.1 关闭三键压层修复；完全离线、零付费。",
  "payload": {
    "url": "https://fast.aizhs.top:8443/dl/update?file=ihui-1.52.8-windows-x86_64.zip",
    "size": 275612077,
    "sha256": "ddcd6a91da4002080b5f842780c4bfc0b54efe4f4c45b8b8fb2ab6036e29e847",
    "signature": "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVSaGVaMTIzUVVPcE9UVk5NZEJrYXF6NVJVcHkyMm9YY0pLNmRHS2NzTldZeHdRR2tQaktTS2s1aDNFQjF3d3BnVjg0UDNnYjBUZzhrMXhtSFRvWTdRLzZSZnJWeDBBU1E0PQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk4OTAxOTgyCWZpbGU6aWh1aS0xLjUyLjgtd2luZG93cy14ODZfNjQuemlwCmcwOHY5RFJyOUcxVWNrV2xiZXliRWF4L3BrV0VKdWQySjlDVGVLVE4vZnBFTG4xSnd4Y0JSendjSjQzWXZxNFFJQkNJUFg3dHpWUDNISnpUUUI5WUNRPT0K",
    "format": "zip",
    "platform": "windows-x86_64",
    "minLauncher": "0.1.0"
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
