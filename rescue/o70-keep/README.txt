O70 交接包（2026-12-09，MainAgent 会话产出）

背景：本会话完成 O70（总管 async 派发扩到多智能体），但提交时发现仓库同时存在另一个
并发写者（提交者 "智汇AGI社区"，已于 18:12 提交 O71 并持续跑 git-sync-converge 合并
origin/main，留下 342 tracked + 497 untracked 脏树，并把 gate 注册 JSON 改成 R13 粘连
导致 gate89 恒红）。为避免双写者撞车覆盖，O70 不在本会话硬提交，改由并发主线收编。

本目录 4 个文件是 O70 的最终产物，可直接覆盖到对应目标路径后，由主线统一提交：

  ops.py                              -> apps/ai-service/app/services/master_tools/ops.py
  test_master_ops_async_dispatch.py   -> apps/ai-service/tests/test_master_ops_async_dispatch.py
  2026-12-09-o70-async-multi.md       -> docs/acceptance/2026-12-09-o70-async-multi.md
  pnpm-lock.yaml                      -> pnpm-lock.yaml   （仅含 ssh2/@types/ssh2 记账修复；若主线已修 lock 则勿覆盖）

验证结论（本会话实测）：
- py_compile 0 错、ruff 0 错
- test_master_ops_async_dispatch 4 passed（含新增 multi async 用例）
- 全量 master 套件 185 passed（1 例 registry 存量红，与 O70 无关）
- 验收自检 AI-SUPER-APP-ACCEPTANCE state=ok

改动要点：ops.py 的 _dispatch 在 multi 分支加 async 腿（后台 task + 立刻返回 queued runId），
_dispatch_multi 新增可选 run_id 入参复用 runId，async 参数说明从「只对 single」放开到 multi。
