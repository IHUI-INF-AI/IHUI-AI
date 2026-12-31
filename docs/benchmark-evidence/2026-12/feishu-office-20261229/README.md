<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 飞书办公套件净室对标（craft-anything 0.7.0，2026-12-29）

目标：用本机已装的 craft-anything 0.7.0 对飞书桌面客户端做净室取证，把飞书「云文档 / 多维表格」的办公能力面与 IHUI 统一办公链逐项对照，输出差距矩阵，并对高价值差距原地补齐。
边界（本仓逆向-复现-超越铁律）：不粘专有源码、不抄资源、不破解、不绕登录/付费；只拿结构/行为/文案作证据，实现一律写我们自己的代码并用测试钉住。

## 零、落地总览（2026-12-30 共 119 轮，全部已入 origin/main）

| 轮次 | 主题 | 提交 |
|---|---|---|
| 1 | 幻灯片文本块「复制样式 / 粘贴样式」+ 锁定比例 | 221fa8e69a |
| 2 | 电子表格「迷你图 Sparkline」（x14 写回 + SVG 渲染） | a54d810894 |
| 3 | 幻灯片形状/图片样式复制粘贴 + 比例锁定 | c1f9fbce63 |
| 4–6 | 统一办公文件分享体系：公开下载端点、分享管理面板（列表/新建/复制/撤销）、权限（仅查看/可编辑）与有效期 | 7cf466de20 |
| 7 | 多维表格数据表「自定义图标」 | 686b37137a |
| 8 | 多维表格高级权限第一刀：字段只读 | e940ced7ce |
| 9 | 高级权限第二刀：禁止导出 CSV | f114caac20 |
| 10 | 高级权限第三刀：禁止复制记录 | ba606ddcc3 |
| 11 | 高级权限第四刀：禁止删除记录 | 52ea04278d |
| 12 | 高级权限第五刀：禁止新增记录 | b00a689b5c |
| 13 | 分享自定义密码（数据库迁移 + 哈希校验 + 面板输入框） | 见下方第十三轮 |
| 14 | 对外分享落地页（服务端直出 HTML + 密码表单） | 见下方第十四轮 |
| 15 | 多维表格单记录分享第一刀（复制记录内容到剪贴板） | 见下方第十五轮 |
| 16 | 记录级公开链接 API 侧（落地页 `?record=` 展示记录字段） | 见下方第十六轮 |
| 17 | 记录级公开链接 UI 入口（网格行内「复制记录链接」） | 见下方第十七轮 |
| 18 | 高级权限第六刀：禁止分享链接 | 见下方第十八轮 |
| 19 | 知识库 Wiki 第一刀（数据表 + `/api/wiki` 空间与树形页面 CRUD） | 见下方第十九轮 |
| 20 | Wiki 第二刀：空间更新 + 页面移动排序 + 回收站恢复 | 见下方第二十轮 |
| 21 | Wiki 第三刀：Web + RN 知识库页面（同批交付 + 路由台账登记） | 见下方第二十一轮 |
| 22 | Wiki 第四刀：页面移动/同级排序 UI（Web + RN） | 见下方第二十二轮 |
| 23 | Wiki 第五刀：页面历史版本（快照表 + 列表/详情/回滚 API + 客户端） | 见下方第二十三轮 |
| 24 | Wiki 第六刀：历史版本查看与回滚 UI（Web + RN） | 见下方第二十四轮 |
| 25 | Wiki 第七刀：新建知识库主页模板（团队协作 / 项目文档，Web + RN） | 见下方第二十五轮 |
| 26 | Wiki 第八刀：页面级权限（随知识库 / 仅创建者 / 登录用户可见） | 见下方第二十六轮 |
| 27 | 多维表格高级权限第七刀：行级保护（锁定指定记录不可编辑/删除） | 见下方第二十七轮 |
| 28 | 多维表格「订阅记录」第一刀：关注记录变更提醒 | 见下方第二十八轮 |
| 30 | 多维表格「机器人 / 插件」第一刀：自动化机器人通知动作（模型层） | 见下方第三十轮 |
| 31 | 机器人 / 插件第二刀：自动化面板「机器人通知」动作 UI | 见下方第三十一轮 |
| 32 | 思维笔记第一刀：`.imind` 思维笔记模型（树形大纲 + 单测） | 见下方第三十二轮 |
| 33 | 思维笔记第二刀：`.imind` 文件类型注册 + 新建入口 + 只读大纲预览 | 见下方第三十三轮 |
| 34 | 思维笔记第三刀：大纲编辑器面板（改文案/加子项/缩进反缩进/折叠/删除/保存新版本） | 见下方第三十四轮 |
| 35 | 高级权限成员角色第一刀：文件协作成员（按用户名加成员 + viewer/editor 角色 + 移除，API） | 见下方第三十五轮 |
| 36 | 成员角色第二刀：分享面板协作成员区 + 成员访问放行 | 见下方第三十六轮 |
| 37 | 成员角色第三刀：可编辑角色放行保存链路（只读成员写操作 403） | 见下方第三十七轮 |
| 38 | 画板第一刀：`.iboard` 画板模型（便签/文本/矩形元素 + 单测） | 见下方第三十八轮 |
| 39 | 画板第二刀：`.iboard` 文件类型注册 + 新建入口 + 只读画板预览 | 见下方第三十九轮 |
| 40 | 画板第三刀：画板编辑器面板（加便签/文本/矩形、改文案/位置尺寸、置顶、删除、保存新版本） | 见下方第四十轮 |
| 41 | 画板第四刀：画布直接拖拽移动 / 右下角缩放 / 颜色选择器 | 见下方第四十一轮 |
| 42 | 画板第五刀：元素连线（模型 + 预览/编辑 SVG 连线渲染 + 连线到…/删除连线） | 见下方第四十二轮 |
| 43 | 画板第六刀：元素置底 + 连线标签编辑 | 见下方第四十三轮 |
| 44 | 画板第七刀：复制元素 | 见下方第四十四轮 |
| 45 | 差距矩阵收口：逐行状态更新，剩余仅 RN 办公编辑覆盖（独立议题） | 见下方第四十五轮 |
| 46 | 成员角色第四刀：「可管理成员」角色（manager）+ 成员管理权限收紧 | 见下方第四十六轮 |
| 47 | 文档中心文件筛选接入思维笔记（.imind）与画板（.iboard）分类 | 见下方第四十七轮 |
| 48 | 新类型接入上传校验白名单 / MIME 映射 / 文档能力表 | 见下方第四十八轮 |
| 49 | RN 办公查看器立项第一步：思维笔记 / 画板模型迁入 @ihui/shared 单一真相源 | 见下方第四十九轮 |
| 50 | RN 办公查看器第二步：OfficeFilePreviewScreen 只读预览屏 + 路由登记 | 见下方第五十轮 |
| 51 | RN 办公查看器第三步：工作区文件列表「预览」入口跳转 OfficeFilePreview | 见下方第五十一轮 |
| 52 | RN 办公查看器第四步：bitable 模型迁入 @ihui/shared + RN 预览屏支持 `.ibase` 只读表格 | 见下方第五十二轮 |

### 收尾状态（截至第八十轮）

- RN 办公查看器基础设施已完成：工作区新建 / 预览 / 编辑 / 保存新版本 / 协作成员 / 版本历史与回滚，覆盖 `.imind`、`.iboard`、`.ibase` 三类自有格式。
- `.imind`：文本 / 折叠 / 加子节点 / 删节点 / 缩进反缩进 / 上移下移 / 标题重命名。
- `.iboard`：文本 / 换色 / 复制 / 置顶置底 / 删除 / 加便签文本矩形 / 连线 / 位置尺寸微调 / 画板重命名。
- `.ibase`：多表切换 / 新建 / 重命名 / 删除，视图切换 / 新建 / 重命名 / 删除，字段新增 / 重命名 / 删除，记录新增 / 删除 / 复制 / 勾选批量删除，单元格文本 / 数字 / 日期 / 勾选 / 单选 / 多选点选编辑，导出 CSV（当前视图全量记录）。
- 知识库 Wiki 八刀、多维表格高级权限七刀、订阅记录、机器人通知、成员角色、思维笔记、画板、文档中心筛选等此前项均已在第 1–79 轮落地。
- 当前无阻塞性未完成项；如需继续扩展（如 `.ibase` 表单 / 仪表盘 / 甘特等高级视图在 RN 的专属渲染）另立新议题。

## 一、取证对象与工具

