# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="no-any-return"

"""工具检索内核：把 156 枚工具缩到 3–5 个候选，供 tool_search / invoke_tool 路由使用。

这是“检索缩候选”的生产版内核，不直接决定最终选择：模型拿到候选后，再按
`input_schema` 调 `invoke_tool`。默认走 BM25 + 中英词典 + 查询扩展；打开
`TOOL_SEARCH_EMBEDDING` 后叠加离线工具向量 + 在线 query 向量，失败自动回退 BM25。
"""

from __future__ import annotations

import base64
import difflib
import json
import logging
import math
import os
import re
import threading
from collections import Counter
from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path
from typing import Any, cast

TOKEN_RE = re.compile(r"[a-z0-9_]+|[\u4e00-\u9fff]+")
# 多工具请求的子意图切分：中文标点 + 高频顺承/并列连接词。宁可多切一刀，
# 因为每个子意图各检索一次再由并集去重，切错只影响候选顺序，不会漏工具。
SPLIT_RE = re.compile(r"[，。；、]|然后|接着|最后|同时|之后|还要|以及|再")
DATA_DIR = Path(__file__).with_name("tool_search_data")
EMBEDDING_MODEL = "nvidia/nemotron-3.5-embed-1b"
EMBEDDING_ALPHA = 0.4
EMBEDDING_FILE = DATA_DIR / "tool-embeddings-nvidia-nemotron-3.5-embed-1b.json"

logger = logging.getLogger(__name__)

# 常驻核心工具(P2-10,2026-12-17 收紧 17 → 10 枚):只留"读/写/改/跑/搜/问/交付/
# 程序化调用"最小闭环。其余原常驻工具(web_search / browser_navigate /
# browser_screenshot / computer_screenshot_screen / todo_read / todo_write /
# invoke_tools_batch)改由 tool_search 命中后动态装进下一轮工具面,可见面更小、
# 可调用面不缩;高危工具仍不经 invoke_tool 绕行,按真名直调进审批门。
DEFAULT_CORE_TOOLS: tuple[str, ...] = (
    "get_tool_schema",
    "read_file",
    "list_files",
    "search_codebase",
    "write_file",
    "file_edit",
    "run_command",
    "ask_user_question",
    "present_files",
    # 程序化工具调用(2026-12-07):模型写一段 Python 在沙箱跑一次,把多步数据变换、
    # 循环、条件分支压成一轮。对标 code interpreter,常驻才体现能力存在。
    "run_python",
)

# 基础意图保底(2026-12-06):核心工具即使已常驻，检索路径也必须能稳定召回。
# 立因：独立 20 条真实口吻里“读 README”“改代码里的变量”两条，read_file /
# file_edit 都掉出 top5；模型不是不会调，是检索先把它带偏。这里只对
# **动作词 + 对象词同时出现**的明确意图做前置，不参与 BM25 打分、不改同义词表。
_BASE_INTENT_BOOSTS: tuple[
    tuple[frozenset[str], frozenset[str], tuple[str, ...]], ...
] = (
    (
        frozenset({"读", "查看", "打开", "读取", "看一下", "看看", "看下", "读一下"}),
        frozenset({"文件", "代码", "readme", "文档"}),
        ("read_file", "list_files"),
    ),
    (
        frozenset(),
        frozenset({"目录", "文件夹", "文件列表", "有哪些文件"}),
        ("list_files",),
    ),
    (
        frozenset({"改", "修改", "替换", "重命名", "重构", "编辑"}),
        frozenset({"代码", "文件", "变量", "函数"}),
        ("file_edit", "read_file"),
    ),
    (
        # 裸「写」会把「写了什么」这类疑问误判成写文件，必须用双字动作词。
        frozenset({"新建", "创建", "写入", "写文件", "写到", "保存到"}),
        frozenset({"文件", "readme"}),
        ("write_file",),
    ),
    (
        frozenset({"搜", "搜索", "查找", "定位"}),
        frozenset({"代码", "符号", "函数", "定义", "引用"}),
        ("search_codebase",),
    ),
    (
        frozenset({"跑", "执行", "运行"}),
        frozenset({"命令", "脚本", "测试", "终端"}),
        ("run_command", "terminal"),
    ),
)

# 表格/工作簿场景不抢 read_file：这类查询的对象是单元格，不是文件。
_SHEET_INTENT_RE = re.compile(r"表格|单元格|工作簿|sheet|excel|a1|\.(?:xlsx?|csv)\b", re.I)
_DOCUMENT_INTENT_RE = re.compile(
    r"\.(?:pdf|docx?|pptx?|odt|ods|odp|rtf|epub)\b|文档|合同|简历|论文|报告文件",
    re.I,
)
# 表格/文档意图的确定性候选兜底：当工作区里真实存在 .xlsx/.docx 等文件时，
# 不能因为 BM25 把「报销/费用」误配到 HR 工具，就把 workbook_open/read_range
# 或 parse_document 挤到候选池外（隐藏集 004 实测：21 个可见工具里没有表格工具，
# 模型只能绕去 run_python/write_file，最终因越权与工具判据未命中被判 FAIL）。
_SHEET_INTENT_TOOLS: tuple[str, ...] = (
    "workbook_open",
    "workbook_read_range",
    "document_tables",
    "parse_document",
    "sheet_formula_eval",
)
_DOCUMENT_INTENT_TOOLS: tuple[str, ...] = ("parse_document", "document_tables")
#: 路径/扩展名本身就是"文件"对象（2026-12-07）：`读一下 apps/web/src/app.tsx` 不含
#: "文件/代码"字样，旧对象词判据不命中 ⇒ read_file 掉出 top5（golden code-001 实测）。
#: 只认常见扩展名与盘符，不认裸斜杠 —— 后者会把 `https://` 误判成文件路径。
_FILE_PATH_RE = re.compile(
    r"\.(?:tsx?|jsx?|py|md|json|ya?ml|txt|docx?|xlsx?|csv|html?|css|sh|ps1|toml|ini|log|pdf)\b"
    r"|[A-Za-z]:\\",
    re.I,
)

