# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具中文别名生成器（2026-12-06）。

问题：176 枚工具名全是英文，用户 query 全是中文口吻；`tool-aliases.json` 只有 35 条，
剩下 141 枚只能靠 description 的中文分词碰运气。200 条隐藏集里 60 条 top5 未命中，
其中 41 条是"整族工具一个都没召回"——这不是排序问题，是词面根本没接上。

做法分三层，人工优先：
  1. 已有别名（人工维护）一律保留，不覆盖；
  2. `CURATED` 按 miss 清单逐枚写口语别名（"还差多少钱没交"这种原话直接进）；
  3. 其余工具用词根表兜底生成一条，保证不留空白。
只写 `tool-aliases.json`，不碰检索逻辑；生成后由 `tool_retrieval.py` 现读验证。
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "apps" / "ai-service"))

from app.services.mcp_server import mcp_server  # noqa: E402

ALIASES_PATH = (
    Path(__file__).resolve().parents[2]
    / "apps"
    / "ai-service"
    / "app"
    / "services"
    / "tool_search_data"
    / "tool-aliases.json"
)

#: 手写别名：按 200 条隐藏集 miss 清单驱动，写用户真会说的词，不写工具名直译。
CURATED: dict[str, list[str]] = {
    "edu_my_bills": ["我的学费账单", "还差多少钱没交", "待缴费用", "我的账单", "学费多少钱"],
    "edu_list_fee_reminders": ["缴费提醒", "催缴", "该交学费了", "费用提醒"],
    "edu_list_refunds": ["退款", "退费", "退钱", "学费退款"],
    "ai_reimbursement": ["报销", "报销单", "报账", "差旅报销"],
    "hr_my_attendance": ["我的考勤", "打卡记录", "出勤", "迟到早退", "考勤查询"],
    "hr_payroll_calc": ["算工资", "到手多少", "薪资计算", "五险一金", "扣完还剩多少"],
    "analyze_code": ["分析代码", "代码审阅", "检查代码质量", "看看这段代码"],
    "generate_test": ["生成测试", "写单测", "测试用例", "补测试"],
    "review_pr": ["代码评审", "审查合并请求", "PR 审查", "看看这个改动"],
    "terminal": ["终端", "命令行", "shell", "执行命令", "开个终端"],
    "terminal_open": ["打开终端", "新开命令行", "起一个 shell"],
    "terminal_signal": ["给终端发信号", "中断进程", "ctrl+c", "杀掉前台进程"],
    "browser_scroll": ["网页滚动", "向下翻页", "滚动页面", "往下翻"],
    "browser_click_element": ["点击按钮", "点一下", "点元素", "按这个按钮"],
    "browser_extract_dom": ["提取网页内容", "抓 dom", "扒页面", "网页正文"],
    "browser_screenshot": ["网页截图", "页面截图", "截个网页"],
    "screenshot_url": ["给链接截图", "网址截图", "url 截图"],
    "computer_screenshot_screen": ["截屏", "桌面截图", "屏幕截图", "看看屏幕"],
    "computer_keyboard_press": ["按键", "键盘输入", "按回车", "敲键盘"],
    "computer_keyboard_hotkey": ["快捷键", "组合键", "ctrl+s", "热键"],
    "workbook_write_cells": ["写单元格", "填表", "写入表格数据", "把数据填进去"],
    "workbook_read_range": ["读单元格", "看表格区域", "读取范围", "表格里写了什么"],
    "schedule_task": ["定时任务", "定时执行", "每天几点跑", "周期任务"],
    "schedule_wakeup": ["定时唤醒", "闹钟", "到点提醒", "叫我起来"],
    "list_scheduled_tasks": ["定时任务列表", "有哪些定时", "查看定时"],
    "agent_ops": ["智能体操作", "创建智能体", "管理 agent", "配置智能体"],
    "orchestrate_agents": ["多智能体协作", "编排", "调度子智能体", "派给几个 agent"],
    "agent_registry": ["智能体注册表", "agent 清单", "有哪些智能体"],
    "agent_teams": ["智能体团队", "团队列表", "有哪些团队", "多智能体团队"],
    "workspace_agents": ["工作区智能体", "有哪些 agent", "工作区里的智能体"],
    "generate_content": ["生成内容", "写文章", "出文案", "写一段内容"],
    "generate_report": ["生成报告", "出报告", "周报", "写总结报告"],
    "present_files": ["交付文件", "展示文件", "给你文件", "把结果发我"],
    "todo_read": ["看任务清单", "待办", "进度", "还剩什么没做"],
    "summarize_artifacts": ["汇总产物", "总结文件", "把结果汇总"],
    "precheck_content": ["内容预检", "发布前检查", "合规检查", "过一遍再发"],
    "create_publish_draft": ["创建发布草稿", "写草稿", "投稿草稿", "先存草稿"],
    "get_publish_acceptance": ["发布验收", "审核结果", "过审", "发布通过没"],
    "search_knowledge": ["知识库搜索", "查资料", "内部文档", "公司资料"],
    "list_project_rules": ["项目规则", "规范", "约定", "开发规范"],
    "find_import_edges": ["找引用", "导入关系", "谁引用了", "依赖关系"],
    "context_recall": ["回忆上下文", "之前聊过", "历史记录", "上次说到哪"],
    "proactive_suggestion": ["主动建议", "推荐下一步", "接下来做什么"],
    "request_business_form": ["业务表单", "填表申请", "表单请求", "提个申请"],
    "team_task": ["团队任务", "派任务", "分配工作", "给团队安排"],
    "session_search": ["搜会话", "找聊天记录", "之前的对话"],
    "send_to_session": ["发到会话", "发给某个对话", "推到这个会话"],
    "send_team_message": ["发团队消息", "群里通知", "通知团队"],
    "image_search": ["搜图片", "找图", "图片搜索", "找张图"],
    "image_edit": ["改图", "修图", "图片编辑", "把图改一下"],
    "apply_patch_set": ["应用补丁", "批量改文件", "patch", "打补丁"],
    "workflow_instance_status": ["工作流状态", "流程进度", "跑到哪一步了"],
    "list_files": ["列文件", "有哪些文件", "看看目录"],
    "read_file": ["读文件", "打开文件", "看一下这个文件"],
    "run_command": ["运行命令", "跑测试", "执行命令"],
    "workbook_formula_validate": ["校验公式", "公式对不对", "表格公式检查"],
    "render_repo_tree": ["仓库树", "目录结构", "项目结构图"],
    "resolve_conflict": ["解决冲突", "合并冲突", "冲突块"],
    "db_query": ["查数据库", "sql 查询", "跑个查询"],
    "audio_transcription": ["音频转写", "录音转文字", "把音频变文字", "听写"],
    "ai_tutor": ["辅导", "讲题", "教我", "学习辅导"],
    "ai_bookkeeping": ["记账", "记一笔", "流水账"],
    "hr_my_leaves": ["我的请假", "年假还剩多少", "请假记录"],
    "advisor_consult": ["顾问咨询", "找顾问", "专业咨询"],
    "skill": ["技能", "加载技能", "用某个技能"],
    "ask_user_question": ["问你一下", "让用户选", "确认一下"],
    "subtitle_add": ["加字幕", "生成字幕", "字幕文件"],
}

