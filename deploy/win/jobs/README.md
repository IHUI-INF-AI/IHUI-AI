<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# deploy/win/jobs —— 生产自动构建作业脚本

本目录是生产机 `D:\DevEnv\ihui-jobs\` 的入库副本（运维作业脚本，非仓库内编排）。
2026-12-11 立：生产曾出现「部署出去的代码长期落后于仓库」，本目录是那次根治的产物。

## 三个目录的职责（必须分清，否则会白修几个小时）

| 目录 | 职责 |
| --- | --- |
| `D:\IHUI-AI` | **真正的构建源**：`next build` 在这里跑，读的是它的**工作树** |
| `D:\DevEnv\ihui-prod` | 部署外壳：只放 `.next-blue` / `.next-green` 与 node_modules，不参与构建 |
| `D:\DevEnv\ihui-jobs` | 本目录脚本的运行位置：定时构建、对齐、日志、备份 |

历史故障：`D:\IHUI-AI` 的 HEAD 已含修复，但工作树里是旧版文件（`git diff HEAD` 有 346 处差异）。构建读工作树 → 产出旧代码 → 守护自动部署把线上从 8/8 退成 7/8。

## 三个脚本

### `align-worktree-head.ps1`

把 `D:\IHUI-AI` 工作树对齐到当前 HEAD。**默认只补不删**：

- 跳过 `git diff --name-status HEAD` 里的 `A`（新增未提交）文件，避免删掉别人刚写的东西；
- 被覆盖的文件先备份到 `D:\DevEnv\ihui-jobs\backup\wt-align-<stamp>\`（保留最近 8 份）；
- 逐文件 `git show HEAD:<path> > <path>`（走 cmd 重定向，字节安全，避免 PowerShell 转码与 unlink 问题）；
- 索引里被标删、但工作树已有内容的文件，用 `git add` 补回索引；
- 结束断言：剩余 `M`/`D` 数量 > 0 时 `exit 27`（显式未达成，绝不静默放行）。

**`-Strict` 开关（2026-12-11 增，v4 收窄）**：生产构建源被当工作区用，堆积过 47 个未跟踪 + 14 个新增半成品（含 `packages/api-client/src/endpoints/subscriptions.ts`、`apps/web/app/(main)/admin/**` 新页）。它们会一起进构建，导致 `Export xxx doesn't exist in target module` 编译失败。`-Strict` 把**`apps/web/` 与 `packages/` 下**未提交的源码类文件（`.ts/.tsx/.js/.jsx/.mjs/.cjs/.css/.scss/.less/.json/.toml/.vue/.svelte`）先备份到 `backup\wt-align-<stamp>\untracked\` 再从工作树移出（staged-A 额外 `git rm --cached`），让构建源严格等于 HEAD。**只处理 web 构建实际会编译的路径**——`apps/desktop`（含 Tauri 自动生成 permissions）、`apps/mobile-rn` 等不参与 next build 的端不碰。**排除**：`.env*`、`public/`、`assets/`、`static/`、`fonts/`、`images/`、`node_modules`、`dist`、`.next*`。

**活跃写入安全阀（v3 增）**：候选文件里若有最近 **5 分钟**内被写过的（有人正在编辑），不抢——输出 `ACTIVE_WRITES n=<n> sample=<...>` 并 `exit 29`，`auto-build.ps1` 转成 `BUILD_DEFERRED_ACTIVE_WRITES` 延后本轮，守护下一轮（~2 分钟）自然重试。备份失败则 `exit 28` 中止。恢复现场：把 `untracked\` 下的文件按相对路径拷回。

输出：`ALIGN_OK n=<修复数> remain_md=<剩余> pruned=<移出数> backup=<备份目录>`；Strict 时另有 `UNTRACKED_PRUNED n=<n> fail=<n> backup=<untracked目录>`。

### `auto-build.ps1`（v3.3）

生产定时构建入口，被 `IHUI-DEPLOYLOOP` 服务（`auto-deploy-loop.ps1`）与手工部署调用。流程：

1. **构建互斥锁** `D:\DevEnv\ihui-jobs\.build.lock`：独占创建；陈旧锁按「pid 已死」或「超 45 分钟」自愈；拿不到锁输出 `BUILD_LOCKED` 并 `exit 28`（下一轮重试，绝不死等）。
2. `git rev-parse HEAD` 打印本次构建基线。
3. **调用 `align-worktree-head.ps1 -Strict`**：非 0 即中止（26/27/28）——**构建源没对齐就不构建**。
4. `normalize-app-index.ps1`。
5. **重建 dist 滞后的 workspace 包**：web 端对这些包走 `package.json exports → dist`，dist 里没有新导出（如 `FOCUS_RING_CLASS`）会让 `next build` 直接失败。逐包比较 `src/` 与 `dist/` 最大 mtime，且**只挑 `main`/`module` 指向 `dist/` 的包**（`main` 指向 `src` 的包如 `ui-react` 由 web 直接编译源码，不需要 dist），用 `scripts/lib/atomic-build.mjs` 重建（有 `scripts/copy-assets.mjs` 时带上 `--copy-assets`），输出 `PKG_REBUILT=a,b SKIP=c:rc`。
6. **robocopy `packages` 镜像到生产树（含 dist）**：`node_modules/@ihui/*` 是 junction 指向 `D:\DevEnv\ihui-prod\packages`，排除项只留 `node_modules .git .turbo`——**不能再排除 `dist`**，否则生产侧 dist 永远落后源码。
7. `next build` 输出到**独立目录 `.next-build`**（不碰 `.next-deploy`），彻底避开多会话并发构建抢同一目录导致的 `MOVE_FAIL`。
8. 构建成功且 `BUILD_ID` 存在后**原子替换**：`.next-deploy` → `.next-deploy.prev-<stamp>`（改名失败则 robocopy 空目录清空后 `rd`），再把 `.next-build` 改名为 `.next-deploy`。
9. 清理：`.next-deploy.prev-*` 只留最近 2 份。

输出：`BUILD_OK bid=<BUILD_ID>`；失败分别 `ALIGN_FAIL`(26) / `SYNC_FAIL`(24) / `BUILD_FAIL`(22/23) / `SWAP_FAIL`(25) / `BUILD_LOCKED`(28)。

### `deploy-next-deploy.ps1`

把 `.next-deploy` 装进蓝绿双槽并切流。先校验产物（`css_minh8`、`routes-manifest`、`/edu/courses→/learn`），再逐槽：停服 → robocopy `/MIR` → 写 `IHUI_BUILD_SHA` → 起服 → 探活 200；最后写三处 bluegreen `active`，并验证 8851/8852/8801 与 `/edu/courses` 的 308。

### `auto-deploy-loop.ps1`

`IHUI-DEPLOYLOOP` 服务的实现（每 ~2 分钟轮询、60 分钟节流、蓝绿换位）。**2026-12-11 改**：不再每轮用内嵌 here-string 重写 `auto-build.ps1`（那会把带「对齐/独立目录/构建锁/dist 重建」的正式版覆盖掉，让线上反复退回陈旧工作树构建）；现在缺失时显式失败并在日志点名，运维从本目录拷入即可。

## 接线与验证

- 服务：`IHUI-DEPLOYLOOP` → `D:\DevEnv\ihui-jobs\auto-deploy-loop.ps1`；消费 marker 后调用 `auto-build.ps1`，再跑 `deploy-main.ps1` 换位。
- 手工验证：
  ```powershell
  pwsh -File D:\DevEnv\ihui-jobs\align-worktree-head.ps1 -Strict
  pwsh -File D:\DevEnv\ihui-jobs\auto-build.ps1
  pwsh -File D:\DevEnv\ihui-prod\deploy\tmp\deploy-next-deploy.ps1
  ```
- 公网验收探针：agent workspace 的 `probe-ux15.cjs`，8 项断言（收起条 241 高、`inside=true`、刷新回完整面板等）。

## 实测记录（2026-12-11）

- 01:41 / 01:52：v3.1 两轮 `BUILD_OK`（`_88h3mtYJYLZVB9InbNXM` / `SUjWxxPnVmsINqhyWobyt`），部署后公网 8/8。
- 02:17–02:23：守护连续 3 次 `BUILD_FAIL`，根因 = `@ihui/design-tokens` 的 dist 缺 `FOCUS_RING_CLASS`（src 已更新、dist 未重建，且 robocopy 排除了 dist）。
- 02:27：v3.2 加 dist 重建 + dist 镜像后仍失败，根因升级为 62 个未提交半成品进构建（`packages/api-client` 缺导出）。
- 02:48：v3.3 加 `-Strict` 净面化，`UNTRACKED_PRUNED n=62` → `BUILD_OK bid=H403O4cG6QAVwSJBejygY`（36.3s 编译），部署后公网探针 8/8。
- 03:06–03:08：**守护自动闭环跑通**（无人工介入）：`构建 c89dbe3b9c` → `BUILD_OK bid=cv4hqqGx_eOeXjq9Ud4q1`（90s）→ `上线成功`，marker 自动更新为 `c89dbe3b9c`，active=green，双槽 200；公网探针 8/8。
- 03:30 起 v4/v3.5：安全阀实测两次——先是 Tauri 自动生成 permissions 误报（收窄清理面到 `apps/web`+`packages` 解决），随后 `ACTIVE_WRITES n=3` 命中另一个会话正在写的 `master-pane-handle.tsx` / `use-master-memory.ts` / `use-master-persona.ts`，按设计延后构建（`BUILD_DEFERRED_ACTIVE_WRITES`），不抢文件。

## 注意

- 本机与生产都有多个 agent 会话会自行起 `next build`；本锁只约束走 `auto-build.ps1` 的构建。改/建/装前先查进程与 `.next-*` 目录占用。
- `next build` 会往 `apps/web/tsconfig.json` 的 `include` 追加 `.next-build/types`，属正常行为；下一轮 `align-worktree-head.ps1` 会把它还原成 HEAD 版，无累积。
- `-Strict` 会移出别人的未提交工作（有完整备份）。生产构建源不该被当工作区用——需要现场改代码应在开发机改并提交，而不是在 `D:\IHUI-AI` 直接写。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
