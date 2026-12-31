<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->


# 远端一致性规范（origin / GitHub）

> Gitee 已彻底弃用并从项目移除；当前唯一生产远端为 `origin`（GitHub），不再维护 `gitee` 或其它镜像远端。

## 1. 判定

一次“推送 / 收尾 / 完成”只有一个硬判据：

```text
local HEAD == origin/main
```

- 两个 sha 逐位相等，才算同步。
- `behind`（远端有本地没有的提交）、`ahead`（本地有远端没有的提交）、`diverged`（两边各有独有提交）都不算完成。
- 远端分支缺失、remote 未配置、网络不可达、对象补不齐，都不得记绿。

## 2. 唯一收尾出口

```bash
node scripts/git-push-converge.mjs --branch main
```

该器默认只处理 `origin`，逐仓推送/核验，最后调用 `check-remote-parity.mjs` 做逐 sha 复核；不一致即 exit 1。
显式 `--remotes=` 只允许用于特殊排障，不应写入日常发版流程。

## 3. 只读复核

```bash
node scripts/check-remote-parity.mjs --branch main
```

退出码：

- `0`：本地与 origin/main 逐 sha 相等。
- `1`：不一致（behind / ahead / diverged / 分支缺失 / remote 未配置）。
- `2`：未判定（网络不可达 / fetch 补对象失败 / 本地 HEAD 读不出）。

## 4. 出现分叉时的处置

1. 先 `git fetch origin main` 取真 tip。
2. 用 `git merge-tree --write-tree --messages HEAD origin/main` 在对象层试合并；有冲突就停，禁止硬合并。
3. 无冲突才用 `git commit-tree` 造合并提交，`git update-ref` 带旧值 CAS 推进本地 `main`。
4. 再跑 `git-push-converge --branch main`，推成功并复核相等后，才可宣称完成。

禁止 `git push --force` / `--force-with-lease` 作为常规收尾；禁止用 `reset --hard`、`pull --rebase` 处理分叉（历史事故见 `AGENTS.md`）。

## 5. 明确禁止

- 禁止未推送到 origin 就宣称“已推送 / 已完成”。
- 禁止用其它远端或旧 Gitee 链接替代 origin 作为权威源。
- 禁止跳过 `check-remote-parity` 后口头报完成；若门禁不可用，必须明确报“未判定”，不得报绿。

## 6. 门禁接线

| 入口 | 作用 |
| --- | --- |
| `scripts/git-push-converge.mjs` | 推送后强制调用 `check-remote-parity`，不一致 exit 1 |
| `scripts/check-remote-parity.mjs` | 本地与 origin 逐 sha 同源判据，支持 `--self-test` |
| `scripts/check-push-sync.mjs` | 提交前 origin 同步兜底 |
| `scripts/guardian-runner.mjs` 门 29 | 提交前提示 origin 同步口径 |

## 7. 历史说明

早期曾同时维护 origin 与 Gitee 双远端；Gitee 仓库已于 2026-12-31 删除，主链路统一收敛到 GitHub 单远端，相关脚本、CI、下载与文档均已同步清理。
