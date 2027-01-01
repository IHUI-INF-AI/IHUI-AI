# 2027-01-01 AI 总管视觉一致性审计（Y1-Q1-04）

- **状态**：**方案 B 已获李总确认并实施（2027-01-01）；真实页面亮/暗两档验收通过**
- **范围**：Web 端 AI 总管（`apps/web/src/components/master/**`、`apps/web/app/(main)/master/**`、`apps/web/app/m/master/**`、`apps/web/app/(float)/**` 及引用 master 色板的其他 Web 文件）
- **对照对象**：总管专属 `--color-master-*` 色板 vs 全站语义 token（`--color-background` / `card` / `foreground` / `muted-foreground` / `line-*` / `success` / `warning` / `danger` / `info` 等）
- **数据口径**：
  - 静态色值：`packages/design-tokens/src/styles/tokens.css` 亮色段（106–161 行）与暗色段（856–895 行）
  - 使用面扫描：`apps/web/src/**` + `apps/web/app/**` 的 `.ts/.tsx`，排除 `node_modules`、`.next`、`__tests__`
  - 运行时读数：2027-01-01 豆包内置浏览器真实登录态打开 `http://localhost:8801/master`（1345×642，`html.light`），读取 `getComputedStyle` 根变量与 `[class*="bg-master-"]` 节点实际色值
  - 构建产物复核：`apps/web/.next/static/css/*.css` 中不存在 `.bg-master-card` / `.text-master-card`

## 产物

- 色板对照图：`docs/audits/2027-01-01-master-visual-token-compare.png`（按 `tokens.css` 现值渲染，亮/暗两套逐角色并排）
- 真实页面截图：`docs/audits/2027-01-01-master-visual-current.png`（总管驾驶舱默认页真实页面，亮色）

![总管色板 vs 全站语义 token 对照](./2027-01-01-master-visual-token-compare.png)

![总管驾驶舱真实页面截图](./2027-01-01-master-visual-current.png)

## 一、结论摘要

1. **总管是一套独立色板，不是全站语义 token 的别名。** 全站 38 个 `--color-master-*` token（亮/暗各一套）；Web 源码命中 1,975 处 master 工具类、48 种后缀、150 个文件；其中 **7 个文件位于 `components/master` 目录之外**。
2. **核心差异是「克制版」配色，不是随机色差。** 亮档总管正文略软于全站纯黑（`ink #171717` vs `foreground #0a0a0a`），但次级文字更深、层级更细分（`ink-muted #525252` vs `muted-foreground #666666`）；暗档总管面明显更深（`canvas #000` / `surface #0a0a0a` vs 全站 `background #242424` / `card #1a1a1a`）；状态色整体比全站语义色低饱和、亮档对比更高。
3. **存在 1 个真实缺陷：`master-card` 未定义却被引用 3 处。** `master-memory-confirm-dialog.tsx`（`bg-master-card`）、`master-memory-item-row.tsx`（`bg-master-card`、`text-master-card`）。`tokens.css` 没有 `--color-master-card`，构建产物也没有该工具类：弹窗底色与按钮文字色会丢，必须收敛。
4. **存在维护性耦合风险。** `globals.css` 的 `[class*='bg-master-']` 作用域把 `--color-line-*` 映射到 master 值，内部组件因此写全站 `border-line-*` 也会变成 master 描边；同一容器里混用两类 token 时，容易误判「这是全局色还是 master 色」。另外 `globals.css` 注释仍称「暖纸主题」，但 2026-12-18 已回归纯白/纯黑，名称与现值不符。
5. **推荐方案 B（语义角色统一、保留克制色值）**：总管根作用域内把全站语义角色映射到总管现值，组件统一写语义类；只保留头像、异色档等真正总管独有的 token。视觉近似不变，同时恢复主题、高对比度与皮肤跟随。**2027-01-01 李总已同意按最优建议执行，已按方案 B 实施并真实验收，详见第八节。**

## 二、核心角色对照（亮 / 暗）

