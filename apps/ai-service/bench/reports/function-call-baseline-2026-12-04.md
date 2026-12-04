<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# Function Call 能力基线（2026-12-04）

本轮先把评测尺子校准，再取四层读数。任务集统一为 `bench/tasks_v1.json`（41 题），不同层各自独立执行。

## 读数总表

| 层 | 执行器 / 测试 | 读数 | 口径说明 |
| --- | --- | --- | --- |
| 判据面 | `--executor golden` | 41/41（100%） | 题目与判据自洽；golden 直接应用参考补丁，0 轮 agent 循环 |
| 检索面 | CLI 六套检索测试 | 27/27 通过 | 中文查询命中、名字归一、错拼建议、相关性下限、揭示预算、响应经济学 |
| 检索质量 | 同上 | hit@1 49/49、hit@5 49/49（均 100%） | 49 条 golden 中文查询；期望工具最低分 13.0（打标签 → git_tag_create），低于 8 的 0 条 |
| 响应体量 | 同上 | 重复检索 474B → 113B（-76%）；部分已揭示 340B、revealed=6 | 同一 query 第二次不再整段重发 schema |
| 链路面 | `--executor stub` | 0/41（设计如此），2 轮/任务、83ms/任务 | stub 只探查目录、不改代码，用来证明循环能走完 |
| 模型面 | `--executor loop_v2 --limit 2` | 0/2，2 轮/任务、p50 318.9s、tokens p50 187.5、tool_calls 1/任务 | 免费通道 pollinations/glm-4.7-flash；模型发出了工具调用但没改对，2 轮收尾 |

## 本轮修掉的评测器缺陷

`_build_stub_llm` 与 `_build_loop_v2_llm` 返回的 `_llm()` 都是窄签名 `(messages, tools)`。loop_v2 后来新增首轮 `tool_choice`（required / 锁到 run_tool_plan），两个执行器每轮都抛 `TypeError: got an unexpected keyword argument 'tool_choice'`：

- stub 档：41 题全部第 1 轮异常，所谓“失败”其实是入口崩溃；
- 真实档：2 题全部第 1 轮异常；
- 11-28 的 `metrics-stub-2tasks-2026-11-28.json` 记的 0/2 同因，历史读数不能当能力。

修复方式：两个包装显式收下 `tool_choice`，真实档原样透传网关；同时保持签名不暴露 `on_chunk` / `**kwargs`，否则 loop_v2 的签名探测会误判支持流式回调与 `_finish_reason_sink`，把不存在的参数塞进来。回归测试 `tests/test_bench_loop_v2_llm_contract.py` 三例钉住：stub 接住 tool_choice、真实档透传、签名保持窄。

## 和 11-28 的对照

| 项 | 11-28 | 2026-12-04 | 判断 |
| --- | --- | --- | --- |
| golden | 41/41 | 41/41 | 稳定，判据面未退化 |
| loop_v2 | 0/41（429/402 限流） | 0/2（免费通道慢、模型改不对） | 仍不可作为能力基线 |
| stub | 0/2（同 TypeError） | 0/41（2 轮正常结束、83ms） | 尺子已修好；0 通过是 stub 设计 |

## 结论

可复现、可进 CI 的基线是前三层：golden 100%、检索 27/27、hit@1 100%、重复检索 -76%。模型面当前不能量化：免费通道 p50 5 分 19 秒/题，且小模型 2 轮就收尾、pytest 未通过。

真正短板不在“会不会调工具”——2/2 题都发出了工具调用；在“改不对 + 收尾过早 + 通道不可回归”。这与能力分析里的判断一致：编排层已第一梯队，模型层受第三方通道约束。

## 复现命令

```powershell
cd apps/ai-service
.venv\Scripts\python.exe -m bench.run_bench --executor golden --report bench/reports/function-call-golden-2026-12-04.md
.venv\Scripts\python.exe -m bench.run_bench --executor stub --report bench/reports/function-call-stub-2026-12-04.md
.venv\Scripts\python.exe -m bench.run_bench --executor loop_v2 --limit 2 --report bench/reports/function-call-loopv2-2-2026-12-04.md
cd ../..
pnpm --filter ihui-cli exec vitest run tests/tool-search-quality.test.ts tests/tool-name-resolve-corpus.test.ts tests/tool-name-suggest-typo.test.ts tests/tool-search-relevance-floor.test.ts tests/tool-search-response-economy.test.ts tests/tool-search-reveal-budget.test.ts
```

## 下一步

- 给 bench 增加 `--model` 透传，固定一条额度稳定、单题 30 秒内的通道，把模型面从“不可测”变成“可回归”。
- 任务集补三类：多工具依赖编排、工具失败后的同轮自愈、长上下文下的工具检索。
- CI 只挂确定性两层（golden + 检索，秒级）；模型面每周人工触发一次，数字进报告。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