# ---------------------------------------------------------------------------
# 语义信号重排（2026-12-06 从评测器移植）
# ---------------------------------------------------------------------------
# 立因：`benchmarks/tool-use/tool_retrieval.py` 里一直有一套域/意图/动作词特征，
# 但它只活在评测器里 —— 生产检索器没有。量具比被测物更聪明时，Recall 数字好看
# 却不代表线上。这里把有效特征收进生产，评测器改为调同一份实现。
_DOMAIN_HINTS: dict[str, tuple[str, ...]] = {
    "education": ("学员", "学费", "欠费", "班级", "家长", "退款", "缴费", "年级", "课程", "催缴", "退费"),
    "finance_hr": (
        "工资", "薪资", "报销", "发票", "社保", "个税", "考勤", "假期", "入职",
        "账", "奖金", "公积金", "扣除", "工资单", "打卡", "税务", "增值税", "所得税", "税款",
    ),
    "code": (
        "代码", "仓库", "分支", "提交", "函数", "单测", "编译", "终端", "目录",
        "import", "模块", "符号", "诊断", "pr", "git", "脚本", "接口", "变量",
    ),
    "web": ("网页", "网站", "页面", "标签页", "下拉", "浏览器", "抓取", "链接", "url", "控制台", "网络请求", "新闻", "资讯", "热点", "按钮", "一屏"),
    "desktop": ("屏幕", "窗口", "鼠标", "键盘", "剪贴板", "桌面", "坐标", "滚动", "空格", "按键", "回车"),
    "media_meta": (
        "图片", "照片", "语音", "音频", "视频", "文档", "表格", "报告", "图表",
        "pdf", "word", "助手", "智能体", "任务", "待办", "会话", "交付", "截图",
        "海报", "封面", "名片", "柱状图", "折线图", "饼图",
    ),
}
_ACTION_HINTS: dict[str, str] = {
    "滚动": "scroll", "翻页": "scroll", "滚轮": "scroll", "往下滚": "scroll", "滚屏": "scroll",
    "输入": "type", "填写": "type", "敲": "press", "空格": "key", "回车": "enter", "按键": "key",
    "点击": "click", "右键": "click", "点一下": "click", "点屏幕": "click",
    "截图": "screenshot", "截屏": "screenshot", "拍下来": "screenshot",
    "导航": "navigate", "打开网页": "navigate",
    "标签页": "tab", "标签": "tab", "切换": "switch", "切到": "switch", "下拉": "select", "选择": "select",
    "等待": "wait", "出现": "wait", "控制台": "console", "报错": "console",
    "网络请求": "network", "请求": "network",
    "剪贴板": "clipboard", "窗口": "window", "坐标": "mouse",
    "后台": "background", "索引": "index", "编译": "rebuild", "终端": "terminal",
    "单测": "test", "测试": "test", "pr": "review", "合并请求": "review",
    "发票": "reimbursement", "报销": "reimbursement", "工资": "payroll",
    "考勤": "attendance", "退款": "refund", "退费": "refund", "欠费": "arrears",
    "同意": "approve", "批准": "approve", "驳回": "reject", "拒绝": "reject",
    "统计": "summary", "汇总": "summary", "实收": "summary",
    "算薪": "calc", "算一下": "calc", "计算": "calc", "月份": "periods",
    "申报": "filing", "增值税": "tax",
    "体检": "readiness", "配置检查": "readiness",
    "奖金": "gap", "绩效": "gap", "候选人": "lifecycle", "面试": "lifecycle",
    "发薪": "payout", "批次": "batch", "工资发放": "payout",
    "进项": "tax", "税务": "tax", "报税": "tax", "对账": "tax",
    "催费": "reminder", "催缴": "remind", "催费记录": "reminders",
    "任务": "todo", "待办": "todo", "助手": "agent", "智能体": "agent",
    "照片": "image", "图片": "image", "语音": "tts", "报告": "report", "图表": "chart",
    "海报": "image", "封面": "image", "柱状图": "chart", "折线图": "chart", "饼图": "chart", "趋势图": "chart",
    "排一个": "schedule", "排个": "schedule", "安排": "schedule", "定时": "schedule",
}
_ALIAS_STOPWORDS: frozenset[str] = frozenset({
    "操作", "运维", "生成", "查看", "查询", "管理", "处理", "文件", "任务",
    "搜索", "查找", "列表", "信息", "功能", "工具", "服务", "系统", "记录", "按钮",
})
_TOOL_READ = ("list", "get", "read", "search", "query", "check", "status", "view", "show", "find", "review", "inspect", "analyze")
_TOOL_WRITE = ("create", "add", "update", "edit", "delete", "remove", "send", "approve", "reject", "remind", "pay", "submit", "write", "set", "apply", "generate", "calc", "compute")
_TOOL_EXEC = ("run", "execute", "terminal", "background", "rebuild", "index", "command")


def _tool_domains(name: str) -> frozenset[str]:
    if name.startswith("edu_"):
        return frozenset({"education"})
    if name.startswith(("finance_", "hr_", "ai_")):
        return frozenset({"finance_hr"})
    if name.startswith("browser_") or name in (
        "crawl_site", "fetch_readable", "map_site", "screenshot_url", "search_web", "web_search",
    ):
        return frozenset({"web"})
    if name.startswith("computer_"):
        return frozenset({"desktop"})
    if any(
        token in name
        for token in (
            "code", "file", "git", "terminal", "command", "patch", "test", "pr",
            "import", "symbol", "diagnostic", "rebuild", "index", "repo",
        )
    ):
        return frozenset({"code"})
    return frozenset({"media_meta"})


def query_signals(text: str) -> tuple[frozenset[str], bool, bool, bool, frozenset[str]]:
    """把 query 拆成(域集合, 读意图, 写意图, 执行意图, 动作词集合)。"""
    lower = (text or "").lower()
    domains = frozenset(
        domain for domain, words in _DOMAIN_HINTS.items() if any(word.lower() in lower for word in words)
    )
    read = any(word in lower for word in ("看看", "查看", "查一下", "查", "列", "哪些", "读取", "读", "打开", "状态", "进度", "记录", "清单", "有什么", "有没有", "多少", "谁", "哪", "找", "搜", "搜索", "解释", "分析", "看懂", "显示"))
    write = any(word in lower for word in ("创建", "新建", "生成", "发起", "添加", "修改", "改成", "改", "更新", "替换", "删除", "删掉", "移除", "驳回", "审批", "批准", "发送", "发给", "提醒", "催缴", "录入", "登记", "提交", "补", "写", "算", "计算", "测算"))
    execute = any(word in lower for word in ("运行", "执行", "跑", "后台", "编译", "建索引", "开一个终端"))
    actions = frozenset(token for word, token in _ACTION_HINTS.items() if word in lower)
    return domains, read, write, execute, actions


