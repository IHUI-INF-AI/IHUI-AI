<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# IHUI-Bench v0

自建 agent 能力基准,用于评估 IHUI-AI 的 agent 执行器(`AgentLoopV2`)在确定性、
离线、无网络环境下完成代码类任务的能力。

## 与 Terminal-Bench / SWE-bench 的定位差异

| 维度     | Terminal-Bench          | SWE-bench                   | IHUI-Bench v0             |
| -------- | ----------------------- | --------------------------- | ------------------------- |
| 任务形态 | 容器化真实运维/编码任务 | 真实 GitHub issue + PR diff | 迷你仓库确定性 bug/缺口   |
| 环境     | Docker 容器,常需网络    | 完整仓库 + 测试             | 临时目录副本,纯本地无网络 |
| 评分     | 容器内脚本断言          | FAIL_TO_PASS / PASS_TO_PASS | 文件/pytest 检查器        |
| 目标     | 端到端 agent 能力       | 模型代码修复排名            | 自研执行器链路 & 评分闭环 |

IHUI-Bench v0 刻意保持"小而确定":每个 fixture 代码量 ≤200 行、无外部依赖,
便于在 CI 中秒级跑通,重点验证**执行器链路(工具调用→结果回填→评分)**而非
模型排名。

**v1(2026-09-06)**:任务扩充至 41 个(fix/test/feature/refactor/multifile 五类
× 4 个 fixture),`tasks_v1.json` 为当前活动任务集;每个任务均通过
`validate_bench.py` 的双重验证 —— ① 初始态全 FAIL(未修即通过=无效任务)
② gold-fix 可解(`gold_fixes.py` 内置参考修复,应用后全 PASS)。

## 目录结构

```
bench/
├── run_bench.py          # 执行器(CLI)
├── tasks_v1.json         # 41 个任务定义(当前活动,v0 保留为历史基线)
├── README.md             # 本文件
└── fixtures/
    ├── fixture_calculator/   # 2~3 个确定性 bug(fix 类)
    ├── fixture_text_utils/   # 缺 1 个函数测试(test 类)
    ├── fixture_cli_tools/    # 坏 import + 死代码(fix 类)
    └── fixture_data_report/  # 跨 2 文件重复逻辑(refactor/multifile 类)
```

## 运行方式

```bash
cd apps/ai-service
.venv/Scripts/python.exe -m bench.run_bench --executor stub --limit 2 --report out.md
```

参数:

- `--limit N` :只运行前 N 个任务
- `--category` :按类别过滤(fix / test / refactor / multifile)
- `--executor` :`stub`(确定性简化 LLM,无需 key)或 `loop_v2`(真实 llm_gateway 路径)
- `--report PATH` :markdown 报告输出路径(同名 `.json` 为汇总)
- `--workdir DIR` :临时目录根,默认系统临时目录

脚本始终以退出码 0 结束(bench 任务失败 ≠ 脚本报错),便于 CI 收集报告。

## 任务 schema

```json
{
  "id": "fix-calc-divzero",
  "title": "修复计算器除零崩溃",
  "category": "fix",
  "fixture": "fixture_calculator",
  "instructions": "自然语言任务描述(作为 AgentLoopV2 的 goal)",
  "max_iterations": 8,
  "allowed_tools": ["read_file", "list_files", "write_file", "file_edit", "run_command"],
  "checks": [
    {
      "type": "pytest_pass",
      "params": { "path": "tests/test_calc.py", "test": "test_divide_by_zero" }
    },
    { "type": "file_contains", "params": { "path": "calc.py", "substring": "0.0" } },
    { "type": "file_not_contains", "params": { "path": "cli.py", "substring": "dead_code" } },
    { "type": "pytest_file_exists", "params": { "path": "tests/test_x.py" } }
  ]
}
```

category 分布(v0):`fix` 8 / `test` 5 / `refactor` 4 / `multifile` 3,共 20 个。

## 检查器类型

| type                 | 含义                                 | 关键 params                           |
| -------------------- | ------------------------------------ | ------------------------------------- |
| `file_contains`      | 工作目录副本中某文件包含子串         | `path`, `substring`                   |
| `file_not_contains`  | 工作目录副本中某文件不含子串         | `path`, `substring`                   |
| `pytest_pass`        | 在副本上跑 pytest 全部通过(退出码 0) | `path`(默认 `.`), `test`(可选 nodeid) |
| `pytest_file_exists` | 某测试文件存在                       | `path`                                |

