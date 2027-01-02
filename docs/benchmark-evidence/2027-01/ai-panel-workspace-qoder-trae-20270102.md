# AI 面板「添加工作区 / 项目文件夹」深度对标：Qoder × Trae × 智汇AI

- 对标时间：2027-01-02
- 对标对象：Qoder（docs.qoder.com 官方文档 + 仓库内 v0.4.3 renderer 中文词表取证 `docs/benchmark-evidence/2026-09/qoder/chat-stream-inventory.md` + V4 §8.1 窗口树）、Trae CN（本机安装 `%LOCALAPPDATA%\Programs\Trae CN`，`resources\app\out\nls.zh-cn.messages.json` 中文词表 + `package.json` version 1.107.1 + 用户数据 `workspace.json` / `state.vscdb` + docs.trae.cn 官方文档）、智汇AI（HEAD `fac4edbe36` 的 `apps/web/src/components/ai/workspace-selector.tsx`、`apps/web/src/components/workspace/local-folder-picker.tsx`、`apps/web/src/stores/ai-panel.ts`）
- 一句话结论：**Qoder / Trae 都把「选项目文件夹」做成一处有文字的「项目/目录」入口 + 系统目录选择器一步绑定 + 最近目录复用；我方是标题旁一枚无文字小图标 → 再弹一个自建文件管理器对话框（首开还要求用户再点一次「选择本机文件夹」才出系统选择器）——设计、功能、样式三层都不同，且桌面端本地模式下有几处结构性不好使。**

---

## 一、三家「添加工作区 / 项目文件夹」全流程

### 1. Qoder：工作目录（Work Directory）/ 工作区（Workspace）

**术语**：界面里统一叫「工作目录」，多目录时是「工作区」。词表原文见 `chat-stream-inventory.md`：

| 位置 | 原文（键） |
| --- | --- |
| 入口 / 空态 | `newChat.selectWorkDirectory` 选择工作目录 · `newChat.noWorkDirectory` 未选择工作目录 · `common.chooseWorkDirectory` 选择工作目录 |
| 浮层 | `common.recentWorkDirectories` 最近使用的目录 · `common.noRecentWorkDirectories` 暂无最近目录 · `common.addFolder` 添加文件夹 · `common.clearWorkDirectory` 清空目录 · `newChat.clearWorkspace` 清空当前工作目录 · `common.selectingWorkDirectory` 正在选择... |
| 多目录 | `common.clearAdditionalFolder` 移除待添加文件夹 {{name}} · `newChat.addFolder` 添加文件夹 |
| 侧栏 | `nav.workDirectories` 工作目录 · `nav.collapseWorkDirectory` 折叠工作目录 {{name}} · `nav.pinWorkDirectory` 置顶工作目录 {{name}} · `nav.workDirectoryActions` {{name}} 更多工作目录操作 |
| 拖拽 | `workspace.dropFolderError` 无法读取拖入的文件夹，请点击添加文件夹重试。 |
| 失败 | `chatSession.composer.workDirectoryUpdateFailed` 工作目录更新失败 · `turn.queueReason.work-directory-unavailable` 工作目录不可用，请重新选择。 · `WORKSPACE_ADDITIONAL_DIRECTORY_UNAVAILABLE` 无法添加文件夹：无法读取或进入所选文件夹。检查文件夹权限后重试，或选择其他文件夹。 |
| 引导 | `newChat.description` 选择工作目录后向 Default Agent 发起任务；同一任务会持续保留上下文。 · `chatTimeline.emptyDescription` 描述你想完成的工作，默认 Agent 会在当前工作目录中持续推进。 |

**流程（官方文档 + 词表）**
1. 新建任务页有「选择工作目录 / 未选择工作目录」入口，点开是最近目录列表 +「添加文件夹」+「清空目录」。
2. 点「添加文件夹」走系统目录选择器；选中即进入「列出需要确认的目录 → 逐项核对路径后才确认信任」（`本地工作区与 Worktree`：*新建工作区或向已有工作区添加文件夹时，Qoder 会列出需要你确认的目录。逐项核对路径，只在信任这些文件夹的内容时确认*）。
3. 一个工作区可放多个可读写项目文件夹，指定一个主文件夹；同一工作区的多个项目共享记忆。
4. 也支持把文件夹**拖进**工作区（拖失败有专句 `workspace.dropFolderError`）。
5. 绑定后，侧栏按「工作目录」折叠分组，任务都挂在目录下；任务队列里目录不可用会明确说「工作目录不可用，请重新选择」。

