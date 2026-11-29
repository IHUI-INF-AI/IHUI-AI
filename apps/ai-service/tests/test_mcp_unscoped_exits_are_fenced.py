# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""外部 MCP「不判属主」出口的围栏(G-371 的常驻尺子,2026-09-29 立,同日格①落地后收紧)。

判的是六件事,每条都配成对的正例 + 反例:

1. **旁路出口零调用、且定义也不许在** —— `app/` 面上 `list_available_tools_unscoped(` 与
   `call_external_tool_unscoped(` 的**调用点**数量必须恰为 0,且这两个 `def` 本身不得再出现。
   格①(机主拍"隔离")把会话工具池改成按承载层主体收窄以后,这两条"内部路径"没有存在理由,
   所以判据从"白名单 2 处"收紧成"定义都不许有"。判的是调用点而不是整文件搜串:定义行与
   docstring / 注释里大量出现这两个名字(解释处、解阻前置处),按出现次数会要么恒红要么恒绿。
2. **装配链必须把主体传下去** —— `agents.py` / `engine.py` 里每一次 `_build_supertool_pool(` 与
   `_build_loop_v2_tools(` 调用,其括号内(含跨行)必须出现主体实参。漏传不报错、不红类型,
   表现是"用户自己注册的外部 server 从他的会话里静默消失"。
3. **绑定点必须真在** —— 上面那三种主体实参里的 `current_mcp_principal()` 读的是一个 ContextVar,
   而 ContextVar 最容易犯的错不是传错,而是**压根没人绑**。所以 `engine.py` 的每一个
   `ENGINE.handle_message(` 入口都要包在 `_mcp_principal_scope(...)` 里,且那个助手必须
   bind+reset 成对、取的是 `params` 里的 `userId`(已被令牌主体覆盖过客户端自述值的那一个)。
4. **HTTP 端点面必须走收窄出口** —— `app/routers/mcp.py` 里对外部 server 的工具/详情做读写
   的那三支(`GET /mcp/external/tools`、`POST /mcp/external/tools/call`、
   `GET /mcp/external/servers/{name}/capabilities`)必须调**带主体**的出口,且主体实参要在
   那次调用的括号内;那一支文件里出现 `_unscoped` 调用即判红。防的是"新加一支端点顺手复制旧写法"。
5. **反向对照(最重要)** —— 判据必须能咬住它要防的那个坏形态:同一行写成真代码必须报,
   只写进注释/docstring 必须不报。两个方向都由构造面证明,见 `_ROUTER_*` / `*_SNIPPET` 夹具。
6. **存量维(G-41,2026-10-22 补)** —— 判据 1 只扫 `app/**`,它防的是"新代码不得选用已删
   出口";而"旧代码还在选用已删出口"这一维在 2026-09-29 的本会话自伤实测里无人看守:
   删一支出口时,`app/**` 之外的选用点(测试面等)没有任何尺子判红,是运行期才炸出来的。
   所以判据 6 吃**整张已删出口清单**(`UNSCOPED_EXITS`)在**全仓** .py 面上扫选用点
   (含 `tests/**`、`scripts/**`、`bench/**`),新增选用即红。存量若已有命中,按票面口径
   逐条登记进 `STOCK_EXEMPTIONS`(或逐条修),**不得为变绿把这一维关掉**。失明守卫:
   枚举必须真见到全仓 .py 存量(下限),且本围栏文件自己必须在候选面里 —— 它的原文里
   明明有出口名(正则与夹具),看不见它 = 枚举漏了 `tests/` 面 = 正是自伤那一型。

判据 1 与判据 2 吃两个等长的遮噪面(见 `mask_non_code` / `mask_prose` 上方说明):调用点判据
要把字符串全抹掉(写在串里/注释里的字样不是"选用这一支"),而路由路径 `"/mcp/external/tools"`
本身住在字符串里 —— 用同一个面就会把"路径看不见"误报成"这条路由不存在"。

取材面 = **工作树磁盘**,因为本文件是回归锁不是守门:它判的是"这条禁令今天还在不在",
而守门要按被审面(HEAD blob / 索引 blob)取内容并配棘轮基线,那是另一张票的口径。
它也因此**刻意不接进** `scripts/guardian-runner.mjs` 或任何注册表。
为什么它不是一台恒红门:格①落地那一轮先现读 `grep -rn "_unscoped" app/ --include=*.py` 量到
**0 处**(两个定义与它们的调用点在同一笔里一起消失),装配链的调用点逐条带主体、四个引擎入口
逐个包在作用域里 —— 所以在干净工作树上恒绿;而任何人重新引入旁路、新加一处不传主体的装配
调用、或把某个引擎入口的作用域拆掉,它当场红。那正是它存在的理由:散文约束没有尺子,下一次
有人在 HTTP 端点或装配链里图省事复制旧写法时,账面什么都不会红。

