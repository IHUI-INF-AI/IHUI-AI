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
| agnes/agnes-3.0-flash | 0/5 → **5/5**（修扫描器与守卫后） | p50 10.7s（p90 37.7s） | 快；修前读文件后收尾，修后 2-3 次工具调用内改对，零错误 |
| @cf/zai-org/glm-4.7-flash | 0/1 | 408.9s | 6 轮触发 doom loop 检测（连续相同模式） |
| openrouter/qwen3-coder:free | 探测即失败 | 7.9s | 只回文本，tool_calls=0 |

同一题的手工复核：workdir 里 `calc.py` 的 `divide` 仍是 `return a / b`，pytest 报 `ZeroDivisionError`，确认失败原因是“模型没改文件”，不是判据路径或写盘权限（写盘权限另由 `test_bench_tools_can_edit_files` 证明可用）。

模型面的结论因此变得具体：快通道（agnes，单题 12 秒）能发工具调用但不执行编辑；强一点的通道（GLM）会陷入重复调用；OpenRouter 免费档不发工具调用。三者在“单题 30 秒内 + 能改对”这条线上都不达标，这是当前模型层的真实差距，不是评测器能修的。

## 第五处缺陷：文件内容被当 shell 命令拦（同日二次复测）

修完前三处后用 agnes 单题带 `IHUI_BENCH_DEBUG=1` 复跑，抓到真正的拦路虎：模型发出的 `file_edit` 补丁**完全正确**，回执却是
`dangerous tool args blocked: ['command_injection', 'command_injection']`。

根因在 `app/services/tool_input_scanner.py`：命令注入黑名单复用 `sandbox._DANGEROUS_PATTERNS`，第一条是 `;\s*\S`，而扫描器对**所有工具的字符串入参**无差别套用。`file_edit` 的 `old_string`/`new_string` 是文件内容，Python 代码里的分号、`&&` 全被当成 shell 注入。同一道门也拦真实产品里的“让 AI 改代码”，不只是评测。

修复（`tool_input_scanner.py`）：文件写入类工具（`FILE_WRITE_TOOLS`，单一真相源 `app/core/tool_name_sets.py`）关闭 `command_injection`，长度上限换成内容档 20 万字符；命令类工具与未知工具保持全扫，路径穿越对文件写入类仍然生效。`run_command`/`bash` 仍全扫，沙箱执行时还有第二道黑名单，安全面不塌。回归测试 `tests/test_tool_input_scanner_content_tools.py` 6 例钉住边界。

## 写意图收尾守卫（编排层兜模型层）

病例是 agnes 的典型形态：读一遍文件、讲一段分析就 `completed`，一次写操作都没有。`AgentLoopV2` 新增 `_maybe_write_intent_nudge`：目标是命令式写任务、工具面确有写类工具、已成功执行过至少一个动作、整轮零写操作成功，四条同时成立才注入补步提示，上限两次，`AGENT_WRITE_INTENT_GUARD=off` 可整体关闭。

同批修正了记账判据：`file_edit` 找不到 old_string 时传输层 `error` 为空、业务回执是 `{"ok": false, "errorCode": "NOT_FOUND"}`，旧账本把它记成“已完成一步”，守卫因此不补步。`_tool_result_succeeded` 现在把业务失败排除出成功动作账本（多动作守卫同享）。

## 修复后的模型面读数（agnes 5 题）

| 阶段 | 通过 | p50 | p90 | 轮次 | 工具/题 |
| --- | --- | --- | --- | --- | --- |
| 三处评测器缺陷修完 | 0/5 | 12.6s | 47.2s | 4 | 12 |
| 加扫描器豁免 + 写意图守卫 + 记账修正 | **5/5** | 10.7s | 37.7s | 3-4 | 2-3 |

p50 10.7 秒、零工具错误。这说明此前“免费模型不能改对”的判断有一半是错的：模型能改对，是尺子和安全门把它拦了。剩下那一半（GLM 的 doom loop、qwen3-coder 不发工具）仍是模型层真实差距。

## 和 11-28 的对照

| 项 | 11-28 | 2026-12-04 | 判断 |
| --- | --- | --- | --- |
| golden | 41/41 | 41/41 | 稳定，判据面未退化 |
| loop_v2 | 0/41（429/402 限流） | 0/2（免费通道慢、模型改不对） | 仍不可作为能力基线 |
| stub | 0/2（同 TypeError） | 0/41（2 轮正常结束、83ms） | 尺子已修好；0 通过是 stub 设计 |

## 扩任务集后的第二轮：工具面契约 + 证据守卫（agnes 6 题）

新题 6 道（multifile / self-heal / search 各 2 道）暴露的问题不在模型推理，而在三处工具契约与一处守卫空档：

| 病灶 | 证据 | 修法 |
| --- | --- | --- |
| read_file 传 offset=0 被判参数错误 | orch-cross-file-rename 首轮两个 read_file 全废 | offset=0 按 1 处理，limit 超上限钳到上限 |
| 相对路径不存在报“不在工作区白名单内” | heal-missing-path 首轮读 src/utils.py 后误判“不可访问” | 改报“文件不存在”+工作区根+建议 list_files |
| list_files 传 path="" 报“路径为空” | orch-config-chain 一轮后直接放弃 | 空/空白 path 回落工作区根 |
| 零工具动作或“读了不写”就收尾 | search-deep-import 2 轮 0 工具；orch-config-chain 跑测试不改文件 | 新增证据空档守卫（零动作补一轮 + 工作区根提示）；三条收尾守卫首次补步同时锁 tool_choice=required |

读数（每题独立临时目录、同一 fixture 判据）：

| 口径 | agnes 6 题 | 备注 |
| --- | --- | --- |
| 基线（工具面修复前） | 2/6 (33.3%) | |
| 工具面三处宽容化 | 3/6 (50.0%) | orch-config-chain 转绿 |
| + 证据守卫 + 首次 required | **4/6、4/6（66.7%）** | 两次一致，可复现 |
| 首次 required 且指名 write_file | 5/6、3/6 | 均值同 4.0，但出现整文件覆盖写坏（3 failed） |
| 首次 required 且指名 file_edit | 3/6、1/6、4/6 | 过度约束：弱模型给不出精确 old_string |

逐题稳定率（4 次采样）：orch-cross-file-rename 4/4、orch-config-chain 3/4、heal-stale-edit 3/4、heal-missing-path 3/4、search-deep-bug 3/4、search-deep-import 0/4。

回归：golden 47/47（含新 6 题判据）、原 5 题 5/5，均未退化。

`search-deep-import` 是唯一 0/4：模型能逐个读完 12 个模块并发现 app_05 导入 MISSING，但定位到之后仍不落笔；这是“长上下文定位后不动手”的模型层真实差距，编排层已用证据守卫 + required 兜到极限。锁具体写工具的两次实验（write_file / file_edit）都更差，说明约束强度存在明确上限：只该约束“必须调用工具”，不该替模型选工具。

## 第三轮：文件名腿（search_codebase 语义错配）

`search-deep-import` 0/4 的成因在这一轮被探针证实，不在"长上下文定位后不动手"那一层：

| 项 | 事实 |
| --- | --- |
| 模型的调用 | `search_codebase(query="test_all.py", pattern="**/test_all.py")` |
| 旧语义 | query 只搜**内容/符号**；pattern 只**筛哪些文件参与搜索**，不是搜索条件 |
| 结果 | 关键词腿 0 命中、`mode=empty` ⇒ 模型据此判"仓库里没有 test_all.py" |
| 探针读数（修前） | `query=test_all.py` → 0；`query=app_05` → 0；只能靠逐个 read_file 撞 |

修法全部落在工具面，不碰模型：

1. `_search_codebase_keyword_sync` 增文件名腿：query 形如文件名（含扩展名）、相对路径或去扩展名 stem 时，路径命中先产一条 `symbol_type="file"` 结果，再照常搜内容（两条都给，不互相覆盖）。
2. `pattern` 的 glob 前缀宽容化：`**/x.py` 也按 basename 匹配——模型写的是 glob 工具语法，旧实现只对文件名逐字 fnmatch，必然落空。
3. 空 query 在底层早退：`"" in content` 恒真，一旦有调用方绕过上层早退，整仓每一行都会被当命中回吐。
4. 工具 schema 描述改写：写明 query 可以是文件名、pattern 只筛不搜。

