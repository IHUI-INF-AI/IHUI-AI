# 生成式应用平台技术方案（V1）

- 日期：2026-11-28
- 状态：草案，待评审
- 规模目标：约 1 万日活；云端单平台 + 多组织 + 私有化部署
- 上线策略：目标一次性全量；施工按依赖顺序分阶段，功能用开关控制

## 0. 一句话定义

用户在 AI 对话里用自然语言提出需求，AI 在当前产品的工作区内生成一个多页面、带数据、可发布分享的应用项目；左侧栏、顶栏、右侧 AI 面板等全局壳固定存在，只有工作区被替换；工作区支持最多 5 个应用标签和全屏。

## 1. 已对齐的产品契约

### 1.1 宿主与工作区

- 全局固定：左侧 Sidebar、顶部 GlobalTopBar、右侧 AI 对话面板、全局弹层与通知。
- 可替换：中间工作区卡片；生成应用只替换这里，不新开一个没有壳的独立站点。
- 工作区顶部工具条由平台统一提供：项目名、页面切换、分享、发布、全屏、设置。
- 应用内部使用真实路由，可深链、可浏览器返回。
- 工作区最多 5 个应用标签，可关闭、拖拽排序；AI 跟随当前激活标签。
- 全屏时侧栏、顶栏、聊天面板全部收起；顶部热区唤出退出入口；Esc 也可退出。
- 聊天面板可拖拽调宽、可折叠，但保留打开入口。
- 项目与对话解耦；项目记忆上次使用的对话；切换项目不强制切换对话。

### 1.2 应用与数据

- 一个项目 = 多页面 + 多数据集合 + 角色权限 + 发布版本。
- 数据集合数量不设产品上限；字段类型由 AI 根据场景决定，生成前让用户确认。
- 数据结构变更走版本迁移，可预览、可回滚。
- 数据存储采用“系统字段建列 + 业务字段 JSONB + 热点字段索引”的混合方案。
- 支持 CSV/Excel 导入和 API 批量导入；普通用户不允许导出，仅平台管理员可做灾备导出。
- 文件存平台对象存储，私有签名 URL；上传做类型/大小校验 + 病毒扫描。
- 项目删除进回收站 7 天；审计日志保留 30 天。
- 配额按套餐分三档，具体数值后续配置化。

### 1.3 权限与公开页

- 平台身份：所有访问者必须是已登录的平台用户；公开页不是匿名互联网页面。
- 项目可见性：所有登录用户可通过应用广场或链接访问已发布项目。
- 项目角色：创建者（owner）、数据协作者（可查看/审核/导出数据，不可改页面）、普通访客。
- 访客：可提交、可编辑自己的提交；只能看自己的记录；同项目同手机号去重。
- 管理方：可看全部记录、审核、改状态；审核通过后内容锁定，只能驳回让访客重提。
- 公开页复用完整全局壳；打开时在当前工作区新开标签，不替换原项目。
- 公开页默认 noindex；创建者可开启一个免登录摘要页供搜索引擎收录。

### 1.4 AI 与生成

- 生成前先出方案卡：页面结构、数据字段、权限清单；用户确认后开始生成。
- 生成走后台任务 + 进度，聊天可继续使用；失败保留半成品，可继续补。
- 支持选中区块/元素做定向修改，不要求整页重生成。
- 草稿/发布分离；每次发布保留快照，保留最近 5 个版本，可回滚。
- AI 可查数据，但每个应用由创建者配置数据访问档位：不读 / 只读聚合 / 脱敏明细 / 完整明细。
- AI 改数据状态必须用户确认；AI 发布必须用户确认。
- 聊天里展示业务数据默认完整表格（在用户有权看的范围内）。

### 1.5 审核、通知、广场

- 审核 = 创建者配置的自动规则 + 聊天内人工审核；AI 给通过/驳回建议，人点确认。
- 访客能看到审核状态和驳回原因。
- 通知事件：新提交、审核通过、审核驳回、状态变更。
- 通知渠道：站内、邮件、短信、飞书/企微/钉钉等 IM webhook；平台统一提供凭证，创建者按角色配置收件人。
- 发送策略：重要事件即时，普通事件汇总。
- 应用广场：列表、搜索、分类、推荐、排行、收藏、作者主页；发布应用自动上架。

### 1.6 运行与安全