判据 1–5 只扫 `app/**`;判据 6 扫全仓 .py(含 `tests/**`)。两边吃的都是遮噪后的代码面,
所以本文件里出现的这两个名字(正则与夹具文本,全在字符串/注释里)结构上不会自己触发
任何判据,无需行内豁免。已知覆盖面边界:只判 `.py`;把函数名与其左括号拆到两行的写法
不在射程(本仓实测 0 处);判据 6 的枚举剪掉点开头目录与运行期产物树(`.venv`、
`node_modules`、`__pycache__` 等)—— 归档/检出副本里的同名代码是死代码,不是"旧代码
还在选用"。
"""

from __future__ import annotations

import os
import re
from collections import Counter
from pathlib import Path
from typing import Final, NamedTuple

SERVICE_ROOT: Final = Path(__file__).resolve().parent.parent
REPO_ROOT: Final = SERVICE_ROOT.parent.parent
APP_DIR: Final = SERVICE_ROOT / "app"
MCP_ROUTER_PATH: Final = APP_DIR / "routers" / "mcp.py"
MCP_CLIENT_PATH: Final = APP_DIR / "services" / "mcp_client.py"
# 引擎传输层:`tool_lister` 那一个无参回调的主体就是从这一格的作用域里取的,
# 所以它既是"装配链"的一部分(判据 1c),也是**绑定点**(判据 1d)。
ENGINE_PATH: Final = APP_DIR / "routers" / "engine.py"
# 语音承载(第五个引擎入口):它自己合成 JSON-RPC 报文发给同一个 ENGINE,历史上那些
# params 里连 userId 都没有 ⇒ 属主对账拿到 None 就按"维持改动前行为"放过。判据 1d 的
# 闭合枚举专门为了盯住"再加一个承载却没人对账"这一型。
ENGINE_VOICE_PATH: Final = APP_DIR / "routers" / "engine_voice.py"
ENGINE_TRANSPORT_PATHS: Final = (ENGINE_PATH, ENGINE_VOICE_PATH)

# 两个"不判属主"的兄弟出口。G-371 格①(2026-09-29,机主拍"隔离")把它们**整个删掉**了:
# 会话工具池改由承载层主体收窄,于是"内部路径"这个借口没有出口可选了。
# 因此本围栏的判据从"调用点白名单 = 2 处"收紧成**零**:出现即是在重新引入旁路。
UNSCOPED_EXITS: Final = ("list_available_tools_unscoped", "call_external_tool_unscoped")
EXPECTED_CALL_SITE_TOTAL: Final = 0
# 每个出口各 0 次(总量对了但某一个被调两次同样破围栏,所以逐出口也判)
EXPECTED_PER_EXIT: Final = 0
# --- 判据 6(存量维,G-41)的口径面 ---
# 枚举时原地剪枝:点开头目录一律不进(归档/临时/检出副本里的是死代码),这些是运行期产物树。
STOCK_SCAN_PRUNE_DIRS: Final = frozenset(
    {"node_modules", "__pycache__", "dist", "build", "venv", "site-packages"}
)
# 失明守卫下限:2026-10-22 实测全仓 .py(剪枝后)= 19824 个;取一条"仓被摘空才碰得到"的低线。
STOCK_SCAN_FILE_FLOOR: Final = 1000
# 存量豁免登记表(票面口径:存量命中要么逐条登记在此、要么逐条修,不得为变绿关掉这一维)。
# 键 = (相对仓根路径, 遮噪代码面上的行文本) —— 按行文本而不是行号,行号在 append 后必挪位。
# 2026-10-22 现读:全仓选用点 = 0 处 ⇒ 空集即零容忍。
STOCK_EXEMPTIONS: Final[frozenset[tuple[str, str]]] = frozenset()
# 装配链必须显式带主体的三个入口(漏传就是"只看得到部署级",那是静默降档)
PRINCIPAL_BEARING_CALLS: Final = ("_build_supertool_pool(", "_build_loop_v2_tools(")
ASSEMBLY_PATHS: Final = (
    APP_DIR / "routers" / "agents.py",
    APP_DIR / "routers" / "engine.py",
    # v2 适配器:它**手里就有** user_id(下一行就喂给 AgentLoopV2),所以没有"拿不到主体"
    # 这个借口。把它列进来是因为这类"另一个调用方忘了跟着改"正是签名收紧时最常见的漏网 ——
    # 少了这一格,围栏只证明两个已知文件写对了,证明不了"所有装配调用点都带主体"。
    APP_DIR / "services" / "agent_loop_v2.py",
)

UNSCOPED_CALL_RE: Final = re.compile(rf"\b(?:{'|'.join(UNSCOPED_EXITS)})\s*\(")
DEF_LINE_RE: Final = re.compile(r"^\s*(?:async\s+)?def\s")

# (HTTP 动词, 路由路径, 必须调的收窄出口, 必须出现在该次调用括号内的主体实参)
# 三支与 tests/test_mcp_external_owner_authz.py 第二层的"详情/工具/调用"逐一对应。
ExternalEndpoint = tuple[str, str, str, str]
EXTERNAL_ENDPOINTS: Final[tuple[ExternalEndpoint, ...]] = (
    ("get", "/mcp/external/tools", r"\blist_available_tools_async\s*\(", r"\buser_id\b"),
    (
        "post",
        "/mcp/external/tools/call",
        r"\bmanager\.call_external_tool\s*\(",
        r"\bcaller_user_id\s*=",
    ),
    (
        "get",
        "/mcp/external/servers/{name}/capabilities",
        r"\bclient_status_visible\s*\(",
        r"\buser_id\b",
    ),
)


class Site(NamedTuple):
    """一处调用点:物理行号 + 该行遮噪后的代码面。"""

    lineno: int
    code: str


# ---------------------------------------------------------------------------
# 遮噪:等长抹成空格,行号与列位不变。两把尺子吃两个面,分工如下
#
#   mask_non_code(代码面)—— 注释 + 全部字符串(含 docstring)都抹掉。调用点判据与
#     函数体判据吃这一面:`"call_external_tool_unscoped()"` 这种写在字符串/注释里的
#     字样不是"选用这一支"。
#   mask_prose(散文面)—— 只抹注释与三引号串,保留单行串。它**只**用来定位路由装饰器:
#     路由路径 `"/mcp/external/tools"` 本身住在字符串里,在代码面上是不可见的,拿代码面
#     找装饰器会得到"找不到该路由"这种假失明。
#
#   两面对齐(等长)是硬要求:装饰器在散文面上定偏移、括号配平在代码面上走(串里的括号
#   已被抹掉,配平才不会被字符串内容打乱)、函数体按行从代码面取。
# ---------------------------------------------------------------------------


def _mask(text: str, *, keep_single_line_strings: bool) -> str:
    """把注释与字符串抹成等长空格;`keep_single_line_strings=True` 时单行串原样保留。"""
    out: list[str] = []
    i, n = 0, len(text)
    state = "code"
    delim = ""
    while i < n:
        ch = text[i]
        if state == "line_comment":
            if ch == "\n":
                state = "code"
                out.append("\n")
            else:
                out.append(" ")
            i += 1
            continue
        if state in ("string", "triple"):
            if text.startswith(delim, i):
                # 单行串在"保留"档下逐字抄走(只当遮噪器认得它,不当它是散文)
                keep = keep_single_line_strings and state == "string"
                seg = text[i : i + len(delim)]
                out.append(seg if keep else " " * len(delim))
                i += len(delim)
                state = "code"
                continue
            if ch == "\\" and i + 1 < n:
                nxt = text[i + 1]
                if state == "triple":
                    out.append(" \n" if nxt == "\n" else "  ")
                else:
                    keep = keep_single_line_strings
                    out.append(text[i : i + 2] if keep else (" \n" if nxt == "\n" else "  "))
                i += 2
                continue
            if ch == "\n":
                if state == "string":
                    # 单行串不允许真的跨行(除了上面处理过的 \\ 续行);遇到裸换行就退出该状态,
                    # 免得一个坏形态把后面整篇都当成字符串抹掉
                    state = "code"
                    out.append("\n")
                    i += 1
                    continue
                out.append("\n")
                i += 1
                continue
            if state == "string" and keep_single_line_strings:
                out.append(ch)
            else:
                out.append(" ")
            i += 1
            continue
        # code
        if ch == "#":
            state = "line_comment"
            out.append(" ")
            i += 1
            continue
        for candidate in ('"""', "'''", '"', "'"):
            if text.startswith(candidate, i):
                if candidate in ('"""', "'''"):
                    state = "triple"
                else:
                    state = "string"
                delim = candidate
                keep = keep_single_line_strings and state == "string"
                out.append(candidate if keep else " " * len(candidate))
                i += len(candidate)
                break
        else:
            out.append(ch)
            i += 1
    return "".join(out)


