<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# desktop-only 51 条真实分类（2026-12-07 晚，第二版判据）

> 判据：`page.tsx` 与 `PageClient.tsx` 任一含 `use client` 即算交互页；
> 屏源码出现“Web 保持/不消费/专有/仍是/两者”即判设计即桌面；
> 屏目录无 tsx 即判需新建。上一份 `2026-12-07-remaining-desktop-only-plan.md` 的机器初判不可信。

## 纯静态页（SEO/文档，不该收编）（2 条）

| 路由 | Web 行 | 屏行 | 屏目录 |
|---|---|---|---|
| `payment` | 124 | 351 | payment |
| `master` | 18 | 1009 | master |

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

> `master` 手工归入本组：page.tsx 无 use client（服务器组件包客户端组件），实际渲染体是
> Web 专有 `MasterRegistryConsole`，共享屏 `MasterScreen` 是聊天形态，语义不同。


| 路由 | Web 行 | 屏行 | 屏目录 |
|---|---|---|---|
| `edu/edu-management/history` | 1190 | 251 | history |
| `skills-market` | 793 | 1317 | skills-market |
| `mcp-store` | 719 | 346 | mcp-store |
| `developer/relay/usage` | 716 | 331 | usage |
| `sag2` | 636 | 564 | sag2 |
| `publish/account-pool` | 503 | 300 | account-pool |
| `models/usage` | 500 | 331 | usage |
| `developer` | 475 | 248 | developer |
| `community` | 456 | 1787 | community |
| `finance-ai` | 370 | 435 | finance-ai |
| `memory` | 343 | 804 | memory |
| `automations` | 336 | 327 | automations |
| `connectors` | 271 | 381 | connectors |
| `student` | 271 | 1302 | student |
| `developer/settings` | 269 | 649 | settings |
| `distribution/team` | 260 | 971 | team |
| `vip` | 258 | 1181 | vip |
| `business-card` | 257 | 486 | business-card |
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


## 结论（2026-12-07 晚实测）

自动判据只能筛掉“物理上不是屏”的（纯静态、纯转发、无屏）。真正决定能不能收编的是**语义**：

- `settings/devices`：屏注释写明「Web 保持表格形态（桌面信息密度优先）」，这是设计决策，不是欠账。
- `publish/account-pool`：数据源是 `listPublishPools`（发布平台账号 + 体检 + 扫码登录），与 `/account-pool` 的 `listAccountPool`（Provider 账号 CRUD + 签到）是两件事。
- `settings/activity`：屏 `ActivityScreen` 是社区运营活动（upcoming/ongoing/ended + 参与人数 + 立即参与），与安全日志（time/ip/device/event/status）不是同一份数据。
- `repo-wiki`：能收编，因为屏注释一开始就把「Web 独有的选文件夹+生成留在宿主页」写死了 —— 收编条件写在源码里。

所以剩下 44 条要逐条读屏的主语，不能按名字配对。按 `repo-wiki` 实测（补两槽 + 承载器 + 测试）约 45 分钟/页，
44 条仍需 30 小时以上；而且其中相当一部分结论会是「不该收编，理由要写进 registry」。

## AI 增量

不适用：本报告是 desktop-only 页收编的语义分类判据（纯分析文档），未改动页面代码、未新增或改动 AI 可调用能力，也未改变智能体的工具面；它服务的是后续共享屏收编，共享屏统一后 AI 入口才能单点覆盖三端。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->

## 复核补充（2026-12-07 晚）

team-knowledge 已收编（屏的两条注入槽 renderMembers / renderItems 源码注释原本就写明是 web 独有）。
复核另有三条的判据从「印象」换成「源码原话」：

| 路由 | 裁决 | 判据来源 |
| --- | --- | --- |
| automations | desktop-only 保持 | RN 屏源码注释「全程无写入 / 无编辑器」；屏 props 无 onRun/onPause/onEdit/onDelete/onCreate |
| workflows | desktop-only 保持 | Web 是 n8n 节点画布；RN WorkflowsScreen 是定时任务列表（数据源同为 listAutomations），名同实不同 |
| team-knowledge | **adopted** | 两槽源码注释「web 独有…整段注入」，已落地 |

由此得到一条可复用的判据：**看屏的 props 表有没有对应的操作回调**。只读屏（缺 onCreate/onDelete 一类）不能承载 Web 的 CRUD 页，
这类不该当欠账补，而应如实登记为桌面专属并把理由写成源码原话——理由含糊会让下一个人重做一遍判断。
