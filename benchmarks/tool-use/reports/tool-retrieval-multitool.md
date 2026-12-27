<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 多工具请求检索评测

- 用例：30 条，每条 2–3 个必需工具
- 单查询 coverage@10：81.1%，全中率 50.0%
- 子意图分解 coverage@10：82.2%，全中率 53.3%
- 每个子意图各调一次 search（各 5 个）：coverage 85.6%，全中率 63.3%，平均候选 12.33

## 分域

| 域 | 用例 | 单查询 coverage | 分解 coverage | 单查询全中 | 分解全中 |
|---|---:|---:|---:|---:|---:|
| education | 5 | 86.7% | 80.0% | 60.0% | 40.0% |
| finance_hr | 5 | 100.0% | 100.0% | 100.0% | 100.0% |
| code | 5 | 86.7% | 86.7% | 60.0% | 60.0% |
| web | 5 | 60.0% | 73.3% | 20.0% | 40.0% |
| desktop | 5 | 80.0% | 86.7% | 40.0% | 60.0% |
| media_meta | 5 | 73.3% | 66.7% | 20.0% | 20.0% |

## 分解后仍缺工具

- multi-edu-001「['edu_create_payment_record', 'edu_list_arrears', 'edu_send_fee_reminder_batch']」缺 ['edu_create_payment_record']，候选=['edu_list_arrears', 'edu_send_fee_reminder', 'edu_send_fee_reminder_batch', 'edu_list_students', 'edu_payment_summary', 'edu_list_fee_reminders', 'edu_my_bills']
- multi-edu-004「['edu_list_payment_records', 'edu_payment_summary', 'send_team_message']」缺 ['send_team_message']，候选=['edu_payment_summary', 'edu_list_tuition_fees', 'edu_send_fee_reminder', 'hr_my_attendance', 'subagent_job', 'ai_payroll_handoff', 'edu_list_payment_records', 'terminal', 'social_insurance_calc', 'edu_list_refunds']
- multi-edu-005「['edu_create_payment_record', 'edu_list_fee_reminders', 'edu_send_fee_reminder_batch']」缺 ['edu_create_payment_record']，候选=['edu_send_fee_reminder_batch', 'investigate_codebase', 'edu_list_arrears', 'edu_send_fee_reminder', 'image_search', 'edu_list_fee_reminders', 'list_project_rules', 'edu_list_students', 'edu_reject_refund', 'edu_approve_refund']
- multi-code-001「['file_edit', 'git_operations', 'run_command']」缺 ['file_edit']，候选=['generate_test', 'git_operations', 'finance_tax_ops', 'proactive_suggestion', 'list_symbol_definitions', 'notebook_edit', 'run_command', 'auto_rebuild_codebase', 'apply_patch_set', 'run_in_background']
- multi-code-005「['apply_patch_set', 'find_import_edges', 'list_files']」缺 ['find_import_edges']，候选=['index_codebase', 'apply_patch_set', 'list_files', 'file_edit', 'sheet_formula_eval', 'list_project_rules', 'edu_send_fee_reminder_batch', 'read_project_rule', 'finance_tax_ops', 'write_file']
- multi-web-001「['browser_click_element', 'browser_navigate', 'browser_screenshot']」缺 ['browser_navigate']，候选=['browser_screenshot', 'subagent_job', 'browser_click_element', 'screenshot_url', 'run_workflow', 'browser_selfcheck', 'computer_screenshot_screen', 'run_in_background', 'list_publish_accounts', 'browser_selfcheck_screenshot']
- multi-web-003「['browser_click_element', 'browser_switch_tab', 'browser_wait_for_element']」缺 ['browser_wait_for_element']，候选=['browser_switch_tab', 'computer_mouse_click', 'browser_click_element', 'browser_close_tab', 'browser_selfcheck', 'browser_screenshot', 'ai_bookkeeping', 'read_project_rule', 'computer_keyboard_press', 'ai_tax_filing']
- multi-web-004「['browser_click_element', 'browser_select_option', 'browser_type_text']」缺 ['browser_click_element', 'browser_type_text']，候选=['browser_select_option', 'image_search', 'web_search', 'db_query', 'search_web', 'file_search', 'social_insurance_calc', 'advisor_consult', 'search_codebase', 'edu_send_fee_reminder_batch']
- multi-desk-001「['computer_active_window', 'computer_clipboard_get', 'computer_screenshot_screen']」缺 ['computer_clipboard_get']，候选=['computer_screenshot_screen', 'computer_active_window', 'create_publish_draft', 'browser_scroll', 'screenshot_url', 'computer_clipboard_set', 'read_file', 'browser_screenshot', 'file_search', 'browser_selfcheck']
- multi-desk-005「['computer_keyboard_type', 'computer_mouse_click', 'computer_mouse_move']」缺 ['computer_keyboard_type']，候选=['computer_mouse_move', 'search_codebase', 'computer_mouse_click', 'web_search', 'browser_click_element', 'computer_mouse_scroll', 'search_web', 'ai_bookkeeping', 'file_search', 'browser_hover']
- multi-media-001「['audio_transcription', 'generate_report', 'send_team_message']」缺 ['generate_report', 'send_team_message']，候选=['audio_transcription', 'team_task', 'get_tool_schema', 'voice_tts', 'subagent_job', 'orchestrate_agents', 'edu_list_fee_reminders', 'image_generation', 'workflow_resume', 'edu_send_fee_reminder_batch']
- multi-media-003「['image_generation', 'image_search', 'present_files']」缺 ['image_generation']，候选=['present_files', 'fetch_readable', 'generate_chart', 'create_artifact', 'generate_report', 'image_search', 'init_agents_md', 'finance_tax_ops', 'extract_document_assets', 'sheet_formula_validate']
- multi-media-004「['generate_report', 'read_image', 'vision_analyze']」缺 ['generate_report']，候选=['vision_analyze', 'proactive_suggestion', 'read_image', 'team_task', 'computer_clipboard_get', 'analyze_code', 'image_edit', 'image_generation', 'generate_chart', 'configure_automation_task']
- multi-media-005「['create_artifact', 'knowledge_lookup', 'session_search']」缺 ['create_artifact']，候选=['session_search', 'init_agents_md', 'knowledge_lookup', 'image_generation', 'orchestrate_agents', 'edu_list_fee_reminders', 'generate_report', 'search_web', 'get_publish_task', 'publish_preflight']
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