def mask_non_code(text: str) -> str:
    """代码面:注释 + 全部字符串抹成等长空格(行号/列位不变)。

    转义对(`\\` + 下一个字符)一起吃掉,否则 raw 串里的 `\\"` 会把结束引号误判成被转义;
    唯一例外是被转义的那个字符若是换行,必须把换行放回原位(否则行号漂移)。
    """
    return _mask(text, keep_single_line_strings=False)


def mask_prose(text: str) -> str:
    """散文面:注释与三引号串抹掉,单行串保留(只为让路由路径仍然可读)。"""
    return _mask(text, keep_single_line_strings=True)


# ---------------------------------------------------------------------------
# 判据 1:调用点
# ---------------------------------------------------------------------------


def unscoped_call_sites(masked: str) -> list[Site]:
    """在遮噪后的代码面上找两个 `_unscoped` 出口的**调用点**。

    定义行(`(async) def xxx_unscoped(`)不算 —— 那是出口自己,不是选用它的人。
    """
    sites: list[Site] = []
    for lineno, line in enumerate(masked.splitlines(), start=1):
        if DEF_LINE_RE.match(line):
            continue
        if UNSCOPED_CALL_RE.search(line):
            sites.append(Site(lineno, line.strip()))
    return sites


def app_unscoped_sites() -> dict[str, list[Site]]:
    """扫 `app/**` 全部 .py,返回 {相对路径: 调用点列表}(只留有命中的文件)。"""
    found: dict[str, list[Site]] = {}
    for path in sorted(p for p in APP_DIR.rglob("*.py") if "__pycache__" not in p.parts):
        sites = unscoped_call_sites(mask_non_code(path.read_text(encoding="utf-8-sig")))
        if sites:
            found[path.relative_to(SERVICE_ROOT).as_posix()] = sites
    return found


def _names_of(sites: list[Site]) -> Counter[str]:
    return Counter(
        name
        for _lineno, code in sites
        for name in UNSCOPED_EXITS
        if re.search(rf"\b{name}\s*\(", code)
    )


def describe_sites(found: dict[str, list[Site]]) -> str:
    return "; ".join(
        f"{rel}:{site.lineno} {site.code}" for rel, sites in sorted(found.items()) for site in sites
    ) or "(无)"


# ---------------------------------------------------------------------------
# 判据 2:HTTP 端点面
# ---------------------------------------------------------------------------


def handler_body(prose: str, code: str, verb: str, path: str) -> str | None:
    """按**路由路径**(不是函数名)定位处理函数,返回其代码面函数体。

    键在路径上是为了让"把函数改名"不构成脱检;找不到路由、找不到紧随其后的 def、或签名
    括号配不平,都返回 None 由调用方判"判据失明",绝不静默当成通过。
    装饰器在散文面上定位(路径字符串在那一面才可见),函数体从代码面按行取(两面对齐)。
    """
    deco = re.search(
        r"@router\." + re.escape(verb) + r"\(\s*['\"]" + re.escape(path) + r"['\"]",
        prose,
    )
    if deco is None:
        return None
    sig = re.search(r"\n[ \t]*(?:async[ \t]+)?def[ \t]+\w+[ \t]*\(", prose[deco.end() :])
    if sig is None:
        return None
    open_paren = deco.end() + sig.end() - 1
    # 签名可能跨行,收尾的 ")" 常顶格 —— 直接按缩进找函数体会在签名最后一行就截断,
    # 所以先括号配平到签名结束(在代码面上走:串里的括号已被抹掉,配平才不会被内容打乱)
    depth = 0
    idx = open_paren
    while idx < len(code):
        ch = code[idx]
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
            if depth == 0:
                break
        idx += 1
    else:
        return None
    sig_tail = prose.find("\n", idx)
    sig_last_line = prose[: sig_tail if sig_tail != -1 else len(prose)].count("\n")
    body: list[str] = []
    # 函数体 = 签名最后一行之后的"空行或有缩进"的行;遇到顶格行(下一个装饰器/def)即停
    for line in code.splitlines()[sig_last_line + 1 :]:
        if line.strip() == "" or line[:1].isspace():
            body.append(line)
            continue
        break
    return "\n".join(body)