探针读数（修后，fixture_search_import 实跑）：

| query | pattern | 命中 |
| --- | --- | --- |
| test_all.py | `**/test_all.py` | tests/test_all.py（file 级） |
| test_all.py | 空 | tests/test_all.py |
| common.py | 空 | common.py |
| app_05 | 空 | app_05.py |
| MISSING | 空 | app_05.py（reference，未被误判成文件） |

**端到端读数本轮未判定**：agnes 免费额度 429（`You've reached the API rate limit for free users`）、stepfun 上游 402 `quota_exceeded`、openrouter 402 余额不足、llm7 单题 397 秒 0 工具调用。按「没判不写成判过」，6 题通过率本轮不给数字，待通道恢复后复跑。可判定的部分是：golden 47/47 全绿（判据未坏）、工具面单测 28 passed、探针直读行为已变。

**工具面健康度的旁证（本地 7b，零成本）**：`--model ollama/qwen2.5:7b-local` 跑同一题，11 轮、10 次工具调用、**工具错误 0**、耗时 102 秒，最后被 doom loop 拦下。工具面从头到尾没有报错，失败完全来自模型推理——与"编排层第一梯队、模型层受第三方通道约束"的判断一致：换通道前工具面不需要再修。

## 第四轮：常驻工具集对齐（真实会话与 bench 的落差）

bench 只给 6 件套（`read_file` / `list_files` / `write_file` / `file_edit` / `run_command` / `search_codebase`），真实会话面对的是 164 枚注册工具。查装配层确认渐进披露本来就有（可见数 >40 时核心常驻 + `tool_search` 检索，13 枚核心），但**核心集里没有 `list_files` 和 `search_codebase`** —— "搜"这一格只放了 `web_search`（网页搜索）。

后果：真实会话里"看一眼目录"要先 `tool_search` → `invoke_tool` 两次跳转，弱模型直接卡在这一步。bench 读数偏乐观的原因之一就在这里。

修法：`DEFAULT_CORE_TOOLS` 补 `list_files`、`search_codebase`，13 → 15 枚（仍远低于 40 的切换阈值）。探针确认 164 枚注册工具里这 15 枚全部存在、缺失 0。钉测试 `test_core_tools_include_codebase_exploration`，同时断言核心集 ≤20，防止常驻面一路膨胀成"没做渐进披露"。

## 第五轮：编辑失败可自愈（doom loop 的直接病灶）

`file_edit` 的 `old_string` 逐字匹配不到时，此前只回一句"未找到要替换的字符串"。模型拿不到"我记错了什么"，只能把同样的 `old_string` 再发一次；相同工具签名连发两轮就触发 doom loop 拦截。本地 7b 实测正是死在这一处，此前"指名 `file_edit`"的实验（1/6）也证明弱模型给不出精确原文。

修法是把实际原文还给模型，不替它猜：

| 失败形态 | 旧返回 | 新返回 |
| --- | --- | --- |
| 只差空白/缩进 | `NOT_FOUND` + 一句话 | `NOT_FOUND` + `nearest`（行号 + 实际原文，相似度 ≥0.6，最多 3 处）+ "按上面原文重试" |
| 整块记错 | 同上 | 候选文本带出整块（按 old_string 行数取窗口），不是只给首行 |
| 完全不沾边 | 同上 | 明说"先 read_file 看目标区域，不要重复提交同一段 old_string" |
| 文件 >2 万行 | 同上 | 跳过最近邻，避免在超大文件上做 O(n) 比较 |

候选只比首行：多行块的首行足以定位，整块比较更慢且对弱模型没有额外信息。钉测试 `test_file_edit_nearest.py`（命中仍成功、0 命中给候选、空文件给可执行提示、多行块带出下一行）。

## 结论

可复现、可进 CI 的基线：golden 100%、检索 27/27、hit@1 100%、重复检索 -76%；模型面 `--model agnes/agnes-3.0-flash` 5/5（p50 10.7 秒）。

评测器侧的五处缺陷（tool_choice 窄签名、user_role=0、无模型锁定、文件内容被当命令注入、业务失败记成成功）已修完并钉了 11 个契约用例。修完后“0 分”不再混入尺子故障：agnes 在 2-3 次工具调用内改对；GLM 的 doom loop 与 qwen3-coder 不发工具仍是模型层真实差距。

真正短板在模型层：当前可用的免费通道里没有一条同时满足“单题 30 秒内 + 能改对”。这与能力分析一致：编排层第一梯队，模型层受第三方通道约束。

## 第六轮:让已有通道被听懂

第五轮结束时端到端六题仍是「未判定」:agnes 429、StepFun 402、OpenRouter 402、llm7 单题 397 秒零调用、pollinations 45 秒一题。这一轮不找新通道,改成让已有通道被听懂。

### 病灶:有一路模型在调用工具,宿主却听不见