- 对标程序：飞书 Windows 客户端 `C:\Users\admin\AppData\Local\Feishu`（`app/webcontent` 下 29 个 `.asar` + docs/bitable/calendar 等 larklet 目录）
- 工具：`craft-anything-cli.exe` 0.7.0（`C:\DevEnv\tools\craft-anything\0.7.0\craft-anything-0.7.0-windows-x64-portable\`），与 `.ihui/mcp.json` 的 `craft-anything` 同一可执行文件
- 项目目录：`.ihui-agent/tmp/craft-feishu-20261229/feishu.cany`（证据原件留本机；66MB 的 evidence bundle 不入库）

## 二、craft-anything 证据（`--deep`）

| 证据 ID | 工具 | 结论（摘要） |
|---|---|---|
| `ev_18a06f0274d768a6ac062f357411e6c7b06b8d13a2fe623a72a6d35d7f1875fc` | `app_folder_explain` | 飞书客户端为 Electron（web app in desktop shell）＋原生 DLL 混合；25 处 asar 标记 |
| `ev_2903b000b32d1832a0f46e96d27cc24e32edb02b9dccda9f5767ec41a11112e2` | `js_app_map` | `main-window.asar`：7361 个源文件、159 个 endpoint、28 条 route、tsc+webpack 打包；25000 节点上限内有 21 万节点被截（partial） |
| `ev_1636801b34a53054172d91b87aff2983e7366064d94403cb199bd9df5326c31b` | `js_app_map` | 同上（重复取证，取其一即可） |

补充（对 craft-anything 同引擎读取的文本做脚本统计，非独立 Evidence）：
`app/webcontent` 全量 asar 中文关键词扫描，多维表格核心文案集中在 `space.asar`（多维表格=75、甘特=27、看板=21、透视=6、查找引用=1、仪表盘=14、分组=27、表单=14）；`webcontent` 目录还含 `wiki.asar`、`space.asar`、`docs/`、`bitable/`、`calendar.asar`、`todo.asar`、`mail.asar` 等独立模块。

## 三、飞书侧能力面（`space.asar` i18n 文案键统计，派生证据）

- `Bitable_*` 唯一键 **385** 个：Onboarding 75、BaseAI 20、Dashboard 20、Import 18、GuideVideo 16、Form 14、First 14、**AdvancedPermission 13**、Shortcuts 9、Common 8、FeatureBox 8、Formula 6、ChangeIcon 6、DashboardUpgrade 6、Layout 5、ChatBot 4、History/EditHistory 4、Relation 3、**SubscribeRecords 3**、view 3、Automation 3、record 3、**ShareSingleRecord 2**、ShareDocument 2、**MiniAppsInBase 2**、PeopleField 2、PermissionsSettings 2 …
- `LarkCCM_Docx_*` 唯一键 **33** 个：VersionMgmt 25（版本管理）等
- `LarkCCM_Slides_*` 唯一键 **74** 个：Shortcut 30、Onboarding 16、Position 6（对齐）、Arrange 4（层级）、**PaintFormat 3（复制/粘贴样式）**、Image 2、NewSlide 2、**KeepObjectAspectRatio（保持宽高比）** 等
- `LarkCCM_Sheets_*` 唯一键 **63** 个：Onboarding 15、**Sparkline 6（迷你图）**、MyAI 5、Pivot 4（透视表）、VersionMgmt 4、InlineAI 4、FindAndReplace 3、Group 2、Filter 2、Protect 2 等
- `LarkCCM_Wiki_*` 唯一键 **116** 个：FileSecurity 12、StorageMgmt 11、MakeCopy 11、CategoryMgmt 8、MoveDocs 6、TrashRestore 5、HomepageTemplate 5、DataOverview 4、PinWorkspace 4 …
- `LarkCCM_CM_*` 唯一键 **248** 个：DocsSearchable 34、Perm 23、Storage 23、**CustomPassword 18（自定义密码）**、BatchMoveToWiki 17、CustomIcon 11、**ExSharing 11（对外分享）**、MyLib 9、SharePanel 8 …

## 四、IHUI 侧基线（i18n 键 / 代码实测）

- 命名空间键数：`docEdit` 265、`pptxEdit` 416（原 411 + 本轮 5）、`xlsxEdit` 347、`officeCreate` 45、`officePrint` 95、`documentAnnotations` 33、`docxReview` 32、`documentViewer` 40
- 代码体量：`doc-edit-panel.tsx` 214KB、`pptx-edit-panel.tsx` 300KB、`xlsx-edit-panel.tsx` 5273 行、`bitable-grid.tsx` 204KB + `bitable-model.ts` 168KB
- 已覆盖：文档（富文本/表格/图片/页眉页脚/水印/目录/脚注/内容控件/修订/版本对比/查找替换/批注 @/AI 改写）、表格（条件格式/数据验证/图表/透视/保护/冻结/筛选/排序/格式刷/合并/超链接/导出 CSV·TSV/AI 公式与洞察）、演示（对齐/对齐边缘/层级/模板美化/AI 大纲/备注/改写/放映/演讲者视图）、多维表格（字段 11 种、视图 7 种、筛选/排序/分组/条件格式/分页/列宽行高/冻结/批量/撤销重做/CSV/自动化/AI 解读/实时协同）

## 五、差距矩阵（飞书有 → IHUI 缺口）

| # | 能力 | 飞书证据 | IHUI 状态（2026-12-29） | 优先级 |
|---|---|---|---|---|
| 1 | 幻灯片「复制样式 / 粘贴样式」 | `LarkCCM_Slides_PaintFormat_*`（Copy style / Paste style） | **已补**（第一轮文本块；第三轮扩到形状填充/渐变/边框/箭头/阴影/透明度） | 已做 |
| 2 | 幻灯片「保持对象宽高比」 | `LarkCCM_Slides_KeepObjectAspectRatio_Text` | **已补**（第一轮文本块；第三轮扩到形状与图片） | 已做 |
| 3 | 电子表格「迷你图 Sparkline」 | `LarkCCM_Sheets_Sparkline_*`（6 键；Insert > Sparkline） | **第二轮已补**（折线/柱形/盈亏三型 + 写回 x14 扩展） | 已做 |
| 4 | 多维表格「高级权限」 | `Bitable_AdvancedPermission`（13 键） | **第八轮第一刀**：`BitableDoc.permissions`（启用开关 + `readOnlyFieldIds`）→ 启用后只读字段：界面只读 + 批量编辑过滤 + 模型层 `updateBitableCell` 拒绝写入；**第九轮第二刀**：`blockExport` 禁止导出 CSV（导出按钮禁用 + `exportCsv` 兜底）；**第十轮第三刀**：`blockRecordCopy` 禁止复制记录（单条/批量复制入口禁用 + 处理器兜底）；**第十一轮第四刀**：`blockRecordDelete` 禁止删除记录（单条/批量删除入口禁用 + 处理器兜底）；**第十二轮第五刀**：`blockAddRecord` 禁止新增记录（新增记录按钮 / 导入 CSV 入口禁用 + 处理器兜底）；**第二十七轮第七刀**：行级保护 `lockedRecordIds`（锁定记录不可编辑/删除，模型兜底 + 网格 + 权限面板）；**第三十五～三十七轮成员角色**：文件协作成员 API（按用户名加成员、viewer/editor、移除）、分享面板协作成员区、`canAccessFile`/`canEditFile` 访问与写权限放行 | 部分已做 |
| 5 | 文档/记录「分享」体系（对外分享、自定义密码） | `LarkCCM_CM_CustomPassword`（18）、`ExSharing`（11）、`SharePanel`、`ShareSingleRecord` | **第四轮已补第一刀**：文件查看器「分享」按钮 → 复用 `/api/files/:id/share` 生成只读链接 + 新增 `/api/files/shared/:token/download` 公开下载；**第五轮已补分享管理**：`GET /api/files/:id/shares` + 文件查看器右上「分享」打开管理面板（列表 / 新建 / 复制 / 撤销）；**第六轮已补分享设置**：新建时可选「仅查看 / 可编辑」与有效期（永久 / 1 天 / 7 天 / 30 天，沿用 `expiresAt`），列表显示有效期；**第十三轮已补自定义密码**：`file_shares.password_hash` 迁移 + 创建分享可设访问密码（4~64 位，随机盐 sha256）+ 公开下载端点校验（`?pwd=` 或 `x-share-password` 头，失败 401），分享面板可填密码、列表显示「需密码」；**第十四轮已补对外分享落地页**：`GET /api/files/shared/:token/page` 服务端直出 HTML（文件名/大小/有效期 + 下载按钮，设密分享先出密码表单，错误提示重试），分享面板复制的链接改为落地页；**第十五轮已补单记录分享第一刀**：记录行内「复制记录内容」按钮（按字段名: 值复制到剪贴板，受「禁止复制记录」权限约束）；**第十六轮已补记录级公开链接（API 侧）**：落地页 `?record=<id>` 对 `.ibase` 文件展示该记录字段行；**第十七轮已补 UI 入口**：`.ibase` 编辑网格行内新增「复制记录链接」按钮（复用文件分享 token 拼 `?record=`）；**第十八轮第六刀**：`blockShare` 禁止分享记录链接（按钮禁用 + 处理器兜底） | 已做（记录级+6 项权限） |
| 6 | 知识库 Wiki（权限/存储/移动/回收站/主页模板） | `LarkCCM_Wiki_*`（116 键） | **第十九轮第一刀**：`wiki_spaces` / `wiki_pages` 两表 + 迁移 + `/api/wiki` 8 条路由（空间列表/新建/软删、页面列表+树、新建/详情/更新/级联软删），按 owner + public/private 鉴权；**第二十轮第二刀**：`PATCH /spaces/:id` 更新空间、`POST /pages/:id/move` 移动+同级重排（防挂到子孙下）、`GET /spaces/:id/trash` 回收站、`POST /pages/:id/restore` 恢复（父缺失挂根）；**第八十五轮已补「复制页面（含子页）」**（`buildWikiCopyTree` 克隆子树 + `POST /api/wiki/pages/:pageId/copy` + Web/RN 入口）；Web/RN 页面已补齐 | 已做（含复制页面） |
| 7 | 多维表格「订阅记录」 | `Bitable_SubscribeRecords`（3 键） | **第二十八轮**：`subscriptions` / `subscriptionNotices` 模型与序列化、订阅/取消订阅/清空提醒、单元格变更自动记提醒，网格权限面板订阅勾选与提醒计数；单测 1 例 | 已做（模型+面板） |
| 8 | 多维表格「机器人 / 插件」 | `Bitable_ChatBot`（4 键）、`MiniAppsInBase`（2 键） | **第三十轮** 自动化 `kind="bot"` 机器人通知动作（模型：清洗/执行/执行记录 `botMessage`）；**第三十一轮** 自动化面板「添加机器人通知」按钮、文案输入框与移除；单测 1 例 | 已做（动作+面板 UI） |
| 9 | 思维笔记 / 画板 | `common.unnamed_mindnote`、`LarkCCM_Docx_Board`（画板） | **第三十二～三十四轮** `.imind` 思维笔记：模型+单测、类型注册/新建/只读预览、大纲编辑器；**第三十八～四十四轮** `.iboard` 画板：模型+单测、类型注册/新建/只读预览、编辑器（加便签/文本/矩形、拖拽移动、缩放、颜色、置顶/置底、复制、删除、连线与标签） | 已做（Web） |
| 10 | 移动端（RN）办公编辑覆盖 | —（IHUI 跨端红线，非飞书差距） | **第四十九～五十二轮已补基础设施**：RN 工作区新建/预览/编辑/保存新版本/协作成员/版本历史与回滚，覆盖 `.imind`/`.iboard`/`.ibase`；**2026-12-30 收口补 .docx/.xlsx/.pptx 编辑**（`apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx` 复用 `@ihui/shared` 引擎，未另造实现；明细见 `docs/audits/2026-12-30-rn-office-editor-closeout.md`）。仍缺：RN 协同、AI 修订 UI、撤销栈、版本对比、思维笔记同级节点入口 | 已做（基础覆盖；深度缺口另立议题） |
| 11 | 多维表格「更改图标」 | `Bitable_ChangeIcon`（6 键） | **第七轮已补**：`BitableTable.icon` 字段 + 网格数据表栏图标选择器（10 个预设 + 清除），存进 `.ibase` | 已做 |
| 12 | 多维表格「编辑历史」 | `Bitable_EditHistory_Onboard`（4 键）、`Bitable_History_FunctionUpdates` | **第八十六轮已补**：`BitableDoc.editHistory`（最新在前，最多 200 条），`updateBitableCell` 值变更时自动留痕（字段名/旧值/新值/时间）+ `listBitableEditHistory` / `clearBitableEditHistory`；网格工具栏「编辑历史」面板可查看与清空 | 已做 |
| 13 | 多维表格仪表盘「文本块」 | `Bitable_Dashboard_AddTextBlock`（2 键） | **第八十七轮已补**：`BitableDashboardChart` 新增 `text`，`BitableDashboardWidget.text`（最多 2000 字）；`createBitableDashboardWidget(fields, 'text')` 不再因缺分组字段降级；`buildBitableDashboard` 原样返回文本块；仪表盘工具栏可选「文本块」新增，卡片内展示文本、可编辑文本内容 | 已做 |
| 14 | 多维表格表单「封面」 | `Bitable_Form_Cover`（2 键） | **第八十八轮已补**：`BitableFormConfig.cover`（仅接受 http(s) 或站内相对路径，最多 500 字），表单视图顶部显示封面图（`bitable-form-cover`），表单设计区新增封面地址输入（`bitable-form-cover-input`） | 已做 |
| 15 | 多维表格「视图分享」 | `Bitable_view_share`（3 键）、`Bitable_Share_ShareView`（2 键） | **第八十九轮已补**：`buildShareViewTable` 按视图筛选/排序取最多 200 条记录（隐藏字段不展示），分享落地页 `?view=<viewId>` 直出视图记录表（`main.wide` + `table.vt`）；网格工具栏新增「复制视图链接」按钮（`bitable-copy-view-link`，受禁止分享权限约束） | 已做 |
| 16 | 多维表格「仪表盘分享」 | `Bitable_dashboard_share`（3 键） | **第九十轮已补**：`buildShareDashboard` 复用 `buildBitableDashboard` 输出指标卡/条形/饼图/文本块摘要；分享落地页 `?view=<仪表盘视图 ID>` 渲染仪表盘卡片（`.dash`/`.dash-card`，含分组切片与文本块）；「复制视图链接」按钮在仪表盘视图同样可用 | 已做 |
| 17 | 知识库「数据概览」 | `LarkCCM_Wiki_DataOverview`（4 键） | **第九十一轮已补**：`summarizeWikiSpace` 统计页面总数/根页面数/最大层级（成环保护）/正文总字数；`GET /api/wiki/spaces/:spaceId/overview`；`getWikiSpaceOverview` 共用客户端；Web 知识库侧栏与 RN 知识库屏同批新增「数据概览」开关与统计块 | 已做 |
| 18 | 思维笔记「导出 Markdown」 | 思维笔记导出能力（飞书大纲笔记支持导出为文档/Markdown 等文本格式） | **第九十二轮已补**：`mindNoteToMarkdown` 纯函数（根节点一级标题 + 层级无序列表，折叠不影响导出，落在共享模型单一真相源）；Web 编辑面板「导出 Markdown」按钮（`mindnote-export-md`）直接下载 `.md`；RN 预览屏「导出 MD」经系统分享导出文本 | 已做 |
| 19 | 电子表格「环形图」图表类型 | `LarkCCM_Sheets_BubbleWaterfallChart_Onboarding_*`（4 键，佐证飞书表格具备环形图/气泡图/瀑布图等扩展图表类型） | **第九十三轮已补**：`XlsxChartType` 新增 `doughnut`，`buildChartXml` 生成 OOXML 原生 `<c:doughnutChart>`（单系列、`holeSize=50`、不带坐标轴），`chartTypeOfXml` 读回 `doughnut`；插入与图表列表下拉框新增「环形图」；`XlsxChartPreview` 用内外双弧渲染环形切片；五语 `chartTypeDoughnut` 文案 | 已做 |
| 20 | 画板「导出 SVG」 | 飞书画板支持导出图片（白板/画板导出 PNG/SVG），IHUI 画板此前无导出能力 | **第九十四轮已补**：共享模型新增 `boardToSvg(doc)` 纯函数（便签/文本/矩形 + 连线带箭头与标签，画布按内容自适应留 24px 边距，XML 转义，空画板 320×160）；Web 编辑面板头部「导出 SVG」按钮（`board-export-svg`）下载 `<画板名>.svg`；RN 画板头部「导出 SVG」经统一分享导出 SVG 文本；测试 board-model 4/4、board-edit-panel 1/1 | 已做 |
| 21 | 演示文稿「复制文本框」 | 飞书幻灯片支持复制选中对象（形状/文本框） | **第九十五轮已补**：文本块工具栏新增「复制文本框」按钮（`pptx-edit-duplicate-block-{页}-{序号}`），副本保留当前文案/样式/超链接并按 3% 偏移（超出边界夹紧），名称自动去重（`{name} 副本` / `副本 2`），以 `added` 文本框写回（只需新增文本框，不依赖 XML 侧复制源）；五语 4 键文案；面板测试 31/31 | 已做 |
| 22 | 多维表格「字段说明」 | 飞书多维表格字段可配置说明文字，表单中作为字段帮助文案展示 | **第九十六轮已补**：`BitableField.description`（可选，trim 后最多 200 字，`BITABLE_FIELD_DESCRIPTION_MAX`），`parseField` 反序列化保留、`updateBitableField` 支持设置/清空；网格表头编辑态新增「字段说明」输入（`bitable-field-description-{fieldId}`），只读表头 hover 提示；表单视图字段标签下展示说明（`bitable-form-field-description-{fieldId}`）；五语 2 键 | 已做 |
| 23 | 知识库「清空回收站」 | 飞书知识库回收站支持清空（永久删除已删除页面） | **第九十七轮已补**：API `DELETE /api/wiki/spaces/:spaceId/trash`（仅创建者，硬删已软删页面并连带清理其历史版本，返回删除数量）；api-client `emptyWikiTrash`；Web 知识库回收站面板新增「回收站共 N 篇 + 清空回收站」按钮（`wiki-empty-trash`，危险确认框）；RN 知识库屏同批新增清空回收站入口（确认后调用）；Web+RN 同批 | 已做 |
| 24 | 多维表格「复制字段」 | 飞书多维表格支持复制字段（字段副本含类型配置与同列数据） | **第九十八轮已补**：共享模型 `duplicateBitableField`——副本紧随原字段插入，名称自动去重（`X 副本` / `X 副本 2`），选项数组独立拷贝，逐条复制对应单元格值（数组值独立拷贝），同步维护视图 `fieldOrder`，剥离反向关联映射；网格可编辑表头新增复制字段按钮（`bitable-duplicate-field-{fieldId}`）；五语 1 键 | 已做 |
| 25 | 编辑器交互：保存快捷键与操作可发现性 | 飞书文档/表格/演示编辑器支持快捷键保存，并在工具提示与效率指南（`guide.shortcuts`）展示撤销/重做/查找等快捷键 | **第九十九轮已补**：文档/表格/幻灯片三编辑器统一新增 Ctrl/Cmd+S 保存快捷键（阻止浏览器默认保存行为）；撤销/重做（表格含查找）按钮提示追加对应快捷键（Ctrl+Z / Ctrl+Y / Ctrl+F）；表格未保存变更计数改为与幻灯片一致的圆角浅底徽标（`bg-primary/10` + 徽标字号）；三端面板测试补齐保存快捷键断言 | 已做 |
| 26 | 工具条分隔线与查找面板聚焦/Esc 交互 | 飞书编辑器工具条以细分隔线分组按钮，查找面板打开即聚焦输入框、Esc 关闭 | **第一百轮已补**：文档与表格查找/替换输入框支持 Esc 关闭查找面板，文档打开查找自动聚焦查找框、表格查找框挂载即聚焦（`focusOnMount`）；表格 6 处、幻灯片 9 处工具条分隔符由不可见空 span 改为 1px 细分隔线（`w-px shrink-0 bg-line-container` + `aria-hidden`）；测试补齐断言 | 已做 |
| 27 | 悬停提示与加载/错误态无障碍 | 飞书编辑器工具条按钮悬停有气泡提示（含快捷键）；加载与错误有明确状态语义 | **第 101 轮已补**：表格 52 个工具条按钮通过 `ToolButton` 统一接入项目 `Tooltip`（悬停真正可见气泡，禁用态由 `inline-flex` 包裹仍可悬停），文档/幻灯片/表格保存按钮悬停提示追加 `Ctrl+S` 且文档保存按钮补 `doc-edit-save`；三编辑器根容器补 `aria-busy`，加载态补 `role="status" aria-live="polite"`，错误条补 `role="alert"` 与统一浅红描边卡片 | 已做 |
| 28 | 办公编辑器保存快捷键统一（多维表格/画板/思维笔记） | 飞书各类编辑器均支持 Ctrl/Cmd+S 保存 | **第 102 轮已补**：多维表格、画板、思维笔记编辑面板统一新增 Ctrl/Cmd+S 保存（仅在存在未保存变更时触发保存，并阻止浏览器默认另存网页）；多维表格撤销/重做提示补 `Ctrl+Z` / `Ctrl+Y`，三面板保存提示补 `· Ctrl+S`；三面板根容器补 `aria-busy`，加载态/错误态补 `role=status`/`role=alert` | 已做 |
| 29 | 思维笔记键盘大纲编辑交互 | 飞书大纲/思维笔记支持 Enter 新增子项、Tab/Shift+Tab 调整层级 | **第一百零三轮已补**：节点输入框 Enter 新增子节点并自动聚焦全选新文案，Tab 缩进到前一兄弟下、Shift+Tab 反缩进；折叠/展开、添加子项、删除节点与画板删除连线图标按钮接入 `Tooltip`；新增 `mindnote-edit-panel.test.tsx` 键盘交互用例 | 已做 |
| 30 | Ctrl/Cmd+F 查找聚焦统一与画板/思维笔记状态页视觉 | 飞书编辑器 Ctrl+F 直接定位查找框；加载失败/加载中视觉统一 | **第 104 轮已补**：文档编辑器 Ctrl/Cmd+F 打开查找面板并聚焦输入框（Esc 关闭已有）；幻灯片编辑器 Ctrl/Cmd+F 聚焦查找输入框，查找/替换输入框按 Esc 退出输入；画板与思维笔记的加载态改为加载指示+居中提示、错误态统一为浅红描边卡片，与文档/表格/幻灯片一致 | 已做 |
| 31 | 表格 Ctrl+F 全局聚焦与未保存徽标统一 | 飞书编辑器 Ctrl+F 始终聚焦查找框；未保存状态使用主色浅底徽标 | **第 105 轮已补**：表格编辑器 Ctrl/Cmd+F 改由根容器统一处理（网格内、查找框内均可触发），查找面板已打开时再次按快捷键会重新聚焦查找框；多维表格/画板/思维笔记「未保存」徽标由灰底改为与文档/表格/幻灯片一致的主色浅底（`bg-primary/10 text-foreground`） | 已做 |
| 32 | 中文输入法组合输入期间的快捷键保护 | 飞书等编辑器在中文输入法选词（Enter/Tab 确认候选）时不会误触发编辑器快捷键 | **第 106 轮已补**：思维笔记节点输入框在输入法组合期间（`isComposing`）不再把 Enter 当作新增子节点、Tab 当作缩进；文档/表格/幻灯片/多维表格/画板/思维笔记六个编辑器根容器快捷键统一加组合态保护 | 已做 |
| 33 | 表格工具条按钮防挤压与字号下拉宽度修复 | 飞书表格工具条按钮文字不折行、下拉框保持紧凑宽度，不撑满整行 | **第 107 轮已补**：`ToolButton` 增加 `shrink-0 whitespace-nowrap`，修复窄工具条下「筛选」「隐藏行」「隐藏列」等按钮文字被挤成竖排的问题；字号下拉补 `w-20 max-w-[96px] shrink-0`，不再占满一整行 | 已做 |
| 34 | 筛选计数文字防折行 | 飞书表格筛选状态提示保持一行显示，不竖排折行 | **第 108 轮已补**：线上最新截图确认第 107 轮修复生效后，继续修复筛选计数提示（`xlsx-edit-filter-count`）在窄面板下竖排折行的问题，补 `shrink-0 whitespace-nowrap` | 已做 |
| 35 | 文件预览弹窗顶栏窄容器防裁切 | 工作区右侧打开文件预览时顶栏操作按钮完整可见，不溢出裁切 | **第 109 轮已补**：顶栏标题行改 `flex-wrap`，右侧操作区由 `shrink-0` 改为 `min-w-0 flex-1 flex-wrap justify-end`，工作区面板较窄时「分享 / 历史版本 / 在对话中继续」等按钮自动换到下一行，不再被右边缘裁掉 | 已做 |
| 36 | 编辑器顶栏说明文案单行截断 | 飞书编辑器顶栏紧凑，长说明不把标题栏撑成多行 | **第 110 轮已补**：文档/幻灯片/表格三编辑器顶栏说明文案改为 `min-w-0 flex-1 truncate` 单行显示并保留 `title` 全文悬停；标题、字数、未保存徽标补 `shrink-0`，窄面板下顶栏不再被说明文字撑成多行 | 已做 |

## 六、本轮落地（2026-12-29）

- `apps/web/src/components/media/pptx-edit-panel.tsx`
  - 文本块「复制样式 / 粘贴样式」：复制当前文本块的 `PptxTextStyleState`（字号/字体/加粗/斜体/下划线/删除线/字距/颜色/高亮/对齐/垂直对齐/行距/项目符号），在其他文本块上一键粘贴；`data-testid`：`pptx-edit-copy-style-{页}-{块}`、`pptx-edit-paste-style-{页}-{块}`
  - 文本块「锁定比例」：`setBlockBox` 在锁定状态下修改宽/高时按原比例联动（0.01~1 夹紧）；`data-testid`：`pptx-edit-aspect-lock-{页}-{块}`
- 五语 i18n（`packages/i18n/messages/web/{zh-CN,zh-TW,en,ja,ko}.json` 的 `pptxEdit`）新增：`copyStyle`、`pasteStyle`、`styleCopied`、`copyStyleTitle`、`pasteStyleTitle`、`lockAspect`
- 测试：`apps/web/src/components/media/__tests__/pptx-edit-panel.test.tsx` 新增 2 例（样式复制粘贴全链路写回校验 + 锁定比例联动校验），文件 29/29 通过

### 第二轮落地（2026-12-29 续）：电子表格「迷你图 Sparkline」

- `apps/web/src/lib/xlsx-revision.ts`：新增 `XlsxSparklineType` / `XlsxSparklineRule` 类型与 `XlsxSheetFeatureEdit.sparklines`；`buildSparklinesExtXml` 生成 OOXML x14 `sparklineGroup`（`uri="{05C60535-1F16-4fd2-B633-F4F36F0B64E0}"`，兼容已有 extLst/其它 ext 并存），`patchXlsxSheetFeatures` 写入
- `apps/web/src/lib/spreadsheet-workbook.ts`：`SpreadsheetSheetModel.sparklines` 字段 + `parseSparklines` 从 sheet XML 读回（往返不丢）
- `apps/web/src/components/media/xlsx-edit-panel.tsx`：工具栏「迷你图」按钮与面板（类型 折线/柱形/盈亏、目标格、颜色、生成/清除）；网格按规则在目标格用 SVG 渲染迷你图（`data-testid="xlsx-edit-sparkline"`）；特性编辑采集/计数/另存副本同步携带 sparklines
- 五语 i18n 的 `xlsxEdit` 新增 14 个键（sparkline / sparklineTitle / sparklineTypeLabel / sparklineTypeLine / sparklineTypeColumn / sparklineTypeWinLoss / sparklineTargetLabel / sparklineColorLabel / sparklineApply / sparklineApplyTitle / sparklineClear / sparklineClearTitle / sparklineTargetInvalid / sparklineHint）
- 测试：`apps/web/src/components/media/__tests__/xlsx-edit-panel.test.tsx` 新增 1 例（按选区插入迷你图 → 保存 → sheet1.xml 含 `x14:sparklineGroups` / `B2:B4` / `<xm:sqref>E2</xm:sqref>`），该文件 3/3 通过；xlsx-revision / xlsx-chart / xlsx-pivot / spreadsheet-workbook 回归 48/48 通过

### 第三轮落地（2026-12-29 续）：对象级样式复制与比例锁定

- `apps/web/src/components/media/pptx-edit-panel.tsx`：
  - 新增 `ShapeStyleSnapshot`（fill / fillGradient / line / lineWidth / lineDash / lineHead / lineTail / shadow / opacity），形状面板加「复制样式 / 粘贴样式」（`pptx-edit-shape-copy-style-*` / `pptx-edit-shape-paste-style-*`），复用文本块同一组 i18n 文案
  - 比例锁定从文本块扩到形状与图片（`pptx-edit-shape-aspect-lock-*`、`pptx-edit-image-aspect-lock-*`）；`setShapeBox` / `setImageBox` 锁定时改宽/高按原比例联动
- 测试：`pptx-edit-panel.test.tsx` 新增 1 例（形状复制粘贴样式 + 形状/图片比例锁定），该文件 30/30 通过

### 第四轮落地（2026-12-29 续）：统一办公文件「分享」第一刀

- `apps/api/src/routes/files.ts`：新增公开下载端点 `GET /api/files/shared/:token/download`（`auth:false`；校验 token 存在、过期时间、文件未软删、磁盘存在；`Content-Disposition: attachment` 流式返回）
- `apps/web/src/components/media/file-viewer-dialog.tsx`：工作区文件（`target.fileId`）头部新增「分享」按钮（`data-testid="file-viewer-share"`）→ `POST /api/files/:id/share`（`permissions:'view'`）→ 生成 `/api/files/shared/{token}/download` 链接并写入剪贴板（失败时以 toast 显示链接文本）
- 五语 i18n 的 `docs.projectFiles` 新增 4 键：`shareFile`、`shareFailed`、`shareCopied`、`shareLinkReady`
- 检查：prettier / eslint 0 error；`apps/api` tsc 对 `files.ts` 0 错误
- 未做（留待后续）：自定义密码、分享管理/取消列表、对外分享页面、权限（view/edit）、单记录分享

### 第五轮落地（2026-12-29 续）：文件「分享管理」面板

- `apps/api/src/db/file-queries.ts`：新增 `listSharesByFile(fileId, userId)`（按创建时间倒序，只列当前用户为该文件创建的分享）
- `apps/api/src/routes/files.ts`：新增 `GET /api/files/:id/shares`（登录 + `canAccessFile` 校验；返回 `shares: [{ id, shareToken, permissions, sharedWith, expiresAt, createdAt }]`）
- `apps/web/src/components/media/file-share-panel.tsx`（新增）：分享管理面板 —— 列表展示已有链接（权限标签 + 创建时间）、「新建分享链接」按钮（`POST /api/files/:id/share` 后复制到剪贴板）、单条「复制」与「撤销」（`DELETE /api/files/shares/:id`）；`data-testid`：`file-share-panel`、`file-share-create`、`file-share-copy`、`file-share-revoke`
- `apps/web/src/components/media/file-viewer-dialog.tsx`：头部「分享」按钮改为开合 `panel === 'share'` 面板（样式与「版本历史」一致），删除上一轮的直接建链函数
- 五语 i18n 的 `docs.projectFiles` 新增 9 键：`sharePanelTitle`、`shareCreate`、`shareEmpty`、`sharePermView`、`sharePermEdit`、`shareCopy`、`shareRevoke`、`shareRevoked`、`shareRevokeFailed`
- 检查：prettier（改动文件）通过；eslint 改动 4 文件 0 error；web/api tsc 本轮文件 0 新增错误；`file-viewer-dialog.test.tsx` 10/10 通过

### 第六轮落地（2026-12-29 续）：分享设置（权限 + 有效期）

- `apps/web/src/components/media/file-share-panel.tsx`：新建分享前可选权限（`view` 仅查看 / `edit` 可编辑）与有效期（`never` / `1d` / `7d` / `30d`），创建时把 `expiresAt` 传给既有 `POST /api/files/:id/share`；列表行显示「权限 · 有效期 / 有效期至 时间 · 创建时间」
- 复用现成能力：`NativeSelect`（`@ihui/ui-react`）、既有 `expiresAt` 字段与公开下载端点的过期校验（410）、既有 `sharePermView` / `sharePermEdit` 文案
- 五语 i18n 的 `docs.projectFiles` 新增 7 键：`sharePermission`、`shareExpiry`、`shareExpiryNever`、`shareExpiry1d`、`shareExpiry7d`、`shareExpiry30d`、`shareExpiryUntil`
- `data-testid`：`file-share-permission`、`file-share-expiry`
- 检查：prettier / eslint 0 error；web tsc 对本轮文件 0 错误

### 第七轮落地（2026-12-29 续）：多维表格数据表「自定义图标」

- `apps/web/src/components/media/bitable-model.ts`：`BitableTable` 新增可选 `icon?: string`（≤16 字）；`parseBitable` / `serializeBitable` 往返保留（旧文件缺省无 icon，不影响格式）；新增 `setBitableTableIcon(doc, tableId, icon)`（空串即清除）
- `apps/web/src/components/media/bitable-grid.tsx`：数据表栏新增图标按钮（`data-testid="bitable-table-icon"`，未设时显示 `▦`）；点开选择器（`data-testid="bitable-table-icon-picker"`）10 个预设图标 + 「清除图标」；表格下拉选项名称前带图标
- 五语 i18n 的 `docs.projectFiles` 新增 2 键：`bitableChangeIcon`、`bitableClearIcon`
- 测试：新增 `apps/web/src/components/media/__tests__/bitable-table-icon.test.ts`（设置/清除图标 + 序列化往返），1/1 通过
- 检查：prettier 通过；eslint 本轮新代码 0 error（`bitable-grid.tsx:654` 的 `!=` 为存量行，非本轮改动）

### 第八轮落地（2026-12-29 续）：多维表格「高级权限」第一刀（字段只读）

- `apps/web/src/components/media/bitable-model.ts`：新增 `BitablePermissions { enabled, readOnlyFieldIds }`，`BitableDoc.permissions?` 可往返序列化（旧文件缺省无权限块）；新增 `setBitableAdvancedPermissionEnabled` / `setBitableFieldReadOnly` / `isBitableFieldReadOnly`；`updateBitableCell` 对只读字段直接拒绝写入（模型层兜底）
- `apps/web/src/components/media/bitable-grid.tsx`：视图工具栏新增「高级权限」按钮（`data-testid="bitable-toggle-permissions"`）与面板（`bitable-permission-panel`：启用开关 `bitable-permission-enabled` + 字段只读勾选 `bitable-permission-readonly-{fieldId}`，未启用时勾选框置灰）；`cellInput` 的 `isEditable` 对只读字段强制只读；批量编辑可选字段 `batchWritableFields` 过滤只读字段
- 五语 i18n 的 `docs.projectFiles` 新增 4 键：`bitableAdvancedPermission`、`bitableAdvancedPermissionEnable`、`bitableAdvancedPermissionHint`、`bitableFieldReadOnly`
- 测试：新增 `__tests__/bitable-advanced-permission.test.ts`（未启用不生效 → 启用后拒绝写入 → 序列化往返 → 关闭后可写），1/1 通过
- 检查：eslint 本轮新代码 0 error（`bitable-grid.tsx:659` 的 `!=` 为 HEAD 存量行）；未对两文件整篇 prettier

### 第九轮落地（2026-12-29 续）：高级权限第二刀（禁止导出 CSV）

- `apps/web/src/components/media/bitable-model.ts`：`BitablePermissions.blockExport?: boolean`（往返序列化保留）；新增 `setBitableBlockExport(doc, blocked)`、`isBitableExportBlocked(doc)`（未启用总开关时恒为 false）
- `apps/web/src/components/media/bitable-grid.tsx`：高级权限面板新增「禁止导出 CSV」勾选（`data-testid="bitable-permission-block-export"`，未启用时置灰）；底部导出按钮 `bitable-export-csv` 在禁止导出时禁用，`exportCsv` 内部再兜底判一次
- 五语 i18n 的 `docs.projectFiles` 新增 1 键：`bitablePermissionBlockExport`
- 测试：`__tests__/bitable-advanced-permission.test.ts` 新增第 2 例（禁止导出未启用不生效 → 启用后生效 → 序列化往返 → 清除），2/2 通过
- 检查：eslint 本轮新代码 0 error（`bitable-grid.tsx:661` 的 `!=` 是 HEAD 存量行）

### 第十轮落地（2026-12-29 续）：高级权限第三刀（禁止复制记录）

- `apps/web/src/components/media/bitable-model.ts`：`BitablePermissions.blockRecordCopy?: boolean`（往返序列化保留）；新增 `setBitableBlockRecordCopy(doc, blocked)`、`isBitableRecordCopyBlocked(doc)`（未启用总开关时恒为 false）
- `apps/web/src/components/media/bitable-grid.tsx`：高级权限面板新增「禁止复制记录」勾选（`data-testid="bitable-permission-block-record-copy"`，未启用时置灰）；行内复制记录按钮 `bitable-duplicate-record-{n}` 与批量「复制记录」按钮 `bitable-duplicate-selected` 禁止时禁用，`duplicateSelectedRecords` / 行内 onClick 再兜底一次
- 五语 i18n 的 `docs.projectFiles` 新增 1 键：`bitablePermissionBlockRecordCopy`
- 测试：`__tests__/bitable-advanced-permission.test.ts` 新增第 3 例（未启用不生效 → 启用生效 → 序列化往返 → 清除），3/3 通过
- 检查：eslint 本轮新代码 0 error（`bitable-grid.tsx:664` 的 `!=` 是 HEAD 存量行）

### 第十一轮落地（2026-12-29 续）：高级权限第四刀（禁止删除记录）

- `apps/web/src/components/media/bitable-model.ts`：`BitablePermissions.blockRecordDelete?: boolean`（往返序列化保留）；新增 `setBitableBlockRecordDelete(doc, blocked)`、`isBitableRecordDeleteBlocked(doc)`（未启用总开关时恒为 false）
- `apps/web/src/components/media/bitable-grid.tsx`：高级权限面板新增「禁止删除记录」勾选（`data-testid="bitable-permission-block-record-delete"`，未启用时置灰）；行内删除按钮（新增 `data-testid="bitable-delete-record-{n}"`）与批量「删除记录」按钮 `bitable-delete-selected` 禁止时禁用，`deleteSelectedRecords` / 行内 onClick 再兜底一次
- 五语 i18n 的 `docs.projectFiles` 新增 1 键：`bitablePermissionBlockRecordDelete`
- 测试：`__tests__/bitable-advanced-permission.test.ts` 新增第 4 例（未启用不生效 → 启用生效 → 序列化往返 → 清除），4/4 通过
- 检查：eslint 本轮新代码 0 error（`bitable-grid.tsx:667` 的 `!=` 是 HEAD 存量行）

### 第十二轮落地（2026-12-29 续）：高级权限第五刀（禁止新增记录）

- `apps/web/src/components/media/bitable-model.ts`：`BitablePermissions.blockAddRecord?: boolean`（往返序列化保留）；新增 `setBitableBlockAddRecord(doc, blocked)`、`isBitableAddRecordBlocked(doc)`（未启用总开关时恒为 false）
- `apps/web/src/components/media/bitable-grid.tsx`：高级权限面板新增「禁止新增记录」勾选（`data-testid="bitable-permission-block-add-record"`，未启用时置灰）；「新增记录」按钮 `bitable-add-record` 与「导入 CSV」按钮 `bitable-import-csv` 禁止时禁用，按钮处理器与 `importCsvFile` 再兜底一次
- 五语 i18n 的 `docs.projectFiles` 新增 1 键：`bitablePermissionBlockAddRecord`
- 测试：`__tests__/bitable-advanced-permission.test.ts` 新增第 5 例（未启用不生效 → 启用生效 → 序列化往返 → 清除），5/5 通过
- 检查：eslint 本轮新代码 0 error（`bitable-grid.tsx:669` 的 `!=` 是 HEAD 存量行）

### 第十三轮落地（2026-12-29 续）：分享「自定义密码」

- 数据库：`packages/database/src/schema/files-extra.ts` 的 `fileShares` 新增 `passwordHash`（`password_hash varchar(128)`，可空）；新增迁移 `packages/database/drizzle/20261229060000_file_share_password.sql`（`ALTER TABLE ... ADD COLUMN IF NOT EXISTS`，可重复执行）并在 `meta/_journal.json` 追加 idx 587 条目
- `apps/api/src/lib/share-password.ts`（新增）：`hashSharePassword`（随机盐 8 字节 + sha256，格式 `salt:hex`）、`verifySharePassword`（常数时间比较；未设密码直接放行）；测试 `apps/api/src/utils/__tests__/share-password.test.ts` 1/1 通过
- `apps/api/src/db/file-queries.ts`：`createShare` 接收可选 `passwordHash` 落库
- `apps/api/src/routes/files.ts`：创建分享 schema 新增 `password`（4~64 位可选）→ 存哈希；`GET /files/shared/:token` 返回 `hasPassword`；`GET /files/shared/:token/download` 对设密分享校验 `?pwd=`（或 `x-share-password` 头），缺失/错误回 401（「该分享需要访问密码」/「分享密码错误」）；`GET /files/:id/shares` 与创建响应都带 `hasPassword`（不回传哈希）
- `apps/web/src/components/media/file-share-panel.tsx`：新增密码输入框（`data-testid="file-share-password"`，可选，留空=无密码）；创建成功后清空；列表行显示「需密码」
- 五语 i18n 的 `docs.projectFiles` 新增 3 键：`sharePasswordLabel`、`sharePasswordPlaceholder`、`shareHasPassword`
- 检查：API/Web eslint 0 error；API 单测 1/1；database tsc 仅 4 行既有无关 unused 告警；迁移以 `IF NOT EXISTS` 幂等写法落地（上线时随常规迁移执行）

### 第十四轮落地（2026-12-29 续）：对外分享落地页

- `apps/api/src/lib/share-page.ts`（新增）：`renderShareLandingPage` 服务端直出 HTML 落地页（不依赖登录）——文件名（HTML 转义）/ 大小 / 有效期 / 下载按钮；设密分享先出密码表单（`GET ?pwd=`），错密码提示重试；失效分享显示「分享不存在或已过期」；带 `noindex,nofollow`
- `apps/api/src/routes/files.ts`：新增 `GET /files/shared/:token/page`（`auth:false`，`text/html; charset=utf-8`；校验 token/软删/密码，错误态返回 404/410/400 或 401 页面）
- `apps/web/src/components/media/file-share-panel.tsx`：分享链接改为落地页地址 `/api/files/shared/{token}/page`（点开先看到文件信息，设密分享可直接输密码）
- 测试：`apps/api/src/utils/__tests__/share-page.test.ts` 3 例（转义与下载链接、设密表单与错密码/正确密码、失效提示）全部通过，连同 share-password 共 4/4
- 检查：API / Web eslint 0 error；未新增 Web 路由页面（不改动 RN 屏映射台账）

### 第十五轮落地（2026-12-29 续）：多维表格单记录分享第一刀（复制记录内容）

- `apps/web/src/components/media/bitable-model.ts`：新增 `formatBitableRecordText(table, record, doc)`（按字段顺序 `字段名: 值`，跳过空值，复用 `bitableResolvedText`）
- `apps/web/src/components/media/bitable-grid.tsx`：行操作列新增「复制记录内容」按钮（`data-testid="bitable-share-record-{n}"`，图标 Share2）；点击复制到剪贴板，页脚摘要区短暂显示「已复制记录内容」（`bitable-record-copy-hint`）；受高级权限「禁止复制记录」约束（禁用 + 处理器兜底）
- 五语 i18n 的 `docs.projectFiles` 新增 2 键：`bitableCopyRecordText`、`bitableRecordCopied`
- 测试：新增 `__tests__/bitable-record-text.test.ts`（非空字段按 `字段名: 值` 逐行输出），1/1 通过
- 检查：eslint 本轮新代码 0 error（`bitable-grid.tsx:685` 的 `!=` 是 HEAD 存量行）

### 第十六轮落地（2026-12-29 续）：记录级公开链接（API 落地页 `?record=`）

- `apps/api/src/lib/share-page.ts`：`ShareLandingInput.recordLines?: Array<{ name; value }>`，落地页渲染字段行 `<dl class="rec">`（HTML 转义、限高滚动）
- `apps/api/src/routes/files.ts`：`GET /files/shared/:token/page?record=<id>` 对 `.ibase` 文件读取磁盘 JSON，按记录 id 找到该记录并按字段输出「字段名/值」（空值跳过；布尔显示是/否；数组逗号拼接）；找不到记录时退回普通文件落地页
- 测试：`apps/api/src/utils/__tests__/share-page.test.ts` 新增第 4 例（字段行转义 + 保留下载入口），4/4 通过
- 检查：eslint 0 error
- 未做：Web 端「复制记录链接」按钮（需把 fileId 传进网格并调 `/api/files/:id/share` 拿 token）

### 第十七轮落地（2026-12-29 续）：记录级公开链接 UI 入口

- `apps/web/src/components/media/bitable-grid.tsx`：`BitableGridProps` 新增可选 `fileId`；行操作列新增「复制记录链接」按钮（`data-testid="bitable-record-link-{n}"`，Link2 图标，仅提供 fileId 时显示）；点击调 `POST /api/files/:id/share` 拿 shareToken → 拼 `${origin}/api/files/shared/{token}/page?record={recordId}` 写剪贴板 → 页脚提示「已复制记录链接」；失败静默
- `apps/web/src/components/media/bitable-edit-panel.tsx`：`<BitableGrid ... fileId={collabFileId} />`
- 五语 i18n 的 `docs.projectFiles` 新增 2 键：`bitableCopyRecordLink`、`bitableRecordLinkCopied`
- 检查：eslint 本轮新代码 0 error（`bitable-grid.tsx:707` 的 `!=` 与 `bitable-edit-panel.tsx:158` 的 static-element 均为 HEAD 存量行）

### 第十八轮落地（2026-12-29 续）：高级权限第六刀（禁止分享链接）

- `apps/web/src/components/media/bitable-model.ts`：`BitablePermissions.blockShare?: boolean`（往返序列化保留）；新增 `setBitableBlockShare(doc, blocked)`、`isBitableShareBlocked(doc)`
- `apps/web/src/components/media/bitable-grid.tsx`：高级权限面板新增「禁止分享链接」勾选（`data-testid="bitable-permission-block-share"`）；「复制记录链接」按钮禁止时禁用 + `copyRecordLink` 兜底
- 五语 i18n 的 `docs.projectFiles` 新增 1 键：`bitablePermissionBlockShare`
- 测试：`__tests__/bitable-advanced-permission.test.ts` 新增第 6 例，6/6 通过
- 检查：eslint 本轮新代码 0 error（`bitable-grid.tsx:710` 的 `!=` 是 HEAD 存量行）

### 第十九轮落地（2026-12-29 续）：知识库 Wiki 第一刀（后端：表 + API + 页面树）

- `packages/database/src/schema/wiki.ts`（新增）：`wiki_spaces`（name/description/ownerId/visibility/软删）+ `wiki_pages`（spaceId/parentId/title/content/sortOrder/createdBy/updatedBy/软删），含 `WIKI_VISIBILITIES`；`schema/index.ts` 导出
- 迁移：`packages/database/drizzle/20261229100000_wiki_tables.sql`（`CREATE TABLE IF NOT EXISTS` + 三个索引）+ `meta/_journal.json` 追加 idx 588 条目
- `apps/api/src/services/wiki-service.ts`（新增）：`buildWikiTree`（按 parentId 组树、同级按 sortOrder 再标题排序、孤儿/成环降级根）、`collectWikiDescendantIds`（级联软删用）
- `apps/api/src/routes/wiki.ts`（新增，注册为 `/api/wiki`）：`GET/POST/DELETE /spaces`、`GET/POST /spaces/:spaceId/pages`、`GET/PUT/DELETE /pages/:pageId` 共 8 条，全部登录态；读=创建者或 public 空间，写=仅创建者；删除页面级联软删子孙
- 测试：`apps/api/src/services/__tests__/wiki-service.test.ts` 2 例（组树含孤儿与成环、后代收集）通过
- 检查：eslint 0 error；API tsc 无 wiki 相关错误
- 未做（下一步）：Web/RN 页面（已于第二十一轮补齐）、页面移动/排序 UI、主页模板

### 第二十轮落地（2026-12-29 续）：知识库 Wiki 第二刀（空间更新 + 移动排序 + 回收站）

- `apps/api/src/services/wiki-service.ts`：新增 `isWikiDescendant(pages, ancestorId, nodeId)`（带成环保护）
- `apps/api/src/routes/wiki.ts` 新增 4 条路由：
  - `PATCH /spaces/:spaceId`：改名称/描述/可见性（仅创建者）
  - `POST /pages/:pageId/move`：`{ parentId?, sortOrder? }` 移动页面并把目标同级按顺序重排，拒绝挂到自己/自己的子孙下面
  - `GET /spaces/:spaceId/trash`：回收站（软删页面列表）
  - `POST /pages/:pageId/restore`：恢复页面（父页面不在时挂回根）
- 测试：`wiki-service.test.ts` 新增第 3 例（isWikiDescendant 子树与防环），3/3 通过
- 检查：eslint 0 error
- 未做：Web/RN 页面、主页模板

### 第二十一轮落地（2026-12-29 续）：知识库 Wiki 第三刀（Web + RN 同批页面）

- `packages/api-client/src/endpoints/wiki.ts`（新增，根入口 re-export）：12 个 wiki 端点客户端函数（空间列表/新建/更新/删除、页面列表+树/新建/详情/更新/删除、移动、回收站、恢复），Web 与 RN 共用
- Web：`apps/web/app/(main)/wiki/page.tsx`（新增）——知识库列表 + 页面树 + 标题/正文编辑保存 + 删除 + 回收站恢复，取数走 `@ihui/api-client`
- RN：`apps/mobile-rn/src/screens/WikiScreen.tsx`（新增原生屏）——同上能力；`RootNavigator.tsx` 注册 `Wiki`；`drawer-nav.ts` 挂「知识库」入口（`wiki.title`）；`linking.ts` 映射 `wiki`；`ui-routes.generated.ts` 重生成（440 条已登录屏，含 Wiki）；5 语种文案补 `wiki.title`
- 台账：`scripts/data/web-rn-screen-map.jsonl` 新增 `wiki` → `WikiScreen.tsx` aligned 行
- 检查：`check-web-rn-sync-contract --worktree` wiki 页无违约（仅存量并发页 admin/remote-power-audit 未登记）；web/mobile-rn eslint 0 error；api-client tsc 无错
- 未做：页面移动/排序 UI、主页模板、历史版本

### 第二十二轮落地（2026-12-29 续）：知识库 Wiki 第四刀（页面移动/排序 UI）

- Web `apps/web/app/(main)/wiki/page.tsx`：编辑器新增「移动到」父页面下拉（自动排除自身及其子孙，防成环）、「上移 / 下移」同级排序按钮；复用已有 `moveWikiPage` 端点与 `listWikiPages` 扁平列表
- RN `apps/mobile-rn/src/screens/WikiScreen.tsx`：页头新增「上移 / 下移」与「移到根目录」操作，同样复用 `moveWikiPage`
- 检查：两端 eslint 0 error
- 未做：主页模板、历史版本、页面级权限细化

### 第二十三轮落地（2026-12-29 续）：知识库 Wiki 第五刀（页面历史版本）

- 数据层：`packages/database/src/schema/wiki.ts` 新增 `wiki_page_versions`（pageId/spaceId/title/content/editedBy/createdAt）；迁移 `20261229120000_wiki_page_versions.sql` + journal idx 589
- 后端 `apps/api/src/routes/wiki.ts`：`PUT /pages/:id` 标题或正文变更前自动落快照；新增 `GET /pages/:id/versions`（最近 50 条）、`GET /pages/:id/versions/:versionId`（含正文）、`POST /pages/:id/versions/:versionId/restore`（仅创建者，回滚前先快照当前内容）
- 客户端 `packages/api-client/src/endpoints/wiki.ts`：新增 `listWikiPageVersions` / `getWikiPageVersion` / `restoreWikiPageVersion`
- 检查：Wiki 单测 3/3 通过；eslint 0 error；api-client tsc 无错；database 仅存量无关报错
- 未做：Web/RN 版本历史 UI（下一步）

### 第二十四轮落地（2026-12-29 续）：知识库 Wiki 第六刀（历史版本 UI）

- Web `apps/web/app/(main)/wiki/page.tsx`：编辑器加「历史版本」开关，列出最近版本（时间·标题）、点击预览正文、一键回滚（确认后调 restoreWikiPageVersion 并刷新树）
- RN `apps/mobile-rn/src/screens/WikiScreen.tsx`：页卡内加「历史版本」列表，点击标题预览正文，「回滚」二次确认后恢复并刷新
- 复用第二十三刀的 listWikiPageVersions / getWikiPageVersion / restoreWikiPageVersion
- 检查：两端 eslint 0 error
- 未做：Wiki 主页模板、页面级权限细化

### 第二十五轮落地（2026-12-29 续）：知识库 Wiki 第七刀（主页模板）

- 服务层 `wiki-service.ts`：新增 `WIKI_HOME_TEMPLATE_KEYS` / `WIKI_HOME_TEMPLATES`（team 团队协作：团队主页+团队公告/会议纪要/成员手册；project 项目文档：项目主页+需求文档/设计文档/发布记录），测试补第 4 例（4/4 通过）
- 后端 `POST /spaces` 接受 `template`：非 blank 时按模板递归创建主页与子页
- 客户端 `CreateWikiSpaceInput` 加 `template` 与 `WikiHomeTemplateKey`
- Web：新建知识库区加「知识库模板」下拉（空白/团队协作/项目文档）；RN：新建区加三个模板选项，创建时带上模板
- 检查：Wiki 单测 4/4、三端 eslint 0 error、api-client tsc 无错
- 未做：页面级权限细化（下一步）

### 第二十六轮落地（2026-12-29 续）：知识库 Wiki 第八刀（页面级权限）

- 数据层：`wiki_pages` 新增 `visibility` 列（inherit/private/public，默认 inherit）；迁移 `20261229140000_wiki_page_visibility.sql` + journal idx 590
- 服务层：`wiki-service.ts` 新增 `WIKI_PAGE_VISIBILITIES` 与 `canReadWikiPage(page, space, userId)`（创建者始终可读；private 拒非创建者；public 放行；inherit 随空间可见性），测试补第 5 例（5/5 通过）
- 路由：`GET /pages/:id` 改用 `canReadWikiPage`；`PUT /pages/:id` 接受 `visibility`
- 客户端：`WikiPageDTO.visibility` / `UpdateWikiPageInput.visibility`
- UI：Web 编辑器加「页面权限」下拉；RN 页卡加三个权限选项；保存时带上
- 检查：Wiki 单测 5/5、三端 eslint 0 error、api-client tsc 无错

### 第二十七轮落地（2026-12-29 续）：多维表格高级权限第七刀（行级保护）

- 模型 `bitable-model.ts`：`BitablePermissions` 新增 `lockedRecordIds`；`sanitizeBitablePermissions` 清洗并序列化往返；新增 `setBitableRecordLocked` / `isBitableRecordLocked`（未启用总开关不生效）；`updateBitableCell` / `removeBitableRecord` / `removeBitableRecords` 模型层兜底拒绝锁定记录
- 网格 `bitable-grid.tsx`：单元格编辑判定与 setValue 拒绝锁定记录；批量编辑/批量删除过滤锁定记录；行内删除按钮禁用；权限面板新增「锁定记录（不可编辑/删除）」勾选列表（前 50 条）
- 测试：`bitable-advanced-permission.test.ts` 加第 7 例（行级保护），7/7 通过
- 检查：改动行 eslint 0 error（文件内 `event.button != null` 为存量无关报错）

### 第二十八轮落地（2026-12-29 续）：多维表格「订阅记录」第一刀

- 模型 `bitable-model.ts`：新增 `BitableRecordSubscription` / `BitableSubscriptionNotice` 与 `BitableDoc.subscriptions` / `subscriptionNotices`；新增 `isBitableRecordSubscribed`、`subscribeBitableRecord`、`unsubscribeBitableRecord`、`clearBitableSubscriptionNotices`；`updateBitableCell` 在已订阅记录字段变更时写入订阅提醒（最多 50 条）；序列化/解析往返保留
- 网格 `bitable-grid.tsx`：高级权限面板新增「订阅记录（变更时提醒）」勾选列表（前 50 条）与「最近提醒 N 条 / 清空提醒」
- 测试：新增 `bitable-subscription.test.ts` 1 例，与高级权限测试合计 8/8 通过
- 检查：模型/测试 eslint 0 error，网格仅存量 `event.button != null` 报错

### 第三十轮落地（2026-12-29 续）：多维表格「机器人 / 插件」第一刀（机器人通知动作，模型层）

- 模型 `bitable-model.ts`：`BitableAutomationAction` 新增 `kind?: "field" | "bot"` 与 `message?`；`sanitizeAutomationAction` 支持 bot 动作（通知文案必填）；`applyBitableAutomations` 对 bot 动作不改写字段、把文案写入执行日志 `botMessage`；`sanitizeBitableAutomationLogs` 接受 botMessage-only 日志并序列化往返
- 测试：新增 `bitable-bot-action.test.ts` 1 例；相关三套测试 9/9 通过，既有自动化/模型回归 55/55 通过
- 检查：模型与新测试 eslint 0 error
- 未做：自动化面板里添加/编辑机器人通知动作的 UI（下一刀）

### 第三十一轮落地（2026-12-29 续）：机器人 / 插件第二刀（自动化面板机器人通知 UI）

- 网格 `bitable-grid.tsx` 自动化面板：每条规则新增「添加机器人通知」按钮（追加 `kind: "bot"` 动作），动作行渲染为「机器人通知 + 文案输入框」并可移除；`updateAction` 类型放宽支持 `kind`/`message`
- 检查：grid eslint 仅存量 `event.button != null` 报错；自动化回归 + 机器人动作测试 20/20 通过
- 未做：机器人插件市场 / MiniApp 类插件体系（属独立模块）

### 第三十二轮落地（2026-12-29 续）：思维笔记第一刀（`.imind` 模型层）

- 新增 `apps/web/src/components/media/mindnote-model.ts`：`MindNoteDoc` / `MindNoteNode` 树形大纲模型（JSON version=1），上限 2000 节点/深度 32/文案 500 字；`createMindNoteDoc`、`serializeMindNote`、`parseMindNote`、`addMindNoteChild`、`updateMindNoteText`、`removeMindNoteNode`、`toggleMindNoteCollapsed`、`indentMindNoteNode`、`outdentMindNoteNode`、`flattenMindNoteOutline`
- 测试：新增 `mindnote-model.test.ts`（创建/编辑/缩进反缩进/折叠/删除/序列化往返），1/1 通过；ESLint 0 error
- 未做：`.imind` 文件类型注册（新建对话框/预览分发/图标）与 Web/RN 大纲编辑器 UI（下一刀）

### 第三十三轮落地（2026-12-29 续）：思维笔记第二刀（`.imind` 类型注册与只读预览）

- `file-preview-kind.ts`：PreviewKind 新增 `mindnote`，新增 `MINDNOTE_EXTS = {imind}`，`previewKindOf` 识别 `.imind`
- 新增 `mindnote-preview.tsx`：拉取 `.imind` JSON → `parseMindNote` → `flattenMindNoteOutline` 按层级缩进只读渲染（加载/错误态）
- `universal-file-preview.tsx`：新增 `mindnote` 分支接 `MindNotePreview`
- `create-office-file-dialog.tsx`：新建类型加「思维笔记」选项（ListTree 图标），创建时用 `createMindNoteDoc` + `serializeMindNote` 生成 `.imind` 字节上传（与 `.ibase` 同路径）
- 检查：4 个改动文件 ESLint 0 error（对话框内 autoFocus 为存量报错）；对话框 5 例 + 思维笔记模型 1 例共 6/6 通过
- 未做：大纲编辑器写回 UI、RN 端思维笔记屏

### 第三十四轮落地（2026-12-29 续）：思维笔记第三刀（Web 大纲编辑器）

- 新增 `mindnote-edit-panel.tsx`：加载 `.imind` → `parseMindNote`，大纲行内改文案、+ 加子项、缩进/反缩进、折叠/展开、删除非根节点、未保存提示，保存时 `serializeMindNote` 交 `onSaved(blob, name)` 走统一办公版本链
- `file-viewer-dialog.tsx`：`editableExt === "imind"` 纳入可编辑，编辑按钮文案「编辑思维笔记」，编辑面板分支接 `MindNoteEditPanel`（动态加载 ssr:false）
- 检查：两个改动文件 ESLint 0 error
- 未做：RN 端思维笔记屏（下一刀）

### 第三十五轮落地（2026-12-29 续）：高级权限成员角色第一刀（文件协作成员 API）

- 新增 `apps/api/src/routes/file-members.ts`（挂 `/api`）：`GET /files/:id/members`（成员列表，关联用户名/昵称，角色 viewer/editor）、`POST /files/:id/members`（按用户名添加成员，已存在则更新角色；禁止加自己）、`DELETE /files/:id/members/:memberId`（仅分享创建者移除）
- 复用 `fileSharing` 既有 `file_shares.shared_with + permissions`，成员角色映射：viewer→view、editor→edit；链接型匿名分享不受影响
- `apps/api/src/routes/index.ts` 注册 `fileMemberRoutes`
- 检查：eslint 0 error
- 未做：Web/RN 成员管理 UI、成员身份在访问鉴权中的放行（下一刀）

### 第三十六轮落地（2026-12-29 续）：成员角色第二刀（协作成员 UI + 访问放行）

- `apps/api/src/db/file-queries.ts`：`canAccessFile` 增加协作成员放行——`file_shares.shared_with = userId` 的成员可访问该文件
- `apps/web/src/components/media/file-share-panel.tsx`：分享管理面板底部新增「协作成员」区（用户名输入 + 只读/可编辑角色选择 + 添加成员 + 成员列表 + 移除），调用 `/api/files/:id/members`
- 检查：两文件 ESLint 0 error

### 第三十七轮落地（2026-12-29 续）：成员角色第三刀（可编辑角色写权限校验）

- `apps/api/src/db/file-queries.ts`：新增 `canEditFile(userId, file)`——上传者/项目所有者/项目成员，或协作成员中 `permissions="edit"`；只读成员（view）不放行
- `apps/api/src/routes/workspace.ts`：`POST /files/:id/versions` 改用 `canEditFile`（403「无权编辑该文件」）
- `apps/api/src/routes/file-version.ts`：新增 `checkFileEditAccess`，`/file-versions/create`、回滚、删除版本三处写操作改用编辑权限校验，读端点保持只读成员可访问
- 检查：三文件 ESLint 0 error

### 第三十八轮落地（2026-12-29 续）：画板第一刀（`.iboard` 模型层）

- 新增 `apps/web/src/components/media/board-model.ts`：`BoardDoc` / `BoardElement`（note/text/rect）画板模型（JSON version=1），上限 500 元素/文案 500 字；`createBoardDoc`、`createBoardElement`、`serializeBoard`、`parseBoard`、`findBoardElement`、`addBoardElement`、`updateBoardElement`、`removeBoardElement`、`bringBoardElementToFront`
- 测试：新增 `board-model.test.ts`（创建/添加/更新/置顶/删除/序列化往返），1/1 通过；ESLint 0 error
- 未做：`.iboard` 类型注册与画板编辑器 UI（下一刀）

### 第三十九轮落地（2026-12-29 续）：画板第二刀（`.iboard` 类型注册与只读预览）

- `file-preview-kind.ts`：PreviewKind 新增 `board`，新增 `BOARD_EXTS = {iboard}`，`previewKindOf` 识别 `.iboard`
- 新增 `board-preview.tsx`：拉取 `.iboard` → `parseBoard`，按元素坐标/尺寸绝对定位渲染 note/text/rect（含加载/错误态、空画板提示）
- `universal-file-preview.tsx`：新增 `board` 分支接 `BoardPreview`
- `create-office-file-dialog.tsx`：新建类型新增「画板」选项，创建时用 `createBoardDoc` + `serializeBoard` 生成 `.iboard` 上传
- 检查：改动文件 ESLint 0 error（对话框 autoFocus 为存量报错）；对话框 5 例 + 画板模型 1 例共 6/6 通过
- 未做：画板编辑器 UI（下一刀）

### 第四十轮落地（2026-12-29 续）：画板第三刀（Web 画板编辑器）

- 新增 `board-edit-panel.tsx`：加载 `.iboard` → `parseBoard`，工具栏「添加便签 / 添加文本 / 添加矩形」，左侧元素列表、右侧属性面板（改文案、X/Y/宽/高、置顶、删除），未保存提示，保存 `serializeBoard` 交 `onSaved(blob, name)` 走统一办公版本链
- `file-viewer-dialog.tsx`：`editableExt === "iboard"` 纳入可编辑，编辑按钮文案「编辑画板」，编辑面板分支接 `BoardEditPanel`（动态加载 ssr:false）
- 检查：两改动文件 ESLint 0 error

### 第四十一轮落地（2026-12-29 续）：画板第四刀（画布拖拽缩放 + 颜色）

- `board-edit-panel.tsx`：新增交互画布（`data-testid="board-canvas"`），元素按坐标绝对定位渲染；按住元素直接拖拽移动（pointer 事件 + pointer capture），选中元素右下角手柄拖拽缩放宽高；属性面板新增颜色选择器（写 `element.color`）
- 检查：ESLint 0 error

### 第四十二轮落地（2026-12-29 续）：画板第五刀（元素连线）

- `board-model.ts`：新增 `BoardConnector`（from/to/label）与 `BoardDoc.connectors`（上限 200，去重、拒绝自连/不存在元素）；新增 `addBoardConnector`、`removeBoardConnector`、`boardConnectorEndpoints`（取两端元素中心点）；`removeBoardElement` 级联清理相关连线；序列化/解析往返保留
- 测试 `board-model.test.ts`：新增第二例（连线添加去重/端点坐标/删除元素级联清理/往返），2/2 通过
- `board-preview.tsx` 与 `board-edit-panel.tsx`：画布叠加 SVG 连线（含标签）；编辑器属性面板新增「连线到…」下拉 + 添加连线、连线列表与删除
- 检查：相关文件 ESLint 0 error

### 第四十三轮落地（2026-12-29 续）：画板第六刀（置底 + 连线标签）

- `board-model.ts`：新增 `sendBoardElementToBack`（数组首项最先绘制）与 `updateBoardConnectorLabel`（空串/空白清除标签，上限 60 字）
- `board-edit-panel.tsx`：属性面板新增「置底」按钮；连线列表每行新增「标签」输入框实时写入
- 测试：`board-model.test.ts` 补充置底与连线标签断言，2/2 通过
- 检查：ESLint 0 error

### 第四十四轮落地（2026-12-29 续）：画板第七刀（复制元素）

- `board-model.ts`：新增 `duplicateBoardElement`（新 id、右下偏移 20、追加到末尾；上限或元素不存在返回原文档）
- `board-edit-panel.tsx`：属性面板新增「复制元素」按钮
- 测试：`board-model.test.ts` 补充复制断言，2/2 通过；ESLint 0 error

### 第四十五轮落地（2026-12-29 续）：差距矩阵收口

- 更新差距表第 4 / 7 / 8 / 9 行状态与明细（行级保护、订阅记录、机器人通知动作、思维笔记与画板全套）
- 剩余唯一未做：第 10 行「移动端（RN）办公编辑覆盖」——当时 RN 端无文件预览/Office 承载底座，属独立议题（**后续已补**：第四十九～五十二轮建立 RN 办公查看器底座，2026-12-30 收口补齐 `.docx/.xlsx/.pptx` 编辑，见 `docs/audits/2026-12-30-rn-office-editor-closeout.md`；第 10 行状态已同步更新）

### 第四十六轮落地（2026-12-29 续）：成员角色第四刀（manager 角色 + 成员管理权限收紧）

- `file-members.ts`：成员角色新增 `manager`（映射 `permissions="manage"`）；新增 `canManageMembers`（管理员 / 文件上传者 / manager 成员）用于添加与移除成员；移除成员新增「不能移除自己」校验
- `file-queries.ts`：`canEditFile` 将 `manage` 视同可编辑（`inArray(permissions, ["edit","manage"])`）
- `file-share-panel.tsx`：角色下拉新增「可管理成员」，成员列表角色标签同步显示
- 检查：三文件 ESLint 0 error

### 第四十七轮落地（2026-12-29 续）：文档中心文件筛选接入新类型

- `project-files-filter.ts`：`ProjectFileKind` 新增 `mindnote` / `board`，`KIND_EXTENSIONS` 补 `imind` / `iboard`
- `project-files-section.tsx`：`KIND_LABEL_KEYS` 补 `filterKindMindnote` / `filterKindBoard`
- 检查：筛选单测 3/3 通过；两文件 ESLint 0 error

### 第四十八轮落地（2026-12-29 续）：`.imind` / `.iboard` 接入上传校验 / MIME / 能力表

- `apps/api/src/utils/file-type-validator.ts`：文本型 JSON 校验分支补 `imind` / `iboard`（与 `ibase` 同档）
- `packages/shared/src/utils/file-mime.ts`：上传别名表与 canonical MIME 表补 `imind` / `iboard`（application/json）
- `packages/shared/src/utils/document-capabilities.ts`：可提取正文/分析扩展名补 `imind` / `iboard`
- 检查：api `office-file-name` 测试 5/5 通过；shared `file-mime` 测试 3/4（失败项 `psd` 为存量无关）；ESLint 0 error

### 第四十九轮落地（2026-12-29 续）：RN 文件查看器基础设施第一步（模型上移共享层）

- 新建立项：RN 端无文件预览底座，按「RN 文件查看器基础设施」推进
- `packages/shared/src/utils/mindnote-model.ts`、`board-model.ts`：思维笔记与画板模型迁入共享层作为唯一实现；`apps/web/src/components/media/{mindnote-model,board-model}.ts` 改为薄 re-export（保留原导入路径，不写第二份）
- 检查：web 对话框测试 5/5 通过（经 re-export 解析两模型）；相关文件 ESLint 0 error
- 下一步：RN `OfficeFilePreviewScreen`（拉取文件字节 → 判型 → 只读渲染 `.imind`/`.iboard`）+ 路由登记 + 工作区文件列表入口

### 第五十轮落地（2026-12-29 续）：RN 文件查看器第二步（OfficeFilePreviewScreen）

- 新增 `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：路由参数 `{ fileId, name }`，用 `getBaseUrl()` + `getToken()` 拉 `GET /api/workspace/files/:id` → 按扩展名判型 → 复用 `@ihui/shared/utils/{mindnote-model,board-model}` 只读渲染 `.imind` 大纲与 `.iboard` 画板（元素绝对定位、连线旋转绘制），含加载/错误重试态
- `RootNavigator.tsx`：import、RootStackParamList 新增 `OfficeFilePreview: { fileId: string; name: string }`（同时补回丢失的 `Wiki: undefined` 参数声明）、注册 Screen；`gen-ui-routes --write --only=rn` 重生成白名单（含 OfficeFilePreview）
- 检查：ESLint 0 error
- 下一步：工作区项目屏文件列表为 `.imind`/`.iboard` 文件加「预览」入口跳转该屏

