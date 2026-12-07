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

## 桌面专属 46 条的分层状态（2026-12-08）

表面上的「46 条桌面专属」拆成三层，每层都写明凭据来源，不含无法复算的判断：

**已核到源码原话 —— 13 条。**automations（RN 屏注释「全程无写入 / 无编辑器」）、workflows（画布 vs 定时任务列表）、
help（200px 分类侧栏 vs 手机单列手风琴）、home（1240px 双栏 vs 移动单列）、payment（SSR 首帧定价）、
master（MasterRegistryConsole vs 聊天屏）、settings/devices（表格形态是设计决策）、settings/activity（运营活动 vs 安全日志）、
publish/account-pool（两套 API）、publish/history（运维台，共享包无对应屏）、models/usage（模型维度数据）、
workspace/[id]（多文件装配，屏无预览槽）、letters（双栏 vs 分页两屏）。

**可收编候选 —— 11 条。**屏的 Props 接口里实测带 onCreate / onDelete / onEdit 一类写回调，
说明结构上能承载写操作；但布局、服务范围、空态与分页有没有差异，没有逐项比对过。
写回调齐不等于能直接换（workflows 就是反例：写回调一应俱全，可 Web 是画布、屏是列表）。

**待核 —— 22 条。**屏的 Props 表实测零写操作回调，只有 onPress / onRetry / onBack 这类纯导航回调，
Web 侧该目录最大文件存在完整读写。待核的是「屏能否承载 Web 的写操作」这一步，不是「屏是否存在」。

两层的底数都可复算：写回调清单从每个屏的 `export interface XxxProps` 正则抽取，web 行数取路由目录内最大的非测试 tsx。
重跑 `.DevEnv/Temp/rewrite-reasons-v3.cjs` 即得当前值。

一条自省：本轮中途曾把「Web 页 59 行带编辑与表单」这类话写进登记表 —— 59 行是转发壳，真身在
DesktopSettingsCard（298 行），那句话没有任何依据。已全部撤销，未经验证的具体断言一律不准进登记表。

## 11 条候选的逐条核实结果（2026-12-08）

核实方法：看两边的列表容器与网格类。屏侧一律是 `FlatList` / `ScrollView` 单列，Web 侧查 `grid-cols-N` 与表格标签。

| 路由 | 结论 | 差在哪 |
| --- | --- | --- |
| community | 布局无结构性差异 | 剩语义与空态核对 |
| support | 布局无结构性差异 | 剩工单流程与弹窗形态核对 |
| teams | 布局无结构性差异 | 剩弹窗与页内表单形态核对 |
| connectors | 缺两处 | 列数（Web 双列）+ 新建入口（屏无 onCreate） |
| student/notes | 缺一处 | 新建入口（屏无新建槽） |
| plan | 缺两处 | 列数（Web 三列）+ 新建入口 |
| 'commission/plan' | 待确认语义 | 列数之外，「佣金计划」与「套餐计划」是否同一件事未定 |
| mcp-store | 列数是硬差异 | Web 三级响应式网格 vs 屏单列 |
| student | 列数是硬差异 | Web 四级响应式网格 vs 屏单列 |
| ai-world | 列数 + 表格 | Web 含表格块与多列，屏单列 |
| business-card | 形态不同 | 双列大卡片网格 vs 单列紧凑行，且收藏项操作相反 |

由此得到一条比写回调更硬的判据：**先比列表容器和网格类，再比写回调**。
写回调齐只说明屏能接受操作，说明不了它能把 Web 的排布装下——
11 条候选里有 10 条就卡在单列装不下多列这一层，其中 3 条（community / support / teams）连这一层都过了，剩下的才是语义。