**设计/样式特征**：文字入口（选择工作目录 / 目录名）+ 箭头；浮层以「最近使用的目录」列表为主体；动作词只有三个——添加文件夹 / 清空 / 切换；主按钮与列表项都是标准行式菜单；不出现自绘文件浏览器。

### 2. Trae CN：项目 / 文件夹 / 工作空间（Workspace）

**术语**：IDE 窗口叫「项目」与「文件夹」，多根时叫「工作空间」；AI 窗口（SOLO / Agent）顶部是「选择项目」。本机中文词表原文：

| 位置 | 原文 |
| --- | --- |
| 顶部入口 | 左上角 **选择项目** 菜单：`打开文件夹...` / `将文件夹添加到工作区...` / `关闭文件夹` / `将工作区另存为...`（本机 `nls.zh-cn.messages.json`「打开文件夹(&&F)...」「将文件夹添加到工作区(&&D)...」） |
| 左侧面板空态 | `打开文件夹` / `克隆 Git 仓库` / `从 URL 克隆`（docs.trae.cn 快速开始） |
| 资源管理器 | `将文件夹添加到工作区` / `添加文件夹` / `选择要添加的文件夹` / `尚未将文件夹添加到工作区。` |
| 信任 | `是否信任此文件夹中的文件的作者?` · `是，我信任此作者(&&Y)` · `否，我不信任此作者(&&N)` · `在受限模式下浏览文件夹` · `你正在将文件添加到受信任的工作区，该工作区当前不受信任。是否信任这些新文件的作者?` |
| 数据形态 | `%APPDATA%\Trae CN\solo-lite-default-workspace\workspace.json` = `{"folders":[{"uri":"file:///..."}]}`（多根数组）；最近项目 = `state.vscdb` 的 `history.recentlyOpenedPathsList` |

**流程（官方文档 + 本机取证）**
1. 入口是带文字的：左上「选择项目 → 打开文件夹」或左侧面板中央的「打开文件夹」按钮（空态第一屏就有）。
2. 点「打开文件夹」直接弹系统目录选择器，选中即打开项目；随后弹目录信任确认（是 / 否，否 ⇒ 受限模式 + 顶部横幅「管理」可改）。
3. 多根工作区：资源管理器里「将文件夹添加到工作区…」继续追加，`workspace.json` 的 `folders` 是数组；新加目录同样走「是否信任这些新文件的作者」。
4. 克隆 Git 仓库、连接远程主机与打开文件夹并列在同一个菜单里。

**设计/样式特征**：入口文案永远是动作词（打开文件夹 / 选择项目 / 添加文件夹）；系统目录选择器是唯一选择面，没有第二套文件浏览器；信任只用一次是/否弹窗；最近项目直接列在系统菜单的「打开最近的项目」。

### 3. 智汇AI：AI 面板顶部的「工作区」图标钮

**现状（代码锚点）**
- 入口：`workspace-selector.tsx` 的 `DropdownMenuTrigger` 是一枚 `Button size="icon" variant="icon-muted"`——只有 `FolderPlus`/`Folder` 图标，**没有文字**（`aria-label` 才有「添加工作区 / 选择工作区」）。
- 浮层：`最近的工作区`（`aiChat` 词条：`addWorkspace` 添加工作区、`clearWorkspace` 清除工作区、`emptyWorkspace` 空工作区、`noRecentWorkspaces` 暂无最近工作区）；最近列表只来自服务端 `/api/workspace/fs/recent`（桌面端本机模式打开工作区走 `workspace_fs_*` IPC，**不调 `/fs/open`，也不会进服务端最近表** ⇒ 桌面端这个列表经常是空的），浏览器再拼 IndexedDB 句柄名。
- 「添加工作区」→ `setTimeout(() => setPickerOpen(true))` 打开 `LocalFolderPicker`：自建 Dialog，含 PathNav 面包屑/路径输入、筛选框、上级、刷新、系统选择器（只有一枚 `HardDrive` 图标）、目录列表、错误条、底栏「打开」。
- 桌面端首次：`workspaceFsInfo()` 无已授权 root ⇒ 列表请求走服务端 `/fs/browse` 白名单；画面给一条技术味提示「桌面端本机执行：点右侧硬盘图标选择你电脑上的文件夹…」+ 空列表里的「选择本机文件夹（本机执行）」按钮——**用户已经点过一次「添加工作区」，这里还要再点一次**才弹出系统目录选择器。
- 选完 root：`workspacePickRoot` 成功 → 回到列表（列的是 root 子目录）→ 还要再点底栏「打开」才真正绑定。
- 绑定后的权限：弹 `WorkspacePermissionDialog`（plan / default / accept-edits / bypass-permissions 四档 + 规则模板）。
- 其它：`workspace.folderPicker.localAuthorizedHint` 等文案里 `**本机**` 的 markdown 星号会原样显示；部分提示仍写「请点「添加工作区」重新选择同一目录」。