def _name_parts(name: str) -> tuple[str, ...]:
    return tuple(part for part in (name or "").lower().split("_") if part)


def _matches_token(name: str, tokens: tuple[str, ...], *, allow_readable: bool = False) -> bool:
    """按工具名分段匹配，避免 `pay` 命中 payment/payroll 把只读查询误判成写。"""
    for part in _name_parts(name):
        for token in tokens:
            if part == token:
                return True
            if allow_readable and token == "read" and part.startswith("read"):
                return True
    return False


def signal_boost(query: str, name: str, signals: tuple[frozenset[str], bool, bool, bool, frozenset[str]]) -> float:
    """语义特征打分：域匹配 + 意图一致 + 动作词命中 − 读写反向。"""
    domains, read, write, execute, actions = signals
    low = (query or "").lower()
    feature = 0.0
    if domains & _tool_domains(name):
        feature += 0.25
    has_read = _matches_token(name, _TOOL_READ, allow_readable=True)
    has_write = _matches_token(name, _TOOL_WRITE)
    if read and has_read:
        feature += 0.30
    if write and has_write:
        feature += 0.30
    if execute and _matches_token(name, _TOOL_EXEC):
        feature += 0.25
    if read and has_write:
        feature -= 0.40
    if write and has_read:
        feature -= 0.30
    parts = _name_parts(name)
    action_matches = [
        token
        for token in actions
        if any(
            part == token
            or (token != "tab" and part.startswith(token) and len(part) - len(token) <= 2)
            for part in parts
        )
    ]
    if action_matches:
        feature += 0.25 + 0.12 * min(1, len(action_matches) - 1)
    if re.search(r"(?:搜|找|查).{0,6}(?:图|图片|照片)", low) and "image" in parts and "search" in parts:
        feature += 0.30
    if re.search(r"等.{0,12}(?:出现|加载|完成|就绪)", low) and "wait" in parts:
        feature += 0.45
    if re.search(r"滚.{0,4}\d+\s*格", low) and "computer" in name and "scroll" in parts:
        feature += 0.35
    if ("我的" in low or "我这" in low) and "my" in name:
        feature += 0.25
    if any(len(part) >= 4 and part in low for part in parts):
        feature += 0.20
    return feature

# 自动档阈值（2026-12-03 立）：可见工具超过 40 枚才切检索装载。
# 依据：现读 159 枚全量 51,586 tokens、deferral 后仍 42,634 tokens；
# 小工具集（≤40）多一次检索跳转不划算，保持全量直给。
AUTO_TOOL_SEARCH_MIN_TOOLS = 40


def is_tool_search_enabled(tool_count: int | None = None) -> bool:
    """工具检索装载开关（env TOOL_SEARCH_ENABLED，默认 auto）。

    auto（默认）→ 可见工具数 > AUTO_TOOL_SEARCH_MIN_TOOLS 时启用；≤40 保持全量直给。
    显式 on/1/true/yes 强制启用，off/0/false/no 强制关闭，两者都压过 auto。
    判不出工具数（None）时按本仓“判不了 ⇒ 全量可见”的失效方向返回 False，
    绝不因为读不到计数就擅自收窄工具面。
    """
    raw = os.environ.get("TOOL_SEARCH_ENABLED", "auto").strip().lower()
    if raw in ("on", "1", "true", "yes"):
        return True
    if raw in ("off", "0", "false", "no"):
        return False
    return tool_count is not None and tool_count > AUTO_TOOL_SEARCH_MIN_TOOLS


def is_tool_search_embedding_enabled() -> bool:
    """混合检索开关：默认 auto。

    auto（默认）→ 离线向量文件存在时启用量化混合检索（BM25 + 工具向量），
    向量文件缺失/损坏时自动回退纯 BM25；显式 on/1/true/yes 强制启用，
    off/0/false/no 强制关闭，两者都压过 auto。
    在线 query 向量失败（超时/限流/无 key）由 `_embed_query` 返回 None，
    检索回退 BM25，不阻断工具选择（失效方向 = 多给一次检索，不静默收窄工具面）。
    """
    raw = os.environ.get("TOOL_SEARCH_EMBEDDING", "auto").strip().lower()
    if raw in ("on", "1", "true", "yes"):
        return True
    if raw in ("off", "0", "false", "no"):
        return False
    return EMBEDDING_FILE.exists()


def is_tool_search_two_stage_enabled() -> bool:
    """两阶段装载：默认 on（工具检索只回轻量卡，选中后再取完整 schema）。

    背景：156 枚工具全量 schema 约 5 万 tokens；tool_search 已把工具面降到 37 枚、
    7.8k tokens，但候选里仍随身携带完整 `input_schema`，一次 5 条候选仍可能多花
    数千 tokens。两阶段把“检索”和“契约装载”拆开：search 只回 name/description/
    score，模型确定目标后调用 `get_tool_schema` 取完整 schema，再 `invoke_tool`。
    设 `TOOL_SEARCH_TWO_STAGE=off` 可回退旧的一步式候选。
    """
    return os.environ.get("TOOL_SEARCH_TWO_STAGE", "on").strip().lower() not in (
        "off",
        "0",
        "false",
        "no",
    )


def is_dynamic_tool_load_enabled() -> bool:
    """工具面动态装载：默认 on（2026-12-09）。

    背景：首轮工具面 43 枚里有 27 枚高危工具，必须"按真名直接调用"才能进审批门
    （`invoke_tool` 拒绝高危，防包一层绕过审批）。于是高危只能挤在首轮面上，
    每轮固定烧掉 1.2 万 tokens，新增一枚高危工具就得再加一份常驻开销。

    动态装载把"可见"与"可调用"分开：首轮只留核心工具，高危工具由
    `tool_search`/`get_tool_schema` 命中后装进**下一轮**工具面，模型按真名直接
    调用、审批门照走；模型没检索就猜名字时回"工具不存在"，不会静默执行。
    设 `AGENT_DYNAMIC_TOOL_LOAD=off` 可回退"全部高危首轮常驻"的旧行为。
    """
    return os.environ.get("AGENT_DYNAMIC_TOOL_LOAD", "on").strip().lower() not in (
        "off",
        "0",
        "false",
        "no",
    )