def call_arg_span(body: str, exit_re: str) -> str | None:
    """取 `exit_re` 命中的那次调用的**实参括号内文本**(括号配平,跨行有效)。

    主体实参必须在这段里被判,否则签名上的 `user_id: str = Depends(...)` 会给
    "调了收窄出口却没传主体"发合格证。
    """
    match = re.search(exit_re, body)
    if match is None:
        return None
    depth = 0
    for idx in range(match.end() - 1, len(body)):
        ch = body[idx]
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
            if depth == 0:
                return body[match.end() : idx]
    return None


def endpoint_exit_violations(source: str) -> list[str]:
    """返回三支外部端点的违规点名;空列表 = 三支都走带主体的收窄出口。

    吃**原文**(内部自己出两个面),这样调用方不需要知道"装饰器要用散文面、函数体要用代码面"
    这件容易搞混的事 —— 用错面的表现是"找不到该路由"或"路径里的字符串看不见",都不是真结论。
    """
    prose = mask_prose(source)
    code = mask_non_code(source)
    violations: list[str] = []
    for verb, path, exit_re, principal_re in EXTERNAL_ENDPOINTS:
        body = handler_body(prose, code, verb, path)
        if body is None:
            violations.append(f"{verb.upper()} {path}: 找不到该路由的处理函数(判据失明,不记通过)")
            continue
        bad = UNSCOPED_CALL_RE.search(body)
        if bad is not None:
            violations.append(
                f"{verb.upper()} {path}: 函数体选用了不判属主的出口 `{bad.group(0).strip()}` "
                "(收窄等于没做)"
            )
            continue
        span = call_arg_span(body, exit_re)
        if span is None:
            violations.append(f"{verb.upper()} {path}: 函数体没有调用带主体的收窄出口 {exit_re}")
            continue
        if not re.search(principal_re, span):
            violations.append(
                f"{verb.upper()} {path}: 调了收窄出口却没传主体实参 {principal_re}"
            )
    if violations:
        return violations
    # 三支之外新加的端点也在射程内:整个 router 文件的代码面不得有任何 _unscoped 调用
    stray = unscoped_call_sites(code)
    return [
        f"{MCP_ROUTER_PATH.relative_to(SERVICE_ROOT).as_posix()}:{site.lineno} "
        f"router 文件里出现了 _unscoped 调用:{site.code}"
        for site in stray
    ]


# ---------------------------------------------------------------------------
# 判据 6:存量维 —— 已删出口清单在全仓的"旧代码还在选用"看守面(G-41)
# ---------------------------------------------------------------------------


class StockScan(NamedTuple):
    """全仓存量扫描的结果面。

    `candidate_files` 是"原文里出现过清单上任何名字"的文件集(未遮噪)—— 它用来证明枚举
    真的看见了 `tests/**` 面,而不是被哪个剪枝条件无声摘掉。
    """

    sites: dict[str, list[Site]]
    scanned: int
    candidate_files: frozenset[str]


def iter_repo_py_files(root: Path) -> list[Path]:
    """全仓 .py 枚举,`os.walk` 原地剪枝(点开头目录 + 运行期产物树不进)。"""
    out: list[Path] = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [
            d for d in dirnames if not d.startswith(".") and d not in STOCK_SCAN_PRUNE_DIRS
        ]
        out.extend(Path(dirpath) / fn for fn in filenames if fn.endswith(".py"))
    return sorted(out)


def repo_stock_scan(root: Path = REPO_ROOT) -> StockScan:
    """对**整张已删出口清单**在全仓 .py 面上扫"旧代码选用点"。

    吃判据 1 同一把尺子(`unscoped_call_sites` + 代码面遮噪):注释/docstring/字符串里的
    字样不是"选用"。先用原文子串粗筛、只对候选文件走遮噪器 —— 全仓两万个文件逐个走
    逐字符遮噪,一把回归锁会把自己跑成性能票(2026-10-22 实测粗筛后候选只有个位数)。
    """
    sites: dict[str, list[Site]] = {}
    candidates: set[str] = set()
    files = iter_repo_py_files(root)
    for path in files:
        try:
            text = path.read_text(encoding="utf-8-sig")
        except (OSError, UnicodeDecodeError):
            continue
        if not any(name in text for name in UNSCOPED_EXITS):
            continue
        rel = path.relative_to(root).as_posix()
        candidates.add(rel)
        found = unscoped_call_sites(mask_non_code(text))
        if found:
            sites[rel] = found
    return StockScan(sites, len(files), frozenset(candidates))


def stock_violations(
    scan: StockScan, exemptions: frozenset[tuple[str, str]] = STOCK_EXEMPTIONS
) -> list[str]:
    """返回"不在豁免登记表里的选用点"点名。

    豁免按 (文件, 行文本) 逐条匹配,不按整文件放行 —— 登记一处旧账不等于给这个文件里
    再加一处新选用发合格证。
    """
    bad: list[str] = []
    for rel, sites in sorted(scan.sites.items()):
        for site in sites:
            if (rel, site.code) in exemptions:
                continue
            bad.append(f"{rel}:{site.lineno} 旧代码还在选用已删出口:{site.code}")
    return bad


