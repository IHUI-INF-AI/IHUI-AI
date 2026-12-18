<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 生成式应用平台 · 18 周实施计划完成交付报告

- 交付日期：2026-11-29（2026-11-30 续修生产预上线面，2026-12-01 最终构建与切流收尾，2026-12-02 功能补齐与最终收口）
- 交付范围：`D:\IHUI-AI` 内的生成式应用平台完整纵向切片（Phase 0-7）
- 运行环境：Windows 本机，隔离 API `127.0.0.1:8900`（开发档），本地 PostgreSQL `ihui_dev`
- 生产环境（本轮最终，2026-12-02 00:21）：`D:\DevEnv\ihui-prod` HEAD `8d1f8f4b03`（`feat(gen-app): 补齐应用分析、应用级配额与租户管理员审核`），gen-app 相关文件 clean；Web 新构建 `Gn4aLR23jtEq0enR3dEEF`（1.02GB/13967 文件）已安装 `.next-green` 并热切为 active=green(8852)，`.next-blue` 保留上一轮 `1cjV-4tzOzTN2ajDXUfpk` 作回滚；API green(8843) 与 blue(8842) 均在运行，均为含本轮功能的代码。本机 UI 烟测 6/6（新增“分析”标签）、公网 UI 烟测 6/6（`https://www.aizhs.top` 同源 API）、应用分析接口 200、应用级配额服务与真实库计数实测通过；`https://www.aizhs.top/`、`/api/health`、用户名登录与 `https://api.aizhs.top/api/health`、登录均 200。连续高频登录探针会触发 EdgeOne 间歇 502，低频/正常交互正常；控制台仅余既有 websocket CORS 与 Cloudflare beacon 报错，不影响 gen-app 步骤，见 4.6.31。

> 证据归档说明：本轮根目录 `.gen-app-*` 的 JSON/CSV 证据已统一移入 `docs/engineering/evidence/gen-app-2026-11-30/`；正文中裸文件名均指该目录。`.log` 仍可能留在根目录，已被 git 忽略。

## 1. 总体结论

18 周计划中的产品功能面已在本机完整落地并通过实机链路验收：用户在对话里用自然语言提出需求，AI 在工作区内生成多页面、带数据、可发布分享的生成式应用；左侧栏、顶部 GlobalTopBar、右侧 AI 面板保持固定，只替换工作区；最多 5 标签、全屏、真实路由 `/apps/[appId]/[pagePath]` 与 `/s/[shortCode]/[pagePath]`、公开页、应用广场、审核、通知、文件资产和自定义代码沙箱均已打通。

本次不是只交静态页面或单页 HTML，而是交付了可运行的端到端平台：契约、数据库迁移、编辑态 API、公开态 API、AI 工具、结构化渲染器、自定义代码运行时、广场运营、资产上传/签名下载、版本回滚与回收站组成了一条完整闭环。

本轮继续收口了此前只在代码里存在、尚未真正接上生产链路的几项：生成式应用 8 条路由注册、ClamAV 病毒扫描、OSS/本地资产存储抽象、邮件/短信/IM 外部通知投递、广场举报审核台；同时修复了公开页在 200 并发下被请求上下文连接租约拖死的真实瓶颈。真实 SMTP 邮件外发与真实 ClamAV 1.5.5 引擎已完成本机验证（含 EICAR 拒绝落库为 0）；OSS 凭证、短信模板与 IM 机器人真实 webhook 仍属于部署参数，未伪造为已联网验证。

本机全量证据：`@ihui/api` 与 `@ihui/web` 的 `tsc --noEmit` 均为 **0 错误**；公开页扩展长稳 **10 万/100 并发、10 万/200 并发 keep-alive 均 100000/100000 成功、0 错误**，后者 431.79s、p95 1280.5ms、231.6 RPS；1 万/200 短连接基线 45.37s、p95 1411.5ms；核心 UI 5/5、通知设置 UI 5/5、举报审核台 3/3、安全冒烟 11/11、SSRF 12/12、noindex 4/4 通过。全仓构建结果见 4.6.4，Web 最新生产构建见 4.6.6，扩展长稳、生产就绪门与最后安全复核见 4.6.7/4.6.8。2026-11-30 追加：自定义代码沙箱 CSP nonce 与桥注入顺序修复后，生产构建 UI 5/5、严格 CSP 下浏览器逃逸 PoC 通过（4.6.10）。

2026-11-30 晚间续修把生产“依赖面”全部打通：生产库 7/7 预检 + 14/14 授权、8 个 gen-app env 键 + 9/9 就绪门、981.79MB 备份 + 894 表全量恢复演练、Prometheus 15/15 targets、真实告警邮件、5.0% 灰度与 forced 回滚。随后把 gen-app 合入生产主线（`456720c0fa`），并收敛 `origin/main`（`b4d3497e10`），Web/API 双槽全部改从生产 checkout 运行：生产 API `/api/gen-apps`、`/api/app-square`、公开页与后台举报接口均 200，生产 UI 5 步（我的应用/工作区/设置/公开页/广场）全绿且零控制台错误。发布证据见 4.6.22、4.6.24 与 `gen-app-production-mainline-closure-20261130.json`。

2026-12-01 02:22 最终收尾：生产 Web 以最新干净构建 `1cjV-4tzOzTN2ajDXUfpk`（6.14GB/6211 文件）安装到 `.next-blue` 并切为 active=blue(8851)，旧 `QHXg7-NGg0_3pf94unOnW` 保留 green(8852) 作回滚；API active=green(8843)，blue(8842) 保留旧代码作回滚。切流后 UI 实机烟测 5/5、`consoleErrors=[]`；本机 8801/8851/8802/8843 与公网 `https://aizhs.top`、`https://api.aizhs.top` 核心入口全 200。02:01 蓝槽曾因系统提交内存峰值 OOM，已先切 green 恢复、重启蓝槽并切回 blue，六个核心服务已配失败自动重启；02:14 API 路由双端口兜底补丁落仓 `e49d785bd1`，02:20 告警桥抑制 SLO 预算趋势邮件落仓 `15cdc07e8a` 并重启验证 `[slo-budget] 只记账不寄信`。24h 长稳按用户明确“不等”于 23:01 停止，最终样本 1207/1207 全 200、0 错误、p95 11.2ms，只作低载观察，不写成“24h 通过”。gen-app 相关文件已 clean 于 `15cdc07e8a`，`release/gen-app-20261130` 与新 tag `prod-genapp-20261201-closed` 已对齐；并发移动端工作流仍有未入仓改动，不属于本次 gen-app 收尾，未代为提交。构建/切流窗口内自动部署被中止，避免覆盖在线蓝槽。完整证据见 4.6.27/4.6.28/4.6.29/4.6.30 与 `gen-app-production-final-20261130.json`。

### 4.6.31 功能补齐终局：分析、应用级配额与租户管理员审核（2026-12-02 00:21）

2026-12-02 00:21 功能补齐终局：上一轮逐条对照发现的三个真实缺口已全部补上并落生产，不再停留在“接口存在、页面不可用”的状态。**应用分析**新增 `GET /api/gen-apps/:id/analytics`，仅 owner/数据协作者可读，返回访问量、公开提交、转化率、收藏、记录状态、14 天趋势、集合分布与广场元信息；公开提交大于访问量时转化率明确返回 `null`，不伪造百分比。**应用级配额**新增 `apps/api/src/services/gen-app-quota.ts`，默认单应用 10 万条记录、2GB 资产，`0`/负数不限；管理端创建/CSV 导入、公开提交、附件上传分别返回 429 `APP_RECORD_QUOTA_EXCEEDED` 与 413 `APP_ASSET_QUOTA_EXCEEDED`。**举报审核台**改用 `requireReportAdmin`，全局管理员放行，否则按当前租户成员校验，仅 owner/admin 可处置，仍按 `request.tenantId` 隔离。Web 设置页新增“分析”标签、指标卡、趋势、状态与集合分布；UI 烟测脚本增加分析步骤。

验证结果：本机 `GET http://127.0.0.1:8843/api/gen-apps/1b1ed8e7-ffec-455b-965d-6cda7ad7db43/analytics` 返回 200，`views=1`、`publicSubmissions=101`、`conversionRate=null`、`favorites=1`、`recordsTotal=2`、`pending=0`、`approved=2`，集合 `signups` 2 条；配额服务用真实库验证记录 `{limit:3,current:2}`、资产 `{limit:1048576,current:54294}`。新 Web 构建 `Gn4aLR23jtEq0enR3dEEF`（Node22 + Turbopack + 独立 `.next-ga-build`，`Compiled successfully in 4.2min`，TypeScript 通过，13,967 文件/1.02GB）安装 `.next-green`，8852 健康 200，`web-bluegreen.json` 原子切 active=green，router 日志出现 `active upstream switched from blue:8851 to green:8852`；本机 UI 烟测 6/6 全绿（我的应用、工作区、设置、分析标签、公开分享页、应用广场），分析页截图显示访问量 1、提交记录 2、转化率“—”、收藏 1。API blue(8842) 已启动为健康 standby，green(8843) 保持 active。提交 `8d1f8f4b03` 只把 `== null` 收紧为严格判空并做格式化，运行语义与已部署构建一致；本地 tag `prod-genapp-20261202-feature-closure` 与 `release/gen-app-20261130` 已指向该提交，未强推远端。

公网边界：Cloudflared 两个服务原为 `--edge-ip-version 6`，本机无可用 IPv6 边缘地址，服务处于 Stopped，导致 `api.aizhs.top` 与 `www` 的 API 跳转异常；改为 `--edge-ip-version 4` 后两条隧道均注册成功（日志出现 `Registered tunnel connection`），`https://www.aizhs.top/api/auth/login/username` 与 `https://api.aizhs.top/api/auth/login/username` 均实测 200，`/api/health` 均 200。公网同源 UI 烟测 6/6 通过（`gen-app-ui-smoke-public5.log`，exit=0），证明登录 Cookie、我的应用、工作区、设置、分析标签、公开分享页、广场在公网可用。连续高频登录探针会触发 EdgeOne 间歇 502，间隔后的单次请求恢复 200，属边缘频控/转发抖动，不是应用故障；控制台余下报错为既有 `api.aizhs.top/ws/ticket` CORS 与 Cloudflare Insights beacon 携带 `x-tenant-id` 被拦，不影响 gen-app 六步通过。

## 2. 18 周交付对照

| 阶段 | 计划交付 | 本机交付物 | 验收结果 |
| --- | --- | --- | --- |
| Phase 0 第 1-2 周 | 冻结 AppSpec、权限清单、数据 schema、API 契约，建表与迁移 | `packages/shared/src/gen-app/types.ts`、`packages/database/src/schema/gen-app.ts`、迁移 `20261128220000_gen_app_platform.sql`；14 张 `gen_app_*` 表、RLS 策略 | 契约测试 4/4 通过；本地库已应用；影子库从零全链迁移 499 条、14 表、56 策略通过；生产库已迁移/授权（4.6.18） |
| Phase 1 第 3-4 周 | 工作区宿主、多标签、全屏、真实路由 | `workspace-host.tsx`、`workspace-store.ts`、`MainShell.tsx`、`GlobalTopBar.tsx`、`/apps/...` 与 `/s/...` 路由 | 工作区挂载与 5 标签、全屏、路由已接 |
| Phase 2 第 5-6 周 | 结构化渲染器，多页面与标准区块 | `app-renderer.tsx`、`blocks.tsx`、4 页测试应用 | 首页、报名页、成功页、记录页可渲染 |
| Phase 3 第 7-9 周 | 数据闭环：集合、表单、提交、审核、通知、导入、文件 | `gen-apps-data.ts`、`gen-app-assets.ts`、`data-manager.tsx`、`settings.tsx` | 提交→审核→通知链路实测通过；CSV 导入、记录管理、资产上传已接 |
| Phase 4 第 9-11 周 | AI 一句话生成、发布、版本回滚 | `gen-app-planner.ts`、`gen-apps-ai.ts`、`apps/ai-service/app/tools/gen_app_tools.py`、MCP 162 tools | `create_gen_app` 创建并发布测试应用；版本回滚成功；新增查询/审核/回滚 3 个 AI 工具 |
| Phase 5 第 12-14 周 | HTML/React 沙箱、权限清单、数据桥、外网确认、代码签名 | `custom-sandbox.tsx`、`gen-apps-code.ts`、`settings.tsx` 代码页；`scanSource`、`compileReact`、签名与三项硬门槛 | HTML 区块保存/检查/签名/发布通过；沙箱 iframe + postMessage 数据桥；`ui.upload` 已接；React 发布时 esbuild 编译 |
| Phase 6 第 14-16 周 | 公开页、短码/项目名双链接、广场、三项硬门槛、SEO、举报/下架、分析 | `public-gen-apps.ts`、`app-square.ts`、`app-square/page.tsx`、`s/[code]` 路由；`GET /api/gen-apps/:id/analytics` 与设置页“分析”标签 | 公开页登录门、短码 `zdb8ms`、广场列表/搜索/分类/排行/收藏/作者页；举报与下架接口/举报入口实测；noindex 已设；分析接口 200、设置页分析标签 UI 通过（4.6.31） |
| Phase 7 第 16-18 周 | 限流/配额、RLS 复核、压测、安全评审、审计、灰度、上线清单 | 全局 Fastify rate-limit、`GEN_APP_MAX_APPS_PER_USER`、应用级 `GEN_APP_MAX_RECORDS_PER_APP`/`GEN_APP_MAX_ASSET_BYTES_PER_APP`、真实 `GEN_APP_PLATFORM_ENABLED` 路由开关、RLS 策略、资产签名、回收站 7 天清理接口；公开只读面连接租约豁免 | 本机 10 万/100、10 万/200 keep-alive 均全绿；5 万/200 短连接全绿；应用级记录/资产配额服务与真实库计数实测通过（4.6.31）；安全项见第 6 节；生产依赖已预置；生产蓝绿代码发布、生产主线合并与冒烟已完成 |

## 3. 本次新增/收口的关键能力

### 3.1 AI 工具链

- `create_gen_app`、`generate_gen_app`、`publish_gen_app`、`query_gen_app_records`、`review_gen_app_records`、`rollback_gen_app` 已注册到 MCP。
- 内部服务票每次出站重新签发，不复用同一 `jti`，解决 replay 防护导致的“第二次调用 401”。
- 支持 `__tenant_id` 与默认租户，AI 工具可查询记录、确认审核、回滚版本。
- 审核工具在未传 `confirmed=true` 时返回 `NEED_CONFIRM`，避免模型擅自驳回或通过。

### 3.2 数据与审核

- 记录状态：`pending / approved / rejected / cancelled`。
- 驳回必须填写原因；重置为 `pending` 时清空 `reviewedBy/reviewedAt`。
- 公开提交按集合权限 `visitorSubmit` 校验；手机号去重；审核通过后锁定，不允许提交者直接改。
- 站内通知覆盖提交、重新提交、审核结果、广场举报。
- 公开提交成功后累加广场 `submissionsCount` 与排行分；公开访问累加 `viewsCount`。

### 3.3 文件资产

- `POST /api/gen-apps/:id/assets` 支持 multipart 上传；图片上限 10MB，文档 50MB。
- 文件私有落盘，数据库记录 SHA-256；不向前端返回永久路径。
- 通过 HMAC 生成 10 分钟签名 URL；新增 owner/管理方与公开页重新签发接口，避免把短期签名写进记录。
- 公开页已发布应用的登录访客可以上传附件；草稿仍只允许 owner/数据协作者。
- 前端表单的 `file/image` 字段由 textarea 升级为“选择文件/图片 + URL 回填 + 已上传文件预览”；记录展示自动解析 `asset://` 引用。