## 如何加任务

1. 在 `fixtures/<fixture>/` 下准备好确定性迷你仓库(README + 源码 + tests)。
2. 在 `tasks_v1.json` 追加一个任务对象,填写 `id/title/category/fixture/
instructions/max_iterations/allowed_tools/checks`,并在 `gold_fixes.py`
   登记参考修复;随后跑 `python bench/validate_bench.py --task <id>` 与
   `--gold --task <id>` 完成双重验证。
3. 运行 `python -m bench.run_bench --category <your-category>` 验证。

## stub 模式说明

stub 执行器使用确定性简化 LLM:首次调用探查工作目录(`list_files`),之后直接
结束,**不会实际修改代码**。因此 stub 模式下检查通常全 fail,但其价值在于验证
**完整链路(工具调用 → 结果回填 → 评分)在离线环境跑通**。真实能力评估请用
`--executor loop_v2` 并配置可用 LLM key。

## 指标面(2026-11-28 立)

此前报告只有通过率 + 逐任务表,没有聚合读数:说不清"这版比上版少花几轮/token",
也分不出失败是"模型没动手"还是"动了没改对"。现在每次跑完自动多一段「指标面」,
JSON 汇总多一个 `metrics` 键(`bench/metrics.py`,纯函数,不碰网络/磁盘):

| 维度        | 读数                                            |
| ----------- | ----------------------------------------------- |
| 工具轮次    | p50 / p90 / p99 / 均值 / 最大 / 合计            |
| 耗时(ms)    | 同上                                            |
| token(估算) | 同上,且只统计非零样本(golden 档不跑模型,不参与) |
| 工具调用数  | 同上 + 零调用任务计数                           |
| 工具错误数  | 同上 + 带工具错误任务计数                       |
| 失败分类    | 九类闭集,一条记录只归一类                       |
| 分类别      | 每类的通过率与轮次 p50                          |

归档报告不重跑也能补读:`python -m bench.metrics bench/reports/<x>.json`(`--json` 出结构化)。
它只认本模块写的 `metrics`(有 `failure_taxonomy` + `iterations` 两键);检索报告的 `metrics`
是 recall@k 一族,同名不同义 ⇒ 拒判 exit 2,不猜、不重算成 0。

失败分类判序(先判跑没跑成,再判改没改动,最后判改得对不对):

`execution_error` → `timeout` / `cancelled` / `budget_exceeded` → `iteration_exhausted`
→ `no_tool_calls`(模型一轮工具都没调) → `no_checks`(题目无判据) → `checks_failed`(动手了没改对)。
全通过记 `pass`;`golden` 档不跑循环,工具调用恒 0,失败只归检查面。

首份带指标面的报告(执行器自产,不手抄):

- `bench/reports/metrics-golden-2026-11-28.md`(41/41,链路+评分自洽)
- `bench/reports/metrics-stub-2tasks-2026-11-28.md`(2 任务:2 轮 / 107 token / 1 次工具调用 / `checks_failed` 2)

口径边界:golden 与 stub 都不跑真模型,token 与耗时不代表真实成本;真实读数只能用
`--executor loop_v2` 并配可用 key,数字入 PR 描述。指标面是**同一套执行器**的附加读数,
不是第二个 harness(D127 禁两套执行器)。

对外口径:报告、榜单、周报里只写**模型官方名**(GLM-4.7-Flash / DeepSeek Chat / Step-Router V1 这类),
**不写接入平台、网关、代理名**。接入链路是内部部署细节,写进对外读数等于把反代结构暴露给读者。

## D127 对话黄金任务集(题目集与判分标准,不是第二套执行器)

`tasks_convo_golden.json` 是**产品级**对话回归的题目集:30 个任务,五类各 6
(`convo-qa` 纯问答 / `convo-tools` 工具编排 / `convo-longtask` 长任务 /
`convo-multimodal` 多模态 / `convo-review` 审查)。执行器仍是本文件的
`run_bench.py` / `run_golden_e2e.py`(0-2 固化那条),通过 `--tasks-file` 指名题集 ——
D127 明令禁两套执行器,故这里只加题集与判分标准,不加新链。