def is_tool_search_auto_plan_enabled() -> bool:
    """多意图自动并集：**默认 off**（2026-12-07 实测后定档）。

    背景：`tool_search` 原本一条请求只搜一次，多工具请求（"读这个文件并在网上查
    一下"）被压成单意图，第二轮才想起第二个工具。`plan_tools` 早就有逐子意图
    并集（`search_plan`），但模型不会主动选它——工具选择要**透明地**做对。

    实测（heldout 200 / golden 100 / multitool 30，见 reports/leaderboard-auto.json）：
    即使加了"两段各含动作动词"的第二道闸，并集对 multitool 的 coverage 仍是
    36.67%→33.33%（并集按最佳名次排序，子意图的 top1 各占一位，5 个位置反而
    装不下第 3 个工具），heldout/golden 打平。**没有正收益就不进默认路径**：
    开关保留给"候选位 ≥8 且模型会逐个调"的场景，`TOOL_SEARCH_AUTO_PLAN=on` 打开。
    """
    return os.environ.get("TOOL_SEARCH_AUTO_PLAN", "off").strip().lower() in (
        "on",
        "1",
        "true",
        "yes",
    )


def _load_json(name: str) -> Any:
    path = DATA_DIR / name
    if not path.exists():
        return []
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return []


def _stem_en(word: str) -> str:
    """英文轻量词干：只处理复数，避免 files/records/cells 与单数词表断裂。

    不做完整 Porter 词干（会把 status→statu 这类误伤）；只按三条安全规则收敛。
    """
    if len(word) < 4:
        return word
    if word.endswith("ies") and len(word) > 4:
        return word[:-3] + "y"
    if word.endswith(("ses", "xes", "zes", "ches", "shes")):
        return word[:-2]
    if word.endswith("s") and not word.endswith(("ss", "us", "is")):
        return word[:-1]
    return word


_STEM_ENABLED = os.environ.get("TOOL_SEARCH_STEM", "on").strip().lower() not in {"0", "off", "false"}


def tokenize(text: str) -> list[str]:
    tokens: list[str] = []
    for chunk in TOKEN_RE.findall((text or "").lower()):
        if chunk.isascii():
            if len(chunk) >= 2:
                tokens.append(chunk)
                if _STEM_ENABLED:
                    stemmed = _stem_en(chunk)
                    if stemmed != chunk and len(stemmed) >= 2:
                        tokens.append(stemmed)
            continue
        tokens.extend(chunk)
        tokens.extend(chunk[i : i + 2] for i in range(len(chunk) - 1))
    return tokens


def _contains(text: str, variant: str) -> bool:
    if variant.isascii():
        return re.search(rf"(?<![a-z0-9_]){re.escape(variant)}(?![a-z0-9_])", text) is not None
    return variant in text


def expand_query(text: str, synonyms: list[dict[str, Any]] | None = None) -> str:
    """把用户口语变体补回 canonical 词，解决“没交钱 → 欠费”这类词面断裂。"""
    parts = [text or ""]
    lower = (text or "").lower()
    for entry in synonyms or []:
        canonical = str(entry.get("canonical") or "")
        variants = entry.get("variants") or []
        if canonical and any(_contains(lower, str(variant).lower()) for variant in variants):
            parts.append(canonical)
    return " ".join(dict.fromkeys(parts))


def expand_terms(text: str, lexicon: list[dict[str, Any]] | None = None) -> str:
    parts = [text or ""]
    lower = (text or "").lower()
    for entry in lexicon or []:
        variants = [*(entry.get("zh") or []), *(entry.get("en") or [])]
        if any(_contains(lower, str(v).lower()) for v in variants):
            parts.extend(entry.get("zh") or [])
            parts.extend(entry.get("en") or [])
    return " ".join(dict.fromkeys(parts))


def _document(
    tool: Any,
    aliases: list[str] | None = None,
    lexicon: list[dict[str, Any]] | None = None,
    examples: list[str] | None = None,
) -> list[str]:
    schema = getattr(tool, "input_schema", None) or {}
    props = schema.get("properties") or {}
    tokens: list[str] = []
    tokens.extend(tokenize(getattr(tool, "name", "")) * 3)
    tokens.extend(tokenize(expand_terms(getattr(tool, "description", "") or "", lexicon)))
    for name, value in props.items():
        tokens.extend(tokenize(name) * 2)
        if isinstance(value, dict):
            tokens.extend(tokenize(expand_terms(value.get("description") or "", lexicon)))
    tokens.extend(tokenize(" ".join(aliases or [])) * 2)
    tokens.extend(tokenize(" ".join(examples or [])) * 2)
    return tokens


class _BM25:
    def __init__(self, docs: dict[str, list[str]], k1: float = 1.5, b: float = 0.75) -> None:
        self.docs = docs
        self.k1 = k1
        self.b = b
        self.avgdl = sum(len(doc) for doc in docs.values()) / max(1, len(docs))
        self.tf = {name: Counter(doc) for name, doc in docs.items()}
        self.df: Counter[str] = Counter()
        for doc in docs.values():
            self.df.update(set(doc))
        self.n = len(docs)

    def idf(self, term: str) -> float:
        df = self.df.get(term, 0)
        return 0.0 if df == 0 else math.log((self.n - df + 0.5) / (df + 0.5) + 1.0)

    def score(self, query: str, name: str) -> float:
        q = Counter(tokenize(query))
        tf = self.tf[name]
        dl = len(self.docs[name])
        total = 0.0
        for term, qf in q.items():
            f = tf.get(term, 0)
            if not f:
                continue
            total += (
                self.idf(term)
                * (f * (self.k1 + 1))
                / (f + self.k1 * (1 - self.b + self.b * dl / self.avgdl))
                * qf
            )
        return total

    def rank(self, query: str) -> list[tuple[str, float]]:
        return sorted(
            ((name, self.score(query, name)) for name in self.docs),
            key=lambda item: (-item[1], item[0]),
        )


@dataclass(frozen=True)
class ToolSearchHit:
    name: str
    description: str
    input_schema: dict[str, Any]
    score: float

    def as_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "description": self.description,
            "input_schema": self.input_schema,
            "score": round(self.score, 4),
        }


