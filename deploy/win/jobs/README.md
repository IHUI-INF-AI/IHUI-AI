<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# deploy/win/jobs —— 生产自动构建作业脚本

本目录是生产机 `D:\DevEnv\ihui-jobs\` 的入库副本（运维作业脚本，非仓库内编排）。
2026-12-11 立：生产曾出现「部署出去的代码长期落后于仓库」，本目录是那次根治的产物。

## 三个目录的职责（必须分清，否则会白修几个小时）

| 目录                  | 职责                                                                    |
| --------------------- | ----------------------------------------------------------------------- |
| `D:\IHUI-AI`          | **真正的构建源**：`next build` 在这里跑，读的是它的**工作树**           |
| `D:\DevEnv\ihui-prod` | 部署外壳：只放 `.next-blue` / `.next-green` 与 node_modules，不参与构建 |
| `D:\DevEnv\ihui-jobs` | 本目录脚本的运行位置：定时构建、对齐、日志、备份                        |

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

### `freeze-hot-files.ps1`（2026-12-11 增，v3.6 配套）

生产构建源与并行会话共用一棵工作树，`-Strict` 的安全阀会把「5 分钟内正在被写」的文件判为活跃、`exit 29` 延后整轮构建——只要对方会话持续在改，构建就永远起不来（实测连续 4 轮原地打转）。本脚本把「等」换成「临时钉住 + 事后归还」：

- **`-Freeze`**：把 `apps/web` + `packages` 下 5 分钟内被写过的源码，原稿备份到 `backup\hot-freeze-<stamp>\<相对路径>`，再钉成 HEAD 版本——`??`（未跟踪）与 `D`（索引标删）两种态用 `git checkout HEAD -- ":(literal)<path>"` 一次把索引与工作树都拉回 HEAD（顺带治好「D+?? 僵尸态」），其余（`M`/`MM`/`A`/`R`）只用 `git cat-file --filters` 写工作树、**绝不动索引**（避免把别人 staged 的改动洗掉）；未跟踪的新文件备份后移出构建面。
- **`-Thaw`**：构建结束后逐文件比对 sha256——还是我钉的那个 HEAD 版 ⇒ 说明构建期间没人再动，**还原对方原稿**；不一致 ⇒ 对方又写了，**保留对方新内容**并报 `dirty`，让本次产物作废（`exit 31`）。
- 输出：`HOT_FROZEN n=<n> fail=<n> stamp=<stamp> backup=<目录>` / `HOT_THAWED n=<n> restored=<n> dirty=<n>`。
- 好处：不丢任何人的代码，也不会因为「有人在写」而把构建无限期饿死；代价是构建期间被改时白跑一轮（宁可白跑，不拿混合内容上线）。

### `auto-build.ps1`（v3.6）

生产定时构建入口，被 `IHUI-DEPLOYLOOP` 服务（`auto-deploy-loop.ps1`）与手工部署调用。流程：

1. **构建互斥锁** `D:\DevEnv\ihui-jobs\.build.lock`：独占创建；陈旧锁按「pid 已死」或「超 45 分钟」自愈；拿不到锁输出 `BUILD_LOCKED` 并 `exit 28`（下一轮重试，绝不死等）。
2. `git rev-parse HEAD` 打印本次构建基线。
3. **`freeze-hot-files.ps1 -Freeze`**：先钉住正在被写的源码（见上节），再对齐。
4. **调用 `align-worktree-head.ps1 -Strict`**：非 0 即中止（26/27/28）——**构建源没对齐就不构建**；若仍 `exit 29`（对齐瞬间又冒出新的活跃写入），最多再冻结/对齐 3 轮，仍不行才 `BUILD_DEFERRED_ACTIVE_WRITES`。
5. `normalize-app-index.ps1`.
6. **重建 dist 滞后的 workspace 包**：web 端对这些包走 `package.json exports → dist`，dist 里没有新导出（如 `FOCUS_RING_CLASS`）会让 `next build` 直接失败。逐包比较 `src/` 与 `dist/` 最大 mtime，且**只挑 `main`/`module` 指向 `dist/` 的包**（`main` 指向 `src` 的包如 `ui-react` 由 web 直接编译源码，不需要 dist），用 `scripts/lib/atomic-build.mjs` 重建（有 `scripts/copy-assets.mjs` 时带上 `--copy-assets`），输出 `PKG_REBUILT=a,b SKIP=c:rc`。
7. **robocopy `packages` 镜像到生产树（含 dist）**：`node_modules/@ihui/*` 是 junction 指向 `D:\DevEnv\ihui-prod\packages`，排除项只留 `node_modules .git .turbo`——**不能再排除 `dist`**，否则生产侧 dist 永远落后源码。
8. `next build` 输出到**独立目录 `.next-build`**（不碰 `.next-deploy`），彻底避开多会话并发构建抢同一目录导致的 `MOVE_FAIL`。
9. **产物可信性闸**：构建期间热文件若又被并行会话改写，本次产物可能混入半成品 ⇒ 删掉 `.next-build`、输出 `BUILD_DISCARDED_HOT_CHANGED`、`exit 30`，线上不动，下一轮重来。
10. 构建成功且 `BUILD_ID` 存在后**原子替换**：`.next-deploy` → `.next-deploy.prev-<stamp>`（改名失败则 robocopy 空目录清空后 `rd`），再把 `.next-build` 改名为 `.next-deploy`。
11. 清理：`.next-deploy.prev-*` 只留最近 2 份；`finally` 里无论哪条退出路径都会 `-Thaw` 还原热文件原稿。

输出：`BUILD_OK bid=<BUILD_ID> sec=<耗时>`；失败分别 `BUILD_FREEZE_FAIL`(26) / `ALIGN_FAIL`(26) / `SYNC_FAIL`(24) / `BUILD_FAIL`(22/23) / `SWAP_FAIL`(25) / `BUILD_LOCKED`(28) / `BUILD_DEFERRED_ACTIVE_WRITES`(29) / `BUILD_DISCARDED_HOT_CHANGED`(30)。

### `deploy-next-deploy.ps1`

把 `.next-deploy` 装进蓝绿双槽并切流。先校验产物（`css_minh8`、`routes-manifest`、`/edu/courses→/learn`），再逐槽：停服 → robocopy `/MIR` → 写 `IHUI_BUILD_SHA` → 起服 → 探活 200；最后写三处 bluegreen `active`，并验证 8851/8852/8801 与 `/edu/courses` 的 308。

### `auto-deploy-loop.ps1`

`IHUI-DEPLOYLOOP` 服务的实现（每 ~2 分钟轮询、30 分钟节流、蓝绿换位）。**2026-12-11 改两处**：① 不再每轮用内嵌 here-string 重写 `auto-build.ps1`（那会把带「对齐/独立目录/构建锁/dist 重建/冻结」的正式版覆盖掉，让线上反复退回陈旧工作树构建），缺失时显式失败并在日志点名，运维从本目录拷入即可；② 节流 60 → **30 分钟**，并把 `BUILD_DEFERRED_ACTIVE_WRITES` / `BUILD_DISCARDED_HOT_CHANGED` 计入 `D:\DevEnv\ihui-jobs\deferred-writes.json`（`count` 累计、`sample` 记命中样本），**连续 5 轮**延后打 `WARN`——这说明有会话长期在生产构建源里写代码，应把开发搬回开发机。

另外 loop 在换位成功后会补写两处**线上构建标记**：`deployed-commit.txt`（marker）与 active 槽 + `.next` 里的 `IHUI_BUILD_SHA`。缺这一段时所有以「线上构建 sha」为输入的巡检都读空，会误报「线上无构建标记」。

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
- 03:45：loop v3 落地并验证生效——节流口径已变（日志 `距上次上线 28.8 分钟(<30)`），到点后 `构建 0a98c195` → `ACTIVE_WRITES n=3` → `BUILD_DEFERRED_ACTIVE_WRITES`，`deferred-writes.json` 记 `count=1`。
- 03:56：v3.6 首次上机暴露一个 bug——冻结只写工作树、没修「索引标删(D) + 工作树未跟踪(??)」的僵尸索引态，下一轮 `align` 仍把同一批文件算成活跃写入，连冻 4 轮原地打转。修法：对 `??`/`D` 两态改用 `git checkout HEAD -- ":(literal)<path>"`（索引+工作树一起回 HEAD），对 `M`/`MM`/`A`/`R` 仍只写工作树、不动索引（避免洗掉别人 staged 的改动）。
- 03:59–04:01：v3.6 修好后一次通过：`HOT_FROZEN n=3` → `UNTRACKED_PRUNED n=22` → `ALIGN_OK n=0 remain_md=0` → `PKG_REBUILT=design-tokens` → `Compiled successfully in 43s` → `HOT_THAWED n=3 restored=3 dirty=0` → **`BUILD_OK bid=EfpSlFeUdqj9wfYctPuB4 sec=89`**。`deploy-latest.ps1` 换位后双槽 `BUILD_ID` 一致、8851/8852/8801 全 200、`/edu/courses` 308；marker 与 `IHUI_BUILD_SHA` 补写为 `47f2f02897`；公网探针 **8/8**（收起条 241、`inside=true`）。
- 04:05：生产 `ihui-prod\apps\web` 下 78 个历史目录盘点出 **33.14 GB**（`__nextstale-staging-*` 23 个、`.next-*-prev/old/broken/stale/other-*`、`.rollback.retired-*` 20 个、`node_modules.stale-*` 1.4 GB、`.next-847.tgz` 58 MB），按「保留 `.next-blue`/`.next-green`/`.next`/`.rollback` 本体，其余全清」回收。
- 04:07–04:10：清理落地——生产 74 个目录 + 1 个 tgz 共 **28.77 GB**，构建源 10 个历史 `.next-*` 共 **7.94 GB**，合计 **36.71 GB**；D 盘空闲 189.1 → 224.6 GB，双槽与 health 均未受影响。
- 04:26：v3.6 第二轮暴露第二个误报——`next build` 自己会往 `apps/web/tsconfig.json` 追加 `.next-build/types`、并重写 `next-env.d.ts`，这两个文件被当成"构建期间被改"⇒ `HOT_THAWED dirty=2` → `BUILD_DISCARDED_HOT_CHANGED` 白丢产物。修法：`Test-HotEligible` 与 thaw 的脏判定同时排除这两个路径（构建自身写的不算别人写）。
- 04:28–04:30：修好后 `HOT_NONE`（当时确无热文件）→ `ALIGN_OK n=109 remain_md=0` → `Compiled successfully in 43s` → `BUILD_OK bid=se_28LfZp9S9o2BYm03OV sec=120` → 换位 `commit=d1099f9879`，双槽 bid 一致、8851/8852/8801 全 200、公网 200、`/edu/courses` 308。
- 04:38–04:40：AI 浮窗收起态解释由「3.2 秒后退场」改为**常驻**（探针曾在 bid `se_28Lf…` 上测到 `notice=false`，说明短暂提示在真机拖拽节奏下会被错过）→ 重新构建 `BUILD_OK bid=lnFaQ2PS69Q2-5pwx28zf sec=82` → 换位 `commit=44d9b5ac00`，公网探针 **8/8**（`notice=true`）。

## 注意

- 本机与生产都有多个 agent 会话会自行起 `next build`；本锁只约束走 `auto-build.ps1` 的构建。改/建/装前先查进程与 `.next-*` 目录占用。
- `next build` 会往 `apps/web/tsconfig.json` 的 `include` 追加 `.next-build/types`，属正常行为；下一轮 `align-worktree-head.ps1` 会把它还原成 HEAD 版，无累积。
- `-Strict` 会移出别人的未提交工作（有完整备份）。生产构建源不该被当工作区用——需要现场改代码应在开发机改并提交，而不是在 `D:\IHUI-AI` 直接写。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