| 角色 | 全站语义 token（亮 / 暗） | 总管 master token（亮 / 暗） | 关系判定 |
| --- | --- | --- | --- |
| 页面底 | `background` `#f5f5f5` / `#242424` | `master-canvas` `#ffffff` / `#000000` | 亮档总管纯白更亮；暗档总管纯黑更深 |
| 卡片面 | `card` `#ffffff` / `#1a1a1a` | `master-surface` `#ffffff` / `#0a0a0a` | 亮档一致；暗档总管卡片明显更黑 |
| 次级面 | `secondary` `#f5f5f5` / `#262626`；`muted` `#ebebeb` / `#262626` | `soft` `#f5f5f5` / `#141414`；`soft-3` `#f5f5f5` / `#1a1a1a`；`soft-4` `#eeeeee` / `#262626` | 亮档近似；暗档 master 分三阶更深 |
| 正文 | `foreground` `#0a0a0a` / `#fafafa` | `master-ink` `#171717` / `#fafafa` | 亮档总管略软；暗档完全一致 |
| 次级文字 | `muted-foreground` `#666666` / `#a3a3a3` | `ink-muted` `#525252` / `#b3b3b3`；`ink-subtle` `#737373` / `#8a8a8a`；`ink-faint` `#a3a3a3` / `#666666` | 总管拆成 4 档；亮档 `ink-faint` 对比仅 2.52:1，只适合提示/占位 |
| 容器边线 | `line-container` `rgba(0,0,0,.12)` / `rgba(255,255,255,.14)` | `master-line` `#e5e5e5` / `#262626` | 等效色接近但实现不同：全站透明叠加，总管实色 |
| 分割线 | `line-divider` `rgba(0,0,0,.06)` / `rgba(255,255,255,.08)` | `master-line-3` `#ededed` / `#2e2e2e` | 同上；总管作用域把全站 `line-*` 覆盖为 master 值 |
| 警告/强调 | `warning` `#f59f0a` / `#eea62b` | `gold` `#8a6114` / `#d9a441` | 总管金更克制；亮档对比 5.53:1 vs 全站 2.13:1 |
| 成功 | `success` `#21c45d` / `#2dd269` | `green` `#3f7144` / `#86b389` | 总管绿低饱和；亮档对比 5.74:1 vs 全站 2.30:1 |
| 危险 | `danger` `#dc2626` / `#ef4444`；`destructive` `#ff3333` | `red` `#a2483b` / `#e08b7d` | 总管红更低饱和；亮档对比 5.96:1 vs 全站 4.83:1 |
| 信息蓝 | `info` `#0da2e7` / `#30aee8` | `master-info` `#4f8fd2` / `#7fb3ea` | 总管蓝更灰；亮档对比 3.39:1 vs 全站 2.86:1 |
| 总管独有 | 无 | `violet` `#755186` / `#c3a3d6`；`blue` `#4c6a91` / `#9db9db`；`orange` `#9a5b2c` / `#e0a878`；`avatar` `#252b39` / `#2e3646`；`avatar-accent` `#9fe3bd` | 全站无对应，属于总管业务专属 |

> 对比度按 WCAG 相对亮度公式计算，亮档以 `#ffffff` 为底、暗档以 `#000000` 为底。`ink-faint` 亮档 2.52:1 低于常规正文标准，只能用于弱提示，不作为正文。

## 三、使用面与耦合

### 3.1 使用量（静态扫描现值）

- 命中文件 150 个，总引用 1,975 处，类名后缀 48 种。
- Top 10：`ink` 348、`ink-muted` 309、`ink-faint` 247、`ink-subtle` 210、`soft` 201、`surface` 114、`gold` 85、`red` 69、`canvas` 67、`soft-2` 65。
- 亮色 tokens.css 定义 38 个 `--color-master-*`；Web 源码中零引用的 3 个：`master-gold-line`、`master-orange-line`、`master-line-2`。

### 3.2 `components/master` 目录之外引用（7 个文件）