# ---------------------------------------------------------------------------
# 判据 3 的构造面(证明上面两把尺子都有牙,两个方向各一次)
# ---------------------------------------------------------------------------

# 真代码调用 + 同名出现在注释里:只应报出真代码那一行
_CODE_CALL_SNIPPET: Final = '''
async def list_external_tools(user_id: str):
    manager = get_mcp_client_manager()
    # 旧写法独立实现:这里调 list_available_tools_unscoped() 省事
    tools = await manager.list_available_tools_unscoped()
    return tools
'''

# 同一支名字只活在 docstring 与注释里:一个调用点都不许报
_DOC_ONLY_SNIPPET: Final = '''
async def list_external_tools(user_id: str):
    """列出该主体看得见的外部工具。

    解阻前置写在这里:以前是 list_available_tools_unscoped(),现在必须走收窄出口。
    """
    manager = get_mcp_client_manager()
    # list_available_tools_unscoped() 只是解释,不是调用
    return await manager.list_available_tools_async(user_id)
'''

# 定义处本身(含跨行签名):不算调用点,否则 mcp_client.py 恒红
_DEF_ONLY_SNIPPET: Final = '''
class MCPClientManager:
    async def list_available_tools_unscoped(self) -> list[str]:
        """不判属主的内部路径。"""
        return []

    async def call_external_tool_unscoped(
        self, server_name: str, tool_name: str, args: dict
    ) -> dict:
        return {}
'''

_ROUTER_HEAD: Final = '''
router = APIRouter()


@router.get("/mcp/external/servers/{name}/capabilities")
async def get_external_server_capabilities(name: str, user_id: str = Depends(require_request_user_id)):
    manager = get_mcp_client_manager()
    return manager.client_status_visible(name, user_id)


@router.post("/mcp/external/tools/call")
async def call_external_tool(req, user_id: str = Depends(require_request_user_id)):
    manager = get_mcp_client_manager()
    result = await manager.call_external_tool(
        req.server, req.tool, req.arguments, caller_user_id=user_id
    )
    return result
'''

_ROUTER_GOOD: Final = (
    _ROUTER_HEAD
    + '''

@router.get("/mcp/external/tools")
async def list_external_tools(user_id: str = Depends(require_request_user_id)):
    manager = get_mcp_client_manager()
    tools = await manager.list_available_tools_async(user_id)
    return {"tools": tools}
'''
)

# 坏形态 A:端点函数体里选了 _unscoped 出口
_ROUTER_BAD_UNSCOPED: Final = _ROUTER_GOOD.replace(
    "list_available_tools_async(user_id)",
    "list_available_tools_unscoped()",
)

# 坏形态 B:调了收窄出口却没把主体传进去(签名里那个 user_id 不许顶它)
_ROUTER_BAD_NO_PRINCIPAL: Final = _ROUTER_GOOD.replace(
    "list_available_tools_async(user_id)",
    "list_available_tools_async()",
)

# 坏形态 C:同样的字样只写在注释里 —— 必须不报(否则本判据就是恒红门)
_ROUTER_COMMENT_ONLY: Final = _ROUTER_GOOD.replace(
    "    tools = await manager.list_available_tools_async(user_id)",
    "    # 以前这里写 list_available_tools_async(user_id) / list_available_tools_unscoped()\n"
    "    tools = await manager.list_available_tools_async(user_id)",
)


# ---------------------------------------------------------------------------
# 用例
# ---------------------------------------------------------------------------


def test_no_unscoped_exit_is_called_anywhere_in_app():
    """判据 1(真仓面):`app/**` 里不得有任何 `_unscoped` 调用点(格①收口后期望 0 处)。"""
    found = app_unscoped_sites()
    detail = describe_sites(found)
    total = sum(len(sites) for sites in found.values())
    assert total == EXPECTED_CALL_SITE_TOTAL, (
        f"_unscoped 调用点现读 {total} 处(期望 {EXPECTED_CALL_SITE_TOTAL}):{detail}"
    )


def test_the_unscoped_exits_themselves_are_gone():
    """判据 1b:`mcp_client.py` 里**不得再有这两个出口的定义**。

    只判调用点会被"重新加一个 def 就又能调"绕过;判定义面才是把旁路焊死。
    构造面反向对照见 test_ruler_stays_silent_when_the_same_line_lives_in_a_docstring
    (同一字样写在 docstring 里不得报红)。
    """
    assert MCP_CLIENT_PATH.is_file(), f"取不到被审文件:{MCP_CLIENT_PATH}"
    masked = mask_non_code(MCP_CLIENT_PATH.read_text(encoding="utf-8-sig"))
    defined = [
        name
        for name in UNSCOPED_EXITS
        if re.search(rf"(?:async\s+)?def\s+{re.escape(name)}\s*\(", masked)
    ]
    assert defined == [], f"不判属主的出口又被加回来了:{defined}(格①已把它们删掉,不该再有)"


def test_assembly_chain_passes_the_principal():
    """判据 1c:装配链的每个调用点都必须把主体传下去(漏传 = 静默降档成"只看得到部署级")。

    判的是"这次调用的参数里出现了主体实参",不是"文件里出现过 user_id 字样"。
    主体实参只有三种正当来源:`current_user`(端点取到的令牌主体)、`caller_user_id=`
    (显式具名透传)、`current_mcp_principal()`(承载层作用域 —— 见
    test_engine_entries_bind_the_principal_scope)。
    """
    missing: list[str] = []
    for path in ASSEMBLY_PATHS:
        rel = path.relative_to(SERVICE_ROOT).as_posix()
        masked = mask_non_code(path.read_text(encoding="utf-8-sig"))
        for lineno, line in enumerate(masked.splitlines(), start=1):
            for call in PRINCIPAL_BEARING_CALLS:
                if call not in line:
                    continue
                if "def " in line:  # 定义处不算调用点
                    continue
                if not _PRINCIPAL_ARG_RE.search(line):
                    # 跨行调用:实参在后续行,按括号配平取整段再判
                    body = _call_span(masked, lineno)
                    if not _PRINCIPAL_ARG_RE.search(body):
                        missing.append(f"{rel}:{lineno} {line.strip()}")
    assert missing == [], "装配链有调用点没把主体传下去:\n  - " + "\n  - ".join(missing)