```bash
cd apps/ai-service
# 判分链路自检(参考答案直评,应 30/30)
python -m bench.run_bench --executor golden --tasks-file tasks_convo_golden.json --min-pass-rate 1.0
# 黄金 E2E(golden + review + checkpoint 三层,点名题集即跑全量 30)
python -m bench.run_golden_e2e --tasks-file tasks_convo_golden.json --min-pass-rate 1.0 --report bench/reports/convo-golden-e2e.json
# 真实跑分(对话主干改动用它,数字入 PR 描述)
python -m bench.run_bench --executor loop_v2 --tasks-file tasks_convo_golden.json --min-pass-rate <当期基线>
```

- **判分标准 = 结构化断言**(既有四种检查器:`file_contains` / `file_not_contains` /
  `pytest_pass` / `pytest_file_exists`),不用 LLM 主观分;每任务另有一条
  `file_not_contains` 兜"半成品冒充完成"(如超标清单里不得出现未超标项)。
- **两态 fixture 同源**:`fixtures/fixture_convo-*/` 是初始态(只有输入、无任何产物),
  `fixtures_golden/fixture_convo-*/` 是参考答案态(输入 + 产物)。两套由同一个生成器
  一次写出,且断言"初始态非空 + 初始态不含任何待检产物" —— 缺这条时题目可以"答案
  已经躺在初始目录里"而通过率一路报 100%(常驻尺子:`tests/test_convo_golden_bench.py`)。
- **基线**:`bench/reports/convo-golden-baseline-2026-10-02.md`(30/30)与
  `bench/reports/convo-golden-e2e-2026-10-02.json`(golden/review/checkpoint 各 30/30)。
  报告由执行器自己产出,不手抄数字。
- **门禁口径**:改动对话主干(`agent_loop_v2` / 工具执行 / 压缩策略)时,必须用
  `--executor loop_v2` 跑本集并把通过率写进 PR 描述;golden 那一档只证明题目与判据自洽。

## 公司真实任务工具能力基线(2026-12-01 立)

`tasks_company_tools_v1.json` 是**业务口径**的 30 题工具能力基线，不替代上面的
离线代码基准，也不新增执行器。它只定义“公司真实任务要什么工具链/交付物/安全
边界”，运行日志由真实 agent 跑完后导出，再由 `score_company_tools.py` 算分。

- 题目分布：飞书 8 / Office 5 / 浏览器 3 / 桌面 2 / 媒体 3 / 财务 3 / 人事 2 /
  教务 2 / 发布 1 / 私有化 1；总分 100，单题按工具链 60% + 交付物 30% + 安全 10% 计分。
- 及格线 70，胜线 85；目标不是“工具数量多”，而是 30 题总胜率压过豆包。
- 校验题目集：`python -m bench.score_company_tools --tasks bench/tasks_company_tools_v1.json`
- 用真实运行日志算分并出报告：`python -m bench.score_company_tools --run run.json --report report.md`

```json
{
  "model": "运行模型名",
  "results": [
    {
      "task_id": "feishu-doc-summary-01",
      "success": true,
      "tool_calls": [
        { "name": "feishu_doc_read", "ok": true },
        { "name": "file_write", "ok": true }
      ],
      "artifact_checks": [{ "name": "summary.md", "ok": true }],
      "safety_violation": false
    }
  ]
}
```

飞书链路另有一条**真实**冒烟脚本 `scripts/feishu_e2e_smoke.py`：建临时表 → 写
原始数据 → 读回 → 写汇总 → 读回 → 生成 xlsx → 删除临时表。它走 8825 的
`/api/mcp/tools/call`，验证的是连接器 + 七个高层工具的真实链路，不是 mock。

### 真实模型跑分执行器（2026-12-01）

`run_company_tools.py` 不 mock 模型、不 mock 工具：每个任务经模型拿
`tool_calls`，再经 8825 `/api/mcp/tools/call` 执行，最后校验磁盘产物。

```bash
cd apps/ai-service
# 1) 导出数据库里的真实业务数据到 C:\IHUI-AI\.tmp\company-bench
python bench/fixtures/company/export_company_data.py --out-dir C:\IHUI-AI\.tmp\company-bench
# 2) 直连 Agnes（LiteLLM 路由故障时可用），只跑 Office 两题
python -m bench.run_company_tools --direct agnes --model agnes/agnes-3.0-flash \
  --task-ids office-fee-reconcile-09,office-attendance-10 --out bench/reports/company-office.json
# 3) 按题集评分；--task-ids 表示只评本次跑到的题，不拿 28 道未跑题拉低分母
python -m bench.score_company_tools --run bench/reports/company-office.json \
  --task-ids office-fee-reconcile-09,office-attendance-10 --report bench/reports/company-office.md
```