### 第五十一轮落地（2026-12-29 续）：RN 文件查看器第三步（文件列表预览入口）

- `packages/types/src/ai-workspace.ts`：`AiWorkspaceProjectScreenProps` 新增可选 `onPreviewOfficeFile(file)`
- `packages/app/src/features/ai-workspace/AiWorkspaceProjectScreen.tsx`：文件行在 `.imind` / `.iboard` 且宿主接了回调时渲染「预览」按钮
- `apps/mobile-rn/src/screens/AiWorkspaceProjectScreen.tsx`：传入 `onPreviewOfficeFile` → `navigate("OfficeFilePreview", { fileId, name })`
- 检查：两文件 ESLint 0 error
- RN 端闭环形成：工作区项目文件列表 → 预览 → 只读大纲/画板屏

### 第五十二轮落地（2026-12-29 续）：RN 文件查看器第四步（`.ibase` 只读预览）

- `packages/shared/src/utils/bitable-model.ts` + `csv-cell.ts` + `csv-preview.ts`：多维表格模型与依赖的 CSV 工具迁入共享层（唯一实现）；web 原路径（`components/media/bitable-model.ts`、`lib/csv-cell.ts`、`lib/csv-preview.ts`）改为薄 re-export
- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：新增 `.ibase` 分支 → `parseBitable` → 只读表格（第一张表，表头 + 前 100 行，横向滚动；多表提示仅预览第一张）
- 检查：web 对话框测试 5/5 通过（经 re-export 解析 bitable 模型）；RN/web 改动文件 ESLint 0 error

