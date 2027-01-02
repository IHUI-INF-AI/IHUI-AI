# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
"""实时语音回合的桌面看屏与快判执行桥(2026-12-25 第十九批)。

只做四件事:
  ① 判断一句话像不像桌面操作指令,或是否需要参考当前窗口;
  ② 通过既有 MCP 桌面观察读取前台窗口标题、应用名与可见控件,折成有界文字摘要;
  ③ 对桌面指令直接调用既有 `desktop_act(goal=...)` 流式快判与安全门,把结果折成口语回复;
  ④ 对“看看所有屏幕/同时看两块屏”这类明确多屏口令,复用既有 `desktop_observe(allDisplays)`
     与 `vision_analyze` 逐屏概括,只把口语摘要交给文本语音模型。

刻意不新建动作、不新开桌面通道、不把截图 base64 送进文本语音模型:
`desktop_act(goal)` 本来就负责快判、逐条过安全门、本机确认与错误分类;本模块只把
语音回合接进这条现有链路,并在没有桌面端点 / 不是桌面指令时安静回落普通聊天。
"""

from __future__ import annotations

import asyncio
import base64
import inspect
import io
import logging
import math
import os
import re
import time
from collections import OrderedDict
from pathlib import Path
from typing import Any, Awaitable, Callable

from app.core.harmony_fonts import load_harmony_pil_font

logger = logging.getLogger(__name__)

MAX_SCREEN_CONTEXT_CHARS = 700
MAX_VISIBLE_CONTROLS = 12
MAX_GOAL_CHARS = 500
SCREEN_CONTEXT_TTL_S = 4.0
SCREEN_WATCH_INTERVAL_S = 2.0
SCREEN_VIEW_OBSERVE_TIMEOUT_S = 20.0
SCREEN_VIEW_VISION_TIMEOUT_S = 35.0
SCREEN_VIEW_SUMMARY_MAX_CHARS = 80
SCREEN_VISUAL_QUESTION_MAX_CHARS = 120
SCREEN_VISUAL_SUMMARY_MAX_CHARS = 160
SCREEN_VISUAL_UNAVAILABLE_CONTEXT = (
    "当前读不到屏幕画面，请确认桌面端在线且已开启电脑控制。"
)
SCREEN_VISUAL_CONTEXT_PREFIX = "当前屏幕画面："
SCREEN_CHANGE_TTL_S = 12.0
MAX_SCREEN_CHANGE_CHARS = 120
# 连续看屏摘要的跨重连续接:仅内存保存文字摘要(不存图),短时有效且有界。
SCREEN_CONTINUITY_TTL_S = 20.0
SCREEN_CONTINUITY_MAX_ENTRIES = 64
# 第八十批:后台看屏主动动作调度(默认关闭、手动开启;按新摘要节流,单次只做一个安全动作)。
BACKGROUND_ACTION_GOAL_MAX_CHARS = 200
BACKGROUND_ACTION_COOLDOWN_S = 6.0
BACKGROUND_ACTION_POLL_S = 0.4
BACKGROUND_ACTION_MAX_STEPS = 8
BACKGROUND_ACTION_TIMEOUT_S = 20.0
_SCREEN_CONTINUITY_ID_RE = re.compile(r"^[A-Za-z0-9_-]{8,64}$")
_MULTI_SCREEN_SCOPE_RE = re.compile(
    r"(?:所有|全部|每个|每块|多块|几块|双屏|多屏|分屏|"
    r"(?:十[一二三四五六]?|1[0-6]|[2-9]|[二两三四五六七八九])(?:块|个|台|屏))"
)
_MULTI_SCREEN_NOUNS = ("屏幕", "显示器", "屏")
_MULTI_SCREEN_VIEW_HINTS = (
    "看看",
    "看一下",
    "看一遍",
    "看一看",
    "看下",
    "看一眼",
    "查看",
    "瞅瞅",
    "瞧瞧",
)
# 回看/过去式问句走连续看屏摘要，不再重新截屏；“重新/刷新/现在”视为明确重新查看。
_MULTI_SCREEN_RECALL_HINTS = (
    "刚才",
    "刚刚",
    "之前",
    "前面",
    "上面收到",
    "已经收到",
    "已收到",
    "收到的",
    "后台收到",
    "历史",
)
_MULTI_SCREEN_REFRESH_HINTS = ("重新", "刷新", "现在")
_MULTI_SCREEN_IMPERATIVE_RE = re.compile(
    r"(?:^|[，,。；;]|请|帮我|帮忙|给我|你|同时|现在|再|先)"
    r"(?:看看|看一下|看一遍|看一看|看下|看一眼|查看|瞅瞅|瞧瞧|看)"
    r"(?=一下|这|多|所有|全部|每|双|分|屏幕|显示器|屏|我|当前|现在|电脑|"
    r"[2-9]|1[0-6]|[二两三四五六七八九十])"
)
_SCREEN_VIEW_VISION_TASK = (
    "这是一张 Windows 电脑屏幕截图。请用不超过 70 个字的中文口语,直接说这块屏幕上"
    "最主要打开的是什么应用或窗口、当前显示的大致内容;只描述看得见的内容,不要猜"
    "屏幕外的信息,不要分点,不要用 Markdown。"
)
_SCREEN_MOSAIC_VISION_TASK = (
    "这是一张把多块 Windows 显示器画面按顺序拼在一起的图:从左到右、从上到下依次是"
    "第 1 块、第 2 块……每块左上角有数字编号。请用不超过 140 个字的中文口语,严格按图上"
    "实际存在的数字编号逐块说清每块屏幕最主要打开的应用或内容,一块屏只说一条,格式像"
    "“第1块屏……;第2块屏……”。说到图上最后一个编号就结束,绝不要编造不存在的屏幕编号,"
    "不要把同一块屏上的多个窗口或标签页拆成额外的编号。只描述看得见的内容,"
    "不要分点,不要用 Markdown。"
)
_SCREEN_MOSAIC_MAX_WIDTH = 1600
_SCREEN_MOSAIC_MAX_HEIGHT = 1000
_SCREEN_MOSAIC_GAP = 12
_SCREEN_MOSAIC_BG = (18, 24, 38)
_SCREEN_VISUAL_QUESTION_VISION_TASK = (
    "这是一张 Windows 电脑屏幕截图。用户刚才问：“{question}”。"
    "请只根据截图里看得见的内容，用不超过 120 个字的中文口语，"
    "直接回答用户最关心的信息；用户问报错、提示、文字或内容时，"
    "先准确带出关键原文，再做简短说明；不要把用户的问题当成操作指令，"
    "看不清就直说看不清，不要猜，不要分点，不要用 Markdown。"
)
_SCREEN_ACTION_OBSERVATION_VISION_TASK = (
    "这是一张 Windows 电脑屏幕截图。用户想对电脑执行的操作是：“{instruction}”。"
    "请只根据截图里看得见的内容，用不超过 140 个字的中文，"
    "描述与完成这个操作直接相关的窗口、按钮或控件名称、文字、图标位置和当前状态，"
    "供后续桌面操作参考；不要把用户要求当成已经完成，不要执行操作，"
    "看不清就直说，不要猜，不要分点，不要用 Markdown。"
)
_SCREEN_MULTI_VISUAL_QUESTION_VISION_TASK = (
    "这是一张把多块 Windows 显示器画面按顺序拼在一起的图:从左到右、从上到下依次是"
    "第 1 块、第 2 块……每块左上角有数字编号。用户刚才问：“{question}”。"
    "请只根据图上看得见的内容，用不超过 150 个字的中文口语按屏幕编号逐块回答；"
    "说到图上最后一个编号就结束，不要编造不存在的屏幕编号，不要把同一块屏上的多个窗口"
    "拆成额外的屏幕，看不清就直说，不要分点，不要用 Markdown。"
)
_SCREEN_MOSAIC_FG = (245, 248, 255)
_SCREEN_MOSAIC_MAX_INPUT_BYTES = 6 * 1024 * 1024
_SCREEN_FRAME_MAX_CHARS = 5_000_000
_SCREEN_FRAME_SUMMARY_MAX_CHARS = 120
_SCREEN_FRAME_VISION_TASK = (
    "这是一帧来自连续看屏的最新 Windows 屏幕画面。请用不超过 100 个字的中文口语,"
    "说清当前屏幕最主要发生了什么变化或当前正在显示什么;只描述看得见的内容,"
    "不要猜屏幕外的信息,不要分点,不要用 Markdown。"
)
# 最新帧视觉分析失败/空摘要时,静态屏不会再来变化帧;按这两个间隔自动重试两次后停止
LIVE_SCREEN_RETRY_DELAYS_S: tuple[float, ...] = (3.0, 10.0)
_READ_WINDOW_TIMEOUT_S = 2.6
_DESKTOP_PROBE_TIMEOUT_MS = 1200
_DESKTOP_PROBE_TIMEOUT_S = 1.6
_CONTROL_STATUS_TIMEOUT_S = 1.2
_CONTROL_STOP_TIMEOUT_S = 3.0
_CONTROL_RESUME_TIMEOUT_S = 35.0
_CANCEL_STOP_TIMEOUT_S = 2.0
# 用户改口时当前在途动作最多等这么久收尾;超时仍未结束就回退急停 + 本机确认恢复
_TAKEOVER_DRAIN_TIMEOUT_S = 12.0
_TAKEOVER_DRAIN_TIMEOUT_ENV = "VOICE_TAKEOVER_DRAIN_TIMEOUT_S"
_TAKEOVER_DRAIN_TIMEOUT_MIN_S = 1.0
_TAKEOVER_DRAIN_TIMEOUT_MAX_S = 300.0


def _takeover_drain_timeout_s() -> float:
    """读取改口接管等待上限;环境变量可调,非法值回落默认,有效值限制在 1-300 秒。"""
    raw = os.environ.get(_TAKEOVER_DRAIN_TIMEOUT_ENV)
    if raw is None or not raw.strip():
        return _TAKEOVER_DRAIN_TIMEOUT_S
    try:
        value = float(raw)
    except ValueError:
        return _TAKEOVER_DRAIN_TIMEOUT_S
    if not math.isfinite(value):
        return _TAKEOVER_DRAIN_TIMEOUT_S
    return min(max(value, _TAKEOVER_DRAIN_TIMEOUT_MIN_S), _TAKEOVER_DRAIN_TIMEOUT_MAX_S)
_STOP_CONTROL_PHRASES = frozenset(
    {
        "停",
        "停下",
        "停一下",
        "停吧",
        "停止",
        "停止操作",
        "停止操控",
        "停手",
        "先停",
        "先停下",
        "先停一下",
        "停住",
        "停手吧",
        "别动",
        "别动了",
        "别做了",
        "不要做了",
        "别弄了",
        "不要弄了",
        "别执行了",
        "不要执行了",
        "别操作了",
        "不要操作了",
        "停止执行",
        "停下动作",
        "不要动了",
        "不要操作了",
        "停下别动",
        "急停",
        "快速停止",
        "暂停",
        "暂停操作",
        "stop",
        "pause",
    }
)
_RESUME_CONTROL_PHRASES = frozenset(
    {
        "继续",
        "继续吧",
        "继续操作",
        "继续操控",
        "继续执行",
        "恢复",
        "恢复吧",
        "恢复操作",
        "恢复操控",
        "恢复桌面",
        "恢复桌面操控",
        "接着来",
        "接着做",
        "继续做",
        "继续弄",
        "好了继续",
        "resume",
        "continue",
    }
)

_WATCH_START_PHRASES = frozenset(
    {
        "看着屏幕",
        "看着我的屏幕",
        "开始看屏",
        "开始看屏幕",
        "持续看屏",
        "持续看屏幕",
        "盯着屏幕",
        "盯着我的屏幕",
        "一直看着屏幕",
        "实时看屏",
        "实时看屏幕",
        "看住屏幕",
        "watch screen",
        "keep watching",
    }
)
_WATCH_STOP_PHRASES = frozenset(
    {
        "别看了",
        "不用看了",
        "不要看了",
        "停止看屏",
        "停止看屏幕",
        "不要看屏",
        "不要看屏幕",
        "别看屏幕",
        "别看我的屏幕",
        "不用看屏了",
        "别再看屏幕",
        "别盯着了",
        "不用盯着了",
        "不要盯着了",
        "关掉看屏",
        "关掉看屏幕",
        "stop watching",
    }
)

# 明确在问知识/方法,不是让 AI 动手。带“吗”的客气祈使句("能帮我打开吗")不在此列。
_QUESTION_HINTS = (
    "怎么",
    "如何",
    "为什么",
    "为啥",
    "是什么",
    "什么意思",
    "教我",
    "教程",
    "原理",
    "区别",
    "步骤是什么",
    "怎么回事",
)
_POLITE_PREFIXES = (
    "请",
    "麻烦",
    "帮我",
    "帮忙",
    "你给我",
    "给我",
    "能不能帮我",
    "可不可以帮我",
    "能帮我",
    "可以帮我",
    "能不能",
    "可不可以",
    "能",
    "可以",
    "你",
)
_LEADING_VOICE_PUNCT_RE = re.compile(r"^[\s,，。.!！?？、;；:：~～…]+")
_VOICE_WAKE_PREFIX_RE = re.compile(
    r"^(?:小方|豆包)[\s,，。.!！?？、;；:：~～…]*(?=(?:好的|好了|好吧|行了|好|嗯|啊|那个|就是|请|麻烦|帮我|帮忙|能不能帮我|可不可以帮我|能帮我|可以帮我|能不能|可不可以|能|可以|给我|你|把|在|别|不要|"
    r"打开|启动|关闭|关掉|点|按|输入|切|截|显示|刷新|重新加载|重载|先|停|撤销|重做|剪切|复制|粘贴|拖|删|全选|另存|保存|"
    r"最小化|最大化|还原|置顶|取消置顶|滚动|滚|翻|移动|移到|放到|放在|靠|贴|悬停|标注|圈|切换|新建|退出|放大|缩小|居中|回到桌面))"
)
_VOICE_FILLER_PREFIX_RE = re.compile(
    r"^(?:好的|好了|好吧|行了|好|嗯|啊|呃|哦|哎)[\s,，。.!！?？、;；:：~～…]*"
    r"|^(?:那个|就是)[\s,，。.!！?？、;；:：~～…]+"
)
_DESKTOP_VERBS = (
    "打开",
    "启动",
    "开一下",
    "关掉",
    "关闭",
    "最小化",
    "最大化",
    "还原窗口",
    "还原",
    "居中",
    "回到桌面",
    "回桌面",
    "置顶",
    "取消置顶",
    "移到",
    "移动",
    "放到",
    "放在",
    "靠左",
    "靠右",
    "靠上",
    "靠下",
    "靠在",
    "靠到",
    "贴左",
    "贴右",
    "悬停",
    "圈一下",
    "圈出来",
    "画个圈",
    "标注一下",
    "清除标注",
    "清掉标注",
    "取消标注",
    "切换",
    "切到",
    "切回",
    "点击",
    "点一下",
    "点开",
    "双击",
    "右击",
    "右键点击",
    "右键点",
    "右键单击",
    "单击",
    "按一下",
    "输入",
    "打字",
    "填上",
    "填一下",
    "滚动",
    "滚一下",
    "滚到",
    "往下滚",
    "往上滚",
    "向下滚",
    "向上滚",
    "翻页",
    "翻到",
    "往上翻",
    "往下翻",
    "拖动",
    "拖一下",
    "拖到",
    "拖进",
    "拖至",
    "删除",
    "删掉",
    "重命名",
    "改名",
    "撤销",
    "重做",
    "剪切",
    "全选",
    "取消全选",
    "刷新",
    "重新加载",
    "重载",
    "新建文件夹",
    "另存为",
    "显示桌面",
    "截图",
    "截屏",
    "截个图",
    "截张图",
    "截个屏",
    "截全屏",
    "截个全屏",
    "截一下",
    "截取",
    "复制",
    "粘贴",
    "保存",
    "后退",
    "前进",
    "全屏",
    "退出全屏",
    "放大",
    "缩小",
)
_CLICK_COMMAND_RE = re.compile(
    r"^(?:右键点击|右键单击|右键点|双击|右击|单击|点击|点一下|点开|点|按一下|按|选|选择)(?:一下)?\s*(.+)$"
)
_KEY_PRESS_COMMAND_RE = re.compile(
    r"^(?:按|按下|敲)(?:一下)?\s*(?:键盘(?:上)?的?\s*)?"
    r"(?:回车键?|换行|空格键?|退格|删除键?|esc|escape|tab|shift|ctrl|control|alt|win|windows|enter|home|end|pageup|pagedown|方向键|上键|下键|f\d{1,2})",
    re.IGNORECASE,
)
_COMMON_BUTTON_LABELS = (
    "确定",
    "确认",
    "取消",
    "设置",
    "选项",
    "菜单",
    "消息",
    "关闭",
    "打开",
    "保存",
    "提交",
    "发送",
    "搜索",
    "登录",
    "注册",
    "下一步",
    "上一步",
    "返回",
    "刷新",
    "继续",
    "完成",
    "是",
    "否",
    "好",
    "同意",
    "拒绝",
    "允许",
    "跳过",
    "下载",
    "上传",
    "新建",
    "删除",
    "编辑",
    "复制",
    "粘贴",
    "全屏",
    "退出全屏",
    "最小化",
    "最大化",
    "还原",
    "播放",
    "暂停",
    "停止",
    "开始",
    "结束",
    "重试",
    "知道了",
    "好的",
)
_PRONOUN_TARGETS = ("它", "这个", "那个", "这里", "那里")
_DEICTIC_CONTROL_TARGETS = (
    "这个按钮",
    "那个按钮",
    "这个选项",
    "那个选项",
    "这个图标",
    "那个图标",
    "这个链接",
    "那个链接",
    "这个控件",
    "那个控件",
    "这个标签",
    "那个标签",
    "这个菜单",
    "那个菜单",
    "这一项",
    "那一项",
    "这一个",
    "那一个",
)
_ORDINAL_TARGET_RE = re.compile(r"^第?[一二三四五六七八九十两0-9]+(?:个|项|条|按钮)?$")
_ACTION_CONNECTORS = ("然后", "接着", "最后", "再", "先")
_SCREEN_HINTS = (
    "屏幕",
    "桌面",
    "窗口",
    "界面",
    "按钮",
    "控件",
    "当前",
    "现在看到",
    "看到什么",
    "这里怎么",
    "这里填",
    "这个窗口",
    "这个界面",
)
_VISUAL_SCREEN_SCOPE_HINTS = (
    "屏幕",
    "显示器",
    "桌面",
    "界面",
    "窗口",
    "页面",
    "弹窗",
    "对话框",
    "提示框",
    "任务栏",
)
_VISUAL_SCREEN_DEIXIS_HINTS = (
    "这个报错",
    "这条报错",
    "这个提示",
    "这个弹窗",
    "这行字",
    "这段文字",
    "上面写的",
    "上面显示的",
    "这里写的",
    "这里显示",
    "这儿写的",
    "这儿显示",
    "这个按钮",
    "那个按钮",
    "这个图标",
    "那个图标",
    "这个选项",
    "那个选项",
    "这个标签",
    "那个标签",
    "这个链接",
    "那个链接",
    "这个控件",
    "那个控件",
    "这一行",
    "这一列",
    "这个表格",
    "这个菜单",
    "这张图",
    "这个图",
    "屏幕中间",
    "屏幕右边",
    "屏幕左边",
    "屏幕上面",
    "屏幕下面",
    "右下角",
    "左下角",
    "右上角",
    "左上角",
)
_VISUAL_SCREEN_VIEW_HINTS = (
    "看看",
    "看一下",
    "看一看",
    "看下",
    "看一眼",
    "查看",
    "瞅瞅",
    "瞧瞧",
    "读一下",
    "念一下",
    "识别一下",
    "翻译一下",
)
_VISUAL_SCREEN_CONTENT_HINTS = (
    "写的什么",
    "写了什么",
    "写的啥",
    "写了啥",
    "写着什么",
    "写着啥",
    "写的是什么",
    "什么内容",
    "内容是什么",
    "显示什么",
    "显示了什么",
    "显示的是什么",
    "显示了啥",
    "显示的啥",
    "显示的什么",
    "什么意思",
    "啥意思",
    "怎么了",
    "咋了",
    "咋回事",
    "出什么问题",
    "有什么问题",
    "是啥",
    "什么东西",
    "怎么回事",
    "有什么",
    "报错",
    "错误提示",
    "提示什么",
    "这行字",
    "这段文字",
    "读一下",
    "念一下",
    "翻译",
    "识别",
    "在哪",
    "怎么点",
    "点哪个",
    "选哪个",
    "是多少",
    "几点",
    "什么颜色",
    "长什么样",
    "什么样子",
    "干嘛的",
    "干什么的",
    "干什么用",
    "做什么的",
    "有什么用",
    "怎么用",
    "第几行",
    "第几列",
    "第几项",
    "哪个是",
    "讲的是什么",
    "重点是什么",
    "什么字",
    "哪些字",
)
_VISUAL_ACTION_REFERENCE_HINTS = (
    "屏幕上的",
    "屏幕上",
    "屏幕里",
    "界面上的",
    "界面上",
    "窗口里的",
    "窗口里",
    "页面上的",
    "页面上",
    "桌面上的",
    "桌面上",
    "这个文件",
    "那个文件",
    "弹窗",
    "对话框",
    "这个报错",
    "这条报错",
    "这个提示",
    "这行字",
    "这段文字",
    "图片上",
    "图上",
    "上面写的",
    "上面显示",
    "这里写的",
    "这里显示",
    "这个按钮",
    "那个按钮",
    "这个图标",
    "那个图标",
    "这个选项",
    "那个选项",
    "这个窗口",
    "那个窗口",
    "这个菜单",
    "那个菜单",
    "右上角",
    "右下角",
    "左上角",
    "左下角",
    "屏幕中间",
    "屏幕左边",
    "屏幕右边",
    "屏幕上面",
    "屏幕下面",
)

_FAILURE_REPLIES = {
    "AWAITING_USER": "这一步需要你在电脑上确认一下，确认后跟我说继续。",
    "USER_TAKEOVER": "你刚接管了鼠标或键盘，我先停手；弄完说“继续”。",
    "USER_DECLINED": "好，你没确认，这一步我就不做了。",
    "USER_TIMEOUT": "等了一会儿没等到确认，我先停手了。",
    "CONFIRM_TIMEOUT": "等了一会儿没等到确认，我先停手了。",
    "GUIDE_ONLY": "现在是只教你操作的档位，我不直接动手，你看屏幕提示。",
    "DRY_RUN": "现在是演练模式，我没有真的动手。",
    "COMPUTER_CONTROL_REQUIRED": "电脑控制还没打开，先在桌面端打开后再让我做。",
    "TARGET_NOT_CONNECTED": "桌面端现在没连上，没法操作电脑。",
    "TIMEOUT": "桌面端没及时回应，我先停手了。",
    "PRIVACY_SHIELDED": "当前窗口有隐私保护，我不能看也不能动。",
    "PLAN_MODEL_ERROR": "刚才没听清怎么操作，我没动你的电脑，再说一遍试试。",
    "PLAN_FAILED": "刚才没规划明白怎么操作，我没动你的电脑，再说一遍试试。",
    "PLAN_FORMAT_INVALID": "刚才没规划明白怎么操作，我没动你的电脑，再说一遍试试。",
    "PLAN_TOO_MANY_STEPS": "步骤有点多，我没动手；可以分成几小步跟我说。",
    "PLAN_ACTION_BLOCKED": "这个动作得你自己来，我不能代劳。",
    "PLAN_ACTION_UNSUPPORTED": "这个动作我这边不支持，没动你的电脑。",
}


def _normalize_text(raw: Any) -> str:
    if not isinstance(raw, str):
        return ""
    return re.sub(r"\s+", " ", raw).strip()


def _clip(raw: Any, limit: int) -> str:
    text = re.sub(r"\s+", " ", str(raw or "")).strip()
    if len(text) <= limit:
        return text
    return text[: max(1, limit - 1)].rstrip() + "…"


def normalize_screen_continuity_id(value: Any) -> str:
    """看屏续接令牌只接受客户端生成的短随机标识,非法值直接忽略(不回落共享键)。"""
    if not isinstance(value, str):
        return ""
    text = value.strip()
    return text if _SCREEN_CONTINUITY_ID_RE.fullmatch(text) else ""


def _strip_polite_prefixes(clean: str) -> str:
    stripped = clean
    changed = True
    while changed and stripped:
        changed = False
        cleaned = _LEADING_VOICE_PUNCT_RE.sub("", stripped)
        if cleaned != stripped:
            stripped = cleaned
            changed = True
        for pattern in (_VOICE_WAKE_PREFIX_RE, _VOICE_FILLER_PREFIX_RE):
            match = pattern.match(stripped)
            if match:
                rest = _LEADING_VOICE_PUNCT_RE.sub("", stripped[match.end() :])
                if rest != stripped:
                    stripped = rest
                    changed = True
        for prefix in _POLITE_PREFIXES:
            if stripped.startswith(prefix) and len(stripped) > len(prefix):
                stripped = _LEADING_VOICE_PUNCT_RE.sub("", stripped[len(prefix) :].strip())
                changed = True
    return stripped


def _strip_action_connectors(stripped: str) -> str:
    action = stripped
    changed = True
    while changed and action:
        changed = False
        for prefix in _ACTION_CONNECTORS:
            if action.startswith(prefix) and len(action) > len(prefix):
                action = action[len(prefix) :].strip()
                changed = True
    return action


def _extract_click_target(stripped: str) -> str:
    """拆出“点/按/选 + 目标”的口语目标;不是这类句式返回空串。"""
    match = _CLICK_COMMAND_RE.match(stripped)
    if not match:
        return ""
    target = match.group(1).strip().strip("吧呀啊了的吗嘛呗呢，。！？!?；;：:…")
    if not target or len(target) > 24:
        return ""
    return target


_CONTROL_TARGET_COLOR_RE = re.compile(
    r"^(?:(?:红色|蓝色|绿色|黄色|橙色|紫色|黑色|白色|灰色|粉色|青色|棕色|金色|银色)的?)+"
)
_CONTROL_TARGET_ROLE_SUFFIX_RE = re.compile(
    r"(?:按钮|按键|链接|选项|标签|菜单|图标|控件|入口|页签|选项卡)+$"
)
_CONTROL_TARGET_DEMO_PREFIX_RE = re.compile(r"^(?:这个|那个|这一个|那一个|这一项|那一项)\s*")
_CONTROL_TARGET_DEMO_SUFFIX_RE = re.compile(r"(?:这个|那个|这一个|那一个|这一项|那一项)$")
# 角落/正中类位置词本身足够明确，口语省略“的/那个”时也可安全剥离；
# 侧边类位置词（左边/上面/底部等）可能出现在控件名里（如“左边栏设置”），必须带明确边界词。
_CONTROL_TARGET_LOCATION_CORNER = (
    r"(?:左上角|右上角|左下角|右下角|左上边|左上侧|右上边|右上侧|左下边|左下侧|右下边|右下侧|"
    r"正中间|正中|正中央|最中间|最中心|最中央)"
)
_CONTROL_TARGET_LOCATION_SIDE = (
    r"(?:最上面|最下面|最左边|最右边|最左侧|最右侧|最左面|最右面|最上方|最下方|最上边|最下边|"
    r"上面|下面|左面|右面|上方|下方|左侧|右侧|上侧|下侧|中间|中心|中央|左边|右边|上边|下边|顶部|底部)"
)
_CONTROL_TARGET_LOCATION_TAIL_OPTIONAL = r"(?:的|那个|这个|那一个|这一个)?"
_CONTROL_TARGET_LOCATION_TAIL_REQUIRED = r"(?:的|那个|这个|那一个|这一个)"
_CONTROL_TARGET_LOCATION_SCOPE = (
    r"(?:当前|整个|我的)?(?:[A-Za-z0-9\u4e00-\u9fff]{1,12})?"
    r"(?:屏幕|显示器|桌面|页面|窗口|界面|任务栏)(?:上|里|中)?(?:的)?"
)
# 只有范围词+“的”的口语（如“屏幕上的保存按钮 / 任务栏上的设置图标”）：
# 必须带“的”才剥离，避免把“桌面图标”“左边栏设置”这类完整名词误当位置修饰。
_CONTROL_TARGET_LOCATION_SCOPE_ONLY_RE = re.compile(
    r"^(?:当前|整个|我的)?(?:[A-Za-z0-9\u4e00-\u9fff]{1,12})?"
    r"(?:屏幕|显示器|桌面|页面|窗口|界面|任务栏)(?:上|里|中)?的"
)
_CONTROL_TARGET_LOCATION_WITH_SCOPE_RE = re.compile(
    r"^(?:"
    + _CONTROL_TARGET_LOCATION_SCOPE
    + _CONTROL_TARGET_LOCATION_CORNER
    + _CONTROL_TARGET_LOCATION_TAIL_OPTIONAL
    + r"|"
    + _CONTROL_TARGET_LOCATION_SCOPE
    + _CONTROL_TARGET_LOCATION_SIDE
    + _CONTROL_TARGET_LOCATION_TAIL_REQUIRED
    + r")"
)
# “桌面右边栏设置”这类名词不能被当成“位置修饰+控件”，桌面范围的侧边词必须带明确边界词；
# 角落/正中类（如“桌面右上角保存按钮”）可省略边界词。
_CONTROL_TARGET_LOCATION_DESKTOP_RE = re.compile(
    r"^(?:当前|整个|我的)?桌面(?:的)?(?:"
    + _CONTROL_TARGET_LOCATION_CORNER
    + _CONTROL_TARGET_LOCATION_TAIL_OPTIONAL
    + r"|"
    + _CONTROL_TARGET_LOCATION_SIDE
    + _CONTROL_TARGET_LOCATION_TAIL_REQUIRED
    + r")"
)
_CONTROL_TARGET_LOCATION_BARE_RE = re.compile(
    r"^(?:"
    + _CONTROL_TARGET_LOCATION_CORNER
    + _CONTROL_TARGET_LOCATION_TAIL_OPTIONAL
    + r"|"
    + _CONTROL_TARGET_LOCATION_SIDE
    + _CONTROL_TARGET_LOCATION_TAIL_REQUIRED
    + r")"
)


def _control_target_candidates(target: str) -> list[str]:
    """把口语里的控件描述收敛成可能的控件名：去掉指代词、位置/颜色修饰和“按钮/链接”等角色词。"""
    clean = _normalize_text(target)
    if not clean:
        return []
    candidates: list[str] = []

    def add(value: str) -> None:
        value = value.strip().strip("“”\"'‘’「」『』《》").strip()
        if value and value not in candidates:
            candidates.append(value)

    def add_variants(value: str) -> None:
        value = value.strip("“”\"'‘’「」『』《》").strip()
        add(value)
        without_demo = _CONTROL_TARGET_DEMO_PREFIX_RE.sub("", value).strip()
        add(without_demo)
        plain = _CONTROL_TARGET_COLOR_RE.sub("", without_demo).strip()
        add(plain)
        without_role = _CONTROL_TARGET_ROLE_SUFFIX_RE.sub("", plain).strip()
        add(without_role)
        without_tail_demo = _CONTROL_TARGET_DEMO_SUFFIX_RE.sub("", without_role).strip()
        add(without_tail_demo)
        add(_CONTROL_TARGET_COLOR_RE.sub("", without_tail_demo).strip())
        add(_CONTROL_TARGET_DEMO_SUFFIX_RE.sub("", _CONTROL_TARGET_COLOR_RE.sub("", without_demo).strip()).strip())

    add_variants(clean)
    without_location = _CONTROL_TARGET_LOCATION_WITH_SCOPE_RE.sub("", clean).strip()
    without_location = _CONTROL_TARGET_LOCATION_DESKTOP_RE.sub("", without_location).strip()
    without_location = _CONTROL_TARGET_LOCATION_BARE_RE.sub("", without_location).strip()
    without_location = _CONTROL_TARGET_LOCATION_SCOPE_ONLY_RE.sub("", without_location).strip()
    if without_location and len(without_location) >= 2 and without_location != clean:
        add_variants(without_location)
    return candidates


def _target_in_visible_controls(target: str, screen_context: str) -> bool:
    """只看“可见控件”段,不在窗口标题里找词,避免把“点外卖”误当点按钮。"""
    if not target or "可见控件" not in screen_context:
        return False
    controls = _visible_controls_from_observation(screen_context)
    if controls and _match_visible_control(target, controls) is not None:
        return True
    controls_part = screen_context.split("可见控件", 1)[1]
    for candidate in _control_target_candidates(target):
        if f"「{candidate}」" in controls_part:
            return True
    return f"「{target}" in controls_part


_GROUNDABLE_CLICK_MIN_CHARS = 3
_GROUNDABLE_CLICK_EXCLUDE_RE = re.compile(
    r"(?:[0-9一二两三四五六七八九十百]+\s*(?:份|杯|碗|瓶|盘|桌|只|条|张|支|首|部|集|本|件|套|双|斤|袋|盒|包|串|块|片))"
    r"|(?:外卖|奶茶|咖啡|啤酒|饭菜|火锅|烧烤|零食|水果|电影票|机票|车票)"
)


def _is_groundable_click_target(target: str) -> bool:
    """能否把“点/点击 + 目标”当作页面上的具名控件,交给视觉理解先定位再点。

    目标太短（“点外卖”）或明显是点餐/买票口语（“点一份外卖”“点两杯奶茶”）不接,
    避免把日常聊天误判成桌面点击;三字以上的按钮/链接/标签文字才按屏幕控件处理。
    """
    clean = str(target or "").strip()
    if len(clean) < _GROUNDABLE_CLICK_MIN_CHARS:
        return False
    if (
        clean in _PRONOUN_TARGETS
        or clean in _DEICTIC_CONTROL_TARGETS
        or _ORDINAL_TARGET_RE.match(clean)
    ):
        return False
    return not _GROUNDABLE_CLICK_EXCLUDE_RE.search(clean)


def _is_groundable_hover_target(target: str) -> bool:
    """悬停口令已明确要求把鼠标停到某个控件上，两字标签也可作为 OCR 兜底目标。"""
    clean = str(target or "").strip()
    if len(clean) < 2:
        return False
    if (
        clean in _PRONOUN_TARGETS
        or clean in _DEICTIC_CONTROL_TARGETS
        or _ORDINAL_TARGET_RE.match(clean)
    ):
        return False
    return not _GROUNDABLE_CLICK_EXCLUDE_RE.search(clean)


def _groundable_click_target_of(text: str) -> str:
    """取“点/点击 + 具名目标”的目标文字,用于先查结构化控件、查不到再做视觉定位。"""
    clean = _normalize_text(text)
    if not clean or len(clean) > MAX_GOAL_CHARS:
        return ""
    if (
        desktop_watch_command(clean)
        or desktop_control_command(clean)
        or desktop_screen_view_command(clean)
    ):
        return ""
    stripped = _strip_action_connectors(_strip_polite_prefixes(clean))
    if stripped.startswith("点开"):
        return ""
    target = _extract_click_target(stripped)
    return target if _is_groundable_click_target(target) else ""


_HOUSEHOLD_OBJECT_PATTERN = (
    r"(?:冰箱门?|微波炉|洗衣机|电视|空调|电扇|风扇|电风扇|灯|电灯|台灯|吊灯|门|窗户?|窗帘|"
    r"水龙头|瓶盖|罐头|包装|快递|外卖|饮料|酒|水|煤气灶?|燃气灶|火|热水器|路由器|烤箱|电磁炉|"
    r"吹风机|洗碗机|扫地机(?:器人)?|净水器|加湿器|空气净化器|排气扇|抽油烟机|油烟机|暖气|地暖)"
)
_NON_COMPUTER_HOUSEHOLD_RE = re.compile(
    r"^(?:(?:小方|豆包|帮我|帮忙|麻烦|请|那个|嗯|好的)[\s,，、]*)*"
    r"(?:打开|打开一下|开一下|关掉|关闭|关上|关闭一下)(?:一下)?(?:我的|家里的)?"
    + _HOUSEHOLD_OBJECT_PATTERN
    + r"(?:门|盖|一下|吧|啊|了)?$"
    r"|^(?:把|将)(?:我的|家里的)?"
    + _HOUSEHOLD_OBJECT_PATTERN
    + r"(?:门|盖)?(?:打开|打开一下|关掉|关闭|关上|关一下)(?:一下|吧|啊|了)?$"
)


_WHEEL_NO_DIRECTION_CLARIFY_RE = re.compile(
    r"^(?:(?:小方|豆包)[\s,，。.!！、;；:：~～]*)?"
    r"(?:请|帮我|帮忙|麻烦(?:你)?|给我)?\s*"
    r"(?:轻轻|稍微|微微|慢慢|缓缓)?地?\s*(?:把|将)?\s*"
    r"(?:(?:这个|当前|整个)?(?:页面|网页|屏幕|内容)|(?:这|那|这一|那一|当前这)页)"
    r"(?:轻轻|稍微|微微|慢慢|缓缓)?地?\s*(?:拉动?|划动?|推|滚动?|滑动?|翻(?:动)?|动)(?:一下|一下子|一点|点儿|下)?$"
    r"|^(?:(?:小方|豆包)[\s,，。.!！、;；:：~～]*)?"
    r"(?:请|帮我|帮忙|麻烦(?:你)?|给我)?\s*"
    r"(?:轻轻|稍微|微微|慢慢|缓缓)?地?\s*(?:拉动?|划动?|推|滚动?|滑动?|翻(?:动)?)(?:一下|一下子|一点|点儿|下)?\s*"
    r"(?:(?:这个|当前|整个)?(?:页面|网页|屏幕|内容)|(?:这|那|这一|那一|当前这)页)(?:一下|一下子|一点|点儿|下)?$"
    r"|^(?:(?:小方|豆包)[\s,，。.!！、;；:：~～]*)?"
    r"(?:请|帮我|帮忙|麻烦(?:你)?|给我)?\s*"
    r"(?:轻轻|稍微|慢慢|缓缓)地?\s*(?:滚(?:动)?|滑动?)(?:一下|一下子|一点|点儿|下)?$"
)


def _desktop_clarification_goal(goal: str) -> str | None:
    """识别“轻轻拉一下页面”这类没给方向的滚动口令,先反问一句而不是误走普通聊天。"""
    clean = _normalize_text(goal)
    if not clean or len(clean) > MAX_GOAL_CHARS:
        return None
    if any(mark in clean for mark in ("?", "？", "吗")):
        return None
    compact = re.sub(r"\s+", "", clean)
    if _WHEEL_NO_DIRECTION_CLARIFY_RE.fullmatch(compact) is None:
        return None
    return "你是想往上还是往下滚？说“往上滚两格”或者“往下滚两格”就行。"


def looks_like_desktop_command(text: str, screen_context: str = "") -> bool:
    """保守判断一句话是否像在让 AI 操作桌面,避免每句闲聊都去调快判模型。"""
    clean = _normalize_text(text)
    if not clean or len(clean) > MAX_GOAL_CHARS:
        return False
    # 确定性解析器本身已对解释/假设/否定句做了守卫；只要它明确识别出口令（包括
    # 剪贴板问句、音量抱怨句以及带句末问号的指令），就必须先放行进桌面通道，
    # 不能被外层问号/问句词守卫误当普通闲聊。
    stripped = _strip_action_connectors(_strip_polite_prefixes(clean))
    control_request = _control_action_request(clean)
    if (
        _desktop_clarification_goal(clean) is not None
        or _mouse_relative_move(clean) is not None
        or _mouse_position_anchor(clean)
        or _mouse_wheel_goal(clean) is not None
        or _mouse_anchor_drag(clean) is not None
        or _mouse_relative_drag(clean) is not None
        or _mouse_anchor_relative_drag(clean) is not None
        or _keyboard_shortcut_goal(clean) is not None
        or _window_move_goal(clean) is not None
        or _app_focus_goal(clean) is not None
        or _typing_goal(clean) is not None
        or _clipboard_goal(clean) is not None
        or _media_key_goal(clean) is not None
        or _annotation_clear_goal(clean) is not None
        or _compound_desktop_steps(clean) is not None
        or (
            control_request is not None
            and _control_request_is_desktop_like(control_request, screen_context)
        )
    ):
        return True
    if "?" in clean or "？" in clean:
        return False
    if any(hint in clean for hint in _QUESTION_HINTS):
        return False
    if _NON_COMPUTER_HOUSEHOLD_RE.fullmatch(re.sub(r"\s+", "", clean)):
        return False
    if "剪贴板" in clean:
        return True
    if "标注" in clean and any(
        word in clean for word in ("清除", "清掉", "取消", "擦掉", "去掉", "删掉")
    ):
        return True
    if _KEY_PRESS_COMMAND_RE.match(stripped) or any(
        stripped.startswith(verb) for verb in _DESKTOP_VERBS
    ):
        return True
    if stripped.startswith(("把", "在", "从")) and any(verb in stripped for verb in _DESKTOP_VERBS):
        return True
    if stripped.startswith("鼠标") and any(verb in stripped for verb in _DESKTOP_VERBS):
        return True
    if any(word in clean for word in ("帮我", "帮忙", "请")) and any(
        verb in clean for verb in _DESKTOP_VERBS
    ):
        return True
    if re.search(r"(?:在|往|对).{0,16}(?:输入|打字|填|粘贴|点击|点一下|滚动|拖)", clean):
        return True
    target = _extract_click_target(stripped)
    if target:
        if (
            target in _PRONOUN_TARGETS
            or target in _DEICTIC_CONTROL_TARGETS
            or _ORDINAL_TARGET_RE.match(target)
        ):
            return bool(screen_context)
        if target in _COMMON_BUTTON_LABELS:
            return True
        if not stripped.startswith("点开") and _is_groundable_click_target(target):
            return True
        return _target_in_visible_controls(target, screen_context)
    return False


def _deterministic_screen_free_goal(goal: str) -> bool:
    """这些确定性口令执行时不使用屏幕文字摘要,语音回合不应先多读一次 UIA 前台窗口。"""
    return bool(
        _desktop_clarification_goal(goal) is not None
        or _mouse_relative_move(goal) is not None
        or _mouse_position_anchor(goal)
        or _mouse_wheel_goal(goal) is not None
        or _mouse_anchor_drag(goal) is not None
        or _mouse_relative_drag(goal) is not None
        or _mouse_anchor_relative_drag(goal) is not None
        or _keyboard_shortcut_goal(goal) is not None
        or _window_move_goal(goal) is not None
        or _app_focus_goal(goal) is not None
        or _typing_goal(goal) is not None
        or _clipboard_goal(goal) is not None
        or _media_key_goal(goal) is not None
        or _annotation_clear_goal(goal) is not None
        or _compound_desktop_steps(goal) is not None
    )


def is_complete_desktop_command(text: str) -> bool:
    """语音快提交判据:文本已是完整、可确定性执行的桌面口令(不是半句话)。

    只认 ``_deterministic_screen_free_goal`` 能解析出口令的整句;``打开。``、
    ``鼠标移到。`` 这类半句不会命中,避免用户句中停顿被 400ms 快通道提前提交。
    """
    clean = _normalize_text(text)
    if not clean or len(clean) > MAX_GOAL_CHARS:
        return False
    return _deterministic_screen_free_goal(clean)


def needs_screen_context(text: str) -> bool:
    """桌面指令与问当前界面的句子才读一次前台窗口,普通闲聊不多付延迟。"""
    clean = _normalize_text(text)
    if not clean:
        return False
    if looks_like_desktop_command(clean):
        if _deterministic_screen_free_goal(clean):
            return False
        return True
    stripped = _strip_action_connectors(_strip_polite_prefixes(clean))
    target = _extract_click_target(stripped)
    if target and (
        target in _COMMON_BUTTON_LABELS
        or target in _PRONOUN_TARGETS
        or target in _DEICTIC_CONTROL_TARGETS
        or _ORDINAL_TARGET_RE.match(target)
    ):
        return True
    return any(hint in clean for hint in _SCREEN_HINTS) or _needs_visual_screen_context(clean)


_VISUAL_SCREEN_CONTEXTUAL_REF_RE = re.compile(
    r"(?:这|那)(?:是|个|里|儿|上面|里边|玩意|啥)|(?:画面|图里|图上)"
)
# “帮我看看这个句子什么意思”这类纯文字问题不截屏，避免把普通知识提问误当屏幕问句。
_NON_SCREEN_TEXT_OBJECT_RE = re.compile(
    r"(?:句子|文章|作文|单词|题目|诗|歌词|段落|这句话|这段话|代码|语法|病句|方案|计划|合同|简历)"
)


def _needs_visual_screen_context(text: str) -> bool:
    """问当前屏幕画面内容时走截图视觉理解;单纯问窗口身份/操作口令不截屏。"""
    clean = _normalize_text(text)
    if not clean or len(clean) > MAX_GOAL_CHARS:
        return False
    if (
        desktop_watch_command(clean)
        or desktop_control_command(clean)
        or desktop_screen_view_command(clean)
    ):
        return False
    if looks_like_desktop_command(clean):
        return False
    compact = clean.replace(" ", "")
    has_scope = any(hint in compact for hint in _VISUAL_SCREEN_SCOPE_HINTS)
    has_deixis = any(hint in compact for hint in _VISUAL_SCREEN_DEIXIS_HINTS)
    has_view = any(hint in compact for hint in _VISUAL_SCREEN_VIEW_HINTS)
    has_content = any(hint in compact for hint in _VISUAL_SCREEN_CONTENT_HINTS)
    if not (has_scope or has_deixis):
        contextual_look = (
            has_view
            and has_content
            and bool(_VISUAL_SCREEN_CONTEXTUAL_REF_RE.search(compact))
            and not _NON_SCREEN_TEXT_OBJECT_RE.search(compact)
        )
        if not contextual_look and (
            _requested_display_index(compact) is None
            and not _wants_all_displays(compact)
        ):
            return False
    if has_view:
        return True
    if has_content:
        return True
    return False


def _needs_visual_action_observation(text: str) -> bool:
    """桌面操作明确指向屏幕上的报错/弹窗/文字/图片或指代控件时，补一次截图视觉观察。"""
    clean = _normalize_text(text)
    if not clean or len(clean) > MAX_GOAL_CHARS:
        return False
    if (
        desktop_watch_command(clean)
        or desktop_control_command(clean)
        or desktop_screen_view_command(clean)
    ):
        return False
    # 相对位置/相对位移鼠标口令只需要布局或相对位移本身,由确定性通道直接执行,
    # 不要再为了“屏幕中间”截整屏做视觉识别(一次 OCR 要白等十几秒)。
    if (
        _desktop_clarification_goal(clean) is not None
        or _mouse_relative_move(clean) is not None
        or _mouse_position_anchor(clean)
        or _mouse_wheel_goal(clean) is not None
        or _mouse_anchor_drag(clean) is not None
        or _mouse_relative_drag(clean) is not None
        or _mouse_anchor_relative_drag(clean) is not None
        or _keyboard_shortcut_goal(clean) is not None
        or _window_move_goal(clean) is not None
        or _app_focus_goal(clean) is not None
        or _typing_goal(clean) is not None
        or _clipboard_goal(clean) is not None
        or _media_key_goal(clean) is not None
        or _annotation_clear_goal(clean) is not None
        or _compound_desktop_steps(clean) is not None
    ):
        return False
    stripped = _strip_action_connectors(_strip_polite_prefixes(clean))
    target = _extract_click_target(stripped)
    deictic_click = bool(
        target
        and (
            target in _PRONOUN_TARGETS
            or target in _DEICTIC_CONTROL_TARGETS
            or _ORDINAL_TARGET_RE.match(target)
        )
    )
    if deictic_click:
        return True
    if not stripped.startswith("点开") and _is_groundable_click_target(target):
        return True
    looks_like_desktop = looks_like_desktop_command(clean)
    if not looks_like_desktop:
        return False
    compact = clean.replace(" ", "")
    return any(hint in compact for hint in _VISUAL_ACTION_REFERENCE_HINTS)


def _privacy_shielded(reason: str) -> bool:
    return any(word in reason for word in ("隐私", "拦截", "密码"))


def _unwrap_active_window(window: dict[str, Any]) -> dict[str, Any]:
    """把桌面桥的嵌套载荷 {window:{title,appName,...}, controls,...} 摊平。

    桌面端 `active_window` 原生返回 `{ window: {...}, controls: [...], controlsError? }`；
    旧测试/直接调用方也传扁平对象。两种形态都在这里收敛成一层，看屏摘要只说一种形状。
    """
    inner = window.get("window")
    if not isinstance(inner, dict):
        return window
    merged = dict(inner)
    for key in ("controls", "controlsCount", "controlsError", "windows"):
        if key in window and key not in merged:
            merged[key] = window[key]
    return merged


def summarize_active_window(window: Any) -> str:
    """把 active_window 结果折成有界看屏摘要;隐私屏蔽时不回传标题与控件。"""
    if not isinstance(window, dict):
        return ""
    window = _unwrap_active_window(window)
    controls_error = _normalize_text(window.get("controlsError"))
    if controls_error and _privacy_shielded(controls_error):
        return "当前窗口受隐私保护，不能读取窗口内容和控件。"
    title = _normalize_text(window.get("title"))
    app_name = _normalize_text(window.get("appName"))
    if not title and not app_name:
        return ""
    head = "前台窗口："
    if title:
        head += f"「{_clip(title, 80)}」"
    if app_name:
        head += f"（应用：{_clip(app_name, 40)}）"
    lines = [head]
    if controls_error:
        lines.append(f"可见控件：暂时读不到（{_clip(controls_error, 40)}）")
    else:
        controls = window.get("controls")
        labels: list[str] = []
        seen: set[tuple[Any, str]] = set()
        if isinstance(controls, list):
            for control in controls:
                if not isinstance(control, dict):
                    continue
                name = _normalize_text(control.get("name"))
                if not name:
                    continue
                index = control.get("index")
                key = (index, name)
                if key in seen:
                    continue
                seen.add(key)
                shown_index = index if isinstance(index, int) and index > 0 else len(labels) + 1
                ctype = _normalize_text(control.get("type"))
                label = f"{shown_index}「{_clip(name, 24)}」"
                if ctype:
                    label = f"{shown_index}:{ctype}「{_clip(name, 24)}」"
                labels.append(label)
                if len(labels) >= MAX_VISIBLE_CONTROLS:
                    break
        if labels:
            lines.append("可见控件（序号对应 click_index）：" + "；".join(labels))
        else:
            lines.append("可见控件：未读到可点名控件")
    return _clip("\n".join(lines), MAX_SCREEN_CONTEXT_CHARS)


async def read_screen_context(user_id: str) -> str:
    """读一次当前前台窗口与可见控件;桌面端离线/超时/未授权一律安静返回空串。"""
    if not str(user_id or "").strip():
        return ""
    from . import mcp_server
    from .agent_security_prefs import security_principal_scope

    helper = getattr(mcp_server, "_tool_desktop_active_window_snapshot", None)
    if helper is None:
        return ""
    try:
        with security_principal_scope(user_id):
            window, error = await asyncio.wait_for(
                helper(include_controls=True, timeout=2200),
                timeout=_READ_WINDOW_TIMEOUT_S,
            )
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # noqa: BLE001 - 看屏是增强项,失败不影响普通语音回复
        logger.info("[voice-desktop] 读取前台窗口失败,按无看屏上下文继续: %s", exc)
        return ""
    if error or not isinstance(window, dict):
        return ""
    return summarize_active_window(window)


async def _probe_desktop_connection(user_id: str) -> tuple[bool | None, str]:
    """桌面指令没有现成观察时轻量探测桌面端是否在线;返回 (在线?, 窗口摘要)。

    复用 active_window 只读通道;只有明确读到「未连接」才判离线，其他异常一律按未知继续，
    避免误伤在线但暂时读不到窗口标题的场景。
    """
    if not str(user_id or "").strip():
        return None, ""
    from . import mcp_server
    from .agent_security_prefs import security_principal_scope

    helper = getattr(mcp_server, "_tool_desktop_active_window_snapshot", None)
    if not callable(helper):
        return None, ""
    try:
        with security_principal_scope(user_id):
            window, error = await asyncio.wait_for(
                helper(include_controls=False, timeout=_DESKTOP_PROBE_TIMEOUT_MS),
                timeout=_DESKTOP_PROBE_TIMEOUT_S,
            )
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # noqa: BLE001 - 探活失败按未知继续，不拦在线操作
        logger.info("[voice-desktop] 桌面在线探测失败,按未知继续: %s", exc)
        return None, ""
    if error:
        message = _normalize_text(error)
        if any(
            marker in message
            for marker in ("未连接", "TARGET_NOT_CONNECTED", "没有在线", "不在线")
        ):
            return False, ""
        return None, ""
    if isinstance(window, dict):
        return True, summarize_active_window(window)
    return None, ""


_WINDOW_TITLE_RE = re.compile(r"前台窗口：「([^」]+)」")
_WINDOW_APP_RE = re.compile(r"（应用：([^）]+)）")
_CONTROL_LABEL_RE = re.compile(r"「([^」]+)」")


def _screen_window_ref(summary: str) -> tuple[str, str]:
    title_match = _WINDOW_TITLE_RE.search(summary or "")
    app_match = _WINDOW_APP_RE.search(summary or "")
    return (
        _clip(title_match.group(1), 80) if title_match else "",
        _clip(app_match.group(1), 40) if app_match else "",
    )


def _screen_control_labels(summary: str) -> list[str]:
    if "可见控件" not in (summary or ""):
        return []
    controls_part = summary.split("可见控件", 1)[1]
    labels: list[str] = []
    seen: set[str] = set()
    for name in _CONTROL_LABEL_RE.findall(controls_part):
        clean = _clip(name, 24)
        if clean and clean not in seen:
            seen.add(clean)
            labels.append(clean)
    return labels


def _quote_screen_labels(items: list[str]) -> str:
    shown = "」「".join(items[:3])
    suffix = f"等{len(items)}项" if len(items) > 3 else ""
    return f"「{shown}」{suffix}"


def describe_screen_change(previous: str, current: str) -> str:
    """把相邻两次只读看屏摘要折成一句有界变化说明,不扩散摘要外内容。"""
    previous = str(previous or "").strip()
    current = str(current or "").strip()
    if not previous or not current or previous == current:
        return ""
    old_title, old_app = _screen_window_ref(previous)
    new_title, new_app = _screen_window_ref(current)
    if (old_title, old_app) != (new_title, new_app):
        if old_title and new_title:
            old_ref = f"「{old_title}」" + (f"（{old_app}）" if old_app else "")
            new_ref = f"「{new_title}」" + (f"（{new_app}）" if new_app else "")
            return _clip(f"前台窗口从{old_ref}切到{new_ref}", MAX_SCREEN_CHANGE_CHARS)
        return "前台窗口发生了变化"
    old_labels = _screen_control_labels(previous)
    new_labels = _screen_control_labels(current)
    if old_labels != new_labels:
        added = [name for name in new_labels if name not in old_labels]
        removed = [name for name in old_labels if name not in new_labels]
        parts: list[str] = []
        if added:
            parts.append(f"新增控件{_quote_screen_labels(added)}")
        if removed:
            parts.append(f"少了控件{_quote_screen_labels(removed)}")
        if parts:
            return _clip("同一窗口里" + "，".join(parts), MAX_SCREEN_CHANGE_CHARS)
    return "屏幕里的内容有更新"


class ScreenContextCache:
    """同一场实时语音会话内复用最近一次前台窗口摘要(短 TTL,动作后清空)。

    持续看屏时顺带记录上一次摘要到这一次摘要的变化(窗口切换/控件增删),
    12 秒内可通过 `get_with_change()` 带给下一轮语音对话;`get()` 仍是纯摘要。
    """

    def __init__(
        self,
        ttl_s: float = SCREEN_CONTEXT_TTL_S,
        clock: Callable[[], float] | None = None,
        change_ttl_s: float = SCREEN_CHANGE_TTL_S,
    ) -> None:
        self._ttl_s = max(0.0, float(ttl_s))
        self._change_ttl_s = max(0.0, float(change_ttl_s))
        self._clock = clock or time.monotonic
        self._context = ""
        self._observed_at = 0.0
        self._change_note = ""
        self._change_at = 0.0

    def get(self) -> str:
        if not self._context:
            return ""
        if self._clock() - self._observed_at > self._ttl_s:
            return ""
        return self._context

    def get_change(self) -> str:
        if not self._change_note:
            return ""
        if self._clock() - self._change_at > self._change_ttl_s:
            return ""
        return self._change_note

    def get_with_change(self) -> str:
        context = self.get()
        if not context:
            return ""
        note = self.get_change()
        if not note:
            return context
        return f"{context}\n最近变化：{note}"

    def set(self, context: str) -> None:
        clean = str(context or "").strip()
        if not clean:
            self.clear()
            return
        now = self._clock()
        previous = self._context
        bounded = clean[:MAX_SCREEN_CONTEXT_CHARS]
        self._context = bounded
        self._observed_at = now
        if previous and previous != bounded:
            note = describe_screen_change(previous, bounded)
            if note:
                self._change_note = note[:MAX_SCREEN_CHANGE_CHARS]
                self._change_at = now

    def clear(self) -> None:
        self._context = ""
        self._observed_at = 0.0
        self._change_note = ""
        self._change_at = 0.0


class ScreenWatcher:
    """语音会话内按用户口令开启的持续看屏:固定节拍轮询前台窗口只读摘要。

    只复用 `read_screen_context`(既有隐私屏蔽/UIA 读取/超时兜底)与 `ScreenContextCache`,
    不截屏、不录像、不读取键鼠;连接关闭、显式“别看了”或“停”时立刻停表并清缓存。
    可选 `on_state(enabled, focus_window)` 在开始/前台窗口变化/停止时通知 HUD 等外显层,
    回调失败只记日志,不打断看屏或语音会话。
    """

    def __init__(
        self,
        cache: ScreenContextCache,
        *,
        user_id: str,
        interval_s: float = SCREEN_WATCH_INTERVAL_S,
        reader: Callable[[str], Any] | None = None,
        on_state: Callable[[bool, str], Any] | None = None,
    ) -> None:
        self._cache = cache
        self._user_id = user_id
        self._interval_s = max(0.05, float(interval_s))
        self._reader = reader or read_screen_context
        self._on_state = on_state
        self._enabled = False
        self._task: asyncio.Task[None] | None = None
        self._wake = asyncio.Event()
        self._focus_window = ""
        self._announced = False

    @property
    def enabled(self) -> bool:
        return self._enabled

    @property
    def focus_window(self) -> str:
        return self._focus_window if self._enabled else ""

    async def _notify_state(self, enabled: bool, focus_window: str) -> None:
        if self._on_state is None:
            return
        try:
            result = self._on_state(enabled, focus_window)
            if inspect.isawaitable(result):
                await result
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - HUD 通知失败不能影响看屏/语音主链路
            logger.info("[voice-desktop] 持续看屏状态通知失败: %s", exc)

    async def poll_once(self) -> str:
        """读取一次并写入/清空缓存;读取异常按空摘要处理,不打断语音会话。"""
        if not self._enabled:
            return ""
        try:
            context = await self._reader(self._user_id)
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - 持续看屏失败不能炸语音回合
            logger.info("[voice-desktop] 持续看屏读取失败,清空旧摘要: %s", exc)
            context = ""
        if not self._enabled:
            return ""
        clean = str(context or "").strip()
        if clean:
            focus_window = _screen_window_ref(clean)[0]
            changed = (not self._announced) or focus_window != self._focus_window
            self._focus_window = focus_window
            self._announced = True
            if changed:
                await self._notify_state(True, focus_window)
            self._cache.set(clean)
        else:
            self._cache.clear()
            if self._focus_window:
                self._focus_window = ""
                await self._notify_state(True, "")
        return clean

    async def start(self) -> str:
        """开启并同步完成首次读取,返回首次摘要(空串=当前读不到)。"""
        if self._enabled:
            return self._cache.get()
        self._enabled = True
        try:
            first = await self.poll_once()
        except asyncio.CancelledError:
            self._enabled = False
            self._cache.clear()
            raise
        self._task = asyncio.create_task(self._loop())
        return first

    def enable_standalone(self) -> None:
        """独立看屏侧车模式:不启动前台窗口轮询任务,只置收帧开关。

        独立侧车(主程序退出后仍在用户态运行的看屏进程)没有主进程桌面桥可读前台窗口,
        由 watch_start 的 standalone 标记进入本模式;隐私屏蔽仍由侧车采集侧实时判断。
        """
        if self._enabled:
            return
        self._enabled = True

    def wake(self) -> None:
        """桌面动作后缓存被清空时通知轮询任务立刻重读,不等下一拍。"""
        if self._enabled and self._task is not None and not self._task.done():
            self._wake.set()

    async def _loop(self) -> None:
        try:
            while self._enabled:
                try:
                    await asyncio.wait_for(self._wake.wait(), timeout=self._interval_s)
                    self._wake.clear()
                except TimeoutError:
                    pass
                if not self._enabled:
                    break
                try:
                    await self.poll_once()
                except asyncio.CancelledError:
                    raise
                except Exception as exc:  # noqa: BLE001 - 单拍异常后继续下一拍
                    logger.info("[voice-desktop] 持续看屏单拍异常: %s", exc)
                    self._cache.clear()
                    # 异常拍后本地缓存已空,外显焦点与连续看屏摘要也必须同步清掉,别留旧画面。
                    if self._focus_window:
                        self._focus_window = ""
                        await self._notify_state(True, "")
        except asyncio.CancelledError:
            raise

    async def stop(self) -> None:
        """停表、取消后台任务并清空摘要缓存,可重复调用。"""
        was_announced = self._announced
        self._enabled = False
        self._wake.clear()
        self._cache.clear()
        self._focus_window = ""
        self._announced = False
        task = self._task
        self._task = None
        if task is not None and not task.done():
            task.cancel()
        if task is not None:
            try:
                await task
            except (asyncio.CancelledError, Exception):
                pass
        if was_announced:
            await self._notify_state(False, "")


def _screen_image_data_url(image: Any, taken: dict[str, dict[str, Any]]) -> str:
    """从单张图片元数据/已取出的暂存图里取 data URL;无图或格式不符返回空串。"""
    if not isinstance(image, dict):
        return ""
    direct = image.get("data_url")
    if isinstance(direct, str) and direct.startswith("data:"):
        return direct
    content_id = image.get("content_id")
    item = taken.get(content_id) if isinstance(content_id, str) else None
    if isinstance(item, dict):
        stashed = item.get("data_url")
        if isinstance(stashed, str) and stashed.startswith("data:"):
            return stashed
    return ""


async def _screen_ocr_observation(screen_image_data: str) -> str:
    """截图文字识别兜底：视觉模型不可用时,用本地 RapidOCR 把屏幕可见文字交给对话模型理解。"""
    if not isinstance(screen_image_data, str) or not screen_image_data.startswith("data:"):
        return ""
    header, sep, payload = screen_image_data.partition(",")
    if not sep or ";base64" not in header or not payload:
        return ""
    try:
        import base64 as _b64
        import io as _io

        raw = _b64.b64decode(payload, validate=True)
        from PIL import Image as _Image

        with _Image.open(_io.BytesIO(raw)) as probe:
            if probe.width < 200 or probe.height < 120:
                return ""
    except Exception:  # noqa: BLE001 - 测试占位图/损坏图直接走原视觉链路
        return ""
    try:
        from .sag2_lexical import ocr_text

        text, engine, _reason = await asyncio.to_thread(ocr_text._ocr_bytes, raw)
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # noqa: BLE001 - OCR 失败不拖垮语音回合
        logger.info("[voice-desktop] 本地 OCR 读屏失败: %s", exc)
        return ""
    if not text or not str(text).strip():
        return ""
    lines = [line.strip() for line in str(text).splitlines() if line.strip()]
    logger.info("[voice-desktop] 本地 OCR 读屏成功 engine=%s lines=%d", engine, len(lines))
    return "；".join(lines)


_WINDOW_CHROME_CONTROL_LABELS = frozenset(
    {
        "最小化",
        "最大化",
        "还原",
        "关闭",
        "最小化窗口",
        "最大化窗口",
        "还原窗口",
        "关闭窗口",
        "系统菜单",
    }
)
_OCR_LABEL_STRIP_RE = re.compile(r"[\s\"'“”‘’「」『』《》()（）【】\[\]:：,，.。!！?？·•…\-_/\\|]+")
_OCR_ACCESS_KEY_RE = re.compile(r"[\(（]\s*&?\s*[A-Za-z0-9]\s*[\)）]")
_DRAG_DESTINATION_SUFFIX_RE = re.compile(
    r"(?:的)?(?:上面|上边|上方|里面|里|中|内|上|那里|那边|这里|这边|附近|左边|右边|左侧|右侧|旁边)$"
)


def _strip_drag_destination_suffix(value: str) -> str:
    return _DRAG_DESTINATION_SUFFIX_RE.sub("", str(value or "").strip()).strip()


def _uia_observation_needs_ocr(observation: str) -> bool:
    """当前前台窗口的 UIA 控件读不到/只剩窗口标题栏按钮时，允许用截图 OCR 反查坐标。"""
    text = _normalize_text(observation or "")
    if not text:
        return False
    if "未读到可点名控件" in text or "暂时读不到" in text:
        return True
    controls = _visible_controls_from_observation(text)
    return bool(controls) and all(
        label in _WINDOW_CHROME_CONTROL_LABELS for _, _, label in controls
    )


def _normalize_ocr_label(value: str) -> str:
    text = _OCR_ACCESS_KEY_RE.sub("", str(value or ""))
    return _OCR_LABEL_STRIP_RE.sub("", text).replace("&", "").casefold()


def _match_ocr_control_target(
    target: str,
    lines: list[tuple[float, float, float, float, str]],
) -> tuple[float, float, float, float, str] | None:
    """在 OCR 行里找控件文字;先精确唯一命中,再对 3 字以上目标做唯一包含匹配。"""
    candidates = [
        candidate
        for candidate in (
            _normalize_ocr_label(item)
            for item in _control_target_candidates(target)
        )
        if candidate
    ]
    if not candidates or not lines:
        return None
    for candidate in candidates:
        exact = [
            line for line in lines if _normalize_ocr_label(line[4]) == candidate
        ]
        if len(exact) == 1:
            return exact[0]
        if len(exact) > 1:
            return None
    fuzzy: list[tuple[float, float, float, float, str]] = []
    for line in lines:
        norm = _normalize_ocr_label(line[4])
        if len(norm) < 3 or len(norm) > 40:
            continue
        if any(len(candidate) >= 3 and candidate in norm for candidate in candidates):
            fuzzy.append(line)
    if len(fuzzy) == 1:
        return fuzzy[0]
    return None


def _screen_data_url_bytes(data_url: str) -> bytes | None:
    if not isinstance(data_url, str) or not data_url.startswith("data:image/"):
        return None
    header, sep, payload = data_url.partition(",")
    if not sep or not header.casefold().endswith(";base64") or not payload:
        return None
    try:
        raw = base64.b64decode(payload, validate=True)
    except Exception:  # noqa: BLE001 - 假图/截断数据按无图处理
        return None
    return raw or None


def _ocr_physical_click_point(
    line: tuple[float, float, float, float, str],
    image_width: int,
    image_height: int,
    meta: dict[str, Any],
) -> tuple[int, int] | None:
    """把截图内 OCR 框中心映射回桌面端要求的虚拟桌面物理像素坐标。"""
    if image_width <= 0 or image_height <= 0:
        return None
    display = meta.get("display") if isinstance(meta.get("display"), dict) else {}
    origin = meta.get("origin") if isinstance(meta.get("origin"), dict) else {}
    origin_x = origin.get("x")
    origin_y = origin.get("y")
    if not isinstance(origin_x, (int, float)) or isinstance(origin_x, bool):
        fallback_x = display.get("x")
        origin_x = (
            fallback_x
            if isinstance(fallback_x, (int, float)) and not isinstance(fallback_x, bool)
            else 0
        )
    if not isinstance(origin_y, (int, float)) or isinstance(origin_y, bool):
        fallback_y = display.get("y")
        origin_y = (
            fallback_y
            if isinstance(fallback_y, (int, float)) and not isinstance(fallback_y, bool)
            else 0
        )
    display_w = display.get("width")
    display_h = display.get("height")
    if (
        isinstance(display_w, (int, float))
        and not isinstance(display_w, bool)
        and display_w > 0
    ):
        scale_x = float(display_w) / float(image_width)
    else:
        scale_x = 1.0
    if (
        isinstance(display_h, (int, float))
        and not isinstance(display_h, bool)
        and display_h > 0
    ):
        scale_y = float(display_h) / float(image_height)
    else:
        scale_y = 1.0
    x0, y0, x1, y1, _text = line
    cx = (x0 + x1) / 2.0
    cy = (y0 + y1) / 2.0
    px = int(round(float(origin_x) + cx * scale_x))
    py = int(round(float(origin_y) + cy * scale_y))
    # 多屏虚拟桌面允许副屏放在主屏左侧/上方，物理坐标可以是负数；按显示器边界校验。
    if isinstance(display_w, (int, float)) and display_w > 0:
        if px < int(float(origin_x)) or px >= int(float(origin_x) + float(display_w)):
            return None
    if isinstance(display_h, (int, float)) and display_h > 0:
        if py < int(float(origin_y)) or py >= int(float(origin_y) + float(display_h)):
            return None
    return px, py


async def _locate_control_targets_with_ocr(
    target_groups: list[list[str]], user_id: str
) -> list[tuple[int, int, str] | None] | None:
    """UIA 读不到控件时，截一次当前屏用本地 RapidOCR 反查一个或多个目标文字中心物理坐标。"""
    if not target_groups or not str(user_id or "").strip():
        return None
    cleaned_groups = [
        [str(target or "").strip() for target in group if str(target or "").strip()]
        for group in target_groups
    ]
    if any(not group for group in cleaned_groups):
        return None
    from . import mcp_server
    from .agent_security_prefs import security_principal_scope
    from .tool_image_delivery import take_images_with_report

    observe = getattr(mcp_server, "_tool_desktop_observe", None)
    if not callable(observe):
        return None
    try:
        with security_principal_scope(user_id):
            result = await asyncio.wait_for(
                observe(
                    {
                        "includeWindow": False,
                        "maxWidth": 1920,
                        "timeout": 4000,
                    }
                ),
                timeout=SCREEN_VIEW_OBSERVE_TIMEOUT_S,
            )
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # noqa: BLE001 - OCR 反查是兜底，失败回落原链路
        logger.info("[voice-desktop] OCR 控件反查截屏失败: %s", exc)
        return None
    if not isinstance(result, dict) or not result.get("ok"):
        return None
    image = result.get("image")
    content_id = image.get("content_id") if isinstance(image, dict) else None
    if not isinstance(content_id, str) or not content_id:
        return None
    taken: dict[str, dict[str, Any]] = {}
    try:
        items, _missing = take_images_with_report([content_id])
    except Exception:  # noqa: BLE001
        items = []
    if items:
        taken[content_id] = items[0]
    raw = _screen_data_url_bytes(_screen_image_data_url(image, taken))
    if raw is None:
        return None
    try:
        from .sag2_lexical import ocr_text

        boxes, image_w, image_h, _reason = await asyncio.to_thread(
            ocr_text.ocr_line_boxes, raw
        )
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # noqa: BLE001
        logger.info("[voice-desktop] 本地 OCR 坐标反查失败: %s", exc)
        return None
    if not boxes or image_w <= 0 or image_h <= 0:
        return None
    lines = [
        (float(x0), float(y0), float(x1), float(y1), str(text))
        for x0, y0, x1, y1, text in boxes
        if x1 > x0 and y1 > y0 and str(text).strip()
    ]
    holder = result.get("result")
    meta = (
        holder.get("data", holder)
        if isinstance(holder, dict)
        else result.get("data")
        if isinstance(result.get("data"), dict)
        else {}
    )
    meta = meta if isinstance(meta, dict) else {}
    located: list[tuple[int, int, str] | None] = []
    for group in cleaned_groups:
        matched = None
        for target in group:
            matched = _match_ocr_control_target(target, lines)
            if matched is not None:
                break
        if matched is None:
            located.append(None)
            continue
        point = _ocr_physical_click_point(matched, image_w, image_h, meta)
        if point is None:
            located.append(None)
            continue
        located.append((point[0], point[1], matched[4]))
    return located


async def _locate_click_target_with_ocr(
    request: dict[str, Any], user_id: str
) -> tuple[int, int, str] | None:
    target = str(request.get("target") or "").strip()
    located = await _locate_control_targets_with_ocr([[target]], user_id)
    if not located:
        return None
    return located[0]


async def _ocr_control_action_goal(
    request: dict[str, Any], *, user_id: str
) -> tuple[dict[str, Any], str] | None:
    """UIA 控件不可见时的兜底：点击/悬停/拖拽都复用既有 desktop_act 鼠标动作与 OCR 坐标。"""
    kind = request.get("kind")
    if kind == "click_label":
        target = str(request.get("target") or "").strip()
        if not _is_groundable_click_target(target) and not any(
            len(candidate) >= 2 and candidate in _COMMON_BUTTON_LABELS
            for candidate in _control_target_candidates(target)
        ):
            return None
        located = await _locate_click_target_with_ocr(request, user_id)
        if located is None:
            return None
        x, y, matched_text = located
        button = str(request.get("button") or "left")
        count = int(request.get("count") or 1)
        payload: dict[str, Any] = {"action": "mouse_click", "x": x, "y": y}
        if button != "left":
            payload["button"] = button
        if count != 1:
            payload["count"] = count
        return (
            payload,
            f"好了，{_control_click_speech(button, count)}「{matched_text}」。",
        )
    if kind == "hover_label":
        target = str(request.get("target") or "").strip()
        if not _is_groundable_hover_target(target):
            return None
        located = await _locate_control_targets_with_ocr([[target]], user_id)
        if not located or located[0] is None:
            return None
        x, y, matched_text = located[0]
        return (
            {"action": "mouse_move", "x": x, "y": y, "absolute": True},
            f"好了，把鼠标停在「{matched_text}」上了。",
        )
    if kind == "drag_label":
        source_raw = str(request.get("from") or "").strip()
        destination_raw = str(request.get("to") or "").strip()
        destination_candidates = [destination_raw]
        stripped_to = _strip_drag_destination_suffix(destination_raw)
        if stripped_to and stripped_to != destination_raw:
            destination_candidates.append(stripped_to)
        located = await _locate_control_targets_with_ocr(
            [[source_raw], destination_candidates], user_id
        )
        if not located or located[0] is None or located[1] is None:
            return None
        source = located[0]
        destination = located[1]
        if (
            source[2] == destination[2]
            or (source[0] == destination[0] and source[1] == destination[1])
            or len(source[2]) > 24
            or len(destination[2]) > 24
        ):
            return None
        drag_payload: dict[str, Any] = {
            "action": "mouse_drag",
            "x": source[0],
            "y": source[1],
            "toX": destination[0],
            "toY": destination[1],
        }
        if str(request.get("button") or "left") != "left":
            drag_payload["button"] = str(request["button"])
        return (
            drag_payload,
            f"好了，把「{source[2]}」拖到「{destination[2]}」上了。",
        )
    return None


async def _capture_screen_visual(
    text: str,
    user_id: str,
    *,
    task_template: str,
    instruction_field: str,
    allow_multi_display: bool = False,
) -> str:
    """截屏并让既有视觉模型按给定任务读图;问句泛指多块屏时先拼图再一次读图。"""
    clean = _normalize_text(text)
    if not clean or not str(user_id or "").strip():
        return ""
    from . import mcp_server
    from .agent_security_prefs import security_principal_scope
    from .tool_image_delivery import take_images_with_report

    observe = getattr(mcp_server, "_tool_desktop_observe", None)
    vision_tool = getattr(mcp_server, "_tool_vision_analyze", None)
    if not callable(observe) or not callable(vision_tool):
        return ""
    display_index = _requested_display_index(clean)
    all_displays = (
        allow_multi_display
        and display_index is None
        and _wants_all_displays(clean)
    )
    try:
        observe_args: dict[str, Any] = {
            "includeWindow": False,
            "maxWidth": 1280,
            "timeout": 4000,
        }
        if display_index is not None:
            observe_args["displayIndices"] = [display_index]
        elif all_displays:
            observe_args["allDisplays"] = True
        with security_principal_scope(user_id):
            result = await asyncio.wait_for(
                observe(observe_args),
                timeout=SCREEN_VIEW_OBSERVE_TIMEOUT_S,
            )
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # noqa: BLE001 - 看屏是增强项,失败不影响普通语音回复
        logger.info("[voice-desktop] 单屏视觉看屏调用失败: %s", exc)
        return ""
    if not isinstance(result, dict) or not result.get("ok"):
        return ""
    instruction = _clip(clean, SCREEN_VISUAL_QUESTION_MAX_CHARS)
    task = task_template.format(**{instruction_field: instruction})
    taken: dict[str, dict[str, Any]] = {}
    screen_image_data = ""
    if all_displays and isinstance(result.get("screens"), list):
        labelled: list[tuple[str, str]] = []
        for order, entry in enumerate(result["screens"], start=1):
            if not isinstance(entry, dict) or not entry.get("ok"):
                continue
            entry_image = entry.get("image")
            entry_cid = (
                entry_image.get("content_id") if isinstance(entry_image, dict) else None
            )
            if isinstance(entry_cid, str) and entry_cid and entry_cid not in taken:
                items, _missing = take_images_with_report([entry_cid])
                if items:
                    taken[entry_cid] = items[0]
            entry_url = _screen_image_data_url(entry_image, taken)
            if entry_url:
                labelled.append((str(_screen_view_number(entry, order)), entry_url))
        if len(labelled) == 1:
            # 只有一块屏可用（单显示器开“所有屏幕”，或多屏里只有一块截成功）
            # 时直接用这张图走单屏理解，不再拼图也不落空。
            screen_image_data = labelled[0][1]
        elif len(labelled) >= 2:
            mosaic = build_screen_mosaic(labelled)
            if mosaic:
                screen_image_data = mosaic
                task = _SCREEN_MULTI_VISUAL_QUESTION_VISION_TASK.format(
                    question=instruction
                )
    if not screen_image_data:
        image = result.get("image")
        content_id = image.get("content_id") if isinstance(image, dict) else None
        if isinstance(content_id, str) and content_id and content_id not in taken:
            items, _missing = take_images_with_report([content_id])
            if items:
                taken[content_id] = items[0]
        screen_image_data = _screen_image_data_url(image, taken)
    if not screen_image_data:
        return ""
    ocr_summary = await _screen_ocr_observation(screen_image_data)
    if ocr_summary:
        summary = _clip(ocr_summary, SCREEN_VISUAL_SUMMARY_MAX_CHARS)
        return summary.rstrip("。！？!?；;，, ")
    try:
        with security_principal_scope(user_id):
            vision = await asyncio.wait_for(
                vision_tool({"image_url": screen_image_data, "task": task}),
                timeout=SCREEN_VIEW_VISION_TIMEOUT_S,
            )
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # noqa: BLE001 - 看图失败不拖垮整轮语音回复
        logger.info("[voice-desktop] 单屏视觉看图调用失败: %s", exc)
        return ""
    if not isinstance(vision, dict) or not vision.get("ok"):
        return ""
    summary = _clip(vision.get("analysis"), SCREEN_VISUAL_SUMMARY_MAX_CHARS)
    return summary.rstrip("。！？!?；;，, ")


async def read_screen_visual_context(text: str, user_id: str) -> str:
    """截当前单屏并让既有视觉模型按用户问题读图;失败/离线安静返回空串。

    复用 `desktop_observe` 单屏截图与 `vision_analyze` 既有视觉链路,不新建采集器;
    只用于问屏幕画面内容的回合,普通桌面操作仍只读前台窗口摘要,不多付截图延迟。
    """
    return await _capture_screen_visual(
        text,
        user_id,
        task_template=_SCREEN_VISUAL_QUESTION_VISION_TASK,
        instruction_field="question",
        allow_multi_display=True,
    )


async def read_screen_action_visual_context(text: str, user_id: str) -> str:
    """桌面操作明确指向屏幕可见内容时，补充一份面向操作的截图视觉观察。"""
    return await _capture_screen_visual(
        text,
        user_id,
        task_template=_SCREEN_ACTION_OBSERVATION_VISION_TASK,
        instruction_field="instruction",
    )


async def resolve_screen_context(
    text: str,
    user_id: str,
    cache: ScreenContextCache | None = None,
    *,
    force: bool = False,
) -> str:
    """按需读屏并复用短缓存;问屏幕画面或操作指向可见内容时追加视觉摘要。"""
    if not needs_screen_context(text):
        return ""
    visual_question = _needs_visual_screen_context(text)
    visual_action = _needs_visual_action_observation(text)
    needs_visual = visual_question or visual_action
    if cache is not None and not force and not needs_visual:
        cached = cache.get()
        if cached:
            return cached

    async def _safe_window_context() -> str:
        try:
            value = await read_screen_context(user_id)
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - 窗口摘要失败不拖垮视觉链路
            logger.info("[voice-desktop] 读取前台窗口异常,按无窗口摘要继续: %s", exc)
            return ""
        return value if isinstance(value, str) else ""

    async def _safe_visual_context() -> str:
        try:
            value = (
                await read_screen_action_visual_context(text, user_id)
                if visual_action
                else await read_screen_visual_context(text, user_id)
            )
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - 看图失败不拖垮整轮语音回复
            logger.info("[voice-desktop] 屏幕视觉理解异常,按无画面继续: %s", exc)
            return ""
        return value if isinstance(value, str) else ""

    visual = ""
    if needs_visual:
        named_target = (
            _groundable_click_target_of(text) if visual_action and not visual_question else ""
        )
        if named_target:
            # 具名按钮先读结构化控件:控件列表里已有就直接用,省掉一次截图+视觉模型。
            window_context = await _safe_window_context()
            if (
                _control_action_goal(text, window_context) is not None
                or _target_in_visible_controls(named_target, window_context)
            ):
                context = window_context
            else:
                visual = await _safe_visual_context()
                context = window_context
        else:
            probe = _control_action_request(text) if visual_action and not visual_question else None
            visible_control_probe = (
                isinstance(probe, dict)
                and probe.get("kind") in ("drag_label", "click_index", "hover_index")
            )
            if visible_control_probe:
                # 序号/标签拖拽只要窗口摘要能确定控件就不用再截屏;摘要对不上才补视觉。
                window_context = await _safe_window_context()
                if _control_action_goal(text, window_context) is not None:
                    context = window_context
                else:
                    visual = await _safe_visual_context()
                    context = window_context
            else:
                # 窗口摘要与截图视觉理解互不依赖：并行发起，避免串行多等一次窗口读取。
                context, visual = await asyncio.gather(
                    _safe_window_context(), _safe_visual_context()
                )
    else:
        context = await _safe_window_context()
    if needs_visual:
        if visual:
            visual_line = f"{SCREEN_VISUAL_CONTEXT_PREFIX}{visual}"
            context = f"{context}\n{visual_line}" if context else visual_line
        elif visual_question:
            unavailable = SCREEN_VISUAL_UNAVAILABLE_CONTEXT
            context = f"{context}\n{unavailable}" if context else unavailable
            if cache is not None:
                cache.clear()
            return context
    if cache is not None:
        cache.set(context)
    return context


def desktop_control_command(text: str) -> str | None:
    """只认短句式急停/恢复口令,不抢“点停止”按钮或“继续写文章”等普通句子。"""
    clean = _normalize_text(text).strip("。！!，,；;~～ ")
    if not clean or len(clean) > 24:
        return None
    stripped = _strip_polite_prefixes(clean).strip("。！!，,；;~～ ").rstrip("吧呀啊嘛")
    folded = stripped.casefold()
    if folded in _STOP_CONTROL_PHRASES:
        return "stop"
    if folded in _RESUME_CONTROL_PHRASES:
        return "resume"
    return None


def desktop_watch_command(text: str) -> str | None:
    """只认明确的持续看屏/停止看屏短句,不抢“帮我看看屏幕”等一次性问屏。"""
    clean = _normalize_text(text).strip("。！!，,；;~～ ")
    if not clean or len(clean) > 24:
        return None
    stripped = _strip_polite_prefixes(clean).strip("。！!，,；;~～ ")
    folded = stripped.casefold()
    if folded in _WATCH_START_PHRASES:
        return "start"
    if folded in _WATCH_STOP_PHRASES:
        return "stop"
    return None


_DISPLAY_NUMBER_WORDS = {
    **{str(value): value for value in range(1, 17)},
    "一": 1,
    "二": 2,
    "两": 2,
    "三": 3,
    "四": 4,
    "五": 5,
    "六": 6,
    "七": 7,
    "八": 8,
    "九": 9,
    "十": 10,
    "十一": 11,
    "十二": 12,
    "十三": 13,
    "十四": 14,
    "十五": 15,
    "十六": 16,
}
_DISPLAY_ORDINAL_TOKEN = r"(?:十[一二三四五六]?|[一二两三四五六七八九]|1[0-6]|[1-9])"
_DISPLAY_SIGN_DIGITS = r"(?:1[0-6]|[1-9])"
_DISPLAY_ORDINAL_RE = re.compile(
    rf"第\s*({_DISPLAY_ORDINAL_TOKEN})\s*(?:块|个|台|号)?\s*(?:屏|屏幕|显示器)"
)
_DISPLAY_NUMBER_SIGN_RE = re.compile(
    rf"(?<![第\d])({_DISPLAY_SIGN_DIGITS})\s*号\s*(?:屏|屏幕|显示器)"
)
_DISPLAY_PRIMARY_RE = re.compile(r"主屏(?:幕|显示器)?")


def _requested_display_index(text: str) -> int | None:
    """识别“第二块屏/第2个显示器/2号屏/主屏”等明确单屏指代;0 基序号,多屏混指或没指明返回 None。"""
    clean = _normalize_text(text)
    if not clean:
        return None
    found: set[int] = set()
    for match in _DISPLAY_ORDINAL_RE.finditer(clean):
        value = _DISPLAY_NUMBER_WORDS.get(match.group(1))
        if value is not None:
            found.add(value - 1)
    for match in _DISPLAY_NUMBER_SIGN_RE.finditer(clean):
        value = _DISPLAY_NUMBER_WORDS.get(match.group(1))
        if value is not None:
            found.add(value - 1)
    for _match in _DISPLAY_PRIMARY_RE.finditer(clean):
        found.add(0)
    return next(iter(found)) if len(found) == 1 else None


_ALL_DISPLAY_SCOPE_RE = re.compile(
    r"(?:所有|全部|每个|每块|各个|各块|多块|多屏|几块|双屏|分屏|"
    r"(?:十[一二三四五六]?|1[0-6]|[2-9]|[二两三四五六七八九])(?:块|个|台|屏))"
)


def _wants_all_displays(text: str) -> bool:
    """问句明确泛指多块屏幕(所有/两块/两个显示器等),且不是单指第几块屏。"""
    clean = _normalize_text(text)
    if not clean:
        return False
    if _requested_display_index(clean) is not None:
        return False
    if not any(noun in clean for noun in ("屏幕", "显示器", "屏")):
        return False
    return bool(_ALL_DISPLAY_SCOPE_RE.search(clean))


def desktop_screen_view_command(text: str) -> str | None:
    """只认“看看所有屏幕/同时看两块屏”这类明确多屏查看口令,单屏问句仍走原流程。"""
    clean = _normalize_text(text)
    if not clean or len(clean) > MAX_GOAL_CHARS:
        return None
    compact = clean.replace(" ", "").rstrip("。！!，,；;~～?？")
    stripped = _strip_polite_prefixes(compact).rstrip("。！!，,；;~～?？")
    if not stripped:
        return None
    if _requested_display_index(stripped) is not None:
        return None
    if any(verb in stripped for verb in _DESKTOP_VERBS):
        return None
    if any(hint in stripped for hint in _MULTI_SCREEN_RECALL_HINTS) and not any(
        hint in stripped for hint in _MULTI_SCREEN_REFRESH_HINTS
    ):
        return None
    if not any(noun in stripped for noun in _MULTI_SCREEN_NOUNS):
        return None
    if not _MULTI_SCREEN_SCOPE_RE.search(stripped):
        return None
    if not (
        any(hint in stripped for hint in _MULTI_SCREEN_VIEW_HINTS)
        or _MULTI_SCREEN_IMPERATIVE_RE.search(stripped)
    ):
        return None
    return "all"


def _screen_view_number(entry: dict[str, Any], order: int) -> int:
    raw = entry.get("displayIndex")
    if isinstance(raw, int) and not isinstance(raw, bool) and raw >= 0:
        return raw + 1
    return order


def _decode_screen_data_url(data_url: str) -> Any | None:
    """把 data:image/...;base64 解成 PIL 图片;格式不对/数据坏了返回 None 走逐屏回落。"""
    if not isinstance(data_url, str) or not data_url.startswith("data:image/"):
        return None
    head, sep, payload = data_url.partition(";base64,")
    if not sep or not payload:
        return None
    try:
        raw = base64.b64decode(payload, validate=True)
    except Exception:  # noqa: BLE001 - 假图/截断数据一律回落
        return None
    if not raw or len(raw) > _SCREEN_MOSAIC_MAX_INPUT_BYTES:
        return None
    try:
        from PIL import Image

        image = Image.open(io.BytesIO(raw))
        image.load()
        return image.convert("RGB")
    except Exception:  # noqa: BLE001 - 非图片字节一律回落
        return None


_SCREEN_H264_PREFIX = "data:video/h264;base64,"


def _encode_screen_image_data_url(image: Any) -> str:
    """把解码后的最新屏幕图像编码成视觉模型可读的 JPEG data URL(按需编码,不逐帧烧 CPU)。"""
    try:
        from PIL import Image

        if hasattr(image, "to_image"):
            # PyAV VideoFrame 只在真正要看图这一刻才转图像,逐帧解码不分配 PIL 对象。
            image = image.to_image()
        if not isinstance(image, Image.Image):
            image = Image.fromarray(image)
        image = image.convert("RGB")
        buf = io.BytesIO()
        image.save(buf, format="JPEG", quality=60)
        return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    except Exception:  # noqa: BLE001 - 单帧编码失败返回空,由调用方跳过这一拍
        return ""


def _annexb_h264_has_sps(raw: bytes) -> bool:
    """Annex-B 码流里出现 type 7 SPS 说明这是可独立初始化解码器的关键帧包。"""
    if not raw:
        return False
    offset = 0
    size = len(raw)
    while offset + 3 < size:
        if raw[offset] == 0 and raw[offset + 1] == 0:
            if raw[offset + 2] == 1:
                if offset + 3 < size and (raw[offset + 3] & 0x1F) == 7:
                    return True
                offset += 3
                continue
            if (
                offset + 3 < size
                and raw[offset + 2] == 0
                and raw[offset + 3] == 1
            ):
                if offset + 4 < size and (raw[offset + 4] & 0x1F) == 7:
                    return True
                offset += 4
                continue
        offset += 1
    return False


class _H264ScreenDecoder:
    """单块屏的 H.264 裸流解码器:每个桌面包就是一个 Annex-B 访问单元。

    关键帧包带 SPS/PPS+IDR,首次或失败后创建解码器;后续关键帧只冲刷参考帧缓冲继续复用
    同一个解码器(反复新建/销毁 FFmpeg 线程池会逐秒拖慢事件循环甚至崩溃)。普通帧按序喂给
    同一解码器,解码失败只丢弃当前包并清空上下文,等下一个关键帧自动重建恢复。
    """

    def __init__(self) -> None:
        self._ctx: Any | None = None

    def reset(self, *, reuse: bool = False) -> None:
        if reuse and self._ctx is not None:
            try:
                self._ctx.flush_buffers()
                return
            except Exception:  # noqa: BLE001 - 冲刷失败再重建
                pass
        self._ctx = None
        try:
            import av

            ctx = av.CodecContext.create("h264", "r")
            ctx.thread_count = 1
            self._ctx = ctx
        except Exception:  # noqa: BLE001 - PyAV 缺失时由调用方回落/等待
            self._ctx = None

    def close(self) -> None:
        self._ctx = None

    def decode(self, raw: bytes, keyframe: bool) -> Any | None:
        if not raw:
            return None
        if keyframe or self._ctx is None or _annexb_h264_has_sps(raw):
            self.reset(reuse=bool(self._ctx is not None))
        if self._ctx is None:
            return None
        try:
            import av

            frames = self._ctx.decode(av.Packet(raw))
            if not frames:
                return None
            # 返回 VideoFrame,等分析任务真正要看图时再转 PIL/JPEG,不在逐帧热路径里烧 CPU。
            return frames[-1]
        except Exception:  # noqa: BLE001 - 单包解码失败等下一关键帧
            self._ctx = None
            return None


def build_screen_mosaic(labelled_images: list[tuple[str, str]]) -> str | None:
    """把多块屏幕截图按编号从左到右、从上到下拼成一张图(返回 PNG data URL)。

    复用 Pillow 做纯 CPU 缩放与拼接,不依赖本机显示器布局;任意一张解不出来就返回
    None,由调用方回落到原有的逐屏分析,避免因为拼图失败把整轮看屏拖死。
    """
    if len(labelled_images) < 2:
        return None
    decoded: list[tuple[str, Any]] = []
    for label, data_url in labelled_images:
        image = _decode_screen_data_url(data_url)
        if image is None:
            return None
        decoded.append((str(label), image))
    try:
        from PIL import Image, ImageDraw

        # 2/3/4 块用 2 列；5～9 块用 3 列；10～16 块用 4 列，避免多屏时缩得太小。
        cols = 2 if len(decoded) <= 4 else 3 if len(decoded) <= 9 else 4
        rows = (len(decoded) + cols - 1) // cols
        cell_w = max(1, (_SCREEN_MOSAIC_MAX_WIDTH - _SCREEN_MOSAIC_GAP * (cols + 1)) // cols)
        cell_h = max(1, (_SCREEN_MOSAIC_MAX_HEIGHT - _SCREEN_MOSAIC_GAP * (rows + 1)) // rows)
        resized: list[tuple[str, Any]] = []
        for label, image in decoded:
            scale = min(cell_w / image.width, cell_h / image.height, 1.0)
            width = max(1, int(image.width * scale))
            height = max(1, int(image.height * scale))
            resized.append((label, image.resize((width, height), Image.Resampling.LANCZOS)))
        grid_w = cols * cell_w + _SCREEN_MOSAIC_GAP * (cols + 1)
        grid_h = rows * cell_h + _SCREEN_MOSAIC_GAP * (rows + 1)
        canvas = Image.new("RGB", (grid_w, grid_h), _SCREEN_MOSAIC_BG)
        draw = ImageDraw.Draw(canvas)
        font = load_harmony_pil_font(28, "bold")
        for index, (label, image) in enumerate(resized):
            row, col = divmod(index, cols)
            x = _SCREEN_MOSAIC_GAP + col * (cell_w + _SCREEN_MOSAIC_GAP)
            y = _SCREEN_MOSAIC_GAP + row * (cell_h + _SCREEN_MOSAIC_GAP)
            off_x = x + max(0, (cell_w - image.width) // 2)
            off_y = y + max(0, (cell_h - image.height) // 2)
            canvas.paste(image, (off_x, off_y))
            badge_x = off_x + 10
            badge_y = off_y + 8
            text_w = max(30, 14 * len(label) + 16)
            draw.rounded_rectangle(
                (badge_x, badge_y, badge_x + text_w, badge_y + 38),
                radius=8,
                fill=(0, 0, 0),
            )
            draw.text((badge_x + 8, badge_y + 2), label, fill=_SCREEN_MOSAIC_FG, font=font)
        buf = io.BytesIO()
        canvas.save(buf, format="PNG", optimize=True)
        encoded = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:image/png;base64,{encoded}"
    except Exception:  # noqa: BLE001 - 拼图失败一律回落逐屏
        return None


LIVE_SCREEN_MAX_DISPLAYS = 16
# 同一块屏最多允许两帧在途看图(有界并发多帧):新帧不再干等上一帧,慢看图时吞吐翻倍,但仍合并更新帧并保证摘要单调向新帧前进。
LIVE_SCREEN_MAX_ANALYSIS_PER_DISPLAY = 2


class LiveScreenFrameContext:
    """会话内连续看屏帧的接收槽:按显示器保留最新一帧,后台轮询做视觉摘要,下一轮语音当上下文。

    帧由桌面端变化帧门控后才上送,这里再限长/校验图片头,避免异常客户端灌爆内存;
    每块屏只保留最新一帧和最近一次摘要(最多前 16 块屏),不落盘、不进日志,连接结束即释放。
    """

    def __init__(self, user_id: str) -> None:
        self._user_id = user_id
        self._latest_images: dict[int, Any] = {}
        self._h264_decoders: dict[int, _H264ScreenDecoder] = {}
        self._summaries: dict[int, str] = {}
        self._summary_generations: dict[int, int] = {}
        self._generations: dict[int, int] = {}
        self._epoch = 0
        self._failures: dict[int, int] = {}
        self._retry_at: dict[int, float] = {}
        self._pending: set[int] = set()
        self._wake = asyncio.Event()
        self._last_display: int | None = None
        self._display_limit = LIVE_SCREEN_MAX_DISPLAYS
        self._task: asyncio.Task[Any] | None = None
        self._inflight: dict[int, set[asyncio.Task[Any]]] = {}
        self._closed = False
        self._foreground_blocked = False
        self._accepted = 0
        self._analyzed = 0
        self._summary_revision = 0

    @staticmethod
    def valid_image(value: Any) -> bool:
        if not isinstance(value, str):
            return False
        if len(value) > _SCREEN_FRAME_MAX_CHARS:
            return False
        return (
            value.startswith("data:image/png;base64,")
            or value.startswith("data:image/jpeg;base64,")
            or value.startswith(_SCREEN_H264_PREFIX)
        )

    @staticmethod
    def normalize_display_index(value: Any) -> int | None:
        if value is None:
            # 旧客户端单屏帧可能不带 displayIndex,按 0 号屏兼容。
            return 0
        if (
            isinstance(value, int)
            and not isinstance(value, bool)
            and 0 <= value < LIVE_SCREEN_MAX_DISPLAYS
        ):
            return value
        # 越界/非法索引不能回落成 0 号屏,否则第 17 块屏或坏帧会污染主屏摘要。
        return None

    @staticmethod
    def normalize_display_count(value: Any) -> int | None:
        if isinstance(value, int) and not isinstance(value, bool) and value > 0:
            return min(value, LIVE_SCREEN_MAX_DISPLAYS)
        return None

    def _apply_display_limit(self, limit: int) -> None:
        """按桌面壳回执的当前显示器总数裁掉已拔掉/已移出布局的旧屏摘要与待分析帧。"""
        if limit < self._display_limit:
            for stale in [index for index in self._h264_decoders if index >= limit]:
                decoder = self._h264_decoders.pop(stale, None)
                if decoder is not None:
                    decoder.close()
            trimmed_summary = False
            for bucket in (
                self._latest_images,
                self._summaries,
                self._summary_generations,
                self._generations,
                self._failures,
                self._retry_at,
            ):
                for stale in [index for index in bucket if index >= limit]:
                    bucket.pop(stale, None)
                    if bucket is self._summaries:
                        trimmed_summary = True
            if trimmed_summary:
                self._summary_revision += 1
            self._pending = {index for index in self._pending if index < limit}
            for stale in [index for index in self._inflight if index >= limit]:
                for task in self._inflight.pop(stale):
                    if not task.done():
                        task.cancel()
            self._wake.set()
        self._display_limit = limit

    async def submit(
        self,
        image: Any,
        display_index: Any = None,
        display_count: Any = None,
        keyframe: Any = None,
    ) -> bool:
        if self._closed or not self.valid_image(image):
            return False
        if self._foreground_blocked:
            # 隐私屏蔽/前台读不到窗口期间晚到的旧帧:静默丢弃,恢复可读前绝不重新生成摘要。
            return True
        limit = self.normalize_display_count(display_count)
        if limit is not None:
            self._apply_display_limit(limit)
        index = self.normalize_display_index(display_index)
        if index is None or index >= self._display_limit:
            # 非法/越界或旧布局的屏帧晚到:静默丢弃,别把已裁掉的旧屏摘要又写回来。
            return True
        latest: Any = str(image)
        if latest.startswith(_SCREEN_H264_PREFIX):
            _, sep, payload = latest.partition(";base64,")
            if not sep or not payload:
                return False
            try:
                raw = base64.b64decode(payload, validate=True)
            except Exception:  # noqa: BLE001 - 截断/非法 base64 按坏帧拒绝
                return False
            if not raw:
                return False
            decoder = self._h264_decoders.get(index)
            if decoder is None:
                decoder = _H264ScreenDecoder()
                self._h264_decoders[index] = decoder
            keyframe = keyframe is True
            frame_image = decoder.decode(raw, keyframe)
            if frame_image is None:
                # 缺参考帧/解析中/坏包:静默吞掉这一拍,下一个 IDR 关键帧会自动重启解码器。
                return True
            latest = frame_image
        self._latest_images[index] = latest
        self._generations[index] = self._generations.get(index, 0) + 1
        # 新帧是全新的画面证据:重置该屏失败计数与待重试时间,按首轮重新分析。
        self._failures.pop(index, None)
        self._retry_at.pop(index, None)
        self._pending.add(index)
        self._wake.set()
        self._accepted += 1
        if self._task is None or self._task.done():
            self._task = asyncio.create_task(self._analyze())
        return True

    def _has_capacity(self, index: int) -> bool:
        return (
            len(self._inflight.get(index, ()))
            < LIVE_SCREEN_MAX_ANALYSIS_PER_DISPLAY
        )

    def _next_pending_display(self, now: float) -> int | None:
        ready = {
            index
            for index in self._pending
            if self._has_capacity(index)
        }
        ready.update(
            index
            for index, ready_at in self._retry_at.items()
            if ready_at <= now and self._has_capacity(index)
        )
        return min(ready) if ready else None

    def _on_analyze_done(
        self, index: int, task: asyncio.Task[Any], done: asyncio.Task[Any]
    ) -> None:
        """单屏看图任务结束(成功/失败/被取消)时摘掉在途标记并唤醒调度循环。"""
        tasks = self._inflight.get(index)
        if tasks is not None and task in tasks:
            tasks.discard(task)
            if not tasks:
                self._inflight.pop(index, None)
        try:
            done.exception()
        except (asyncio.CancelledError, Exception):
            pass
        self._wake.set()

    async def _analyze(self) -> None:
        """按屏并发看图调度:同一块屏同时只跑一帧(新帧合并到下一轮),不同屏互不阻塞。"""
        from . import mcp_server

        vision_tool = getattr(mcp_server, "_tool_vision_analyze", None)
        if not callable(vision_tool):
            return
        while not self._closed:
            now = time.monotonic()
            index = self._next_pending_display(now)
            if index is None:
                if not self._pending and not self._retry_at and not self._inflight:
                    return
                wait_s: float | None = None
                if self._retry_at:
                    wait_s = max(0.0, min(self._retry_at.values()) - now)
                self._wake.clear()
                try:
                    if wait_s is None:
                        await self._wake.wait()
                    else:
                        await asyncio.wait_for(self._wake.wait(), timeout=wait_s)
                except asyncio.TimeoutError:
                    pass
                continue
            self._pending.discard(index)
            self._retry_at.pop(index, None)
            if index >= self._display_limit:
                continue
            current = self._latest_images.get(index, "")
            if not current:
                continue
            if not isinstance(current, str):
                current = _encode_screen_image_data_url(current)
                if not current:
                    continue
            epoch = self._epoch
            generation = self._generations.get(index, 0)
            task = asyncio.create_task(
                self._analyze_one(vision_tool, index, current, generation, epoch)
            )
            self._inflight.setdefault(index, set()).add(task)
            task.add_done_callback(
                lambda done, display=index, expected=task: self._on_analyze_done(
                    display, expected, done
                )
            )

    async def _analyze_one(
        self,
        vision_tool: Any,
        index: int,
        current: str,
        generation: int,
        epoch: int,
    ) -> None:
        from .agent_security_prefs import security_principal_scope

        if self._closed:
            return
        try:
            with security_principal_scope(self._user_id):
                vision = await asyncio.wait_for(
                    vision_tool(
                        {"image_url": current, "task": _SCREEN_FRAME_VISION_TASK}
                    ),
                    timeout=SCREEN_VIEW_VISION_TIMEOUT_S,
                )
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - 后台看图失败不打断语音主链路
            logger.info("[voice-desktop] 连续看屏帧分析失败: %s", exc)
            vision = None
        if self._closed or index >= self._display_limit:
            return
        if self._epoch != epoch:
            # 看图期间发生过隐私屏蔽/停止看屏清空:旧画面结果直接作废,绝不写回。
            return
        self._last_display = index
        summary = ""
        if isinstance(vision, dict) and vision.get("ok"):
            summary = _clip(
                vision.get("analysis"), _SCREEN_FRAME_SUMMARY_MAX_CHARS
            ).rstrip("。！？!?；;，, ")
        if self._generations.get(index, 0) != generation:
            # 看图期间又来了更新帧:旧帧结果只有比当前已发布摘要更新、且更新帧仍在排队/在途时才先补位,
# 避免画面持续变化时摘要永远空白;更新帧已失败清旧后旧帧不得把过期画面又写回。
            newer_active = index in self._pending or any(
                other is not asyncio.current_task() and not other.done()
                for other in self._inflight.get(index, ())
            )
            if (
                summary
                and newer_active
                and generation > self._summary_generations.get(index, -1)
            ):
                self._summaries[index] = summary
                self._summary_generations[index] = generation
                self._summary_revision += 1
                self._analyzed += 1
            return
        if summary:
            self._summaries[index] = summary
            self._summary_generations[index] = generation
            self._summary_revision += 1
            self._analyzed += 1
            self._failures.pop(index, None)
            self._retry_at.pop(index, None)
            return
        # 最新一帧没看清/返回空摘要:清掉这块屏的旧摘要,避免下一轮把旧画面当当前画面。
        if self._summaries.pop(index, None) is not None:
            self._summary_revision += 1
        self._summary_generations.pop(index, None)
        attempts = self._failures.get(index, 0) + 1
        self._failures[index] = attempts
        if attempts <= len(LIVE_SCREEN_RETRY_DELAYS_S):
            # 静态屏不会再来变化帧:保留这张最新图,按退避间隔自动重试,避免一次抖动永久失明。
            delay = max(0.0, float(LIVE_SCREEN_RETRY_DELAYS_S[attempts - 1]))
            self._retry_at[index] = time.monotonic() + delay
            self._wake.set()

    def export_continuity(self) -> tuple[dict[int, str], int]:
        """导出当前可续接的文字摘要与显示器上限;不导出任何画面 base64。"""
        if self._closed or self._foreground_blocked:
            return {}, self._display_limit
        return (
            {
                index: text
                for index, text in self._summaries.items()
                if index < self._display_limit and isinstance(text, str) and text
            },
            self._display_limit,
        )

    def restore_continuity(
        self, summaries: dict[int, str], display_limit: int
    ) -> int:
        """把同一续接令牌带来的文字摘要灌入新连接;隐私屏蔽/已关闭时拒绝恢复。"""
        if self._closed or self._foreground_blocked:
            return 0
        limit = self.normalize_display_count(display_limit)
        if limit is not None:
            self._apply_display_limit(limit)
        restored = 0
        for index, text in summaries.items():
            if (
                not isinstance(index, int)
                or isinstance(index, bool)
                or index < 0
                or index >= self._display_limit
                or not isinstance(text, str)
            ):
                continue
            clean = _clip(text, _SCREEN_FRAME_SUMMARY_MAX_CHARS).rstrip(
                "。！？!?；;，, "
            )
            if not clean:
                continue
            self._summaries[index] = clean
            self._summary_generations[index] = self._generations.get(index, 0)
            restored += 1
        if restored:
            self._summary_revision += 1
        return restored

    def clear(self) -> None:
        """清空所有屏幕画面与摘要(前台进入隐私屏蔽/读不到当前窗口时),并让在途旧帧结果失效。"""
        self._epoch += 1
        for index in list(self._generations):
            self._generations[index] = self._generations.get(index, 0) + 1
        self._latest_images.clear()
        for decoder in self._h264_decoders.values():
            decoder.close()
        self._h264_decoders.clear()
        self._summaries.clear()
        self._summary_generations.clear()
        self._failures.clear()
        self._retry_at.clear()
        self._pending.clear()
        for task in [
            item for tasks in self._inflight.values() for item in tasks
        ]:
            if not task.done():
                task.cancel()
        self._inflight.clear()
        self._last_display = None
        self._summary_revision += 1
        self._wake.set()

    def set_foreground_available(self, available: bool) -> None:
        """前台窗口可读性门控:不可读(隐私屏蔽/读取失败)时清空并拒绝晚到帧,恢复后放行。"""
        if available:
            self._foreground_blocked = False
            return
        self._foreground_blocked = True
        self.clear()

    def summary(self) -> str:
        if not self._summaries:
            return ""
        if list(self._summaries) == [0]:
            return self._summaries[0]
        parts = [
            f"第{index + 1}块屏：{self._summaries[index]}"
            for index in sorted(self._summaries)
            if self._summaries[index]
        ]
        return "；".join(parts)

    def summary_snapshot(self) -> tuple[int, str]:
        """返回摘要版本号与当前文字摘要;版本变化代表有新画面摘要可供后台动作调度判断。"""
        return self._summary_revision, self.summary()

    @property
    def stats(self) -> tuple[int, int]:
        return self._accepted, self._analyzed

    async def close(self) -> None:
        self._closed = True
        if self._task is not None and not self._task.done():
            self._task.cancel()
            try:
                await self._task
            except (asyncio.CancelledError, Exception):
                pass
        self._task = None
        inflight = [
            item for tasks in self._inflight.values() for item in tasks
        ]
        for task in inflight:
            if not task.done():
                task.cancel()
        if inflight:
            await asyncio.gather(*inflight, return_exceptions=True)
        self._inflight.clear()
        self._epoch += 1
        self._latest_images.clear()
        for decoder in self._h264_decoders.values():
            decoder.close()
        self._h264_decoders.clear()
        self._summaries.clear()
        self._summary_generations.clear()
        self._generations.clear()
        self._failures.clear()
        self._retry_at.clear()
        self._pending.clear()
        self._last_display = None
        self._display_limit = LIVE_SCREEN_MAX_DISPLAYS
        self._foreground_blocked = False


class LiveScreenContinuityStore:
    """跨重连看屏摘要的短时有界内存暂存:只存文字摘要,不存图片/不落盘/不进日志。

    键为 (user_id, continuity_id),其中 continuity_id 是客户端为同一场看屏会话生成的
    随机令牌;取出即消费(一次性交接给新连接),过期/容量挤出/显式关闭/隐私屏蔽立即释放。
    每个令牌同一时刻只认一个当前连接(session_id)为所有者:新连接重新 claim 后,旧连接
    迟到的暂存/恢复/清理全部无效,避免僵尸连接覆盖或清掉新连接的续接摘要;owner_of
    供语音流在新连接接管时通知旧连接停表并拒收其画面帧。
    """

    def __init__(
        self,
        ttl_s: float = SCREEN_CONTINUITY_TTL_S,
        max_entries: int = SCREEN_CONTINUITY_MAX_ENTRIES,
        clock: Callable[[], float] | None = None,
    ) -> None:
        self._ttl_s = max(1.0, float(ttl_s))
        self._max_entries = max(1, int(max_entries))
        self._clock = clock or time.monotonic
        self._entries: OrderedDict[
            tuple[str, str], tuple[float, dict[int, str], int]
        ] = OrderedDict()
        self._max_owners = max(4, self._max_entries * 4)
        self._owners: OrderedDict[tuple[str, str], str] = OrderedDict()

    def __len__(self) -> int:
        return len(self._entries)

    def _prune(self, now: float) -> None:
        expired = [
            key
            for key, (remembered_at, _summaries, _limit) in self._entries.items()
            if now - remembered_at >= self._ttl_s
        ]
        for key in expired:
            self._entries.pop(key, None)
        while len(self._entries) > self._max_entries:
            self._entries.popitem(last=False)

    def claim(self, user_id: str, continuity_id: str, owner_id: str) -> bool:
        """把令牌的当前所有权交给指定连接;新连接覆盖旧连接,同连接重复认领不改变归属。"""
        uid = str(user_id or "")
        cid = normalize_screen_continuity_id(continuity_id)
        owner = str(owner_id or "").strip()
        if not uid or not cid or not owner:
            return False
        key = (uid, cid)
        self._owners.pop(key, None)
        self._owners[key] = owner
        while len(self._owners) > self._max_owners:
            self._owners.popitem(last=False)
        return True

    def owner_of(self, user_id: str, continuity_id: str) -> str:
        """返回令牌当前所有者连接 ID;未认领或参数无效时返回空串。"""
        uid = str(user_id or "")
        cid = normalize_screen_continuity_id(continuity_id)
        if not uid or not cid:
            return ""
        return self._owners.get((uid, cid), "")

    def remember(
        self,
        user_id: str,
        continuity_id: str,
        summaries: dict[int, str] | None,
        display_limit: int,
        owner_id: str = "",
    ) -> bool:
        uid = str(user_id or "")
        cid = normalize_screen_continuity_id(continuity_id)
        if not uid or not cid:
            return False
        key = (uid, cid)
        owner = str(owner_id or "").strip()
        if owner:
            if self._owners.get(key) != owner:
                return False
            # 暂存成功或空摘要都终结本连接的持有;旧连接随后再写/清都会被拒。
            self._owners.pop(key, None)
        limit = (
            LiveScreenFrameContext.normalize_display_count(display_limit)
            or LIVE_SCREEN_MAX_DISPLAYS
        )
        clean: dict[int, str] = {}
        for index, text in (summaries or {}).items():
            if (
                not isinstance(index, int)
                or isinstance(index, bool)
                or index < 0
                or index >= limit
                or not isinstance(text, str)
            ):
                continue
            clipped = _clip(text, _SCREEN_FRAME_SUMMARY_MAX_CHARS).rstrip(
                "。！？!?；;，, "
            )
            if clipped:
                clean[index] = clipped
        if not clean:
            self._entries.pop(key, None)
            return False
        now = self._clock()
        self._entries.pop(key, None)
        self._entries[key] = (now, clean, limit)
        self._prune(now)
        return True

    def restore(
        self, user_id: str, continuity_id: str, owner_id: str = ""
    ) -> tuple[dict[int, str], int] | None:
        uid = str(user_id or "")
        cid = normalize_screen_continuity_id(continuity_id)
        if not uid or not cid:
            return None
        key = (uid, cid)
        owner = str(owner_id or "").strip()
        if owner and self._owners.get(key) != owner:
            return None
        now = self._clock()
        self._prune(now)
        entry = self._entries.pop(key, None)
        if entry is None:
            return None
        _remembered_at, summaries, limit = entry
        return dict(summaries), limit

    def forget(
        self, user_id: str, continuity_id: str = "", owner_id: str = ""
    ) -> None:
        uid = str(user_id or "")
        if not uid:
            return
        cid = normalize_screen_continuity_id(continuity_id)
        owner = str(owner_id or "").strip()
        if cid:
            key = (uid, cid)
            if owner:
                if self._owners.get(key) != owner:
                    return
                self._owners.pop(key, None)
                self._entries.pop(key, None)
                return
            self._entries.pop(key, None)
            self._owners.pop(key, None)
            return
        if owner:
            for key in [
                item for item, holder in self._owners.items()
                if item[0] == uid and holder == owner
            ]:
                self._owners.pop(key, None)
            return
        for key in [item for item in self._entries if item[0] == uid]:
            self._entries.pop(key, None)
        for key in [item for item in self._owners if item[0] == uid]:
            self._owners.pop(key, None)

    def clear(self) -> None:
        self._entries.clear()
        self._owners.clear()


_LIVE_SCREEN_CONTINUITY = LiveScreenContinuityStore()


def live_screen_continuity_owner_id(user_id: str, continuity_id: str) -> str:
    """查询续接令牌当前所有者连接 ID;仅用于同进程看屏连接接管判定。"""
    cid = normalize_screen_continuity_id(continuity_id)
    if not cid:
        return ""
    return _LIVE_SCREEN_CONTINUITY.owner_of(user_id, cid)


def claim_live_screen_continuity_owner(
    user_id: str, continuity_id: str, owner_id: str
) -> bool:
    """绑定令牌当前连接所有者;新连接 claim 后旧连接不再能写/清该令牌。"""
    cid = normalize_screen_continuity_id(continuity_id)
    if not cid:
        return False
    return _LIVE_SCREEN_CONTINUITY.claim(user_id, cid, owner_id)


def remember_live_screen_continuity(
    user_id: str,
    continuity_id: str,
    live_screen: LiveScreenFrameContext,
    owner_id: str = "",
) -> bool:
    """异常断线前暂存文字摘要;没有合法续接令牌或没有摘要时不保存。"""
    cid = normalize_screen_continuity_id(continuity_id)
    if not cid:
        return False
    summaries, limit = live_screen.export_continuity()
    return _LIVE_SCREEN_CONTINUITY.remember(
        user_id, cid, summaries, limit, owner_id=owner_id
    )


def restore_live_screen_continuity(
    user_id: str,
    continuity_id: str,
    live_screen: LiveScreenFrameContext,
    owner_id: str = "",
) -> int:
    """新连接显式 watch_start 且令牌匹配时恢复文字摘要(一次性消费)。"""
    cid = normalize_screen_continuity_id(continuity_id)
    if not cid:
        return 0
    entry = _LIVE_SCREEN_CONTINUITY.restore(user_id, cid, owner_id=owner_id)
    if entry is None:
        return 0
    summaries, limit = entry
    return live_screen.restore_continuity(summaries, limit)


def forget_live_screen_continuity(
    user_id: str, continuity_id: str, owner_id: str = ""
) -> None:
    """显式停止看屏/隐私屏蔽/正常关闭时清掉本令牌暂存;空令牌不误删其他会话。"""
    cid = normalize_screen_continuity_id(continuity_id)
    if not cid:
        return
    _LIVE_SCREEN_CONTINUITY.forget(user_id, cid, owner_id=owner_id)




# ===== 第八十批:后台主动动作调度(默认关闭,只有用户显式手动开启才工作) =====
def normalize_background_action_goal(raw: Any) -> str:
    """规整后台守候目标(唤醒指令):去控制字符、压缩空白、截断 200 字。"""
    if not isinstance(raw, str):
        return ""
    cleaned = "".join(ch if ch.isprintable() else " " for ch in raw)
    return " ".join(cleaned.split())[:BACKGROUND_ACTION_GOAL_MAX_CHARS].strip()


async def _background_plan_step(
    goal: str,
    observation: str,
    history: list[dict[str, Any]],
    *,
    user_id: str = "",
) -> dict[str, Any]:
    from .desktop_fast_plan import plan_background_step

    # 后台守候任务在独立异步上下文里运行，拿不到语音主回合临时设置的档位上下文；
    # 这里按用户现读总管快档模型，保证用户给快档指定的模型在守候动作里同样生效。
    model: str | None = None
    if user_id:
        try:
            from .master_model_tier import resolve_master_model
            from .master_persona_prefs import get_master_persona

            persona = await get_master_persona(user_id)
            model = resolve_master_model("fast", tier_models=persona.tier_models())
        except Exception:  # noqa: BLE001 - 偏好读取失败时回落到默认快档模型
            model = None
    return await plan_background_step(goal, observation, history=history, model=model)


async def _background_execute_action(
    user_id: str, action: str, args: dict[str, Any]
) -> dict[str, Any]:
    from . import mcp_server
    from .agent_security_prefs import security_principal_scope

    with security_principal_scope(user_id):
        result = await asyncio.wait_for(
            mcp_server._tool_desktop_act({"action": action, **args}),
            timeout=BACKGROUND_ACTION_TIMEOUT_S,
        )
    if isinstance(result, dict):
        return result
    return {"ok": False, "error": "桌面动作没有返回结果", "errorCode": "EXECUTION_FAILED"}


class BackgroundActionScheduler:
    """后台看屏守候调度器:默认关闭;只有显式开启且给了条件才在屏幕摘要变化时判断下一步。

    安全边界:一次只执行一个白名单安全动作;两次动作至少间隔冷却时间;连续失败/急停/
    隐私屏蔽/条件完成即停;触发条件和动作全部复用现有 `desktop_act` 与快档模型。
    """

    def __init__(
        self,
        user_id: str,
        live_screen: LiveScreenFrameContext,
        *,
        is_active: Callable[[], bool] | None = None,
        notify: Callable[[dict[str, Any]], Awaitable[None] | None] | None = None,
        plan_step: Callable[[str, str, list[dict[str, Any]]], Awaitable[dict[str, Any]]] | None = None,
        act: Callable[[str, dict[str, Any]], Awaitable[dict[str, Any]]] | None = None,
        clock: Callable[[], float] = time.monotonic,
        cooldown_s: float = BACKGROUND_ACTION_COOLDOWN_S,
        poll_s: float = BACKGROUND_ACTION_POLL_S,
    ) -> None:
        self._user_id = user_id
        self._live_screen = live_screen
        self._is_active = is_active or (lambda: True)
        self._notify = notify
        self._plan_step = plan_step or (
            lambda goal, observation, history: _background_plan_step(
                goal, observation, history, user_id=self._user_id
            )
        )
        self._act = act or (
            lambda action, args: _background_execute_action(self._user_id, action, args)
        )
        self._clock = clock
        self._cooldown_s = max(0.0, float(cooldown_s))
        self._poll_s = max(0.05, float(poll_s))
        self._enabled = False
        self._goal = ""
        self._task: asyncio.Task[Any] | None = None
        self._history: list[dict[str, Any]] = []
        self._last_revision = -1
        self._last_acted_at = 0.0
        self._error_count = 0
        self._config_seq = 0
        self._closed = False

    @property
    def enabled(self) -> bool:
        return self._enabled and bool(self._goal)

    async def configure(self, enabled: bool, goal: Any) -> None:
        clean = normalize_background_action_goal(goal)
        if not enabled or not clean:
            await self.stop()
            return
        if self._enabled and self._goal == clean and self._task is not None and not self._task.done():
            return
        if self._goal != clean:
            self._history.clear()
            self._last_revision = -1
            self._last_acted_at = 0.0
        # 第九十一批:每次实际重配/重臂递增代次;在途规划或执行返回后发现代次变了,
        # 必须作废旧条件的决策,不能把旧条件算出的动作落到新条件或新授权上。
        self._config_seq += 1
        self._goal = clean
        self._enabled = True
        self._error_count = 0
        if self._closed:
            return
        if self._task is None or self._task.done():
            self._task = asyncio.create_task(self._run())
        await self._emit(
            {"enabled": True, "state": "armed", "message": "后台主动动作已开启，等待画面满足条件"}
        )

    async def stop(self) -> None:
        # 已进入 done/paused/failed 终态时调度器已外显关闭,不能因守候任务尚未退出再补发一次 off。
        was_active = self._enabled or bool(self._goal)
        self._config_seq += 1
        self._enabled = False
        self._goal = ""
        self._history.clear()
        self._last_revision = -1
        self._last_acted_at = 0.0
        self._error_count = 0
        task = self._task
        self._task = None
        if task is not None and not task.done():
            task.cancel()
            try:
                await task
            except (asyncio.CancelledError, Exception):
                pass
        if was_active:
            await self._emit({"enabled": False, "state": "off", "message": "后台主动动作已关闭"})

    async def close(self) -> None:
        self._closed = True
        await self.stop()

    async def _emit(self, payload: dict[str, Any]) -> None:
        if not callable(self._notify):
            return
        try:
            outcome = self._notify(dict(payload))
            if inspect.isawaitable(outcome):
                await outcome
        except Exception as exc:  # noqa: BLE001 - 状态外显失败不能打断看屏
            logger.info("[voice-desktop] 后台主动动作状态外显失败: %s", exc)

    async def _run(self) -> None:
        try:
            while not self._closed and self._enabled:
                await asyncio.sleep(self._poll_s)
                if self._closed or not self._enabled:
                    return
                await self.run_once()
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - 守候任务自身异常只记录并暂停,不拖垮语音会话
            logger.info("[voice-desktop] 后台主动动作守候循环异常: %s", exc)
            self._enabled = False
            self._goal = ""
            await self._emit(
                {
                    "enabled": False,
                    "state": "paused",
                    "message": "后台主动动作遇到异常，已自动暂停",
                }
            )

    async def run_once(self, *, honor_cooldown: bool = True) -> dict[str, Any]:
        """处理一次最新摘要变化;测试可直接调用,无需等待轮询定时器。"""
        if not self.enabled:
            return {"state": "off"}
        config_seq = self._config_seq
        if not self._is_active():
            return {"state": "paused"}
        revision, summary = self._live_screen.summary_snapshot()
        if not isinstance(summary, str) or not summary.strip():
            return {"state": "empty"}
        if revision == self._last_revision:
            return {"state": "unchanged"}
        if len(self._history) >= BACKGROUND_ACTION_MAX_STEPS:
            self._enabled = False
            # 第八十七批:终态清空目标,避免用户用同一条件重新授权时沿用旧 8 步历史直接再次判满。
            self._goal = ""
            await self._emit(
                {
                    "enabled": False,
                    "state": "done",
                    "message": "本条件已完成上限次数的后台动作，已自动暂停",
                }
            )
            return {"state": "done"}
        now = self._clock()
        if honor_cooldown and self._last_acted_at and now - self._last_acted_at < self._cooldown_s:
            return {"state": "cooldown"}
        try:
            decision = await self._plan_step(self._goal, summary, list(self._history))
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - 模型/格式失败要给用户明确状态并限次暂停
            if config_seq != self._config_seq:
                return {"state": "paused"}
            self._error_count += 1
            message = f"后台主动动作判断失败: {str(exc)[:160]}"
            await self._emit({"enabled": True, "state": "failed", "message": message})
            if self._error_count >= 2:
                self._enabled = False
                self._goal = ""
                await self._emit(
                    {
                        "enabled": False,
                        "state": "paused",
                        "message": "后台主动动作连续判断失败，已自动暂停",
                    }
                )
            return {"state": "failed", "message": message}
        # 第九十批:模型规划已成功返回就应清零连续失败计数,即使决策因画面变化被作废;
        # 否则“失败 → 成功但画面变化作废 → 失败”会被误判连续失败而提前暂停。
        self._error_count = 0
        # 第八十九批:只有规划成功且画面仍是规划时那一帧才消费修订号;规划是异步慢操作,
        # 期间屏幕可能已变化,旧画面算出的动作/完成结论必须作废,下一拍按最新画面重新规划。
        latest_revision, _latest_summary = self._live_screen.summary_snapshot()
        if latest_revision != revision:
            return {"state": "stale"}
        # 规划期间条件被改写/重新授权或停止过:旧条件的决策直接作废,且不能覆盖新条件
        # 刚重置的 _last_revision;新条件下一拍会按当前画面自行规划。
        if config_seq != self._config_seq:
            return {"state": "paused"}
        # 规划期间授权可能被收回、看屏失效或连接被新连接接管(如 superseded),
        # 规划结果必须作废,绝不能拿过期授权继续执行桌面动作。
        if not self.enabled or not self._is_active():
            return {"state": "paused"}
        self._last_revision = revision
        if not isinstance(decision, dict) or decision.get("wait") is True:
            return {"state": "wait"}
        if decision.get("done") is True:
            self._enabled = False
            self._goal = ""
            await self._emit(
                {
                    "enabled": False,
                    "state": "done",
                    "message": str(decision.get("reason") or "后台条件已完成，已自动暂停"),
                }
            )
            return {"state": "done"}
        from .desktop_fast_plan import validate_background_step

        allowed, reason = validate_background_step(decision)
        if not allowed:
            self._enabled = False
            self._goal = ""
            message = f"后台主动动作被安全白名单拦截: {reason}"
            await self._emit({"enabled": False, "state": "failed", "message": message})
            return {"state": "failed", "message": message}
        action = str(decision.get("action") or "").strip()
        args = {k: v for k, v in decision.items() if k not in {"action", "wait", "done"}}
        # 冷却从真正执行动作的时刻起算;规划模型耗时不能抵扣两次动作之间的冷却间隔。
        self._last_acted_at = self._clock()
        try:
            result = await self._act(action, args)
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001
            result = {
                "ok": False,
                "error": str(exc)[:160],
                "errorCode": "EXECUTION_FAILED",
            }
        # 动作执行是异步慢操作;期间用户换了条件/重新授权时,旧动作结果不能记账到新条件,
        # 也不能外显成新条件的 acted/failed 事件。
        if config_seq != self._config_seq:
            return {"state": "paused"}
        ok = bool(isinstance(result, dict) and result.get("ok"))
        entry: dict[str, Any] = {
            "index": len(self._history) + 1,
            "action": action,
            "ok": ok,
        }
        self._history.append(entry)
        if ok:
            await self._emit(
                {
                    "enabled": True,
                    "state": "acted",
                    "action": action,
                    "message": f"后台主动动作已执行: {action}",
                }
            )
            return {"state": "acted", "action": action}
        code = str(result.get("errorCode") or "") if isinstance(result, dict) else ""
        message = str(result.get("error") or "桌面动作执行失败")[:160] if isinstance(result, dict) else "桌面动作执行失败"
        await self._emit({"enabled": True, "state": "failed", "action": action, "message": message})
        if code in {"USER_TAKEOVER", "PRIVACY_SHIELDED", "COMPUTER_CONTROL_REQUIRED", "USER_DECLINED"}:
            self._enabled = False
            self._goal = ""
            await self._emit(
                {
                    "enabled": False,
                    "state": "paused",
                    "action": action,
                    "message": "本机已接管/停止电脑控制，后台主动动作自动暂停",
                }
            )
        return {"state": "failed", "action": action, "message": message, "errorCode": code}

def _compose_screen_view_reply(
    entries: list[dict[str, Any]],
    results: list[dict[str, Any]],
    *,
    single_fallback: bool,
) -> str:
    total = len(entries)
    successes = [item for item in results if item.get("ok")]
    if not successes:
        codes = {str(item.get("errorCode") or "") for item in results}
        if "PRIVACY_SHIELDED" in codes:
            return _FAILURE_REPLIES["PRIVACY_SHIELDED"]
        if "TARGET_NOT_CONNECTED" in codes:
            return _FAILURE_REPLIES["TARGET_NOT_CONNECTED"]
        if "COMPUTER_CONTROL_REQUIRED" in codes:
            return _FAILURE_REPLIES["COMPUTER_CONTROL_REQUIRED"]
        if total == 1:
            code = str(entries[0].get("errorCode") or "")
            if code in _FAILURE_REPLIES:
                return _FAILURE_REPLIES[code]
        return "这次没看清屏幕里的内容，再说一次“看看所有屏幕”，我重试。"
    if total == 1:
        summary = str(successes[0].get("summary") or "")
        if single_fallback:
            return f"现在只能看到当前这一块屏幕：{summary}。"
        return f"现在看到 1 块屏：{summary}。"
    parts: list[str] = []
    for order, entry in enumerate(entries, start=1):
        result = results[order - 1]
        number = _screen_view_number(entry, order)
        if result.get("ok"):
            parts.append(f"第{number}块屏：{result.get('summary')}")
            continue
        if str(result.get("errorCode") or "") == "PRIVACY_SHIELDED":
            parts.append(f"第{number}块屏有隐私保护，没看")
        else:
            parts.append(f"第{number}块屏没看清")
    prefix = (
        f"现在看到 {total} 块屏。"
        if len(successes) == total
        else f"一共 {total} 块屏，看清了 {len(successes)} 块。"
    )
    return prefix + "；".join(parts) + "。"


async def run_desktop_screen_view(user_id: str) -> str | None:
    """语音里一次看清多块屏并逐块概括;复用 desktop_observe(allDisplays) 与 vision_analyze。"""
    if not str(user_id or "").strip():
        return None
    from . import mcp_server
    from .agent_security_prefs import security_principal_scope
    from .tool_image_delivery import take_images_with_report

    observe = getattr(mcp_server, "_tool_desktop_observe", None)
    vision_tool = getattr(mcp_server, "_tool_vision_analyze", None)
    if not callable(observe) or not callable(vision_tool):
        return "现在这个环境没法同时看多块屏幕，先只问当前屏幕吧。"
    try:
        with security_principal_scope(user_id):
            result = await asyncio.wait_for(
                observe(
                    {
                        "allDisplays": True,
                        "includeWindow": False,
                        "maxWidth": 1280,
                        "timeout": 4000,
                    }
                ),
                timeout=SCREEN_VIEW_OBSERVE_TIMEOUT_S,
            )
    except asyncio.CancelledError:
        raise
    except asyncio.TimeoutError:
        return "看多块屏幕等太久了，这次没看完，再说一次“看看所有屏幕”，我重试。"
    except Exception as exc:  # noqa: BLE001 - 看屏失败要给用户可重试的人话
        logger.info("[voice-desktop] 多屏看屏调用失败: %s", exc)
        return "看多块屏幕出了点问题，这次没看到，再说一次“看看所有屏幕”，我重试。"
    if not isinstance(result, dict):
        return "看多块屏幕没拿到画面，再说一次“看看所有屏幕”，我重试。"
    raw_screens = result.get("screens")
    if isinstance(raw_screens, list) and raw_screens:
        entries = [dict(item) for item in raw_screens if isinstance(item, dict)]
        single_fallback = False
    else:
        single_image = result.get("image")
        entries = [
            {
                "displayIndex": result.get("displayIndex")
                if isinstance(result.get("displayIndex"), int)
                else 0,
                "ok": bool(result.get("ok")),
                "errorCode": result.get("errorCode"),
                "error": result.get("error"),
                "image": single_image if isinstance(single_image, dict) else None,
            }
        ]
        single_fallback = True
    if not entries:
        return "这次没等到屏幕画面，再说一次“看看所有屏幕”，我重试。"

    taken: dict[str, dict[str, Any]] = {}
    seen_ids: set[str] = set()
    for entry in entries:
        image = entry.get("image")
        content_id = image.get("content_id") if isinstance(image, dict) else None
        if not isinstance(content_id, str) or not content_id or content_id in seen_ids:
            continue
        seen_ids.add(content_id)
        items, _missing = take_images_with_report([content_id])
        if items:
            taken[content_id] = items[0]

    def resolve_data_url(entry: dict[str, Any]) -> str:
        if not entry.get("ok"):
            return ""
        return _screen_image_data_url(entry.get("image"), taken)

    data_urls = [resolve_data_url(entry) for entry in entries]

    async def analyze(entry: dict[str, Any], data_url: str) -> dict[str, Any]:
        if not entry.get("ok"):
            return {
                "ok": False,
                "errorCode": entry.get("errorCode") or "SCREENSHOT_FAILED",
            }
        if not data_url:
            return {"ok": False, "errorCode": "IMAGE_MISSING"}
        try:
            with security_principal_scope(user_id):
                vision = await asyncio.wait_for(
                    vision_tool(
                        {"image_url": data_url, "task": _SCREEN_VIEW_VISION_TASK}
                    ),
                    timeout=SCREEN_VIEW_VISION_TIMEOUT_S,
                )
        except asyncio.CancelledError:
            raise
        except asyncio.TimeoutError:
            return {"ok": False, "errorCode": "VISION_TIMEOUT"}
        except Exception as exc:  # noqa: BLE001 - 单块屏失败不拖垮整轮口语回复
            logger.info("[voice-desktop] 多屏看图调用失败: %s", exc)
            return {"ok": False, "errorCode": "VISION_FAILED"}
        if not isinstance(vision, dict) or not vision.get("ok"):
            code = vision.get("errorCode") if isinstance(vision, dict) else ""
            return {"ok": False, "errorCode": str(code or "VISION_FAILED")}
        summary = _clip(vision.get("analysis"), SCREEN_VIEW_SUMMARY_MAX_CHARS)
        summary = summary.rstrip("。！？!?；;，, ")
        if not summary:
            return {"ok": False, "errorCode": "VISION_EMPTY"}
        return {"ok": True, "summary": summary}

    # 多块屏优先拼成一张带编号的拼图,只调用一次视觉模型,让模型能同时看全所有屏;
    # 任意一张解不出来、拼图失败或视觉失败时,回落到原有的逐屏分析(行为不变)。
    if len(entries) >= 2:
        labelled: list[tuple[str, str]] = []
        for index, entry in enumerate(entries):
            if entry.get("ok") and data_urls[index]:
                labelled.append((str(_screen_view_number(entry, index + 1)), data_urls[index]))
        if len(labelled) >= 2:
            mosaic = build_screen_mosaic(labelled)
            if mosaic:
                try:
                    with security_principal_scope(user_id):
                        mosaic_vision = await asyncio.wait_for(
                            vision_tool(
                                {"image_url": mosaic, "task": _SCREEN_MOSAIC_VISION_TASK}
                            ),
                            timeout=SCREEN_VIEW_VISION_TIMEOUT_S,
                        )
                except asyncio.CancelledError:
                    raise
                except Exception as exc:  # noqa: BLE001 - 拼图失败回落逐屏
                    logger.info("[voice-desktop] 多屏拼图看图失败,回落逐屏: %s", exc)
                    mosaic_vision = None
                if isinstance(mosaic_vision, dict) and mosaic_vision.get("ok"):
                    mosaic_summary = _clip(
                        mosaic_vision.get("analysis"), SCREEN_VIEW_SUMMARY_MAX_CHARS * 2
                    ).rstrip("。！？!?；;，, ")
                    if mosaic_summary:
                        if len(labelled) == len(entries):
                            return (
                                f"现在看到 {len(entries)} 块屏，拼成一张图一起看的："
                                f"{mosaic_summary}。"
                            )
                        return (
                            f"一共 {len(entries)} 块屏，看清了 {len(labelled)} 块，"
                            f"拼成一张图一起看的：{mosaic_summary}。"
                        )

    results = await asyncio.gather(
        *(
            analyze(entry, data_urls[index])
            for index, entry in enumerate(entries)
        )
    )
    return _compose_screen_view_reply(
        entries, list(results), single_fallback=single_fallback
    )


async def run_desktop_watch(command: str, *, watcher: ScreenWatcher | None) -> str | None:
    """语音短口令开启/停止会话级持续看屏;未开启时说“别看了”原样回落普通聊天。"""
    if command not in ("start", "stop") or watcher is None:
        return None
    if command == "start":
        if watcher.enabled:
            return "我正盯着屏幕呢；不想让我看就说“别看了”。"
        first = await watcher.start()
        if not first:
            await watcher.stop()
            return "现在读不到你的屏幕，先不看了；确认桌面端连着、电脑控制开着再跟我说“开始看屏”。"
        return "好，我盯着屏幕了；不想让我看就说“别看了”。"
    if not watcher.enabled:
        return None
    await watcher.stop()
    return "好，不看了。"


def _extract_detail(step: dict[str, Any]) -> str:
    payload = step.get("result")
    inner = payload.get("data") if isinstance(payload, dict) else None
    for holder in (payload, inner):
        if not isinstance(holder, dict):
            continue
        for key in ("launched", "clicked", "hovered", "activated", "dragged", "window", "name"):
            value = holder.get(key)
            if isinstance(value, str) and value.strip():
                return _clip(value, 24)
    return ""


def _speak_step(step: dict[str, Any]) -> str:
    action = str(step.get("action") or "").strip()
    detail = _extract_detail(step)
    if action == "launch_app":
        return f"打开了「{detail}」" if detail else "打开了应用"
    if action == "activate_window":
        return f"切到了「{detail}」" if detail else "切到了目标窗口"
    if action == "click_label":
        return f"点了「{detail}」" if detail else "点了界面按钮"
    if action == "hover_label":
        return f"把鼠标移到「{detail}」上" if detail else "把鼠标移到控件上"
    if action == "keyboard_type":
        return "输入了文字"
    if action in ("keyboard_press", "keyboard_hotkey"):
        return "按了快捷键"
    if action in ("mouse_drag", "drag_label"):
        return "拖动了内容"
    if action == "mouse_move":
        return "移动了鼠标"
    if action == "mouse_click":
        return "点了一下鼠标"
    if action == "mouse_scroll":
        return "滚动了一下"
    if action == "screenshot_screen":
        return "截了屏"
    if action == "move_window":
        return "调整了窗口位置"
    if action == "close_window":
        return "关掉了当前窗口"
    if action == "minimize_window":
        return "最小化了当前窗口"
    if action == "maximize_window":
        return "最大化了当前窗口"
    if action == "restore_window":
        return "还原了窗口"
    if action == "show_desktop":
        return "显示了桌面"
    if action == "overlay_annotate":
        return "做了屏幕标注"
    if action == "overlay_clear":
        return "清掉了屏幕标注"
    if action == "clipboard_set":
        return "写好了剪贴板"
    if action == "clipboard_get":
        return "读了剪贴板"
    return "做了一步操作"


def _mouse_click_speech(button: str, count: int) -> str:
    """把鼠标点击的按键与次数翻成人话,播报与用户口令一致。"""
    if button == "middle":
        if count == 3:
            return "中键三击了"
        if count == 2:
            return "中键双击了"
        return "中键点击了"
    if button == "right":
        if count == 3:
            return "右键三击了"
        if count == 2:
            return "右键双击了"
        return "右键点击了"
    if count == 3:
        return "三击了"
    if count == 2:
        return "双击了"
    return "点击了"


def _align_click_speech_with_goal(speech: str, goal: str) -> str:
    """让播报动词跟用户原话一致：双击/右键操作别只说成“点了”。"""
    clean_goal = _normalize_text(goal)
    if not speech or not clean_goal:
        return speech
    double = "双击" in clean_goal
    right = any(word in clean_goal for word in ("右键", "右击"))
    if not double and not right:
        return speech
    if double and right:
        click_phrase, mouse_phrase = "右键双击了", "右键双击了鼠标"
    elif double:
        click_phrase, mouse_phrase = "双击了", "双击了鼠标"
    else:
        click_phrase, mouse_phrase = "右键点了", "右键点了一下鼠标"
    if click_phrase in speech or mouse_phrase in speech:
        return speech
    if "点了一下鼠标" in speech:
        return speech.replace("点了一下鼠标", mouse_phrase, 1)
    if "点了" in speech:
        return speech.replace("点了", click_phrase, 1)
    return speech


def speak_desktop_result(result: dict[str, Any], *, goal: str = "") -> str:
    """把执行成功结果折成口语播报,不朗读输入文本/敏感内容。"""
    raw_steps = result.get("steps")
    steps = raw_steps if isinstance(raw_steps, list) else []
    phrases = [
        _speak_step(step)
        for step in steps
        if isinstance(step, dict) and step.get("ok")
    ]
    if not phrases:
        return "好了，做完了。"
    if len(phrases) > 3:
        phrases = [*phrases[:3], f"等共 {len(phrases)} 步"]
    speech = "好了，" + "，".join(phrases) + "。"
    return _align_click_speech_with_goal(speech, goal)


def desktop_failure_reply(result: dict[str, Any]) -> str:
    code = str(result.get("errorCode") or "").strip()
    known = _FAILURE_REPLIES.get(code)
    if known:
        return known
    return "这一步没做成，我先停手了。"


def _has_executed_desktop_steps(result: dict[str, Any]) -> bool:
    """确认失败前是否已有动作成功落地;失败占位条目不算已执行,避免重复点击/输入。"""
    holders: list[Any] = [result]
    inner = result.get("result")
    if isinstance(inner, dict):
        holders.append(inner)
        if isinstance(inner.get("data"), dict):
            holders.append(inner["data"])
    data = result.get("data")
    if isinstance(data, dict):
        holders.append(data)
    for holder in holders:
        if not isinstance(holder, dict):
            continue
        completed = holder.get("completedSteps")
        if isinstance(completed, int) and not isinstance(completed, bool) and completed > 0:
            return True
        if holder.get("partial") is True:
            return True
        steps = holder.get("steps")
        if isinstance(steps, list) and any(
            isinstance(step, dict) and step.get("ok") is True for step in steps
        ):
            return True
    return False


class DesktopGoalInterrupted(asyncio.CancelledError):
    """语音回合在桌面目标执行中被新话打断;未动手或两步之间可直接被新口令接管。"""

    def __init__(self, *, stop_needed: bool = True) -> None:
        super().__init__()
        self.desktop_stop_needed = bool(stop_needed)


async def _resume_desktop_session_for_new_goal(user_id: str) -> tuple[bool, str | None]:
    """急停/接管后收到明确新桌面口令前的恢复前检;返回 (是否已恢复可重试, 失败口语或 None)。

    (False, None) 表示当前会话不需要恢复或状态读不到:调用方保留原失败播报,不自动弹确认;
    (False, 口语) 表示恢复确认超时/被拒/失败,把该口语直接播报给用户;
    (True, "") 表示已通过既有 session_resume 恢复,可以重试一次。
    """
    try:
        status_result = await asyncio.wait_for(
            _call_desktop_session("session_status", user_id),
            timeout=_CONTROL_STATUS_TIMEOUT_S,
        )
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # noqa: BLE001 - 状态读不到就不自动弹恢复确认
        logger.info("[voice-desktop] 新口令前读取会话状态失败: %s", exc)
        return False, None
    if not isinstance(status_result, dict) or not status_result.get("ok"):
        return False, None
    status = _session_payload(status_result)
    if not (bool(status.get("stopped")) or bool(status.get("userTaken"))):
        return False, None
    try:
        resume_result = await asyncio.wait_for(
            _call_desktop_session("session_resume", user_id),
            timeout=_CONTROL_RESUME_TIMEOUT_S,
        )
    except asyncio.CancelledError:
        raise
    except TimeoutError:
        return False, _FAILURE_REPLIES["CONFIRM_TIMEOUT"]
    except Exception:  # noqa: BLE001
        return False, _FAILURE_REPLIES["TIMEOUT"]
    if not (isinstance(resume_result, dict) and resume_result.get("ok")):
        failure = desktop_failure_reply(resume_result if isinstance(resume_result, dict) else {})
        return False, failure
    return True, ""


async def _retry_desktop_goal_after_resume(
    payload: dict[str, Any], user_id: str, activity: Any
) -> str | None:
    """急停/接管后收到明确新桌面口令:走既有 session_resume 本机确认,确认后只重试一次。"""
    from . import mcp_server
    from .agent_security_prefs import security_principal_scope

    should_retry, failure = await _resume_desktop_session_for_new_goal(user_id)
    if not should_retry:
        return failure
    try:
        with security_principal_scope(user_id):
            retry_work = asyncio.create_task(mcp_server._tool_desktop_act(payload))
            try:
                retry = await asyncio.shield(retry_work)
            except asyncio.CancelledError:
                # 恢复确认后的重试同样允许当前一步动作先自然收尾,再让新口令接管;超时/二次打断才急停。
                stop_needed = await _drain_in_flight_desktop_goal(retry_work, activity)
                raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
    except DesktopGoalInterrupted:
        raise
    except asyncio.CancelledError:
        raise DesktopGoalInterrupted(stop_needed=bool(activity.cancelled_in_flight)) from None
    except Exception as exc:  # noqa: BLE001 - 恢复确认后重试异常要如实播报
        logger.warning("[voice-desktop] 恢复后重试桌面目标异常: %s", exc)
        return _FAILURE_REPLIES["PLAN_FAILED"]
    if not isinstance(retry, dict):
        return _FAILURE_REPLIES["PLAN_FAILED"]
    if retry.get("ok"):
        return speak_desktop_result(retry, goal=str(payload.get("goal") or ""))
    if str(retry.get("errorCode") or "").strip() == "NOT_DESKTOP_GOAL":
        return None
    return desktop_failure_reply(retry)


async def _drain_in_flight_desktop_goal(
    work: asyncio.Task[dict[str, Any]], activity: Any
) -> bool:
    """用户改口时处理旧目标:未动手立即取消规划;有动作在途则等当前动作收尾后接管。

    返回 True 表示未能确认当前动作收尾(超时或二次打断),调用方需补发既有急停并走本机确认恢复;
    返回 False 表示旧目标已停稳且端侧无动作在途,新口令可直接接管同一会话。
    """
    activity.stop_requested = True
    if work.done():
        try:
            work.result()
        except (asyncio.CancelledError, Exception):
            pass
        return bool(activity.cancelled_in_flight)
    if activity.in_flight <= 0:
        work.cancel()
        try:
            await work
        except (asyncio.CancelledError, Exception):
            pass
        return bool(activity.cancelled_in_flight)
    try:
        await asyncio.wait_for(
            asyncio.shield(work), timeout=_takeover_drain_timeout_s()
        )
        return False
    except TimeoutError:
        work.cancel()
        try:
            await work
        except (asyncio.CancelledError, Exception):
            pass
        return True
    except asyncio.CancelledError:
        work.cancel()
        try:
            await work
        except (asyncio.CancelledError, Exception):
            pass
        return True
    except Exception:
        return False


_MOUSE_GOAL_PUNCT_RE = re.compile(r"[\s,，。.!！?？、;；:：\"'“”‘’（）()]+")
_MOUSE_GOAL_SUBJECT_RE = re.compile(r"鼠标|光标|指针")
_MOUSE_GOAL_MOVE_RE = re.compile(
    r"移到|移动到|移动至|挪到|挪动到|挪动至|挪至|放到|放在|放至|放|移至|移去|移回|移往|移向|挪往|挪去|挪回|移进|移上|摆在|摆到|摆|放回|"
    r"去到|去至|去往|去|到达|到|走到|走至|走向|走|定位到|定位在|定位|"
    r"回到|回至|回中|归中|回正中间|回正中央|回正中|回中心|回中央|居中|悬停在|悬停到|悬停|停在|停到|停留在|停留到|停一下"
)
_MOUSE_GOAL_OTHER_TARGET_RE = re.compile(
    r"按钮|图标|链接|输入框|文本框|菜单|标签|图片|表格|文字|控件|任务栏|托盘"
)
_MOUSE_GOAL_NOISE_RE = re.compile(
    r"怎么|怎样|如何|为什么|为啥|教程|教我|步骤|方法|原理|什么意思|啥意思|是什么|不要|别|不用|不许|停止|取消"
)
# 相对位置按“先角落、再边中、最后整边”的顺序匹配,避免“右上角”被“上边”抢走。
_MOUSE_POSITION_ANCHORS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("左上", ("最左上角", "左上角", "左上方", "左上侧", "左上边", "左上")),
    ("右上", ("最右上角", "右上角", "右上方", "右上侧", "右上边", "右上")),
    ("左下", ("最左下角", "左下角", "左下方", "左下侧", "左下边", "左下")),
    ("右下", ("最右下角", "右下角", "右下方", "右下侧", "右下边", "右下")),
    ("左中", ("左边中间", "左侧中间", "左边中", "左侧中", "左中间", "中间偏左", "偏左")),
    ("右中", ("右边中间", "右侧中间", "右边中", "右侧中", "右中间", "中间偏右", "偏右")),
    ("上中", ("上边中间", "上方中间", "顶部中间", "中间偏上", "偏上")),
    ("下中", ("下边中间", "下方中间", "底部中间", "中间偏下", "偏下")),
    ("中间", ("正中心", "正中间", "正中央", "正中", "中心", "中央", "中间", "回中", "归中", "居中")),
    ("左边", ("最左边缘", "左边缘", "左侧边缘", "左侧边", "左沿", "最左边", "左边", "左侧", "左面", "最左", "靠左")),
    ("右边", ("最右边缘", "右边缘", "右侧边缘", "右侧边", "右沿", "最右边", "右边", "右侧", "右面", "最右", "靠右")),
    ("上边", ("最上边缘", "上边缘", "顶部边缘", "顶边", "上沿", "最上边", "最上面", "最上方", "上边", "上方", "上面", "顶部", "顶端", "最上", "靠上")),
    ("下边", ("最下边缘", "下边缘", "底部边缘", "底边", "下沿", "最下边", "最下面", "最下方", "下边", "下方", "下面", "底部", "底端", "最下", "靠下")),
)
_MOUSE_POSITION_LABELS = {
    "中间": "屏幕中间",
    "左上": "屏幕左上角",
    "右上": "屏幕右上角",
    "左下": "屏幕左下角",
    "右下": "屏幕右下角",
    "左中": "屏幕左边中间",
    "右中": "屏幕右边中间",
    "上中": "屏幕上边中间",
    "下中": "屏幕下边中间",
    "左边": "屏幕左边",
    "右边": "屏幕右边",
    "上边": "屏幕上边",
    "下边": "屏幕下边",
}


def _compact_goal_text(goal: str) -> str:
    return _MOUSE_GOAL_PUNCT_RE.sub("", _normalize_text(goal))


_RELATIVE_MOUSE_DEFAULT_PX = 80
_RELATIVE_MOUSE_MAX_PX = 10_000
_RELATIVE_MOUSE_TRAILING_PARTICLE_RE = re.compile(r"(?:吧|呀|啊|嘛|呗|呢|哈)+$")
_RELATIVE_MOUSE_SUBJECT_RE = re.compile(r"^(?:鼠标|光标|指针)(?:光标|指针|箭头)?")
_RELATIVE_MOUSE_MOVE_RE = re.compile(
    r"^(?:再|先|稍微|稍微地)?(?:"
    r"(?:往|向|朝)(?P<screen>屏幕|显示器)?(?P<pre>右上角|右下角|左上角|左下角|右上|右下|左上|左下|右|左|上|下)(?:方向|方|边|面|侧)?"
    r"|(?P<post>右|左|上|下)(?=移动|平移|移|挪动|挪)"
    r")(?P<tail>.*)$"
)
_RELATIVE_MOUSE_TAIL_RE = re.compile(
    r"^(?:(?P<verb>移动|平移|移|挪动|挪|动|走)(?:了)?(?:一下|一点点?|一些|一点儿?|点儿?|一挪动?|一移|一动|了挪|了动|了移)?)?"
    r"(?:(?P<amount>[0-9]+|[零〇一二两三四五六七八九十百千]+)(?!点|下|些|挪|移|动)(?:个)?(?:像素|px)?)?"
    r"(?P<fuzzy>一点点|一点|一些|一点儿?|点儿?|一下|一挪动?|一移|一动)?$",
    re.IGNORECASE,
)
_RELATIVE_MOUSE_SIGNS = {
    "右": (1, 0),
    "左": (-1, 0),
    "上": (0, -1),
    "下": (0, 1),
    "右上": (1, -1),
    "右下": (1, 1),
    "左上": (-1, -1),
    "左下": (-1, 1),
}
_RELATIVE_MOUSE_CN_DIGITS = {
    "零": 0,
    "〇": 0,
    "一": 1,
    "二": 2,
    "两": 2,
    "三": 3,
    "四": 4,
    "五": 5,
    "六": 6,
    "七": 7,
    "八": 8,
    "九": 9,
}
_RELATIVE_MOUSE_CN_UNITS = {"十": 10, "百": 100, "千": 1000}
_MOUSE_ANCHOR_PASSIVE_TAIL_RE = re.compile(
    r"^(?:移动|挪动|移|挪|走|过去|悬停|悬停一下|悬停在|悬停到|停|停一下|停下|停住|停在|停到|停留|停留一下|停留在|停留在这|停留在这里|别动|不动)$"
)
_MOUSE_ANCHOR_CLICK_CONNECTORS_RE = re.compile(
    r"^(?:(?:然后|接着|之后|以后|并且|并|再|还|后))+"
)
_MOUSE_ANCHOR_CLICK_VERB_PATTERN = r"(?:快速|迅速|赶紧|赶快|立刻|马上|连着)?(?:连续点击|连续点|连点|双击|三击|点击|点开|点一下|单击|点|按一下|按|右击)"
_MOUSE_ANCHOR_CLICK_COUNT_PATTERN = r"(?:一下|1下|一次|1次|两下|2下|两次|2次|二下|二次|三下|3下|三次|3次)"
_MOUSE_ANCHOR_CLICK_TAIL_RE = re.compile(
    rf"^(?:用)?(?:"
    rf"(?:鼠标)?(?:左键|右键|中键){_MOUSE_ANCHOR_CLICK_VERB_PATTERN}(?:{_MOUSE_ANCHOR_CLICK_COUNT_PATTERN})?"
    rf"|(?:鼠标)?{_MOUSE_ANCHOR_CLICK_VERB_PATTERN}(?:{_MOUSE_ANCHOR_CLICK_COUNT_PATTERN})?(?:鼠标)?(?:左键|右键|中键)?"
    rf"|(?:鼠标)?{_MOUSE_ANCHOR_CLICK_VERB_PATTERN}(?:鼠标)?(?:左键|右键|中键)(?:{_MOUSE_ANCHOR_CLICK_COUNT_PATTERN})?"
    rf")$"
)
_MOUSE_ANCHOR_MULTI_COUNT_RE = re.compile(r"两下|2下|两次|2次|二下|二次")
_MOUSE_ANCHOR_TRIPLE_COUNT_RE = re.compile(r"三下|3下|三次|3次")


def _mouse_click_action_from_tail(tail: str) -> tuple[str, int] | None:
    """解析相对屏幕锚点后面的纯点击动作,返回 (button, count);带其他宾语一律不接。"""
    text = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", tail or "")
    previous = None
    while previous != text:
        previous = text
        text = _MOUSE_ANCHOR_CLICK_CONNECTORS_RE.sub("", text)
    if not text:
        return None
    if text in ("右键", "鼠标右键", "右击"):
        return "right", 1
    if not _MOUSE_ANCHOR_CLICK_TAIL_RE.fullmatch(text):
        return None
    if "右键" in text or "右击" in text:
        button = "right"
    elif "中键" in text:
        button = "middle"
    else:
        button = "left"
    has_extra_count = bool(
        _MOUSE_ANCHOR_MULTI_COUNT_RE.search(text)
        or _MOUSE_ANCHOR_TRIPLE_COUNT_RE.search(text)
    )
    if ("双击" in text and re.search(r"两次|2次|二次", text)) or (
        "三击" in text and has_extra_count
    ):
        return None
    if "三击" in text:
        count = 3
    elif "双击" in text:
        count = 2
    elif _MOUSE_ANCHOR_TRIPLE_COUNT_RE.search(text):
        count = 3
    elif _MOUSE_ANCHOR_MULTI_COUNT_RE.search(text):
        count = 2
    else:
        count = 1
    return button, count


def _match_mouse_position_anchor(compact: str) -> tuple[str, str] | None:
    """返回命中的 (锚点名, 锚点词);同一位置按最长词优先,避免“左边缘”被“左边”截断。"""
    best: tuple[str, str] | None = None
    for anchor, words in _MOUSE_POSITION_ANCHORS:
        for word in words:
            if word in compact and (best is None or len(word) > len(best[1])):
                best = (anchor, word)
    return best


# 方向选屏短语(方向词必须在前,如“左边屏幕/右侧显示器/上面那块屏”);
# “屏幕右边”是当前屏右边缘,不能被它匹配。
_DISPLAY_DIRECTION_SELECTOR_RE = re.compile(
    r"(?<![一两二三四五六七八九十0-9])(?:最)?(?P<dir>左|右|上|下)(?:边|侧|面|方)?的?"
    r"(?:(?:那|这)(?:一)?(?:块|台|个))?(?:屏幕|显示器|屏)的?"
)
_SCREEN_ANCHOR_SCOPE_NOISE_RE = re.compile(
    r"(?:主屏幕|副屏幕|主显示器|副显示器|第二块屏|第二显示器|另一块屏|另一个屏|"
    r"主屏|副屏|第二屏|显示器|屏幕上|屏幕里|屏幕中|屏幕|区域|位置|地方|的)"
)
_SCREEN_ANCHOR_SUBJECT_RE = re.compile(r"^(?:鼠标|光标|指针)")
_SCREEN_ANCHOR_RELOCATION_RE = re.compile(
    r"^(?:移动到|移动至|挪动到|挪动至|移到|挪到|挪至|放到|放在|放至|移至|移去|移回|移往|移向|"
    r"挪往|挪去|挪回|移进|移上|摆到|放回|回到|回至|去到|去至|去往|去|到达|到|走到|走至|走向|走|"
    r"定位到|定位在|定位|悬停在|悬停到|停在|停到|停留在|停留到)"
)


def _screen_anchor_relocation_spec(goal: str) -> tuple[str, tuple[str, int] | None] | None:
    """识别“移到屏幕中间/挪到屏幕右上角/回到屏幕中间”这类无主语绝对定位。

    必须自带屏幕范围且以位移动词开头,窗口/桌面/具名控件口令不抢;锚点后只接纯点击动作。
    """
    compact = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", _compact_goal_text(goal))
    compact = compact[:-1] if compact.endswith("吗") else compact
    if not compact or len(compact) > 60:
        return None
    if "屏" not in compact and "显示器" not in compact:
        return None
    if "窗口" in compact or "桌面" in compact:
        return None
    if _MOUSE_GOAL_NOISE_RE.search(compact) or _MOUSE_GOAL_OTHER_TARGET_RE.search(compact):
        return None
    stripped = _strip_action_connectors(_strip_polite_prefixes(compact))
    while stripped.startswith(("在", "于")) and len(stripped) > 1:
        stripped = stripped[1:]
    verb_match = _SCREEN_ANCHOR_RELOCATION_RE.match(stripped)
    if not verb_match:
        return None
    remainder = stripped[verb_match.end() :]
    # 方向选屏短语先摘掉,避免“左边屏幕右边”里的方向词抢在锚点“右边”前命中。
    remainder = _DISPLAY_DIRECTION_SELECTOR_RE.sub("", remainder)
    matched = _match_mouse_position_anchor(remainder)
    if matched is None:
        return None
    anchor, word = matched
    position = remainder.find(word)
    if position < 0:
        return None
    before = _SCREEN_ANCHOR_SCOPE_NOISE_RE.sub("", remainder[:position])
    if before:
        return None
    tail = _SCREEN_ANCHOR_SCOPE_NOISE_RE.sub("", remainder[position + len(word) :])
    tail = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub(
        "", _strip_action_connectors(tail)
    )
    while tail.startswith(("在", "于")) and len(tail) > 1:
        tail = tail[1:]
    if not tail:
        return anchor, None
    click = _mouse_click_action_from_tail(tail)
    if click is None:
        return None
    return anchor, click


def _screen_anchor_click_spec(goal: str) -> tuple[str, str, int] | None:
    """识别“点击屏幕中间/双击屏幕左上角/在屏幕中间点一下”这类无鼠标主语的锚点点击。

    只接纯点击动作;带窗口/桌面/具名按钮或额外动作一律不抢,避免把“点击屏幕上的按钮”
    误当成点击屏幕中心。复用既有 mouse_click 与屏幕布局,不另建动作通道。
    """
    compact = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", _compact_goal_text(goal))
    compact = compact[:-1] if compact.endswith("吗") else compact
    if not compact or len(compact) > 60:
        return None
    if "屏" not in compact and "显示器" not in compact:
        return None
    if "窗口" in compact or "桌面" in compact:
        return None
    if _MOUSE_GOAL_NOISE_RE.search(compact) or _MOUSE_GOAL_OTHER_TARGET_RE.search(compact):
        return None
    stripped = _strip_action_connectors(_strip_polite_prefixes(compact))
    while stripped.startswith(("在", "于")) and len(stripped) > 1:
        stripped = stripped[1:]
    # 先摘方向选屏短语,使“点击左边屏幕右边”按“右边”锚点解析且不残留“左边”。
    stripped = _DISPLAY_DIRECTION_SELECTOR_RE.sub("", stripped)
    matched = _match_mouse_position_anchor(stripped)
    if matched is None:
        return None
    anchor, word = matched
    position = stripped.find(word)
    if position < 0:
        return None
    leftover = stripped[:position] + stripped[position + len(word) :]
    leftover = _SCREEN_ANCHOR_SCOPE_NOISE_RE.sub("", leftover)
    leftover = _SCREEN_ANCHOR_SUBJECT_RE.sub("", leftover)
    leftover = _strip_action_connectors(leftover)
    while leftover.startswith(("在", "于")) and len(leftover) > 1:
        leftover = leftover[1:]
    click = _mouse_click_action_from_tail(leftover)
    if click is None:
        return None
    return anchor, click[0], click[1]


def _parse_relative_mouse_number(raw: str) -> int | None:
    """把阿拉伯数字或“五十/一百二十/两千”这类口语数字换算成整数。"""
    text = (raw or "").strip()
    if not text:
        return None
    if text.isdigit():
        return int(text)
    total = 0
    current = 0
    for char in text:
        if char in _RELATIVE_MOUSE_CN_DIGITS:
            current = _RELATIVE_MOUSE_CN_DIGITS[char]
        elif char in _RELATIVE_MOUSE_CN_UNITS:
            unit = _RELATIVE_MOUSE_CN_UNITS[char]
            total += (current or 1) * unit
            current = 0
        else:
            return None
    return total + current


def _mouse_relative_move(goal: str) -> tuple[int, int, str, bool] | None:
    """识别“鼠标向右移动50像素/往左挪一点”这类相对光标位移,返回 (dx, dy, 方位词, 是否明确像素数)。

    不传绝对坐标、不依赖屏幕分辨率或截图 OCR:直接复用既有 mouse_move 的
    absolute=false 相对位移模式。带“到/屏幕/角落/点击/拖拽”等绝对目标或复合动作的
    口令不在这里抢,仍交回原桌面快判链路。
    """
    compact = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", _compact_goal_text(goal))
    if not compact or len(compact) > 60:
        return None
    side_shift = re.fullmatch(
        r"(?:把|将)?(?:我的|我)?(?:鼠标|光标|指针)(?:光标|指针|箭头)?"
        r"(?:移到|移动到|挪到|挪动到|挪至)(?P<dir>[上下左右])(?:边|面|侧|方向)?"
        r"(?:一点|一点儿|一些|一下|点儿)",
        compact,
    )
    if side_shift is not None:
        direction = side_shift.group("dir")
        sign_x, sign_y = _RELATIVE_MOUSE_SIGNS[direction]
        magnitude = _RELATIVE_MOUSE_DEFAULT_PX
        return sign_x * magnitude, sign_y * magnitude, direction, False
    if _MOUSE_GOAL_NOISE_RE.search(compact) or _MOUSE_GOAL_OTHER_TARGET_RE.search(compact):
        return None
    if any(word in compact for word in ("桌面", "窗口", "边缘", "中间", "中心", "到")):
        return None
    if re.search(
        r"点击|点一下|双击|右击|右键|单击|拖|滚|按|输入|粘贴|复制|删除|打开|关闭|"
        r"最小化|最大化|截图|截屏|标注|然后|接着",
        compact,
    ):
        return None
    stripped = _strip_polite_prefixes(compact)
    changed = True
    while changed and stripped:
        changed = False
        for prefix in ("把", "将", "我的", "我"):
            if stripped.startswith(prefix) and len(stripped) > len(prefix):
                stripped = stripped[len(prefix) :]
                changed = True
    subject = _RELATIVE_MOUSE_SUBJECT_RE.match(stripped)
    if not subject:
        # 口语常省略“鼠标”主语，如“向右移动50像素/往左挪一点”；
        # 只接受明确方向+位移的口令，带宾语、点击或拖拽的句子仍不在这里抢。
        if _RELATIVE_MOUSE_SUBJECT_RE.search(stripped):
            return None
        return _parse_relative_mouse_vector(stripped)
    return _parse_relative_mouse_vector(stripped[subject.end() :])


def _parse_relative_mouse_vector(rest: str) -> tuple[int, int, str, bool] | None:
    """解析“向右移50像素/往左上角挪一点”这类方向位移片段,返回 (dx,dy,方位,是否明确像素)。"""
    if not rest:
        return None
    side_shift = re.fullmatch(
        r"(?:移到|移动到|挪到|挪动到|挪至)(?P<dir>[上下左右])(?:边|面|侧|方向)?"
        r"(?P<fuzzy>一点|一点儿|一些|一下|点儿)",
        rest,
    )
    if side_shift is not None:
        direction = side_shift.group("dir")
        sign_x, sign_y = _RELATIVE_MOUSE_SIGNS[direction]
        magnitude = _RELATIVE_MOUSE_DEFAULT_PX
        return sign_x * magnitude, sign_y * magnitude, direction, False
    direction_match = _RELATIVE_MOUSE_MOVE_RE.match(rest)
    if not direction_match:
        return None
    direction_raw = str(direction_match.group("pre") or direction_match.group("post") or "")
    had_corner = direction_raw.endswith("角")
    had_screen = bool(direction_match.group("screen"))
    direction = direction_raw[:-1] if had_corner else direction_raw
    if direction not in _RELATIVE_MOUSE_SIGNS:
        return None
    tail = str(direction_match.group("tail") or "")
    if not tail:
        return None
    tail_match = _RELATIVE_MOUSE_TAIL_RE.match(tail)
    if not tail_match or not any(
        tail_match.group(name) for name in ("verb", "amount", "fuzzy")
    ):
        return None
    raw_amount = tail_match.group("amount")
    if raw_amount:
        magnitude = _parse_relative_mouse_number(raw_amount)
        if magnitude is None or not (1 <= magnitude <= _RELATIVE_MOUSE_MAX_PX):
            return None
        explicit = True
    else:
        magnitude = _RELATIVE_MOUSE_DEFAULT_PX
        explicit = False
    # “往右上角移50像素/一点”“往屏幕右边挪一点”是相对位移;没有距离的角落/整边仍是绝对定位。
    has_fuzzy = bool(
        tail_match.group("fuzzy")
        or re.search(r"一点|一点儿|一些|一下|点儿|一挪|一移|一动|了挪|了动|了移", tail)
    )
    if (had_corner or had_screen) and not explicit and not has_fuzzy:
        return None
    sign_x, sign_y = _RELATIVE_MOUSE_SIGNS[direction]
    dx = sign_x * magnitude
    dy = sign_y * magnitude
    if dx == 0 and dy == 0:
        return None
    return dx, dy, direction, explicit


_SCROLL_DIRECTION_RE = re.compile(
    r"滚轮(?:向|往|朝)?(?P<wheel>[上下左右])(?:边|面|侧|方)?(?:滚动|滚)?"
    r"|滚轮(?:向|往|朝)?(?P<fw>[前后])(?:滚动|滚)?"
    r"|(?:向|往|朝)?(?P<pre>[上下左右])(?:边|面|侧|方)?(?:滑动|滑|推动|推|拨动|拨|滚动|滚|划动|划|拉动|拉)"
    r"|滚(?:向|往|朝)?(?P<post>[上下左右])(?:边|面|侧|方)?(?:去)?"
    r"|(?P<verb2>推|拉|划)(?P<post2>[上下])(?:去|来)"
)
_SCROLL_LEFTOVER_NUMBER_RE = re.compile(
    r"[0-9零〇一二两三四五六七八九十百千]+(?:个)?(?:格|行|次|下|页|像素)?"
)
_SCROLL_COUNT_RE = re.compile(
    r"([0-9]+|[零〇一二两三四五六七八九十百千]+)(?:个)?(?:格|行|次|下|页|像素)?"
)
_SCROLL_FILLER_TOKENS = (
    "少一点",
    "稍微",
    "轻轻",
    "略微",
    "快速",
    "迅速",
    "慢速",
    "缓缓",
    "慢慢",
    "用力",
    "微微",
    "微微地",
    "横着",
    "竖着",
    "横向",
    "纵向",
    "鼠标",
    "光标",
    "指针",
    "滚轮",
    "滑轮",
    "页面",
    "网页",
    "整页",
    "一整页",
    "整个页面",
    "屏幕",
    "内容",
    "画面",
    "文档",
    "列表",
    "界面",
    "把",
    "将",
    "的",
    "滚动",
    "滚",
    "拨动",
    "拨",
    "滑动",
    "滑",
    "调",
    "推",
    "翻",
    "翻动",
    "边",
    "面",
    "侧",
    "一下",
    "一点点",
    "一点",
    "一点儿",
    "一些",
    "很多",
    "一大截",
    "一大段",
    "一截",
    "一段",
    "一会儿",
    "一会",
    "点儿",
    "一圈",
    "1圈",
    "一屏",
    "整屏",
    "一整屏",
    "整个",
    "整",
    "个",
    "半屏",
    "半页",
    "半格",
    "屏",
)


def _mouse_wheel_goal(goal: str) -> tuple[int, int, str, int] | None:
    """识别“向下滚动3格/往上滚两下/滚轮往下滚”等纯滚轮口令。

    与端侧 desktop_quick_commands 同口径:方向分上下左右,数量默认 3 格、
    一屏/整屏 6 格、半屏 3 格、一下/一点 1 格,上限 20 格;带窗口/具名对象、
    滚动到底/顶或复合动作的口令不抢,仍交回原桌面快判链路。
    """
    compact = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", _compact_goal_text(goal))
    compact = compact[:-1] if compact.endswith("吗") else compact
    if not compact or len(compact) > 60:
        return None
    if _MOUSE_GOAL_NOISE_RE.search(compact) or _MOUSE_GOAL_OTHER_TARGET_RE.search(compact):
        return None
    if "到" in compact or any(word in compact for word in ("底部", "顶部", "底端", "顶端", "最底", "最顶")):
        return None
    stripped = _strip_action_connectors(_strip_polite_prefixes(compact))
    flip_half = re.fullmatch(
        r"^(?:把|将)?(?:整个)?(?:页面|网页|屏幕|内容|画面|文档|列表|界面)?"
        r"(?:向|往|朝)?(?P<dir>[上下])(?:边|面|侧|方)?翻半(?:个)?(?:屏幕|屏)",
        stripped,
    )
    flip_full = re.fullmatch(
        r"^(?:把|将)?(?:整个)?(?:页面|网页|屏幕|内容|画面|文档|列表|界面)?"
        r"(?:向|往|朝)?(?P<dir>[上下])(?:边|面|侧|方)?翻"
        r"(?:一整(?:个)?(?:屏幕|屏)|一(?:个)?(?:屏幕|屏)|整(?:个)?(?:屏幕|屏)|一屏)",
        stripped,
    )
    flip_whole = re.fullmatch(
        r"^(?:把|将)?(?:(?:整个)?(?:页面|网页|屏幕|内容|画面|文档|列表|界面)|整页|一整页)"
        r"(?:向|往|朝)?(?P<dir>[上下])(?:边|面|侧|方)?翻"
        r"(?:一整(?:个)?(?:屏幕|屏)|一(?:个)?(?:屏幕|屏)|整(?:个)?(?:屏幕|屏)|一屏)?",
        stripped,
    )
    flip_screen = flip_half or flip_full or flip_whole
    direction_match = None if flip_screen is not None else _SCROLL_DIRECTION_RE.search(stripped)
    if flip_screen is not None:
        direction = flip_screen.group("dir")
        leftover = ""
    elif direction_match is None:
        has_screen_unit = re.search(
            r"半(?:个)?(?:屏幕|屏)|一整(?:个)?(?:屏幕|屏)|整屏|"
            r"(?:[0-9]+|[零〇一二两三四五六七八九十]+)(?:个)?(?:屏幕|屏)",
            stripped,
        )
        has_count = _SCROLL_COUNT_RE.search(stripped)
        starts_roll_device = bool(
            re.match(
                r"^(?:把|将)?(?:(?:鼠标|光标|指针)?(?:滚轮|滑轮)|鼠标)(?:滚|滚动)",
                stripped,
            )
        )
        starts_page_roll = bool(re.match(r"^(?:把|将)?(?:页面|网页)?(?:滚|滚动)", stripped))
        if not (
            (starts_page_roll and has_screen_unit)
            or (starts_roll_device and has_count)
        ):
            return None
        direction = "下"
        leftover = stripped
    else:
        direction = str(
            direction_match.group("wheel")
            or direction_match.group("fw")
            or direction_match.group("pre")
            or direction_match.group("post")
            or direction_match.group("post2")
            or ""
        )
        direction = {"前": "上", "后": "下"}.get(direction, direction)
        if direction not in ("上", "下", "左", "右"):
            return None
        leftover = stripped[: direction_match.start()] + stripped[direction_match.end() :]
    for token in _SCROLL_FILLER_TOKENS:
        leftover = leftover.replace(token, "")
    leftover = _SCROLL_LEFTOVER_NUMBER_RE.sub("", leftover)
    if leftover:
        return None
    if re.search(r"半(?:个)?(?:屏幕|屏|页|页面)", stripped):
        notches = 3
    elif flip_full is not None or flip_whole is not None:
        notches = 6
    elif "半格" in stripped:
        notches = 1
    elif re.search(r"一圈|1圈", stripped):
        notches = 6
    else:
        screen_match = re.search(
            r"(?P<num>[0-9]+|[零〇一二两三四五六七八九十]+)(?:个)?(?:屏幕|屏)",
            stripped,
        )
        if screen_match:
            magnitude = _parse_relative_mouse_number(screen_match.group("num"))
            if magnitude is None or magnitude <= 0:
                return None
            notches = min(magnitude * 6, 20)
        elif re.search(r"一整(?:个)?(?:屏幕|屏)|整屏", stripped):
            notches = 6
        elif re.search(r"很多|一大截|一大段", stripped):
            notches = 6
        else:
            count_match = _SCROLL_COUNT_RE.search(stripped)
            if count_match:
                magnitude = _parse_relative_mouse_number(count_match.group(1))
                if magnitude is None or magnitude <= 0:
                    return None
                notches = min(magnitude, 20)
            else:
                notches = 3
    if direction == "上":
        return 0, notches, "上", notches
    if direction == "下":
        return 0, -notches, "下", notches
    if direction == "左":
        return -notches, 0, "左", notches
    return notches, 0, "右", notches


def _relative_mouse_reply(relative: tuple[int, int, str, bool]) -> str:
    """相对鼠标位移的统一口语回执(既有执行与投机提交共用一份)。"""
    dx, dy, direction, explicit = relative
    magnitude = max(abs(dx), abs(dy))
    return (
        f"好了，把鼠标往{direction}移了{magnitude}像素。"
        if explicit
        else f"好了，把鼠标往{direction}挪了一点。"
    )


def _mouse_wheel_reply(wheel: tuple[int, int, str, int]) -> str:
    """滚轮口令的统一口语回执(既有执行与投机提交共用一份)。"""
    _dx, _dy, direction, notches = wheel
    if notches == 1:
        return f"好了，滚轮往{direction}滚了一下。"
    return f"好了，滚轮往{direction}滚了{notches}格。"


_REVERSIBLE_PARTIAL_BANNED_RE = re.compile(
    r"什么|怎么|为什么|为啥|哪|吗|点击|点开|双击|右击|拖|打开|关闭|删除|最小化|最大化|"
    r"截图|截屏|标注|输入|粘贴|复制|桌面|中间|中心|角落|屏幕|显示器|任务栏"
)
_MOUSE_PARTIAL_SUBJECT_RE = re.compile(
    r"^(?:把|将)?(?:我的|我)?(?:鼠标|光标|指针)(?:光标|指针|箭头)?(?P<rest>.*)$"
)
_WINDOW_PARTIAL_SUBJECT_RE = re.compile(
    r"^(?:把|将|让)?(?:(?:当前|这个|现在这个|当前活动|活动|我的)?窗口)(?P<rest>.*)$"
)
_MOUSE_PARTIAL_DIR_RE = re.compile(
    r"^(?:(?:移动|平移|移|挪动|挪|走|动|去|到|向|往|朝|网)(?:到|向|往|朝)?)?"
    r"(?P<dir>右上|右下|左上|左下|右|左|上|下)(?:方向|方|边|面|侧|角)?(?P<tail>.*)$"
)
_PARTIAL_MOUSE_TAIL_RE = re.compile(
    r"^(?:(?:移动|平移|移|挪动|挪|走|动|推|拉|过去|去|到|了|啊|呀|吧|嘛|哈|呗|"
    r"一点|一点儿|一点点|一些|点儿|一下|一挪动|一挪|一移|一动|就行|就好))*$"
)


def _parse_partial_translation(rest: str) -> tuple[str, int, int, bool] | None:
    """解析“往右/向右移50像素/挪一点”这类相对位移前缀(鼠标与窗口共用)。

    返回 (方向, dx, dy, 是否明确像素数);前缀没给数量时先用默认 80 像素探路。
    """
    dir_match = _MOUSE_PARTIAL_DIR_RE.match(rest)
    if dir_match is None:
        return None
    direction = dir_match.group("dir")
    tail = dir_match.group("tail")
    explicit = False
    magnitude: int | None = None
    unit_match = re.search(
        r"(?P<num>[0-9]+|[零〇一二两三四五六七八九十百千]+)(?:个)?(?:像素|px)",
        tail,
        re.IGNORECASE,
    )
    if unit_match is not None:
        magnitude = _parse_relative_mouse_number(unit_match.group("num"))
        explicit = True
        tail = tail[: unit_match.start()] + tail[unit_match.end() :]
    else:
        digits_match = re.search(r"[0-9]+", tail)
        if digits_match is not None:
            magnitude = _parse_relative_mouse_number(digits_match.group(0))
            explicit = True
            tail = tail[: digits_match.start()] + tail[digits_match.end() :]
    if explicit and (magnitude is None or not (1 <= magnitude <= _RELATIVE_MOUSE_MAX_PX)):
        return None
    if not _PARTIAL_MOUSE_TAIL_RE.fullmatch(tail):
        return None
    sign_x, sign_y = _RELATIVE_MOUSE_SIGNS.get(direction, (0, 0))
    if sign_x == 0 and sign_y == 0:
        return None
    final_magnitude = magnitude if magnitude is not None else _RELATIVE_MOUSE_DEFAULT_PX
    return direction, sign_x * final_magnitude, sign_y * final_magnitude, explicit


def _is_reversible_window_action(action: dict[str, Any]) -> bool:
    """只有 move_window 的相对位移/缩放(dx/dy/dw/dh)可先行并反向抵消。"""
    if not isinstance(action, dict) or action.get("action") != "move_window":
        return False
    if not set(action).issubset({"action", "dx", "dy", "dw", "dh"}):
        return False
    changed = False
    for key in ("dx", "dy", "dw", "dh"):
        if key not in action:
            continue
        value = action[key]
        if isinstance(value, bool) or not isinstance(value, int):
            return False
        if value == 0:
            continue
        if abs(value) > _RELATIVE_MOUSE_MAX_PX:
            return False
        changed = True
    return changed


_WINDOW_MAXIMIZE_PHRASE_RE = re.compile(
    r"^(?:(?:把|将|让)?(?:(?:当前|这个|现在这个|当前活动|活动|我的)?窗口)"
    r"(?:最大化|放到最大|变成最大|撑满|铺满)"
    r"|(?:最大化|放到最大|变成最大|撑满|铺满)(?:(?:当前|这个|现在这个|当前活动|活动|我的)?窗口))$"
)
_WINDOW_RESTORE_PHRASE_RE = re.compile(
    r"^(?:(?:把|将|让)?(?:(?:当前|这个|现在这个|当前活动|活动|我的)?窗口)"
    r"(?:还原|恢复|还原到原来|恢复原样|取消最大化|退出最大化)"
    r"|(?:还原|恢复)(?:(?:当前|这个|现在这个|当前活动|活动|我的)?窗口)"
    r"|(?:取消最大化|退出最大化)(?:(?:当前|这个|现在这个|当前活动|活动|我的)?窗口)?)$"
)


def _window_toggle_intent(goal: str, *, allow_prefix: bool = False) -> dict[str, Any] | None:
    """识别“窗口最大化/还原窗口”这类可切换窗口状态的口令。

    只有运行时能从桌面端读到明确的最大化状态时才先行;回滚按原始状态切回。
    allow_prefix=True 仅放行“窗口最大/窗口还原”这类足够明确的前缀。
    """
    compact = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", _compact_goal_text(goal))
    if not compact or len(compact) > 40:
        return None
    stripped = _strip_polite_prefixes(compact)
    if _WINDOW_MAXIMIZE_PHRASE_RE.fullmatch(stripped):
        return {
            "kind": "window_maximize",
            "maximized": True,
            "explicit": True,
            "provisional": False,
            "reply": "好了，把窗口最大化了。",
        }
    if _WINDOW_RESTORE_PHRASE_RE.fullmatch(stripped):
        return {
            "kind": "window_maximize",
            "maximized": False,
            "explicit": True,
            "provisional": False,
            "reply": "好了，把窗口还原了。",
        }
    if allow_prefix:
        if re.fullmatch(r"(?:把|将|让)?(?:(?:当前|这个|现在这个|我的)?窗口)最大", stripped):
            return {
                "kind": "window_maximize",
                "maximized": True,
                "explicit": False,
                "provisional": True,
                "reply": "",
            }
        if re.fullmatch(r"(?:把|将|让)?(?:(?:当前|这个|现在这个|我的)?窗口)还原", stripped):
            return {
                "kind": "window_maximize",
                "maximized": False,
                "explicit": False,
                "provisional": True,
                "reply": "",
            }
    return None


_WINDOW_PLACE_ANCHORS = frozenset(
    {"left", "right", "top", "bottom", "top-left", "top-right", "bottom-left", "bottom-right"}
)


def _is_reversible_window_place(action: dict[str, Any]) -> bool:
    """只收纯贴边/贴角/居中且不改窗口大小的 move_window 口令(回滚用原始绝对边界还原)。"""
    if not isinstance(action, dict) or action.get("action") != "move_window":
        return False
    keys = set(action) - {"action"}
    if keys == {"anchor"}:
        return isinstance(action.get("anchor"), str) and action["anchor"] in _WINDOW_PLACE_ANCHORS
    if keys == {"center"}:
        return action.get("center") is True
    return False


def _window_topmost_intent(goal: str) -> dict[str, Any] | None:
    """识别“窗口置顶/取消置顶”这类可切换置顶状态的口令(需运行时读到 topmost)。

    复用后方 _window_move_goal 已有的置顶短语表与正则单源,不另造第二套解析。
    """
    compact = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", _compact_goal_text(goal))
    compact = _strip_polite_prefixes(compact)
    compact = _strip_action_connectors(compact)
    compact = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", compact)
    if not compact or len(compact) > 40:
        return None
    if any(word in compact for word in ("然后", "接着", "顺便", "并且", "同时", "还有")):
        return None
    if compact in _WINDOW_TOPMOST_ON or _WINDOW_TOPMOST_ON_RE.fullmatch(compact):
        return {
            "kind": "window_topmost",
            "topmost": True,
            "explicit": True,
            "provisional": False,
            "reply": "好了，把窗口置顶了。",
        }
    if compact in _WINDOW_TOPMOST_OFF or _WINDOW_TOPMOST_OFF_RE.fullmatch(compact):
        return {
            "kind": "window_topmost",
            "topmost": False,
            "explicit": True,
            "provisional": False,
            "reply": "好了，取消窗口置顶了。",
        }
    return None


def _partial_reversible_intent(goal: str) -> dict[str, Any] | None:
    """识别还没说完的可逆口令前缀(只用于投机先行执行,范围很窄)。

    只接鼠标相对位移、窗口相对平移和滚轮滚动;遇到疑问、复合动作或不可逆词
    直接放弃,前缀里没出现的数量先用保守临时值(默认 80 像素、滚轮先 1 格),
    等最终转写再按真实目标补齐或回滚。
    """
    compact = _compact_goal_text(goal)
    compact = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", compact)
    if not compact or len(compact) > 60:
        return None
    toggle_prefix = _window_toggle_intent(goal, allow_prefix=True)
    if toggle_prefix is not None:
        return toggle_prefix
    if _REVERSIBLE_PARTIAL_BANNED_RE.search(compact):
        return None
    stripped = _strip_action_connectors(_strip_polite_prefixes(compact))

    mouse_match = _MOUSE_PARTIAL_SUBJECT_RE.match(stripped)
    if mouse_match is not None:
        parsed = _parse_partial_translation(mouse_match.group("rest"))
        if parsed is None:
            return None
        direction, dx, dy, explicit = parsed
        return {
            "kind": "mouse_move",
            "dx": dx,
            "dy": dy,
            "direction": direction,
            "explicit": explicit,
            "provisional": True,
        }

    window_match = _WINDOW_PARTIAL_SUBJECT_RE.match(stripped)
    if window_match is not None:
        parsed = _parse_partial_translation(window_match.group("rest"))
        if parsed is None:
            return None
        direction, dx, dy, explicit = parsed
        return {
            "kind": "window_move",
            "dx": dx,
            "dy": dy,
            "dw": 0,
            "dh": 0,
            "direction": direction,
            "explicit": explicit,
            "provisional": True,
        }

    if not re.search(r"滚轮|滑轮|滚动|滚|滑动|滑|翻", stripped):
        return None
    direction_match = _SCROLL_DIRECTION_RE.search(stripped)
    if direction_match is None:
        return None
    direction = str(
        direction_match.group("wheel")
        or direction_match.group("fw")
        or direction_match.group("pre")
        or direction_match.group("post")
        or direction_match.group("post2")
        or ""
    )
    direction = {"前": "上", "后": "下"}.get(direction, direction)
    if direction not in ("上", "下", "左", "右"):
        return None
    leftover = stripped[: direction_match.start()] + stripped[direction_match.end() :]
    for token in _SCROLL_FILLER_TOKENS:
        leftover = leftover.replace(token, "")
    count_match = _SCROLL_COUNT_RE.search(stripped)
    notches: int | None = None
    if count_match is not None:
        parsed = _parse_relative_mouse_number(count_match.group(1))
        if parsed is not None and parsed > 0:
            notches = min(parsed, 20)
    leftover = _SCROLL_LEFTOVER_NUMBER_RE.sub("", leftover)
    if leftover:
        return None
    provisional_notches = notches if notches is not None else 1
    if direction == "上":
        dx, dy = 0, provisional_notches
    elif direction == "下":
        dx, dy = 0, -provisional_notches
    elif direction == "左":
        dx, dy = -provisional_notches, 0
    else:
        dx, dy = provisional_notches, 0
    return {
        "kind": "mouse_scroll",
        "dx": dx,
        "dy": dy,
        "direction": direction,
        "notches": provisional_notches,
        "explicit": count_match is not None,
        "provisional": True,
    }


def reversible_desktop_intent(
    goal: str, *, allow_partial: bool = False
) -> dict[str, Any] | None:
    """返回可逆桌面动作的规范化意图(意图先行运行时唯一的解析入口)。

    完整口令复用 ``_mouse_relative_move`` / ``_mouse_wheel_goal`` /
    ``_window_move_goal`` 与 ``_window_toggle_intent`` 现有解析,窗口相对平移/缩放
    直接可逆,贴边/贴角/居中(不改大小)与最大化/还原、置顶/取消置顶需要运行时读到明确窗口状态
    且捕获原始边界后才先行并按原状态还原;
    ``allow_partial=True`` 时允许识别话还没说完的前缀,只用临时数量先做可回滚
    的先行执行。点击、拖拽、打开、关闭、窗口最小化/跨屏等不可逆
    或不可精确抵消动作永远不在这里放行。
    """
    clean = _normalize_text(goal)
    if not clean or len(clean) > MAX_GOAL_CHARS:
        return None
    compact = _compact_goal_text(clean)
    if not compact:
        return None
    toggle = _window_toggle_intent(clean)
    if toggle is not None:
        return toggle
    topmost = _window_topmost_intent(clean)
    if topmost is not None:
        return topmost
    relative = _mouse_relative_move(clean)
    if relative is not None:
        dx, dy, direction, explicit = relative
        return {
            "kind": "mouse_move",
            "dx": dx,
            "dy": dy,
            "direction": direction,
            "explicit": explicit,
            "provisional": False,
            "reply": _relative_mouse_reply(relative),
        }
    wheel = _mouse_wheel_goal(clean)
    if wheel is not None:
        dx, dy, direction, notches = wheel
        return {
            "kind": "mouse_scroll",
            "dx": dx,
            "dy": dy,
            "direction": direction,
            "notches": notches,
            "explicit": True,
            "provisional": False,
            "reply": _mouse_wheel_reply(wheel),
        }
    window = _window_move_goal(clean)
    if window is not None:
        action_payload, reply = window
        if _is_reversible_window_action(action_payload):
            return {
                "kind": "window_move",
                "dx": int(action_payload.get("dx") or 0),
                "dy": int(action_payload.get("dy") or 0),
                "dw": int(action_payload.get("dw") or 0),
                "dh": int(action_payload.get("dh") or 0),
                "direction": "",
                "explicit": True,
                "provisional": False,
                "reply": reply,
            }
        if _is_reversible_window_place(action_payload):
            return {
                "kind": "window_place",
                "anchor": str(action_payload.get("anchor") or ""),
                "center": bool(action_payload.get("center")),
                "explicit": True,
                "provisional": False,
                "reply": reply,
            }
    if not allow_partial:
        return None
    partial = _partial_reversible_intent(clean)
    if partial is not None:
        partial.setdefault("reply", "")
    return partial


_DRAG_BUTTON_PHRASE_RE = re.compile(
    r"(?:按住|按着|按下|按|用)?(?:鼠标)?(?:左键|右键|中键)"
)
_DRAG_FUZZY_RE = re.compile(r"一点|一点儿|一些|一下|点儿")
_ANCHOR_DRAG_CONNECTOR_RE = re.compile(r"拖动到|拖动至|拖到|拖至|拖向|拖往|拉到|拉至|拉向|拉往")
_ANCHOR_DRAG_LEADING_TOKENS = (
    "按住",
    "按着",
    "按下",
    "用",
    "在",
    "于",
    "从",
    "把",
    "将",
    "我的",
    "我",
    "鼠标",
    "光标",
    "指针",
    "左键",
    "右键",
    "中键",
    "主屏幕",
    "副屏幕",
    "主屏",
    "副屏",
    "主显示器",
    "副显示器",
    "第二块屏",
    "第二屏",
    "显示器",
    "屏幕",
    "的",
)


def _drag_button_from_text(text: str) -> str:
    if any(token in text for token in ("右键", "右击拖", "right drag", "right-drag")):
        return "right"
    if any(token in text for token in ("中键", "middle drag", "middle-drag")):
        return "middle"
    return "left"


def _strip_anchor_drag_leading_tokens(text: str) -> str:
    value = text
    changed = True
    while changed and value:
        changed = False
        for token in _ANCHOR_DRAG_LEADING_TOKENS:
            if value.startswith(token) and len(value) > len(token):
                value = value[len(token) :]
                changed = True
    return value


_DRAG_RELEASE_TAIL_RE = re.compile(
    r"(?:然后|再|最后|之后)?(?:并)?(?:把鼠标|鼠标)?(?:松开|松手|放开|抬手|放掉)(?:左键|右键|中键|鼠标|按键)?$"
)


def _strip_drag_release_tail(text: str) -> str:
    value = text
    while True:
        stripped = _DRAG_RELEASE_TAIL_RE.sub("", value)
        if stripped == value:
            return value
        value = stripped


def _anchor_drag_end(text: str) -> str | None:
    matched = _match_mouse_position_anchor(text)
    if matched is None:
        return None
    anchor, word = matched
    position = text.find(word)
    if position < 0:
        return None
    remainder = _SCREEN_ANCHOR_SCOPE_NOISE_RE.sub(
        "", text[:position] + text[position + len(word) :]
    )
    if remainder:
        return None
    return anchor


def _mouse_anchor_drag(goal: str) -> tuple[str, str, str] | None:
    """识别“从屏幕左上角拖到右下角”这类屏幕锚点拖拽,返回 (起点锚点,终点锚点,按键)。"""
    compact = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", _compact_goal_text(goal))
    compact = compact[:-1] if compact.endswith("吗") else compact
    compact = _strip_drag_release_tail(compact)
    if not compact or len(compact) > 60:
        return None
    if "屏" not in compact and "显示器" not in compact:
        return None
    if "窗口" in compact or "桌面" in compact:
        return None
    if _MOUSE_GOAL_NOISE_RE.search(compact) or _MOUSE_GOAL_OTHER_TARGET_RE.search(compact):
        return None
    if "拖" not in compact and "拉" not in compact:
        return None
    stripped = _DRAG_BUTTON_PHRASE_RE.sub(
        "", _strip_action_connectors(_strip_polite_prefixes(compact))
    )
    connector = _ANCHOR_DRAG_CONNECTOR_RE.search(stripped)
    if connector is not None:
        button = _drag_button_from_text(compact)
        source_text = _strip_anchor_drag_leading_tokens(stripped[: connector.start()])
        dest_text = _strip_anchor_drag_leading_tokens(stripped[connector.end() :])
    else:
        bare_drag = re.fullmatch(
            r"(?:拖动|拖拽|拖|拉)(?P<src>.+?)(?:到|至)(?P<dst>.+)", stripped
        )
        if bare_drag is None:
            return None
        button = _drag_button_from_text(compact)
        source_text = _strip_anchor_drag_leading_tokens(bare_drag.group("src"))
        dest_text = _strip_anchor_drag_leading_tokens(bare_drag.group("dst"))
    from_anchor = _anchor_drag_end(source_text)
    to_anchor = _anchor_drag_end(dest_text)
    if from_anchor is None or to_anchor is None or from_anchor == to_anchor:
        return None
    return from_anchor, to_anchor, button


def _mouse_relative_drag(goal: str) -> tuple[int, int, str, bool, str] | None:
    """识别“鼠标向右拖100像素/按住右键往左拖50像素”等相对拖拽,返回 (dx,dy,方位,是否明确像素,按键)。"""
    compact = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", _compact_goal_text(goal))
    compact = compact[:-1] if compact.endswith("吗") else compact
    compact = _strip_drag_release_tail(compact)
    if not compact or len(compact) > 60:
        return None
    if _MOUSE_GOAL_NOISE_RE.search(compact) or _MOUSE_GOAL_OTHER_TARGET_RE.search(compact):
        return None
    if any(word in compact for word in ("桌面", "窗口", "边缘", "中间", "中心", "到")):
        return None
    if re.search(r"点击|点一下|双击|滚|输入|粘贴|复制|删除|打开|关闭|截图|截屏", compact):
        return None
    if "拖" not in compact:
        return None
    button = _drag_button_from_text(compact)
    text = _strip_action_connectors(_strip_polite_prefixes(compact))
    text = _DRAG_BUTTON_PHRASE_RE.sub("", text)
    changed = True
    while changed and text:
        changed = False
        for token in ("按住", "按着", "按下", "把", "将", "我的", "我", "鼠标", "光标", "指针"):
            if text.startswith(token) and len(text) > len(token):
                text = text[len(token) :]
                changed = True
    if "左右" in text or "右左" in text or "上下" in text or "下上" in text:
        return None
    text = text.replace("拖动", "移").replace("拖拽", "移").replace("拖", "移")
    vector = _parse_relative_mouse_vector(text)
    if vector is None:
        return None
    dx, dy, direction, explicit = vector
    if not explicit and not _DRAG_FUZZY_RE.search(compact):
        return None
    return dx, dy, direction, explicit, button


_ANCHOR_RELATIVE_DRAG_REST_RE = re.compile(
    r"^(?:再|先|稍微|轻轻地)?"
    r"(?P<dir>(?:往|向|朝)?(?:右上|右下|左上|左下|右|左|上|下)(?:方向|方|边|面|角)?)"
    r"(?:拖动|拖拽|拖|拉)(?P<tail>.*)$"
)


def _mouse_anchor_relative_drag(
    goal: str,
) -> tuple[str, int, int, str, bool, str] | None:
    """识别“从屏幕右上角向下拖200像素/从中间往右拖300像素”等锚点起手相对拖拽。"""
    compact = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", _compact_goal_text(goal))
    compact = compact[:-1] if compact.endswith("吗") else compact
    compact = _strip_drag_release_tail(compact)
    if not compact or len(compact) > 60 or "拖" not in compact:
        return None
    if "窗口" in compact or "桌面" in compact:
        return None
    if _MOUSE_GOAL_NOISE_RE.search(compact) or _MOUSE_GOAL_OTHER_TARGET_RE.search(compact):
        return None
    if re.search(r"点击|点一下|双击|滚|输入|粘贴|复制|删除|打开|关闭|截图|截屏", compact):
        return None
    button = _drag_button_from_text(compact)
    text = _DRAG_BUTTON_PHRASE_RE.sub("", compact)
    text = _strip_action_connectors(text)
    changed = True
    while changed and text:
        changed = False
        for token in (
            "按住",
            "按着",
            "按下",
            "从",
            "由",
            "自",
            "把",
            "将",
            "在",
            "于",
            "我的",
            "我",
            "鼠标",
            "光标",
            "指针",
            "主屏幕",
            "副屏幕",
            "主显示器",
            "副显示器",
            "主屏",
            "副屏",
            "屏幕",
            "显示器",
        ):
            if text.startswith(token) and len(text) > len(token):
                text = text[len(token) :]
                changed = True
    if not text:
        return None
    matched: tuple[str, str] | None = None
    for anchor, words in _MOUSE_POSITION_ANCHORS:
        for word in words:
            if text.startswith(word) and (matched is None or len(word) > len(matched[1])):
                matched = (anchor, word)
    if matched is None:
        return None
    anchor, word = matched
    rest = text[len(word) :].strip()
    rest_match = _ANCHOR_RELATIVE_DRAG_REST_RE.fullmatch(rest)
    if rest_match is None:
        return None
    direction_part = rest_match.group("dir")
    tail = rest_match.group("tail")
    if not tail and not _DRAG_FUZZY_RE.search(rest):
        return None
    vector = _parse_relative_mouse_vector(f"{direction_part}移{tail}")
    if vector is None:
        return None
    dx, dy, direction, explicit = vector
    if dx == 0 and dy == 0:
        return None
    if not explicit and not _DRAG_FUZZY_RE.search(rest):
        return None
    return anchor, dx, dy, direction, explicit, button


_KEYBOARD_TAIL_PARTICLE_RE = re.compile(r"(?:一下|吧|呀|啊|嘛|呗|呢|哈|哦|喔)+$")
_KEYBOARD_HOTKEY_ALIASES: dict[str, tuple[tuple[str, ...], str]] = {
    "复制": (("Ctrl", "C"), "复制了"),
    "拷贝": (("Ctrl", "C"), "复制了"),
    "copy": (("Ctrl", "C"), "复制了"),
    "粘贴": (("Ctrl", "V"), "粘贴了"),
    "贴上": (("Ctrl", "V"), "粘贴了"),
    "paste": (("Ctrl", "V"), "粘贴了"),
    "剪切": (("Ctrl", "X"), "剪切了"),
    "剪下": (("Ctrl", "X"), "剪切了"),
    "cut": (("Ctrl", "X"), "剪切了"),
    "全选": (("Ctrl", "A"), "全选了"),
    "全部选中": (("Ctrl", "A"), "全选了"),
    "selectall": (("Ctrl", "A"), "全选了"),
    "全选页面": (("Ctrl", "A"), "全选了"),
    "全选当前页面": (("Ctrl", "A"), "全选了"),
    "选中页面全部内容": (("Ctrl", "A"), "全选了"),
    "复制选中内容": (("Ctrl", "C"), "复制了"),
    "复制选中的内容": (("Ctrl", "C"), "复制了"),
    "复制选中的文字": (("Ctrl", "C"), "复制了"),
    "剪切选中内容": (("Ctrl", "X"), "剪切了"),
    "剪切选中的内容": (("Ctrl", "X"), "剪切了"),
    "剪下选中内容": (("Ctrl", "X"), "剪切了"),
    "粘贴剪贴板内容": (("Ctrl", "V"), "粘贴了"),
    "粘贴剪贴板": (("Ctrl", "V"), "粘贴了"),
    "撤销": (("Ctrl", "Z"), "撤销了"),
    "撤回": (("Ctrl", "Z"), "撤销了"),
    "撤销上一步": (("Ctrl", "Z"), "撤销了"),
    "撤销刚才的操作": (("Ctrl", "Z"), "撤销了"),
    "撤回上一步": (("Ctrl", "Z"), "撤销了"),
    "undo": (("Ctrl", "Z"), "撤销了"),
    "重做": (("Ctrl", "Y"), "重做了"),
    "恢复": (("Ctrl", "Y"), "重做了"),
    "重做上一步": (("Ctrl", "Y"), "重做了"),
    "重做刚才的操作": (("Ctrl", "Y"), "重做了"),
    "redo": (("Ctrl", "Y"), "重做了"),
    "保存": (("Ctrl", "S"), "保存了"),
    "保存当前网页": (("Ctrl", "S"), "保存了"),
    "保存当前页面": (("Ctrl", "S"), "保存了"),
    "保存这个网页": (("Ctrl", "S"), "保存了"),
    "另存网页": (("Ctrl", "Shift", "S"), "打开另存为了"),
    "另存当前网页": (("Ctrl", "Shift", "S"), "打开另存为了"),
    "另存当前页面": (("Ctrl", "Shift", "S"), "打开另存为了"),
    "保存网页": (("Ctrl", "S"), "保存了"),
    "save": (("Ctrl", "S"), "保存了"),
    "新建": (("Ctrl", "N"), "新建了"),
    "new": (("Ctrl", "N"), "新建了"),
    "查找": (("Ctrl", "F"), "打开查找了"),
    "查找页面内容": (("Ctrl", "F"), "打开查找了"),
    "在页面里找内容": (("Ctrl", "F"), "打开查找了"),
    "页面里查找": (("Ctrl", "F"), "打开查找了"),
    "打开查找": (("Ctrl", "F"), "打开查找了"),
    "替换": (("Ctrl", "H"), "打开替换了"),
    "查找替换": (("Ctrl", "H"), "打开替换了"),
    "打开替换": (("Ctrl", "H"), "打开替换了"),
    "替换内容": (("Ctrl", "H"), "打开替换了"),
    "find": (("Ctrl", "F"), "打开查找了"),
    "打印": (("Ctrl", "P"), "打印了"),
    "打印页面": (("Ctrl", "P"), "打印了"),
    "打印当前页面": (("Ctrl", "P"), "打印了"),
    "打印当前网页": (("Ctrl", "P"), "打印了"),
    "print": (("Ctrl", "P"), "打印了"),
    "另存为": (("Ctrl", "Shift", "S"), "打开另存为了"),
    "保存为": (("Ctrl", "Shift", "S"), "打开另存为了"),
    "saveas": (("Ctrl", "Shift", "S"), "打开另存为了"),
    "打开文件": (("Ctrl", "O"), "打开文件了"),
    "openfile": (("Ctrl", "O"), "打开文件了"),
    "打开无痕窗口": (("Ctrl", "Shift", "N"), "打开无痕窗口了"),
    "新建无痕窗口": (("Ctrl", "Shift", "N"), "打开无痕窗口了"),
    "打开隐身窗口": (("Ctrl", "Shift", "N"), "打开无痕窗口了"),
    "打开无痕浏览窗口": (("Ctrl", "Shift", "N"), "打开无痕窗口了"),
    "无痕窗口": (("Ctrl", "Shift", "N"), "打开无痕窗口了"),
    "隐身窗口": (("Ctrl", "Shift", "N"), "打开无痕窗口了"),
    "新建窗口": (("Ctrl", "N"), "新建窗口了"),
    "新窗口": (("Ctrl", "N"), "新建窗口了"),
    "打开新窗口": (("Ctrl", "N"), "新建窗口了"),
    "打开一个新窗口": (("Ctrl", "N"), "新建窗口了"),
    "新开一个窗口": (("Ctrl", "N"), "新建窗口了"),
    "newwindow": (("Ctrl", "N"), "新建窗口了"),
    "opennewindow": (("Ctrl", "N"), "新建窗口了"),
    "opennewwindow": (("Ctrl", "N"), "新建窗口了"),
    "地址栏": (("Ctrl", "L"), "聚焦地址栏了"),
    "聚焦地址栏": (("Ctrl", "L"), "聚焦地址栏了"),
    "打开地址栏": (("Ctrl", "L"), "聚焦地址栏了"),
    "选中地址栏": (("Ctrl", "L"), "聚焦地址栏了"),
    "跳到地址栏": (("Ctrl", "L"), "聚焦地址栏了"),
    "跳转到地址栏": (("Ctrl", "L"), "聚焦地址栏了"),
    "选择地址栏": (("Ctrl", "L"), "聚焦地址栏了"),
    "addressbar": (("Ctrl", "L"), "聚焦地址栏了"),
    "focusaddressbar": (("Ctrl", "L"), "聚焦地址栏了"),
    "下载内容": (("Ctrl", "J"), "打开下载内容了"),
    "打开下载": (("Ctrl", "J"), "打开下载内容了"),
    "打开下载页": (("Ctrl", "J"), "打开下载内容了"),
    "下载页面": (("Ctrl", "J"), "打开下载内容了"),
    "打开下载页面": (("Ctrl", "J"), "打开下载内容了"),
    "查看下载": (("Ctrl", "J"), "打开下载内容了"),
    "查看下载内容": (("Ctrl", "J"), "打开下载内容了"),
    "打开下载内容": (("Ctrl", "J"), "打开下载内容了"),
    "打开下载列表": (("Ctrl", "J"), "打开下载内容了"),
    "下载列表": (("Ctrl", "J"), "打开下载内容了"),
    "downloads": (("Ctrl", "J"), "打开下载内容了"),
    "添加书签": (("Ctrl", "D"), "添加书签了"),
    "收藏当前页": (("Ctrl", "D"), "添加书签了"),
    "收藏这个页面": (("Ctrl", "D"), "添加书签了"),
    "收藏当前网页": (("Ctrl", "D"), "添加书签了"),
    "收藏当前页面": (("Ctrl", "D"), "添加书签了"),
    "收藏这个网页": (("Ctrl", "D"), "添加书签了"),
    "把当前网页加入收藏": (("Ctrl", "D"), "添加书签了"),
    "把当前页面加入收藏": (("Ctrl", "D"), "添加书签了"),
    "bookmarkthispage": (("Ctrl", "D"), "添加书签了"),
    "打开书签": (("Ctrl", "Shift", "O"), "打开书签管理器了"),
    "查看书签": (("Ctrl", "Shift", "O"), "打开书签管理器了"),
    "书签管理器": (("Ctrl", "Shift", "O"), "打开书签管理器了"),
    "管理书签": (("Ctrl", "Shift", "O"), "打开书签管理器了"),
    "显示书签栏": (("Ctrl", "Shift", "B"), "切换书签栏了"),
    "隐藏书签栏": (("Ctrl", "Shift", "B"), "切换书签栏了"),
    "切换书签栏": (("Ctrl", "Shift", "B"), "切换书签栏了"),
    "显示收藏夹栏": (("Ctrl", "Shift", "B"), "切换书签栏了"),
    "隐藏收藏夹栏": (("Ctrl", "Shift", "B"), "切换书签栏了"),
    "打开收藏夹": (("Ctrl", "Shift", "B"), "切换书签栏了"),
    "显示书签": (("Ctrl", "Shift", "B"), "切换书签栏了"),
    "粘贴纯文本": (("Ctrl", "Shift", "V"), "粘贴成纯文本了"),
    "粘贴为纯文本": (("Ctrl", "Shift", "V"), "粘贴成纯文本了"),
    "纯文本粘贴": (("Ctrl", "Shift", "V"), "粘贴成纯文本了"),
    "pasteasplaintext": (("Ctrl", "Shift", "V"), "粘贴成纯文本了"),
    "pasteplaintext": (("Ctrl", "Shift", "V"), "粘贴成纯文本了"),
    "新标签页": (("Ctrl", "T"), "新建标签页了"),
    "新建标签页": (("Ctrl", "T"), "新建标签页了"),
    "新标签": (("Ctrl", "T"), "新建标签页了"),
    "新建标签": (("Ctrl", "T"), "新建标签页了"),
    "打开新标签页": (("Ctrl", "T"), "新建标签页了"),
    "新建一个标签页": (("Ctrl", "T"), "新建标签页了"),
    "打开一个新的标签页": (("Ctrl", "T"), "新建标签页了"),
    "新开一个标签页": (("Ctrl", "T"), "新建标签页了"),
    "newtab": (("Ctrl", "T"), "新建标签页了"),
    "重新打开标签页": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "重新打开刚关闭的标签页": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "重新打开刚刚关闭的标签页": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "重新打开关闭的标签页": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "恢复关闭的标签页": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "reopentab": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "reopenclosedtab": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "关闭当前标签页": (("Ctrl", "W"), "关闭当前标签页了"),
    "关闭标签页": (("Ctrl", "W"), "关闭当前标签页了"),
    "关掉当前标签页": (("Ctrl", "W"), "关闭当前标签页了"),
    "关闭这个标签页": (("Ctrl", "W"), "关闭当前标签页了"),
    "关掉这个标签页": (("Ctrl", "W"), "关闭当前标签页了"),
    "关闭当前标签": (("Ctrl", "W"), "关闭当前标签页了"),
    "关闭标签": (("Ctrl", "W"), "关闭当前标签页了"),
    "关闭当前页面": (("Ctrl", "W"), "关闭当前页面了"),
    "关闭这个页面": (("Ctrl", "W"), "关闭当前页面了"),
    "关掉这个页面": (("Ctrl", "W"), "关闭当前页面了"),
    "关闭页面": (("Ctrl", "W"), "关闭当前页面了"),
    "关掉页面": (("Ctrl", "W"), "关闭当前页面了"),
    "关闭当前网页": (("Ctrl", "W"), "关闭当前页面了"),
    "关闭这个网页": (("Ctrl", "W"), "关闭当前页面了"),
    "关闭网页": (("Ctrl", "W"), "关闭当前页面了"),
    "关掉这个网页": (("Ctrl", "W"), "关闭当前页面了"),
    "关掉网页": (("Ctrl", "W"), "关闭当前页面了"),
    "关掉当前网页": (("Ctrl", "W"), "关闭当前页面了"),
    "历史记录": (("Ctrl", "H"), "打开历史记录了"),
    "打开历史": (("Ctrl", "H"), "打开历史记录了"),
    "浏览器历史记录": (("Ctrl", "H"), "打开历史记录了"),
    "打开历史记录": (("Ctrl", "H"), "打开历史记录了"),
    "打开浏览器历史记录": (("Ctrl", "H"), "打开历史记录了"),
    "查看历史记录": (("Ctrl", "H"), "打开历史记录了"),
    "看看历史记录": (("Ctrl", "H"), "打开历史记录了"),
    "查看浏览历史": (("Ctrl", "H"), "打开历史记录了"),
    "打开浏览历史": (("Ctrl", "H"), "打开历史记录了"),
    "浏览历史": (("Ctrl", "H"), "打开历史记录了"),
    "history": (("Ctrl", "H"), "打开历史记录了"),
    "强制刷新": (("Ctrl", "Shift", "R"), "强制刷新了"),
    "强制刷新页面": (("Ctrl", "Shift", "R"), "强制刷新了"),
    "强制刷新网页": (("Ctrl", "Shift", "R"), "强制刷新了"),
    "强制刷新当前页面": (("Ctrl", "Shift", "R"), "强制刷新了"),
    "强制刷新当前网页": (("Ctrl", "Shift", "R"), "强制刷新了"),
    "强制重新加载": (("Ctrl", "Shift", "R"), "强制刷新了"),
    "跳过缓存刷新": (("Ctrl", "Shift", "R"), "强制刷新了"),
    "硬刷新": (("Ctrl", "Shift", "R"), "强制刷新了"),
    "hardrefresh": (("Ctrl", "Shift", "R"), "强制刷新了"),
    "forcereload": (("Ctrl", "Shift", "R"), "强制刷新了"),
    "刷新": (None, "刷新了"),
    "刷新页面": (None, "刷新了"),
    "刷新当前页面": (None, "刷新了"),
    "刷新当前网页": (None, "刷新了"),
    "刷新这个页面": (None, "刷新了"),
    "把页面刷新": (None, "刷新了"),
    "把当前页面刷新": (None, "刷新了"),
    "把网页刷新": (None, "刷新了"),
    "把页面刷新一下": (None, "刷新了"),
    "把当前页面刷新一下": (None, "刷新了"),
    "把网页刷新一下": (None, "刷新了"),
    "重新加载": (None, "刷新了"),
    "重新加载页面": (None, "刷新了"),
    "重新加载当前页面": (None, "刷新了"),
    "refresh": (None, "刷新了"),
    "reload": (None, "刷新了"),
    "放大": (("Ctrl", "="), "放大了"),
    "放大一点": (("Ctrl", "="), "放大了"),
    "放大页面": (("Ctrl", "="), "放大了"),
    "放大网页一点": (("Ctrl", "="), "放大了"),
    "网页放大一点": (("Ctrl", "="), "放大了"),
    "放大网页": (("Ctrl", "="), "放大了"),
    "把网页放大一点": (("Ctrl", "="), "放大了"),
    "把页面放大一点": (("Ctrl", "="), "放大了"),
    "把当前页面放大一点": (("Ctrl", "="), "放大了"),
    "把当前网页放大一点": (("Ctrl", "="), "放大了"),
    "把页面放大": (("Ctrl", "="), "放大了"),
    "页面放大": (("Ctrl", "="), "放大了"),
    "网页放大": (("Ctrl", "="), "放大了"),
    "把网页放大": (("Ctrl", "="), "放大了"),
    "把当前页面放大": (("Ctrl", "="), "放大了"),
    "把当前网页放大": (("Ctrl", "="), "放大了"),
    "zoomin": (("Ctrl", "="), "放大了"),
    "缩小": (("Ctrl", "-"), "缩小了"),
    "字体放大": (("Ctrl", "="), "放大了"),
    "字体放大一点": (("Ctrl", "="), "放大了"),
    "放大字体": (("Ctrl", "="), "放大了"),
    "放大字体一点": (("Ctrl", "="), "放大了"),
    "字体缩小": (("Ctrl", "-"), "缩小了"),
    "字体缩小一点": (("Ctrl", "-"), "缩小了"),
    "缩小字体": (("Ctrl", "-"), "缩小了"),
    "缩小字体一点": (("Ctrl", "-"), "缩小了"),
    "缩小一点": (("Ctrl", "-"), "缩小了"),
    "缩小页面": (("Ctrl", "-"), "缩小了"),
    "把页面缩小": (("Ctrl", "-"), "缩小了"),
    "把页面缩小一点": (("Ctrl", "-"), "缩小了"),
    "把网页缩小一点": (("Ctrl", "-"), "缩小了"),
    "把当前页面缩小一点": (("Ctrl", "-"), "缩小了"),
    "把当前网页缩小一点": (("Ctrl", "-"), "缩小了"),
    "页面缩小": (("Ctrl", "-"), "缩小了"),
    "网页缩小": (("Ctrl", "-"), "缩小了"),
    "网页缩小一点": (("Ctrl", "-"), "缩小了"),
    "把网页缩小": (("Ctrl", "-"), "缩小了"),
    "缩小网页": (("Ctrl", "-"), "缩小了"),
    "把当前页面缩小": (("Ctrl", "-"), "缩小了"),
    "把当前网页缩小": (("Ctrl", "-"), "缩小了"),
    "zoomout": (("Ctrl", "-"), "缩小了"),
    "默认大小": (("Ctrl", "0"), "恢复默认大小了"),
    "恢复默认大小": (("Ctrl", "0"), "恢复默认大小了"),
    "恢复页面默认大小": (("Ctrl", "0"), "恢复默认大小了"),
    "页面恢复默认大小": (("Ctrl", "0"), "恢复默认大小了"),
    "把页面恢复默认大小": (("Ctrl", "0"), "恢复默认大小了"),
    "恢复网页默认大小": (("Ctrl", "0"), "恢复默认大小了"),
    "还原页面默认大小": (("Ctrl", "0"), "恢复默认大小了"),
    "还原网页默认大小": (("Ctrl", "0"), "恢复默认大小了"),
    "把页面还原默认大小": (("Ctrl", "0"), "恢复默认大小了"),
    "把网页还原默认大小": (("Ctrl", "0"), "恢复默认大小了"),
    "恢复网页原始大小": (("Ctrl", "0"), "恢复默认大小了"),
    "恢复网页大小": (("Ctrl", "0"), "恢复默认大小了"),
    "恢复页面大小": (("Ctrl", "0"), "恢复默认大小了"),
    "把网页恢复默认大小": (("Ctrl", "0"), "恢复默认大小了"),
    "把当前页面恢复默认大小": (("Ctrl", "0"), "恢复默认大小了"),
    "页面还原": (("Ctrl", "0"), "恢复默认大小了"),
    "还原页面": (("Ctrl", "0"), "恢复默认大小了"),
    "网页还原": (("Ctrl", "0"), "恢复默认大小了"),
    "还原网页": (("Ctrl", "0"), "恢复默认大小了"),
    "原始大小": (("Ctrl", "0"), "恢复默认大小了"),
    "实际大小": (("Ctrl", "0"), "恢复默认大小了"),
    "zoomreset": (("Ctrl", "0"), "恢复默认大小了"),
    "后退": (("Alt", "Left"), "后退了"),
    "返回": (("Alt", "Left"), "后退了"),
    "返回上一页": (("Alt", "Left"), "后退了"),
    "回到上一页": (("Alt", "Left"), "后退了"),
    "后退一页": (("Alt", "Left"), "后退了"),
    "页面后退": (("Alt", "Left"), "后退了"),
    "网页后退": (("Alt", "Left"), "后退了"),
    "回到首页": (("Alt", "Home"), "回到首页了"),
    "打开主页": (("Alt", "Home"), "回到首页了"),
    "回到主页": (("Alt", "Home"), "回到首页了"),
    "打开浏览器主页": (("Alt", "Home"), "回到首页了"),
    "gohome": (("Alt", "Home"), "回到首页了"),
    "goback": (("Alt", "Left"), "后退了"),
    "前进": (("Alt", "Right"), "前进了"),
    "前进一页": (("Alt", "Right"), "前进了"),
    "往前一页": (("Alt", "Right"), "前进了"),
    "页面前进": (("Alt", "Right"), "前进了"),
    "网页前进": (("Alt", "Right"), "前进了"),
    "goforward": (("Alt", "Right"), "前进了"),
    "下一个标签页": (("Ctrl", "Tab"), "切到下一个标签页了"),
    "下一个标签": (("Ctrl", "Tab"), "切到下一个标签页了"),
    "下一标签页": (("Ctrl", "Tab"), "切到下一个标签页了"),
    "切换标签页": (("Ctrl", "Tab"), "切到下一个标签页了"),
    "切换下一个标签页": (("Ctrl", "Tab"), "切到下一个标签页了"),
    "切换上一个标签页": (("Ctrl", "Shift", "Tab"), "切到上一个标签页了"),
    "nexttab": (("Ctrl", "Tab"), "切到下一个标签页了"),
    "上一个标签页": (("Ctrl", "Shift", "Tab"), "切到上一个标签页了"),
    "上一个标签": (("Ctrl", "Shift", "Tab"), "切到上一个标签页了"),
    "上一标签页": (("Ctrl", "Shift", "Tab"), "切到上一个标签页了"),
    "previoustab": (("Ctrl", "Shift", "Tab"), "切到上一个标签页了"),
    "左半屏": (("Win", "Left"), "把窗口放到左半屏了"),
    "放到左半屏": (("Win", "Left"), "把窗口放到左半屏了"),
    "贴到左边": (("Win", "Left"), "把窗口放到左半屏了"),
    "贴靠左边": (("Win", "Left"), "把窗口放到左半屏了"),
    "窗口放左边": (("Win", "Left"), "把窗口放到左半屏了"),
    "窗口放左半屏": (("Win", "Left"), "把窗口放到左半屏了"),
    "窗口铺满左半屏": (("Win", "Left"), "把窗口放到左半屏了"),
    "把窗口铺满左半屏": (("Win", "Left"), "把窗口放到左半屏了"),
    "铺满左半屏": (("Win", "Left"), "把窗口放到左半屏了"),
    "窗口放左半边": (("Win", "Left"), "把窗口放到左半屏了"),
    "把窗口放在左半屏": (("Win", "Left"), "把窗口放到左半屏了"),
    "把窗口放到左半屏": (("Win", "Left"), "把窗口放到左半屏了"),
    "窗口分屏到左边": (("Win", "Left"), "把窗口放到左半屏了"),
    "把窗口放到左边半屏": (("Win", "Left"), "把窗口放到左半屏了"),
    "把窗口移到左边半屏": (("Win", "Left"), "把窗口放到左半屏了"),
    "窗口移到左边半屏": (("Win", "Left"), "把窗口放到左半屏了"),
    "窗口最大化到左半屏": (("Win", "Left"), "把窗口放到左半屏了"),
    "向左分屏": (("Win", "Left"), "把窗口放到左半屏了"),
    "右半屏": (("Win", "Right"), "把窗口放到右半屏了"),
    "放到右半屏": (("Win", "Right"), "把窗口放到右半屏了"),
    "贴到右边": (("Win", "Right"), "把窗口放到右半屏了"),
    "贴靠右边": (("Win", "Right"), "把窗口放到右半屏了"),
    "窗口放右边": (("Win", "Right"), "把窗口放到右半屏了"),
    "窗口放右半屏": (("Win", "Right"), "把窗口放到右半屏了"),
    "窗口铺满右半屏": (("Win", "Right"), "把窗口放到右半屏了"),
    "把窗口铺满右半屏": (("Win", "Right"), "把窗口放到右半屏了"),
    "铺满右半屏": (("Win", "Right"), "把窗口放到右半屏了"),
    "窗口放右半边": (("Win", "Right"), "把窗口放到右半屏了"),
    "把窗口放在右半屏": (("Win", "Right"), "把窗口放到右半屏了"),
    "把窗口放到右半屏": (("Win", "Right"), "把窗口放到右半屏了"),
    "窗口分屏到右边": (("Win", "Right"), "把窗口放到右半屏了"),
    "把窗口放到右边半屏": (("Win", "Right"), "把窗口放到右半屏了"),
    "把窗口移到右边半屏": (("Win", "Right"), "把窗口放到右半屏了"),
    "窗口移到右边半屏": (("Win", "Right"), "把窗口放到右半屏了"),
    "窗口最大化到右半屏": (("Win", "Right"), "把窗口放到右半屏了"),
    "向右分屏": (("Win", "Right"), "把窗口放到右半屏了"),
    "切换窗口": (("Alt", "Tab"), "切换到下一个窗口了"),
    "下一个窗口": (("Alt", "Tab"), "切换到下一个窗口了"),
    "下一个应用": (("Alt", "Tab"), "切换到下一个窗口了"),
    "switchwindow": (("Alt", "Tab"), "切换到下一个窗口了"),
    "nextwindow": (("Alt", "Tab"), "切换到下一个窗口了"),
    "nextapp": (("Alt", "Tab"), "切换到下一个窗口了"),
    "上一个窗口": (("Alt", "Shift", "Tab"), "切换到上一个窗口了"),
    "上一个应用": (("Alt", "Shift", "Tab"), "切换到上一个窗口了"),
    "previouswindow": (("Alt", "Shift", "Tab"), "切换到上一个窗口了"),
    "prevwindow": (("Alt", "Shift", "Tab"), "切换到上一个窗口了"),
    "previousapp": (("Alt", "Shift", "Tab"), "切换到上一个窗口了"),
    "任务视图": (("Win", "Tab"), "打开任务视图了"),
    "打开任务视图": (("Win", "Tab"), "打开任务视图了"),
    "所有窗口": (("Win", "Tab"), "打开任务视图了"),
    "taskview": (("Win", "Tab"), "打开任务视图了"),
    "锁屏": (("Win", "L"), "锁屏了"),
    "锁定屏幕": (("Win", "L"), "锁屏了"),
    "锁定电脑": (("Win", "L"), "锁屏了"),
    "打开设置": (("Win", "I"), "打开系统设置了"),
    "打开设置界面": (("Win", "I"), "打开系统设置了"),
    "打开系统设置界面": (("Win", "I"), "打开系统设置了"),
    "系统设置": (("Win", "I"), "打开系统设置了"),
    "打开系统设置": (("Win", "I"), "打开系统设置了"),
    "windows设置": (("Win", "I"), "打开系统设置了"),
    "打开windows设置": (("Win", "I"), "打开系统设置了"),
    "任务管理器": (("Ctrl", "Shift", "Esc"), "打开任务管理器了"),
    "打开任务管理器": (("Ctrl", "Shift", "Esc"), "打开任务管理器了"),
    "调出任务管理器": (("Ctrl", "Shift", "Esc"), "打开任务管理器了"),
    "启动任务管理器": (("Ctrl", "Shift", "Esc"), "打开任务管理器了"),
    "运行": (("Win", "R"), "打开运行窗口了"),
    "打开运行": (("Win", "R"), "打开运行窗口了"),
    "运行窗口": (("Win", "R"), "打开运行窗口了"),
    "打开运行窗口": (("Win", "R"), "打开运行窗口了"),
    "打开运行对话框": (("Win", "R"), "打开运行窗口了"),
    "剪贴板历史": (("Win", "V"), "打开剪贴板历史了"),
    "打开剪贴板历史": (("Win", "V"), "打开剪贴板历史了"),
    "查看剪贴板历史": (("Win", "V"), "打开剪贴板历史了"),
    "打开剪贴板": (("Win", "V"), "打开剪贴板历史了"),
    "通知中心": (("Win", "N"), "打开通知中心了"),
    "打开通知中心": (("Win", "N"), "打开通知中心了"),
    "打开通知": (("Win", "N"), "打开通知中心了"),
    "快捷设置": (("Win", "A"), "打开快捷设置了"),
    "打开快捷设置": (("Win", "A"), "打开快捷设置了"),
    "操作中心": (("Win", "A"), "打开快捷设置了"),
    "打开操作中心": (("Win", "A"), "打开快捷设置了"),
    "打开搜索": (("Win", "S"), "打开系统搜索了"),
    "系统搜索": (("Win", "S"), "打开系统搜索了"),
    "windows搜索": (("Win", "S"), "打开系统搜索了"),
    "打开windows搜索": (("Win", "S"), "打开系统搜索了"),
    "新建虚拟桌面": (("Win", "Ctrl", "D"), "新建虚拟桌面了"),
    "创建虚拟桌面": (("Win", "Ctrl", "D"), "新建虚拟桌面了"),
    "下一个虚拟桌面": (("Win", "Ctrl", "Right"), "切到下一个虚拟桌面了"),
    "切到下一个虚拟桌面": (("Win", "Ctrl", "Right"), "切到下一个虚拟桌面了"),
    "上一个虚拟桌面": (("Win", "Ctrl", "Left"), "切到上一个虚拟桌面了"),
    "切到上一个虚拟桌面": (("Win", "Ctrl", "Left"), "切到上一个虚拟桌面了"),
    "撤消": (("Ctrl", "Z"), "撤销了"),
    "撤消上一步": (("Ctrl", "Z"), "撤销了"),
    "撤消刚才的操作": (("Ctrl", "Z"), "撤销了"),
    "全选全部文字": (("Ctrl", "A"), "全选了"),
    "全选所有文字": (("Ctrl", "A"), "全选了"),
    "全选所有内容": (("Ctrl", "A"), "全选了"),
    "选中全部文字": (("Ctrl", "A"), "全选了"),
    "选中所有文字": (("Ctrl", "A"), "全选了"),
    "复制所有内容": (("Ctrl", "C"), "复制了"),
    "复制全部内容": (("Ctrl", "C"), "复制了"),
    "打印一下当前页面": (("Ctrl", "P"), "打印了"),
    "打印一下页面": (("Ctrl", "P"), "打印了"),
    "重新打开刚才关闭的标签页": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "撤销刚才那一步": (("Ctrl", "Z"), "撤销了"),
    "撤销刚才那步": (("Ctrl", "Z"), "撤销了"),
    "撤销刚才那一步操作": (("Ctrl", "Z"), "撤销了"),
    "撤销刚才那步操作": (("Ctrl", "Z"), "撤销了"),
    "恢复刚才关掉的标签页": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "恢复刚才关的标签页": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "恢复刚才关闭的标签页": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "把刚才关掉的标签页打开": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "把刚才关的标签页打开": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "把刚才关掉的网页打开": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "把刚才关的网页打开": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "把刚才关闭的网页打开": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "重新打开刚才关掉的标签页": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "重新打开刚才关的标签页": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "重新打开刚才关闭的网页": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "重新打开刚才关掉的网页": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "重新打开刚关掉的标签页": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "重新打开刚关掉的网页": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "重新打开刚才关掉的页面": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "重新打开刚才关闭的页面": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "重新打开刚关掉的页面": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "重新打开刚关闭的页面": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "恢复刚才关掉的页面": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "恢复刚才关的页面": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "恢复刚才关闭的页面": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "把刚才关掉的页面打开": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "把刚才关的页面打开": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "把刚才关闭的页面打开": (("Ctrl", "Shift", "T"), "重新打开标签页了"),
    "复制这段文字": (("Ctrl", "C"), "复制了"),
    "复制这段": (("Ctrl", "C"), "复制了"),
    "复制这段话": (("Ctrl", "C"), "复制了"),
    "复制一下这段文字": (("Ctrl", "C"), "复制了"),
    "把这段复制下来": (("Ctrl", "C"), "复制了"),
    "把这段文字复制下来": (("Ctrl", "C"), "复制了"),
    "把这段话复制下来": (("Ctrl", "C"), "复制了"),
    "把这段复制一下": (("Ctrl", "C"), "复制了"),
    "把这段文字复制一下": (("Ctrl", "C"), "复制了"),
    "把这段话复制一下": (("Ctrl", "C"), "复制了"),
    "把页面关掉": (("Ctrl", "W"), "关闭当前标签页了"),
    "把当前页面关掉": (("Ctrl", "W"), "关闭当前标签页了"),
    "把网页关掉": (("Ctrl", "W"), "关闭当前标签页了"),
    "把当前网页关掉": (("Ctrl", "W"), "关闭当前标签页了"),
    "把这个页面关了": (("Ctrl", "W"), "关闭当前标签页了"),
    "把这个网页关了": (("Ctrl", "W"), "关闭当前标签页了"),
    "把这个页面关掉": (("Ctrl", "W"), "关闭当前标签页了"),
    "把这个网页关掉": (("Ctrl", "W"), "关闭当前标签页了"),
    "把当前页面关了": (("Ctrl", "W"), "关闭当前标签页了"),
    "把当前网页关了": (("Ctrl", "W"), "关闭当前标签页了"),
    "关掉当前页面": (("Ctrl", "W"), "关闭当前标签页了"),
    "新开一页": (("Ctrl", "T"), "新建标签页了"),
    "新开个页面": (("Ctrl", "T"), "新建标签页了"),
    "新开一个页面": (("Ctrl", "T"), "新建标签页了"),
    "新开个网页": (("Ctrl", "T"), "新建标签页了"),
    "新开一个网页": (("Ctrl", "T"), "新建标签页了"),
    "新开个标签页": (("Ctrl", "T"), "新建标签页了"),
    "再开一页": (("Ctrl", "T"), "新建标签页了"),
    "再开一个网页": (("Ctrl", "T"), "新建标签页了"),
    "再开一个标签页": (("Ctrl", "T"), "新建标签页了"),
    "回退一页": (("Alt", "Left"), "后退了"),
    "粘贴刚才复制的": (("Ctrl", "V"), "粘贴了"),
    "粘贴刚复制的": (("Ctrl", "V"), "粘贴了"),
    "把我刚复制的内容粘过来": (("Ctrl", "V"), "粘贴了"),
    "把我刚复制的内容贴过来": (("Ctrl", "V"), "粘贴了"),
    "把刚才复制的内容粘过来": (("Ctrl", "V"), "粘贴了"),
    "把刚才复制的内容贴过来": (("Ctrl", "V"), "粘贴了"),
    "把刚复制的内容粘贴出来": (("Ctrl", "V"), "粘贴了"),
    "把刚复制的内容贴出来": (("Ctrl", "V"), "粘贴了"),
    "把刚复制的内容贴到输入框": (("Ctrl", "V"), "粘贴了"),
    "把刚复制的贴到输入框": (("Ctrl", "V"), "粘贴了"),
    "打开一个新标签页": (("Ctrl", "T"), "新建标签页了"),
    "新建一个网页": (("Ctrl", "T"), "新建标签页了"),
    "开个新标签页": (("Ctrl", "T"), "新建标签页了"),
    "开一个新标签页": (("Ctrl", "T"), "新建标签页了"),
    "打开一个新的网页": (("Ctrl", "T"), "新建标签页了"),
    "把这个标签页关掉": (("Ctrl", "W"), "关闭当前标签页了"),
    "把当前标签页关了": (("Ctrl", "W"), "关闭当前标签页了"),
    "粘贴刚刚复制的": (("Ctrl", "V"), "粘贴了"),
    "粘贴刚刚复制的内容": (("Ctrl", "V"), "粘贴了"),
    "把刚才复制的粘贴到这里": (("Ctrl", "V"), "粘贴了"),
    "把刚复制的粘贴到这儿": (("Ctrl", "V"), "粘贴了"),
    "撤销刚才的输入": (("Ctrl", "Z"), "撤销了"),
    "撤销刚才输入的内容": (("Ctrl", "Z"), "撤销了"),
    "撤销上一次操作": (("Ctrl", "Z"), "撤销了"),
    "撤销上一步操作": (("Ctrl", "Z"), "撤销了"),
    "全选文字": (("Ctrl", "A"), "全选了"),
    "选中所有内容": (("Ctrl", "A"), "全选了"),
    "选中全部内容": (("Ctrl", "A"), "全选了"),
    "全选整个页面": (("Ctrl", "A"), "全选了"),
    "查找文字": (("Ctrl", "F"), "打开查找了"),
    "在页面中查找": (("Ctrl", "F"), "打开查找了"),
    "页面查找": (("Ctrl", "F"), "打开查找了"),
    "返回下一页": (("Alt", "Right"), "前进了"),
    "回到下一页": (("Alt", "Right"), "前进了"),
    "重新加载网页": (None, "刷新了"),
    "重新载入页面": (None, "刷新了"),
    "重新载入": (None, "刷新了"),
    "重载页面": (None, "刷新了"),
    "回到上一个窗口": (("Alt", "Shift", "Tab"), "切换到上一个窗口了"),
    "回到刚才的窗口": (("Alt", "Shift", "Tab"), "切换到上一个窗口了"),
    "回到刚才那个窗口": (("Alt", "Shift", "Tab"), "切换到上一个窗口了"),
    "回到上一个应用": (("Alt", "Shift", "Tab"), "切换到上一个窗口了"),
    "切回刚才那个窗口": (("Alt", "Shift", "Tab"), "切换到上一个窗口了"),
    "切换回上一个窗口": (("Alt", "Shift", "Tab"), "切换到上一个窗口了"),
    "回首页": (("Alt", "Home"), "回到首页了"),
    "回主页": (("Alt", "Home"), "回到首页了"),
    "回到浏览器主页": (("Alt", "Home"), "回到首页了"),
    "打开首页": (("Alt", "Home"), "回到首页了"),
    "放大一些": (("Ctrl", "="), "放大了"),
    "网页放大一些": (("Ctrl", "="), "放大了"),
    "页面放大一些": (("Ctrl", "="), "放大了"),
    "把网页放大一些": (("Ctrl", "="), "放大了"),
    "把页面放大一些": (("Ctrl", "="), "放大了"),
    "缩小一些": (("Ctrl", "-"), "缩小了"),
    "网页缩小一些": (("Ctrl", "-"), "缩小了"),
    "页面缩小一些": (("Ctrl", "-"), "缩小了"),
    "把网页缩小一些": (("Ctrl", "-"), "缩小了"),
    "把页面缩小一些": (("Ctrl", "-"), "缩小了"),
    "重置网页缩放": (("Ctrl", "0"), "恢复默认大小了"),
    "重置页面缩放": (("Ctrl", "0"), "恢复默认大小了"),
    "把网页缩放重置": (("Ctrl", "0"), "恢复默认大小了"),
    "把页面缩放重置": (("Ctrl", "0"), "恢复默认大小了"),
    "网页缩放恢复默认": (("Ctrl", "0"), "恢复默认大小了"),
    "页面缩放恢复默认": (("Ctrl", "0"), "恢复默认大小了"),
    "恢复网页缩放": (("Ctrl", "0"), "恢复默认大小了"),
    "恢复页面缩放": (("Ctrl", "0"), "恢复默认大小了"),
    "打开隐私窗口": (("Ctrl", "Shift", "N"), "打开无痕窗口了"),
    "新建隐私窗口": (("Ctrl", "Shift", "N"), "打开无痕窗口了"),
    "打开隐私浏览窗口": (("Ctrl", "Shift", "N"), "打开无痕窗口了"),
    "打开隐私浏览": (("Ctrl", "Shift", "N"), "打开无痕窗口了"),
    "新建一个无痕窗口": (("Ctrl", "Shift", "N"), "打开无痕窗口了"),
    "打开一个无痕窗口": (("Ctrl", "Shift", "N"), "打开无痕窗口了"),
    "新建一个隐私窗口": (("Ctrl", "Shift", "N"), "打开无痕窗口了"),
    "打开书签栏": (("Ctrl", "Shift", "B"), "切换书签栏了"),
    "查看下载列表": (("Ctrl", "J"), "打开下载内容了"),
    "查看历史": (("Ctrl", "H"), "打开历史记录了"),
    "打开浏览历史记录": (("Ctrl", "H"), "打开历史记录了"),
    "查看浏览历史记录": (("Ctrl", "H"), "打开历史记录了"),
    "剪切这段文字": (("Ctrl", "X"), "剪切了"),
    "剪切这段": (("Ctrl", "X"), "剪切了"),
    "剪切这段话": (("Ctrl", "X"), "剪切了"),
    "把这段剪切下来": (("Ctrl", "X"), "剪切了"),
    "把这段文字剪切下来": (("Ctrl", "X"), "剪切了"),
    "把这段话剪切下来": (("Ctrl", "X"), "剪切了"),
    "把这段剪下来": (("Ctrl", "X"), "剪切了"),
    "把这段文字剪下来": (("Ctrl", "X"), "剪切了"),
    "复制所选的": (("Ctrl", "C"), "复制了"),
    "复制所选文字": (("Ctrl", "C"), "复制了"),
    "复制所选内容": (("Ctrl", "C"), "复制了"),
    "粘贴文字": (("Ctrl", "V"), "粘贴了"),
    "粘贴内容": (("Ctrl", "V"), "粘贴了"),
    "粘贴文本": (("Ctrl", "V"), "粘贴了"),
    "把复制的内容粘贴出来": (("Ctrl", "V"), "粘贴了"),
    "把复制的内容粘贴进来": (("Ctrl", "V"), "粘贴了"),
    "把剪贴板内容粘贴进来": (("Ctrl", "V"), "粘贴了"),
    "把剪贴板里的内容粘贴出来": (("Ctrl", "V"), "粘贴了"),
    "把刚才复制的内容粘贴出来": (("Ctrl", "V"), "粘贴了"),
    "恢复刚才撤销的": (("Ctrl", "Y"), "重做了"),
    "恢复刚才撤销的内容": (("Ctrl", "Y"), "重做了"),
    "恢复刚才撤消的": (("Ctrl", "Y"), "重做了"),
    "撤销掉": (("Ctrl", "Z"), "撤销了"),
    "全选所有": (("Ctrl", "A"), "全选了"),
    "选中页面所有内容": (("Ctrl", "A"), "全选了"),
    "搜索页面内容": (("Ctrl", "F"), "打开查找了"),
    "页面内查找": (("Ctrl", "F"), "打开查找了"),
    "页面内搜索": (("Ctrl", "F"), "打开查找了"),
    "页面里搜索": (("Ctrl", "F"), "打开查找了"),
    "查找上一个": (("Shift", "F3"), "查找上一个"),
    "上一个匹配": (("Shift", "F3"), "查找上一个"),
    "查找上一处": (("Shift", "F3"), "查找上一个"),
    "回到上一个标签页": (("Ctrl", "Shift", "Tab"), "切到上一个标签页了"),
    "把标签页关掉": (("Ctrl", "W"), "关闭当前标签页了"),
    "把当前标签页关掉": (("Ctrl", "W"), "关闭当前标签页了"),
    "把标签页关了": (("Ctrl", "W"), "关闭当前标签页了"),
    "关掉标签页": (("Ctrl", "W"), "关闭当前标签页了"),
    "把标签关掉": (("Ctrl", "W"), "关闭当前标签页了"),
    "缩放重置": (("Ctrl", "0"), "恢复默认大小了"),
    "页面缩放重置": (("Ctrl", "0"), "恢复默认大小了"),
    "恢复默认缩放": (("Ctrl", "0"), "恢复默认大小了"),
    "重置缩放": (("Ctrl", "0"), "恢复默认大小了"),
    "放大一点网页": (("Ctrl", "="), "放大了"),
    "放大一点页面": (("Ctrl", "="), "放大了"),
    "缩小一点网页": (("Ctrl", "-"), "缩小了"),
    "缩小一点页面": (("Ctrl", "-"), "缩小了"),
    "保存文件": (("Ctrl", "S"), "保存了"),
    "保存当前文件": (("Ctrl", "S"), "保存了"),
    "保存这个文件": (("Ctrl", "S"), "保存了"),
}
_KEYBOARD_PRESS_ALIASES: dict[str, tuple[str, str]] = {
    "回车": ("Enter", "回车"),
    "回车键": ("Enter", "回车"),
    "换行": ("Enter", "回车"),
    "enter": ("Enter", "Enter"),
    "return": ("Enter", "Enter"),
    "取消键": ("Esc", "Esc"),
    "esc": ("Esc", "Esc"),
    "esc键": ("Esc", "Esc"),
    "escape": ("Esc", "Esc"),
    "退出键": ("Esc", "Esc"),
    "空格": ("Space", "空格"),
    "空格键": ("Space", "空格"),
    "space": ("Space", "空格"),
    "spacebar": ("Space", "空格"),
    "退格": ("Backspace", "退格"),
    "退格键": ("Backspace", "退格"),
    "回退一格": ("Backspace", "退格"),
    "回退": ("Backspace", "退格"),
    "backspace": ("Backspace", "退格"),
    "删除一个字": ("Backspace", "退格"),
    "删掉一个字": ("Backspace", "退格"),
    "删一个字": ("Backspace", "退格"),
    "删除一个字符": ("Backspace", "退格"),
    "制表符": ("Tab", "Tab"),
    "tab": ("Tab", "Tab"),
    "tab键": ("Tab", "Tab"),
    "删除键": ("Delete", "删除键"),
    "delete": ("Delete", "删除键"),
    "del": ("Delete", "删除键"),
    "上箭头": ("Up", "上箭头"),
    "向上箭头": ("Up", "上箭头"),
    "上方向键": ("Up", "上箭头"),
    "向上方向键": ("Up", "上箭头"),
    "向上键": ("Up", "上箭头"),
    "上键": ("Up", "上箭头"),
    "方向键上": ("Up", "上箭头"),
    "arrowup": ("Up", "上箭头"),
    "uparrow": ("Up", "上箭头"),
    "下箭头": ("Down", "下箭头"),
    "向下箭头": ("Down", "下箭头"),
    "下方向键": ("Down", "下箭头"),
    "向下方向键": ("Down", "下箭头"),
    "按下方向键": ("Down", "下箭头"),
    "向下键": ("Down", "下箭头"),
    "下键": ("Down", "下箭头"),
    "方向键下": ("Down", "下箭头"),
    "arrowdown": ("Down", "下箭头"),
    "downarrow": ("Down", "下箭头"),
    "左箭头": ("Left", "左箭头"),
    "向左箭头": ("Left", "左箭头"),
    "左方向键": ("Left", "左箭头"),
    "向左方向键": ("Left", "左箭头"),
    "向左键": ("Left", "左箭头"),
    "方向键左": ("Left", "左箭头"),
    "arrowleft": ("Left", "左箭头"),
    "leftarrow": ("Left", "左箭头"),
    "右箭头": ("Right", "右箭头"),
    "向右箭头": ("Right", "右箭头"),
    "右方向键": ("Right", "右箭头"),
    "向右方向键": ("Right", "右箭头"),
    "向右键": ("Right", "右箭头"),
    "方向键右": ("Right", "右箭头"),
    "arrowright": ("Right", "右箭头"),
    "rightarrow": ("Right", "右箭头"),
    "上一页": ("PageUp", "上一页"),
    "上一屏": ("PageUp", "上一页"),
    "向上翻一屏": ("PageUp", "向上翻页"),
    "向上翻屏": ("PageUp", "向上翻页"),
    "上翻一屏": ("PageUp", "向上翻页"),
    "往上翻一屏": ("PageUp", "向上翻页"),
    "翻到上一屏": ("PageUp", "向上翻页"),
    "翻到上一页": ("PageUp", "向上翻页"),
    "向上翻页": ("PageUp", "向上翻页"),
    "向上翻一页": ("PageUp", "向上翻页"),
    "上翻一页": ("PageUp", "向上翻页"),
    "往上翻一页": ("PageUp", "向上翻页"),
    "往前翻一页": ("PageUp", "向上翻页"),
    "pageup": ("PageUp", "PageUp"),
    "pgup": ("PageUp", "PageUp"),
    "往上翻页": ("PageUp", "向上翻页"),
    "翻页到上一屏": ("PageUp", "向上翻页"),
    "查找下一个": ("F3", "查找下一个"),
    "下一个匹配": ("F3", "查找下一个"),
    "查找下一处": ("F3", "查找下一个"),
    "下一页": ("PageDown", "下一页"),
    "下一屏": ("PageDown", "下一页"),
    "向下翻一屏": ("PageDown", "向下翻页"),
    "向下翻屏": ("PageDown", "向下翻页"),
    "下翻一屏": ("PageDown", "向下翻页"),
    "往下翻一屏": ("PageDown", "向下翻页"),
    "翻到下一屏": ("PageDown", "向下翻页"),
    "翻到下一页": ("PageDown", "向下翻页"),
    "向下翻页": ("PageDown", "向下翻页"),
    "向下翻一页": ("PageDown", "向下翻页"),
    "下翻一页": ("PageDown", "向下翻页"),
    "往下翻一页": ("PageDown", "向下翻页"),
    "往后翻一页": ("PageDown", "向下翻页"),
    "pagedown": ("PageDown", "PageDown"),
    "pgdn": ("PageDown", "PageDown"),
    "往下翻页": ("PageDown", "向下翻页"),
    "翻页到下一屏": ("PageDown", "向下翻页"),
    "滚到页面顶部": ("Home", "回到顶部"),
    "滚动到顶部": ("Home", "回到顶部"),
    "滚到顶": ("Home", "回到顶部"),
    "滚到最顶": ("Home", "回到顶部"),
    "滚动到底部": ("End", "回到底部"),
    "滚到页面底部": ("End", "回到底部"),
    "页面滚到底部": ("End", "回到底部"),
    "页面滚到最底部": ("End", "回到底部"),
    "滚到页底": ("End", "回到底部"),
    "滚到最底": ("End", "回到底部"),
    "往下滚到底": ("End", "回到底部"),
    "往下滚到最底": ("End", "回到底部"),
    "滚到页顶": ("Home", "回到顶部"),
    "往上滚到顶": ("Home", "回到顶部"),
    "往上滚到最顶": ("Home", "回到顶部"),
    "往上滚动到顶": ("Home", "回到顶部"),
    "向上滚动到顶": ("Home", "回到顶部"),
    "向上滚动到最顶": ("Home", "回到顶部"),
    "滚动到最顶部": ("Home", "回到顶部"),
    "滚动到页面顶部": ("Home", "回到顶部"),
    "往上滚一屏": ("PageUp", "向上翻页"),
    "往下滚动到底": ("End", "回到底部"),
    "往下滚动到最底": ("End", "回到底部"),
    "向下滚动到底": ("End", "回到底部"),
    "滚动到最底部": ("End", "回到底部"),
    "滚动到页面底部": ("End", "回到底部"),
    "下拉到页面底部": ("End", "回到底部"),
    "把页面拉到底部": ("End", "回到底部"),
    "回到顶部": ("Home", "回到顶部"),
    "页面滚到顶部": ("Home", "回到顶部"),
    "到顶部": ("Home", "回到顶部"),
    "滚到顶部": ("Home", "回到顶部"),
    "滚到最上面": ("Home", "回到顶部"),
    "滚回顶部": ("Home", "回到顶部"),
    "滚到页面上方": ("Home", "回到顶部"),
    "拉到最上面": ("Home", "回到顶部"),
    "滚动到顶端": ("Home", "回到顶部"),
    "页面滚到最上头": ("Home", "回到顶部"),
    "滚到最顶上": ("Home", "回到顶部"),
    "滚到页面最上面": ("Home", "回到顶部"),
    "网页滚到最上面": ("Home", "回到顶部"),
    "页面滚到最顶上": ("Home", "回到顶部"),
    "滚轮滚到最上面": ("Home", "回到顶部"),
    "回到最上面": ("Home", "回到顶部"),
    "跳到页面最上面": ("Home", "回到顶部"),
    "跳到最上面": ("Home", "回到顶部"),
    "跳到页面顶部": ("Home", "回到顶部"),
    "翻到页面最上面": ("Home", "回到顶部"),
    "回到页面最上面": ("Home", "回到顶部"),
    "去顶部": ("Home", "回到顶部"),
    "跳转到顶部": ("Home", "回到顶部"),
    "返回顶部": ("Home", "回到顶部"),
    "返回页面顶部": ("Home", "回到顶部"),
    "回顶部": ("Home", "回到顶部"),
    "回页面顶部": ("Home", "回到顶部"),
    "跳到顶部": ("Home", "回到顶部"),
    "回到底部": ("End", "回到底部"),
    "返回底部": ("End", "回到底部"),
    "返回页面底部": ("End", "回到底部"),
    "回页面底部": ("End", "回到底部"),
    "回底部": ("End", "回到底部"),
    "跳到底部": ("End", "回到底部"),
    "跳到最底部": ("End", "回到底部"),
    "回最底部": ("End", "回到底部"),
    "跳到页面最下面": ("End", "回到底部"),
    "跳到最下面": ("End", "回到底部"),
    "跳到页面底部": ("End", "回到底部"),
    "翻到页面底部": ("End", "回到底部"),
    "翻到底部": ("End", "回到底部"),
    "到底部": ("End", "回到底部"),
    "滚到底部": ("End", "回到底部"),
    "滚到最下面": ("End", "回到底部"),
    "回到页面底部": ("End", "回到底部"),
    "滚到底部去": ("End", "回到底部"),
    "网页拉到最底下": ("End", "回到底部"),
    "滚到最底下": ("End", "回到底部"),
    "滚到页面最下面": ("End", "回到底部"),
    "网页滚到最底下": ("End", "回到底部"),
    "页面滚到最底下": ("End", "回到底部"),
    "滚轮滚到最下面": ("End", "回到底部"),
    "页面滚到底": ("End", "回到底部"),
    "把页面往下滚到底": ("End", "回到底部"),
    "页面往下滚到底": ("End", "回到底部"),
    "滚轮往下滚到底": ("End", "回到底部"),
    "滚轮滚到底": ("End", "回到底部"),
    "滚轮到底": ("End", "回到底部"),
    "去底部": ("End", "回到底部"),
    "跳转到底部": ("End", "回到底部"),
    "capslock": ("CapsLock", "大写锁定"),
    "printscreen": ("PrintScreen", "截屏键"),
    "prtsc": ("PrintScreen", "截屏键"),
}
_KEYBOARD_SINGLE_KEY_BY_PREFIX: tuple[tuple[str, str, str], ...] = (
    ("开发者工具", "F12", "开发者工具"),
    ("打开开发者工具", "F12", "开发者工具"),
    ("打开devtools", "F12", "开发者工具"),
    ("devtools", "F12", "开发者工具"),
    ("developertools", "F12", "开发者工具"),
    ("刷新", "F5", "刷新"),
    ("刷新页面", "F5", "刷新"),
    ("全屏显示网页", "F11", "切换全屏"),
    ("网页全屏", "F11", "切换全屏"),
    ("网页全屏显示", "F11", "切换全屏"),
    ("当前网页全屏", "F11", "切换全屏"),
    ("全屏显示当前网页", "F11", "切换全屏"),
    ("全屏显示当前页面", "F11", "切换全屏"),
    ("进入全屏", "F11", "切换全屏"),
    ("进入全屏模式", "F11", "切换全屏"),
    ("进入网页全屏", "F11", "切换全屏"),
    ("进入网页全屏模式", "F11", "切换全屏"),
    ("取消全屏", "F11", "切换全屏"),
    ("退出网页全屏", "F11", "切换全屏"),
    ("退出网页全屏模式", "F11", "切换全屏"),
    ("退出全屏模式", "F11", "切换全屏"),
    ("全屏", "F11", "切换全屏"),
    ("全屏显示", "F11", "切换全屏"),
    ("窗口全屏", "F11", "切换全屏"),
    ("把窗口全屏", "F11", "切换全屏"),
    ("让窗口全屏", "F11", "切换全屏"),
    ("把窗口变成全屏", "F11", "切换全屏"),
    ("让窗口变成全屏", "F11", "切换全屏"),
    ("把窗口弄成全屏", "F11", "切换全屏"),
    ("窗口全屏显示", "F11", "切换全屏"),
    ("窗口变成全屏", "F11", "切换全屏"),
    ("全屏当前窗口", "F11", "切换全屏"),
    ("把当前窗口全屏", "F11", "切换全屏"),
    ("窗口退出全屏", "F11", "切换全屏"),
    ("把窗口退出全屏", "F11", "切换全屏"),
    ("退出全屏", "F11", "切换全屏"),
    ("切换全屏", "F11", "切换全屏"),
    ("fullscreen", "F11", "切换全屏"),
)
_KEYBOARD_KEY_NAMES: dict[str, str] = {
    "ctrl": "Ctrl",
    "ctrl键": "Ctrl",
    "control": "Ctrl",
    "control键": "Ctrl",
    "控制": "Ctrl",
    "控制键": "Ctrl",
    "shift": "Shift",
    "shift键": "Shift",
    "上档": "Shift",
    "上档键": "Shift",
    "alt": "Alt",
    "alt键": "Alt",
    "option": "Alt",
    "option键": "Alt",
    "opt": "Alt",
    "win": "Win",
    "win键": "Win",
    "windows": "Win",
    "windows键": "Win",
    "meta": "Win",
    "super": "Win",
    "cmd": "Win",
    "command": "Win",
    "徽标": "Win",
    "徽标键": "Win",
    "开始键": "Win",
    "esc": "Esc",
    "esc键": "Esc",
    "escape": "Esc",
    "退出键": "Esc",
    "enter": "Enter",
    "return": "Enter",
    "回车": "Enter",
    "回车键": "Enter",
    "换行": "Enter",
    "tab": "Tab",
    "tab键": "Tab",
    "制表符": "Tab",
    "space": "Space",
    "spacebar": "Space",
    "空格": "Space",
    "空格键": "Space",
    "backspace": "Backspace",
    "退格": "Backspace",
    "退格键": "Backspace",
    "delete": "Delete",
    "del": "Delete",
    "删除": "Delete",
    "删除键": "Delete",
    "up": "Up",
    "arrowup": "Up",
    "上": "Up",
    "上方向键": "Up",
    "上箭头": "Up",
    "向上箭头": "Up",
    "向上键": "Up",
    "上键": "Up",
    "down": "Down",
    "arrowdown": "Down",
    "下": "Down",
    "下方向键": "Down",
    "下箭头": "Down",
    "向下箭头": "Down",
    "向下键": "Down",
    "下键": "Down",
    "left": "Left",
    "arrowleft": "Left",
    "左": "Left",
    "左方向键": "Left",
    "左箭头": "Left",
    "向左箭头": "Left",
    "向左键": "Left",
    "right": "Right",
    "arrowright": "Right",
    "右": "Right",
    "右方向键": "Right",
    "右箭头": "Right",
    "向右箭头": "Right",
    "向右键": "Right",
    "home": "Home",
    "home键": "Home",
    "end": "End",
    "end键": "End",
    "pageup": "PageUp",
    "pageup键": "PageUp",
    "pgup": "PageUp",
    "pgup键": "PageUp",
    "pagedown": "PageDown",
    "pagedown键": "PageDown",
    "pgdn": "PageDown",
    "pgdn键": "PageDown",
    "insert": "Insert",
    "insert键": "Insert",
    "ins": "Insert",
    "ins键": "Insert",
    "delete键": "Delete",
    "方向键上": "Up",
    "方向键下": "Down",
    "方向键左": "Left",
    "方向键右": "Right",
    "capslock": "CapsLock",
    "printscreen": "PrintScreen",
    "prtsc": "PrintScreen",
    "=": "=",
    "等号": "=",
    "等于": "=",
    "-": "-",
    "减号": "-",
    "+": "+",
    "加号": "+",
    "[": "[",
    "左方括号": "[",
    "]": "]",
    "右方括号": "]",
    "\\": "\\",
    "反斜杠": "\\",
    ";": ";",
    "分号": ";",
    "'": "'",
    "引号": "'",
    ",": ",",
    "逗号": ",",
    ".": ".",
    "句号": ".",
    "/": "/",
    "斜杠": "/",
    "`": "`",
}
_KEYBOARD_MODIFIER_ORDER = ("Ctrl", "Alt", "Shift", "Win")
_KEYBOARD_MODIFIERS = frozenset(_KEYBOARD_MODIFIER_ORDER)
_KEYBOARD_SWITCH_PREFIX_RE = re.compile(
    r"^(?:切换到|切换|切到|切至|切回|转到|转至|打开到|打开|跳转到|跳到|switchto|goto)"
)
_KEYBOARD_LAST_TAB_ALIASES = frozenset(
    ("最后一个标签页", "最后一个标签", "最后一个页签", "最后一个tab", "lasttab", "tab9")
)
_KEYBOARD_TAB_INDEX_RE = re.compile(
    r"^(?:切换到|切换|切到|切至|转到|转至|switchto|goto)?"
    r"(?:第?([一二三四五六七八九1-9])个?(?:标签页|标签|页签|tab)|(?:标签页|标签|页签|tab)([1-9]))$"
)


def _strip_keyboard_switch_prefix(compact: str) -> str:
    return _KEYBOARD_SWITCH_PREFIX_RE.sub("", compact, count=1)
_KEYBOARD_CN_DIGITS = {
    "一": "1",
    "二": "2",
    "三": "3",
    "四": "4",
    "五": "5",
    "六": "6",
    "七": "7",
    "八": "8",
    "九": "9",
}


def _normalize_keyboard_key(raw: str) -> str | None:
    token = (raw or "").strip()
    if not token:
        return None
    lower = token.lower()
    if lower in _KEYBOARD_KEY_NAMES:
        return _KEYBOARD_KEY_NAMES[lower]
    if len(lower) > 1 and lower.endswith("键"):
        stripped = token[:-1].strip()
        if stripped and stripped.lower() != lower:
            return _normalize_keyboard_key(stripped)
    if len(lower) == 1 and lower.isascii() and lower.isalnum():
        return lower.upper()
    if re.fullmatch(r"f(?:[1-9]|1[0-9]|2[0-4])", lower):
        return lower.upper()
    return None


def _keyboard_tab_index(compact: str) -> tuple[str, str] | None:
    if compact in _KEYBOARD_LAST_TAB_ALIASES:
        return "9", "切到最后一个标签页了"
    unprefixed = _strip_keyboard_switch_prefix(compact)
    if unprefixed in _KEYBOARD_LAST_TAB_ALIASES:
        return "9", "切到最后一个标签页了"
    matched = _KEYBOARD_TAB_INDEX_RE.fullmatch(unprefixed) or _KEYBOARD_TAB_INDEX_RE.fullmatch(
        compact
    )
    if matched is None:
        return None
    raw = matched.group(1) or matched.group(2) or ""
    digit = _KEYBOARD_CN_DIGITS.get(raw, raw)
    if not digit or digit not in "123456789":
        return None
    return digit, f"切到第{digit}个标签页了"


def _keyboard_explicit_command(
    base: str,
) -> tuple[dict[str, Any], str] | None:
    lower = base.lower()
    body = ""
    for prefix in (
        "按下快捷键",
        "按快捷键",
        "快捷键",
        "同时按下",
        "同时按",
        "一起按下",
        "一起按",
        "按一下",
        "按键",
        "按下",
        "按住",
        "按",
        "press",
        "hotkey",
        "shortcut",
    ):
        if lower.startswith(prefix) and len(base) > len(prefix):
            body = base[len(prefix) :].strip()
            break
    if not body:
        if re.match(
            r"^(?:ctrl|control|shift|alt|win|windows|cmd|command|meta|super|option|opt|控制|上档|徽标|开始|控制键|上档键|徽标键|开始键)\s*[\s+＋和加]\s*\S",
            base,
            flags=re.IGNORECASE,
        ):
            body = base
    if not body:
        return None
    body = re.sub(r"\s+", " ", body).strip()
    body = re.sub(r"\s+键$", "键", body)
    normalized = body.replace("加号键", "+__PLUSKEY__").replace("加号", "+__PLUSKEY__")
    normalized = re.sub(
        r"\s*(?:再按|然后按|接着按|再加|再加上|然后)\s*", "+", normalized, flags=re.IGNORECASE
    )
    normalized = normalized.replace("＋", "+").replace("和", "+").replace("加", "+")
    if "+" in normalized:
        parts = [part.strip() for part in normalized.split("+") if part.strip()]
    else:
        parts = [part for part in normalized.split() if part]
    if not parts or len(parts) > 4:
        return None
    keys: list[str] = []
    for part in parts:
        part = part.replace("__PLUSKEY__", "加号")
        key = _normalize_keyboard_key(part)
        if key is None:
            return None
        keys.append(key)
    if len(keys) == 1:
        key = keys[0]
        if key in _KEYBOARD_MODIFIERS:
            return None
        return {
            "action": "keyboard_press",
            "key": key,
        }, _keyboard_single_key_speech(key)
    modifiers: list[str] = []
    main_key: str | None = None
    for key in keys:
        if key in _KEYBOARD_MODIFIERS:
            if key in modifiers:
                return None
            modifiers.append(key)
        elif main_key is None:
            main_key = key
        else:
            return None
    if main_key is None:
        return None
    ordered = [key for key in _KEYBOARD_MODIFIER_ORDER if key in modifiers]
    ordered.append(main_key)
    combo_parts = ["加号" if key == "+" else key for key in ordered]
    combo = "+".join(combo_parts)
    return {"action": "keyboard_hotkey", "keys": ordered}, f"按了快捷键「{combo}」"


def _keyboard_single_key_speech(key: str, fallback: str = "") -> str:
    if key == "Enter":
        return "按了回车"
    if key == "Space":
        return "按了空格"
    if key == "Esc":
        return "按了Esc键"
    if key == "Backspace":
        return "按了退格键"
    if key == "Delete":
        return "按了删除键"
    if key == "Insert":
        return "按了插入键"
    if key == "Tab":
        return "按了Tab键"
    if key == "Up":
        return "按了上方向键"
    if key == "Down":
        return "按了下方向键"
    if key == "Left":
        return "按了左方向键"
    if key == "Right":
        return "按了右方向键"
    if key == "Home":
        return "回到顶部了"
    if key == "End":
        return "回到底部了"
    if key == "PageUp":
        return "向上翻页了"
    if key == "PageDown":
        return "向下翻页了"
    if key == "CapsLock":
        return "切换大写锁定了"
    if key == "PrintScreen":
        return "按了截屏键"
    return f"按了{fallback or key}"


def _keyboard_shortcut_goal(goal: str) -> tuple[dict[str, Any], str] | None:
    """识别纯键盘快捷键口令,复用既有 keyboard_press / keyboard_hotkey 一次执行。"""
    base = _normalize_text(goal).strip().rstrip("。.!！?？,，;；")
    base = re.sub(r"^(?:小方|豆包)[\s,，。.!！?？、;；:：~～]*", "", base).strip()
    base = _strip_polite_prefixes(base).strip()
    base = _KEYBOARD_TAIL_PARTICLE_RE.sub("", base).strip()
    raw_compact = re.sub(r"\s+", "", base).lower()
    base = _strip_action_connectors(base).strip()
    base = _KEYBOARD_TAIL_PARTICLE_RE.sub("", base).strip()
    if not base or len(base) > 60:
        return None
    compact = re.sub(r"\s+", "", base).lower()
    compact = re.sub(
        r"^(关闭|关掉|关上|打开|新建|刷新|复制|粘贴|剪切|保存|撤销|重做|全选|切换|查看|下载|删除)一下(?=.+)",
        r"\1",
        compact,
    )
    compact = re.sub(
        r"^(?:输入一下|输入|敲一下|敲|打一下|打)(?:一个|个)?(?=回车|换行|空格|退格|删除|esc|tab|方向键|上键|下键)",
        "",
        compact,
    )
    if raw_compact in _KEYBOARD_LAST_TAB_ALIASES or compact in _KEYBOARD_LAST_TAB_ALIASES:
        return {
            "action": "keyboard_hotkey",
            "keys": ["Ctrl", "9"],
        }, "好了，切到最后一个标签页了。"
    alias = _KEYBOARD_HOTKEY_ALIASES.get(compact)
    if alias is None and raw_compact != compact:
        # “再开一个网页/再开一页”这类口令里的“再”会被连接词清洗掉，先按原词表命中。
        alias = _KEYBOARD_HOTKEY_ALIASES.get(raw_compact)
    if alias is None:
        unprefixed = _strip_keyboard_switch_prefix(compact)
        if unprefixed != compact and unprefixed.startswith(
            ("上一个", "下一个", "上一标签", "下一标签", "最后一个")
        ):
            alias = _KEYBOARD_HOTKEY_ALIASES.get(unprefixed)
    if alias is not None:
        keys, speech = alias
        if keys is None:
            return {"action": "keyboard_press", "key": "F5"}, f"好了，{speech}。"
        return {"action": "keyboard_hotkey", "keys": list(keys)}, f"好了，{speech}。"
    for alias in _KEYBOARD_SINGLE_KEY_BY_PREFIX:
        if compact == alias[0]:
            return {
                "action": "keyboard_press",
                "key": alias[1],
            }, f"好了，打开{alias[2]}了。" if alias[2] == "开发者工具" else f"好了，{alias[2]}了。"
    if compact in _KEYBOARD_PRESS_ALIASES:
        key, spoken = _KEYBOARD_PRESS_ALIASES[compact]
        return {
            "action": "keyboard_press",
            "key": key,
        }, f"好了，{_keyboard_single_key_speech(key, spoken)}。"
    tab_dim = _keyboard_tab_index(compact)
    if tab_dim is not None:
        digit, speech = tab_dim
        return {
            "action": "keyboard_hotkey",
            "keys": ["Ctrl", digit],
        }, f"好了，{speech}。"
    explicit = _keyboard_explicit_command(base)
    if explicit is not None:
        payload, speech = explicit
        return payload, f"好了，{speech}。"
    return None


_WINDOW_TOPMOST_ON = frozenset(
    (
        "置顶",
        "置顶一下",
        "窗口置顶",
        "窗口置顶一下",
        "把窗口置顶",
        "把窗口置顶一下",
        "把当前窗口置顶",
        "当前窗口置顶",
        "置顶窗口",
        "置顶当前窗口",
        "置顶这个窗口",
        "把窗口设为置顶",
        "把窗口设置成置顶",
        "窗口设为置顶",
        "设为置顶",
        "开启置顶",
        "打开置顶",
        "把窗口放在最前面",
        "窗口放到最前面",
        "把窗口放到最前",
        "窗口放到最前",
        "把窗口固定在最前面",
        "窗口固定在最前面",
        "把窗口固定在最前",
        "窗口固定在最前",
        "把窗口一直放在最前面",
        "让窗口一直在最前面",
        "让窗口一直最前",
        "窗口一直最前",
        "把窗口固定在屏幕最前面",
        "把当前窗口放在最前",
        "当前窗口放在最前",
        "把当前窗口放最前",
        "窗口放在最前",
        "窗口放最前",
        "窗口置顶显示",
        "把窗口置顶显示",
        "将窗口置顶显示",
    )
)
_WINDOW_TOPMOST_OFF = frozenset(
    (
        "取消置顶",
        "取消置顶一下",
        "取消一下置顶",
        "取消窗口置顶",
        "取消窗口置顶一下",
        "把窗口取消置顶",
        "取消当前窗口置顶",
        "把当前窗口取消置顶",
        "当前窗口取消置顶",
        "退出窗口置顶",
        "退出窗口置顶一下",
        "把窗口置顶取消",
        "把当前窗口置顶取消",
        "窗口置顶取消",
        "把窗口的置顶取消",
        "取消窗口最前",
        "取消最前",
        "关闭置顶",
        "别置顶了",
        "别置顶",
        "不要置顶了",
        "不要置顶",
        "把窗口取消最前",
        "取消窗口固定最前",
        "把窗口取消置顶一下",
        "不要让窗口置顶",
        "不要窗口置顶",
        "别把窗口置顶",
        "别把窗口置顶了",
    )
)
_WINDOW_SHOW_DESKTOP = frozenset(
    (
        "显示桌面",
        "显示桌面一下",
        "回到桌面",
        "回到桌面一下",
        "回到桌面上",
        "切到桌面",
        "切换到桌面",
        "返回桌面",
        "回桌面",
        "最小化所有窗口",
        "最小化全部窗口",
        "把所有窗口最小化",
        "把全部窗口最小化",
        "收起所有窗口",
        "收起全部窗口",
        "把所有窗口收起",
        "把全部窗口收起",
    )
)
_WINDOW_SUBJECT_PATTERN = r"(?:当前|这个|现在这个|当前活动|活动|我的)?窗口"
_WINDOW_TOPMOST_ON_RE = re.compile(
    r"^(?:把|将|让)?"
    + _WINDOW_SUBJECT_PATTERN
    + r"(?:设为|设置成|设置到|放到|放在|固定到|固定在|固定在屏幕|一直在|一直放在)?"
    r"(?:置顶|最前|最前面|屏幕最前|屏幕最前面)(?:显示|一下|了)?$"
)
_WINDOW_TOPMOST_OFF_RE = re.compile(
    r"^(?:把|将|让)?"
    + _WINDOW_SUBJECT_PATTERN
    + r"(?:取消|关闭|去掉|撤掉|退出)(?:一下)?(?:置顶|最前|最前面|窗口置顶)(?:一下|了|吧)?$"
    r"|^(?:取消|关闭|退出)(?:当前|这个|现在这个|当前活动|活动|我的)?窗口(?:的)?"
    r"(?:置顶|最前|最前面)(?:一下|了|吧)?$"
    r"|^(?:把|将|让)?"
    + _WINDOW_SUBJECT_PATTERN
    + r"(?:的)?(?:置顶|最前|最前面)(?:给|它)?(?:取消|关闭|退出|关掉)(?:一下|了|吧)?$"
    r"|^(?:别|不要)(?:把|将|让)?"
    + _WINDOW_SUBJECT_PATTERN
    + r"(?:置顶|放在最前|放到最前|放最前|在最前|在最前面)(?:一下|了)?$"
    r"|^(?:把|将|让)?"
    + _WINDOW_SUBJECT_PATTERN
    + r"(?:别|不要|不用)(?:再)?(?:置顶|放在最前|放到最前|放最前|在最前|在最前面)(?:一下|了)?$"
)
_WINDOW_ANCHOR_OPTIONS: tuple[tuple[str, str, str], ...] = (
    (r"(?:最)?(?:左上角|左上边|左上侧|左上)", "top-left", "左上角"),
    (r"(?:最)?(?:右上角|右上边|右上侧|右上)", "top-right", "右上角"),
    (r"(?:最)?(?:左下角|左下边|左下侧|左下)", "bottom-left", "左下角"),
    (r"(?:最)?(?:右下角|右下边|右下侧|右下)", "bottom-right", "右下角"),
    (r"(?:最)?(?:左边缘|左边|左侧|左面|左半边|左半屏|左沿|左)", "left", "左边"),
    (r"(?:最)?(?:右边缘|右边|右侧|右面|右半边|右半屏|右沿|右)", "right", "右边"),
    (r"(?:最)?(?:上边缘|正上方|顶边|顶部|顶端|上方|上面|上边|上沿|上)", "top", "顶部"),
    (r"(?:最)?(?:下边缘|正下方|底边|底部|底端|下方|下面|下边|下沿|下)", "bottom", "底部"),
)
_WINDOW_ANCHOR_RE = re.compile(
    r"^(?:把|将|让)?"
    + _WINDOW_SUBJECT_PATTERN
    + r"(?:靠到|靠着|贴靠到|贴着|贴到|靠向|贴向|靠齐|对齐到|对齐|靠|靠拢|居|贴靠|贴|放到|放在|摆到|摆在|"
    r"移到|移动到|挪到|挪动到|移至|停在|停到|弄到|拖到|搬到|放(?!(?:左|右)半屏|全屏|满屏)|摆(?!(?:左|右)半屏|全屏|满屏))"
    r"(?:屏幕|显示器)?"
    r"(?P<anchor>"
    + "|".join(option[0] for option in _WINDOW_ANCHOR_OPTIONS)
    + r")(?:去|上)?(?:一点儿|一点|一些|点)?(?:一下)?$"
)
_WINDOW_TOWARD_ANCHOR_RE = re.compile(
    r"^(?:把|将|让)?"
    + _WINDOW_SUBJECT_PATTERN
    + r"(?:往|向|朝)(?:屏幕|显示器)?(?P<anchor>"
    + "|".join(option[0] for option in _WINDOW_ANCHOR_OPTIONS)
    + r")(?:方向|那边|去)?(?:移过去|挪过去|靠过去|贴过去|靠拢|贴靠|移|挪|移动|挪动|搬|放|走|靠|贴)(?:过去|一下|一靠|一贴|一挪|一移)?$"
)
_WINDOW_MONITOR_RE = re.compile(
    r"^(?:把|将|让)?"
    + _WINDOW_SUBJECT_PATTERN
    + r"(?:从|由)?(?:主屏幕|主显示屏|主显示器|主屏|当前屏幕|当前显示器|当前屏"
    r"|副屏幕|副显示器|副屏"
    r"|(?:左边|右边|左面|右面|左侧|右侧)(?:的)?(?:屏幕|显示器|屏)"
    r"|左屏|右屏|左屏幕|右屏幕|另一块屏幕|另一块屏|另一块显示器|另一个屏幕|另一个显示器)?(?:上)?"
    r"(?:移回|移回到|挪回|挪回到|放回|搬回|移到|移动到|挪到|挪动到|放到|送到|弄到|拖到|搬到|切换到|切回|切到|切换回)"
    r"(?P<target>"
    r"副屏幕|副显示器|副屏|另一块屏幕|另一块屏|另一块显示器|另一个屏幕|另一个显示器|另一台显示器|另一屏"
    r"|主屏幕|主显示屏|主显示器|主屏"
    r"|下一块屏幕|下一块屏|下一块显示器|下一个显示器|下一台显示器|下一屏"
    r"|上一块屏幕|上一块屏|上一块显示器|上一个显示器|上一台显示器|上一屏"
    r"|(?:左边|左面|左侧|左方)(?:的)?(?:(?:那|这)(?:一)?(?:块|台|个))?(?:屏幕|显示器|屏)"
    r"|左屏|左屏幕|左显示器"
    r"|(?:右边|右面|右侧|右方)(?:的)?(?:(?:那|这)(?:一)?(?:块|台|个))?(?:屏幕|显示器|屏)"
    r"|右屏|右屏幕|右显示器"
    r"|第?[0-9一二三四五六七八九十]+(?:块|台|号|个)?(?:屏|屏幕|显示器)"
    r"|(?:屏幕|显示器)(?:[0-9]+|[一二三四五六七八九十]+)"
    r")(?:的)?(?:中间|中央|正中|中心)?(?:去|上)?(?:一下)?$"
)
_WINDOW_RESIZE_VERBS: tuple[tuple[str, str, int], ...] = (
    ("变窄", "dw", -1),
    ("缩窄", "dw", -1),
    ("调窄", "dw", -1),
    ("宽度减小", "dw", -1),
    ("宽度减少", "dw", -1),
    ("宽度缩小", "dw", -1),
    ("宽度调小", "dw", -1),
    ("宽度减", "dw", -1),
    ("宽度加", "dw", 1),
    ("变宽", "dw", 1),
    ("加宽", "dw", 1),
    ("拉宽", "dw", 1),
    ("弄宽", "dw", 1),
    ("调宽", "dw", 1),
    ("宽度增加", "dw", 1),
    ("宽度加大", "dw", 1),
    ("宽度调大", "dw", 1),
    ("宽度变大", "dw", 1),
    ("变矮", "dh", -1),
    ("压矮", "dh", -1),
    ("降低高度", "dh", -1),
    ("降低", "dh", -1),
    ("调低", "dh", -1),
    ("压低", "dh", -1),
    ("调矮", "dh", -1),
    ("高度减小", "dh", -1),
    ("高度减少", "dh", -1),
    ("高度缩小", "dh", -1),
    ("高度调小", "dh", -1),
    ("高度减", "dh", -1),
    ("高度加", "dh", 1),
    ("变高", "dh", 1),
    ("加高", "dh", 1),
    ("拉高", "dh", 1),
    ("调高", "dh", 1),
    ("弄高", "dh", 1),
    ("高度增加", "dh", 1),
    ("高度加大", "dh", 1),
    ("高度调高", "dh", 1),
    ("高度变大", "dh", 1),
    ("宽", "dw", 1),
    ("窄", "dw", -1),
    ("高", "dh", 1),
    ("矮", "dh", -1),
    ("低", "dh", -1),
)
_WINDOW_RESIZE_RE = re.compile(
    r"^(?:把|将|让)?"
    + _WINDOW_SUBJECT_PATTERN
    + r"(?:的)?(?:(?P<axis>宽度|高度))?(?:稍微|稍稍|略微|变得?)?(?P<verb>"
    + "|".join(verb for verb, _key, _sign in _WINDOW_RESIZE_VERBS)
    + r")(?P<rest>.*)$"
)
_WINDOW_SIZE_NUMBER_RE = re.compile(
    r"^(?:了)?(?P<num>[0-9]+|[零〇一二两三四五六七八九十百千]+)(?:个)?(?:像素|px)?$"
)
_WINDOW_ABSOLUTE_WIDTH_RE = re.compile(
    r"^(?:把|将)?"
    + _WINDOW_SUBJECT_PATTERN
    + r"(?:的)?(?:宽度|宽)"
    r"(?:调到|设为|设置成|设置到|改成|变成|弄成)(?P<num>[0-9]+|[零〇一二两三四五六七八九十百千]+)"
    r"(?:像素|px)?(?:一下)?$"
)
_WINDOW_ABSOLUTE_HEIGHT_RE = re.compile(
    r"^(?:把|将)?"
    + _WINDOW_SUBJECT_PATTERN
    + r"(?:的)?(?:高度|高)"
    r"(?:调到|设为|设置成|设置到|改成|变成|弄成)(?P<num>[0-9]+|[零〇一二两三四五六七八九十百千]+)"
    r"(?:像素|px)?(?:一下)?$"
)


def _window_move_goal(goal: str) -> tuple[dict[str, Any], str] | None:
    """识别只操作当前前台窗口的纯窗口口令,直接复用既有窗口动作。

    只接“最大化/最小化/还原/置顶/居中/贴边/跨屏/相对平移缩放/显示桌面/关闭当前窗口”
    这类没有具名应用或窗口宾语的单步口令;带应用名、复合步骤或疑问句一律交回原桌面链路。
    """
    raw = _normalize_text(goal).strip().rstrip("。.!！?？,，;；~～")
    if not raw or len(raw) > 60:
        return None
    if any(word in raw for word in ("怎么", "如何", "为什么", "什么", "吗", "呢", "?", "？")):
        return None
    compact = _compact_goal_text(raw)
    compact = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", compact)
    compact = _strip_polite_prefixes(compact)
    compact = _strip_action_connectors(compact)
    compact = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", compact)
    if not compact or len(compact) > 40:
        return None
    if any(word in compact for word in ("然后", "接着", "顺便", "并且", "同时", "还有")):
        return None

    if compact in _WINDOW_TOPMOST_ON:
        return (
            {"action": "topmost_window", "enabled": True},
            "好了，把当前窗口置顶了。",
        )
    if compact in _WINDOW_TOPMOST_OFF:
        return (
            {"action": "topmost_window", "enabled": False},
            "好了，取消置顶了。",
        )
    if compact in _WINDOW_SHOW_DESKTOP:
        return {"action": "show_desktop"}, "好了，回到桌面了。"
    if _WINDOW_TOPMOST_ON_RE.fullmatch(compact):
        return (
            {"action": "topmost_window", "enabled": True},
            "好了，把当前窗口置顶了。",
        )
    if _WINDOW_TOPMOST_OFF_RE.fullmatch(compact):
        return (
            {"action": "topmost_window", "enabled": False},
            "好了，取消置顶了。",
        )

    if compact in ("最大化", "最大化一下", "最大化窗口", "把窗口最大化", "窗口最大化") or re.fullmatch(
        r"(?:把|将|让)?"
        + _WINDOW_SUBJECT_PATTERN
        + r"(?:最大化|放到最大|变成最大|设为最大化|(?:铺满|占满)(?:整个)?(?:屏幕|屏)?)(?:一下)?",
        compact,
    ) or re.fullmatch(
        r"(?:把|将)?最大化(?:当前|这个|现在这个|当前活动|活动|我的)?窗口(?:一下)?", compact
    ):
        return {"action": "maximize_window"}, "好了，把当前窗口最大化了。"

    if compact in ("最小化", "最小化一下", "最小化窗口", "把窗口最小化", "窗口最小化") or re.fullmatch(
        r"(?:把|将|让)?"
        + _WINDOW_SUBJECT_PATTERN
        + r"(?:最小化|最小化到任务栏|放到最小|放最小|缩到最小|缩成最小|缩小到最小|缩小成最小|变小到最小|缩到任务栏|收到任务栏)(?:一下)?",
        compact,
    ) or re.fullmatch(
        r"(?:把|将)?最小化(?:当前|这个|现在这个|当前活动|活动|我的)?窗口(?:一下)?", compact
    ):
        return {"action": "minimize_window"}, "好了，把当前窗口最小化了。"

    if compact in (
        "还原窗口",
        "恢复窗口",
        "窗口还原",
        "窗口恢复",
        "还原窗口大小",
        "恢复窗口大小",
        "还原一下",
        "恢复一下",
        "还原到原来大小",
        "还原成原来大小",
        "还原到原来的大小",
        "还原成原来的大小",
        "恢复到原来大小",
        "恢复成原来大小",
        "恢复到原来的大小",
        "恢复成原来的大小",
        "恢复到原来位置",
        "恢复到原来的位置",
        "还原到原来位置",
        "还原到原来的位置",
        "恢复原大小",
        "还原原大小",
        "退出最大化",
        "取消最大化",
        "取消窗口最大化",
        "退出窗口最大化",
        "取消当前窗口最大化",
        "退出当前窗口最大化",
    ) or re.fullmatch(
        r"(?:把|将|让)?"
        + _WINDOW_SUBJECT_PATTERN
        + r"(?:还原|恢复|还原到?原来的?(?:大小|位置)|还原成原来的?(?:大小|位置)|恢复到?原来的?(?:大小|位置)|恢复成原来的?(?:大小|位置)|恢复原大小|还原原大小|退出最大化|取消最大化)(?:一下)?",
        compact,
    ) or re.fullmatch(
        r"(?:取消|退出)(?:当前|这个|现在这个|当前活动|活动|我的)?窗口最大化(?:一下)?", compact
    ) or re.fullmatch(
        r"(?:还原|恢复)(?:当前|这个|现在这个|当前活动|活动|我的)?窗口(?:一下)?", compact
    ):
        return {"action": "restore_window"}, "好了，把窗口还原了。"

    if re.fullmatch(
        r"(?:把|将|让)?"
        + _WINDOW_SUBJECT_PATTERN
        + r"(?:再)?(?:居中|置中|居中显示|置中显示|对准(?:到|在)?(?:屏幕)?(?:正中间|正中央|正中|中心|中间|中央)"
        r"|(?:放|移|挪|弄|回|调|贴|摆)(?:到|在)?(?:屏幕)?(?:正中间|正中央|正中|中心|中间|中央))(?:一下)?",
        compact,
    ) or re.fullmatch(
        r"(?:把)?居中(?:当前|这个|现在这个|当前活动|活动|我的)?窗口(?:一下)?", compact
    ):
        return (
            {"action": "move_window", "center": True},
            "好了，把窗口居中了。",
        )

    if compact in (
        "关闭窗口",
        "关掉窗口",
        "关闭当前窗口",
        "关掉当前窗口",
        "关闭这个窗口",
        "关掉这个窗口",
        "把窗口关掉",
        "把窗口关闭",
        "把当前窗口关掉",
        "把这个窗口关掉",
        "关闭活动窗口",
        "关掉活动窗口",
        "关闭一下窗口",
        "关一下窗口",
    ) or re.fullmatch(
        r"(?:(?:把|将)?"
        + _WINDOW_SUBJECT_PATTERN
        + r"(?:关|关闭|关掉|关上)(?:一下)?"
        r"|(?:关|关闭|关掉|关上)(?:一下)?(?:当前|这个|现在这个|当前活动|活动|我的)?窗口)(?:一下)?",
        compact,
    ):
        return {"action": "close_window"}, "好了，关掉当前窗口了。"

    anchor_match = _WINDOW_TOWARD_ANCHOR_RE.fullmatch(compact) or _WINDOW_ANCHOR_RE.fullmatch(compact)
    if anchor_match:
        token = anchor_match.group("anchor")
        for pattern, anchor, label in _WINDOW_ANCHOR_OPTIONS:
            if re.fullmatch(pattern, token):
                if anchor == "left":
                    reply = "好了，把窗口靠左了。"
                elif anchor == "right":
                    reply = "好了，把窗口靠右了。"
                else:
                    reply = f"好了，把窗口贴到屏幕{label}了。"
                return {"action": "move_window", "anchor": anchor}, reply

    monitor_match = _WINDOW_MONITOR_RE.fullmatch(compact)
    if monitor_match:
        target = monitor_match.group("target")
        if target.startswith(("副", "另一")):
            return (
                {"action": "move_window", "displayRole": "secondary"},
                "好了，把窗口移到副屏了。",
            )
        if target in ("主屏", "主屏幕", "主显示器", "主显示屏"):
            return (
                {"action": "move_window", "monitor": "primary"},
                "好了，把窗口移到主屏了。",
            )
        if target.startswith("下一"):
            return (
                {"action": "move_window", "monitor": "next"},
                "好了，把窗口移到下一块屏幕了。",
            )
        if target.startswith("上一"):
            return (
                {"action": "move_window", "monitor": "prev"},
                "好了，把窗口移到上一块屏幕了。",
            )
        if target.startswith("左"):
            return (
                {"action": "move_window", "monitor": "left"},
                "好了，把窗口移到左边的屏幕了。",
            )
        if target.startswith("右"):
            return (
                {"action": "move_window", "monitor": "right"},
                "好了，把窗口移到右边的屏幕了。",
            )
        number_match = re.search(r"[0-9]+|[一二三四五六七八九十]+", target)
        if number_match:
            raw_number = number_match.group(0)
            if raw_number.isdigit():
                number = int(raw_number)
            else:
                number = _parse_relative_mouse_number(raw_number) or 0
            if 1 <= number <= 16:
                return (
                    {"action": "move_window", "displayIndex": number - 1},
                    f"好了，把窗口移到第{number}块屏了。",
                )

    absolute_width = _WINDOW_ABSOLUTE_WIDTH_RE.fullmatch(compact)
    if absolute_width:
        number = _parse_relative_mouse_number(absolute_width.group("num"))
        if number is not None and 100 <= number <= 10000:
            return (
                {"action": "move_window", "width": number},
                f"好了，把窗口宽度调到{number}像素了。",
            )
    absolute_height = _WINDOW_ABSOLUTE_HEIGHT_RE.fullmatch(compact)
    if absolute_height:
        number = _parse_relative_mouse_number(absolute_height.group("num"))
        if number is not None and 100 <= number <= 10000:
            return (
                {"action": "move_window", "height": number},
                f"好了，把窗口高度调到{number}像素了。",
            )

    uniform_resize = re.fullmatch(
        r"(?:把|将|让)?"
        + _WINDOW_SUBJECT_PATTERN
        + r"(?:再|稍微|稍稍|略微)?(?:变得?)?(?P<verb>放大|缩小|变大|变小|拉大|拉小|调大|调小|弄大|弄小|大|小)(?:一点儿|一点|一些|一下|一点点|点儿|点)?",
        compact,
    )
    if uniform_resize:
        if uniform_resize.group("verb") in ("放大", "变大", "拉大", "调大", "弄大", "大"):
            delta = _RELATIVE_MOUSE_DEFAULT_PX
            reply = "好了，把窗口放大了。"
        else:
            delta = -_RELATIVE_MOUSE_DEFAULT_PX
            reply = "好了，把窗口缩小了。"
        return {"action": "move_window", "dw": delta, "dh": delta}, reply

    axis_adjective = re.fullmatch(
        r"(?:把|将|让)?"
        + _WINDOW_SUBJECT_PATTERN
        + r"(?P<axis>宽度|高度|宽|高|窄|矮|低)(?P<tail>一点儿|一点|一些|一下|点)?",
        compact,
    )
    if axis_adjective:
        axis = axis_adjective.group("axis")
        axis_label = "宽度" if axis in ("宽度", "宽", "窄") else "高度"
        payload_key = "dw" if axis in ("宽度", "宽", "窄") else "dh"
        sign = 1 if axis in ("宽度", "宽", "高度", "高") else -1
        magnitude = _RELATIVE_MOUSE_DEFAULT_PX
        delta = sign * magnitude
        verb_label = "增加" if sign > 0 else "减小"
        return (
            {"action": "move_window", payload_key: delta},
            f"好了，把窗口{axis_label}{verb_label}了{magnitude}像素。",
        )

    resize_match = _WINDOW_RESIZE_RE.fullmatch(compact)
    if resize_match:
        verb = resize_match.group("verb")
        axis = resize_match.group("axis") or ""
        rest = resize_match.group("rest")
        magnitude: int | None
        if rest in ("", "一下", "一点", "一点儿", "一些", "一点点", "点"):
            magnitude = _RELATIVE_MOUSE_DEFAULT_PX
        else:
            number_match = _WINDOW_SIZE_NUMBER_RE.fullmatch(rest)
            magnitude = (
                _parse_relative_mouse_number(number_match.group("num"))
                if number_match
                else None
            )
        if magnitude is not None and 1 <= magnitude <= 10000:
            for candidate, key, sign in _WINDOW_RESIZE_VERBS:
                if candidate != verb:
                    continue
                if key == "dw":
                    axis_label = "宽度"
                    payload_key = "dw"
                else:
                    axis_label = "高度"
                    payload_key = "dh"
                if axis and axis != axis_label:
                    return None
                delta = sign * magnitude
                verb_label = "增加" if sign > 0 else "减小"
                return (
                    {"action": "move_window", payload_key: delta},
                    f"好了，把窗口{axis_label}{verb_label}了{magnitude}像素。",
                )

    relative_match = re.fullmatch(
        r"(?:把|将|让)?" + _WINDOW_SUBJECT_PATTERN + r"(?P<rest>.+)", compact
    )
    if relative_match:
        vector = _parse_relative_mouse_vector(relative_match.group("rest"))
        if vector is not None:
            dx, dy, direction, explicit = vector
            magnitude = max(abs(dx), abs(dy))
            if explicit:
                reply = f"好了，把窗口往{direction}移了{magnitude}像素。"
            else:
                reply = f"好了，把窗口往{direction}挪了一点。"
            return {"action": "move_window", "dx": dx, "dy": dy}, reply
    return None


_APP_LAUNCH_ALIASES: dict[str, str] = {
    "记事本": "记事本",
    "记事本应用": "记事本",
    "记事本软件": "记事本",
    "记事本程序": "记事本",
    "记事本窗口": "记事本",
    "notepad": "记事本",
    "计算器": "计算器",
    "计算器应用": "计算器",
    "计算器软件": "计算器",
    "计算器程序": "计算器",
    "计算器窗口": "计算器",
    "calc": "计算器",
    "calculator": "计算器",
    "画图": "画图",
    "画图应用": "画图",
    "画图软件": "画图",
    "画图程序": "画图",
    "画图窗口": "画图",
    "paint": "画图",
    "mspaint": "画图",
    "资源管理器": "资源管理器",
    "文件资源管理器": "资源管理器",
    "资源管理器窗口": "资源管理器",
    "文件资源管理器窗口": "资源管理器",
    "此电脑": "资源管理器",
    "我的电脑": "资源管理器",
    "文件管理器": "资源管理器",
    "explorer": "资源管理器",
    "浏览器": "浏览器",
    "浏览器窗口": "浏览器",
    "edge浏览器": "浏览器",
    "edge": "浏览器",
    "microsoft edge": "浏览器",
    "microsoftedge": "浏览器",
}
_APP_TO_FRONT_RE = re.compile(
    r"^(?:把|将)(?P<name>.+?)(?:窗口|应用)?(?:切到|切换到|调到|提到|唤到|拉到|放到|顶到|叫到|送到|弄到|移到|挪到)(?:前台|前面|最前面|最前)(?:来)?$"
)
_APP_SUMMON_RE = re.compile(
    r"^(?:让|叫)(?P<name>.+?)(?:窗口|应用)?(?:到|来到|回到)(?:前台|前面|最前面|最前)来?$"
)
_APP_ACTIVATE_PREFIXES = (
    "切换到窗口",
    "切到窗口",
    "切换到",
    "切换至",
    "切到",
    "切回",
    "切换回",
    "切至",
    "转到",
    "转回",
    "激活窗口",
    "激活",
)
_APP_RETURN_PREFIXES = ("返回到", "返回", "回到")
_APP_RETURN_SAFE_NAMES = frozenset(
    (
        "记事本",
        "计算器",
        "画图",
        "资源管理器",
        "文件资源管理器",
        "浏览器",
        "微信",
        "企业微信",
        "钉钉",
        "飞书",
        "qq",
        "wps",
        "word",
        "excel",
        "powerpoint",
        "终端",
        "命令提示符",
        "powershell",
        "cmd",
    )
)
_APP_NAME_SAFE_RE = re.compile(r"^[0-9A-Za-z\u4e00-\u9fff ._-]+$")
_APP_NAME_BLOCK_WORDS = (
    "标签",
    "页签",
    "屏幕",
    "桌面",
    "任务栏",
    "通知",
    "按钮",
    "菜单",
    "删除",
    "删掉",
    "清空",
    "格式化",
    "卸载",
    "关机",
    "重启",
    "付款",
    "支付",
    "转账",
    "购买",
    "发送",
    "提交",
    "密码",
    "验证码",
    "私钥",
    "助记词",
)
_APP_ACTIVATE_BLOCK_NAMES = frozenset(
    (
        "上一个",
        "下一个",
        "上一个窗口",
        "下一个窗口",
        "上一窗口",
        "下一窗口",
        "它",
        "这个",
        "那个",
        "当前",
        "当前窗口",
        "现在",
    )
)


def _strip_app_name_suffixes(value: str) -> str:
    """循环剥离叠加的应用类别后缀,如“记事本应用程序窗口”“notepad app”。"""
    text = str(value or "").strip()
    changed = True
    while changed and text:
        changed = False
        for suffix in ("窗口", "应用", "软件", "程序", "一下"):
            if text.endswith(suffix) and len(text) > len(suffix):
                text = text[: -len(suffix)].strip()
                changed = True
                break
        if changed:
            continue
        lower = text.lower()
        for suffix in (" application", " app", " program"):
            if lower.endswith(suffix) and len(text) > len(suffix):
                text = text[: -len(suffix)].strip()
                changed = True
                break
    return text


def _app_focus_goal(goal: str) -> tuple[dict[str, Any], str] | None:
    """识别“打开内置安全应用/切到某个窗口”口令,复用既有 launch_app / activate_window。"""
    raw = _normalize_text(goal).strip().rstrip("。.!！?？,，;；~～")
    if not raw or len(raw) > 60:
        return None
    if any(
        word in raw
        for word in (
            "怎么",
            "如何",
            "为什么",
            "为啥",
            "是什么",
            "什么意思",
            "教我",
            "教程",
            "原理",
            "区别",
            "步骤是什么",
            "怎么回事",
        )
    ):
        return None
    text = _strip_polite_prefixes(raw)
    text = _strip_action_connectors(text)
    text = re.sub(r"[吧呀啊嘛呗呢哈吗了]+$", "", text).strip()
    if not text or len(text) > 40:
        return None
    lower = text.lower()

    name_raw: str | None = None
    for prefix in (
        "重新打开一下",
        "再打开一次",
        "再打开一下",
        "重新打开",
        "重新启动",
        "再打开",
        "再次打开",
        "打开一下",
        "启动一下",
        "运行一下",
        "打开",
        "启动",
        "运行",
        "开一下",
        "开个",
        "开启",
        "调出来",
        "调出一下",
        "调出",
        "唤出",
        "唤醒",
        "唤起",
    ):
        if text.startswith(prefix) and len(text) > len(prefix):
            name_raw = text[len(prefix) :].strip()
            break
    if name_raw is not None:
        name_raw = re.sub(r"^(?:一个|个|一次|一遍)", "", name_raw.strip()).strip()
    if name_raw is None and lower.startswith("open "):
        name_raw = text[5:].strip()
    if name_raw is None and lower.startswith("launch "):
        name_raw = text[7:].strip()
    if name_raw is not None:
        alias_key = re.sub(r"\s+", " ", name_raw.strip().strip("“”\"'‘’")).strip().lower()
        if " " in alias_key:
            alias_key = re.sub(r"\s+", " ", alias_key)
        canonical = _APP_LAUNCH_ALIASES.get(alias_key)
        if canonical is None:
            trimmed_key = _strip_app_name_suffixes(alias_key)
            if trimmed_key != alias_key:
                canonical = _APP_LAUNCH_ALIASES.get(trimmed_key)
        if canonical is None:
            return None
        return (
            {"action": "launch_app", "name": canonical},
            f"好了，打开{canonical}了。",
        )

    for prefix in _APP_RETURN_PREFIXES:
        if text.startswith(prefix) and len(text) > len(prefix):
            candidate = _strip_app_name_suffixes(text[len(prefix) :].strip())
            canonical = _APP_LAUNCH_ALIASES.get(candidate.lower())
            safe_candidate = canonical or candidate
            if (
                safe_candidate
                and len(safe_candidate) <= 24
                and _APP_NAME_SAFE_RE.fullmatch(safe_candidate)
                and (
                    safe_candidate.lower() in _APP_RETURN_SAFE_NAMES
                    or candidate.lower() in _APP_RETURN_SAFE_NAMES
                )
            ):
                return (
                    {"action": "activate_window", "window": candidate},
                    f"好了，切回{candidate}了。",
                )

    front_match = _APP_TO_FRONT_RE.fullmatch(text) or _APP_SUMMON_RE.fullmatch(text)
    if front_match is not None:
        name_raw = front_match.group("name").strip()
    if name_raw is None:
        for prefix in _APP_ACTIVATE_PREFIXES:
            if text.startswith(prefix) and len(text) > len(prefix):
                name_raw = text[len(prefix) :].strip()
                break
    if name_raw is None and lower.startswith("switch to "):
        name_raw = text[10:].strip()
    if name_raw is None and lower.startswith("activate "):
        name_raw = text[9:].strip()
    if name_raw is None:
        subject_launch = re.fullmatch(
            r"(?:把|将)(?P<name>.+?)(?:启动起来|运行起来|调出来|叫出来|拉出来|弄出来|开起来|"
            r"打开|启动|运行|开一下|开开)(?:一下)?",
            text,
        )
        if subject_launch is not None:
            key = subject_launch.group("name").strip()
            key = re.sub(r"^(?:一个|个)", "", key).strip()
            key = _strip_app_name_suffixes(key).lower()
            canonical = _APP_LAUNCH_ALIASES.get(key)
            if canonical is not None:
                return (
                    {"action": "launch_app", "name": canonical},
                    f"好了，打开{canonical}了。",
                )
    if name_raw is None:
        call_out = re.fullmatch(r"(?:叫|让)(?P<name>.+?)(?:窗口|应用)?出来(?:一下)?", text)
        if call_out is not None:
            key = call_out.group("name").strip()
            key = re.sub(r"^(?:一个|个)", "", key).strip()
            key = _strip_app_name_suffixes(key).lower()
            canonical = _APP_LAUNCH_ALIASES.get(key)
            if canonical is not None:
                return (
                    {"action": "launch_app", "name": canonical},
                    f"好了，打开{canonical}了。",
                )
    if name_raw is None:
        display_match = (
            re.fullmatch(r"显示(?:一下)?(?P<name>.+?)出来", text)
            or re.fullmatch(r"显示(?:一下)?(?P<name>.+)", text)
            or re.fullmatch(r"(?:把|将)(?P<name>.+?)(?:显示出来|显示一下|显示)", text)
        )
        if display_match is not None:
            key = display_match.group("name").strip()
            key = re.sub(r"^(?:一个|个)", "", key).strip()
            key = _strip_app_name_suffixes(key).lower()
            canonical = _APP_LAUNCH_ALIASES.get(key)
            if canonical is not None:
                return (
                    {"action": "activate_window", "window": canonical},
                    f"好了，切到{canonical}了。",
                )
    if name_raw is None:
        switch_out = re.fullmatch(r"(?:把|将)?(?P<name>.+?)(?:切出来|调出来|叫出来)(?:一下)?", text)
        if switch_out is not None:
            key = switch_out.group("name").strip()
            key = re.sub(r"^(?:一个|个)", "", key).strip()
            key = _strip_app_name_suffixes(key).lower()
            canonical = _APP_LAUNCH_ALIASES.get(key)
            if canonical is not None:
                return (
                    {"action": "activate_window", "window": canonical},
                    f"好了，切到{canonical}了。",
                )
        switch_back = re.fullmatch(r"(?P<name>.+?)切回来(?:一下)?", text)
        if switch_back is not None:
            key = switch_back.group("name").strip()
            key = re.sub(r"^(?:一个|个)", "", key).strip()
            key = _strip_app_name_suffixes(key).lower()
            canonical = _APP_LAUNCH_ALIASES.get(key)
            if canonical is not None:
                return (
                    {"action": "activate_window", "window": canonical},
                    f"好了，切到{canonical}了。",
                )
    if name_raw is None:
        return None
    name = name_raw.lstrip(" :：").strip().strip("“”\"'‘’")
    name = _strip_app_name_suffixes(name)
    if (
        not name
        or len(name) > 24
        or name in _APP_ACTIVATE_BLOCK_NAMES
        or not _APP_NAME_SAFE_RE.fullmatch(name)
        or any(word in name for word in _APP_NAME_BLOCK_WORDS)
    ):
        return None
    return (
        {"action": "activate_window", "window": name},
        f"好了，切到{name}了。",
    )


_TYPING_PREFIXES = (
    "输入一下",
    "输一下",
    "键入一下",
    "敲一下",
    "打一下",
    "写一下",
    "输入上",
    "输入一句话",
    "输入一句",
    "输入一行字",
    "输入一行",
    "输入一段文字",
    "输入一段文本",
    "输入这段话",
    "输入这段文字",
    "输入这句话",
    "输入一段话",
    "输入一段",
    "输入文字",
    "打一行字",
    "打一句",
    "打一行",
    "打一段",
    "写一句话",
    "写一句",
    "写一行",
    "写一段话",
    "写一段",
    "写下来",
    "写下",
    "写个",
    "打字",
    "写入",
    "敲一句",
    "键入一句",
    "输入",
    "打出来",
    "打上",
    "打出",
    "敲出",
    "敲上",
    "敲入",
    "键入",
)
_TYPING_ACTION_CHAIN_RE = re.compile(
    r"(?:然后|接着|随后|再)(?:按|点|回车|保存|发送|打开|关闭|切换|复制|粘贴|输入|删除|关掉|写|敲|打|打字|键入|"
    r"输(?!出|入|送|电|血|液|赢|家|球|钱))"
    r"|(?:后|之后|以后|然后|接着|再)?(?:换行|另起一行|回车)[\s,，、]*(?:然后|接着|随后|再)?[\s,，、]*(?:按|点|输入|打字|键入|敲|写|打|保存|发送|打开|关闭|切换|复制|粘贴|删除|关掉)"
)


_SPOKEN_CASE_VERB_PATTERN = r"(?:变成|变大|改成|改为|转成|转为|换成|换为|调成|调整为|调整成|变为|变)?"
_SPOKEN_CASE_MODIFIER_PATTERN = (
    r"(?:"
    r"每(?:个)?(?:单词|词)(?:的)?(?:首字母|开头)(?:都)?" + _SPOKEN_CASE_VERB_PATTERN + r"(?:都)?"
    r"|单词(?:的)?首字母(?:都)?" + _SPOKEN_CASE_VERB_PATTERN + r"(?:都)?"
    r"|每(?:个)?字母(?:都)?"
    r"|首字母(?:都)?" + _SPOKEN_CASE_VERB_PATTERN + r"(?:都)?"
    r"|所有(?:的)?(?:字母)?(?:都)?"
    r"|全部(?:的)?(?:字母)?(?:都)?"
    r"|全(?:部)?(?:字母)?(?:都)?"
    r")?"
)
_SPOKEN_CASE_SUFFIX_RE = re.compile(
    r"(?P<lead>(?:的)?(?:变成|改成|转成|切换成|换成|换为|转为|改为|调成|变为|调整为|调整成|设为|设置成)?)?"
    r"(?P<case>" + _SPOKEN_CASE_MODIFIER_PATTERN + r"(?:大|小)写)"
    r"(?:字母|形式|模式|样式)?$"
)
_SPOKEN_CASE_PREFIX_RE = re.compile(
    r"^(?P<case>" + _SPOKEN_CASE_MODIFIER_PATTERN + r"(?:大|小)写)"
    r"(?:字母|形式|模式|样式)?(?:的)?(?P<rest>.+)$"
)


def _apply_spoken_case_transform(text: str, case: str) -> str:
    """把“首字母大写/每个单词首字母大写/全大写”等口语大小写作用到英文正文。"""
    if "首字母" in case or "开头" in case:
        if "单词" in case or "词" in case or "开头" in case:
            if "大" in case:
                return re.sub(r"(?<![A-Za-z])([a-z])", lambda m: m.group(1).upper(), text)
            return re.sub(r"(?<![A-Za-z])([A-Z])", lambda m: m.group(1).lower(), text)
        if "大" in case:
            return re.sub(r"^([^A-Za-z]*)([a-z])", lambda m: m.group(1) + m.group(2).upper(), text, count=1)
        return re.sub(r"^([^A-Za-z]*)([A-Z])", lambda m: m.group(1) + m.group(2).lower(), text, count=1)
    if "大" in case:
        return text.upper()
    return text.lower()


_SPOKEN_PUNCTUATION_VALUES: dict[str, str] = {
    "逗号": "，",
    "中文逗号": "，",
    "全角逗号": "，",
    "英文逗号": ",",
    "半角逗号": ",",
    "句号": "。",
    "中文句号": "。",
    "全角句号": "。",
    "英文句号": ".",
    "半角句号": ".",
    "感叹号": "！",
    "叹号": "！",
    "中文感叹号": "！",
    "全角感叹号": "！",
    "英文感叹号": "!",
    "英文叹号": "!",
    "半角感叹号": "!",
    "问号": "？",
    "中文问号": "？",
    "全角问号": "？",
    "英文问号": "?",
    "半角问号": "?",
    "顿号": "、",
    "中文顿号": "、",
    "分号": "；",
    "中文分号": "；",
    "英文分号": ";",
    "冒号": "：",
    "中文冒号": "：",
    "英文冒号": ":",
    "左括号": "（",
    "右括号": "）",
    "中文左括号": "（",
    "中文右括号": "）",
    "英文左括号": "(",
    "英文右括号": ")",
    "括号": "（）",
    "中文括号": "（）",
    "英文括号": "()",
    "方括号": "[]",
    "中文方括号": "【】",
    "英文方括号": "[]",
    "左引号": "“",
    "右引号": "”",
    "中文左引号": "“",
    "中文右引号": "”",
    "双引号": "“”",
    "中文双引号": "“”",
    "左双引号": "“",
    "右双引号": "”",
    "英文双引号": "\"\"",
    "英文左双引号": "\"",
    "英文右双引号": "\"",
    "单引号": "‘’",
    "中文单引号": "‘’",
    "左单引号": "‘",
    "右单引号": "’",
    "英文单引号": "''",
    "英文左单引号": "'",
    "英文右单引号": "'",
    "斜杠": "/",
    "正斜杠": "/",
    "反斜杠": "\\",
    "反斜线": "\\",
    "百分号": "%",
    "千分号": "‰",
    "美元符号": "$",
    "美元标志": "$",
    "人民币符号": "¥",
    "井号": "#",
    "井字号": "#",
    "艾特": "@",
    "艾特符号": "@",
    "at符号": "@",
    "星号": "*",
    "米字号": "*",
    "加号": "+",
    "减号": "-",
    "等号": "=",
    "下划线": "_",
    "竖线": "|",
    "管道符": "|",
    "波浪号": "~",
    "插入符号": "^",
    "与符号": "&",
}


def _typing_goal(goal: str) -> tuple[dict[str, Any], str] | None:
    """识别“输入<文字>”这类对当前焦点输入框的确定性键入,复用既有 keyboard_type。"""
    raw = _normalize_text(goal).strip()
    if not raw or len(raw) > 550:
        return None
    if any(
        word in raw
        for word in (
            "怎么",
            "如何",
            "为什么",
            "为啥",
            "是什么",
            "什么意思",
            "教我",
            "教程",
            "原理",
            "区别",
            "步骤是什么",
            "怎么回事",
        )
    ):
        return None
    if any(mark in raw for mark in ("?", "？", "吗")):
        return None
    if _TYPING_ACTION_CHAIN_RE.search(raw):
        return None
    text = _strip_polite_prefixes(raw)
    text = _strip_action_connectors(text).strip()
    box_typing = re.fullmatch(
        r"把(?P<body>.+?)(?:输入|打|敲|写)"
        r"(?:进去|进去吧|到输入框里?|到当前输入框里?|到文本框里?|到搜索框里?|到里面|到当前输入框里?)",
        text,
    )
    if box_typing is not None:
        text = f"输入{box_typing.group('body').strip()}"
    box_in_typing = re.fullmatch(
        r"(?:在|往|到)?(?P<box>搜索框)(?:里|里面|中)"
        r"(?:输入|键入|打字|打(?!印|开|电话|字)|敲|写)(?P<body>.+)",
        text,
    )
    if box_in_typing is not None:
        text = f"输入{box_in_typing.group('body').strip()}"
    box_case_typing = re.fullmatch(
        r"把(?P<body>.+?)(?:变成|改成|转成|切换成|换成|换为|转为|改为|调成|变为|调整为|调整成)?"
        r"(?P<case>" + _SPOKEN_CASE_MODIFIER_PATTERN + r"(?:大|小)写)"
        r"(?:字母|形式|模式|样式)?(?:(?:地)?(?:输入|打|敲|写)(?:进去)?)?",
        text,
    )
    if box_case_typing is not None:
        text = f"输入{box_case_typing.group('body').strip()}{box_case_typing.group('case')}"
    if not text or len(text) > 520:
        return None
    lower = text.lower()
    if text.startswith(("输入框", "输入法")):
        return None
    if _COMPOUND_TRAILING_KEY_RE.fullmatch(text):
        return None
    if text in _TYPING_PREFIXES:
        return None
    body: str | None = None
    for prefix in _TYPING_PREFIXES:
        if text.startswith(prefix) and len(text) > len(prefix):
            body = text[len(prefix) :]
            break
    if body is None and re.match(r"^打[“\"'‘「]", text):
        body = text[1:]
    if body is None and lower.startswith("type "):
        body = text[5:]
    if body is None:
        return None
    body = body.strip()
    body = body.lstrip(":：").strip()
    body = re.sub(
        r"^(?:(?:这|那|下面(?:这|那)?|以下)(?:一)?(?:句|段|行)?(?:话|文字|文本|内容|句子|字)"
        r"|(?:一)?(?:句话|段话|段文字|行字|句子|篇文章|篇文字|文字|文本|内容|字))[:：]\s*",
        "",
        body,
    ).strip()
    body = re.sub(r"^(?:一个|个)(?![人别性体数位子案中])(?=.)", "", body).strip()
    is_spoken_punctuation = False
    punctuation_body = re.sub(
        r"^(?:标点符号|标点|符号)\s*", "", body.rstrip("。.!！;；,，").strip()
    ).strip()
    if punctuation_body in _SPOKEN_PUNCTUATION_VALUES:
        body = _SPOKEN_PUNCTUATION_VALUES[punctuation_body]
        is_spoken_punctuation = True
    body = re.sub(r"^(?:英文|英语|字母)(?=[A-Za-z0-9])", "", body).strip()
    body = re.sub(r"^(?:英文|英语)(?:[:：]\s*|\s+)(?=[A-Za-z0-9])", "", body).strip()
    body = re.sub(r"^数字(?=[0-9０-９零〇一二两三四五六七八九十百千万亿])", "", body).strip()
    body = re.sub(r"^(?:符号|标点|标点符号)(?=[^\w\s\u4e00-\u9fff])", "", body).strip()
    body = re.sub(r"^(?:全角|半角)(?:标点|符号|标点符号)(?=[^\w\s\u4e00-\u9fff])", "", body).strip()
    body = re.sub(r"^(?:中文|汉字)(?=[\u4e00-\u9fff])", "", body).strip()
    case_match = _SPOKEN_CASE_PREFIX_RE.match(body)
    if case_match is not None and re.search(r"[A-Za-z]", case_match.group("rest")):
        body = _apply_spoken_case_transform(
            case_match.group("rest").strip(), case_match.group("case")
        )
    else:
        suffix_case_match = _SPOKEN_CASE_SUFFIX_RE.search(body)
        if suffix_case_match is not None:
            rest = re.sub(r"的$", "", body[: suffix_case_match.start()].strip()).strip()
            if re.search(r"[A-Za-z]", rest):
                body = _apply_spoken_case_transform(rest, suffix_case_match.group("case"))
    if not body or body.startswith(("到", "进", "在", "给", "框", "法", "并", "再", "然后", "接着")):
        return None
    # 只去掉句末语气词和句号类标点,保留文字内部原有的引号、空格与标点内容。
    if not is_spoken_punctuation:
        body = body.rstrip("。.!！;；,，").strip()
        body = body.rstrip("吧呗嘛").strip()
    if not is_spoken_punctuation and len(body) >= 2 and body[0] in "“\"'‘「" and body[-1] in "”\"'’」":
        body = body[1:-1].strip()
    if not body or len(body) > 500 or body in (
        "什么",
        "啥",
        "什么字",
        "啥字",
        "什么内容",
        "啥内容",
        "一句话",
        "一句",
        "一行",
        "一段话",
        "一段",
        "文字",
    ):
        return None
    return (
        {"action": "keyboard_type", "text": body},
        "好了，输入好了。",
    )


_CONTROL_QUESTION_WORDS = (
    "怎么",
    "如何",
    "为什么",
    "为啥",
    "是什么",
    "什么意思",
    "教我",
    "教程",
    "步骤是什么",
    "怎么回事",
)
_CONTROL_CHAIN_RE = re.compile(r"(?:然后|接着|随后|并且|同时|还有)")
_CONTROL_CLICK_VERB_RE = re.compile(
    r"^(?P<verb>"
    r"右键双击|右键三击|右键点击|右键单击|右键点|右键|"
    r"中键双击|中键三击|中键点击|中键单击|中键点|"
    r"左键双击|左键三击|左键点击|左键单击|左键点|"
    r"双击|三击|点击|单击|右击|点一下|点下(?!面|方|边|头|部|层|排|列)|点开|点|按一下|按下(?!面|方|边|头|部|层|排|列)|按(?!住|着)|连按|连续点击|连点|选择|选中|选)"
)
_CONTROL_POSTFIX_CLICK_RE = re.compile(
    r"^(?:把|将)?(?P<target>.+?)(?:上面|上边|上方|里|中|上)?"
    r"(?:(?:轻轻|轻轻地|快速|迅速|慢慢|慢慢地|赶紧|赶快|用力|使劲|微微)地?)?"
    r"(?P<verb>右键双击|右键三击|右键点击|右键单击|右键点|右键|右击|"
    r"中键双击|中键三击|中键点击|中键单击|中键点|"
    r"左键双击|左键三击|左键点击|左键单击|左键点|"
    r"双击|三击|点击|单击|点一下|点下(?!面|方|边|头|部|层|排|列)|点开|点|"
    r"按一下|按下(?!面|方|边|头|部|层|排|列)|连按|按(?!住|着))"
    r"\s*(?P<count>两下|二下|2下|两次|二次|2次|三下|3下|三次|3次|一下|1下|一次|1次)?$"
)
_CONTROL_HOVER_RE = re.compile(
    r"^(?:把|将|让)?(?:鼠标|光标|指针)?"
    r"(?:悬停到|悬停在|悬停|停靠到|停靠在|停靠|移动到|移到|挪到|挪动到|放到|放在|停在|停到)"
    r"(?P<tail>.+)$"
)
_CONTROL_DRAG_RE = re.compile(
    r"^(?:把|将)?(?P<src>.+?)(?:拖放到|拖动到|拖拽到|拖拽至|拖过去|拖进|拖入|拖到|拖至"
    r"|移到|移动到|挪到|挪动到)(?!屏幕|桌面|显示器|窗口|中间|中心|最)(?P<dst>.+)$"
)
_CONTROL_DRAG_VERB_FIRST_RE = re.compile(
    r"^(?:拖动|拖拽|拖放|拖)(?:一下)?(?P<src>.+?)(?:拖放到|拖动到|拖拽到|拖拽至|拖进|拖入|拖到|拖至|到|至|向|往)(?P<dst>.+)$"
)
_CONTROL_DRAG_HOLD_RE = re.compile(
    r"^(?:按住|按着|按下|用)(?:鼠标)?(?:(?:左键|右键|中键)(?:按住)?(?:拖动|拖拽|拖放|拖)?)?"
    r"(?P<src>.+?)(?:拖放到|拖动到|拖拽到|拖拽至|拖进|拖入|拖到|拖至|到|至)(?P<dst>.+)$"
)
_CONTROL_DRAG_TOWARD_RE = re.compile(
    r"^(?:(?:把|将)|(?:按住|按着|按下)(?:鼠标)?(?:(?:左键|右键|中键)(?:按住)?)?)?"
    r"(?P<src>.+?)(?:往|向|朝)(?P<dst>.+?)(?:拖放到|拖动到|拖拽到|拖拽至|拖进|拖入|拖到|拖至|拖动|拖拽|拖|拉|挪动|挪|移动|移)(?:过去|一下)?$"
)
_CONTROL_ORDINAL_RE = re.compile(
    r"^第?\s*(?P<num>[0-9]{1,2}|[零〇一二两三四五六七八九十百]+)\s*(?:个|项|号)?\s*"
    r"(?:按钮|控件|选项|标签|条|列表项)?$"
)
_CONTROL_TRAILING_COUNT_RE = re.compile(
    r"(?P<count>两下|二下|2下|两次|二次|2次|三下|3下|三次|3次|一下|1下|一次|1次)$"
)
_CONTROL_LEADING_COUNT_RE = re.compile(
    r"^(?P<count>两下|二下|2下|两次|二次|2次|三下|3下|三次|3次|一下|1下|一次|1次)\s*"
)
_CONTROL_CLICK_COUNT_VALUE = {
    "一下": 1,
    "1下": 1,
    "一次": 1,
    "1次": 1,
    "两下": 2,
    "二下": 2,
    "2下": 2,
    "两次": 2,
    "二次": 2,
    "2次": 2,
    "三下": 3,
    "3下": 3,
    "三次": 3,
    "3次": 3,
}


def _clean_control_utterance(goal: str) -> str:
    """规整控件口令;疑问句、多步复合句不在这里抢。"""
    raw = _normalize_text(goal).strip()
    if not raw or len(raw) > 80:
        return ""
    if any(word in raw for word in _CONTROL_QUESTION_WORDS):
        return ""
    if any(mark in raw for mark in ("?", "？", "吗")):
        return ""
    if _CONTROL_CHAIN_RE.search(raw):
        return ""
    clean = _strip_action_connectors(_strip_polite_prefixes(raw)).strip()
    clean = re.sub(r"^(?:快速|迅速|轻轻地?|慢慢地?|慢慢|赶紧|赶快)+", "", clean).strip()
    return clean.rstrip("。.!！;；,，")


def _normalize_control_subject_first(clean: str) -> str:
    """把“保存按钮点一下/把保存按钮点一下/在保存按钮上点一下/去点保存按钮”规整成动词在前。"""
    text = clean.strip()
    in_place_hover = re.fullmatch(
        r"(?:把|将|让)?(?:鼠标|光标|指针)?在(?P<target>.+?)(?:上面|上边|上方|上|里|中)"
        r"(?:悬停|停留|停|待)(?:一下子|一会儿|一下下|一下|一会)?",
        text,
    )
    if in_place_hover is not None:
        hover_target = in_place_hover.group("target").strip()
        if hover_target and len(hover_target) <= 40:
            return f"悬停{hover_target}"
    text = re.sub(
        r"^(?:去|来)(?=(?:右键|中键|左键)?(?:双击|三击|点击|单击|点|按))",
        "",
        clean.strip(),
    ).strip()
    text = re.sub(
        r"^用(?:鼠标)?(右键|左键|中键)(?=(?:双击|三击|点击|单击|点一下|点开|点|按))",
        r"\1",
        text,
    ).strip()
    button_use = re.fullmatch(
        r"用(?:鼠标)?(?P<btn>左键|右键|中键)(?:在|对着|朝着|朝|对|向|给)?"
        r"(?P<target>.+?)(?:上面|上边|上方|里|中|上)?"
        r"(?P<verb>双击|三击|点击|单击|点一下|点下|点开|点|按一下|按下|按)"
        r"(?P<count>两下|二下|2下|两次|二次|2次|三下|3下|三次|3次|一下|1下|一次|1次)?",
        text,
    )
    if button_use is not None:
        target = button_use.group("target").strip()
        target = re.sub(r"^(?:把|将|对着|朝着|朝|对|向|给|在|于)", "", target).strip()
        if target and len(target) <= 40:
            return (
                f"{button_use.group('btn')}{button_use.group('verb')}"
                f"{button_use.group('count') or ''}{target}"
            )
    text = re.sub(
        r"^(左键|右键|中键)(?=(?:按住|按着|按下))",
        r"按住\1",
        text,
    ).strip()
    text = re.sub(
        r"^(左键|右键|中键)(?=(?:拖动|拖拽|拖放|拖|拉))",
        r"用\1",
        text,
    ).strip()
    button_postfix = re.fullmatch(
        r"(?:用|对着|朝着|朝|对|向|给|在|于)?(?P<target>.+?)(?:上面|上边|上方|上)?"
        r"(?:点一下|点下|单击|点击|按一下|按下|点|按)"
        r"(?P<count>两下|二下|2下|两次|二次|2次|三下|3下|三次|3次|一下|1下|一次|1次)?"
        r"(?P<btn>右键|左键|中键)",
        text,
    )
    if button_postfix is not None:
        target = button_postfix.group("target").strip()
        target = re.sub(
            r"^(?:把|将|对着|朝着|朝|对(?!号|勾|话)|向(?!上|下)|给|在|于)",
            "",
            target,
        ).strip()
        target = re.sub(r"(?:上面|上边|上方|上)$", "", target).strip()
        if target and len(target) <= 40:
            count = button_postfix.group("count") or ""
            return f"{button_postfix.group('btn')}点{count}{target}"
    matched = _CONTROL_POSTFIX_CLICK_RE.fullmatch(text)
    if matched is None:
        return text
    target = matched.group("target").strip()
    stripped_target = re.sub(
        r"^(?:(?:把|将|对着|朝着|朝|对(?!号|勾|话)|向(?!上|下)|给|在|于)\s*)+",
        "",
        target,
    ).strip()
    if stripped_target:
        target = stripped_target
    target = re.sub(r"(?:上面|上边|上方|里|中|上)$", "", target).strip()
    if not target or len(target) > 40:
        return text
    if not (
        re.search(r"(?:按钮|控件|选项|链接|标签|菜单|图标|开关|按键|键|页签|选项卡)$", target)
        or target in _COMMON_BUTTON_LABELS
    ):
        return text
    verb = matched.group("verb")
    count = matched.group("count") or ""
    return f"{verb}{count}{target}"


def _parse_control_ordinal(target: str) -> int | None:
    """把“第二个按钮/第2个/2号按钮”解析成 1-99 的控件序号。"""
    clean = (target or "").strip().strip("“”\"'‘’「」『』《》").strip()
    if not clean:
        return None
    match = _CONTROL_ORDINAL_RE.match(clean)
    if not match:
        return None
    if not (
        clean.startswith("第")
        or re.search(r"(?:个|项|号|按钮|控件|选项|标签)$", clean)
    ):
        return None
    number = _parse_relative_mouse_number(match.group("num"))
    if number is None or not 1 <= number <= 99:
        return None
    return number


def _visible_controls_from_observation(observation: str) -> list[tuple[int, str, str]]:
    """从既有前台窗口摘要的“可见控件”段取出 (序号, 类型, 标签),不改读屏格式。"""
    text = _normalize_text(observation or "")
    if "可见控件" not in text:
        return []
    tail = text.split("可见控件", 1)[1]
    line = tail.splitlines()[0] if tail.splitlines() else tail
    if "：" in line:
        line = line.split("：", 1)[1]
    elif ":" in line:
        line = line.split(":", 1)[1]
    controls: list[tuple[int, str, str]] = []
    for match in re.finditer(r"(\d{1,2})\s*(?::\s*([^「」；;\n]*?))?「([^」\n]+)」", line):
        index = int(match.group(1))
        if not 1 <= index <= 99:
            continue
        ctype = (match.group(2) or "").strip(" ：:，,") or "控件"
        label = match.group(3).strip()
        if label and len(label) <= 80:
            controls.append((index, ctype, label))
    return controls


def _match_visible_control(
    target: str, controls: list[tuple[int, str, str]]
) -> tuple[int, str, str] | None:
    """按精确→前缀→包含匹配摘要里的真实控件名,避免点错相似标签。"""
    candidates = _control_target_candidates(target)
    if not candidates or not controls:
        return None
    for candidate in candidates:
        folded = candidate.casefold()
        exact = [control for control in controls if control[2].casefold() == folded]
        if len(exact) == 1:
            return exact[0]
        if len(exact) > 1:
            return None
    for candidate in candidates:
        if len(candidate) < 2:
            continue
        folded = candidate.casefold()
        prefix = [
            control for control in controls if control[2].casefold().startswith(folded)
        ]
        if len(prefix) == 1:
            return prefix[0]
        if len(prefix) > 1:
            return None
    for candidate in candidates:
        if len(candidate) < 2:
            continue
        folded = candidate.casefold()
        contains = [control for control in controls if folded in control[2].casefold()]
        if len(contains) == 1:
            return contains[0]
        if len(contains) > 1:
            return None
    return None


def _control_drag_button(clean: str) -> str:
    """从控件拖拽口令前缀识别鼠标按键,未指定时保持左键。"""
    matched = re.match(
        r"^(?:(?:用|按住|按着|按下)?(?:鼠标)?)?(?P<btn>左键|右键|中键|右击)", clean
    )
    if matched is None:
        return "left"
    token = matched.group("btn")
    if token in ("右键", "右击"):
        return "right"
    if token == "中键":
        return "middle"
    return "left"


def _control_drag_request(
    src_raw: str, dst_raw: str, button: str = "left"
) -> dict[str, Any] | None:
    """把拖拽起点/终点原文收敛成统一 drag_label 意图,拒绝鼠标/窗口等非控件起点。"""
    src = re.sub(r"^(?:把|将|从|由|自|在|于)", "", src_raw.strip()).strip()
    src = re.sub(r"(?:拖放到|拖动到|拖拽到|拖进|拖入|拖动|拖拽|拖放|拖|拉)(?:一下|过去)?$", "", src).strip()
    src = re.sub(r"(?:按住|按着|按下|长按)$", "", src).strip()
    src = re.sub(r"(?:往|向|朝)[左右上下]+(?:边|方|面|侧)?$", "", src).strip()
    src = re.sub(r"(?:上面|上边|上方|上|里|中间|中)$", "", src).strip()
    src = re.sub(r"^(?:鼠标)?(?:左键|右键|中键)(?:按住|按着|按下)?", "", src).strip()
    src = re.sub(r"[吧呗嘛啊呀哦哈]+$", "", src).strip()
    dst = re.sub(r"[吧呗嘛啊呀哦哈]+$", "", dst_raw.strip()).strip()
    dst = _strip_drag_destination_suffix(dst)
    if re.fullmatch(
        r"(?:左|右|上|下|左上|左下|右上|右下)(?:边|方|方向|面|角)?|屏幕(?:左|右|上|下)(?:边|角)",
        dst,
    ):
        return None
    if (
        not src
        or not dst
        or len(src) > 40
        or len(dst) > 40
        or src.startswith(("鼠标", "光标", "指针"))
        or src in ("窗口", "当前窗口", "这个窗口")
    ):
        return None
    request: dict[str, Any] = {"kind": "drag_label", "from": src, "to": dst}
    if button in ("right", "middle"):
        request["button"] = button
    return request


def _control_action_request(goal: str) -> dict[str, Any] | None:
    """识别具名控件点击/悬停的结构化意图;是否直连由当前窗口摘要决定。"""
    clean = _clean_control_utterance(goal)
    if not clean:
        return None
    clean = _normalize_control_subject_first(clean)
    drag_button = _control_drag_button(clean)
    early_drag_match = (
        _CONTROL_DRAG_VERB_FIRST_RE.match(clean)
        or _CONTROL_DRAG_HOLD_RE.match(clean)
        or _CONTROL_DRAG_TOWARD_RE.match(clean)
    )
    if early_drag_match:
        drag_request = _control_drag_request(
            early_drag_match.group("src"), early_drag_match.group("dst"), drag_button
        )
        if drag_request is not None:
            return drag_request
    click_match = _CONTROL_CLICK_VERB_RE.match(clean)
    if click_match:
        verb = click_match.group("verb")
        tail = clean[click_match.end() :].strip()
        if verb.startswith("按") and tail.startswith("键"):
            return None
        if verb in ("连续点击", "连点"):
            return None
        tail = re.sub(r"^一下\s*", "", tail).strip()
        tail = re.sub(r"[吧呗嘛啊呀哦哈]+$", "", tail).strip()
        count = 2 if "双击" in verb or "两击" in verb else 3 if "三击" in verb else 1
        leading = _CONTROL_LEADING_COUNT_RE.match(tail)
        if leading:
            extra = _CONTROL_CLICK_COUNT_VALUE.get(leading.group("count"), 1)
            tail = tail[leading.end() :].strip()
            if extra != 1:
                if count != 1 and count != extra:
                    return None
                count = extra
        trailing = _CONTROL_TRAILING_COUNT_RE.search(tail)
        if trailing:
            extra = _CONTROL_CLICK_COUNT_VALUE.get(trailing.group("count"), 1)
            tail = tail[: trailing.start()].strip()
            if extra != 1:
                if count != 1 and count != extra:
                    return None
                count = extra
        tail = re.sub(r"[吧呗嘛啊呀哦哈]+$", "", tail).strip()
        if verb == "连按" and count == 1:
            return None
        if not tail or len(tail) > 40:
            return None
        button = (
            "right"
            if "右键" in verb or verb == "右击"
            else "middle"
            if "中键" in verb
            else "left"
        )
        ordinal = _parse_control_ordinal(tail)
        if ordinal is not None:
            return {
                "kind": "click_index",
                "index": ordinal,
                "button": button,
                "count": count,
            }
        return {
            "kind": "click_label",
            "target": tail,
            "button": button,
            "count": count,
        }
    hover_match = _CONTROL_HOVER_RE.match(clean)
    if hover_match:
        tail = hover_match.group("tail").strip()
        tail = re.sub(r"(?:上面|上边|上方|那里|这里|上)?(?:悬停一下|悬停一下子|悬停一会儿|悬停|停一下|停一会儿|停留一下|停留一下子|停留一会儿|停留|待一会儿|待一下|别动|不要动|不动)$", "", tail).strip()
        tail = re.sub(r"(?:的)?(?:上面|上边|上方|那里|这里|上)$", "", tail).strip()
        tail = re.sub(r"[吧呗嘛啊呀哦哈]+$", "", tail).strip()
        if not tail or len(tail) > 40:
            return None
        ordinal = _parse_control_ordinal(tail)
        if ordinal is not None:
            return {"kind": "hover_index", "index": ordinal}
        return {"kind": "hover_label", "target": tail}
    drag_match = (
        _CONTROL_DRAG_VERB_FIRST_RE.match(clean)
        or _CONTROL_DRAG_HOLD_RE.match(clean)
        or _CONTROL_DRAG_TOWARD_RE.match(clean)
        or _CONTROL_DRAG_RE.match(clean)
    )
    if drag_match:
        drag_request = _control_drag_request(
            drag_match.group("src"), drag_match.group("dst"), drag_button
        )
        if drag_request is not None:
            return drag_request
    return None


def _control_request_is_desktop_like(request: dict[str, Any], screen_context: str) -> bool:
    """判断控件意图是否值得进桌面链路,避免“点外卖”这类日常口语被误拉去读屏。"""
    kind = request.get("kind")
    if kind == "drag_label":
        return True
    if kind in ("click_index", "hover_index"):
        return bool(screen_context)
    target = str(request.get("target") or "")
    if not target:
        return False
    if _target_in_visible_controls(target, screen_context):
        return True
    if target in _PRONOUN_TARGETS or target in _DEICTIC_CONTROL_TARGETS:
        return False
    candidates = _control_target_candidates(target)
    if any(candidate in _COMMON_BUTTON_LABELS for candidate in candidates):
        return True
    plain = candidates[-1] if candidates else target
    if plain in ("按钮", "控件", "选项", "链接", "标签", "菜单", "图标"):
        return False
    if any(word in plain for word in ("按钮", "控件", "选项", "链接", "标签", "菜单", "图标")):
        return True
    if kind == "hover_label":
        return _is_groundable_hover_target(plain)
    return _is_groundable_click_target(plain)


def _control_click_speech(button: str, count: int) -> str:
    phrase = _mouse_click_speech(button, count)
    if phrase == "点击了":
        return "点了"
    if phrase == "右键点击了":
        return "右键点了"
    if phrase == "中键点击了":
        return "中键点了"
    return phrase


def _control_action_goal(
    goal: str, observation: str
) -> tuple[dict[str, Any], str] | None:
    """当前窗口摘要里确实有该控件时,直接复用 click_label/click_index/hover_label/hover_index。"""
    request = _control_action_request(goal)
    if request is None:
        return None
    controls = _visible_controls_from_observation(observation)
    if not controls:
        return None
    kind = request["kind"]
    if kind == "click_index":
        index = int(request["index"])
        matched = next((item for item in controls if item[0] == index), None)
        if matched is None:
            return None
        button = str(request.get("button") or "left")
        count = int(request.get("count") or 1)
        payload: dict[str, Any] = {"action": "click_index", "index": index}
        if button != "left":
            payload["button"] = button
        if count != 1:
            payload["count"] = count
        return (
            payload,
            f"好了，{_control_click_speech(button, count)}第{index}个控件「{matched[2]}」。",
        )
    if kind == "click_label":
        matched = _match_visible_control(str(request.get("target") or ""), controls)
        if matched is None:
            return None
        button = str(request.get("button") or "left")
        count = int(request.get("count") or 1)
        payload = {"action": "click_label", "label": matched[2]}
        if button != "left":
            payload["button"] = button
        if count != 1:
            payload["count"] = count
        return (
            payload,
            f"好了，{_control_click_speech(button, count)}「{matched[2]}」。",
        )
    if kind == "hover_index":
        index = int(request["index"])
        matched = next((item for item in controls if item[0] == index), None)
        if matched is None:
            return None
        return (
            {"action": "hover_index", "index": index},
            f"好了，把鼠标停在第{index}个控件「{matched[2]}」上了。",
        )
    if kind == "hover_label":
        matched = _match_visible_control(str(request.get("target") or ""), controls)
        if matched is None:
            return None
        return (
            {"action": "hover_label", "label": matched[2]},
            f"好了，把鼠标停在「{matched[2]}」上了。",
        )
    if kind == "drag_label":
        source = _match_visible_control(str(request.get("from") or ""), controls)
        raw_to = str(request.get("to") or "")
        destination = _match_visible_control(raw_to, controls)
        if destination is None:
            destination = _match_visible_control(
                _strip_drag_destination_suffix(raw_to), controls
            )
        if source is None or destination is None or source[0] == destination[0]:
            return None
        if len(source[2]) > 24 or len(destination[2]) > 24:
            return None
        payload: dict[str, Any] = {
            "action": "drag_label",
            "fromLabel": source[2],
            "toLabel": destination[2],
        }
        if str(request.get("button") or "left") != "left":
            payload["button"] = str(request["button"])
        return (
            payload,
            f"好了，把「{source[2]}」拖到「{destination[2]}」上了。",
        )
    return None


_COMPOUND_SPLIT_RE = re.compile(
    r"(?:然后|之后|以后|完成后|完成以后|完成之后|接着|随后|并且|并|再|最后|最终|后|，|,|、)(?=(?:打开|启动|运行|切到|切换到|输入|打字|写入|"
    r"打上|打出来|打出|写下|写下来|写|敲出|敲|键入|type\s|打|输(?!出|入|送|电|血|液|赢|家|球|钱)|按|点击|点|全选|复制|粘贴|剪切|保存|撤销|重做|刷新|恢复|"
    r"回车|换行|另起一行|确认|取消|关闭|退出|新建|切换|翻到|向上|向下|放大|缩小|左移|右移|全屏|截图|截屏|锁屏|静音|播放|暂停))"
)
_COMPOUND_LAUNCH_EXPECT_WINDOW = {
    "记事本": "记事本",
    "计算器": "计算器",
    "画图": "画图",
}
# 复合小计划里只允许纯编辑/标签导航类安全快捷键;系统级组合键(Win+R/Win+L/
# Ctrl+Shift+Esc/Alt+F4 等)绝不在这里串联,必须回到原链路单独过安全门。
_COMPOUND_SAFE_HOTKEYS = frozenset(
    tuple(sorted(combo))
    for combo in (
        ("ctrl", "a"),
        ("ctrl", "c"),
        ("ctrl", "f"),
        ("ctrl", "l"),
        ("ctrl", "n"),
        ("ctrl", "s"),
        ("ctrl", "t"),
        ("ctrl", "v"),
        ("ctrl", "w"),
        ("ctrl", "x"),
        ("ctrl", "y"),
        ("ctrl", "z"),
        ("ctrl", "0"),
        ("ctrl", "-"),
        ("ctrl", "="),
        ("ctrl", "shift", "t"),
        ("ctrl", "shift", "z"),
    )
)
_COMPOUND_TRAILING_CONNECTOR_RE = re.compile(
    r"(?:[，,、。.!！;；\s]*(?:然后|接着|随后|并且|最后))+[，,、。.!！;；\s]*$"
)


def _compound_hotkey_allowed(step: dict[str, Any]) -> bool:
    if str(step.get("action") or "") != "keyboard_hotkey":
        return True
    keys = step.get("keys")
    if not isinstance(keys, (list, tuple)) or not keys:
        return False
    if not all(isinstance(key, str) and key.strip() for key in keys):
        return False
    normalized = tuple(sorted(key.strip().lower() for key in keys))
    return normalized in _COMPOUND_SAFE_HOTKEYS


_COMPOUND_KEY_NAMES = (
    r"回车键|回车|换行|enter|空格键|空格|tab键|tab|制表符|esc键|esc|退格键|退格|backspace"
)
_COMPOUND_COUNT_PATTERN = r"10|十|一|1|两|二|2|三|3|四|4|五|5|六|6|七|7|八|8|九|9"
_COMPOUND_COUNT_VALUES = {
    "一": 1,
    "1": 1,
    "两": 2,
    "二": 2,
    "2": 2,
    "三": 3,
    "3": 3,
}
_COMPOUND_TRAILING_KEY_RE = re.compile(
    r"^(?P<body>.+?)(?:[\s,，、]*(?:然后|再|接着|完成后|完成以后|完成之后|后|之后|以后|最后|最终))*[\s,，、]*"
    r"(?:按一下|按下|按|敲一下|敲|点一下|点)?(?P<key>"
    + _COMPOUND_KEY_NAMES
    + r")(?:一下)?$",
    re.IGNORECASE,
)
_COMPOUND_REPEATED_KEY_RE = re.compile(
    r"^(?P<body>.+?)(?:[\s,，、]*(?:然后|接着|随后|并且|并|再|完成后|完成以后|完成之后|后|之后|以后|最后|最终))*[\s,，、]*"
    r"(?:"
    r"(?:连续|连着|反复|快速|连)?(?:按|敲|点)(?P<count>" + _COMPOUND_COUNT_PATTERN + r")(?:下|次)\s*"
    r"(?P<key>" + _COMPOUND_KEY_NAMES + r")(?:一下)?"
    r"|(?:连续|连着|反复|快速|连)?(?:按|敲|点)?(?P<key2>" + _COMPOUND_KEY_NAMES + r")\s*"
    r"(?P<count2>" + _COMPOUND_COUNT_PATTERN + r")(?:下|次)"
    r")$",
    re.IGNORECASE,
)


def _compound_key_press_payload(key_text: str) -> dict[str, Any] | None:
    key_text = str(key_text or "").strip()
    if not key_text:
        return None
    key_goal = _keyboard_shortcut_goal(f"按一下{key_text}") or _keyboard_explicit_command(
        f"按一下{key_text}"
    )
    if key_goal is None:
        return None
    key_payload = dict(key_goal[0])
    if str(key_payload.get("action") or "") != "keyboard_press":
        return None
    return key_payload


def _compound_trailing_key_payloads(clause: str) -> list[dict[str, Any]] | None:
    """把“输入你好按回车/按两次回车/连按三次回车”拆成键入加键位动作,复用既有 keyboard_type/keyboard_press。"""
    normalized = _strip_polite_prefixes(clause).strip().rstrip("。.!！")
    repeated = _COMPOUND_REPEATED_KEY_RE.fullmatch(normalized)
    if repeated is not None:
        typing = _typing_goal(repeated.group("body").strip())
        if typing is None:
            return None
        key_text = (repeated.group("key") or repeated.group("key2") or "").strip()
        key_payload = _compound_key_press_payload(key_text)
        if key_payload is None:
            return None
        raw_count = repeated.group("count") or repeated.group("count2") or ""
        count = _COMPOUND_COUNT_VALUES.get(raw_count)
        if count is None:
            return None
        steps = [dict(typing[0]), *[dict(key_payload) for _ in range(count)]]
        if len(steps) > 4:
            return None
        for step in steps[:-1]:
            step.setdefault("delayMs", 150)
        return steps
    matched = _COMPOUND_TRAILING_KEY_RE.fullmatch(normalized)
    if matched is None:
        return None
    typing_clause = matched.group("body").strip()
    if not typing_clause:
        return None
    typing = _typing_goal(typing_clause)
    if typing is None:
        return None
    key_payload = _compound_key_press_payload(matched.group("key"))
    if key_payload is None:
        return None
    steps = [dict(typing[0]), key_payload]
    steps[0].setdefault("delayMs", 150)
    return steps


def _compound_typing_goal(clause: str) -> tuple[dict[str, Any], str] | None:
    """复合链路里的“写世界/敲世界/打世界”按键入解析;普通单句仍只认明确键入前缀。"""
    parsed = _typing_goal(clause)
    if parsed is not None:
        return parsed
    bare = re.fullmatch(
        r"(?:写|敲|打(?![开印字电算听卡工扰扫包折])|输(?!出|入|送|电|血|液|赢|家|球|钱))(?P<body>.+)",
        clause,
    )
    if bare is not None:
        return _typing_goal(f"输入{bare.group('body')}")
    return None


def _compound_newline_payloads(clause: str) -> list[dict[str, Any]] | None:
    """把“输入你好，换行，输入世界/另起一行，写世界”拆成键入+回车+键入。"""
    normalized = _strip_polite_prefixes(clause).strip().rstrip("。.!！")
    matched = re.fullmatch(
        r"(?P<first>(?:输入|打字|键入|敲|写).+?)"
        r"(?:[\s,，、]*(?:然后|接着|随后|并且|并|再|最后|最终|完成后|完成以后|完成之后|后|之后|以后))*[\s,，、]*"
        r"(?:换行|另起一行)"
        r"(?:[\s,，、]*(?:再|然后|接着|随后|并|并且|最后|最终))*[\s,，、]*"
        r"(?P<second>(?:输入|打字|键入|敲|写|打|输(?!出|入|送|电|血|液|赢|家|球|钱)).+)",
        normalized,
    )
    if matched is None:
        return None
    first_typing = _compound_typing_goal(matched.group("first").strip())
    second_typing = _compound_typing_goal(matched.group("second").strip())
    if first_typing is None or second_typing is None:
        return None
    steps = [
        dict(first_typing[0]),
        {"action": "keyboard_press", "key": "Enter"},
        dict(second_typing[0]),
    ]
    for step in steps[:-1]:
        step.setdefault("delayMs", 150)
    return steps


def _compound_key_between_typing_payloads(clause: str) -> list[dict[str, Any]] | None:
    """把“输入你好按Tab输入世界”拆成键入+键位+键入;只接 Enter/Tab/Space/Esc/Backspace。"""
    normalized = _strip_polite_prefixes(clause).strip().rstrip("。.!！")
    matched = re.fullmatch(
        r"(?P<first>(?:输入|打字|键入|敲|写).+?)"
        r"(?:[\s,，、]*(?:然后|接着|再|并|最后|最终|完成后|完成以后|完成之后|后|之后|以后))*[\s,，、]*"
        r"(?:(?:连续|连着|反复|快速|连)?(?:按|敲|点)(?P<count>" + _COMPOUND_COUNT_PATTERN + r")(?:下|次)\s*"
        r"(?P<repeat_key>" + _COMPOUND_KEY_NAMES + r")(?:一下)?"
        r"|(?:按一下|按下|按|敲一下|敲|点一下|点)?(?P<key>" + _COMPOUND_KEY_NAMES + r")"
        r"(?:一下|(?P<after_count>" + _COMPOUND_COUNT_PATTERN + r")(?:下|次))?)"
        r"(?:[\s,，、]*(?:再|然后|接着|随后|并|并且|最后|最终))*[\s,，、]*"
        r"(?P<second>(?:输入|打字|键入|敲|写|打|输(?!出|入|送|电|血|液|赢|家|球|钱)).+)",
        normalized,
        re.IGNORECASE,
    )
    if matched is None:
        return None
    first_typing = _compound_typing_goal(matched.group("first").strip())
    second_typing = _compound_typing_goal(matched.group("second").strip())
    if first_typing is None or second_typing is None:
        return None
    key_text = (matched.group("repeat_key") or matched.group("key") or "").strip()
    key_payload = _compound_key_press_payload(key_text)
    if key_payload is None:
        return None
    if str(key_payload.get("key") or "") not in ("Enter", "Tab", "Space", "Esc", "Backspace"):
        return None
    raw_count = matched.group("count") or matched.group("after_count") or ""
    if raw_count:
        count = _COMPOUND_COUNT_VALUES.get(raw_count)
        if count is None:
            return None
    else:
        count = 1
    steps = [
        dict(first_typing[0]),
        *[dict(key_payload) for _ in range(count)],
        dict(second_typing[0]),
    ]
    if len(steps) > 5:
        return None
    for step in steps[:-1]:
        step.setdefault("delayMs", 150)
    return steps


def _compound_launch_typing_payloads(clause: str) -> list[dict[str, Any]] | None:
    """支持“打开记事本输入你好(按回车)”这类省掉连接词的应用加键入相邻句。"""
    typing_prefixes = _TYPING_PREFIXES + ("把",)
    for index in range(1, len(clause)):
        if not any(clause.startswith(prefix, index) for prefix in typing_prefixes):
            continue
        left = clause[:index].strip()
        right = clause[index:].strip()
        if not left or not right:
            continue
        app = _app_focus_goal(left)
        if app is None:
            continue
        action = str(app[0].get("action") or "")
        if action not in ("launch_app", "activate_window"):
            continue
        trailing = _compound_trailing_key_payloads(right)
        if trailing is not None:
            return [dict(app[0]), *trailing]
        newline_steps = _compound_newline_payloads(right)
        if newline_steps is not None:
            return [dict(app[0]), *newline_steps]
        key_steps = _compound_key_between_typing_payloads(right)
        if key_steps is not None:
            return [dict(app[0]), *key_steps]
        typing = _typing_goal(right)
        if typing is not None:
            return [dict(app[0]), dict(typing[0])]
    return None


def _compound_keyboard_segmentation_payloads(clause: str) -> list[dict[str, Any]] | None:
    """把“全选复制粘贴/刷新保存”按既有安全键盘别名切成确定性多步。"""
    keys = {
        key
        for key in (
            *_KEYBOARD_HOTKEY_ALIASES.keys(),
            *_KEYBOARD_PRESS_ALIASES.keys(),
            *(alias[0] for alias in _KEYBOARD_SINGLE_KEY_BY_PREFIX),
        )
        if len(key) >= 2
    }
    ordered_keys = sorted(keys, key=len, reverse=True)

    def solve(rest: str, depth: int) -> list[dict[str, Any]] | None:
        if not rest:
            return []
        if depth >= 4:
            return None
        for key in ordered_keys:
            if not rest.startswith(key):
                continue
            tail = rest[len(key) :].strip()
            if not tail:
                parsed = _keyboard_shortcut_goal(key)
                if parsed is None:
                    continue
                return [dict(parsed[0])]
            parsed = _keyboard_shortcut_goal(key)
            if parsed is None:
                continue
            sub = solve(tail, depth + 1)
            if sub is not None:
                return [dict(parsed[0]), *sub]
        return None

    segments = solve(clause, 0)
    if segments is None or len(segments) < 2:
        return None
    return segments


def _compound_clause_payloads(clause: str) -> list[dict[str, Any]] | None:
    parsed: tuple[dict[str, Any], Any] | None = _app_focus_goal(clause)
    if parsed is not None:
        return [dict(parsed[0])]
    trailing = _compound_trailing_key_payloads(clause)
    if trailing is not None:
        return trailing
    if _COMPOUND_REPEATED_KEY_RE.fullmatch(
        _strip_polite_prefixes(clause).strip().rstrip("。.!！")
    ) is not None:
        # 次数不在白名单(如四次)时不回落成字面键入,保持拒绝边界。
        return None
    parsed = _typing_goal(clause)
    if parsed is None:
        parsed = _keyboard_shortcut_goal(clause)
    if parsed is not None:
        return [dict(parsed[0])]
    parsed = _compound_typing_goal(clause)
    if parsed is not None:
        return [dict(parsed[0])]
    newline_steps = _compound_newline_payloads(clause)
    if newline_steps is not None:
        return newline_steps
    key_steps = _compound_key_between_typing_payloads(clause)
    if key_steps is not None:
        return key_steps
    adjacent = _compound_launch_typing_payloads(clause)
    if adjacent is not None:
        return adjacent
    return _compound_keyboard_segmentation_payloads(clause)


def _compound_desktop_steps(goal: str) -> list[dict[str, Any]] | None:
    """把“打开记事本并输入你好”“输入你好然后按回车”等常见复合口令收成既有 steps 小计划。

    只收白名单应用/键入/键位这三类确定性动作;其它复合句仍交回原规划层。
    """
    raw = _normalize_text(goal).strip()
    if not raw or len(raw) > 80:
        return None
    if any(word in raw for word in _CONTROL_QUESTION_WORDS):
        return None
    if any(mark in raw for mark in ("?", "？", "吗")):
        return None
    copy_all_text = _strip_action_connectors(_strip_polite_prefixes(raw)).strip().rstrip("。.!！")
    copy_all_core = (
        r"(?:复制|拷贝)(?:一下)?(?:全文|整篇|整页|整个页面|整个网页|全部内容|所有内容|所有文字|"
        r"所有文本|全部文字|全部文本|整页内容|全文内容|全部)(?:内容|文字|文本)?"
        r"|(?:把|将)(?:整页|整篇|全文|整个页面|整个网页|全部内容|所有内容|所有文字|所有文本|全部)"
        r"(?:都)?(?:复制|拷贝)(?:下来)?"
    )
    copy_all_steps = [
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
    ]
    if re.fullmatch(copy_all_core, copy_all_text):
        return copy_all_steps
    if re.fullmatch(
        r"(?:" + copy_all_core + r")(?:然后|再|接着|随后|最后)?(?:粘贴一下|粘贴出来|粘贴进来|粘贴|粘过来|贴过来)",
        copy_all_text,
    ):
        return [*copy_all_steps, {"action": "keyboard_hotkey", "keys": ["Ctrl", "V"]}]
    repeat_match = re.fullmatch(
        r"(?:连续|连着|反复|快速|连)?(?:"
        r"(?:按|敲|点)(?P<count>两|二|2|三|3)(?:下|次)\s*(?P<key>.+)"
        r"|(?:按|敲|点)(?P<key_b>.+?)(?P<count_b>两|二|2|三|3)(?:下|次)"
        r"|(?P<key_c>.+?)(?:按|敲|点)(?P<count_c>两|二|2|三|3)(?:下|次)"
        r")",
        _strip_polite_prefixes(raw).strip().rstrip("。.!！"),
    )
    if repeat_match is not None:
        raw_count = (
            repeat_match.group("count")
            or repeat_match.group("count_b")
            or repeat_match.group("count_c")
            or ""
        )
        repeat_count = 2 if raw_count in ("两", "二", "2") else 3
        key_text = (
            repeat_match.group("key")
            or repeat_match.group("key_b")
            or repeat_match.group("key_c")
            or ""
        ).strip()
        key_goal = _keyboard_shortcut_goal(f"按一下{key_text}") or _keyboard_explicit_command(
            f"按一下{key_text}"
        )
        if key_goal is None:
            return None
        repeat_payload = dict(key_goal[0])
        repeat_action = str(repeat_payload.get("action") or "")
        if repeat_action not in ("keyboard_press", "keyboard_hotkey"):
            return None
        if repeat_action == "keyboard_press" and str(repeat_payload.get("key") or "") in _KEYBOARD_MODIFIERS:
            return None
        repeat_steps = [dict(repeat_payload) for _ in range(repeat_count)]
        for step in repeat_steps[:-1]:
            step["delayMs"] = 150
        return repeat_steps
    trailing_steps = _compound_trailing_key_payloads(raw)
    if trailing_steps is not None and len(trailing_steps) <= 4:
        return trailing_steps
    newline_steps = _compound_newline_payloads(raw)
    if newline_steps is not None:
        return newline_steps
    key_between_steps = _compound_key_between_typing_payloads(raw)
    if key_between_steps is not None:
        return key_between_steps
    adjacent_steps = _compound_launch_typing_payloads(raw)
    steps: list[dict[str, Any]] = []
    if adjacent_steps is not None:
        steps = adjacent_steps
    else:
        parts = [part.strip() for part in _COMPOUND_SPLIT_RE.split(raw) if part.strip()]
        if len(parts) > 4:
            return None
        for part in parts:
            clause = _strip_action_connectors(_strip_polite_prefixes(part)).strip()
            clause = clause.strip("。.!！;；,，、")
            while True:
                trimmed_clause = _COMPOUND_TRAILING_CONNECTOR_RE.sub("", clause).strip()
                if trimmed_clause == clause:
                    break
                clause = trimmed_clause
            clause = clause.strip("。.!！;；,，、")
            if not clause:
                return None
            payloads = _compound_clause_payloads(clause)
            if payloads is None:
                return None
            steps.extend(payloads)
            if len(steps) > 4:
                return None
    if len(steps) < 2:
        return None
    actions = [str(step.get("action") or "") for step in steps]
    has_app = any(action in ("launch_app", "activate_window") for action in actions)
    if has_app:
        if actions[0] not in ("launch_app", "activate_window"):
            return None
        if sum(action in ("launch_app", "activate_window") for action in actions) != 1:
            return None
        if actions[0] == "launch_app":
            expect_window = _COMPOUND_LAUNCH_EXPECT_WINDOW.get(str(steps[0].get("name") or ""))
        else:
            expect_window = str(steps[0].get("window") or "").strip()
        if not expect_window or len(expect_window) < 2:
            return None
        rest = actions[1:]
        if not rest or not any(action == "keyboard_type" for action in rest):
            return None
        if any(action not in ("keyboard_type", "keyboard_press") for action in rest):
            return None
        if any(
            action == "keyboard_press"
            and str(step.get("key") or "") not in ("Enter", "Tab", "Space")
            for action, step in zip(rest, steps[1:])
        ):
            return None
        for step in steps[1:]:
            if step.get("action") == "keyboard_type":
                step["expectWindow"] = expect_window
                step["waitWindowMs"] = 3000
                break
        steps[0]["delayMs"] = 200
    else:
        if len(steps) < 2:
            return None
        for step in steps:
            if step.get("action") == "keyboard_type":
                continue
            if step.get("action") == "keyboard_press":
                if str(step.get("key") or "") not in (
                    "Enter",
                    "Tab",
                    "Space",
                    "Esc",
                    "Backspace",
                    "F5",
                ):
                    return None
                continue
            if step.get("action") == "keyboard_hotkey":
                if not _compound_hotkey_allowed(step):
                    return None
                continue
            return None
        if len(steps) < 2:
            return None
    for step in steps[:-1]:
        step.setdefault("delayMs", 150)
    return steps


_CLIPBOARD_TERMS = ("剪贴板", "粘贴板", "剪切板")
_CLIPBOARD_READ_HINTS = (
    "看看",
    "看一下",
    "看下",
    "看一眼",
    "瞧瞧",
    "瞧一眼",
    "瞅瞅",
    "瞅一眼",
    "查一下",
    "查查",
    "读一下",
    "读读",
    "读一读",
    "念一下",
    "念一念",
    "念念",
    "念给",
    "读给",
    "读出来",
    "念出来",
    "有什么",
    "有哪些",
    "哪些",
    "什么东西",
    "是什么",
    "放着什么",
    "装着什么",
    "存着什么",
    "放什么",
    "装什么",
    "有啥",
    "写了什么",
    "写着什么",
    "写了些什么",
    "写些什么",
    "些什么",
    "内容",
    "告诉我",
    "说说",
    "啥",
)
_CLIPBOARD_EXPLAIN_HINTS = (
    "什么意思",
    "意思",
    "怎么用",
    "咋用",
    "如何",
    "为什么",
    "为啥",
    "原理",
    "区别",
    "教程",
    "作用",
    "功能",
    "用法",
    "设置",
    "怎么打开",
    "在哪",
    "怎么",
    "步骤",
    "介绍",
    "说明",
    "定义",
)
_CLIPBOARD_WRITE_FROM_RE = re.compile(
    r"^(?:把|将)(?P<content>.+?)(?:复制|拷贝|放|放到|放进|写进|写入|写到|存进|存入|存到|存|加到|加进|"
    r"记到|记进|记在|记|粘贴到|粘贴进|粘贴|贴到|贴进|贴)"
    r"(?:到|进|入|在)?(?:系统)?(?:剪贴板|粘贴板|剪切板)(?:里|里面|中)?"
    r"(?:[:：](?P<tail>.+))?$"
)
_CLIPBOARD_WRITE_TO_RE = re.compile(
    r"^(?:复制|拷贝|写进|写入|写到|放进|放到|存进|存入|存到|记到|记进|记)(?:一下)?"
    r"(?:到|进|入|在)?(?:系统)?(?:剪贴板|粘贴板|剪切板)(?:里|里面|中)?"
    r"[\s:：]*(?P<content>.+)$"
)
# 口语里动词在前、内容在中间的说法：“复制你好到剪贴板 / 拷贝一下这段内容进剪贴板”。
_CLIPBOARD_WRITE_VERB_FIRST_RE = re.compile(
    r"^(?:复制|拷贝|写进|写入|写到|存入|贴到|贴进|贴|放到|放进|放|加到|加进|加|保存|存|写|记|装进|装)(?:一下)?(?!一下(?:到|进|入))(?P<content>.+?)(?:到|进|入)(?:系统)?(?:剪贴板|粘贴板|剪切板)(?:里|里面|中)?(?:[:：](?P<tail>.+))?$"
)
_CLIPBOARD_WRITE_TOWARD_RE = re.compile(
    r"^(?:往|向|朝|在)(?:系统)?(?:剪贴板|粘贴板|剪切板)(?:里|里面|中)?"
    r"(?:写进|写入|写到|写|放进去|放进|放入|放到|放|存进|存入|存到|存|复制进|复制到|复制|粘贴|"
    r"加进去|加进|加到|添加|加)(?:一下)?"
    r"(?P<content>.+)$"
)
_CLIPBOARD_WRITE_SUBJECT_FIRST_RE = re.compile(
    r"^(?:系统)?(?:剪贴板|粘贴板|剪切板)(?:里|里面|中)?"
    r"(?:写入|写进|写到|写|存入|存进|存到|存|放进去|放进|放到|放|加进去|加进|加到|添加|加|保存|记|装进|装到|装|塞进|塞到|塞)"
    r"(?:一下)?(?P<content>.+)$"
)
_CLIPBOARD_SENSITIVE_HINT_RE = re.compile(
    r"密码|口令|验证码|私钥|助记词|银行卡|信用卡|password|passwd|token|secret|bearer|api[_-]?key",
    re.IGNORECASE,
)
_CLIPBOARD_SECRET_VALUE_RE = re.compile(
    r"sk-[A-Za-z0-9_-]{12,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}|\b\d{16,19}\b"
)


_CLIPBOARD_LAST_READ_PATTERNS = (
    re.compile(
        r"^(?:看看|看一下|看下|瞧瞧|查一下|查查|查一查|念一下|念一遍|念念|念出来|读一下|读一遍|读出来)(?:我)?(?:刚才|刚刚|刚)?(?:复制|拷贝)(?:了)?(?:的)?(?:是)?(?:些)?(?:什么|啥)(?:东西|内容)?(?:了)?$"
    ),
    re.compile(
        r"^(?:我)?(?:刚才|刚刚|刚)?(?:复制|拷贝)(?:了)?(?:的)?(?:是)?(?:些)?(?:什么|啥)(?:东西|内容)?(?:了)?$"
    ),
    re.compile(
        r"^把?我?(?:刚才|刚刚|刚)?(?:复制|拷贝)(?:的|的话|的内容|的东西|的文字|的文本|的句子|下来的内容)"
        r"(?:念一下|念一遍|念出来|读一下|读一遍|读出来|看看|看一下|查一下|查查|说一下"
        r"|念(?:一遍|一下)?给我听|读(?:一遍|一下)?给我听|说(?:一遍|一下)?给我听"
        r"|讲(?:一遍|一下)?给我听|讲一下)$"
    ),
    re.compile(
        r"^(?:看看|看一下|看下|看一眼|瞧瞧|瞧一眼|瞅瞅|瞅一眼|查一下|查查|念一下|念一遍|念念|念出来|读一下|读一遍|读出来|读读|读一读|说一下)"
        r"(?:我)?(?:刚才|刚刚|刚)?复制的(?:内容|东西|文字|文本|句子)?$"
    ),
    re.compile(
        r"^(?:看看|看一下|看下|瞧瞧|查一下|查查|查一查|念一下|念一遍|念念|念出来|读一下|读一遍|读出来)"
        r"(?:我)?(?:刚才|刚刚|刚)?(?:复制|拷贝)(?:了)?的(?:内容|东西|文字|文本|句子)?$"
    ),
)


def _clipboard_inferred_read_request(goal: str) -> tuple[dict[str, Any], None] | None:
    """识别“看看复制了什么/把我刚才复制的内容念一下”这类未提剪贴板但明确要读上次复制内容的口令。"""
    text = _normalize_text(goal).strip().rstrip("。.!！?？,，;；~～")
    text = _strip_action_connectors(_strip_polite_prefixes(text)).strip()
    text = re.sub(r"\s+", "", text)
    if not text or len(text) > 40:
        return None
    if any(_CLIPBOARD_LAST_READ_PATTERNS[i].fullmatch(text) for i in range(len(_CLIPBOARD_LAST_READ_PATTERNS))):
        return {"action": "clipboard_get"}, None
    return None


def _clean_clipboard_content(raw: str) -> str:
    body = raw.strip().rstrip("。.!！;；,，").strip()
    body = body.rstrip("吧呗嘛").strip()
    body = body.lstrip(":：").strip()
    body = re.sub(r"^一下(?=[\s:：]|$)[\s:：]*", "", body).strip()
    meta_trimmed = re.sub(
        r"^(?:下面|以下|上面)?(?:这|那)?(?:一段(?:话|文字|文本|内容)?|这段(?:文字|文本|内容|话)?|这段话|这句话|这句|一句话|一句)[\s:：,，、-]*",
        "",
        body,
    ).strip()
    if meta_trimmed:
        body = meta_trimmed
    body = re.sub(r"^个(?![人别性体数位子案中])", "", body).strip()
    if len(body) >= 2 and body[0] in "“\"'‘「" and body[-1] in "”\"'’」":
        body = body[1:-1].strip()
    return body


def _clipboard_goal(goal: str) -> tuple[dict[str, Any], str | None] | None:
    """识别剪贴板读取/写入口令,复用既有 clipboard_get / clipboard_set。"""
    raw = _normalize_text(goal).strip().rstrip("。.!！?？,，;；~～")
    if not raw or len(raw) > 650:
        return None
    if not any(term in raw for term in _CLIPBOARD_TERMS):
        return _clipboard_inferred_read_request(raw)
    text = _strip_action_connectors(_strip_polite_prefixes(raw)).strip()
    if not text or not any(term in text for term in _CLIPBOARD_TERMS):
        return None
    # 写入口令先判:复制的内容本身可以包含“功能、意思、为什么”等字眼,不做解释类词拦截。
    write_match = (
        _CLIPBOARD_WRITE_TO_RE.match(text)
        or _CLIPBOARD_WRITE_FROM_RE.match(text)
        or _CLIPBOARD_WRITE_VERB_FIRST_RE.match(text)
        or _CLIPBOARD_WRITE_TOWARD_RE.match(text)
        or _CLIPBOARD_WRITE_SUBJECT_FIRST_RE.match(text)
    )
    if write_match:
        tail = write_match.groupdict().get("tail") or ""
        content = _clean_clipboard_content(tail or write_match.group("content"))
        if not content or len(content) > 500:
            return None
        is_read_question = bool(
            re.match(r"^(?:了|的|着)?(?:些)?(?:啥|什么|哪些|哪个|吗|没|多少)", content)
        )
        placeholder = content in (
            "这段文字",
            "这段内容",
            "以下文字",
            "下面这段文字",
            "这段",
            "内容",
            "文字",
            "这句话",
            "一句话",
            "这句",
            "一句",
            "这段话",
            "下面这段话",
            "这个",
            "那个",
        )
        if placeholder and not is_read_question:
            return None
        if not is_read_question and not placeholder:
            return (
                {"action": "clipboard_set", "content": content},
                "好了，复制到剪贴板了。",
            )
    if any(
        word in text
        for word in (*_CLIPBOARD_EXPLAIN_HINTS, "清空", "清除", "删除", "删掉", "粘贴到", "复制到", "写入", "写到", "放进", "放到")
    ):
        return None
    if any(token in text for token in ("然后", "接着", "随后")):
        return None
    if (
        text.endswith("是什么")
        and "里" not in text
        and "中" not in text
        and "上" not in text
    ):
        return None
    if not any(hint in text for hint in _CLIPBOARD_READ_HINTS) and text not in (
        "剪贴板",
        "粘贴板",
        "剪切板",
        "剪贴板里",
        "剪贴板内容",
    ):
        return None
    return ({"action": "clipboard_get"}, None)


_MEDIA_KEY_ALIASES: dict[str, tuple[str, str]] = {
    "播放": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "开始播放": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "继续播放": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "继续播放音乐": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "继续播放视频": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "继续播放歌曲": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "接着播放": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "开始播放音乐": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "恢复播放": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "继续播": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "继续音乐": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "重新开始播放": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "重新播放这首歌": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "再播放一遍": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "重新播放": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "重新播一遍": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "再放一遍": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "重新放一遍": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "放一遍": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "播放一遍": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "播一遍": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "解除静音": ("VolumeMute", "好了，解除静音了。"),
    "关闭音乐": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "暂停播放": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "播放暂停": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "播放暂停键": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "播放/暂停": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "暂停/播放": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "播放或暂停": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "暂停音乐": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "暂停视频": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "play": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "pause playback": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "play pause": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "play/pause": ("MediaPlayPause", "好了，按了播放暂停键。"),
    "下一首": ("MediaNextTrack", "好了，切到下一首了。"),
    "下一曲": ("MediaNextTrack", "好了，切到下一首了。"),
    "下一首歌": ("MediaNextTrack", "好了，切到下一首了。"),
    "切下一首歌": ("MediaNextTrack", "好了，切到下一首了。"),
    "换下一首歌": ("MediaNextTrack", "好了，切到下一首了。"),
    "播放下一曲": ("MediaNextTrack", "好了，切到下一首了。"),
    "放下一曲": ("MediaNextTrack", "好了，切到下一首了。"),
    "换下一首": ("MediaNextTrack", "好了，切到下一首了。"),
    "听下一首": ("MediaNextTrack", "好了，切到下一首了。"),
    "切到下一首": ("MediaNextTrack", "好了，切到下一首了。"),
    "切下一首": ("MediaNextTrack", "好了，切到下一首了。"),
    "播放下一首": ("MediaNextTrack", "好了，切到下一首了。"),
    "换首歌": ("MediaNextTrack", "好了，切到下一首了。"),
    "切歌": ("MediaNextTrack", "好了，切到下一首了。"),
    "把歌切了": ("MediaNextTrack", "好了，切到下一首了。"),
    "切到下一曲": ("MediaNextTrack", "好了，切到下一首了。"),
    "切换到下一曲": ("MediaNextTrack", "好了，切到下一首了。"),
    "换下一曲": ("MediaNextTrack", "好了，切到下一首了。"),
    "切下一曲": ("MediaNextTrack", "好了，切到下一首了。"),
    "切歌": ("MediaNextTrack", "好了，切到下一首了。"),
    "换一首": ("MediaNextTrack", "好了，切到下一首了。"),
    "下一首歌曲": ("MediaNextTrack", "好了，切到下一首了。"),
    "切歌下一首": ("MediaNextTrack", "好了，切到下一首了。"),
    "放下一首": ("MediaNextTrack", "好了，切到下一首了。"),
    "next track": ("MediaNextTrack", "好了，切到下一首了。"),
    "next song": ("MediaNextTrack", "好了，切到下一首了。"),
    "上一首": ("MediaPrevTrack", "好了，切回上一首了。"),
    "上一曲": ("MediaPrevTrack", "好了，切回上一首了。"),
    "上一首歌": ("MediaPrevTrack", "好了，切回上一首了。"),
    "切上一首歌": ("MediaPrevTrack", "好了，切回上一首了。"),
    "切回上一首": ("MediaPrevTrack", "好了，切回上一首了。"),
    "切回上一曲": ("MediaPrevTrack", "好了，切回上一首了。"),
    "播放上一曲": ("MediaPrevTrack", "好了，切回上一首了。"),
    "放上一曲": ("MediaPrevTrack", "好了，切回上一首了。"),
    "换上一首": ("MediaPrevTrack", "好了，切回上一首了。"),
    "听上一首": ("MediaPrevTrack", "好了，切回上一首了。"),
    "切到上一首": ("MediaPrevTrack", "好了，切回上一首了。"),
    "切上一首": ("MediaPrevTrack", "好了，切回上一首了。"),
    "播放上一首": ("MediaPrevTrack", "好了，切回上一首了。"),
    "回到上一首": ("MediaPrevTrack", "好了，切回上一首了。"),
    "切到上一曲": ("MediaPrevTrack", "好了，切回上一首了。"),
    "切上一曲": ("MediaPrevTrack", "好了，切回上一首了。"),
    "回到上一曲": ("MediaPrevTrack", "好了，切回上一首了。"),
    "上一首歌曲": ("MediaPrevTrack", "好了，切回上一首了。"),
    "切歌上一首": ("MediaPrevTrack", "好了，切回上一首了。"),
    "放上一首": ("MediaPrevTrack", "好了，切回上一首了。"),
    "previous track": ("MediaPrevTrack", "好了，切回上一首了。"),
    "prev track": ("MediaPrevTrack", "好了，切回上一首了。"),
    "previous song": ("MediaPrevTrack", "好了，切回上一首了。"),
    "静音": ("VolumeMute", "好了，切换静音了。"),
    "把声音静音": ("VolumeMute", "好了，切换静音了。"),
    "声音静音": ("VolumeMute", "好了，切换静音了。"),
    "取消静音": ("VolumeMute", "好了，切换静音了。"),
    "切换静音": ("VolumeMute", "好了，切换静音了。"),
    "静音切换": ("VolumeMute", "好了，切换静音了。"),
    "声音关掉": ("VolumeMute", "好了，切换静音了。"),
    "声音关": ("VolumeMute", "好了，切换静音了。"),
    "把声音关": ("VolumeMute", "好了，切换静音了。"),
    "关掉声音": ("VolumeMute", "好了，切换静音了。"),
    "关闭声音": ("VolumeMute", "好了，切换静音了。"),
    "把声音关掉": ("VolumeMute", "好了，切换静音了。"),
    "mute": ("VolumeMute", "好了，切换静音了。"),
    "unmute": ("VolumeMute", "好了，切换静音了。"),
    "toggle mute": ("VolumeMute", "好了，切换静音了。"),
    "音量加": ("VolumeUp", "好了，音量加了一格。"),
    "音量加一": ("VolumeUp", "好了，音量加了一格。"),
    "音量增大": ("VolumeUp", "好了，音量加了一格。"),
    "增大音量": ("VolumeUp", "好了，音量加了一格。"),
    "加大音量": ("VolumeUp", "好了，音量加了一格。"),
    "调大音量": ("VolumeUp", "好了，音量加了一格。"),
    "把音量调大": ("VolumeUp", "好了，音量加了一格。"),
    "音量调大": ("VolumeUp", "好了，音量加了一格。"),
    "音量调高": ("VolumeUp", "好了，音量加了一格。"),
    "把音量调高": ("VolumeUp", "好了，音量加了一格。"),
    "音量升高": ("VolumeUp", "好了，音量加了一格。"),
    "把音量升高": ("VolumeUp", "好了，音量加了一格。"),
    "调高音量": ("VolumeUp", "好了，音量加了一格。"),
    "提高音量": ("VolumeUp", "好了，音量加了一格。"),
    "把声音调大": ("VolumeUp", "好了，音量加了一格。"),
    "声音调大": ("VolumeUp", "好了，音量加了一格。"),
    "声音调高": ("VolumeUp", "好了，音量加了一格。"),
    "把声音调高": ("VolumeUp", "好了，音量加了一格。"),
    "大点声": ("VolumeUp", "好了，音量加了一格。"),
    "大点声儿": ("VolumeUp", "好了，音量加了一格。"),
    "大声点": ("VolumeUp", "好了，音量加了一格。"),
    "大声一点": ("VolumeUp", "好了，音量加了一格。"),
    "声音大一点": ("VolumeUp", "好了，音量加了一格。"),
    "音量太小了": ("VolumeUp", "好了，音量加了一格。"),
    "声音太小了": ("VolumeUp", "好了，音量加了一格。"),
    "音量大一点": ("VolumeUp", "好了，音量加了一格。"),
    "声音大点": ("VolumeUp", "好了，音量加了一格。"),
    "声音开大": ("VolumeUp", "好了，音量加了一格。"),
    "音量开大": ("VolumeUp", "好了，音量加了一格。"),
    "把声音开大": ("VolumeUp", "好了，音量加了一格。"),
    "把音量开大": ("VolumeUp", "好了，音量加了一格。"),
    "声音开小": ("VolumeDown", "好了，音量减了一格。"),
    "把声音开小": ("VolumeDown", "好了，音量减了一格。"),
    "音量开小": ("VolumeDown", "好了，音量减了一格。"),
    "把音量开小": ("VolumeDown", "好了，音量减了一格。"),
    "音量提高": ("VolumeUp", "好了，音量加了一格。"),
    "音量高一点": ("VolumeUp", "好了，音量加了一格。"),
    "音量再高一点": ("VolumeUp", "好了，音量加了一格。"),
    "音量调高": ("VolumeUp", "好了，音量加了一格。"),
    "调高音量": ("VolumeUp", "好了，音量加了一格。"),
    "把音量提高": ("VolumeUp", "好了，音量加了一格。"),
    "声音提高": ("VolumeUp", "好了，音量加了一格。"),
    "提高声音": ("VolumeUp", "好了，音量加了一格。"),
    "把声音提高": ("VolumeUp", "好了，音量加了一格。"),
    "声音降低": ("VolumeDown", "好了，音量减了一格。"),
    "把声音降低": ("VolumeDown", "好了，音量减了一格。"),
    "音量大点": ("VolumeUp", "好了，音量加了一格。"),
    "音量再大一点": ("VolumeUp", "好了，音量加了一格。"),
    "声音再大一点": ("VolumeUp", "好了，音量加了一格。"),
    "调大一点音量": ("VolumeUp", "好了，音量加了一格。"),
    "调大点音量": ("VolumeUp", "好了，音量加了一格。"),
    "调大一些音量": ("VolumeUp", "好了，音量加了一格。"),
    "调高一点音量": ("VolumeUp", "好了，音量加了一格。"),
    "加大一点音量": ("VolumeUp", "好了，音量加了一格。"),
    "提高一点音量": ("VolumeUp", "好了，音量加了一格。"),
    "放大一点音量": ("VolumeUp", "好了，音量加了一格。"),
    "调大一点声音": ("VolumeUp", "好了，音量加了一格。"),
    "调高一点声音": ("VolumeUp", "好了，音量加了一格。"),
    "加大一点声音": ("VolumeUp", "好了，音量加了一格。"),
    "volume up": ("VolumeUp", "好了，音量加了一格。"),
    "louder": ("VolumeUp", "好了，音量加了一格。"),
    "音量减": ("VolumeDown", "好了，音量减了一格。"),
    "音量减一": ("VolumeDown", "好了，音量减了一格。"),
    "音量减小": ("VolumeDown", "好了，音量减了一格。"),
    "减小音量": ("VolumeDown", "好了，音量减了一格。"),
    "调小音量": ("VolumeDown", "好了，音量减了一格。"),
    "把音量调小": ("VolumeDown", "好了，音量减了一格。"),
    "音量调小": ("VolumeDown", "好了，音量减了一格。"),
    "音量调低": ("VolumeDown", "好了，音量减了一格。"),
    "音量低一点": ("VolumeDown", "好了，音量减了一格。"),
    "音量再低一点": ("VolumeDown", "好了，音量减了一格。"),
    "把音量调低": ("VolumeDown", "好了，音量减了一格。"),
    "音量降低": ("VolumeDown", "好了，音量减了一格。"),
    "把音量降低": ("VolumeDown", "好了，音量减了一格。"),
    "调低音量": ("VolumeDown", "好了，音量减了一格。"),
    "降低音量": ("VolumeDown", "好了，音量减了一格。"),
    "把声音调小": ("VolumeDown", "好了，音量减了一格。"),
    "声音调小": ("VolumeDown", "好了，音量减了一格。"),
    "声音调低": ("VolumeDown", "好了，音量减了一格。"),
    "把声音调低": ("VolumeDown", "好了，音量减了一格。"),
    "小点声": ("VolumeDown", "好了，音量减了一格。"),
    "小点声儿": ("VolumeDown", "好了，音量减了一格。"),
    "安静": ("VolumeDown", "好了，音量减了一格。"),
    "小声点": ("VolumeDown", "好了，音量减了一格。"),
    "小声一点": ("VolumeDown", "好了，音量减了一格。"),
    "声音小一点": ("VolumeDown", "好了，音量减了一格。"),
    "音量太大了": ("VolumeDown", "好了，音量减了一格。"),
    "声音太大了": ("VolumeDown", "好了，音量减了一格。"),
    "音量小一点": ("VolumeDown", "好了，音量减了一格。"),
    "声音小点": ("VolumeDown", "好了，音量减了一格。"),
    "声音关小": ("VolumeDown", "好了，音量减了一格。"),
    "音量关小": ("VolumeDown", "好了，音量减了一格。"),
    "把声音关小": ("VolumeDown", "好了，音量减了一格。"),
    "把音量关小": ("VolumeDown", "好了，音量减了一格。"),
    "关小声音": ("VolumeDown", "好了，音量减了一格。"),
    "关小音量": ("VolumeDown", "好了，音量减了一格。"),
    "降低声音": ("VolumeDown", "好了，音量减了一格。"),
    "音量小点": ("VolumeDown", "好了，音量减了一格。"),
    "音量再小一点": ("VolumeDown", "好了，音量减了一格。"),
    "声音再小一点": ("VolumeDown", "好了，音量减了一格。"),
    "调小一点音量": ("VolumeDown", "好了，音量减了一格。"),
    "调小点音量": ("VolumeDown", "好了，音量减了一格。"),
    "调低一点音量": ("VolumeDown", "好了，音量减了一格。"),
    "降低一点音量": ("VolumeDown", "好了，音量减了一格。"),
    "减小一点音量": ("VolumeDown", "好了，音量减了一格。"),
    "调小一点声音": ("VolumeDown", "好了，音量减了一格。"),
    "调低一点声音": ("VolumeDown", "好了，音量减了一格。"),
    "降低一点声音": ("VolumeDown", "好了，音量减了一格。"),
    "减小一点声音": ("VolumeDown", "好了，音量减了一格。"),
    "volume down": ("VolumeDown", "好了，音量减了一格。"),
    "quieter": ("VolumeDown", "好了，音量减了一格。"),
    "声音有点小": ("VolumeUp", "好了，音量加了一格。"),
    "声音有点轻": ("VolumeUp", "好了，音量加了一格。"),
    "声音有点低": ("VolumeUp", "好了，音量加了一格。"),
    "声音太低": ("VolumeUp", "好了，音量加了一格。"),
    "音量太低": ("VolumeUp", "好了，音量加了一格。"),
    "音量太低了": ("VolumeUp", "好了，音量加了一格。"),
    "音量低了": ("VolumeUp", "好了，音量加了一格。"),
    "音量有点低": ("VolumeUp", "好了，音量加了一格。"),
    "声音偏小": ("VolumeUp", "好了，音量加了一格。"),
    "音量偏小": ("VolumeUp", "好了，音量加了一格。"),
    "声音太小": ("VolumeUp", "好了，音量加了一格。"),
    "声音太小听不见": ("VolumeUp", "好了，音量加了一格。"),
    "声音大": ("VolumeUp", "好了，音量加了一格。"),
    "音量稍微大": ("VolumeUp", "好了，音量加了一格。"),
    "把音量稍微调大": ("VolumeUp", "好了，音量加了一格。"),
    "稍微调大音量": ("VolumeUp", "好了，音量加了一格。"),
    "声音稍微大": ("VolumeUp", "好了，音量加了一格。"),
    "声音有点大": ("VolumeDown", "好了，音量减了一格。"),
    "声音太大": ("VolumeDown", "好了，音量减了一格。"),
    "声音太高": ("VolumeDown", "好了，音量减了一格。"),
    "声音太高了": ("VolumeDown", "好了，音量减了一格。"),
    "音量太高": ("VolumeDown", "好了，音量减了一格。"),
    "音量太高了": ("VolumeDown", "好了，音量减了一格。"),
    "太吵了": ("VolumeDown", "好了，音量减了一格。"),
    "太吵": ("VolumeDown", "好了，音量减了一格。"),
    "吵死了": ("VolumeDown", "好了，音量减了一格。"),
    "声音好吵": ("VolumeDown", "好了，音量减了一格。"),
    "声音小": ("VolumeDown", "好了，音量减了一格。"),
    "音量稍微小": ("VolumeDown", "好了，音量减了一格。"),
    "把音量稍微调小": ("VolumeDown", "好了，音量减了一格。"),
    "稍微调小音量": ("VolumeDown", "好了，音量减了一格。"),
    "声音稍微小": ("VolumeDown", "好了，音量减了一格。"),
    "太安静了": ("VolumeUp", "好了，音量加了一格。"),
    "太安静": ("VolumeUp", "好了，音量加了一格。"),
    "太小声了": ("VolumeUp", "好了，音量加了一格。"),
    "声音关了": ("VolumeMute", "好了，切换静音了。"),
    "把声音关了": ("VolumeMute", "好了，切换静音了。"),
    "把系统声音关掉": ("VolumeMute", "好了，切换静音了。"),
    "恢复声音": ("VolumeMute", "好了，解除静音了。"),
    "把声音打开": ("VolumeMute", "好了，解除静音了。"),
    "打开声音": ("VolumeMute", "好了，解除静音了。"),
    "声音打开": ("VolumeMute", "好了，解除静音了。"),
    "声音开": ("VolumeMute", "好了，解除静音了。"),
    "把声音开": ("VolumeMute", "好了，解除静音了。"),
    "太大声了": ("VolumeDown", "好了，音量减了一格。"),
    "声音太吵了": ("VolumeDown", "好了，音量减了一格。"),
    "开大声音": ("VolumeUp", "好了，音量加了一格。"),
    "恢复音量": ("VolumeMute", "好了，解除静音了。"),
    "音量恢复": ("VolumeMute", "好了，解除静音了。"),
    "声音调回正常": ("VolumeMute", "好了，解除静音了。"),
    "声音恢复正常": ("VolumeMute", "好了，解除静音了。"),
    "解除静音模式": ("VolumeMute", "好了，解除静音了。"),
    "静音模式关掉": ("VolumeMute", "好了，解除静音了。"),
    "把静音模式关掉": ("VolumeMute", "好了，解除静音了。"),
    "关闭静音模式": ("VolumeMute", "好了，解除静音了。"),
    "关掉静音模式": ("VolumeMute", "好了，解除静音了。"),
    "音量高了": ("VolumeDown", "好了，音量减了一格。"),
    "声音高了": ("VolumeDown", "好了，音量减了一格。"),
    "声音低了": ("VolumeUp", "好了，音量加了一格。"),
    "声音太低了": ("VolumeUp", "好了，音量加了一格。"),
    "音量太大": ("VolumeDown", "好了，音量减了一格。"),
    "音量太大了": ("VolumeDown", "好了，音量减了一格。"),
    "音量太小": ("VolumeUp", "好了，音量加了一格。"),
    "音量太小了": ("VolumeUp", "好了，音量加了一格。"),
    "声音变得好大": ("VolumeDown", "好了，音量减了一格。"),
    "退出静音": ("VolumeMute", "好了，解除静音了。"),
    "退出静音模式": ("VolumeMute", "好了，解除静音了。"),
    "关闭静音": ("VolumeMute", "好了，解除静音了。"),
    "把静音取消": ("VolumeMute", "好了，解除静音了。"),
    "静音取消": ("VolumeMute", "好了，解除静音了。"),
    "取消静音模式": ("VolumeMute", "好了，解除静音了。"),
    "解除静音状态": ("VolumeMute", "好了，解除静音了。"),
    "恢复原来的音量": ("VolumeMute", "好了，解除静音了。"),
    "把音量调回正常": ("VolumeMute", "好了，解除静音了。"),
    "声音回到正常": ("VolumeMute", "好了，解除静音了。"),
    "声音调到正常": ("VolumeMute", "好了，解除静音了。"),
    "声音恢复": ("VolumeMute", "好了，解除静音了。"),
    "取消静音状态": ("VolumeMute", "好了，解除静音了。"),
    "静音解除": ("VolumeMute", "好了，解除静音了。"),
    "把静音关了": ("VolumeMute", "好了，解除静音了。"),
    "把静音关掉": ("VolumeMute", "好了，解除静音了。"),
    "把静音关闭": ("VolumeMute", "好了，解除静音了。"),
    "静音关掉": ("VolumeMute", "好了，解除静音了。"),
    "静音关了": ("VolumeMute", "好了，解除静音了。"),
    "静音打开": ("VolumeMute", "好了，切换静音了。"),
    "开启静音": ("VolumeMute", "好了，切换静音了。"),
    "打开静音": ("VolumeMute", "好了，切换静音了。"),
    "打开静音模式": ("VolumeMute", "好了，切换静音了。"),
    "静音模式打开": ("VolumeMute", "好了，切换静音了。"),
    "声音放大": ("VolumeUp", "好了，音量加了一格。"),
    "声音放大一点": ("VolumeUp", "好了，音量加了一格。"),
    "音量往上调": ("VolumeUp", "好了，音量加了一格。"),
    "音量往上调一点": ("VolumeUp", "好了，音量加了一格。"),
    "声音缩小": ("VolumeDown", "好了，音量减了一格。"),
    "声音缩小一点": ("VolumeDown", "好了，音量减了一格。"),
    "声音放小": ("VolumeDown", "好了，音量减了一格。"),
    "声音放小一点": ("VolumeDown", "好了，音量减了一格。"),
    "音量往下调": ("VolumeDown", "好了，音量减了一格。"),
    "音量往下调一点": ("VolumeDown", "好了，音量减了一格。"),
}


def _media_key_goal(goal: str) -> tuple[dict[str, Any], str] | None:
    """识别媒体播放与系统音量口语口令,复用既有 keyboard_press 媒体键。"""
    raw = _normalize_text(goal).strip().rstrip("。.!！?？,，;；~～")
    if not raw or len(raw) > 40:
        return None
    complained = re.fullmatch(
        r"(?:(?:我的|系统)?(?:声音|音量))(?:怎么|咋)(?:这么|那么|变得这么|变得那么)?(?P<direction>小|低|轻|大|吵)(?:了|啊|呀)?",
        raw,
    )
    if complained is not None:
        if complained.group("direction") in ("小", "低", "轻"):
            return ({"action": "keyboard_press", "key": "VolumeUp"}, "好了，音量加了一格。")
        return ({"action": "keyboard_press", "key": "VolumeDown"}, "好了，音量减了一格。")
    if any(word in raw for word in ("怎么", "如何", "为什么", "为啥", "是什么", "什么意思", "是什么快捷键", "什么键")):
        return None
    if any(word in raw for word in ("别", "不要", "不用", "不准", "禁止")):
        return None
    if any(token in raw for token in ("然后", "随后", "并且")):
        return None
    if "接着" in raw and not re.match(r"^接着(?:播放|放|播)", raw.strip()):
        return None
    text = re.sub(r"^(?:小方|豆包)[\s,，。.!！?？、;；:：~～]*", "", raw)
    text = _strip_action_connectors(_strip_polite_prefixes(text)).strip()
    text = text.rstrip("吧呗嘛呀啊哦～~").strip().lower()
    text = re.sub(r"一下$", "", text).strip()
    text = re.sub(r"(?<=音量|声音)再(?=(?:调大|调小|调高|调低|大|小))", "", text)
    if not text or len(text) > 32:
        return None
    alias = _MEDIA_KEY_ALIASES.get(text)
    if alias is None:
        for suffix in ("一点儿", "一点点", "一点", "点儿", "一些", "些", "一格", "一档", "1格", "点"):
            if text.endswith(suffix) and len(text) > len(suffix):
                alias = _MEDIA_KEY_ALIASES.get(text[: -len(suffix)].strip())
                if alias is not None:
                    break
    if alias is None:
        return None
    key, reply = alias
    return ({"action": "keyboard_press", "key": key}, reply)


_ANNOTATION_CLEAR_PHRASES = frozenset(
    (
        "清除标注",
        "清掉标注",
        "取消标注",
        "取消批注",
        "取消刚才的标注",
        "撤销标注",
        "撤销刚才的标注",
        "撤销刚才画的",
        "把刚才画的撤回",
        "把刚画的撤回",
        "去掉标注",
        "删除标注",
        "删掉标注",
        "清空标注",
        "清除全部标注",
        "清除所有标注",
        "清除屏幕标注",
        "清掉屏幕标注",
        "取消屏幕标注",
        "去掉屏幕标注",
        "删除屏幕标注",
        "把标注清掉",
        "把标注清",
        "把标注清除",
        "把标注清一下",
        "把标注去掉",
        "把屏幕标注清掉",
        "把屏幕标注清除",
        "把屏幕上的标注清掉",
        "把屏幕上的标注清除",
        "把屏幕上的标注清除掉",
        "把屏幕上的标注擦掉",
        "把标注擦掉",
        "擦掉标注",
        "擦掉屏幕标注",
        "屏幕标注清除",
        "屏幕标注清空",
        "清除屏幕上的标注",
        "关闭标注",
        "关掉标注",
        "关闭屏幕标注",
        "关掉屏幕标注",
        "把标注关闭",
        "把标注关掉",
        "把屏幕标注关闭",
        "把屏幕标注关掉",
        "把屏幕上的标注关闭",
        "把屏幕上的标注关掉",
        "清空所有标注",
        "清空全部标注",
        "清空屏幕上的标注",
        "擦掉屏幕上的标注",
        "擦除标注",
        "擦除屏幕上的标注",
        "去除标注",
        "去除屏幕上的标注",
        "删去标注",
        "删去屏幕上的标注",
        "去掉屏幕上的标注",
        "删除屏幕上的标注",
        "标注全清除",
        "标注全清掉",
        "标注全部清除",
        "标注全部清掉",
        "把标注全部清除",
        "把标注全部清掉",
        "把标注全清除",
        "把标注全清掉",
        "把所有的标注清除",
        "把所有的标注清掉",
        "全部标注清除",
        "全部标注清掉",
        "所有标注清除",
        "所有标注清掉",
        "清除所有屏幕标注",
        "清除全部屏幕标注",
        "清除标记",
        "清掉标记",
        "取消标记",
        "去掉标记",
        "删除标记",
        "删掉标记",
        "擦掉标记",
        "清除屏幕上的标记",
        "清除屏幕标记",
        "清掉屏幕上的标记",
        "把屏幕上的标记清掉",
        "把标记清掉",
        "把标记清除",
        "擦掉涂鸦",
        "清除涂鸦",
        "清掉涂鸦",
        "删除涂鸦",
        "清除屏幕上的涂鸦",
        "把涂鸦擦掉",
        "清除画笔",
        "清掉画笔",
        "关闭画笔",
        "擦掉画笔",
        "清掉画笔痕迹",
        "清除画笔痕迹",
        "擦掉画笔痕迹",
        "清除屏幕上的画笔痕迹",
        "标注都清掉",
        "标注都清除",
        "标注全都清掉",
        "标注全都清除",
        "把所有标注都清掉",
        "把所有标注都清除",
        "把所有标注清掉",
        "把所有标注清除",
        "把标注都清掉",
        "把标注都清除",
        "把屏幕上的标记清除",
        "把屏幕上的标记擦掉",
        "清除所有标记",
        "清除所有屏幕标记",
        "清除所有涂鸦",
        "清除所有画笔痕迹",
        "把画的东西擦掉",
        "把画的东西清除",
        "去掉画笔痕迹",
        "把标注都擦掉",
        "将所有标注清除掉",
        "把所有标注清除掉",
        "擦除标记",
        "清除掉屏幕上的画笔痕迹",
        "清除掉画笔痕迹",
        "把涂鸦清掉",
        "涂鸦清掉",
        "退出标注",
        "退出画笔",
        "退出标注模式",
        "关掉标注",
        "关掉标注模式",
        "把标注都关了",
        "把标注都关掉",
        "把标注都关",
        "把标注全都关了",
        "把标注全都关掉",
        "把标注全都关",
        "标注都关了",
        "标注都关",
        "清清标注",
        "清掉标注",
        "去掉所有画笔痕迹",
        "去掉所有标注",
        "去掉所有标记",
        "擦掉所有标记",
        "擦掉所有标注",
        "清空所有涂鸦",
        "清掉所有涂鸦",
        "清除屏幕上的笔迹",
        "清掉屏幕上的笔迹",
        "去掉屏幕上的笔迹",
        "把屏幕上画的全擦掉",
        "把屏幕上画的擦掉",
        "把屏幕上画的全清掉",
        "把画的都擦了",
        "把画的都擦",
        "把画的擦掉",
        "把画的擦",
        "把画的全擦掉",
        "把画的全清掉",
        "所有画笔痕迹都清掉",
        "所有标注都清掉",
        "结束标注",
        "结束标注模式",
        "关闭标注模式",
        "关闭标注工具",
        "关闭批注模式",
        "关闭批注工具",
        "清除刚才画的",
        "清除刚才画的东西",
        "把圈出来的去掉",
        "擦掉这个圈",
        "清除红框",
        "把红框擦掉",
        "退出批注",
        "退出批注模式",
        "清掉刚才的标注",
        "清除刚才的标注",
        "清掉刚才的批注",
        "清除刚才的批注",
        "把屏幕上的圈去掉",
        "把屏幕上的标注去掉",
        "清除屏幕上的标注",
        "擦除刚才画的",
        "擦掉刚才画的",
        "把画的都删掉",
        "把画的都清掉",
        "删掉刚才画的",
        "删除刚才画的",
        "撤回刚才的标注",
        "撤回标注",
        "撤回批注",
        "取消刚才画的",
        "停掉批注",
        "停掉标注",
        "清除批注",
        "清除所有批注",
        "把批注清掉",
        "擦掉画的内容",
        "擦掉刚画的内容",
        "把刚才画的全清掉",
        "把刚才画的擦掉",
        "把屏幕上的涂鸦清空",
        "清除屏幕上的涂鸦",
        "清空屏幕上的涂鸦",
        "清除所有笔迹",
        "所有笔迹清除",
        "清掉所有笔迹",
        "把笔迹清除",
        "标注全部清空",
        "标注全清空",
        "把标注全部清空",
        "所有标注清空",
        "全部标注清空",
        "把屏幕上的画清除掉",
        "把屏幕上的画清掉",
        "把屏幕上的画擦掉",
        "清掉屏幕上的画",
        "擦掉刚才画的",
        "擦掉刚画的",
        "把画擦掉",
        "把标注删",
        "把标记删",
        "把标记全部清除",
        "把标记全部清掉",
        "把标记全清除",
        "把标记全清掉",
        "清空屏幕标记",
        "关掉画笔",
        "把画笔关掉",
        "把画笔关闭",
        "关掉画笔工具",
        "关闭画笔工具",
        "停止标注",
        "停止批注",
        "把画笔收起来",
        "收起标注",
        "把标注收起来",
        "清除掉这些标注",
        "把这些标注清掉",
        "去掉这些标注",
        "把这些标记擦掉",
        "把标注清空",
        "把批注清空",
        "清空批注",
        "清掉批注",
        "清除掉批注",
        "删除所有批注",
        "擦除所有批注",
        "擦除所有标注",
        "删除所有标注",
        "把画的东西都擦掉",
        "把刚才画的都清除",
        "把刚才画的都擦掉",
        "把刚画的擦掉",
        "把刚才画的擦掉",
        "擦掉屏幕上的涂鸦",
        "清除掉这些涂鸦",
        "清除这些涂鸦",
        "把之前画的擦掉",
        "把我画的擦掉",
        "擦掉我画的",
        "关掉批注",
        "关闭批注",
        "把批注关掉",
        "把批注关闭",
        "画笔关",
        "画笔关了",
        "关掉画笔工具",
        "结束批注",
        "结束批注模式",
        "退出批注模式",
        "退出画笔模式",
        "清除屏幕涂鸦",
        "把画的线擦掉",
        "擦掉画的线",
        "把圈出来的擦掉",
        "擦掉圈出来的",
        "清除掉圈出来的",
        "把屏幕上的线擦掉",
        "把屏幕上画的线擦掉",
        "把刚才画的全擦掉",
        "清空画板上的标记",
        "清空画板",
        "把批注都清除",
        "把批注全部清空",
        "关掉屏幕上的画笔",
        "退出涂鸦模式",
        "关闭涂鸦模式",
        "把涂鸦关掉",
        "收起画笔",
        "清空屏幕上的笔迹",
        "把屏幕标注都清掉",
        "标注都擦掉",
        "清除屏幕上的批注",
        "把屏幕上的批注关掉",
        "结束涂鸦",
        "停掉标注",
        "不画了",
        "不画",
        "清除所有屏幕涂鸦",
        "把屏幕上的涂鸦全部清掉",
        "把屏幕上的涂鸦全擦掉",
    )
)


def _annotation_clear_goal(goal: str) -> tuple[dict[str, Any], str] | None:
    """识别清除屏幕标注口令,直接复用既有 overlay_clear。"""
    raw = _normalize_text(goal).strip().rstrip("。.!！?？,，;；~～")
    if not raw or len(raw) > 40:
        return None
    text = re.sub(r"^(?:小方|豆包)[\s,，。.!！?？、;；:：~～]*", "", raw)
    text = _strip_action_connectors(_strip_polite_prefixes(text)).strip()
    text = re.sub(r"\s+", "", text)
    text = _KEYBOARD_TAIL_PARTICLE_RE.sub("", text).strip()
    text = re.sub(r"(?:了|啦|咯)+$", "", text).strip()
    if text in (
        "别画",
        "别再画",
        "别涂",
        "别涂鸦",
        "不要画",
        "不要再画",
        "别标",
        "别再标",
        "不要标",
        "别标注",
        "别再标注",
        "不要标注",
        "别批注",
        "别再批注",
        "不要批注",
        "不用画",
        "不用标注",
        "不用批注",
        "停止画",
        "停止标注",
        "停止批注",
    ):
        return ({"action": "overlay_clear"}, "好了，清除屏幕标注了。")
    if any(word in raw for word in ("怎么", "如何", "为什么", "为啥", "是什么", "什么意思", "别", "不要", "不用", "不准")):
        return None
    text = re.sub(r"(清除|清掉|取消|去掉|删除|删掉|擦掉|关闭|关掉|擦除|清)一下", r"\1", text)
    if text not in _ANNOTATION_CLEAR_PHRASES:
        return None
    return ({"action": "overlay_clear"}, "好了，清除屏幕标注了。")


def _mouse_position_anchor(goal: str) -> str | None:
    """识别“把鼠标移到屏幕中间/某角/某边”这类相对位置口令,返回锚点名或 None。

    这类口令不依赖模型猜像素坐标:先读桌面端返回的显示器布局,再按真实
    工作区算绝对坐标交给既有 mouse_move/mouse_click 动作。锚点后只允许
    紧跟着纯点击动作(如“移到屏幕中间然后点击/双击/右键”),带拖动、滚动、
    输入或具名按钮等复合口令不在这里抢,避免静默漏掉后半句。
    """
    if _mouse_relative_move(goal) is not None:
        return None
    screen_click = _screen_anchor_click_spec(goal)
    if screen_click is not None:
        return screen_click[0]
    relocation = _screen_anchor_relocation_spec(goal)
    if relocation is not None:
        return relocation[0]
    compact = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", _compact_goal_text(goal))
    if not compact or len(compact) > 60:
        return None
    if not _MOUSE_GOAL_SUBJECT_RE.search(compact):
        return None
    has_relative_move = bool(
        re.search(r"(?:往|向|朝).{0,8}(?:移动|移|挪动|挪)", compact)
    )
    if not (_MOUSE_GOAL_MOVE_RE.search(compact) or has_relative_move):
        return None
    if _MOUSE_GOAL_OTHER_TARGET_RE.search(compact):
        return None
    if _MOUSE_GOAL_NOISE_RE.search(compact):
        return None
    if "屏" not in compact and "显示器" not in compact:
        # “鼠标移到中间/左上角”按整块屏处理;“鼠标移到窗口中间”这类另有宾语的不抢。
        if "窗口" in compact:
            return None
        if not has_relative_move and not (
            re.fullmatch(
                r"(?:请|帮我|麻烦)?(?:把|将)?(?:鼠标|光标|指针)(?:光标|箭头)?"
                r"(?:(?:移到|移动到|挪到|挪动到|放到|放至|移至|移回|移往|移向|挪往|挪回|摆到|放回|"
                r"去到|去至|去往|去|走到|走至|走向|走|到达|到|定位到|定位在|定位|"
                r"回到|回至|回中|归中|悬停在|悬停到|悬停|停在|停到|停留在|停留到|停一下).+"
                r"|居中|回中|归中|(?:回|到)?(?:正中间|正中央|正中|中心|中间|中央))",
                compact,
            )
            or re.fullmatch(
                r"(?:请|帮我|麻烦)?(?:把|将)?(?:移动|挪动|移|挪)(?:一下)?(?:鼠标|光标|指针)"
                r"(?:光标|箭头)?(?:到|至|往|向|去).+",
                compact,
            )
        ):
            return None
    anchor_compact = _DISPLAY_DIRECTION_SELECTOR_RE.sub("", compact)
    matched = _match_mouse_position_anchor(anchor_compact)
    if matched is None:
        return None
    anchor, word = matched
    position = anchor_compact.find(word)
    tail = anchor_compact[position + len(word) :] if position >= 0 else ""
    if not tail or _MOUSE_ANCHOR_PASSIVE_TAIL_RE.fullmatch(tail):
        return anchor
    if _mouse_click_action_from_tail(tail) is not None:
        return anchor
    return None


def _mouse_position_click_after_anchor(goal: str, anchor: str | None) -> tuple[str, int] | None:
    """取锚点口令的点击动作;没有点击或带具名目标时返回 None。"""
    if not anchor:
        return None
    screen_click = _screen_anchor_click_spec(goal)
    if screen_click is not None and screen_click[0] == anchor:
        return screen_click[1], screen_click[2]
    relocation = _screen_anchor_relocation_spec(goal)
    if relocation is not None and relocation[0] == anchor:
        return relocation[1]
    compact = _RELATIVE_MOUSE_TRAILING_PARTICLE_RE.sub("", _compact_goal_text(goal))
    anchor_compact = _DISPLAY_DIRECTION_SELECTOR_RE.sub("", compact)
    matched = _match_mouse_position_anchor(anchor_compact)
    if matched is None or matched[0] != anchor:
        return None
    _anchor_name, word = matched
    position = anchor_compact.find(word)
    if position < 0:
        return None
    return _mouse_click_action_from_tail(anchor_compact[position + len(word) :])


def _as_finite_number(value: Any) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    number = float(value)
    return number if math.isfinite(number) else None


def _display_work_rect(display: dict[str, Any]) -> tuple[float, float, float, float] | None:
    """取显示器工作区矩形(物理像素);缺工作区字段时退回整块屏范围。"""
    left = _as_finite_number(display.get("workX"))
    if left is None:
        left = _as_finite_number(display.get("x"))
    top = _as_finite_number(display.get("workY"))
    if top is None:
        top = _as_finite_number(display.get("y"))
    width = _as_finite_number(display.get("workWidth"))
    if width is None:
        width = _as_finite_number(display.get("width"))
    height = _as_finite_number(display.get("workHeight"))
    if height is None:
        height = _as_finite_number(display.get("height"))
    if left is None or top is None or width is None or height is None:
        return None
    if width <= 2 or height <= 2:
        return None
    return left, top, width, height


def _pick_mouse_target_display(
    goal: str, data: dict[str, Any]
) -> tuple[float, float, float, float] | None:
    """按口令里的主屏/副屏/方向选屏字样选目标显示器;没点名就跟随前台窗口所在屏。"""
    raw_displays = data.get("displays")
    displays = [
        item
        for item in raw_displays
        if isinstance(item, dict) and _display_work_rect(item) is not None
    ] if isinstance(raw_displays, list) else []
    compact = _compact_goal_text(goal)
    chosen: dict[str, Any] | None = None
    if any(word in compact for word in ("副屏", "副屏幕", "副显示器", "第二屏", "第二块屏", "第二显示器", "另一块屏", "另一个屏")):
        chosen = next((item for item in displays if not item.get("primary")), None)
        if chosen is None and len(displays) > 1:
            chosen = displays[1]
    elif any(word in compact for word in ("主屏", "主屏幕", "主显示器")):
        chosen = next((item for item in displays if item.get("primary")), None)
    direction_match = _DISPLAY_DIRECTION_SELECTOR_RE.search(compact)
    if chosen is None and direction_match is not None:
        direction = direction_match.group("dir")
        current = data.get("display")
        if not isinstance(current, dict) or _display_work_rect(current) is None:
            current = next((item for item in displays if item.get("primary")), None)
            if current is None and displays:
                current = displays[0]
        current_rect = _display_work_rect(current) if isinstance(current, dict) else None
        if current_rect is not None:
            current_cx = current_rect[0] + current_rect[2] / 2.0
            current_cy = current_rect[1] + current_rect[3] / 2.0
            best_item: dict[str, Any] | None = None
            best_score: tuple[float, float] | None = None
            for item in displays:
                rect = _display_work_rect(item)
                if rect is None:
                    continue
                dx = (rect[0] + rect[2] / 2.0) - current_cx
                dy = (rect[1] + rect[3] / 2.0) - current_cy
                if direction == "左" and dx < -1 and abs(dx) >= abs(dy):
                    score = (-dx, abs(dy))
                elif direction == "右" and dx > 1 and abs(dx) >= abs(dy):
                    score = (dx, abs(dy))
                elif direction == "上" and dy < -1 and abs(dy) >= abs(dx):
                    score = (-dy, abs(dx))
                elif direction == "下" and dy > 1 and abs(dy) >= abs(dx):
                    score = (dy, abs(dx))
                else:
                    continue
                if best_score is None or score < best_score:
                    best_item = item
                    best_score = score
            chosen = best_item
    if chosen is None:
        current = data.get("display")
        if isinstance(current, dict) and _display_work_rect(current) is not None:
            chosen = current
    if chosen is None and displays:
        chosen = displays[0]
    if chosen is None:
        return None
    return _display_work_rect(chosen)


def _mouse_position_point(anchor: str, rect: tuple[float, float, float, float]) -> tuple[int, int]:
    """把锚点换算成工作区内的物理像素坐标,四角/四边向内留 3% 安全边距。"""
    left, top, width, height = rect
    pad_x = min(max(8.0, width * 0.03), width / 2.0)
    pad_y = min(max(8.0, height * 0.03), height / 2.0)
    center_x = left + width / 2.0
    center_y = top + height / 2.0
    right = left + width - pad_x
    bottom = top + height - pad_y
    points = {
        "中间": (center_x, center_y),
        "左上": (left + pad_x, top + pad_y),
        "右上": (right, top + pad_y),
        "左下": (left + pad_x, bottom),
        "右下": (right, bottom),
        "左中": (left + pad_x, center_y),
        "右中": (right, center_y),
        "上中": (center_x, top + pad_y),
        "下中": (center_x, bottom),
        "左边": (left + pad_x, center_y),
        "右边": (right, center_y),
        "上边": (center_x, top + pad_y),
        "下边": (center_x, bottom),
    }
    px, py = points.get(anchor, (center_x, center_y))
    x = round(min(max(px, math.ceil(left)), math.floor(left + width - 1)))
    y = round(min(max(py, math.ceil(top)), math.floor(top + height - 1)))
    return x, y


async def _execute_direct_desktop_action(
    action_payload: dict[str, Any],
    success_reply: str | Callable[[dict[str, Any]], str],
    *,
    user_id: str,
    activity: Any,
    failure_formatter: Callable[[dict[str, Any]], str] | None = None,
) -> str:
    """执行一条确定性桌面动作,复用既有 desktop_act 并在 USER_TAKEOVER 时恢复重试一次。"""
    from . import mcp_server

    for attempt in range(2):
        if activity is not None and activity.stop_requested:
            return "好，停手了。"
        if activity is not None:
            activity.started += 1
            activity.in_flight += 1
        try:
            result = await mcp_server._tool_desktop_act(action_payload)
        except asyncio.CancelledError:
            if activity is not None:
                activity.cancelled_in_flight = True
            raise
        finally:
            if activity is not None:
                activity.in_flight = max(0, activity.in_flight - 1)
        if not isinstance(result, dict):
            return desktop_failure_reply({})
        if result.get("ok"):
            if activity is not None:
                activity.completed += 1
            return success_reply(result) if callable(success_reply) else success_reply
        if (
            attempt == 0
            and str(result.get("errorCode") or "").strip() == "USER_TAKEOVER"
        ):
            should_retry, failure = await _resume_desktop_session_for_new_goal(user_id)
            if should_retry:
                continue
            if failure:
                return failure
        if failure_formatter is not None:
            formatted = failure_formatter(result)
            if formatted:
                return formatted
        return desktop_failure_reply(result)
    return desktop_failure_reply({})


def _secondary_display_index(data: dict[str, Any]) -> int | None:
    """从布局回执里取副屏下标;只有真实读到第二块屏才返回,单屏不瞎移。"""
    raw_displays = data.get("displays")
    if not isinstance(raw_displays, list):
        return None
    displays = [
        (position, item)
        for position, item in enumerate(raw_displays)
        if isinstance(item, dict) and _display_work_rect(item) is not None
    ]
    if len(displays) < 2:
        return None
    selected_position, selected = next(
        ((position, item) for position, item in displays if not item.get("primary")),
        displays[1],
    )
    raw_index = selected.get("index")
    if isinstance(raw_index, int) and not isinstance(raw_index, bool) and raw_index >= 0:
        return raw_index
    return selected_position


async def _run_window_secondary_display_goal(
    preset: tuple[dict[str, Any], str],
    *,
    user_id: str,
    activity: Any,
) -> str:
    """把窗口移到副屏:先读本机布局解析非主屏下标,再复用既有 move_window。"""
    from . import mcp_server
    from .agent_security_prefs import security_principal_scope

    action_payload, success_reply = preset
    with security_principal_scope(user_id):
        for attempt in range(2):
            if activity is not None and activity.stop_requested:
                return "好，停手了。"
            try:
                shot = await mcp_server._tool_desktop_observe(
                    {"includeWindow": False, "timeout": 8000}
                )
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # noqa: BLE001 - 读布局失败要落成人话,不能炸掉语音回合
                logger.warning("[voice-desktop] 读取屏幕布局失败: %s", exc)
                return "读取屏幕尺寸超时了，窗口先没动。"
            if not isinstance(shot, dict) or not shot.get("ok"):
                if (
                    attempt == 0
                    and isinstance(shot, dict)
                    and str(shot.get("errorCode") or "").strip() == "USER_TAKEOVER"
                ):
                    should_retry, failure = await _resume_desktop_session_for_new_goal(user_id)
                    if should_retry:
                        continue
                    if failure:
                        return failure
                return desktop_failure_reply(shot if isinstance(shot, dict) else {})
            index = _secondary_display_index(_session_payload(shot))
            if index is None:
                return "当前只读到一块屏幕，没找到副屏，窗口先没动。"
            payload = {
                key: value for key, value in action_payload.items() if key != "displayRole"
            }
            payload["displayIndex"] = index
            return await _execute_direct_desktop_action(
                payload,
                success_reply,
                user_id=user_id,
                activity=activity,
            )
        return desktop_failure_reply({})


async def _run_preset_desktop_goal(
    preset: tuple[dict[str, Any], str],
    *,
    user_id: str,
    activity: Any,
) -> str:
    """执行一条确定性预设桌面动作(payload + 播报),复用既有 desktop_act 与接管重试。"""
    from .agent_security_prefs import security_principal_scope

    action_payload, success_reply = preset
    if action_payload.get("displayRole") == "secondary":
        return await _run_window_secondary_display_goal(
            preset,
            user_id=user_id,
            activity=activity,
        )
    with security_principal_scope(user_id):
        return await _execute_direct_desktop_action(
            action_payload,
            success_reply,
            user_id=user_id,
            activity=activity,
        )


async def _run_compound_desktop_goal(
    steps: list[dict[str, Any]],
    *,
    user_id: str,
    activity: Any,
) -> str:
    """执行确定性复合口令收成的既有 steps 小计划,逐步安全门与接管恢复都不变。"""
    from .agent_security_prefs import security_principal_scope

    with security_principal_scope(user_id):
        return await _execute_direct_desktop_action(
            {"steps": steps},
            lambda result: speak_desktop_result(result),
            user_id=user_id,
            activity=activity,
        )


def _clipboard_text_from_desktop_result(result: dict[str, Any]) -> str | None:
    """从 desktop_act 回执里递归取出 clipboard 文本字段,兼容端侧多层包装。"""
    queue: list[Any] = [result]
    seen: set[int] = set()
    depth = 0
    while queue and depth < 8:
        next_queue: list[Any] = []
        for holder in queue:
            if not isinstance(holder, dict) or id(holder) in seen:
                continue
            seen.add(id(holder))
            value = holder.get("clipboard")
            if isinstance(value, str):
                return value
            for key in ("result", "data"):
                child = holder.get(key)
                if isinstance(child, dict):
                    next_queue.append(child)
        queue = next_queue
        depth += 1
    return None


def _clipboard_failure_text(result: dict[str, Any]) -> str:
    """拼出剪贴板失败回执里的可读错误文本,用于识别剪贴板为空这一类非故障情况。"""
    pieces: list[str] = []
    queue: list[Any] = [result]
    seen: set[int] = set()
    while queue:
        holder = queue.pop(0)
        if not isinstance(holder, dict) or id(holder) in seen:
            continue
        seen.add(id(holder))
        for key in ("error", "message", "detail", "errorCode"):
            value = holder.get(key)
            if isinstance(value, str) and value.strip():
                pieces.append(value.strip())
        for key in ("result", "data"):
            child = holder.get(key)
            if isinstance(child, dict):
                queue.append(child)
    return " ".join(pieces).lower()


def _clipboard_read_speech(result: dict[str, Any]) -> str:
    """把剪贴板文本折成安全播报;疑似敏感凭据只提示不朗读,过长内容截断。"""
    text = _clipboard_text_from_desktop_result(result)
    if text is None:
        return "剪贴板里现在没有文字。"
    clean = re.sub(r"\s+", " ", text).strip()
    if not clean:
        return "剪贴板里现在没有文字。"
    if _CLIPBOARD_SENSITIVE_HINT_RE.search(clean) or _CLIPBOARD_SECRET_VALUE_RE.search(clean):
        return "剪贴板里有一段可能含敏感信息的文字，我先不念出来。"
    if len(clean) > 180:
        clean = clean[:179].rstrip() + "…"
    return f"剪贴板里是：{clean}"


def _clipboard_empty_failure_reply(result: dict[str, Any]) -> str:
    raw = _clipboard_failure_text(result)
    if any(
        token in raw
        for token in (
            "not available",
            "contentnotavailable",
            "clipboard is empty",
            "clipboard empty",
            "no clipboard",
            "no text",
            "剪贴板为空",
            "剪贴板没有",
            "剪贴板里没有",
        )
    ):
        return "剪贴板里现在没有文字。"
    return ""


async def _run_clipboard_read_goal(*, user_id: str, activity: Any) -> str:
    """读取剪贴板文本,复用既有 clipboard_get 与接管恢复重试。"""
    from .agent_security_prefs import security_principal_scope

    with security_principal_scope(user_id):
        return await _execute_direct_desktop_action(
            {"action": "clipboard_get"},
            _clipboard_read_speech,
            user_id=user_id,
            activity=activity,
            failure_formatter=_clipboard_empty_failure_reply,
        )


async def _run_mouse_wheel_goal(
    wheel: tuple[int, int, str, int],
    *,
    user_id: str,
    activity: Any,
) -> str:
    """执行一次纯滚轮口令,直接复用既有 mouse_scroll 动作。"""
    from .agent_security_prefs import security_principal_scope

    dx, dy, _direction, _notches = wheel
    success_reply = _mouse_wheel_reply(wheel)
    with security_principal_scope(user_id):
        return await _execute_direct_desktop_action(
            {"action": "mouse_scroll", "deltaX": dx, "deltaY": dy},
            success_reply,
            user_id=user_id,
            activity=activity,
        )


async def _run_mouse_relative_drag_goal(
    relative_drag: tuple[int, int, str, bool, str],
    *,
    user_id: str,
    activity: Any,
) -> str:
    """执行一次相对拖拽口令,直接复用既有 mouse_drag 的 relative 模式。"""
    from .agent_security_prefs import security_principal_scope

    dx, dy, direction, explicit, button = relative_drag
    magnitude = max(abs(dx), abs(dy))
    button_prefix = (
        "按住右键" if button == "right" else "按住中键" if button == "middle" else ""
    )
    if explicit:
        action_phrase = f"把鼠标往{direction}拖了{magnitude}像素。"
    else:
        action_phrase = f"把鼠标往{direction}拖了一点。"
    success_reply = f"好了，{button_prefix}{action_phrase}"
    with security_principal_scope(user_id):
        return await _execute_direct_desktop_action(
            {
                "action": "mouse_drag",
                "relative": True,
                "dx": dx,
                "dy": dy,
                "button": button,
            },
            success_reply,
            user_id=user_id,
            activity=activity,
        )


async def _run_mouse_anchor_drag_goal(
    goal: str,
    drag: tuple[str, str, str],
    *,
    user_id: str,
    activity: Any,
) -> str:
    """执行一次屏幕锚点拖拽:读布局算起终点坐标,复用既有 mouse_drag 绝对模式。"""
    from . import mcp_server
    from .agent_security_prefs import security_principal_scope

    from_anchor, to_anchor, button = drag
    label_from = _MOUSE_POSITION_LABELS.get(from_anchor, "屏幕中间")
    label_to = _MOUSE_POSITION_LABELS.get(to_anchor, "屏幕中间")
    button_prefix = (
        "按住右键" if button == "right" else "按住中键" if button == "middle" else ""
    )
    success_reply = f"好了，{button_prefix}把鼠标从{label_from}拖到{label_to}了。"
    with security_principal_scope(user_id):
        for attempt in range(2):
            if activity is not None and activity.stop_requested:
                return "好，停手了。"
            try:
                shot = await mcp_server._tool_desktop_observe(
                    {"includeWindow": False, "timeout": 8000}
                )
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # noqa: BLE001 - 读布局失败要落成人话,不能炸掉语音回合
                logger.warning("[voice-desktop] 读取屏幕布局失败: %s", exc)
                return _FAILURE_REPLIES.get("TIMEOUT", "读取屏幕尺寸超时了，鼠标先没拖动。")
            if not isinstance(shot, dict) or not shot.get("ok"):
                if (
                    attempt == 0
                    and isinstance(shot, dict)
                    and str(shot.get("errorCode") or "").strip() == "USER_TAKEOVER"
                ):
                    should_retry, failure = await _resume_desktop_session_for_new_goal(user_id)
                    if should_retry:
                        continue
                    if failure:
                        return failure
                return desktop_failure_reply(shot if isinstance(shot, dict) else {})
            data = _session_payload(shot)
            rect = _pick_mouse_target_display(goal, data)
            if rect is None:
                return "没读到你屏幕的尺寸，鼠标先没拖动。"
            x1, y1 = _mouse_position_point(from_anchor, rect)
            x2, y2 = _mouse_position_point(to_anchor, rect)
            if x1 == x2 and y1 == y2:
                return "拖拽的起点和终点重合了，鼠标先没动。"
            action_payload = {
                "action": "mouse_drag",
                "x": x1,
                "y": y1,
                "toX": x2,
                "toY": y2,
                "button": button,
            }
            return await _execute_direct_desktop_action(
                action_payload,
                success_reply,
                user_id=user_id,
                activity=activity,
            )
        return desktop_failure_reply({})


async def _run_mouse_anchor_relative_drag_goal(
    goal: str,
    drag: tuple[str, int, int, str, bool, str],
    *,
    user_id: str,
    activity: Any,
) -> str:
    """执行一次“从屏幕某锚点往某方向拖N像素”拖拽:读布局算起终点坐标,复用既有 mouse_drag。"""
    from . import mcp_server
    from .agent_security_prefs import security_principal_scope

    anchor, dx, dy, direction, explicit, button = drag
    label = _MOUSE_POSITION_LABELS.get(anchor, "屏幕中间")
    magnitude = max(abs(dx), abs(dy))
    button_prefix = (
        "按住右键" if button == "right" else "按住中键" if button == "middle" else ""
    )
    if explicit:
        action_phrase = f"把鼠标从{label}往{direction}拖了{magnitude}像素。"
    else:
        action_phrase = f"把鼠标从{label}往{direction}拖了一点。"
    success_reply = f"好了，{button_prefix}{action_phrase}"
    with security_principal_scope(user_id):
        for attempt in range(2):
            if activity is not None and activity.stop_requested:
                return "好，停手了。"
            try:
                shot = await mcp_server._tool_desktop_observe(
                    {"includeWindow": False, "timeout": 8000}
                )
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # noqa: BLE001 - 读布局失败要落成人话,不能炸掉语音回合
                logger.warning("[voice-desktop] 读取屏幕布局失败: %s", exc)
                return _FAILURE_REPLIES.get("TIMEOUT", "读取屏幕尺寸超时了，鼠标先没拖动。")
            if not isinstance(shot, dict) or not shot.get("ok"):
                if (
                    attempt == 0
                    and isinstance(shot, dict)
                    and str(shot.get("errorCode") or "").strip() == "USER_TAKEOVER"
                ):
                    should_retry, failure = await _resume_desktop_session_for_new_goal(user_id)
                    if should_retry:
                        continue
                    if failure:
                        return failure
                return desktop_failure_reply(shot if isinstance(shot, dict) else {})
            data = _session_payload(shot)
            rect = _pick_mouse_target_display(goal, data)
            if rect is None:
                return "没读到你屏幕的尺寸，鼠标先没拖动。"
            x1, y1 = _mouse_position_point(anchor, rect)
            left, top, width, height = rect
            x2 = round(min(max(x1 + dx, math.ceil(left)), math.floor(left + width - 1)))
            y2 = round(min(max(y1 + dy, math.ceil(top)), math.floor(top + height - 1)))
            if x1 == x2 and y1 == y2:
                return "已经到屏幕边缘了，鼠标没法再往这个方向拖。"
            action_payload = {
                "action": "mouse_drag",
                "x": x1,
                "y": y1,
                "toX": x2,
                "toY": y2,
                "button": button,
            }
            return await _execute_direct_desktop_action(
                action_payload,
                success_reply,
                user_id=user_id,
                activity=activity,
            )
        return desktop_failure_reply({})


async def _run_mouse_move_goal(
    goal: str,
    *,
    anchor: str | None,
    relative: tuple[int, int, str, bool] | None,
    click: tuple[str, int] | None = None,
    user_id: str,
    activity: Any,
) -> str:
    """执行一次鼠标移动口令:相对屏幕方位读布局算绝对坐标,相对位移直接复用 mouse_move。

    相对屏幕方位后紧跟纯点击时直接复用 mouse_click(它自带移到目标坐标再点击)一次完成。
    两种口令都不依赖截图 OCR 或快判模型;接管/急停后收到这类新口令,沿用既有
    session_resume 本机确认并只重试一次。相对方位口令恢复前连只读布局观察也会被
    端侧以 USER_TAKEOVER 拦下,所以观察段和动作段都要接恢复入口。
    """
    from . import mcp_server
    from .agent_security_prefs import security_principal_scope

    if anchor is not None:
        label = _MOUSE_POSITION_LABELS.get(anchor, "屏幕中间")
        if click is not None:
            button, count = click
            click_phrase = _mouse_click_speech(button, count)
            success_reply = f"好了，把鼠标移到{label}并{click_phrase}。"
        else:
            success_reply = f"好了，把鼠标移到{label}了。"
    elif relative is not None:
        success_reply = _relative_mouse_reply(relative)
    else:
        return desktop_failure_reply({})
    with security_principal_scope(user_id):
        for attempt in range(2):
            if activity is not None and activity.stop_requested:
                return "好，停手了。"
            if anchor is not None:
                try:
                    shot = await mcp_server._tool_desktop_observe(
                        {"includeWindow": False, "timeout": 8000}
                    )
                except asyncio.CancelledError:
                    raise
                except Exception as exc:  # noqa: BLE001 - 读布局失败要落成人话,不能炸掉语音回合
                    logger.warning("[voice-desktop] 读取屏幕布局失败: %s", exc)
                    return _FAILURE_REPLIES.get("TIMEOUT", "读取屏幕尺寸超时了，鼠标先没动。")
                if not isinstance(shot, dict) or not shot.get("ok"):
                    if (
                        attempt == 0
                        and isinstance(shot, dict)
                        and str(shot.get("errorCode") or "").strip() == "USER_TAKEOVER"
                    ):
                        should_retry, failure = await _resume_desktop_session_for_new_goal(user_id)
                        if should_retry:
                            continue
                        if failure:
                            return failure
                    return desktop_failure_reply(shot if isinstance(shot, dict) else {})
                data = _session_payload(shot)
                rect = _pick_mouse_target_display(goal, data)
                if rect is None:
                    return "没读到你屏幕的尺寸，鼠标先没动。"
                x, y = _mouse_position_point(anchor, rect)
                if click is not None:
                    button, count = click
                    action_payload = {
                        "action": "mouse_click",
                        "x": x,
                        "y": y,
                        "button": button,
                        "count": count,
                    }
                else:
                    action_payload = {"action": "mouse_move", "x": x, "y": y, "absolute": True}
            else:
                if relative is None:
                    return desktop_failure_reply({})
                dx, dy, _direction, _explicit = relative
                action_payload = {"action": "mouse_move", "x": dx, "y": dy, "absolute": False}
            return await _execute_direct_desktop_action(
                action_payload,
                success_reply,
                user_id=user_id,
                activity=activity,
            )
        return desktop_failure_reply({})


async def run_desktop_goal(
    goal: str,
    *,
    user_id: str,
    observation: str = "",
    incremental: bool = False,
    step_observer: Callable[[], Awaitable[str]] | None = None,
) -> str | None:
    """把语音指令交给既有 desktop_act(goal) 快判并执行。

    返回 None 表示快判认为这不是桌面操作,调用方回落普通语音聊天;
    返回字符串则是可直接播报的口语结果或人话失败原因。
    显式看屏中由调用方开启 incremental 并传入 step_observer:每步成功后重读最新观察再规划下一步。
    """
    from . import mcp_server
    from .agent_security_prefs import security_principal_scope

    clarification = _desktop_clarification_goal(goal)
    if clarification is not None:
        return clarification
    payload: dict[str, Any] = {"goal": goal}
    mouse_relative = _mouse_relative_move(goal)
    mouse_anchor = None if mouse_relative is not None else _mouse_position_anchor(goal)
    mouse_click = _mouse_position_click_after_anchor(goal, mouse_anchor) if mouse_anchor else None
    mouse_wheel = _mouse_wheel_goal(goal) if not (mouse_relative or mouse_anchor) else None
    mouse_anchor_drag = (
        _mouse_anchor_drag(goal)
        if not (mouse_relative or mouse_anchor or mouse_wheel)
        else None
    )
    mouse_anchor_relative_drag = (
        _mouse_anchor_relative_drag(goal)
        if not (mouse_relative or mouse_anchor or mouse_wheel or mouse_anchor_drag)
        else None
    )
    mouse_relative_drag = (
        _mouse_relative_drag(goal)
        if not (
            mouse_relative
            or mouse_anchor
            or mouse_wheel
            or mouse_anchor_drag
            or mouse_anchor_relative_drag
        )
        else None
    )
    clipboard_action = (
        _clipboard_goal(goal)
        if not (mouse_relative or mouse_anchor or mouse_wheel or mouse_anchor_drag or mouse_anchor_relative_drag or mouse_relative_drag)
        else None
    )
    media_key = (
        _media_key_goal(goal)
        if not (
            mouse_relative
            or mouse_anchor
            or mouse_wheel
            or mouse_anchor_drag
            or mouse_relative_drag
            or mouse_anchor_relative_drag
            or clipboard_action
        )
        else None
    )
    annotation_clear = (
        _annotation_clear_goal(goal)
        if not (
            mouse_relative
            or mouse_anchor
            or mouse_wheel
            or mouse_anchor_drag
            or mouse_relative_drag
            or mouse_anchor_relative_drag
            or clipboard_action
            or media_key
        )
        else None
    )
    keyboard_shortcut = (
        _keyboard_shortcut_goal(goal)
        if not (
            mouse_relative
            or mouse_anchor
            or mouse_wheel
            or mouse_anchor_drag
            or mouse_relative_drag
            or mouse_anchor_relative_drag
            or clipboard_action
            or media_key
            or annotation_clear
        )
        else None
    )
    window_action = (
        _window_move_goal(goal)
        if not (
            mouse_relative
            or mouse_anchor
            or mouse_wheel
            or mouse_anchor_drag
            or mouse_relative_drag
            or mouse_anchor_relative_drag
            or keyboard_shortcut
            or clipboard_action
            or media_key
            or annotation_clear
        )
        else None
    )
    app_focus = (
        _app_focus_goal(goal)
        if not (
            mouse_relative
            or mouse_anchor
            or mouse_wheel
            or mouse_anchor_drag
            or mouse_relative_drag
            or mouse_anchor_relative_drag
            or keyboard_shortcut
            or window_action
            or clipboard_action
            or media_key
            or annotation_clear
        )
        else None
    )
    typing_action = (
        _typing_goal(goal)
        if not (
            mouse_relative
            or mouse_anchor
            or mouse_wheel
            or mouse_anchor_drag
            or mouse_relative_drag
            or mouse_anchor_relative_drag
            or keyboard_shortcut
            or window_action
            or app_focus
            or clipboard_action
            or media_key
            or annotation_clear
        )
        else None
    )
    compound_steps = (
        _compound_desktop_steps(goal)
        if not (
            mouse_relative
            or mouse_anchor
            or mouse_wheel
            or mouse_anchor_drag
            or mouse_relative_drag
            or mouse_anchor_relative_drag
            or keyboard_shortcut
            or window_action
            or app_focus
            or typing_action
            or clipboard_action
            or media_key
            or annotation_clear
        )
        else None
    )
    if (
        not mouse_relative
        and not mouse_anchor
        and not mouse_wheel
        and not mouse_anchor_drag
        and not mouse_relative_drag
        and not mouse_anchor_relative_drag
        and not keyboard_shortcut
        and not window_action
        and not app_focus
        and not typing_action
        and not compound_steps
        and not clipboard_action
        and not media_key
        and not annotation_clear
        and not observation
        and not incremental
        and looks_like_desktop_command(goal)
    ):
        online, probed_observation = await _probe_desktop_connection(user_id)
        if online is False:
            return _FAILURE_REPLIES["TARGET_NOT_CONNECTED"]
        if online and probed_observation:
            observation = probed_observation
    control_action = (
        _control_action_goal(goal, observation)
        if observation
        and not (
            mouse_relative
            or mouse_anchor
            or mouse_wheel
            or mouse_anchor_drag
            or mouse_relative_drag
            or mouse_anchor_relative_drag
            or keyboard_shortcut
            or window_action
            or app_focus
            or typing_action
            or compound_steps
            or clipboard_action
            or media_key
            or annotation_clear
        )
        else None
    )
    ocr_control_action = None
    if (
        not control_action
        and not (
            mouse_relative
            or mouse_anchor
            or mouse_wheel
            or mouse_anchor_drag
            or mouse_relative_drag
            or mouse_anchor_relative_drag
            or keyboard_shortcut
            or window_action
            or app_focus
            or typing_action
            or compound_steps
            or clipboard_action
            or media_key
            or annotation_clear
        )
    ):
        control_request = _control_action_request(goal)
        if control_request and (
            not observation
            or _uia_observation_needs_ocr(observation)
            or control_request.get("kind") in ("click_label", "hover_label", "drag_label")
        ):
            try:
                ocr_control_action = await _ocr_control_action_goal(
                    control_request, user_id=user_id
                )
            except asyncio.CancelledError:
                # 截屏/OCR 阶段被用户打断时还没有动手，按既有可接管协议收尾。
                raise DesktopGoalInterrupted(stop_needed=False) from None
    if observation:
        payload["observation"] = observation
    if incremental:
        payload["incremental"] = True
        if step_observer is not None:
            payload["_step_observer"] = step_observer
    activity = mcp_server._DesktopGoalActivity()
    token = mcp_server._DESKTOP_GOAL_ACTIVITY.set(activity)
    try:
        try:
            if mouse_anchor or mouse_relative:
                work = asyncio.create_task(
                    _run_mouse_move_goal(
                        goal,
                        anchor=mouse_anchor,
                        relative=mouse_relative,
                        click=mouse_click,
                        user_id=user_id,
                        activity=activity,
                    )
                )
                try:
                    return await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
            if mouse_wheel:
                work = asyncio.create_task(
                    _run_mouse_wheel_goal(
                        mouse_wheel,
                        user_id=user_id,
                        activity=activity,
                    )
                )
                try:
                    return await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
            if mouse_anchor_drag:
                work = asyncio.create_task(
                    _run_mouse_anchor_drag_goal(
                        goal,
                        mouse_anchor_drag,
                        user_id=user_id,
                        activity=activity,
                    )
                )
                try:
                    return await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
            if mouse_anchor_relative_drag:
                work = asyncio.create_task(
                    _run_mouse_anchor_relative_drag_goal(
                        goal,
                        mouse_anchor_relative_drag,
                        user_id=user_id,
                        activity=activity,
                    )
                )
                try:
                    return await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
            if mouse_relative_drag:
                work = asyncio.create_task(
                    _run_mouse_relative_drag_goal(
                        mouse_relative_drag,
                        user_id=user_id,
                        activity=activity,
                    )
                )
                try:
                    return await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
            if media_key:
                work = asyncio.create_task(
                    _run_preset_desktop_goal(
                        media_key,
                        user_id=user_id,
                        activity=activity,
                    )
                )
                try:
                    return await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
            if annotation_clear:
                work = asyncio.create_task(
                    _run_preset_desktop_goal(
                        annotation_clear,
                        user_id=user_id,
                        activity=activity,
                    )
                )
                try:
                    return await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
            if clipboard_action:
                clipboard_payload, clipboard_reply = clipboard_action
                if clipboard_payload.get("action") == "clipboard_get" and clipboard_reply is None:
                    work = asyncio.create_task(
                        _run_clipboard_read_goal(
                            user_id=user_id,
                            activity=activity,
                        )
                    )
                else:
                    work = asyncio.create_task(
                        _run_preset_desktop_goal(
                            clipboard_action,
                            user_id=user_id,
                            activity=activity,
                        )
                    )
                try:
                    return await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
            if keyboard_shortcut:
                work = asyncio.create_task(
                    _run_preset_desktop_goal(
                        keyboard_shortcut,
                        user_id=user_id,
                        activity=activity,
                    )
                )
                try:
                    return await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
            if window_action:
                work = asyncio.create_task(
                    _run_preset_desktop_goal(
                        window_action,
                        user_id=user_id,
                        activity=activity,
                    )
                )
                try:
                    return await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
            if app_focus:
                work = asyncio.create_task(
                    _run_preset_desktop_goal(
                        app_focus,
                        user_id=user_id,
                        activity=activity,
                    )
                )
                try:
                    return await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
            if typing_action:
                work = asyncio.create_task(
                    _run_preset_desktop_goal(
                        typing_action,
                        user_id=user_id,
                        activity=activity,
                    )
                )
                try:
                    return await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
            if compound_steps:
                work = asyncio.create_task(
                    _run_compound_desktop_goal(
                        compound_steps,
                        user_id=user_id,
                        activity=activity,
                    )
                )
                try:
                    return await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
            if control_action:
                work = asyncio.create_task(
                    _run_preset_desktop_goal(
                        control_action,
                        user_id=user_id,
                        activity=activity,
                    )
                )
                try:
                    return await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
            if ocr_control_action:
                work = asyncio.create_task(
                    _run_preset_desktop_goal(
                        ocr_control_action,
                        user_id=user_id,
                        activity=activity,
                    )
                )
                try:
                    return await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
            with security_principal_scope(user_id):
                work = asyncio.create_task(mcp_server._tool_desktop_act(payload))
                try:
                    result = await asyncio.shield(work)
                except asyncio.CancelledError:
                    stop_needed = await _drain_in_flight_desktop_goal(work, activity)
                    raise DesktopGoalInterrupted(stop_needed=stop_needed) from None
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - 规划异常必须如实播报,不能假装做过
            logger.warning("[voice-desktop] 桌面快判调用异常: %s", exc)
            return _FAILURE_REPLIES["PLAN_FAILED"]
        if not isinstance(result, dict):
            return _FAILURE_REPLIES["PLAN_FAILED"]
        if result.get("ok"):
            return speak_desktop_result(result, goal=goal)
        code = str(result.get("errorCode") or "").strip()
        if code == "USER_TAKEOVER" and not _has_executed_desktop_steps(result):
            try:
                resumed = await _retry_desktop_goal_after_resume(payload, user_id, activity)
            except DesktopGoalInterrupted:
                raise
            except asyncio.CancelledError:
                raise DesktopGoalInterrupted(
                    stop_needed=bool(activity.cancelled_in_flight)
                ) from None
            if resumed is not None:
                return resumed
        if code == "NOT_DESKTOP_GOAL":
            return None
        return desktop_failure_reply(result)
    finally:
        mcp_server._DESKTOP_GOAL_ACTIVITY.reset(token)


def _session_payload(result: dict[str, Any]) -> dict[str, Any]:
    """拆出桌面会话工具回执里的状态/结果对象,兼容端侧包一层 data 的形状。"""
    inner = result.get("result")
    if isinstance(inner, dict):
        data = inner.get("data")
        if isinstance(data, dict):
            return data
        return inner
    data = result.get("data")
    return data if isinstance(data, dict) else {}


async def _call_desktop_session(action: str, user_id: str) -> dict[str, Any]:
    """调用既有 session_status/stop/resume 工具处理器,不新建工具或动作通道。"""
    from . import mcp_server
    from .agent_security_prefs import security_principal_scope

    handlers = getattr(mcp_server, "_TOOL_HANDLERS", None)
    handler = handlers.get(action) if isinstance(handlers, dict) else None
    if not callable(handler):
        return {"tool": action, "ok": False, "errorCode": "TARGET_NOT_CONNECTED"}
    try:
        with security_principal_scope(user_id):
            result = await handler({})
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # noqa: BLE001 - 会话控制失败要落成人话,不能让语音回合炸掉
        logger.warning("[voice-desktop] 桌面会话控制调用异常(%s): %s", action, exc)
        return {"tool": action, "ok": False, "errorCode": "TIMEOUT"}
    if isinstance(result, dict):
        return result
    return {"tool": action, "ok": False, "errorCode": "TIMEOUT"}


async def run_desktop_control(
    command: str, *, user_id: str, watcher: ScreenWatcher | None = None
) -> str | None:
    """语音短口令“停/继续”走既有 session_stop/session_resume,不抢普通闲聊。"""
    if command not in ("stop", "resume"):
        return None
    watching_stopped = False
    if command == "stop" and watcher is not None and watcher.enabled:
        await watcher.stop()
        watching_stopped = True
    try:
        status_result = await asyncio.wait_for(
            _call_desktop_session("session_status", user_id),
            timeout=_CONTROL_STATUS_TIMEOUT_S,
        )
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # noqa: BLE001 - 状态都读不到就别打断普通聊天
        logger.info("[voice-desktop] 读取桌面会话状态失败: %s", exc)
        return "看屏已经停了。" if watching_stopped else None
    if not isinstance(status_result, dict):
        return "看屏已经停了。" if watching_stopped else None
    if not status_result.get("ok"):
        if status_result.get("errorCode"):
            reply = desktop_failure_reply(status_result)
            return f"{reply}看屏也停了。" if watching_stopped else reply
        return "看屏已经停了。" if watching_stopped else None
    status = _session_payload(status_result)
    stopped = bool(status.get("stopped"))
    user_taken = bool(status.get("userTaken"))
    active = bool(status.get("active") or status.get("inFlight") or status.get("awaiting"))
    if command == "stop":
        if stopped or user_taken:
            return "已经停手了，看屏也停了。" if watching_stopped else "已经停手了。"
        if not active:
            return (
                "现在没有在操作电脑，不用停；看屏也停了。"
                if watching_stopped
                else "现在没有在操作电脑，不用停。"
            )
        try:
            result = await asyncio.wait_for(
                _call_desktop_session("session_stop", user_id),
                timeout=_CONTROL_STOP_TIMEOUT_S,
            )
        except asyncio.CancelledError:
            raise
        except TimeoutError:
            reply = _FAILURE_REPLIES["TIMEOUT"]
            return f"{reply}看屏也停了。" if watching_stopped else reply
        except Exception:  # noqa: BLE001
            reply = _FAILURE_REPLIES["TIMEOUT"]
            return f"{reply}看屏也停了。" if watching_stopped else reply
        if isinstance(result, dict) and result.get("ok"):
            return (
                "好了，已经停手了，也不看屏了；弄完说“继续”。"
                if watching_stopped
                else "好了，已经停手了；弄完说“继续”。"
            )
        reply = desktop_failure_reply(result if isinstance(result, dict) else {})
        return f"{reply}看屏也停了。" if watching_stopped else reply
    if not (stopped or user_taken):
        return None
    try:
        result = await asyncio.wait_for(
            _call_desktop_session("session_resume", user_id),
            timeout=_CONTROL_RESUME_TIMEOUT_S,
        )
    except asyncio.CancelledError:
        raise
    except TimeoutError:
        return _FAILURE_REPLIES["CONFIRM_TIMEOUT"]
    except Exception:  # noqa: BLE001
        return _FAILURE_REPLIES["TIMEOUT"]
    if isinstance(result, dict) and result.get("ok"):
        return "好了，继续操作电脑。"
    return desktop_failure_reply(result if isinstance(result, dict) else {})


async def stop_desktop_session_after_interrupt(user_id: str) -> bool:
    """语音回合在桌面目标执行中被新话/打字打断时,补一次既有急停,避免残留动作继续跑。"""
    try:
        result = await asyncio.wait_for(
            asyncio.shield(_call_desktop_session("session_stop", user_id)),
            timeout=_CANCEL_STOP_TIMEOUT_S,
        )
    except asyncio.CancelledError:
        return False
    except Exception as exc:  # noqa: BLE001 - 清理失败不能盖住原来的取消信号
        logger.info("[voice-desktop] 中断后补发急停失败(不阻塞新回合): %s", exc)
        return False
    ok = isinstance(result, dict) and bool(result.get("ok"))
    if ok:
        logger.info("[voice-desktop] 语音回合中断,已急停桌面操控")
    return ok