def split_subqueries(query: str) -> list[str]:
    """把一条多工具请求切成 2–4 个子意图；切不出时退回原句。"""
    parts = [part.strip() for part in SPLIT_RE.split(str(query or "")) if len(part.strip()) >= 2]
    return parts or [str(query or "").strip()]


# 动作动词表（2026-12-07）：判"真多意图"的第二道闸。切分只按标点/连接词做，
# 单意图请求常被逗号切开（"家长要求退三个月餐费，帮我发起退款单"），只有两段
# 各自都带动作才算两件事。表刻意收窄到"会变成一次工具调用"的动词；"看/给/要"
# 这类泛词不入表，否则任何一句话都能凑出两段。
_MULTI_ACTION_RE = re.compile(
    r"查|算|生成|导出|导入|发送|发给|通知|记录|更新|创建|新建|写|读|打开|提取|"
    r"分析|汇总|整理|批|驳回|发起|提交|上传|下载|预约|安排|调用|执行|跑|删|改|"
    r"记到|记入|申报|报销|催|审|核|导入|"
    # 英文文件/办公动作：BFCL 与企业英文任务同一张表，避免零工具收尾守卫
    # 对英文题完全不触发（2026-12-12 实测 case6 第 5 回合零调用直接收尾）。
    r"\b(?:find|move|copy|create|make|mkdir|touch|sort|write|delete|remove|"
    r"rename|list|read|open|search|grep|check|verify|send|update|add)\b",
    re.IGNORECASE,
)


def has_action_intent(text: str) -> bool:
    """请求里是否含"会变成一次工具调用"的动作动词。

    与 `_multi_intent` 共用同一张动作动词表（单一真相源）：检索层用它判多意图，
    主循环用它判"零工具收尾是否需要补步"。两处各写一张表必然漂移——改这里就对。
    """
    return bool(_MULTI_ACTION_RE.search(str(text or "")))


def _multi_intent(query: str) -> bool:
    """至少两段各含一个动作动词，才算"这条请求要两个以上工具"。"""
    if not is_tool_search_auto_plan_enabled():
        return False
    segments = split_subqueries(query)
    if len(segments) < 2:
        return False
    return sum(1 for segment in segments if _MULTI_ACTION_RE.search(segment)) >= 2


def _load_embeddings() -> tuple[dict[str, Any], float] | None:
    """加载离线工具向量（float16 base64/hex JSON）；文件缺失/维度不一致时返回 None。"""
    if not EMBEDDING_FILE.exists():
        return None
    try:
        import numpy as np

        payload = json.loads(EMBEDDING_FILE.read_text(encoding="utf-8"))
        dtype = str(payload.get("dtype") or "float16_base64")
        dim = int(payload.get("dim") or 0)
        vectors: dict[str, Any] = {}
        for name, encoded in (payload.get("vectors") or {}).items():
            raw = bytes.fromhex(encoded) if dtype == "float16_hex" else base64.b64decode(encoded)
            array = np.frombuffer(raw, dtype=np.float16).astype("float32")
            if dim and len(array) != dim:
                return None
            vectors[str(name)] = array
        alpha = float(payload.get("alpha") or EMBEDDING_ALPHA)
        return vectors, alpha
    except Exception:  # noqa: BLE001 - 向量文件损坏时回退 BM25，不影响检索可用性
        return None


def _cosine(left: Any, right: Any) -> float:
    import numpy as np

    a = np.asarray(left, dtype="float32")
    b = np.asarray(right, dtype="float32")
    norm = float(np.linalg.norm(a) * np.linalg.norm(b))
    return float(np.dot(a, b) / norm) if norm > 1e-9 else 0.0


_QUERY_CACHE: dict[str, list[float]] = {}
_QUERY_LOCK = threading.Lock()
# 在线 query 向量失败后 60s 内不再尝试：检索是回合内关键路径，网络抖动时
# 不能让每一次检索都先等满超时才回退 BM25。命中缓存与显式 off 不受影响。
_EMBED_RETRY_AT = 0.0


def _mark_embedding_down(seconds: float = 60.0) -> None:
    global _EMBED_RETRY_AT
    import time

    _EMBED_RETRY_AT = time.monotonic() + seconds


def _embedding_is_down() -> bool:
    import time

    return time.monotonic() < _EMBED_RETRY_AT


def _embed_query(text: str) -> list[float] | None:
    """在线算一条 query 向量；任何失败都返回 None，由调用方回退 BM25。"""
    query = (text or "").strip()
    if not query or _embedding_is_down():
        return None
    with _QUERY_LOCK:
        cached = _QUERY_CACHE.get(query)
    if cached is not None:
        return cached
    try:
        import requests

        from app.core.config import settings

        provider = os.environ.get("TOOL_SEARCH_EMBEDDING_PROVIDER", "nvidia")
        config = settings.get_provider_config(provider)
        if not config.api_key or not config.api_base:
            return None
        response = requests.post(
            str(config.api_base).rstrip("/") + "/embeddings",
            headers={"Authorization": f"Bearer {config.api_key}", "Content-Type": "application/json"},
            json={"model": EMBEDDING_MODEL, "input": [query], "input_type": "query"},
            # 默认 3s：检索是模型回合内的关键路径，等 15s 再回退等于把一次工具
            # 选择拖成超时；3s 足够覆盖正常网络往返，失败照样回退 BM25。
            timeout=float(os.environ.get("TOOL_SEARCH_EMBEDDING_TIMEOUT", "3")),
            # 2026-12-11:直连，不继承 Windows 系统代理。本机注册表里有一个已停掉的
            # 127.0.0.1:7897 代理，requests 默认 trust_env=True 会读到它，导致每次
            # query 向量都秒失败、静默回退 BM25 —— 检索读数因此长期看不到向量增益。
            # requests 运行时接受 None 表示"该协议直连、不查系统代理"，但类型桩只声明
            # str；显式 cast 保住这条直连语义（不 cast 会被 mypy 判 dict-item）。
            proxies=cast("dict[str, str]", {"http": None, "https": None}),
        )
        if response.status_code != 200:
            logger.warning(
                "工具检索 query 向量失败，回退 BM25(status=%s)", response.status_code
            )
            _mark_embedding_down()
            return None
        vector = response.json()["data"][0]["embedding"]
    except Exception as exc:  # noqa: BLE001 - 任何网络/配置失败都回退 BM25，不能阻断检索
        logger.warning(
            "工具检索 query 向量异常，回退 BM25(%s)", exc.__class__.__name__
        )
        _mark_embedding_down()
        return None
    with _QUERY_LOCK:
        if len(_QUERY_CACHE) >= 128:
            _QUERY_CACHE.clear()
        _QUERY_CACHE[query] = vector
    return vector


