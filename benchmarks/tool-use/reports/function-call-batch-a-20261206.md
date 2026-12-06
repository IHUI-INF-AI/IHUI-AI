<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# Function Call 能力落地：批次 A（尺子与地基）

日期：2026-12-06　范围：施工表 FC-A01～A07 + FC-B05　状态：8/8 已落地并自检通过

## 一句话结论

先把「读数可信」这件事做实了：检索评测从 62 条扩到 200 条独立口吻，工具面审计进了 CI，双栈工具面第一次拉到一张表上对账。做完之后暴露出的真数字比原分析更难看——**200 条上 Recall@1 只有 38.0%，176 枚服务端工具与 157 枚 CLI 工具只有 15 枚同名**。这两个数决定了后面 B/C 批必须动协议层和双栈收敛，而不是继续调提示词。

## 这一轮的真读数

| 指标               |                                                改前 |                               改后（2026-12-06 现读） |
| ------------------ | --------------------------------------------------: | ----------------------------------------------------: |
| 隐藏集规模         |                                        62 条 / 6 域 |                                        200 条 / 14 域 |
| 隐藏集工具覆盖     |                                     62/177（35.0%） |                                      153/176（86.9%） |
| 检索 Recall@1      |                                      32.3%（62 条） |                                       38.0%（200 条） |
| 检索 Recall@5      |                                      67.7%（62 条） |                                       70.0%（200 条） |
| 检索 MRR           |                                               0.477 |                                                 0.520 |
| 服务端工具数       |                                                 177 |                                                   176 |
| CLI 工具数         |                                                 157 |                                                   157 |
| 双栈同名工具       |                                              未统计 |                                            15（8.5%） |
| 同名但参数结构不同 |                                              未统计 |                                                    13 |
| README 基线表      | 156 枚 / 50,063 tokens / strict 12-156 / 覆盖率 90% | 176 枚 / 59,533 tokens / strict 12-176 / 覆盖率 83.6% |

召回率的提升不是算法变强了，是扩集后新条目里有更多「工具名与口吻直接对口」的场景；真正要看的是 **Top-5 仍有 30% 的请求捞不到正确工具**，上层模型再强也选不对。

## 逐条落地

| 工单                 | 落点                                                                                                                                         | 验证                                                                               |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| A01 三层评测唯一入口 | `benchmarks/tool-use/run_eval.py`：`--layer retrieval/selection/execution/all`，三态 ok/unjudged/fail，`--strict` 把 unjudged 转 exit 2      | `tests/test_run_eval.py` 3 条全绿                                                  |
| A02 检索集 62→200 条 | `cases/heldout.jsonl` 200 条，覆盖 153/176 工具、14 域；新增 `validate_cases.py` 查拼错工具名/重复 id/数量不足                               | `tests/test_validate_cases.py` 4 条全绿；`--require-count 200` exit 0              |
| A03 核心常驻补两枚   | `tool_search.DEFAULT_CORE_TOOLS` 13→15，补 `list_files`、`search_codebase`                                                                   | 既有 42 条 tool_search 测试全绿                                                    |
| A04 基础意图保底     | `tool_search._BASE_INTENT_BOOSTS` + `_SHEET_INTENT_RE`，BM25/hybrid 两条路径都接 boost；表格场景不误伤 `read_file`                           | 真注册表实测 6 个口吻，五条命中第 1、一条表格走 `sheet_formula_eval`               |
| A05 工具面审计进 CI  | `audit_tool_surface.py` 增加 `--baseline`/`--fail-on-regression`；基线 `reports/tool-surface-baseline.json`；`ci.yml` 新增 blocking 步骤     | 真跑 exit 0；回退 exit 1；基线缺失 exit 2                                          |
| A06 双栈工具面盘点   | `scripts/tool-surface-diff.mjs` + `apps/cli/scripts/export-tool-surface.ts`；报告 `reports/tool-surface-diff-20261206.{json,md}`             | `tests/tool-surface-diff.test.mjs` 2 条全绿                                        |
| A07 文档漂移自检     | `scripts/check-tool-surface-doc-drift.mjs`：现读 vs README 基线表 vs 基线 JSON；`--fix` 只改表格数字                                         | `tests/check-tool-surface-doc-drift.test.mjs` 3 条全绿；README 已同步到 176/59,533 |
| B05 同义工具合并     | `mcp_server._MODEL_HIDDEN_TOOL_ALIASES` 只从清单面隐藏 `web_search`，dispatch 保留；前端 `AGENT_TOOLS`/`mergeAgentTools` 主名改 `search_web` | 工具 177→176、同义对 1→0；`test_tool_search*` 42 条 + 前端 `tool-config` 15 条全绿 |

## 对原分析的修正（自检发现）

1. **「CLI 批间串行、整批 reject」已过时。** `apps/cli/src/tools/tool-call-scheduler.ts` 已有 `executeToolCallsWithDependencyGraph`，并在 `commands/agent.ts:3652` 接线：按资源键建依赖边、纯读并行、写冲突串行、拓扑分层、结果保序。worker 内部把预算拒绝/权限拒绝都转成结果对象，不会因单枚失败拖垮整批。原分析里的这条差距不再成立，C 批应改为**服务端对齐 CLI 的调度能力**，而不是「从批升级到图」。
2. **核心常驻是 15 枚**（A03 之后），文档与旧分析里的 13 枚已过期。
3. **「缺图片生成」不算真缺**：服务端有 `image_generation`，是 CLI 扫描口径漏了它。

## 仍然没做的（B/C/D）

- B01 strict 兼容从 12/176 往上抬：需要拆宽工具（15 枚宽工具、105 个 action），属结构改造，不能靠批量加 `additionalProperties:false` 硬凑。
- B02 outputSchema：0 → 核心工具先补，得先定「错误结构/分页结构」的统一形状。
- B03 工具示例：0 → 核心 15 枚，示例要人工写并进描述或 few-shot，不能机械生成。
- B04 描述首行超 120 字符 102 枚：需在注册表源头把首行改成一句话，不能只调大 deferral 上限。
- C01 服务端只读并发 5 / 非只读单发，对齐 CLI 依赖图调度。
- C02 PTC 从只读扩到可写（要配合权限链与回滚）。
- C03 长任务断点续跑在服务端编排层的覆盖核查。
- D01 选择层真模型评测：本轮 `--allow-network` 未开，选择层是 unjudged，没有拿旧 62 条读数冒充 200 条。
- D02 执行层端到端：服务未起、令牌缺失，同样是 unjudged。

## 复现命令

```bash
# 三层评测（检索层必跑，选择/执行层需 --allow-network）
cd apps/ai-service && ./.venv/Scripts/python.exe ../../benchmarks/tool-use/run_eval.py --layer retrieval

# 评测集静态校验
cd apps/ai-service && ./.venv/Scripts/python.exe ../../benchmarks/tool-use/validate_cases.py \
  --cases benchmarks/tool-use/cases/heldout.jsonl --require-count 200

# 工具面审计 + 回归闸
python benchmarks/tool-use/audit_tool_surface.py --json "$TEMP/ts.json" --md "$TEMP/ts.md" \
  --baseline benchmarks/tool-use/reports/tool-surface-baseline.json --fail-on-regression

# 双栈工具面盘点
node scripts/tool-surface-diff.mjs

# 文档漂移自检 / 修复
node scripts/check-tool-surface-doc-drift.mjs
node scripts/check-tool-surface-doc-drift.mjs --fix
```

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