- 生成方式：结构化 AppSpec 为主；标准区块用平台 React 组件渲染；特殊区块允许自定义代码。
- 自定义代码运行时：HTML/CSS/JS 单文件沙箱 + React 组件发布时编译为静态 bundle。
- 自定义代码在独立沙箱 iframe 中运行，通过 postMessage 数据桥访问受控能力；禁止直接读宿主 Cookie/存储。
- 自定义代码生成前弹权限清单，用户勾选数据范围与网络能力；权限可随时修改，改后重新发布。
- 外网请求不允许代码直连；统一走数据桥代理，由管理方逐次确认，超时自动拒绝。
- 代码发布前必须通过：恶意代码扫描、权限清单一致性校验、内容合规检查、性能/体积检查。
- 自动上架硬门槛：上述检查 + 权限清单 + 代码签名全部通过；否则不上广场。
- 公开访客运行自定义代码时，只能拿到该访客有权看的数据。

## 2. 架构总览

```
┌─────────────────────────────────────────────────────────────┐
│ GlobalShell（固定）                                          │
│  Sidebar │ GlobalTopBar │ WorkspaceHost │ AISidePanel        │
│                        │  AppTabs     │                     │
│                        │  AppFrame    │                     │
│                        │  AppRuntime  │                     │
└─────────────────────────────────────────────────────────────┘
          │                    │                    │
          ▼                    ▼                    ▼
   apps/web (Next.js)   apps/api (Fastify)   apps/ai-service (Python)
          │                    │                    │
          └──────────────► PostgreSQL ◄──────────────┘
                               │
                    Redis / Queue / Object Storage
```

分层：

1. **宿主壳层**：GlobalShell、Sidebar、GlobalTopBar、AISidePanel、通知与弹层。
2. **工作区层**：WorkspaceHost、AppTabs、AppFrame、全屏控制、路由同步。
3. **应用模型层**：Project、Page、Collection、Field、Record、Permission、Version。
4. **AI 生成层**：Planner、Generator、Validator、Preview、Publish。
5. **运行时层**：结构化 Renderer、HTML 沙箱、React 编译产物、Data Bridge。
6. **数据层**：PostgreSQL、JSONB、索引、迁移、对象存储、审计。
7. **权限/租户层**：平台用户、租户、组织、项目角色、RLS、能力令牌。
8. **公开与运营层**：公开页、应用广场、通知、分析、SEO 摘要页。

## 3. 宿主壳与工作区

### 3.1 组件边界

- `GlobalShell` 继续挂载 Sidebar、GlobalTopBar、AISidePanel；不改全局壳结构。
- `MainShell` 的工作区卡片升级为 `WorkspaceHost`：
  - `WorkspaceAppBar`：平台固定工具条，含项目名、页面切换、分享、发布、全屏、设置。
  - `WorkspaceTabs`：最多 5 个应用标签。
  - `WorkspaceFrame`：应用渲染区域。
- 生成应用不直接操作 Sidebar/GlobalTopBar/AISidePanel。

### 3.2 路由模型

- 编辑态：`/apps/[appId]/[pagePath]`
- 公开态：`/s/[shortCode]/[pagePath]`
- 应用广场：`/app-square`
- 作者主页：`/app-square/authors/[userId]`
- 应用设置：`/apps/[appId]/settings`
- 数据管理：`/apps/[appId]/data/[collectionKey]`

规则：

- 进入 `/apps/...` 或 `/s/...` 时，WorkspaceHost 自动登记/激活标签。
- 标签上限 5；第 6 个提示关闭旧标签。
- 关闭当前标签后回到上一个激活标签；没有则回应用广场。
- 浏览器返回按路由历史走；标签状态持久化到用户偏好。
- 公开页也走全局壳和登录门，但权限为访客；打开时新开标签。

### 3.3 全屏

- `data-workspace-fullscreen="true"` 挂在 `<html>`。
- CSS 隐藏 Sidebar、GlobalTopBar、AISidePanel、WorkspaceAppBar 之外的全局元素。
- 顶部保留 8px 热区，鼠标移入显示退出条；Esc 退出。
- 全屏状态按标签记忆；关闭标签或切路由时清理，避免污染其他页面。
- 公开页也允许全屏，但仍要求登录。

### 3.4 聊天面板

- 复用现有 `useAiPanelStore`：宽度、折叠、浮窗模式。
- 工作区切换标签时，聊天面板不重建；只更新当前项目上下文。
- 聊天面板折叠后保留边缘入口；全屏时临时隐藏，退出后恢复原状态。

