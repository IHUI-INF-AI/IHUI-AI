<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：RN 端清理浏览器/桌面端跳转，补齐 App 内原生能力

- 日期：2026-12-16
- 任务：李总质疑「很多页面还有访问浏览器端使用验证功能的按钮，说明 RN 端不完整」，并授权按深度思考后的最优建议执行到穷尽
- 变更范围：公司能力与部门页（`company-native-routes.ts`、`CompanyMainScreen`、`CompanyCapabilitiesScreen`、`CompanyDepartmentScreen`、`packages/app` 共享部门屏）、站点承载说明（`SiteCoverageScreen` 两端）、验签公开公钥端内展示（`packages/app` 共享验签屏与 RN 端壳）、抖音工作台原生扫码登录（`DouyinWorkspaceScreen`）、考勤规则原生编辑（`EduAttendanceScreen`）、积分充值引导（`VipServiceScreen`）、生态/专家包入口（`EcosystemHubScreen`、`ExpertPacksScreen`、`ExpertPackDetailScreen`）、管理台与开发者/锻造/文档/自媒体/OpenClaw/Services/Newsletter/OAuth 平台等文案与入口、已连接账号端内绑定说明（`ConnectedAccountsScreen` 共享屏 + RN 端壳 + Web 页面）、以及 `packages/i18n/messages/mobile-rn` 五语种词包与相关测试
- 是否新增用户可见页面或功能：否（不新增路由；把既有页面的「去浏览器/去网页端/仅桌面端」兜底改为 App 内原生展示、原生操作或端内说明）

## 本轮完成内容

- 公司能力与站点承载：6 条原浏览器豁免后台页（答题卡/在线答题/编程题/班级成员/教师审核/IP 信誉）迁入 `COMPANY_NATIVE_ROUTES`，`COMPANY_BROWSER_ONLY` 清零；公司首页删除「在浏览器打开完整公司页」按钮与 SSO 跳转；能力库、部门页与站点承载说明全部改为端内展示与原生提示。
- 验签公开公钥：共享验签屏改为接收 `loadPublicKey` 回调，RN 端壳直接请求 `GET /api/gen-ui/spec-events/public-key`，在端内展示/收起格式化公钥 JSON，不再跳外部网页。
- 抖音工作台：新增原生扫码登录弹层，调用 `POST /api/douyin-workspace/login/begin` 发起、带登录态加载二维码图片并轮询 `POST /api/douyin-workspace/login/complete`，支持刷新二维码与取消，登录成功后自动刷新作品列表。
- 考勤规则：教师考勤屏新增原生规则表单（`AppModal` + 输入框 + 开关），调用 `eduAttendanceRuleSave` 保存迟到/早退/缺勤时间阈值与启用状态，保留扫码密钥轮换；不做乐观更新，以服务端回读为准。
- 积分/专家包/生态：积分页补「去充值」「会员中心」原生导航；生态中心新增「专家包」入口卡；专家包列表与详情去掉浏览器跳转与「只在桌面端提供」文案，市场未命中时给出端内提示。
- 其余文案与入口：管理台页脚/错误提示不再提「桌面端/浏览器」；文档、锻造、开发者控制台、自媒体、OpenClaw、企业服务、Newsletter、OAuth 平台等页面去掉浏览器兜底文案，OpenClaw 文档改跳原生 Docs，企业询价改跳原生 `VipEnterprise`，Newsletter 无原生文章回调时隐藏推荐阅读，OAuth 平台新增「管理 OAuth 应用」原生按钮；已连接账号屏去掉浏览器绑定跳转，改为端内绑定说明。
- 词包：`packages/i18n/messages/mobile-rn/{zh-CN,zh-TW,en,ja,ko}.json` 同步新增与改写相关文案，清理「网页端/桌面端/浏览器/完整版」等旧措辞。

## 验证证据

- `pnpm --filter @ihui/mobile-rn typecheck` → 0 错误（本轮功能改动后测得）
- `pnpm --filter @ihui/rn-app typecheck` → 0 错误（本轮共享屏改动后测得）
- `pnpm --filter @ihui/mobile-rn exec vitest run tests/gen-apps-native.test.ts src/lib/__tests__/company-native-routes.test.ts` → 2 个文件 135 passed
- `pnpm --filter @ihui/mobile-rn exec vitest run tests/edu-attendance-screens.test.tsx` → 21 passed
- `pnpm --filter @ihui/mobile-rn exec vitest run src/lib/__tests__/webview-portal.test.ts tests/oauth-consent-gate.test.ts` → 通过
- `pnpm --filter @ihui/rn-app exec vitest run src/features/master/__tests__/MasterArtifactsScreen.test.tsx` → 5 passed
- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `verified 829 · pending 0 · gap 0 · residual 0`、门户承载 0、未映射 0、入口级缺口 0
- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass web=849 portal=0 缺口=0/0 直连WebView=0`
- `node scripts/check-rn-ui-single-source.mjs --worktree` → R1–R33 全 0
- `node scripts/check-rn-surface-layers.mjs` → 0 处违规
- `node scripts/check-rn-page-spacing-roles.mjs` → 通过
- `node scripts/check-ai-super-app-acceptance.mjs --file docs/acceptance/2026-12-16-rn-native-no-browser-fallback.md` → 通过（本文件）
- 真机验收：本轮为源码级与单测/门禁验证，未重新安装真机 APK；需提交推送并触发自动发版后复核安装包文案。

## AI 增量

### 它让 AI 多做了什么

用户不再需要在 App 与浏览器之间来回切换：抖音授权可在 App 内扫码完成，考勤规则可在 App 内直接维护，验签公钥可端内展开，生态与专家包、企业询价、OAuth 应用管理都能从原生屏进入；智能体也能按这些同源接口直接指导或代操作，不再只能回答「请去网页端」。

### 用户从哪个入口交给 AI

App → 我的公司 / 站点承载说明 / 抖音工作台 / 考勤管理 / 会员积分 / 生态中心 / 管理后台等既有原生入口；对应页面内直接操作，或把需求交给 AI 助手调用同一接口。

### 空态与错误态能否交给 AI

能：新增与改写的页面均有加载态、空态与中文错误提示（如规则保存失败、扫码登录失败/过期、专家包市场未命中、公司页暂不可用），提示可由智能体读取上下文后继续处理，不把用户带入死胡同。

### 后端能力是否可被智能体调用

是：本轮使用的 `/api/gen-ui/spec-events/public-key`、`/api/douyin-workspace/login/*`、`/api/edu-ai-management/attendance/rule`、`/api/vip/enterprise/lead` 等均为 Web 同源标准接口，可被智能体按既有 API 通道调用；未新增私有协议。

### 上下文是否贯通

贯通：抖音扫码轮询与登录态刷新、考勤规则表单回填、专家包详情与生态中心、OAuth 应用跳管理后台均携带当前页面上下文与路由参数；已连接账号端内说明明确告知用同一邮箱第三方登录会自动关联。

## 后续工作

- 第三方账号「当前登录用户直接绑定新平台」仍需后端新增 OAuth 绑定写端点；当前已去掉浏览器跳转，改为端内说明。
- 文档/自媒体/开发者控制台等原先仅改文案的页面仍有部分写能力依赖 Web 端完整表单；如需全部操作原生补齐，应继续按同源接口逐页补齐。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
