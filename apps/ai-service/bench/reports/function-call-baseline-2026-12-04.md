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
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