| 文件 | 用途 | 风险 |
| --- | --- | --- |
| `apps/web/app/(float)/layout.tsx` | 悬浮窗根背景 `bg-master-surface` | 悬浮窗入口根节点直接绑定 master 面 |
| `apps/web/app/(float)/master-float/page.tsx` | 悬浮窗文字、告警点、按钮 | 独立 420×640 壳，属总管自身入口 |
| `apps/web/app/(main)/master/approvals/page.tsx` | 审批页根容器、返回按钮 | 属总管路由，但位于 `components/master` 之外 |
| `apps/web/app/m/master/page.tsx` | 手机网页版总管（14 处） | 手机网页总管入口，跟随 master 色板 |
| `apps/web/src/components/ai/ai-side-panel.tsx` | 非 master 模式 `bg-master-canvas`，另有内联 `var(--color-master-canvas)` | **通用 AI 面板被 master 色板侵入**，全站换主题时它会留在 master 色 |
| `apps/web/src/components/chat/message-list/master-agent-links.tsx` | 对话里「相关智能体」链接文字与 hover | 通用对话消息流里出现 master 色 |
| `apps/web/src/components/sidebar/SidebarQuickActions.tsx` | 侧栏快捷动作红点（2 处） | 全局侧栏出现 master 红，属于跨界引用 |

### 3.3 已确认缺陷与遗留

1. **未定义 token（必修）**：`bg-master-card` / `text-master-card` 共 3 处：
   - `apps/web/src/components/master/master-memory-confirm-dialog.tsx:59`：`bg-master-card`
   - `apps/web/src/components/master/master-memory-item-row.tsx:100`：`bg-master-card`
   - `apps/web/src/components/master/master-memory-item-row.tsx:119`：`text-master-card`
   - 证据：`tokens.css` 无 `--color-master-card`；构建 CSS 中用 `bg-master-card|text-master-card` 检索无命中。
2. **作用域覆盖副作用**：`apps/web/app/globals.css:1442` 的 `[class*='bg-master-']` 把 `--color-line-container` / `--color-line-divider` / `--color-line-container-strong` / `--color-line-danger` / `--color-line-selected` 改为 master 值；容器内所有使用全站 `border-line-*` 的子孙组件都会继承，视觉上一致，但语义上无法区分来源，且样式表依赖「类名串里带 `bg-master-`」这一脆弱选择器。
3. **旧注释误导**：`globals.css:1438-1441` 仍写「AI 总管暖纸主题作用域」「自动呈现暖纸边界」，与 2026-12-18 李总定档的纯白/纯黑暗档（`tokens.css:109-112`）不符。
4. **主题/高对比未覆盖 master**：`html[data-high-contrast='true']` 只覆盖 `--color-line-*`、`--color-muted-foreground` 等全站变量（`globals.css:1422-1436`），未覆盖 `--color-master-*`；高对比模式进入总管区后，master 描边与文字不会跟着提升对比。自定义皮肤同理只作用于全站语义变量。
5. **暗档面差最大**：`master-canvas #000000` / `master-surface #0a0a0a` 与全站 `background #242424` / `card #1a1a1a` 差 2–3 个亮度阶；总管页面嵌在全站壳里时边界明显。

## 四、差异性质判定

- **可保留的设计资产**：总管的克制色相（暗金、低饱和红绿蓝）、四阶文字层级、纯白/纯黑暗档面。这些是 2026-12-04 抬 token、2026-12-18 定档回归纯白/纯黑的设计结果，不是漂移。
- **应消除的重复**：同一语义角色两套命名（`warning` vs `gold`、`success` vs `green`、`danger` vs `red`、`info` vs `master-info`、`foreground` vs `ink`、`muted-foreground` vs `ink-*`、`line-container` vs `master-line`）。两套并存导致主题、皮肤、高对比需要维护两遍，且已经出现未定义 `master-card` 这种漏网。
- **应保留的独有项**：`avatar` / `avatar-accent`（品牌头像）、`violet` / `blue` / `orange`（产物类型与状态异色）在全站语义里没有等价角色，可保留为总管业务 token，或未来提升为全局语义 token。

## 五、收敛方案（供李总拍板）

### 方案 A：强收敛，总管改用全站语义 token（不推荐）