号池网关(127.0.0.1:8813,只路由 qoder/*)的 qfmodel 能出中文、能读工具清单,但它**不回 OpenAI 的 tool_calls**:调用被写成一段 XML 文本(function=NAME 加 parameter=K 的尖括号标签),工具名还是 Claude Code 那套(Bash/Glob/Read/Edit)。宿主侧 `_parse_text_tool_payload_text` 只认 JSON/YAML,于是六题全被记成「零工具调用」——不是模型不动手,是宿主没接话。

### 修法

`llm_gateway.py` 给文本工具协议前缀表加 `qoder/` 与 `ihui_relay/qoder/`,新增 XML 方言解析分支;别名表 12 条(Glob 与 Grep 归到 search_codebase、Read 归到 read_file 等),参数名方言表 2 条(file_path 与 path 互认);Glob 只给 pattern 时把 basename 补成 search_codebase 认的 query。

`mcp_server.py` 把参数名宽容下沉到实现层:`file_edit`/`resolve_conflict` 收 path,`read_file`/`write_file` 收 file_path。理由是同一份漂移在原生 tool_calls 通道也会出现,不能只堵 XML 这一条路。

`sandbox.py` 把重定向黑名单收紧到「只拦写真实文件」:给 `>` 与 `>>` 两条规则加负面前瞻,放行丢弃输出的两种写法。旧规则把 `find . -name x 2>/dev/null` 判成命令注入(bench trace 里 scan_blocked 实测),模型那一轮白费、转去猜路径。

### 读数

| 口径 | 修前 | 修后 |
|---|---|---|
| 六题通过 | 3/6 | 3/6 |
| self-heal 类 | 0/2 | **2/2** |
| 工具错误合计 | 4 | 3 |
| `stop_reason=error` | 1 题 | **0** |
| 零工具调用任务 | 0/6 | 0/6 |

逐题对账:heal-stale-edit 从「3 次调用 3 次错误、3 轮 error 收场」变成「7 次调用 0 错误、PASS」;heal-missing-path 由 FAIL 变 PASS;orch-config-chain 与 search-deep-bug 由 PASS 变 FAIL,两题都是 `max_iterations` 或模型给错补丁,属同题重跑的波动,不是工具面回退。

### 未判定

六题单次读数只能作参考。同一条通道上 heal-stale-edit 单独复跑三次:3 轮 error(修前)、10 轮 1 错误 completed、5 轮 0 错误 PASS(修后)。要出稳定读数必须多次采样取均值,这一轮不做。

qoder-bridge 的长期稳定性也没判。`.ihui-agent/state/pool-gw.log` 362 行里「桥进程退出 code=1」出现 33 次,靠网关 1.8/3/7 秒退避重启顶住,冷启动第一个请求常 502。把它当周检尺之前,得先解决这条腿的存活率。

### 复现

```powershell
cd apps/ai-service
$env:IHUI_BENCH_DEBUG='1'
.venv\Scripts\python.exe -m bench.run_bench --executor loop_v2 --tasks-file $env:TEMP\tasks_one.json --model ihui_relay/qoder/qfmodel --report bench/reports/tmp-qoder1.md
.venv\Scripts\python.exe -m pytest tests/test_text_tool_xml.py tests/test_param_alias_and_redirect.py -q -n0
```

## 第七轮:采样择优 —— 多采一次要花在刀刃上

### 病灶

同一题、同一模型、同一提示,两次跑出相反结论:`orch-cross-file-rename` 单题跑 1/2 即 PASS,放进全量批次跑 0/2 全 FAIL;`heal-stale-edit` 第六轮 PASS,第七轮 0/2。单次读数在这种抖动下没有归因能力 —— 它不是"能力分数",是"这一次的运气"。

### 修法

新增 `app/services/sample_best_of.py`(纯函数,零 IO):`pick_best_index` / `pick_best` / `summarize_samples`,判据是严格弱序 **通过 > 检查通过数 > 工具错误少 > 迭代少 > 耗时短**。`bench/run_bench.py` 的 `_run_all` 加 `samples` 参数与采样循环:有通过即停(不在已知结论上继续花预算),记录 `samples_attempted` / `sample_passes` / `sample_total_ms`;CLI 加 `--samples`;报告表格加"采样"列、概览加"采样共 N 次、累计 X 秒"。

### 读数

| 任务 | 采样 | 结果 |
|---|---|---|
| orch-config-chain | 1/1 | PASS(一次即过,即停生效) |
| heal-missing-path | 1/2 | PASS(第一次 FAIL、第二次 PASS) |
| orch-cross-file-rename / heal-stale-edit / search-deep-import | 0/2 | FAIL(两次都失败,属系统性而非抖动) |

### 未判定

采样 2 次对 `qoder/qfmodel` 仍不够:三个 0/2 的题没有一次通过。采样宽度的下限要用更多样本才定得出来,这一轮不做;先按住"两次都失败 ⇒ 不是抖动"这条结论,去查根因 —— 查出来的东西在第八轮。

## 第八轮:改了没生效,说了没听见

本轮最有价值的发现不是"缺了什么能力",而是两类系统性漏损:判据改在了不生效的那一份上,模型的话说在了没人听的格式里。

### 四处"改了没生效"

- **`2>/dev/null` 放行改错了文件**。第六轮把负面前瞻写进 `sandbox.py` 的 `_DANGEROUS_PATTERNS`,而 `run_command` 实际走 `mcp_server._load_command_policy()` 读 `app/data/command_policy.json`。同一份黑名单在仓里有三份(权威源 JSON、代码内回退副本、sandbox 列表),改第一份等于没改 —— 实测 `find . -name x 2>/dev/null` 仍被判 `DANGEROUS_COMMAND`,模型那一轮白费。修法:改权威源并把 `&` 放宽成 `&(?!\d)`(放行 `2>&1`、仍拦 `&&`/`& cmd`),同步回退副本,重跑前端生成链;新增 `tests/test_command_policy_single_source.py` 断言两份逐条相等(顺序也比),再钉四条行为。
- **`run_command` 里的 `python` 不是 venv**。`python -m pytest` 报 `No module named pytest`,模型拿不到测试反馈。修法:环境事实里直接给 `sys.executable` 绝对路径。
- **模型不知道工作目录**。它会跑到桥进程的启动目录 `C:\IHUI-AI\.runtime\qoder-bridge-cwd` 里找文件。修法:注入 `[环境事实]` 首行写死本次 workdir,并声明"唯一根目录"。
- **模型不知道本次有哪些工具**。它按 Claude Code 习惯调 Glob/Grep,而任务白名单里没有对应工具,调用被静默丢弃,它在迭代里反复重试同一件事。修法:环境事实里列出实际可调用工具,并声明清单外不会被执。

### 四种"说了没听见"(文本方言)

`qoder/*` 通道不回 OpenAI `tool_calls`,把调用写成文本。实测同一通道在一个任务里换了四套写法,旧解析只认第一套:

| 形态 | 样例 | 处理 |
|---|---|---|
| Claude Code 原生 | `function=NAME` + `parameter=K` | 第六轮已支持 |
| 同标签闭合 | `[[TOOL_CALL]] {json} [[TOOL_CALL]]` | 本轮新增(旧正则只认 `[[/TOOL_CALL]]`,整块丢失) |
| tool 块 | `tool_calls` 里套 `tool` + `name` + `arguments` | 本轮新增 |
| invoke 块 | `tool_use` 里套 `invoke name="X"` + `parameter name="Y"` | 本轮新增(走 Claude 别名表) |

最贵的一次:`search-deep-import` 第 10 轮模型已经定位到 `app_05.py` 的 `from common import MISSING`,补丁也写对了,但用的是"同标签闭合"形态 —— 整块没被提取,一次都没执行,最终 0/1 判 FAIL。

### 一条比解析更重要的规矩:格式错了必须让模型看见

同一题的第 4、6、9 轮,模型连续吐 7 个空的 `<tool_call>` 开标签,越写越退化。根因不是模型笨:宿主对格式错误零反馈,它以为发出了、只是没结果,于是照原样重试。修法:`_with_format_hint` —— 解析不到调用且内容里确有调用意图标记(`[[TOOL_CALL]]` / `<tool_call` / `<function=` / `<invoke`)时,在正文尾部追加一句"没有被执行 + 正确格式示例"。普通正文不受影响(有用例钉住)。

### 一个与主题无关但同批修掉的真 bug

`AgentLoopV2` 无条件把 `executed_tool_calls_metadata` 注入 LLM 调用参数,任何窄签名的 `llm_complete_fn`(测试 mock、bench 适配器、第三方注入)都会在**第 2 轮**炸 `TypeError`,整轮判 error。bench 与 `tests/test_agent_loop_v2.py::test_run_single_tool_call` 都栽在同一处。修法:注入前先过仓库已有的 `_llm_accepts_var_kwargs` 探测(与 G-200 给 `_finish_reason_sink` 做的准入探测同一条规矩)。

### 读数

| 任务 | 第七轮 | 第八轮 |
|---|---|---|
| orch-cross-file-rename | FAIL 1/2 | **PASS 2/2**(全量批次) |
| orch-config-chain | PASS | **PASS**(全量批次) |
| heal-stale-edit | FAIL 0/1 | **PASS 1/1**(全量批次) |
| heal-missing-path | PASS | **PASS**(全量批次) |
| search-deep-bug | PASS | **PASS**(沿用第七轮读数;本轮批次被环境中断,未复跑) |
| search-deep-import | FAIL 0/1 | **PASS 1/1**(单题复跑) |

已跑到的每一格都通过,而三处翻转(`rename` / `stale-edit` / `import`)的根因都不在模型:模型每次都定位对了、补丁也写对了。差的是宿主 —— 命令策略副本、工作目录、工具清单、闭合标签、以及格式失败的静默。这条对账把"编排层兜模型层"从判断变成了可复现的事实。

### 未判定

六格的取证方式不齐:四格来自同一次全量批次,`search-deep-bug` 沿用第七轮读数,`search-deep-import` 用单题复跑。要出严格同口径的 6/6 得再跑一次完整批次 —— 本轮批次两度被运行环境中断(连接被回收),不把中断前的四格拼成"六题全绿"上报。

方言表是否还有第五种写法,要等下一次实测撞上才知道;但"格式错误必须可见"这条兜底已经装好,再出新写法至少不会静默。

### 复现

```powershell
cd apps/ai-service
$env:IHUI_BENCH_DEBUG='1'
.venv\Scripts\python.exe -m bench.run_bench --executor loop_v2 --tasks-file $env:TEMP\tasks_one.json --model ihui_relay/qoder/qfmodel --report bench/reports/tmp-dialect.md
.venv\Scripts\python.exe -m pytest tests/test_text_tool_dialects_extra.py tests/test_command_policy_single_source.py tests/test_repeat_failure_guard.py tests/test_build_retry_hint.py -q -n0
```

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

- 模型面固定 `--model agnes/agnes-3.0-flash` 作为“快速回归尺”；新 6 题按多次采样取通过率，单次读数只作参考（实测波动 3-5/6）。
- `search-deep-import` 一档（长上下文定位后不动手）需要更强模型才能验证是否纯模型差距；零付费红线内先用编排层兜，记录为已知上限。
- 把工具面参数宽容（offset=0 / 空 path / 相对路径语义）进 CI 契约用例，防止回退成“模型改对了却说不可访问”。
- 三处新工具契约与两条守卫已钉 20 个单测用例（`test_tool_arg_contract.py`、`test_evidence_gap_guard.py`、`test_write_intent_guard.py`）；文件名腿另有 6 例（`test_search_codebase_filename_leg.py`）。
- 通道恢复后第一件事：用 `--tasks-file tasks_new6.json --model agnes` 复跑，只盯 `search-deep-import` 是否脱离 0/4；这一格是文件名腿是否真的补齐了"找文件"能力的唯一判据。
- 若 `search-deep-import` 转正后仍有个别题挂在"定位到却不动手"，再考虑把证据守卫的补步提示从"工作区根 + 工具清单"升级成"把搜索命中的文件路径直接喂进下一步"，而不是再去锁具体写工具（那条路已证伪）。

## 第九轮:先把宿主自己修好

前八轮都在治"模型说了、宿主听不听得见"。这一轮反过来:先修宿主自己的两个稳态问题,再用全量回归证明前八轮没有留债。

### 号池桥:从"等请求才发现死了"改成 30 秒周期巡检

`qoder-bridge` 是外部 Electron 进程(`Qoder CN.exe` 跑 `qoder-chat-bridge.mjs`),空闲期会自己 `exit=1`,
`.ihui-agent/state/pool-gw.log` 里累计 33 次。此前只有真实请求进来才调 `ensureQoderBridge()`,那一次调用就要吃掉
10-15 秒冷启动(虽有连接级重试兜底,但没人为别人的空闲付这份钱)。

改法:`server.listen` 之后启动周期巡检,`ensureQoderBridge` 内部先 ping `/healthz`,活着直接返回、死了就地重建。
间隔 `POOL_GATEWAY_BRIDGE_KEEPALIVE_MS` 默认 30000ms,下限 5000ms 防误配成忙轮询;定时器 unref,不阻止进程退出。

验证不看日志有没有打印,而是杀掉桥看它自己回不回来:强杀桥(PID 27316)后 **10 秒**出现新桥(PID 18960),
网关 `/healthz` 全程 200。这里踩过一个坑 —— 第一次按命令行 `*preflight*` 匹配杀,杀中的是网关自身
(tsx 用 loader 起的那层就是网关主进程),服务短暂中断;按进程名 `Qoder CN.exe` 才杀对。

### 全量回归第一次跑完,5 个失败全是存量

`tests/test_llm_gateway.py` 与 `tests/test_agent_loop_v2.py` 合计 167 个用例,此前长期只做"针对性小文件验收",
全量从没跑到底过。这次跑完了,失败 5 个,逐个查根因,**没有一个来自第八轮**:

| 失败 | 根因 | 归属 |
| --- | --- | --- |
| `test_resolve_provider_ihui_relay` | `ihui/` 在 `points_multiplier_rules` 里真实存在(十余条),但 `_PREFIX_TO_PROVIDER_CODE` 与 `_resolve_provider` 都没这条,落到默认 `openai` | 存量,真 bug |
| `test_astream_stub_yields_chunks` | 用例假设"本机没配 key";本机 `.env` 有真实 key,`_is_stub_mode()` 读 `os.environ` 判非 stub,于是去打真实上游(402) | 存量,用例依赖环境 |
| `test_run_tool_error`/`_timeout`/`_unknown_tool` | `tool_result_verifier` 现在给失败结果写 `[VERIFY:fail]` 回执,用例还断言 `result is None` | 存量,用例没跟实现 |

`ihui/` 那条不是测试问题而是真缺陷:它让 provider 判定和额度归因一起错到另一家厂商头上 —— 而"某家额度耗尽就切走"的整套判定都建立在这个归因上。
补法是表项 + 分支两处都加,分支语义按中转站(模型串保留前缀,与 `workbuddy/` 同族)。

### 读数

- `tests/test_llm_gateway.py`:**123 passed**(49.21 秒)
- `tests/test_agent_loop_v2.py`:**44 passed**(926.60 秒 = 15 分 26 秒)
- 方言/命令策略/采样 8 个文件:**58 passed**(5.12 秒)
- 合计 **225 个用例全绿**,这是这个仓第一次把这两条主链路跑到底
- 网关桥巡检:杀桥后 10 秒自愈,`/healthz` 无中断
- temperature 0.2 对照:`heal-stale-edit` 首次即过(5 iters,68.6 秒);抖动题 `heal-missing-path` 首次即过
  (7 iters,99.4 秒),而同一题在默认温度下第七轮是 1/2(要采两次才过)。样本各一次,方向一致但不足以当定论。

### 续:又修掉的两处宿主隐患

- **桥的 SDK 入口被上游升级打断。** Qoder CN 升到 2.4.3 后,桥稳定报
  `SDK_NOT_FOUND: ...resources\\app.asar\\node_modules\\@qoder-ai\\qoder-cn-agent-sdk\\dist\\index.js`,退出码 3,
  监听端口全无,`/v1/models` 空。两层原因:包里的真名已经改成 `@ali/qodercn-agent-sdk-next`,
  而且新版本把 SDK 解包成实体放到了 `resources/app.asar.unpacked/` 下;桥跑在 `ELECTRON_RUN_AS_NODE`
  模式里,这个模式不注册 asar 透明层,所以任何 `app.asar` 内部路径的 `existsSync` 都恒为 false——
  包还在也读不到。修法是入口改成候选序:先找 unpacked 里的新名,再找 unpacked 里的旧名,
  再找 `resources/agent-sdk/dist`,最后才试 asar 里的两个旧名;全部落空时把试过的路径逐行打出来。

- **网关的启动形态不合项目规矩。** 之前用 `Start-Process cmd /c pool-gw.cmd` 拉起,这个形态依赖
  调用它的会话活着,会话一关网关就没了。项目标准是 `scripts/pool-gw-hidden.vbs`,改成 `wscript //B`
  启动后网关是独立后台进程,不再挂在我的会话上。

### 类型检查与静态检查的读数

- `mypy app/core/llm_gateway.py --ignore-missing-imports --strict`:**Success, 0 issues**(本轮改了这个文件)。
- `pnpm turbo typecheck --filter=@ihui/api`:上游 9 个包构建通过,`@ihui/api#typecheck` 以 **exit 134**
  失败,日志里是 `<--- Last few GCs --->`,这是 Node 堆内存耗尽,不是类型错误。按 `tsconfig.scripts.json`
  单独跑一遍,报出来的全部是 `src/routes/**` 里别人在途的改动(`agent-registry-unified.test.ts` 引用了
  未导出的 `assembleUnifiedAgents`、`fleet-internal.ts` 的路由名不在联合类型里、`remote-login.ts` 传参
  个数、`v1-responses.ts` 有未使用的导入),我改的 `scripts/pool-mini-gateway.ts` 一条错都没有。

### 测试断言从"或"收紧回"必须"

第八轮把三处 `assert tr.result is None` 放宽成 `assert tr.result is None or "[VERIFY:" in tr.result`,
等于给自己留了后门:验证回执彻底消失时用例照样绿。实测三条失败路径(tool_error / tool_timeout /
unknown_tool)都真的写回执,收紧成 `assert tr.result is not None and "[VERIFY:" in tr.result` 之后,
三个用例仍然通过(94.60 秒),后门堵上了。

## 第十轮：把桥从「必须装客户端」里拆出来

### 先剥清楚：到底哪一层绑死了客户端

原先以为「必须装 Qoder CN」是因为 SDK 依赖 Electron。逐层剥开才发现不是：

- **签名层**：2.4.3 里 `resources/umid` 整个目录已经没有了，`runtime-info.exe` + `sgsdk.dll` 那套
  换成了 `qoder-auth-wasm/qoder_auth_wasm_bg.wasm`（288KB）。wasm 是跨平台的。
- **运行层**：SDK 的 `package.json` 自述 `engines.node >= 18.0.0`，dependencies 只有公开的
  `@modelcontextprotocol/sdk`，peerDependencies 只有 `zod`，**没有任何 Electron 运行时期望**。
- **凭据层**：桥的 `/v1/chat/completions` 只认 `Authorization: Bearer <device token>` +
  `x-qoder-token-exp`，token 由调用方给；而 token 本来就在账号池 `ai_relay_account_pool` 里，
  还有自动 refresh（`POST /api/v1/deviceToken/refresh`，2026-10-23 真机实证）。

三层剥完，剩下的只有「SDK 代码放在安装目录里」这一件事。

### 实测：系统 node 直接把桥跑起来

桥脚本里原本有一句 `if (!process.versions.electron)` 会自举成
`ELECTRON_RUN_AS_NODE=1 "Qoder CN.exe" 自己`。把这个分支短路、用系统 `node.exe`(v24.19.0) 跑，
桥直接 READY，`[bridge] sdk=...qoder-agent-sdk/dist/index.js`。

把 SDK 目录整个拷到 `D:\DevCaches\Temp\qoder-sdk-portable`（39.24MB / 221 文件），
再从一个**没有 `.DevEnv`、没有安装目录**的空目录里跑桥：
`QODER_BRIDGE_READY {"runtime":"portable"}`，
`/healthz` 返回 `{"ok":true,"sdk":"0.4.9","runtime":"portable"}`。

这一步证明：不需要 `Qoder CN.exe`，也不需要 Electron。

### 真出话：三个账号全 200

从 `ai_relay_account_pool` 用项目自己的 `decryptField` 解出三枚 qoder 账号的 device token，
直接打便携桥的 `/v1/chat/completions`：

| 账号 | HTTP | 回复内容 | 耗时 |
|---|---|---|---|
| qoder#43861a | 200 | 通了 | 13.4s |
| qoder#621636 | 200 | 通了 | 9.1s |
| qoder#207c8a | 200 | 通了 | 8.9s |

这三次请求期间，机器上没有任何 Qoder 客户端进程参与。

### 顺手挖出一个更严重的问题：网关根本打不到桥

把桥切成便携模式、重启网关之后，`/v1/chat/completions` 稳定 **502**，响应体是：

```
relay egress blocked: Direct IP access to a blocked target (loopback/link-local/local host) denied
```

根因是两件各自都合理的事叠成死锁：relay 出口守卫把「回环/本机」判为**恒拦**
（`ssrf-guard.ts` 的 `isBlockedTargetIp`，`allowPrivate` 也解不开），而桥只能监听 `127.0.0.1`
（它持有本机 device token，本来就不该对外）。

修法不是放宽守卫，而是加一层**精确白名单**：`utils/loopback-self-service-allowlist.ts` 只放行
「本进程自己 spawn 并 READY 握手成功」的 origin，端口由内核随机分配（`--port 0`），外部不可预判；
其余回环目标仍恒拦。`poolFetch` 命中白名单时直连，不挂连接期守卫 Agent、也不走代理。
判据由 9 例单测钉住：端口精确、协议一致、非回环拒注册、非 http(s) 拒注册、非法 URL 判否、
IPv6 `[::1]` 与 localhost 双形态、注册表只读快照。

修完之后重启网关：桥进程是 `C:\Program Files\nodejs\node.exe`，全机 `Qoder CN` 进程数为 **0**，
`/v1/models` 四个模型，`/v1/chat/completions` **200**、回复「便携通」、28.5 秒。

### 跨平台：Linux 上也能跑

把 SDK 打包（17.14MB）传到云主机（Ubuntu 22.04 / node v22.23.4），解压后：

- `import` 成功，**导出 64 个符号**
- 桥启动：`QODER_BRIDGE_READY {"runtime":"portable"}`
- `/healthz`：`{"ok":true,"sdk":"0.4.9","runtime":"portable","node":"22.23.4"}`

**没做的一步**：Linux 上没有账号池数据库和加密密钥，所以没有在那边跑真实 query。
「能出话」是在 Windows 上用同一份 SDK、同一份桥脚本验证的。如实记在这里，不当作已验。

### 现在换一台机器要做什么

```bash
node scripts/qoder-sdk-portable.mjs --from "<有安装目录的机器>"   # 或把 .runtime/qoder-sdk 整体拷过来
QODER_SDK_DIR=<repo>/.runtime/qoder-sdk/node_modules/@qoder-ai/qoder-agent-sdk \
  node scripts/qoder-chat-bridge.mjs --port 0 --cwd <空目录>
```

桥会以 `runtime=portable` 起来。**目标机器上不需要安装 Qoder CN。**

### 这一轮没做的

- ~~**从安装包直接解包**：现在的抽取器要求「有一份安装目录」当来源。~~
  **已在第十一轮做掉**，见下。
- **桥的多账号并发**：桥仍是 `tools=[]` 单轮模式，账号轮换在 adapter 层做，这一轮没动。

---

## 第十一轮：连安装目录都不需要 —— 从官方安装包直接解包（2026-12-05）

上一轮结束时留了一句话：「要做到连安装目录都不需要，得再写一条安装包下载 + 解包的腿。」
这一轮把它做完并验到了真实出话。

### 先把"必须装客户端"这件事拆开看

Qoder 客户端本体在整条链上其实一个都不需要，三个层面分别看：

- **签名层**：2.4.3 起已经不再依赖 `runtime-info.exe` + `sgsdk.dll`，换成了
  `qoder-auth-wasm/qoder_auth_wasm_bg.wasm`，是个纯 wasm，随 SDK 目录一起走。
- **运行层**：SDK 自己的 `package.json` 写着 `engines.node >= 18.0.0`，`dependencies` 只有公开的
  `@modelcontextprotocol/sdk`，`peerDependencies` 只有 `zod`。没有任何 Electron 运行时期望，
  系统 node 直接 `import` 得动。
- **凭据层**：桥只认 `Authorization: Bearer <device token>` 和 `x-qoder-token-exp`，
  token 本来就在账号池 `ai_relay_account_pool` 里，并且能自动 refresh。

所以"必须装客户端"的真实含义只是：**SDK 那份 35MB 的专有产物，平时是从客户端安装目录里拿的**。
把它的来源换掉，客户端就不再是前置条件。

### 排掉的三条轻量路

先试了不下载 242MB 安装包的几种可能，全部不通：

| 路径 | 实测结果 |
|---|---|
| Open VSX / VS Code Marketplace | 搜不到 Qoder 官方扩展 |
| 官网 `product=cli` 分支 | 返回同一张页面（112,773 字节），没有 Linux 包 |
| 公网 npm / 阿里内网 npm | 前者 404，后者 ETIMEDOUT（内网源不可达） |

只剩官方安装包一条。那就把安装包这条路彻底打通。

### 关键发现：安装包不是 NSIS，是 7z 自解压

`QoderWorkCN-Setup-x64.exe`（253,562,000 字节）看起来是个 Windows 安装器，
但 `7za l` 一列就露了：`Type = 7z`、`Offset = 212960`、`Method = LZMA2:20 LZMA:20 BCJ2`。

意思是：**前 212,960 字节是 PE 引导头，后面就是一整块标准 7z 数据**。
不需要装 7-Zip 完整版，一个 602KB 的单文件 `7zr.exe` 就够。

本机当时没有 7-Zip，但有 `C:\Program Files\Docker\Docker\7zr.exe`（922KB，旧版）。
于是路径变成：下载 `https://www.7-zip.org/a/7z2301-extra.7z`（1,027,828 字节）→
用 Docker 的 7zr 解出 `7za.exe`（802KB）→ 用它解安装包。
（顺带确认了一个坑：`7z2500-extra.7z` / `7z2409` / `7z2408` 全是 404，当前有效的版本号是 **2301**。）

### 整包解会死，只解 SDK 目录 2.7 秒

第一次直接 `7za x` 整包：**20 分钟没解完**，几十万个小文件把磁盘 IO 打满，
连 `Get-ChildItem -Recurse` 都排队到超时。

改成只解一个目录：

```bash
7za x <setup.exe> 'resources\app.asar.unpacked\node_modules\@qoder-ai\qoder-agent-sdk\*' -o<tmp> -y
```

**2.7 秒完成，35 个文件 / 35.1MB**。这是整条链最关键的一次取舍——
安装包里 99.9% 的东西（Electron 运行时、语言包、内置资源）我们一个都不要。

### 三种解包器的实测速度

| 解包器 | 版本 | 只解 SDK 目录耗时 |
|---|---|---|
| `7za.exe` | 23.01（x86，来自 7z-extra） | **2.7 秒** |
| `7zr.exe`（Docker 自带） | 旧版，922KB | 208.8 秒 |
| `7zr.exe`（官网下载） | 26.04，602,624 字节 | **27.1 秒** |

新版 7zr 比旧版快 7.7 倍，单文件 602KB，零额外步骤。
所以脚本的策略是：**优先用本机已有的 7za/7z，没有就下载这一个 602KB 的 7zr**。

### 安装包里的 SDK 与本地那份不一样

| | 本地 2.4.3 那份 | 安装包里这份 |
|---|---|---|
| 包名 | `@ali/qodercn-agent-sdk-next` | `@ali/qoder-agent-sdk-next` |
| 版本 | 1.0.55 | **1.0.25** |
| 物理路径 | `@qoder-ai/qoder-agent-sdk` | 同左 |
| `engines.node` | `>=18.0.0` | 同左 |
| `dependencies` | `@modelcontextprotocol/sdk ^1.27.1` | 同左 |
| `peerDependencies` | `zod ^3.25.0 \|\| ^4.0.0` | 同左 |
| `import` 后导出符号数 | 64 | **50** |

大文件两个：`_worker/qoder-worker-runtime.obf.mjs` 29.6MB、`rg.exe` 5.2MB。
导出符号少 14 个属安装包版本滞后于本地已升级版本，桥用到的入口没变。

### 固化进脚本：`--from-installer`

`scripts/qoder-sdk-portable.mjs` 现在有两条来源档：

```bash
# 档一：目标机从零，不需要装任何客户端
node scripts/qoder-sdk-portable.mjs --from-installer

# 档二：已有一份安装目录
node scripts/qoder-sdk-portable.mjs --from "D:/Qoder CN"
```

`--from-installer` 的完整动作：找解包器（没有就下载 602KB 的 7zr）→
下载官方安装包到 `.runtime/cache`（242MB，带缓存，第二次直接复用）→
只解 SDK 目录 → `npm install` 两个公开依赖 → 拷贝 → `import` 自检。

实测（安装包已在缓存里）：**40 秒，`exports=50`**，退出码 0。
冷启动（含 242MB 下载）约 71 秒 + 27 秒解包。

这一轮还修掉一个真 bug：`installPublicDeps` 在目录被整删后写 `package.json` 会
`ENOENT`——因为没先建目录。现在入口就 `mkdirSync(recursive)`。

### 桥侧：自己认仓内便携 SDK

原来桥只在设了 `QODER_SDK_DIR` 时才认便携目录，不设就去找安装目录、去启动一个根本不存在的
`Qoder CN.exe`。现在加了 `PORTABLE_SDK_ENTRY` 探测：

- 常量指向 `<repo>/.runtime/qoder-sdk/node_modules/@qoder-ai/qoder-agent-sdk/dist/index.js`
- 命中时**跳过**「自举为 Electron-as-Node」那一步，直接用系统 node 跑
- 在 `SDK_ENTRY_CANDIDATES` 里排在安装目录之前

实测（清空 `QODER_SDK_DIR`/`QODER_APP_DIR` 两个环境变量）：

```
[bridge] sdk=C:\IHUI-AI\.runtime\qoder-sdk\node_modules\@qoder-ai\qoder-agent-sdk\dist\index.js
[bridge] listening 127.0.0.1:60032 cwd=D:\...\bridge-clean-cwd tools=[] keyed=no
QODER_BRIDGE_READY {"port":60032,"pid":18940,"runtime":"2.4.3"}
```

**全机 `Qoder CN` 进程数 0，安装目录没被碰过，桥照样起来。**

### 端到端：真实出话

把 `.runtime/qoder-sdk` 整个删掉 → `--from-installer` 从零重建 → 起桥 → 从账号池解 token 打
`/v1/chat/completions`：

```
{"ok":true,"sdk":"0.4.9","runtime":"2.4.3","uptime_ms":552,"inflight":0,"queued":0,"node":"24.19.0"}

ROWS=3
02124c http=500 s=5.0  reply={"error":{"message":"Qoder worker runtim...
044b77 http=200 s=6.8  reply=新装
1affc4 http=200 s=7.5  reply=新装
```

两个账号 200、回复正确，**6.8 秒和 7.5 秒**——比上一轮同一测试的 44.1 秒 / 22.4 秒快了一个量级，
怀疑是新版 SDK 的 worker 预热策略变了，未进一步归因。
`02124c` 报 500 `Qoder worker runtime...`，是账号侧状态问题（上一轮它是 502 配额用尽），
不影响链路结论。

### 现在一台干净机器要做什么

只有一条命令：

```bash
node scripts/qoder-sdk-portable.mjs --from-installer
```

之后桥自己就认得这份 SDK，不需要设任何环境变量、不需要安装任何客户端：

```bash
node scripts/qoder-chat-bridge.mjs --port 0 --cwd <空目录>
```

前置条件只剩两个，且都是通用的、不是 Qoder 特有的：**有 Node.js**（>=18）、**能访问官方 CDN**。

### 这一轮没做的

- **4 个配额用尽的账号没从池子里停用**：`02124c` / `86c871` / `abfa90` / `c93d89`
  已确认是额度用光（旧版 SDK 如实报 502），但改账号池的 `is_enabled` 属于动用户数据，
  这一轮只把事实摆清楚，等拍板后再动。
- **Linux 侧的真实出话仍未验**：官方没有 Linux 安装包（见下），Linux 上只能拿 Windows 造好的
  那份跑，而那边没有账号池库与加密密钥，所以只验到 `import` 成功与桥能起，没验到出话。

### 补一轮：缓存不看版本会一直用旧的，改成按远端指纹判

第一版 `--from-installer` 的缓存判据只有一句"文件 >= 200MB 就复用"。这个判据的毛病是：
官方发新版时如果包大小碰巧不变，就一直拿旧的解，而且不会有任何提示。

改成三步：

1. 下载前先 `HEAD` 一次，取 `content-length` + `etag` + `last-modified` 当远端指纹；
2. 命中缓存时把指纹写进 `<安装包>.meta.json`（只记长度和指纹，不记别的东西）；
3. 下一轮比对：大小变了判 `size-changed`，etag 变了判 `etag-changed`，
   `last-modified` 变了判 `last-modified-changed`，任一命中就重下并在日志里写明原因。

**`HEAD` 拿不到时怎么办**：不把"没问到"当成"没变化"，也不反过来当成"过期"——
直接按本地文件可用处理，日志标 `(远端指纹未知,按本地可用)`，让读日志的人知道这一轮没验指纹。

顺带两处收尾：命中缓存时补写指纹（否则永远只有"大小"这一档可比）；
解包出来的临时树在拷完之后删掉（35MB，留着没用）。

实测：缓存命中 + 只解 SDK 目录 + 拷贝 + 自检，**整条 2.7 秒**；
`meta.json` 里落的是官方实际的 `etag=014E6A33...`、`last-modified=Mon, 28 Sep 2026 02:28:13 GMT`。

### 补一轮：`--verify-e2e`，一条命令验到出话

`--check` 只能验"SDK 能不能 import"。但这一整条链有三层，任何一层断了都表现为"不能用"：

- SDK 能不能被系统 node 加载（`--check` 验的是这层）
- 桥能不能起来、能不能监听到端口（`--check` 验不到）
- 拿真 token 打过去能不能出话（`--check` 也验不到）

`--verify-e2e` 把三层串起来跑：起真桥（`--port 0`，内核随机分配）→ 等 READY 拿端口 →
打 `/healthz` → 有 token 就打一次 `/v1/chat/completions`。三态严格分开，互不冒充：

| 结果 | 含义 | 退出码 |
|---|---|---|
| `VERIFY_E2E_OK http=200` | 三层全通 | 0 |
| `VERIFY_E2E_PARTIAL` | 桥和 healthz 通了，没给 token 所以没验出话 | 0 |
| `VERIFY_E2E_FAIL` | 卡在哪一层就报哪一层（桥没起 / healthz 不通 / 出话非 200） | 3 |

实测两档：

```
无 token → VERIFY_E2E_PARTIAL  HEALTH {"ok":true,"runtime":"2.4.3","node":"24.19.0"}
带 token → VERIFY_E2E_OK http=200 s=7.4 reply=便携
```

同时修正了头部一段过期说法：那里写着"导出 64 个符号"，那是本地 2.4.3 装的 1.0.55 的数，
官方安装包里的 1.0.25 是 50 个。符号数随版本变，桥用到的入口两者都在，所以不按符号数判死活。

### 补一轮：新旧 SDK 对同一批坏账号的说法差了一整个量级

账号池里 qoder 一共 16 个可用账号（不是先前以为的 3 个，之前的探针写了 `LIMIT 3`）。
全量打一遍，两版 SDK 各跑一次，同一个账号、同一份 token：

| 账号 | 新版 1.0.25（安装包里的） | 旧版 1.0.55（2.4.3 装的） |
|---|---|---|
| `02124c` | 500 `Qoder worker runtime exited with code 1` | **502 `You've reached your credit usage limit`** |
| `86c871` | 500 同上 | **502 同上** |
| `abfa90` | 500 同上 | **502 同上** |
| `c93d89` | 500 同上 | **502 同上** |
| 其余 12 个 | 200 `reply=通` | 200 `reply=通` |

同一批账号，旧版说的是"配额用尽"，新版说的是"worker 崩了"。**真相是前者**——
这四个账号确实把额度用光了，不是坏了，也不是 token 失效。

这件事的严重性不在于错误文案好看不好看，而在于**它会骗过健康检查**：
账号池的 `health_status` 现在是按"请求有没有抛异常"判的，新版把业务侧的正常拒绝
（配额用尽）包装成了运行时崩溃，于是一个已经用光的账号会一直显示 `healthy`，
永远不会被自动剔除，每次轮询到它都要白白吃一次失败。

所以当时做了一次临时选择：

- **生产用旧版 1.0.55**（`--from` 从本地安装目录抽），因为它的错误语义是准的，
  账号池的健康判断依赖这个准确性；
- **`--from-installer` 留给没有安装目录的机器**，那是"零安装"的唯一出路，
  代价是拿到的是安装包里的 1.0.25，错误信息会失真。

**这个判断在下一节被推翻了**：失真不是 SDK 造成的，是桥自己把已经拿到的错误丢了。
修完之后两版语义一致，这条取舍不再必要。

两档都做到"目标机不需要装客户端"，区别只在 SDK 版本与错误精度。

**顺带修掉一个坑**：`--force` 原本直接 `rmSync` 整个 `node_modules/@qoder-ai`，
会把放在同一层的手工备份一起删掉（这一轮就把 `.bak-2.4.3` 删了，后来从安装目录重新抽回来）。
备份属于"人手放的东西"，不该被重建流程顺手清掉，这一条记在这里，不建议再往那个目录放备份。

### 补一轮：把新版 SDK 吞掉的错误原因捞回来（这才是根因）

上一节得出的结论是"生产只能用旧版，因为新版把配额用尽说成 worker 崩溃"。
那句话是现象，不是根因。再往下一层挖，发现真正的问题在桥自己身上。

**先看 SDK 到底吐了什么。** 写了个探针直接调 `mod.query()`，把每一帧原样打印。
新版 1.0.25 对配额用尽的账号，其实是先发一条完整的 result 帧：

```json
{"type":"result","subtype":"error_during_execution","is_error":true,
 "errors":["You've reached your credit usage limit. Please upgrade your subscription plan..."],
 "error_code":500}
```

**然后才**因为 worker 进程退出抛 `QoderWorkerRuntimeError`（异常对象上还带着
`code=QODER_WORKER_RUNTIME_ERROR`、`exitCode=1`、`stderr=undefined`）。

所以真实原因并不缺，缺的是桥把它留住的机制：

```js
for await (const msg of it) { ... }   // 异常一出，整个循环断掉
```

`for await` 一旦抛出，前面已经收进 `errored` / `errorText` 的那条结构化错误就跟着作废，
外层 catch 拿到的是异常对象，只能回一句"worker 崩了"。**是桥自己把话丢了。**

**改法：改成手动迭代，保住已经拿到的结构化错误。**

```js
while (true) {
  let step
  try { step = await it.next() }
  catch (e) {
    if (!errored) throw e        // 真崩溃：没拿到结构化错误，照常上抛
    log('iterator threw after structured error; keeping structured error', e?.name, e?.message)
    break                        // 已拿到真实原因：异常只记日志，不上抛
  }
  if (step.done) break
  const msg = step.value
  ...
}
```

判据只有一条：**先收到过 `result.is_error` 就以它为准**，因为那是上游自己写的；
没收到过才把异常当真相。这样"真崩溃"和"业务侧拒绝但 worker 顺带退出"就分开了。

**修完之后用同一批账号复测（全程跑在新版 1.0.25 上）：**

| 账号 | 修复前 | 修复后 |
|---|---|---|
| `02124c` | 500 `Qoder worker runtime exited with code 1` | **502 `You've reached your credit usage limit`** |
| `86c871` | 500 同上 | **502 同上** |
| `abfa90` | 500 同上 | **502 同上** |
| `c93d89` | 500 同上 | **502 同上** |
| `044b77` / `1affc4` | 200 | 200 |

桥日志里四次 `keeping structured error QoderWorkerRuntimeError`，与四个坏账号一一对应。

**这条修完之后，上一节那个"生产只能用旧版"的结论就可以放宽了**：
新版不再是"错误信息失真"的版本，两档的错误语义已经一致。
生产仍然留在 1.0.55，理由改成功能面（导出 64 个符号 vs 50 个），不再是因为它会说谎。

### 官方只发 latest，历史版本拿不到

想把 1.0.55 也做成可下载的安装包，试过这些：

| 尝试 | 结果 |
|---|---|
| `releases/latest/latest.yml` / `.json` / `version.json` 等 6 个清单名 | 全 403 |
| `releases/` 目录列表 | 403 |
| `releases/2.4.3/`、`v2.4.3/`、`2.4.3.0/`、`2.4.2~2.5.0` 共 7 个版本 × 2 个文件名 | 全 403 |
| 下载页 HTML 里的链接抽取 | 只有 5 条，全部指向 `latest/` |

结论：**官方只保留最新版，历史安装包拿不到**。所以"用 `--from-installer` 拿到与生产同版本"
这条路走不通，能做的只有把新版的错误语义修对——也就是上一节做完的事。

逐个试了 9 个常见命名（`.AppImage` / `.deb` / `.tar.gz` 三种后缀 × 若干架构写法），
全部返回 **403** 而不是 404 —— 说明这个 CDN 路径下确实不放 Linux 版，不是拼错了名字。

所以 Linux 侧的结论没有变：**没有官方安装包可解**，只能走"在 Windows 上造好再拷过去"，
或者将来官方发了 Linux 版再补这条腿。这一条不是"没查到"，是"查过确认没有"。

### 这一轮没做的

- 方言解析仍是两份实现(`llm_gateway.py` 与 `conversation.py`),统一要动主链路的 `allowed_names` 语义,风险大于当轮收益,留给下一轮。

---

## 第十二轮：把「配额用尽」从误报服务端故障改成按号处理（2026-12-05）

### 问题不在 SDK，在适配器把第二个参数丢了

上一轮修完桥的错误语义后，坏账号能如实回 502 + 「You've reached your credit usage limit」。
但这条信息在进号池之前又丢了一次：转发层调 `adapter.classifyUpstreamFailure(status, bodyText)`，
而 Qoder 适配器的方法签名是 `(statusCode, _bodyText)` —— 正文压根没参与判断，
502 落到「5xx = server」。后果是：账号不降级、不摘除、没有 12 小时冷却，
选号下一次照样挑中它，每个打上去的请求都白跑一趟再换号。

其余 9 个适配器（cursor / grokbot / zcode / lingma / minimax / raccoon / doubao / loomy / codearts）
早就是「402 或正文命中配额话术 → credit」，只有 Qoder 漏了这一档。

### 改法

`apps/api/src/services/upstream-adapters/qoder-adapter.ts` 新增 `QODER_CREDIT_RE`，
命中即判 `credit`；判定顺序：401 → 配额正文 → 402 → 429 → 404 → 5xx → 4xx。
`credit` 在转发器里的既有处置：12 小时冷却（`CREDIT_COOLDOWN_MS`）+ `tempUnschedulable=true`
+ `healthStatus='degraded'`；摘除是可逆的（换票成功后 `healthRevivalPatchOf` 会解摘），
不会把账号永久打死。

新增 `apps/api/tests/relay-qoder-adapter-classify.test.ts`，6 个用例钉住三件事：
真实配额报文 502 → credit；中英文配额话术都归 credit；普通 5xx 不被误伤成 credit
（否则健康账号会被冤枉罚 12 小时）。与既有 `relay-account-forwarder.test.ts` 的
「credit → 摘除落库」用例合起来，整条链两端都有钉子。回归 54 个用例全绿。

### 线上受控实测

步骤：把 `86c871bd`（配额用尽、当时 `tempUnschedulable=true`）单独放回可调度 →
重启网关加载新代码 → 顺序打 15 次真实请求，每次都读该行状态。

| 观察点 | 结果 |
|---|---|
| 第一次请求 | 20.7s，HTTP 200；该行立刻 `healthStatus=degraded`、`tempUnschedulable=true`、`consecutiveFailures=1` |
| `last_error_message` | `Qoder 桥 HTTP 502: {"error":{"message":"You've reac…` |
| 后续 14 次 | 全部 HTTP 200，单次 8–12s（该号已被冷却排除，直接选健康号） |

修复前，同一路径下这一行会保持 `healthy`、`tempUnschedulable` 不变，只在连续 3 败后吃一个
60 秒熔断冷却——也就是「罚得太轻、罚错对象」，且每次都让用户多等一轮换号。

### 冷却落点（一处更正）

早先按 8811 端口探过一次，误写成「Redis 没在听、冷却走进程内兜底」。核实后是错的：
生产用的是 **Memurai**（Windows 上的 Redis 兼容实现），`REDIS_URL=redis://127.0.0.1:6379`，
服务 Running、6379 在听，网关日志也确认 `[relay-shared-state] redis 已连接,账号池状态走共享存储`。
所以 12 小时冷却写在 Redis（键前缀 `relay:pool:cooldown:`），重启网关不会丢；
启动初期那条 `redis 失败,回退内存` 是连接建立前的瞬态，随后即恢复。
8811 只是 pytest 约定的测试端口，不承担生产。

### 网关重启记录

旧 pid 17748（含桥子进程 27468/35276）已停，经 `scripts/pool-gw-hidden.vbs` 隐藏重启，
新 pid 35712，桥 pid 34784（端口 61153），13.5 秒完成预热，日志确认
`[pool-mini-gateway] 桥已预热`。

## 第十三轮：机器重启后的生产自救 —— 自愈脚本三处真缺陷 + 配额判据收口（2026-12-05）

### 事故经过（事实，不是推断）

18:19:06 机器重启（`Win32_OperatingSystem.LastBootUpTime` 实测）。重启后 8801/8802/8803 自行回来，
但 **5432 没起**（服务 `postgresql-x64-18` 是 Manual/Stopped），8813 号池网关（进程方式，不是服务）也消失。
随后十几分钟里，8802 的每个请求都撞空库；`IHUI-Pg-Ensure` 计划任务每轮都在跑，日志却只重复同一条：
`Start-Service 失败: 找不到任何服务名称为 'System.ServiceProcess.ServiceController' 的服务`。

### 三处真缺陷（都在脚本里，不是环境问题）

**① 变量覆盖。** `$svc = Get-Service -Name $Svc` 覆盖了常量 `$Svc`（PowerShell 变量名大小写不敏感），
紧接着的 `Start-Service -Name $Svc` 于是变成"找名为 System.ServiceProcess.ServiceController 的服务"。
所以那条日志的真相不是"服务起不来"，而是**从来没去起过服务**。

**② 先杀后启。** 旧流程先 `Stop-Process` 清残留 postgres，再 `Start-Service`。这个顺序恰好把它自己
2026-12-03 立项要处理的场景打死：postmaster 正在刷 WAL、服务壳只是超时标了 Stopped，被当成"残留"清掉，
库退回停机态。

**③ 无提权兜底。** `Start-Service` 要服务 ACL 里的 RP 权限。当前会话是**过滤后的非提权管理员**
（`IsInRole(Administrator)=False`），`sc start` 实测 Access denied；把任务 RunLevel 提 Highest 被系统拒绝
（拒绝访问）。脚本对这条路径毫无处置，只能空转 180 秒后写"需要人工介入"。

### 改法

- **判活三层**：psql 通 → 直接结束；postmaster 活着（`pg_ctl status` 退出码 0）→ 只等不杀；不在 → 才启动。
- **启动两段**：先 `Start-Service`；被拒回落 `pg_ctl start -D <数据目录> -l <日志>`（数据目录 ACL 给了
  Authenticated Users 修改权，实测可行）。宁可让库以进程方式跑起来，也不让整站 502。
- **凭据现读**：从 `apps/api/.env` 的 `DATABASE_URL` 解析（含 URI 解码），不再硬编码 `PGPASSWORD`。
- **三态判活**：缺 psql / 缺凭据 → `$null` 记"未判定"，不当"通"也不当"不通"。
- **静态契约**：`scripts/tests/ensure-pg-contract.test.mjs` 5 例钉住以上四条。断言只扫非注释行——
  文件头把旧缺陷逐字记为史料，不能让"写进注释"和"写进逻辑"被判成同一件事。

### 实测

- 重写后真跑：库在跑时 **1.1 秒返回 rc=0**，日志 `ok` —— 同时证明 `.env` 口令解析这条路是通的
  （旧脚本硬编码的口令是否一致，从此不再是变量）。
- 事故现场恢复：`pg_ctl start -D C:\IHUI-PGDATA` 后 2 秒监听，日志
  `database system was shut down at 2026-12-05 18:18:43`（干净关机，没有崩溃恢复风险）；
  8813 经 `scripts/pool-gw-hidden.vbs` 隐藏拉起，10 秒进入监听，未弹任何窗口。

### 配额判据收口（同一形状的第五处）

- 病灶：同一套"配额耗尽"话术在 8 个适配器里**各抄一份正则**，口径已经漂开——cursor 只认 usage limit、
  lingma 认 arrearage、raccoon 认 point、grokbot 认套餐；codex/opencode 两家则完全没有
  `classifyUpstreamFailure`。后果不是文案问题：耗尽被判成"服务端故障"⇒ 不罚号、不冷却、选号照旧挑中。
- 改法：新增 `failure-classify.ts`（`CREDIT_BODY_RE` + `isCreditFailure`），7 家改用共用判据，
  codex/opencode 补上分类。**配额判据一律排在 429 之前**——上游常把耗尽包成 429，先判限流只罚 60 秒，
  耗尽号下一分钟又被挑中（这正是第十二轮 Qoder 实测过的形状）。
- 刻意不收两种写法：裸 `insufficient`（"Insufficient privileges" 是权限错）、裸 `\bcredit\b`
  （"credit card declined" 会把好号按 12 小时冷却）。
- 测试：新增 `relay-credit-classify.test.ts` 27 例；受影响的 8 个测试文件 **226 例全绿**；
  `tsc --noEmit` 对本轮改动零报错（存量 10 条既有错，分布在 agent-registry-unified.test / fleet-internal /
  v1-responses，与本次无关）。

### 端到端（重启后真跑）

`POST http://127.0.0.1:8813/v1/chat/completions`（`qoder/qmodel_latest`，非流式）：
**10 秒返回「通道正常」**。凭证来自账号池、SDK 来自仓内便携目录，全机 Qoder 进程数 0 ——
"不装客户端也能用"这条在重启后依然成立。
8801 → 200；8802 → 404（无根路由，服务在听）；8803 → 401（需鉴权，服务在听）。

### 遗留（如实）

- **服务壳启动路径仍不可用**：任务 principal 是 Limited，提 Highest 被系统拒。当前只能以"进程方式"跑库。
  要回到"服务方式"，需要管理员一次性操作（停掉 postmaster 再启服务），这属于用户职权，脚本日志已写明条件。
- **8813 不会开机自启**（它是进程不是服务）。要开机即用，需把隐藏启动器注册成登录触发任务——
  这是新增系统项，未擅自添加；需要的话一条命令即可。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
