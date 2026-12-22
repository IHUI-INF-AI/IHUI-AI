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
  "version": "1.34.10",
  "channel": "stable",
  "rollout": {
    "percent": 100
  },
  "minSupported": null,
  "revoked": [],
  "rollbackTo": null,
  "notes": "桌面端 1.34.10：任务栏未读角标与侧边栏头像统一——满 16px 红色圆角方块、取消深色描边，改用系统字体白字，1–999 逐位显示真实数字。",
  "payload": {
    "url": "https://www.aizhs.top/dl/update?file=ihui-1.34.10-windows-x86_64.zip",
    "size": 51773228,
    "sha256": "d1ea0b850b177e2a263c01d6543107ed5b2484e8cf312f36ff21eeae7d43a7d1",
    "signature": "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVSaGVaMTIzUVVPcEd0K3ZJQjZhT3BVallkaHZUZVpaa0hKaTR1Q3NJSFZCcnVFK2J2WnhFbUQ1V3Y2eW1iR0FsRnltcUJjT1EzdHZaNDBrL2ZKck5neTFTMmYydGovaWcwPQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk3OTI4MzcyCWZpbGU6aWh1aS0xLjM0LjEwLXdpbmRvd3MteDg2XzY0LnppcApJZDFuWE1DdGErTGppTjBsOXRLZVEzMHViUzZXMjg0OUJIYjhnY3ZBM0k1NXYzbXRNOG80bmZXYU5NSDZYS1NEc1VVblhNR0U4NjFRbGwvb2Q5eVRDZz09Cg==",
    "format": "zip",
    "platform": "windows-x86_64",
    "minLauncher": "0.1.0"
  }
}