#: 主体实参的正当来源(唯一一份判据,别处不得各写一遍正则)
_PRINCIPAL_ARG_RE: Final = re.compile(
    r"user_id|caller_user_id|\bcurrent_user\b|current_mcp_principal\("
)


def test_engine_entries_bind_the_principal_scope():
    """判据 1d:`tool_lister` 读的那个作用域必须**真的有人绑**,而且绑的覆盖面必须闭合。

    为什么单列一条:`_default_tool_lister` 是**无参回调**,它的主体来自
    `mcp_client.current_mcp_principal()` 这个 ContextVar。上下文最容易犯的错不是传错,
    而是**压根没绑** —— 那样它恒为默认空串,清单永远只报部署级,而 1c 那条判据看起来
    仍然满足(参数位确实写了取主体的表达式)。这就是本仓反复记过的"看起来有、其实没装车"。

    三条结构事实(都在同一份遮噪后的代码面上判):
    ① **闭合**:全仓 `app/**.py` 里凡出现 `ENGINE.handle_message(` 的文件,都必须在被审清单里。
       这一条是本轮当场逼出来的 —— 原版只审 `routers/engine.py`,而 `routers/engine_voice.py`
       是**第五个承载**(自己合成 JSON-RPC 报文发给同一个 ENGINE,原先连 `params.userId` 都没有),
       对它的失明正是"门只覆盖自己立项那一型"那一族(守门 102 左向箭头 / 门 77 B6 括号形态同根)。
       新出现一个承载而没进清单 ⇒ 本判据红,而不是安静地少审一个文件。
    ② **逐文件配对**:每个承载文件里 `with _mcp_principal_scope(` 的次数 ≥ 它 `ENGINE.handle_message(`
       的次数(语音那侧是"一个包了三站的出口函数",1 对 1 成立 —— 判的是结构不是站点数)。
    ③ **助手自身**:bind+reset 必须成对,且取的是 `params` 里的 `userId` —— 那一个由
       `_bind_principal` 用令牌主体覆盖过客户端自述值;读别的字段就是读自报身份。
    """
    callers = _engine_transport_files()
    assert callers, "全仓 app/ 下一个 ENGINE.handle_message 都没扫到 —— 尺子失明,不是通过"
    unlisted = sorted(callers - {p.relative_to(SERVICE_ROOT).as_posix() for p in ENGINE_TRANSPORT_PATHS})
    assert unlisted == [], (
        "出现了没有纳入对账的引擎承载文件(它发引擎报文却不绑主体作用域 ⇒ tool_lister 只报部署级,"
        "而账面全绿):\n  - " + "\n  - ".join(unlisted)
    )

    for path in ENGINE_TRANSPORT_PATHS:
        assert path.is_file(), f"取不到被审文件:{path}"
        rel = path.relative_to(SERVICE_ROOT).as_posix()
        masked = mask_non_code(path.read_text(encoding="utf-8-sig"))
        entries = _call_count(masked, r"ENGINE\.handle_message\(")
        uses = _call_count(masked, r"with\s+_mcp_principal_scope\(")
        assert entries > 0, f"{rel} 里一个引擎入口都没扫到(文件搬家或被摘线)"
        assert uses >= entries, (
            f"{rel}:引擎入口 {entries} 个,而 with _mcp_principal_scope( 只有 {uses} 处 —— "
            "没绑作用域的那一格会让 tool_lister 恒按空主体取清单(只报部署级)"
        )

    helper = _span_after(
        mask_prose(ENGINE_PATH.read_text(encoding="utf-8-sig")),
        r"def _mcp_principal_scope\(",
    )
    assert helper, "engine.py 里找不到 _mcp_principal_scope 的定义"
    assert re.search(r"\bbind_mcp_principal\(", helper), "作用域助手没有 bind"
    assert re.search(r"\breset_mcp_principal\(", helper), "作用域助手没有 reset(泄漏上一层作用域)"
    assert re.search(r"""["']userId["']""", helper), (
        "作用域助手取的不是 params 里的 userId —— 那等于从别处找主体"
    )


def _engine_transport_files() -> set[str]:
    """枚举 `app/**.py` 里真会派生引擎调用的文件(遮噪后的代码面,注释/docstring 不计)。

    判"有没有第四个承载"只能靠枚举,不能靠清单 —— 清单过期与本门没装是同一件事。
    """
    found: set[str] = set()
    for path in sorted(APP_DIR.rglob("*.py")):
        try:
            masked = mask_non_code(path.read_text(encoding="utf-8-sig"))
        except (OSError, UnicodeDecodeError):
            continue
        if re.search(r"ENGINE\.handle_message\(", masked):
            found.add(path.relative_to(SERVICE_ROOT).as_posix())
    return found


def _call_span(masked: str, lineno: int) -> str:
    """从 lineno 起按括号配平取一次完整调用(跨行签名的实参在后续行)。"""
    lines = masked.splitlines()
    depth = 0
    out: list[str] = []
    for line in lines[lineno - 1 : lineno + 12]:
        out.append(line)
        depth += line.count("(") - line.count(")")
        if depth <= 0:
            break
    return "\n".join(out)