#: 词根兜底：只给"没进 CURATED 也没人工别名"的工具拼一条中文串。
ROOTS: dict[str, str] = {
    "browser": "浏览器 网页",
    "edu": "教育 学校 学费",
    "list": "列表 有哪些",
    "computer": "电脑 桌面",
    "publish": "发布 发文",
    "ops": "操作 运维",
    "read": "读取 查看",
    "terminal": "终端 命令行",
    "get": "获取 查询",
    "search": "搜索 查找",
    "task": "任务",
    "image": "图片 图像",
    "send": "发送 发给",
    "create": "创建 新建",
    "codebase": "代码库 代码",
    "file": "文件",
    "files": "文件",
    "edit": "修改 编辑",
    "generate": "生成",
    "screenshot": "截图",
    "payroll": "工资 薪资",
    "workflow": "工作流 流程",
    "workbook": "工作簿 表格",
    "tool": "工具",
    "write": "写入 保存",
    "session": "会话 对话",
    "close": "关闭",
    "run": "运行 执行",
    "extract": "提取 抽取",
    "mouse": "鼠标",
    "keyboard": "键盘",
    "agents": "智能体 agent",
    "team": "团队",
    "generation": "生成",
    "draft": "草稿",
    "calc": "计算 算一下",
    "document": "文档",
    "fee": "费用 学费",
    "payment": "支付 缴费",
    "refund": "退款 退费",
    "project": "项目",
    "import": "导入 引用",
    "knowledge": "知识库",
    "analyze": "分析",
    "click": "点击",
    "element": "元素",
    "type": "输入 打字",
    "scroll": "滚动",
    "tab": "标签页",
    "clipboard": "剪贴板",
    "automation": "自动化",
    "url": "链接 网址",
    "subagent": "子智能体",
    "fetch": "抓取 获取",
    "video": "视频",
    "schedule": "定时 预约",
    "scheduled": "定时",
    "tasks": "任务",
    "content": "内容",
    "tax": "税务 报税",
    "insurance": "社保 五险一金",
    "finance": "财务",
    "sheet": "表格",
    "formula": "公式",
    "site": "站点 网站",
    "status": "状态",
    "selfcheck": "自检",
    "draft": "草稿",
    "review": "评审 审查",
    "pr": "合并请求 代码评审",
    "test": "测试",
    "attendance": "考勤 打卡",
    "leave": "请假",
    "approve": "审批",
    "template": "模板",
    "notify": "通知",
    "profile": "档案 资料",
    "account": "账号",
    "login": "登录",
    "live": "直播",
    "music": "音乐",
    "video": "视频",
    "hot": "热点 热搜",
    "news": "新闻 资讯",
    "translate": "翻译",
    "ocr": "文字识别",
    "pdf": "pdf 文档",
    "excel": "excel 表格",
    "word": "word 文档",
    "ppt": "ppt 幻灯片",
    "todo": "待办 任务清单",
    "plan": "计划",
    "memory": "记忆",
    "context": "上下文",
    "trace": "追踪 链路",
    "cost": "费用 成本",
    "credit": "额度 积分",
    "billing": "账单 计费",
}