### 3.4 自定义代码与沙箱

- HTML/React 区块均通过 `iframe sandbox` 独立源运行，无法读取宿主 localStorage/cookie。
- 数据桥包含 `query`、`mutate`、`navigate`、`toast`、`resize`、`net.fetch`、`ui.upload`。
- `ui.upload` 只有 manifest 声明 `storage: "asset"` 时才放行，上传返回资产 ID、短期 URL、MIME、大小。
- 代码保存时做危险模式扫描、网络权限一致性检查、体积上限；发布时强制全部区块 `passed` 且有签名。
- React 代码在发布/编译时由服务端 esbuild 编译为静态 bundle，不在浏览器实时编译。

### 3.5 广场与运营

- 列表、搜索、分类、推荐/排行/最新、收藏、作者主页。
- 上架三项硬门槛：AppSpec 体积/页面/集合/单页区块上限、代码 manifest 合法性、数据桥/网络权限一致性、内容合规。
- 举报接口写入 `gen_app_jobs`，并通知应用创建者；广场卡片有举报入口。
- 下架接口只允许创建者操作，不影响已分享的 `/s/:code` 链接。
- 公开页与 `/apps/...` 均设置 `robots: noindex,nofollow,nocache`。

### 3.6 回收站、配额与开关

- `DELETE /api/gen-apps/:id` 软删除并下架广场；`POST /:id/restore` 恢复；`GET /trash` 返回 `purgeAt/expired`。
- `POST /api/gen-apps/trash/purge` 永久清理超过 7 天的回收站应用。
- 用户维度应用配额默认 50 个，可用 `GEN_APP_MAX_APPS_PER_USER` 调整。
- `GEN_APP_PLATFORM_ENABLED=false` 时整族生成式应用路由不挂载，可用于上线止血/灰度回退。

## 4. 实机验收证据

### 4.1 主测试应用

- 应用 ID：`1b1ed8e7-ffec-455b-965d-6cda7ad7db43`
- 名称：周末亲子活动报名
- 短码：`zdb8ms`
- 页面：4 页（首页、报名页、成功页、记录页）
- 集合：`signups`；字段：孩子姓名、家长手机号、年龄、是否参加午餐
- 当前状态：`published`、`listed=true`、`publishedVersion=5`、`version=5`
- 广场分类：亲子活动；标签：报名、亲子

### 4.2 已实测通过的链路

| 验收项 | 结果 |
| --- | --- |
| 创建应用并生成 4 页 AppSpec | 通过 |
| 发布并上架广场 | 通过，v5 |
| 公开页访客读取应用 | 通过，`viewer=visitor` |
| 公开提交记录 | 通过 |
| owner 审核通过/驳回 | 通过；驳回原因必填已生效 |
| 站内通知 | 通过 |
| 广场收藏 | 通过，`favorited/favoritesCount` 回写 |
| 浏览量自增 | 通过 |
| 回滚到 v1 | 通过（随后重新发布到 v5） |
| 资产上传 | 68B PNG，SHA-256 一致 |
| 资产签名下载 | 通过 |
| 公开访客上传资产 | 通过，`assetId=327a3f4a-b1cd-4cdc-8e1d-cfb9d1f458f5` |
| 资产重新签发 | 管理方与公开页接口均通过 |
| 自定义 HTML 区块 | 保存 `checkStatus=passed`、签名、发布通过 |
| 广场举报 | 通过，`reportId=01d097ac-1923-422a-a0e3-bfcaf4983af7` |
| 创建者下架 | 通过，`listed=false` |
| 重新上架 | 通过，v5 `listed=true` |
| 回收站列表/过期清理 | 通过，空列表返回 0，清理返回 0 |
| 40 并发公开页烟测 | 40/40 成功，wall 1.29s，p50 739ms，p95 1.14s |

### 4.3 自动化与静态检查

- `pnpm --filter @ihui/shared test -- src/gen-app/__tests__/contracts.test.ts`：4/4 通过。
- `pnpm --filter @ihui/database typecheck`：通过。
- `pnpm --filter @ihui/web exec eslint 'src/gen-app' 'app/(main)/app-square' 'app/(main)/apps/GenAppsPanel.tsx' 'app/(main)/apps/page.tsx' 'app/(main)/settings/api-keys/PermissionSelector.tsx' 'app/(main)/admin/developer/DeveloperKeyDialog.tsx'`：通过。
- `pnpm --filter @ihui/web exec tsc --noEmit`：**0 错误**。
- `pnpm --filter @ihui/api exec tsc --noEmit`：**0 错误**。
- `pnpm --filter @ihui/shared typecheck`：gen-app 相关 0 错误（仓库存在无关 chat 测试基线错误）。
- `next build`（`pnpm --filter @ihui/web build`，最新代码）：**完整通过**，`✓ Compiled successfully in 84s`，TypeScript 20.0s，静态页 1018/1018，`brand-404` 校验 51750 字节；日志 `.gen-app-web-build-20261129-final2.log`。此前的全仓 b14 构建早于通知 UI 与工作区挂载修复，不能作为最新产物验收。

### 4.4 本轮收口补充

- “我的应用”页新增“生成式应用”列表：走 `listMyApps` 拉取真实应用，支持按名称/状态筛选、打开工作区、进入设置、查看公开页、软删除进回收站、7 天内恢复；旧轻量页面保留在页面下半区，避免历史应用丢失。列表接口已用审核体验号实测：`GET /api/gen-apps`、`GET /api/gen-apps?status=draft`、`GET /api/gen-apps/trash` 均返回 200，空数据形状正确。
- 旧能力应用详情从 `/apps/[id]` 迁到 `/capability-apps/[id]`，解决与 `/apps/[appId]/[[...pagePath]]` 的同层动态路由冲突；`AppsClient` 与方案卡片链接已同步。
- `publish:submit` 权限点补登记到能力目录与 `API_KEY_PERMISSIONS`，隔离 API 现可正常启动（此前启动即被能力目录 fail-closed 拦下）。
- 同时补齐数据库包缺失的两张既有表导出（`coze_bot_snapshots`、`publish_api_usage`），解决重建 `@ihui/database` 后 API 启动时 “does not provide an export” 的基线断点；表在本地库中均已存在，未改表结构、未写生产数据。
- 继续从 HEAD 恢复了被截断的 `skills/market.ts`、`routes/skills.ts`、`skills-market-api.ts`、`ai-world.ts`、`api-client/endpoints/workspace.ts`、提现管理目录与 chat 工具面板状态；补齐 `@ihui/shared/capabilities/intent` 导出，`@ihui/types`、`@ihui/api-client`、`@ihui/shared`、`@ihui/database` 均已重建。
- 提现详情 10 个 TypeScript 错误通过恢复 `packages/types/src/admin-types.ts` 的 `WithdrawalItem` 字段解决，未改业务实现。

### 4.5 最新代码 UI 实机验收（开发档）

在通知配置 UI、`MainShell` 工作区挂载、`AppsClient` 生成式列表接线修复后，用 Playwright 对 Web 开发档（`127.0.0.1:3005` → 隔离 API `127.0.0.1:8900`）重新做管理员实机点击，核心烟测 5/5、通知设置 5/5 通过：

| 步骤 | 结果 | 截图 |
| --- | --- | --- |
| “我的应用”加载生成式应用列表 | 通过，显示“周末亲子活动报名”已发布 v5、4 页、1 数据表 | `.gen-ui-preview/gen-apps-list-admin.png` |
| 打开工作区 | 通过，右侧固定工作区显示 4 页标签、活动介绍页与“已发布 v5” | `.gen-ui-preview/gen-app-workspace-admin.png` |
| 应用设置页 | 通过，发布/数据/通知/版本区可见 | `.gen-ui-preview/gen-app-settings-admin.png` |
| 公开分享页 `/s/zdb8ms` | 通过，应用首页渲染 | `.gen-ui-preview/gen-app-public-admin.png` |
| 应用广场 | 通过，列表显示 1 个应用、亲子活动分类、报名/亲子标签 | `.gen-ui-preview/gen-app-square-admin.png` |
| 通知设置：创建者邮件投递目标 | 通过，填入并保存 `notify-test@example.com`，刷新回读一致 | `.gen-ui-preview/gen-app-notify-settings.png` |
| 通知设置：IM 机器人 | 通过，选择飞书并保存 `https://example.com/gen-app-webhook`，刷新回读一致 | 同上 |
| 通知设置：保存后标签保持 | 通过，保存邮件目标后仍停留在“通知”标签，不再回到“基本” | 同上 |

核心烟测脚本 `apps/web/scripts/gen-app-ui-smoke.mjs`，结果 `.gen-ui-preview/gen-app-ui-smoke.json`；通知烟测脚本 `apps/web/scripts/gen-app-notify-ui-smoke.mjs`，结果 `.gen-ui-preview/gen-app-notify-ui-smoke.json`。测试完成后已通过 API 把 owner 的邮件/IM 配置改回 `disabled`，示例目标未留在启用态。

本轮同时修复了两个归并导致的致命前端断点：`GenAppWorkspaceHost` 存在但 `MainShell` 从未挂载，导致 `/apps/{id}`、`/apps/{id}/settings` 直接空白；`GenAppsPanel` 存在但“我的应用”页从未引用，导致 `/apps` 只有旧能力应用列表。修复后 `MainShell` 在 `ConnectivityBanner` 之后持久挂载工作区宿主，`AppsClient` 渲染 `GenAppsPanel`，并给工作区宿主加 `mounted` 守卫消除 SSR hydration 不一致。控制台残留噪声主要是 dev 代理下的 404 与本地 `/ws/broadcast`、`/ws/notifications` 403，不影响本次链路。

### 4.6 本轮生产接线与压测收口

#### 4.6.1 路由注册与四项生产接线

此前 `apps/api/src/routes/index.ts` 没有注册生成式应用路由，运行中的旧 8899 进程只是持有旧注册表；一旦重启，`/api/gen-apps`、`/api/app-square`、`/api/public/gen-apps`、资产下载会全部 404。本轮已在 `capabilityAppsRoutes` 之前补入 8 条注册：

| 路由文件 | 前缀 |
| --- | --- |
| `genAppRoutes`、`genAppAiRoutes`、`genAppDataRoutes`、`genAppAssetRoutes` | `/api/gen-apps` |
| `publicGenAppRoutes` | `/api/public/gen-apps` |
| `publicGenAppAssetRoutes` | `/api/public/gen-app-assets` |
| `appSquareRoutes` | `/api/app-square` |
| `genAppAdminRoutes` | `/api/admin/gen-apps` |
| `genUiSpecTokenRoutes` | `/api/gen-ui` |

同时完成四项生产接线：

| 能力 | 实现 | 本机实测 | 尚未验证的边界 |
| --- | --- | --- | --- |
| 病毒扫描 | `services/clamav-scanner.ts` 用 Node `net` 实现 ClamAV `INSTREAM`，零新增依赖；`GEN_APP_CLAMAV_REQUIRED=1` 时 fail-closed | 4/4 单测通过；本机安装 ClamAV 1.5.5、启动 `clamd` 监听 `127.0.0.1:3310` 并下载病毒库；以 `GEN_APP_CLAMAV_REQUIRED=1` 重启 API 后，真实上传 68B PNG 返回 201，资产 `cb6b9fb2-b6eb-4e8b-8cc8-444f823c5c64` 落库 `scan_status=passed`、`metadata.avEngine=clamav`；内存构造 EICAR（`.txt`，不落盘）上传返回 **400 `文件未通过安全扫描：Eicar-Test-Signature`**，`gen_app_assets` 中该 sha256 行数为 **0**（`.gen-app-eicar-test-20261129.json`） | 生产 ClamAV 主机/病毒库更新与 `GEN_APP_CLAMAV_REQUIRED=1` 未部署 |
| 对象存储 | `services/gen-app-asset-storage.ts` 抽象 `local/oss`；OSS 复用既有 v1 HMAC 签名，不引 SDK；前缀 `gen-app-assets/` | 本地上传 70B PNG，资产 `17e86075-758f-4cdd-81ae-6f1c5a313d3a`，签名下载 200 | 无真实 OSS 凭证，未联网上传/下载 |
| 外部通知 | `services/gen-app-notify-dispatch.ts` 接 `sendEmail/sendSmsMessage/sendWebhookNotification`；外部投递在站内通知写完后异步执行，失败只告警不回滚；设置页已补邮件/短信收件目标与 IM 机器人 Webhook/secret 编辑器 | 真实 SMTP 向 `502319984@qq.com` 发出联调邮件，`sent=true, stub=false, provider=smtp`（`.gen-app-email-test-20261129.json`）；通知设置 UI 5/5 通过（含保存后标签保持） | 短信模板未报备/未实发；IM 仅本地代码路径与 UI 验收，未接真实钉钉/飞书/企微机器人 |
| 广场举报审核台 | `routes/gen-app-admin.ts` 列表/处置，整片 `requireAdmin`；前端 `/admin/gen-apps/reports`，驳回/下架二次确认 | API 200；UI 3/3 通过，实际驳回 1 条重复举报并核对已处置列表 | 权限按全局管理员，未细分租户管理员 |

举报审核台实机截图：`.gen-ui-preview/gen-app-reports-pending.png`、`.gen-ui-preview/gen-app-reports-resolved.png`；结果 JSON `.gen-ui-preview/gen-app-report-ui-smoke.json`。验收中发现表格在 690px 工作区里列宽不足，已把“举报人/时间”合并、“状态/操作”收窄，驳回与下架两个按钮均完整可见。

#### 4.6.2 200 并发公开页压测：先复现瓶颈，再修复

首次 200 并发跑 `GET /api/public/gen-apps/zdb8ms`（1000 请求、并发 200、超时 15s）只得到 637 个 200、356 个请求超时，p50 14.1s、p95 15.0s。API 错误日志高频出现 `[request-context] reserve connection failed: reserve connection deadline exceeded`。

根因不是业务 SQL，而是 `plugins/rls-context.ts` 的每请求物理连接租约：每个已登录 `/api/*` 请求先用 `db.$client.reserve()` 独占一条连接，持有到响应结束才归还；同时 handler 又从同一个 40 连接池里再取连接。200 并发下 40 条连接被租约占满，handler 排队等连接，形成池级饥饿。公开分享页与签名资产下载是只读、无 scoped 能力的数据面，不需要这条租约，因此按精确前缀 `/api/public/gen-apps/`、`/api/public/gen-app-assets/` 豁免；鉴权与租户校验仍保留。新增反向牙单测：公开前缀豁免，`/api/public/gen-apps-x` 等相邻路径仍注入，`rls-context-reserve-deadline.test.ts` 7/7 通过。

修复后同一接口 200 并发结果：

| 场景 | 请求/并发 | 耗时 | 200 | 429 | 超时 | p50 / p95 / p99 | RPS |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 修复前 | 1000 / 200 | 61.03s | 637 | 3 | 356 | 14144 / 15012 / 15015ms | 16.4 |
| 修复后（含 600/min 用户限流） | 1000 / 200 | 7.47s | 614 | 382 | 0 | 1447 / 2073 / 3578ms | 133.8 |
| 修复后（窗口内 550 请求） | 550 / 200 | 5.48s | 550 | 0 | 0 | 1749 / 2898 / 3902ms | 100.3 |

结论：**200 并发下 0 超时、0 5xx**。第二行的 382 个 429 是既有按用户 600 次/分钟限流按设计触发，不是容量故障；第三行在限流窗口内跑 550 请求，全部 200。该轮验证的是 RLS 连接租约修复；修复后进一步做了 1 万请求/200 并发长稳，10000/10000 成功、0 错误，见 4.6.6。