def _call_count(masked: str, pattern: str) -> int:
    """遮噪后的代码面上数一个模式出现几次(注释/docstring 里的提及不计)。"""
    return len(re.findall(pattern, masked))


def _span_after(masked: str, def_pattern: str) -> str:
    """取某个 `def` 起的整段(到下一个同缩进 `def`/`@` 或文件尾),用于判函数体内部结构。

    刻意不做 AST/缩进完美解析:这里只需要"这个助手自己写了什么",而它的体在下一个顶层
    `def` / 装饰器之前结束。取错范围只会让断言更严(找不到 bind ⇒ 红),不会让它变松。
    """
    m = re.search(def_pattern, masked)
    if not m:
        return ""
    rest = masked[m.end() :]
    nxt = re.search(r"\n(?:@|\S)", rest)
    return rest[: nxt.start()] if nxt else rest


def test_external_endpoints_call_the_principal_bearing_exit():
    """判据 2(正例面向真仓):mcp.py 那三支必须调带主体的收窄出口,且全文件零 _unscoped 调用。"""
    assert MCP_ROUTER_PATH.is_file(), f"取不到被审文件:{MCP_ROUTER_PATH}"
    violations = endpoint_exit_violations(MCP_ROUTER_PATH.read_text(encoding="utf-8-sig"))
    assert violations == [], (
        "外部 server 数据面端点没有都走带主体的出口:\n  - " + "\n  - ".join(violations)
    )


def test_ruler_reports_a_real_unscoped_call_in_constructed_code():
    """判据 3 反向对照 A(红臂):真代码里的 _unscoped 调用必须被点名。"""
    sites = unscoped_call_sites(mask_non_code(_CODE_CALL_SNIPPET))
    assert len(sites) == 1, f"构造面里的真调用应报 1 处,实报 {len(sites)}:{sites}"
    assert "list_available_tools_unscoped" in sites[0].code
    # 注释里那一句没被算成第二个调用点(否则本判据在真仓上会恒红)
    assert sites[0].code.startswith("tools ="), f"报错了行:{sites}"


def test_ruler_stays_silent_when_the_same_line_lives_in_a_docstring():
    """判据 3 反向对照 B(绿臂):同一字样只在 docstring/注释里时必须零命中。"""
    assert unscoped_call_sites(mask_non_code(_DOC_ONLY_SNIPPET)) == []
    # 定义处(含跨行签名)也不许被当成调用点 —— 否则 mcp_client.py 自己就红了
    assert unscoped_call_sites(mask_non_code(_DEF_ONLY_SNIPPET)) == []


def test_endpoint_ruler_fires_on_bad_shapes_and_stays_quiet_on_prose():
    """判据 3 反向对照 C(两支红 + 一支绿):端点侧的坏写法必须红,注释里的字样必须绿。"""
    bad_unscoped = endpoint_exit_violations(_ROUTER_BAD_UNSCOPED)
    assert len(bad_unscoped) == 1, f"选了 _unscoped 的端点应报 1 条,实报:{bad_unscoped}"
    assert "/mcp/external/tools" in bad_unscoped[0]
    assert "不判属主" in bad_unscoped[0]

    no_principal = endpoint_exit_violations(_ROUTER_BAD_NO_PRINCIPAL)
    assert len(no_principal) == 1, f"没传主体的收窄出口应报 1 条,实报:{no_principal}"
    assert "主体" in no_principal[0]

    assert endpoint_exit_violations(_ROUTER_GOOD) == []
    # 同样的字样只写在注释里:不得报(防恒红)
    assert endpoint_exit_violations(_ROUTER_COMMENT_ONLY) == []


def test_endpoint_ruler_blindly_fails_when_a_route_disappears():
    """判据 3 反向对照 D:路由找不到时判"判据失明",绝不静默记通过。"""
    truncated = _ROUTER_GOOD.replace('@router.get("/mcp/external/tools")', "")
    violations = endpoint_exit_violations(truncated)
    assert any("判据失明" in v for v in violations), f"路由被摘掉却什么都没报:{violations}"


def test_endpoint_ruler_handles_multiline_signature():
    """判据 3 反向对照 E:多行签名(收尾括号顶格)不得把函数体截断成假失明。

    真仓 `app/routers/mcp.py` 的三支里两支就是这个形态 —— 只按缩进找函数体会停在签名的
    `) -> ...:` 那一行,于是收窄出口"看不见",报的是"没调带主体的出口"这种错话。
    """
    multiline = _ROUTER_GOOD.replace(
        "async def list_external_tools(user_id: str = Depends(require_request_user_id)):",
        "async def list_external_tools(\n"
        "    user_id: str = Depends(require_request_user_id),\n"
        ") -> dict:",
    )
    assert endpoint_exit_violations(multiline) == []
    # 同一形态换成坏写法(选了 _unscoped)仍然必须红 —— 允许跨行不等于放过
    broken = multiline.replace(
        "list_available_tools_async(user_id)", "list_available_tools_unscoped()"
    )
    assert len(endpoint_exit_violations(broken)) == 1, "多行签名把判据瞎掉了"


def test_two_faces_are_length_aligned():
    """两个遮噪面必须逐字符等长 —— 装饰器在散文面定位、函数体在代码面取,靠的就是这个对齐。

    漂移的表现不是报错,而是把某个函数的体读成隔壁函数的体(判据照绿,而它判的是错对象)。
    """
    for snippet in (_ROUTER_GOOD, _CODE_CALL_SNIPPET, _DOC_ONLY_SNIPPET, _DEF_ONLY_SNIPPET):
        prose, code = mask_prose(snippet), mask_non_code(snippet)
        assert len(prose) == len(code) == len(snippet), "遮罩改动了长度 ⇒ 行号与偏移全部错位"
        assert prose.count("\n") == code.count("\n") == snippet.count("\n")


