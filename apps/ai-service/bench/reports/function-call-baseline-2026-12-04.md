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

同批还修了第二个更隐蔽的缺陷：`AgentLoopV2` 构造时没传 `user_role`，默认 0 会被它自己的角色矩阵判定为普通用户，`write_file` / `file_edit` / `run_command` 全部在工具执行前被拒（实测模型发出 `file_edit`，回执是“需要 admin 权限(role >= 1),当前 role=0”，workdir 与 fixture 逐字节相同）。评测执行体已显式传 `user_role=1`，并用 `test_bench_tools_can_edit_files` 钉住“工具真能写盘”。

## 模型面可回归（--model 透传）

`bench.run_bench` 新增 `--model`（也可用 `IHUI_BENCH_MODEL` 环境变量），锁定 loop_v2 的模型通道，不再被默认链里的慢速免费通道拖死。

| 通道 | 读数 | 单题耗时 | 行为 |
| --- | --- | --- | --- |
| pollinations/openai-fast（默认链） | 0/2 | p50 318.9s | 慢，2 轮收尾 |
| agnes/agnes-3.0-flash | 0/5 | p50 12.6s（p90 47.2s） | 快；p50 4 轮/题、12 次工具调用，但读文件后收尾，`calc.py` 与 fixture 逐字节相同 |
| @cf/zai-org/glm-4.7-flash | 0/1 | 408.9s | 6 轮触发 doom loop 检测（连续相同模式） |
| openrouter/qwen3-coder:free | 探测即失败 | 7.9s | 只回文本，tool_calls=0 |

同一题的手工复核：workdir 里 `calc.py` 的 `divide` 仍是 `return a / b`，pytest 报 `ZeroDivisionError`，确认失败原因是“模型没改文件”，不是判据路径或写盘权限（写盘权限另由 `test_bench_tools_can_edit_files` 证明可用）。

模型面的结论因此变得具体：快通道（agnes，单题 12 秒）能发工具调用但不执行编辑；强一点的通道（GLM）会陷入重复调用；OpenRouter 免费档不发工具调用。三者在“单题 30 秒内 + 能改对”这条线上都不达标，这是当前模型层的真实差距，不是评测器能修的。

## 和 11-28 的对照

| 项 | 11-28 | 2026-12-04 | 判断 |
| --- | --- | --- | --- |
| golden | 41/41 | 41/41 | 稳定，判据面未退化 |
| loop_v2 | 0/41（429/402 限流） | 0/2（免费通道慢、模型改不对） | 仍不可作为能力基线 |
| stub | 0/2（同 TypeError） | 0/41（2 轮正常结束、83ms） | 尺子已修好；0 通过是 stub 设计 |

## 结论

可复现、可进 CI 的基线：golden 100%、检索 27/27、hit@1 100%、重复检索 -76%；模型面用 `--model agnes/agnes-3.0-flash` 可在 12 秒/题量到 0/5。

评测器侧的三处缺陷（tool_choice 窄签名、user_role=0、无模型锁定）已修完并钉了 5 个契约用例。修完后“0 分”不再混入尺子故障：模型确实发出了工具调用，但要么读完不编辑、要么重复调用到 doom loop、要么只回文本。

真正短板在模型层：当前可用的免费通道里没有一条同时满足“单题 30 秒内 + 能改对”。这与能力分析一致：编排层第一梯队，模型层受第三方通道约束。

## 复现命令

```powershell
cd apps/ai-service
.venv\Scripts\python.exe -m bench.run_bench --executor golden --report bench/reports/function-call-golden-2026-12-04.md
.venv\Scripts\python.exe -m bench.run_bench --executor stub --report bench/reports/function-call-stub-2026-12-04.md
.venv\Scripts\python.exe -m bench.run_bench --executor loop_v2 --limit 2 --report bench/reports/function-call-loopv2-2-2026-12-04.md
.venv\Scripts\python.exe -m bench.run_bench --executor loop_v2 --limit 5 --model agnes/agnes-3.0-flash --report bench/reports/function-call-agnes-5-2026-12-04.md
cd ../..
pnpm --filter ihui-cli exec vitest run tests/tool-search-quality.test.ts tests/tool-name-resolve-corpus.test.ts tests/tool-name-suggest-typo.test.ts tests/tool-search-relevance-floor.test.ts tests/tool-search-response-economy.test.ts tests/tool-search-reveal-budget.test.ts
```

## 下一步

- 模型面固定 `--model agnes/agnes-3.0-flash` 作为“快速回归尺”（12 秒/题），另找一条“强模型周检尺”，两条都进报告。
- 任务集补三类：多工具依赖编排、工具失败后的同轮自愈、长上下文下的工具检索。
- CI 只挂确定性两层（golden + 检索，秒级）；模型面每周人工触发一次，数字进报告。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