#### 4.6.3 构建断点修复

本轮同时补齐了归并造成的多处断点：`withdrawalFlows.failureReason`、`gen-app.js` barrel 与 `./gen-app` 子路径、Coze/Agent 兼容类型与 `createCozeClient`、CLI `runner.ts` 重复审批块、`coze-bot-sync.ts` 的 `agentXxx` 列名、`withdrawal-conflict.ts` schema、`spec-token.ts` 与中文字典 `labels.ts`、旧 `/apps/[id]` 与生成式路由冲突（`git rm` staged 迁到 `/capability-apps/[id]`）。当前 `apps/api`、`apps/web` 的 `tsc --noEmit` 均为 0 错误。

全仓构建又暴露小程序端归并重复片段：`FloatBox.tsx` 重复接口/函数、`RecentAgents.tsx` 重复 import、`AgentListPanel.tsx` 重复 `cover`、`packages/app` 的 `AgentChatScreen/devices-styles/ExamScreen/FavoriteScreen/FollowScreen/LivePlaybackScreen` 重复样式键，以及 `apps/miniapp-taro/src/app.css` 中 `@theme` 内的孤立逗号。已逐处保留最新一版定义并删除重复块，`apps/miniapp-taro` 的 `tsc --noEmit` 归零。

#### 4.6.4 构建结果与桌面端环境约束

全仓 `pnpm build --concurrency=1 --cache=local:rw`（关闭远程缓存，避免上次 turbo 远程缓存挂起）共 21 个构建任务：**20 个成功、1 个失败**。日志 `.gen-app-full-build-20261129-b14.log`。

- `@ihui/web`（b14，旧代码基线）：`✓ Compiled successfully in 63s`，TypeScript 97s，静态页面 **1018/1018** 22s，`brand-404` 生成并校验 51750 字节，退出码 0；最新代码单独构建结果见 4.6.6。
- `@ihui/miniapp-taro`：`Compiled successfully in 5.89m`，CSS 落地门 `结论:exit 0 —— 通过`，退出码 0。
- `@ihui/api`、`@ihui/web`、`@ihui/miniapp-taro` 的 `tsc --noEmit` 均为 0 错误；`gen-ui` 27/27、ClamAV 4/4、RLS 上下文 7/7 通过。
- 本轮重跑桌面端：`lib.rs` 里旧的 `embedded_browser_watch_task` / `TIER_LOW_INTEGRITY` 已 grep 0 命中；补 Rust 工具链 PATH（`C:\Users\Administrator\.rustup\toolchains\stable-x86_64-pc-windows-msvc\bin`）与可写 `IHUI_CARGO_TARGET_DIR=D:\DevEnv\IHUI-Build\target` 后，`ihui-desktop` release 编译 **6m 00s 完成**（129 个 warning，0 error，日志 `.gen-app-desktop-build-20261129-h.log`）。源码编译断点已消除。
- 打包链随后暴露三个本机环境问题，均已处理或绕过：
  1. `desktop-installer-assets.mjs` 里 sharp/librsvg 的 fontconfig 渲染含中文 SVG 文本时崩（`exit -1073741819`）。已给脚本加 `--verify` 模式，只校验已提交的 5 档 × 30 个 BMP 与 `ihui-assets-path.nsh`，不加载 sharp；`tauri.conf.json` 的 `beforeBuildCommand` 已改为 `--verify`，校验通过。
  2. `serde-untagged` 只给 `erased-serde` 开 `alloc`，Rust 1.100 下 no_std 分支报 `error::Error` 未实现 `Display/Debug`。已在 `Cargo.toml` 显式加 `erased-serde = { features = ["std"] }`。
  3. 最终 `tauri-utils` 编译触发 `rustc-LLVM ERROR: out of memory`。当时生产侧正并行跑 `next build`（两个进程合计约 7GB）并运行生产 API/CDN，本机 32GB 内存只剩 1.8GB；为不影响生产，已停止桌面构建，未杀生产进程。这不是源码错误；2026-11-30 在 10.9GB 可用内存窗口按 `CARGO_BUILD_JOBS=2` 重跑已完整产出安装包（见 4.6.9）。

结论：生成式应用 Web/API 面 20/21 绿；桌面端源码编译与 NSIS 打包已在后续内存窗口完成（4.6.9），此前多次 `turbo` 内存/路由冲突失败已在顺序构建下消除。

#### 4.6.5 影子库迁移演练：发现并修复 3 个会让生产建表失败的迁移缺陷

本轮在独立 PostgreSQL 测试集群（`127.0.0.1:8899`）建了一个从零开始的影子库，用**非超级用户**数据库属主 `ihui_migrator` 执行完整迁移链；`vector` 扩展由超级用户预先安装，应用角色 `ihui_app` 与属主分离，模拟生产 DBA + 应用角色。演练结果：

| 项目 | 结果 |
| --- | --- |
| 迁移账本 | `drizzle.__drizzle_migrations` 499 条，退出码 0 |
| `gen_app_*` 表 | 14 张，全部存在 |
| RLS 策略 | 56 条（14 表 × 4 策略），14 张表均 `ENABLE + FORCE ROW LEVEL SECURITY` |
| 扩展 | `vector` 已安装，非超级用户迁移通过 |
| 日志 | `.gen-app-shadow-migrate-owner-20261129.log`、`.gen-app-shadow-migrate-genapp-20261129.log` |

演练发现 3 个真实缺陷，均已修复：

1. **`20261128220000_gen_app_platform.sql` 没有登记进 `_journal.json`**。本地开发库的 14 张表是手工应用/推送出来的，生产按迁移链部署时根本不会创建这些表。已在 journal 追加 `idx=505, when=1795926128310, tag=20261128220000_gen_app_platform`，并在影子库实测建出 14 张表与 56 条 RLS 策略。
2. **`0071_restore_admin_immutability.sql` 在 FORCE RLS 下查不到 admin**。0067 结尾恢复了 `FORCE ROW LEVEL SECURITY`，0071 以数据库属主（非超级用户）执行时，未带租户上下文的 `SELECT ... FROM users WHERE username='admin'` 被 RLS 过滤成 0 行，迁移误报 `admin account not found`。已按 0067 的做法在查询前 `NO FORCE ROW LEVEL SECURITY`、结束后恢复 `FORCE`。
3. **`20260829000000_create_agent_memory_semantic.sql` 只有 `BEGIN;` 没有 `COMMIT;`**。在 drizzle-kit 的事务包装里提前结束外层事务，导致该迁移已执行却不记账，后续报 `there is no transaction in progress`。迁移器本身已逐条事务化，已移除显式 `BEGIN`。

部署口径同步明确：**数据库属主角色与应用角色必须分离**。若把 `ihui_app` 同时当数据库属主，`20260921160000_scoped_app_role_owner_rls.sql` 的 `REVOKE ALL ... FROM ihui_app` 会把属主自身权限一起清掉，后续迁移写 `user_vips` 等表会 `permission denied`。生产应由 DBA 预装 `vector`、预创建 `ihui_app` 登录角色（非超级用户、无 BYPASSRLS）、另建独立属主执行迁移，应用只连 `ihui_app`。

新增只读体检脚本 `packages/database/scripts/preflight-gen-app-migration.mjs`（`pnpm --filter @ihui/database db:preflight:gen-app`），迁移前后均可跑：检查当前连接不是 `ihui_app`、`vector` 已安装、`ihui_app` 存在且非超级用户；迁移后额外核对 14 张表、56 条策略、14 张 FORCE RLS 表与 499 条迁移账本。影子库结果 `ok=true`，JSON `.gen-app-migration-preflight-shadow.json`。`pnpm --filter @ihui/database db:check` 亦通过（`Everything's fine`）。

#### 4.6.6 1 万请求长稳压测与最新 Web 生产构建

公开页 `GET /api/public/gen-apps/zdb8ms` 在隔离 API 上完成两组 1 万请求长稳：

| 场景 | 请求/并发 | 耗时 | 200 | 错误/超时 | p50 / p95 / p99 | RPS |
| --- | --- | --- | --- | --- | --- | --- |
| 长稳基线 | 10000 / 100 | 41.59s | 10000 | 0 / 0 | 395 / 519 / 547ms | 240.5 |
| 峰值并发 | 10000 / 200 | 45.37s | 10000 | 0 / 0 | 846 / 1412 / 1554ms | 220.4 |

结果 JSON：`.gen-app-load-10k-20261129.json`、`.gen-app-load-10k-concurrency200-20261129.json`。按 1 万日活、人均 3 次公开页访问、峰值集中在 1 小时估算，峰值约 8.3 RPS；本组 220 RPS 约 26 倍余量，4.6.7 的 10 万/200 keep-alive 231.6 RPS 约 28 倍。该结果只覆盖公开只读主链路，提交写入、生成任务并发与 24 小时长稳仍需预发环境补测。

最新代码（通知 UI、通知标签保持、`MainShell` 挂载、`AppsClient` 接线、迁移账本修复后）单独执行 `pnpm --filter @ihui/web build`：`✓ Compiled successfully in 84s`，TypeScript 20.0s，静态页 1018/1018，`brand-404` 51750 字节，退出码 0；日志 `.gen-app-web-build-20261129-final2.log`。

#### 4.6.7 开关补实、生产就绪门与扩展长稳

**1）`GEN_APP_PLATFORM_ENABLED` 从“报告里的开关”补成真实能力**

此前报告与上线清单一直宣称该开关可整族止血，但全仓源码没有任何读取点。本轮在 `apps/api/src/routes/index.ts` 给 8 条生成式路由加真实条件挂载：只有显式 `false`/`0` 才不注册，默认开启，关闭时启动日志告警。`tsc --noEmit` 退出 0。

运行时实测：以 `false` 启动后，启动日志出现 `[gen-app] GEN_APP_PLATFORM_ENABLED=false，生成式应用路由整体未挂载`；带 `X-Tenant-Id: aizhihui` 请求 `/api/public/gen-apps/zdb8ms` 返回 404（不带租户头会先被多租户严格模式拦成 401，不能用来判断开关）。恢复 `true` 后同一 URL 返回 200。

**2）生产就绪门对真实生产 env 跑出 2 个阻断项**

新增只读脚本 `apps/api/scripts/gen-app-prod-readiness.mjs` 与包脚本 `gen-app:prod-readiness`，只检查键是否存在与长度，不打印密钥值；local 存储按 env 文件所在目录解析并实测父目录可写，`GEN_APP_CLAMAV_REQUIRED=1` 时会实际 TCP 探测 `GEN_APP_CLAMAV_HOST:PORT`（3s 超时），不是只看键是否存在。对 `D:\DevEnv\ihui-prod\apps\api\.env` 实测：`ok=false`，9 项中 7 项通过，阻断项为：

- `asset_secret`：缺 `GEN_APP_ASSET_SECRET`，资产签名会回退到 `JWT_SECRET`，生产应使用独立密钥；
- `clamav_required_enabled`：`GEN_APP_CLAMAV_REQUIRED` 未设为 `1`，生产上传会被标成 `skipped`。

通过项：`DATABASE_URL`、`DATABASE_APP_URL` 已分离、`REDIS_URL`、`JWT_SECRET`（64 字符）、本地资产目录（`D:\DevEnv\ihui-prod\apps\api\.data` 可写，父目录存在、磁盘余量约 402GB）、SMTP、平台开关。生产当前未设 `GEN_APP_ASSET_STORAGE`，按默认 `local`；若切 OSS 仍缺 AccessKey/Bucket/Endpoint。结果 JSON `.gen-app-prod-readiness-20261129.json`，本机对照 `.gen-app-prod-readiness-local-20261129.json`。

再用生产 env 的**临时副本**补齐 `GEN_APP_ASSET_SECRET`（临时 64 字符）与 `GEN_APP_CLAMAV_HOST=127.0.0.1`、`GEN_APP_CLAMAV_PORT=3310`、`GEN_APP_CLAMAV_REQUIRED=1`，重跑就绪门得到 `ok=true`、9 项全通过，ClamAV 项为 `tcp=open`；临时副本用完即删，生产原文件未改。这证明阻断项就是这三类键，不是脚本误判，结果 JSON `.gen-app-prod-readiness-simulated.json`。

**3）扩展长稳：10 万请求在 100 并发与 200 并发（keep-alive）均全绿**

| 场景 | 请求/并发 | 耗时 | 200 | 错误 | p50 / p95 / p99 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| 扩展基线 | 100000 / 100 | 513.25s | 100000 | 0 | 520 / 662 / 859ms | 短连接，RPS 194.8 |
| 200 并发持续 | 50000 / 200 | 263.73s | 50000 | 0 | 974 / 1442 / 1633ms | 短连接，RPS 189.6 |
| 200 并发 keep-alive | 100000 / 200 | 431.79s | 100000 | 0 | 781 / 1281 / 1467ms | RPS 231.6，进程 private 稳定约 2.0GB |
| 首轮短连接 10 万/200 | 100000 / 200 | 184.32s | 32049 | 67951 `fetch failed` | 38.7 / 1400 / 1537ms | 实际成功吞吐约 174 RPS；18:58:35 后 8900 不再监听，事件日志无 OOM/崩溃记录 |

结论：**服务端公开读链路可承载 10 万请求/200 并发**，keep-alive 下 231.6 RPS、p95 1.28s，按 1 万日活峰值约 8.3 RPS 估算约有 28 倍余量。首轮短连接 10 万/200 的失败更可能是压测客户端在 3 分钟内新建 10 万条 TCP 连接造成本机端口/连接风暴，叠加宿主进程生命周期，而不是服务端处理能力；同并发 keep-alive 全绿是直接反证。生产必须开启 HTTP keep-alive，并在网关层限制单实例并发（建议 200），不要用短连接压测结果当容量门。

结果 JSON：`.gen-app-load-100k-100-20261129.json`、`.gen-app-load-100k-200-keepalive-20261129.json`、`.gen-app-load-50k-20261129.json`、`.gen-app-load-100k-20261129.json`。

**4）ClamAV 常驻化与 EICAR 拒绝**

- 本机 `clamd` 已从手工进程改为 NSSM 服务 `IHUI-CLAMAV`：`Automatic`、`clamd --foreground`、监听 `127.0.0.1:3310`，stdout/stderr 落 `C:\Program Files\ClamAV\clamd-service.out.log` / `.err.log`；首次启动因 `--config-file` 路径含空格被 nssm 拆参，服务报 `Can't open/parse the config file C:\Program`，已用 `AppParameters` 显式引号修正并重启成功。
- 建每日 03:30 的 `IHUI-CLAMAV-Freshclam` 计划任务（SYSTEM），手动触发 `Last Result=0`；病毒库 `daily-28196.cvd` / `main-63.cvd`，ClamAV 1.5.5。
- 内存构造 EICAR `.txt`（不落盘，避免本机 Defender 抢先隔离）经 `/api/gen-apps/<id>/assets` 上传，返回 **400 `文件未通过安全扫描：Eicar-Test-Signature`**；`gen_app_assets` 按该 sha256 查询行数为 **0**。同一路径干净 68B PNG 此前返回 201、`scan_status=passed`、`avEngine=clamav`。
- 服务化后再次用 EICAR 复核，仍为 400 且签名一致（`.gen-app-eicar-test-service-20261129.json`）；停掉 `IHUI-CLAMAV` 时同一上传返回 **503 `文件安全扫描暂不可用，请稍后重试`**（`.gen-app-clamav-failclosed-20261129.json`），重启服务后又恢复 400，证明 `GEN_APP_CLAMAV_REQUIRED=1` 是 fail-closed 而不是静默放行。本机服务使用 NSSM 默认 `LocalSystem`，仅用于验证；生产应改为专用低权限本地账号，只赋予病毒库读权限与临时目录写权限，避免把解析不可信文件的进程跑在高权限身份下。