### 第五十三轮落地（2026-12-29 续）：RN 端 `.imind` 思维笔记编辑写回

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：`.imind` 分支从只读改可编辑——`TextInput` 改节点文本，折叠切换、`＋` 加子节点、`删` 移除节点；顶部「保存」→ `serializeMindNote` → 写临时文件 → multipart POST `/api/workspace/files/:id/versions`（`changeLog` 在 `file` 之前）→ 成功后清理临时文件并提示「已保存为新版本」
- 复用共享模型 `@ihui/shared/utils/mindnote-model` 全部不可变编辑函数，无第二套实现
- 检查：RN ESLint 0 error

### 第五十四轮落地（2026-12-29 续）：RN 端 `.iboard` 画板编辑写回

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：`.iboard` 分支从只读升级为可编辑——顶部「保存」；每个元素可改文本（`TextInput`）、换色（5 色循环）、复制、置顶、置底、删除；「＋ 添加便签」新增元素
- 保存统一收敛为 `saveSerialized(serialized, ext)`，`.imind` 与 `.iboard` 共用临时文件 + multipart `POST /api/workspace/files/:id/versions` 写回链路（复用 shared 不可变编辑函数，无第二套实现）
- 检查：RN ESLint 0 error

### 第五十五轮落地（2026-12-29 续）：RN `.ibase` 预览入口与多表切换

