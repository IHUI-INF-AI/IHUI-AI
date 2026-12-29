<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 工具 strict 适用性分级

- 工具总数：176
- strict 已达标：23（13.1%）

| 分档         | 数量 | 含义                                                              |
| ------------ | ---- | ----------------------------------------------------------------- |
| 已达标       | 23   |                                                                   |
| 零参         | 6    | 零参工具天然最窄，协议判据不计入 strict，不是缺口。               |
| 可选 ≤2      | 67   | 可做 nullable 化试点，但要付 schema 膨胀与模型误传 null 的代价。  |
| 可选 >2      | 50   | nullable 化会逼模型每次传一串 null，净收益为负。                  |
| 多动作宽工具 | 30   | 参数集是多个 action 的并集，strict 化等于逼传全量；正解是拆工具。 |

## 可选 ≤2（67）

`advisor_consult`、`analyze_code`、`audio_transcription`、`auto_rebuild_codebase`、`browser_click_element`、`browser_navigate`、`browser_screenshot`、`browser_scroll`、`browser_type_text`、`browser_wait_for_element`、`computer_clipboard_get`、`computer_clipboard_set`、`computer_keyboard_type`、`computer_mouse_click`、`computer_mouse_move`、`computer_mouse_scroll`、`computer_screenshot_screen`、`context_recall`、`db_query`、`edu_approve_refund`、`edu_create_refund`、`edu_payment_summary`、`edu_reject_refund`、`edu_send_fee_reminder`、`edu_send_fee_reminder_batch`、`extract_web`、`fetch_readable`、`fetch_url`、`file_edit`、`finance_ledger_ops`、`finance_tax_ops`、`generate_chart`、`generate_test`、`get_diagnostics`、`get_publish_acceptance`、`get_publish_stats`、`hr_gap_ops`、`hr_import_ops`、`hr_insurance_readiness`、`hr_lifecycle_ops`、`hr_my_leaves`、`hr_org_ops`、`hr_payout_ops`、`hr_payroll_calc`、`hr_settle_ops`、`image_search`、`index_codebase`、`init_agents_md`、`knowledge_lookup`、`list_scheduled_tasks`、`parse_document`、`read_file`、`read_project_rule`、`read_team_inbox`、`read_tool_output`、`render_repo_tree`、`request_business_form`、`resolve_conflict`、`schedule_wakeup`、`send_to_session`、`session_search`、`terminal_send`、`terminal_signal`、`workbook_write_cells`、`workflow_resume`、`workflow_trigger`、`write_file`

## 多动作宽工具（30）

`agent_ops`、`agent_registry`、`ai_bookkeeping`、`ai_tax_filing`、`ai_tutor`、`create_publish_draft`、`desktop_browser`、`edu_create_payment_record`、`git_operations`、`image_batch`、`image_edit`、`master_memory`、`music_generation`、`orchestrate_agents`、`precheck_content`、`prepare_publish_draft`、`publish_preflight`、`run_command`、`sandbox_session`、`search_knowledge`、`send_team_message`、`social_insurance_calc`、`special_deduction_calc`、`subtitle_add`、`team_task`、`terminal`、`update_publish_draft`、`video_edit`、`video_generation`、`workspace_agents`
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