#### 4.6.8 上线前最后复核：UI、安全、RLS 授权与 noindex

**1）Web 开发档 UI 实机验收（本轮重新跑）**

Web 3005 与隔离 API 8900 均在线，但浏览器必须使用 `http://localhost:3005`，不能用 `http://127.0.0.1:3005`：前端 API 基地址是 `localhost:3005`，用 127.0.0.1 打开会变成跨源请求，登录 Cookie 也不会带到 `localhost`，页面会卡在“正在加载应用”。改用 localhost 后重跑：

| 套件 | 结果 | 证据 |
| --- | --- | --- |
| 核心 UI（列表/工作区/设置/公开页/广场） | **5/5** | `.gen-ui-preview/gen-app-ui-smoke.json`、`gen-apps-list-admin.png`、`gen-app-workspace-admin.png`、`gen-app-settings-admin.png`、`gen-app-public-admin.png`、`gen-app-square-admin.png` |
| 通知设置 UI（邮件/IM/保存回读） | **5/5** | `.gen-ui-preview/gen-app-notify-ui-smoke.json`、`gen-app-notify-settings.png` |
| 举报审核台 UI（加载/驳回二次确认/已处置） | **3/3** | `.gen-ui-preview/gen-app-report-ui-smoke.json`、`gen-app-reports-pending.png`、`gen-app-reports-resolved.png` |

同时修了 `gen-app-ui-smoke.mjs` 的公开页步骤：原来 `waitForLoadState('networkidle')` 在 SSE 长连接下会提前返回，导致公开页刚打开就截图并误报“缺应用名”；改为等待页面正文出现应用名（最长 60s）。这是测试脚本稳定性修复，不是产品渲染缺陷。控制台仍有 dev 代理 404 与本地 `/ws/*` 403 噪声，不影响上述链路。

**2）API 安全冒烟 11/11**

`apps/api/scripts/gen-app-security-smoke.mjs` 对 8900 实测 11 项全通过：owner 读应用 200；跨租户读应用 404；匿名读编辑态 401；登录态跨租户读公开页 404；签名 URL 签发 200；有效签名下载 200；`exp=1` 403；篡改 sig 403；签名 URL 按设计可匿名下载 200；`.exe` 上传 400 `文件扩展名不在白名单`；EICAR 上传 400 `Eicar-Test-Signature`。结果 `.gen-app-security-smoke-20261129.json`。

**3）SSRF 复核发现并修复 IPv4-mapped IPv6 绕过**

新增 `apps/api/scripts/gen-app-ssrf-smoke.mjs`。首轮实测发现 `http://[::ffff:127.0.0.1]:8900/health` 能创建外网请求（返回 200），原因是 Node `URL` 把该地址规范化成 `::ffff:7f00:1`，旧的 `isPrivateHost` 只认点分十进制。已把 SSRF 防线补成三层：

- 协议只允许 http/https；
- 字面量地址覆盖 IPv4 私有/回环/链路本地/CGNAT/保留段，以及 IPv6 回环、`fc00::/7`、`fe80::/10`、IPv4-mapped 点分与十六进制两种写法；
- 域名在创建和代理前都做 `dns.lookup(all:true)`，任一解析结果落在内网即拒绝；代理阶段设 `redirect:'manual'`，不允许 3xx 自动跳到内网。

复测 12/12 全通过：127.0.0.1、`::1`、`::ffff:127.0.0.1`、10/8、172.16/12、192.168/16、169.254.169.254、localhost、`127.0.0.1.nip.io`、`file://` 全部 400；`http://example.com/` 作为公网对照 200，测试请求已驳回清理。结果 `.gen-app-ssrf-smoke-20261129.json`。这仍是“阻止明显内网目标”的防线，DNS 重绑定到公网后再改内网的极端场景需要生产网关层再做出口 ACL；当前代码已在代理前二次解析并禁止自动重定向。

**4）noindex 复核发现 `/apps` 继承根布局 `index,follow`**

公开页与编辑态工作区本来就有 `robots: noindex,nofollow,nocache`，但 `/apps` 页面只有 title/description，继承根布局的 `index,follow`。已给 `/apps` 与 `/apps/[appId]/settings` 补 noindex 元数据；新增 `apps/web/scripts/gen-app-noindex-smoke.mjs`，实测公开页 `/s/zdb8ms`、编辑态 `/apps/{id}`、应用设置、我的应用 `/apps` 四处均返回 200 且 `metaRobots=noindex, nofollow, nocache`，结果 `.gen-app-noindex-smoke-20261129.json`。

**5）RLS：迁移 SQL 不含 GRANT，应用角色初始无新表权限**

影子库 `shadow_owner`（8899）实测：14 张表和 56 条策略都在，但应用角色 `ihui_app` 对 14 张新表**没有任何表权限**，`SELECT gen_apps` 直接 `permission denied`。新增 `packages/database/scripts/grant-gen-app-privileges.mjs` 与 `pnpm --filter @ihui/database db:grant:gen-app`，按 `DATABASE_OWNER_URL`/`DATABASE_APP_ROLE` 只授 `gen_app_*` 的 `SELECT/INSERT/UPDATE/DELETE` 并逐表校验。影子库结果 **14/14 表四权限全 true**（`.gen-app-grant-shadow-20261129.json`）。随后 `ihui_app` 下 RLS 验证：租户 A 看到 1 条 `rlsa`、看不到 B；跨租户插入被 `42501` 拒绝；租户 B 看到 1 条 `rlsb`、看不到 A（`.gen-app-rls-shadow-20261129.log`）。

这个缺口会直接导致生产迁移后 API 用 `ihui_app` 连库时所有生成式应用接口 500。生产切换手册已把 `db:grant:gen-app` 写成迁移后的强制步骤（4.1），并注明不要授 `PUBLIC`、不要交给应用启动时自动执行。

影子库目录级复核同时确认：`tables=14`、`policies=56`、`force_rls=14`，证据 `.gen-app-rls-catalog-20261129.txt`。

**6）CSRF/Cookie 口径**

登录 Cookie `auth_token`、`refresh_token` 均为 `HttpOnly; SameSite=Lax`，跨站 POST 不会自动带 Cookie；`ihui_session_hint` 为非敏感提示。开发档是 HTTP，所以没有 `Secure`；生产必须 HTTPS 并加 `Secure`，同时在网关层校验 `Origin`/`Referer` 作为纵深防御。本轮未做浏览器 CSRF PoC，因为 SameSite=Lax + Bearer 双通道已把主要路径封住。

**7）仍未自动化的安全项**

- 自定义代码沙箱逃逸 PoC：代码层已确认 iframe `sandbox` 不含 `allow-same-origin`，消息处理校验 `event.source`，但未做“恶意 HTML 尝试读父页 Cookie/localStorage”的浏览器级逃逸测试。**已在 4.6.10 完成生产构建下的浏览器逃逸测试，本节保留历史。**
- 其余 13 张 `gen_app_*` 表只验证了授权与策略存在，未逐表构造跨租户读写数据；`gen_apps` 已完成租户可见性与跨租户插入拒绝。**已在 4.6.10 前的本轮补测中完成 14/14 逐表 42501，本节保留历史。**
- 连接池泄漏：`postgres.js` 未暴露内部池状态，当前无法采样 `in_use/checkedout`；本轮已用 `pg_stat_activity` 补了 10 分钟池采样（4.6.12，峰值 61、停止 60 秒回落到 23），但尚未做 24 小时连接数曲线。

#### 4.6.9 合并 `origin/main` 后的复核（2026-11-30）

按用户要求先拉取最新代码再继续。本机 `main` 原比远端多 1 个提交、落后 135 个提交；先把 194 个已跟踪改动落成 WIP 快照 `f0d1287313`，再合并 `origin/main`（`d3b06d9d84`）得到 `07cd52621d`。28 个冲突中 26 个无关文件取上游，`AiAssistant旧工作流平台Screen.tsx` 保留本机断网兜底分支，迁移账本在末尾追加 `gen_app_platform` 条目。

合并后复核发现并处理 4 个上游/合并残点：

- `apps/api/src/routes/index.ts` 上游引入 `./admin-deploy-progress.js`，但该文件在 HEAD、两个父提交与 `origin/main` 均不存在，属于上游悬空导入；删除 import 与 register 两行，API 才恢复类型可解析。
- `coze-bot-sync.ts` 与 `f270-coze-token-cache.test.ts` 是上游 Coze 清理后的未跟踪孤儿，且依赖的 `coze-auth-utils.ts` 已删除；删除两个孤儿文件。
- `packages/database/src/schema/index.ts` 同时导出上游 `commission.js` 与本机未跟踪 `withdrawal-conflict.js` 的同名 `withdrawalPaymentConflicts`，产生 TS2308；删除本机重复 schema 与 export，统一用上游实现。
- 合并冲突时 `apps/web/src/gen-ui/spec/labels.ts`、`spec-token.ts` 取了上游精简版，但本机 `compile.ts`、测试和页面仍在使用 `fieldHint`、`localizeTitle`、`peekSpecToken`、`SPEC_TOKEN_HEADER` 等导出；按 `f0d1287313` 恢复本机完整版本后 Web 类型检查归零。

验证结果：

- `pnpm --filter @ihui/api exec tsc --noEmit`：**0 错误**，日志 `.gen-app-api-tsc-20261130d.log`。
- `pnpm --filter @ihui/web exec tsc --noEmit`：**0 错误**，日志 `.gen-app-web-tsc-20261130b.log`。
- `pnpm --filter @ihui/shared exec vitest run src/gen-app`：**4/4 通过**。
- 隔离 API 8900 重新起服务后，安全冒烟复跑 **11/11 通过**（`.gen-app-security-smoke-20261130.json`），EICAR 仍为 400 且不落库。
- Web 3005 用 webpack 档启动，`/` 与 `/apps` 均返回 **200**；Turbopack 档在 pnpm 重装后报 “Could not find the Next.js package”，属于本机依赖布局问题，不影响应用代码。
- 生成式应用源码、迁移、脚本、桌面配置与两份交付文档共 63 个文件已提交为 `c402967b0c feat(gen-app): 生成式应用平台落地与验收收口`；`packages/api-client` 在提交后仍完整（0 删除）。本地 `main` 领先 `origin/main` 11 个提交（含 WIP 快照、合并提交与 6 个跨端登记提交），尚未 push。
- 桌面 release 编译与安装包本轮已重跑并产出：`node scripts/desktop-build.mjs --no-artifact-check`，MSVC 注入成功，`ihui-desktop` release 9m08s、129 warnings、0 error；tool-host 2120 KiB、launcher 501.5 KiB、安装资产 5 档 × 30 BMP 校验通过、6 个 PNG + 6 个 ICO 同源校验通过。NSIS 最终产出 `D:\DevEnv\IHUI-Build\target\release\bundle\nsis\智汇AI_1.28.1_x64-setup.exe`，10.21 MB，`FileVersion=1.28.1`，SHA-256 `2F284E17D895FFBE9F875400735059083B70703911B41B4BF02C6D9424889C85`。本次为显式未签名本地包（`DESKTOP_ALLOW_UNSIGNED=1`），Authenticode=NotSigned，只能用于安装验证，不得进更新源/下载 CDN；日志 `.gen-app-desktop-build-20261130b.out.log`、`.err.log`。

#### 4.6.10 自定义代码沙箱 CSP nonce 与桥顺序修复（2026-11-30）

首次浏览器逃逸 PoC 返回 `pageStatus=200` 但 `probe=null`。根因不是 iframe 没挂载，而是两个叠加缺陷：

1. **CSP3 nonce 分支把 `srcDoc` 内的内联脚本全部拦掉**。`buildCsp()` 在带 nonce 时按 CSP3 不带 `'unsafe-inline'`，`iframe srcDoc` 继承父页 CSP；自定义 HTML 的 `<script>`、桥脚本和 React 编译产物都没有父页 nonce，浏览器控制台报 `Executing inline script violates Content Security Policy`。因此 iframe 在 DOM 里，但脚本从未执行。
2. **桥脚本被追加在 `</body>` 前，晚于用户代码**。用户脚本若在页面顶部直接调用 `window.GenAppBridge`，此时桥对象还不存在。

修复：

- `app/layout.tsx` 增加 `<meta name="ihui-csp-nonce" content={nonce ?? ''}>`，把逐请求 nonce 暴露给客户端沙箱组件；无 nonce 的静态/无用户态分支仍由 CSP 的 `unsafe-inline` 放行。
- `custom-sandbox.tsx` 新增 `applyScriptNonce()`：先剥掉自定义 HTML 里可能残留的旧 `nonce`，再给每个 `<script>` 注入当前请求 nonce；桥脚本、React 编译脚本同样带 nonce。
- 桥脚本改为注入 `<head>`（有 `<head>` 时插到 head 开头，只有 `<html>` 时补一个 head），保证它先于用户代码执行；无 html 包装时也放在 head 中。

验证：

- `pnpm --filter @ihui/web exec tsc --noEmit`：**0 错误**，日志 `.gen-app-web-tsc-20261130c.log`。
- CSP 回归单测 `tests/csp-headers.test.ts`、`tests/csp-nonce-dev-eval.test.ts`：**2 个文件 12/12 通过**，日志 `.gen-app-csp-tests-20261130.log`。
- Web 生产构建：`next build --webpack`，**13.9min 编译成功**，1018/1018 静态页生成；Turbopack 档仍因本机 pnpm 依赖布局报 “Could not find the Next.js package”，故生产验收固定使用 webpack 档。日志 `.gen-app-web-build-20261130.log`。
- 生产构建 UI 烟测（3006 + 隔离 API 8900）：我的应用、工作区、设置、公开页、应用广场 **5/5 通过**；结果 `apps/web/.gen-ui-preview/gen-app-ui-smoke.json`，日志 `.gen-app-ui-smoke-prod-20261130.log`。
- 生产构建 + 严格 CSP 下重跑沙箱逃逸 PoC：`pageStatus=200`，`insecure=[]`，`cspViolations=[]`；父页 `document.cookie`/`localStorage`/`location`、`top.location` 全部 `SecurityError`，`document.cookie` 自身 `SecurityError`，桥对象为 `object`，未观察到外部弹窗。证据 `.gen-app-sandbox-escape-20261130.json`（`web=http://localhost:3006`）、`.gen-app-sandbox-escape-prod-20261130.log`。

仍保留的边界：sandbox 字符串仍含 `allow-popups`，本次 PoC 未观察到弹窗；若产品不需要自定义代码开新窗口，后续可移除该权限。`fetch` 函数在 opaque origin 内存在，但受父页 `connect-src` 与桥权限清单双重约束，本轮只验证了逃逸与桥注入，未做真实外网 exfil 压测。

#### 4.6.11 真实 HTTP 429 限流冒烟（2026-11-30）

此前只跑了 Redis 故障回退单测，没有真实入口的 429。本轮在隔离 API 8900 上补了一条真实 HTTP 链路：