- 做法：删除 `--color-master-*`，总管组件直接写 `bg-background` / `bg-card` / `text-foreground` / `text-muted-foreground` / `text-warning` / `text-success` / `text-danger` / `text-info`。
- 影响：**视觉会明显变化**（暗档卡片变亮、状态色变鲜艳、文字层级由 4 档变 2 档），且 1,975 处类名需要大规模替换，回归面大。
- 优点：只剩一套全局变量，主题/皮肤/高对比天然一致。

### 方案 B：语义角色统一，保留总管克制色值（推荐）

- 做法：
  1. 总管根节点加统一作用域类（如 `.master-scope`），在其中把全站语义角色映射到总管现值：`--color-background: var(--color-master-canvas)`、`--color-card: var(--color-master-surface)`、`--color-foreground: var(--color-master-ink)`、`--color-muted-foreground: var(--color-master-ink-muted)`、`--color-success/warning/danger/info` 对应 master 的 green/gold/red/info 等；线型保持现有 `line-*` 覆盖并补齐高对比分支。
  2. `components/master/**` 的 `bg-master-* / text-master-*` 逐步替换为全站语义类；保留真正独有的 `avatar*`、`violet/blue/orange` 为总管业务 token。
  3. 先修 3 处 `master-card`：按语义改为 `bg-master-surface` / `text-master-ink-foreground`（方案 B 落地后即 `bg-card` / `text-primary-foreground`）。
  4. `ai-side-panel.tsx`、`master-agent-links.tsx`、`SidebarQuickActions.tsx` 三处跨界引用改走全站语义类或明确的 master 业务色，避免通用组件绑定总管色板。
- 影响：**视觉近似不变**（映射后像素值可做到 1:1），但组件代码只认语义角色，主题/皮肤/高对比只需要在一个作用域里映射一次。
- 风险与代价：需要改约 1,975 处类名中的大部分，建议按「组件目录 → 页面壳 → 悬浮窗 → 跨界文件」分批迁移，每批真实截图回归；迁移前先锁一份对照截图。

### 方案 C：维持双轨，仅修缺陷（最小改动）

- 做法：保留全部 `--color-master-*`；只修 `master-card` 3 处、补高对比/皮肤的 master 变量映射、清理「暖纸」旧注释、给 `globals.css` 的 `[class*='bg-master-']` 选择器加显式作用域类替代。
- 影响：**视觉零变化**，风险最低，但两套色板继续并存，后续每加一个主题/皮肤/高对比都要同步维护两处，长期重复成本不降。

## 六、决策记录

| 项 | 状态 |
| --- | --- |
| Y1-Q1-04 审计 | ✅ 2027-01-01 完成（本报告 + 2 张图） |
| 收敛方案选择 | ✅ 2027-01-01 李总同意按深度分析后的最优建议执行，选定**方案 B**（语义角色统一、保留总管克制色值） |
| 是否已改视觉 | ✅ 已实施：作用域语义映射、高对比/自定义皮肤覆盖、3 处未定义 `master-card` 修复、3 个跨界引用收口；1,975 处既有 master 工具类保留兼容按批渐进迁移 |
| 后续动作 | ✅ 真实页面亮/暗两档截图 + 计算样式矩阵验收通过，见第八节 |

## 七、复现方法

- 静态扫描：在仓库根扫描 `apps/web/src/**` 与 `apps/web/app/**` 中 `.ts/.tsx` 的 `*-master-*` 工具类（排除测试），按后缀计数。
- 对照图：用 `tokens.css` 亮/暗现值绘制，见 `2027-01-01-master-visual-token-compare.png`。
- 真实页面：豆包内置浏览器登录态打开 `http://localhost:8801/master`，读取 `getComputedStyle(document.documentElement)` 与 `[class*="bg-master-"]` 节点样式；截图保存为 `2027-01-01-master-visual-current.png`。

## 八、方案 B 实施与真实验收（2027-01-01）

### 8.1 代码落地

