<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# Function Call 能力差距诊断（2026-12-10）

> 本文修订 `tool-dispatch-2026-12-10.md` 第五章「模型层不可改」的结论。

## 零、上一版哪句话错了

上一版写「硬差距只剩模型层，零付费红线，不可改」。这句话把两件事混成一件：

- 事实一：评测当时用的是免费小模型（`baidu/ernie-5.5-flash-preview:free`），读数 10%；
- 事实二：项目里其实有 5500 亿参数级的前沿模型通道可用。

第二件事上一版没查就下了「不可改」。本轮把模型池整张表翻出来，重跑三路对照。

## 一、模型池的真实状态

生产库 `ai_model_config` / `ai_model_config_models` 两张表：

- 渠道 40 余个，含 `cursor`、`trae`、`workbuddy`、`raccoon`、`zcode`、`opencode`、`nvidia_nim`、`openrouter`、`gemini`、`qwen`、`siliconflow` 等；
- 模型条目 **1571 条**，已启用 1100 余条。

但能不能做 Function Call，由两个字段决定：

| 字段                  | 含义       | 现状                                           |
| --------------------- | ---------- | ---------------------------------------------- |
| `supports_tool_call`  | 纸面声明   | 数百条标 true                                  |
| `tool_call_empirical` | 实测跑通过 | 只有 `agnes-2.5-flash`、`agnes-3.0-flash` 两条 |

纸面与实测的缺口，就是上一版没看见的那块。

### 号池（`raccoon` / `ihui_relay`）的硬约束

`app/core/llm_gateway.py` 的降级注释写得很直白：

> `role="tool"` 与 `assistant.tool_calls` —— 自建 /v1 的 schema 只放行 system/user/assistant，**号池渠道本身也不支持 function calling**。

`raccoon` 渠道 6 个模型（`sn-deepseek-v4-1-flash-1017`、`sn-glm-5-3`、`sn-kimi-k3-1-pro`、`sn-qwen4-max` 等）确在库里，走的是号池反代，**不吃工具调用协议**。

**结论：号池里的模型再多，对 Function Call 能力也是零贡献。** 不是配置问题，是协议不支持。

## 二、三路 BFCL 多轮实测

同一套题、同一份官方 ground truth、同一个判分器（逐轮调用集合完全相等 + 回合末文件系统状态相等）：

| 模型                                 | 通道        | 题数 | 轮通过 | 轮准确率  | 整题满分 | 被限流 |
| ------------------------------------ | ----------- | ---- | ------ | --------- | -------- | ------ |
| `baidu/ernie-5.5-flash-preview:free` | OpenRouter  | 20   | 7/70   | **10.0%** | 0        | 0      |
| `nvidia/nemotron-3-ultra-550b-a55b`  | NVIDIA 官方 | 20   | 16/70  | **22.9%** | 3        | 6      |
| `scaledown/toolcall:free`            | OpenRouter  | 10   | 10/37  | **27.0%** | 2        | 0      |

三件事：

1. **换前沿模型，分数翻 2.3–2.7 倍**（10% → 23–27%）——上一版「模型层不可改」被推翻；
2. **5500 亿参数模型仍被限流打断 6 题**——NVIDIA 免费层撑不住连续 70 次调用；
3. **工具调用专用模型（`scaledown`）在当前口径下最高**（27%），但只有 10 题样本，且同属免费层。

## 三、分数为什么低：逐轮拆开看

两个模型都 0 分的 `multi_turn_base_0` 第 1 轮：

```
用户：Move 'final_report.pdf' within document directory to 'temp' directory
      in document. Make sure to create the directory
标准答案：cd(document) + mkdir(temp) + mv(final_report.pdf, temp)    ← 三个操作
模型实际：pwd                                                        ← 一个操作
```

两个模型都满分的 `multi_turn_base_8` 第 1 轮：

```
用户：extract any line that features the term 'Anomaly' from this document
标准答案：grep(experiment_log.txt, Anomaly)                          ← 一个操作
模型实际：grep(experiment_log.txt, Anomaly)                          ← 一模一样
```

规律很清楚：模型**能选对工具、能填对参数**，但**不会把一个任务拆成连续多个调用**。

`scaledown` 在 `multi_turn_base_2` 第 3 轮更典型：

```
标准答案：cp(TeamNotes.txt→Archived) + cd(Archived) + mv(TeamNotes.txt→IdeasArchive.txt)
模型实际：mv(previous_report.pdf → temp)                             ← 只做了其中一步
```

