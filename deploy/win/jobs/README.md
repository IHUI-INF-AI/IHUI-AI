<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# deploy/win/jobs —— 生产自动构建作业脚本

本目录是生产机 `D:\DevEnv\ihui-jobs\` 的入库副本（运维作业脚本，非仓库内编排）。

## 背景（2026-12-11 立）

生产上存在三个目录，职责必须分清，否则会出现「部署出去的代码落后于仓库」：

| 目录 | 职责 |
| --- | --- |
| `D:\IHUI-AI` | **真正的构建源**：`next build` 在这里跑，读的是它的**工作树** |
| `D:\DevEnv\ihui-prod` | 部署外壳：只放 `.next-blue` / `.next-green` 与 node_modules，不参与构建 |
| `D:\DevEnv\ihui-jobs` | 本目录脚本的运行位置：定时构建、对齐、日志 |

历史故障：`D:\IHUI-AI` 的 HEAD 已含修复，但工作树里的文件还是旧版（`git diff HEAD` 有 346 处差异）。构建读工作树 → 产出旧代码 → 守护自动部署把线上从 8/8 退成 7/8。

## 两个脚本

### `align-worktree-head.ps1`

把 `D:\IHUI-AI` 工作树对齐到当前 HEAD。**只补不删**：

- 跳过 `git diff --name-status HEAD` 里的 `A`（新增未提交）文件，避免删掉别人刚写的东西；
- 被覆盖的文件先备份到 `D:\DevEnv\ihui-jobs\backup\wt-align-<stamp>\`（保留最近 8 份）；
- 逐文件 `git show HEAD:<path> > <path>`（走 cmd 重定向，字节安全，避免 PowerShell 转码与 unlink 问题）；
- 索引里被标删、但工作树已有内容的文件，用 `git add` 补回索引；
- 结束断言：剩余 `M`/`D` 数量 > 0 时 `exit 27`（显式未达成，绝不静默放行）。

输出：`ALIGN_OK n=<修复数> remain_md=<剩余> backup=<备份目录>`。

### `auto-build.ps1`（v3.1）

生产定时构建入口，被 `IHUI-DEPLOYLOOP` 服务（`auto-deploy-loop.ps1`）与手工部署调用。流程：

1. **构建互斥锁** `D:\DevEnv\ihui-jobs\.build.lock`：独占创建；陈旧锁按「pid 已死」或「超 45 分钟」自愈；拿不到锁输出 `BUILD_LOCKED` 并 `exit 28`（下一轮重试，绝不死等）。
2. `git rev-parse HEAD` 打印本次构建基线。
3. **调用 `align-worktree-head.ps1`**：非 0 即 `exit 26` 中止——**构建源没对齐就不构建**，从根上杜绝「用陈旧工作树构建」。
4. `normalize-app-index.ps1` + robocopy `packages` 镜像到 `D:\DevEnv\ihui-prod\packages`（因 `node_modules/@ihui/*` junction 指向生产树）。
5. `next build` 输出到**独立目录 `.next-build`**（不再直接写 `.next-deploy`），彻底避开多会话并发构建抢同一目录导致的 `MOVE_FAIL`。
6. 构建成功且 `BUILD_ID` 存在后，**原子替换**：`.next-deploy` → `.next-deploy.prev-<stamp>`（改名失败则 robocopy 空目录清空后 `rd`），再把 `.next-build` 改名为 `.next-deploy`。
7. 清理：`.next-deploy.prev-*` 只留最近 2 份，`.next-build-*` 只留最近 1 份。

输出：`BUILD_OK bid=<BUILD_ID>`；失败分别 `ALIGN_FAIL`(26) / `SYNC_FAIL`(24) / `BUILD_FAIL`(22/23) / `SWAP_FAIL`(25)。

## 接线与验证

- 服务：`IHUI-DEPLOYLOOP` → `D:\DevEnv\ihui-jobs\auto-deploy-loop.ps1`，每 ~2 分钟轮询、60 分钟节流；消费 marker 后调用本目录 `auto-build.ps1`，再蓝绿换位。
- 手工验证：
  ```powershell
  pwsh -File D:\DevEnv\ihui-jobs\align-worktree-head.ps1
  pwsh -File D:\DevEnv\ihui-jobs\auto-build.ps1
  ```
- 部署产物到蓝绿槽：`deploy-next-deploy.ps1`（本目录脚本，拷到 `D:\DevEnv\ihui-prod\deploy\tmp\` 执行；源固定 `.next-deploy`，先校验 `css_minh8`、`routes-manifest`、`/edu/courses→/learn`，再逐槽停服→镜像→写 `IHUI_BUILD_SHA`→起服→探活，最后写三处 bluegreen active）。
- 公网验收探针：agent workspace 的 `probe-ux15.cjs`，8 项断言（收起条 241 高、`inside=true`、刷新回完整面板等）。

## 注意

- 本机与生产都有多个 agent 会话会自行起 `next build`；本锁只约束走 `auto-build.ps1` 的构建。改/建/装前先查进程与 `.next-*` 目录占用。
- `next build` 会往 `apps/web/tsconfig.json` 的 `include` 追加 `.next-build/types`，属正常行为；下一轮 `align-worktree-head.ps1` 会把它还原成 HEAD 版，无累积。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