## 4. 应用模型

### 4.1 核心实体

| 实体 | 说明 |
| --- | --- |
| `gen_apps` | 应用项目：归属、租户、名称、短码、slug、状态、当前草稿/发布版本、广场信息 |
| `gen_app_versions` | 应用版本快照：AppSpec、页面、集合 schema、权限清单、发布时间 |
| `gen_app_collections` | 数据集合：key、名称、字段 schema、索引配置、版本 |
| `gen_app_records` | 数据记录：系统字段 + JSONB 业务字段 + 提交者 + 审核状态 |
| `gen_app_record_events` | 记录变更/审核/状态流转审计 |
| `gen_app_permissions` | 项目角色：owner、data_manager、viewer |
| `gen_app_jobs` | 生成/迁移/导入/编译任务 |
| `gen_app_assets` | 文件元数据：对象存储 key、mime、大小、哈希、扫描状态 |
| `gen_app_notify_configs` | 按应用/角色的通知配置 |
| `gen_app_square_meta` | 分类、标签、封面、推荐位、排行分 |

全部表带 `tenant_id`，启用 RLS；私有化部署使用独立库，不共享租户。

### 4.2 AppSpec

平台统一 schema，AI 必须输出合法结构；不对外导出，只发布到本平台。

```json
{
  "schemaVersion": 1,
  "name": "活动报名",
  "theme": { "palette": "education-green", "mode": "light" },
  "pages": [
    {
      "id": "home",
      "path": "",
      "title": "首页",
      "nav": { "label": "首页", "order": 0 },
      "blocks": [
        { "type": "hero", "props": { "title": "...", "cover": "asset://..." } },
        { "type": "record_list", "props": { "collection": "signups" } }
      ]
    }
  ],
  "collections": [
    {
      "key": "signups",
      "name": "报名",
      "fields": [
        { "key": "name", "type": "text", "required": true },
        { "key": "phone", "type": "phone", "required": true },
        { "key": "session", "type": "select", "options": ["暑期班", "周末班"] }
      ],
      "indexes": ["phone", "session"]
    }
  ],
  "roles": ["owner", "data_manager", "visitor"],
  "permissions": {
    "visitor": { "submit": true, "editOwn": true, "viewOthers": false },
    "data_manager": { "viewAll": true, "review": true, "export": false }
  }
}
```

### 4.3 页面与区块

页面类型：首页、列表、详情、表单、成功页、看板、设置页、自定义页。

标准区块：

- 展示：标题、文本、图片、视频、卡片、分割、富文本、Markdown。
- 导航：顶部导航、侧边导航、标签页、面包屑。
- 表单：输入、手机号、邮箱、日期、下拉、单选、多选、开关、图片/文件上传、评分。
- 数据：记录列表、记录详情、表格、筛选、搜索、分页、图表、统计卡。
- 交互：按钮、弹窗、抽屉、步骤条、提示。
- 自定义：`custom_html`、`custom_react`。

业务组件默认由 AI 组合标准区块；允许 AI 写独立业务组件代码，但必须进沙箱、过权限清单与代码检查。

## 5. AI 生成管线

### 5.1 流程

1. **Planner**：理解需求，读取当前项目/页面/选中元素，输出方案卡。
2. **方案确认**：用户确认页面结构、数据字段、权限清单、主题。
3. **Job**：创建后台生成任务，工作区显示骨架与进度，聊天可继续。
4. **Generator**：按页面/区块逐步生成 AppSpec；业务组件可生成代码块。
5. **Validator**：schema 校验、字段类型校验、权限清单校验、代码扫描、内容合规、性能/体积检查。
6. **Preview**：在沙箱工作区预览，支持选中元素继续改。
7. **Publish**：用户确认发布；生成版本快照；公开页切到新版本。

### 5.2 AI 工具面

AI 服务通过内部票据调用 apps/api，不直接写库：

- `plan_app`：生成方案卡。
- `create_app` / `update_app`：创建或更新 AppSpec。
- `update_app_element`：按页面/区块/元素做定向 patch。
- `create_collection` / `alter_collection`：建集合、改字段、生成迁移预览。
- `query_records` / `update_record_status`：按权限查数据、改状态（需确认）。
- `review_submissions`：给审核建议，等人确认。
- `publish_app` / `rollback_app`：发布/回滚（需确认）。
- `attach_custom_block`：提交自定义代码与权限清单。
- `request_external_access`：发起外网请求确认。