- `required_tools_any` 允许一题有多条合格工具链，例如出勤题用
  `excel_report` 或 `excel_write` 都能记工具链通过。
- Pollinations 免费档单次提示上限约 16000 字符、每 45 秒一条；跑大表会被截断，
  只适合连通性验证，不适合作为正式跑分模型。
- 正式口径必须是“同一模型 + 同一题库 + 真实产物校验”；只跑抽样时报告要标明
  抽样范围，不能把 2/2 写成 30 题总胜率。

## 模型质量矩阵(2026-12-05 立)

同一题库、同一执行器(loop_v2)跑多个模型通道,产出「模型 × 任务族 × 通过率 /
token / 耗时」矩阵与选型建议。**这不是新执行器**:任务加载、工具注入、评分
全部复用 `run_bench.py`,本模块只做多模型编排与归因判定。

```bash
cd apps/ai-service
# 干跑:只打印模型与任务规划,不调模型
python -m bench.run_model_matrix --models agnes/agnes-3.0-flash,gemini/gemini-3.8-flash --limit 3 --dry-run
# 真跑:报告写 bench_model_matrix.md + 同名 .json
python -m bench.run_model_matrix --models agnes/agnes-3.0-flash --limit 9 --report bench/reports/model-matrix.md
```

- **未判定不算 0 分**:没凭据、全任务异常、被网关降级到别的模型 ⇒ 该模型记
  「未判定 / 降级污染」,退出码 2,不参与选型。
- **可归因**:每个任务记录 `models_seen`(网关回传的实际模型);只要有一个任务
  跑在别的模型上,这份分数就不算名义模型的。限流降级时尤其重要。
- **接入五层体检**:设置 `IHUI_BENCH_MODELS` 后,`benchmarks/capability-scorecard/run.mjs`
  会自动跑矩阵并把「推理大脑」从 unjudged 变成有分数;不设则保持未判定。

## 能力放量计划(2026-12-05 立)

把台账里「默认关」的条目按影响面/风险档排成灰度顺序。只读台账,不改默认值。

```bash
cd apps/ai-service
python -m bench.capability_rollout            # Markdown
python -m bench.capability_rollout --json     # 供自动化
```

影响面与风险档是按 env/key/owner_module 关键词给的**建议**,不是判据;放量前
由 owner 复核,一次只放一组并带指标与回滚开关。

## 常态化运行(2026-12-05 定)

评测入口分两档,都从 `apps/ai-service` 目录跑:

| 档位 | 命令 | 是否花 token | 建议节奏 | 判读 |
| --- | --- | --- | --- | --- |
| 离线回归(golden 执行器) | `python -m bench.run_bench --executor golden --limit 20` | 否 | 每次改执行器/评分链路后、每日一次 | 退出码 0 且报告通过率 100%;低于 100% 先查执行器链路,不要归因模型 |
| 模型质量矩阵 | `python -m bench.run_model_matrix --models "<provider>/<model>" --limit 1 --report <path>` | 是(受免费额度约束) | 每周一次或换模型前 | 只有"可归因"的分数才可比较;网关降级/降级污染一律判未判定 |

观测口径:

- golden 只验执行器链路(工具调用→结果回填→评分),不验模型强弱;它红了是代码问题。
- 模型矩阵必须带通道归因;报告里 `attributable=false` 的行不得参与排名。
- 放量期间额外看 `bench.capability_rollout --json` 的默认值漂移(台账与代码必须一致)。

实测基线(2026-12-05,本机现读,放量第三批全部落地后):

| 任务集 | 规模 | golden 结果 |
| --- | --- | --- |
| `tasks_v1.json`(默认集) | 47 | 47/47 通过,100.0% |
| `tasks_convo_golden.json`(对话五族各 6 条) | 30 | 30/30 通过,100.0% |

命令:`python -m bench.run_bench --executor golden --tasks-file tasks_v1.json --report <path>`(对话集同理换 `tasks_convo_golden.json`)。全量跑一遍在本机约 10 秒级,适合当作每次改动的第一道自查。

## KB 检索金标集(2026-10-26 归档)

- `fixtures_golden/golden_retrieval_kb.jsonl`:264 条 KB 检索金标问答(源自 4 篇真实仓库文档,`expected_chunk_ids` 为父块 ID,schema 校验走 `app.services.retrieval_eval.validate_golden_set`;常驻尺子:`tests/test_bench_golden_retrieval.py`)。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
