<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：RN 原生审批中心与 16 类审批 / 处置面板

- 日期：2026-12-16
- 任务：李总要求「admin 相关的审批、控制都能在 RN 端解决，重点审批」，并授权按深度思考后的最优建议执行到穷尽
- 变更范围：`apps/mobile-rn/src/components/admin-approval-config.ts`（新建，审批类型 / 列表端点 / 行字段 / 审批中心入口单一配置）、`apps/mobile-rn/src/components/AdminApprovalDetail.tsx`（新建，16 类审批与处置面板，请求方法 / 路径 / 请求体逐项对照 Web 源码）、`apps/mobile-rn/src/components/AdminApprovalCenter.tsx`（新建，审批中心 19 个入口 + 3 个内嵌队列）、`apps/mobile-rn/src/components/AdminActionDetail.tsx`（原 3 类处置面板保留并抽成 Legacy，外层按类型分流）、`apps/mobile-rn/src/screens/AdminConsoleScreen.tsx`（`approval` 段渲染审批中心、列表点行带入行数据立即打开面板、请假审批带当前用户 id）、`apps/mobile-rn/src/screens/admin-pages.generated.ts`（5 条审批页从桌面专属移入原生生成表）、`scripts/data/web-rn-screen-map.jsonl` 与 `packages/shared/src/data/site-coverage/index.ts`（5 条改判 aligned，读数 849 / 800 / 49）、`apps/mobile-rn/tests/gen-apps-native.test.ts`（计数与源码断言同步）、`scripts/data/cross-end-*` 与 `apps/mobile-rn/src/navigation/linking.screens.generated.ts`（契约重生成）
- 是否新增用户可见页面或功能：否（不新增路由；既有管理后台「审批中心」段由只读空表升级为可处置入口，既有列表页点行进入原生审批面板）

## 本轮完成内容

- 审批中心：19 个审批 / 处置入口；有独立列表页的 16 类跳到后台页复用通用列表，考勤请假单、补卡审批、报销审批 3 个多标签页内的审批在审批中心内嵌队列，点开即用同一套详情面板处置。
- 新增 16 类原生审批 / 处置面板：需求审核（智能体审核）、提现审核、实名审核、会员未审核、教师审核、发票申请、课程审核、请假审批（多级）、商城 / 分销提现、菜单权限审核、广场举报、圈子动态、技能市场退款、考勤请假单、补卡审批、报销审批；连同上一轮需求广场、退款 2 类、需求审核 1 类，原生审批 / 处置面板共 19 类。
- 从 Web 源码逐项核对请求契约：提现 `PUT /api/admin/finance/withdrawal/:id/audit`；实名 `PUT /api/auth/realname/:userUuid/audit`；会员 `POST /api/admin/users/:id/audit`；教师 `POST /api/admin/users/:id/review`；发票 `PUT /api/admin/invoices/applications/:id/status`；课程 `PUT /api/admin/course-audit/:id`；请假 `PUT /api/hr-approval/leave/:instanceId/decide`（带 `approverId`）；商城提现 `POST /api/admin/shop/withdrawals/:id/approve|reject|complete|fail`；菜单权限 `PUT /api/admin/sys-menu/:id/audit`；广场举报 `POST /api/admin/gen-apps/reports/:id/resolve`；圈子动态 `PUT /api/admin/circles/posts/:id/audit`；技能退款 `POST /api/admin/skills-market/refund-requests/:id/:action`；考勤请假单 `PUT /api/hr-attendance/leave/:id/approve`；补卡 `PUT /api/hr-daily/punch-fix/:id/approve`；报销 `POST /api/hr-expense/:id/decide`；智能体审核 `PUT /api/admin/examine/:id/pass|reject`。
- 危险操作二次确认：商城提现通过 / 完成打款 / 登记失败、广场举报强制下架、技能退款通过均需再次点击确认；驳回原因必填项（需求审核、请假审批、补卡审批、课程退回整改）前端拦截并给中文提示。
- 两阶段流程可回到列表继续办：发票申请与商城提现列表改为与 Web 默认一致的「全部状态」，审批通过后仍能找回已通过 / 开票中记录继续推进开票或登记回单号。
- 5 条原桌面专属审批页改判原生：`admin/distribution/withdrawals`、`admin/edu/teacher/review`、`admin/member/unaudited`、`admin/menu-permission`、`admin/skill-market`；台账现为 849 条 = aligned 800 + excluded 49。