工具返回结构化结果，前端渲染为方案卡、进度卡、数据表、审核卡、发布确认卡。

### 5.3 模型分级

- 方案/整页生成：强模型。
- 局部修改/文案/字段调整：中等模型。
- 校验/分类/摘要：便宜模型。
- 所有生成任务记录模型、token、耗时、失败原因，便于成本控制。

## 6. 运行时

### 6.1 结构化渲染

- `@ihui/ui-react` + design tokens 渲染标准区块。
- 主题作用域限制在工作区，不污染全局壳。
- 数据区块通过统一 Data Client 调 apps/api，不直接拼 SQL。
- 渲染器只接受 AppSpec 白名单区块；未知区块拒绝渲染并提示。

### 6.2 自定义 HTML

- 独立沙箱 iframe，`sandbox` 不含 `allow-same-origin`；或独立 sandbox 子域。
- 禁止直接访问宿主 Cookie、localStorage、IndexedDB。
- 只允许通过 `postMessage` 数据桥访问受控能力。
- CSP 禁止直接外网 `connect-src`；外网必须走桥代理。

### 6.3 自定义 React

- 发布时由构建 worker 用 esbuild 编译为静态 bundle；不在浏览器里跑 Babel。
- 构建产物存对象存储，按版本不可变；公开页只加载已发布版本。
- 构建前做静态分析：禁止 `eval`、动态 `Function`、未声明网络请求、越权数据访问。
- React 组件运行在沙箱 iframe 内，不直接挂到宿主 React 树。

### 6.4 Data Bridge

桥接能力：

- `data.query(collection, filter, page)`：按当前用户/访客权限查询。
- `data.mutate(collection, action, payload)`：提交/编辑自己的记录；管理动作需确认。
- `net.fetch(url, options)`：外网代理；管理方逐次确认，超时拒绝；记录请求摘要。
- `ui.resize` / `ui.toast` / `ui.navigate`：受控 UI 能力。

每次桥调用带短期能力令牌，绑定 tenant、app、user、role、block、permission manifest；服务端审计。

## 7. 数据层

### 7.1 存储模型

`gen_app_records`：

- 系统列：`id`、`tenant_id`、`app_id`、`collection_id`、`submitter_id`、`status`、`created_at`、`updated_at`、`version`。
- 业务列：`data jsonb`。
- 热点字段：按集合 schema 的 `indexes` 生成表达式索引；索引变更走迁移任务。
- 大字段/文件：只存 asset id，文件在对象存储。

### 7.2 迁移

- 集合 schema 版本化；每次变更生成迁移计划：字段新增/重命名/删除/类型变更/默认值。
- 用户确认后执行；执行前生成数据快照。
- 破坏性变更必须二次确认；失败自动回滚。
- 应用保留最近 5 个版本；迁移历史单独保留，避免和页面版本混淆。

### 7.3 导入

- CSV/Excel：上传 → 解析 → 字段映射 → 校验 → 预览 → 导入任务 → 错误报告。
- API：批量 JSON 导入，带幂等键和限流。
- 导入不触发公开页缓存刷新，直到导入完成。

### 7.4 文件

- `storage-service` 统一落对象存储；私有 bucket，签名 URL 短期有效。
- 上传校验 MIME/扩展名/大小；病毒扫描失败即拒绝。
- 图片可生成缩略图；文档只提供下载/预览元数据。
- 默认限制：图片 10MB、文档 50MB；按套餐可调。

### 7.5 审计与回收站

- 审计保留 30 天：页面变更、数据变更、审核、发布、回滚、权限变更、AI 操作。
- 项目删除进回收站 7 天；期间可恢复；到期清理应用、记录、文件、版本。
- 管理员灾备导出不属于用户导出能力，单独权限与审计。

## 8. 权限与租户

### 8.1 平台层

- 所有访问必须登录；公开页也走登录门。
- 租户：复用现有 `tenants` / `tenant_members` / `tenant_quotas`。
- 云端：共享库 + `tenant_id` + RLS；私有化：独立库，不跨租户。
- 平台管理员可跨租户做运维，但必须留审计。

### 8.2 项目层

| 角色 | 页面 | 数据 | 审核 | 发布 | 设置 |
| --- | --- | --- | --- | --- | --- |
| owner | 改 | 全部 | 是 | 是 | 是 |
| data_manager | 只读 | 全部 | 是 | 否 | 否 |
| visitor | 只读 | 自己的 | 否 | 否 | 否 |