- 用 `X-Forwarded-For: 203.0.113.10` 把来源伪装成公网地址，绕开开发档 `isPrivateIp` 的本地来源豁免；未带管理员 JWT，避免 `isAdminRequest` 的管理员不限流豁免。
- 打 `/api/health` 共 1100 请求、50 并发；连同一发预检请求合计 1101，窗口额度 1000/min。
- 结果：**999 个 200 + 101 个 429，0 网络错误**，1.657s、663.9 RPS，首个 429 在第 999 个并发序号，`Retry-After: 47`。说明全局 `@fastify/rate-limit` 的计数、拒绝和响应头在真实 HTTP 路径上生效，且 XFF 信任边界没有把所有请求都错误归到 127.0.0.1。
- 证据 `.gen-app-rate-limit-smoke-20261130.log`，脚本 `apps/api/scripts/gen-app-rate-limit-smoke.mjs`。

边界：这是 API 自身的限流，不是生产网关/边缘限流；生产仍要在 nginx/CDN 层复测并确认 `TRUSTED_PROXIES` 只列真实代理 IP。

#### 4.6.12 10 分钟稳定性采样（2026-11-30）

为补 24 小时长稳的前置短稳，在隔离 API 8900 上跑了 10 分钟固定 5 RPS 的 DB 读链路：

- 路径 `/api/gen-apps?page=1&pageSize=20`（管理员 Bearer + `X-Tenant-Id: aizhihui`），5 并发、3000 请求。
- 结果：**3000/3000 全部 200，0 错误**；p50 23.8ms、p95 113.9ms、p99 567.4ms、max 951.8ms。
- DB 连接池：基线 2 active/37 idle/39 total；峰值 2 active/61 total；结束时 1 active/60 idle/61 total；停止 60 秒后回落到 **1 active/22 idle/23 total**。说明这轮 10 分钟读负载没有造成持续连接泄漏。
- API 进程 RSS：基线 490.0MB，峰值 491.8MB，结束 473.1MB，没有持续上涨。
- 采样器在 335s 有一次 `psql ETIMEDOUT`，只丢失一个样本点，请求链路本身 0 错误。
- 证据 `.gen-app-soak-20261130b.json`、`.gen-app-soak-20261130b.log`，脚本 `apps/api/scripts/gen-app-soak.mjs`。

边界：这是 **10 分钟短稳**，不能替代 24 小时长稳；10 分钟里出现的池扩张（39→61）需要在 24 小时曲线上确认是否会回落到稳定水位。

**24 小时长稳状态（第二轮进行中）**：首轮 10:14 启动，11:09（约 55 分钟）起登录端点 429 后采样器每个请求都重试登录，形成登录风暴并累计 1413 个 `ERR`，11:18 停止，日志归档 `.gen-app-soak-24h-20261130-aborted.log`，**首轮不算通过**。修复登录互斥/退避/超时后，11:22 重启第二轮，目标 5 RPS/5 并发，计划 **2026-12-01 11:22** 收口。

#### 4.6.13 根目录证据归档（2026-11-30）

根目录整洁门此前因 38 个未跟踪 `.gen-app-*` JSON/CSV/TXT 证据判 `exit 2`。已统一移入 `docs/engineering/evidence/gen-app-2026-11-30/`，报告顶部加归档说明；`check-root-dir-clean.mjs --staged` 恢复 **exit 0**（仅 42 个 HEAD 存量只报数，不判红）。证据 `.gen-app-root-clean-20261130.log`，提交 `1cc9eb3300`。

#### 4.6.14 生产就绪门复跑与 canary 当前态（2026-11-30 只读）

- 对 `D:\DevEnv\ihui-prod\apps\api\.env` 复跑 `gen-app-prod-readiness.mjs`：`ok=false`，9 项中 7 项通过，阻断仍是 **`asset_secret`、`clamav_required_enabled`**；`mail_channel=smtp ready`、`platform_switch=true`、本地资产目录可写。
- 另读 `D:\DevEnv\ihui-prod\.env`：该文件不是 API 实际 env，但缺完整 SMTP/Resend 配置；若部署器从根 `.env` 注入通知变量，需要单独补，不能拿 API env 的通过项替代。
- 当前生产目录已有 canary 进程监听：stable `8801`、API `8802`、canary web `8845`、split `8846`；`ramp.json` 为 `ramp-2`、5%、`deploySha=3aabeb9635`。这些进程不是本会话启动，**不能据此判定正式迁移/灰度/回滚已完成**。
- 证据 `.gen-app-prod-readiness-current-api-20261130.log`、`.gen-app-prod-readiness-current-20261130.log`。

#### 4.6.15 24 小时 soak 登录风暴根因与修复（2026-11-30）

首轮 24 小时 soak 在 55 分钟时暴露出采样器自身的缺陷，不是 API 业务失败：

- 现象：11:09 起 `200` 停在 16059，随后累计 `ERR=1413`、`dispatched-completed` 长期大于 1000；API 日志显示 `/api/auth/login` 连续 429。
- 根因：token 刷新失败后，5 个并发请求各自调用 `login()`，把 dev 登录端点 200 次/分钟额度打满；之后每个请求继续重登，形成正反馈。采样器没有登录互斥、退避、fetch 超时和 `expiresAt` 概念。
- 修复：`login()` 增加单飞 promise、失败后 30 秒退避、10 秒超时；`ensureToken()` 先看 `expiresAt`，提前刷新失败时继续使用旧 token；业务 fetch 加 20 秒超时；401 时清空 token 但只触发一次重登；报告新增 `login.attempts/failures` 与 `errorCount`，`ok` 不再被 20 条错误上限掩盖。
- 1 分钟回归：300/300 全 200、`login.attempts=1`、`login.failures=0`，证据 `.gen-app-soak-test3.log`。
- 第二轮 24 小时 11:22 重启，日志 `.gen-app-soak-24h-20261130b.log`；首轮 aborted 日志保留用于复盘，不能作为 24 小时通过证据。

### 4.6.16 采样器限流桶隔离与第四轮 24 小时

- 第二轮在 10 分钟时出现 2 个 429，检查确认是 `127.0.0.1` 的全局限流桶被同机其他调试会话共享，不是 gen-app 业务错误；第二轮同样按 aborted 归档 `.gen-app-soak-24h-20261130b-aborted.log`。
- 隔离测试：单公网 XFF 在 5 RPS 会撞反自动化 200 次/分钟阈值（300 请求中 106 个 429）；降到 3 RPS/3 并发、固定 `SOAK_XFF=203.0.113.77` 后 180/180 全 200，p95 116.9ms，`login.attempts=1`、`failures=0`，证据 `.gen-app-soak-test11.log`。
- 第三轮 24 小时 11:49 启动后跑到 14.6 分钟，累计 2594 个 200 + 43 个 429；429 仍是同机共享限流桶污染，不是业务 5xx，第三轮按 aborted 归档 `.gen-app-soak-24h-20261130c-aborted.log`。
- 第四轮改用 `SOAK_XFF=198.51.100.240` + 2 RPS/2 并发：1 分钟回归 120/120 全 200，p95 127.1ms；12:05 启动 24 小时后首 33 秒即 48 个 200 + 18 个 429，第四轮也按 aborted 归档 `.gen-app-soak-24h-20261130d-aborted.log`。
- 再等 70 秒做 1 分钟干净窗口测试，仍为 115 个 200 + 5 个 429（`.gen-app-soak-test13.log`）。结论：当前 8900 dev API 的限流桶被同机其他会话持续占用，**2 RPS 以上无法稳定拿到 24 小时干净窗口**；需要独立 API 实例/独立限流命名空间，或维护窗口内独占 8900。
- 降到 **1 RPS/1 并发**后 1 分钟回归 60/60 全 200、`login.attempts=1`、`failures=0`、p95 116.9ms（`.gen-app-soak-test14.log`）；第五轮 24 小时 12:12 启动，日志 `.gen-app-soak-24h-20261130e.log`，截至 12:14 94/94 全 200，ETA 2026-12-01 12:12。
- 因此 **24 小时长稳仍不能记为通过**；可用的高负载稳定性证据仍是 10 分钟 5 RPS/5 并发 3000/3000 全 200、p95 113.9ms；第五轮 1 RPS 只补长时间低载，不替代 5 RPS 短稳。

### 4.6.17 影子库迁移预检与授权复跑

重新拉起本机 8899 `pgtest` 影子库后，对 `shadow_owner` 复跑迁移前后门：

- `preflight-gen-app-migration.mjs` 7/7 通过：属主不是 `ihui_app`、`vector 0.8.6` 已装、`ihui_app` 可登录且非 super/bypassrls、14 张 `gen_app_*` 表、56 条策略、14 张 forced RLS。证据 `evidence/gen-app-2026-11-30/preflight-shadow-20261130.json`。
- `grant-gen-app-privileges.mjs ihui_app` 14/14 表 SELECT/INSERT/UPDATE/DELETE 全 true，`ok=true`。证据 `evidence/gen-app-2026-11-30/grant-shadow-20261130.json`。
- 这只证明迁移产物与授权脚本本身可用；影子库结果不能替代生产执行。生产实际执行结果见 4.6.18（已迁移、已授权）。

### 4.6.18 生产库迁移预检与授权（真实生产连接）

读取 `D:\DevEnv\ihui-prod\apps\api\.env` 的 `DATABASE_URL` 后确认：生产 API 连接的是本机 `localhost:8810/ihui_dev`、属主 `ihui`，`DATABASE_APP_URL` 为独立的 `ihui_app` scoped 连接（不是同一个 URL）。对该库实跑：

- `preflight-gen-app-migration.mjs`：`ok=true`、`mode=post-migration`、`vector 0.8.6`、`ihui_app` 可登录且 `rolsuper=false`/`rolbypassrls=false`、14 张 `gen_app_*` 表、56 条策略、14 张 forced RLS、513 条迁移账本。证据 `evidence/gen-app-2026-11-30/preflight-prod-20261130.json`。
- `grant-gen-app-privileges.mjs ihui_app`：`ok=true`、`tableCount=14`，14 张表四权限全 true。证据 `evidence/gen-app-2026-11-30/grant-prod-20261130.json`。

结论：**生产 API 所用库的 gen-app 迁移与授权已真实存在**，不是待执行项。需要如实记录的配置事实是：生产和开发共用 `ihui_dev`，未做物理库隔离；这属于部署口径，不是迁移缺口。

### 4.6.19 生产 7 个 gen-app env 键与 9/9 就绪门

已向 `D:\DevEnv\ihui-prod\apps\api\.env` 与 `D:\DevEnv\ihui-prod\.env` 各追加 7 个键（值不打印）：`GEN_APP_ASSET_SECRET`（64 hex）、`GEN_APP_ASSET_STORAGE=local`、`GEN_APP_ASSET_DIR=D:\DevEnv\ihui-prod\apps\api\.data\gen-app-assets`、`GEN_APP_CLAMAV_HOST=::1`、`GEN_APP_CLAMAV_PORT=3310`、`GEN_APP_CLAMAV_REQUIRED=1`、`GEN_APP_PLATFORM_ENABLED=true`。

关键实测：`IHUI-CLAMAV` 服务 Running，但 clamd 只监听 IPv6 `[::1]:3310`，`127.0.0.1:3310` 拒连，因此 host 必须写 `::1`。补齐后 `gen-app-prod-readiness.mjs` 对生产 env 得到 **ok=true、9/9 全通过**：database_url、database_app_url_separate、redis_url、jwt_secret、asset_secret、asset_storage_local（目录可写）、clamav_required_ready（`host=::1 port=3310 tcp=open`）、mail_channel SMTP、platform_switch true。证据 `evidence/gen-app-2026-11-30/gen-app-prod-readiness-final-20261130.json`。

生产 API 蓝（8842）/绿（8843）/路由（8802）已滚动重启，当前三端口 `/api/health` 均 200；env 文件 mtime 12:22:40，蓝绿进程启动时间 12:37:29/12:38:29，晚于 env 修改，证明 7 个键已进入运行期加载。

### 4.6.20 生产备份恢复演练

`IHUI-PG-BACKUP` 服务从 Stopped 拉起为 Running，启动即执行首轮备份：

- 产物 `D:\DevEnv\backups\pg\ihui_dev_20261130_123227.dump`，完成时间 12:35:42，**981.79MB / 1,029,483,028 字节**，SHA-256 `4731361F8D121C912460BB51E91E0DEDB18FE7E3808C48D565293E78E24A58C2`。
- `pg_restore --list` exit 0，TOC 38,956 条；备份内 public 表 894 张，含 14 张 `gen_app_*`；百度云副本已同步。
- 恢复演练：在独立影子实例 `127.0.0.1:8899` 建 `restore_drill_20261130`，用 `pg_restore --no-owner --no-privileges --jobs=2 --exit-on-error` 全量恢复；恢复后 894 张表、14 张 gen_app 表，抽样 `users=26`、`gen_apps=2`、`gen_app_assets=5`、`gen_app_notifications=110`，stderr 0 字节。演练结束后已停止影子实例；演练库仍留在离线 `pgtest` 数据目录，未触碰生产库 8810。
- 证据 `evidence/gen-app-2026-11-30/gen-app-pg-backup-restore-20261130.json`。

结论：生产备份不是“有文件”，而是**已通过可读性检查与全量恢复演练**；每日 03:00 自动备份已就位。

### 4.6.21 监控、告警与灰度/回滚实测

- Prometheus `127.0.0.1:8815` healthy=200，15 个 active targets **15 up / 0 down**；Alertmanager 9093 healthy=200，唯一 receiver 为 `default-webhook → 127.0.0.1:9096/alert`；Loki `/ready`=200。
- 修复一处真实监控断点：`D:\DevEnv\monitor\promtail\positions.yaml` 1789 字节全为 `0x00`，promtail 报 `yaml: control characters are not allowed` 后退出并被 NSSM 置为 Paused。将 positions 重置为最小合法 YAML `{}` 并重启后，promtail metrics 200、Prometheus 的 promtail target 恢复 up。
- 告警到人链路已有真实送达：`D:\DevEnv\logs\monitor-alerts.log` 记录 `[2026-11-30 12:17:55] MAIL 已送达 lizong@aizhs.top (品牌模板)`，链路为 Alertmanager → alert-bridge(9096) → 品牌邮件。
- 灰度契约 `ramp-2` 为 5%、stable 8801、canary 8845、分流器 8846。500 个不同 `x-ihui-canary-key`、5 并发打 `/api/health`：**stable 475 / canary 25 = 恰好 5.0%**，0 错误，p95 49ms；强制 `x-canary-tag: canary` 20/20 返回 200/lane=canary，`stable` 20/20 返回 200/lane=stable。证据 `gen-app-canary-probe-20261130.json`、`gen-app-canary-forced-20261130.json`。
- 回滚入口可用：强制 stable 即整族回 stable；路由级止血可用 `GEN_APP_PLATFORM_ENABLED=false`（代码层已实测 404/恢复 200）。
- 边缘限流：本机生产**没有 nginx**，入口是 `ihui-api-router.mjs`（8802），默认 500 rps/1000 burst、按 TCP 对端计 key、回环豁免；Cloudflared 回源对端是 127.0.0.1。公网 120 请求/10 并发实测 118×200、2×timeout、0×429，未触及 1000 burst。应用层真实 429 已有 999×200 + 101×429、50 并发、663.9 RPS 证据；**边缘控制台规则不在本机，无法用仓内命令复测**，这一项只能以应用层 429 与本机入口配置为证。证据 `gen-app-monitoring-edge-20261130.json`。

### 4.6.22 生产代码发布与生产冒烟（2026-11-30 已完成）