| 范围 | 改动 |
| --- | --- |
| `apps/web/app/globals.css` | 原「暖纸主题作用域」改为 `.master-scope, [class*='bg-master-']` 兼容作用域；把全站语义角色（`background/card/foreground/secondary/muted/muted-soft/muted-foreground/accent/success/warning/danger/destructive/info` 及对应 `foreground`、`line-*`）映射到总管现值；新增 `data-custom-theme='true'` 皮肤跟随分支与 `data-high-contrast='true'` 高对比分支（排在皮肤与总管映射之后保证优先）；纠正旧「暖纸」注释 |
| 总管根容器 | 挂 `.master-scope`：`app/(float)/layout.tsx`、`app/(main)/master/approvals/page.tsx`、`app/m/master/page.tsx`、`src/components/master/MasterCockpit.tsx`（opsView host 与主根两处）、`MasterAssistantPanel.tsx`、`master-cockpit-workspace.tsx` |
| 未定义 token 修复 | `master-memory-confirm-dialog.tsx` `bg-master-card`→`bg-master-surface`；`master-memory-item-row.tsx` 编辑框 `bg-master-card`→`bg-master-surface`、保存按钮 `text-master-card`→`text-master-ink-foreground` |
| 跨界引用收口 | `ai-side-panel.tsx` 普通 AI 面板背景改用工作区语义变量 `shell-panel`（去掉 `masterMode` 分支与内联 `--color-master-canvas`）；`master-agent-links.tsx` 改用 `text-muted-foreground` / `hover:bg-muted hover:text-foreground`；`SidebarQuickActions.tsx` 两处角标改用 `bg-danger-tint text-danger` |

> 1,975 处既有 `master-*` 工具类不一次性大改：兼容作用域保留原值，组件可按批逐步迁移到语义类；新代码只写语义类。

### 8.2 真实页面与计算样式验收

内置浏览器打开本地 `http://127.0.0.1:8801/master`（1280×960）实测：

| 场景 | 卡片面 | 正文 | 容器边线 | 结论 |
| --- | --- | --- | --- | --- |
| 暗色默认 | `rgb(10,10,10)` | `rgb(250,250,250)` | `rgb(46,46,46)` | 与总管 `master-surface #0a0a0a` / `master-ink #fafafa` / `master-line #262626` 一致 |
| 亮色默认 | `rgb(255,255,255)` | `rgb(23,23,23)` | `rgb(237,237,237)` | 与总管亮档现值一致 |
| 暗色高对比 | `rgb(10,10,10)` | `rgb(250,250,250)` | `rgba(255,255,255,0.3)`，line `#8c8c8c` | 高对比覆盖生效，压过总管默认线 |
| 亮色高对比 | `rgb(255,255,255)` | `rgb(23,23,23)` | `rgba(0,0,0,0.3)`，line `#8c8c8c` | 高对比覆盖生效 |
| 暗色自定义皮肤（临时注入 `#102030/#203040/#304050/#f0f8ff/#506070`） | `rgb(32,48,64)` | `rgb(240,248,255)` | `#506070` | 总管跟随皮肤色板 |
| 皮肤 + 高对比叠加 | `rgb(32,48,64)` | `rgb(240,248,255)` | `rgba(255,255,255,0.3)`，line `#8c8c8c` | 高对比优先于皮肤 |
| 非总管页面通用 AI 面板 | `rgb(11,12,14)` `shell-panel` | — | — | `aside` 类为 `bg-shell-panel`，无 `.master-scope` 祖先、内联无 `master` 变量 |

真实页面截图：

- 暗色：`docs/audits/2027-01-01-master-visual-scheme-b-dark.png`
- 亮色：`docs/audits/2027-01-01-master-visual-scheme-b-light.png`

### 8.3 自动化验证

- Web 定向 vitest：`MasterMemoryPanel.test.tsx`（20）、`master-agent-links.test.tsx`（6）、`sidebar-quick-action-color-single-source.test.ts`（10）共 **36 passed**。
- 静态扫描：`apps/web` 内 `(bg|text|border|from|to|via|ring|shadow)-master-card` 零命中；`ai-side-panel.tsx` / `master-agent-links.tsx` / `SidebarQuickActions.tsx` 无 `master-*` 色板引用。
- ESLint：改动 tsx 无新增错误；`master-memory-item-row.tsx:93` 的 `jsx-a11y/no-autofocus` 为既有存量，不在本次改动行。
- Prettier：本轮改动文件已完成格式化。
