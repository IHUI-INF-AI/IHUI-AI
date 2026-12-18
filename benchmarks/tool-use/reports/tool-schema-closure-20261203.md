<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 工具 schema 闭包硬化（2026-12-03）

## 结论

模型面 159 枚工具里，声明了 `properties` 的 154 枚现在全部是闭包对象：`additionalProperties:false` 覆盖从 91 枚升到 157 枚，新收紧 66 枚。在闭包之上新增 strict 转换：全量 127 枚工具里 113 枚可安全转 strict（88.98%），其余 14 枚因嵌套自由键 map 保守跳过；根级零参工具（`browser_close_tab` / `todo_read` 等）本轮补进 strict，不再因为“空 properties”被误判。15 枚核心读写/执行/图像/数据/日程工具补了 `outputSchema` 并在执行后校验，先扩 6 枚浏览器/交互/生成类到 21 枚，第二批再扩 18 枚财务/人事/文档/表格业务动作工具到 39 枚；9 枚高频工具补了参数示例，本轮加 `run_tool_plan` 示例后共 10 枚（+245 词元）。常驻 22 枚工具经描述压缩后为 4,957 tokens，比上一刀的 5,476 再降 9.48%，比全量 51,586 降 90.39%。

## 读数

| 指标 | 硬化前 | 硬化后 |
|---|---:|---:|
| 工具总数 | 159 | 159 |
| 声明 properties 的工具 | 154 | 154 |
| `additionalProperties:false` | 91 | 157 |
| strict 兼容（全必填 + 闭包） | 12（7.55%） | 113/127（88.98%） |
| `outputSchema` 工具 | 0 | 39 |
| 参数示例工具 | 0 | 10（+245 tokens） |
| 常驻工具数 | 22 | 22 |
| 常驻 tokens | 5,476 | 4,957 |

## 改了什么

- 新增纯函数 `app/services/tool_schema.py::close_object_schemas`：递归给“声明了 properties 的对象”补 `additionalProperties:false`；没有 properties 的自由键值 map 保持原样，`run_command.env` 这类合法动态键不被关死；显式 `additionalProperties:true` 尊重原意；深拷贝、幂等、不回写入参。
- 新增 `to_strict_schema`：对象所有 property 进 required，原可选 property 包成 `anyOf: [原 schema, {type: null}]`；带 `$ref`/嵌套自由键 map 的工具返回 None，宁可不开 strict。根级零参工具（空 properties 且未声明自由键）单独放行，转成 `required:[] + additionalProperties:false`。`agent_loop_v2._build_tools_schema` 默认对全部可转换工具写 `function.strict=true`，`TOOL_STRICT_SCHEMA_MODE=off|priority` 可回退。
- 新增 `TOOL_EXAMPLES` 与 `description_with_examples`：10 枚高频工具把“参数怎么填”的 JSON 示例拼进描述，只增 245 词元；官方 MCP `tools/list` 与模型装配面共用同一份示例，避免两处描述漂移。
- 新增 `TOOL_OUTPUT_SCHEMAS` 与 `validate_tool_output`：`read_file/list_files/file_search/web_search/image_search/write_file/file_edit/run_command/read_tool_output/read_image/image_generation/vision_analyze/db_query/git_operations/schedule_task/browser_navigate/browser_screenshot/ask_user_question/present_files/generate_chart/generate_report` 21 枚核心工具登记“结果恒带 ok/tool”的最小契约；第二批补 `finance_ledger_ops/finance_tax_ops/hr_lifecycle_ops/hr_payout_ops/hr_gap_ops/hr_my_payroll/hr_my_payroll_periods/hr_my_attendance/hr_my_leaves/hr_payroll_calc/hr_insurance_readiness/ai_tutor/search_knowledge/parse_document/extract_document_assets/document_tables/sheet_formula_eval/sheet_formula_validate` 18 枚业务动作工具，合计 39 枚。执行后校验，失败回填 `TOOL_OUTPUT_INVALID`；MCP `tools/list` 的 `outputSchema` 与执行校验同源。动作型工具的成功结果统一由 `api_ops_common.api_request` 补 `tool`，不让后端 `data` 里的同名字段覆盖。
- 装配面统一接线：全量面、常驻核心面、`tool_search` 反查面、外部超级工具池都过同一变换；执行期仍按注册表原 schema 校验，失效方向是“模型少传垃圾键”，不是“老调用突然失败”。
- 顺带修两个被 auto 检索暴露的真问题：显式工具白名单按“本次可见数”判阈值（否则白名单只点名 1 枚也会被 159 枚注册表路由到检索装载，长尾工具被静默清空）；`run_tool_plan` 的 178 字描述在 deferral on 时与同批工具同尺压到 120 字内。

## 验证

- `test_tool_schema_close.py` 14 用例：闭包/嵌套/`$defs`/自由键/显式 true/幂等/真实装配面/strict 转换/输出契约/strict 装配。
- `test_mcp_tasks_mrtr.py` 8 用例：Tasks 持久任务、任务增强、`-32021` 能力拒绝、MRTR 握手/重试/篡改拒绝、`subscriptions/listen` ack 与任务推送、取消；MCP 协议全套 88 passed。
- `test_tool_argument_coercion.py` 8 用例；工具面与 MCP 相关测试文件全绿（串行 `-n 0`）。
- `glm-5.4` 上游实测接受 `function.strict=true`：返回 `read_file`，可选参数为 `offset=0/limit=null`，2.6 秒。
- `ruff check` 对改动文件零输出；新文件已注入溯源水印；`/health` 返回 ok。

## 回滚

`TOOL_SEARCH_ENABLED=off` 回到 159 枚全量直给；闭包硬化是纯函数，撤掉装配面的 `_closed_tool_parameters` 包装即回到原契约。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