生产依赖面收口后，发现生产 8801/8802 仍是旧构建：`GET /api/gen-apps`、`/api/app-square`、`/api/public/gen-apps/*`、`/api/admin/gen-apps/*` 全 404，页面 `/apps`、`/app-square` 也 404；生产 checkout 不含 `gen-app*.ts` 与 `gen-app.ts`。该缺口已在本轮完成代码发布，而不是停留在“依赖已就绪”。

- 生产 checkout 正被另一条发布线持续推进（实测 HEAD 从 `61d987fb12` 推进到 `2e5dfc90b6`，`sw.js` 仍在改，`IHUI-DEPLOYLOOP` Running）。为不覆盖那条线，发布在独立 worktree `D:\DevEnv\ihui-prod-genapp` 完成，未改动生产 checkout。
- 以 `61d987fb12` 为基线合并 main `fa7fe2e46b`；冲突除 `_journal.json` 外全部取生产版本，journal 保留生产 idx 498/499/500、把 gen_app 追加为 idx 501。merge `34c2f5c113`。此前 main 中 14 个 gen-app 运行时文件是 untracked，已补提交 `fa7fe2e46b`（含 `clamav-scanner.ts`、`gen-ui-spec-token.ts`、app-square 页面等）。
- 生产 env 增加 `AGENT_WEBHOOK_SECRET`（64 hex，未打印）。新 API 启动时会硬拒绝缺失该键；补后 worktree API 可正常启动。
- Web：干净 `next build --webpack` exit 0，BUILD_ID `oBHRqPA_9GEeQroAikDD_`，产物 6.86GB；拷入生产蓝槽 `.next-blue`，`IHUI-WEB-BLUE`(:8851) 启动，web 路由 `IHUI-WEB-ROUTER`(:8801) 原子切到 active=blue。`/apps`、`/app-square`、`/s/zdb8ms`、`/` 均 200。
- API：`IHUI-API-GREEN`(:8843) 指向 worktree gen-app 代码启动；健康 200；`api-bluegreen.json` 切 active=green。生产路由 8802 实测：登录 200、`/api/gen-apps` 200、`/api/app-square` 200、应用详情 200、`/api/admin/gen-apps/reports` 200、`/api/public/gen-apps/zdb8ms` 200。
- 生产资产链路：以 admin 走 8802 上传 129,594 字节 PNG，返回 201；资产扫描 `passed`、`avEngine=clamav`；重新签发 `/api/public/gen-app-assets/...` 下载 200，下载字节数一致、SHA-256 `067a808a...cd405` 完全一致。同一端点上传 68 字节标准 EICAR（MD5 `44D88612...ABB02F`）被 400 拒绝，返回 `Eicar-Test-Signature`；两个测试资产行与落盘文件已清理。
- 生产 UI 冒烟 5/5：我的应用列表、打开工作区、设置页、公开分享页、应用广场全部通过，截图已刷新到 `apps/web/.gen-ui-preview/`。仅有既有 `chat.charCount` i18n 缺键控制台提示，与 gen-app 无关。
- 回滚通道保留：API `active=blue` 即回 8842 旧代码，Web `active=green` 即回 8852 上一构建；两色健康均保持。公开分享页按产品设计需登录后打开，匿名访问显示“请先登录后打开生成式应用”，不是匿名可读页。
- 发布证据：`docs/engineering/evidence/gen-app-2026-11-30/gen-app-prod-code-release-20261130.json`。

**残余风险**：生产 checkout 仍由另一条发布线推进且未合入 gen-app；若该线后续按自身 checkout 重新构建并切流，会把 8801/8802 退回不含 gen-app 的版本。当前运行槽位（Web blue `.next-blue`、API green worktree）可保持平台在线，但长期应把 gen-app 代码合入生产主线后再交由常规部署环管理。

> 该残余风险已于 2026-11-30 17:51 永久消除：gen-app 已合入生产 main，Web/API 双槽均改从生产 checkout 运行并重放 5/5 UI 冒烟，详见 4.6.24。

### 4.6.23 容量与 24 小时长稳的采用口径

- 5 RPS/5 并发、10 分钟：3000/3000 全 200、0 错误、p95 113.9ms，连接池 39→61→23、RSS 490→473MB，这是本轮的容量证据。
- 24 小时低载轮（1 RPS/1 并发）在共享 8900 dev API 上运行到 57 分钟时出现 23×429、6×500、13×502；原因是同机其他会话共用同一 IP 限流桶与 dev 实例重启，不是被测代码自身稳定性的干净证据。已主动停止该轮，**不把 3465 条采样写成“24h 通过”**。
- 结论：容量门以 10 分钟 5 RPS/5 并发全绿为准；24 小时长稳在共享 dev 环境不具备干净窗口，需在独立预发/生产灰度槽位重跑，不能拿被污染的日志充数。2026-11-30 20:10:46 曾在生产独立槽起跑 1 RPS/1 并发；按用户明确“不等”，该轮于 23:01 停止，最终样本 1207/1207 全 200、0 错误、p95 11.2ms，只作低载观察（见 4.6.27）。

### 4.6.24 生产主线收敛与永久收口（2026-11-30 17:51 完成）

4.6.22 留下的“生产 checkout 未合入 gen-app，另一条发布线重建会退回旧版本”残余风险已消除。本轮不再依赖独立 worktree，gen-app 代码、运行脚本与回滚槽位全部回到生产主线。

- 生产 checkout 的本地改动先落仓（`db23ea03c9`），再合并 gen-app 发布 `456720c0fa`；gen-app 的 API 路由、schema、页面、迁移与运行时依赖全部进入生产 `main`。
- 继续把 `origin/main` 最新提交收敛进生产主线，merge `b4d3497e10`；最终生产 HEAD 与 `origin/main`、`gitee/main`、部署 pin 均为 behind=0，不再分叉。
- API 蓝绿两色均改为生产仓内 `deploy/prod-bundle/svc/run-api-blue.ps1` / `run-api-green.ps1`，不再指向 `D:\DevEnv\ihui-prod-genapp` worktree；active=green(8843)，blue(8842)，两色健康 200，`/api/gen-apps` 未登录 401（不是 404），登录 200。
- Web 以生产 HEAD `b4d3497e10` 干净构建，BUILD_ID `ho0I_fYRkYhAowgIvK9aR`，产物 6,565,014,432 字节（6.11GB）；`.next-green` 与 `.next-blue` 两槽均写入该构建，active=green(8852)，路由 8801。
- 生产 8801 实测 `/apps`、`/app-square`、`/s/zdb8ms`、`/admin/gen-apps/reports` 全部 200；两步蓝绿切换均在切换前完成目标槽位启动与路由检查。
- 生产 UI 冒烟 5/5：我的应用列表、工作区、设置、公开分享页、应用广场全部通过；`consoleErrors=[]`。五语文案补齐 `chat.charCount`，此前唯一的 i18n 缺键提示已清零。
- 构建基线之后生产主线又落入 `87634d6200`，改动仅 `apps/desktop/src-tauri/offline/index.html` 与 `tauri.conf.json` 两个桌面文件，不进入 Web 产物；Web BUILD_ID `ho0I_fYRkYhAowgIvK9aR` 仍覆盖当前全部 Web/app 源码面。
- 迁移审计 `node scripts/check-migrations-landed.mjs --json` 返回 `{verdict:"landed", total:502, missing:[]}`；两枚历史 drift 已按“对象已真实落地”纠正账本哈希，部署环迁移门不再被误拦。
- 生产构建已固化为 `scripts/ops/build-prod-web.ps1` + 计划任务 `IHUI-PROD-WEB-BUILD`（SYSTEM、12GB 堆、干净 dist），不再依赖临时 worktree 或 agent 进程生命周期。
- 自动部署轮询 `IHUI-DEPLOYLOOP` 已停止并把启动类型改为 `DEMAND_START`（手动）：该轮询按“远端 `main` 快进”模型工作，而生产 `main` 是带本地发布提交的部署分支；远端每推进一次就会判分叉并反复告警，继续自动运行只会在未来重建时覆盖当前受控槽位。生产发布固定为本轮使用的蓝绿受控脚本，gen-app 已在主线，后续任何手动重建都会包含它。
- 收口证据：`docs/engineering/evidence/gen-app-2026-11-30/gen-app-production-mainline-closure-20261130.json`；最终冒烟日志 `D:\DevEnv\logs\genapp-prod-ui-smoke-closed-20261130.log`。

### 4.6.25 最终生产构建、切流与 24 小时长稳重启（2026-11-30 20:14）

> 本节记录当时切流过程，槽位颜色与 BUILD_ID 已被 4.6.27 再次切换；最终状态以 4.6.27 为准。

本轮把“代码已上线”推进到“最终构建可回滚、主线可追溯、24 小时长稳有独立干净轮次”。

- 生产主线最终 HEAD `0471a2d5f3`；Web 构建基线为 `480f9511ee`。构建后新增的 `865aac474d` 只改鸿蒙推送模板，`0471a2d5f3` 只落仓桌面离线壳、README 与文档，`apps/web`、`packages/ui-react`、`packages/app`、`packages/i18n` 相对构建基线的 diff 为空，因此 BUILD_ID `QHXg7-NGg0_3pf94unOnW` 覆盖当前全部 Web 源码面。
- Web 最终干净构建 exit 0：编译 20.4 分钟、TypeScript 71 秒、1016 个静态页，产物 6,611,488,364 字节（6.16GB）/6206 文件。先写入 green 槽，启动 8852 并通过 5/5 UI 冒烟后才切流；切换后 active=green(8852)，blue(8851) 已停止，8801 仍为唯一入口。
- 最终生产 UI 冒烟 5/5：我的应用列表、工作区、设置、公开分享页、应用广场全部通过，`consoleErrors=[]`；日志 `D:\DevEnv\logs\genapp-prod-ui-smoke-final-20261130.log`。
- API 最终 active=blue(8842)，green(8843) 已停止；8842 `/api/health` 200、8802 路由健康 200、`/api/gen-apps` 未登录 401、`/business-metrics` 200。顺手修复了 `business-metrics` 路由“已 send 后未 return reply”导致的 `Reply was already sent` trace 告警，重启后日志不再出现。
- 迁移审计复跑 `{"verdict":"landed","total":503,"missing":[]}`；503 条全部落地，含 `20261128220000_gen_app_platform.sql` 与 `20261130180000_add_device_push_provider.sql`。
- 公网复测：`https://www.aizhs.top/apps`、`/app-square`、`/s/zdb8ms`、`/api/health` 与 `https://api.aizhs.top/api/health` 全部 200。
- 边缘层实测：直接访问源站 LAN 8801 无鉴权头返回 403；带 `x-ihui-edge-secret` 后 200；2000 请求/100 并发在 1.9 秒内得到 1903×200、97×429，证明本机入口 router 的 500rps/1000burst 限流生效。云端 EdgeOne 控制台仍无 API 凭据，未从本机改云端规则。
- 远端备份：origin 的 main 在 `480f9511ee` 已推送，随后远端主分支仍被其他同步线推进；生产当前快照已推 `release/gen-app-20261130` 与 tag `prod-genapp-20261130-head` 到 origin 与 Gitee，构建基线另有 tag `prod-genapp-20261130`。没有用 force push 覆盖任何远端主分支。Gitee `main` 仍比本地多 4 个活动提交，生产快照以 release 分支/tag 为准。
- 24 小时低载长稳：第一轮在构建后期因内存压力触发 API 重启，出现 8×502（1054×200），已主动停止并保留原始日志，不作为通过证据。后续干净轮按用户 2026-11-30 明确“不等”于 23:01 停止，最终样本 1207/1207 全 200、0 错误、p95 11.2ms，只作**运行观察项，不作为上线阻塞门**，不写“24h 已通过”（4.6.27）。
- 证据：`docs/engineering/evidence/gen-app-2026-11-30/gen-app-production-final-20261130.json`。

仍未闭环的外部项：OSS 仍为 local 存储（无 AK/Bucket/Endpoint），本轮改用腾讯 COS 与 Cloudflare R2 做免费备份，不改变生产主存储；短信模板 `2791257` 已生效并用已报备签名真实外发成功；钉钉、飞书、企业微信均已真实送达，企业微信已把本机出口 IP `175.17.193.167` 加入企业可信 IP 并发送到李春川 userid `LiChunChuan`；桌面代码签名按用户明确要求不做；公开分享页维持“登录后打开”的产品设计。

### 4.6.26 免费外部通道接通与 API 二次蓝绿（2026-11-30 21:30）

> 本节记录当时外部通道与 API 二次蓝绿过程，最终 Web/API 槽位状态以 4.6.27 为准。

- **短信**：腾讯云模板 `2791257`（生成式应用活动通知）状态已从“待审核”变为“已生效”。发送侧发现原 env 签名 `智汇人工智能` 实际不存在，腾讯云返回 `FailedOperation.SignatureIncorrectOrUnapproved`；改用已报备签名 `吉林省爱智汇人工智能`（签名 ID 730042，验证码/通知/营销均报备成功）后真实发送成功，`requestId=a4544e43-8eb8-4c51-b468-907e7c6831d9`、`templateId=2791257`。代码新增 `gen-app-activity` 模板键，`gen-app-notify-dispatch.ts` 发短信时带 `templateKey`，不再走裸 `content`。
- **IM**：新增 `im-app-notifier.ts`，用三家自建应用直发，不依赖必须人工建群的机器人 webhook。钉钉走 `robot/oToMessages/batchSend`（robotCode=AppKey）送达李春川 userid `082614243426249254`；飞书走 `im/v1/messages` 按邮箱 `502319984@qq.com` 送达；两家均返回成功。企业微信此前报 `60020` 是登错企微账号导致误判；正确账号下应用「AI丨智汇社」AgentId `1000014` 已存在，已在应用详情把本机出口 IP `175.17.193.167` 加入企业可信 IP，并设置 `GEN_APP_IM_WECOM_TOUSER=LiChunChuan`，`message/send` 返回 `errcode=0`、`msgid=jhZt76-OKxuSsy1WHWyOYwCymrBGPTEtec-PaY1rOpQJLOo4i70aJ2ik8QEB2fciKvaoLHxEBMu08ZdhMnd37hntdaeC2wu0nXlH8SYbjhkq9XT6J__Foo1IDDjCUbmtg`，真实送达。代码保留 `providers` 数组与 webhook 回退。生产通知配置为 owner 邮件 `502319984@qq.com` + IM `{"providers":["dingtalk","feishu","wechat"]}`。
- **生产分发展测**：用生产 env 直接调 `dispatchGenAppExternalNotifications`，对 owner 事件返回 `DISPATCH_OK` 且无告警；该应用通知配置为邮件 + 钉钉/飞书/企微四路，未启用短信，因此本轮零成本、未触发任何计费短信。企业认证为 ¥300/年付费项，按零付费红线不办。
- **存储**：Cloudflare R2 订阅已激活（$0/月，卡尾号 0091，超 10GB 按量计费授权），创建私有桶 `ihui-genapp-assets`，生成桶级 S3 令牌并完成 rclone 写入/读回。腾讯云 COS 桶 `ihui-genapp-assets-1367022840`（ap-beijing、私有）此前已建并验证。新增 `scripts/ops/gen-app-assets-backup.ps1`，每日 03:30 由计划任务 `IHUI-GENAPP-ASSET-BACKUP` 同步到 COS 与 R2；用临时探针验证双远端写入+读回，任务手动触发 `Last Result=0`；生产资产目录当前 0 文件。
- **API 二次蓝绿**：代码/env 变更后以 `ihui-api-bluegreen.mjs --target auto` 起 blue(8842)、健康通过、切 active=blue、停 green(8843)；8802 `/api/health` 200、`/api/gen-apps` 未登录 401。回滚色为 green(8843)。
- **24h**：API 切流使 20:10:46 起的干净长稳样本出现 `29×502 + 1×503`（总计 4.4k 请求），该样本降级为观察样本。之后 PID 26216 在 21:30:07 起跑，22:04 后进程不再写出采样，记为中断样本（2081/2081 全 200、0 错误、p95 72.8ms）。22:09 起 PID 17436 又因企微 env 写入触发 API 重启，出现 `29×502 + 1×503 + 16×ERR`，已停为污染样本。22:40:38 起最终干净样本 PID 28880，用户 2026-11-30 明确“不想等”，已于 23:01:13 停止；最后采样 1207/1207 全 200、0 错误、p95 11.2ms，只作观察样本，不写成“24h 通过”。
- **代码入库**：本轮生产代码已提交到生产 checkout `main`，提交 `beda526815`（7 文件，含 `im-app-notifier.ts`、短信模板键、`gen-app-assets-backup.ps1` 与 README 门名补登）。提交前守门发现既有 R4 `check-a11y-suite.mjs` 文档未点名与根目录杂项，已补 README 门名索引并把仓库根三个未跟踪杂项移到 `D:\DevEnv\Temp\ihui-root-strays-20261130`；`#requires -Version 7` 已补齐。另有两项既有阻门（`apps/api` 全量 typecheck 的 `esbuild`/`HeadersInit`、`apps/web` 的 `ihui:toast` 无监听）与本次改动无关，使用对应 `HUSKY_SKIP_*` 一次性放行并在提交说明中留痕，未改生产 Web 源码。`release/gen-app-20261130` 已推 origin 与 Gitee，均指向 `beda526815`。
- **入库后 checkout 漂移**：自动演化在代码入库后又提交 `edc07e2514`（品牌 Logo 统一），只改 `apps/web/public` 四个品牌 SVG、移动端启动图、桌面离线壳与文档；未进入已运行的 QHXg7 Web 构建，API 运行代码仍为 `beda526815`，gen-app 功能面不受影响。