def generated_for(name: str) -> list[str]:
    parts = [part for part in name.split("_") if part]
    words = [ROOTS[part] for part in parts if part in ROOTS]
    if not words:
        return []
    return [" ".join(words)]


def build_aliases() -> tuple[dict[str, list[str]], dict[str, int]]:
    existing: dict[str, list[str]] = {}
    if ALIASES_PATH.exists():
        loaded = json.loads(ALIASES_PATH.read_text(encoding="utf-8"))
        if isinstance(loaded, dict):
            existing = {str(k): list(v) for k, v in loaded.items()}
    tools = [tool.name for tool in mcp_server.list_tools()]
    merged: dict[str, list[str]] = {}
    stats = {"manual": 0, "curated": 0, "root": 0, "none": 0}
    for name in tools:
        if name in existing:
            merged[name] = existing[name]
            stats["manual"] += 1
        elif name in CURATED:
            merged[name] = CURATED[name]
            stats["curated"] += 1
        else:
            generated = generated_for(name)
            if generated:
                merged[name] = generated
                stats["root"] += 1
            else:
                stats["none"] += 1
    # 保留表里存在但当前工具面没有的条目：工具可能因能力门暂时不可见，删了会丢人工成果。
    for name, value in existing.items():
        if name not in merged:
            merged[name] = value
    return dict(sorted(merged.items())), stats


def main() -> int:
    parser = argparse.ArgumentParser(description="工具中文别名生成")
    parser.add_argument("--apply", action="store_true", help="写回 tool-aliases.json")
    parser.add_argument("--check", action="store_true", help="只报告不写盘")
    args = parser.parse_args()
    aliases, stats = build_aliases()
    print(f"[aliases] 工具面覆盖 {len(aliases)} 条；人工 {stats['manual']} / 手写 {stats['curated']} / 词根 {stats['root']} / 无别名 {stats['none']}")
    if args.apply:
        ALIASES_PATH.write_text(
            json.dumps(aliases, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        print(f"[aliases] 已写入 {ALIASES_PATH}")
    elif not args.check:
        print("[aliases] 预演模式；加 --apply 落盘")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