- `packages/app/src/features/ai-workspace/AiWorkspaceProjectScreen.tsx`：预览按钮条件由 `.imind/.iboard` 扩为 `.imind/.iboard/.ibase`，RN 工作区列表可直接点进 `.ibase` 预览
- `packages/types/src/ai-workspace.ts`：`onPreviewOfficeFile` 注释同步含 `.ibase`
- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：`.ibase` 多表时顶部表名标签切换（`tableIndex` + `activeTable`），移除「仅预览第一张表」限制
- 检查：两文件 ESLint 0 error

### 第五十六轮落地（2026-12-29 续）：RN `.ibase` 单元格编辑写回

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：`.ibase` 表格升级为可编辑——可编辑字段渲染 `TextInput` 直接改值（`updateBitableCell`），勾选字段点击切换 `✓/☐`，计算字段/系统字段保持只读展示；顶部「保存」→ `serializeBitable` → `saveSerialized(..., ".ibase")`
- 复用 shared `bitable-model` 的 `updateBitableCell` / `serializeBitable` / `isBitableComputedField` / `isBitableSystemField`，无第二套实现
- 检查：RN ESLint 0 error

### 第五十七轮落地（2026-12-29 续）：RN `.ibase` 增删记录与添加字段

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：`.ibase` 底部「＋ 添加记录」「＋ 添加字段」（新增文本字段，自动命名 `字段N`）；每行末尾「删」移除记录；改动复用 shared `addBitableRecord` / `removeBitableRecord` / `addBitableField`
- 顶部「保存」沿用 `saveSerialized` 写回新版本
- 检查：RN ESLint 0 error