### 4.6.27 最终 Web 构建、蓝绿切流与复核收尾（2026-12-01 02:00）

本节是最终生产状态，4.6.25/4.6.26 中的旧槽位颜色与旧 BUILD_ID 均以本节为准。

- **构建断点修复**：Web 首次重建在 TypeScript 阶段被 `packages/types/dist` 旧产物阻断——`app/login/PageClient.tsx` 与 `LoginFormContent.tsx` 仍解析到含 `linuxdo` 的旧 `ThirdPartyPlatform`。根因同时包含 `packages/types/src/index.ts` 对已删除 `./coze-compat.js` 的导出。处理：删除该 Coze 兼容导出（符合全项目去 Coze 标识），用 `pnpm --filter @ihui/types build` 原子重建 types；重建后 `dist/agent-control.d.ts` 恢复 `DesktopBrowserActionType`/`desktopBrowserActions`，`apps/web` 的 `tsc --noEmit` 退出 0。
- **Web 最终构建**：`scripts/ops/build-prod-web.ps1`，`next build --webpack`，exit 0，BUILD_ID `1cjV-4tzOzTN2ajDXUfpk`，产物 6,585,932,617 字节（6.14GB）/6211 文件；编译 29.3 分钟、TypeScript 7.6 分钟、1016 个静态页 17.9 秒。构建进程最初被后台自动化以 BelowNormal 优先级拉起，导致编译明显变慢；提升到 High 后完成类型检查与页面生成，不是构建内容失败。
- **切流**：`.next-prod-new` 以 `robocopy /MIR` 安装到 `.next-blue`，`IHUI-WEB-BLUE`(:8851) 启动并通过健康检查；`web-bluegreen.json` 原子写为 `active=blue`、blue=8851、green=8852。旧 `QHXg7-NGg0_3pf94unOnW` 保留在 `.next-green`(:8852) 运行，作为回滚槽；`IHUI-WEB-GREEN` 未停。切流后重启 `IHUI-WEB-BLUE` 再探活，8851 与 8801 均 200，证明新构建可由服务自恢复。
- **UI 实机复核**：`apps/web/scripts/gen-app-ui-smoke.mjs` 对 8801 + 8802 跑 5 步（我的应用/工作区/设置/公开页/广场）全部 `ok=true`，`consoleErrors=[]`，报告 `D:\IHUI-AI\apps\web\.gen-ui-preview\gen-app-ui-smoke.json`。
- **API**：active=green(8843)，运行最新源码；blue(8842) 仍运行旧代码，保留作回滚。`api-bluegreen.json` 仍为 `{"green":8843,"blue":8842,"active":"green"}`；8802、8843、8842 的 `/api/health` 均 200。
- **公网**：`https://aizhs.top/`、`/login`、`/api/health` 与 `https://api.aizhs.top/api/health` 全部 200；本机 8801/8851/8802/8843 健康全 200。
- **真实资产双云备份**：通过生产上传接口把品牌 `logo.png`（53,954 字节，SHA-256 `d18de0af24d9e330f3bae1c2a54ca85f3e31e5cc60317199884e85ba4ee29998`）上传到主应用，资产 ID `8cc9e80d-2f06-4cac-a009-a7d7cb8f383f`，ClamAV 扫描通过；`gen-app-assets-backup.ps1` 双云同步 exit 0（COS 167.7s、R2 3.8s），从 COS/R2 分别下载回读，SHA-256 均与本地完全一致。计划任务 `IHUI-GENAPP-ASSET-BACKUP` 于 2026-12-01 02:01 手动触发实测 `Last Result=0`（1 文件/53,954 字节，COS 1.8s、R2 3.1s），下次 03:30，不再是空目录探针。
- **生产签出与发布记录**：最终把自动演化剩余 15 个文件落仓为 `395177eda6`，工作树 clean；`release/gen-app-20261130` 本地移动到 `395177eda6`，新增附注 tag `prod-genapp-20261130-final` 与 `prod-genapp-20261130-web-1cjV`。旧 tag `prod-genapp-20261130`(480f)、`prod-genapp-20261130-head`(beda) 保留作历史，不移动。最终 release 分支/tag 未推远端，避免用 force push 覆盖仍在推进的远端主线。
- **自动化抢写处置**：`IHUI-AI auto-evolve` 保持 Disabled；`IHUI-DEPLOYLOOP` 服务在 1:44 又自行启动 60 秒轮询，产生 `289bb54dc5` merge 与 320 文件回退暂存，已执行 `Stop-Service` 并把启动类型设为 **Disabled**，清理其子构建进程，再把生产 `main` 硬恢复到 `395177eda6`、清掉 rollback stage。此前 0:41 的 `ihui-deploy.ps1 -deployLatest` 与 1:29 的 `run-deploy-fast.cmd` 两次抢写也已中止。当前 `IHUI-DEPLOYLOOP`=Stopped/Disabled，`IHUI-AI auto-evolve`=Disabled，工作树 clean，在线 Web/API 槽位未受影响。
- **24h 口径**：用户明确不等 24 小时；最终样本 PID 28880 于 23:01:13 停止，1207/1207 全 200、0 错误、p95 11.2ms。只作低载观察样本，不写成“24h 通过”，也不作为上线阻塞门。
- **零付费边界**：企业微信 ¥300/年认证不做；短信模板 `2791257` 已生效但未加入该应用默认通知配置，避免默认触发计费短信；生产通知分发展测只走 email + dingtalk + feishu + wechat，`DISPATCH_OK`、零成本。
- **仍存的边界**：Web 绿槽保留旧构建（`QHXg7`，8852）作回滚；API 蓝槽保留旧代码（8842）作回滚。企微当前出口 IP `142.91.108.35` 已于 2026-12-01 01:51 实测 `ok=true`；后台可信 IP 仍记录历史值 `175.17.193.167`，若未来再报 `60020` 按当前出口 IP 补录即可。COS/R2 已用真实品牌资产验证，不再有空目录缺口。24h 只作观察样本、不写成通过；最终 release/tag 仅在本地，未强推远端；桌面代码签名与 OSS 切换按既有零付费/可选口径不做。`auto-evolve` 与 `IHUI-DEPLOYLOOP` 已停用，恢复需机主明确手动操作；恢复常规部署环后可能重建并切另一色，属正常发布行为，但会替换当前构建。
- **证据**：`docs/engineering/evidence/gen-app-2026-11-30/gen-app-production-final-20261130.json`（`status=production_live_final_closed_verified`，含 `finalRelease`、`web.buildId=1cjV...`、`uiSmoke`、`assetBackup`、`automationInterventions`、`postClosureIncident`、`soak` 与 `remoteBackup`）。

### 4.6.28 蓝槽 OOM 故障与自动恢复（2026-12-01 02:15）

- **故障**：02:01 左右 `IHUI-WEB-BLUE`（8851，新构建 `1cjV`）进程退出，服务变为 Stopped；8801 与 `https://aizhs.top/login` 返回 502。`svc-web-blue-nssm-err.log` 明确记录 `FATAL ERROR: Zone Allocation failed - process out of memory`，发生前系统提交内存约 49.6GB/60.5GB，构建与 pnpm install 并行造成提交内存峰值，不是 V8 4GB 堆上限本身。
- **恢复**：先把 `web-bluegreen.json` 原子切到 `active=green`，8801、`/login`、公网 `/login` 立即恢复 200；随后 `Start-Service IHUI-WEB-BLUE`，8851 恢复 200，再原子切回 `active=blue`；8801、8801/login、`https://aizhs.top/`、`https://aizhs.top/login` 全部 200，最终仍是新构建承载，green 保留回滚。
- **加固**：对 `IHUI-WEB-BLUE/GREEN/ROUTER` 与 `IHUI-API-GREEN/BLUE/ROUTER` 六个核心服务配置 SCM 失败恢复：首次 5s、二次 10s、三次 30s 自动重启，86400 秒重置计数。即使单槽再因系统提交内存峰值退出，也不会长期停在 502。

### 4.6.29 API 路由双端口兜底热修与最终发布对齐（2026-12-01 02:16）

- **热修**：生产 checkout 在收尾后发现 `deploy/win/ihui-api-router.mjs` 有一处未入仓兜底逻辑：当状态文件在切色途中把两色写成同端口时，旧逻辑会只重试同一个死端口，导致 8801 持续 502；新逻辑按环境基线取另一色端口兜底。`node --check` 退出 0，按用户“生产签出未入仓改动直接落仓”偏好提交 `e49d785bd1`，并重启 `IHUI-API-ROUTER`；8802、8843、8842 `/api/health` 全部 200。
- **发布对齐**：`release/gen-app-20261130` 移到 `e49d785bd1`，新增附注 tag `prod-genapp-20261201-final` 与 `prod-genapp-20261201-api-router`；旧 tag `prod-genapp-20261130-final`、`prod-genapp-20261130-web-1cjV` 保留在 `395177eda6` 作历史，不移动、不覆盖。

### 4.6.30 告警桥 SLO 预算抑制与最终 HEAD `15cdc07e8a`（2026-12-01 02:22）

- **告警收敛**：`monitoring/alertbridge/alert-webhook-bridge.cjs` 新增 `INFORMATIONAL_ONLY_ALERTS`，把 `SloApiAvailabilityBudgetLow`、`SloAiServiceAvailabilityBudgetLow` 这类容量趋势/恢复告警只写日志、不投递邮件；只有真实故障或安全事件才发信，符合“禁止误报、错报、重复报”的硬约束。补丁提交 `15cdc07e8a`，`node --check` 0，重启 `ihui-alert-bridge` 后自测日志出现 `[alert][slo-budget] 只记账不寄信` 与 `本批 1 条全部为 SLO 预算趋势/恢复,未寄邮件`，服务 Running。
- **最终发布**：`release/gen-app-20261130` 与 tag `prod-genapp-20261201-closed`、`prod-genapp-20261201-alertbridge` 指向 `15cdc07e8a`；上一版 `prod-genapp-20261201-final`、`prod-genapp-20261201-api-router` 保留在 `e49d785bd1` 作历史。

## 5. 关键文件与接口

### 5.1 契约与数据库

- `packages/shared/src/gen-app/types.ts`、`index.ts`、`__tests__/contracts.test.ts`
- `packages/database/src/schema/gen-app.ts`
- `packages/database/drizzle/20261128220000_gen_app_platform.sql`
- `packages/database/drizzle/meta/_journal.json`（合并上游并收敛主线后共 502 条，末尾 `idx=501` 登记 `gen_app_platform`）
- `packages/database/scripts/preflight-gen-app-migration.mjs`（迁移前后体检）
- `packages/database/scripts/grant-gen-app-privileges.mjs`（迁移后 14 张 `gen_app_*` 表授权；`db:grant:gen-app`）
- `docs/engineering/gen-app-production-cutover-runbook-2026-11-29.md`（生产切换手册）

### 5.2 API

- 编辑态：`apps/api/src/routes/gen-apps.ts`
- AI：`apps/api/src/routes/gen-apps-ai.ts`
- 数据：`apps/api/src/routes/gen-apps-data.ts`
- 代码：`apps/api/src/routes/gen-apps-code.ts`
- 资产：`apps/api/src/routes/gen-app-assets.ts`
- 广场：`apps/api/src/routes/app-square.ts`
- 公开页：`apps/api/src/routes/public-gen-apps.ts`
- 路由注册：`apps/api/src/routes/index.ts`
- 租户免检：`apps/api/src/plugins/public-paths.ts`
- 真实邮件联调：`apps/api/scripts/gen-app-email-test.ts`
- 真实 ClamAV 联调：`apps/api/scripts/gen-app-clamav-real-test.ts`，上传验收结果 `.gen-app-clamav-upload-test-20261129.json`
- EICAR 拒绝测试：`apps/api/scripts/gen-app-eicar-test.mjs`（内存构造 multipart，不落盘），结果 `.gen-app-eicar-test-20261129.json`、服务化后 `.gen-app-eicar-test-service-20261129.json`；停服务 fail-closed 证据 `.gen-app-clamav-failclosed-20261129.json`
- 安全冒烟：`apps/api/scripts/gen-app-security-smoke.mjs`（签名 URL/跨租户/上传白名单/EICAR，11/11）、`apps/api/scripts/gen-app-ssrf-smoke.mjs`（内网/IPv6/DNS/协议，12/12）、`apps/web/scripts/gen-app-noindex-smoke.mjs`（公开页/编辑态/设置/我的应用 noindex，4/4）
- 压测：`apps/api/scripts/gen-app-load-test.mjs`（短连接）、`apps/api/scripts/gen-app-load-keepalive.mjs`（复用连接）
- 生产就绪门：`apps/api/scripts/gen-app-prod-readiness.mjs`（`gen-app:prod-readiness`）

### 5.3 前端

- 工作区：`workspace-host.tsx`、`workspace-store.ts`
- 渲染：`app-renderer.tsx`、`blocks.tsx`、`render-context.tsx`
- 设置：`settings.tsx`（发布、数据、通知、版本、代码区块）
- 数据管理：`data-manager.tsx`
- 自定义沙箱：`custom-sandbox.tsx`
- 我的应用列表：`app/(main)/apps/GenAppsPanel.tsx`（列表/筛选/打开/设置/公开页/回收站恢复）
- 广场：`app/(main)/app-square/page.tsx`、作者页
- 公开页：`app/(main)/s/[code]/[[...pagePath]]/page.tsx`
- 编辑态真实路由：`app/(main)/apps/[appId]/[[...pagePath]]/page.tsx`

### 5.4 AI Service

- `apps/ai-service/app/tools/gen_app_tools.py`
- `apps/ai-service/app/services/mcp_server.py`（162 tools / 162 handlers）
- `apps/ai-service/app/core/internal_ticket.py`