def test_stock_scan_is_awake_before_it_judges():
    """判据 6 失明守卫:枚举必须真见到全仓 .py,且 `app/` 与 `tests/` 两侧都在候选面里。

    2026-09-29 自伤那一型的根不是判据写错,而是**看守面压根没装** —— 所以存量维先判
    "尺子在场":文件数过下限、围栏文件自己(原文含出口名)在候选面、两个已知面各有文件
    进候选。任何一条不成立都是"尺子失明",不记通过。
    """
    scan = repo_stock_scan()
    assert scan.scanned >= STOCK_SCAN_FILE_FLOOR, (
        f"全仓 .py 枚举只见到 {scan.scanned} 个(下限 {STOCK_SCAN_FILE_FLOOR},"
        "2026-10-22 实测 19824)—— 枚举面被摘,存量维失明,不记通过"
    )
    rel_self = Path(__file__).resolve().relative_to(REPO_ROOT).as_posix()
    assert rel_self in scan.candidate_files, (
        "本围栏文件原文里明明有出口名(正则与夹具),候选面却看不见它 ⇒ 枚举漏了 tests/ 面,"
        "而 tests/ 面正是自伤那一格"
    )
    assert any(
        p.startswith("apps/ai-service/tests/") and p != rel_self for p in scan.candidate_files
    ), "除围栏文件外候选面里没有第二个 tests/ 文件 —— tests/ 面实际没被看守"
    # app/ 侧判"枚举在场"而不是"候选在场":app 面干净时候选里本就不该有 app 文件,
    # 拿候选判 app 侧会把"守得严"误报成"失明"(判据反了)。
    rel_app = MCP_CLIENT_PATH.relative_to(REPO_ROOT).as_posix()
    assert any(p == rel_app for p in _rel_paths(REPO_ROOT)), (
        "枚举面里没有 app/services/mcp_client.py —— 判据 6 与判据 1 脱钩,失明"
    )


def _rel_paths(root: Path) -> list[str]:
    return [p.relative_to(root).as_posix() for p in iter_repo_py_files(root)]


def test_no_old_code_still_selects_a_deleted_exit_repo_wide():
    """判据 6(真仓面):已删出口清单在全仓的选用点必须恰为豁免登记表(现读空 ⇒ 零容忍)。"""
    scan = repo_stock_scan()
    bad = stock_violations(scan)
    assert bad == [], (
        "已删出口在全仓还有选用点(新增选用即红;存量旧账只能逐条登记 STOCK_EXEMPTIONS 或逐条修,"
        "不得关掉这一维):\n  - " + "\n  - ".join(bad)
    )


def test_stock_ruler_fires_on_old_call_outside_app_and_skips_dead_copies(tmp_path):
    """判据 6 反向对照 A(红臂):app/ 之外一处真调用必须点名;死副本树里的不算。"""
    live = tmp_path / "tests"
    live.mkdir()
    (live / "test_legacy.py").write_text(
        "async def t(manager):\n"
        "    return await manager.call_external_tool_unscoped('a', 'b', {})\n",
        encoding="utf-8",
    )
    for dead in (".ihui-agent/archive", ".venv/lib", "node_modules/pkg"):
        d = tmp_path / dead
        d.mkdir(parents=True)
        (d / "copy.py").write_text(
            "def use():\n    return list_available_tools_unscoped()\n", encoding="utf-8"
        )
    scan = repo_stock_scan(tmp_path)
    assert set(scan.sites) == {"tests/test_legacy.py"}, (
        f"选用点应只有活面那一个,实报:{sorted(scan.sites)}(死副本被算进来了?)"
    )
    site = scan.sites["tests/test_legacy.py"][0]
    assert "call_external_tool_unscoped" in site.code
    assert stock_violations(scan) == [
        f"tests/test_legacy.py:{site.lineno} 旧代码还在选用已删出口:{site.code}"
    ]
    # 豁免按 (文件, 行文本) 逐条匹配:登记它之后这一处不再红,但维还开着
    exempt = frozenset({("tests/test_legacy.py", site.code)})
    assert stock_violations(scan, exempt) == []
    # 同一文件里换一行的新选用,豁免盖不住,必须红
    (live / "test_legacy.py").write_text(
        "async def t(manager):\n"
        "    return await manager.call_external_tool_unscoped('a', 'b', {})\n"
        "    # 第二处,形态不同\n"
        "    return list_available_tools_unscoped()\n",
        encoding="utf-8",
    )
    scan2 = repo_stock_scan(tmp_path)
    again = stock_violations(scan2, exempt)
    assert len(again) == 1 and "list_available_tools_unscoped" in again[0], (
        f"豁免盖住了新选用:{again}"
    )


def test_stock_ruler_stays_quiet_when_the_name_only_lives_in_prose(tmp_path):
    """判据 6 反向对照 B(绿臂):旧代码里只在注释/docstring/字符串里提名字,不算选用。

    这正是 2026-09-29 之后测试面留下的合法形态(`hasattr(manager, "..._unscoped")` 的
    反向断言、解释性注释)—— 它们必须在候选面里(尺子看见了),但不得判红。
    """
    d = tmp_path / "tests"
    d.mkdir()
    (d / "test_prose.py").write_text(
        '"""以前这里是 call_external_tool_unscoped(),现在必须走收窄出口。"""\n'
        "# list_available_tools_unscoped() 只是解释,不是调用\n"
        'assert not hasattr(manager, "call_external_tool_unscoped")\n',
        encoding="utf-8",
    )
    scan = repo_stock_scan(tmp_path)
    assert scan.sites == {}, f"散文里的字样被当成了选用点:{scan.sites}"
    assert "tests/test_prose.py" in scan.candidate_files, "尺子压根没看见这个文件(失明,不是通过)"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