---

## 二、逐维度差距矩阵

| 维度 | Qoder | Trae CN | 智汇AI（现状） | 差距判定 |
| --- | --- | --- | --- | --- |
| 入口形态 | 文字「选择工作目录」/ 目录名 + 箭头 | 文字「选择项目」/「打开文件夹」+ 箭头 | **无文字图标钮**（FolderPlus / Folder） | 真缺：看不出是什么 |
| 入口位置 | 新建任务页/输入区旁，一眼可见 | 左上「选择项目」+ 首屏中央「打开文件夹」 | AI 面板 header 标题旁 32px 图标 | 真缺：可发现性差 |
| 选择器 | 系统目录选择器 | 系统目录选择器 | **自建文件管理器 Dialog**（PathNav/筛选/列表/打开） | 方向不同：多了一层 |
| 首次操作步数（桌面端） | 1 次系统对话框 | 1 次系统对话框 | 添加工作区 → 再点「选择本机文件夹」→ 系统对话框 → 再点「打开」= 3 步 | 真缺：不好使的主因 |
| 最近目录 | 最近使用的目录（本地记忆） | 打开最近的项目 | 仅服务端 recent；桌面本机模式不入表，常为空 | 真缺 |
| 动作词 | 选择工作目录 / 添加文件夹 / 清空当前工作目录 | 打开文件夹 / 添加文件夹 / 关闭文件夹 | 添加工作区 / 清除工作区 | 口径不同，且「工作区」与 §15 的右侧容器撞词 |
| 多文件夹 | ✅ 多文件夹 + 主文件夹 | ✅ 多根 workspace.json | ❌ 单 path | 真缺（P1） |
| 信任确认 | 逐条列目录路径确认 | 是/否信任作者弹窗 | 四档权限 + 规则模板 Dialog | 有，但形态/时机不同 |
| 拖拽文件夹 | ✅（有失败专句） | 未取证 | ❌ | 真缺（P1） |
| 失败文案 | 工作目录不可用，请重新选择。 | 受限模式横幅 + 管理 | 技术词（本机通道拒绝({kind})、根白名单、硬编码 `**`） | 真缺：不像给人看的 |
| 绑定后标识 | 侧栏工作目录分组 | 窗口/项目名 | header 标题变成 workspace.name（与选择器并存但入口无字） | 可接受 |

---

## 三、我方「不好使」根因清单（按可复现顺序）

1. **图标钮没有文字**：`workspace-selector.tsx:293-311` 只有 `<FolderPlus />` / `<Folder />`，新用户不知道它是用来选项目文件夹的（所以用户才会说「添加工作区 也就是项目文件夹」）。
2. **选文件夹被拆成三步**：`workspace-selector.tsx:366-373` 打开 `LocalFolderPicker`；`local-folder-picker.tsx:107-140` 打开时 `workspaceFsInfo()` 多半没有 root，列表请求落到服务端白名单；用户得先点硬盘图标（`:550-571`）或空列表按钮（`:608-620`）才弹系统选择器（`workspacePickRoot`）；回到列表后还要再点底栏「打开」。
3. **桌面端「最近的工作区」常年为空**：只有 `/fs/open` 才 `fsBridge.addRecent`（`apps/api/src/routes/workspace-ai.ts:232`），桌面端本机模式绑定走 `workspace_fs_*` 不经过它；前端也没有本地最近目录记录。
4. **自建选择器在桌面端存在「名字 ≠ 实际绑定目录」**：`local-folder-picker.tsx:212-219` 用 `data.name`（用户进到的子目录名）当 key，却用 `createTauriWorkspaceHandle(localRoot, key)` 绑到授权根 `localRoot`——列表里看起来选了 `my-app`，AI 读的却是上一层 `localRoot`。
5. **文案技术化且夹带 markdown**：`workspace.folderPicker.localExecHint` / `localAuthorizedHint` / `remoteShellCloud` 等含「白名单」「本机通道」「**本机**」等字样，`**` 会被当普通文字显示。
6. **术语撞词**：UI_GUIDELINES §15 已把「工作区」定死为右侧 `data-workspace-card` 容器，AI 面板里再叫「添加工作区 / 空工作区」必然要解释「也就是项目文件夹」。