### 第五十八轮落地（2026-12-29 续）：RN 工作区新建办公文件入口

- `packages/types/src/ai-workspace.ts`：`AiWorkspaceProjectScreenProps` 新增可选 `onCreateOfficeFile(kind)` 与 `OfficeCreateKind = "mindnote" | "board" | "ibase"`
- `packages/app/src/features/ai-workspace/AiWorkspaceProjectScreen.tsx`：上传键下方渲染「＋ 思维笔记」「＋ 画板」「＋ 多维表格」三个按钮（宿主接线才显示）
- `apps/mobile-rn/src/screens/AiWorkspaceProjectScreen.tsx`：新建回调复用 `createMindNoteDoc/createBoardDoc/createBitableDoc` 写临时模板 → 复用 `uploadAsset` 走既有项目文件上传链路并刷新列表；文件名 `未命名思维笔记/画板/多维表格 N`
- 检查：两文件 ESLint 0 error

### 第五十九轮落地（2026-12-29 续）：新建后直达编辑

- `apps/mobile-rn/src/screens/AiWorkspaceProjectScreen.tsx`：`onCreateOfficeFile` 拿到 `uploadAsset` 返回的 `fileId` 后调用 `navigate("OfficeFilePreview", { fileId, name })`，新建即进入对应格式的编辑屏；依赖数组补 `navigation`
- 检查：RN ESLint 0 error

### 第六十轮落地（2026-12-29 续）：RN `.imind` 节点缩进/反缩进

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：思维笔记每行在「＋」后新增「⇥」缩进与「⇤」反缩进，复用 shared `indentMindNoteNode` / `outdentMindNoteNode`；改动标脏、保存仍走 `saveSerialized`
- 检查：RN ESLint 0 error

### 第六十一轮落地（2026-12-29 续）：RN `.ibase` 字段重命名与删除

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：`.ibase` 表头每个可编辑字段改为 `TextInput` 直接重命名，旁边「×」删除字段；系统字段与计算字段保持只读展示
- 复用 shared `updateBitableField` / `removeBitableField`；保存沿用统一 `saveSerialized`
- 检查：RN ESLint 0 error

### 第六十二轮落地（2026-12-29 续）：RN `.iboard` 画板连线编辑

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：画板元素行新增「连线」→ 点另一元素「连到此处」创建连线（`addBoardConnector`）；新增「连线」区列出每条连线「起点→终点」、可改标签（`updateBoardConnectorLabel`）、可「删」（`removeBoardConnector`）
- 复用 shared `board-model` 全部连线函数；保存仍走统一 `saveSerialized`
- 检查：RN ESLint 0 error

### 第六十三轮落地（2026-12-29 续）：RN `.iboard` 元素位置/尺寸微调

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：每个画板元素新增移动「← → ↑ ↓」（每次 20px）与「宽− / 宽＋ / 高− / 高＋」（每次 20，最小 8），全部经 shared `updateBoardElement` 更新坐标/尺寸
- 保存沿用统一 `saveSerialized`；检查：RN ESLint 0 error

### 第六十四轮落地（2026-12-29 续）：RN `.ibase` 多选字段编辑

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：`multi_select` 字段单元格由只读升级为 `TextInput`，输入以「、」或逗号分隔的选项，自动拆成 `string[]` 经 shared `updateBitableCell` 写回
- 检查：RN ESLint 0 error

### 第六十五轮落地（2026-12-29 续）：RN `.ibase` 视图切换

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：`.ibase` 在当前表下显示视图标签（`activeTable.views`），点选切换 `viewIndex`；记录列表改用 shared `queryBitableRecords(table, view, "", doc)` 生成，自动应用该视图的筛选与排序；切换数据表时视图回到第一张
- 检查：RN ESLint 0 error

### 第六十六轮落地（2026-12-29 续）：RN 预览屏协作成员面板

- 新增 `apps/mobile-rn/src/components/OfficeFileMembersPanel.tsx`：复用既有 `/api/files/:id/members` GET/POST/DELETE —— 成员列表、按用户名添加（viewer/editor/manager 三角色）、「改角色」循环切换、移除
- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：导航栏下新增「协作成员」开关，展开渲染成员面板
- 检查：RN ESLint 0 error

### 第六十七轮落地（2026-12-29 续）：RN 预览屏版本历史与回滚

- 新增 `apps/mobile-rn/src/components/OfficeFileVersionsPanel.tsx`：`GET /api/workspace/files/:id/versions` 列出版本（版本号/时间/大小/说明），每条可「回滚」→ `POST /api/file-versions/rollback/:versionId`，成功后重载列表并通知预览屏重新加载文件内容
- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：顶部操作行新增「版本历史」开关，展开渲染版本面板，回滚后调用 `load()` 刷新编辑区
- 检查：RN ESLint 0 error

### 第六十八轮落地（2026-12-29 续）：RN `.ibase` 新建视图

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：视图标签行末尾新增「＋ 新建视图」，调用 shared `addBitableView(tableId, "grid")` 新建网格视图并自动切到新视图；即使当前表没有视图也会显示该按钮
- 检查：RN ESLint 0 error

### 第六十九轮落地（2026-12-29 续）：RN `.ibase` 视图重命名与删除

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：视图标签下方新增当前视图名称输入框（`updateBitableView({ name })` 重命名）；多视图时可点「删除视图」（`removeBitableView`，删后回到第一张视图）
- 检查：RN ESLint 0 error

### 第七十轮落地（2026-12-29 续）：RN `.ibase` 新建数据表

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：数据表标签行新增「＋ 新建数据表」，调用 shared `addBitableTable(tableId, "表N")` 并自动切到新表、视图回到第一张
- 检查：RN ESLint 0 error

### 第七十一轮落地（2026-12-29 续）：RN `.ibase` 数据表重命名与删除

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：数据表标签下方新增当前数据表名称输入框（`renameBitableTable`）；多表时可点「删除数据表」（`removeBitableTable`），删除后切回表 0、视图 0
- 检查：RN ESLint 0 error

### 第七十二轮落地（2026-12-29 续）：RN `.ibase` 记录勾选与批量删除

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：每行前新增勾选框（☐/☑），底部「删除所选（N）」调用 shared `removeBitableRecords` 一次删除所选记录；切换数据表/重载时清空选择
- 检查：RN ESLint 0 error

### 第七十三轮落地（2026-12-29 续）：RN `.ibase` 记录复制

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：每行「删」前新增「复」按钮，调用 shared `duplicateBitableRecords(tableId, [recordId])` 复制该记录
- 检查：RN ESLint 0 error

### 第七十四轮落地（2026-12-29 续）：RN `.ibase` 多选字段选项点选器

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：`multi_select` 单元格不再是手输文本，点击后在表格下方展开该字段的选项列表（☐/☑ 点选切换），选中变化经 shared `updateBitableCell` 写回；有「关闭选择」收起
- 检查：RN ESLint 0 error

### 第七十五轮落地（2026-12-29 续）：RN `.imind` 节点上移/下移

- `packages/shared/src/utils/mindnote-model.ts`：新增 `moveMindNoteNode(doc, nodeId, "up" \| "down")`，同级交换相邻节点，越界与根节点不变
- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：思维笔记节点行新增「↑」「↓」按钮，复用共享 `moveMindNoteNode`
- 检查：RN 与 shared 两文件 ESLint 0 error

### 第七十六轮落地（2026-12-29 续）：RN `.iboard` 添加文本与矩形

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：画板编辑区在「＋ 添加便签」后新增「＋ 添加文本」与「＋ 添加矩形」，复用 shared `createBoardElement("text" / "rect")` + `addBoardElement`
- 检查：RN ESLint 0 error

### 第七十七轮落地（2026-12-29 续）：RN `.ibase` 单选字段选项点选器

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：`single_select` 单元格改为点击展开选项列表（复用 `multiPicker` 状态），点选某选项即经 shared `updateBitableCell` 写回并收起
- 检查：RN ESLint 0 error

### 第七十八轮落地（2026-12-29 续）：RN `.ibase` 导出 CSV

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：`.ibase` 工具条新增「导出 CSV」，调用 shared `bitableTableToCsv(activeTable, visibleBitableRecords, doc)` 生成当前视图筛选/排序后的 CSV，并通过 RN 系统分享面板 `Share.share` 导出
- 检查：RN ESLint 0 error / 0 warning

### 第七十九轮落地（2026-12-29 续）：RN `.iboard` 画板重命名

- `packages/shared/src/utils/board-model.ts`：新增 `renameBoardDoc(doc, name)`（trim、最长 128 字、空名回落「未命名画板」，纯函数返回新文档）
- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：画板工具条下方新增画板名称输入框，修改经 `renameBoardDoc` 更新并标脏，保存仍走统一新版本写回
- 检查：RN / shared 两文件 ESLint 0 error

### 第八十轮落地（2026-12-29 收尾）：标题重命名 + CSV 全量导出 + 文档收口

- `packages/shared/src/utils/mindnote-model.ts`：新增 `renameMindNoteDoc(doc, title)`；`bitable-model.ts`：新增 `renameBitableDoc(doc, name)`
- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：`.imind` 与 `.ibase` 新增标题 / 名称输入框；`.ibase` 导出 CSV 改为导出当前视图全部筛选排序记录（不再只限屏幕前 100 行）
- 差距文档更新收尾状态；RN / shared ESLint 0 error

### 第八十一轮落地（2026-12-29 追加）：RN `.ibase` 记录搜索

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：`.ibase` 表格上方新增「搜索记录」输入框，查询词传入 shared `queryBitableRecords(table, view, query, doc)`，在当前视图筛选/排序基础上再过滤展示记录
- 检查：RN ESLint 0 error

### 第八十二轮落地（2026-12-29 追加）：RN `.ibase` 复制视图

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：视图名称输入框所在行新增「复制视图」，调用 shared `duplicateBitableView(tableId, viewId)` 并切到复制的视图
- 检查：RN ESLint 0 error

### 第八十三轮落地（2026-12-29 追加）：非网格视图专属渲染 + 画板手势

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：`.ibase` 按视图类型渲染专属摘要——看板（`groupBitableRecords` 分组列）、日历（`buildBitableCalendar`）、甘特（`buildBitableGantt`）、仪表盘（`buildBitableDashboard`）；`.iboard` 画布接入 `PanResponder` 支持单指拖拽元素移动、双指捏合缩放（0.5–2x），拖拽经 shared `updateBoardElement` 写回
- 检查：RN ESLint 0 error

### 第八十四轮落地（2026-12-29 追加）：CSV 文件附件导出

- `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：`.ibase` 导出 CSV 先把 CSV 写入缓存文件，再经统一分享服务 `share({ title, text, fileUri })` 的 `fileUri` 作为系统附件分享（iOS 走附件 URL，Android 仍由统一服务降级为文本）
- 检查：RN ESLint 0 error

### 第八十五轮落地（2026-12-29 追加）：知识库「复制页面（含子页）」

- 对齐飞书 `LarkCCM_Wiki_MakeCopy_*`（含「连同子页面一起复制」）：`wiki-service.ts` 新增纯函数 `buildWikiCopyTree` / `copyWikiPageTitle`——克隆整棵子树，根节点标题追加「副本」，子页保持原标题并按 sortOrder 排序，源页不存在返回 null
- `apps/api/src/routes/wiki.ts`：新增 `POST /pages/:pageId/copy`（仅创建者；可带 `parentId` 复制到指定父页面，默认留在原同级；副本追加到目标同级末尾；拒绝复制到自身/自己的子孙下）
- `packages/api-client/src/endpoints/wiki.ts`：新增共用客户端 `copyWikiPage`
- Web `apps/web/app/(main)/wiki/page.tsx` 与 RN `apps/mobile-rn/src/screens/WikiScreen.tsx` 同批新增「复制页面」入口（Web 带 `data-testid="wiki-copy-page"`），复制后刷新树并打开副本
- 测试：`wiki-service.test.ts` 新增第 6 例（含子页复制/排序/缺页/标题上限），6/6 通过；改动文件 ESLint 0 error、Prettier 通过
- 检查：API / API 客户端 / Web / RN 六文件改动；未新增路由页面、未新增数据库表

### 第八十六轮落地（2026-12-29 追加）：多维表格「编辑历史」

- 对齐飞书 `Bitable_EditHistory_Onboard`：`packages/shared/src/utils/bitable-model.ts` 新增 `BitableEditHistoryEntry` 与 `BitableDoc.editHistory`（最新在前，上限 `BITABLE_EDIT_HISTORY_MAX = 200`）；`updateBitableCell` 检测到值变更时追加留痕（字段名/旧值/新值/时间），并新增 `appendBitableEditHistory` / `listBitableEditHistory`（可按数据表、记录过滤）/ `clearBitableEditHistory`；序列化/解析往返保留、超限自动丢弃最旧条目
- `apps/web/src/components/media/bitable-grid.tsx`：视图工具栏新增「编辑历史」按钮（`data-testid="bitable-toggle-edit-history"`，带条数计数）与面板（`bitable-edit-history-panel`：时间、记录、字段、旧值→新值，最多展示 50 条；「清空历史」`bitable-edit-history-clear`；空态 `bitable-edit-history-empty`）
- 五语 i18n `docs.projectFiles` 新增 5 键：`bitableEditHistory`、`bitableEditHistoryHint`、`bitableEditHistoryEmpty`、`bitableEditHistoryEmptyValue`、`bitableEditHistoryClear`
- 测试：新增 `__tests__/bitable-edit-history.test.ts` 2 例（变更留痕/同值不记/往返/清空 + 上限丢弃最旧），与 `bitable-model` / 高级权限 / 订阅记录回归合计 46/46 通过
- 检查：ESLint 本轮新代码 0 error（`bitable-grid.tsx:732` 的 `!=` 是 HEAD 存量行）；改动文件 Prettier 通过

### 第八十七轮落地（2026-12-29 追加）：多维表格仪表盘「文本块」

- 对齐飞书 `Bitable_Dashboard_AddTextBlock`：`packages/shared/src/utils/bitable-model.ts` 的 `BitableDashboardChart` 新增 `'text'`，`BitableDashboardWidget` 新增 `text?: string`（清洗时截断 2000 字）；`createBitableDashboardWidget(fields, 'text')` 直接产出空文本块（不因缺分组字段降级指标卡）；`buildBitableDashboard` 对文本块返回 `value: 0, slices: []`
- `apps/web/src/components/media/bitable-grid.tsx`：仪表盘工具栏新增「文本块」选项（`bitable-dashboard-add-chart`）与新增按钮放行；卡片渲染文本块（`bitable-dashboard-text-block`，空态提示）；编辑配置区新增文本内容输入（`bitable-dashboard-widget-text`），并隐藏文本块的字段/聚合选择器
- 五语 i18n `docs.projectFiles` 新增 5 键：`bitableDashboardChartText`、`bitableDashboardTextBlock`、`bitableDashboardTextContent`、`bitableDashboardTextPlaceholder`、`bitableDashboardTextEmpty`
- 测试：新增 `__tests__/bitable-dashboard-text.test.ts` 2 例（新建/改动/往返/仪表盘结果 + 2000 字截断与不降级），与模型回归合计 38/38 通过
- 检查：ESLint 本轮新代码 0 error（`bitable-grid.tsx:732` 的 `!=` 是 HEAD 存量行）；改动文件 Prettier 通过

### 第八十八轮落地（2026-12-29 追加）：多维表格表单「封面」

- 对齐飞书 `Bitable_Form_Cover`：`packages/shared/src/utils/bitable-model.ts` 的 `BitableFormConfig` 新增 `cover?: string`；`sanitizeBitableFormConfig` 仅保留 `http(s)://` 或 `/` 开头的地址（拒绝 `javascript:` 等危险链接），最长 500 字；序列化/解析往返保留
- `apps/web/src/components/media/bitable-grid.tsx`：表单视图卡片顶部按配置渲染封面图（`data-testid="bitable-form-cover"`，高 36 宽满铺）；表单设计区新增「表单封面图片地址」输入（`data-testid="bitable-form-cover-input"`），留空即不显示
- 五语 i18n `docs.projectFiles` 新增 2 键：`bitableFormCoverLabel`、`bitableFormCoverPlaceholder`
- 测试：新增 `__tests__/bitable-form-cover.test.ts` 2 例（设置/往返 + 拒绝危险链接/支持相对路径），与模型回归合计 38/38 通过
- 检查：ESLint 本轮新代码 0 error（`bitable-grid.tsx:733` 的 `!=` 是 HEAD 存量行；`<img>` 仅为 next/no-img-element warning）；改动文件 Prettier 通过