def _normalize(values: list[float]) -> list[float]:
    low, high = min(values), max(values)
    if high - low < 1e-9:
        return [0.0 for _ in values]
    return [(value - low) / (high - low) for value in values]


class ToolSearchIndex:
    """一个只读索引；线程安全由调用方保证（build_index 用锁）。"""

    def __init__(
        self,
        tools: list[Any],
        embeddings: dict[str, Any] | None = None,
        embed_query: Any = None,
        alpha: float | None = None,
    ) -> None:
        self.tools = {getattr(tool, "name", ""): tool for tool in tools}
        self.aliases = _load_json("tool-aliases.json")
        self.synonyms = _load_json("query-synonyms.json")
        self.lexicon = _load_json("bilingual-lexicon.json")
        self.examples = _load_json("tool-examples.json")
        self.bm25 = _BM25(
            {
                name: _document(
                    tool,
                    self.aliases.get(name) if isinstance(self.aliases, dict) else None,
                    self.lexicon,
                    self.examples.get(name) if isinstance(self.examples, dict) else None,
                )
                for name, tool in self.tools.items()
            }
        )
        # 工具面会随版本增长，向量文件是某一刻的快照：只要向量文件里的工具名
        # 仍属于当前工具面就保留（缺向量的新工具在混合分里按 0 计，仍能被 BM25
        # 命中）。旧口径要求向量覆盖全部工具，工具数一涨就整段回退 BM25 ——
        # 2026-12-06 实测 177 枚工具面 vs 156 枚向量，默认 auto 因此长期空转。
        known = set(getattr(self, "tools", {}) or {})
        self.embeddings = (
            {name: vec for name, vec in embeddings.items() if name in known}
            if embeddings and known
            else None
        )
        self.embed_query = embed_query
        self.embedding_alpha = EMBEDDING_ALPHA if alpha is None else max(0.0, min(float(alpha), 1.0))

    def _hit(self, name: str, score: float) -> ToolSearchHit:
        tool = self.tools[name]
        return ToolSearchHit(
            name=name,
            description=(getattr(tool, "description", "") or "")[:600],
            input_schema=dict(getattr(tool, "input_schema", None) or {}),
            score=score,
        )

    def _hybrid_search(self, expanded: str, query: str, limit: int) -> list[ToolSearchHit] | None:
        """BM25 与离线工具向量归一化后加权；query 向量失败时返回 None。"""
        if not self.embeddings or self.embed_query is None:
            return None
        query_vector = self.embed_query(query)
        if query_vector is None:
            return None
        names = list(self.bm25.docs)
        bm25_scores = [self.bm25.score(expanded, name) for name in names]
        # 缺向量的工具（向量文件是旧快照时新增的那批）按 0 分参与归一化，
        # 不让一枚缺口把整段混合检索打成纯 BM25。
        embedding_scores = [
            _cosine(query_vector, self.embeddings[name]) if name in self.embeddings else 0.0
            for name in names
        ]
        bm25_norm = _normalize(bm25_scores)
        embedding_norm = _normalize(embedding_scores)
        alpha = self.embedding_alpha
        combined = [
            alpha * bm + (1 - alpha) * emb for bm, emb in zip(bm25_norm, embedding_norm, strict=False)
        ]
        order = sorted(zip(names, combined, strict=False), key=lambda item: (-item[1], item[0]))
        return [self._hit(name, score) for name, score in order[: max(1, min(limit, 32))]]

    def _base_intent_bonus(self, query: str) -> dict[str, float]:
        """明确意图的基础工具加分（不硬前置）。

        2026-12-07 修：原实现把基础工具插到列表头部再截断，导致同一 query 在
        limit=5 与 limit=12 下 top1 不同（"看这个文件第 80 行" 的 write_file 抢走
        read_file）。改为加分参与统一排序，顺序与返回条数无关。
        """
        bonus: dict[str, float] = {}
        lowered = query.lower()
        is_sheet = _SHEET_INTENT_RE.search(query) is not None
        has_file_path = _FILE_PATH_RE.search(query) is not None
        for actions, objects, names in _BASE_INTENT_BOOSTS:
            if is_sheet and names[0] == "read_file":
                continue
            # 明确要「读文件」时,目录罗列加分不得反超读文件(README 查询实测 top1 被
            # list_files 抢走);目录专属意图只给没有读文件动作的查询。
            if names == ("list_files",) and "read_file" in bonus:
                continue
            if actions and not any(action in query for action in actions):
                continue
            if objects and not any(obj in lowered for obj in objects):
                # 路径只补"读类"两条：`保存到 C:\x.docx` 不该因此给 read_file 加分。
                if not (has_file_path and names[0] in ("read_file", "list_files")):
                    continue
            for rank, name in enumerate(names):
                if name in self.tools:
                    bonus[name] = max(bonus.get(name, 0.0), 0.42 - 0.03 * rank)
        for rank, name in enumerate(self._intent_candidate_tools(query)):
            bonus[name] = max(bonus.get(name, 0.0), 0.42 - 0.03 * rank)
        return bonus

    def _intent_candidate_tools(self, query: str) -> list[str]:
        """表格/文档类明确意图的候选工具：即使 BM25 排在 12 名外也拉进重排池。"""
        if _SHEET_INTENT_RE.search(query):
            names = _SHEET_INTENT_TOOLS
        elif _DOCUMENT_INTENT_RE.search(query):
            names = _DOCUMENT_INTENT_TOOLS
        else:
            names = ()
        return [name for name in names if name in self.tools]

    def _alias_bonus(self, query: str) -> dict[str, float]:
        """查询短语与工具别名表的直接命中加分（长短语更可信，泛词不参与）。"""
        lowered = (query or "").lower()
        aliases = self.aliases if isinstance(self.aliases, dict) else {}
        bonus: dict[str, float] = {}
        for name, variants in aliases.items():
            if name not in self.tools or not isinstance(variants, list):
                continue
            best = 0.0
            for variant in variants:
                text = str(variant).strip().lower()
                if len(text) < 2 or text in _ALIAS_STOPWORDS or text not in lowered:
                    continue
                weight = 0.22 if len(text) <= 2 else (0.30 if len(text) <= 4 else 0.36)
                best = max(best, weight)
            if best > 0.0:
                bonus[name] = best
        return bonus

    def _rerank_signals(
        self,
        query: str,
        hits: list[ToolSearchHit],
        bonus: dict[str, float] | None = None,
    ) -> list[ToolSearchHit]:
        """语义信号重排：在较宽的候选集上做，不新增工具、不改变候选来源。"""
        if len(hits) < 2:
            return hits
        signals = query_signals(query)
        scores = [hit.score for hit in hits]
        lo, hi = min(scores), max(scores)
        span = max(hi - lo, 1e-9)
        ordered: list[tuple[ToolSearchHit, float, int]] = []
        for index, hit in enumerate(hits):
            base = (hit.score - lo) / span
            feature = signal_boost(query, hit.name, signals)
            extra = (bonus or {}).get(hit.name, 0.0)
            prior = 0.03 * (len(hits) - index) / len(hits)
            ordered.append((hit, 0.45 * base + 0.45 * feature + extra + prior, index))
        ordered.sort(key=lambda item: (-item[1], item[2]))
        return [hit for hit, _score, _index in ordered]

    def _merge_intent_hits(
        self, query: str, hits: list[ToolSearchHit], bonus: dict[str, float] | None = None
    ) -> list[ToolSearchHit]:
        extra_names = list(self._intent_candidate_tools(query))
        extra_names.extend(name for name in (bonus or {}) if name in self.tools and name not in extra_names)
        if not extra_names:
            return hits
        seen = {h.name for h in hits}
        merged = list(hits)
        for name in extra_names:
            if name not in seen:
                merged.append(self._hit(name, 0.0))
                seen.add(name)
        return merged

    def _ensure_intent_hits(self, query: str, ordered: list[ToolSearchHit], limit: int) -> list[ToolSearchHit]:
        """表格/文档意图的专用工具必须进可见面：重排靠后时替换尾部普通命中。

        2026-12-23 独立复验实测：完整 188 工具面下，``xlsx 订单查询`` 的 top8
        漏掉 workbook_open/document_tables，模型拿不到完整「打开→读区域」配对，
        只能拒答或绕 run_python。这里只占尾部名额，不改已排前面工具的次序，
        保证 limit 足够时整组意图工具都在（limit 比候选少时仍按候选表优先序）。
        """
        candidates = self._intent_candidate_tools(query)
        if limit < 1:
            return []
        selected = list(ordered[:limit])
        if not candidates:
            return selected
        names = {h.name for h in selected}
        missing = [n for n in candidates if n not in names]
        if not missing:
            return selected
        candidate_set = set(candidates)
        # 从尾部找非意图工具让位；让位后 missing 仍按候选表优先序补入。
        for name in missing:
            replacement = None
            for pos in range(len(selected) - 1, -1, -1):
                if selected[pos].name not in candidate_set:
                    replacement = pos
                    break
            if replacement is not None:
                selected[replacement] = next(
                    (h for h in ordered if h.name == name), self._hit(name, 0.0)
                )
            elif len(selected) < limit:
                selected.append(next((h for h in ordered if h.name == name), self._hit(name, 0.0)))
        rank = {h.name: i for i, h in enumerate(ordered)}
        selected.sort(key=lambda h: rank.get(h.name, len(ordered)))
        return selected

    def search(self, query: str, limit: int = 5, *, cap: int = 8) -> list[ToolSearchHit]:
        # 查询侧只扩同义词，不扩中英词表：2026-12-07 实测后者会把「文件」扩成
        # file/document 等一大片英文 token，噪声压过 BM25，heldout top1 掉 6.5 点。
        expanded = expand_query(query, self.synonyms)
        # 语料面取宽（至少 12 条）再重排：只在前 8 条里重排，被 BM25 压到第 19 位的
        # 正确工具永远翻不上来——这才是扩集后 30% 请求 top5 全空的形态。
        # `cap` 只放开返回条数上限（评测拿深排名用），不改变生产默认 8 条。
        wide = max(12, min(limit, 32))
        bonus = self._base_intent_bonus(query)
        for name, extra in self._alias_bonus(query).items():
            bonus[name] = max(bonus.get(name, 0.0), extra)
        hybrid = self._hybrid_search(expanded, query, wide)
        effective_limit = max(1, min(limit, cap))
        if hybrid is not None:
            hits = self._merge_intent_hits(query, hybrid, bonus)
            ordered = self._rerank_signals(query, hits, bonus)
            return self._ensure_intent_hits(query, ordered, effective_limit)
        ranked = self.bm25.rank(expanded)[:wide]
        hits = [self._hit(name, score) for name, score in ranked]
        hits = self._merge_intent_hits(query, hits, bonus)
        ordered = self._rerank_signals(query, hits, bonus)
        return self._ensure_intent_hits(query, ordered, effective_limit)

    def search_plan(
        self,
        query: str,
        per_query: int = 8,
        max_subqueries: int = 4,
        limit: int = 20,
    ) -> list[ToolSearchHit]:
        """逐子意图检索后取并集：一个子意图只贡献前 per_query 个，按最佳名次排序。

        这是把 `score_multitool.py` 的“每子意图各搜一次”路径产品化；不做 LLM 规划，
        避免在没有强模型时把多工具请求压成一次检索。原句额外作为最后一段兜底，
        防止连接词切分漏掉“把这件事也办了”这类隐含子意图。
        """
        segments = split_subqueries(query)[: max(1, min(max_subqueries, 4))]
        if len(segments) > 1 and query.strip() not in segments:
            segments.append(query.strip())
        best: dict[str, tuple[int, float]] = {}
        for segment in segments:
            for rank, hit in enumerate(self.search(segment, per_query)):
                previous = best.get(hit.name)
                if previous is None or rank < previous[0] or (rank == previous[0] and hit.score > previous[1]):
                    best[hit.name] = (rank, hit.score)
        ordered = sorted(best.items(), key=lambda item: (item[1][0], -item[1][1]))
        return [self._hit(name, score) for name, (_, score) in ordered[: max(1, min(limit, 20))]]

    def search_auto(self, query: str, limit: int = 5, *, per_query: int = 8, cap: int = 8) -> list[ToolSearchHit]:
        """生产入口：多意图自动并集，单意图走普通检索。

        切分判据与 `plan_tools` 同一实现（`split_subqueries`），所以两个入口
        对同一条请求给的候选一致——不会出现"模型用 search 和用 plan_tools
        拿到两套结果"的分叉。但并集只对**真多意图**生效：`split_subqueries`
        按逗号/顿号切，单意图请求（"家长要求退三个月餐费，帮我发起退款单"）
        会被切成两段，直接并集会把正确工具挤出前 5（2026-12-07 实测 heldout
        R@5 掉 1 点）。所以这里再要求至少两段各含一个动作动词。
        """
        if _multi_intent(query):
            return self.search_plan(query, per_query, 4, max(limit, cap))
        return self.search(query, limit, cap=cap)


