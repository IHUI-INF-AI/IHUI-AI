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
  "version": "1.51.8",
  "channel": "stable",
  "rollout": {
    "percent": 100
  },
  "minSupported": null,
  "revoked": [],
  "rollbackTo": null,
  "notes": "智汇AI 桌面端 1.51.8：网络加速·8K 全自动再升级——总开关开启后自动重试验证并第一时间锁定可解析 4320p 的免验证入口，随即对全部免费加速节点实测 8K 下载速度、自动筛选最快节点池并切换使用，不再被 YouTube「确认您不是机器人」拦死；设置页新增手机端（Clash Meta）永久订阅地址与一键复制，订阅每 4 小时自动更新最新最优节点，电脑与手机共用整理后的连通节点。同步包含 1.51.7 外链冷启动 30ms 级交接、1.51.6 截屏识字 4K 小字优化与更新器并发刷盘等全部改进。完全离线、零付费。",
  "payload": {
    "url": "https://fast.aizhs.top:8443/dl/update?file=ihui-1.51.8-windows-x86_64.zip",
    "size": 307224973,
    "sha256": "9734db1926bc2fff7831e10368483ddeebea99a29c434a6545051a88fffc7c52",
    "signature": "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVSaGVaMTIzUVVPcEtEZFpiYm5ZN251dFBrVnQ1dnp6cGtLK25SaUNjOTN1Nm9kM09WdFRuR0hvaTY0R0pqRkovUHVwS3NjTm15WTVRbTdqaVZOSXdIMnZ2Z2g3RnEyOWdRPQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk4ODc1MjI2CWZpbGU6aWh1aS0xLjUxLjgtd2luZG93cy14ODZfNjQuemlwCi90dmoxSDdBbWh5aEQvTjUwYlhmUlpYUHJXcVZzRmY0ZG9YbFNiVUZLYXZQOWlWejVwZzRWdmtMb09ORnFobUlIOWNWelBpeDdQMHJZMmlRbUxHSENnPT0K",
    "format": "zip",
    "platform": "windows-x86_64",
    "minLauncher": "0.1.0"
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
