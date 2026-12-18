# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具返回契约（自动生成，勿手改）。

来源：benchmarks/tool-use/audit_output_contracts.py 的静态审计（stable 档，required 取分支交集）。
重生成：python benchmarks/tool-use/gen_output_schemas.py --apply
"""

from __future__ import annotations

from typing import Any

AUTO_OUTPUT_SCHEMAS: dict[str, dict[str, Any]] = {
    "advisor_consult": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "ai_bookkeeping": {
        "type": "object",
        "required": ["message", "ok", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "ai_payroll_handoff": {
        "type": "object",
        "required": ["message", "ok", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "ai_reimbursement": {
        "type": "object",
        "required": ["message", "ok", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "ai_tax_filing": {
        "type": "object",
        "required": ["message", "ok", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "ai_tutor": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "analyze_code": {
        "type": "object",
        "required": ["language", "ok", "tool"],
        "properties": {"language": {}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "apply_patch_set": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "ask_user_question": {
        "type": "object",
        "required": ["error", "errorCode", "ok", "tool"],
        "properties": {"error": {"type": "string"}, "errorCode": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "audio_transcription": {
        "type": "object",
        "required": ["ok", "text", "tool"],
        "properties": {"ok": {"type": "boolean"}, "text": {}, "tool": {"type": "string"}},
    },
    "auto_rebuild_codebase": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "bg_task_status": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "browser_selfcheck": {
        "type": "object",
        "required": ["error", "ok", "tool"],
        "properties": {"error": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "browser_selfcheck_screenshot": {
        "type": "object",
        "required": ["error", "ok", "tool"],
        "properties": {"error": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "cancel_scheduled_task": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "configure_automation_task": {
        "type": "object",
        "required": ["action", "config_id", "configured", "executed", "execution_result", "ok", "task_id", "tool"],
        "properties": {"action": {}, "config_id": {}, "configured": {}, "executed": {}, "execution_result": {}, "ok": {"type": "boolean"}, "task_id": {}, "tool": {"type": "string"}},
    },
    "crawl_site": {
        "type": "object",
        "required": ["message", "ok", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "create_artifact": {
        "type": "object",
        "required": ["message", "ok", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "create_automation": {
        "type": "object",
        "required": ["message", "ok", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "create_publish_draft": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "db_query": {
        "type": "object",
        "required": ["message", "ok", "rows", "sql", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "rows": {}, "sql": {}, "tool": {"type": "string"}},
    },
    "document_tables": {
        "type": "object",
        "required": ["message", "ok", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "edu_list_arrears": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "edu_list_fee_reminders": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "edu_list_payment_records": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "edu_list_refunds": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "edu_list_students": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "edu_list_tuition_fees": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "edu_my_bills": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "edu_payment_summary": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "edu_send_fee_reminder": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "edu_send_fee_reminder_batch": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "extract_document_assets": {
        "type": "object",
        "required": ["message", "ok", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "extract_web": {
        "type": "object",
        "required": ["message", "ok", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "fetch_readable": {
        "type": "object",
        "required": ["message", "ok", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "fetch_url": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "file_edit": {
        "type": "object",
        "required": ["file_path", "ok", "tool"],
        "properties": {"file_path": {}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "file_search": {
        "type": "object",
        "required": ["matches", "message", "ok", "path", "query", "tool"],
        "properties": {"matches": {}, "message": {"type": "string"}, "ok": {"type": "boolean"}, "path": {"type": "string"}, "query": {"type": "string"}, "tool": {"type": "string"}},
    },
    "find_import_edges": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "generate_chart": {
        "type": "object",
        "required": ["message", "ok", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "generate_content": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "generate_report": {
        "type": "object",
        "required": ["message", "ok", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "generate_test": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "get_diagnostics": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "get_publish_acceptance": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "get_publish_stats": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "get_publish_task": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "get_tool_schema": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "git_operations": {
        "type": "object",
        "required": ["action", "message", "ok", "output", "repo", "tool"],
        "properties": {"action": {}, "message": {"type": "string"}, "ok": {"type": "boolean"}, "output": {}, "repo": {}, "tool": {"type": "string"}},
    },
    "image_batch": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "image_edit": {
        "type": "object",
        "required": ["error", "errorCode", "ok", "saved_path", "tool"],
        "properties": {"error": {"type": "string"}, "errorCode": {"type": "string"}, "ok": {"type": "boolean"}, "saved_path": {}, "tool": {"type": "string"}},
    },
    "image_search": {
        "type": "object",
        "required": ["message", "ok", "query", "results", "tool", "total"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "query": {"type": "string"}, "results": {}, "tool": {"type": "string"}, "total": {"type": "integer"}},
    },
    "index_codebase": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "knowledge_lookup": {
        "type": "object",
        "required": ["duration_ms", "errors", "hits", "message", "ok", "query", "tool"],
        "properties": {"duration_ms": {}, "errors": {}, "hits": {}, "message": {"type": "string"}, "ok": {"type": "boolean"}, "query": {"type": "string"}, "tool": {"type": "string"}},
    },
    "list_files": {
        "type": "object",
        "required": ["ok", "path", "tool"],
        "properties": {"ok": {"type": "boolean"}, "path": {"type": "string"}, "tool": {"type": "string"}},
    },
    "list_project_rules": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "list_publish_accounts": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "list_publish_tasks": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "list_scheduled_tasks": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "list_symbol_definitions": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "map_site": {
        "type": "object",
        "required": ["message", "ok", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "music_generation": {
        "type": "object",
        "required": ["audio_url", "error", "errorCode", "ok", "tool"],
        "properties": {"audio_url": {}, "error": {"type": "string"}, "errorCode": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "notebook_edit": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "parse_document": {
        "type": "object",
        "required": ["message", "ok", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "precheck_content": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "prepare_publish_draft": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "present_files": {
        "type": "object",
        "required": ["ok", "presented", "tool"],
        "properties": {"ok": {"type": "boolean"}, "presented": {}, "tool": {"type": "string"}},
    },
    "proactive_suggestion": {
        "type": "object",
        "required": ["message", "ok", "suggestions", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "suggestions": {}, "tool": {"type": "string"}},
    },
    "publish_preflight": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "read_file": {
        "type": "object",
        "required": ["content", "ok", "path", "tool"],
        "properties": {"content": {}, "ok": {"type": "boolean"}, "path": {"type": "string"}, "tool": {"type": "string"}},
    },
    "read_image": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "read_project_rule": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "read_tool_output": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "render_repo_tree": {
        "type": "object",
        "required": ["ok", "path", "tool"],
        "properties": {"ok": {"type": "boolean"}, "path": {"type": "string"}, "tool": {"type": "string"}},
    },
    "request_business_form": {
        "type": "object",
        "required": ["error", "errorCode", "message", "ok", "tool"],
        "properties": {"error": {"type": "string"}, "errorCode": {"type": "string"}, "message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "resolve_conflict": {
        "type": "object",
        "required": ["file_path", "ok", "tool"],
        "properties": {"file_path": {}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "review_pr": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "run_command": {
        "type": "object",
        "required": ["command", "message", "ok", "tool"],
        "properties": {"command": {"type": "string"}, "message": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "run_workflow": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "sandbox_session": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "schedule_task": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "schedule_wakeup": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "screenshot_url": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "search_codebase": {
        "type": "object",
        "required": ["degraded", "matches", "message", "mode", "ok", "path", "query", "reasons", "stages", "stats", "tool"],
        "properties": {"degraded": {"type": "boolean"}, "matches": {}, "message": {"type": "string"}, "mode": {}, "ok": {"type": "boolean"}, "path": {"type": "string"}, "query": {"type": "string"}, "reasons": {}, "stages": {}, "stats": {}, "tool": {"type": "string"}},
    },
    "search_knowledge": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "search_web": {
        "type": "object",
        "required": ["max_results", "message", "ok", "queries", "query", "results", "tool"],
        "properties": {"max_results": {}, "message": {"type": "string"}, "ok": {"type": "boolean"}, "queries": {}, "query": {"type": "string"}, "results": {}, "tool": {"type": "string"}},
    },
    "send_to_session": {
        "type": "object",
        "required": ["code", "delivered", "ok", "tool"],
        "properties": {"code": {}, "delivered": {}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "session_search": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "sheet_formula_eval": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "sheet_formula_validate": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "skill": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "social_insurance_calc": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "special_deduction_calc": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "subagent_job": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "subtitle_add": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "summarize_artifacts": {
        "type": "object",
        "required": ["artifacts", "conversation_id", "message", "ok", "plans", "sources", "tool", "tool_calls_summary"],
        "properties": {"artifacts": {}, "conversation_id": {}, "message": {"type": "string"}, "ok": {"type": "boolean"}, "plans": {}, "sources": {}, "tool": {"type": "string"}, "tool_calls_summary": {}},
    },
    "team_task": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "terminal": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "terminal_close": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "terminal_list": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "terminal_open": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "terminal_read": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "terminal_send": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "terminal_signal": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "todo_read": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "todo_write": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "update_publish_draft": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "video_edit": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "vision_analyze": {
        "type": "object",
        "required": ["error", "ok", "tool"],
        "properties": {"error": {"type": "string"}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "voice_tts": {
        "type": "object",
        "required": ["audio_url", "ok", "tool"],
        "properties": {"audio_url": {}, "ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "web_search": {
        "type": "object",
        "required": ["message", "ok", "query", "results", "tool"],
        "properties": {"message": {"type": "string"}, "ok": {"type": "boolean"}, "query": {"type": "string"}, "results": {}, "tool": {"type": "string"}},
    },
    "workbook_close": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "workbook_open": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "workbook_read_range": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "workbook_write_cells": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "workflow_instance_status": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "workflow_resume": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "workflow_trigger": {
        "type": "object",
        "required": ["ok", "tool"],
        "properties": {"ok": {"type": "boolean"}, "tool": {"type": "string"}},
    },
    "write_file": {
        "type": "object",
        "required": ["ok", "path", "tool"],
        "properties": {"ok": {"type": "boolean"}, "path": {"type": "string"}, "tool": {"type": "string"}},
    },
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