### 8.3 公开页

- 所有登录用户可访问已发布项目；未发布项目仅 owner/data_manager 可见。
- 访客提交/编辑自己的记录；同项目同手机号去重。
- 审核通过后记录锁定；只能驳回后重提。
- 公开页 AI 按访客权限：只能看自己的记录；管理方看全部。

## 9. 公开页与应用广场

### 9.1 公开页

- 路由 `/s/[shortCode]/[pagePath]`，在全局壳内渲染。
- 打开时在当前工作区新开标签；不替换原项目。
- 默认 `noindex`；创建者可开启免登录摘要页（只读标题/简介/封面），用于 SEO。
- 分享按钮复制短码链接和项目名链接；两者都能打开。

### 9.2 应用广场

- `/app-square`：列表、搜索、分类、推荐、排行、收藏、作者主页。
- 发布应用自动上架；上架前必须过三项硬门槛。
- 支持举报/下架；下架不影响已分享链接，但显示不可用。
- 排行榜按访问、收藏、提交等聚合，防刷。

## 10. 审核与通知

### 10.1 审核

状态：`pending` → `approved` / `rejected`；`approved` 后锁定，`rejected` 可重提。

- 自动规则由创建者配置：必填、格式、黑名单、同手机号重复、字段范围。
- 自动通过后进入 `approved`；异常进入 `pending`。
- 聊天审核：AI 拉取待审核列表，给出通过/驳回建议；创建者确认后执行。
- 访客可见状态和驳回原因。
- 管理方不能直接改已通过内容，只能驳回重提。

### 10.2 通知

- 事件：新提交、审核通过、审核驳回、状态变更。
- 渠道：站内、邮件、短信、IM webhook；平台统一凭证。
- 按角色配置收件人；重要即时，普通汇总。
- 通知模板由 AI 生成，创建者可改；发送前做频率限制与退订检查。

## 11. 运维、配额与安全

### 11.1 配额

三档套餐，配置化：

- 应用数、页面数、集合数、记录数、文件存储、AI 生成次数、公开页访问量。
- 超额软限制：提示 + 降级；硬限制按套餐配置。
- 配额检查在 API 层和异步任务层双重执行。

### 11.2 限流

- 登录/公开页访问：账号 + IP 双限流。
- 提交：账号 + IP + 应用维度。
- AI 生成：用户 + 租户维度，按套餐。
- 外网代理：应用 + 用户维度。

### 11.3 安全

- 代码扫描：恶意代码、危险依赖、外链脚本、`eval`、动态执行。
- 权限清单一致性：静态分析实际访问 vs 用户确认清单。
- 内容合规：文案、图片、页面内容。
- 文件：类型/大小/病毒扫描；私有存储。
- 数据桥：能力令牌、短期有效、审计、限流。
- 多租户：RLS + 应用级/用户级能力边界；私有化独立库。
- 审计 30 天；异常行为告警。

## 12. 模块与接口草图

### 12.1 数据库表

- `gen_apps`
- `gen_app_versions`
- `gen_app_collections`
- `gen_app_records`
- `gen_app_record_events`
- `gen_app_permissions`
- `gen_app_jobs`
- `gen_app_assets`
- `gen_app_notify_configs`
- `gen_app_square_meta`

### 12.2 API

编辑态：

- `POST /api/gen-apps/plan`
- `POST /api/gen-apps`
- `GET /api/gen-apps`
- `GET /api/gen-apps/:id`
- `PATCH /api/gen-apps/:id`
- `POST /api/gen-apps/:id/publish`
- `POST /api/gen-apps/:id/rollback`
- `GET /api/gen-apps/:id/versions`
- `GET /api/gen-apps/:id/collections`
- `POST /api/gen-apps/:id/collections`
- `PATCH /api/gen-apps/:id/collections/:key`
- `GET /api/gen-apps/:id/records`
- `PATCH /api/gen-apps/:id/records/:recordId`
- `POST /api/gen-apps/:id/imports`
- `GET /api/gen-apps/:id/jobs/:jobId`
- `GET /api/gen-apps/:id/permissions`
- `PATCH /api/gen-apps/:id/permissions`

公开态：

- `GET /api/public/apps/:code`
- `GET /api/public/apps/:code/records/:collection`
- `POST /api/public/apps/:code/records/:collection`
- `PATCH /api/public/apps/:code/records/:collection/:recordId`
- `GET /api/public/apps/:code/records/:collection/mine`