### 第八十九轮落地（2026-12-29 追加）：多维表格「视图分享」

- `apps/api/src/lib/share-view-table.ts`（新增）：`buildShareViewTable(doc, viewId)` 复用 `@ihui/shared/utils/bitable-model` 的 `queryBitableRecords` / `bitableResolvedText`——按视图筛选与排序取最多 200 条记录，跳过视图 `hiddenFieldIds`，输出 `{ name, columns, rows }`
- `apps/api/src/lib/share-page.ts`：`ShareLandingInput.viewTable`，落地页渲染视图名 + 记录表（`main.wide`、`table.vt`，单元格全部 HTML 转义）
- `apps/api/src/routes/files.ts`：分享落地页 `GET /files/shared/:token/page` 支持 `?view=<viewId>`（.ibase 文件；密码/有效期校验沿用既有链路）
- `apps/web/src/components/media/bitable-grid.tsx`：视图工具栏新增「复制视图链接」按钮（`data-testid="bitable-copy-view-link"`，需 `fileId`，受禁止分享权限约束），复用 `POST /api/files/:id/share` 生成 `?view=<当前视图>` 落地页链接并写剪贴板
- 五语 i18n `docs.projectFiles` 新增 2 键：`bitableCopyViewLink`、`bitableViewLinkCopied`
- 测试：新增 `apps/api/src/utils/__tests__/share-view-table.test.ts`（按筛选只留 1 条 + 跳过隐藏字段 + 缺视图返回 undefined），`share-page.test.ts` 新增视图表格渲染转义用例，6/6 通过
- 检查：API 改动文件 ESLint 0 error；Web 仅存量 `!=` 错误与 `<img>` warning；改动文件 Prettier 通过

### 第九十轮落地（2026-12-29 追加）：多维表格「仪表盘分享」

- `apps/api/src/lib/share-view-table.ts`：新增 `buildShareDashboard(doc, viewId)`——仅匹配 `type === 'dashboard'` 的视图，复用共享模型 `buildBitableDashboard` 统计：指标卡（数值）、条形/饼图（分组切片，勾选字段显示已勾选/未勾选）、文本块（文本），标题缺省按组件类型回落；`buildShareViewTable` 对仪表盘视图返回 undefined（互不抢渲染）
- `apps/api/src/lib/share-page.ts`：`ShareLandingInput.dashboard`，落地页渲染标题 + `.dash` 卡片网格（`.dash-card` / `.dash-value` / `.dash-slices` / `.dash-text`，全部 HTML 转义，加宽布局）
- `apps/api/src/routes/files.ts`：`GET /files/shared/:token/page?view=<id>` 先判仪表盘、否则按普通视图渲染记录表
- 复用既有「复制视图链接」入口（`bitable-copy-view-link`，第九轮已上）——仪表盘视图复制出的链接直接展示仪表盘摘要，无需新增前端按钮
- 测试：`share-view-table.test.ts` 新增仪表盘摘要用例（指标卡 2 条、按状态切片、文本块、非仪表盘视图不误判），`share-page.test.ts` 新增仪表盘渲染与转义用例，合计 8/8 通过
- 检查：API 改动文件 ESLint 0 error、Prettier 通过

### 第九十一轮落地（2026-12-29 追加）：知识库「数据概览」

- `apps/api/src/services/wiki-service.ts`：新增 `summarizeWikiSpace` / `WikiSpaceOverview`（页面总数、根页面数、最大层级、正文总字数；父子链带成环保护）
- `apps/api/src/routes/wiki.ts`：新增 `GET /api/wiki/spaces/:spaceId/overview`（可见空间校验，软删页面不计）
- `packages/api-client/src/endpoints/wiki.ts`：新增共用 `getWikiSpaceOverview` 与 `WikiSpaceOverviewDTO`
- Web `apps/web/app/(main)/wiki/page.tsx` 与 RN `apps/mobile-rn/src/screens/WikiScreen.tsx` 同批新增「数据概览」开关与统计块（Web `data-testid="wiki-toggle-overview"` / `wiki-overview`），切换知识库自动收起
- 测试：`wiki-service.test.ts` 新增第 7 例（含孤儿/成环/空集），7/7 通过
- 检查：改动文件 ESLint 0 error、Prettier 通过

### 第九十二轮落地（2026-12-29 追加）：思维笔记「导出 Markdown」