_INDEX_LOCK = threading.Lock()
_INDEX: ToolSearchIndex | None = None
_INDEX_SIGNATURE: tuple[int, tuple[str, ...], bool] | None = None


def build_index(tools: list[Any] | None = None) -> ToolSearchIndex:
    """按当前工具面构建并缓存索引；工具名/数量/混合开关变了自动重建。"""
    global _INDEX, _INDEX_SIGNATURE
    if tools is None:
        from .mcp_server import mcp_server

        tools = list(mcp_server.list_tools())
    embedding_enabled = is_tool_search_embedding_enabled()
    signature = (
        len(tools),
        tuple(sorted(getattr(tool, "name", "") for tool in tools)),
        embedding_enabled,
    )
    if _INDEX is not None and signature == _INDEX_SIGNATURE:
        return _INDEX
    with _INDEX_LOCK:
        if _INDEX is None or signature != _INDEX_SIGNATURE:
            embeddings: dict[str, Any] | None = None
            alpha: float | None = None
            if embedding_enabled:
                loaded = _load_embeddings()
                if loaded is not None:
                    embeddings, alpha = loaded
            _INDEX = ToolSearchIndex(
                tools,
                embeddings=embeddings,
                embed_query=_embed_query if embeddings else None,
                alpha=alpha,
            )
            _INDEX_SIGNATURE = signature
    return _INDEX


