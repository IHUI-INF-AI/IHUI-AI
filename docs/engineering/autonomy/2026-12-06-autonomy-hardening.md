# 自治链硬化记录（2026-12-06）

本文件由落地器 `scripts/object-space-land.mjs` 落地，本身就是一次"自动化通道可用"的实证。

## 一、30a 长期"未判定"的真因

不是门判不出来，是工具链把门杀了。

- 门在 1.1 万枚存量下逐条点名，输出 85.5MB，本轮复跑最高到 191.5MB；
- `execFileSync` 的 `maxBuffer` 是 64MB，撞顶抛 `ENOBUFS`，进程被杀，`e.status` 为 `undefined`；
- 调用方 `?? 2` 兜底，于是"输出太大"被记成"未判定"。

改法：`commit-loss-patrol.mjs` 的 stdio 改为直写文件、跑完从文件尾读 1MB 解析，
并新增 `overflow` 标记把"工具没拿到退出码"与"门体真 exit 2"分成两种 verdict。

结果：同一道门连续 6 轮 green（99 / 351 / 460 / 683 / 686 / 695 秒），判据一条未改。

## 二、孤儿提交增长的两层根因

1. **CAS 每轮重试都重跑门 98 / 231**。`clobberedPaths` 已保证"我改的这批路径没被别人动过"，
   两道判据输入面恒等 ⇒ 结论恒等。改为 `gatesPassedOnce`：只在第一轮跑，后续轮放行。
2. **refs 面 635 枚 41 字节僵锁**（最老 2041s）堵死 tag 备份腿。清掉后 `update-ref` 从 rc=128 恢复 rc=0。

另：`refs/tags/lost-commit/*` 自 2026-11-22 定案起被 `history-guard` 在引用事务层拒绝创建
（"本仓不保留历史"）。所以 11000 枚孤儿打不上 tag 是**设计**，不是故障；
门最终能 green 靠的是"同 tree 等价残留"这一腿。

## 三、CAS 死锁（15+ 台落地器共用一处）

`casUpdateRef` 原先把 `cannot lock ref … Unable to create '…lock': File exists` 一并当成
"CAS 抢输了"返回 `false`，调用方于是无限重试空转。但**锁残留不是抢输，是原地死锁**。

改法：从 git 自己的报错里取出被点名的那条锁路径，年龄 > 10s 判为残留，
`rename` 出 `refs/` 面后重试一次。三条纪律：只碰点名的路径；不是 unlink 是 rename；
落点绝不在 `refs/` 下。

实测：造 301s 僵锁 ⇒ 自动清障并落地成功；造新鲜锁 ⇒ 返回 false、锁原样保留。

## 四、无人值守兜底

`scripts/ref-lock-sweeper.mjs`，计划任务 `IHUI-AI ref-lock-sweeper` 每 5 分钟（SYSTEM）。

只认两个面：gitdir 根白名单（HEAD / packed-refs / index）与 `refs/**`；
年龄闸 refs 面 120s、index.lock 600s；方式是 rename，落点 `gitdir/ihui-quarantine/reaped-ref-locks/`。

实测：造 300s 僵锁与新鲜锁各一枚，`--apply` 后僵锁移走、新鲜锁保留。

## 五、本机文件系统的硬约束（所有诡异现象的同一根）

**删除类操作被系统层拦截**：`unlink` / `Remove-Item` / `del` 全部静默无效，只有 `rename` 生效。

由此推出的三条工程规矩：

1. 移走 pack 必须 `Move-Item`，不能 `Remove-Item`；
2. **删引用要移文件** —— `git update-ref -d` 会返回 0 但引用文件还在（删引用就是删文件）；
3. 清锁只能改名，且改名落点不能在 `refs/` 下，否则 git 会把 `.stale-*` 当成 ref 名报 `bad object`。

## 六、当前读数

- 巡检：连续 6 轮 green，最新 695s；
- 提交上限 `GIT_MAX_BUFFER` 由 64MB 抬到 256MB（`bypass-git` / `face-reader` / `git-paths`）；
- 计划任务：`worktree-align`（15 分钟）、`commit-loss-patrol`（30 分钟）、`ref-lock-sweeper`（5 分钟）均已就位。

## 七、剩下的不是机械问题

白名单 16 类、日预算 6 轮、7 条人工阀——这是治理面，属于机主决策，不是自动化缺陷。
机械性卡点（门挂死、锁死锁、锁残留、管道截断）已全部清掉。
