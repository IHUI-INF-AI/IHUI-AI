<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# desktop-only 51 条真实分类（2026-12-07 晚，第二版判据）

> 判据：`page.tsx` 与 `PageClient.tsx` 任一含 `use client` 即算交互页；
> 屏源码出现“Web 保持/不消费/专有/仍是/两者”即判设计即桌面；
> 屏目录无 tsx 即判需新建。上一份 `2026-12-07-remaining-desktop-only-plan.md` 的机器初判不可信。

## 纯静态页（SEO/文档，不该收编）（4 条）

| 路由 | Web 行 | 屏行 | 屏目录 |
|---|---|---|---|
| `docs/team` | 452 | 971 | team |
| `payment` | 124 | 351 | payment |
| `master` | 18 | 1009 | master |
| `publish` | 8 | 509 | publish |

## 屏写明 Web 不消费（设计即桌面）（1 条）

| 路由 | Web 行 | 屏行 | 屏目录 |
|---|---|---|---|
| `settings/devices` | 1075 | 837 | devices |

## 无共享屏（需新建）（2 条）

| 路由 | Web 行 | 屏行 | 屏目录 |
|---|---|---|---|
| `workspace/[id]` | 260 | — | — |
| `letters` | 174 | — | — |

## 有候选屏（逐页核对语义）（44 条）

| 路由 | Web 行 | 屏行 | 屏目录 |
|---|---|---|---|
| `edu/edu-management/history` | 1190 | 251 | history |
| `skills-market` | 793 | 1317 | skills-market |
| `mcp-store` | 719 | 346 | mcp-store |
| `developer/relay/usage` | 716 | 331 | usage |
| `sag2` | 636 | 564 | sag2 |
| `publish/account-pool` | 503 | 300 | account-pool |
| `models/usage` | 500 | 331 | usage |
| `repo-wiki` | 495 | 454 | repo-wiki |
| `developer` | 475 | 248 | developer |
| `community` | 456 | 1787 | community |
| `finance-ai` | 370 | 435 | finance-ai |
| `memory` | 343 | 804 | memory |
| `automations` | 336 | 327 | automations |
| `connectors` | 271 | 381 | connectors |
| `student` | 271 | 1302 | student |
| `developer/settings` | 269 | 649 | settings |
| `distribution/team` | 260 | 971 | team |
| `business-card` | 257 | 486 | business-card |
| `vip` | 254 | 1181 | vip |
| `commission/plan` | 238 | 1359 | plan |
| `publish/history` | 233 | 251 | history |
| `user/profile` | 229 | 480 | profile |
| `ai-world` | 226 | 1765 | ai-world |
| `distribution` | 221 | 822 | distribution |
| `search` | 218 | 314 | search |
| `team-knowledge` | 218 | 784 | team-knowledge |
| `recruitment` | 192 | 255 | recruitment |
| `settings/activity` | 189 | 210 | activity |
| `context` | 182 | 383 | context |
| `help` | 179 | 487 | help |
| `student/notes` | 173 | 312 | notes |
| `spec` | 162 | 294 | spec |
| `exam` | 156 | 266 | exam |
| `token-value` | 155 | 340 | token-value |
| `workflows` | 150 | 1954 | workflows |
| `settings` | 135 | 649 | settings |
| `settings/api-keys` | 134 | 673 | api-keys |
| `plan` | 126 | 1359 | plan |
| `teams` | 113 | 984 | teams |
| `plaza` | 108 | 993 | plaza |
| `tools` | 100 | 867 | tools |
| `home` | 65 | 490 | home |
| `support` | 53 | 642 | support |
| `edu/edu-management/study-plan` | 11 | 225 | study-plan |

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