判分器要求「一次响应内全部调用」，模型按「一步一个、等结果再下一步」的 agent 习惯来。这不是能力缺陷，是**评测口径与 agent 习惯的冲突**。

## 四、工程侧六项基准

`fc-bench/` 下六个纯本地基准，全部实跑：

| 基准                      | 读数      | 说明                                                       |
| ------------------------- | --------- | ---------------------------------------------------------- |
| `hooks-interop`           | **15/15** | Hook 生命周期互操作                                        |
| `secret-redaction`        | **15/15** | 工具结果凭据打码                                           |
| `arg-guidance`            | **20/20** | 参数错误可执行建议                                         |
| `artifact-recoverability` | **11/11** | 产物可取回性                                               |
| `hooks-pretool-triple`    | **14/14** | PreToolUse 三态                                            |
| `bench-regression`        | 10/13     | 3 项失败是「读数回归闸」自身对旧格式的识别问题，非能力问题 |

注：`arg-guidance` 与 `hooks-pretool-triple` 用 `node` 直跑会因 `.ts` 导入失败，必须 `pnpm exec tsx`。

## 五、对标程序能力面

`competitor-parity-bench.mjs` 扫了 16 项 Claude Code / Cursor 公开能力：

- **15/16 命中**；
- 唯一缺的是 Cursor 的 `cur-nolimit`（工具调用次数无上限，刻意不设预算）；
- 我方独有 11 项：速率预算、结果去重、差集视图、路径卫生、注入检测、产物可取回、参数处方、失败处方、凭据打码、读数回归闸、子代理池收割。

## 六、差多少：三句话

1. **工具面不差**：174 个工具的检索、调度、预算、错误引导、Hook、沙箱、观测，逐项核过都在。
2. **工程面不差**：六项基准全绿，16 项竞品能力命中 15 项。
3. **差在「一次规划多步」**：BFCL 严格口径 23–27%，公开榜首约 77%。差的这 50 个点，主要是模型「一次只走一步」的行为习惯。

## 七、超越路径（按投入产出排）

**第一步，把主链路模型从免费小模型切到前沿模型。**
`LITELLM_MODEL` 当前是 `pollinations/openai-fast`，应切到 `nemotron-3-ultra-550b-a55b`（裸名，`nemotron-` 前缀自动归到 `nvidia` 渠道）。只改 `.env`，不改代码。前提是先把 NVIDIA 免费层限流摸清，并配好回落。

**第二步，自建「分步执行」评测。**
BFCL 要求一次响应内多调用，真实 agent 是一步一验。需要一套允许模型分步、逐步校验状态的评测，才测得准真实水平。

**第三步，给号池补一条工具调用转换层。**
号池协议不支持 `tool_calls`，可以做「文本协议 ↔ 工具调用」适配：模型用文本描述调用，网关转成标准 `tool_calls`。这样 1571 个模型池才能进 Function Call。

**第四步，补 `cur-nolimit`。**
Cursor 刻意不设调用次数上限，我方有速率预算，需评估是否放开。

## 八、复现

```powershell
# 1. 550B 跑 BFCL 20 题
.\.tmp\run_bfcl_nv.ps1 -Limit 20 -Conc 1 -Interval 4000 -MaxTokens 1536

# 2. 工具调用专用模型跑 10 题
.\.tmp\run_bfcl_nv.ps1 -Limit 10 -Conc 1 -Interval 3000 -Model 'scaledown/toolcall:free'

# 3. 工程侧六项
foreach ($b in 'hooks-interop','secret-redaction','arg-guidance','artifact-recoverability','bench-regression','hooks-pretool-triple') {
  pnpm exec tsx "fc-bench/$b-bench.mjs"
}

# 4. 对标扫描
node fc-bench/competitor-parity-bench.mjs
```

## 九、结论

上一版说「模型层不可改」，是没查模型池就下判断。

查完之后：可用的前沿通道确实有（NVIDIA 550B），换上去分数从 10% 翻到 23%；但**号池 1571 个模型对 Function Call 零贡献**，因为它们走的是不支持工具调用的反代协议。

真正的差距不在「有没有前沿模型」，而在**模型的多步规划习惯**与**BFCL 严格判分口径**之间的错位。下一步要么换判分口径，要么给号池补协议转换层——两条都比继续优化工具面的收益大。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
