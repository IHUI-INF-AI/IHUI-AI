评测两件套 + 门 312 存量修复 —— 成品交接包（2026-12-09）

背景：以下改动均已实现并通过真实验证，但提交被同机另一个豆包会话反复打断——
它每几分钟把移动端文件塞进索引，isolated 的私有索引内容护栏每次都正确拒绝
（护栏在防"带入别人未提交的半成品"，不是本批代码有问题）。故冻结于此。

═══════════ 一、文件与目标路径 ═══════════

check-acceptance-assets.mjs          → scripts/check-acceptance-assets.mjs（修门 312：接判面层）
task-golden-cases.json               → scripts/evals/task-golden/cases.json（20 条真实任务黄金集）
score-task-golden.mjs                → scripts/evals/score-task-golden.mjs（规则打分器，--check / --answers）
task-golden-scorer.test.mjs          → scripts/tests/task-golden-scorer.test.mjs
run_memory_quality.py                → scripts/evals/run_memory_quality.py（五维离线评测入口）
test_memory_quality_eval_offline.py  → apps/ai-service/tests/test_memory_quality_eval_offline.py
memory-quality-2026-12-09.json/.md   → docs/engineering/evals/

═══════════ 二、验证证据（已真跑现读）═══════════

- node scripts/evals/score-task-golden.mjs --check → 合格 20 条，exit 0
- node --test scripts/tests/task-golden-scorer.test.mjs → 6 passed / 0 fail
- 三态退出码实测：无回答 exit 2（未判定）；违规回答 exit 1，精确报「缺免费 / 禁建议购买」
- pytest test_memory_quality_eval_offline.py → exit 0
- python scripts/evals/run_memory_quality.py → exit 0，五维齐全，离线综合分 1.00（内存存储 + 词袋伪向量，非生产向量库）
- node scripts/check-acceptance-assets.mjs --staged → state=ok face=staged，33 报告 / 4 引用 / 0 缺失
- node scripts/check-gate-body-direct-run-coverage.mjs --staged → ✅ 已覆盖 307（修前 306，门 312 由红转绿）

═══════════ 三、一键入库（并发收尾后）═══════════

先确认另一个对话已停（HEAD 一分钟内不再变），在仓库根执行：

git add scripts/check-acceptance-assets.mjs
node scripts/check-immutable-guard.mjs --sign-staged --subject "fix(gates): 门体接判面层 + feat(evals): 黄金集与记忆质量评测接入" --reason "门312要求注册门接判面层：本门补 import selectFace 并等价替换手工面判定，判据语义不变" --paths scripts/check-acceptance-assets.mjs

把输出里以 immutable-exempt 开头的两行原样带进提交信息，然后：

node scripts\isolated-git.mjs commit -m "<subject + 两行 immutable-exempt>" -- scripts/check-acceptance-assets.mjs scripts/evals/task-golden/cases.json scripts/evals/score-task-golden.mjs scripts/tests/task-golden-scorer.test.mjs scripts/evals/run_memory_quality.py apps/ai-service/tests/test_memory_quality_eval_offline.py docs/engineering/evals/memory-quality-2026-12-09.json docs/engineering/evals/memory-quality-2026-12-09.md

若本包副本与工作树不一致，先用副本覆盖上述目标路径再执行。

═══════════ 四、补充（2026-12-09 20:15 实测）═══════════

本批另试过项目自带的 `scripts/object-space-land.mjs`（对象空间落地，commit-tree 直落）。
结果：同时有 3 个落地进程互等 `object-space-land.lock`，内部门（悬空导入，默认 10 分钟）
超时后锁未释放，HEAD 静止但产物未落地。结论与第三节相同——
**必须等另一个会话彻底停下、无并发落地进程后，再用第三节命令或落地器执行一次。**
落地器用法（备选）：
  LAND_PATHS="<八条路径;分隔>" LAND_MSG="<提交信息>" node scripts/object-space-land.mjs