广场：

- `GET /api/app-square`
- `GET /api/app-square/categories`
- `GET /api/app-square/authors/:userId`
- `POST /api/app-square/:appId/favorite`

### 12.3 Web 路由

- `/apps/[appId]/[pagePath]`
- `/apps/[appId]/settings`
- `/apps/[appId]/data/[collectionKey]`
- `/s/[shortCode]/[pagePath]`
- `/app-square`
- `/app-square/authors/[userId]`

### 12.4 AI 工具

见 5.2。工具通过 `internal_service_headers` 调 apps/api；AI 服务不直接写业务库。

## 13. 施工顺序

目标是一次全量，但施工必须按依赖顺序：

1. **契约冻结**：AppSpec schema、权限清单、数据 schema、API 契约、路由契约。
2. **基础模型**：DB 迁移、RLS、租户/角色、gen-apps API 骨架。
3. **工作区宿主**：WorkspaceHost、AppTabs、AppFrame、全屏、路由同步、公开页壳。
4. **结构化渲染**：组件注册表、页面类型、主题、预览。
5. **数据闭环**：集合、记录、表单、审核、导入、文件、通知。
6. **AI 生成**：Planner、方案卡、Job、Generator、Validator、草稿/发布/回滚。
7. **自定义代码**：HTML 沙箱、React 编译、权限清单、数据桥、外网代理、代码检查。
8. **广场与运营**：列表、搜索、分类、推荐、排行、收藏、作者页、举报下架。
9. **加固**：限流、配额、审计、病毒扫描、压测、安全评审、灰度开关。

## 14. 验收标准

端到端验收场景（不是演示页，是完整链路）：

1. 创建者在聊天里提出“做一个多页活动应用，带报名、审核、通知”，AI 先出方案卡。
2. 创建者确认页面、字段、权限；后台生成 4 个页面和 1 个数据集合。
3. 工作区出现新标签，全局侧栏/顶栏/聊天面板保持；可全屏、可退出。
4. 创建者发布；另一个登录用户通过短码打开，提交记录，查看自己的审核状态。
5. 创建者在聊天里让 AI 拉取待审核列表，AI 给建议，创建者确认通过/驳回。
6. 通知按角色发出；审核通过后记录锁定。
7. 创建者修改页面文案，草稿预览后发布；旧版本可回滚。
8. AI 添加一个自定义 React 区块，生成前确认权限清单；发布前四类检查通过。
9. 自定义区块发起外网请求，管理方确认后放行；超时自动拒绝。
10. 应用出现在广场；搜索/分类/收藏可用；公开页默认不被搜索引擎收录。
11. 删除项目进回收站 7 天；审计日志保留 30 天。
12. 多标签最多 5 个；第 6 个提示关闭；切换标签时 AI 跟随当前标签。

## 15. 风险与默认决策

### 15.1 高风险

- **无限集合 + AI 决定字段 + 全量迁移**：最容易失控。必须用 schema lint、字段类型白名单、迁移预览、配额和快照兜底。
- **自定义代码 + 外网 + 自动上架**：三者叠加有数据外带和滥用风险。已定三项硬门槛 + 外网逐次确认 + 超时拒绝；自动上架仅在三项全过时生效。
- **不允许用户导出**：锁定性强，灾备和合规压力落在平台。默认只允许平台管理员灾备导出，并留审计。
- **公开页强制登录**：不是互联网公开页，SEO 能力有限。默认 noindex；需要 SEO 时只开免登录摘要页。
- **一次性全量上线**：风险集中。施工仍按阶段推进，功能开关 + 内部 dogfood + 压测后再全量。

### 15.2 未回复项的默认

- 自动上架：三项硬门槛全过才上。
- 导出：普通用户不可导出；平台管理员可灾备导出。
- 公开页 SEO：默认 noindex；创建者可开免登录摘要页。
- 多租户：云端共享库 + RLS；私有化独立库。
- React 运行时：发布时编译，不在浏览器实时编译。
- 自定义代码数据范围：生成前由用户勾选权限清单；公开访客按访客权限。
- 外网请求：管理方逐次确认，超时拒绝。

## 16. 不做清单

- 不做 Docker 构建/部署。
- 不做匿名公开页。
- 不做用户自助全量导出。
- 不做浏览器实时编译 React。
- 不做无权限清单的自定义代码。
- 不做代码直连外网。
- 不做绕过平台的应用发布（只发布到本平台）。
