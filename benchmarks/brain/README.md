<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 脑力榜（W1-2）

同一批 35 条编码任务、同一套 CLI/工具面，串行比较三个在架模型档位。目标不是选“最强聊天模型”，而是回答一个更窄的问题：**换掉推理大脑后，端到端编码任务通过率会怎么变。**

## 组成

- `openai_shim.mjs`：把 OpenAI Chat Completions 协议映射到 ai-service 的 `/api/llm/complete`。只监听 `127.0.0.1`，令牌只从 `IHUI_BENCH_TOKEN` 读，不写进仓库。
- `run_matrix.mjs`：串行跑 `BENCH_MODELS` 里的每个模型；**每个模型自动建独立 HOME**（`home-<slug>`），把 `settings.json.defaultModel` 钉成该模型，再调一次 `benchmarks/run.mjs`，逐档写 `reports/raw-<slug>.json`，汇总成 `reports/brain-<date>.json/.md`。
- `merge_reports.mjs`：把并行分组跑出的多份报告合并成一份完整报告（任务不重复、通过判定不重算）。
- `paired_compare.mjs`：同题对照，输出 `bothPass / primaryOnly / backupOnly / bothFail` 四格、通过率差（百分点）和 McNemar 精确检验 p 值。
- `home/.ihui/settings.json`：基础隔离 HOME 的 CLI 全局配置，指向 shim；不碰用户真实 `~/.ihui`。

## 前置

1. 轻量 LLM-only 服务在 `127.0.0.1:8805` 健康（不启动 DB/后台守护；`llm_only_app.py` 只挂 LLM 路由）。主仓 8803 会被并行工作树重启，不拿来当基准上游。
2. 启动桥（PowerShell，令牌不落盘）：

```powershell
$env:IHUI_BENCH_TOKEN = (Get-Content "$env:TEMP\ihui_bench_admin.jwt" -Raw)
node C:\IHUI-AI\benchmarks\brain\openai_shim.mjs
```

3. CLI 源码入口用可运行的 tsx（本机 `C:\IHUI-AI` 自带 tsx 损坏时）：

```powershell
$env:IHUI_CMD = 'node C:\IHUI-AI\benchmarks\brain\node_modules\tsx\dist\cli.mjs C:\IHUI-AI\apps\cli\src\index.ts'
$env:BENCH_HOME = 'C:\IHUI-AI\benchmarks\brain\home'
$env:BENCH_SKIP_LOGIN = '1'
```

## 跑法

完整三档 × 35 条：

```powershell
node C:\IHUI-AI\benchmarks\brain\run_matrix.mjs
```

冒烟只跑指定任务：

```powershell
$env:BENCH_TASKS = '01-fix-sum-off-by-one,12-feat-stats'
$env:BENCH_MODELS = 'agnes/agnes-3.0-flash,nvidia/nvidia/nemotron-3-ultra-550b-a55b'
node C:\IHUI-AI\benchmarks\brain\run_matrix.mjs
```

模型选择以独立 HOME 的 `settings.json.defaultModel` 为准；`BENCH_MODEL` 同时显式传 `-m`，日志首行 `[MODEL]` 会打印实际选择。只设 `-m`、不换 HOME 时，实测 CLI 可能仍读基础 HOME 的默认模型，串行批量会静默跑成 Agnes。

长跑建议加 `BENCH_CHECKPOINT`（逐任务落盘）：进程被系统或外部清理杀掉后，用同一条命令重跑会只补未完成任务。并行分组时每组给独立检查点文件，避免互相覆盖。

```powershell
$env:BENCH_CHECKPOINT = 'C:\IHUI-AI\benchmarks\brain\reports\checkpoint-minimax.json'
node C:\IHUI-AI\benchmarks\run.mjs --task 01-fix-sum-off-by-one,02-fix-reverse-words
```

## 指标

- `passRate`：verify 通过数 / 总 trial。
- `avgIterations`：CLI `complete` 事件里的迭代轮数均值。
- `avgPromptTokens`：每次 trial 的 prompt token 均值；**这是多轮累计，不是单次 15.7k**。
- `p50WallMs / p95WallMs`：agent 进程墙钟，不含准备与 verify。
- `infraFails`：agent 非零退出 / stopReason=error / 超时；`capabilityFails`：agent 正常结束但 verify 失败。
- 失败明细逐条带 `class`，infra 不混进能力分。

## 已测成本

2026-12-03 四组 35 条全量：Agnes 1,446,918 prompt tokens；Nemotron 2,222,504；
Minimax 带 fallback 1,826,843；Minimax 禁 fallback 901,112。早期按 2 条高迭代冒烟估的
880 万–1,100 万已作废——冒烟样本迭代轮数偏高，不能直接乘 35。
W1-3b 整改后备档 = `nvidia/nvidia/nemotron-3-ultra-550b-a55b`（35 条 17/35，与 Agnes 持平）。

早期 3 档 × 2 条冒烟的 avgPromptTokens：agnes 84,744 / minimax 106,696 / llama 74,634；冒烟样本迭代轮数偏高，不能直接乘 35。

## 已知噪声

- 任务夹具自带 provenance 零宽字符；模型把尾注拼进代码会触发语法错，属 capability，不是 infra。
- CLI 在非 git 工作区做 security scan 时可能以 1 退出，但文件已写完且 verify 通过；报告仍以 verify 为准。
- 免费池 429/配额耗尽按 infra 单列，不调低能力分。
- Llama 兜底档被 Cloudflare Workers AI 429 挡住时，combo 会降级到 Agnes；桥日志会显示 `req=@cf/... actual=agnes-...`。这种 0 分是 infra，不是 Llama 能力 0 分；额度未恢复前不出 Llama 结论。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