---

## 四、整改方案（按对标最优档落地）

1. **入口**：`WorkspaceSelector` 触发器改带文字按钮（复用底栏模型选择器同一套 `Button variant="ghost" size="sm" padX="2"` + 图标 + 文案 + `ChevronDown`）：
   - 未绑定：`FolderPlus` +「选择项目文件夹」
   - 已绑定：`Folder` +「项目文件夹」
2. **菜单**：`最近使用的目录`（本地 localStorage 记录 + 服务端 recent + 浏览器句柄名，按最近使用合并去重）；`选择项目文件夹`；`清空当前工作目录`（仅已绑定时）。
3. **一步绑定**：菜单「选择项目文件夹」→ 桌面 Tauri 直接 `workspacePickRoot()`，成功后立刻建句柄（`createTauriWorkspaceHandle`）、登记、预热上下文并绑定；浏览器直接 `showDirectoryPicker`（同上）；只有在没有原生选择器或原生选择失败时才回退 `LocalFolderPicker` 对话框。
4. **兜底对话框**：修掉子目录名与根目录不一致；把 `**` 去掉、文案改人话。
5. **文案**：五语言同批改：
   - `aiChat.addWorkspace`：选择项目文件夹 / Select project folder / プロジェクトフォルダを選択 / 프로젝트 폴더 선택 / 選擇專案資料夾
   - `aiChat.clearWorkspace`：清空当前工作目录 …
   - `aiChat.emptyWorkspace`：未选择工作目录 …
   - `aiChat.noRecentWorkspaces`：暂无最近使用的目录 …
   - `workspace.recentWorkspaces`：最近使用的目录 …
   - 权限/授权提示里的「请点「添加工作区」」→「请点「选择项目文件夹」」
6. **P1 登记（本轮不做）**：多文件夹工作区（主文件夹 + 追加目录）、目录信任确认、文件夹拖入、克隆 Git 仓库入口。

---

## 五、落地记录（2027-01-02）

- 代码：`apps/web/src/components/ai/workspace-selector.tsx`（带文字触发器 + 本地最近目录 + 一步系统选择器 + 清空文案）、`apps/web/src/components/workspace/local-folder-picker.tsx`（兜底对话框绑定根目录名与授权根一致）
- 文案：`packages/i18n/messages/web/{zh-CN,zh-TW,en,ja,ko}.json`（`aiChat.addWorkspace`=选择项目文件夹、`aiChat.clearWorkspace`=清空当前工作目录、`aiChat.emptyWorkspace`=未选择工作目录、`aiChat.projectFolder`=项目文件夹（新增）、`aiChat.noRecentWorkspaces` / `workspace.recentWorkspaces`=最近使用的目录/暂无最近使用的目录、权限提示与目录选择器文案去技术词与 `**`）
- 规范：`docs/UI_GUIDELINES.md` §15 易混点与速查表同步新口径
- 回归锁：`apps/web/src/components/ai/__tests__/workspace-selector.test.tsx`（6 例：文字触发器 / 已绑定态 / 桌面一步绑定 / 取消不绑定 / 本地最近目录 / 无原生能力回退兜底）
- 验证：`vitest run workspace-selector.test.tsx` 6/6；`eslint` 两文件 0 error；`check-control-aspect --worktree` 0 新增违规；`check-button-height --worktree` 0 违规；`check-text-glyph-clip --worktree` 0 违规；五语言键集 46097 键 parity 0 差异；`tsc --noEmit` 本两文件无报错（全仓存量错误来自他席未提交改动，未计入本轮）。
- 未闭环：真实页面截图（内置浏览器自动化通道本次连续超时、生产客户端按铁律未触碰）——发版/构建后需补真机或真浏览器截图确认。
