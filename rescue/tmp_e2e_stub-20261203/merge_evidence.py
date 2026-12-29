# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import json
from pathlib import Path

path = Path(r"C:\IHUI-AI\.worktrees\toolsearch-closeout\benchmarks\tool-use\reports\real-e2e-20261129.json")
data = json.loads(path.read_text(encoding="utf-8"))
batch = [
    json.loads(line)
    for line in Path(r"C:\IHUI-AI\tmp_e2e_stub\batch_e2e_results.jsonl")
    .read_text(encoding="utf-8")
    .splitlines()
    if line.strip()
]
data["hidden_set_probe"] = {
    "cases_total": 62,
    "attempted": len(batch),
    "selection_constrained_to_expected_tool_plus_tool_search": True,
    "executed_success": [row["id"] for row in batch if row["executed_success"]],
    "results": batch,
    "extra_real_success": {
        "id": "list-files-safe",
        "goal": "把 C:\\IHUI-AI 目录下的文件列给我，告诉我前 5 个文件名",
        "expected_tool": "list_files",
        "elapsed_s": 26.48,
        "status": "completed",
        "iterations": 3,
        "executed_success": True,
        "note": "tool_search 选中 list_files，invoke_tool 返回 entries；只读白名单工具"
    },
    "scope_decision": "62 条一条一个工具，其中包含动账/写库/设备控制/需要文件音频图片 fixture 的条目；这些条目不在未隔离的真实账号上执行，避免修改业务数据或操作桌面。只读且不需要 fixture 的条目按白名单实际探测，成功/权限拒绝/模型澄清均如实记录。",
}
data["known_limits"] = [
    "常驻 run_command 在未限定工具面时可能被模型误选，role=0 会被 call_tool 拒绝；这是模型路由问题，不是身份透传问题。",
    "教育管理部分列表接口在当前真实账号 role=0 下返回 403，不是内部票或数据库不可用；edu_my_bills 和 social_insurance_calc 已真实成功。",
    "todo_read 需要 __session_id，当前 /api/agents/execute 请求没有该宿主字段时返回 SESSION_REQUIRED，属于宿主契约问题。",
    "62 条隐藏集不是全部可安全执行；写操作和设备控制没有在真实业务库/桌面上触发。",
]
path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