# ───────────────────────── 工具名解析与错拼建议 ─────────────────────────
#
# 与 CLI 侧 `tool-name-resolve.ts` / `suggest-typo` 同一语义（服务端此前只有精确
# 匹配，模型发来 `functions.read_file` 或 `read_filez` 一律回“不在可见面”，同一
# 轮没有可改对的落点）。这里只消传输包装与书写差异，不做跨词语义映射：
# `Bash`→`run_command`、`Read`→`read_file` 仍然只给建议、绝不自动执行。

_NAME_NOISE_RE = re.compile(r"[^a-z0-9]+")
_WRAPPER_PREFIXES = ("functions.", "tools.", "cli.")
_TOOL_SUFFIX = "_tool"


def normalize_tool_name(name: str) -> str:
    """格式归一：小写 + 去掉所有非字母数字（大小写/连字符/空格/下划线同键）。"""
    return _NAME_NOISE_RE.sub("", (name or "").strip().lower())


def strip_tool_name_wrapper(name: str, *, keep_suffix: bool = False) -> str:
    """剥传输包装：`functions.x` / `tools.x` / `cli.x` / `mcp__server__x` / `x_tool`。

    调用方按“先窄后宽”使用：先只剥命名空间（保留后缀）试一次，再连后缀一起剥，
    避免 `functions.foo_tool` 一步剥成 `foo` 而误抢 `foo`。
    """
    text = (name or "").strip()
    lowered = text.lower()
    for prefix in _WRAPPER_PREFIXES:
        if lowered.startswith(prefix):
            text = text[len(prefix):]
            lowered = text.lower()
            break
    if lowered.startswith("mcp__") and "__" in text[5:]:
        text = text.rsplit("__", 1)[-1]
    if not keep_suffix and text.lower().endswith(_TOOL_SUFFIX):
        text = text[: -len(_TOOL_SUFFIX)]
    return text


def resolve_tool_name(name: str, names: Iterable[str]) -> tuple[str | None, bool]:
    """把模型发来的名字解析到注册名；返回 (注册名, 是否歧义)。

    精确名永远优先；随后按三档由窄到宽试键：整串归一 → 只剥命名空间 →
    连 `_tool` 后缀一起剥。同档多枚命中判歧义（返回 None），绝不猜一个执行。
    """
    candidates = [item for item in names if item]
    exact = next((item for item in candidates if item == name), None)
    if exact is not None:
        return exact, False
    for keep_suffix in (True, False):
        key = normalize_tool_name(strip_tool_name_wrapper(name, keep_suffix=keep_suffix))
        if not key:
            continue
        hits = [item for item in candidates if normalize_tool_name(item) == key]
        if len(hits) == 1:
            return hits[0], False
        if len(hits) > 1:
            return None, True
    return None, False


def suggest_tool_names(query: str, names: Iterable[str], limit: int = 3) -> list[str]:
    """错拼/空结果时给“可见面内”最接近的名字；只做名字相似，不做语义映射。

    排序：归一化完全相等（格式差异）> 剥包装后相等 > 一方是另一方子串 >
    编辑相似度。只从传入的 `names` 取，调用方传当前可见面，建议就不会泄露
    看不见的工具。
    """
    text = (query or "").strip()
    if not text:
        return []
    key = normalize_tool_name(text)
    stripped = normalize_tool_name(strip_tool_name_wrapper(text))
    scored: list[tuple[float, str]] = []
    for name in names:
        if not name:
            continue
        name_key = normalize_tool_name(name)
        if not name_key:
            continue
        if key and key == name_key:
            score = 1.0
        elif stripped and stripped == name_key:
            score = 0.99
        elif stripped and (stripped in name_key or name_key in stripped):
            score = 0.8
        else:
            ratio = difflib.SequenceMatcher(None, stripped or key, name_key).ratio()
            if ratio < 0.55:
                continue
            score = ratio * 0.7
        scored.append((score, name))
    scored.sort(key=lambda item: (-item[0], len(item[1]), item[1]))
    return [name for _, name in scored[: max(1, limit)]]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