## 验证证据

- `npx tsc --noEmit -p apps/mobile-rn/tsconfig.json` → 0 错误
- `pnpm --filter @ihui/mobile-rn exec vitest run tests/gen-apps-native.test.ts` → 125 passed；连同 webview-portal / admin-page-key / admin-error-remedy 共 4 个文件 138 passed
- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `aligned 800 / 800 去重`、`excluded 49（逐条）+ 段级 0`、`账本 verified 800 · pending 0 · gap 0 · residual 0`、`门户承载 0`、`未映射 0`、`入口级缺口 0`
- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass web=849 portal=0(基线0) 重复队列=0/0 缺口=0/0 死链=0 未登记=0 本次删除=0 陈旧台账=0 直连WebView=0`
- `node scripts/check-cross-end-route-contract.mjs` → `Web 路由 849 = rn-only 539 + mini-native 236 + web-only 49 + mini-native-own 15 + mini-native-direct 10`、`真缺口 0`、`rn-only 复核 139/139 屏已裁决，0 屏待审`、`PASS`
- `node scripts/generate-rn-linking.mjs --write` → `795/795 行 → 333 屏 + 461 alias`
- `node scripts/check-rn-ui-single-source.mjs --worktree` → R1–R31 全 0、`✅ 无新增`
- `node scripts/check-rn-surface-layers.mjs` → `通过:0 处违规（1311 个文件）`
- `node scripts/watermark.mjs verify …` → 3 个新文件全部携带完整溯源水印
- `node scripts/check-ai-super-app-acceptance.mjs --file docs/acceptance/2026-12-16-rn-admin-approval-center.md` → 通过（本文件）

## AI 增量

### 它让 AI 多做了什么

管理员在手机上就能说「把待审核的教师通过」「驳回这条请假并写原因」「登记商城提现回单号」，智能体走原生审批中心同一批管理接口完成处置，不再只能提示「请到桌面端处理」；审批中心把原来散落在 19 个页面 / 标签页里的待办收成一张手机可操作的入口表，AI 也能按同一份配置查端点与字段。

### 用户从哪个入口交给 AI

App → 管理后台（`AdminConsoleScreen`）→「审批中心」段 → 选审批类型 → 有独立列表页的进列表点任意一行，内嵌队列的（考勤请假单 / 补卡审批 / 报销审批）直接点待办行 → 进入原生审批面板点通过 / 驳回 / 完成打款 / 强制下架等；深链与页面入口保持原路由不变。

### 空态与错误态能否交给 AI

能：详情面板对加载中、取不到记录（「未找到该记录（可能已被他人处理或链接已失效）」）、接口错误均给中文提示并带「重试」/「返回列表」；未填必填原因、回单号不足 4 位、失败原因不在 4–200 字等前端即时提示；队列为空显示「当前没有待处理的审批。」，审批中心每条入口都有明确去向，不留死胡同。

### 后端能力是否可被智能体调用

是：16 类面板消费的 `/api/admin/*`、`/api/hr-approval/*`、`/api/hr-attendance/*`、`/api/hr-daily/*`、`/api/hr-expense/*`、`/api/auth/realname/*` 均为 Web 页面正在使用的标准管理 API，未新增私有接口，可被智能体经既有 API 通道调用；配置模块导出 `actionKindOfPage` / `actionListEndpointOf` / `actionRowIdOf` 供列表、审批中心、深链共用一份真相源。

### 上下文是否贯通

贯通：列表点行时把整行数据随详情传入（`initialRow`），面板立即展示不必二次请求；请假审批从 `useAuth()` 取当前用户 id 同时供列表 `approverId` 与决定接口使用；处置成功后本地状态先更新再通知列表刷新，两阶段流程（发票 / 商城提现）留在面板内可继续操作；台账行登记 web 路由、RN 承载屏与 Web 对照证据。

## 后续工作

- 剩余 29 条桌面专属 admin 页维持桌面端：运维日志、题库编辑、学员 / 教师详情档案、租户运维备份、支付 / 渠道配置、角色选人、安全 IP 信誉、系统登录日志等复杂配置台，理由已在台账逐条写明，复核期 2027-06-30。
- 审批 / 处置外的通用后台批量写操作（批量导入、批量启停、宽表编辑）仍走桌面端，不在手机端堆复杂表单。