- `packages/shared/src/utils/mindnote-model.ts`：新增 `mindNoteToMarkdown(doc)` 纯函数——根节点作 `#` 一级标题，其后每层输出两格缩进的 `- ` 无序列表，折叠状态不影响导出（导出完整子树）
- Web `apps/web/src/components/media/mindnote-edit-panel.tsx`：头部新增「导出 Markdown」按钮（`data-testid="mindnote-export-md"`），用 Blob + 临时链接触发下载 `<标题>.md`
- RN `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：思维笔记头部新增「导出 MD」按钮，经统一 `share({ title, text })` 系统分享导出 Markdown 文本
- 测试：`mindnote-model.test.ts` 新增第 2 例（标题 + 两层列表 + 折叠不截断），2/2 通过
- 检查：shared/Web 改动文件 ESLint 0 error、Prettier 通过；RN 文件仅有 HEAD 存量 jsx-key 报错

### 第九十三轮落地（2026-12-29 追加）：电子表格「环形图」图表类型

- `apps/web/src/lib/xlsx-chart.ts`：`XlsxChartType` 新增 `doughnut`；`buildChartXml` 生成 `<c:doughnutChart><c:varyColors val="1"/>…<c:holeSize val="50"/></c:doughnutChart>`（只取单系列，与饼图一致不输出坐标轴）；`chartTypeOfXml` 优先识别 `doughnutChart` 读回 `doughnut`；`xlsxChartPreviewData` 对环形图按单系列取数
- `apps/web/src/components/media/xlsx-edit-panel.tsx`：插入图表与已有图表列表的类型下拉框新增「环形图」选项（`chartTypeDoughnut`）
- `apps/web/src/components/media/xlsx-chart-view.tsx`：实时预览按内外双弧绘制环形切片（内径 0.58）
- 五语 `packages/i18n/messages/web/*.json` 的 `xlsxEdit.chartTypeDoughnut`：环形图 / 環形圖 / Doughnut chart / ドーナツグラフ / 도넛형 차트
- 测试：`xlsx-chart.test.ts` 新增 1 例（7/7，含环形图生成/读回/改回柱状图）；`xlsx-edit-panel.test.tsx` 新增 1 例（4/4，选环形图插入并保存写回 doughnutChart）；ESLint 0 error、Prettier 通过

### 第九十四轮落地（2026-12-29 追加）：画板「导出 SVG」

- `packages/shared/src/utils/board-model.ts`（Web 薄 re-export 自动带出）：新增 `boardToSvg(doc)`——按元素包围盒 + 24px 边距输出 `width/height/viewBox` 自适应的独立 SVG（含 `<title>`、白色底、便签默认 `#FEF3C7`/自定义填色、圆角描边、按显式换行居中的多行文本、连线带箭头 marker 与标签、XML 特殊字符转义）；空画板输出 320×160
- Web `apps/web/src/components/media/board-edit-panel.tsx`：头部新增「导出 SVG」按钮（`data-testid="board-export-svg"`），用 `downloadBlob` 下载 `<画板名>.svg`（Blob 类型 `image/svg+xml`）
- RN `apps/mobile-rn/src/screens/OfficeFilePreviewScreen.tsx`：画板头部新增「导出 SVG」按钮，经统一 `share({ title, text })` 导出 SVG 文本
- 测试：`board-model.test.ts` 新增 2 例（4/4）；新建 `board-edit-panel.test.tsx` 1 例校验点击导出后 `downloadBlob` 收到含画板元素的 SVG；shared/Web ESLint 0 error、Prettier 通过

### 第九十五轮落地（2026-12-29 追加）：演示文稿「复制文本框」

- `apps/web/src/components/media/pptx-edit-panel.tsx`：新增 `duplicateBlock(block)`——复制当前文本框（含未保存的文案草稿 `drafts`、样式草稿 `styleDrafts`、坐标草稿 `boxDrafts` 与超链接草稿），副本坐标右下偏移 3%（按 `1 - w/h` 夹紧不出画布），名称自动去重（`{name} 副本`、`{name} 副本 2`…），以 `added` 文本框加入当前页并写入 `boxDrafts` 保持显示位置一致；文本块工具栏新增「复制文本框」按钮（`data-testid=pptx-edit-duplicate-block-{页}-{序号}`）
- 五语 `packages/i18n/messages/web/*.json` 的 `pptxEdit` 新增 4 键：`duplicateBlock`、`duplicateBlockTitle`、`duplicateBlockName`、`duplicateBlockNameOrdinal`
- 测试：`pptx-edit-panel.test.tsx` 新增 1 例（新增文本框→改文案→复制→保存→解析校验副本存在、x/y 偏移、宽高一致、名称含「副本」），31/31 通过；ESLint 0 error、Prettier 通过

### 第九十六轮落地（2026-12-29 追加）：多维表格「字段说明」

- `packages/shared/src/utils/bitable-model.ts`：`BitableField` 新增 `description?: string`；导出常量 `BITABLE_FIELD_DESCRIPTION_MAX = 200`；`parseField` 读取时 trim 截断保留；`updateBitableField` 的 patch 新增 `description`（trim + 200 字截断，空串删除字段）
- `apps/web/src/components/media/bitable-grid.tsx`：网格可编辑表头在字段类型行下新增「字段说明」输入（`aria-label=字段说明`、`data-testid=bitable-field-description-{fieldId}`）；只读表头字段名 hover 显示说明；表单视图字段标签下新增说明文案（`data-testid=bitable-form-field-description-{fieldId}`）
- 五语 `packages/i18n/messages/web/*.json` 的 `docs.projectFiles` 新增 2 键：`bitableFieldDescription`、`bitableFieldDescriptionPlaceholder`
- 测试：`bitable-model.test.ts` 新增 1 例（37/37）；`bitable-edit-panel.test.tsx` 新增 1 例（输入保存写回，15 例全通过）；`bitable-form-view.test.tsx` 断言表单展示说明并随保存保留（1/1）；ESLint 无新增错误（bitable-grid 存量 eqeqeq）、Prettier 通过

### 第九十七轮落地（2026-12-29 追加）：知识库「清空回收站」

- `apps/api/src/routes/wiki.ts`：新增 `DELETE /spaces/:spaceId/trash`——校验知识库存在且操作者为创建者（403「只有创建者可以清空回收站」），查询该空间全部软删页面 id，先按 id 清理 `wikiPageVersions` 历史版本再硬删页面，返回 `{ deleted }` 数量（空回收站直接返回 0）
- `packages/api-client/src/endpoints/wiki.ts`：新增 `emptyWikiTrash(spaceId): Promise<number>`，DELETE 请求并返回删除数量
- Web `apps/web/app/(main)/wiki/page.tsx`：回收站展开且非空时展示「回收站共 N 篇」与「清空回收站」按钮（`data-testid="wiki-empty-trash"`），点击弹危险确认框（`confirmDialog`）确认后调用 `emptyWikiTrash` 并刷新回收站列表
- RN `apps/mobile-rn/src/screens/WikiScreen.tsx`：回收站非空时展示「回收站共 N 篇」+「清空回收站」入口，原生 `confirm` 确认后调用 `emptyWikiTrash` 并刷新列表
- 检查：四文件 Prettier 通过、ESLint 0 error（RN 仅存量 `confirm` 依赖 warning）

### 第九十八轮落地（2026-12-29 追加）：多维表格「复制字段」

- `packages/shared/src/utils/bitable-model.ts`：新增 `duplicateBitableField(doc, tableId, fieldId)`——副本紧随原字段插入、名称自动去重（`X 副本`、`X 副本 2`…），复制字段配置（选项数组深拷贝），把每条记录的对应单元格值复制到副本字段（数组值独立拷贝），若视图存在 `fieldOrder` 则在原字段后插入副本 id，关联字段副本剥离 `linkReverseFieldId`；字段不存在或达到字段上限时原样返回
- `apps/web/src/components/media/bitable-grid.tsx`：网格可编辑表头字段操作区新增「复制字段」图标按钮（`data-testid=bitable-duplicate-field-{fieldId}`，aria-label 含字段名，复用已有 `Copy` 图标）
- 五语 `packages/i18n/messages/web/*.json` 的 `docs.projectFiles` 新增 1 键：`bitableDuplicateField`
- 测试：`bitable-model.test.ts` 新增 1 例（38/38）；`bitable-edit-panel.test.tsx` 新增 1 例（点击复制字段→保存→解析校验副本字段名，该文件 16 例通过）；ESLint 无新增错误、Prettier 新增行合规

### 第九十九轮落地（2026-12-30 追加）：编辑器交互——保存快捷键与操作可发现性

- craft-anything 对飞书桌面客户端的净室对标（`space.asar` 文本检索）确认飞书编辑器提供快捷键体系：存在「效率指南：快捷键」（`guide.shortcuts`）入口，撤销按钮为「撤销」（`toolbar.undo`），工具条带悬停提示；本轮只复现「快捷键可发现 + 保存快捷键」这一交互范式，不复制其样式变量与配色
- `apps/web/src/components/media/doc-edit-panel.tsx`：根容器新增 `onKeyDown` 处理 Ctrl/Cmd+S 触发保存（`preventDefault` + `stopPropagation` 阻止浏览器另存网页）；撤销/重做 Tooltip 追加 `Ctrl+Z` / `Ctrl+Y` 快捷键提示；根容器补无障碍注释
- `apps/web/src/components/media/pptx-edit-panel.tsx`：根容器快捷键处理包一层 `handleRootKeyDownWithSave`，Ctrl/Cmd+S 触发保存、其余按键仍走原撤销/重做逻辑；撤销/重做 Tooltip 追加 `Ctrl+Z` / `Ctrl+Y`
- `apps/web/src/components/media/xlsx-edit-panel.tsx`：根容器新增 `onKeyDown` 处理 Ctrl/Cmd+S 调用保存（网格内快捷键仍由原处理函数负责）；撤销/重做/查找按钮提示追加 `Ctrl+Z` / `Ctrl+Y` / `Ctrl+F`；未保存变更计数（`xlsx-edit-changed`）改为与幻灯片一致的圆角浅底徽标样式（`ml-2 rounded-md bg-primary/10 px-1.5 py-0.5 text-size-badge text-foreground`）
- 测试：`doc-edit-panel.test.tsx`「支持撤销与重做正文和页面设置修改，并支持快捷键」与 `pptx-edit-panel.test.tsx`「支持撤销与重做幻灯片结构及文本修改，并支持快捷键」末尾追加 Ctrl+S 断言（onSaved 收到 1 次保存回调）；`xlsx-edit-panel.test.tsx` 新增「Ctrl+S 快捷键触发保存编辑稿」用例（插入透视表后对表格按 Ctrl+S 触发下载，文件 5/5 通过）
- 检查：三编辑器与三测试文件 Prettier 通过；三编辑器 ESLint 0 error（仅保留存量 `react-hooks/exhaustive-deps` warning）

### 第一百轮落地（2026-12-30 追加）：工具条可见分隔线与查找面板聚焦/Esc 交互

- `apps/web/src/components/media/doc-edit-panel.tsx`：查找输入框挂 `findInputRef`，查找面板打开时用 effect 自动聚焦（不用被 jsx-a11y 禁用的 `autoFocus` 属性）；查找框与替换框按 Esc 关闭查找面板
- `apps/web/src/components/media/xlsx-edit-panel.tsx`：查找 `SearchInput` 开启 `focusOnMount`，Enter 查找下一处、Esc 关闭查找面板，替换输入框 Esc 同样关闭；6 处不可见空 span 分隔符统一改为 `w-px shrink-0 bg-line-container` 并加 `aria-hidden="true"`
- `apps/web/src/components/media/pptx-edit-panel.tsx`：9 处不可见空 span 分隔符统一改为 `w-px shrink-0 bg-line-container` 并加 `aria-hidden="true"`（与画布工具条既有分隔线写法一致）
- 测试：`doc-edit-panel.test.tsx` 查找替换用例补自动聚焦与 Esc 关闭断言；`xlsx-edit-panel.test.tsx` 新增「查找面板自动聚焦输入框并支持 Esc 关闭」用例（文件 6/6 通过）
- 检查：改动文件 Prettier 通过、ESLint 0 error（仅存量 warning）

### 第一百零一轮落地（2026-12-30 追加）：悬停提示补齐与加载/错误态无障碍

- `apps/web/src/components/media/xlsx-edit-panel.tsx`：此前 `ToolButton` 只把 `title` 用作 `aria-label`，悬停看不到任何提示；本轮接入项目统一 `Tooltip`（`@/components/feedback`），52 个表格工具条按钮统一获得气泡提示，禁用按钮经 `inline-flex` 包裹后仍可触发悬停提示
- `apps/web/src/components/media/doc-edit-panel.tsx`：保存按钮包进 `Tooltip`（`保存为 Word · Ctrl+S`）并补 `data-testid="doc-edit-save"`
- `apps/web/src/components/media/pptx-edit-panel.tsx`：保存按钮包进 `Tooltip`（`保存为 PPT · Ctrl+S`）
- 三编辑器根容器补 `aria-busy={loading || saving}`；加载态容器补 `role="status" aria-live="polite"`；错误条补 `role="alert"` 并统一为带 `border-destructive/20` 的浅红卡片
- 验证：表格面板 6/6、文档撤销重做与查找替换 2 例、幻灯片撤销重做 1 例全部通过；三文件 Prettier 通过、ESLint 0 error（仅存量 warning）

### 第一百零二轮落地（2026-12-30 追加）：多维表格/画板/思维笔记统一保存快捷键与状态语义

- `apps/web/src/components/media/bitable-edit-panel.tsx`：快捷键处理补 Ctrl/Cmd+S（有未保存变更时调用保存，`preventDefault` + `stopPropagation`）；撤销/重做提示追加 `Ctrl+Z` / `Ctrl+Y`；保存按钮悬停提示 `保存 · Ctrl+S`；根容器补 `aria-busy={!doc && !error}`，错误块补 `role="alert"`，加载块补 `role="status" aria-live="polite"`
- `apps/web/src/components/media/board-edit-panel.tsx`：根容器新增 `onKeyDown` 处理 Ctrl/Cmd+S 保存（仅 `dirty` 时触发），保存按钮接入 `Tooltip`（`保存 · Ctrl+S`），加载/错误返回块补 `role="status"` / `role="alert"`
- `apps/web/src/components/media/mindnote-edit-panel.tsx`：同上，根容器补 Ctrl/Cmd+S 保存、保存按钮悬停提示、加载/错误态无障碍语义
- 测试：`bitable-edit-panel.test.tsx` 撤销重用例改为 Ctrl+S 保存断言（1/1 通过）；`board-edit-panel.test.tsx` 新增「修改画板后 Ctrl+S 快捷键触发保存」用例（文件 2/2 通过）
- 检查：三面板与两测试文件 Prettier 通过、ESLint 0 error

### 第一百零三轮落地（2026-12-30 追加）：思维笔记键盘大纲交互与图标按钮悬停提示

- `apps/web/src/components/media/mindnote-edit-panel.tsx`：节点文案输入框支持键盘大纲操作——Enter 在当前节点下新增子节点并自动聚焦、全选新文案；Tab 缩进到前一个兄弟节点下，Shift+Tab 反缩进；用节点输入框 ref 映射 + `focusNodeId` effect 完成焦点转移；折叠/展开、添加子项、删除节点三个图标按钮接入项目 `Tooltip`（添加子项提示标注 Enter）
- `apps/web/src/components/media/board-edit-panel.tsx`：连线列表的「删除连线」图标按钮接入 `Tooltip`
- 测试：新增 `apps/web/src/components/media/__tests__/mindnote-edit-panel.test.tsx`，覆盖 Enter 新增并聚焦、Tab 缩进、Shift+Tab 反缩进与 Ctrl+S 保存校验（1/1 通过）；画板测试 2/2 通过
- 检查：改动文件 Prettier 通过、ESLint 0 error

### 第一百零四轮落地（2026-12-30 追加）：Ctrl/Cmd+F 查找聚焦统一与画板/思维笔记状态页视觉

- `apps/web/src/components/media/doc-edit-panel.tsx`：根容器快捷键捕获新增 Ctrl/Cmd+F——打开查找替换面板并聚焦查找输入框（面板已开时直接聚焦）
- `apps/web/src/components/media/pptx-edit-panel.tsx`：根容器快捷键新增 Ctrl/Cmd+F 聚焦查找输入框（`findInputRef`）；查找框与替换框按 Esc 退出输入（blur）
- `apps/web/src/components/media/board-edit-panel.tsx`：加载态改为统一 `empty-state-center` + `Loading` 指示器；错误态改为浅红描边卡片（`border-destructive/20 bg-destructive/5 text-destructive`），与文档/表格/幻灯片一致
- `apps/web/src/components/media/mindnote-edit-panel.tsx`：同上统一加载态与错误态视觉
- 测试：文档查找替换用例补 Ctrl+F 打开并聚焦断言；幻灯片测试新增「Ctrl+F 聚焦查找框、Esc 退出查找输入」（文件 32 例通过）；画板/思维笔记测试 3/3 通过
- 检查：改动文件 Prettier 通过、ESLint 0 error（仅存量 warning）

### 第一百零五轮落地（2026-12-30 追加）：表格 Ctrl+F 全局聚焦与未保存徽标统一

- `apps/web/src/components/media/xlsx-edit-panel.tsx`：查找 `SearchInput` 挂 `findInputRef`；根容器快捷键处理扩展为 Ctrl/Cmd+S 与 Ctrl/Cmd+F（阻止浏览器默认查找），移除网格内旧 Ctrl+F 分支避免重复入口；查找面板已打开时再次按 Ctrl/Cmd+F 可重新聚焦查找框
- `apps/web/src/components/media/bitable-edit-panel.tsx`、`board-edit-panel.tsx`、`mindnote-edit-panel.tsx`：「未保存」状态徽标由 `bg-secondary text-muted-foreground` 统一为主色浅底 `bg-primary/10 text-foreground`，与文档/表格/幻灯片未保存变更徽标一致
- 测试：`xlsx-edit-panel.test.tsx` 查找面板用例如追加 Ctrl+F 打开并聚焦、失焦后再次 Ctrl+F 重新聚焦断言（文件 6/6 通过）
- 检查：改动文件 Prettier 通过、ESLint 0 error（仅存量 warning）

### 第一百零六轮落地（2026-12-30 追加）：中文输入法组合输入期间的快捷键保护

- `apps/web/src/components/media/mindnote-edit-panel.tsx`：节点输入框 onKeyDown 增加 `event.nativeEvent.isComposing` 保护——中文输入法选词时按 Enter 确认候选不会误触发「新增子节点」，按 Tab 也不会误触发缩进
- 文档、表格、幻灯片、多维表格、画板、思维笔记六个编辑器根容器快捷键入口统一增加 `isComposing` 保护，输入法组合期间不触发撤销/重做/保存/查找/大纲快捷键
- 测试：`mindnote-edit-panel.test.tsx` 增加组合态 Enter 不新增节点断言（文件 1/1 通过）
- 检查：改动文件 Prettier 通过、ESLint 0 error（仅存量 warning）

### 第一百零七轮落地（2026-12-30 追加）：真实页面截图暴露的表格工具条排版修复

- 依据线上真实页面截图（`办公 P10 验收工作区 / 预算表验收.xlsx` 编辑态）发现两处可见排版缺陷：字号下拉框没有宽度约束，撑满整行；工具条按钮在窄容器里被压缩，「筛选」「隐藏行」「隐藏列」等文字被挤成竖排
- `apps/web/src/components/media/xlsx-edit-panel.tsx`：`ToolButton` 基础样式增加 `shrink-0 whitespace-nowrap`，按钮文字不再折行或竖排；字号下拉 `NativeSelect` 补 `w-20 max-w-[96px] shrink-0`
- 验证：`xlsx-edit-panel.test.tsx` 6/6 通过；Prettier 通过、ESLint 0 error（仅存量 warning）

### 第一百零八轮落地（2026-12-30 追加）：筛选计数文字防折行

- 通过内置浏览器打开线上最新构建并实际进入「预算表验收.xlsx」编辑态截图核对：第 107 轮修复已生效——「11 号」字号下拉与「字体」下拉并排紧凑显示，不再独占一行；「插入行/插入列/删除行/删除列/自动求和」等工具条按钮文字保持横排
- 同一张真实截图发现筛选状态提示（`xlsx-edit-filter-count`，显示「显示 11 / 11 行」）在窄面板下被挤成竖排，补 `shrink-0 whitespace-nowrap`
- 检查：Prettier 通过、ESLint 0 error（仅存量 warning）；组件测试沿用第 107 轮 6/6 通过结果

### 第一百零九轮落地（2026-12-30 追加）：工作区文件预览顶栏窄容器防裁切

- 真实截图（AI 面板展开、工作区约 950px 宽时打开表格编辑器）显示：预览弹窗顶栏右侧操作区 `shrink-0` 不换行，分享/历史版本/在对话中继续等按钮被右边缘裁切
- `apps/web/src/components/media/file-viewer-dialog.tsx`：标题行容器改 `flex flex-wrap items-start justify-between gap-3`；右侧操作区改 `flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1`，窄宽度时自动换行并保持右对齐
- 测试：`file-viewer-dialog.test.tsx` 10/10 通过；Prettier 通过、ESLint 0 error

### 第一百一十轮落地（2026-12-30 追加）：编辑器顶栏说明文案单行截断

- 根据真实截图，文档编辑器顶栏说明文字过长会把头部撑成多行、挤压工具栏；幻灯片/表格同样存在窄面板下顶栏变高的风险
- `doc-edit-panel.tsx` / `pptx-edit-panel.tsx` / `xlsx-edit-panel.tsx`：标题 + 说明改为 flex 单行布局，说明文案 `min-w-0 flex-1 truncate` 单行截断并用 `title` 保留全文悬停，标题、字数、未保存徽标补 `shrink-0`
- 验证：文档撤销重做测试通过；Prettier 通过、ESLint 0 error（仅存量 warning）

### 第一百一十一轮落地（2026-12-30 追加）：编辑器信息密度精简（折叠低频设置区）

- 文档编辑器页面设置区（纸张/方向/页边距/页眉页脚/水印/页码/边框等约 20 项低频设置）由常驻展开改为原生 `<details>` 折叠面板，默认收起只保留一行标题与「已修改」徽标，展开后原控件与行为完全不变；使用原生 `<details>/<summary>` 保留无障碍语义，不改状态与保存链路
- 幻灯片编辑器把「幻灯片大小」「幻灯片背景」「切换效果」「演讲备注」四个低频设置卡片改为原生 `<details>` 折叠，默认收起；修改徽标仍在折叠标题行可见，展开后操作按钮、输入控件和保存写回逻辑不变
- 验证：`doc-edit-panel.test.tsx` 26/27、`pptx-edit-panel.test.tsx` 31/32（两项既有单测失败与本次改动无关：`Checkbox.checked` 在共享工作区返回 `undefined`，改动前同样存在）；Prettier 通过

### 第一百一十二轮落地（2026-12-30 追加）：幻灯片形状对象复制

- `apps/web/src/components/media/pptx-edit-panel.tsx`：每个形状卡片的操作区新增「复制形状」按钮（`Copy` 图标 + Tooltip），按当前形状草稿状态（预设/填充/渐变/线条/虚线/箭头/阴影/旋转/透明度/翻转/超链接/位置尺寸）生成副本，副本自动定位向右下偏移 3% 并做边界钳制，名称沿用 `duplicateBlockName`/`duplicateBlockNameOrdinal` 自动去重，新增对象按既有 `added: true` 写回链路追加到幻灯片末尾
- 至此第 95 轮文本块复制与第 112 轮形状复制均已覆盖，PPTX 对象级复制进一步补齐
- 验证：`pptx-edit-panel.test.tsx` 31/32（既有 Checkbox 存量失败不变）；Prettier 通过

### 第一百一十三轮落地（2026-12-30 追加）：幻灯片图片对象复制

- `apps/web/src/components/media/pptx-edit-panel.tsx`：图片卡片新增「复制图片」按钮（`Copy` 图标 + Tooltip），按当前替换后的图片数据、位置尺寸、旋转、裁剪、超链接状态克隆副本；副本自动偏移 3% 并边界钳制，名称自动去重，按既有 `added: true` 图片写回链路追加
- 与第 95 轮文本块、第 112 轮形状复制共同覆盖 PPTX 文本/形状/图片三类主要对象复制（表格对象复制仍为后续项）
- 验证：Prettier 通过；`pptx-edit-panel.test.tsx` 31/32（既有 Checkbox 存量失败不变）

### 第一百一十四轮落地（2026-12-30 追加）：幻灯片表格对象复制

- `apps/web/src/components/media/pptx-edit-panel.tsx`：表格卡片新增「复制表格」按钮（`Copy` 图标 + Tooltip）；按当前表格结构（行列表数、列宽行高、合并区域）、当前单元格文本与样式、超链接快照克隆副本，名称自动去重，按既有 `isNew: true` 表格写回链路追加
- 至此 PPTX 文本块、形状、图片、表格四类主要对象复制全部覆盖
- 验证：Prettier 通过；`pptx-edit-panel.test.tsx` 31/32（既有 Checkbox 存量失败不变）

### 第一百一十五轮落地（2026-12-30 追加）：形状/表格复制回归测试钉住

- `apps/web/src/components/media/__tests__/pptx-edit-panel.test.tsx`：新增两条端到端写回测试——复制形状后保存解析 PPTX 断言副本保留样式、坐标偏移且名称含「副本」；复制表格后保存解析断言存在两张表格且副本名称含「副本」
- 测试结果：`pptx-edit-panel.test.tsx` 33/34 通过（唯一失败仍是既有 Checkbox 存量问题，新增 2 条均通过）

### 第一百一十六轮落地（2026-12-30 追加）：文档表格编辑区折叠精简

- `apps/web/src/components/media/doc-edit-panel.tsx`：文档表格区改原生 `<details>` 折叠面板，默认收起只显示标题、表格数量、已修改徽标与编辑提示；展开后原有全部表格结构与单元格编辑控件不变
- 验证：`doc-edit-panel.test.tsx` 26/27（既有 Checkbox 存量失败不变）；Prettier 通过

### 第一百一十七轮落地（2026-12-30 追加）：文档批注/脚注/目录区折叠精简

- `apps/web/src/components/media/doc-edit-panel.tsx`：文档批注、脚注、目录区改原生 `<details>` 折叠面板，默认收起只显示「批注、脚注与目录」标题行，展开后原编辑与操作控件全部保留
- 配合第 111 轮页面设置折叠、第 116 轮表格区折叠，文档编辑器所有大体量低频设置区均默认收纳为一行，正文编辑首屏显著减负
- 验证：Prettier 通过；`doc-edit-panel.test.tsx` 沿用 26/27 结果（既有 Checkbox 存量失败不变）

### 第一百一十八轮落地（2026-12-30 追加）：电子表格散点图

- `apps/web/src/lib/xlsx-chart.ts`：`XlsxChartType` 新增 `scatter`；生成标准 OOXML `<c:scatterChart>`（`xVal` 取区域首列、`yVal` 取后续数值列），使用双数值轴 `valAx`；解析已有图表时识别 `scatterChart`
- `apps/web/src/components/media/xlsx-edit-panel.tsx`：插入图表与编辑已有图表类型两个下拉均新增「散点图」选项
- `packages/i18n/messages/web/{zh-CN,zh-TW,en,ja,ko}.json`：新增 `chartTypeScatter` 五语言文案
- 验证：`xlsx-edit-panel.test.tsx` 6/6 通过、`xlsx-chart.test.ts` 7/7 通过；Prettier 通过

### 第一百一十九轮落地（2026-12-30 追加）：文档图片区折叠精简

- `apps/web/src/components/media/doc-edit-panel.tsx`：文档图片区改原生 `<details>` 折叠面板，默认收起只显示标题、图片数量与修改徽标；展开后插入图片、替换、删除、尺寸/裁剪/环绕等编辑控件全部保留
- 验证：Prettier 通过；`doc-edit-panel.test.tsx` 沿用 26/27 结果（既有 Checkbox 存量失败不变）

## 七、复现方式

```powershell
$exe = "C:\DevEnv\tools\craft-anything\0.7.0\craft-anything-0.7.0-windows-x64-portable\craft-anything-cli.exe"
$proj = ".ihui-agent\tmp\craft-feishu-20261229\feishu.cany"
& $exe --project $proj --deep --output-format md app-folder-explain --path "C:\Users\admin\AppData\Local\Feishu"
& $exe --project $proj --deep --output-format md js-app-map --input-path "C:\Users\admin\AppData\Local\Feishu\app\webcontent\main-window.asar" --limit 25
```

测试：`cd apps/web; pnpm exec vitest run src/components/media/__tests__/pptx-edit-panel.test.tsx`
