<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

工具检索基线（生产检索器：app.services.tool_search.ToolSearchIndex.search (offline bm25+signals)）

- 用例：200
- Recall@1：59.5%
- Recall@5：89.5%
- MRR：0.730

Top-5 未命中：

- held-code-005「编辑器里现在有哪些红线报错」期望 get_diagnostics，Top5=['browser_selfcheck', 'present_files', 'browser_console_messages', 'resolve_conflict', 'agent_registry']
- held-web-007「把这篇长文转成可读正文」期望 fetch_readable，Top5=['audio_transcription', 'search_knowledge', 'list_project_rules', 'create_artifact', 'read_tool_output']
- held-desk-006「把光标移到右上角」期望 computer_mouse_move，Top5=['desktop_browser', 'computer_mouse_click', 'ai_bookkeeping', 'workspace_agents', 'create_automation']
- held-office-003「这份合同太长了，帮我提炼一下关键条款和风险点」期望 summarize_artifacts，Top5=['desktop_browser', 'ai_bookkeeping', 'social_insurance_calc', 'ai_tutor', 'hr_insurance_readiness']
- held-office-008「给新员工写一份入职指引，分步骤那种」期望 generate_content，Top5=['hr_lifecycle_ops', 'workbook_write_cells', 'hr_org_ops', 'agent_ops', 'hr_gap_ops']
- held-sheet-003「在第 3 行第 2 列写个 2026，然后保存」期望 workbook_write_cells，Top5=['agent_ops', 'list_symbol_definitions', 'todo_write', 'workbook_close', 'ai_bookkeeping']
- held-sheet-007「统计表里每个月的销售额总和」期望 workbook_read_range，Top5=['ai_tax_filing', 'ai_bookkeeping', 'special_deduction_calc', 'hr_my_payroll', 'edu_payment_summary']
- held-sheet-008「把这张表的 B 列改成日期格式」期望 workbook_write_cells，Top5=['workbook_read_range', 'hr_settle_ops', 'audio_transcription', 'image_edit', 'ai_bookkeeping']
- held-doc-002「这个 PPT 里每页的标题和要点帮我提取出来」期望 parse_document，Top5=['extract_document_assets', 'ai_tutor', 'ai_bookkeeping', 'configure_automation_task', 'desktop_browser']
- held-tool-001「把文件读写这几个工具打包成一个工具集给我」期望 tool_pack，Top5=['read_file', 'list_files', 'write_file', 'present_files', 'create_artifact']
- held-auto-017「每周一早上九点自动生成上周周报」期望 schedule_task，Top5=['generate_report', 'create_automation', 'generate_chart', 'finance_ledger_ops', 'ai_bookkeeping']
- held-auto-018「把下午三点的那个提醒改到四点」期望 schedule_task，Top5=['schedule_wakeup', 'edu_send_fee_reminder_batch', 'edu_send_fee_reminder', 'create_artifact', 'edu_list_fee_reminders']
- held-auto-019「今天还剩哪些日程安排」期望 list_scheduled_tasks，Top5=['hr_my_leaves', 'list_publish_tasks', 'hr_lifecycle_ops', 'team_task', 'get_tool_schema']
- held-auto-022「看看这个工作流的历史执行记录」期望 workflow_instance_status，Top5=['workflow_resume', 'session_search', 'review_pr', 'terminal', 'run_workflow']
- held-team-001「把整理竞品资料这个活派给下面的人」期望 team_task，Top5=['search_knowledge', 'workspace_agents', 'ai_bookkeeping', 'orchestrate_agents', 'generate_report']
- held-team-015「看看这个代理最近一次执行用了多少 token」期望 agent_ops，Top5=['get_publish_stats', 'review_pr', 'find_import_edges', 'list_publish_tasks', 'edu_my_bills']
- held-team-016「让子代理把这份报告翻译成英文」期望 subagent_job，Top5=['generate_report', 'send_team_message', 'create_artifact', 'resolve_conflict', 'orchestrate_agents']
- held-media-101「根据这段描述生成一张海报」期望 image_generation，Top5=['generate_report', 'music_generation', 'generate_content', 'vision_analyze', 'generate_chart']
- held-browser-104「把页面上的表格数据抓成 JSON」期望 browser_extract_dom，Top5=['workbook_write_cells', 'fetch_url', 'sheet_formula_eval', 'extract_web', 'crawl_site']
- held-desktop-101「按 Ctrl+S 保存当前文档」期望 computer_keyboard_hotkey，Top5=['todo_write', 'workbook_open', 'workbook_close', 'search_knowledge', 'find_import_edges']
- held-hr-101「算一下我这个月工资扣完五险一金还剩多少」期望 hr_payroll_calc，Top5=['hr_my_payroll', 'hr_insurance_readiness', 'hr_my_leaves', 'social_insurance_calc', 'ai_payroll_handoff']

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
