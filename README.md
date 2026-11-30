<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->
> ⚠️ **Copyright & Commercial Licensing Notice**
>
> © 2026 **IHUI AI (智汇AI)** · Copyright owner: **Li Chunchuan (李春川)** · https://aizhs.top
>
> - Dual licensing: open-source use under **Apache-2.0** (copyright notice and NOTICE must be retained); **closed-source commercial use, rebranding, or SaaS resale** requires a separate commercial license.
> - All source files in this repository are embedded with provenance watermarks (visible banners + invisible zero-width steganography; verify with `node scripts/watermark.mjs decode <file>`). Removing watermarks does not change copyright ownership; unauthorized commercial use is technically traceable and legally actionable.
> - CI enforces watermark verification (`pnpm watermark:check`); any change that strips watermarks fails the build.
# IHUI-AI
<p align="center">
  <img src="apps/web/public/images/logo.png" width="140" alt="IHUI-AI Logo" />
</p>
<p align="center">
  <strong>Online Demo</strong> · <a href="https://aizhs.top">https://aizhs.top</a> &nbsp;|&nbsp; <strong>GitHub</strong> · <a href="https://github.com/IHUI-INF-AI/IHUI-AI">Star this repo</a><br/>
  <sub><strong>Self-hosted full-stack AI platform</strong>: model gateway + Agent orchestration + multi-tenant business backend + 8 frontend ends · Apache 2.0 · Fork to production in 5 minutes</sub>
</p>
<p align="center">
  <sub>
    <a href="README.md">简体中文</a> · <a href="README.en.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a>
  </sub>
</p>
---
> **This file is an index only.** As of 2026-09-30 the root README is an index layer: positioning,
> live-computed numbers, quick start, and entry points into nine topic documents. Every capability's
> full rationale and evidence lives, verbatim, in the nine archive files under
> [`docs/engineering/`](./docs/engineering); the authoritative engineering rulebook is
> [`AGENTS.md`](./AGENTS.md).
## What it is
| Dimension   | Description                                                                                                                                                     |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| In one line | Self-hosted full-stack AI platform: model gateway + Agent orchestration + multi-tenant backend + 8 frontend ends                                                |
| Backend     | `apps/api` — Fastify 5 + Drizzle ORM + PostgreSQL + Zod (TypeScript)                                                                                            |
| AI service  | `apps/ai-service` — FastAPI + LangGraph + LiteLLM + MCP (Python)                                                                                                |
| Frontends   | Next.js 16 + React 19 + Tailwind 4 + shadcn/ui (web), Taro 4 (mini-program), React Native + NativeWind (app), Tauri 2 (desktop), WXT (extension), Node.js (CLI) |
| Data        | PostgreSQL (row-level security, multi-tenant) + pgvector vector search + Redis                                                                                  |
| License     | Apache-2.0 (copyright notice and NOTICE must be retained; source files carry provenance watermarks)                                                             |
Full positioning narrative (value pyramid, cost comparison, differentiation, benchmark categories):
[`docs/engineering/readme-01-positioning.md`](./docs/engineering/readme-01-positioning.md).
## Key numbers (live-computed)
**These numbers are not hand-copied.** The single algorithm lives in
[`scripts/gen-doc-numbers.mjs`](./scripts/gen-doc-numbers.mjs), which counts from real sources
(schema code, route registrations, locale directories, compose manifests...). The gate
[`scripts/check-doc-numbers.mjs`](./scripts/check-doc-numbers.mjs) re-computes them for this file and
the Chinese README, and blocks any stale value.
Headline claims (same source as the table below, all live-computed): **database tables · API routes ·
WebSocket endpoints · LLMs · multi-platform auto-publishing · test file counts in the generated table below ·
engineering gates · CI workflows · i18n parity · app and shared packages · compose services**.
Cross-end UI parity across web, mini-program and React Native is enforced by
[`scripts/check-cross-end-ui-parity.mjs`](./scripts/check-cross-end-ui-parity.mjs) — a blocking gate
that reconciles geometry, radius and per-element radius anchors over the three ends and fails on any
divergence that is not registered in `scripts/data/cross-end-allowed-diffs.json`.
Skin color-role coverage is enforced by [`scripts/check-skin-surface-coverage.mjs`](./scripts/check-skin-surface-coverage.mjs): every new `--color-*` role must declare its skin behavior, with exemptions tracked in `scripts/data/skin-surface-exemptions.json`.
<!-- BEGIN GENERATED NUMBERS (node scripts/gen-doc-numbers.mjs --markdown) -->
| 指标 | 现值 | 取数键 |
| ---- | ---- | ------ |
| 数据库表 | 653 | `dbTables` |
| schema 文件 | 253 | `dbSchemaFiles` |
| API 路由 | 4859 | `apiRoutes` |
| 路由文件 | 716 | `apiRouteFiles` |
| AI 服务路由 | 677 | `aiServiceRoutes` |
| WebSocket 端点 | 40 | `wsEndpoints` |
| 入库模型清单 | 100 | `llmModels` |
| 发布平台 | 38 | `publishPlatforms` |
| 端应用包 | 9 | `appPackages` |
| 共享包 | 18 | `sharedPackages` |
| CLI 命令文件 | 78 | `cliCommandFiles` |
| CLI 工具文件 | 112 | `cliToolFiles` |
| 语言 | 5 | `i18nLanguages` |
| i18n 作用域 | 7 | `i18nScopes` |
| 语言包 JSON | 35 | `i18nMessageFiles` |
| 测试文件 | 5910 | `testFiles` |
| CI 工作流 | 59 | `ciWorkflows` |
| Compose 服务 | 14 | `composeServices` |
| 工程守门 | 370 | `guardianGates` |
| — blocking | 339 | `guardianBlocking` |
| — warn | 33 | `guardianWarn` |
| 跟踪文件 | 23015 | `trackedFiles` |
上表由 `node scripts/sync-readme-numbers.mjs`(唯一写入口,索引面取数)生成,最后核对日期 2026-11-19。
每个数的来源就写在取数键旁边的实现里(`scripts/gen-doc-numbers.mjs` 的 `SOURCES`),**不得手抄、不得另立第二份**。
<!-- END GENERATED NUMBERS -->
## Recent updates (auto-maintained)
<!-- BEGIN RECENT UPDATES (auto-maintained; do not hand-edit between markers) -->
**2026-11-30**
- 🔧 工程/其他:服务恢复页回到工作区外壳内，复用侧边栏、页签栏与 AI 面板布局 (782fa02b31)
- 🐞 修复:增加目录漂移自动退役护栏，防止批量静默下线 (86874f1f6f)
- 🔧 工程/其他:落仓生产本地改动并归档运维脚本 (db23ea03c9)
- 🐞 修复:提交被遗漏的 14 个运行时依赖文件 (fa7fe2e46b)
- 🚀 新功能/改进:add modal focus containment contract (bc2ac6c616)
- 🚀 新功能/改进:enforce all shared-screen screen-reader contract (9934989de6)
- 📚 文档:收口生产库/备份/监控/灰度证据并标注代码发布缺口 (a45b484921)
- 🚀 新功能/改进:窄位与反白对比度清零并立配底合同 (3b1a866d39)
- 📚 文档:更新第五轮 24h 采样 (1f74362b19)
- 📚 文档:第五轮 1 RPS 24h 长稳启动 (0f3cf0a6ee)
- 📚 文档:24h 长稳标记为共享限流桶阻断 (06422badb6)
- 📚 文档:记录第三轮 429 污染与第四轮 2 RPS 重启 (408249e116)
- 📚 文档:归档 soak 各轮证据 (18f355eb05)
- 📚 文档:更新第三轮 24h 首 6 分钟采样 (62fffdfd5b)
- 📚 文档:补影子库迁移预检与 14 表授权证据 (f2cbb56391)
- 🐞 修复:隔离 soak 限流桶并重启第三轮 24h (8f5c40c1b4)
- 🚀 新功能/改进:Top 50 屏读屏角色与服务复跑门 (a1f78bd175)
- 🐞 修复:修复 soak 登录风暴并重启 24h (1f8b12ee1d)
- 🚀 新功能/改进:共享组件读屏命名与角色契约 (0e4a14a50b)
- 📚 文档:复核生产就绪门与 canary 当前态 (e1e55bd2a1)
- 🚀 新功能/改进:200% 字号通道开闸并加静态门 (fe9c1b4a24)
- 🐞 修复:共享屏与 RN 文字对比度清零 57 项确定缺陷 (bf38a035c8)
- 🚀 新功能/改进:共享屏裸 hex 清零并接入只读门 (aebc046ea2)
- 📚 文档:记录 24h 长稳启动与根目录整洁门恢复 (25b33293b2)
- 🔧 工程/其他:归档根目录证据并恢复根目录整洁门 (1cc9eb3300)
- 🔧 工程/其他:补 10 分钟 DB 读链路稳定性采样 (ecacdf9a74)
- 🔧 工程/其他:刷新跟随基线,锁定 88/78/2 与 7 条补映射 (231b53d364)
- 🚀 新功能/改进:补 7 条 RN 独有屏到小程序薄壳的 route-map (12a26daf66)
- 🚀 新功能/改进:为四个未消费端口显式登记 capability-off (7402ec8557)
- 🚀 新功能/改进:登记 onMedia 媒体端口两端等价实现 (16bfe0c649)
- 🐞 修复:移除段级豁免自述页数,避免路由增长即腐 (64eb7c15ee)
- 🚀 新功能/改进:落地应用广场/能力应用/项目页/审计验签四组页面 (e953984693)
- 🔧 工程/其他:补真实 HTTP 429 限流冒烟 (3e64b922ee)
- 🐞 修复:逐屏判定新增生成式应用路由,unmapped 清零 (618e2462c4)
- 🚀 新功能/改进:登记 AsyncKvPort 运行时键与两端实现 (2213b2a082)
- 🐞 修复:修复沙箱 CSP nonce 与桥注入顺序 (c76de5daf2)
- 🐞 修复:修正归档件无D行时的审面误判并补同面ledger凭据 (e271fa87e5)
- 🔧 工程/其他:增加七页三档公共面运行时布局门 (908c07aa4c)
- 🐞 修复:修复损坏幂等记录无法恢复并补七条回归夹具 (4ff0b90a8f)
- 🚀 新功能/改进:增加 API/AI SLO 预算与燃烧率告警 (f77201cb40)
- 🐞 修复:调整鉴权分支注释位置以闭合凭据门解析 (c641944e05)
- 🔧 工程/其他:放行 DB-38 守卫迁移并脱敏文档默认口令 (2b6ba9ebe5)
- 🔧 工程/其他:增加 PR 外壳视觉冒烟门并稳定暗色用例 (3ee9749fa2)
- 📚 文档:记录合并复核与桌面安装包产出 (9d38a5f9a6)
- 🚀 新功能/改进:生成式应用平台落地与验收收口 (c402967b0c)
- 📚 文档:补支付渠道矩阵与最小可点高度平台差异 (17a674d901)
- 🐞 修复:补记业务表单与分类栏 Web 腿取词盲区 (934661c605)
- 🐞 修复:补记 BusinessFormCard/CategoryBar 取词盲区 (cf79d7d721)
- 🐞 修复:补记 ScreenStates 量具盲区为允许差异 (841b8de1bf)
- 🐞 修复:补齐元素级允许差异 owner 并重生成深链映射 (c35d454ab1)
- 🔧 工程/其他:合并 origin/main 前暂存本机已跟踪改动 (f0d1287313)
- 🔧 工程/其他:服务恢复页改为整页分栏布局并修正高 DPI 下窗口超出屏幕 (cacf540e48)
- 🔧 工程/其他:disable expo-updates native debug for simulator build (d5d452e670)
- 🔧 工程/其他:include husky hooks and add iOS simulator profile (ae87520d2b)
- 🔧 工程/其他:重排服务恢复页并用账号与内容安抚降低等待焦虑 (6de8ba6e5e)
- 🔧 工程/其他:连接失败页改为服务恢复状态，不再向用户展示本机巡检 (108a5fb24e)
- 🔧 工程/其他:统一直连页字重并让离线页继承工作区真实明暗 (2e5dfc90b6)
- 🐞 修复:立即执行单飞防重与即时反馈 (96d0d05046)
- 🔧 工程/其他:补迁移水印头并同步生产账本哈希 (0cdd36c67f)
- 🔧 工程/其他:修复通知偏好保存与回显：补 user_id 唯一约束、统一 camelCase、放行 emailEnabled 布尔 (61d987fb12)
- 🔧 工程/其他:通知设置页改用真实偏好接口并修正标题文案 (c20daba102)
- 🔧 工程/其他:签名插件不再重复插入 signingConfigs，补丁识别 config plugin 注入态 (1b42d1b71e)
- 🔧 工程/其他:签名注入识别 config plugin 已注入形态，恢复干净出包 (dd8a8e3c8c)
- 🔧 工程/其他:完善移动推送可靠性与通知体验，发布 1.28.5 (2362ded629)
- 🐞 修复:浮窗最小档提到 400x360 并让窗口最小宽度锁住停靠档 (1c9a6f78c8)
- 🚀 新功能/改进:自然语言立即执行自动化 (7c1be5bd02)
- 🐞 修复:更新链改本站分发并修复 minisign 双格式验签 (b2d35e979f)
- 🐞 修复:恢复头像菜单分组与外观子菜单 (76a52905bf)
- 🚀 新功能/改进:模型榜刷新口径改为每 6 小时 (46e6f2d886)
- 🚀 新功能/改进:启动模型榜单 6/18 点独立调度 (dc3e0c7532)
- 🚀 新功能/改进:五语言模型榜刷新口径同步为 6 小时 (c3ea0fbd54)
- 🐞 修复:删除成功后退出控制态并同步总数，避免残留匹配0条 (6efec4701c)
- 🐞 修复:自动化名称只清句尾对象词，保留任务正文里的自动化/删除 (2d11e48079)
- 🐞 修复:类型检查门补 WXT 前置生成与 tsc 堆上限,消掉两处假红 (58617a1e8f)
- 🐞 修复:预算硬停按基础设施失败排除，避免污染任务通过率 (c4c47f88af)
- 🐞 修复:自然语言控制只清句尾对象词，保留任务名中的自动化/删除 (3ce397ccdd)
- 🚀 新功能/改进:独立情报台 SEO 文案 (2e4d095e1b)
- 🚀 新功能/改进:独立 /ai-news 切换为 AI 情报台 (3247217315)
- 🔧 工程/其他:补录合并期 161 条删除通知书(coze 生态下线等远端清理) (b94421f075)
- 📚 文档:补 4 条上游摘除行的归档留档(守门71 凭据) (00e568cfa1)
- 🐞 修复:无更新时不再弹应用更新卡片 (f99b366a9c)
- 🔧 工程/其他:登记 AI Super App 后续 5 项开发计划任务 (abcfc7cf0d)
- 🔧 工程/其他:重生成 ui-routes 钉,对齐 14d459f3320 输入 (420e617a73)
- 🐞 修复:删除动作只在句首/句尾生效，避免任务正文误判 (53a4517962)
- 🔧 工程/其他:重生成 ui-routes 钉,对齐第二轮合并后 HEAD 输入 (08c5ddc670)
- 🐞 修复:修正 admin 段级豁免自述页数 345→现读 350 (5287e425c4)
- 📚 文档:刷新 RN/小程序端页面对账矩阵派生文档 (8c406974e6)
- 🔧 工程/其他:重生成 ui-routes 钉,对齐合并后 HEAD 输入 (2c4f9d6ca2)
- 🚀 新功能/改进:自然语言暂停/恢复/删除自动化，更新提示不再常驻遮挡 (9c0da9903c)
- 🐞 修复:社区页补回共享屏镜像标记,EMPTY-停止覆盖门 R1 判红 (c5baf0d6bd)
- 🐞 修复:跨端 UI 一致性门四红清零 — 删重复装饰/收字形盒源/补样式闭包/逐条重锚 (65fbaa0e6a)
- 🐞 修复:顶栏置顶按钮底色纠偏（未置顶不再显示激活态） (7305575db0)
- 🐞 修复:paginate every list and harden AIHOT direct fetch (d6c3f862ef)
- 🐞 修复:更新链改本站分发并修复 minisign 双格式验签 (b2d35e979)
- 🐞 修复:自动化名称只清句尾对象词，保留任务正文里的自动化/删除 (2d11e4807)
- 🐞 修复:自然语言控制只清句尾对象词，保留任务名中的自动化/删除 (3ce397ccd)
- 🐞 修复:无更新时不再弹应用更新卡片 (f99b366a9)
- 🐞 修复:删除动作只在句首/句尾生效，避免任务正文误判 (53a451796)
- 🚀 新功能/改进:自然语言暂停/恢复/删除自动化，更新提示不再常驻遮挡 (9c0da9903)
- 🐞 修复:修正 admin 段级豁免自述页数 345→现读 350 (5287e425c)
- 📚 文档:刷新 RN/小程序端页面对账矩阵派生文档 (8c406974e)
- 🐞 修复:社区页补回共享屏镜像标记,EMPTY-停止覆盖门 R1 判红 (c5baf0d6b)
- 🐞 修复:顶栏置顶按钮底色纠偏（未置顶不再显示激活态） (7305575db)
- 🐞 修复:paginate every list and harden AIHOT direct fetch (d6c3f862e)
- 🐞 修复:跨端 UI 一致性门四红清零 — 删重复装饰/收字形盒源/补样式闭包/逐条重锚 (65fbaa0e6)
- 🐞 修复:跨端 UI 一致性门四红清零 — 删重复装饰/收字形盒源/补样式闭包/逐条重锚 (4f281bc3e)
- 🐞 修复:冷启动豁免历史数据库类型错误恢复 (3b6e05ad4)
- 🐞 修复:修复模型同步占位符错位导致的厂商永久禁用 (dc22656a8)
- 🐞 修复:429 预期态同步落库并在冷启动恢复时豁免 (47a2b7abe)
- 🐞 修复:429 限流不再把模型厂商标成永久不可用 (cfd4adfb4)
- 🚀 新功能/改进:list, pause and resume automations from one-line command (a2a08fa84)
- 🐞 修复:指纹改为整份 chunk 集哈希(单枚 chunk 名跨构建恒定,挑哪枚都漏) (9d11372fe)
- 🚀 新功能/改进:新增部署与启动进度工作区页面 (1ef708f9f)
- 🐞 修复:资讯加载更多分页累加 (52b7e7185)
- 🐞 修复:route automation capability to automations page (d908da0a6)
- 🚀 新功能/改进:support workday, weekend and monthly automation schedules (201e0d806)
- 🐞 修复:计划器识别 list_directory/list_dir 别名 (db95cab24)
- 🚀 新功能/改进:AIHOT v1 news intelligence center (8fc397af3)
- 🐞 修复:桌面壳不弹 PWA「应用更新/立即更新」卡片(换包由 auto_refresh 与 update_v2 接管) (f1a8907bf)
- 🐞 修复:多步任务不得跳过用户显式要求的前置步骤 (714e56a76)
- 📚 文档:复核正式包内已含 A7 掩码符号 (4387e647b)
- 🚀 新功能/改进:compile one-line natural language into scheduled automations (ae36240d6)
- 🐞 修复:指纹取末枚 js chunk(首个是恒定 polyfill,JS-only 部署仍会漏检) (f1890c212)
- 🐞 修复:file_search 全仓检索走 ripgrep 快路 (c9b19f68f)
- 🐞 修复:紫辉光改为向内收的呼吸,避免外胀露出光缝 (622d66437)
- 📚 文档:记录 A7 全量出口源码收口 sha (039fa534d)
- 🐞 修复:更新卡去掉原生 elevation 灰影,只留输入框同款紫辉光 (1fddc3578)
- 🐞 修复:导出/分享/长按分享统一走 prepareOutbound 掩码 (679b0a44c)
- 📚 文档:A7 官方 1.28.6 真机分享掩码通过 (e826cf2c1)
- 📚 文档:A7 官方 1.28.6 真机分享掩码通过 (8cab5e1d4)
- 🐞 修复:目录seed更新时同步恢复status，避免隐藏条目无法重新上线 (727cc3d1a)
- 🐞 修复:route draft generation via api domain and enforce 16-char title (6d2c25923)
- 🐞 修复:更新卡紫辉光与 AI 输入框统一,只保留呼吸缩放 (5f0f0d629)
- 🐞 修复:文心一言与讯飞星火使用独立应用source避免与资讯源冲突 (1fc0bed55)
- 🐞 修复:Android 模拟器也允许注册 FCM token (352cadbae)
- 🚀 新功能/改进:更新卡加紫色呼吸光环，OTA 链路加防回退锁 (799903336)
- 🔧 工程/其他:任务级评测支持限流退避重试 (d869bd5a4)

**2026-11-29**
- 🐞 修复:端侧断网兜底接入 N8n/AgentChat 并补分享脱敏 (57855d5629)
- 🐞 修复:修复API冷启动悬空导入并校准任务级内层工具名 (b744d31f5)
- 🐞 修复:dev 产物验签异常不阻断上传，细节转 annotation (d3b06d9d8)
- 🐞 修复:OTA 改由 JS 首屏后检查，原生启动不再抢先下载 (bbd279485)
- 🔧 工程/其他:最终收口快照（保留教育账单豁免，清理生成图，更新文档/启动页） (c83cf3eb1)
- 🔧 工程/其他:部署前暂存现场快照(自动) 2 (b00a876d0)
- 🔧 工程/其他:部署前暂存现场快照(自动) (04779b2d6)
- 🐞 修复:桌面开机大屏改走独立 wallboard 路由，避免 SSO 丢 view=wallboard (88c1e38f3)
- 🔧 工程/其他:收敛部署前工作树快照（RN 推送与生成文件） (5c90d0ef4)
- 🐞 修复:修复端口探测误报、部署环状态判定与告警预算文案；桌面大屏登录后重试 (a468c571c)
- 🚀 新功能/改进:数据大屏部署与启动进度面板 + 开机自检守护 (34180fa40)
- 📚 文档:收口 README.ko.md 品牌文案 (764f7a368)
- 📚 文档:收口 README.ja.md 品牌文案 (6974833d7)
- 📚 文档:收口 README.en.md 品牌文案 (ebaf3cd30)
- 📚 文档:收口 README.md 品牌文案 (8d565e736)
- 📚 文档:收口 README 品牌文案 (8d5db2cd7)
- 🐞 修复:补全应用工具详情与 4 小时 star 刷新 (19a4afcf3)
- 🔧 工程/其他:收敛部署前工作树快照（RN 推送与生成文件） (5c90d0ef40)
- 🐞 修复:修复端口探测误报、部署环状态判定与告警预算文案；桌面大屏登录后重试 (a468c571c0)
- 🚀 新功能/改进:数据大屏部署与启动进度面板 + 开机自检守护 (34180fa40e)
- 🚀 新功能/改进:run_tool_plan 程序化多工具执行器 (4e9e6d15b1)
- 🐞 修复:容忍 legacy platforms 条目缺 size/sha256,修复 update_v2_check 反序列化红 (ee3e505bda)
- 🔧 工程/其他:重新生成 ACL schemas(含 update_v2 四条命令授权) (4dd33c36cf)
- 📚 文档:同步最近更新(自动生成) (64beea5e8a)
- 🚀 新功能/改进:任务级执行评测脚手架与 12 条只读用例 (1597a40bc6)
- 🐞 修复:恢复桌面 v2 更新链自动下载与重启胶囊,补 update_v2 四条 ACL (7aeac64f60)
- 🔧 工程/其他:IHUI-AI 初始代码基线 (38123a8474)
- 🚀 新功能/改进:参数契约校验 + 渐进 schema 装载 + 同义工具收口 (9dad25c2a1)
- 🐞 修复:挂载部署进度端点并收敛推送与悬空导入扫描 (e9288dce7a)
- 🐞 修复:注册 withGradleMemory 插件 (38807bf0f8)
- 🐞 修复:prebuild 注入 4G Gradle 堆，消除 RN 新架构 OOM (f6098c6074)
- 📚 文档:更新1.28.1真机验收至A5闭环与A7代码级 (da4cffa454)
- 🔧 工程/其他:全仓 CI 收尾与双远端同源 (9fab863ee0)
- 📚 文档:record role0 unfiltered tool-face success and 32-test regression (3ce65c3777)
- 🐞 修复:hide admin-only tools from role0 and drop invalid schemas (3a5ee42c15)
- 🐞 修复:导出/分享对话走 prepareOutbound 手机号掩码 (cf47dcdd89)
- 🐞 修复:AI 退回回单优先专用退款流水号 (2a6f3a852e)
- 📚 文档:align real-e2e evidence with final closeout tree (79e201aa95)
- 📚 文档:record 8802 education rerun and heldout read-only probes (4eacf2dfb3)
- 🐞 修复:补齐回单冲突状态列词条 (f606a82b2e)
- 🔧 工程/其他:收敛 Agent 更名后的过期端点断言与超时余量 (7200902e37)
- 📚 文档:record 8802 education rerun and heldout read-only probes (4eacf2dfb)
- 🔧 工程/其他:收敛 Agent 更名后的过期端点断言与超时余量 (7200902e3)
- 🐞 修复:tailwind 配置改 .cjs，绕开 jiti v2 导出链导致的 Android 打包失败 (4b8f03a9f)
- 🐞 修复:onError 的 err 已是 string，移除无效 instanceof 收窄 (98ce57cdb)
- 🐞 修复:接入 Gradle toolchain 修复到 postinstall (d054028af)
- 🐞 修复:postinstall 移除 RN gradle-plugin 的 Foojay 插件依赖 (e4a07acd8)
- 🔧 工程/其他:record successful education e2e run (dc07841ea)
- 🐞 修复:迁移 journal idx 归位为 0-based，修复 CI 结构门 (ca7b40e89)
- 🐞 修复:端侧断网兜底接入 N8n/AgentChat 并补分享脱敏 (a90364242)
- 🔧 工程/其他:record real e2e execute evidence (be620cc9f)
- 🐞 修复:pass jwt user_id into inner tool execution (5e095a0d1)
- 🔧 工程/其他:收敛冷启动深链兜底与 linking 生成物 (3bd105eb0)
- 🔧 工程/其他:清零生产文档与删除白名单中的旧平台名 (ab5351183)
- 🔧 工程/其他:清零最新主线文档与删除白名单中的旧平台名 (da1542d5b)
- 🔧 工程/其他:回退未稳定的深链 reset 兜底，保留认证就绪门 (ea963e560)
- 🐞 修复:修正 /settings 深链绑定，消除 Settings/SecuritySettings pattern 冲突 (e524474df)
- 🔧 工程/其他:锁定回单 OCR 的 opencv 版本 (266b30a60)
- 🐞 修复:恢复 RN 测试门与消息中心/分类条接线，解除 APK 出包阻塞 (d032f0f86)
- 🐞 修复:代理 CDN 语言包前缀,修复小程序公网拉包 404 (136bf4832)
- 🐞 修复:代理 /remote-locales 到 cdn-server 统一载荷通道 (3574e8593)
- 🔧 工程/其他:record post-example Agnes and selector follow results (7134f601f)
- 🚀 新功能/改进:提现退回回单 AI 自动录入（本地 OCR + 文本结构化） (8000df3ca)
- 🐞 修复:RN 失败/无会话提示改全角逗号，与小程序端逐字一致（303p 未裁 0，state=clean） (eeb9c9497)
- 🐞 修复:清理 2026-11-29 并发合并残片，恢复 RN/App 可构建 (e52ca88c3)
- 🔧 工程/其他:删除已无引用的 旧平台适配器，修复 typecheck 过期导出 (42c1016b3)
- 🐞 修复:认证就绪后补解析 initial URL，冷启动深链 reset 到目标路由 (0a6aee25b)
- 🔧 工程/其他:清零语言包与工具向量的旧平台字节残留 (fc9ec9914)
- 🔧 工程/其他:收敛冷启动深链兜底与 linking 生成物 (3bd105eb0f)
- 🔧 工程/其他:清零生产文档与删除白名单中的旧平台名 (ab5351183e)
- 🔧 工程/其他:清零最新主线文档与删除白名单中的旧平台名 (da1542d5bd)
- 🔧 工程/其他:回退未稳定的深链 reset 兜底，保留认证就绪门 (ea963e5604)
- 🐞 修复:修正 /settings 深链绑定，消除 Settings/SecuritySettings pattern 冲突 (e524474df1)
- 🔧 工程/其他:锁定回单 OCR 的 opencv 版本 (266b30a605)
- 🐞 修复:恢复 RN 测试门与消息中心/分类条接线，解除 APK 出包阻塞 (d032f0f868)
- 🐞 修复:代理 CDN 语言包前缀,修复小程序公网拉包 404 (136bf4832f)
- 🚀 新功能/改进:提现退回回单 AI 自动录入（本地 OCR + 文本结构化） (8000df3cad)

**2026-11-28**
- 🚀 新功能/改进:回放腿分块续发,大会话全文进新号不再截断 (a5b7e038dd)
- 📚 文档:结清 G-17 运营内容 agent 委托工具(完成即删) (bc23a15aad)
- 📚 文档:登记运营内容 agent 委托工具任务(进行中@2026-11-28/ZCode) (9f9502bcea)
- 🐞 修复:keep UPTXNAXN as formatted JS, avoid TS-side .js resolves that re-opened D6 (3394b7d3a1)
- 🐞 修复:close G-204 D2/D6, fix SKIP_DIR coverage false positive, document skin gate (R4) (7535ccf732)
- 🔧 工程/其他:restore local snapshot after gitdir metadata loss (original HEAD a613f7a4) (be7a7082ff)
**2026-11-27**
- 🐞 修复:AI 结论交回主 AI 时按窗格投递且不重复落人工批注 (a564d527c9)
- 🚀 新功能/改进:按 message_id 定点反查单条消息(B2-11 收口) (38f50decab)
- 🔧 工程/其他:restore BankCard store provenance watermark (9206e08be0)
- 🐞 修复:serialize BankCard writes per user (59905430a8)
- 🚀 新功能/改进:首屏队列卡直达对应状态筛选 (a33d12c499)
- 🚀 新功能/改进:AI 全文预审按 block 落点并支持交回主 AI (2c1b3d6331)
- 🐞 修复:校准 5 条判据到真实符号,基线 20/5/18/1 → 24/1/18/1 (7e31d0f1de)
- 🔧 工程/其他:补齐 BankCard 收口文档溯源水印 (4a897d3afb)
- 📚 文档:记录 Web 银行卡页承载与 933 行契约快照 (a42154ef36)
- 🔧 工程/其他:补回 CircleIndex 共享屏登记 (539656ad34)
- 🐞 修复:keep failed models unpublished during price sync (3a4b187a99)
- 🔧 工程/其他:补登记 Web 专属 start 入口 (0e920e7638)
- 🔧 工程/其他:重生成 ui-routes 纳入银行卡页 (d06fbdeeaa)
- 🚀 新功能/改进:补齐银行卡管理页承载 (f2be21b244)
- 🚀 新功能/改进:契约同源到 Python 侧 —— 导出器 + 契约层 + 决策链接线 (ddfdd9c887)
- 🐞 修复:收敛登录异地提醒，回环/内网/自动化出口不再误报 (28b43ed6c3)
- 📚 文档:BankCard push receipt and 6f032256 alignment (28afe1cf97)
- 🔧 工程/其他:Add Gemini non-text model catalog probe (41359ce8d6)
- 🚀 新功能/改进:一句话出草稿 prepare_publish_draft (618d563f43)
- 🚀 新功能/改进:AI 预审官生成可落点 findings 与页内 pin (81ca5904a2)
- 🐞 修复:normalize migration journal order and unify third-party 503 contract (e16457b92b)
- 🚀 新功能/改进:publish draft/edit/acceptance/queue + start workbench (a4c5594a09)
- 🐞 修复:safeFetch 支持调用方 dispatcher,LLM 代理真正生效 (c370360418)
- 🐞 修复:固定国际站点白名单走本机代理，GitHub 预览不再直连超时 (783f676a0c)
- 🚀 新功能/改进:文档批注页内 pin 与线程聚焦 (d1cdb8fb3f)
- 📚 文档:决策账第八节——W4-14 真实状态(零件/接线/16条测试均在工作树,待整链交付) (a98fb46b21)
- 📚 文档:不许再犯补第6条——只查单文件就断言全仓(并行度读数第三次失实,agent.ts:3152 早有 Promise.all) (f645b6f442)
- 🐞 修复:连通测试走 LLM 出站代理 (10604b5a33)
- 🐞 修复:restore shared webview and visual-size modules for typecheck (d642600571)
- 🐞 修复:预览卡支持 A→B→A 重新探测,避免停在旧卡 (7b3783be6c)
- 🐞 修复:补出 CircleIndexScreen 与 Circle 类型导出，CirclePost 路由参数按屏补型 (f637b72394)
- 📚 文档:AGENTS.md 工具清单补 check-cross-end-route-contract(取远端超集,消除同文档行级误判) (289e93be79)
- 🚀 新功能/改进:114 枚工具契约铺满 + 输出预算对齐默认档(providerVisible 72_000/preview 3_600,不削可见量) (aa5437802c)
- 🐞 修复:export shared index screen and correct CirclePost route params (884c3a8a16)
- 🐞 修复:收口 main 新增圆角角色违规（AI 模型徽章/chip 2 处、圈子卡片与徽章、正圆 FAB） (8c23b12a96)
- 🐞 修复:合入 origin 社区登记并保留 start 行 (7d6e63cd)
- 🚀 新功能/改进:三端社区首页视觉与字段对齐收口 (1ac070a6)
- 📚 文档:BankCard write closure evidence (e8142039)
- 🔧 工程/其他:按 HEAD 面重生成小程序 i18n 产物（含 BankCard 18 键） (dc85d5e1)
- 🚀 新功能/改进:BankCard 新增/删除/设默认写入闭环 (713f12a3)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (18081914)
- 📚 文档:收口裁决补提交哈希与在线口径 (0e975d42)
- 📚 文档:收口裁决补提交哈希 (66d72f36)
- 🐞 修复:连通测试走 LLM 出站代理 (5ef0114a)
- 🐞 修复:批注抽屉提到弹层层级避免 PDF 查看器遮挡 (ce4e08de)
- 🐞 修复:预览瞬时失败原地重试一次并解除失败 URL 记账 (726e504d)
- 🐞 修复:消息中心筛选 tab 按 chip 取 6px，固定横屏 tab 条高度防裁字 (48d87a9f)
- 📚 文档:决策账第七节——114枚契约铺满未入库的量化理由(输出可见 24000→2730) (3445f530)
- 🐞 修复:批注线程串行写入并修正回复删除范围 (d76fcf16)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (5fdd8946)
- ⚡ 性能:缓存成功探测结果,重复粘贴不再重复出站 (f27643ef)
- 📚 文档:消费账勘误——'HEAD 面 129 全带契约'是索引面读数,三面实测改正(HEAD 15/129) (a6fa3a07)
- 🐞 修复:批注抽屉移出预览模态避免被裁切 (99e6dd75)
- 🐞 修复:register circle index shell and land circle legacy redirects with regression tests (56edccc5)
- 📚 文档:决策账补'双仓同步口径'(三端核对/两个闸的边界/跳钩留痕) (d7c0951a)
- 🐞 修复:WMI 派生禁窗口径实测修正(CreateFlags 致 ret=21,ShowWindow 须 uint16) (55ff45df)
- 🐞 修复:WMI 派生禁窗口径实测修正(CreateFlags 致 ret=21,ShowWindow 须 uint16) (514c9537)
- 🐞 修复:restore miniapp backflow wiring and close suite failures (fa1329db)
- 🐞 修复:批注抽屉固定到视口右侧避免裁切 (b7d75e44)
- 🐞 修复:未登录也渲染 AI 面板欢迎面(小方招手图) (66f7fd92)
- 🔧 工程/其他:reseal root guard after merging 329 skin gate with 330 route/push gates (0a4a20f5)
- 🐞 修复:合入后清掉面板 8px 与透明命中层的 rounded-sm 死类 (ef6eb8bb)
- 📚 文档:决策账补'并行会话提交安全'复盘(amend 孤儿化事故 + 五条规矩) (9363c492)
- 🐞 修复:重建 P1-3 校验器与 P0 接线(validator/test/index/agent,均基于当前 HEAD) (a5796134)
- 🐞 修复:清除分支遗留 3 处圆角死类/几何值 (ac6a8a5c)
- 🐞 修复:圆角角色分支收口（hero 取档 + 补回 provider-colors） (02ead6d1)
- 🚀 新功能/改进:恢复 P0/P1-3/P2 产物(14 个新路径,被 git-sync-converge 丢弃后按工作树重建) (7bfc0e12)
- 🚀 新功能/改进:校验器补 pattern/长度/范围(P1-3),声明才校验 + 5 条锁 (a7f6fe01)
- 🐞 修复:导出报表圆角改用 md/xl/2xl 变量档 (2451a16a)
- 🐞 修复:清尽圆角单一源守门 77 的死类与偏档字面量 (982a66ef)
- 📚 文档:圆角角色取档规范同步到守门与工程文档 (372ec29d)
- 🐞 修复:圆角角色归位并封死动态取档（重放到当前 main） (da9dc518)
- 🐞 修复:HEAD 遗留圆角角色归位（4 文件，不触工作树删除档） (7d0fa428)
- 🐞 修复:mark retail fallback cost unknown and document prefix lookup (15988422)
- 🚀 新功能/改进:补充模型目录诊断并修正 Gemini 测试模型 (c98579a6)
- 🐞 修复:修正配置级连通测试并暴露失败原因 (f4cca169)
- 🚀 新功能/改进:42 个 rn-only 待审屏清零，契约 62/51/0/14 (9bf160b4)
- 🔧 工程/其他:壳声明件跟随新落承载页(270 条说明符) (8e9eeb9d)
- 🚀 新功能/改进:批注面板支持手动刷新协作线程 (627a2953)
- 🚀 新功能/改进:文档批注持久化与评论线程 (11fbfad5)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (0ddf13b4)
- 🚀 新功能/改进:门 329 加 V4——亮/暗两档皮肤映射集合必须一致(单侧漂移判红) (ffa2cfe0)
- 🐞 修复:预览探测改为可选鉴权并按状态码给出可辨原因 (99f13770)
- 🚀 新功能/改进:皮肤视觉腿——登录浮层 scope 随皮肤,新增 e2e 中性大面零容忍(门 329 配套) (122c62a2)
- 🐞 修复:PDF 批注采集卡置于查看器工具栏下方 (05efecc4)
- 🔧 工程/其他:门 329 登记缺省判面——守护全量档可判(auto:--staged⇒索引面,否则 HEAD) (cb7f8dc0)
- 🚀 新功能/改进:新增门 329 皮肤表面覆盖——新增 --color-* 角色必须回答是否随皮肤 (817a1483)
- 🚀 新功能/改进:补齐 PDF/PPTX 文档批注锚点 (557e2773)
- 📚 文档:记录主题皮肤边界——随皮肤清单/刻意不随族/高对比优先级 (e922f367)
- 🐞 修复:皮肤二期:容器底/描边/链接/选中整族随皮肤,高对比块移序压过皮肤 (9adca798)
- 🚀 新功能/改进:预览图标多源兜底,兼容 SVG 与标准 favicon 路径 (b5a03ed3)
- 🐞 修复:mark retail fallback cost unknown and document prefix lookup (f4cc0e38)
- 🐞 修复:normalize provider-prefixed model for pricing and prefer config cost (3bbb1bb2)
- 📚 文档:会话侧禁止直跑部署脚本,统一走 marker 无窗口通道 (80b5ecb5)
- 🐞 修复:统一查看器修复 PDF worker 版本漂移与 Office blob 后缀丢失 (8b4e4e9e)
- 🔧 工程/其他:锁住 isJoined 子查询外层 circles.id (94100267)
- 📚 文档:Recent updates 跟随水印提交 (5e83603a)
- 🐞 修复:主题色「芭比粉」整站换肤——固定亮档、CTA 随主色 (1d297f6e)
- 🐞 修复:预览卡图标去掉懒加载,内联 data URL 即时显示 (a14f9eef)
- 🐞 修复:主题色更名「芭比粉」并同步描述(五语言) (e4621ea8)
- 📚 文档:同步 Recent updates 与新增文件水印 (018ec08b)
- 🐞 修复:收口计费冻结/欠费/成本账剩余缺陷 (b232f323)
- 🐞 修复:限定 isJoined 子查询外层 circles.id (77ccee1a)
- 🐞 修复:桌面构建链与登录自启全静默，消除前台黑窗 (73f4a208)
- 🐞 修复:樱花粉皮肤加深色板,点选后肉眼可辨 (1701a5f5)
- 🐞 修复:站点图标改为服务端内联 data URL,规避 CSP 与媒体代理失败 (404eda95)
- 🐞 修复:圈子读面下发 isJoined 并补列表/详情锁 (2cd51846)
- 📚 文档:Recent updates 段跟随 banner 红条修复 (c0400a73)
- 🐞 修复:dev 壳(8801)跳过桌面桥握手,消除首屏误报「请更新桌面端」红条 (fbf3a0a4)
- 🚀 新功能/改进:学生本人考勤页补入小程序 own 映射 (4265d816)
- 📚 文档:补齐 admin 圈子 UI 验收与 RN↔小程序一致性报告 (c7f0a422)
- 🚀 新功能/改进:统一圈子 group 共享屏并修正 custom-nav 状态栏 (b6404d14)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (15e80abf)
- 📚 文档:五项产品裁决结清，功能账 97/0/0 (4dcd377d)
- 🔧 工程/其他:落产品裁决与功能账结论 (d9d0fdca)
- 🐞 修复:模型选择 props 与内容尺寸三端对齐 (36310cc2)
- 🚀 新功能/改进:银行卡列表改为提现账户只读投影 (d9094f67)
- 🚀 新功能/改进:收口全量路由契约与话题字段漂移 (f0c791cd)
- 📚 文档:会话侧禁止直跑部署脚本,统一走 marker 无窗口通道 (89a763d5)
- 🐞 修复:统一查看器修复 PDF worker 版本漂移与 Office blob 后缀丢失 (2b1c9874)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (26dfe127)
- 🐞 修复:收紧模型遥测归属与合并边界 (89993fdd)
- 📚 文档:自动同步缺口账本到现读口径(镜像 257 · 缺口 20) (fc679013)
- 🐞 修复:圈子读面下发 isJoined 并补列表/详情锁 (87a1542c)
- 🚀 新功能/改进:完善 AI 模型遥测、治理与模型级诊断 (5c916764)
- 🐞 修复:附件正文轮禁用子代理与工作区文件工具 (8d2b201c)
- 🐞 修复:附件正文强制进入主 Agent 且禁止再派子代理找文件 (114a9bb3)
- 🚀 新功能/改进:链接预览加载站点真实图标并保留字母块回落 (36b89ba7)
- 📚 文档:Recent updates 段跟随合并提交 (1c9613b6)
- 📚 文档:同步 Recent updates 自动段(含头像菜单三笔) (c80cc603)
- 🐞 修复:头像菜单字号项与设置页同名(聊天字号) (506a560a)
- 🐞 修复:上传鉴权补 X-Requested-With,发送闸拒绝未就绪附件 (13d6a6d1)
- 🐞 修复:外观子菜单主题项对齐主题卡四选一（随系统/珍珠白/曜石黑/樱花粉） (eb69a5ac)
- 🚀 新功能/改进:头像菜单按 Qoder 式分组整理，外观设置收进子菜单 (aeaa2bd2)
- 🚀 新功能/改进:主题色改三字名(随系统/珍珠白/曜石黑/樱花粉) (86046f21)
- 🐞 修复:媒体计费卡去重并显示倍率 (b6b123b9)
- 📚 文档:补明 08db→A40E 换锚顺序 (0fc2771b)
- 📚 文档:修正 v2 feed 换锚顺序注释 (057b9281)
- 📚 文档:明确换锚顺序，0.1.97 zip 仍用 08db、0.1.98 起才切 A40E (8b242158)
- 📚 文档:修正 legacy 兼容提交号并注明 pub_date 必填 (0dcff280)
- 🔧 工程/其他:链接预览卡升级为站点字母块与标题域名双行版式 (aa23811b)
- 🐞 修复:HTML 查看到主对话改用 .txt 安全载体 (ba691eaa)
- 🐞 修复:补 chat.officePreviewLabel 五语言词条 (c472e75b)
- 🐞 修复:已上架中转站 token 模型不再显示免费 (e2f2e6eb)
- 🚀 新功能/改进:主题设置收拢为一张「主题」卡(明暗+主题色) (2952c6f4)
- 🐞 修复:合并 feed 补 pub_date，满足 Tauri v1 RemoteRelease 必填字段 (754b7caf)
- 📚 文档:记录 legacy platforms 并入 v2 feed 的兼容收口 (be62a7eb)
- 🐞 修复:v2 feed 并入同版本 legacy platforms，兼容 0.1.93 及更老 v1 客户端 (e7868a68)
- 🔧 工程/其他:重烘 legacy feed 快照，补 size/sha256 供 v1/v2 双解析 (825d7ddb)
- 🐞 修复:updater 条目支持可选 size/sha256，v2 兼容字段 (8b47b884)
- 🐞 修复:修复查看器 AI 面板被 max-h 约束塌成 2px (44cff6c7)
- 📚 文档:记录 v2 胶囊链补齐、双信任锚与自动更新验证 (39a6a2bb)
- 🚀 新功能/改进:链接预览卡按原因显示文案并补域名副行 (051c2887)
- 🚀 新功能/改进:新增粉色界面主题预设,自定义主题补齐侧栏与工作区面板 (20add34f)
- 🚀 新功能/改进:v2 更新链改双信任锚（A40E 新锚 + 08db 旧锚），为 0.1.97 起 zip 换签铺路 (8f28929b)
- 🐞 修复:v2 feed 用带类型的生成格式（保留 schema=2 payload），修正 TS 类型收窄 (6464dc99)
- 🚀 新功能/改进:烘焙 0.1.96 v2 zip feed，恢复 Windows 胶囊链更新（zip 用旧信任锚 08db 引导签名） (94c2bb3b)
- 🐞 修复:目录前缀 ID 回退匹配中转价，消除免费误显 (278f6118)
- 🐞 修复:恢复 tauri.conf 版本 0.1.97，修正 CSP 提交误回退的版本号 (51acaecd)
- 🐞 修复:connect-src 允许 blob:，修复统一查看器图片/PDF/Office 不可预览 (0a98d009)
- 🐞 修复:工具结果 URL 抽取复用链接预览边界判据 (c9db2017)
- 🐞 修复:对齐标准价倍率并收口媒体/动态成本展示 (49951875)
- 📚 文档:记录官方私钥找回与 0.1.96 重签收口 (b86a31c6)
- 🚀 新功能/改进:0.1.96 更新清单改用官方私钥签名(A40E05DD)并恢复推送 (f4f76ea7)
- 🚀 新功能/改进:统一文件预览与 AI 文档解读,附件正文进入会话上下文 (e46cab36)
- 🐞 修复:定价行按大小写精确匹配计费查询,避免同名大小写存量取错价 (786c3f06)
- 🐞 修复:token 公示价改用 ai_pricing 计费基准,消除 13 个模型公示/结算漂移 (47d82604)
- 🚀 新功能/改进:深化 AI 模型遥测、配置治理与模型级诊断 (7704b334)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (c231262b)
- 🚀 新功能/改进:add RN and miniapp community i18n keys, wire HomeMain route (1df07918)
- 🚀 新功能/改进:wire RN HomeMain to shared community screen and align miniapp home (a70b622d)
- 📚 文档:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (7e1d1ab8)
- 🐞 修复:LLM 预扣也严格 fail-closed,写库失败不再免费放行 (d4095b58)
- 🐞 修复:过期积分冻结改为每 10 分钟回收 (2bbf08ad)
- 📚 文档:自动同步缺口账本到现读口径(镜像 257 · 缺口 20) (16ba8ee9)
- 🐞 修复:视频预扣按实际 duration 冻结,不再只冻结 1 秒 (399d3459)
- 🐞 修复:媒体预扣严格 fail-closed,写库失败不再静默放行 (067b2b09)
- 🚀 新功能/改进:CommunityHomeScreen 增加 embedded 嵌入模式(供宿主自带滚动容器复用) (781aa003)
- 🐞 修复:释放媒体预扣改为加回余额,避免二次扣款 (b22d28f9)
- 📚 文档:记录 0.1.96 签名链阻塞与 feed 回滚处置 (45ddfb2d)
- 🔧 工程/其他:codeRuler 升到 enforce (7ce8b7a2)
- 🐞 修复:回滚更新清单至 0.1.94——0.1.96 签名密钥与应用内嵌公钥不匹配,禁止自动更新推送 (692c097f)
- 🐞 修复:链接预览 URL 抽取按 Unicode 边界截断,根治中文正文粘连导致的暂时无法判定 (911ca70f)
- 🚀 新功能/改进:抽出智汇AI社区首页共享屏 CommunityHomeScreen(只落屏未接线) (0c5dbc92)
- 📚 文档:更正v2 reference口径 (ab0204f3)
- 🚀 新功能/改进:R11 预热隐藏画中画窗，去处理首帧压到 14-41ms (9965e180)
- 🐞 修复:媒体请求接入预扣冻结与失败退回 (737e77e6)
- 🐞 修复:token 零售价按公开配置成本 3 倍兜底 (8d4f17b2)
**2026-11-26**
- 🐞 修复:号池换号交代改按事件来源渲染 —— store 通道停在 platform 时自己的号池也能看到换号交代 (9f59d3ec)
- 🚀 新功能/改进:换号交代只对「我的号池」可见 —— 平台/auto 继续无感 (85c6c9dc)
- 📚 文档:auto 无感口径的残留注释与 props 说明归位 (9af3550c)
- 🚀 新功能/改进:模型名对用户隐藏 —— 计量徽章/明细/头部模型 chip 不再暴露实际模型 (5d6fcb67)
- 🚀 新功能/改进:auto 换腿对用户完全无感 —— 下线 fallback 横幅与气泡交代行 (6377fd2c)
- 🐞 修复:auto 转移链按真机探针重排 —— 换掉实测 401 的 qwen 腿,补 xai grok (5cf82cf2)
- 🐞 修复:auto 第二档(默认链兜底位)补 agnes 转移链 (13769947)
- 🐞 修复:auto 失败转移闸门放宽到 MODEL_NOT_CONFIGURED / PROVIDER_NOT_IMPLEMENTED (0b727ced)
- 🐞 修复:auto 首选补故障转移链,流式前置检查不再拒字面 auto (99a6425f)
- 🚀 新功能/改进:人设v2与生成上限入配置 (73543ed2)
- 📚 文档:0.1.96 发版说明补齐实测结果与应急通道/NSIS 处置 (1dd57108)
- 🚀 新功能/改进:社区页补齐分类图标与语音/图搜入口(对齐小程序 InputArea) (4ed0963f)
- 🔧 工程/其他:移除用完即弃的本机应急签名 workflow(密钥不经仓库/不依赖常驻 runner) (18fc666c)
- 🚀 新功能/改进:烘焙 0.1.96 更新清单(windows-x86_64 正式签名) (1fa5e93f)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (9f29396a)
- 🚀 新功能/改进:统一五入口导航并落地智汇AI社区页 (88e45fd4)
- 🔧 工程/其他:签名通道按 Tauri 约定对 minisign 明文私钥整段 base64 编码 (59737a20)
- 🔧 工程/其他:签名通道从 minisign 私钥文本提取 base64 密钥行 (b4d9c162)
- 🔧 工程/其他:签名通道按 base64 清洗私钥空白 (78243d9a)
- 🔧 工程/其他:修正签名通道 tauri CLI 路径 (d71be1d6)
- 📚 文档:自动同步缺口账本到现读口径(镜像 257 · 缺口 19) (84a66989)
- 🔧 工程/其他:签名通道兼容 base64 私钥内容 (795dd0fe)
- 📚 文档:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (8935134c)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (61b4658b)
- 🔧 工程/其他:增加本机应急签名通道(workflow_dispatch,只签名不构建) (55baff81)
- 🐞 修复:NSIS 模板残留手改登记为侧车补丁,修复 Tauri CLI 2.11.4 漂移校验 (1f3fd2e8)
- 🐞 修复:llm_chat 补记平台成本账 (2d4b9e53)
- 🐞 修复:生成上限可配并提到1600 (c3e33966)
- 🐞 修复:UserInfoCard 同名不同物整对裁决 not-applicable(26 键外置),清 3 条失效映射;InputArea selectedModelVendor 落账。props-parity 由既有红转为 exit 0 (d3d593d1)
- 🔧 工程/其他:Windows 构建支持 self-hosted 快速通道(vars.WIN_RUNNER 开关) (ba7f1b00)
- 📚 文档:0.1.96 发版说明与回滚方案 (8e5856db)
- 🐞 修复:40题免费裁判预算 (eea59756)
- 🚀 新功能/改进:免费档节奏与探针预算 (f9288892)
- 🐞 修复:补登录/兜底/追问卡/铃声名文案键 x5 语言;miniapp-taro 与 mobile-rn 的 --target 门零缺失,web placeholder-arity 归零 (b54882cd)
- 🐞 修复:迁移链对齐 -- journal 移除 5 条已删迁移,补录 2 条漏登记(device_task_execution/device_task_approval,均幂等);journal 与磁盘 sql 零缺口 (1a38a513)
- 🐞 修复:按调用类型选价并补 LLM 积分零售价下限 (d8206c1b)
- 🐞 修复:显式题库路径不再引用未定义 res (64275cb8)
- 📚 文档:记 40 题免费裁判读数与付费阻塞 (4107a8cf)
- 🚀 新功能/改进:40题题库防缩表并启用全量戳印 (f0d5c0c8)
- 🐞 修复:beforeBuildCommand 自动补齐 CLI workspace 依赖 dist (542e06e1)
- 🐞 修复:CJK 感知 usage 兜底并补断流 partial 结算 (19191473)
- 🐞 修复:补齐桥命令族五条 ACL 授权 + 版本 0.1.96 (38260195)
- 🚀 新功能/改进:质量尺支持显式裁判模型 (cf664048)
- 📚 文档:公开证据对齐最终 main c24fbf66 (42c46ab4)
- 🐞 修复:重生成合并后端点钉面，恢复 C 门 9/9 (5a459a02)
- 🐞 修复:封堵媒体未定价白嫖并修正动态/断流结算 (ce79a17d)
- 🐞 修复:画中画按主窗内容区 1/4 + 修复 native bridge ACL 与生产 devtools 编译 (#292) (457f389e)
- 📚 文档:复跑 benchmark 对齐 2b76bc5c，刷新公开证据 (6ed04949)
- 🐞 修复:重生成 CLI 端点钉面，修复合并后 C 门陈旧 (2b76bc5c)
- 📚 文档:报告对齐合并后 HEAD d98103e1 (ecae0167)
- 📚 文档:报告对齐重建后的 HEAD 并同步最近更新 (8a078efd)
- 📚 文档:固化 6/6 安全 benchmark 报告与账本读数 (074f3ae1)
- 🐞 修复:协议测试移入 tests 面并同步最近更新 (eb5e876f)
- 🚀 新功能/改进:三端共享 ACP 契约并发布安全 benchmark (791c94d1)
- 🚀 新功能/改进:register all 15 mcp-extended routes on loopback host (9d9b5714)
- 🚀 新功能/改进:接代码面私有尺子(仓外12隐藏用例,落账前候选vs main) (093e832a)
- 🐞 修复:探针也换本进程运行时,服务身份 PATH 不再参与 (38eea2c6)
- 📚 文档:标清质量尺是模型轴,非代码 diff 证明 (ad34ede6)
- 🔧 工程/其他:追认 070506b2 三把尺接线 (aa7a4040)
- 🐞 修复:修 cmd.exe 引号剥断,真 probe 19.8s 通过 (50db2bad)
- 🐞 修复:修 cmd.exe 引号剥断,真 probe 19.8s 通过 (d1d20320)
- 🔧 工程/其他:质量尺切 observe(落账后逐版戳印判分,暂不升 enforce) (06a48837)
- 🚀 新功能/改进:补三把尺(runner真空跑/逐版戳印/供票漏斗+行为成本报表) (070506b2)
- 🚀 新功能/改进:私有评测测试隔离到 tests-isolated/ + 修 write_template 路径二义性 (79c0faa0)
- 🚀 新功能/改进:open native PIP directly from chat checkpoint notice (901b2f0a)
- 🐞 修复:归一黑名单大小写 (ba63f7a5)
- 🐞 修复:固化缺价模型黑名单并堵住 enabled 零价入库 (1f942408)
- 🐞 修复:封死免费模型上架并清理公开免费行 (7c91e54d)
- 🚀 新功能/改进:通过申请回执带剩余额度，卡片直接显示还能通过几个 (4049f421)
- 🚀 新功能/改进:bridge checkpoint resume across native PIP windows (e9633d7e)
- 🚀 新功能/改进:质量尺子调参透传层(配置可调 minJudged/window/minDelta/datasetDir) (039ce4dd)
- 🔧 工程/其他:登记 WorkBuddy 暴露会话指纹 (4fcc94e9)
- 🚀 新功能/改进:dev 看守接入 main 自动追新 (8fdc16c4)
- 🐞 修复:修正 7 个模型零售价并补齐生产官方 DeepSeek 行 (e2317ccd)
- 🐞 修复:enforce quarter-screen defaults and dynamic capability labels (54e96413)
- 🐞 修复:fetch 直连失败后回退环境代理 (ca969fea)
- 🐞 修复:清理缺价聊天模型并启用入库价格闸门 (10747f43)
- 🐞 修复:同步腿不再自动上架未定价模型并补 7 个可核实成本价 (d0be4a01)
- 🚀 新功能/改进:close TRAE parity gaps (8ff87338)
- 🐞 修复:同步腿不复活非聊天与免费模型 (92649d93)
- 🔧 工程/其他:私有评测补 --validate/--init-template 与 datasetDir 透传 (75c0c21d)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (41dc3ba4)
- 📚 文档:RP-45 结清(质量尺子已接进落账后 + 门 328 钉住回潮;剩余建真题库属机主) (1ca7ba0f)
- 🐞 修复:按类型隔离缺成本模型 (2ff82e3b)
- 🚀 新功能/改进:新朋友卡片加「导出审计」，带鉴权拉 CSV 并触发下载 (04a798e4)
- 🐞 修复:切号预检改按客户端票窗判据,票窗不足先换票、换不出即拒切 (b49e901b)
- 🚀 新功能/改进:好友自动化加桥侧熔断开关与审计导出（CSV/JSON），审计保留扩到 200 条 (df0fba27)
- 🚀 新功能/改进:巡检自愈唤醒改环境变量开关（BRIDGE_FRIENDS_AUTO_WAKE_MS，默认关闭不抢焦点） (045b4651)
- 📚 文档:add release-profile R8 real-login run (222070a7)
- 🚀 新功能/改进:移动端 Agent 聊天补预扣与 usage 结算 (89c00d27)
- 🐞 修复:deploy-lock break-stale 遇 rename EPERM 时归档后直接清理（身份再核对 + 重试3次） (0a7a11bd)
- 📚 文档:close R8 and remove five completed R10 rows (f22fa6d3)
- 🔧 工程/其他:add real-window R8 PIP collapse/expand/reopen harness (b95e4186)
- 🐞 修复:最小化按窗口收起上报、进页判据改看列表行、未进页不谎报成功 (481b1985)
- 🚀 新功能/改进:在最新快照上落地保活与签到闭环 (bccb723a)
- 🚀 新功能/改进:好友通过加日上限与最小间隔两道闸（默认10个/24h、60s间隔） (e2ad8c86)
- 📚 文档:add R10.4 six-way throttling (78499db9)
- 📚 文档:自动登记近期更新 (f0be38ca)
- 🚀 新功能/改进:托盘态热键唤醒(-Wake/wake:true) + 去掉扫后压窗 + 5.1语法回归 + 锁EPERM重试 (911173c0)
- 🚀 新功能/改进:补积分冻结健康大盘与公示价成本回填 (aa203ce9)
- 🚀 新功能/改进:throttle multi-session wall MJPEG at 8fps (8d83ab4a)
- 📚 文档:unify R10.3 at six sessions (daf59ccd)
- 🔧 工程/其他:R8 画中画收起/展开/收起态重开按钮语义（3 断言） (9a6e21fb)
- 🚀 新功能/改进:allow six concurrent sessions per owner (26842f19)
- 🔧 工程/其他:补窗口收起回快照与提示文案用例 (dc101a74)
- 📚 文档:record R10.3 pip wall (a66b29c6)
- 🚀 新功能/改进:render multi-session pip wall in one panel (4833cd70)
- 🚀 新功能/改进:好友申请扫描支持窗口收起时回退过期快照 (d2d9a8a3)
- 🐞 修复:补齐微信好友扫描视图字段以匹配桥返回值 (381e777f)
- 📚 文档:自动登记最新合并提交 (ac1f4897)
- 🔧 工程/其他:合并后补齐合并工具自动追加的溯源水印 (064257d5)
- 📚 文档:自动登记 2026-11-26 近期更新 (3aa846a7)
- 🐞 修复:补齐drama/exam与流式聊天收费,冻结写入定价快照并加后台零价/负毛利护栏 (4eff1347)
- 🐞 修复:重落地被并发 reset 甩掉的质量尺子接线(双凭据已备份,rerun 纯增量) (afaf423a)
- 🐞 修复:门 328 Q3 收紧成形状判据(第二入口=真拼 argv / 真宿主,裸路径提示不判) (8b7e2c90)
- 🐞 修复:豆包 exe 解析补 App Paths 注册表兜底,收口扫描式导入取证与暂存工具文档 (cefcbc0b)
- 🚀 新功能/改进:质量尺子接线自主环 + 门 328 接线与保密守门 (17237889)
- 🐞 修复:豆包 exe 解析补 App Paths 注册表兜底,收口扫描式导入取证与暂存工具文档 (7897a458)
- 📚 文档:质量尺子接线自主环与门 328 点名(RP-45 结清前置:档位/停派语义/三型静默失效出口) (6bfe876b)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (6cdf79d1)
- 🐞 修复:staging 复用 mapping 链并补回滚回归 (7dd37cdd)
- 🔧 工程/其他:R8 收起态不覆盖完整尺寸，重开仍按原高度恢复 (7c3ece58)
- 🚀 新功能/改进:扫描支持 force 实时采集，卡片 30 秒自动刷新并可「立即扫描」 (14de8963)
- 📚 文档:对标落地 RP — 接 auto-evolve 外部质量尺子(尺子本体已入库,在等题库/守门接线) (e27d8cff)
- 🚀 新功能/改进:豆包归档→Claude Code 会话 staging 导入工具(先写undo清单可回滚) (783236ab)
- 🐞 修复:L03 审批管道按换行分帧，byte 模式不再假设一次读完整帧 (f65ce579)
- 📚 文档:登记私有成对评测尺子(逆向 PyBot/SmolTalkBench 的外部质量尺子,后端 ai-service 工具) (90165f52)
- 🐞 修复:L03 受限管道同时拒绝 SMB 远端连接（PIPE_REJECT_REMOTE_CLIENTS 进真实创建标志） (ec7a6ee2)
- 📚 文档:record R10.2 monitor all active sessions (47016ee3)
- 🚀 新功能/改进:L03 审批反向通道 —— 受限命名管道真实收发（复用当前用户+SYSTEM ACL） (0283a6ef)
- 🚀 新功能/改进:好友扫描加结果缓存与 3 分钟后台巡检 (d1a7fcfa)
- 🚀 新功能/改进:monitor all active Browser Hub sessions at once (97eb6d1e)
- 🚀 新功能/改进:后台消息点击实现零打扰导航，扫描不再需要窗口到前台 (fa27012c)
- 🐞 修复:L09 收口 —— 无保护器时拒绝明文落盘（plaintext 仅显式 opt-in） (4f96507e)
- 🚀 新功能/改进:采集后把微信压到窗口背后，后台常驻不再挡屏 (415c696b)
- 🚀 新功能/改进:收口 L07/L11/L12（桥版本握手 / 更新代理回退与灰度 / 通道域隔离） (1b0a6791)
- 🔧 工程/其他:wechat-hub 新朋友卡片令牌收敛与 PR#276 文案增强手工合并 (fff8d07e)
- 🐞 修复:扫描不再把「读不到窗口」当成 0 条待处理 (21be142d)
- 🚀 新功能/改进:私有成对评测体系落地(逐版本胜率+骤降哨兵复现 SmolTalkBench) (ccc99924)
- 📚 文档:record R10 / R10.1 / R10.1d PIP closure (0127f690)
- 🐞 修复:新朋友卡片移到「联系人与群成员」并对 bridge 账号常显 (d776c568)
- 🐞 修复:收口无会话 LLM 与 WS 免费通道 (681278e4)
- 🐞 修复:default monitor URL and exact session rewrites (f95f0cff)
- 📚 文档:账本补记 PROJECT_PLAN 13 行已勾选 (e6e04f72)
- 📚 文档:L01-L16 13 项勾选收口（账本 2026-11-26） (8875c777)
- 🚀 新功能/改进:L09 收口 —— MCP OAuth 检查点默认 DPAPI 封装、失败不回落明文、退出清内存副本 (f8366476)
- 🐞 修复:豆包写回腿兼容回灌态 name 形态 cookie 并钉死回归 (3837068e)
- 🐞 修复:wechat-hub 剩余20组件字号令牌收敛 text-xs/sm→text-label/body (db336017)
- 📚 文档:补 L01-L16 落地收口账本（13 项读数 + L09 消费侧缺口） (e1f9f59f)
- 🚀 新功能/改进:L05 收口 —— live-chat 未知消息类型进注册表拒绝并回错误帧 (0a14844e)
- 🚀 新功能/改进:全收费成本加成与积分预扣冻结,媒体未定价 fail-closed (bacf8ef4)
- 🚀 新功能/改进:L08 回环 host 启动接线(默认关/开关拉起/ping token 闸/shutdown 收口) (67a08fb4)
- 🚀 新功能/改进:L05 桌面通道注册表——19 条 invoke 命令名单一来源(调用点零字面量 + 与 Rust 实现互校验) (1c6d919a)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (74e73cb7)
- 🐞 修复:add dock monitor failure message in five languages (d11161bb)
- 🐞 修复:dock PIP without pre-open tab and keep MJPEG status running (7e3084b0)
- 🐞 修复:还原 device_executor.rs 被误带入的 90 行删除,只保留 4 条 L04 注释 (1e6b7581)
- 🚀 新功能/改进:豆包客户端整包 cookies 十分钟回灌号池并补中文 lnk 兜底 (14ba2807)
- 🐞 修复:hr-lifecycle 与 wechat-hub 管理页字号令牌收敛 text-xs→text-label (117cf7ef)
- 🐞 修复:好友申请扫描改为「行内必须有通过按钮」并兼容 PowerShell 5.1 (d0e658cd)
- 📚 文档:L04 命令暴露面 —— 43 条 tauri 命令补齐 /// 用途注释,棘轮存量债清零 (42ec3569)
- 🚀 新功能/改进:L04 第二层 —— tauri 命令暴露面文档棘轮(127 命令/43 条存量债登记,新增必须带用途) (7d5f618e)
- 🚀 新功能/改进:L14 第二层 —— CLI 接入 @ihui/agent-sdk,方法名零字面量(棘轮存量债清零) (0b5b4c11)
- 🚀 新功能/改进:L08 MCP Host 回环服务(listen(0,127.0.0.1) + per-route token + 注销 abort 计数/404) (bd672419)
- 🚀 新功能/改进:L05 通道注册表(未注册即拒+计数审计) + L06 runtime-policy 热更新(整份拒/who-when-why/5s SLA) (50a1ad68)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (9927922a)
- 🚀 新功能/改进:企鹅号 RSS 单篇全文源并禁缓存 (c2a03ab6)
- 🔧 工程/其他:补豆包票有效性核验 fail-closed 回归锁 (75833e0f)
- 🔧 工程/其他:钉死 msToken latin1 往返与逐键 Cookie 元数据回归 (28827903)
- 🚀 新功能/改进:L14 三端共用协议契约(方法表/错误码单一真相源 + 全仓字面量棘轮 4 项存量债) (82703bb1)
- 🐞 修复:豆包写回自检按字节复核兼容存量U+FFFD损坏票 (dbe28787)
- 🐞 修复:补齐好友自动化的接线改动（上一提交漏带 7 个已跟踪文件） (a73a9e64)
- 🚀 新功能/改进:好友/群邀请自动化闭环（默认关 + 二次校验 + 频次闸 + 审计） (d8faddd9)
- 📚 文档:登记 R10/R9.4 两项已完成对标成果(完成即删轮次待兜底器清偿) (880eaabe)
- 🐞 修复:豆包切号前置票核验与关断诊断根治假绿 (243f50fd)
- 🚀 新功能/改进:L13 窗口安全构建期断言(devtools 出生产默认特性 + CSP/裸权限四条判据,cargo check 通过) (0b945383)
- 🚀 新功能/改进:exe路径解析补 .lnk 快捷方式兜底覆盖非标准安装目录 (c2a52a5e)
- 🐞 修复:客户端关断静默 taskkill GBK 噪声并统一补充启动走 explorer (ecd4299d)
- 🐞 修复:豆包 Cookie 写回逐键元数据复刻与 msToken 无损往返修复 load problem (7186d973)
- 🔧 工程/其他:补 aiInputGlow 四档 RN↔CSS 令牌配对映射到跨端一致性门 (2f35ddf4)
- 🔧 工程/其他:刷新本机服务清单真相源(新增 IHUI-PG-TEST 条目与采集时间戳) (416f18f2)
- 🐞 修复:管理端财务/HR页字号令牌收敛 text-xs→text-label 并补诊断真可刷口径 (2ba2cd7b)
- 🚀 新功能/改进:R10 全面超越——登录态跨重启、模板自动建会话、工作面停靠监看 (b10f10ab)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (740b8f4c)
- 🚀 新功能/改进:L03 审批反向通道三队列协议(断线不丢/重连按序补发/requestId 幂等,7 测试) (063d485b)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (d0c26f53)
- 🚀 新功能/改进:L02 Job Object 执行器三场景验收(组内进程计数+整树终止,真实进程 3/3 绿) (cfdd4278)
- 🔧 工程/其他:格式化登录抽屉内容区 (759fd2a7)
- 🐞 修复:实拍修正登录抽屉遮挡与头像占位 (09b7a9b0)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (9fd163fb)
- 🚀 新功能/改进:分析结果补条形可视化（关键词/参与者） (b87c5acf)
- 📚 文档:最近更新脱敏旧供应商代号 (78e99b3b)
- 🚀 新功能/改进:L01 三入口接线(终端/MCP/内置工具共用同一决策出口,窄 allow 精确匹配 + 16 测试) (3b2d4aaa)
- 🚀 新功能/改进:R9.4 HTTP-first monitor + restart recovery (8870bfb4)
- 🔧 工程/其他:登记四处 RN 样式档位在期分叉并修正过期登记 (c4e3c1f6)
- 🔧 工程/其他:审计 mock.calls 元组显式断言,消除 TS2493 (40b2bde1)
- 🐞 修复:三处跨端文案漂移按 web 基准统一 (38ad1cf2)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (fe62f59a)
- ♻️ 重构:端口族判据解锁 ask/create 迁共享壳 (5f2fe78f)
- 🐞 修复:内容防丢闸 JSONL 注释识别补 # 前缀(与 origin/main 同字节,收敛前置) (8500b9c1)
- 🚀 新功能/改进:登录弹窗对齐 RN 底部抽屉,跨端几何档真收敛 (1919bf73)
- ⚡ 性能:铃声改 48kbps MP3,主包 1934KB→1838KB 过 90% 水位线 (49869c83)
- 🚀 新功能/改进:L09 CredentialStore 接口 + Windows DPAPI 保护器 + 明文零落盘文件后端(6测试全绿+真机往返) (5cc50c13)
- 🐞 修复:C7 原生弹窗清零 + C5 字号落档 26 处(补回被 merge displace 的第19/20枚) (276ea485)
- 🚀 新功能/改进:L16 取证与QA口径固化 + L04 第一层 IPC 命令面棘轮门(基线122) (c442d134)
- 🔧 工程/其他:群动作与策略保存后主动刷新审计卡 (179e5f92)
- 🔧 工程/其他:审计视图抽成共用函数并补 HTTP 契约测试；归档评论计数并成一句 (7d914add)
- ♻️ 重构:通知设置铃声区块提取进共享屏三端统一 (cd949668)
- 🐞 修复:修掉 build-fail 的 TS2345 —— scroll-jump 测试用类型门窄化,不再硬 cast 可空读数 (1912c19b)
- 🐞 修复:修掉 build-fail 的 TS2345 —— scroll-jump 测试用类型门窄化,不再硬 cast 可空读数 (40d5cc23)
- 🔧 工程/其他:补充部署脚本的版权水印行（纯格式，无逻辑改动） (1924bf5c)
- 🔧 工程/其他:生产栈纳入 ai-service（8803）自愈，LLM 单点不再静默缺席 (599976d0)
- 🐞 修复:移动双端样式收口——页底分层、伪token、描边角色档、圆角与标点统一 (4cdb925c)
- 🔧 工程/其他:MCP 补齐桥体检与群写审计两条入口 (d447a087)
- 🔧 工程/其他:群写频次落库并留审计、桥体检接口与卡片、朋友圈长文折叠、问数结果可复制、换机部署脚本 (e9ac2468)
- 🚀 新功能/改进:R9 MJPEG 高帧兜底 + 批量 ack + 多窗验收收口 (9abca15d)
- 🐞 修复:补齐通知设置页铃声开关与铃声名的五语词条，并让安装器 e2e 兜底路径不再写死版本号 (437e72f7)
- 🔧 工程/其他:修通问数真模型链路并按写操作意图闸门；朋友圈评论结构化、问数结果行可见 (f01eebc2)
- 🐞 修复:ScreenStates 骨架块 4px 圆角并入共享 6px 档,删端内 RD 副本 (c19c9dbe)
- 🐞 修复:号池换号交代改按事件来源渲染 —— store 通道停在 platform 时自己的号池也能看到换号交代 (f9771bef)
- 📚 文档:收敛后同步英文 README 数字块(生成物,按 16b 协议普通提交) (de767bd9)
- 🐞 修复:号池换号交代改按事件来源渲染 —— store 通道停在 platform 时自己的号池也能看到换号交代 (3947ec21)
- 🚀 新功能/改进:导出补第七种格式 PostgreSQL SQL；钉住 sidecar 数据通路 (6a2b922c)
- 🐞 修复:RN 首页空态接入共享 EmptyState,问候与直播标签标点改全角 (ec610811)
- 🔧 工程/其他:13 条 RP 行补归属/在等交代并把证据指针迁入 docs/benchmark-evidence (2bfc11a5)
- 📚 文档:.env.example 补上 DB sidecar 开关说明 (5f449fcd)
- 🚀 新功能/改进:引入统一权限决策对象 PermissionDecision 与唯一 decide() 入口(L01/P0) (1ee1792e)
- 📚 文档:落库 wave2 对标清单与 QA 报告到 docs/benchmark-evidence/2026-11 (8a9a3c49)
- 🐞 修复:根治 IME 上屏后首个 Enter 被吞(中文输入发送无反应) (8e59b165)
- 🔧 工程/其他:最近更新块随本轮提交刷新(渲染侧脱敏器在位,块内无旧代号) (bc296c40)
- 🔧 工程/其他:零命中收口——README 变更日志与 3 份已入库迁移头注旧代号脱敏 (2524ff00)
**2026-11-25**
- 📚 文档:钉钉真人授权完成+以本人身份调通讯录验证通过——任务#35收口 (9e2ec138)
- 🚀 新功能/改进:补最小化收起与可靠恢复 (85b5a0d3)
- 📚 文档:reproduce Doubao PIP COM activation HRESULT exactly (91c4cdff)
- 📚 文档:trace Doubao PIP ERROR_MOD_NOT_FOUND to stale COM registration (bbaded05)
- 📚 文档:钉钉指南补扫码授权页面确证——证明最后一步必须真人手机扫码 (948bd928)
- 📚 文档:narrow Codex sandbox pipe to provisioning IPC and update PDB (5dcb4b12)
- 📚 文档:re-map Codex 26.1120 app.asar and update current binaries (7abad534)
- 🚀 新功能/改进:第十九件·服务与配置面基线 (e72717b1)
- 📚 文档:钉钉权限指南纠偏——授权表查错修正+用户token链路实测+副作用留档 (bd6a6d4e)
- 🔧 工程/其他:描边消费方统一取角色名,旧别名 --color-border 等价换为 --color-stroke-default(46 文件/156 处,零视觉差异) (920648da)
- 📚 文档:据后台实测纠正权限结论——Contact.User.Read 已开通无需申请 (bd52869d)
- 📚 文档:钉钉权限指南实测复核——应用级通讯录读权限已开通 (8e2cb791)
- 🔧 工程/其他:清理旧 AppID 残留引用(测试夹具与部署文档) (11f8c386)
- 🚀 新功能/改进:连接器写操作接入 AI tool loop 审批门 (e03d3b60)
- 📚 文档:更新 0.0.30 提审版本与 vivo 审核状态 (1a11be74)
- 🐞 修复:画中画监看页避免 Tauri 探测导致 SSR 水合不一致 (fd3f0cc5)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (e80376f8)
- 📚 文档:record Codex 26.1120 update drift and current WorkBuddy helpers (fa66f049)
- 🐞 修复:思考进度条补回缺失的 5 色标(此前是无效声明 ⇒ 进度条实际无背景)。改前 `background: linear-gradient(214deg)` 一个色标都没写,而 CSS 规范要求至少两个 color-stop ⇒ 整条声明被解析器丢弃,`.thinking-progress-bar` 实际是透明底,只剩 ::before 的 45° 斜纹在动;可同段 816 行头注的定稿明写「渐变 5 色 + 流光动画」,所以这是实现遗漏而非设计选择。现按 brand accent 族补 5 色:0%/100% 与 50% 用 tint/tint-strong(rgba .18/.4 半透明),25%/75% 用实色 accent,叠在容器 var(--color-muted) 底上产生明暗;bitmap 不引入任何新色值,亮暗档由 tokens.css 自动跟随。同时确保 background-size:200% 100% 与 progressAnimation 的 background-position 位移保留(第一次替换时误删,已当场补回并现读确认 826-850 行结构完整)。验证:pnpm build:weapp RC=0 / 结论 exit 0 —— 通过;C3 主包 1840094 B 上限 2097152 B 余量 257058 B;构建日志里 postcss-calc 词法错误 1 处为存量(改前的 build-weapp2 日志同样命中 1 处),与本枚无关 (9c84cad5)
- 📚 文档:记录 vivo 0.0.29 驳回与 0.0.30 重提 (c48d96f3)
- 🚀 新功能/改进:第十八件·全量在线攻击面回归 (fc6c447a)
- 🐞 修复:6 处同色假渐变按实况落纯色 + 注释去掉 linear-gradient 字面(C6 31 → 25)。① 五枚支付按钮(default/vip/discount/subscription/gift)与招募页头部此前都写成 `linear-gradient(135deg, X, X)` —— 两个色标取同一个变量,视觉上就是纯色,等于把「渐变意图」写成了死代码,还额外占一条 C6 违规;现改为 `background: var(--color-X)` 纯色,零视觉差异。② 同色的注释里仍留着 `linear-gradient(135deg, #0550d0, #057aff)` 字面,而 C6 判据(.css 文件 + linear-gradient( )不区分注释 ⇒ 同一处被记两次;注释改写成「#0550d0 → #057aff」措辞。③ 未动的 25 处为真渐变(品牌绿 app.css 7 处、community/member/chat/developer 主色→强调色等),改纯色会改设计,按 §0.2 存量只报数、留待拍板。合规门现值读:全量 1921 文件 / 363145 行 C3=33 C4=119 C8=24 C6=25 C5=7 C7=1(C1 已 0) (8e811b2f)
- 🐞 修复:卡片内边距全仓归一到 card-spec 的 12(C1 50 → 0)。体检门现值读:全量 1921 文件 363135 行里 C1=50 处卡片容器内边距仍停在 14 档 —— 小程序侧 40 处为 p-[28rpx](=14px,含 1 处 p-[32rpx]=16 与 1 处 p-4=16),RN/共享层 10 处为 rnSpacing[md-loose](=14)与 rnSpacing.lg(=16);而 packages/shared/src/ui/card-spec.ts 的 CARD_PADDING_PX 自 2026-11-23 用户定档起就是 12(web p-3 / RN 取小档)。这批全部落地:小程序 p-[28rpx]/p-[32rpx]/p-4 → p-[24rpx]/p-3(=12px),RN 侧 → rnSpacingFor.cardPad(角色档 12)并补 import。判据未复刻:清单由门自身导出的 scanLines 现跑产出(35 文件 50 条逐条比对),改后同门重扫 C1=0,附带 C3 39→33。三端 typecheck 零新增错误(packages/app RC=0;RN 19 处与 miniapp 15 处全在他人席在飞的 admin-nav-entry / sidebar-nav / h5-home-preview / webview-navigate 族,与本批无关);受影响 10 文件 rnSpacing 仍各有 13-64 处使用,不会触发未使用 import (28a95b6e)
- 🚀 新功能/改进:归档本地媒体支持脱离桥直读 (66cee0b5)
- 📚 文档:close WorkBuddy ACP auth and initialize evidence (85113c88)
- 🚀 新功能/改进:画中画无边框窗与运行要求常显 (1d0ae842)
- 📚 文档:钉钉权限指南补现读状态——查明应用Client ID并定位两处真人卡点 (7baf1d65)
- 📚 文档:refine Doubao bash telemetry field boundary (4c840fe9)
- 📚 文档:add Doubao bash telemetry and sandbox runtime v0.11.4 evidence (32 corrections) (4cc3da39)
- 🚀 新功能/改进:第十七件·账号与凭据面哨兵 (86280cd8)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (4780fb7d)
- 🐞 修复:画中画关窗重开像素级沿用尺寸与位置 (abf08ed3)
- 🐞 修复:共享层 TabBar 键名与几何双收口。① 键名:此前 TabBarKey = home/course/ai/live/mine(2026-08 五 Tab 旧世界),而两端实况早已是 AI应用商店/广场/智汇AI/动态/我的 ⇒ 共享层放着一份「谁照它写谁写错」的契约;现改为 market/plaza/chat/feed/me,与小程序 constants/tab-bar-pages.ts 逐键同序,DEFAULT_TABS 同步换新五项。② 几何:本地自写 TAB_BAR_HEIGHT=56 / ICON=24 / FONT=10,与单一源 tab-bar-spec(61→62 胶囊高 / 24 / 11)在高度与字号上分叉两档,而这个分叉没有任何门能看见(门 128 只认同名成对文件,本文件与 RN 的 TabBar 不同名) ⇒ 三档全部改读 @ihui/shared/ui/tab-bar-spec。③ 文件本身零生产消费方(全仓无一处 import 其 TabBar),故本枚不动任何界面,只消除误导源;packages/app typecheck RC=0 (6fb5ced8)
- 🐞 修复:design-tokens 唯一源收口 + pkg-share 契约纠偏。① page-spec 引用的 rnSpacingFor.cardGap/pageBottom 与 rnGeometry.touchTarget 在表里从来没有过键(读到 undefined ⇒ 页面底部留白与卡间距实际丢失、触控目标无档可落),现补 cardGap=md(12)/pageBottom=3xl(32)/touchTarget=44(无障碍最小边,与 tapBox36 不同事);② SPACING_ROLES.cardPad 由 lg(16) 落到 md(12),与 card-spec 的 CARD_PADDING_PX(2026-11-23 定为 compact 较小档)同值,该角色全仓无生产消费方故零布局影响;③ 新增 TYPE_ROLES/rnTypeFor/taroTypeFor(只映射 TYPE_STEPS 现有 15 档,不新造字号),补 @ihui/shared#build 的 page-spec.test.ts 卡点;④ pkg-share 按 DrawerComponent 契约修正:groupedData 改 DrawerModelGroup[]{modelName,dateGroups[{date,chats}]}、drawerUserinfo 去掉契约外的 id、分类改用本页自有 ShareCategory(@ihui/types 的 CategoryItem 是 {id,label} 学习赛道口径,与后端 {id,name,count} 不同键) ⇒ miniapp 侧 pkg-share 类型错误 7→0 (ef188289)
- 🚀 新功能/改进:连接器只读能力接入AI对话tool loop(身份服务端注入/action硬拒) (39426e50)
- 🐞 修复:对齐移动端微信 AppID 与生产配置 (14412c70)
- 🚀 新功能/改进:入口存活探针——判「进程活着但已僵死」,4xx 算活/5xx 与连接失败算死,连续失败达阈值才允许自愈 (2dcda77e)
- 📚 文档:record effective Doubao sandbox policy, PIP overlay, and WorkBuddy token source (d975e11f)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (0202f031)
- 🚀 新功能/改进:朋友圈归档支持分页加载 (66ed1b4d)
- 🐞 修复:全部 code=0 包络补 string message (94c41245)
- 🐞 修复:GET /sessions 包络补 string message,修复桌面自动监看静默失败 (ecc7e650)
- 🔧 工程/其他:撤 ScreenStates geometry 过期登记——RN stateBtn 真实落到 18 后该族 diffCount 已归零,count=2 的额度留着就是门点名的免费额度(下次分叉会被静默吞掉),故删净;门128 本轮 可见几何差异13/超锚点0/未登记0/超量0 RC=0 (99d9d7b6)
- 🚀 新功能/改进:调度健康哨兵——判 25+ 个计划任务自身是否还在跑,双挂 autoban 与独立 30 分钟腿 (0ec99eca)
- 📚 文档:clarify Codex sandbox pipe read-only vs read-write probe (4fc640d3)
- 📚 文档:record McpApps live CSP, Codex sandbox pipe owner, and PIP pipe owners (c6561c10)
- 🐞 修复:ScreenStates 状态按钮三端同脸真落地——RN paddingHorizontal 由 rnSpacing.xl(20) 落到 18,与小程序 .ihui-state-btn 36rpx(=18) 及 web 18 同值;上一版注释自称已统一到 18/9 但取值仍是 20,门 128 据此读成"仅小程序档 18 / 仅 RN 档 20",现按本意落值 (66ad050a)
- 🚀 新功能/改进:AI输入框加号菜单新增连接器入口(导到 /connectors 授权管理,五语) (52ecce27)
- 🚀 新功能/改进:只读OCR账号开放朋友圈归档 (140187ae)
- 🚀 新功能/改进:本地 DB sidecar 朋友圈媒体边界与真实落盘 (0af50f79)
- 🐞 修复:放宽朋友圈全量遍历的前端与 Next 反代超时 (ff376c14)
- 📚 文档:verify Codex app-tools pipe owner and ACP prewarm auth; final consistency pass (b67fc614)
- 📚 文档:resolve Doubao app-proxy/agent-tool ports and PIP remote failure; live Codex app-tools (5844d513)
- ♻️ 重构:连接器标题中性化,中文名改为连接器/Connectors(五语+页面+文档+测试+注释) (014300ae)
- 🔧 工程/其他:清理18张无引用图片与乱码重复文件(前向重落) (1467d0bd)
- 🔧 工程/其他:自动监看夹具收紧 ApiResult 字面量类型 (63c1b3f1)
- 🔧 工程/其他:钉住自动监看基线/新会话/不抢窗/开关行为 (8961d3d0)
- 🔧 工程/其他:守门补三维断言(真删/常驻面/逃生阀),抓静默降级 (ba179f77)
- 🐞 修复:恢复并发 i18n 连接器与 browser-hub 格式，仅保留自动监看增量 (0873cf4d)
- 🚀 新功能/改进:只读OCR账号开放朋友圈归档 (627d7bd9)
- 🚀 新功能/改进:新会话自动监看 + 无 tab 手动入口 (ded787d8)
- 📚 文档:close Codex app-tools pipe DACL and WorkBuddy ACP transport (b440311e)
- 🐞 修复:钉钉消息体改为对象并补机器人单聊操作 (b16df806)
- 📚 文档:README 能力表补「安全面自完整性」一行 (5f0ed859)
- 🐞 修复:IHUI_ALLOW_STASH 不再连带放行 history-guard (b4c536ef)
- 🚀 新功能/改进:安全面自完整性哨兵(第十四件)——65 件防线代码 vs HEAD (ff4cfc1f)
- 🚀 新功能/改进:新会话自动监看 + 无 tab 手动入口 (522e90c4)
- 🚀 新功能/改进:新会话自动监看 + 无 tab 手动入口 (f9ce2341)
- 📚 文档:add WorkBuddy MCP Apps CSP source (0f9ead83)
- 📚 文档:add WorkBuddy VlmProxy runtime env evidence (88e6bc0d)
- 📚 文档:close WorkBuddy McpHost 11-route table (4fc05fb9)
- 🐞 修复:pruneLostCommitTags 补进 daemon 常驻面(A9 carrier-parity 归零) (738395fd)
- 📚 文档:add WorkBuddy multi-port correction and route keys (ff37b6e3)
- 🐞 修复:--ack 生效前提写进输出(判定读 HEAD blob,须先入仓) (20e3a162)
- 📚 文档:enumerate WorkBuddy MCP route keys and codebuddy serve flags (46aeea1c)
- 🔧 工程/其他:清理18张无引用图片与乱码重复文件 (7b07c087)
- 📚 文档:confirm WorkBuddy /mcp route and Codex DACL limits (d9f1cd2f)
- 📚 文档:refine WorkBuddy VlmProxy/McpHost and Codex pipe owner (e20ba260)
- 🐞 修复:保活体检改用 domcontentloaded,避免重资源页超时误判 (8ee290a0)
- 🐞 修复:失败诊断不再把启动横幅当原因 (0a3225c3)
- 📚 文档:identify WorkBuddy 57736 McpAppsHost (e3800ca3)
- 🐞 修复:守护线程每5分钟补一次账号池成员 (d057af7e)
- 📚 文档:identify WorkBuddy VlmProxy and McpHost ports (73a4339e)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (2e5d7178)
- 🐞 修复:跨端登记表补正两处落点(agent-market 迁主包 / share 下沉分包) (d0824cc6)
- 🔧 工程/其他:9 个安全面测试从「从未入库」补进仓(78 条覆盖) (1b86a910)
- 🐞 修复:shared 补登 navigation 通配 + tabBar 图标生成器补 market/news 键 (a875edae)
- 🐞 修复:tab 文案补齐 + 充值/开通会员分级 + 四宫格单色图标 (8500282c)
- 🐞 修复:netsh 读取超时 60s 抬到 180s,消除偶发 undetermined (e450a112)
- 🚀 新功能/改进:底部导航 5 tab 对齐 RN(应用商店/广场/智汇AI/动态/我的) (3fb921fb)
- 🐞 修复:补回 6 个丢失的安全面测试 + 封禁对账 --alert 改走 stderr (53ab80bc)
- 🔧 工程/其他:违禁桶兜底清扫——HEAD面等条件/待拍板未勾行自动摘除(两道机主禁令的执行器物化,留痕f12-purge;复翻席请同步摘形态,事实内容按各批结清提交保留) (14e6677d)
- 🐞 修复:封禁对账 --json 改单行,修掉派发器恒记 undetermined (0d9d436d)
- 🚀 新功能/改进:新增 AI应用商店 / 动态 两个主包页 + 底部导航对齐 RN + 共享返回键可关 (954356aa)
- 🚀 新功能/改进:打通朋友圈媒体边界与 URL 回退统计 (1aaa8bc7)
- 🚀 新功能/改进:打通朋友圈媒体边界与 URL 回退统计 (ebd44d0f)
- 🚀 新功能/改进:重做画中画窄窗视觉 + 补桌面入口/置顶/重连 (4eb6864a)
- 🐞 修复:HTTP200平台业务错误码不再被当成功(伪调用根治) (12ea0671)
- 📚 文档:scope WorkBuddy unknown ports (0553aaf7)
- 📚 文档:add WorkBuddy probe detail and Codex ACL retry (7d58a807)
- 📚 文档:identify WorkBuddy 18488 as local liveness probe (8a1a0d42)
- 📚 文档:clarify frontend matrix row count (e3a39e01)
- 🔧 工程/其他:revert accidental README staging from report commit (b3969211)
- 📚 文档:resolve Codex primary window webPreferences (045e4489)
- 📚 文档:resolve all 48 Codex dynamic IPC calls (4e11aea6)
- 📚 文档:add Codex Electron frontend evidence and correction 20 (0dce5687)
- 🔧 工程/其他:具名追认 5f251e89 (8341991c)
- 🐞 修复:视频号凭证整形 + QQ 登录失效归类 (7068f9f4)
- 🔧 工程/其他:追认 493c0578 恢复安全面入账 (8fd6f66e)
- 🐞 修复:用户OAuth扫码后落全量user操作(飞书164条)+存量重授权补齐 (b7f54bd0)
- 🔧 工程/其他:追认 493c0578(恢复安全面第二次)入账 (5f251e89)
- ♻️ 重构:小方位图外挂到 git 外目录,仓库不再存图 (0c986bed)
- 🐞 修复:193 两处派生 git 补 stdio + 95f4e5de 事后追认入账 (22cd8183)
- 🐞 修复:兼容扫码扁平 cookie,简书与发布链路共用凭证整形 (944ee553)
- 🐞 修复:token 注入加 origin 白名单 (62a0008e)
- 🐞 修复:修复URL双前缀P0+Clawbot候选渠道死接线+企微机器人品牌图标 (a093e5d9)
- 📚 文档:补 5.9 Codex 服务命名管道 ACL (1f146080)
- 🚀 新功能/改进:记住画中画窗上次尺寸并夹取下限 (94b3de94)
- 🐞 修复:恢复安全面(第二次) + 修掉让自动链停摆 1.5 小时的 isDirectRun 未定义 + 封禁对账误报 (493c0578)
- 📚 文档:纠正十九 Codex 服务导入表与命名管道 (91b54d43)
- 🐞 修复:三条防膨胀腿补进 daemon 常驻面(A9 carrier-parity 点名项) (efb57e0b)
- 🐞 修复:三条防膨胀腿补进 daemon 常驻面(A9 carrier-parity 点名项) (7c5dd890)
- 🐞 修复:32 条降噪策略同日过期致全族防抖失效,统一复核续期 30 天 (3384780a)
- 📚 文档:纠正十八 Codex 沙箱为 LocalSystem 服务，补 5.8 协议指纹 (d11d92a6)
- 📚 文档:补本地监听协议指纹与 ZCode 8081 状态 (977f92e1)
- 🐞 修复:抓取成功后刷新归档面板 (fad3f315)
- 🐞 修复:归档媒体改用平台 momentKey 查询 (978b5f53)
- 📚 文档:补豆包 sandbox_switch_config schema 证据 (1b3680b6)
- 📚 文档:补 Codex 沙箱服务模块行 (fc1dabe2)
- 📚 文档:补 Codex Windows 沙箱服务与 PDB 证据 (f16b1d7b)
- 🔧 工程/其他:覆盖系统浏览器回落并显式关闭回落 (9528458a)
- 📚 文档:补运行态模块加载证据（AOQ/PIP/push） (012cbd39)
- 🐞 修复:local-cache-only 自动启用本地媒体导出 (d48f64cf)
- 🚀 新功能/改进:任务条补齐运行要求并五语言词条 (ddbcc46a)
- 📚 文档:补 2026-11-25 运行态快照与端口/管道证据 (fb71d3b7)
- 🐞 修复:保活改用 Playwright 自带 Chromium,启动自动补账号池 (7fd69ff7)
- 📚 文档:纠正 Doubao proxy 为 Chromium 启动器 (d589b174)
- 📚 文档:纠正 DoubaoLinkRouter 为协议链接路由器 (bc376769)
- 🔧 工程/其他:覆盖本地媒体面板对象 URL 释放 (653609df)
- 🚀 新功能/改进:本地媒体面板支持视频按需加载 (a121f8e2)
- 🔧 工程/其他:覆盖归档读取层媒体字段还原 (54f48690)
- 📚 文档:新增钉钉 Contact.User.Read 权限申请与验证指南 (0db6928d)
- 🚀 新功能/改进:连接器页新增微信自动化(微信智联)入口卡片 (4d56b866)
- 📚 文档:补 Qoder 四版本 MCP 后端扫描 (d415772c)
- 🔧 工程/其他:覆盖本地媒体面板按需加载 (2d069af5)
- 📚 文档:补齐 Qoder 0.5.7/0.5.12 前端 JS 实际计数 (61b29a7d)
- 📚 文档:补 Qoder AOQ 四版本 asar 扫描 (34f0dd52)
- 🔧 工程/其他:覆盖本地媒体 HTTP 路由字节契约 (e3df971d)
- 🔧 工程/其他:覆盖桥本地媒体适配器契约 (a2c26093)
- 📚 文档:纠正 Qoder aoq 为阿里云 RTC 引擎 + 0 app 引用 (e9d277ed)
- 🐞 修复:桌面画中画接管按会话切回 CDP tab (d2216d24)
- 🚀 新功能/改进:账号池统一管理 + 会话守护永久保活(自研) (9c400258)
- 📚 文档:补 14 个前端图 JS 覆盖审计，证明 partial 非漏读 (60a04115)
- 🚀 新功能/改进:归档面板接入本地媒体预览 (fdc14517)
- 🐞 修复:推送通道告警正文补回 stderr 读数 + 孤儿历史出路写明"需机主裁定" (c8bb0a0d)
- 🐞 修复:推送通道告警正文补回 stderr 读数 + 孤儿历史出路写明"需机主裁定" (95f4e5de)
- 📚 文档:豆包 235 模块差额改为资产口径表述 (56c2e085)
- 📚 文档:豆包 helper 角色降推测标注 + PIP 证据措辞收紧 (a6a245c9)
- 📚 文档:豆包三片 JS 7,837 逐一对齐 + ai-views JS 覆盖校核 (5fe68db2)
- 📚 文档:豆包 biz.pak 三片重跑消 1M 节点截断 + PIP 子系统收口 (e34497da)
- 🐞 修复:tmp 体积快照补总量维(totalAlarmMb/totalWatchMb/totalState) (9d575b93)
- 🚀 新功能/改进:管理台接入朋友圈本地媒体预览 (47147b23)
- 🐞 修复:落地小方四态资源并接入 CDN 网络加载 - 从百度网盘共享空间 AI设计部/logo、小方/小方表情包 取源图: full/face=微笑.png, lost=疑问.png, wave=动图透明底压缩/招手.gif(400x267) - 修复 Xiaofang 组件引用 4 个从未入库的 /images/xiaofang-* 路径(线上全 404) - wave 压至 62 帧 918KB 过 2MB 入库门,保留透明底;缓存版本号刷至 20261125 - 静态资源经 www.aizhs.top EdgeOne CDN 加载 (a9b86d7b)
- 🚀 新功能/改进:增加朋友圈本地媒体 API 代理 (fc89998e)
- 🚀 新功能/改进:桌面 AI 画中画监看窗接通任务条/检查点/接管 (a90afea7)
- 🚀 新功能/改进:开放本地朋友圈媒体读取接口 (52a2db7a)
- 🐞 修复:微信 Clawbot 区块按 type 去重,消除两个"微信公众号" (452493d7)
- 📚 文档:close Doubao audio version gate (ShellapiCommonError=8) (24e445ec)
- 🚀 新功能/改进:新增防膨胀器物存活守门 + 接入 guardian 派发 (37650223)
- 📚 文档:classify AppletBridge as Lynx module protocol, record Doubao bridge version skew (3f8ade93)
- 🚀 新功能/改进:归档 JSONL 保留本地媒体目录与落盘标记 (f784b319)
- 🚀 新功能/改进:归档持久化本地媒体目录与落盘标记 (04a62082)
- 📚 文档:restore 12-correction report and close Doubao Neotix/LarkAPI IPC (3abe1927)
- 🐞 修复:公众号用微信官方图标 + 连接器页新增微信 Clawbot 渠道入口 (217be4ea)
- 🔧 工程/其他:root-guard 重封 git-guardian 指纹 (3525265f)
- 🐞 修复:回植被 5b96a6e3 整份退回的 tmp 清扫器两件 + 重封 root-guard (d4411645)
- 📚 文档:记录 OCR 聊天与 DB 朋友圈组合实测 (5b96a6e3)
- 📚 文档:记录 OCR 聊天与 DB 朋友圈组合实测 (e97bcfe9)
- 🚀 新功能/改进:展示 DB sidecar 媒体落盘统计与本地目录 (72be88e8)
- 🐞 修复:连接器卡片补飞书/钉钉/企微官方品牌图标 (6e32c889)
- 🔧 工程/其他:root-guard 重封 git-guardian 指纹 (8e887ead)
- 🚀 新功能/改进:tmp 累积清扫器接入 guardian 自动派发 + 归档锚点归一 (171652ef)
- 🚀 新功能/改进:增加本地 Sns 缓存媒体导出与桥统计透传 (32bb69b5)
- 🚀 新功能/改进:原生画中画小窗记忆上次尺寸与位置 (8f8140ec)
- 🚀 新功能/改进:新增 tmp 长期累积清扫器 prune-tmp-scratch(只移不删) (24ddc0bc)
- 📚 文档:close Xiaohuanxiong dynamic IPC (34 calls, 0 unknown) (93a53303)
- 📚 文档:close OpenCode dynamic IPC (5 calls, 3 channels, 0 unknown) (25130c4b)
- 📚 文档:decode Qoder dynamic IPC (13 records, 6 channels, 0 unknown) (e8c420fb)
- 🔧 工程/其他:8 枚有主大件登记进 tmp-bloat-keep(总量维由 alarm 转 watch) (6bd94159)
- 🚀 新功能/改进:原生画中画小窗改只读并支持退出接管 (88dfdec2)
- 🚀 新功能/改进:可选 DB sidecar 补齐朋友圈媒体/点赞/评论/wxid（默认关闭） (24fefe7c)
- 📚 文档:四语最近更新补检查点超时配置 (22692aea)
- 📚 文档:close Cursor dynamic IPC (43 source calls, 20 channels, 0 unknown) (3cbc201c)
- 🐞 修复:结论行 totalState 挪到 state 之后(保住 guardian 解析) (0fedba7a)
- 🔧 工程/其他:仓外 bundle 冷归档补老化策略(保留最近 N 份) (1ddda9db)
- 🚀 新功能/改进:任务端点接收 checkpoint_timeout_seconds,模板展开可覆盖 (d44016d8)
- 🐞 修复:企微 MCP 通知回 202 空响应按规范放行，修 notifications/initialized 误判 (ea40366c)
- 🐞 修复:check-tmp-bloat 补总量维 + 改 statSync 量体积 (5ef7db3f)
- 🔧 工程/其他:sweepStale 补「非本器命名兜底」——一次性索引副本按 mtime 24h 清理 (fe65a605)
- 🚀 新功能/改进:检查点超时上限按任务与模板配置(60..3600 秒,默认 15 分钟),仍不自动恢复 (71545bd1)
- 📚 文档:rebuild Trae IPC ledger (58 expressions, 0 unresolved) (1ecc71ad)
- 📚 文档:close MiniMax IPC variables (332+406, 0 unresolved) (297eb731)
- 📚 文档:close DeepSeek IPC count (116 calls, 54 channels) (503eb8cb)
- 📚 文档:clarify open mode is background navigation (29bcb380)
- 🚀 新功能/改进:UIA 后台自动进入朋友圈并完成 30 页实机采集 (7d2537b8)
- 📚 文档:三语 README 补回检查点超时条目 (ba003599)
- 📚 文档:close ZCode/WorkBuddy dynamic IPC aliases (227/227, 115 main) (d4b5832e)
- 🚀 新功能/改进:raise MCP moments page limit to 30 (c625b348)
- 📚 文档:修正 ZCode 通道计数残留 (163e0af6)
- 📚 文档:ZCode 215 条 IPC 通道还原 (748f3ddd)
- 📚 文档:ZCode 196 条 IPC 还原 + Codex dep-v0 缺失确认 (e0ff746d)
- 🚀 新功能/改进:自研 UIA 只读驱动(uia)+字段可得性+OCR 回退，零第三方代码 (475fc1fd)
- 📚 文档:四语最近更新补检查点超时 (b796810c)
- 🐞 修复:lost-commit 体量闸 bundle 同步落仓外(与 repo-bloat 同源口径) (38efc5d3)
- 🐞 修复:体积护栏 bundle 落仓外(旧历史 bundle 可达 GB 级, 落工作树是纯磁盘膨胀) (4bd93fef)
- 📚 文档:纠正动态 IPC 口径，DeepSeek/MiniMax 常量通道还原 (432edd01)
- 🔧 工程/其他:root-guard 重封 git-guardian(悬空保活告警整改建议改走冷归档) (7cf43195)
- 🔧 工程/其他:feat(tag-sync)+docs(guardian): 备份族推送体积闸 + 整改建议改走冷归档 (3a0cf400)
- 📚 文档:Codex 400 crate 清单 + OpenCode serve 实跑鉴权验证 (0f23b49b)
- 🐞 修复:体积护栏改用 git-common-dir( linked worktree 下取不到 objects ) (2368c560)
- 🐞 修复:体积护栏处置面扩到旧历史 remote( fetch 无负向 refspec 可用) (7b17e6b9)
- 🐞 修复:仓库重量门拆两维(存量只报数/增量由 --range 区间闸拦) (a39d4149)
- 🔧 工程/其他:root-guard 按 4d663de7 面重封 10 条(git-guardian 换指纹 492b12bbf88e) (30e28e09)
- 🐞 修复:对象库体积护栏常驻化(prune-repo-bloat) + lost-commit 闸收紧到 50/3 (845685a8)
- 🚀 新功能/改进:检查点等待超时只读信号,绝不自动恢复 (53c279bc)
- 📚 文档:Codex 400 crate 清单 + OpenCode serve 实跑鉴权验证 (18944bb7)
- 📚 文档:修正 Qoder 版本同构表述，标注动态 IPC 差异 (2a590d69)
- 📚 文档:Qoder 四 exe 同壳证据与版本矩阵补齐 (2d0bbb63)
- 📚 文档:Qoder 四版本全图、OpenCode serve 启动链、WorkBuddy 9527 归因 (a1b450a6)
- 🐞 修复:守门脚本自指 R3 误判修正 (491461dd)
- 🚀 新功能/改进:三方方案许可证审计+字段可得性能力位+群成员映射自动下发+许可证边界守门 (b2d482e4)
- 📚 文档:四语最近更新补 WS 路由测试 (cfecf220)
- 🔧 工程/其他:补 WS 任务消息路由往返,路由测试 7 例 (a9028bf4)
- 📚 文档:四语最近更新补 Rust 测试口径修正 (d5eb0599)
- 🔧 工程/其他:修两处既存测试口径,全 lib 569 转绿 (53cbda8f)
- 📚 文档:同步四语最近更新至 daa35b0e (66bc2ecf)
- 🐞 修复:上游错误面统一打码——qoder 桥/适配器与 TraeAuthFailureError 不再只截断 (e5dee15f)
- 📚 文档:补 Qoder 原生模块、OpenCode 4096 真相、Trae SDK 版本与回环服务证据 (daa35b0e)
- 🚀 新功能/改进:下载页增加 Windows SmartScreen 首次运行引导 (a0e5881a)
- 🔧 工程/其他:补浏览器任务端点 ASGI 路由测试 (18babde4)
- 📚 文档:检查点本地化三枚提交四语最近更新 (fd41e9db)
- 🚀 新功能/改进:检查点标签五语言词条 (b00fc1b9)
- 🚀 新功能/改进:检查点标签按 label_key 本地化 (756abbaa)
- 🚀 新功能/改进:内置检查点补稳定翻译键 (bdadab0d)
- 📚 文档:画中画任务模板/检查点/原生小窗四语最近更新 (3b308809)
- 🚀 新功能/改进:内嵌浏览器原生置顶画中画小窗 (a3571ce9)
- 🚀 新功能/改进:画中画任务面板五语言词条 (0176bb37)
- 🚀 新功能/改进:画中画任务面板与模板入口 (a40f25c4)
- 🚀 新功能/改进:浏览器任务模板与检查点状态机 (bbe89c05)
- 🔧 工程/其他:按 cf534986a1 面重封 10 条 (1355017e)
- 🚀 新功能/改进:lost-commit tag 体量闸(按量保留+bundle 备份)挂进守护器周期 (f3b1bfbd)
- 🐞 修复:账号点查模型透传账号代理口(listModelsDetailed 分支不再退化为直连) (4b743db8)
- 🐞 修复:pack 体积门改差值棘轮(存量报数/增量拦),治存量永久红 (7b68aa27)
- 🚀 新功能/改进:朋友圈归档产品化——四态停止语义+OCR群成员映射+DB归档与API/UI查询 (48a82a79)
- 🐞 修复:补齐审计点名残余缝隙(trae 清单来源标注/raccoon 空 key 不冒充空清单) (5f15815b)
- 📚 文档:11 个 AI 客户端全量取证重做（前端+核心+后端，含 IHUI-AI 落地清单） (d5d6b197)
- 🐞 修复:三平台模型清单归零根治(qoder 安装位/raccoon categories/trae 客户端同源回落) (36a4dc90)
- 🚀 新功能/改进:提问/中断自动驱动浏览器监看 waiting (bcfe3bf8)
- 🚀 新功能/改进:企业微信智能机器人MCP接入——成员授权办公能力(文档/日程/待办/邮件/会议/微盘/通讯录),apikey加密落库+7天过期提示+官方域白名单,与wecom_corp应用身份并存;新增MCP客户端/服务层/4路由/前端授权引导/五语言词条;wecom_mcp 7+robot 4测试全绿+官方域变异验证 (79b6df93)
- 🐞 修复:training-tab 报名 mutation 补泛型,消已入库 TS2322(阻断生产构建) (2a486c8c)
- 🐞 修复:门327(反向staged拦截)补判面声明——缺声明导致guardian派发层exit2未判定(通过0/未判定1),补face:auto后--only=327转绿(通过1/未判定0);本门固定读共享索引vs HEAD、判面内建gitRaw不随旗变;数据文件不触发门体换代 (c5eb7360)
- 🐞 修复:对象空间旁路根治最后两环——object-space-merge-cap.mjs(CAS推进后DOC仍停父提交态→反向staged)与check-ref-move-loss.mjs(守夜人自动回补CAS后变更文件停旧blob)各接alignSharedIndex只对齐共享索引(零触碰工作树);对齐失败报警+退出非0不假成功,他席真staged判归属他人跳过不覆盖;两者self-test 5/5+16/16、语法、门193/312/327全绿;后置门复跑因宿主黑名单拦reg.exe/schtasks.exe走IHUI_LAND_SKIP_AFFECTED_GATES应急出口(只跳复跑留痕,提交前判据全跑) (09c5ea52)
- 🔧 工程/其他:按 b6576af6 面重封 10 条目标(AGENTS 第14/15条落定后 agents-ironlaw 归位) (a8ee4837)
- 📚 文档:补第14/15条机主定案(体积清偿后 95,979B≤96,000) (0d5cbe32)
- 🐞 修复:修复清单ok误报+坏号顶替——透传detailed.ok并跨候选号探测,恢复qoder/trae/doubao等平台选择器可见 (fc0edab6)
- 🔧 工程/其他:v1/v2 打包快照移仓外, 仓库重量 475.2→449.6MB 回到 450MB 预算内 (b6576af6)
- 🚀 新功能/改进:登录闸自动判定——Browser Hub 导航后自动置 gate，浮窗与服务端共用同一份状态（82+28 测试） (0eb511aa)
- ♻️ 重构:候选池排序与反自批抽为纯核并补 7 例回归(真库验证暴露的两处缺口) (bb1189a6)
- 📚 文档:更正五程序取证报告4.3落地状态——2项FULLY_WIRED+3项按fail-closed设计的能力层交付,补4.4四路接线审计 (e4603505)
- 🐞 修复:report-repo-size.git()补显式stdio(ignore/pipe/pipe),消门193 EBUSY真实红(全局blocking门红会阻塞所有席位推送);仅补属性名,判据/脚本行为不变 (7b592ba4)
**2026-11-24**
- 🚀 新功能/改进:人工节点通道——Browser Hub phase 多观众广播，浮窗消费 waiting/error（71+27 测试） (acf10c1d)
- 🔧 工程/其他:命令关键词 keywords 归一为数组(代码 t.raw as string[]) —— 键路径消失0行、元素集合等价,仅恢复祖先 00aff360c 的数组形态;陈旧守卫显式放行;重量门为存量债,本票新增仅两文件形态归一 (28ec1787)
- 🐞 修复:--quiet 档(自动化链)锚点自检失败降级 warn 不中断 install;手动跑/--verify 仍 exit 2。根因:生产 root-install 因 C:\IHUI-AI 不存在 三连 exit 2,带出'api 可能滞留旧 dist'告警 (477c5e19)
- 📚 文档:同步四语最近更新至 fc6fc179 (d09d4514)
- 🐞 修复:browser-pip-monitor 测试里 FakeWebSocket.instances[0] 加非空断言(TS18048 'ws' is possibly 'undefined' 四处)——净面构建 23:35/23:37 唯一类型错,阻断生产切流 (a09c8955)
- 🚀 新功能/改进:双端首页横向边线统一并收口全仓 token；同批办公会话收尾 (fc6fc179)
- 🐞 修复:补齐 finance:ledger:view|manage 权限点(真库 0 行导致任何角色都授不出,仅管理员 bypass 可用) (16738e1f)
- 🐞 修复:报销审批人候选池财务优先排序,默认选中人与展示顺序一致 (d75671ce)
- 🐞 修复:my-expense 页补 AuthGatePrompt message(TS2741;净面构建唯一类型错) —— 直接基于 origin/main 建树,避开 README 自动段两侧冲突 (857e8dd0)
- 📚 文档:三语最近更新补回浏览器画中画监看条目（19198ba7） (25a999ed)
- 🐞 修复:门327接判面层单一真相源——git调用从裸spawnSync收敛到face-reader.gitRaw(绝对路径/windowsHide/有界timeout/读动词重试),消门312 R1新增未覆盖;判据语义不变(索引blob vs HEAD祖先),自测3/3+成对测试7/7+门312工作树档覆盖295->296全绿 (f7c7d7df)
- 🔧 工程/其他:v3 快照二进制本体(prod-foreign-v3.zip 103103B)强制入库——.gitignore 的 *.zip 会静默吞掉它,漏了等于只有清单没有快照 (2f1080e8)
- 🔧 工程/其他:prod 外来改动 v3 快照入库(9 文件 zip 103103B + MANIFEST 逐条 sha256;2GB .git-broken/退役回滚目录/两枚凭据探测脚本按体积与敏感性移存仓外 D:\DevEnv\ihui-prod-orphans-20261124c) (b3ea0ff2)
- 📚 文档:刷新最近更新，收录浏览器画中画监看（19198ba7）四语文同步 (0cf09298)
- 🔧 工程/其他:恢复 a8845a4aca 误删的 23728 个文件(索引未 checkout 导致整树清空),并带上 workspace-anchor 的净面/服务账户修正;恢复面 = f42867da24 原树 + 该文件改动 (e4a946b4)
- 🐞 修复:导出面/服务账户不再把锚点安装判死 —— 非 git 工作树直接跳过(exit 0),缺 Startup 目录跳过而非 fail;--verify 仍 exit 2 未判定。根因:净面 postinstall 链尾调用本脚本在 SYSTEM 下 exit 2 ⇒ 净面 install 失败 ⇒ 部署回退共享工作树 ⇒ type check 撞在飞代码(2026-11-24 实测) (a8845a4a)
- 🚀 新功能/改进:浏览器画中画监看——只读浮窗+独立收帧+一键接管,后端多观众帧/导航 fan-out (19198ba7)
- 🐞 修复:用户OAuth回调地址按平台解析——凭据extra→平台env→通用env→站点默认;修生产未配FEISHU_REDIRECT_URI致authorize恒400;authorize/callback同源防拒换code;+4测试(27全绿)+两处变异验证 (a8896c29)
- 🚀 新功能/改进:把本机五程序取证结论转成五项可验证强化 (e0a23e03)
- 🐞 修复:报销审批人池剔除本人 + 票据上传返回形状对齐 (1650611e)
- 🐞 修复:lessons_difficulty 迁移补真水印载荷(clean+inject:PLACEHOLDER 残迹->可解码载荷,sha 5b972273),语义按远端版保留 COMMENT ON COLUMN;账本 hash 同步为该值 (2364914c)
- 🐞 修复:/UPDATE 硬闸覆盖 .bak/.tmp/launcher 标记，E2E 清理句柄 (eba918da)
- 🐞 修复:号池/直连双引擎所有权仲裁,禁止 Python 引擎删除 relay 自动登记模型 (5f060ea9)
- 🐞 修复:报销审批人池剔除本人 + 票据上传返回形状对齐 (87fa9140)
- 🔧 工程/其他:构建前强制校验 NSIS 模板/补丁一致性 (c8a342e3)
- 🐞 修复:WebView2 失败路径静默退出 6，交互只提示一次 (4cdc0eb5)
- 🔧 工程/其他:v2 版本语义/300MB 上限/URL/签名结构判据 (d929ade2)
- 🐞 修复:安装/卸载绝不 KillProcess，静默退出码 5 (f241c495)
- 🐞 修复:修正钉钉userAccessToken注入header为x-acs-dingtalk-access-token (ecbdec2f)
- 🚀 新功能/改进:补齐 codex/doubao/minimax 三平台模型清单自动发现 (13f8e979)
- 🔧 工程/其他:v2 版本语义/300MB 上限/URL/签名结构判据 (0811a2a8)
- 🐞 修复:同版本重装保留旧 previous，旧 state 落 .bak (42c5f5a8)
- 📚 文档:补齐本机五程序 deep 取证 (4723500e)
- 🔧 工程/其他:发布构建后强制跑安装器 /UPDATE 零弹窗真机回归 (2d537385)
- 🔧 工程/其他:安装器 /UPDATE 零弹窗真机回归 + feed v2 字段上限对齐 (9430b0ff)
- 🐞 修复:/UPDATE 硬闸覆盖 /D 目标 + state.json 原子替换 + 回归门禁 (4926b304)
- 🚀 新功能/改进:员工报销自助端补齐(审批链自动解析+票据上传+我的单据进度) (e6bd4427)
- 🚀 新功能/改进:报销自助页词条(hrGap 31 键 + nav 3 键 × 5 语言) (d047dfb5)
- 🚀 新功能/改进:loomy 上游模型清单自动发现——真票实弹取证 + listModelsDetailed (acaf971c)
- 🚀 新功能/改进:worktree回收租约带owner/heldForMs诊断——对标Cursor WorktreeCleanupMainService lease id/owner=window:1/heldForMs;原孤儿腿锁是空文件冲突只报'另一进程持有锁'无归属无时长,长持堵safe-commit/push时靠人肉stat判死活;升级为JSON租约{lease,owner:{pid,ppid,cmd},sinceMs,reason},冲突报owner+heldForMs+reason;兼容旧纯pid/空锁格式;修owner对象拼接变[object Object]的真bug;6例成对测试含变异验证(改回[object Object]即红)+24/24全绿+守门316绿+水印OK (6ad23340)
- 📚 文档:302p 门剩余三维红的逐处 file:line 证据清单——交跨端对齐线 owner 收口，不刷新基线不改生产代码 (13f9b7c0)
- 🐞 修复:旧更新链 /UPDATE 全面静默，任何模式零弹窗、退出码 2 (6d46eca1)
- 🚀 新功能/改进:WS看门狗判死留结构化诊断——对标Cursor RendererPing stacks=true(判死必留证据);原判死只静默close上层只见普通onClose无法区分假死与正常断线,新增onLivenessTimeout(代际/距末pong毫秒/阈值/readyState);绝不携带URL/token防凭据泄漏+每次连接只报一次闩锁+回调异常不阻断重连+未传时零行为变化;6例成对测试含变异验证(移除诊断5/6红)/typecheck/796测试/lint/水印全绿 (adec731e)
- 🐞 修复:补齐审计 P2——默认目录写探针、自启/状态写入告警、静默 /UPDATE 快速失败 (a0f63de5)
- 🔧 工程/其他:摘净回潮件 assistant-release-upload.yml（内容锚点：一次性 blob 汇编脚本，10 枚硬编码 blob SHA 拼 msi/setup.exe） (c224fcc0)
- 🐞 修复:修 5 处类型错(员工自助端两页 AuthGatePrompt message/OAuth 回调 params/expense·perf mutation 泛型) (e7475fd7)
- 🐞 修复:按 302p 门明示合法通道收口 web-unmapped 0→2 与自述计数腐烂 0→1——两页 HR 自助面登记 gap + admin 自述 343→345 (6ac405ff)
- 🐞 修复:补齐审计 P2——默认目录写探针、自启/状态写入告警、静默 /UPDATE 快速失败 (6e214b35)
- 📚 文档:craft deep rizin 静态复评四件未判定原生件——aiep_sbox/sandbox_ffi/tsbx/keytar/AoqClientSdk 推进到函数级观察 (dceb2b41)
- 📚 文档:Loomy 正文数改为现场快照 (ddcadb2e)
- 🐞 修复:补全模型自动同步遗漏——qoder 能力门/吞错返空/环境变量/红测 (c9f0c932)
- 🔧 工程/其他:v2 签名 zip/feed 随 Release 自动上传并校验资产落地 (a3b1cfc7)
- 🚀 新功能/改进:三处"证据不足"边界做实——disabled 执行层拒执门 + 报告映射漂移标注 + UI 前置拦截 (0d4c6453)
- 🐞 修复:闭环 v2 更新审计 P0/P1——回滚落盘/清单复验/父进程存活/feed 校验/安装器状态保留 (540935c2)
- 📚 文档:测试命令对齐 13 个脚本文件 (e43d8d51)
- 🐞 修复:补齐 coverage 面板三件缺失模块 + 两处类型错误 (0f70e257)
- 🚀 新功能/改进:员工自助端补全——/my/perf+/my/training 两页两路由,顺手根治他席已入库面的 i18n 裸键真 bug (6241328b)
- 🐞 修复:解析 Node 22+ skipped 汇总键 (396b2157)
- 🐞 修复:一键切号文案补全 OpenCode/Loomy/Codex 现场口径 (7a34bab3)
- 🚀 新功能/改进:闭合扩展端 notification:state 六档翻转消费——常驻侧栏他端已读/删除不再停在旧角标 (2da0d9cd)
- 📚 文档:补全正库路径与测试跳过口径 (a48c792a)
- 🚀 新功能/改进:HR补齐线管理面 UI——职级/绩效/培训/报销四 tab 挂进 hr-lifecycle 一页 (7e243fff)
- 🐞 修复:覆盖探测引擎错误分类/写库容错/全量分批游标闭环 (cd74a811)
- 📚 文档:校正小浣熊 profile 已初始化口径与测试数 (fcd08963)
- 🐞 修复:迁移 IHUI-AI-Desktop 自启值到 Launcher (1ed50e80)
- 🐞 修复:迁移 IHUI-AI-Desktop 自启值到 Launcher (54c95abb)
- 🚀 新功能/改进:号池平台模型自动下架闭环——上游消失模型软下架(50%/2条安全阀+空清单保护+qoder前缀保护),复活机制让重新上架自动恢复;新key/新平台动态纳入 (02f5fcb5)
- 🐞 修复:云端平台本地零副本不报 0 条 (cc53f4df)
- 🐞 修复:加固 Launcher 状态恢复、自启路径与安装器旧进程检查 (022ce8c1)
- 🐞 修复:extension 通知角标改取服务端真相,闭合打开即 0 与只增不减 (a1d8d7d6)
- 🐞 修复:修复用户OAuth令牌刷新不落库与飞书refresh_token链路断裂 (472b5fcd)
- 🚀 新功能/改进:OpenCode/Loomy 正库与正文级核验 (c00fd1e3)
- 🚀 新功能/改进:闭合 RN 端 notification:state 六档消费(跨端状态翻转全端对齐) (17c6fa7e)
- 🐞 修复:Launcher 使用 Windows GUI 子系统，避免每次启动闪黑框 (7f5feca0)
- 🐞 修复:安装 ID 写盘失败时用安装根稳定哈希兜底，避免灰度桶漂移 (cd6e919e)
- 🐞 修复:v2 签名支持 CI 全局 tauri，不再只认 pnpm exec (d747e110)
- 🔧 工程/其他:删除旧 updater 前端死链与 plugin-updater 依赖 (6f94d598)
- 📚 文档:校正小浣熊当前状态为 profile 已初始化/库待生成 (bbca4e0a)
- 🚀 新功能/改进:小浣熊正库与 profile 适配 (461d0adf)
- 🚀 新功能/改进:通知同步最后两处诚实边界真闭合——state-query 500 分片 + 背压跳帧断连重连对账 (5d5c676f)
- 🐞 修复:断点续读断链真闭合——history 普通分页补 prevCursor 解 dead code + 水位只在 resync 成功后推进解永久漏 + 100turn 翻页 + 小程序直插补 turnOrdinal (9dd3e7bf)
- 🚀 新功能/改进:绩效考核——周期+评估单三级流转(自评→上级定稿→确认/申诉),close 硬闸不 force (96fe7aa5)
- 🚀 新功能/改进:稳定 Launcher + v2 后台更新（签名 zip/自动回滚/常驻胶囊） (9e78a535)
- 🐞 修复:重头 appmap 深度比对——修复首屏 boot 快照 return 提前退出致 Tauri 深色主题闪白 (2c8c9f01)
- 📚 文档:删除翻转边界收口——notification:state 六档含 delete/delete-all + state-query deletedIds 快照,删除后不再永久残留;仍余非web端/背压跳帧/500上限如实标注 (af1db22d)
- 🚀 新功能/改进:平台适配深度分级 + ZCode/MiniMax 正库修正 (2e5f45fd)
- 🚀 新功能/改进:craft deep 榨取第5条——confirmDialog 宿主接管超时兜底,根治弹窗服务未挂载时 Promise 悬挂 (6a998b3a)
- 🚀 新功能/改进:钉钉用户OAuth扫码授权补齐——官方端点+字段映射+dingtalk_user Bearer注入;企微协议无per-user token显式禁用;飞书/钉钉前端放开 (6c4fb985)
- 🚀 新功能/改进:通知删除翻转闭合——notification:state 扩 delete/delete-all 两档+两 DELETE 路由落库后广播确切 ids+state-query 回 deletedIds 快照兜底(WS帧不重放)+store deleteByIds 精确移除+react-query就地改,零 migration,84 例 (60cdd0ef)
- 🚀 新功能/改进:职级体系——职级字典+员工生效史,P4"调岗/晋升/职级 0 命中"补成带时间线可回放的一等公民 (ff9d290d)
- 🚀 新功能/改进:国内版 SDK 模型清单自动接入——桥缓存 available_models_update 帧+/v1/models,adapter 优先桥清单回落 CLI,15分钟同步;新模型先登记不公开 (05d6a1f7)
- 🚀 新功能/改进:craft deep 榨取竞品补两条真缺口——长任务防休眠 + PTY 终端背压 (98533093)
- 🚀 新功能/改进:打通用户扫码授权公网链路——ai-service精确回调公开+8802窄代理+Web回调页state分流;密钥正规化含迁移脚本 (396eb2f8)
- 📚 文档:通知状态翻转边界收口——notification:state 独立事件+state-query 权威对账,删除/非web端/背压跳帧仍余如实标注 (2aae5e5a)
- 🚀 新功能/改进:通知状态翻转消费闭环——store 三批量 API(按确切ids不重算角标)+use-notification-state-sync 订阅 notification:state 就地改react-query缓存并取服务端角标+重连权威状态对账(WS帧不重放兜底),16 例 (05cc61a2)
- 🚀 新功能/改进:报销闭环——自助提单(认本人档案)→固化审批链逐级留痕→付款→入账凭证,一条对账揪出的"没做也没挂账"补到底 (e2b00ff6)
- 🚀 新功能/改进:切号 profile 感知 + 旧号归档/交接单 + 导入入口实测分流 (e7e07751)
- 🚀 新功能/改进:重连权威状态快照 state-query——带本地已知 ids 只回真已读/归档子集(uuid+500上限+userId谓词防越权,零 migration)+queryNotificationStates getter,5 例路由边界测试 (45ea591e)
- 🐞 修复:OAuth回调复用项目既有飞书配置——FEISHU_REDIRECT_URI/NEXT_PUBLIC_FEISHU_REDIRECT_URI优先,消除需管理员新增配置的错误结论,修正报告边界 (e6f42c17)
- 🚀 新功能/改进:通知状态翻转广播——四条状态路由(read/read-all/archive/restore)+老写路径发 notification:state 帧,markAllAsRead 返回确切 ids(零 migration),6 例路由广播测试 (a5c9c820)
- 🐞 修复:复制代码双通道降级消除静默失败——craft deep榨取竞品125处clipboard effects分通道(桌面主进程API/Web浏览器API),发现用户最高频的复制代码入口markdown-stream只调navigator.clipboard.writeText且.catch(()=>{})静默吞,非HTTPS/权限拒绝/移动端WebView点了没反应;复用仓内既有legacy textarea+execCommand降级,保留1.5s回退timer与卸载清理契约;3例新测(无API降级/权限拒降级/双失败不谎报)+回归43例/typecheck/lint/水印全绿 (dcef8d54)
- 🐞 修复:对齐小程序更新文案并锁定下载单源断言 (8e89126c)
- 🐞 修复:同步 publish-mobile-apk 站点腿断言到 /downloads/mobile 单源 (8e070fcb)
- 🚀 新功能/改进:号池上游模型自动上架提速至15分钟——各平台上新第一时间抓取(单源周期+运维覆盖) (0aaa7c2b)
- 🚀 新功能/改进:通知状态翻转事件契约——notification:state 四档(read/archive/restore/read-all)构造出口+载荷守卫(拒空ids/主体键)+d153两表等值,10例 (e0dbd6d1)
- 🐞 修复:WS活性看门狗根治休眠唤醒/TCP半开假连接态——craft deep榨取竞品renderer-ping/pong配对+power-state广播,发现我们有ping无活性判定(pong帧被吞/重连只靠onclose);收到pong才武装(降级兼容不回pong的服务端)+超时主动close复用既有重连补增量链;4例新测10例回归/typecheck/lint/水印全绿 (409d1c99)
- 🚀 新功能/改进:连接器用户授权按钮文案(5语言) (d0a1f955)
- 🚀 新功能/改进:用户OAuth扫码授权链路+可用性修复——飞书user token注入,55条GET丢弃修复,AI调用全链路 (dad93932)
- 🚀 新功能/改进:一键零申报——mark-zero 核验式落零,bulk 逐条点名,提交仍人工闸 (ec8c866a)
- 🔧 工程/其他:通知断点水位入口补全——半参数 refine 反向用例 + 成对/空串/变异锁(4 例) (8fd2276f)
- 🚀 新功能/改进:断点续读补全——消息侧断线全新消息按 history 水位集合差补拉 + 通知侧 (createdAt,id) 复合 keyset 精确水位(零 DB migration，33 例) (337af3af)
- 🐞 修复:生产 run_command 进程回收有界等待——deep取证发现此前kill-wait修复只被测试调用,生产_tool_run_command两处裸await proc.wait无界(超时拿不到errorCode=TIMEOUT+partial_output);补有界wait_for+killSurvived如实标注+4常量对齐守卫,5例新测63例回归全绿 (626dffcb)
- 📚 文档:§8 改写为项目内 craft deep MCP 连接与使用——项目CLI运行时加载491工具/core_target_open实调成功/信任闸门对照0工具；移除无关宿主IDE注册叙述 (0d04122c)
- 🚀 新功能/改进:代账入账腿闭合——ai_bookkeeping 带 ledger_id 输出 ledger_ops_payloads 确定性转换器 (da42640a)
- 🚀 新功能/改进:通知 WS 重连补增量——断线窗口通知拉最新页幂等合并、角标取服务端真相(首连不补/取消保护，5 例) (cbac746c)
- 🐞 修复:重连补增量测试文件 lint 修正——去 import() 类型/require 风格，改正规 import(eslint 8 红清零) (fb07792e)
- 🚀 新功能/改进:重连补增量——接活休眠的 planChatSyncReconnectResync，只补无终态消息(首连不轰炸/四维如实上报，11 例) (79389918)
- 🚀 新功能/改进:打开 deep 模式 MCP 连接并完成真实使用——项目通道加 --deep 显式开关；WorkBuddy 插件官方注册(doctor workbuddy=ok)；deep 实调 js_app_map(clean_room=false 证据)；证据文档补第8节 (fe475cbf)
- 🐞 修复:命令强杀后有界等待(kill_timeout_ms 对齐)——消除两处无界 await proc.wait()，强杀残存如实报 killSurvived(5 例) (7351788b)
- 🐞 修复:craft MCP 配置路径漂移修复(0.6.1缺失→0.5.0可用,握手321工具实证)；文档补 REA doctor 全绿与配置真相 (a4ba837c)
- 🚀 新功能/改进:统一各端下载命名空间到 /downloads (ec063662)
- 📚 文档:REA MCP 官方 doctor 全绿实证(170工具/6prompts/digest匹配)，craft 0.6.1 下载中断如实标注 (13d58bca)
- 🐞 修复:规范冒号路径参数并纠正探测404误判 (f113955e)
- 🐞 修复:H5 构建因字体目录缺失必红,改条件复制并加回归测试 (73bcdbb6)
- 📚 文档:craft deep 模式函数级复评——libckg Go 函数表+pclntab伪代码(版本握手/sqlite_vec/幂等键)、四大件字符串→函数定位与反编译，纠正此前仅字符串级 (893aab97)
- 📚 文档:记录有效 Cookie 直连导入 API 实测 (ec31fda2)
- 📚 文档:纠正工具链缺口结论——REA 6.4.0 补装+MCP握手170工具实证，craft 0.6.1 官方源校验中 (51f176f9)
- 🔧 工程/其他:构建重生成产物(ui-routes / i18n 压缩包 pin 与 hash 对齐 19d92767) (fa795f39)
- 🚀 新功能/改进:代账报税人事缺口补齐包——账簿三件套/年结/影像/取数/验真/排班/联动/补偿/复核/工资条/RPA点位 (10988cdd)
- 🚀 新功能/改进:小程序顶栏改左右留边悬浮玻璃条,与底栏同一垂直边线 (3c52e88e)
- 🐞 修复:精确豁免连接器API目录面板的coverage误判 (6ebd6ed1)
- 📚 文档:修正 §0.4/§3 滚动表与 §1/§0.5 已落地证据的自相矛盾(函数清单/伪代码计数、五大件未判定边界) (004f7f4e)
- 🚀 新功能/改进:切号迁移保真升级(图片/语音逐条还原)+双格式导入文件 (d237098a)
- 📚 文档:复评 P3 全系列判据落地——纠正五大件路径/指纹自报/来源留痕三处过时结论，补 libckg 函数级 CKG 观察并反向核 IHUI 无漏 (fc5076f9)
- 📚 文档:Cursor 运行时动态面深度取证——节点截断攻下+31动态IPC收窄(纯证据不造代码) (bd1b67a9)
- 📚 文档:补导入文件的ZIP兜底与真机确认边界 (c27da704)
- 🚀 新功能/改进:P3-07① 桌面通知权限三态查询接入 Web 发送路径(allowed/denied/unjudged + fail-closed，13 例) (c4783795)
- 🐞 修复:镜像消息按真实角色落库(user 取请求体 / assistant 取 LLM 回复) (44a5c52f)
- 🚀 新功能/改进:豆包切号改走官方导入通道实现逐条无缝续聊 (6df551db)
- 🚀 新功能/改进:镜像会话补写首条消息 + 本票四条迁移 idx 让位重排 (3919e321)
- 🚀 新功能/改进:平台全量API目录覆盖引擎与分域探测 (930b0a84)
- 🚀 新功能/改进:RN 抽屉补异端来源徽章 + 七处会话映射透传 source (62719a7d)
- 🚀 新功能/改进:小程序玻璃面补齐 ELEVATION_CSS.lg 投影 (5f13bdae)
- 🚀 新功能/改进:P3-02 探测双判定值+来源API留痕；P3-03 双路审计事件队列（有界/溢出标记/drain 语义） (9ed1ebdb)
- 🚀 新功能/改进:顶栏与底栏共用玻璃面 token,整条顶栏改玻璃停靠条 (8eb0d2b9)
- 🚀 新功能/改进:豆包一键切号自动回放对话(写前export/写后replay) (987adc64)
- 🔧 工程/其他:忽略 OCR 桥运行时帧目录 (28d8e325)
- 🚀 新功能/改进:沙箱会话等待能力（P3-03 WaitSandbox 对齐，超时保留句柄） (4bb286ba)
- 🚀 新功能/改进:三端会话统一入库并标注录入端 (c19e006b)
- 🐞 修复:OCR 切换稳定化与解析几何收口 (3e87506f)
- 🚀 新功能/改进:令牌降权与 DACL 判据层——恒真桩落未判定/未初始化无创建入口/尺寸不足单列一档(P3-03，8 例) (217450db)
- 📚 文档:修正 P3-01/P3-04 落地现状与 P3-06/P3-07 过时结论 (7eeaca91)
- 🚀 新功能/改进:目标暂停落到评估账本控制端点（goal-control 装车） (260061c4)
- 🚀 新功能/改进:工具结果裁剪补图片形态与精确省略计数（DSH spill-policy 对齐，37 例） (f5cc64d8)
- 🚀 新功能/改进:保留区图片计价对齐图文共享预算口径（DSH 对齐） (d45946c4)
- 🐞 修复:knowledge_lookup 默认继承工作区根访问闸 (5a018285)
- 🚀 新功能/改进:ALPC 通道抽象层 + Job 判活谓词（P3-01/P3-04 fail-closed） (390022b9)
- 🔧 工程/其他:T24 出处面改成动态探测 —— 固定 sha 会把脆弱性钉进测试 (1dd6ba71)
- 🐞 修复:knowledge_lookup 旧索引出口按 cursorignore 再过滤 (5beb5f52)
- 🚀 新功能/改进:顶栏同步透明底与圆角控件片 (7c840943)
- 🚀 新功能/改进:支持 OCR 桥切换会话（chat.switch） (24053270)
- 🔧 工程/其他:NavBar radius 额度 1→2 按实测重锚（+ baseline radiusCounts 同步） (c8be4c29)
- 🐞 修复:非长度档记账前移到键过滤之前（C15 真因，覆盖面口径归位） (553a9618)
- 🐞 修复:.cursorignore 检索面旧索引与预览泄露收口 (9c2edf79)
- 🚀 新功能/改进:一键接入后自动连通性自检 (404be4bd)
- 🐞 修复:非长度档记账提到键过滤之前 —— C15/C16 的真因（口径裁决：颜色≠解不出） (74f7d0a9)
- 🚀 新功能/改进:统一透明顶栏与圆角控件底片 (13cf7545)
- 🔧 工程/其他:C6 反向锁改成"两格都在 + 允许额外格"（本票自引入） (a66e68fb)
- 🔧 工程/其他:feat(cli)+docs: 注册表接入 serve 单例预检（6 例）+ Qoder/DSH 深读证据 (5d4423fe)
- 🐞 修复:托管保存来源标记与租户停用态现读修复 (1eaee690)
- 🚀 新功能/改进:影子工作区事务写 + goal 六态/延后 + cursorignore 访问面 (1f595139)
- 🔧 工程/其他:三条存量红清零 —— T23 锁搬家 / T24 出处面重锚 / T47 按实测收桶 (7541e307)
- 📚 文档:记入五程序原生深水「明确不做」一行结论与理由 (84eb8faf)
- 🐞 修复:OCR 只读账号收敛管理台不可用入口 (c5e89718)
- 🚀 新功能/改进:补反向守护拓扑与跨进程注册表三判据（P0-2/P0-3，60 例） (7c97d572)
- 🐞 修复:停用/残缺租户凭据禁止回退平台环境凭据 (9c97dc7a)
- 🐞 修复:托管连接器记录回填真实凭据来源 (ce41ad28)
- 🔧 工程/其他:对齐第一方用户面租户豁免的单测口径 (bed4538c)
- 🔧 工程/其他:修正多租户托管归属测试并补停用态回归 (d7ba4636)
- 🐞 修复:微信 4.x OCR 能从托盘找回隐藏主窗口 (ba403351)
- 📚 文档:未认证微信服务号停用并记录原因 (ce80282a)
- 🚀 新功能/改进:增加微信 4.x 截图 OCR 只读驱动 (4d8be836)
- 🚀 新功能/改进:增加微信 4.x 截图 OCR 只读驱动 (02235b5e)
- 🐞 修复:修 readGeometry 圆角支的 it.at 越界引用（本轮自引入，T66 的真因） (317fa157)
- 🚀 新功能/改进:补回合前上下文自检钩子与请求元数据四层（P0-7/B3-07，29 例） (63164070)
- 🐞 修复:T70 真因不是缺导出 —— 联合体折行只读第一段；同批补 README 点名（T3） (a8bb91fd)
- 🚀 新功能/改进:规则选择面只读诊断工具 list_project_rules (6936efb2)
- 📚 文档:更新微信公众号服务号凭据与认证状态 (4508d526)
- 🐞 修复:补齐 __test__ 的 geometryDeclCheck 导出 + README 点名本门（T70 / T3） (a57fe357)
- 🚀 新功能/改进:首页首屏重排为问候+发现并移除嵌套滚动 (5ef64a9f)
- 🚀 新功能/改进:补沙箱 workspace 档与会话级额外可写根侧车（B1-05，17 例） (90213703)
- 🚀 新功能/改进:把 Codex 时间账接入生产 goal 账本与再跑闸 (fa8729b5)
- 🐞 修复:桥运行中重启也能重置游标，/messages 回传当前 seq 并保留轮询探活兜底 (75c20b44)
- 🚀 新功能/改进:补齐 Cursor 规则三模式/索引 ignore 与 Codex 时间预算 (507f0217)
- 🐞 修复:按后端能力收敛管理台入口，iLink 不再展示不可用的联系人/群/朋友圈表单 (a0f5943c)
- 🐞 修复:轮询心跳刷新“最近轮询”，空闲账号不再显示停滞 (f7c4bc80)
- 🐞 修复:桥 seq 回退时重置游标，避免桥重装后静默丢信 (8d669603)
- 📚 文档:更正上轮结论 —— 两端元素名都能归，真缺口是命名体系不同（配对命中 0） (1af4e64a)
- 🔧 工程/其他:追认 8224dae4 改动 check-dangling-local-imports.mjs (657ca234)
- 🐞 修复:缺省 HEAD 档同步接第三方排除面 — immutable-exempt: 只清"判据读不出"的 CJS 盲区 10→0 并报数,符号真不存在的 D1 与穿马甲 TS 的 D6 一律照报不豁免(§0.10 不多放一次跳门) (8224dae4)
- 🐞 修复:iLink 长轮询超时不再写错误态 + 重启恢复在线账号 + 出站消息署名 (fbe85859)
- 🚀 新功能/改进:复用 Cursor 项目规则层与 Codex 目标 token 预算 (c5a84c0c)
- 🚀 新功能/改进:我的页视觉精修并统一功能中心卡片层级 (b6f82f9c)
- 🐞 修复:空 messages 信封不再落空入站消息 (fbc98b51)
- 📚 文档:「元素×键升级不足」的实测证据与两处裸换算的裁决留痕落进代码 (7dd0f2da)
- 🐞 修复:待办迁移计数改按账本最大 created_at(账本多于 journal 时不再误判 0 pending 跳过迁移) (57027897)
- 🚀 新功能/改进:多租户收尾(连接器迁PG+双端运行时租户配置+企业应用页可见性) (889e111e)
- 🐞 修复:恢复被 guard 合并丢树的微信智联补齐改动 (ffed7886)
- 🐞 修复:恢复 auth-sso 正确字节并保留 SSO 兑换窗口 90s (0ebb3f09)
- 🔧 工程/其他:几何锚点按修正后判据的实测重锚（T8 逐条相等锁恢复绿） (c7d1237d)
- 🐞 修复:BI 分组改投影序号 + SSO 兑换窗口 90s (3ff4a8f6)
- 🚀 新功能/改进:补齐联系人/群管理/知识库/朋友圈/群发与外部桥 (e9244974)
- 📚 文档:STATE 补记 archify 3.3.0 升级与 Windows browser-check 根因/修法/验证证据,并更正落地通道两条(工作树模式免 blob proof、锁僵死新判据) (5f00cc7b)
- 🐞 修复:0x 免费档禁止被目录价回填成正价 (e9411b27)
- 🚀 新功能/改进:升级 3.3.0 + 修 Windows browser-check 回归(移植 3.2.0 的 taskkill 树杀与 cleanup 重试窗口) - 官方包精简 package.json scripts 8 条,对应脚本文件一并移除;LAND_ALLOW_STALE=1 留痕 - 水印豁免:archify 是 vendored 上游技能包(LICENSE/NOTICE/THIRD_PARTY_NOTICES/UPSTREAM 齐全),注入本地零宽载荷会改动上游字节 - D1 悬空导入豁免:10 处全部指向 vendored CJS(typescript.cjs / deps.cjs),module.exports 非字面量属技术特性,非本仓引入的悬空导入 (a0855704)
- 🐞 修复:阴影模糊半径不再当盒档 + 差异值附来源位置（InputArea 15→16 重锚） (f8e838b3)
- 🚀 新功能/改进:几何维每条差别值附来源线索，让「仅单端」读数可回溯 (77a06234)
- 🐞 修复:几何读数面补 min-*/max-* 四型 + VoiceInput 三档收口(InputArea 16→15) (108bd33b)
- 🔧 工程/其他:codebase 索引判据不再被后续迁移/方法误伤 (bcbf8f3b)
- 🐞 修复:几何读数面补 min-*/max-* 四型 + VoiceInput 三档收口(InputArea 16→15) (6bf5ab2b)
- 🐞 修复:几何读数面补 min-*/max-* 四型 + VoiceInput 三档收口(InputArea 16→15) (7ec66b53)
- 🐞 修复:几何读数面补 min-*/max-* 四型 + VoiceInput 三档收口(InputArea 16→15) (2e796447)
- 🔧 工程/其他:close real STUN/TURN, Chrome for Testing native host and npm self-update boundaries (1ee1d1b4)
- 🐞 修复:几何读数面补 min-*/max-* 四型 + VoiceInput 三档收口(InputArea 16→15) (c998f10d)
- 🐞 修复:账户动作按钮三档各自显式给描边色 (b1bb5fc4)
- 🔧 工程/其他:同步 codebase-index 事务测试到三表删除/状态行/边实体返回新形态 (3ac12ff8)
- 📚 文档:补 OEM 无障碍开启路径说明 + 修 gradle 发行包自愈判据 (97dfe4c1)
- 🐞 修复:本地联调 dev 启动两处阻断(Cargo 默认运行目标 + 徽标圆角 clamp 浮点倒挂) (2b633332)
**2026-11-23**
- 🐞 修复:小程序系统提示词补齐为多行输入（跨端同挂 60 最小高） (eed0d648)
- 🐞 修复:archify 模板读 URL theme 修 viewer/theme-state 恒红 (60f63184)
- 🐞 修复:小程序系统提示词补齐为多行输入（跨端同挂 60 最小高） (0ad9f179)
- 🐞 修复:配置价回填保留本地采购成本(取目录价与本地成本最大) (628aca12)
- 🚀 新功能/改进:租户级平台应用凭据与多企业登录隔离 (c1d52172)
- 🐞 修复:售价成本下限单源 + 官方 free 不覆盖本地成本(倒挂根治) (48585540)
- 🐞 修复:上游报错原文当正文渲染 / 0 用量乱码行 / 浮层压状态栏等五处呈现层缺陷 (cb714ec3)
- 🚀 新功能/改进:我的页深度重构为个人中心结构 (aa775e8a)
- 🐞 修复:识别 iLink 雪花 message_id 回执 (641b39df)
- 🚀 新功能/改进:自动重建装车 MCP 工具与候选读取(P0-8 第十四批) (705fac88)
- 🔧 工程/其他:UserInfoCard 允许差异按实测重锚(几何 4→5 / RD 1→2) (5608093a)
- 🚀 新功能/改进:惯例协议短链 308 到协议页（商店登记地址不再 404） (7b0f7d90)
- 🐞 修复:补回 A13 历史快照并收口 lowmem 测试类型导入(门98 悬空归零) (78c1a34a)
- 🔧 工程/其他:重封 root-guard 清单(git-guardian 47c 补函数后哈希对齐) (d243f050)
- 🚀 新功能/改进:无障碍自动安装状态可见 + 代点留痕 + 资产体检修复 (199f7444)
- 🐞 修复:清偿 D163 与 appUpdate 两道存量红门 (432ff99e)
- 🚀 新功能/改进:自动重建调度层缺省关闭(P0-8 第十三批) (8013104f)
- 🐞 修复:InputArea 三对同元素分叉收口(展开钮盒/撑高上限/输入行最小高) (3809793a)
- 🚀 新功能/改进:六类真实边界闭环（Rust/PE DLL/受限管道/PG/Native Messaging/WebRTC/更新 apply） (0fbebe8e)
- 🔧 工程/其他:追认 47c 门98 悬空引用归零恢复 (09f92ab4)
- 🐞 修复:补回 merge 位移丢掉的 live-reload/doc-numbers/guardian 寿命函数 (47c26cd5)
- 🚀 新功能/改进:仓库路径登记面(P0-8 第十二批) (684f8cad)
- 🐞 修复:非 token 计费模式不参与售价倒挂扫描与回填 (c23df184)
- 🔧 工程/其他:重封 agents-ironlaw 封条(§0 补商业交付铁律,95982 字节) (a3d2ba53)
- 📚 文档:§0 补商业交付铁律 —— 卖的是结果不是过程 (8b0d72b3)
- 🐞 修复:iLink 扫码登录轮询与二维码渲染修复 (d64cd23a)
- 🔧 工程/其他:重封 agents-ironlaw 封条(§0 补硬判据,95894 字节) (5fe89aee)
- 📚 文档:§0 核心原则补齐「交付不了真结果等于没有」 (858aa29c)
- 🔧 工程/其他:重封 agents-ironlaw 封条(§0 补硬判据,95894 字节) (6ced2388)
- 📚 文档:§0 核心原则补齐硬判据 —— 交付不了真结果等于没有 (4374d8e5)
- 🐞 修复:我的页收口为单一共享用户卡 (dd4fba38)
- 🔧 工程/其他:输入框辉光/登录阴影单源收口 + web↔RN 4 屏 aligned 登记 + LoginPopUp 额度收紧 (5d11b000)
- 🔧 工程/其他:重封 agents-ironlaw 封条(AGENTS.md 95818 字节,门207清偿) (213c7135)
- 📚 文档:门207体积清偿 —— 12i补充细则归档,正文回到96000以内 (462838de)
- 🚀 新功能/改进:P0-8 第十一批——索引保留期透传（补第九批的另一半） (5a84c4ee)
- 🐞 修复:活文档门 grep 分批 + web 工具类闭包自检 + 三端 stateBtn 同脸 (c6943ef4)
- 🚀 新功能/改进:连接器租户级隔离与 SaaS 凭据边界 (7236e03a)
- 📚 文档:§0 立核心原则「以人为本,重交付结果」 (27cef7e8)
- 🚀 新功能/改进:P0-8 第十批——重建候选批量出口（遗留①的可做半边） (3759cc5a)
- 🚀 新功能/改进:P0 自动化补齐（联系人/群成员/@/自动回复/定时日报/媒体协议） (85e2e060)
- 📚 文档:B3-07 证据补最新补丁提交指针 (f6cfea0c)
- 🐞 修复:patches 应用后剥掉 cache_id 再交给模型 (3c147a8f)
- 🚀 新功能/改进:patches 增量编辑接入 LLM 请求链路并贯通 API 转发 (38de5a10)
- 🐞 修复:非流式请求元数据透传改用唯一合并出口 (d19c2230)
- 🚀 新功能/改进:P0-8 遗留③收口——find_ 语义族进工具面优先档 (ed30e683)
- 📚 文档:24.1 标题计数与 B1-09/B3-03 指针改为全量提交 (527ae085)
- 📚 文档:八条收口总账与逐条边界(44 条全部有处置) (9ff8f4e6)
- 🚀 新功能/改进:四层请求元数据 PG 追踪与 patches 增量编辑 (97f6d7a6)
- 🚀 新功能/改进:浏览器原生桥 connectNative 客户端与 Chrome host 入口 (acd2c821)
- 🚀 新功能/改进:IPC 受限 DACL 与 BP_* 原生模块 ABI 加载面 (e61b0f22)
- 🚀 新功能/改进:判据层长度单位基建补全,radius 判据族恢复可加载 (dade27b7)
- 🚀 新功能/改进:worker 行协议/网络边界/优雅重启/RTC 中继四能力落地 (1d92ac77)
- 🚀 新功能/改进:P0-8 第九批——边表过期语义对齐与 retentionDays 开口 (62954013)
- 🚀 新功能/改进:平台托管凭据与一键接入（用户零配置） (c31132f9)
- 📚 文档:第31/32节——P0-8 八批总账与 B3-03 契约落地记录 (964bff08)
- 🚀 新功能/改进:P0-8 第七八批——导入边写入通道与边读面/MCP 工具 (c7f5dda8)
- 🚀 新功能/改进:B3-03 协作身份三档与退出码幂等契约 (ce18ffb2)
- 🚀 新功能/改进:B1-09 子代理 fork/spawn 双上下文 (33ab1e7b)
- 🐞 修复:桥接 webhook 入站免 CSRF(账号级 secret 自证) (1bbc88e2)
- 🚀 新功能/改进:请假审批与申报表复核 6 键补齐(五种语言) (b8cd3c7a)
- 📚 文档:复检 B1-07 落地状态与第九批证据 (6921d40a)
- 🚀 新功能/改进:接入 provider 级 LLM 重试策略路由 (e0ecbb17)
- 🚀 新功能/改进:索引状态判据读面与知识FS消费(P0-8 第六批) (bab77067)
- 🚀 新功能/改进:请假提交自动挂多级审批链 + 自助查本人审批进度 + 表格去原生 title 提示 (98ee1748)
- 🔧 工程/其他:同步 ai-service 端点目录至 709 条 (1193a7ab)
- 🚀 新功能/改进:微信智联全链路(账号接入/消息/分析/发送/MCP/管理台) (d85da68d)
- 🚀 新功能/改进:透传 agentPreset 并补路由层契约 (0b35bd15)
- 🚀 新功能/改进:补齐代账报税与人事第四批 139 键(五种语言) (433d551f)
- 🚀 新功能/改进:符号定义簇工具面接线(P0-8 第五批) (b94ff88a)
- 📚 文档:收口链改为链记录,不冒充实时 HEAD (a9d14c66)
- 🐞 修复:DACL denied 路径按 normcase 匹配可写根 (bda9d9f8)
- 📚 文档:第七批收口证据同步 cabb578d (44596ad5)
- 🚀 新功能/改进:收口五程序六项缺口 + Windows 内核 per-path DACL (cabb578d)
- 🔧 工程/其他:页面主体分桶回归用例补齐 ui-react Badge mock (588e41a4)
- 🐞 修复:model_sync 售价列永不写入,新行/未定价行留零价交定价管线 (d705dcd8)
- 🚀 新功能/改进:补齐员工自助月度/工资条签收、请假多级审批、补卡与假期余额、撤销算薪与社保体检、申报表级复核与月表 21.8 精度回填 (d4ac8ebe)
- 🐞 修复:模型同步护栏保护已有成本定价行售价不被上游价覆盖 (688d0cf4)
- 🐞 修复:文档弹层投影改用唯一源档位 shadow-elevation-lg (0df1adf3)
- 🚀 新功能/改进:实体表读面与 knowledge_fs 符号视图(P0-8 第四批) (48757f23)
- 🚀 新功能/改进:通用接入中心支持飞书/钉钉/企微/公众号全数据面与自定义 HTTP (21cc6e55)
- 📚 文档:补齐 checkpoint tokenMeter/deny 端到端/权限预设/子目录快照/usage 口径/变更行数六批证据 (1b047633)
- 🐞 修复:公共目录 DB 行倍率优先合并,根治 pollinations 回落免费档 (6d969f29)
- 🚀 新功能/改进:实体写入通道与切片同事务通电(P0-8 第三批) (dc0526c8)
- 🚀 新功能/改进:变更面板显示逐文件增删行数,复用 shared Myers 行级差异 (802c79f9)
- 📚 文档:入账流程与三条证伪死路 + 签到判据缺口取证 (9370e2c0)
- 🚀 新功能/改进:财务与人事页补齐剩余业务入口(凭证作业/申报看板/合同与招聘/发薪汇总) (f67c2677)
- 🐞 修复:区分 Anthropic 原生 input_tokens 与含缓存 prompt_tokens;turn.diff 按 hunk 行数防内容误判文件头;v1 透传 permissionPreset (5ea9f4fd)
- 📚 文档:收尾表按复核结论校正(B4-12 不采纳 / B1-10 已有等价) (bf6e0af3)
- 🐞 修复:门 30a 建议文案与不保留历史政策对齐(tag 备份通道已被引用事务钩子关闭) (e2d30483)
- 🚀 新功能/改进:子目录工作区按前缀收窄快照，不再整段降级 (9a57eefa)
- 🚀 新功能/改进:命名预设捆绑两轴 + custom 推导 + 最小写入切换 (d3ed1b03)
- 🔧 工程/其他:deny 档真实线程阻断 apply_patch + 未知策略不折 on_request (c064aaad)
- 🚀 新功能/改进:checkpoint 落 tokenMeter, token-usage 路由复用 provider 基线 (00122ada)
- 📚 文档:收尾表按并发实际校正(他席 B1-08/B4-09 + 补迁移实绩) (a9374373)
- 🚀 新功能/改进:代码实体/关系边表 + 索引状态幂等判据(P0-8b);补 lessons.difficulty 丢失迁移 (acdb8d73)
- 🚀 新功能/改进:新增 ihui-lowmem 低内存 V8 启动档(B4-09) (8ee6291a)
- 🚀 新功能/改进:财务页补凭证批量导入与银行对账汇总 (c91ec43a)
- 🐞 修复:产物按真正含本票语言包的 HEAD 面重生成（解离线包自述钉 stale） (1114f36c)
- 🐞 修复:管理员扣减只扣永久余额，明细屏补赠送说明，端点文档纠正 (9fe1c8f6)
- 🚀 新功能/改进:补齐每日赠送额度的多端文案（小程序会员页 + 明细屏说明） (52610210)
- 🐞 修复:号池共享开关前移可见 + 批量取消共享，导入不再自动共享 (14b6463a)
- 🚀 新功能/改进:精确逐次 token 记账与严格 turn usage (f8e86b4a)
- ♻️ 重构:积分倍数推断收敛到共享单一规则源 (d620decb)
- 🐞 修复:补齐模型记录与轮播缺图（与小程序同名资源逐字节一致） (00e9eeb7)
- 🔧 工程/其他:焦点环测试显式接管 git stdio，定向刷新跨端基线 mpTierLiteral 存量 (d26a6673)
- 🐞 修复:摘除无后端支撑的会员折扣承诺,修已知模型元数据子串误命中,倍率兜底委托共享规则源 (5fe28629)
- 🐞 修复:Carousel 原生端补 document.getElementById 能力探测（避免不完整 document 触发 TypeError） (88d0fde7)
- 🐞 修复:RN 壳层把 /api/points 顶层 dailyCredit 注入共享屏 account (ab942c93)
- 🚀 新功能/改进:会话附加目录接入 sandbox workdir 收敛(B1-05) (2364f996)
- 🐞 修复:RN 壳层把 /api/points 顶层 dailyCredit 注入共享屏 account (c721f968)
- 🐞 修复:纯图标按钮补无障碍名称与 40dp 命中盒，修 rn-compat 两处静默失效 (35c2c24e)
- 🐞 修复:积分倍数推断与 TS 侧同源并加跨语言 parity 测试 (767d895e)
- 🚀 新功能/改进:自举 runner 编译态/源码态单源判据(B4-03) (9e4dfe9e)
- 🐞 修复:小程序会员页补齐每日赠送提示，修 CurrentLevelInfo 重复声明 (038825d1)
- 🐞 修复:修复无障碍自动安装点不动系统安装器（确认键匹配 + accessibilityDataSensitive） (357a50e8)
- 🚀 新功能/改进:积分倍数推断建立单一规则源与跨语言派生器 (ec3df83d)
- 🚀 新功能/改进:提交内存余量预判四态(B3-04) (687c0409)
- 🚀 新功能/改进:模型可见文件沙箱策略块接线 (2f31bcd0)
- 🚀 新功能/改进:OTel 日志通道与三界批语义(B1-11) (ec781c0a)
- 🚀 新功能/改进:财务/人事页补齐八个区块入口与五语言文案 (d4f3d4bd)
- 🐞 修复:轻量 thinking 模型统一归 1x 档 (e2e0b3db)
- 🚀 新功能/改进:AI 财务部与人事生命周期全链路落地 (478eb880)
- 🚀 新功能/改进:补财务账套与人事生命周期页面文案(五语言 167 key) (d4a394f0)
- 🐞 修复:回合快照截断预算与 turn.diff truncated 对齐 (2121ca24)
- 🐞 修复:RN Web 输入框关闭浏览器默认 focus outline (ce71401b)
- 🚀 新功能/改进:回合级工作树快照收敛 turn.diff (d2b4b528)
- 🚀 新功能/改进:剪贴板一次性读取票据(B3-06) (0280efbd)
- 🚀 新功能/改进:每日赠送 100 积分额度（当日有效，懒触发发放） (12b8b6fd)
- 🚀 新功能/改进:终端卡复制按钮改纯图标(copy 图标+40x40 命中盒+ariaLabel),删说明文字与标签样式 (6d147b8d)
- 🔧 工程/其他:重生成 ui-routes 派生码,钉对齐远端 HEAD 输入(90 页存量漂移,门105 G5) (84d9c208)
- 🚀 新功能/改进:新增 deny 审批档并接线 apply_patch (b6bd8d8e)
- 🚀 新功能/改进:启动画像 span 树(嵌套/并发/停采, B4-08) (6aaaccb0)
- 🚀 新功能/改进:RN AI 输入框全量对齐 web 并支持 1-6 行与全屏展开 (d226a263)
- 🚀 新功能/改进:出站拦截四桶记账与恒等式(B2-10) (43911aae)
- 🐞 修复:模型倍率展示统一到后台 DB 单一源 (32915179)
- 🚀 新功能/改进:turn.diff 补齐逐文件增删行数 (e3ea909b)
- 🚀 新功能/改进:通知权限三态查询(只读不冒充, B3-05) (0c717ac3)
- 🐞 修复:模型倍率展示统一到后台 DB 单一源 (e7cd9453)
- 🔧 工程/其他:重生成 ui-routes 派生码,钉对齐 b55daab 的四文件改动 (replayed onto origin/main f2897112) (b68ab63c)
- 🐞 修复:移动端图标按钮去文字化,统一纯图标+固定命中盒 (8144e4b9)
- 🚀 新功能/改进:重复调用 3/5/8 分级提醒(只改措辞不新增否决点 + 阈值单源机器断言) (f2897112)
- 🐞 修复:AI 输入框统一灰描边+紫辉光跨三端 (0459da81)
- 🚀 新功能/改进:provider 用量锚点接入真实回合读面 (7d28b7e1)
- 🚀 新功能/改进:工具超时结构化分类(TOOL_TIMEOUT 结果码 + 嵌套 deadline 隔离 + 文案零变化) (72b182a3)
- 🚀 新功能/改进:重放感知 token 计量与上下文构成投影 (749e0095)
- 📚 文档:round10 补 C 段——七枚落点运行时拓扑图与 theme-state 资产缺陷记录 (706d1faa)
- 🚀 新功能/改进:积分倍率接入后台配置源 (e0c671af)
- 📚 文档:追加工具结果头尾裁剪取证与落地报告 (4abe6848)
- 🚀 新功能/改进:压力档裁剪超大工具结果保留头尾 (cf0cf9ba)
- 📚 文档:追加先读再写严格档取证与落地报告 (daf041bb)
- 🐞 修复:终端输出 drain 闸门(读线程计数 + 超时如实标丢尾) (4f7de183)
- 🚀 新功能/改进:严格档先读再写，拦未读覆盖现有文件 (a4e27f28)
- 🚀 新功能/改进:沙箱能力三态探测门(12 原因码 + 不支持即拒 + isolation 诚实标签) (57391e73)
- 🐞 修复:会话 Markdown 导出标题走共享层纯文本净化 (24b352b8)
- 🐞 修复:聊天选择器只保留真实探测稳定的 5 个模型 (15277a71)
- 🐞 修复:视频通道当前全部隐藏(免费队列满/付费余额不足) (e163160c)
- 🚀 新功能/改进:已发送用户文本默认遮挡凭据 (8c4f5652)
- 🐞 修复:隐藏余额不足的付费 agnes 视频档 (35c73cbe)
- 📚 文档:记录图片上下文卸载机制与接线判据 (3a2da955)
- 🚀 新功能/改进:图片上下文超预算时把旧图卸载为路径占位 (d1d35b3a)
- 🐞 修复:恢复历史屏 row 静息描边为 transparent（撤回本任务误回退） (b18fd656)
- 🐞 修复:pollinations 免费通道回落登记默认 api_base (f3b190ca)
- 🐞 修复:safe-commit 跳钩落地段透传私有索引，杜绝他人 staged 被一并打包 (70365931)
- 🐞 修复:顶栏标题改为独立绝对居中，消除左右槽挤压偏移 (a06d7ffe)
- 🐞 修复:判据库剥注释保留行结构(注释里的示例调用不再算违规) + 同步小程序派生产物 (74b7732f)
- 🐞 修复:会话标题显示、导出与引用面统一纯文本兜底 (9b0ed1e9)
- 🐞 修复:补回源码面板分支守卫测试的溯源水印 (4c5bcd4c)
- 🐞 修复:取消主界面卡片静息描边 (a9ec590e)
- 📚 文档:记录源码管理暂存态双面判定与 stash 移除 (f389c6f1)
- 🚀 新功能/改进:源码管理面板暂存态改由服务端双面判定并移除 stash 兜底 (2a0b0070)
- 🐞 修复:隐藏无执行通道的语音/OCR模型并修复零成本 provider 无 key 调用 (328cb395)
- 🚀 新功能/改进:AI 生成内容显式标识补齐 RN 共享聊天屏与 mobile-rn 主对话屏 (8d8730f0)
- 🐞 修复:会话标题写入侧统一 plainTitleText 净化（relay 改名/分支/手改名/巡检告警会话） (23e9bba0)
- 🚀 新功能/改进:常驻 shell 输出环(绝对偏移 + lossy + 结算四态) (6f51d5c2)
- 🚀 新功能/改进:grep 精确省略数 + 上下文行,并修源码搜索空结果 (a02af886)
- 🐞 修复:web AI 输入聚焦环改取墨档单源,杜绝强调色下紫色描边 (a0b6c612)
- 🐞 修复:7 处模板拼接键改字面量映射表 + 补 49 键五语言(杜绝裸键复发) (5f33c2f3)
- 🚀 新功能/改进:命令截止先到回结构化 TOOL_TIMEOUT(对齐 DSH) (2916da50)
- 🐞 修复:auto 号池决策腿加硬预算 —— 判不了立即回平台腿,绝不拖住发送 (beb130d4)
- 🐞 修复:web AI 输入卡静息去描边，聚焦墨档对齐 RN/小程序 (2c05e689)
- 🚀 新功能/改进:locate/glob 精确省略数(对齐 DSH exact omitted) (c9c38285)
- 🚀 新功能/改进:home 凭据目录 deny 族(SSH/GnuPG/AWS/kube/docker/netrc/pypirc) (18044ae2)
- 🐞 修复:门2i加模板拼接键棘轮 + AGENTS §19 占位符族规则 (08c47543)
- ⚡ 性能:源码管理 git 子进程 N+1 收口为 diff-stat (e3b72f64)
- 🚀 新功能/改进:代码索引完整性审计(缺向量统计 + 四态判定) (fde9dc53)
- 🐞 修复:第 7 处标题显示兜底 + relay 标题单行化 + 测试去掉写死盘符 (d126fc9a)
- 🐞 修复:输出头尾预算不再切断 emoji 代理对 (8d29831b)
- 🚀 新功能/改进:工具大输出 spill —— 截断不再丢中段 (ad366a3a)
- 🐞 修复:中转会话标题同一份净化 + 写侧归属进 where + 按码位截断 (fe69a492)
- 🔧 工程/其他:重封 guardian-runner 格式化改动(无行为变更) (4365e14a)
- 🔧 工程/其他:批量条「移动到分组」断言对齐产品现状(消既有红) (98253cab)
- 🐞 修复:吸收生产侧前向修复(0 pending 跳过 db:migrate + 连接信号/品牌前景同源) (ed9ba086)
- 🐞 修复:会话标题脏显示根治 —— 生成/入库/显示三层净化 + 标题写入原子化 (918938d5)
- 🐞 修复:会话标题脏显示根治 —— 生成/入库/显示三层净化 + 标题写入原子化 (247cfd5f)
- 📚 文档:追加 FS 原子写与工作区订阅证据 (b68256f7)
- 🚀 新功能/改进:源码管理面板订阅工作区变更自动刷新 (cc216ee8)
- 🐞 修复:根治裸键第四成因 —— 占位符缺参(18 处) + 运行期兜底 (1e80a198)
- 🚀 新功能/改进:FS 文本写入改为同目录临时文件原子替换 (55aae297)
- 🚀 新功能/改进:auto 模式整合号池候选(api 决策腿+用户隔离+复杂度选型) (7b031a3a)
- 🚀 新功能/改进:补齐 WorkBuddy 深度取证后的 Git 写面、FS 监听与 MCP 复装 (1c5dca99)
- 🚀 新功能/改进:补齐 docs.manual 与 playBeta.faq 缺键 + common.textUnavailable 运行期兜底文案(五语言) (ab7ec251)
- 🐞 修复:会话标题净化 —— 杜绝侧栏标题出现 ** 星号与思考链残渣 (be772cd6)
- 🐞 修复:封死私有号池模型进公共目录 + 号池模型按真实扣分倍率展示 (43300219)
- 🐞 修复:封死私有号池模型进公共目录 + 号池模型按真实扣分倍率展示 (fa1fbd4c)
- 🚀 新功能/改进:判据族装车到真实入口(gate_suite 前置 + context:// 命名空间) (9e350367)
- 🐞 修复:RN AI 输入壳静息去描边对齐小程序 (6364252b)
- 🐞 修复:补齐租户豁免面并阻断策略型 401 触发 refresh 轮转 (e98f7fc7)
- 🚀 新功能/改进:MCP App CSP 收口并补齐 Job Object 崩溃位 (1b4ab56b)
- 🐞 修复:AI 输入框文字容器静息去描边，聚焦只留单层墨环 (bb014f71)
- 🔧 工程/其他:锁死焦点环单一 token(黑/白)与无 ring-ring 不变量 (42a63c78)
- 🚀 新功能/改进:补齐 completion/subscribe 协议面与 MCP Apps 宿主 (4da5ed2e)
- 🐞 修复:消 checkin/checkIn 撞名 + 修门对数组元素误判重复键 (b376d949)
- 🔧 工程/其他:清除剩余乱码文件名，保留正常副本并把唯一素材改回正常名 (46268fc7)
- 🐞 修复:补齐 i18n 键门 34 条缺失键(docs/automations/sms/playBeta 五语言) (1b3cf9b1)
- 🔧 工程/其他:删除 11 份乱码重复取证文档，仅保留正常名副本 (bd7b3a29)
- 🐞 修复:存量裸键全量清偿(1882 键五语言 + 语言包 parity 归零 + 门补三形态) (999fecb7)
- 🔧 工程/其他:删除 tabbar 乱码重复图（零引用，与正常名同 blob） (af67ad3e)
- 📚 文档:收编 README 自动更新条目(含认证运行时修复与前向修正) (02e8586e)
- 🔧 工程/其他:追认CI重生成提交的受保护面变更 (fd7d613d)
- 🐞 修复:补齐动态键前缀对象节点并规避紧凑格式重复键误报（只增不删，五语言同构） (d45fd49e)
- 🔧 工程/其他:重生成派生件钉(ui-routes/api-endpoints)并补齐缺失溯源水印 (eaf8d847)
- 🐞 修复:补回 journal 登记却缺失的 lessons_difficulty 迁移与同号快照（从零库迁移链恢复可跑） (cd6db901)
- 🐞 修复:归位 import 顺序并补未用导出声明，ruff 全绿 (8236ae63)
- 📚 文档:收编 README 自动更新条目(含认证运行时修复与前向修正) (1bb960dd)
- 🐞 修复:撤回 c6136d71 误夹带的 README 自动更新块(前向修正) (59b4dddd)
- 🐞 修复:认证运行时收敛为 global 单例，根治分包致 refresh 整族吊销 (c6136d71)
- 🔧 工程/其他:锁住 Input 聚焦环的"状态作用域"写法 (315ba51b)
- 🐞 修复:登录聚焦环收口为全项目单一实现 + 验证码输满 6 位自动登录 (2335b181)
- 🐞 修复:撤回 f7066a13 误夹带的 5 个他人暂存件(前向修正) (22568c33)
- 🚀 新功能/改进:默认允许跳钩(2026-11-23 机主改定)—— 非 mine 存量红自动跳并留痕;--forbid-skip-hooks 与 IHUI_PRE_PUSH_SKIP_DEFAULT=forbid 可回退 (f7066a13)
- 🐞 修复:Turnstile 人机验证框居中(外层 flex 居中壳;修用户反馈往左偏) (267b1dde)
- 🔧 工程/其他:聚焦环去 2px 外扩间隙 + 颜色写法单一化(不透明 #rrggbb / 透明 rgba),三端派生同源并立不变量测试 (c20d99da)
**2026-11-22**
- 🔧 工程/其他:追认仓库清理提交的受保护面变更 (3ca74ad0)
- 🔧 工程/其他:清理根目录杂物、乱码副本与失效截图并补忽略样例 (92ab7fd3)
- 🐞 修复:清主干 typecheck 存量红 —— 半径角色补档 / Teacher.isFollowed / 课程筛选轴走服务端 / VIP 权益投影收敛单源 (#252) (c3fa863e)
- 🚀 新功能/改进:接线数据键门 2h-datakeys 并登记 AGENTS 19 节数据驱动键族红线 (650746ad)
- 🔧 工程/其他:追认 c8929519 判据面声明文件改动 (09a13154)
- 🐞 修复:侧栏裸键根治批次一(数据键判据单一源+新增补键器物+基线) (00aff360)
- 🐞 修复:恢复 ui-react 共享样式导入, 登录页 welcome 图浅色下只剩描边 (bd2b8f3d)
- 🐞 修复:清主干 typecheck 存量红 —— 半径角色补档 / Teacher.isFollowed / 课程筛选轴走服务端 / VIP 权益投影收敛单源 (c8929519)
- 🔧 工程/其他:清理 web 两条零引用依赖并固化依赖审计口径 (#250) (44d1ebf1)
- 🔧 工程/其他:按终尖现读刷新漂移门基线(mpTierLiteral/tierRnForkN 两维按输入等同证明归因为存量) (90293c2e)
- 🔧 工程/其他:清理 web 两条零引用依赖(@ihui/auth、@tauri-apps/plugin-store)并固化管理口径 (666c32e4)
- 🔧 工程/其他:补全 Gitignore 凭据与重型产物族 + 关键规则活体自检 (#247) (c11051f8)
- 🔧 工程/其他:硬闸计划任务/自动推送/推送区间大文件 (12782592)
- 🐞 修复:安装器默认目录改为固定盘探测,不再写死盘符(无 D 盘机器静默安装不再落空卷失败) (1e1aefa8)
- 🐞 修复:env-pin.ps1 补齐 NODE_OPTIONS(仅在现值空且钩子文件在盘时补),使重启后自查不再报 changed (f0e458e7)
- 🐞 修复:安装器默认目录由 D:\智汇AI 改为 D:\software\智汇AI(应用不再散落盘根) (70effce8)
- 🔧 工程/其他:增加提交前终局字节闸 (c10ff717)
- 🔧 工程/其他:拆除计划任务自愈与剩余自动回补入口 (f564dd66)
- 🔧 工程/其他:根治自动回补与索引字节绕过 (126761ff)
- 🔧 工程/其他:把仓库重量预算接入 required check (57c04f0e)
- 🔧 工程/其他:禁止历史备份 tag 与收紧仓库重量预算 (1b3f52bc)
- 🐞 修复:新增 env-pin 进程环境变量纠偏（shell profile + 入口预加载），堵住旧 D 盘 env 在驻留父进程里代代相传 (5a576c36)
- 🐞 修复:发布脚本 SDK/JDK 候选序补 %LOCALAPPDATA% 位并纠正过时注释 (4362cf19)
- 🔧 工程/其他:接线字节与仓库重量守门,根治二次膨胀 (e0909151)
- 📚 文档:补安卓工具链落位约定并补登 Y-71 临时工作树门名 (27f0a4b1)
- 🚀 新功能/改进:补齐 app.config.js 引用的阿里妈妈方圆体字体资源,修复 prebuild 缺字体失败 (8e207893)
- 🔧 工程/其他:同步 knip entry 受管块(移除已删页面 index.config.ts) (543c8691)
- 🔧 工程/其他:仓库最终快照（仅保留当前代码，不保留历史） (4fa6b2cf)
- 🔧 工程/其他:同步 knip entry 受管块(移除已删页面 index.config.ts) (7a14c0c8)
- 🐞 修复:公开状态响应连 providerCode 一并归一,JSON 零内部 relay (ac55aca4)
**2026-11-19**
- 📚 Docs:同步最近更新自动块(本轮两枚安装脚本修复入库) (ad65572bea)
- 🔧 Chore/Other:追认 bd46446f9f 的判据库头注修正 (3aac3fb83d)
- 📚 Docs:同步最近更新自动块(本轮两枚安装脚本修复入库) (3ac94015b9)
**2026-11-18**
- 🐞 Fix:移除提权段,两份安装脚本回到实测零命中形态(火绒 NetLoader 根治收口) (bd46446f9f)
- 🐞 Fix:两份分发安装脚本统一为同一实现，彻底消除杀软触发面 (6374264c2e)
- 📚 Docs:align the trackedFiles block to the HEAD-face count the gate computes (6c7ee189ba)
- 🔧 Chore/Other:19 个 Windows 计划任务迁到登录常驻调度器(禁计划任务铁律) (1a48425576)
- 📚 Docs:Y-37/RP-2/Y-58/Y-72 追加 2026-11-18 SSH 生产机只读实测注记 (76ef533a4e)
- 🔧 Chore/Other:acknowledge the protected-face content that merge 31fb90364f6 brought in (c3cbe992f3)
- 🚀 Feature/Improvement:桌面端「窗口置顶」开关的图钉文案(五语言) (5c8c7eb1eb)
- 📚 Docs:align generated block to the HEAD face so the doc-numbers gate agrees (3b04349417)
- 📚 Docs:refresh generated blocks after R127 (74aa180317)
- 🐞 Fix:type the empty HELP_ONLY frozenset so the whole-library mypy gate passes (5d9ef5b3fc)
- 🐞 Fix:R127 type the entry list so mypy strict passes (b749a4a768)
- 🚀 Feature/Improvement:R127 duplicate-then-delete starter deck builder, 91.2% -> 91.8% (7ba58d22e3)
- 🐞 Fix:安装脚本不再假装有 binary 通道 + 用法改为实测可用入口 (1d8c59640a)
- 📚 Docs:refresh generated blocks to the current tree after R124-R126 re-land (9e1649f592)
- 🐞 Fix:模型选择器分组名不再暴露内部 provider code(workbuddy_relay) (89ab8a14f3)
- 🚀 Feature/Improvement:R124 and R125 re-landed a second time after another concurrent reset, 91.2% (f010be92cc)
- 🚀 Feature/Improvement:R126 source-level cheat detection in check_template_fidelity, 90.6% -> 91.2% (4dbfad506f)
- 🔧 Chore/Other:标注反代号池·模型目录自动同步功能(补可追溯历史) (94076b9284b)
- 🚀 Feature/Improvement:R124 the template-following plan gate, 89.3% -> 89.9% (946ceb4abe1)
- 📚 Docs:同步生成块数字(测试文件/跟踪文件) (b08c158634c)
- 🚀 Feature/Improvement:R123 the template creator request gate, 88.7% -> 89.3% (e98b15fed53)
- 🐞 Fix:WS 适配器不再把业务事件收成空通知条目 (8779f22f1a3)
- 🚀 Feature/Improvement:R122 the report-shape gate, 88.0% -> 88.7% (fb920bdfc24)
- 🚀 Feature/Improvement:R121 read the presentation finaliser, 86.8% -> 88.0% (1fba5e218a7)
- 📚 Docs:按当前树对齐生成块(推送前) (abbb8710f6f)
- 🔧 Chore/Other:声明档退场本器自写面孤儿键 210 枚 (9285b2b30ac)
- 🔧 Chore/Other:退役孤儿侧车键 1126 枚 + 修正镜像测试取样 (c2396ad2617)
- 🔧 Chore/Other:R120 execute the .mjs helper layer, 83.0% -> 86.8% (f7f95b215fe)
- 📚 Docs:生成块数字对齐当前树(testFiles 5889 / trackedFiles 22935)。因并发会话新增测试与跟踪文件,推送前 doc-numbers 门判红;本枚只改由 sync-readme-numbers.mjs 独家产出的两处数字行。 (2976204f59b)
- 🚀 Feature/Improvement:R119 documents 最后 8 个工具全跑通 —— 全域 36/36，并推翻"无一原地修改" (da59687a11b)
- 🐞 Fix:根护栏清单重封到 HEAD 面(git-guardian=3ae00414ebad)。根因:09:38Z 那次重封之后又有三枚 guardian 修复入库(活体体检挂 main() 链、dev api 体检 5 分钟节流、ref 位移守夜人接节拍)未同笔重封 ⇒ 部署环 root-guard fail-closed 拒绝构建切流;本枚仅重算清单期望哈希(与 root-guard 现算的 HEAD 面值逐字相等),规则正文一字未改。 (161d5910ccd)
- 🚀 Feature/Improvement:R118 真的把 documents 的 36 个工具跑起来 —— 四种调用约定，不是一种 (e8ae25b758b)
- 🐞 Fix:推送清单为空时按 origin/main..HEAD 只读派生改动范围 (8cc73cbdad3)
- 📚 Docs:刷新 README.en.md 生成块数字,与当前树对齐。因本轮新增 1 枚迁移文件 + 并发会话新增测试文件,生成块落后 1-2 枚计数 ⇒ 推送前 doc-numbers 门判红;本枚只改由 sync-readme-numbers.mjs 独家产出的数字块。 (5d9b09d9893)
- 📚 Docs:按当前树对齐生成块(推送前) (83014b73710)
- 🚀 Feature/Improvement:R117 把文风准则做成能跑的东西 —— 24 条单测全绿，真跑一次就现原形 (18e4b2aaac2)
- 📚 Docs:按当前树对齐生成块(并发漂移已消除) (3de0261370c)
- 🐞 Fix:数字门判据面冻结为本次推送的 local sha (bf58697bd9b)
- 🐞 Fix:补入库 BUG-29 索引补齐迁移 20261118000000_bug29_indexes.sql(38 条 CREATE INDEX IF NOT EXISTS)。根因:该迁移文件此前只在工作树、journal 里已有条目(idx 408)却无对应文件 ⇒ 生产 pull 到 438 条 journal 后 db:migrate 会读到这一条却找不到 SQL,部署在迁移步 fail-closed;本枚只补文件本体,SQL 内容一字未改。 (c573d417d0a)
- 🚀 Feature/Improvement:R116 风格表与引擎文档 —— 两份风格指南是同一个文件 (da54e8d0c43)
- 📚 Docs:生成块按树全量对齐(testFiles=5886, trackedFiles=22928) (cc742d547cf)
- 📚 Docs:生成块改由按树取数器物对齐(testFiles=5885, trackedFiles=22926) (2fc8e44fdb0)
- ♻️ Refactor:清偿 PROJECT_PLAN 重复登记存量(L1-L4 指针注记 + L5/L6 无注记真归并) (3f84fd6c094)
- 🚀 Feature/Improvement:R115 documents 的 33 篇自述 —— 三种"看起来有信息其实没有"的信号 (1e306ad9dfc)
- 🐞 Fix:R114 撤回两条错判 —— 尺子量错了方向 (dba8a5a5533)
- 📚 Docs:合并后按索引面刷新生成块数字 (a3ffcd13250)
- 📚 Docs:生成块随并发新增再对齐(测试文件 5880→5881,跟踪文件 22915→22919) (5db68571679)
- 🚀 Feature/Improvement:R113 覆盖率尺子 —— 把"百分百"变成可判定的数 (45fccada5ad)
- 🚀 Feature/Improvement:R112 documents —— 36 个工具、一种占位符、一个看不见的坑 (499c7e06fab)
- 🚀 Feature/Improvement:R111 旋转 —— 框会撒谎，说这个形状不需要那么多地方 (b9a0b3cfb6c)
- 📚 Docs:生成块按树取数对齐(测试文件 5830→5880,跟踪文件 22776→22915) (3b5813e84dc)
- 🔧 Chore/Other:补登 29 条孤儿迁移到 drizzle journal(通知投递幂等/唯一索引等)。根因:迁移文件存在但无 journal 条目 ⇒ drizzle-kit migrate 与「迁移先行闸」逐枚审计都看不见它,生产 notifications 表缺 idempotency_key/email_claimed_at/email_sent_at 三列致 GET /api/notifications 500(同实例 unread-count 只 count(*) 故 200)。已按同一口径(ADD COLUMN IF NOT EXISTS + CREATE UNIQUE INDEX IF NOT EXISTS)在生产库逐文件应用 23 枚并在 drizzle.__drizzle_migrations 写入 hash/journal-when 账本行,复测 GET /api/notifications 200;本枚只补登记,SQL 内容一字未改。 (290adc6b6c1)
- 🚀 Feature/Improvement:R110 修 —— 造一个真能抓住溢出的检测器 (0c99a50f703)
- 🐞 Fix:Y-88 DiagramPreviewModal 注入前 DOMPurify 消毒 svg,信任边界收到契约层内 + 恶意标记回归测试 (3bd469b41fe)
- 🐞 Fix:三枚 codex 契约模块 mypy 清零(行为不变) (b83680a4a9d)
- 🚀 Feature/Improvement:R109 那个负责抓溢出的工具，抓不到溢出 (3c09de07dc3)
- 🐞 Fix:Y-85 插件统计 days 加 clamp[1,365]+make_interval 参数化,消除 sql.raw interval 字面量拼接面 + 回归测试 (46f816aa90b)
- 🚀 Feature/Improvement:R108 渲染链 — 三个环境变量，一个 runtime python，然后终于看见了画面 (270af6e3671)
- 🚀 Feature/Improvement:R107 把字面值变成真工作簿 — R103 那个缺口被补上了 (d47243761bf)
- 🐞 Fix:恢复被并发推进覆盖的 Y-86 两个文件(statistics.ts / y86-agent-heat 测试) (1e3b2fcb8cf)
- 🚀 Feature/Improvement:README 数字对齐器物(按树取数),根治写入口与判据口径断裂 (d00b255d30d)
- 🐞 Fix:Y-86 agent-heat 默认日键改用 bizDayKey(Asia/Shanghai) 消除 UTC 错位 + 回归测试 (e1d6773e37c)
- 🐞 Fix:文档数字门从 push 腿整体摘除(观测空跑 ~200s 抵不上代价) (f1ff5fa5d63)
- 🐞 Fix:pre-push 文档数字门降为观测腿,不再阻断推送 (b71213859f9)
- 🚀 Feature/Improvement:R106 provider 的线协议 — 为什么本地模型池喂不进这个版本 (0066e1b95dd)
- 🐞 Fix:文档数字门 push 档改用推送范围判责,不再替别人的新增背锅 (ce3e97c4d40)
- 📚 Docs:数字表按 HEAD 面现算对齐(testFiles 5829 / trackedFiles 22774),表格形态不在写入口覆盖面内,本次按行精确改 (0ad9fcd7e73)
- 🐞 Fix:Y-95 RegistryClient apiUrl 加 transport 闸(仅 https 或回环 http),防非回环 http 明文传 Bearer (26dc199cc02)
- 📚 Docs:数字表按 HEAD 面现算对齐(testFiles 5828 / trackedFiles 22773),写入口只刷列表形态未覆盖表格形态 (e5f2a32351a)
- 🚀 Feature/Improvement:R105 问运行期的解析器 — hook 配置到底是什么形状 (5a3e4cbaafd)
- 📚 Docs:按 HEAD 面现算对齐(testFiles 5828 / trackedFiles 22773) (2564bd4a017)
- 🐞 Fix:Y-90/93/94/89 四处 async 回调补 reject 处理(复位loading/落error/记日志),消 unhandled rejection (050b7aafc3e)
- 🐞 Fix:恢复被重构丢掉的 tool_result_payload/outcome(mypy 红是真 bug) (5ffcd1b2913)
- 📚 Docs:按 HEAD 面现算对齐能力矩阵后的 apiRoutes 4859 / testFiles 5827 / trackedFiles 22772 (b50af59fda0)
- 🚀 Feature/Improvement:上游能力矩阵(qoder 7 / trae 10 / workbuddy 8,每条指到真实符号;唯一 unreproducible 是 Qoder 请求签名)+admin 只读端点;对照程序四类典型能力逐条给本仓落点 (965be02cdec)
- 📚 Docs:生成块数字对齐现算(testFiles 5826 / trackedFiles 22770) (236d917231b)
- 🔧 Chore/Other:撤回并发复用探针(实测回执恒 exit 1 ⇒ 探针从不命中) (c87cc86b8ba)
- 🔧 Chore/Other:Y-83..Y-96 的摘除注记批次号对齐到已推送的远端版本(两侧除批次号外逐字节相同,双版并存会永久阻断 git-sync-converge 的折叠裁定) (6def559e82c)
- 🐞 Fix:Y-87 GitHub Device Flow 授权页 window.open 补 noopener,noreferrer(reverse tabnabbing) (3d49c30942e)
- 🔧 Chore/Other:补齐 miniapp-taro 四语言的 user.menu.about(en 独有),i18n parity 七 scope 全部 0 差异 (dad0a443889)
- 📚 Docs:R104 四十八轮的索引与一份诚实的边界面 (403da8e22e3)
- 🐞 Fix:头条热榜 HotValue 是字符串而非 number(实测 "39019941"),原 typeof 判定恒 false 导致热度全丢;改走 parseHotValue 兼容 number/string/万亿单位 (0d3d09513e0)
- 📚 Docs:生成块按 HEAD 面现算对齐(apiRoutes 4858 / apiRouteFiles 716 / testFiles 5825 / trackedFiles 22769;本票新增 1 路由文件+3 测试文件+3 服务文件,共 +7) (d5fbe599977)
- 🚀 Feature/Improvement:R103 --target-application 不是默认值，是数据模型开关 (6d846218a11)
- 🚀 Feature/Improvement:公开签名协议层(HMAC-SHA256/AWS SigV4/OAuth1a/JWT-HS256 纯函数)+PAT 一键引导与生效判据+桥接恢复策略(缺件/端口/登录态/阈值分流);admin 两面已接线 (7b8f2decb1e)
- 🚀 Feature/Improvement:R102 源图豁免真的被打开了 (0703bcdeb8d)
- 🔧 Chore/Other:teardownTimeout 30s —— 出包门链上 forks worker 收尾超默认 10s 被判红,属资源预算不改判据 (7034dca0fc5)
- ⚡ Perf:等锁结束后回读并发绿回执(省掉重复的 100s 全量) (c1ad24b619e)
- 🐞 Fix:趋势判定在无热度值时改用排名相对变化(实测 16 源 5.3 万条 current_hot 全空,trendTag 原恒 stable);保留期 120→30 天且按日切片收敛(一次性 DELETE 会撞 30s statement_timeout) (19d5d78b86d)
- 📚 Docs:生成块按 HEAD 面现算对齐(apiRoutes 4856 / apiRouteFiles 715 / testFiles 5822 / trackedFiles 22762;上一枚 docs 用了回退值,以本枚为准) (9ed3f9e5096)
- 📚 Docs:生成块数字对齐现算(apiRoutes 4854 / apiRouteFiles 713 / testFiles 5818 / trackedFiles 22759) (cc43d43078b)
- 🚀 Feature/Improvement:Cosy 能力自述层(4条设备头映射+2固定档=verified / 请求签名 unreproducible 明示不伪造 / 客户端桥接 bridged)+admin 只读端点;导出 COSY_HEADERS 为单一真相源;README 四维同步(DN5) (fca275e4358)
- ⚡ Perf:回执环境指纹去掉 node_modules 布局尺寸(实测 156s 到 5.1s) (19269c67dde)
- 🚀 Feature/Improvement:R101 源图豁免与收据 — 两道门，一道都绕不过去 (c01c1bad3af)
- 🐞 Fix:F-667 token 聚合列去末端 ::int 消除 22003 溢出(relay stats / saas quota) (5059f28d6b4)
- 🚀 Feature/Improvement:R100 图表工作簿校验 — 触发器是 c:cat，不是 embedded workbook (90622a2df6e)
- ⚡ Perf:3b 批量取材上限 256MB 抬到 640MB(实测批内 126s→82.7s) (ce5f938946d)
- ⚡ Perf:3b 批量取材上限 256MB 抬到 640MB(批内实测 126s → 82.7s) (dc1cbab2220)
- 🚀 Feature/Improvement:R99 原生表格与图表 — 一个包里有两个 schema 命名空间 (c99321b9754)
- 🚀 Feature/Improvement:补接入套件一键生成(建Key+接入四行+直达链接)与本机凭证发现/端点取证助手(只读不采用);README 四维同步(DN5) (63c34b572da)
- 🐞 Fix:覆盖层是否变化改按内容判(sha 恒漂移导致无改动也白跑 OTA),overlayDiff 单一真相源 (a30d6ad38bb)
- 🐞 Fix:收尾 ssh 清理加硬超时(60s) —— 裸 ssh 挂死会持锁导致计划任务每小时全跳 (3f4c0643b0e)
- 🐞 Fix:门链输出 Tee 落盘(失败可回溯) + 清 env-probe 诊断残留 (41b8c3ed770)
- 🐞 Fix:退役清单补上 expires 存活期这一维 —— 到期即失去消音资格（清偿 RP-21） (aa372f52da5)
- 📚 Docs:生成块补齐 apiRoutes 4852->4854 / apiRouteFiles 712->713 / testFiles 5817->5818(本票新增 1 路由文件+1 测试文件,DN5 清单不变式) (80f94f41fc7)
- 🚀 Feature/Improvement:补权益活动领取判据层与 admin 预览面(对标 qoder2api 的签到+福利真实领取;端点未实证整批拒发起);README trackedFiles 22750->22753(DN5) (384cff16b03)
- 🔧 Chore/Other:页脚 DATABASES 移除 sqlite 项后,同步删除 5 语言 databases.sqlite 键(有意删除键,出口②留痕) (6bd6d6bbc4e)
- 🔧 Chore/Other:追认 eb8e7d98 一档(门结论缓存库 + 容器圆角门接入) (678794a12de)
- 🚀 Feature/Improvement:R98 内容层 findings — 退出码其实三态，warning 永不升级 (911e9de6d4c)
- 🐞 Fix:快照表加 120 天保留期滚动清理(此前只增不删,91 天已 233 万行);fix(web): 页脚云数据库移除 sqlite 项(本项目存储是 PostgreSQL,该项还误配 AWS 图标) (eddc235b844)
- 📚 Docs:生成块 4 个数字跟随当前 HEAD 面(apiRoutes 4852 / apiRouteFiles 712 / testFiles 5817 / trackedFiles 22750) (5ab7d0e0bcc)
- ⚡ Perf:门结论缓存库 + 容器圆角门接入(全量档 35s → 0s) (eb8e7d9851a)
- 🚀 Feature/Improvement:补客户端接入配置拼装层与 admin 端点(对标 qoder2api 的配置生成器);README 生成块 trackedFiles 22745->22748(DN5) (4b02e488541)
- 🚀 Feature/Improvement:R97 六道门行为契约 — 黑盒执行，两阶段判定实测到手 (2e5ecbc8048)
- 📚 Docs:R96 许可审计 — plugin.json 写 MIT，随包 LICENSE.txt 却是全权保留 (202cf92ee99)
- 📚 Docs:生成块 4 个数字跟随 HEAD 面(apiRoutes 4850 / apiRouteFiles 711 / testFiles 5816 / trackedFiles 22745) (537e3b01446)
- 🚀 Feature/Improvement:R95 技能引擎 20 工具 / 6 道质量门 / 两个交互契约 (dbbade8d5e8)
- 🔧 Chore/Other:追认 569e0f15.ecedec8a02 一档(typecheck 回执键收紧,判据强度不降) (4747e5b3501)
- 🔧 Chore/Other:追认 admin 冻结闸服务env缺失改判未判定 (b35ab22dc17)
- 🚀 Feature/Improvement:补稳定设备身份派生层与 admin 派生面(对标 qoder2api 的 derive_id);README 生成块 trackedFiles 22740->22743(DN5 清单不变式) (e4221f23dce)
- 🐞 Fix:趋势计算改库内聚合+批量写入(原实现把近30天约77万行快照全读入Node并逐 item 串行 upsert,是 api 跑满数小时后 /api/auth/me 卡 20s 的根因);feat(guardian): 体检器物退化时抓进程与PG现场 (21232934d0d)
- ⚡ Perf:回执键从整树收紧到 tsc 输入面(136s → 7.3s,18.7 倍) (569e0f150a3)
- 🚀 Feature/Improvement:R94 内置插件三层契约与 hook 配置契约（含四条否证） (9133cc9f9cf)
- 🐞 Fix:OTA 腿失败不再判整轮红 —— 回落整包(本站唯一真实交付通道),避免 origin/main 被他人推进后每小时红且零产出 (8cbcf685cab)
- 🐞 Fix:admin 冻结闸服务env缺失改判未判定,避免非生产机误报密码被改 (1f31f0e7792)
- 📚 Docs:生成块 trackedFiles 22739→22740(本轮新增 1 个跟踪文件) (887507fc264)
- 🚀 Feature/Improvement:等锁改为实时可观测(排队登记 + 每5s进度 + status 查询) (ecedec8a02e)
- 🔧 Chore/Other:按 HEAD 面重封根护栏清单(git-guardian=3ae00414ebad,同枚规则文件已在 b50012b24ad) (60100019fe6)
- 🐞 Fix:活体体检挂到实际常驻的 main() 链上(原仅挂 daemon 面,常驻轮从未跑到) (b50012b24ad)
- 🚀 Feature/Improvement:R93 运行期观测(7crate/12target模块树 + state_5 15表109列62迁移 threads43列 + Electron 17键signed-out) (98beff33214)
- 🔧 Chore/Other:新增 dev api 活体体检器物并按 5 分钟节流挂上常驻面(连续超阈才重启,自证本仓 dev api + 24h 配额双护栏) (78354733f6e)
- 🔧 Chore/Other:具名追认 3c7cca1a(guardian 追认提交自签 payload 与实际 blob 错位) (b14723208e4)
- 📚 Docs:登记一票——RETIRED_KEYS 带证据登记制缺 expires 存活期，与 §0.7/守门108 的到期要求有差距（核验 489bd483 时发现，本轮只登记不动判据） (83529a62cf4)
- 🐞 Fix:StreamTag 补可选 onClick/ariaLabel 并去掉原生 title(修 HEAD 面 2 处 TS2322) (70f342c6744)
- 🚀 Feature/Improvement:R92 A4结构性否证(长度1的run=0,单变体枚举不可独立认证)+R56-R92终章索引(33模块/13项终态/10条否证/五条硬读数) (f628359625f)
- 🐞 Fix:发版链三处硬化 —— 清 ANDROID_SDK_HOME 冲突 / 删陈旧 JS bundle 产物 / 私有仓分片腿按 exit3 降档(人工确认:行级复活是 throw 行移入 elseif 分支所致,整 blob 语义未丢) (f254a3bcd17)
- 🐞 Fix:补 _schema 返回类型注解,清偿 T1 mypy blocking 红 (1fe94a95e6b)
- 🔧 Chore/Other:T1 全量 typecheck 超时预算按 2026-11-18 实测校准(405s→600s) (af49318c19b)
- 🐞 Fix:自愈腿的 commit-tree 补单源提交身份，根治派生/服务上下文恒 Author identity unknown (5e40ea8176a)
- 🐞 Fix:冷启动静默刷新瞬时失败后排有界自愈,不再永久停在已登录无 token 的混合态 (0cbe966a090)
- 📚 Docs:登记一票——镜像测试 T-D3h 夹具隔离破了，跑它会派生真仓自愈并推进 main（本轮对照实验实测，ROOT 单源解析属高危面须独立做） (e1b81e8c3c1)
- 🐞 Fix:验签器兼容 Tauri 双层 .sig + feed 快照刷到 0.1.78 (5203c7df443)
- 🚀 Feature/Improvement:R91 待办收官(A6两条说明揭出schema外规则/A9 57默认值可执行/A3 205-209无变体表/A5前提不存在/Ghidra导入285s无增量) (6ea0efecfc6)
- 🚀 Feature/Improvement:模型判死清单下发到前端,号池与兜底清单同样标死必失败的行 (256fb1b9f27)
- 🚀 Feature/Improvement:R89 待办账收口(A2零残片/A7 987结构/A8 60空白族/A11a遥测面) + R90 A12运行期契约校验器 (527e6ac348d)
- 🐞 Fix:恢复 StreamTag 可点击定义,清偿 union merge 遗留的两处类型错误 (66acccabf20)
- 🔧 Chore/Other:追认 1cb265e5f 与刷新 302p 基线 (468d0933ddb)
- 📚 Docs:R56-R88 codex 逆向链终局报告(三路线闭合/天花板914/A1-A13账/2784例全绿) (88dd6577aca)
- 🐞 Fix:废弃键清单改为「带证据+日期」对象形态,登记本地有意关闭的 TURNSTILE_SECRET_KEY (489bd483a75)
- 🚀 Feature/Improvement:R87 枚举变体表3/4定位(R87多副本13) + R88 代码级字符串路线否证(中位2/正控1-316) (cfa2a191d67)
- 🐞 Fix:关闭 Turbopack 构建期持久缓存,消除 next build 的 SST/zstd 内存分配失败 (2b65b520269)
- 🚀 Feature/Improvement:R86 覆盖缺口分类账(named316/under372/empty500/over226/池路线天花板914) (92f71690819)
- 🚀 Feature/Improvement:R85 23 段 inline schema 二进制定位(3/23 且全为 output/12 个 input 段全空) (b52ff044fdf)
- 🐞 Fix:fetch 加 3 次退避重试 + 覆盖层纳入 api-client 源(主干 rn-tests 门红根因) (b4a2f8d91bc)
- 🔧 Chore/Other:并入两处主线所需修复(ahead 仅 queued 档 + 发布 scp 255 重试) (963695c34ec)
- 🚀 Feature/Improvement:R84 hook 定义对象二进制坐实(7 中 6 认证/3 共享一址/PostToolUse 未定位) (c8b910b01b3)
- 🚀 Feature/Improvement:R83 滑动窗口认领16结构(跨源认证1枚/薄证据2枚/覆盖321/长run切分收益0) (6c608e59084)
**2026-11-17**
- 🐞 Fix:修复 relay 语法阻断 + nav-data 重复声明 + 补登两条孤儿迁移 (64fe054900)
- 🐞 Fix:nav-data 删除末尾重复的 ADMIN_HUB_ITEMS/DEVELOPER_HUB_ITEMS/HR_HUB_ITEMS 定义(Turbopack 'defined multiple times'+ADDR,web 构建 collect page data 失败) (020fe2ef9e)
- 🔧 Chore/Other:同批重封根护栏清单(git-guardian hashTarget 跟随 f1f0640929) (6dc26aae25)
- 🐞 Fix:漂移对齐每轮采样默认 8→40,让旧代副本积压一轮消化 (f1f0640929)
- 🐞 Fix:修复 relay 语法阻断 + nav-data 重复声明 + 补登两条孤儿迁移 (579700cb77)
- 🚀 Feature/Improvement:/v1/models 峰谷价窗口宣告 active_now(qoder2api off_peak_active_now 对齐,判据复用 matchPeakRule) (74e1bc39f6)
- 🐞 Fix:重生成 tool_name_sets.json 使生成物与 TS 真相源同步(消 307 门存量红) (73376f8096)
- 📚 Docs:README 生成块数字刷新(apiRoutes 4840 / apiRouteFiles 706 / testFiles 5725 / trackedFiles 22548) (832401f3b3)
- 🐞 Fix:hook-failures 删除重复的 readHookFailureEvent/HookFailureEventRecord(HEAD 面两份定义致 TS2323/TS2393,@ihui/shared dist 构建 exit 2,部署环连续 build-fail) (e8e963c5a5)
- 🚀 Feature/Improvement:主机诊断只读面 + /v1/models 峰谷价宣告(qoder2api 实现面继续对标) (bb8eca6f56)
- 📚 Docs:数字生成块按 HEAD 面现算刷新(testFiles 5721->5723 / trackedFiles 22539->22543) (de92a4bb19)
- 🐞 Fix:rn-tokens 去重 stroke 块——HEAD 面每段重复一份致 TS2300/TS1117,design-tokens dist 构建 exit 2,部署环连续 build-fail 无法切流;盘上副本=祖先 20c79aa81 的去重态(有意回退,LAND_ALLOW_STALE 留痕) (11b2557cf2)
- 🚀 Feature/Improvement:/v1/models 规格宣告 + 根路径探活别名族(qoder2api 接口面对标) (f3a7171eaa)
- 🐞 Fix:锁落点收成单一真相源并补齐新建仓父目录 (3ddda0ea96)
- 📚 Docs:数字生成块随本票新增 2 文件刷新(testFiles 5721 / trackedFiles 22539) (e1aa678cbc)
- 🐞 Fix:README 增量游标 .doc-autoupdate/last-sha 进 ff 让位封闭清单 (bce9ed62b2)
- 🚀 Feature/Improvement:qoder2api 能力对标超越——模型路由区域判据(双区显式选区 + 独占表平台兜底) (76bb984966)
- 📚 Docs:刷新 README 生成块数字对齐当前 HEAD 面现算(trackedFiles/testFiles/dbTables 等) (069b7a5a5e)
- 📚 Docs:安装器 synopsis 同步「旧版已停用」,只重建主入口 (c694220b65)
- 🐞 Fix:安装器只建主入口,桌面不再产出旧「WorkBuddy 一键切号」 (7b890457e2)
- 🐞 Fix:隔离坏凭据解密失败避免拖垮整条保活腿 (4bf241d567)
- 🐞 Fix:锁落点与gitdir解耦根治多会话误杀 (bf3a628436)
- 📚 Docs:README 主生成块剩余三数按 HEAD 面现算对齐（dbTables 651→652 / dbSchemaFiles 252→253 / apiRoutes 4832→4839，均本票新增表/路由所致） (07ff6714b3)
- 📚 Docs:README 生成块对齐 HEAD 面现算（本票 16 文件落地致 apiRouteFiles 703→704 / testFiles 5705→5707 / trackedFiles 22485→22495） (b44b3c26be)
- 🚀 Feature/Improvement:qoder2api 能力对标超越——号池自助授权会话全链路落地 (3c54d74cbf)
- 🔧 Chore/Other:docs plan: PROJECT_PLAN 登记 RP-81 发版通知 IM webhook 待办 (1bf9845dc2)
- 🐞 Fix:真实复核后续期16条到期降噪策略恢复族级防抖 (3b2d871c81)
- 🔧 Chore/Other:feat desktop: IM 通知支持企业应用凭据换 token 兜底 (aa84d31e4b)
- 🔧 Chore/Other:折叠头行 hover 真浏览器回归闸——底色不变只换低对比描边(量计算样式非读类名) (d6ea6f189b)
- 🐞 Fix:按HEAD面重封根护栏清单解除部署fail-closed (0d88e87c83)
- 📚 Docs:登记定时任务协议全链路实证与号池探底结论(纯注释零行为变更) (8e02564809)
- 🚀 Feature/Improvement:收编 pivot-rust-loop R25-R54 codex 逆向对齐成果(42 文件) (86e2371993)
- 🔧 Chore/Other:fix desktop: 修正发版通知公告端点与群发请求体 (d1d508ff3e)
- 📚 Docs:nail raccoon/loomy refresh impossibility with asar evidence (a9cffcfb43)
- 📚 Docs:同步README生成块数字对齐合并后HEAD面现算 (70142902c8)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (c4f2e778f4)
- 🔧 Chore/Other:feat desktop: 桌面端发版自动推送更新通知 (5cfe15f103)
- ⚡ Perf:T1回执键改HEAD树面根治push重跑 (3a3743707d)
- 🐞 Fix:号池容量与保活哨兵排除商店号设计性摘除 (781b60fe5b)
- 📚 Docs:同步 README 生成块数字对齐 HEAD 面现算 (522d0e7cf5)
- 🔧 Chore/Other:烘焙 0.1.78 更新源使自动更新生效 (526e952464)
- 🐞 Fix:rls-context连接池无界等待根治——有界reserve与探针豁免 (ab6020bf00)
- 🔧 Chore/Other:追认 f5e903a(并发会话守卫批量同步)的判据面改动 (9477d4c7ef)
- 🐞 Fix:生产邮箱告警风暴根治——provider健康误判与PG抓取超时 (e282199964)
- 🐞 Fix:decrypt ZCode v2 credentials before pool sync (f5e903a5dc)
- 📚 Docs:同步 PG 版本基线并注明已清理旧版备份 (cad620e418)
- 🐞 Fix:根治同名资产撞名导致的发版判红 (8dc030543d)
- 🔧 Chore/Other:追认 94ab78d(scratch 夹具幽灵注册根治)的判据面改动 (4a3af51cee)
- 🐞 Fix:从代码层彻底根治幽灵注册堆积——删 scratch 夹具必先摘 worktree 注册 + 创建端信号兜底 (94ab78da0e)
- 🔧 Chore/Other:追认 6 枚本地待推提交的判据面改动(逐枚具名 + 独立追认钥签发) (ca272a1c66)
- 🐞 Fix:固定 Rust 1.99 根治 Linux 编译失败 (dab7ed0c7a)
- 🐞 Fix:根治 scratch 临时检出堆积——回收器落点闸纳入 scratch 家族 (1dd8ae6a0c)
- 🐞 Fix:豆包网页加号收尾——跨语言锚点消除 dead_code 警告 + 入池载荷单测 + 修号池 checkin mock 回归 (21195e2631)
- 🔧 Chore/Other:Linux 构建失败时重跑并回传真实错误 (eb54839e62)
- 🐞 Fix:Verify 期望表去掉 msi(tauri.conf 从未声明该 target) (f89aa45381)
- 🔧 Chore/Other:撤销守门 44 白名单里的两枚一次性探针登记 (d46aa9d385)
- 🔧 Chore/Other:补 createBlacklist 假黑名单 mock 修复13项401腐化 (94f195b1a2)
- 🔧 Chore/Other:一次性验证脚本归入既有调试产物族 (423a86e96d)
- 🐞 Fix:头行分组正文与域入口搜索框的左内边距改取档内值(守门 302p) (f67bc1c028)
- 🐞 Fix:libfuse2 兼容 Ubuntu 24.04 改名(libfuse2t64) (72f5057d55)
- 🐞 Fix:signature-gate 分区归因,不再把下载故障误报成未签名 (661014a73f)
- 🐞 Fix:Linux 补齐 tauri v2 官方依赖 + 恢复三目标打包 (95e740f868)
- 🐞 Fix:去掉 tauri-action 容错 + Verify 按平台逐目标断言(机主拍板根治) (a4b90246a2)
- 🐞 Fix:补齐 22 个文件的溯源水印欠账(推送门 47p 清偿) (28ebf191fb)
- 🐞 Fix:削 HEAD service.ts 函数体里重复的 importAccounts 签名(2c00a 旁路拼接 bug) (91ebd2577b)
- 🐞 Fix:Linux 先只打 deb,探明零产物的真实瓶颈 (37b093c535)
- 🔧 Chore/Other:钉死网页登录加号 JS 侧判据(配套 2c00a 已落 web-login.mjs) (8e2a304e2f)
- 📚 Docs:更正 check-service-inventory 派发面描述(守护巡检早已接线) (303e51f52e)
- 🐞 Fix:Linux 补齐 rpm/file/libfuse2 打包依赖 (aee67209e4)
- 🐞 Fix:补回「豆包网页加号」旁路落地时合成器吞掉的 lib.rs 两行 (0caf6943b9)
- 🔧 Chore/Other:服务快照回归本机实测(2→28 枚/nssm 在位/repoRoot D:) (ebc1d52236)
- 🚀 Feature/Improvement:号池「豆包网页加号」——桌面内嵌浏览器登录,手机号页内只填一次 (3502f975f9)
- 🚀 Feature/Improvement:任务全链路打通 + 号池命名「手机号优先」同步侧 (bc65c0ecf9)
- 🐞 Fix:Windows 的 beforeBuildCommand 依赖改用 pnpm 安装 (fcb7c60494)
- 🚀 Feature/Improvement:豆包加号手机号自动获取——上游直取+掩码唯一归位+签到副本升级 (2c00a0449e)
- 🐞 Fix:桌面端未签名发版可在 push-tag 自动生效 + 修 beforeBuildCommand 平台依赖 (a8e9dc1169)
- 🐞 Fix:run-as-user.ps1 补 -KillPids 跨会话终止腿，修一键切号回滚 (e2e5e109c2)
- 📚 Docs:刷新 README trackedFiles/testFiles 数字块(合并带入新文件后对账) (165836082f)
- 📚 Docs:同步勾结清 43D/DB-35(对侧实修落地,本侧同步消除收敛冲突根因) (5b63c7710d)
- 🐞 Fix:折叠头行统一单层 code 实色底,悬停改低对比描边 (a959f984d7)
**2026-11-16**
- 🚀 Feature/Improvement:desktop 未签名发版开关(allow_unsigned) + 修 npm 构建 tauri 子命令 (31bd368f8e)
- 📚 Docs:DB-35 方案② 定案并实修落地(勾结清 PROJECT_PLAN 行) (e792af6c65)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (96dfd17245)
- 🐞 Fix:DB-35 方案② phone/email 加密存储+盲索引 (31f633d764)
- 📚 Docs:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (750f58a617)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (74d2185616)
- 📚 Docs:刷新 README trackedFiles 数字块 22411→22413(发版新增2个桌面端权限toml) (984a5a3970)
- 🔧 Chore/Other:全量同步工作区(并发会话遗留改动 + 入库前验证修复) (7509f488a5)
- 🐞 Fix:DB-35 方案② phone/email 加密存储+盲索引 (47f886aa41)
- 🐞 Fix:修复 ja/ko 71 个标题词条被错误替换的文案 (7c7763c342)
- 🚀 Feature/Improvement:任务标题实时更新闭环 + 财务页就地发起 (2b72f544bd)
- 🐞 Fix:补齐 ChatMode 手动入口移除的消费端(修复 HEAD 类型不一致) (072f6c9731)
- 🐞 Fix:补 nav 命名空间 6 个缺失词条(域页/管理导航会显示原始 key) (9e00001c60)
- 📚 Docs:沉淀 2026-11-16 部署两坑 —— ai-service venv 缺失 + /api/* 池累积 (7f4796b153)
- 📚 Docs:刷新 README 生成数字块(trackedFiles 22410=>22411) (d551b2d73e)
- 🐞 Fix:补 nav.financeGroup 五语言词条(侧栏财务分组词条缺失) (793418a436)
- 🔧 Chore/Other:floating-layer-spec 补齐溯源水印横幅 (417f568196)
- 🐞 Fix:域收敛后的选中态/收藏面板/域归属补齐(深度审计二批) (acc084a850)
- 🐞 Fix:补 floating-layer-spec —— 修 web 生产构建 module-not-found (bbbc1db941)
- 🐞 Fix:侧栏收藏/高亮/命令入口收口;补图片生成命令 (a2719fbefb)
- 🐞 Fix:管理入口去掉多余折叠层级,改为直达 /domains/admin (7e6e443bf0)
- 🐞 Fix:/metrics 与 /business-metrics 补免租户 —— Prometheus 抓取面收口 (cfa48e273c)
- 🚀 Feature/Improvement:管理域单入口/侧栏折叠收口;打通孤儿页入口 (f2c8e15cb1)
- 🐞 Fix:收口工作区本地/云端链路（浏览器句柄持久化 + 同名目录隔离 + diff 本地落盘） (f91409eb33)
- 🔧 Chore/Other:修 question-sheet 测试 harness 的 exhaustive-deps warning (ee18c27471)
- 🐞 Fix:收口工作区本地/云端链路（浏览器句柄持久化 + 同名目录隔离 + diff 本地落盘） (7d27e3843d)
- 🔧 Chore/Other:追认两枚推送区间枚触及受保护面的合法改动 (4455e5a29c)
- 🐞 Fix:补回被旧底稿同步误删的三条实现,并把 F-647 拧进判死闸门版 (d77b7788b2)
- 🐞 Fix:流式输出跨端全量修复——JSON代码块/工具调用/思考块/平滑delta + prompt cache计费透传 (d0e1399843)
- 📚 Docs:生成块 dbTables 650→651 对齐现算 (5eb6c610ce)
- 🐞 Fix:恢复被全量同步误退的号池判死闸门实现 (d669b47ab1)
- 🐞 Fix:恢复被全量同步误退的号池判死闸门 + 补 hr_employee_link_request 表定义 (229b261731)
- 🐞 Fix:四个 Dockerfile 补上 COPY scripts/install-git-hooks.mjs (c5d70ae7fe)
- 🐞 Fix:跨端判据补账 + 号池裸残票准入 + 三域入口页 + 备份 tag 隔离 (04596527a7)
- 🐞 Fix:摘除 commission-queries 里重复的 toSafeAmount 旧副本 (b1c23a9cc2)
- 📚 Docs:刷新 README 生成数字块(trackedFiles 22400⇒22406,唯一写手 sync-readme-numbers) (327785f5c6)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (20c79aa819)
- 🚀 Feature/Improvement:签到腿 7x24 最小常驻例外 + 本机跨池重复清零 + 唯一索引迁移补账 (17fe7f6af4)
- 🐞 Fix:门302p unmapped 清偿——逐屏登记 7 条 web 路由三态判定 (9ee70ea00c)
- 🐞 Fix:补回被批量同步提交删掉的类型声明，修 origin/main 编译必挂 (19339e8579)
- 🔧 Chore/Other:门302p基线合规刷新——unmapped 4→7 / fidelityHosted 247→248 重置为终尖现读值 (0223e83cf1)
- 🐞 Fix:remote-branch-triage 补 ssh.github.com:443 带端口 URL 解析(本机实测 rc=2 型),slugFromUrl 纯函数化+四形态镜像测试钉形 (17692f757b)
- 📚 Docs:登记缺陷普查任务批次 DB-35 + API F-84…F-726（P1/P2/P3），证据指针 docs/tickets/2026-11/findings-{db,api}.md (3f30a607c1)
- 🐞 Fix:AI对话流式输出前后端跨端Bug全量修复 + 流式渲染优化 + G段对标取证 (fea4155e74)
- 📚 Docs:缺陷深扫扩至 Y-83~Y-96,新增第五批 Y-92~Y-96(5 P2) (4d134e4ab5)
- 🔧 Chore/Other:按 HEAD 面重生成四端 ui-routes 与离线语言包产物 (71084ed4b1)
- 📚 Docs:刷新 README 生成数字块(trackedFiles 22410=>22411) (d551b2d73ed)
- 🔧 Chore/Other:floating-layer-spec 补齐溯源水印横幅 (417f5681968)
- 🐞 Fix:补 floating-layer-spec —— 修 web 生产构建 module-not-found (bbbc1db941c)
- 🐞 Fix:/metrics 与 /business-metrics 补免租户 —— Prometheus 抓取面收口 (cfa48e273cc)
- 🐞 Fix:收口工作区本地/云端链路（浏览器句柄持久化 + 同名目录隔离 + diff 本地落盘） (f91409eb339)
- 🔧 Chore/Other:修 question-sheet 测试 harness 的 exhaustive-deps warning (ee18c274719)
- 🔧 Chore/Other:追认两枚推送区间枚触及受保护面的合法改动 (4455e5a29c8)
- 🐞 Fix:补回被旧底稿同步误删的三条实现,并把 F-647 拧进判死闸门版 (d77b7788b28)
- 🐞 Fix:流式输出跨端全量修复——JSON代码块/工具调用/思考块/平滑delta + prompt cache计费透传 (d0e13998433)
- 📚 Docs:生成块 dbTables 650→651 对齐现算 (5eb6c610ced)
- 🐞 Fix:恢复被全量同步误退的号池判死闸门实现 (d669b47ab1d)
- 🐞 Fix:恢复被全量同步误退的号池判死闸门 + 补 hr_employee_link_request 表定义 (229b2617316)
- 🐞 Fix:四个 Dockerfile 补上 COPY scripts/install-git-hooks.mjs (c5d70ae7fec)
- 🐞 Fix:跨端判据补账 + 号池裸残票准入 + 三域入口页 + 备份 tag 隔离 (04596527a7e)
- 🐞 Fix:摘除 commission-queries 里重复的 toSafeAmount 旧副本 (b1c23a9cc2b)
- 📚 Docs:刷新 README 生成数字块(trackedFiles 22400⇒22406,唯一写手 sync-readme-numbers) (327785f5c61)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (20c79aa8190)
- 🚀 Feature/Improvement:签到腿 7x24 最小常驻例外 + 本机跨池重复清零 + 唯一索引迁移补账 (17fe7f6af46)
- 🐞 Fix:门302p unmapped 清偿——逐屏登记 7 条 web 路由三态判定 (9ee70ea00c1)
- 🐞 Fix:补回被批量同步提交删掉的类型声明，修 origin/main 编译必挂 (19339e85795)
- 🔧 Chore/Other:门302p基线合规刷新——unmapped 4→7 / fidelityHosted 247→248 重置为终尖现读值 (0223e83cf19)
- 🐞 Fix:remote-branch-triage 补 ssh.github.com:443 带端口 URL 解析(本机实测 rc=2 型),slugFromUrl 纯函数化+四形态镜像测试钉形 (17692f757b7)
- 📚 Docs:登记缺陷普查任务批次 DB-35 + API F-84…F-726（P1/P2/P3），证据指针 docs/tickets/2026-11/findings-{db,api}.md (3f30a607c17)
- 📚 Docs:刷新生成块数字对齐 HEAD 面现算 (testFiles 5632→5672 / trackedFiles 22289→22393) (35e69d40642)
- 🐞 Fix:AI对话流式输出前后端跨端Bug全量修复 + 流式渲染优化 + G段对标取证 (fea4155e749)
- 🚀 Feature/Improvement:CUA 桌面环境快照(系统性能/进程表/浏览器状态)纯逻辑层 (072937f6c11)
- 🔧 Chore/Other:子功能模块页美化落地(CategoryShell 重做 × workspace-tokens 共享令牌)—— 他席 reset 覆盖后按本席上下文重建 (56772bcf61e)
- 🚀 Feature/Improvement:visibility 补 H5 意图细分(导航不需可见 vs 展示才可见) (b6d2d5207b2)
- 🚀 Feature/Improvement:CUA 浏览器可见性能力 + CUA 能力面自描述目录 (0a04ab578ad)
- 🐞 Fix:check-miniapp-generated restore 改用 atomicWriteFileSync,治 Windows 文件锁 EBUSY/UNKNOWN 致钩子崩溃 (c366f33072e)
- 🔧 Chore/Other:摘除回潮的 RP-74/Y-26/Y-27/S-26 —— 四条已由 dbd1df5e44 正式结清(实修 ca4b71b97a/2a769677b5/git-sync-converge 均在HEAD,workflow-card 源码零引用),后被并发回捞件误带回账面;代码+提交史为硬证据 (c96dea18214)
- 🚀 Feature/Improvement:设备信任根(TPM 硬件密钥)纯逻辑层模块 (f768b5d11c2)
- 📚 Docs:ai-side-panel 注释同步去描边口径 — 仅投影,无描边 (d41289f1753)
- 🔧 Chore/Other:摘除回潮的 DB-35 工单行 —— 凭据加密切片(002ade40cc)+PII加密切片+17例回归锁(2d3c28cc82)均已在HEAD,224c97e121 已正式结清过一次,后被并发回捞件误带回账面;代码+提交史为硬证据 (b898e4d0186)
- 🔧 Chore/Other:批量摘除回潮的 78 行缺陷普查工单(F-157…F-726,不含 F-298/301/303 已在上一轮单摘) —— 每条实修代码均已在 HEAD(各批次 fix(api) 提交 + F-371 order-entitlement-revoke.ts + F-536/540/574/662 实修 db21c929c66+回归锁 5120189d797),先前已由对应 chore(plan): 结清批次 正式结清,后被并发回捞件误带回账面;代码+提交史为硬证据 (c990fb22d70)
- 🚀 Feature/Improvement:CDP 事件游标分页 + origin 限定 + 命令白名单纯逻辑模块 (318f4aeb4d1)
- 🚀 Feature/Improvement:WFP 隔离拓扑纯逻辑层模块(含 R11 实测更正) (1acad723fd9)
- 🚀 Feature/Improvement:服务生命周期编排三件套纯逻辑模块 (566506c8c91)
- 🚀 Feature/Improvement:多类型分级凭据脱敏纯函数模块 (0f0156934e6)
- 🚀 Feature/Improvement:workspace 变更解析纯函数模块 (bb8c94d8031)
- 🚀 Feature/Improvement:保活复活通知腿——号退出喊人集合必有一封 info (38d24cb6bd3)
- 🔧 Chore/Other:摘除回潮的缺陷普查 8 行(F-84/150/193/194/204/222/232/278) —— 代码均在 HEAD(批次53=84e5c20d6e、批次54=0dafbf2e7a、F-150 回归锁 a5e16d9833),dee8319e 已正式结清过一次,后被并发回捞件误带回账面 (bfa4c76f52a)
- 🔧 Chore/Other:摘除回潮的 F-214 工单行 —— 代码形状闸+回归锁已在 HEAD(dee8319e 已正式结清过一次,后被并发回捞件误带回账面) (a01814b1cc3)
- 🐞 Fix:壳侧恢复 barrel import(门 128 承载体可判) + 具名追认 2 枚存量红 (f7ec45f19e9)
- 🐞 Fix:iOS 下载底稿自足 + 五语安装指南同步, 修复侧栏 iOS App 置灰 (c6d5e274a01)
- 📚 Docs:缺陷深扫扩至 Y-83~Y-96,新增第五批 Y-92~Y-96(5 P2) (4d134e4ab53)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (c32fcb911c7)
- 🔧 Chore/Other:收拢并发会话工作树改动(i18n 派生产物 + 前端页面 + PROJECT_PLAN 维护) (bda545a56e0)
- 🔧 Chore/Other:刷新 README 生成块数字(门 DN2 现算对账) (aa42203e31c)
- 🚀 Feature/Improvement:browserAuth 提交诊断完整遥测 — 复现 Codex submission_diagnostics (52fd2615a6f)
- 📚 Docs:登记 README 补切号功能句(RP族自动取号;等 README.md 他席在飞解占,出处枚 f876894a30053c26815621cbffab830846c2c917) (349cbaf0148)
- 🚀 Feature/Improvement:浏览器确认卫生(怎么问/何时问/问几次) — 复现 Codex A.4 (f5f6d50b3e9)
- 🔧 Chore/Other:按 HEAD 面重生成四端 ui-routes 与离线语言包产物 (71084ed4b10)
- 🚀 Feature/Improvement:新增 api 看门狗,自动重启半死进程 (6c174f96f6e)
- 🔧 Chore/Other:收拢并发会话工作区改动（README 自动更新块 + 三语同步） (384c9d790b2)
- 🔧 Chore/Other:精准重放本地独有成果(4 文件)+同步 README 生成块 (eeb2da02236)
- 🚀 Feature/Improvement:浏览器三级交互 API 优先级仲裁(复现 Codex 三级交互原语) (f3216c036cd)
- 🐞 Fix:跨会话强杀腿 + 验收窗口 + Windows 中文乱码 (79efa223c85)
- 🐞 Fix:排版令牌对齐 —— 定价管控台 heading/label 字号档 + ProfileScreen avatarText 走 rnType.displayXl (5a4f007eda7)
**2026-11-15**
- 🐞 Fix:恢复被 69ce958a9b2 误删的不可逆判死码清单;旁路删除硬门射程补入 config/ (4737158ee9)
- 🔧 Chore/Other:fix desktop: 内置浏览器一窗多标签,修 WebView2 profile 冲突致标签全空 (cf373610a1)
- 🐞 Fix:createXhrTransport 预取消令牌 TDZ，对齐 multipart-download 收口 (d831a31dda)
- ⚡ Perf:流式输出渲染优化 —— stable 引用稳定化 + reasoning 前缀节 memo 化 (c7c68b091c)
- 🔧 Chore/Other:清偿 Y-81 server-currency 汇率双形态判据 (7659deacbd)
- 🐞 Fix:商店登录态三处丢失路径收口 —— 只补缺不覆盖, 会话票转持久, 关窗先续后关 (033d69ba6e)
- 🚀 Feature/Improvement:浏览器文件/下载交付卫生(复现 Codex cloud-shared-files) (936660ec98e)
- 🚀 Feature/Improvement:浏览器登录凭据 handoff 协议(复现 Codex browserAuth,凭据零回传) (ebe217ca684)
- 🚀 Feature/Improvement:浏览器 Tab 生命周期与所有权协议(复现 Codex tab lifecycle) (4b003bf987e)
- 🔧 Chore/Other:收拢本地工作区改动(全量提交 9 项)+撤回 4 条失效有意删除登记 (32c35c4c2de)
- 🔧 Chore/Other:刷新 README 生成块数字(推送前文档数字对账门要求) (d12472a8288)
- 🚀 Feature/Improvement:改状态动作截图内嵌交付闸(复现 Codex proof-of-work) (510db7e15d6)
- 🚀 Feature/Improvement:浏览器改动可回滚审计账(复现 Codex management.getAuditTrail()) (f5d07dfff07)
- 🐞 Fix:恢复被 69ce958a9b2 误删的不可逆判死码清单;旁路删除硬门射程补入 config/ (4737158ee96)
- 📚 Docs:刷新 README「最近更新」生成块 + 补门 320 R4 点名缺口 + last-sha 指针 (d30402dbc2b)
- 🚀 Feature/Improvement:浏览器反爬/挑战拦截结构化上报(复现 Codex botDetection) (02f0bf86479)
- 🔧 Chore/Other:补 4 个文件的溯源水印(push 门 47p 点名缺口,水印行由门自注入) (085e3732c1c)
- 📚 Docs:同步 README 三语「最近更新」块（补 11-15 文档刷新条目） (f4ce41abc5e)
- 🚀 Feature/Improvement:门324 import完整性 + 视频详情薄壳化 + toast token 源恢复 (3b353f87aed)
- 🚀 Feature/Improvement:浏览器能力自描述注册表(复现 Codex capabilities.list()) (b65cc53d91a)
- 📚 Docs:刷新 README 生成块数字 + 裁剪「最近更新」块到最近一条 (b087f51dcd6)
- 🚀 Feature/Improvement:浏览器交互参数边界 + 对话框一等 API(复现 Codex CUA) (b95b458849b)
- 🚀 Feature/Improvement:ElementInfo 统一元素定位快照(复现 Codex CUA ElementInfo) (96e37c8aa89)
- 🔧 Chore/Other:补 push scope 内 7 文件溯源水印 + post-commit 自动更新登记 (f1297755397)
- 🚀 Feature/Improvement:浏览器动作确认分级(复现 Codex Agent Confirmations Policy) (a3ead0dfd15)
- 🚀 Feature/Improvement:引擎模式本地/云端切换 —— agent流+工具链+浏览器CSP接线 (c91925d3985)
- 🚀 Feature/Improvement:号池管理页一键安装桌面切号快捷方式(前后端) (f876894a300)
- 🐞 Fix:补齐 T1 typecheck 门反复失败的 4 处缺失导出 + 消合面冲突 (23018cf5964)
- 🐞 Fix:侧栏分类收口(热门/管理可折叠,管理默认折叠)与 AI 浮窗取消描边 —— 侧栏对外仅保留热门/管理标题:热门主题红且默认展开、管理默认折叠(偏好仍由 localStorage 记忆),展开内容右缩进 8px,非折叠分组不再渲染标题,折叠可访问性测试夹具由 aiGroupLabel 换为 hotGroupLabel;浮窗 .ai-float-glow 移除 1px border,仅保留 --shadow-elevation-xl 投影。 (ffa37ce45b4)
- 🚀 Feature/Improvement:egress 沙箱补 BLOCKED 离线短路(R11 复现 Codex SandboxNetworkMode) (4841b764f1b)
- 🚀 Feature/Improvement:代码执行沙箱补 offline 网络禁令(准入层先拒) (899e6d84f83)
- 🔧 Chore/Other:按终尖现读全维刷新 302p 漂移基线,9 维变化逐维举证非本批引入 (38fc5989697)
- 🔧 Chore/Other:登记 pkg-hr/hr-attendance/index 为 intentional copy(pure-copy,共享屏 packages/app HrAttendanceScreen) (50ae2ba54f9)
- 🐞 Fix:退款主动/回调路径补 F-09 并发抢占闸门 (6b1a4b539b4)
- 🐞 Fix:恢复被 69ce958a9b2 全量同步误删的 25 个文件 (314bd4d5fe5)
- 🔧 Chore/Other:Merge origin/main: 行尾归一化+小程序RN前端修复落库 (bda89c77c08)
- 🚀 Feature/Improvement:逆向能力目录 34→37 条 + 复现沙箱失败归因/插件 vm 沙箱两模块 (ee4564963a9)
- 🐞 Fix:一键切号快捷方式图标改用项目桌面端 icon.ico (7a1161f1213)
- 🔧 Chore/Other:fix desktop: 内置浏览器一窗多标签,修 WebView2 profile 冲突致标签全空 (cf373610a13)
- 🐞 Fix:createXhrTransport 预取消令牌 TDZ，对齐 multipart-download 收口 (d831a31ddac)
- ⚡ Perf:流式输出渲染优化 —— stable 引用稳定化 + reasoning 前缀节 memo 化 (c7c68b091c6)
- 🔧 Chore/Other:收编停留≥3分钟的未提交改动 (510e4291b5b)
- 🐞 Fix:输入框清空按钮加卡片底色、字数统计贴住第三行末尾 (328b8dec13d)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (849cb17cc1e)
- 🔧 Chore/Other:清偿 Y-81 server-currency 汇率双形态判据 (7659deacbd3)
- 🐞 Fix:收敛前序治理批次(i18n 文案拼接/设计令牌/交互与解包加固) (1632762bf49)
- 🐞 Fix:API 层全量路径段补 encodeURIComponent(对齐 api-client 惯例) (b2ec9922eb4)
- 🐞 Fix:修复 API 层路径编码缺失与响应解包空判 (b4057d9e5df)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (8ee1f8d48ef)
- 🐞 Fix:商店登录态三处丢失路径收口 —— 只补缺不覆盖, 会话票转持久, 关窗先续后关 (033d69ba6e5)
- 🐞 Fix:修跨端交互/逻辑缺陷——pay applyCoupon 补 in-flight 守卫防并发改价、AppUpdateBanner 裸 setTimeout 补 cleanup 治卸载闪没、TagInput 可删列表改按 tag 值作 key 解耦下标、user 历史静默 catch 补失败 toast;ui-routes.generated.ts 按当前输入重生成对齐 (a3df780e706)
- 📚 Docs:README 派生区按 fcee207727 新 HEAD 重算(钩子自动补登最近更新条目) (2b21dab8d82)
- 🐞 Fix:README.en 最近更新区真合并 HEAD/origin 条目清冲突标记(门79);.gitignore 忽略会话一次性中间产物(治门44 未判定) (fcee2077273)
- 🐞 Fix:face-reader worktreeHashObjectBatch 去 -z,修 unknown switch z 取材失败 (329dfd7b567)
- 🐞 Fix:ancestor-downgrade 批量 HEAD blob,治门298 工作树臂第二腿 fork 风暴 (757e8748c2a)
- 🐞 Fix:face-reader 批量工作树 hash 原语,治门298 工作树臂 fork 风暴超时 (1c8c684ae57)
- 🐞 Fix:门298 提前判合法回滚声明,防工作树脏文件祖先比对超时 (c566663e2d7)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (0048ce2254b)
- 🔧 Chore/Other:门IG 追认 71c7d304c1 入库 + 门89 撞号修复(320→323) + 门322 判面层配套 + root-guard 重封 + 门89 判据取面收口 (2f95c46397b)
- 🐞 Fix:圈子页下拉刷新失效(T-03 P1) (4f3161aac0f)
- 🐞 Fix:pkg-ai 主 CTA 走 bg-cta+text-cta-foreground 同源对(T-16 P1) (4d322dc3d2e)
- 🐞 Fix:提现确认按钮防连点(T-20 P1 资金操作) (95c95fc42e9)
- 🐞 Fix:PlazaScreen 正文色去墨档系(T-19 P1) (a00bfb7dab9)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (8081911764f)
- 🐞 Fix:task-status-bar 激活态描边去墨档(T-15 P0 铁律违规) (86981bcff88)
- 🐞 Fix:useTaskReceiver register/answerApproval 包 try/catch 收敛 5xx/网络异常(T-02 P0) (8e0c889bf4c)
- 🐞 Fix:实名验证弹层补关闭途径(T-01 P0) (4ce181f7542)
- 🔧 Chore/Other:解合面冲突(PROJECT_PLAN RP-80/RP-4 union + AGENTS 门名清单 union) (71c7d304c11)
- 🔧 Chore/Other:刷新 302p 跨端漂移基线(推送尖现读,两维恶化留档) (8835130fe3d)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (4f8f58ccda9)
- 🐞 Fix:解 stash pop 格式冲突(RN) + README 超集落地清标记 (669cfb91cf7)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (bfe80e6b01b)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (47b2db1f354)
- 🐞 Fix:手势/触摸冲突 5 处修复 (11cc70a2a0c)
- 🔧 Chore/Other:Carousel geometry 额度 2→3 对齐 HEAD 现值 (de8dbcd5b6a)
- 🐞 Fix:check-line-endings git 派生补显式 stdio(治门193 blocking) (2b53a1b1cfc)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (3f8ec5adefb)
- 🐞 Fix:RN 色值对齐 web 源 + design-tokens dist 重建闸门 (619cc1253a1)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (56d8dae2a71)
- 🐞 Fix:深度扫描第二批收口 RN/小程序端样式、交互与逻辑缺陷 (97b7a7ac968)
- 🐞 Fix:门302 rendersSharedIn 认深子路径导入(补正/反例测试);接线 check-line-endings/check-mirror-surface-parity 判面层(门312 R1);rn-miniapp 矩阵文档重生成为现值(镜像257→258,门302修复后真实现读) (ab211603b9c)
- 🔧 Chore/Other:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (62368b7976c)
**2026-11-14**
- 🐞 Fix:两端 JSX 裸中文清零 + Taro 静默失败兜底 + 延迟导航定时器清理 (9f5d9041c97)
- 🐞 Fix:深度扫描修复 RN/小程序端样式、交互与逻辑缺陷 (4a007dfecd8)
- 🐞 Fix:补齐 RN/Taro 图标按钮无障碍语义标签 (247c8da4800)
- 🐞 Fix:修复前端遗留问题——RN/Taro 冲突、i18n 源文件还原、promise、定时器 (b276b219572)

**2026-11-27**
- 🔧 工程/其他:重生成 ui-routes 钉,对齐合并后 HEAD 输入 (f7d7e88599)
- 🚀 新功能/改进:登录失败页改为 AI 接力面并落 AI Super App 定位 (29fcc5e879)
- 🔧 工程/其他:归档 AGENTS 体积清偿移出 5 行(2026-11-27) (aaf29f4d91)
- 🚀 新功能/改进:登录失败页 AI 接力与回执文案(五语 7 键) (83f1824e4e)
- 🐞 修复:未登录也渲染 AI 面板欢迎面(小方招手图) (0fecdaa305)
<!-- END RECENT UPDATES -->
## Nine topic documents (verbatim archives from the old root README)
| File                                                                                                     | Domain                           | Archived sections                                                                                                                                                                                                              |
| -------------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`readme-01-positioning`](./docs/engineering/readme-01-positioning.md)                                   | Positioning & claims             | Header banners & manifesto · one-click deploy · tech-stack overview · project manifesto · GEO optimization · TOC · positioning · feature matrix                                                                                |
| [`readme-02-ux-and-ai-control`](./docs/engineering/readme-02-ux-and-ai-control.md)                       | UX & AI control                  | Streaming AI UX (Phase 19) · full AI-control bridge · GlobalTopBar + Plus popover · use cases · AI conversation decision surface & runtime facts                                                                               |
| [`readme-03-why-comparison-scenarios`](./docs/engineering/readme-03-why-comparison-scenarios.md)         | Selling points & scenarios       | Why IHUI-AI · benchmark matrix · who uses it · 5 typical scenarios · contact                                                                                                                                                   |
| [`readme-04-architecture-and-modules`](./docs/engineering/readme-04-architecture-and-modules.md)         | Architecture & modules           | Tech stack · 8-end architecture · cross-end sharing · maintenance ratio · app hierarchy diagrams · project structure · 15 module deep-dive                                                                                     |
| [`readme-05-quickstart-api-data`](./docs/engineering/readme-05-quickstart-api-data.md)                   | Quick start / API / data         | Quick start · REST/WebSocket API & capability catalog · model auto-sync · IM multi-platform control · database                                                                                                                 |
| [`readme-06-security-observability-gates`](./docs/engineering/readme-06-security-observability-gates.md) | Security / observability / gates | Observability · security design · root guardian service · full gate table · commit-loss protection · quality evidence · AI collaboration statement · testing · deployment · CI · i18n · LLM dictionary · gate registry addenda |
| [`readme-07-faq-roadmap-commerce`](./docs/engineering/readme-07-faq-roadmap-commerce.md)                 | FAQ / roadmap / commerce         | FAQ · contributing · doc navigation · roadmap (delivered / recent updates / capability list) · monetization · star history · translated READMEs · contact                                                                      |
| [`readme-08-seo-keywords-story`](./docs/engineering/readme-08-seo-keywords-story.md)                     | SEO & brand story                | AI-engine exposure · our story · open-source vision · license · join us · acknowledgements · quick FAQ · full keywords                                                                                                         |
| [`readme-09-ops-tools`](./docs/engineering/readme-09-ops-tools.md)                                       | Ops tooling & archives           | Release-line closure capabilities & ops entries · production monitoring tools · gate registry addenda · dangling table rows archive                                                                                            |
## The 9 ends (8 apps + 1 Capacitor shell)
## The 8 ends (plus one shell)
The workspace holds **9 app packages** (the last row is a Capacitor shell reusing the web static export)
and **16 shared packages**.
| End               | Directory           | Stack                                          | Notes                                                        |
| ----------------- | ------------------- | ---------------------------------------------- | ------------------------------------------------------------ |
| Web               | `apps/web`          | Next.js 16 + React 19 + Tailwind 4 + shadcn/ui | Main site + admin console + IDE panel                        |
| API               | `apps/api`          | Fastify 5 + Drizzle ORM + PostgreSQL + Zod     | Business backend: auth/tenants/billing/content/WebSocket     |
| AI service        | `apps/ai-service`   | FastAPI + LangGraph + LiteLLM + MCP            | Model gateway, agent engine, RAG, workflows                  |
| Mini-program      | `apps/miniapp-taro` | Taro 4 + React + NativeWind                    | WeChat, native WeChat Pay                                    |
| Mobile app        | `apps/mobile-rn`    | React Native + Expo + NativeWind               | Shares screen layer `packages/app`                           |
| Desktop           | `apps/desktop`      | Tauri 2 (thin Rust shell) + web frontend       | No bundled frontend in release builds; tray + auto-update    |
| Browser extension | `apps/extension`    | WXT + Chrome MV3                               | Side Panel toolset                                           |
| CLI               | `apps/cli`          | Node.js + TypeScript                           | Terminal assistant, tools, drift checks, agent-engine client |
| Capacitor shell   | `apps/mobile-cap`   | Capacitor 7                                    | Packages `apps/web` `out/` export for Android/iOS            |
### Sidebar domain hub and per-domain entry pages (introduced 2026-10-19, AI and personal domains added 2026-10-23)
The sidebar collapses many first-level menu items into **per-domain entries**; each domain's full set of pages is hosted by one card-grid page. Existing routes are untouched (`CategoryShell` as a Next.js layout only covers its own directory subtree, so moving a directory would change URLs), so the entry page only groups and links.
- **What it does**: all five entry pages render through one component, `apps/web/src/components/layout/DomainHub.tsx`, and take their items from the `*_HUB_ITEMS` exports in `apps/web/src/components/sidebar/nav-data.ts` (single source of truth — no per-page copy of the list). Visibility goes through `useNavVisibilityFilter` (`apps/web/src/components/sidebar/use-nav-visibility.ts`): `adminOnly`/`permission` decide *may this be seen at all*, `advancedOnly` decides *should it be shown to ordinary users*. Same predicate as the Sidebar; do not re-implement it per page.
- **How to use**: open one of the URLs below, or click the domain entry in the sidebar and then a card. The tier (simple mode) is set in Settings → sidebar tiers and persists to `user_preferences.group=preferences` under `navTiers`.
| Entry URL | Item source | End |
| --------- | ----------- | --- |
| `/domains/ai` | `AI_HUB_ITEMS` | web (Next.js, platform-exclusive) |
| `/domains/personal` | `PERSONAL_HUB_ITEMS` | web (Next.js, platform-exclusive) |
| `/domains/content` | `CONTENT_HUB_ITEMS` | web (Next.js, platform-exclusive) |
| `/domains/edu` | `EDU_HUB_ITEMS` | web (Next.js, platform-exclusive) |
| `/domains/trade` | `TRADE_HUB_ITEMS` | web (Next.js, platform-exclusive) |
- **End**: web-only (the desktop shell reuses this web UI; mini-program and RN carry their own navigation).
### User-side read-only and unauthenticated endpoints (registered 2026-10-23 — previously absent from the README)
| Endpoint | Method | Auth | Response shape | End / consumer |
| -------- | ------ | ---- | -------------- | -------------- |
| `/api/goods/select` | GET | Public — only the on-shelf catalogue where `zhs_product.status = 1`, no private user fields | `{ code, message, data: { list, total, page, pageSize } }`; `page` defaults to 1, `pageSize` is 1..100 with default 20 | api + mobile-rn `CartScreen` + mini-program `pkg-shop/cart`, through `selectGoods()` in `packages/api-client/src/endpoints/goods.ts` |
| `/api/sign-ups` | GET | Requires login; ownership is checked in the handler — a `?userId` that is not the caller's, without system-admin rights, gets 403 (authentication is not authorization) | `{ code, message, data: { list: [{ id, targetTitle, targetType, status, createdAt }] } }`, status normalised to `draft/published/rejected/completed` | api + web `apps/web/app/(main)/user/sign-up/page.tsx`; aggregates `lesson_sign_ups` and `exam_signups` |
| `/api/auth/wechat/mini/one-tap-login` | POST | **Unauthenticated** (rate limited to 5 requests per minute); the phone number and the openId are both exchanged from one-time WeChat codes, so nothing is taken from the client | Success returns `{ ...tokens, user }` — the user object travels with the tokens; 503 when WeChat mini is unconfigured, 401 when the code exchange fails, 409 when the openId is already bound to another account, 403 when the account is disabled | api + mini-program `apps/miniapp-taro` (one-tap login button) |
- **What they do**: `/goods/select` supplies the cart's product paging read; `/sign-ups` merges course sign-ups and exam sign-ups into one "my sign-ups" list; `/auth/wechat/mini/one-tap-login` is a newly opened endpoint — previously `/mini/login` answered new users with `{needPhone:true, openId}` and issued no token, while `/mini/phone` required an existing session and returned no token either, so that chain was structurally impossible (proof case: `apps/api/src/routes/__tests__/wechat-mini-one-tap-login.test.ts`).
- **How to use**: all three are registered in `apps/api/src/routes/index.ts` (`goods.ts` under `prefix:'/api'`, `sign-ups.ts` under `prefix:'/api/sign-ups'`, the login leg under the auth prefix). Inputs are Zod-validated; one-tap login accepts `{ loginCode, phoneCode }` as a `strictObject`, so unknown keys answer 400.
- **End**: backend `apps/api`; consumers are listed in the table column above (web / mobile-rn / mini-program).
### GitHub App webhook async dispatch (registered 2026-11-06 — RP-69)
`POST /api/github-app/webhook` now answers first and processes later (Y-91) on the two dispatch paths, `pull_request` and `issue_comment`.
- **Env var**: `GITHUB_WEBHOOK_RESPONSE_BUDGET_MS` — the response budget in ms. It bounds how long GitHub is kept waiting; it is **not a cancellation timeout**: when the budget expires the handler returns 200 and the job keeps running to completion (no interruption, no retry), still recording the delivery.
- **Default**: 500 ms (`DEFAULT_RESPONSE_BUDGET_MS = 500`, read from source). Missing, non-finite or negative values all fall back to that default rather than being guessed. `0` selects the pure-async mode, which always returns 200 immediately.
- **New response field `dispatch`**: `'inline'` or `'async'`. If the job finishes within the budget the 200 carries `dispatch:'inline'` plus the existing `outcome` (the previous response shape is preserved); when the budget expires — or in `0` mode (`deferred`) — the 200 carries `dispatch:'async'` with no `outcome`, while the heavy work finishes in the background queue.
- **Known gap (deferred is not persisted)**: the dispatch queue is a one-shot in-process, in-memory queue — no resident service, no polling, no durable storage — and the delivery row is written only after the job finishes. If the API process crashes or restarts in the window after a `dispatch:'async'` 200 was sent but before the background job completes, both the in-memory job and the not-yet-written delivery row are lost. GitHub already recorded the delivery as successful and will not redeliver, and the in-process LRU deduper disappears with the process, so that delivery's review / comment write-back is silently lost, cannot be replayed and cannot be reconciled. This window is not closed by the current implementation (the execute-in-place fallback only covers a full backlog, not process exit).
### Private pairwise evaluation ruler (added 2026-11-26 — an external quality yardstick, reverse-engineered from PyBot / SmolTalkBench)
The self-evolution loop could dispatch rounds and log cost, but there was **no ruler that answers "did the product actually get better this version?" the way the PyBot run tracked its bot.** The judge core already exists here (`llm_gateway.structured_completion`, and `best_of_n` for multi-candidate scoring), so this only *orchestrates* it — no second scoring rule was written (§0.6). Three pieces: `apps/ai-service/app/services/pairwise_eval.py` (judge + `win_rate` + `regression` sentinel), `private_eval_store.py` (loads the dataset from **outside the repo**), `scripts/private_eval_run.py` (CLI).
- **Four-state honesty**: every item resolves to `win / loss / tie / unjudged`; a judge error or unparseable reply becomes `unjudged`, never a fabricated `win`. `win_rate = win / (win + loss)` — `tie` and `unjudged` stay out of the denominator.
- **Positional de-bias**: each item is deterministically (sha256-derived) swapped between the A and B slots, so the pairwise judge can’t systematically favour one side; the result is mapped back to candidate perspective before counting.
- **Regression sentinel**: keeps a JSONL trend ledger and compares the current version against the mean of the last N judged points; a drop ≥ threshold reports `regression`, but too little history or a version that can’t be judged returns `unjudged` (it never silently returns “fine”).
- **Privacy by location**: the dataset lives outside the worktree — `PRIVATE_EVAL_DIR`, else probes `D|F|E|C:/DevEnv/private-eval/pairwise-dataset.jsonl` — the same “存在即真 + env 覆盖” discipline used for model keys (§5d). An agent that only searches the repo can’t read the eval it is being measured by.
- **Use**: drop a JSONL with `item_id,instruction,candidate,reference`, then run `python apps/ai-service/scripts/private_eval_run.py --version <ref>` (exit 0 ok / 1 regression / **2 undetermined** — an absent dataset or too-few-items is *not* a pass). `--self-test` runs without network or keys; `--dry-run` proves wiring only.
- **End / scope**: backend tooling under `apps/ai-service` (local Python venv). It is not an end-user feature; the open follow-up (tracked in `PROJECT_PLAN.md`, the “接 auto-evolve 外部质量尺子” ticket) is to have the auto-evolve round feed its version marker into this ruler so dispatch without quality tracking stops happening.
- **Wired into the self-evolution loop (2026-11-26 — RP-45)**: after every `artifact-committed` landing, `scripts/auto-evolve.mjs` takes the new HEAD (full 40-char sha as the version marker) and asks the ruler one question — *did this version get better or worse?* It records `quality-ok` / `quality-regression` / `quality-undetermined` into the scheduler ledger and mails on a drop. That is the article’s "plot a point per commit, and let a cliff expose the bad merge without anyone reading the diffs".
- **Strength switch** = `scripts/data/auto-evolve-gates.json` → `ruler.mode`: `off` (default — and the honest current state, since no dataset exists yet; running it every round would only fill the ledger with "judged nothing" and make the *next real* degradation look like noise), `observe` (run, record, mail, never block), `enforce` (plus a stop-dispatch hold when a version **regresses**). `undetermined` never sets a hold: locking the loop because a dataset is missing is exactly the always-red-gate shape that ends with people bypassing gates. Precondition for `enforce`: first land ≥1 genuine `quality-ok` under `observe`, proving question path and model are both alive (same discipline as `humanValveMode`).
- **Guard** `check-quality-ruler-wiring.mjs` (gate 328, blocking) covers the three ways this feature rots *silently*: **Q1** the call sites were removed from the scheduler ("built but never installed" = not delivered, §0.9); **Q2** a `pairwise-dataset.jsonl` / `pairwise-trend.jsonl` file got committed — then the agents being scored can simply `git grep` their own exam and optimise against it; **Q3** a second call site appeared next to the single owner `scripts/lib/autonomy-quality.mjs`. Skip hatch `HUSKY_SKIP_QUALITY_RULER_WIRING=1` exists but a skip must carry a written reason (§0.10); the scoring rule itself stays only in `pairwise_eval.py` (§0.6).
### Account keepalive centre (added 2026-10-26 — two unrelated liveness loops merged into one answer)
Publish-line cookie probing (`services/publish/cookie_refresh_daemon.py`) and AI-platform check-in credentials (`services/checkin_scheduler.py`) used to keep separate switches, separate counters and separate ways of saying "it failed", so the system had **no single answer** to "are these accounts still alive?". The centre (`apps/ai-service/app/services/keepalive/`, HTTP layer in `apps/ai-service/app/routers/keepalive.py`) folds cookie probing, credential (api_key / oauth) expiry detection and check-in JWT health (reads `exp` only, never re-signs) into one schedule, two tables, one health vocabulary and one alert outlet.
| Endpoint | Method | What it answers |
| -------- | ------ | --------------- |
| `/api/keepalive/status` | GET | Self-check: whether it is really on (reason, scheduler liveness, last round, probe list) — never infer it from config |
| `/api/keepalive/overview` | GET | Health roll-up: four buckets, per-source split, needs-attention, expiring soon, 7-day success rate, effective config |
| `/api/keepalive/accounts` | GET | Per-account detail, filterable by `?source=` and `?health=` |
| `/api/keepalive/events` | GET | Probe log, filterable by `?ref=` and `?only_failures=true`; `limit` defaults to 50, caps at 500 |
| `/api/keepalive/stats` | GET | Per-source ok / failed / total / rate over `?days=` (1..90, default 7) |
| `/api/keepalive/run` | POST | Trigger one round in the background and return immediately; `?ref=<source>:<id>` for a single account, `?force=true` to ignore back-off |
- **Health buckets** are computed in exactly one place (`policy.health_of`): `critical` when the last failure was `expired`, the expiry has passed, or consecutive failures reach `ALERT_AFTER_FAILURES`; `warning` while there are consecutive failures, inside the expiry-warning window, or only failures have ever been seen; `healthy` otherwise; `unknown` when neither success nor failure has been recorded. Clients must not recompute them.
- **Failure vocabulary**: `ok` / `expired` / `network` / `error` / `unsupported` / `skipped`, normalised by one entry point (`classify_message`). A ciphertext that will not decrypt (`InvalidTag`, key mismatch) is always `expired` — retrying it a thousand times cannot help, only re-recording the credential can. `unsupported` (nothing to keep alive) counts as neither success nor failure and never lands in `failed`, so it cannot drown real red. Back-off is `base × 2^(n-1)` capped at `RETRY_CAP_SECONDS`, retried at most `RETRY_MAX` times; success clears the counter, the warning stamp and the alert stamp together.
- **Alert outlet**: the site-wide `notifications` table, **one aggregated notification per owner per round** (19 accounts expiring at once must not send 19 messages — users then mute it and never see the real one); non-uuid owners such as `probe-user` are dropped and counted, because one bad owner aborts the whole batch insert; a missing table is reported as a warning rather than pretended delivered. `KEEPALIVE_ALERT_WEBHOOK` adds an extra leg. The whole path is fail-open — a failed notification never interrupts keepalive.
- **Switches**: `KEEPALIVE_ENABLED`, inherited from `COOKIE_REFRESH_ENABLED` / `CHECKIN_CRON_ENABLED` when unset; `resolve_config()` re-reads every round, so an `.env` change takes effect on the next round without a restart. Related defaults: `INTERVAL_HOURS`=6, `RETRY_MAX`=3, `RETRY_BASE_SECONDS`=300, `RETRY_CAP_SECONDS`=21600, `ALERT_AFTER_FAILURES`=3, `ALERT_REPEAT_HOURS`=24, `EXPIRE_WARN_DAYS`=3, `ALERT_INAPP`=true, `PROBE_CONCURRENCY`=4, `EVENT_RETENTION_DAYS`=90.
- **Bounds**: it judges credential liveness only — publishing still belongs to the publish scheduler and daily check-in to `checkin_scheduler`, otherwise one account gets hit by two writers at once. Front end: `apps/web/src/components/publish/KeepaliveCenterPanel.tsx` on `/publish/accounts`; client wrappers in `packages/api-client/src/endpoints/keepalive.ts`.
### Ops content tools in chat (added 2026-11-28 — G-17)
Site operators can now manage announcements and carousels from the chat itself instead of switching to the admin console. Six purpose-built tools are registered into the AI tool loop (`apps/ai-service/app/services/ops_content_tools.py`, loaded at startup in `app/main.py`): `announce_list` / `carousel_list` (read) and `announce_create` / `announce_update` / `carousel_create` / `carousel_update` (write). Say "发一条公告说今晚维护" or "把首页轮播图下架" and the agent drafts the change.
| Tool | Danger tier | What it does |
| ---- | ----------- | ------------ |
| `announce_list` | read | List announcements (page/pageSize/title/isPublished filters; drafts via `isPublished=false`) |
| `announce_create` | high → approval card | Create an announcement (`title`+`content` required; `type`/`isPinned`/`isPublished` optional) |
| `announce_update` | high → approval card | Partial update / publish toggle by announcement id |
| `carousel_list` | read | List carousels with position/status |
| `carousel_create` | high → approval card | Create a carousel entry (position/imageUrl/linkUrl/sort/status) |
| `carousel_update` | high → approval card | Partial update — typical use: `status` on/off shelf |
- **Execution shape is browser-delegated, never server-side**: the api admin surface (`requireAdmin`) deliberately refuses internal service identities (`includeInternalChannel: false`), so the tools are members of `llm.py::_ADMIN_DELEGATE_TOOLS` and are delegated to the browser even without a workspace context (the `_ADMIN_DELEGATE_TOOLS` branch relaxes the `workspace_context` requirement for this family only). The web executor (`apps/web/src/lib/admin-content-ops.ts` → shared `executeAdminContentTool`) replays the call against the existing admin endpoints **with the signed-in user's own session** — the agent never gains privileges beyond the human who approved it, and non-admins get a clean 403 back as tool result.
- **Advertising is intent-gated**: the keyword table lives in one place (`@ihui/shared/chat/ops-content-intent.ts`); web merges `opsContentToolsFor(text)` into `agentTools` on both send paths. Plain chat stays tool-free (typewriter streaming preserved); RN/desktop do not advertise these names, so the model never sees them there. Display names are registered in `tool-display.ts` + five languages (`taskStatus.toolAnnounce*` / `toolCarousel*`).
- **Pinned by tests**: `apps/ai-service/tests/test_ops_content_tools.py` (registration idempotency, schema shape, danger tiers, delegate-set ↔ module-set equality, admin matrix coverage, fail-closed local handler) and `packages/shared/src/chat/__tests__/ops-content-intent.test.ts` (intent/tool-name agreement, read-vs-write gating, no delete verbs — deletion stays in the admin console).
## 🚀 Quick start
```bash
git clone https://github.com/IHUI-INF-AI/IHUI-AI.git
cd IHUI-AI
cp .env.example .env           # fill JWT_SECRET / DB_PASSWORD / CREDENTIALS_ENCRYPTION_KEY
docker compose up -d           # business + migrations; add --profile observability as needed
```
If something does not come up: `docs/DEPLOYMENT_RUNBOOK.md` · `docs/TROUBLESHOOTING.md` · port registry `docs/port-management.md`.
Local development:
```bash
pnpm install                   # full install, --filter is forbidden (AGENTS §12e)
docker compose up -d db redis
pnpm --filter @ihui/database run db:migrate
pnpm dev                       # web :8801 + api :8802 (+ ai-service :8803)
pnpm turbo build typecheck lint test
```
Model keys are never in the repo: bootstrap with `node scripts/env-backfill-model-keys.mjs --verify`
(see [`AGENTS.md` §5d](./AGENTS.md)). Windows one-click launch scripts, full env-var table, REST/WebSocket
API, model sync and IM multi-platform control: [`readme-05`](./docs/engineering/readme-05-quickstart-api-data.md).
## Deployment
| Topic                                            | Where                                                                               |
| ------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Production runbook (blue-green, rollback, certs) | [`docs/DEPLOYMENT_RUNBOOK.md`](./docs/DEPLOYMENT_RUNBOOK.md)                        |
| Compose / IaC decisions                          | [`docs/INFRASTRUCTURE_DECISION.md`](./docs/INFRASTRUCTURE_DECISION.md)              |
| Monitoring & alerting (email single channel)     | [`docs/MONITORING.md`](./docs/MONITORING.md)                                        |
| Database backups & read-only backup role         | [`docs/DATABASE.md`](./docs/DATABASE.md)                                            |
| Credential rotation                              | [`docs/CREDENTIAL_ROTATION_RUNBOOK.md`](./docs/CREDENTIAL_ROTATION_RUNBOOK.md)      |
| CI workflow inventory                            | [`.github/workflows/`](./.github/workflows) + the workflow count in the table above |
## Development constraints (excerpt)
**The rules in this repo are code, not verbal agreements.** The single authoritative text is
[`AGENTS.md`](./AGENTS.md). The ones you hit on day one:
1. Task plans live only in `PROJECT_PLAN.md`; claims use the lease format `（进行中@日期/持有者）`.
2. Commits go through `node scripts/safe-commit.mjs`; `git add .` / `-A` / `-u` are forbidden; live docs
   require `node scripts/merge-live-doc.mjs --file README.md` first.
3. `git stash`, `git pull --rebase` and hand-written `git push` are forbidden; pushes go through the
   post-commit `git-push-guard`.
4. Single-branch development: no branches except `goal/*`.
5. Shared layer first: check `packages/` before writing any hook/util/type/api-client twice.
6. UI hard rules: single source of truth for radii/geometry; vector icons only; no emoji as icons.
7. Auth: authentication is not authorization; identity comes from the carrying layer, never from the
   request body; batch writes report the DB-confirmed set (`.returning({id})`).
8. i18n: key parity across five languages (en/zh-CN/zh-TW/ja/ko) is a gate.
9. Temp files only under `.ihui-agent/tmp/<task>/`.
10. New files must be watermarked: `node scripts/watermark.mjs inject <file>`.
## License & copyright
- **License**: Apache-2.0 (see [`LICENSE`](./LICENSE)); contributor terms in [`CONTRIBUTING.md`](./CONTRIBUTING.md).
- **NOTICE**: must be retained with every copy.
- **Provenance watermarks**: three-layer watermark on source files, maintained by `scripts/watermark.mjs`;
  they do not alter the rights granted by Apache-2.0.
- **Trademarks**: "智汇AI / IHUI-AI" and its logos belong to the project; Apache-2.0 grants no trademark rights.
## Contact
- Site / docs: <https://aizhs.top>
- Issues: <https://github.com/IHUI-INF-AI/IHUI-AI/issues>
- Security disclosures (please do not post publicly): [`SECURITY.md`](./SECURITY.md)
- Code of conduct: [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)
<div align="center">
If this project is useful to you, a ⭐ is the most direct contribution.
</div>
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
<!-- 2026-11-07 全量收敛归档:本侧相对 base 独有行逐字保留(语义由对侧新版承载,零内容丢失) -->
Headline claims (same source as the table below, all live-computed): **624 tables · 4720 API routes ·
25 WebSocket endpoints · 100 catalogued LLMs · 38 platforms auto-publishing · 4341 test files ·
332 engineering gates · 55 CI workflows · 5-language i18n parity · 9 app packages · 16 shared packages ·
Headline claims (same source as the table below, all live-computed): **624 tables · 4720 API routes ·
Headline claims (same source as the table below, all live-computed): **624 tables · 4720 API routes ·
- 🔧 工程/其他:prod 外来改动 v3 快照入库(9 文件 zip 103103B + MANIFEST 逐条 sha256;2GB .git-broken/退役回滚目录/两枚凭据探测脚本按体积与敏感性移存仓外 D:\DevEnv\ihui-prod-orphans-20261124c) (b3ea0ff2af)
- 🔧 工程/其他:恢复 a8845a4aca 误删的 23728 个文件(索引未 checkout 导致整树清空),并带上 workspace-anchor 的净面/服务账户修正;恢复面 = f42867da24 原树 + 该文件改动 (e4a946b41a)
- 🐞 修复:导出面/服务账户不再把锚点安装判死 —— 非 git 工作树直接跳过(exit 0),缺 Startup 目录跳过而非 fail;--verify 仍 exit 2 未判定。根因:净面 postinstall 链尾调用本脚本在 SYSTEM 下 exit 2 ⇒ 净面 install 失败 ⇒ 部署回退共享工作树 ⇒ type check 撞在飞代码(2026-11-24 实测) (a8845a4aca)
- 🐞 修复:用户OAuth回调地址按平台解析——凭据extra→平台env→通用env→站点默认;修生产未配FEISHU_REDIRECT_URI致authorize恒400;authorize/callback同源防拒换code;+4测试(27全绿)+两处变异验证 (a8896c2903)
- 🚀 新功能/改进:把本机五程序取证结论转成五项可验证强化 (e0a23e0309)
- 🐞 修复:/UPDATE 硬闸覆盖 .bak/.tmp/launcher 标记，E2E 清理句柄 (eba918dac5)
- 🐞 修复:号池/直连双引擎所有权仲裁,禁止 Python 引擎删除 relay 自动登记模型 (5f060ea9bd)
- 🐞 修复:报销审批人池剔除本人 + 票据上传返回形状对齐 (1650611e80)
- 🐞 修复:报销审批人池剔除本人 + 票据上传返回形状对齐 (87fa9140fd)
- 🐞 修复:lessons_difficulty 迁移补真水印载荷(clean+inject:PLACEHOLDER 残迹->可解码载荷,sha 5b972273),语义按远端版保留 COMMENT ON COLUMN;账本 hash 同步为该值 (2364914c28)
**2026-11-26**
- 🐞 修复:稳定归档分页并恢复中断连接 (25984c03)
- 📚 文档:记录 auto-evolve 的预期任务形态(改回旧形态即属回归) (37687e9c)
- 🐞 修复:输入框补齐静息描边与圆角内边距(读 input-spec 单一源) + 号池页四处布局与对比度缺陷 (1f34887a)
- 🐞 修复:移除资讯页最后的 999rpx 胶囊,重试钮并入 6px 档 (dbf6f348)
- 📚 文档:补9.3——token自动refresh健康+密钥轮换rewrap修复,并修正9.2注册表路径 (f3b610ae)
- 🚀 新功能/改进:统一媒体积分计费并接入 MAGI-2 与钱包兑换 (adb1ba95)
- 🐞 修复:记住密码输入账号后自动回填口令 (3e1f10dc)
- 📚 文档:补充 Cursor 沙箱实际执行与 Trae SBox 初始化边界（纠正三十五） (d215dec6)
- 📚 文档:清理控件档仍写 sm/4px 的残留注释 (1f7bcf92)
- 🔧 工程/其他:角色守门用例 80 适配 control 并入 md (79b3e055)
- 🚀 新功能/改进:统一媒体积分计费并接入 MAGI-2 与钱包兑换 (3485fb67)
- 🔧 工程/其他:角色守门用例 80 适配 control 并入 md (99a63582)
- 🔧 工程/其他:冻结清单补齐 touchTarget 与三个广播事件 (c7376f69)
- 🐞 修复:收口注入式 PiP 与 SVG 图标字面量 (7f125976)
- 🐞 修复:注入式 PiP 与小程序胶囊改 50%/6px,清掉最后 4px/5px 字面量 (897a6dac)
- 📚 文档:补齐 11 客户端运行态边界（DeepSeek/ZCode/Trae/Cursor/MiniMax/小浣熊/Qoder） (1600f5c7)
- 🚀 新功能/改进:本机执行器一键开关（桌面端承接手机派单，G4） (33dd08b8)
- 🐞 修复:生产 WS 显式指向 api 域,修复 www 边缘 404 (0fc82cee)
- 🔧 工程/其他:违禁桶兜底清扫——HEAD面等条件/待拍板未勾行自动摘除(两道机主禁令的执行器物化,留痕f12-purge;复翻席请同步摘形态,事实内容按各批结清提交保留) (c593d292)
- 📚 文档:README 补「调度判据第五维·重复窗口」 (5f0b60a5)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (4697330c)
- 🔧 工程/其他:摘除已拍板五程序原生深水明确不做占位行,与远端收敛一致 (5e0b8b4e)
- 🔧 工程/其他:摘除已拍板五程序原生深水明确不做占位行,与远端收敛一致 (6d491a4e)
- 🚀 新功能/改进:删除 4px 圆角档,全部控件并入 6px (e645f4da)
- 📚 文档:补生产密钥轮换致凭据密文失效的运维判据 (4354f602)
- 📚 文档:补钉钉授权复查第九节——NSSM密钥环境变量/userinfo端点下线/contact-me验收 (d865b633)
- 🐞 修复:统一登录页补齐 Turnstile 上下文，避免启用人机验证时浏览器登录 403 (5e000468)
- 📚 文档:record Codex sandbox pipe empty-frame probe (9535daa6)
- 🚀 新功能/改进:调度判据补「重复窗口」维(第二十二件) (95be35e1)
- 🔧 工程/其他:G2 派单载荷与任务状态机回归用例(4 条) (95dbd913)
- 🚀 新功能/改进:证据链区间核验端点(第二十一件) + 两个计划任务故障根治 + 刷新陈旧 VBS (e41fe1f7)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (19b69769)
- 📚 文档:add Doubao logifier evidence and Codex JSON frame narrowing (0bf2232b)
- 📚 文档:add per-client closure matrix and evidence boundaries (67e49352)
- 🐞 修复:选图走系统 Photo Picker + 最终清单摘除 requestLegacyExternalStorage；记录 vivo 0.0.32 提审状态 (58fbb848)
- 📚 文档:close MiniMax srt-win runtime and WorkBuddy ACP prompt auth gate (6e5d6cba)
- 🚀 新功能/改进:plan 档跨端审批闭环(G3) (53a7273e)
- 🚀 新功能/改进:生产 Browser Hub WS 路由修正与 R7 收尾文档 (4c01d5ac)
- 📚 文档:add Codex provisioning schema map, PIP repair test, Qoder local-port narrowing (e38c3cdf)
- 📚 文档:format MiniMax CUA section (0a35cad2)
- 🚀 新功能/改进:conversation:created 广播 —— 手机新建的会话在电脑/网页端立刻出现 (d8e9fa9f)
- 📚 文档:add MiniMax CUA 59-tool surface and read-only status limits (138bb941)
- 📚 文档:record MiniMax CUA driver as not running and telemetry disabled (d009608e)
- 📚 文档:add MiniMax srt-win CLI and unprovisioned runtime state (6dd05526)
Two structural gates are named here so they cannot be re-invented or bypassed silently:
- [`scripts/check-bloat-guards-alive.mjs`](./scripts/check-bloat-guards-alive.mjs) — fails when the
  anti-bloat machinery (tmp-scratch prune legs, archive anchors) is silently removed from a commit
  whose message claims something else. Self-check: `node scripts/check-bloat-guards-alive.mjs --self-test`.
  No dedicated skip variable; a genuine emergency goes through the guardian bypass with a written reason.
- [`scripts/check-horizontal-gutter.mjs`](./scripts/check-horizontal-gutter.mjs) — fails when a
  horizontal gutter/inset value is written locally instead of reusing the single role source; it
  reports newly introduced raw values against its own baseline. Check with
  `node scripts/check-horizontal-gutter.mjs` (add `--staged` to judge the index face). No dedicated
  skip variable; the same bypass rule applies.
**2026-11-26**
- 🐞 修复:入口补丁按 chunk-id 映射重命名产物,根治「我的」页整屏白 (fab5be66)
- 🐞 修复:广场空态强调行去紫归位墨档(旧项目 #847CFF 遗留) (37a3ccda)
- 📚 文档:deploy-feedback 自动登记(deploy_outcome;端到端反馈闭环第二切片,O65 自进化系列) (58d5100a)
- 🐞 修复:CI action 全部 pin 到 40 位 sha + wechat-bridge 镜像非 root 运行(安全审计 88→100) (59b98e64)
- 📚 文档:号池与计费现状只读盘点（纠正五十，运维侧新章，不进客户端矩阵） (03aeaeb0)
- 📚 文档:一致性审计修正（相位计数/矩阵补行/路径规范） (42188cac)
- 📚 文档:Codex 替代登录路径穷尽，仅剩人工授权与验证链（纠正四十九） (2f4fe301)
- 📚 文档:WorkBuddy 出站补丁实验级原型验证（纠正四十八，非产品级闭环） (37016547)
- 🐞 修复:补齐 input 圆角档调用面,消除生产 clean build 的 TS2353 (45222112)
- 🐞 修复:圆角档删除 sm 后补漏 RADIUS_CLASS 键(ui-react Input + 小程序 Input,类名仍 rounded-md=6px,视觉零变化) (4dff8462)
- 🐞 修复:auto 首选补故障转移链,流式前置检查不再拒字面 auto (b3a7c9a1)
- 🚀 新功能/改进:harden readonly gate, encrypt remembered password, enable self device token (dc7a763d)
- 🐞 修复:entry chunk 补挂正则收跨行列表(34 入口/747 require)修复整屏白 + VIP 权益中文标签单一源 + 分类横排 contentContainer 修正 (0ed83c6f)
- 🐞 修复:Input 圆角档位对齐单一源(INPUT_RADIUS_TIER='md'),修 HEAD 上 sm 键导致 ui-react/下游三端 typecheck 红 (13aa448d)
- 🚀 新功能/改进:铃声词条补齐 web 五语言 + 按单一源重出小程序语言包 (543164b4)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (dad1d0c0)
- 🐞 修复:auto 首选补故障转移链,流式前置检查不再拒字面 auto (7f2eee5d)
- 🚀 新功能/改进:三端新消息提示铃声(8 首自制铃声+设置页试听+登录后全局响铃) (c444ec57)
- 📚 文档:Trae 号池复测产品级闭环、DeepSeek 细化为认证通过余额耗尽（46-47） (4d98b405)
- 📚 文档:补 Trae/Qoder/Cursor 章节模型层复测指引并收敛敏感路径口径（40-45 增补） (0092612b)
- 📚 文档:闭环 Qoder/Cursor 模型层，修正 WorkBuddy 工具层为出站协议缺口（40-45） (7e6effc6)
- 🐞 修复:激光光环动画两端类型一致,恢复任务进行中连续旋转 (3fcbbb86)
- 🐞 修复:收口删 sm 档后的调用面(部署构建被 TS7053 卡住) (9c9538cb)
- 🚀 新功能/改进:账号锁定(4740)与失败登录突发(4625)哨兵,30分钟滑动窗按进程/用户/登录类型三维聚合点名 (d3ce16e0)
- 🐞 修复:accounts DDL 进程内一次守卫,消除并发争锁 503 化 (ab589eb5)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (0e297ee5)
- 🚀 新功能/改进:回填全部媒体上游真实成本价 (fea65be8)
- 🐞 修复:显式 cast 修 timestamptz<interval 租约回收报错 (07c239bd)
- 🚀 新功能/改进:R9 多窗画中画 + 可视化监看模板编辑器 (b6f01830)
- 🐞 修复:WechatJobKind 补 'moment' 一档,解锁净面构建 (37138a5b)
- 🚀 新功能/改进:模型名对用户隐藏 —— 计量徽章/明细/头部模型 chip 不再暴露实际模型 (2dee3a32)
- 🐞 修复:WechatJobPayload 补 mediaUrls 可选字段,解锁部署净面构建 (8caff4fd)
- 🚀 新功能/改进:desktop-v0.1.94 签名发版并刷新 updater feed (81327515)
- 🚀 新功能/改进:订阅/历史/证书/分销/学习七屏空态补共享 EmptyState 图标，卡片底色收敛 surface.card (e04d8ff1)
- 🐞 修复:账号锁定哨兵区分空窗与采集失败(Get-WinEvent 无匹配事件会抛错,误判成 undetermined)——先探日志可读性,空窗判 ok (7c6286cd)
- 🐞 修复:收紧头像徽标高度并为标题预留间距,消除插画压住等级权益标题 (21955384)
- 🐞 修复:还原 3 枚已应用迁移的文件字节，修复迁移落地闸的 hash 漂移 (90884f53)
- 🐞 修复:分类 chip 未选统一透明底+stroke.default 中性描边;广场封面卡片暗档轮廓收口 card 底 (c60c0012)
- 📚 文档:OpenCode 工具层 read/shell 闭环与 deny 粒度缺陷（71） (17e58c70)
- 📚 文档:校正 RADIUS_CLASS 旁的过期注释(旧注释称 spec 是 sm,实际是 md，正是这次回归的病灶) (4afda829)
- 🐞 修复:RADIUS_CLASS key regression sm->md (TS2353 broke @ihui/ui-react prebuild) (40d966b8)
- 📚 文档:纠正七十 小浣熊本地 ACP 真实工具执行闭环，工具层升级产品级 (9dd8e21a)
- 📚 文档:纠正六十九 OpenCode CLI run 两传输闭环，产品级覆盖扩到 CLI (3dbf96f9)
- 🚀 新功能/改进:auto 换腿对用户完全无感 —— 下线 fallback 横幅与气泡交代行 (e9c8b11e)
- 📚 文档:纠正六十八 Qoder round3 自定义只读工具 lab 副本闭环（单工具实测，非全工具面） (31278b22)
- 🚀 新功能/改进:0.1.94 起启用 minisign 签名发版,换新 updater 公私钥 (110280b6)
- 📚 文档:小浣熊/MiniMax 工具层补证 纠正六十七（小浣熊部分闭环 A- relay 工具往返+ACP 握手；MiniMax 未知 B 余额闸挡住非结构不支持） (b73c163e)
- 🚀 新功能/改进:定时朋友圈 + 账号级自动回复模型 + 设置合并收口 (8c2d25c7)
- 📚 文档:OpenCode 升级产品级闭环 纠正六十六（serve v2 API 5/5 变体 succeeded；旧框架级判断系探针 schema 错位+SSE 读流崩溃；CLI run 驱动残留未通） (fff7680d)
- 📚 文档:WorkBuddy idle 复跑未执行入账 纠正六十五（sidecar 退出全程 ECONNREFUSED，toolCalls indeterminate，纠正四十/四十八维持原样） (ef1775cd)
- 🐞 修复:default-agent 占位图下沉 pkg-ai,回收主包 23061 B (3cd5a53e)
- 🔧 工程/其他:清理 gitignore 中的旧供应商脚本名注释 (27b4454d)
- 📚 文档:更正锁定策略前提登记——Chrome 认证策略与 WindowsSSO flag 实测均无法消除 4625(三次实验各仍新增1条),已回滚;4625 降为观测项,危害由阈值0消解 (2aaf5b47)
- 🐞 修复:移除未读标题前的 6px 品牌色圆点，避免被读成残留项目符号 (311f2522)
- 🔧 工程/其他:声纹克隆下线文案五语收口并同步小程序路由产物 (07381df1)
- 📚 文档:登记账号锁定策略 Never 的三条前提与判据联动(防后人在开 RDP/抬阈值时回潮成远程 DoS) (795bf2e7)
- ♻️ 重构:彻底移除 token6688 供应商与全部依赖配置 (de53023c)
- [`scripts/security/check-audit-policy.mjs`](./scripts/security/check-audit-policy.mjs) — fails when a
  forensic-critical Windows audit subcategory (account lockout, logon, credential validation, service
  installation, firewall rule change) is not set to `Success and Failure`; without it every downstream
  "no events in this window" reading is green by absence. Check with
  `node scripts/security/check-audit-policy.mjs`; `--apply` backs the current policy into
  `.ihui-agent/state/` first and re-reads the channel to prove the change landed.
- [`scripts/security/security-event-intake.mjs`](./scripts/security/security-event-intake.mjs) — drains the
  Security channel into `.ihui-agent/state/security-events.jsonl` by a `RecordId` cursor (the channel itself
  keeps only about 4.6 hours on this host), flags 1102/1100/4697/4732/4740 as breach, and warns when the
  live log window drops under six hours. Check with
  `node scripts/security/security-event-intake.mjs --stats`.
- 📚 文档:标注 push 订阅腿的现状,避免把预置监当成已接通 (41f26544)
- 🐞 修复:补 Expo 托管推送腿——RN 的 ExponentPushToken 不再落到 FCM 被拒收 (5fb80657)
- ♻️ 重构:语音占位口径单点化，分析语料不再混进 [语音] (2d4b0f4a)
- 🐞 修复:烘焙 updater feed 到 0.1.94(desktop-latest.generated.ts) (ee18db5f)
- 🐞 修复:修考试介绍与分享落地页空态描边 CTA,统一智汇值文案,priceUnit 恢复价格占位,社区我的智能体接口切 /agents/my (38267c4f)
- 🐞 修复:监看模板编辑器 i18n 命名空间与模板 CRUD 反代 (6860c729)
- 📚 文档:纠正七十二 豆包 relogin 锁阻塞零写库 + 纠正七十三 WorkBuddy 重开网关未附着（两条独立结论） (cafd95e1)
- 🚀 新功能/改进:通知铃声收尾——SW 防双响 + Android 按选中铃声推送 (768271fe)
- 🐞 修复:修复智能体市场/模型广场两屏暗档卡片轮廓、错误空态与空价行误导 (043d5f82)
- 🐞 修复:窗内未备份悬空改「默认只报数、问责 --strict 才拦」 (9b0e28ca)
- 🐞 修复:补齐 IntroducePopup 五语 48 条会员权益字典 (04261fc6)
- 🐞 修复:auto 转移链按真机探针重排 —— 换掉实测 401 的 qwen 腿,补 xai grok (997a6387)
- 📚 文档:OpenCode/豆包两端补探入账 纠正六十四（OpenCode 框架级上游通宿主 loop 未启动；豆包仅 GUI 无对外可编程模型入口，模型层待重登定级） (6aba0972)
- ⚡ 性能:铃声改 16kHz 重渲染,主包 2186KB→1921KB 过微信 2048KB 上限 (414d4431)
- 🚀 新功能/改进:移植导出六格式/报告/问数/指令/定时/语音六类能力 (506514c2)
- 📚 文档:Qoder round2 边界补测入账 纠正六十三（维持 A-，会话内链式通过/跨请求不回灌，入站静默忽略，进程内 MCP 为唯一自定义工具通路） (19f4d24f)
- 🚀 新功能/改进:账号锁定策略判据(阈值0=>4625仅观测,4740仍红)+README 点名两枚隐形门(门89 R4 清零) (baaa331e)
- 📚 文档:Trae plan_item 工具翻译 lab 副本可见性入账 纠正六十二（①可见性限副本，仓库适配器仍部分闭环） (9bcad0f3)
- 🐞 修复:撤除 './aigc-metadata' 悬空再导出(模块从未入库,TS2307 卡死部署构建) (0e1d4418)
- 📚 文档:Cursor f13 解码与两轮实跑入账 纠正六十一（文本闭环·工具请求可见·结果回包未通，f13 空标记推翻旧判） (b087a492)
- 🐞 修复:资讯族屏补搜索占位文案、清洗正文 markdown 标题/列表标记、修正详情重试文案与点赞胶囊对齐 (fcf0f48b)
- 📚 文档:Qoder 桥出站工具翻译补丁 lab 实测入账 纠正六十（A-，内置 mcp_* 元工具出站可见，非全工具面闭环） (8be44afc)
- 📚 文档:号池保活自愈结果入账 纠正五十九（4/5 动作成功 80%，4 枚 trae web 顺延，8 枚机器无解待人工） (762d2124)
- 🐞 修复:auto 第二档(默认链兜底位)补 agnes 转移链 (ba7625e9)
- 🔧 工程/其他:小程序设备页两文件补齐溯源载荷(L2/L3) (8fa0acef)
- 📚 文档:小浣熊升级产品级闭环（纠正五十八，附录最小调用样例） (bccad600)
- 🐞 修复:auto 失败转移闸门放宽到 MODEL_NOT_CONFIGURED / PROVIDER_NOT_IMPLEMENTED (c111bff9)
- 📚 文档:四端额度与端点深挖（纠正五十四至五十七，凭据形态/余额数值/卡点细化） (21522d27)
- 📚 文档:三端工具层实跑部分闭环（纠正五十一至五十三，矩阵增工具层轴） (b9882df0)
- 🐞 修复:代理画中画监看模板 CRUD 到 ai-service 8803 (5047c289)
- 📚 文档:纠正七十四补段 workbuddy:// 深链探针未附着，三条非 GUI 路径用尽 (4b927a22)
- 📚 文档:固化"前台不出声"的取舍，防后人顺手改回双响 (1c5ddb49)
- 📚 文档:auto 无感口径的残留注释与 props 说明归位 (822d71e4)
- 🚀 新功能/改进:取证地基两件——审计策略哨兵与安全事件增量落盘 (2e21b060)
- 📚 文档:纠正七十四 WorkBuddy CLI serve 直起成功但两条 run 卡账号鉴权门，判定未翻转 (d2b0bdb1)
- ♻️ 重构:彻底移除 旧聚合上游 供应商与全部依赖配置 (de53023c)
**2026-11-26**
- 🚀 新功能/改进:R9.4 HTTP-first monitor + restart recovery (8870bfb4)
- 🔧 工程/其他:登记四处 RN 样式档位在期分叉并修正过期登记 (c4e3c1f6)
- 🔧 工程/其他:审计 mock.calls 元组显式断言,消除 TS2493 (40b2bde1)
- 🐞 修复:三处跨端文案漂移按 web 基准统一 (38ad1cf2)
- 🔧 工程/其他:派生产物按 HEAD 面重生成并落地(检出档)—— 补 G5 在工作树滞后那一格的重跑出路 (fe62f59a)
- ♻️ 重构:端口族判据解锁 ask/create 迁共享壳 (5f2fe78f)
- 🐞 修复:内容防丢闸 JSONL 注释识别补 # 前缀(与 origin/main 同字节,收敛前置) (8500b9c1)
- 🚀 新功能/改进:登录弹窗对齐 RN 底部抽屉,跨端几何档真收敛 (1919bf73)
- ⚡ 性能:铃声改 48kbps MP3,主包 1934KB→1838KB 过 90% 水位线 (49869c83)
- 🚀 新功能/改进:L09 CredentialStore 接口 + Windows DPAPI 保护器 + 明文零落盘文件后端(6测试全绿+真机往返) (5cc50c13)
- 🐞 修复:C7 原生弹窗清零 + C5 字号落档 26 处(补回被 merge displace 的第19/20枚) (276ea485)
- 🚀 新功能/改进:L16 取证与QA口径固化 + L04 第一层 IPC 命令面棘轮门(基线122) (c442d134)
- 🔧 工程/其他:群动作与策略保存后主动刷新审计卡 (179e5f92)
- 🔧 工程/其他:审计视图抽成共用函数并补 HTTP 契约测试；归档评论计数并成一句 (7d914add)
- ♻️ 重构:通知设置铃声区块提取进共享屏三端统一 (cd949668)
- 🐞 修复:修掉 build-fail 的 TS2345 —— scroll-jump 测试用类型门窄化,不再硬 cast 可空读数 (1912c19b)
- 🐞 修复:修掉 build-fail 的 TS2345 —— scroll-jump 测试用类型门窄化,不再硬 cast 可空读数 (40d5cc23)
- 🔧 工程/其他:补充部署脚本的版权水印行（纯格式，无逻辑改动） (1924bf5c)
- 🔧 工程/其他:生产栈纳入 ai-service（8803）自愈，LLM 单点不再静默缺席 (599976d0)
- 🐞 修复:移动双端样式收口——页底分层、伪token、描边角色档、圆角与标点统一 (4cdb925c)
- 🔧 工程/其他:MCP 补齐桥体检与群写审计两条入口 (d447a087)
- 🔧 工程/其他:群写频次落库并留审计、桥体检接口与卡片、朋友圈长文折叠、问数结果可复制、换机部署脚本 (e9ac2468)
- 🚀 新功能/改进:R9 MJPEG 高帧兜底 + 批量 ack + 多窗验收收口 (9abca15d)
- 📚 文档:收敛后同步英文 README 数字块(生成物,按 16b 协议普通提交) (de767bd9)
- 🐞 修复:号池换号交代改按事件来源渲染 —— store 通道停在 platform 时自己的号池也能看到换号交代 (3947ec21)
- 🔧 工程/其他:13 条 RP 行补归属/在等交代并把证据指针迁入 docs/benchmark-evidence (2bfc11a5)
- 🚀 新功能/改进:引入统一权限决策对象 PermissionDecision 与唯一 decide() 入口(L01/P0) (1ee1792e)
- 📚 文档:落库 wave2 对标清单与 QA 报告到 docs/benchmark-evidence/2026-11 (8a9a3c49)
- 🐞 修复:根治 IME 上屏后首个 Enter 被吞(中文输入发送无反应) (8e59b165)
- 🔧 工程/其他:最近更新块随本轮提交刷新(渲染侧脱敏器在位,块内无旧代号) (bc296c40)
- 🔧 工程/其他:零命中收口——README 变更日志与 3 份已入库迁移头注旧代号脱敏 (2524ff00)
- ♻️ 重构:彻底移除旧聚合上游供应商与全部依赖配置 (de53023c)
- 🔧 工程/其他:G-17 运营内容工具显示名五语言(21 键,含修复 9 枚存量键缺失) (8d42005570)
- 🚀 新功能/改进:运营内容 agent 手第一腿(G-17)——公告/轮播 CRUD 接入对话 tool loop (e8e1efbcb8)
- 🐞 修复:设备请求带指纹并豁免机器链路 CSRF，修复 claim 过期参数序列化 (695368e82b)
- 🚀 新功能/改进:权威榜新增九源平均总榜与厂商图标 (d4de982a1a)
- 🔧 工程/其他:干净工作树先建 .ihui-agent/tmp (a3fe30053e)
- 🔧 工程/其他:新增 PostgreSQL 看门狗脚本 (3ba75675a8)
- 🚀 新功能/改进:技能市场人工出款参考清单与后台视图 (73a1b43abc)
- 🐞 修复:技能工具补齐 ITCP 契约 (76ba9d9b7c)
- 🐞 修复:本地执行改走内部系统票据，避免普通用户被 ai-service 403 (9a6d97d219)
- 🐞 修复:PTC runtime 改惰性加载,解除可选依赖对 CLI 构建的硬卡死 (d1bd4904dc)
- 🐞 修复:去掉 user 首段人格复写，修复长提示词 agent 自称底层模型 (622e3404cc)
- 🐞 修复:去掉 user 首段人格复写，修复长提示词 agent 自称底层模型 (e8f8100175)
- 🐞 修复:PTC runtime 改惰性加载,解除可选依赖对 CLI 构建的硬卡死 (035587747a)
- 🐞 修复:恢复异源 WS origin 覆盖 (b28ee7100d)
- 🚀 新功能/改进:补 ihui mcp discover 用户入口 (f28084defa)
- 🚀 新功能/改进:AI Catalog 发现与 hub 技能工具接线 (ef250ed8cb)
- 🐞 修复:模板字符串占位名不再冒充字面量工具 (062f7e7107)
- 🚀 新功能/改进:落地 Server Cards 与 Skills over MCP 扩展 (0648170093)
- 🚀 新功能/改进:统一账户流水三视图与移动端收益入口 (1994cd83bb)
- 🐞 修复:合并后修复 chat.ts 重复导入与 usage 类型收窄 (228e332075)
- 🔧 工程/其他:对齐协议与预算变更后的源锁断言 (7a506ede2e)
- 🚀 新功能/改进:/api/chat/agent/stream 切本地执行——顺带修复 uuid 列失效的存量 500 (6fcca14c81)
- 🚀 新功能/改进:设备执行面结构化上屏,对齐 TRAE 三端任务视图 (2e6b7791e9)
- 🔧 工程/其他:G-17 运营内容工具显示名五语言(21 键,含修复 9 枚存量键缺失) (f6fb6e8a3a)
- 🚀 新功能/改进:/ws/agent/chat 本地执行接积分预扣/结算 + 会话历史落库 (ed5a640e7)
- 🐞 修复:本地执行人格改走 system_prompt 置顶注入（messages 仅对话，避免被注入链覆盖） (3cbf0ccafa)
- 🚀 新功能/改进:/ws/agent/chat 切本地 LLM 执行，完全弃用 Agent 后端（人格取 agent_prompt，历史进程内维护） (1fa02efdf2)
- 🔧 工程/其他:accept provenance watermark on MCP 2026 test (9d57f17940)
- 🚀 新功能/改进:hybrid lexical + BM25 scoring, golden 49/49 and natural 48/48 unchanged (56119149ad)
- 🚀 新功能/改进:native tool protocol, PTC writable bindings, MCP 2026 stateless HTTP, depth 5 (ede83556ce)
- 🔧 工程/其他:合并远端词条后重生成派生包 (9f24f12208)
- 🐞 修复:历史版本下载文件名带原文件名 (c82e834c24)
- 🚀 新功能/改进:文件版本链 —— 修订稿存为新版本 + 历史回读 (8df05b1ec1)
- 🚀 新功能/改进:主 AI 主动发起修订 —— document.revise 命令 + 附件登记簿 (24ef7e05cc)
- 🚀 新功能/改进:修订稿保存后文档中心即时刷新 (ae0fab6175)
- 🚀 新功能/改进:修订稿保存支持选项目 —— 对话附件也能存进文档中心 (29bc7f6d3d)
- 🐞 修复:修订面板窄屏默认单栏 —— 手机不再横向溢出 (efe0c1aa7f)
- 🚀 新功能/改进:修订稿保存回文档中心 —— 按项目上传,原文件不动 (1a19c8dd86)
- 🚀 新功能/改进:修订逐处导航 —— 上一处/下一处 + 当前处高亮 (683ef907dd)
- 🚀 新功能/改进:修订差异行内高亮 —— 只标真正改动的那几个字 (6c6285775c)
- 🚀 新功能/改进:多轮修订(在此稿上继续)+ 对话入口接线锁 (4f765bcb26)
- 🚀 新功能/改进:对话侧反向驱动文档修订 —— 附件卡一键出稿 + 同一套双栏/接受驳回/导出 (b6c7b39bd3)
- 🚀 新功能/改进:文档 AI 修订稿 —— 双栏差异对比 / 逐处接受驳回 / 原格式导出 (e85f7b2d35)
- 🐞 修复:skill-market 余下 2 处 shadow-xl + BankCard R3 配对成文 (3b3c28d33a)
- 🐞 修复:补齐五语键集并清偿 Web 存量测试壳 (7f5017c93b)
- 🔧 工程/其他:补 DevicesScreen 双端屏水印 (9de584564b)
- 🔧 工程/其他:同步自动维护 README 与移动端路由生成物 (0dddd1cb31)
- 🐞 修复:emoji 清偿/shadow 唯一源收口/市场族墨档 hover/CTA 配对违规族(逐页分析第五批) (cf68d4ed85)
- 🚀 新功能/改进:内容复盘展开平台贡献与直达链接 (8063f7f719)
- 🚀 新功能/改进:文件级 diff 审批(G4)+ macOS 执行器宿主 (78f76b29cc)
- 🚀 新功能/改进:AA 详情补首答案 token、缓存写入价格与分钟级耗时 (f6bfafd679)
- 🚀 新功能/改进:买家退款申请与运营审核闭环 (2b2a17387d)
- 🐞 修复:面板对话接通 Agent v3/chat，补 agent_id 解析、OAuth 鉴权与 SSE 事件名 (7583ac9020)
- 🐞 修复:终端等待提示带 prompt 占位并补推理默认档五语 (f574c8c8e8)
- 🔧 工程/其他:收口 13 个存量失败套件（动态高亮/胶囊/守卫/移动路由/权限） (d7397b8672)
- 🚀 新功能/改进:wire full AA metrics and LMArena categories (b36cab4f64)
- 🚀 新功能/改进:内容复盘合并标签显示重复发布次数 (4a4fbf24c9)
- ⚡ 性能:部分重复检索只补新 schema，11 次累计 10870B→6588B (4b976e8913)
- 🔧 工程/其他:固定 48 条自然说法检索回归 (7d0c267c8b)
- 🚀 新功能/改进:中文检索补意图词与短语兜底，自然说法 hit@1 97/97 (5610e6f914)
- 🚀 新功能/改进:内容复盘按同题同日跨平台聚合，保留平台明细 (a8baa95b75)
- 🐞 修复:补导航五项/终端标题/选区/回合过期/审核目标/额度链接五语 (cfe1e28d1e)
- 🐞 修复:指标回收按上次采集时间轮转，未采优先，避免老内容被新内容饿死 (9cb8988ad1)
- 🔧 工程/其他:通知权限门补稳定 t/setter 并认两次补拉 (19e2421b37)
- 🔧 工程/其他:两个发送用例补 canSendReferences 等引用门导出 (b3dc39e76a)
- 🚀 新功能/改进:卖家账户对账与佣金缺口标记 (839b9258ea)
- 🚀 新功能/改进:能力模式拒绝补结构化归因 code-mode/mode-deny (9f5f31c9e1)
- 🔧 工程/其他:扫码弹窗 lucide mock 补 Import 图标 (4c623a816e)
- 🐞 修复:web 五语补 HR 考勤同步面板 14 键 (ee50993af7)
- 🚀 新功能/改进:指标回收心跳进 scheduler 状态，生产可验证后台循环 (343abf68df)
- 🐞 修复:agents 工作台状态色对齐 + orchestration 亮色档 + 证书描边角色化 + edu 族暗色遗漏补齐(逐页分析第四批) (0b087e5330)
- 🚀 新功能/改进:能力模式执行闸, 提示面白名单同时约束执行面 (95e2eb91c3)
- 🚀 新功能/改进:作者收益页接入提现入口 (7312a30f8a)
- 🔧 工程/其他:面板契约对齐现代词包与 19 例全绿 (8a6385ed63)
- 🐞 修复:清偿他席收尾后释放的 3 文件 4 处描边旧名 (08b2892d33)
- 🐞 修复:受限模式边界修正, 白名单写真实工具名, no-shell 按族禁执行 (1a1a6f6f7b)
- 🐞 修复:作者收益页兼容旧接口滚动期 (7a91425a00)
- 🔧 工程/其他:补测试溯源水印头 (7022e81b0b)
- 🐞 修复:指标回收失败任务冷却，避免占住队首饿死后续内容 (332471ebf0)
- 🐞 修复:web 五语补 wallboard 142 键并对齐号池读数为密钥口径 (fa785a1582)
- 🐞 修复:exempt public leaderboard metrics from token masking (6810e33782)
- 🚀 新功能/改进:作者收益净值与退款明细 (6b060cf69c)
- 🔧 工程/其他:连接器回调断言对齐 query 参数实际形态 (2a60643e0b)
- 🚀 新功能/改进:中文动作词别名补齐, 同族工具靠动词分流 (ac13bae750)
- 🐞 修复:web 五语补 SMS 运营七块词包并校失败态断言 (08eb81603a)
- 🔧 工程/其他:watermark csdn verifier test (54bee58c9c)
- 🐞 修复:AI 模型抽屉时间窗筛选钮去 h-7 等值覆盖 (f9c8926054)
- 🔧 工程/其他:暂存钮断言对齐按分组判定的真实 handler (3f19e16938)
- 🚀 新功能/改进:verify csdn public article with browser fallback (b919d269f9)
- 🔧 工程/其他:kind 徽标断言对齐 camelCase 词键 (237fe597e4)
- 🐞 修复:web 五语补预测编辑开关两键 (f99fc74386)
- 🐞 修复:authoritative sync falls back to HTTPS_PROXY (8b877df2ac)
- 🔧 工程/其他:同步自动维护 README 与移动端路由生成物 (0dddd1cb3)
- 🚀 新功能/改进:AA 详情补首答案 token、缓存写入价格与分钟级耗时 (f6bfafd67)
- 🚀 新功能/改进:wire full AA metrics and LMArena categories (b36cab4f6)
- 🚀 新功能/改进:内容复盘合并标签显示重复发布次数 (4a4fbf24c)
- ⚡ 性能:部分重复检索只补新 schema，11 次累计 10870B→6588B (4b976e891)
- 🔧 工程/其他:固定 48 条自然说法检索回归 (7d0c267c8)
- 🚀 新功能/改进:中文检索补意图词与短语兜底，自然说法 hit@1 97/97 (5610e6f91)
- 🚀 新功能/改进:内容复盘按同题同日跨平台聚合，保留平台明细 (a8baa95b7)
- 🐞 修复:补导航五项/终端标题/选区/回合过期/审核目标/额度链接五语 (cfe1e28d1)
- 🐞 修复:指标回收按上次采集时间轮转，未采优先，避免老内容被新内容饿死 (9cb8988ad)
- 🔧 工程/其他:通知权限门补稳定 t/setter 并认两次补拉 (19e2421b3)
- 🔧 工程/其他:两个发送用例补 canSendReferences 等引用门导出 (b3dc39e76)
- 🚀 新功能/改进:卖家账户对账与佣金缺口标记 (839b9258e)
- 🚀 新功能/改进:能力模式拒绝补结构化归因 code-mode/mode-deny (9f5f31c9e)
- 🔧 工程/其他:扫码弹窗 lucide mock 补 Import 图标 (4c623a816)
- 🐞 修复:web 五语补 HR 考勤同步面板 14 键 (ee50993af)
- 🚀 新功能/改进:指标回收心跳进 scheduler 状态，生产可验证后台循环 (343abf68d)
- 🐞 修复:agents 工作台状态色对齐 + orchestration 亮色档 + 证书描边角色化 + edu 族暗色遗漏补齐(逐页分析第四批) (0b087e533)
- 🚀 新功能/改进:能力模式执行闸, 提示面白名单同时约束执行面 (95e2eb91c)
- 🚀 新功能/改进:作者收益页接入提现入口 (7312a30f8)
- 🔧 工程/其他:面板契约对齐现代词包与 19 例全绿 (8a6385ed6)
- 🐞 修复:清偿他席收尾后释放的 3 文件 4 处描边旧名 (08b2892d3)
- 🐞 修复:受限模式边界修正, 白名单写真实工具名, no-shell 按族禁执行 (1a1a6f6f7)
- 🐞 修复:作者收益页兼容旧接口滚动期 (7a91425a0)
- 🔧 工程/其他:补测试溯源水印头 (7022e81b0)
- 🐞 修复:指标回收失败任务冷却，避免占住队首饿死后续内容 (332471ebf)
- 🐞 修复:web 五语补 wallboard 142 键并对齐号池读数为密钥口径 (fa785a158)
- 🐞 修复:exempt public leaderboard metrics from token masking (6810e3378)
- 🚀 新功能/改进:作者收益净值与退款明细 (6b060cf69)
- 🔧 工程/其他:连接器回调断言对齐 query 参数实际形态 (2a60643e0)
- 🚀 新功能/改进:中文动作词别名补齐, 同族工具靠动词分流 (ac13bae75)
- 🐞 修复:web 五语补 SMS 运营七块词包并校失败态断言 (08eb81603)
- 🔧 工程/其他:watermark csdn verifier test (54bee58c9)
- 🐞 修复:AI 模型抽屉时间窗筛选钮去 h-7 等值覆盖 (f9c892605)
- 🔧 工程/其他:暂存钮断言对齐按分组判定的真实 handler (3f19e1693)
- 🚀 新功能/改进:verify csdn public article with browser fallback (b919d269f)
- 🔧 工程/其他:kind 徽标断言对齐 camelCase 词键 (237fe597e)
- 🐞 修复:web 五语补预测编辑开关两键 (f99fc7438)
- 🚀 新功能/改进:结算账期与 CSV 结算单 (3b376c6c9)
- 🔧 工程/其他:撤销远端页零调用的 pip/restart 授权 (8581be931)
- 🐞 修复:authoritative sync falls back to HTTPS_PROXY (8b877df2a)
- 🔧 工程/其他:updater feed 契约对齐平台诚实收窄单 Windows (a46836e04)
- 🚀 新功能/改进:结算账期与 CSV 结算单 (3b376c6c9d)
- 🔧 工程/其他:撤销远端页零调用的 pip/restart 授权 (8581be9315)
- 🔧 工程/其他:updater feed 契约对齐平台诚实收窄单 Windows (a46836e040)
- 🔧 工程/其他:d33 用量读回契约补齐缓存两维 (6b7856cbcb)
- 🚀 新功能/改进:热使用并入揭示 LRU, 用过的延迟工具升为揭示 (fcc1c1747d)
- 🐞 修复:do not reject juejin id when detail api unavailable (9d2ae1f1af)
- 🔧 工程/其他:选择器契约对齐语音/OCR 无执行通道不展示 (6712241700)
- 🚀 新功能/改进:collect private bilibili metrics via creator web (563e667f06)
- 🚀 新功能/改进:结算汇总与退款扣回落账 (9fa0723ea3)
- 🚀 新功能/改进:tool_search 重复检索不重发 schema, 空结果补近名落点 (21f4b2dc09)
- 🐞 修复:examplesTip 五语改为可点击站内链接富文本 (e2c7bd1705)
- 🔧 工程/其他:labels 注入契约接受模板键的 t.raw 取词 (86461ffd10)
- 🐞 修复:web 词包补齐队列拒绝三新因五语 (646b42d087)
- 🐞 修复:补 ai-draft 语气 chip 选中态描边(f7ab33e19 重放遗漏的一处) (66be3a4b92)
- 🐞 修复:verify juejin article_id belongs to current publish (87cbaf3837)
- 🚀 新功能/改进:未知工具建议器补编辑距离档,单点错拼 top3 从 18.8% 到 100% (e3ac2bed10)
- 🐞 修复:/en 标签回首页,并对齐 /agents 主导航名 (229dae3e2e)
- 🐞 修复:补财务自动化七目标五语标签 (1bee55512c)
- 🐞 修复:补齐签到失败五语词条并清 eduCoursesPage 孤儿键 (adf08ea47c)
- 🚀 新功能/改进:tool_search 加相关性下限 0.5,只砍噪声不砍召回 (913c8e165e)
- 🚀 新功能/改进:管理员交易列表与退款后台 (a761de9105)
- 🐞 修复:掘金 collect_count 是收藏，不冒充转发 (f95bfd7639)
- 🚀 新功能/改进:接入掘金与 CSDN 公开指标，内容复盘覆盖主阵地 (13d70139cd)
- 🐞 修复:聊天族 7 处 + RN 端 8 处 + 原生 confirm 清偿 3 处(逐页分析第三批) (897de60752)
- 🐞 修复:dist 启动改用仓内 tsx loader，修复 workspace 源码入口 ERR_MODULE_NOT_FOUND (b280412777)
- 🐞 修复:run-ai 独立入口也做契约收敛，端口被野实例占住时不再直接让位 (ea08ef2b4b)
- 🚀 新功能/改进:管理员退款与安装态回收 (90d472a46c)
- 🚀 新功能/改进:工具名解析扩到传输包装(functions./mcp__server__/_tool) (8f75117e7f)
- 🐞 修复:uvicorn 绑端口失败的静默挂起也纳入回收（父活满 10 分钟无监听即收） (360236cdd4)
- 🐞 修复:去重 publish:submit 权限标签 (79074c31ed)
- 🔧 工程/其他:重封根护栏清单到 3e214ca guardian-runner (9b9f1afc30)
- 🐞 修复:回收零 CPU 的卡死 pytest 僵尸 (77d3044db0)
- 🚀 新功能/改进:tool_search 揭示面加 6000B 预算与 LRU 回收 (51f2dee10b)
- 🚀 新功能/改进:作者分成接入可提现佣金 (d2c37764b9)
- 🐞 修复:回收不占端口的 uvicorn 僵尸，杜绝验收桩起废了还占内存 (cad44a6a08)
- 🐞 修复:监测总览批量取快照，保留生产热修 (608d9f3125)
- 🔧 工程/其他:F-306 路由面改钉缺 workspacePath 400 (0066ffe5aa)
- 🐞 修复:主阵地只统计成功发布，排除失败重试 (6b932bca60)
- 🚀 新功能/改进:单次买断定价、购买扣款与作者分成账本 (5dabf44d51)
- 🐞 修复:生产端口重复实例自动收敛，杜绝旧实例不死新实例再起 (c334a858c3)
- 🚀 新功能/改进:权威榜服务端定时刷新与三榜自动抓取 (1485e78d50)
- ⚡ 性能:监测总览改单条 SQL 批量取指标与核验 (4c9e824418)
- 🐞 修复:固化生产适配器/反风控热修到最新主线 (7e58725ca6)
- 🐞 修复:自隐藏兜底补齐到 ai 启动器与回收器 (fab5dd1cd6)
- 🐞 修复:恢复 topContent 直取、成功率百分比与 dedupe 复盘 (3e214ca579)
- 🚀 新功能/改进:参数面检索(超时/偏移/行数/正则)+ 重落 SubagentSpawnBudget 类型(主干恢复 rc=0) (7e308a32dc)
- 🐞 修复:修死变体/轮播劫持/指示点塌缩与 wallet·connectors 文案与弹层层级 (8d8435d558)
- 🐞 修复:压制判据补齐 @ihui/ 包作用域形态 (af65799b37)
- 🔧 工程/其他:归档计划任务隐藏包装配置并补窗口守卫落地脚本 (3c2b799b38)
- 🚀 新功能/改进:接入 329 跨端路由契约门 (846701dcb3)
- 🐞 修复:收口 4 条未映射 Web 路由（all/assets/publish 两页） (bb41456056)
- 📚 文档:决策账重编号(十三),标注旧 34 条读数已被 45 条取代 (356e896a90)
- 🔧 工程/其他:补回账本价格文件水印头 (ac05603845)
- 🐞 修复:生产栈窗口彻底静默并自动回收残留 (d2bc23530e)
- 🚀 新功能/改进:业务四族默认延迟(40 枚/10,103B 移出常驻面)+ 业务域词法桥;经济学口径改真实 151 枚 (7227d6f9ae)
- 🚀 新功能/改进:snapshot unit price and amount in publish usage ledger (a4e496ce22)
- 🐞 修复:恢复生产自动指标回收并补快照索引 (c564bdcdf2)
- 🚀 新功能/改进:snapshot unit price and amount in publish usage ledger (9b7da675f8)
- 🐞 修复:恢复生产自动指标回收并补快照索引 (2d3c9a457a)
- 🐞 修复:read usage ledger from primary db for read-your-writes (1b556b04b6)
- 🚀 新功能/改进:add independent publish API usage ledger with developer query UI (0ea2c7654a)
- 📚 文档:同步 README 提交记录 (3a988cc196)
- 📚 文档:对外读数只写模型官方名,不写接入平台/网关名 (64e91649e4)
- 🐞 修复:面板改用 WS 短期票并透传上游失败原因 (c843cdcfc4)
- 🔧 工程/其他:合流后补回水印头(29 路径),与工作树逐字节一致 (c12bd162e0)
- 🐞 修复:显式声明 tslib，修复 echarts-for-react 构建解析 (d7854a60d5)
- 🚀 新功能/改进:每30分钟自动补采指标，失败不写0快照 (f0f741406b)
- 🚀 新功能/改进:中文检索二元组+词法桥;补回被删的检索质量用例;types 增 SubagentSpawnBudget (77c02d0949)
- 🐞 修复:还原因 sync-converge 丢弃的未跟踪模块(88 路径),main 恢复可编译;feat(tool-search): 中文检索二元组+词法桥 hit@5 34/34 (c127fcf0f1)
- 🐞 修复:WS 聊天改用 Chat v3 接口与 additional_messages (ce5ac9741a)
- 🐞 修复:用量最近时间按毫秒比较 (656eefb9de)
- 🚀 新功能/改进:接入 LMArena/AA/OpenRouter 权威模型榜 (9f089a703a)
- 🚀 新功能/改进:发布能力计费标记与开放调用计量 (924d77101d)
- 🐞 修复:成功率按百分比口径，复盘改单条SQL取数，补权限标签 (1c80b00b3c)
- 📚 文档:对外读数只写模型官方名,不写接入平台/网关名 (2cd21ca5cc)
- 📚 文档:同步 README 提交记录 (432eb92a11)
- 📚 文档:记录 b410e589f6 深链修复提交 (edcf7f3ecb)
- 🐞 修复:修复子包深链首帧空白并更新验收证据 (b410e589f6)
- 📚 文档:对外读数只写模型官方名,不写接入平台/网关名 (060b742614)
- 🐞 修复:API Key 发布代理补签内部 JWT (71a7c23104)
- 🐞 修复:补齐 publish:submit 权限点标签映射 (6041210595)
- 🐞 修复:清两端样式守门存量——描边旧名/圆角档/按钮高度/图标语义/emoji/阴影命名/按压反馈/原生弹窗 (f7ab33e19f)
- 📚 文档:同步 README 最近提交记录 (0a848fcc62)
- 🚀 新功能/改进:AI 面板接入 Agent 智能体联调与 OAuth WS (ce6dbc86a2)
- 📚 文档:更新 dist 版 weapp 体积与 CSS 门读数 (824237c9a2)
- 🐞 修复:恢复 sql.js 与 exceljs 类型边界 (57fa358590)
- 📚 文档:记录 H5 验收提交与生产边界 (1c591fe2b9)
- 🐞 修复:修复确认弹层 0 宽,补真实指针验收与成功态 (bf15f38a38)
- 🚀 新功能/改进:expose publish task API to scoped API keys (453e6c113a)
- 🚀 新功能/改进:expose publish task API to scoped API keys (4244d1756f)
- 🐞 修复:内容复盘按任务平台去重，避免重试文章重复占榜 (84aef5b5e5)
- 🐞 修复:decode JSONB fields before retry target matching (6bc3a842bc)
- 🚀 新功能/改进:文档全文预审一键生成结论并交主 AI 行动 (2c02cd4097)
- 🚀 新功能/改进:用 Taro H5 完成提现验收并补确认宿主/费用文案 (e684f740ac)
- 🐞 修复:restore PublishResult error_kind and block restricted accounts (0454bede78)
- 🐞 修复:restore PublishResult error_kind and block restricted accounts (4259180846)
- 🐞 修复:ai-service 改用 pythonw + cmd 重定向启动，自愈补位不再弹控制台且日志持续写盘 (b9b90d98ab)
- 🚀 新功能/改进:conformance 读数进 CI;30 条对话黄金接指标面(30/30 + 三层 E2E 30/30) (5bca2fc05d)
- 🚀 新功能/改进:内容复盘下钻到单篇，按阅读播放排前五 (07bf0b900e)
- 🚀 新功能/改进:指标面补 CLI 重渲染与工具错误维;真模型档记录为上游受限 (01f303cab9)
- 🐞 修复:自愈重启前轮转日志，避免重启覆盖 ai-prod/api-prod 历史 (e4457a83ff)
- 🐞 修复:修复合并后 AnnotationAnchor 类型断言 (93c867450b)
- 🚀 新功能/改进:空会话直达任务中心 + 默认工作区权限收口 (d0d65f5a62)
- 🐞 修复:批量交接锚点转换补 unknown 中间态，修复 next build 类型检查 (38a0c0a380)
- 🐞 修复:批注锚点显式经 unknown 断言，修复 clean-build TS2352 (76c1986e46)
- 🚀 新功能/改进:公众号/小红书指标采集接入，指标汇总覆盖 7 平台 (80eb4b967e)
- 🚀 新功能/改进:接入 OAuth JWT 长期凭据，修复 jose v6 私钥与过期时间缓存 (48421336ef)
- 🐞 修复:恢复验收面板引用（组件已由 origin 补齐） (bd3b06f1f1)
- 🐞 修复:移除 publish monitor 对不存在 AcceptancePanel 的引用，修复生产构建 (89bbb0faee)
- 🐞 修复:补入验收面板文件，修复 clean-build 缺文件 (aaf0fcf6cc)
- 🐞 修复:账号池 cookie 按域还原，修复非知乎平台未登录；新增抖音/百家号/小红书指标采集 (9fa2b9df57)
- 🚀 新功能/改进:全部 AI 预审结论一键交给主 AI；409 业务错误不再重试 (88e2cafe94)
- 🚀 新功能/改进:指标面落地——通过率之外第一次有轮次/token/p50-p99/失败分类 (7cd53cc6f8)
- 🚀 新功能/改进:add public HumanEval leaderboard page and executors (dce936537f)
- 🚀 新功能/改进:首页接上调度状态与 7 天复盘 (8d302cb428)
- 🚀 新功能/改进:入口收敛三项 + 指标回流多平台 + 失败自愈 (60d8e877f3)
- 🐞 修复:配置哈希剥离轮换签名 URL，避免重复写快照 (3b6fba1063)
- 🐞 修复:同段落多条 AI 批注 pin 竖排偏移,避免重叠不可点 (6278a1048e)
- 🐞 修复:DOCX 预审按段落上限分块,避免 118 段并成单 pin (e3879acc5e)
- 🚀 新功能/改进:全量接入 BotInfo 参数并打通管理端/公开端三端展示 (c7156a3e3e)
- 🐞 修复:修复 sql.js/exceljs 既有 typecheck 报错 (fc33ab0c00)
- 🐞 修复:未应答的同文用户消息按 pending turn 折叠，堵住失败重发重复 (22f2b00094)
- 🚀 新功能/改进:DOCX 段落/XLSX 单元格 AI 全文预审与页内 pin (3d52f0204c)
- 📚 文档:conformance 由 unknown 转 ok 已闭环,记判断沿革与一次漏问 (e79a0d113a)
- 🐞 修复:发布门体与其配套测试(逐字节等于暂存内容),解开 conformance 两代死锁 (164d9473c3)
- 📚 文档:补 RN 只读过滤回归用例与 19/19 (6d02c92294)
- 🔧 工程/其他:RN 提现选卡过滤历史只读投影卡 (40cb38b647)
- 📚 文档:补提现选卡 readOnly 过滤回归用例与 E2E 4/4 (7a42fd5d51)
- 🔧 工程/其他:覆盖提现页过滤历史只读投影卡 (099a6b952e)
- 🐞 修复:折叠带 id 的同文重复用户消息，堵住 A4 顺序回退 (9fa0fad59d)
- 🔧 工程/其他:按 c0e9 入库面重封 guardian-runner 清单 (db7d00e545)
- 📚 文档:修正 BankCard 收口口径的 origin/main 表述 (c0e9d3c44c)
- 📚 文档:补 BankCard 数据库锁、RN 提现与生产并发复验 (5b294a2a3a)
- 🚀 新功能/改进:工具面经济学第一次有读数(4 passed)+ 决策账记录 (4d6f13b6ae)
- 🚀 新功能/改进:排期执行可观测 + 历史任务自动刷新 (1bc5b3925c)
- 🐞 修复:补 4 道门的射程声明(门 23 全量 / 280·325·326 结构性豁免) (c072928f7d)
- 🐞 修复:Web 提现过滤历史只读投影卡，并修 @ihui/types 发布构建的 DOM 全局类型 (f03d92b6cb)
- 📚 文档:计划文档补收口状态,消掉 20/5/18 与 43/0/0/1 的过期读数差 (a2e808c651)
- 🐞 修复:keep auth bootstrap ready after panel remount (7ff816dcd7)
- 🐞 修复:已登录发送不再被 auth ready 静默吞掉 (572f80e137)
- 🚀 新功能/改进:真实注册表 127 枚工具全量扫掠 + 决策账补全量证据 (e7597fc825)
- 🐞 修复:RN/小程序提现接已绑定银行卡，提交改走 bankCardId 契约 (8077b15981)
- 🚀 新功能/改进:补 Drawer 静态菜单与 VIP JSAPI 支付 (4d2554d1b4)
- 📚 文档:第十节 可证收口核验 + 两个未决问题结案 (b6b9961d11)
- 🐞 修复:服务端折叠竞态重复的用户消息，保证同一轮 user→assistant 顺序 (26afbef9da)
- 🐞 修复:BankCard 写操作升级为数据库事务级 advisory lock，补跨进程并发验收 (73121f8036)
- 📚 文档:W4-14 验证状态转为 16/16 绿（cost-guard 复跑通过） (918682bfa0)
- 📚 文档:第八节 W4-14 读数更新 —— 已于 11-28 整链落地 (d7881ff13a)
- 🐞 修复:修掉弹窗右上方孤立的 CF 验证窗，并把一次性 token 复用连根拔起 (9bab44e72e)
- 🚀 新功能/改进:44 条基线固化 + 棘轮锁（--check / --write-baseline） (9d57dd80da)
- 📚 文档:记录生产 HEAD=d0a5f97e 与新版 E2E 3 passed/testID 复验 (c76f6a772e)
- ♻️ 重构:AI handoff 自动发送在引用落位后直接提交 (d722e37d66)
- 🚀 新功能/改进:AI 预审结论交给主 AI 后自动发送 (6db99084ec)
- 🐞 修复:补齐社区/导航文案键并让 RN 社区卡片消费真实封面 (83a76578ca)
- 📚 文档:补记 d0a5f97e 提交回执与收口边界 (5d48a03f0c)
- 🚀 新功能/改进:BankCard 已登录 E2E + 提现选卡 + OpenAPI/路由契约全量收口 (d0a5f97e4a)
- 🚀 新功能/改进:草稿生成后直达那一条待确认任务 (f419a2e184)
- 📚 文档:第九节 —— 44 条基线全送达与 19 条判据失真的复盘 (5f7d83cf91)
- 🚀 新功能/改进:B2-04/B4-11/B4-12 三条真缺补齐 —— 基线 44 条全送达 (e7d455cb06)
- 🔧 工程/其他:补齐一句话出稿文件的来源水印 (49d7b9802c)
- 🐞 修复:P0-2/B3-01 转 present —— 两条都是判据钉对方词表 (a12153d2a0)
- 🐞 修复:RN↔小程序 10 个手写页全部改壳承载，坐实 hosted=260/hand=0/100% (0fe1e59473)
- 🚀 新功能/改进:单次买断定价、购买扣款与作者分成账本 (5dabf44d5)
- 🚀 新功能/改进:权威榜服务端定时刷新与三榜自动抓取 (1485e78d5)
- ⚡ 性能:监测总览改单条 SQL 批量取指标与核验 (4c9e82441)
- 🐞 修复:自隐藏兜底补齐到 ai 启动器与回收器 (fab5dd1cd)
- 🐞 修复:恢复 topContent 直取、成功率百分比与 dedupe 复盘 (3e214ca57)
- 🚀 新功能/改进:参数面检索(超时/偏移/行数/正则)+ 重落 SubagentSpawnBudget 类型(主干恢复 rc=0) (7e308a32d)
- 🐞 修复:修死变体/轮播劫持/指示点塌缩与 wallet·connectors 文案与弹层层级 (8d8435d55)
- 🐞 修复:压制判据补齐 @ihui/ 包作用域形态 (af65799b3)
- 🔧 工程/其他:归档计划任务隐藏包装配置并补窗口守卫落地脚本 (3c2b799b3)
- 🚀 新功能/改进:接入 329 跨端路由契约门 (846701dcb)
- 🐞 修复:收口 4 条未映射 Web 路由（all/assets/publish 两页） (bb4145605)
- 📚 文档:决策账重编号(十三),标注旧 34 条读数已被 45 条取代 (356e896a9)
- 🔧 工程/其他:补回账本价格文件水印头 (ac0560384)
- 🐞 修复:生产栈窗口彻底静默并自动回收残留 (d2bc23530)
- 🚀 新功能/改进:业务四族默认延迟(40 枚/10,103B 移出常驻面)+ 业务域词法桥;经济学口径改真实 151 枚 (7227d6f9a)
- 🚀 新功能/改进:snapshot unit price and amount in publish usage ledger (a4e496ce2)
- 🐞 修复:恢复生产自动指标回收并补快照索引 (c564bdcdf)
- 🚀 新功能/改进:snapshot unit price and amount in publish usage ledger (9b7da675f)
- 🐞 修复:恢复生产自动指标回收并补快照索引 (2d3c9a457)
- 🐞 修复:read usage ledger from primary db for read-your-writes (1b556b04b)
- 🚀 新功能/改进:add independent publish API usage ledger with developer query UI (0ea2c7654)
- 📚 文档:同步 README 提交记录 (3a988cc19)
- 📚 文档:对外读数只写模型官方名,不写接入平台/网关名 (64e91649e)
- 🐞 修复:面板改用 WS 短期票并透传上游失败原因 (c843cdcfc)
- 🔧 工程/其他:合流后补回水印头(29 路径),与工作树逐字节一致 (c12bd162e)
- 🐞 修复:显式声明 tslib，修复 echarts-for-react 构建解析 (d7854a60d)
- 🚀 新功能/改进:每30分钟自动补采指标，失败不写0快照 (f0f741406)
- 🚀 新功能/改进:中文检索二元组+词法桥;补回被删的检索质量用例;types 增 SubagentSpawnBudget (77c02d094)
- 🐞 修复:还原因 sync-converge 丢弃的未跟踪模块(88 路径),main 恢复可编译;feat(tool-search): 中文检索二元组+词法桥 hit@5 34/34 (c127fcf0f)
- 🐞 修复:WS 聊天改用 Chat v3 接口与 additional_messages (ce5ac9741)
- 🐞 修复:用量最近时间按毫秒比较 (656eefb9d)
- 🚀 新功能/改进:接入 LMArena/AA/OpenRouter 权威模型榜 (9f089a703)
- 🚀 新功能/改进:发布能力计费标记与开放调用计量 (924d77101)
- 🐞 修复:补齐社区/导航文案键并让 RN 社区卡片消费真实封面 (57dde470c2)
- 🚀 新功能/改进:B2-08 动词面 —— ls/cat/glob/stat 的纯判据规划层 (0c362fc8f7)
- 🚀 新功能/改进:站内消息详情与通知中心新增删除入口 (032de98785)
- ♻️ 重构:彻底清除旧平台残留命名，头像与协议前缀统一归并 (e6ef2b9c28)
- 🚀 新功能/改进:22 枚存量工具补齐显示名 + 五语言 Activity 词条 (5dcc1f48df)
- ♻️ 重构:撤掉 J6 并集取巧,委托集回归职责单一 (72dfbd20bf)
- 🐞 修复:J6 第三面正式化 —— 免工作区委托入判据,并新增 J17 双豁免互斥 (9b3d74d27b)
- 🐞 修复:补齐运营内容工具执行器，修复 web 构建类型引用 (9441864d56)
- 🐞 修复:补齐 executeAdminContentTool/toolAdminContent，修复 web 构建导出缺失 (47d66ee8f6)
- 🔧 工程/其他:工具别名把检索 Top-5 从 83% 拉到 100%（Top-1 73%） (9e950a7220)
- 🔧 工程/其他:BM25 工具检索基线（100 条金标 Recall@5 83%） (65f27f0a98)
- 🔧 工程/其他:工具调用评测基线（156 工具审计 + 100 条金标 + 打分器） (a2338482b5)
- 📚 文档:更新最近变更记录 (ff2a1fe549)
- 🐞 修复:恢复被误删的 Agent 面板组件，修复 Turbopack 缺模块 (1ec6db670b)
- 🚀 新功能/改进:权威榜主榜按覆盖阈值排序，全榜厂商真实 logo (22f5262d7f)
- 🐞 修复:device pair 合并全局 --api-url;chore(desktop): 0.1.97 版本对齐 (2696f32e8a)
- 🔧 工程/其他:删除旧平台面板残留文件 (a71db13516)
- 🔧 工程/其他:移除旧智能体平台专属页面与组件，统一归并到智能体体系 (837b1a4318)
- 🚀 新功能/改进:作者月度结算参考与无成交展示 (b9b7b9e407)
- 🚀 新功能/改进:桌面任务推理与计划步骤端到端上屏 (0d4bc7bf2c)
- 🐞 修复:心跳间隔 15s 收紧到 10s，避开 EdgeOne 15s 空闲断流 (0fa89e1a18)
- 🐞 修复:设备执行器收尾兜底最终助手正文，避免非流式回包留下空气泡 (87881585ef)
- 🐞 修复:原生 confirm 存量清偿 5 处 → useConfirm(§4 禁原生提示窗) (d82a881354)
- 🐞 修复:修齐记忆错误码词条、personalHub 归属与 ITCP 审批决策词 (107b1ebd63)
- 🐞 修复:技能市场退款弹窗 z-50→z-modal,避免被 AI 面板遮挡 (15e92e25ca)
- 🐞 修复:G-17 六工具可达性补正 + taro 离线语言包重生成 (cdd248b888)
- 🚀 新功能/改进:永久停用 Agent 平台集成（路由/同步/OAuth 全断） (d70a672dd1)
- 🐞 修复:SSE 开流即发首帧心跳，压掉 EdgeOne 15s 首包 524 (d2736df7b0)
- 🐞 修复:设备执行器收尾兜底最终助手正文，避免非流式回包留下空气泡 (ed58b22dc0)
- 🚀 新功能/改进:永久停用 旧平台 平台集成（路由/同步/OAuth 全断） (0ee0dd9282)
- 🐞 修复:SSE 开流即发首帧心跳，压掉 EdgeOne 15s 首包 524 (27ae918e07)
- 🐞 修复:设备请求带指纹并豁免机器链路 CSRF，修复 claim 过期参数序列化 (f18570b031)
- 🔧 工程/其他:新增 PostgreSQL 看门狗脚本 (01234419f9)
- 🐞 修复:本地执行改走内部系统票据，避免普通用户被 ai-service 403 (dbbe3b3973)
- 🔧 工程/其他:PTC 类型 shim 补 provenance 头 自动跳钩:env-blocked (4f58b81340)
- 🐞 修复:ws-旧平台 计费引用提升到 try 外，修复 catch 作用域编译错误 (d0a49fcdfe)
- 🚀 新功能/改进:权威榜接入 9 个官方源并全量展示 (520f7888c4)
- 🚀 新功能/改进:/api/chat/agent/stream 切本地执行——顺带修复 uuid 列失效的存量 500 (6fcca14c81)
- 🐞 修复:validate MCP EMA and client-credentials config fields (3ec851205a)
- 🚀 新功能/改进:complete MCP auth extensions and real-model A/B comparison (069c549a5b)
- 🐞 修复:生产 API 启动优先使用已上线工作树 (2af920ca95)
- 🚀 新功能/改进:finish native tool loop, MCP 2026 extensions, and real-model A/B (cda68e9925)
- 🐞 修复:本地执行身份声明移至末尾（长 prompt 前置会淹没名称指令） (7d78cdd02d)
- 🚀 新功能/改进:RN 购买退款与统一账户钱包总览 (cd9fb63def)
- 🚀 新功能/改进:/ws/agent/chat 本地执行接积分预扣/结算 + 会话历史落库 (ed5a640e7e)
- 🐞 修复:设备 diff 五语补键并收口 旧平台 状态与 tab 结构守门 (5c7c01cdc3)
- 🚀 新功能/改进:执行面随会话实时互通(工具卡/计划/终端三端镜像) (9f1f58834e)
- 🐞 修复:本地执行人格补齐 bot 名称——旧平台 人格=名称+描述，缺名导致模型自称底层模型 (c447b3191e)
- 🐞 修复:本地执行 system 人格双写 + 结构化日志（定位 prompt 取值） (2b4d8e0774)
- 🚀 新功能/改进:/ws/agent/chat 切本地 LLM 执行，完全弃用 旧平台 后端（人格取 agent_prompt，历史进程内维护） (1fa02efdf2)
- 🐞 修复:面板对话接通 旧平台 v3/chat，补 agent_id 解析、OAuth 鉴权与 SSE 事件名 (7583ac9020)
- 🚀 新功能/改进:AI 面板接入 旧平台 智能体联调与 OAuth WS (ce6dbc86a2)
**2026-11-29**
- 📚 文档:移除OpenAPI中的旧平台路径与名称 (a972c8b0cb)
- 🔧 工程/其他:头像迁至文件CDN，移除项目内静态头像目录 (d5d392e062)
- 🐞 修复:成绩趋势筛选 chip 实高 34dp 兜到 36dp 可点下限 (b7e17bd4e2)
- 🐞 修复:驳回/失败按毛额退款，手续费不再蒸发 (2ad5065930)
- 🐞 修复:设备配对 --api-url 增加原始 argv 兜底，启动期版本门同步使用该地址 (97b9cda3ba)
- 🐞 修复:并发撞回单唯一索引返回 409 而非 500 (bffdabf550)
-->
- 🐞 修复:收窄运营内容工具名单 includes 的入参类型，修复 Web 构建 TS2345 (7f72e52fe)
- 🔧 工程/其他:隐藏集复验推翻别名 100% 结论；中英词典只改文档把 Top-5 做到 93.5% (5b5c139bd)
- 🐞 修复:结算月份边界按 ISO 字符串传参，修复作者结算 500 (feaf0cda2)
- 🐞 修复:macOS Universal tool-host 双架构编译 + lipo 合并 (d5b3d62c6)
- 🐞 修复:补齐 Agent 管理视图类型与运营工具清单类型 (8002d4adc)
- ♻️ 重构:彻底清除旧平台残留命名，头像与协议前缀统一归并 (e6ef2b9c2)
- 🐞 修复:补齐运营内容工具执行器，修复 web 构建类型引用 (480cc5374)
- 🐞 修复:出款参考扣除本月已提，避免重复付款 (29fb179d1)
- 🔧 工程/其他:工具别名把检索 Top-5 从 83% 拉到 100%（Top-1 73%） (401ba23f8)
- 🔧 工程/其他:BM25 工具检索基线（100 条金标 Recall@5 83%） (60e9c89d5)
- 🔧 工程/其他:工具调用评测基线（156 工具审计 + 100 条金标 + 打分器） (2ca4f07a0)
<!-- 守门脚本索引(自动生成,供守门 89 R4 点名)
check-aasa-public-health
check-acp-error-mapping
check-acp-method-registration
check-acp-three-end-contract
check-adapter-style-parity
check-adapter-wiring
check-admin-gate-consistency
check-agent-engine-parity
check-agent-event-parity
check-agent-status-vocabulary-parity
check-agents-doc-size
check-ai-panel-mount-guards
check-ai-task-background-reference
check-analytics-page-coverage
check-api-client-utf8
check-api-credential-prefix
check-api-endpoint-delta
check-api-failure-throw
check-api-key-leak
check-api-key-permission-labels
check-api-liveness
check-api-migration-completeness
check-api-route-uniqueness
check-api-routes
check-apk-abi
check-app-version-latest
check-architecture-policy
check-artifact-budget
check-asset-path-health
check-auth-cookie-domain-scope
check-auth-handler-registration-parity
check-auth-refresh-singleton
check-authorization-column-isolation
check-autonomy-invariants
check-autonomy-leg-health
check-background-task-type-parity
check-baseline-freshness
check-biz-day-single-source
check-bpe-encoding-parity
check-brand-email-channel
check-brand-foreground
check-button-border-color
check-button-text-wrap
check-bypass-landing-scope
check-capability-catalog
check-capability-field-not-client-supplied
check-capability-matrix
check-chat-element-coverage
check-ci-failure-triage-wiring
check-cli-i18n-parity
check-compaction-denominator
check-config-table-existence
check-crash-report-redaction
check-credential-health
check-credential-leak-in-message
check-credential-presence-bypass
check-cross-end-component-props-parity
check-cross-end-parity-drift
check-cross-end-route-contract
check-cross-end-screen-coverage
check-cross-end-spec-coverage
check-cross-store-parity
check-csrf-exemption-shape
check-db-blind-updatedat-set
check-db-migration-gaps
check-db-schema-drift
check-ddos-guard-wiring
check-dead-script-refs
check-declared-carriage
check-declared-outbound-routes
check-declared-shortcuts
check-dedupe
check-design-tokens-sync
check-desktop-cache-plaintext
check-desktop-event-wiring
check-desktop-installer-e2e
check-desktop-release-discovery-budget
check-dev-db-rotation-window
check-diagnostic-redaction
check-digest-name-reality
check-direct-backend-calls
check-dist-encoding
check-dockerfile-copy-paths
check-docs-public-health
check-doom-loop-parity
check-downloads-live-health
check-drizzle-journal-sync
check-e2e-coverage-gap
check-edu-arrears-single-source
check-egress-facts
check-egress-ip-drift
check-enum-default-widening
check-enum-fallback-terminal
check-error-attribution-single-source
check-error-code-coverage
check-error-code-not-text-matching
check-error-message-bounded
check-exemption-expiry
check-face-empty-guard-coverage
check-face-spec-hardcode
check-file-size
check-file-write-safety
check-format-support-parity
check-gate-face-discipline
check-gate-owner-declaration
check-gate-presence-exemption
check-gate-rot
check-gate-triggers
check-generated-pin-face
check-generator-resource-release
check-git-probe-headroom
check-git-read-timeout
check-grafana-metric-exists
check-guarded-write-affected
check-guardian-review-wired
check-hairline-separator
check-hand-migration-snapshot
check-head-recall-stock
check-head-typecheck
check-home-junctions
check-hook-audit-health
check-hook-chain-refs
check-host-timezone
check-hover-lift-single-source
check-husky-hook-form
check-i18n-cross-end-wording
check-i18n-messages-exist
check-i18n-namespace-passing
check-i18n-parity
check-icu-locale-support
check-identity-principal-source
check-image-placeholders
check-image-source-domains
check-immutable-guard
check-import-integrity
check-inbound-schema-strict
check-index-reverse-staged
check-index-unmerged-age
check-inline-back-button
check-input-border-var
check-input-focus-feedback
check-installer-assets
check-killer-parity-ends
check-knip-ratchet
check-landed-reverts
check-lesson-draft
check-like-wildcard-escape
check-line-split-parity
check-lint-staged-stdio-pin
check-list-cap-honesty
check-list-predicate-has-positive-proof
check-live-doc-duplicates
check-live-doc-merge-recall
check-live-doc-pathspec
check-live-doc-references
check-llm-provider-schema
check-load-state-loaded-marks
check-load-state-projection-parity
check-lock-manifest-consistency
check-lsp-language-table
check-mass-deletion
check-mcp-loopback-route-parity
check-memory-owner-binding
check-mention-engine-wired
check-metric-existence
check-migration-bookkeeping
check-migration-from-zero
check-migration-immutable
check-migration-ledger-drift
check-miniapp-build-artifacts
check-miniapp-chrome
check-miniapp-interaction-hygiene
check-miniapp-mirror-fidelity
check-miniapp-replace-antipattern
check-miniapp-shell-form
check-miniapp-taro-design-tokens
check-mirror-purge-intact
check-mjs-export-resolution
check-mjs-syntax
check-mobile-api-base-bake
check-mobile-download-leg
check-mobile-download-leg-cn
check-mobile-rn-style-parity
check-mobile-version-code
check-modal-keyboard-avoid
check-mode-permission-matrix
check-model-capacity-parity
check-money-display-single-source
check-monitor-alert-vocabulary
check-mrn-vitest-mock-alias-surface
check-mypy
check-native-title-tooltip
check-nativewind-status
check-nested-additional-properties
check-next-env-dist
check-no-conflict-markers
check-no-important
check-no-nested-git-sites-durability
check-no-visible-spawn
check-no-warm-border
check-origin-guard-liveness
check-orphan-deletion-refs
check-overlay-zindex
check-package-barrel-export
check-panel-datasource-wiring
check-panel-metric-exists
check-parent-pollution
check-percent-clamp-single-source
check-permission-lease-bounded
check-permission-mode-vocabulary
check-pkg-installable
check-plan-archive-monotonic
check-plan-claims-vs-head
check-plan-deferred-expiry
check-plan-dup-pointer-ratchet
check-plan-id-pool
check-plan-line-loss
check-plan-row-length
check-plan-sha-form
check-plan-sha-resolvable
check-plan-truncated-rows
check-plugin-manifest-integrity
check-pool-isolation
check-popover-trigger-data-state
check-port-registry
check-portal-fixed
check-principal-consumed
check-process-exit-attribution
check-prod-checkout-foreign-work
check-prod-dep-advisories
check-project-plan-size
check-provider-health-vocabulary
check-ps1-bom
check-public-admin-default
check-push-sync
check-pwsh-version
check-python-import-landed
check-qoder-session-sync-task
check-readme-recent-containment
check-readout-and-timer-hygiene
check-readout-no-break
check-redirect-target-origin-pinned
check-registry-sync-health
check-registry-worktree-superset
check-relay-capacity-zero
check-relay-queue-db-isolation
check-replacement-chars
check-retry-aliases
check-rich-anchor-renderer-single-source
check-rn-app-migration
check-rn-compat-coverage
check-rn-double-header
check-rn-global-css-sync
check-rn-host-shell-coverage
check-rn-interaction-hygiene
check-rn-interop-fn-style
check-rn-readout-cell
check-rn-type-floor
check-root-guard-consistency
check-root-guard-manifest-sync
check-rounded-overflow
check-ruff-python
check-safe-parse
check-screen-registration-sync
check-shadow-single-source
check-site-footer
check-skip-env-promise
check-slash-command-wired
check-sms-channel-health
check-solito-residue
check-sqlite-write-paths
check-sse-dispatch-parity
check-sse-frame-watermark
check-sse-no-blind-merge
check-sse-parser-parity
check-staged-artifacts
check-staged-deletions
check-staged-files
check-staged-files-count
check-staged-pollution
check-staged-resurrection
check-stale-baseline-sentinel
check-stale-copy
check-stale-dist
check-stale-revert
check-stale-stashes
check-style-key-consumption
check-subagent-permission-inherited
check-sweeper-liveness
check-tagsview-visual
check-tailwind-class-conflict
check-test-collection-runs
check-theme-prop-wiring
check-token-literal-debt
check-token-sync-registry
check-tool-activity-coverage
check-tool-arg-routing-identity
check-tool-arg-validation-wired
check-tool-contract-declared
check-tool-display-resolvable
check-tool-exec-budget
check-tool-family-registered
check-tool-name-display-coverage
check-tool-registry-integrity
check-tool-schema-projection
check-tracked-ignored
check-truncation-accounting
check-ts-ignore
check-turn-ordinal-lock
check-txn-cancel-boundary
check-typecheck
check-typography-face-coverage
check-ui-react-usage
check-ui-spec-mirror
check-uncommitted-age
check-upload-budget
check-v3-62-conversation-mount
check-verbatim-resurrection
check-version-drift
check-watermark-syntax
check-web-mp-route-carriers
check-web-portal-label-keys
check-web-rn-copy-parity
check-web-rn-gap-ratchet
check-web-rn-parity
check-web-rn-screen-parity
check-web-rn-style-tiers
check-web-tokens-sync
check-wire-strictness
check-word-table-resolvable
check-workflow-step-order
check-workspace-dep-links
check-worktree-dev-banned
check-worktree-link-integrity
check-write-owner-predicate
check-z-index-guard
check-zh-term-quality
scan-dead-i18n-keys
scan-desktop-dead-i18n-keys
scan-extension-dead-i18n-keys
scan-miniapp-taro-dead-i18n-keys
scan-mobile-rn-dead-i18n-keys
scan-web-dead-i18n-keys
- 🚀 新功能/改进:plan_tools 多意图检索与候选兜底 (5096ad20e)
- 🚀 新功能/改进:tool_search 检索缩候选与 invoke_tool 安全路由（默认关闭） (312f94010)
- 🔧 工程/其他:登记 328 判面为 auto(全量档 HEAD/索引档 staged) (012e44c6d)
- 🔧 工程/其他:重封清单对齐 guardian-runner/判据库 HEAD 内容(门 267) (3a5ac5ef7)
- 🐞 修复:2h/2i 全量档接受 --worktree 判面(空索引不再落未判定) (52205e052)
- 🐞 修复:修安装器配对标记/词法关键字取值/全量面 i18n 判面(门 61/243/2h/2i) (4dd895bcc)
- 🐞 修复:补 withdrawal_failure_audit journal + 重生成四端路由产物(门 49/105) (a7c4303a3)
- 🐞 修复:27 个基线外服务收口 updatedAt 盲写(门 198) (001e7093c)
- 🐞 修复:端内直连清零——PIP/Office/HR/资讯/benchmark 统一传输口(门 73) (1d3ea1a73)
- 🔧 工程/其他:重生成ui-routes派生产物 (c3c4b395e)
- 🔧 工程/其他:合并后补溯源水印并重生成小程序离线语言包 (05f1b7cb7)
- 🐞 修复:修复WS释放helper返回类型与hubTool窄化 (d1c39393b)
- ♻️ 重构:收口WS积分预检与释放异常处理，压平strict棘轮 (01c3448b0)
- ♻️ 重构:ask判定收口到权限唯一出口 (c246425f0)
- ♻️ 重构:会话标题搜索复用LIKE转义唯一出口 (25688875d)
- 🔧 工程/其他:同步RN令牌覆盖面派生块 (0289a82c1)
- ♻️ 重构:分元显示统一走shared formatPrice (5d62bf20e)
- 🔧 工程/其他:清理web五语180个零消费者死键 (a21905981)
- 🐞 修复:修正spawn导入位置并整理ruff导入顺序 (b5d3eb7c5)
- 🔧 工程/其他:重生成小程序离线语言包与CDN载荷 (f53ae39e9)
- 🔧 工程/其他:入库 Firebase Android 客户端配置，保证 CI/EAS 构建带 FCM (545c7a23d)
- 🚀 新功能/改进:统一移动端系统推送并补齐全部业务通知出口 (aa2400725)
- 🐞 修复:资产目录外置并降低Web构建并发 (1b60a5f84)
- 🚀 新功能/改进:/api/chat/agent/stream 切本地执行——顺带修复 uuid 列失效的存量 500 (6fcca14c81)
- 🚀 新功能/改进:/ws/agent/chat 本地执行接积分预扣/结算 + 会话历史落库 (ed5a640e7)
- 🚀 新功能/改进:/ws/agent/chat 切本地 LLM 执行，完全弃用 Agent 后端（人格取 agent_prompt，历史进程内维护） (1fa02efdf2)
- 🐞 修复:面板对话接通 Agent v3/chat，补 agent_id 解析、OAuth 鉴权与 SSE 事件名 (7583ac9020)
- 🚀 新功能/改进:AI 面板接入 Agent 智能体联调与 OAuth WS (ce6dbc86a2)
- 🐞 修复:恢复被误删的 Agent 面板组件，修复 Turbopack 缺模块 (1ec6db670b)
- 🚀 新功能/改进:永久停用 Agent 平台集成（路由/同步/OAuth 全断） (d70a672dd1)
- 🐞 修复:补齐 Agent 管理视图类型与运营工具清单类型 (8002d4adc)
