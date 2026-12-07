<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

工具检索基线（生产检索器：app.services.tool_search.ToolSearchIndex.search (offline bm25+signals)）

- 用例：200
- Recall@1：72.5%
- Recall@5：95.5%
- MRR：0.828

Top-5 未命中：

- held-office-008「给新员工写一份入职指引，分步骤那种」期望 generate_content，Top5=['hr_lifecycle_ops', 'workbook_write_cells', 'hr_org_ops', 'hr_gap_ops', 'hr_my_attendance']
- held-tool-003「把刚才那个后台任务的完整输出读出来」期望 read_tool_output，Top5=['bg_command_output', 'run_in_background', 'run_command_background', 'voice_tts', 'run_workflow']
- held-auto-018「把下午三点的那个提醒改到四点」期望 schedule_task，Top5=['schedule_wakeup', 'edu_send_fee_reminder_batch', 'edu_send_fee_reminder', 'edu_list_fee_reminders', 'create_artifact']
- held-auto-022「看看这个工作流的历史执行记录」期望 workflow_instance_status，Top5=['workflow_resume', 'session_search', 'tool_pack', 'review_pr', 'run_workflow']
- held-team-015「看看这个代理最近一次执行用了多少 token」期望 agent_ops，Top5=['get_publish_stats', 'read_file', 'review_pr', 'list_publish_tasks', 'find_import_edges']
- held-team-016「让子代理把这份报告翻译成英文」期望 subagent_job，Top5=['generate_report', 'send_team_message', 'create_artifact', 'resolve_conflict', 'orchestrate_agents']
- held-browser-103「把鼠标移到那个菜单上，展开子菜单」期望 browser_hover，Top5=['computer_mouse_move', 'computer_mouse_scroll', 'computer_mouse_click', 'computer_keyboard_press', 'computer_keyboard_hotkey']
- held-hr-101「算一下我这个月工资扣完五险一金还剩多少」期望 hr_payroll_calc，Top5=['hr_my_payroll', 'social_insurance_calc', 'hr_insurance_readiness', 'hr_my_leaves', 'ai_payroll_handoff']
- held-edu-105「给张三录一笔学费缴费记录」期望 edu_create_payment_record，Top5=['edu_list_payment_records', 'edu_my_bills', 'edu_list_fee_reminders', 'edu_list_refunds', 'edu_list_arrears']

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