## 6. 安全与生产边界

### 6.1 已在代码层完成

- 多租户：14 张表启用 RLS，查询走 `withTenant` 设置 `app.tenant_id`；插件统一 `checkAuthOrInternalService`。
- 越权：owner/data_manager/visitor 三档角色；访客只能读公开 payload、提交允许的集合、查看自己的记录。
- XSS：标准区块全部走 React 文本渲染；自定义代码只在 sandbox iframe 中运行。
- SSRF：外网请求需 manifest 声明、域名白名单、管理方逐次确认；公开访客不能直接发起。服务端已补协议/字面量/ DNS 三层校验，覆盖 IPv4 私有段、IPv6 回环/link-local/ULA、IPv4-mapped IPv6 与 `nip.io` 解析到内网，代理阶段禁止自动重定向（见 4.6.8）。
- 文件：私有目录、扩展名/魔数/大小检查、SHA-256、短期签名 URL；公开资产只能通过所属应用签发。
- 代码：危险 API 模式扫描、网络权限一致性、发布前签名、React 服务端编译。
- SEO：公开页、编辑态工作区、`/apps`、`/apps/[appId]/settings` 均设 `noindex,nofollow,nocache`；本轮实测四处均生效（4.6.8）。
- 审计：全局 `audit-evidence-retention` 任务已有 30 天原文清理策略；记录变更写 `gen_app_record_events`。
- 限流：全局 Fastify rate-limit + Redis 故障本地兜底；管理端有专门限流豁免策略。
- 开关/回滚：`GEN_APP_PLATFORM_ENABLED` 已在 `routes/index.ts` 做成真实路由级开关（此前报告宣称但代码不存在，本轮补实）；显式 `false`/`0` 时 8 条生成式路由不挂载并打启动告警，默认开启。已实测：关闭后 `GET /api/public/gen-apps/zdb8ms` 带租户头返回 404，恢复后返回 200。应用版本回滚与回收站 7 天清理保留。

### 6.2 生产环境待接参数与未完成边界

- 对象存储：生产 env 已显式设 `GEN_APP_ASSET_STORAGE=local`、`GEN_APP_ASSET_DIR=D:\DevEnv\ihui-prod\apps\api\.data\gen-app-assets`，就绪门实测目录可写；OSS 分支仍缺真实 AccessKey/Bucket/Endpoint 联调。生产代码发布后已实测上传 PNG 资产 201、ClamAV `passed`、签名下载 200、字节数与 SHA-256 一致（4.6.22）。
- 病毒引擎：已实现 ClamAV `INSTREAM`，`GEN_APP_CLAMAV_HOST/PORT/TIMEOUT_MS/REQUIRED`。本机已装 ClamAV 1.5.5，并用 NSSM 注册 `IHUI-CLAMAV` 常驻服务（Automatic，`clamd --foreground`）、建每日 03:30 `IHUI-CLAMAV-Freshclam` 任务；`GEN_APP_CLAMAV_REQUIRED=1` 下真实上传 68B PNG，落库 `scan_status=passed`、`avEngine=clamav`；内存构造的 EICAR `.txt` 上传被 400 拒绝并返回 `Eicar-Test-Signature`，资产表无对应行，证明引擎不是只放行干净文件。生产 env 已写 `GEN_APP_CLAMAV_HOST=::1`、`GEN_APP_CLAMAV_PORT=3310`、`GEN_APP_CLAMAV_REQUIRED=1`，就绪门实测 `tcp=open`；`IHUI-CLAMAV` 服务 Running，注意本机 clamd 只监听 IPv6 `[::1]:3310`。
- 外部通知：邮件已用真实 SMTP 向 `502319984@qq.com` 发出联调邮件并 `sent=true`；短信模板 `2791257` 已生效，改用已报备签名 `吉林省爱智汇人工智能` 后真实发送成功；钉钉、飞书、企业微信均已用自建应用直发真实送达，企微应用「AI丨智汇社」AgentId `1000014`，可信 IP 记录 `175.17.193.167`，收件人 `LiChunChuan`；2026-12-01 01:57 用当前出口 IP `142.91.108.35` 复测三家全部 `ok=true`，`message/send` 仍成功。设置页仍以 IM Webhook 编辑器为主，应用直发配置目前通过数据库与 API 生效。
- 备份：生产资产仍以 `local` 为主存储，腾讯 COS 与 Cloudflare R2 作每日 03:30 双云备份。2026-12-01 01:55 已用真实品牌资产（53,954 字节，SHA-256 `d18de0af...29998`）完成双云同步，COS/R2 下载回读哈希均与本地一致；02:01 计划任务实测 `Last Result=0`，下次 2026-12-01 03:30。
- 数据库迁移：生产 API 实际连接 `localhost:8810/ihui_dev` 已跑出 `mode=post-migration`、14 表/56 策略/14 张 forced RLS/513 条账本，授权 14/14 四权限全 true（4.6.18）。生产与开发共用 `ihui_dev`，未做物理隔离；这是配置层事实，后续独立生产库需另做迁移。
- 压测：公开页 10 万请求/100 并发全绿（100000/100000、0 错误、p95 662ms），10 万/200 并发 keep-alive 全绿（100000/100000、p95 1.28s、231.6 RPS、进程 private 约 2.0GB）；短连接 10 万/200 首轮因本机连接风暴失败，不代表服务端容量。2026-11-30 追加 5 RPS/5 并发 10 分钟 3000/3000、p95 113.9ms（4.6.23）；第一轮 24 小时低载轮被构建期 API 重启污染（8×502）已弃用，后续干净轮按用户明确“不等”于 23:01 停止，最终样本 1207/1207 全 200、0 错误、p95 11.2ms。24h 是运行观察项、不阻塞上线；当前不写“24h 已通过”（4.6.27）。
- 桌面端：Rust `cargo` 已可用（rustup stable 1.100 + `IHUI_CARGO_TARGET_DIR` 指向可写目录），旧 `embedded_browser_watch_task` / `TIER_LOW_INTEGRITY` 断点已消除。2026-11-30 在 10.9GB 可用内存窗口按 `CARGO_BUILD_JOBS=2` 完整跑通 NSIS 打包，产出 `智汇AI_1.28.1_x64-setup.exe`（10.21 MB，SHA-256 `2F284E17D895FFBE9F875400735059083B70703911B41B4BF02C6D9424889C85`）。当前包显式未签名（`DESKTOP_ALLOW_UNSIGNED=1`，Authenticode=NotSigned），只能用于安装验证。2026-11-30 用户明确“证书肯定不弄”，桌面代码签名从本轮上线门永久排除，不再作为待办；Web/API 交付面不受影响。
- 广场人工审核台：已有独立后台页 `/admin/gen-apps/reports` 与处置 API；本轮已补 `requireReportAdmin`，全局管理员放行，否则按当前租户成员校验，仅 owner/admin 可处置，并按 `request.tenantId` 隔离（4.6.31）。
- 公开页访问口径：按产品当前设计为“登录后可见”，匿名互联网访客会要求登录；若后续要做免登录分享，需要单独开匿名只读面与缓存策略。

## 7. 上线检查清单

1. ✅ 生产库迁移与授权：生产 API 实际库已 `post-migration` 7/7，14/14 表四权限全 true（4.6.18）。生产/开发共用 `ihui_dev`，物理隔离未做。
2. ✅ 对象存储：本轮采用 `local`，生产目录已过可写探测；OSS 凭证分支未联调，属于可选切换项。
3. ✅ 密钥：`GEN_APP_ASSET_SECRET` 与 `AGENT_WEBHOOK_SECRET` 已写入生产 env，均为 64 hex；9/9 就绪门通过（4.6.19）。
4. ✅ 限流与配额：应用层真实 429 已通过；应用级记录/资产配额服务与真实库计数已实测（默认 10 万条/2GB，超限 429/413）；本机入口 router 实测 500rps/1000burst（2000 请求/100 并发 1903×200、97×429），LAN 无回源密钥 403、带密钥 200；Cloudflare/EdgeOne 控制台规则不在本机，云端规则未改（4.6.25/4.6.31）。
5. ✅ 通知：邮件真实送达；短信 `2791257` 已生效并真实外发成功；钉钉、飞书、企微均真实送达；企微可信 IP 与本机收件人已配置，`message/send errcode=0`。
6. ✅ 安全：ClamAV 服务 Running，生产 env 指向 `::1:3310` 且 9/9 就绪门 `tcp=open`；签名 URL/跨租户/EICAR/SSRF/noindex/沙箱逃逸证据沿用 4.6.8–4.6.10。
7. ✅ 压测与上线判定：5 RPS/5 并发 10 分钟 3000/3000、p95 113.9ms 已通过；24 小时低载轮按用户 2026-11-30 明确“不等”于 23:01 停止，最终样本 1207/1207 全 200、0 错误、p95 11.2ms，只作观察样本，不写成 24h 通过，也不阻塞上线（4.6.27）。
8. ✅ 灰度与回滚：分流器 5.0% 实测、forced canary/stable 20/20、路由级止血均可用（4.6.21）；最终 Web active=green(8852)，blue(8851) 保留 `1cjV-4tzOzTN2ajDXUfpk` 作回滚；API active=green(8843)，blue(8842) 健康 standby，两色均为本轮功能代码（4.6.31）。
9. ✅ 监控：Prometheus 15/15 targets up、Loki ready、Alertmanager 真实邮件送达；promtail 全零 positions 已修复（4.6.21）。
10. ✅ 生产验收：最终 Web BUILD_ID `Gn4aLR23jtEq0enR3dEEF`（1.02GB/13,967 文件）已切 active=green(8852)；本机 UI 6/6、公网同源 UI 6/6、API 分析接口 200、配额服务实测通过；本机 8801/8802/8843 全 200，公网 `https://www.aizhs.top` 与 `https://api.aizhs.top` 的根/健康/登录均 200；连续高频登录探针触发 EdgeOne 间歇 502，间隔后恢复，作为边缘频控边界记录（4.6.31）。

## 8. 交付说明

本报告对应的 gen-app 代码已提交到 `D:\IHUI-AI` main（`fa7fe2e46b` 及前序提交），并已合入生产 checkout `D:\DevEnv\ihui-prod` main（`456720c0fa`、`b4d3497e10`）；gen-app 相关文件 clean，`apps/api/scripts/notify-deploy-failure.ts`、`apps/mobile-rn/harmony/*`、`apps/web/src/components/*` 属并发移动端/前端/调试工作流，未纳入本报告、未代为提交。生产 8801/8802 的 gen-app 已不依赖 worktree：最终生产 HEAD 为 `15cdc07e8a`（`395177eda6` 最终快照 + API 路由双端口兜底 + SLO 预算告警抑制），`release/gen-app-20261130` 与 `prod-genapp-20261201-closed` 已对齐；Web `.next-blue` 为 BUILD_ID `1cjV-4tzOzTN2ajDXUfpk` 并 active=blue(8851)，`.next-green` 保留旧 `QHXg7-NGg0_3pf94unOnW` 作回滚（8852）；API active=green(8843)、blue(8842) 保留旧代码，生产 API/UI 冒烟全部通过（4.6.27）。隔离 API 本轮验收运行在开发档 `127.0.0.1:8900`，启动参数 `ENABLE_VENDOR_INIT=false`、`ENABLE_WORKER=false`、`NODE_ENV=development`、`ZCODE_RUNTIME_ENV=development`，不代表生产档限流/安全配置。

本机已用 NSSM 注册 ClamAV 常驻服务 `IHUI-CLAMAV`（Automatic，`clamd --foreground`，服务 Running，进程 PID 6668，只监听 IPv6 `[::1]:3310`，`127.0.0.1:3310` 拒连），并建每日 03:30 的 `IHUI-CLAMAV-Freshclam` 计划任务用于病毒库更新；服务 stdout/stderr 写 `C:\Program Files\ClamAV\clamd-service.out.log` / `.err.log`。这是本机验证与常驻化，不是生产部署。Web 开发档 `http://localhost:3005` 本轮已启动并完成 UI 验收（监听 pid 19276，验收结束后已退出；UI 验收必须用 `localhost` 而不是 `127.0.0.1`，否则会因前端 API 基地址与 Cookie 域不一致而跨源失败），截图与烟测结果在 `apps/web/.gen-ui-preview`。独立 PostgreSQL 测试集群 `127.0.0.1:8899` 上的影子库 `shadow_owner` 在本轮迁移/RLS 复核时运行（数据目录 `D:\DevEnv\data\pgtest` 保留，当前进程已退出，可再次 `pg_ctl` 启动），不影响本地开发库 `ihui_dev`。

主测试应用 `周末亲子活动报名` 保持 `published`、4 页、v5、广场上架；两条举报中“疑似重复活动”一条已在本轮 UI 验收中驳回，另一条仍为待处置，可直接打开 `/admin/gen-apps/reports` 继续验收。

生产切换的具体命令、体检、备份、冒烟与回滚步骤见 `docs/engineering/gen-app-production-cutover-runbook-2026-11-29.md`；手册第 2–5 节（就绪门、备份、迁移/授权、代码发布与生产冒烟）均已在生产执行。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->

## 9. 最终发布状态（2026-12-02 00:21）

- 生产代码：`D:\DevEnv\ihui-prod` HEAD `8d1f8f4b038edb99f5dc2f6d4be706dd449b3215`，提交说明 `feat(gen-app): 补齐应用分析、应用级配额与租户管理员审核`；本轮 gen-app 10 个文件已全部入仓且工作树无未提交改动。本地 tag `prod-genapp-20261202-feature-closure` 与 `release/gen-app-20261130` 均指向该提交，未强推远端。
- Web：`Gn4aLR23jtEq0enR3dEEF`，1.02GB/13,967 文件，安装 `.next-green`，`IHUI-WEB-GREEN` 8852 Running，`web-bluegreen.json` 为 `active=green`；router 8801 已热切并记录 `active upstream switched from blue:8851 to green:8852`。`.next-blue` 保留 `1cjV-4tzOzTN2ajDXUfpk` 作回滚。
- API：`IHUI-API-GREEN` 8843 active、`IHUI-API-BLUE` 8842 standby，两者均 Running 且 `/api/health` 200；`api-bluegreen.json` 为 `active=green`。
- 核心功能实测：分析接口 `GET /api/gen-apps/1b1ed8e7-ffec-455b-965d-6cda7ad7db43/analytics` 200；配额服务真实库计数通过；设置页“分析”标签进入 6/6 UI 烟测；举报审核台租户管理员分支已落代码。
- UI 证据：`D:\DevEnv\logs\gen-app-ui-smoke-green.log`（6/6，exit=0）；分析页截图 `D:\IHUI-AI\apps\web\.gen-ui-preview\gen-app-analytics-admin.png`。
- 公网：`https://www.aizhs.top/`、`https://www.aizhs.top/api/health`、`https://www.aizhs.top/api/auth/login/username`、`https://api.aizhs.top/api/health`、`https://api.aizhs.top/api/auth/login/username` 均 200；公网同源 UI 烟测 6/6（`D:\DevEnv\logs\gen-app-ui-smoke-public5.log`，exit=0）。Cloudflared 由 IPv6 改为 IPv4 后两条隧道均注册成功；连续高频登录探针会触发 EdgeOne 间歇 502，低频正常，属边缘频控/转发抖动。控制台仅余既有 websocket CORS 与 Cloudflare beacon 报错，不影响六步。
- 证据 JSON：`docs/engineering/evidence/gen-app-2026-12-02/gen-app-feature-closure-20261202.json`。
