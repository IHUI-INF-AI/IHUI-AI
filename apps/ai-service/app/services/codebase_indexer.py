# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="assignment"

"""代码库语义索引器。

用 tree-sitter AST 解析代码 → 按符号(函数/类/方法/接口)切片 → 生成 embedding → 写入 codebase_chunks 表。
AST 解析失败时降级为固定行数切片(100 行/片,50 行重叠)。

2026-09-07 升级(遵循统一工程规范):
- Merkle 增量同步:文件内容 sha256 快照持久化,重索引时只对变更文件
  重新切片+embedding(未变文件零成本跳过),删除文件同步清除旧切片
  (DELETE /api/v1/codebase/repo/:repoId/files)。快照根 hash =
  sha256(sorted(path:hash)),与 Cursor Merkle Tree 思想一致。
- 三层语义索引:函数层(符号切片,原有)+ 模块层(每文件摘要切片
  symbol_type=module_summary)+ 架构层(每顶层目录摘要切片
  symbol_type=architecture_summary)。合成切片走同一 embedding 通道,
  语义搜索自然命中"这个模块是干什么的/整体架构是什么"类查询。

依赖:
- tree-sitter + tree-sitter-language-pack(可选,未安装时降级为正则切片)
- llm_gateway.embed()(已存在,生成 1536 维向量)

使用方式:
    from app.services.codebase_indexer import codebase_indexer
    result = await codebase_indexer.index_repository("/path/to/repo", repo_id="my-repo")
    result = await codebase_indexer.search("用户认证逻辑", repo_id="my-repo")
"""

import asyncio
import copy
import gzip
import hashlib
import json
import logging
import os
import re
import subprocess
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, cast

from ..core import code_symbol_graph
from ..core.internal_ticket import (
    INTERNAL_TICKET_HEADER,
    INTERNAL_TOKEN_HEADER,
    internal_service_headers,
)
from ..core.llm_gateway import llm_gateway
from . import rg_fallback_parity as _rgp
from .codebase_recall_expand import (
    fold_adjacent_hits,
    merge_recall,
    symbol_seeds,
    truncate_chunk,
)
from .codebase_symbol_catalog import (
    CATALOG_KEY,
    Catalog,
    FileEntry,
    build_catalog,
    catalog_from_payload,
    entry_from_chunks,
    merge_catalog,
)
from .dir_rhash import diff_dir_rhash, dir_rhash_map
from .ignore_rules import (
    INDEX_IGNORE_FILENAMES,
    filter_paths,
    filter_paths_for_index,
    load_ignore_set,
    normalize_rel_path,
)
from .process_tree import CREATE_NO_WINDOW
from .rename_detect import (
    NEAR_STAGE_SKIPPED_NO_FINGERPRINTS,
    NEAR_STAGE_SKIPPED_TOO_MANY,
    RENAME_MAX_HAMMING,
    RenameReport,
    compute_simhash,
    detect_renames,
    fingerprint_hex,
)
from .rg_fallback_parity import EnumerationProvenance

logger = logging.getLogger(__name__)


def classify_fs_path(path: Path) -> str:
    """dir/file/other = 量到了; missing = 没有; unread = 读失败,不能说成没有。"""
    import stat as _stat

    try:
        st = os.stat(path)
    except FileNotFoundError:
        return "missing"
    except OSError:
        return "unread"
    if _stat.S_ISDIR(st.st_mode):
        return "dir"
    if _stat.S_ISREG(st.st_mode):
        return "file"
    return "other"



# ---- anydoc 文档提取引擎(可选依赖)----
# 文档格式(docx/doc/pdf/pptx/ppt/xls/xlsx/odt/ods/odp/rtf/epub)为二进制容器,
# 直接 read_text 会产生乱码切片;经 anydoc 抽取为 Markdown 后再入索引。
# 未安装 anydoc 时不映射这些扩展名,保持原有行为(完全跳过)。
try:
    import anydoc as _anydoc

    _ANYDOC_OK: bool = True
except ImportError:  # pragma: no cover - 依赖缺失环境
    _anydoc = None
    _ANYDOC_OK = False

# 需经 anydoc 抽取的文档扩展名
_DOC_EXTS: frozenset[str] = frozenset({
    ".docx", ".doc", ".pptx", ".ppt", ".xlsx", ".xls",
    ".odt", ".ods", ".odp", ".rtf", ".epub", ".pdf",
})

# 支持的文件扩展名 → 语言映射
_EXT_TO_LANG: dict[str, str] = {
    ".ts": "typescript",
    ".tsx": "tsx",
    ".js": "javascript",
    ".jsx": "jsx",
    ".mjs": "javascript",
    ".cjs": "javascript",
    ".py": "python",
    ".go": "go",
    ".rs": "rust",
    ".java": "java",
    ".kt": "kotlin",
    ".swift": "swift",
    ".c": "c",
    ".h": "c",
    ".cpp": "cpp",
    ".cc": "cpp",
    ".hpp": "cpp",
    ".cs": "csharp",
    ".rb": "ruby",
    ".php": "php",
    ".vue": "vue",
    ".svelte": "svelte",
}

# Markdown 文档(纯文本,无需 anydoc)→ 以 "markdown" 语言走正则切片
_EXT_TO_LANG[".md"] = "markdown"
_EXT_TO_LANG[".markdown"] = "markdown"
# 二进制文档格式依赖 anydoc,仅在引擎可用时纳入索引收集
if _ANYDOC_OK:
    for _doc_ext in sorted(_DOC_EXTS):
        _EXT_TO_LANG[_doc_ext] = "markdown"


def _extract_document_markdown(path: Path) -> str:
    """anydoc 提取文档格式为 Markdown 文本(阻塞调用,异步上下文请经 asyncio.to_thread)。

    失败时抛异常,由调用方捕获并记入 result.errors(跳过该文件)。
    """
    if _anydoc is None:
        raise RuntimeError("anydoc 模块未安装, 无法索引文档格式")
    return str(_anydoc.to_markdown(str(path)))

# 忽略目录
_IGNORED_DIRS: set[str] = {
    "node_modules", ".git", "__pycache__", ".venv", "venv",
    "dist", "build", ".next", ".turbo", ".cache", "coverage",
    ".mypy_cache", ".pytest_cache", ".ruff_cache", ".tox", "env",
    ".idea", ".vscode", "target", "eggs", ".eggs",
}

# 每个切片最大字符数(防 embedding 输入过长)
MAX_CHUNK_CHARS = 8000


def _truncate(content: str) -> str:
    """切片长度帽的唯一出口(实现单源 = `codebase_recall_expand.truncate_chunk`,§0.6)。

    此前全仓有五处 `x = x[:MAX_CHUNK_CHARS]` 逐字重复;判据只许一份,
    以后改帽只改 `MAX_CHUNK_CHARS` 这一处。
    """
    return truncate_chunk(content, max_chars=MAX_CHUNK_CHARS)


# ---- 召回面档位(goal-b49 Z12;取证对齐 triage ② #4「符号扩召回」/#5「行区间就近合并」)----
#: 合成摘要片的 symbol_type:它们的"符号名"是目录名/文件名(见 `_build_*_summary_chunks`),
#: 拿去当扩召回种子会把整仓摘要互相拉进来 ⇒ 排除集必须由索引侧给(纯函数层不猜)。
SUMMARY_SYMBOL_TYPES: frozenset[str] = frozenset({"module_summary", "architecture_summary"})
#: 这些切片挂在**目录**上而不是文件上(架构层摘要):派生文件目录时必须整片跳过,
#: 否则 `src/` 会被记成一个"零符号文件",污染文件级查找与计数。
PATHLESS_CHUNK_TYPES: frozenset[str] = frozenset({"architecture_summary"})
#: 行区间就近合并的默认间隔(行):0 = 只真正重叠/相接才并;3 = 允许跨三行缝并片。
DEFAULT_MERGE_GAP_LINES = 3
#: 符号扩召回的种子上限(每枚种子 = 一跳 keyword 查询,必须有界,不得随命中数放大)。
DEFAULT_SYMBOL_EXPAND_SEEDS = 2
#: 扩召回 env 开关名(缺省**开**;关词 0/false/off)。
SYMBOL_EXPAND_ENV = "IHUI_CODEBASE_SYMBOL_EXPAND"
#: 合并间隔 env(非法值 ⇒ 出声回落默认,与 `_lease_wait_seconds` 同一条纪律)。
MERGE_GAP_ENV = "IHUI_CODEBASE_MERGE_GAP_LINES"
_RECALL_OFF_VALUES = frozenset({"0", "false", "off", "no"})
_RECALL_ON_VALUES = frozenset({"1", "true", "on", "yes"})

#: 符号名过滤位下推后「这一跳没判成」的具名异常(goal-b49 Z37)。
#:
#: 为什么必须是异常而不是 `[]`:符号档的语义承诺是「库内**全部**同符号切片」,
#: 而 `search()` 的旧契约把「HTTP 4xx/5xx、网络异常、响应形态不合」和「确实无命中」
#: 一起咽成 `[]`(§0.3 早在 `_query_chunks` 头注点名过这一型)。缺省档里那格只是
#: 「语义腿没给结果」,装配层照常按融合出参,危害有限;符号档里它是**冒充判定**——
#: 调用方以为过滤跑过了,实际连一次查询都没落地。故符号档下首跳未判定时不再返回 `[]`,
#: 改为抛出本异常,由消费方(`mcp_server._semantic_leg`)转成具名结论。
#: 缺省档(symbol_name 为空)一次都不抛,行为与今天逐字节相同。
class SymbolFilterUndetermined(RuntimeError):
    """symbol_name 已下推、但检索腿取不到响应 ⇒ 未判定(不得静默回落成「没有」)。"""


def _recall_env_flag(name: str, default: bool) -> bool:
    """召回面布尔 env:缺省/空 ⇒ 默认;开/关词各认;非法值**出声**回落默认。"""
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    value = raw.strip().lower()
    if value in _RECALL_OFF_VALUES:
        return False
    if value in _RECALL_ON_VALUES:
        return True
    logger.warning("%s=%r 不在认得的取值里,回落默认 %s", name, raw, default)
    return default


def _recall_env_int(name: str, default: int, *, minimum: int = 0) -> int:
    """召回面整数 env:非数字/越界 ⇒ 出声回落默认(不把 0 当"没配过"冒充判过)。"""
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    try:
        value = int(raw.strip())
    except ValueError:
        logger.warning("%s=%r 不是整数,回落默认 %d", name, raw, default)
        return default
    if value < minimum:
        logger.warning("%s=%d 越界(下限 %d),回落默认 %d", name, value, minimum, default)
        return default
    return value

# 固定行数切片参数(降级模式)
FIXED_CHUNK_LINES = 100
FIXED_CHUNK_OVERLAP = 50
# 单文件最大切片数(防超大文件拖慢索引)
MAX_CHUNKS_PER_FILE = 200
# 单次索引最大文件数(防仓库过大)
MAX_FILES_PER_INDEX = 5000
# embedding 批量大小(单次 API 调用)
EMBEDDING_BATCH_SIZE = 20
# 三层语义索引:文件含符号切片 ≥ 该阈值才生成模块层摘要切片(少文件无收益)
MODULE_SUMMARY_MIN_CHUNKS = 4
# 架构摘要:每个顶层目录一个合成切片;目录下文件数 ≥ 该阈值才生成
ARCH_SUMMARY_MIN_FILES = 3
# Merkle 快照目录(每 repo_id 一个 JSON;env CODEBASE_INDEX_CACHE_DIR 可覆盖)
_MERKLE_SNAPSHOT_DIR = Path(
    os.environ.get("CODEBASE_INDEX_CACHE_DIR", str(Path.home() / ".ihui" / "codebase-index"))
)


def _file_content_hash(content: str) -> str:
    """文件内容 sha256(Merkle 叶子节点 hash)。"""
    return hashlib.sha256(content.encode("utf-8", errors="replace")).hexdigest()


def file_index_digest(path: Path) -> tuple[str | None, str | None]:
    """盘上文件的"索引口径"摘要 → (内容 hash | None, 读失败原委)。

    与索引扫描轮**逐字同口径**:文档扩展名只按原始字节算 sha256;文本读出来
    为空(strip 后)⇒ 该文件根本没进索引(返回 None);读盘失败 ⇒ 原委点名。

    `None` 的两义(空文件 / 读失败)由第二个返回值分开,调用方不得把后者读成前者。
    """
    try:
        if path.suffix.lower() in _DOC_EXTS:
            return hashlib.sha256(path.read_bytes()).hexdigest(), None
        text = path.read_text(encoding="utf-8", errors="replace")
    except Exception as e:  # noqa: BLE001 - 读盘原委统一回传给调用方点名
        return None, f"{type(e).__name__}: {e}"
    if not text.strip():
        return None, None
    return _file_content_hash(text), None


def _merkle_root(file_hashes: dict[str, str]) -> str:
    """Merkle 根 hash = sha256(sorted("path:hash"))(与 Cursor Merkle Tree 思想一致)。
    任一文件增删改都会改变根 hash,重索引时可 O(1) 判断整仓是否变更。"""
    joined = "\n".join(f"{p}:{h}" for p, h in sorted(file_hashes.items()))
    return hashlib.sha256(joined.encode("utf-8")).hexdigest()


def _default_repo_id(root: Path) -> str:
    """缺省 repo_id 的唯一形态(全量与增量两条路径共用,§0.6 禁第二把尺)。"""
    return f"local-{hashlib.sha256(str(root).encode()).hexdigest()[:16]}"


#: 写入 API 的分批条数(全量与增量共用同一写通道,单源)。
_WRITE_BATCH_SIZE = 100


#: git 跟踪面探针的超时(秒)。派生调用必须有界,否则一次挂起会把整条索引链拖成无界等待。
GIT_TRACKED_TIMEOUT_S = 60.0


@dataclass
class IgnorePruneReport:
    """索引枚举过 ignore 规则之后的**回执**:剪了多少、谁判的、哪些"跟踪但被忽略"被保留。

    没有这张回执,"被剪"与"本来就没有"在 `IndexResult` 上长得一模一样 ——
    而这一格最容易静默的正是"我把你跟踪的文件吃了"。
    """

    files_ignored: int = 0
    ignored_by: list[str] = field(default_factory=list)
    tracked_kept: int = 0
    tracked_kept_paths: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


def list_tracked_paths(root: Path) -> tuple[set[str] | None, str | None]:
    """git 跟踪面(相对 `root` 的 posix 路径)→ (集合, 未判定原委)。

    三态分立,绝不并桶:
    - **不是 git 工作树** ⇒ `(set(), None)`:这是**结论**("这棵树上没有已跟踪文件"),
      不是失败 —— 临时目录、导出的源码包都走这一档;
    - **git 不可用 / 超时 / ls-files 失败** ⇒ `(None, 原委)`:**未判定**。调用方据此
      一条都不剪(§0.3 与"失效方向只能是多留一份",不拿"没有跟踪文件"冒充判过的结果);
    - 正常 ⇒ (相对路径集合, None)。

    路径按 `root` 相对输出(`git -C <root> ls-files` 以 cwd 为基准),与枚举出口同形态。
    """
    try:
        probe = subprocess.run(  # noqa: S603 - argv 全为受控字面量
            ["git", "-C", str(root), "rev-parse", "--is-inside-work-tree"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=GIT_TRACKED_TIMEOUT_S,
            creationflags=CREATE_NO_WINDOW,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired) as e:
        return None, f"git 探针跑不动:{type(e).__name__}"
    if probe.returncode != 0:
        return set(), None
    try:
        listing = subprocess.run(  # noqa: S603 - argv 全为受控字面量
            ["git", "-C", str(root), "ls-files", "-z", "--cached"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=GIT_TRACKED_TIMEOUT_S,
            creationflags=CREATE_NO_WINDOW,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired) as e:
        return None, f"git ls-files 跑不动:{type(e).__name__}"
    if listing.returncode != 0:
        return None, f"git ls-files 退出码 {listing.returncode}"
    return {normalize_rel_path(p) for p in (listing.stdout or "").split("\0") if p}, None


def apply_index_ignore_rules(
    rel_paths: list[str], root: Path
) -> tuple[list[str], IgnorePruneReport]:
    """索引枚举结果过一遍 ignore 规则 → (留下的相对路径, 剪枝回执)。

    ## 取舍口径:跟踪但被 `.gitignore` 覆盖的路径(P84 的前置,2026-11-01 定)

    **默认不剪,原样保留并逐条点名**(`IgnorePruneReport.tracked_kept*`)。理由三条:

    1. **这是 git 自己的语义**,不是让步:`.gitignore` 对**已跟踪**文件根本不生效
       (`git ls-files -i -c --exclude-standard` 正是用来找这种"跟踪却命中忽略"的别扭件,
       守门 236 的射程)。索引面照抄 `.gitignore`,等于替仓库裁决"这枚文件该从检索面消失",
       而它明明已被入库 —— 内容面丢失且**无痕迹**,正是本仓最恨的那一型失效。
    2. **失效方向必须偏"多留一份"**:误留一枚构建产物的代价是索引里多几条切片;
       误剪一枚已跟踪源码的代价是"搜不到、且没人知道它曾经在"。两者不可对称处理。
    3. **想真的剔掉,有过得去的出口**:索引专属的 `.aiignore` 命中照剪(它不对应任何 git
       语义,写它的人明确表达"这枚别进索引");这条留给了"我确实要它出索引"的正当诉求。

    跟踪面取不到(未判定)⇒ **一条都不剪**并把原委写进回执,由 `IndexResult` 透出。

    实现上是"先零 IO 探一次有没有得剪,剪到了才去问 git" —— 干净树上不会白跑一次
    `git ls-files`(monorepo 上那是上万条的进程与解析成本)。
    """
    report = IgnorePruneReport()
    ignore = load_ignore_set(root, filenames=INDEX_IGNORE_FILENAMES)
    report.errors.extend(f"ignore 规则读不动:{e}" for e in ignore.errors)
    if not ignore.rules:
        if ignore.errors:
            # 读不动 ≠ 没有规则。这里按「多留一份」一条都不剪,但**必须把这一轮
            # 是未判定、文件面按全量处理**写出来(§0.3):只留一句"已跳过"会被读成
            # "这棵树本来就没有 ignore 规则",于是剪枝回执与真·无规则长得一样。
            report.errors.append(
                f"规则面未判定({len(ignore.errors)} 处读不动)⇒ 本轮一条都不剪,"
                f"{len(rel_paths)} 条全部按全量进入索引面"
            )
        return list(rel_paths), report
    _probe_kept, probe_pruned = filter_paths(rel_paths, ignore)
    if not probe_pruned:
        return list(rel_paths), report
    tracked, track_err = list_tracked_paths(root)
    if track_err is not None:
        report.errors.append(
            f"跟踪面取不到({track_err})⇒ 本轮一条都不剪(未判定,按「多留一份」处理)"
        )
    kept, pruned, tracked_kept = filter_paths_for_index(rel_paths, ignore, tracked=tracked)
    report.files_ignored = len(pruned)
    # 点名清单是**样本**、计数才是真值:排序后截断(枚举序在两通道/两轮之间本就会抖,
    # 不排序会让"谁被点名"随轮次变),超出 12 枚必须出声,否则读起来像"出处就这 12 枚"。
    pruned_sources = sorted({where for _p, where in pruned})
    report.ignored_by = pruned_sources[:12]
    if len(pruned_sources) > len(report.ignored_by):
        report.errors.append(
            f"剪枝出处点名按 12 枚截断(命中出处共 {len(pruned_sources)} 枚、"
            f"剪掉 {len(pruned)} 条)⇒ 总数只以 files_ignored 为准"
        )
    report.tracked_kept = len(tracked_kept)
    report.tracked_kept_paths = sorted(p for p, _where in tracked_kept)[:12]
    if len(tracked_kept) > len(report.tracked_kept_paths):
        report.errors.append(
            f"「跟踪但被忽略」点名按 12 枚截断(共 {len(tracked_kept)} 枚)"
            "⇒ 总数只以 files_tracked_ignored_kept 为准"
        )
    return kept, report


SNAPSHOT_SCHEMA_VERSION = 2
SNAPSHOT_STATE_OK = "ok"
SNAPSHOT_STATE_LEGACY = "legacy"
SNAPSHOT_STATE_ABSENT = "absent"
SNAPSHOT_STATE_CORRUPT = "corrupt"
SNAPSHOT_STATE_TRUNCATED = "truncated"
SNAPSHOT_STATE_SKIPPED = "skipped"
#: 档位清单单源:实现与用例都从这一行取,不另写第二份(§0.6)。
SNAPSHOT_STATES: tuple[str, ...] = (
    SNAPSHOT_STATE_OK,
    SNAPSHOT_STATE_LEGACY,
    SNAPSHOT_STATE_ABSENT,
    SNAPSHOT_STATE_CORRUPT,
    SNAPSHOT_STATE_TRUNCATED,
    SNAPSHOT_STATE_SKIPPED,
)

# ==========================================================================
# 快照压缩落盘(T12 缺口表 #8,2026-11-01)
# ==========================================================================

#: 压缩开关 env:默认开(写 gzip);"0"/"false"/"off"(大小写不敏感)关闭 ⇒ 写明文。
#: 只影响**写侧**;读侧不认这个开关 —— 读侧只看文件头魔数,双形态都认,
#: 所以"关了重写明文"和"开着写压缩"对读侧是同一种东西,不存在迁移问题。
SNAPSHOT_COMPRESS_ENV = "IHUI_SNAPSHOT_COMPRESS"
_SNAPSHOT_COMPRESS_OFF_VALUES = frozenset({"0", "false", "off"})
_SNAPSHOT_COMPRESS_ON_VALUES = frozenset({"1", "true", "on"})
#: gzip 魔数:压缩档的文件头两字节。读侧靠它自识别形态(明文档头两字节不会撞上)。
_GZIP_MAGIC = b"\x1f\x8b"


def _snapshot_compress_enabled() -> bool:
    """解析压缩开关 env:缺省/空 ⇒ 开;关词 ⇒ 关;开词 ⇒ 开;非法值 ⇒ **出声**回落默认(开)。

    非法值不许安静吃掉:运维本想关压缩写错了值,安静回落开会让"明文应急"落空,
    排查时在日志里能一眼看到取值没被认出来。
    """
    raw = os.environ.get(SNAPSHOT_COMPRESS_ENV)
    if raw is None or not raw.strip():
        return True
    value = raw.strip().lower()
    if value in _SNAPSHOT_COMPRESS_OFF_VALUES:
        return False
    if value in _SNAPSHOT_COMPRESS_ON_VALUES:
        return True
    logger.warning(
        "%s=%r 不在认得的取值里(off 词:0/false/off;on 词:1/true/on),回落默认:压缩开启",
        SNAPSHOT_COMPRESS_ENV,
        raw,
    )
    return True


def _is_gzip_compressed(data: bytes) -> bool:
    """魔数自识别:文件头两字节是否 gzip 魔数 \\x1f\\x8b(空档/明文档都不命中)。"""
    return data[:2] == _GZIP_MAGIC


INDEX_LEASE_ACQUIRED = "acquired"
INDEX_LEASE_COALESCED = "coalesced-waited"
INDEX_LEASE_OVER_WINDOW = "over-window"
INDEX_LEASE_STATES: tuple[str, ...] = (
    INDEX_LEASE_ACQUIRED,
    INDEX_LEASE_COALESCED,
    INDEX_LEASE_OVER_WINDOW,
)
DEFAULT_INDEX_LEASE_WAIT_S = 60.0
#: 单仓飞行中索引表(单源):同仓后到调用**并到正在跑的那一轮**,而不是各跑一遍。
#: 取证对齐 Qoder 的 `startSync`/`refreshLock`/`endSync` 租约协议(T9 §4.2-5);
#: 本仓此前同一仓可以并发跑 N 轮全量索引(懒索引闸门 + `index_codebase` 两条路都会发起),
#: 每轮都是真金白银的 embedding,且两轮会抢同一枚临时快照文件名。
_INDEX_LEASES: dict[str, "asyncio.Task[IndexResult]"] = {}


def _lease_wait_seconds() -> float:
    raw = os.environ.get("IHUI_INDEX_LEASE_WAIT_S", "")
    if raw.strip():
        try:
            return max(float(raw), 0.0)
        except ValueError:
            logger.warning("IHUI_INDEX_LEASE_WAIT_S=%r 不是数字,回落默认 %s", raw, DEFAULT_INDEX_LEASE_WAIT_S)
    return DEFAULT_INDEX_LEASE_WAIT_S


@dataclass
class SnapshotRead:
    """一次快照读取的结论:能用的文件表 + 这份档能不能自证。"""

    files: dict[str, str]
    state: str
    detail: str | None = None
    #: 改名判定用的两枚附加表(P85,2026-11-01):
    #: `fingerprints` = 路径 → 64 bit simhash 的 hex;`aliases` = 新路径 → **仍在源路径下**
    #: 的那批切片的源路径(精确改名命中后不重嵌入、不删行,行留在原地下)。
    #: 两者都是**可缺省**的附加输入:缺了只降级为"本轮只判精确改名",不影响 `files`
    #: 的自证(自证仍是 fileCount + 重算 merkleRoot 那两把尺);形态坏才判坏档(见 `_snapshot_extras`)。
    fingerprints: dict[str, str] = field(default_factory=dict)
    aliases: dict[str, str] = field(default_factory=dict)
    #: 目录级递归前像(T12 缺口表 #1 后半程,2026-11-01):`dir -> rhash`。
    #: `None` = 上一轮**没有这一维**(旧档/坏档)⇒ 本轮的「未变/搬家」两桶判不出,
    #: 只能从下一轮起判 —— 这与"判过且干净"必须长得不一样,所以不用空 dict 冒充缺席。
    dir_rhashes: dict[str, str] | None = None
    #: 文件/符号目录(2026-11-06)。`None` = 这份档没有目录(旧档)或目录形态坏
    #: (后者整档判 corrupt,见 `_snapshot_extras`);`Catalog.complete=False` 是
    #: "只覆盖重建过的文件"这一档,**不许**被读成"全仓都查过"。
    catalog: Catalog | None = None

    def __post_init__(self) -> None:
        if self.state not in SNAPSHOT_STATES:
            raise ValueError(f"快照档位 {self.state!r} 不在 SNAPSHOT_STATES 里")


@dataclass
class CodeChunk:
    """代码切片。"""

    file_path: str
    line_start: int
    line_end: int
    content: str
    language: str | None = None
    symbol_name: str | None = None
    symbol_type: str | None = None
    # G7(2026-10-31):本切片向量来源('remote'|'local-hash');None = 未生成。
    # 随写面 payload 带给 api 侧落 embedding_provider 列,离线回落必须可识别不冒充。
    embedding_provider: str | None = None
    embedding: list[float] | None = None


@dataclass
class IndexResult:
    """索引结果。"""

    repo_id: str
    files_scanned: int = 0
    files_indexed: int = 0
    chunks_created: int = 0
    chunks_vectorized: int = 0
    errors: list[str] = field(default_factory=list)
    # 2026-09-07 Merkle 增量同步统计
    files_unchanged: int = 0  # 内容未变被跳过的文件数(零 embedding 成本)
    files_deleted: int = 0  # 已删除并同步清除切片的文件数
    merkle_root: str = ""  # 本轮快照根 hash(可跨轮比较 O(1) 判断整仓变更)
    # V75 判据 4:本轮**遍历出处**必须到端可见,不得只在日志里 —— 降级成 Python
    # 串行遍历与走 ripgrep 是两种成本完全不同的运行,响应上看不见就等于没降级过。
    traversal_engine: str = ""  # rg_fallback_parity.ENGINE_* 之一;"" = 没跑过枚举
    traversal_duration_s: float = 0.0  # 这一趟枚举的实际耗时
    traversal_files_seen: int = 0  # 通道自报的计数(触顶时 = 上限,不是全仓规模)
    traversal_degraded_reason: str | None = None  # 非 None = 走了回退通道,原委在此
    # 快照自证档(2026-11-01,对齐 T9「读到坏档不当没发生过」那一格):
    # ok/legacy/absent/corrupt/truncated/skipped 六档,端上必须看得见本轮站在哪一档。
    snapshot_state: str = ""
    snapshot_detail: str | None = None
    #: 租约档(acquired / coalesced-waited / over-window;"" = 没经过租约层)
    lock_state: str = ""
    lock_detail: str | None = None
    # P84(2026-11-01):索引枚举的 ignore 剪枝回执。`files_ignored` 只数**真剪掉**的;
    # "跟踪但被 .gitignore 覆盖 ⇒ 保留"单独计数并逐条点名,不许与"本来就没有"混在一起。
    files_ignored: int = 0
    ignored_by: list[str] = field(default_factory=list)
    files_tracked_ignored_kept: int = 0
    tracked_ignored_kept: list[str] = field(default_factory=list)
    ignore_notes: list[str] = field(default_factory=list)
    # P85(2026-11-01):改名判定。`files_renamed` = **精确改名**(同 content-hash,本轮
    # 不重嵌入、不清旧切片);`rename_candidates` 含近同候选(内容变过,仍按变更处理)。
    files_renamed: int = 0
    rename_candidates: list[dict[str, Any]] = field(default_factory=list)
    rename_note: str | None = None
    # T12 缺口表 #1 后半程(2026-11-01):目录级递归前像差分回执。
    # `dirs_moved` = 整枝搬家点名(只报最浅一枝,ancestor 已报的后代不重复;歧义族不报)。
    # `dir_rhash_note` 为 None = 本轮没做这一维(非增量轮 / 上一轮档坏或缺这一维)。
    dir_rhash_note: str | None = None
    dirs_moved: list[dict[str, str]] = field(default_factory=list)


def _snapshot_extras(
    parsed: dict[str, Any],
) -> tuple[dict[str, str], dict[str, str], dict[str, str] | None, Catalog | None, str | None]:
    """读快照里的附加表(指纹 / 改名别名 / 目录前像 / 文件符号目录)。

    Returns:
        (指纹, 别名, 目录前像, 文件符号目录, 坏形态原委)。

    - **缺席**(旧版档、或这一轮没算过指纹/目录)⇒ 空表 / `None`,**不判坏档**:它们不参与
      `fileCount` / 重算 `merkleRoot` 这条自证链,缺了只降级"本轮只判精确改名"
      (目录前像缺席则降级为"本轮起才有这一维";目录缺席则降级为"没有本地检索面");
    - **在场但形态坏** ⇒ 返回原委,由调用方判 `CORRUPT`(见 `_load_snapshot_read`
      里"别名一丢就等于静默丢内容"那条;目录同理:坏目录不得被读成"这仓本来没符号")。
    """
    fingerprints: dict[str, str] = {}
    aliases: dict[str, str] = {}
    raw_fp = parsed.get("simhashes")
    if raw_fp is not None:
        if not isinstance(raw_fp, dict):
            return {}, {}, None, None, "simhashes 字段形态不合"
        for key, value in raw_fp.items():
            if not isinstance(key, str) or not isinstance(value, str):
                return {}, {}, None, None, "simhashes 条目形态不合"
            fingerprints[key] = value
    raw_alias = parsed.get("aliases")
    if raw_alias is not None:
        if not isinstance(raw_alias, dict):
            return {}, {}, None, None, "aliases 字段形态不合"
        for key, value in raw_alias.items():
            if not isinstance(key, str) or not isinstance(value, str):
                return {}, {}, None, None, "aliases 条目形态不合"
            aliases[key] = value
    raw_dirs = parsed.get("dirRhashes")
    dir_rhashes: dict[str, str] | None = None
    if raw_dirs is not None:
        if not isinstance(raw_dirs, dict) or not raw_dirs:
            return {}, {}, None, None, "dirRhashes 字段形态不合"
        for key, value in raw_dirs.items():
            if not isinstance(key, str) or not isinstance(value, str):
                return {}, {}, None, None, "dirRhashes 条目形态不合"
            if dir_rhashes is None:
                dir_rhashes = {}
            dir_rhashes[key] = value
    catalog, catalog_err = catalog_from_payload(parsed.get(CATALOG_KEY))
    if catalog_err is not None:
        return {}, {}, None, None, catalog_err
    return fingerprints, aliases, dir_rhashes, catalog, None


def _resolve_alias_source(path: str, aliases: dict[str, str], *, limit: int = 16) -> str:
    """别名链归位:一直找到**真正持有切片行**的那枚路径(A→B 之后 B→C 的那条链)。

    链长有界且环路自停:坏档里出现 A→B→A 这种自指时,原样返回当前节点而不是死循环。
    """
    seen = {path}
    current = path
    while current in aliases and len(seen) <= limit:
        current = aliases[current]
        if current in seen:
            break
        seen.add(current)
    return current


def _parse_retention_days(raw: str | None) -> int | None:
    """解析索引保留期配置(P0-8 第十一批,2026-11-23)。

    API 侧第九批已开 `retentionDays` 口,但本侧此前从不传 ⇒ 每条索引都落 API
    的默认语义,那个口等于不存在。本函数只做一件事:把"环境里写了什么"译成
    "要不要发这个字段"。

    失效方向必须朝"不发"而不是"发 0":
      · 空串 / 空白 / 非整数 / 负数 ⇒ `None`(不发该字段,交 API 默认上限);
      · `0` 也 ⇒ `None` —— 0 天保留期意味着索引写完即失效,调用方以为在建索引、
        实际在建一堆马上被清掉的行。既然"没配"和"配成 0"在效果上都等于不发,
        就不必让它们走两条不同的分支(多一条分支就多一处可能漂的语义);
      · 正整数 ⇒ 原样返回(是否长期保留由用户显式写大数决定,这里不设上限)。
    """
    if raw is None:
        return None
    text = raw.strip()
    if not text:
        return None
    try:
        value = int(text)
    except (TypeError, ValueError):
        return None
    return value if value > 0 else None


CODEBASE_INDEX_RETENTION_DAYS_ENV = "CODEBASE_INDEX_RETENTION_DAYS"


def collect_import_edges(
    root: Path, rel_paths: "list[str] | tuple[str, ...]"
) -> list[dict[str, Any]]:
    """从文件正文抽导入边(P0-8 第七批,2026-11-23)。

    为什么不在 apps/api 侧重写一份 import 正则:那会是第二份判据(§0.6),两处一漂就
    出现"边表与符号图对不上"的静默分叉。这里只做"读文本 + 调既有抽取"——
    import 的正则与名字拆分留在 `core.code_symbol_graph` 一处。

    读不到的文件直接跳过(不抛):索引流程本身已有独立的读失败处理,边是**附加**产物,
    不应因为某个文件读失败而让整批写入失败。
    """
    texts: dict[str, str] = {}
    for rel in rel_paths:
        try:
            texts[rel] = (root / rel).read_text(encoding="utf-8", errors="ignore")
        except (OSError, ValueError):
            continue
    if not texts:
        return []
    graph = code_symbol_graph.index_code(texts)
    return [
        {"filePath": s.file, "name": s.name, "line": s.line}
        for s in graph.symbols
        if s.kind == "import"
    ]


class CodebaseIndexer:
    """代码库语义索引器。

    流程:
    1. 扫描仓库 → 收集代码文件
    2. 每个文件用 tree-sitter AST 切片(降级为固定行数切片)
    3. 批量调 llm_gateway.embed() 生成 1536 维向量
    4. 通过 API 端点 POST /api/v1/codebase/index 写入数据库
    """

    def __init__(self) -> None:
        self._tree_sitter_available = self._check_tree_sitter()
        self._api_base_url = os.environ.get(
            "API_SERVICE_URL", "http://localhost:8801"
        ).rstrip("/")
        #: 文件/符号目录进程内缓存(2026-11-06):键 = 快照文件路径,值 =
        #: (mtime_ns, 字节数, 目录)。快照一被重写这两个量就变 ⇒ 自动失效;
        #: 上限 8 份(多仓),超出按 FIFO 淘汰 —— 目录是只读派生数据,不存在陈旧可用。
        self._catalog_cache: dict[str, tuple[int, int, Catalog | None]] = {}

    def _internal_auth_headers(
        self,
        api_token: str | None,
        internal_user_id: str | None = None,
    ) -> dict[str, str]:
        """构造写入口鉴权头(2026-09-07 立)。

        优先级:
        1. api_token(用户 JWT,Bearer 认证)——Web/会话链路显式传入时使用
        2. 内部服务通道 —— MCP 工具/服务端触发索引时使用,与 api 侧
           internal-service-token 中间件契约一致;经 internal_ticket 唯一出口构造,
           默认 ticket 档发票,显式 dual/legacy 档才同时发旧 x-internal-service-token
           (主体 = internal_user_id,scope='codebase-index')。
        两者皆无 → 空 headers(写入会被 401 拒绝,调用方按错误降级处理)。

        票与常驻密钥互不替代:默认 ticket 档下只要有 JWT_SECRET 就能发票,
        不再把 AI_CALLBACK_SECRET 当"能否走内部通道"的前提。
        """
        if api_token:
            return {"Authorization": f"Bearer {api_token}"}
        if not internal_user_id or not re.fullmatch(r"[a-zA-Z0-9-]{1,128}", internal_user_id):
            return {}
        secret = os.environ.get("AI_CALLBACK_SECRET", "").strip()
        headers = internal_service_headers(
            internal_user_id, "codebase-index", legacy_token=secret
        )
        if INTERNAL_TICKET_HEADER not in headers and INTERNAL_TOKEN_HEADER not in headers:
            return {}
        return headers

    def _check_tree_sitter(self) -> bool:
        """检查 tree-sitter 是否可用。"""
        try:
            import tree_sitter  # noqa: F401
            import tree_sitter_language_pack  # noqa: F401
            return True
        except ImportError:
            logger.info(
                "tree-sitter 未安装,代码切片将降级为正则模式。"
                "安装依赖:pip install tree-sitter tree-sitter-language-pack"
            )
            return False

    def _get_parser(self, language: str) -> Any:
        """获取 tree-sitter parser(语言不可用时返回 None)。"""
        if not self._tree_sitter_available:
            return None
        try:
            from tree_sitter import Language, Parser  # noqa: F401
            from tree_sitter_language_pack import get_language

            lang_map = {
                "typescript": "typescript",
                "tsx": "tsx",
                "javascript": "javascript",
                "jsx": "jsx",
                "python": "python",
                "go": "go",
                "rust": "rust",
                "java": "java",
                "c": "c",
                "cpp": "cpp",
                "csharp": "c_sharp",
                "ruby": "ruby",
                "php": "php",
            }
            ts_lang_name = lang_map.get(language)
            if not ts_lang_name:
                return None
            lang = get_language(ts_lang_name)
            parser = Parser()
            parser.language = lang
            return parser
        except Exception as e:
            logger.debug("获取 tree-sitter parser 失败(lang=%s): %s", language, e)
            return None

    # 符号节点类型 → (symbol_type, name_field)
    _SYMBOL_NODE_TYPES: dict[str, tuple[str, str]] = {
        # TypeScript / JavaScript
        "function_declaration": ("function", "name"),
        "function_signature": ("function", "name"),
        "method_definition": ("method", "name"),
        "class_declaration": ("class", "name"),
        "interface_declaration": ("interface", "name"),
        "type_alias_declaration": ("type", "name"),
        "enum_declaration": ("enum", "name"),
        "export_statement": ("module", "name"),
        # Python
        "function_definition": ("function", "name"),
        "class_definition": ("class", "name"),
        "decorated_definition": ("module", "name"),
        "method_declaration": ("method", "name"),
        "type_declaration": ("type", "name"),
        # Rust
        "function_item": ("function", "name"),
        "struct_item": ("class", "name"),
        "enum_item": ("enum", "name"),
        "trait_item": ("interface", "name"),
        "impl_item": ("method", "name"),
    }

    def _extract_symbol_name(self, node: Any, name_field: str) -> str | None:
        """从 AST 节点提取符号名。"""
        child = node.child_by_field_name(name_field)
        if child and child.text:
            return cast(str, child.text.decode("utf-8", errors="replace"))
        return None

    def _chunk_by_ast(self, content: str, language: str) -> list[CodeChunk]:
        """用 tree-sitter AST 切片代码。"""
        parser = self._get_parser(language)
        if not parser:
            return self._chunk_by_regex(content, language)

        try:
            tree = parser.parse(content.encode("utf-8"))
        except Exception as e:
            logger.debug("AST 解析失败(lang=%s): %s, 降级正则", language, e)
            return self._chunk_by_regex(content, language)

        content.splitlines()
        chunks: list[CodeChunk] = []

        def walk(node: Any) -> None:
            node_type = node.type
            if node_type in self._SYMBOL_NODE_TYPES:
                symbol_type, name_field = self._SYMBOL_NODE_TYPES[node_type]
                symbol_name = self._extract_symbol_name(node, name_field)
                start_line = node.start_point[0] + 1
                end_line = node.end_point[0] + 1
                # 提取切片内容
                start_idx = node.start_byte
                end_idx = node.end_byte
                chunk_content = content[start_idx:end_idx]
                chunk_content = _truncate(chunk_content)
                if chunk_content.strip():
                    chunks.append(CodeChunk(
                        file_path="",  # 由调用方填充
                        line_start=start_line,
                        line_end=end_line,
                        content=chunk_content,
                        language=language,
                        symbol_name=symbol_name,
                        symbol_type=symbol_type,
                    ))
                # 不再递归子节点(已捕获整个符号)
                return
            for child in node.children:
                walk(child)

        walk(tree.root_node)

        # 若 AST 未提取到任何符号,降级为正则
        if not chunks:
            return self._chunk_by_regex(content, language)

        return chunks[:MAX_CHUNKS_PER_FILE]

    # 正则符号模式(降级模式,按语言)
    _REGEX_PATTERNS: dict[str, list[tuple[str, "re.Pattern[str]", str]]] = {
        "python": [
            ("function", re.compile(r"^\s*(?:async\s+def|def)\s+(\w+)", re.MULTILINE), "def"),
            ("class", re.compile(r"^\s*class\s+(\w+)", re.MULTILINE), "class"),
        ],
        "typescript": [
            ("function", re.compile(r"^\s*(?:export\s+)?(?:async\s+)?function\s+(\w+)", re.MULTILINE), "function"),
            ("class", re.compile(r"^\s*(?:export\s+)?(?:abstract\s+)?class\s+(\w+)", re.MULTILINE), "class"),
            ("interface", re.compile(r"^\s*(?:export\s+)?interface\s+(\w+)", re.MULTILINE), "interface"),
            ("type", re.compile(r"^\s*(?:export\s+)?type\s+(\w+)", re.MULTILINE), "type"),
        ],
        "javascript": [
            ("function", re.compile(r"^\s*(?:export\s+)?(?:async\s+)?function\s+(\w+)", re.MULTILINE), "function"),
            ("class", re.compile(r"^\s*(?:export\s+)?class\s+(\w+)", re.MULTILINE), "class"),
        ],
        "go": [
            ("function", re.compile(r"^\s*func\s+(\w+)", re.MULTILINE), "func"),
            ("method", re.compile(r"^\s*func\s+\([^)]+\)\s+(\w+)", re.MULTILINE), "func"),
            ("type", re.compile(r"^\s*type\s+(\w+)", re.MULTILINE), "type"),
        ],
        "rust": [
            ("function", re.compile(r"^\s*(?:pub\s+)?(?:async\s+)?fn\s+(\w+)", re.MULTILINE), "fn"),
            ("class", re.compile(r"^\s*(?:pub\s+)?struct\s+(\w+)", re.MULTILINE), "struct"),
            ("interface", re.compile(r"^\s*(?:pub\s+)?trait\s+(\w+)", re.MULTILINE), "trait"),
            ("enum", re.compile(r"^\s*(?:pub\s+)?enum\s+(\w+)", re.MULTILINE), "enum"),
        ],
    }

    def _chunk_by_regex(self, content: str, language: str) -> list[CodeChunk]:
        """正则模式切片(降级方案)。

        先尝试按符号定义行切片(函数/类/接口),若无匹配则按固定行数切片。
        """
        lines = content.splitlines()
        chunks: list[CodeChunk] = []

        # 尝试符号级正则切片
        patterns = self._REGEX_PATTERNS.get(language, [])
        if patterns:
            symbol_starts: list[tuple[int, str, str]] = []  # (line_idx, symbol_name, symbol_type)
            for symbol_type, pattern, _ in patterns:
                for m in pattern.finditer(content):
                    sym_name = m.group(1)
                    line_idx = content.count("\n", 0, m.start())
                    symbol_starts.append((line_idx, sym_name, symbol_type))

            if symbol_starts:
                symbol_starts.sort(key=lambda x: x[0])
                for i, (start_idx, sym_name, sym_type) in enumerate(symbol_starts):
                    end_idx = (
                        symbol_starts[i + 1][0] - 1
                        if i + 1 < len(symbol_starts)
                        else len(lines) - 1
                    )
                    if end_idx < start_idx:
                        end_idx = start_idx
                    chunk_lines = lines[start_idx : end_idx + 1]
                    chunk_content = "\n".join(chunk_lines)
                    chunk_content = _truncate(chunk_content)
                    if chunk_content.strip():
                        chunks.append(CodeChunk(
                            file_path="",
                            line_start=start_idx + 1,
                            line_end=end_idx + 1,
                            content=chunk_content,
                            language=language,
                            symbol_name=sym_name,
                            symbol_type=sym_type,
                        ))
                if chunks:
                    return chunks[:MAX_CHUNKS_PER_FILE]

        # 最终降级:固定行数切片(100 行/片,50 行重叠)
        total_lines = len(lines)
        if total_lines == 0:
            return []
        step = FIXED_CHUNK_LINES - FIXED_CHUNK_OVERLAP
        for start in range(0, total_lines, step):
            end = min(start + FIXED_CHUNK_LINES, total_lines)
            chunk_lines = lines[start:end]
            chunk_content = "\n".join(chunk_lines)
            chunk_content = _truncate(chunk_content)
            if chunk_content.strip():
                chunks.append(CodeChunk(
                    file_path="",
                    line_start=start + 1,
                    line_end=end,
                    content=chunk_content,
                    language=language,
                    symbol_name=None,
                    symbol_type="fixed",
                ))
            if end >= total_lines:
                break
        return chunks[:MAX_CHUNKS_PER_FILE]

    def collect_code_files_with_provenance(
        self, root: Path
    ) -> tuple[list[tuple[Path, str]], EnumerationProvenance, IgnorePruneReport]:
        """扫描仓库收集代码文件,并**把这一趟用了哪条通道带回来**。

        V75 判据 4:本方法是懒索引护栏(`MAX_FILES_PER_INDEX`)唯一的分母来源,也是
        `index_repository` 唯一的枚举入口 —— 枚举语义只许住在
        `rg_fallback_parity.enumerate_code_files` 一处,这里只做两件事:
        「相对 posix 路径 → (绝对 Path, language)」的还原,以及**枚举之后**过一遍
        `ignore_rules`(P84,2026-11-01)。

        为什么 ignore 剪枝必须挂在**枚举之后**而不是塞进 rg 参数:`ignore_rules` 是
        单一判定层,骨架装配(`repo_tree_render`)与索引面共用它 ⇒ 两通道(ripgrep /
        Python 遍历)对 ignore 的判断在结构上不可能不一致,不靠事后对账追。
        "跟踪但被 `.gitignore` 覆盖"这一型的取舍口径写在 `apply_index_ignore_rules`
        的 docstring 里(**默认保留并点名**,理由在那一处)。

        降级不静默:rg 通道跑了但坏了时,`provenance.degraded_reason` /
        `fallback_detail` 带原委,由 `index_repository` 透出到 `IndexResult` 上,
        所以"这次索引走的是 ripgrep 还是回退遍历"在响应里看得见,不必翻日志。
        剪枝同样不静默:剪了多少、谁判的、哪些被保留,全部落在第三个返回值上。
        """
        rel_paths, prov = _rgp.enumerate_code_files(
            root,
            ignored_dirs=_IGNORED_DIRS,
            suffixes=tuple(_EXT_TO_LANG),
            max_files=MAX_FILES_PER_INDEX,
        )
        kept_paths, ignore_report = apply_index_ignore_rules(rel_paths, root)
        collected: list[tuple[Path, str]] = []
        for rel in kept_paths:
            fname = rel.rsplit("/", 1)[-1]
            lang = _EXT_TO_LANG.get(os.path.splitext(fname)[1].lower())
            if not lang:
                # 枚举出口按 suffixes 白名单收过,理论上到不了这里;真到了就是两通道
                # 对扩展名的判定漂移了 —— 宁可丢这一条也不得给索引塞一个未知语言切片。
                logger.warning("枚举出口返回了白名单外的扩展名,已跳过: %s", rel)
                continue
            collected.append((root / Path(*rel.split("/")), lang))
        if prov.saturated:
            # 护栏分母的诚实性:触顶判定与"索引到多少文件"必须是**同一条枚举**上的三个数,
            # 而且要说清 N 是下界(被剪掉的不算进分母、也不从分母里抹掉)。不写这一句,
            # "索引进 2000 条 < 上限 5000"会被读成"整仓索引好了"。
            ignore_report.errors.append(
                f"枚举触顶:本轮量到 {prov.counted} 条(= 上限 MAX_FILES_PER_INDEX="
                f"{MAX_FILES_PER_INDEX},下界,真仓更大)、剪掉 {ignore_report.files_ignored} 条、"
                f"索引进 {len(collected)} 条 ⇒ 本轮索引面是静默子集;"
                "两通道触顶时各按自己的遍历序收手,换通道不保证同一个子集,"
                "要全仓请对子目录显式调用 index_codebase"
            )
        return collected, prov, ignore_report

    def _collect_code_files(self, root: Path) -> list[tuple[Path, str]]:
        """扫描仓库,收集代码文件 → [(file_path, language), ...]。

        本体已收口到 `collect_code_files_with_provenance`(V75):护栏分母与索引分母
        必须是同一个数,所以这里只剥掉 provenance 与剪枝回执,不保留第二份遍历实现。
        """
        collected, _prov, _ignore = self.collect_code_files_with_provenance(root)
        return collected

    async def _generate_embeddings_batch(
        self, chunks: list[CodeChunk]
    ) -> int:
        """批量生成 embedding,返回成功向量化的数量。"""
        vectorized = 0
        for i in range(0, len(chunks), EMBEDDING_BATCH_SIZE):
            batch = chunks[i : i + EMBEDDING_BATCH_SIZE]
            tasks = [
                llm_gateway.embed(c.content[:MAX_CHUNK_CHARS])
                for c in batch
            ]
            try:
                embeddings = await asyncio.gather(*tasks, return_exceptions=True)
                for j, emb in enumerate(embeddings):
                    if isinstance(emb, list) and len(emb) == 1536:
                        batch[j].embedding = emb
                        batch[j].embedding_provider = "remote"
                        vectorized += 1
                    elif isinstance(emb, Exception):
                        # G7 本地回落档:远端失败(离线/欠费/限流)不再让向量面整批落空,
                        # 降级为本地确定性哈希向量并如实标注来源(local-hash)。
                        # 本模块的 `llm_gateway` 是**单例**(from ..core.llm_gateway import
                        # llm_gateway),embed_local_fallback / LOCAL_EMBEDDING_PROVIDER
                        # 都是它的成员 —— 别写成模块级访问(那会 AttributeError 被下面
                        # except 吞成"批量 embedding 失败",回落档看起来写了却从未生效)。
                        fallback = llm_gateway.embed_local_fallback(
                            batch[j].content[:MAX_CHUNK_CHARS]
                        )
                        batch[j].embedding = fallback
                        batch[j].embedding_provider = llm_gateway.LOCAL_EMBEDDING_PROVIDER
                        vectorized += 1
                        logger.debug(
                            "embedding 远端失败,已落本地回落档(chunk %s): %s",
                            batch[j].file_path,
                            emb,
                        )
            except Exception as e:
                logger.warning("批量 embedding 失败: %s", e)
        return vectorized

    async def _write_to_api(
        self,
        repo_id: str,
        chunks: list[CodeChunk],
        api_token: str | None = None,
        internal_user_id: str | None = None,
        *,
        root: Path | None = None,
    ) -> dict[str, Any]:
        """通过 API 端点写入切片到数据库。

        `root`(P0-8 第七批):整仓索引档传仓库根,本方法据此按批次内文件清单现读正文、
        调 `collect_import_edges` 产出导入边一并上传。**单文件索引档刻意不传** ——
        该档的 `file_path` 是 `path.name`(basename),与切片自己都不是同一口径,
        若照样产边会造出一批"路径与切片对不上"的边行,比没有边更糟。
        """
        import httpx

        url = f"{self._api_base_url}/api/v1/codebase/index"
        imports = (
            collect_import_edges(root, sorted({c.file_path for c in chunks}))
            if root is not None
            else []
        )
        payload: dict[str, Any] = {
            "repoId": repo_id,
            "chunks": [
                {
                    "filePath": c.file_path,
                    "lineStart": c.line_start,
                    "lineEnd": c.line_end,
                    "content": c.content,
                    "language": c.language,
                    "symbolName": c.symbol_name,
                    "symbolType": c.symbol_type,
                    "embeddingProvider": c.embedding_provider,
                    "embedding": c.embedding,
                }
                for c in chunks
            ],
        }
        if imports:
            payload["imports"] = imports
        # P0-8 第十一批:保留期透传。仅当环境里给了合法正整数才发这个字段 ——
        # 未配置即不发(交 API 默认上限),而不是发 null 冒充"永不失效"。
        retention_days = _parse_retention_days(
            os.environ.get(CODEBASE_INDEX_RETENTION_DAYS_ENV)
        )
        if retention_days is not None:
            payload["retentionDays"] = retention_days
        # 2026-10-03 数据出域合规整改:**必须**把 internal_user_id 传进鉴权头,
        # 否则 X-User-Id 不会发出,api 侧取不到 req.userId → 拒绝写入无归属的索引
        # (codebase_chunks 存用户代码明文,无主行是该整改要消除的东西)。
        headers = self._internal_auth_headers(api_token, internal_user_id)

        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(url, json=payload, headers=headers)
            if resp.status_code >= 400:
                raise RuntimeError(
                    f"API 写入失败 HTTP {resp.status_code}: {resp.text[:200]}"
                )
            return cast(dict[str, Any], resp.json())

    async def fetch_rebuild_candidates(
        self,
        *,
        max_age_days: int = 30,
        limit: int = 50,
        api_token: str | None = None,
        internal_user_id: str | None = None,
    ) -> list[dict[str, Any]]:
        """读 API 侧的重建候选清单(P0-8 第十四批装车,2026-11-23)。

        为什么放在 indexer 里:候选清单在 API(纯判据 + 归属过滤),而"能重建"的前提
        (`repoId → localPath`)在第十二批的登记表里 —— 两样都在 API 侧;索引器要发起
        自动重建,就得先把清单取回来。透传 `internal_user_id` 是必须的:候选按归属隔离,
        没身份头只能取到空集(那是 fail-closed,不是"没有仓库需要重建")。

        失败抛 RuntimeError(不返回空列表):空列表与"读失败"在调用方必须分得开。
        """
        url = f"{self._api_base_url}/api/v1/codebase/rebuild-candidates"
        headers = self._internal_auth_headers(api_token, internal_user_id)
        params = {"maxAgeDays": int(max_age_days), "limit": int(limit)}
        import httpx

        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.get(url, params=params, headers=headers)
            if resp.status_code >= 400:
                raise RuntimeError(
                    f"重建候选读取失败 HTTP {resp.status_code}: {resp.text[:200]}"
                )
            body = resp.json()
        data = body.get("data") if isinstance(body, dict) else None
        items = data.get("candidates") if isinstance(data, dict) else None
        return list(items) if isinstance(items, list) else []

    async def auto_rebuild_once(
        self,
        *,
        max_age_days: int = 30,
        api_token: str | None = None,
        internal_user_id: str | None = None,
    ) -> dict[str, Any]:
        """跑一轮自动重建:取候选 → 按开关与预算逐仓索引。

        预算**只从环境读**(`CODEBASE_AUTO_REBUILD_MAX`),不接受调用方传 ——
        两处各定一个上限必然漂移,而这条线的上限就是钱。

        开关关着时返回 `{skipped: True, reason, candidates}`:把"没开"与"跑过了但没候选"
        在响应上分开。混合成"ran=0"会让运维以为自动重建在正常工作。
        """
        from .codebase_auto_rebuild import auto_rebuild_if_enabled

        candidates = await self.fetch_rebuild_candidates(
            max_age_days=max_age_days,
            api_token=api_token,
            internal_user_id=internal_user_id,
        )
        out = await auto_rebuild_if_enabled(
            self,
            candidates,
            api_token=api_token,
            internal_user_id=internal_user_id,
        )
        out["candidates_total"] = len(candidates)
        return out

    async def _delete_files_from_api(
        self,
        repo_id: str,
        file_paths: list[str],
        api_token: str | None = None,
        internal_user_id: str | None = None,
    ) -> int | None:
        """批量删除已消失文件的旧切片(Merkle 增量同步,2026-09-07 立)。

        Returns:
            实际删除的切片数;端点不存在(旧版 api)时静默返回 0。
            删除**失败**返回 None(与"成功删了 0 条"必须分得开:AIS-027 ——
            删失败的路径必须留在快照里,下轮 `prev - new` 才会重试)。
        """
        if not file_paths:
            return 0
        import httpx

        url = f"{self._api_base_url}/api/v1/codebase/repo/{repo_id}/files"
        # 2026-10-03:同写入路径,删除面也必须带归属(否则能删别人的索引)
        headers = self._internal_auth_headers(api_token, internal_user_id)
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                resp = await client.request(
                    "DELETE", url, json={"filePaths": file_paths}, headers=headers
                )
                if resp.status_code >= 400:
                    logger.warning(
                        "删除幽灵文件切片失败 HTTP %d: %s", resp.status_code, resp.text[:200]
                    )
                    return None
                data = resp.json()
                inner = data.get("data", data) if isinstance(data, dict) else {}
                return int(inner.get("deleted", 0))
        except Exception as e:
            logger.warning("删除幽灵文件切片异常: %s", e)
            return None

    @staticmethod
    def _hashes_to_commit(
        new_hashes: dict[str, str],
        *,
        failed_batches: list[list[CodeChunk]] | None = None,
        prev_hashes: dict[str, str] | None = None,
        deleted_paths: list[str] | None = None,
        deletion_failed: bool = False,
    ) -> dict[str, str]:
        """AIS-027:返回本轮**真正已索引**的 hash 集合,而不是磁盘现状本身。

        两类失败必须与"已索引"状态分离,否则下轮按 hash 判 unchanged 永不重试:
        - 写库批次失败:该批次涉及的真实文件从快照剔除 ⇒ 下轮无旧 hash,按新增/变更重做;
        - 删除失败:被删路径保留上轮 hash ⇒ 下轮 `prev - new` 仍把它算进 deleted_paths 重试。
        """
        failed_rels: set[str] = set()
        for batch in failed_batches or []:
            for chunk in batch:
                rel = getattr(chunk, "file_path", "") or ""
                if rel in new_hashes:
                    failed_rels.add(rel)
        committed = {rel: h for rel, h in new_hashes.items() if rel not in failed_rels}
        if deletion_failed:
            for rel in deleted_paths or []:
                old = (prev_hashes or {}).get(rel)
                if old is not None:
                    committed.setdefault(rel, old)
        return committed

    # ==========================================================================
    # Merkle 快照持久化(2026-09-07 立)
    # ==========================================================================

    def _snapshot_path(self, repo_id: str, root: Path) -> Path:
        """快照文件路径:repo_id + 仓库绝对路径共同决定(同 repo_id 不同路径互不污染)。"""
        path_key = hashlib.sha256(str(root).encode()).hexdigest()[:12]
        return _MERKLE_SNAPSHOT_DIR / f"{repo_id}-{path_key}.merkle.json"

    def _load_snapshot_read(self, repo_id: str, root: Path) -> SnapshotRead:
        """读上轮 Merkle 快照,并**把"这份档能不能自证"一起带回来**。

        旧口径是"读不动/形态不合 ⇒ 返回空 dict",后果有两格都是安静的:
        ① 本轮退化成全量重索引(白烧 embedding),响应里看不出来;
        ② 更要紧的是 `deleted_paths = prev - new` 的分母也变成空 ⇒ **幽灵切片永不清理**,
           而端上读到的仍是"增量同步完成"。
        取证对齐目标:Qoder 读回快照时逐字段校验并**拒绝截断文件**(T9 §4.2-1,该格 Trae 未见同等出口)。
        本仓在此之上多一条:除声明的 `fileCount` 外,还要用 `files` **重算 merkleRoot** 与档内值对,
        所以"尾巴被削掉但字节数恰好凑得上"这一型也判得出来。
        """
        path = self._snapshot_path(repo_id, root)
        try:
            raw = path.read_bytes()
        except FileNotFoundError:
            return SnapshotRead({}, SNAPSHOT_STATE_ABSENT)
        except OSError as e:
            return SnapshotRead({}, SNAPSHOT_STATE_CORRUPT, f"快照读不动: {type(e).__name__}")
        # 形态自识别(T12 缺口表 #8,2026-11-01):文件头是 gzip 魔数 ⇒ 解压;否则按明文走原路径。
        # 旧明文档完全兼容:不迁移、不报错,读侧双形态都认,开关只影响写。
        if _is_gzip_compressed(raw):
            try:
                text = gzip.decompress(raw).decode("utf-8")
            except Exception as e:
                # 解压失败/截断 ⇒ 判坏档并写明原委,**绝不 crash、也绝不静默当"无快照"**
                #(§0.3:把"判过"写成"没判"与"没判"写成"判过"同样不可 —— 这里若当 ABSENT,
                # 幽灵切片就永不清理)。魔数命中却解不开,几乎只有截断/损坏一种原委。
                return SnapshotRead(
                    {},
                    SNAPSHOT_STATE_CORRUPT,
                    f"gzip 解压失败(档被截断或损坏): {type(e).__name__}: {str(e)[:120]}",
                )
        else:
            try:
                text = raw.decode("utf-8")
            except UnicodeDecodeError as e:
                # 既非 gzip 也非合法 UTF-8 ⇒ 谁也不认,判坏档出原委(原先这一格会 crash 出去)。
                return SnapshotRead(
                    {},
                    SNAPSHOT_STATE_CORRUPT,
                    f"快照既非 gzip 也非合法 UTF-8 明文: {str(e)[:120]}",
                )
        try:
            parsed = json.loads(text)
        except Exception as e:
            return SnapshotRead({}, SNAPSHOT_STATE_CORRUPT, f"JSON 解析失败: {str(e)[:120]}")
        if not isinstance(parsed, dict):
            return SnapshotRead({}, SNAPSHOT_STATE_CORRUPT, "顶层不是对象")
        files = parsed.get("files")
        if not isinstance(files, dict) or not all(
            isinstance(k, str) and isinstance(v, str) for k, v in files.items()
        ):
            return SnapshotRead({}, SNAPSHOT_STATE_CORRUPT, "files 字段形态不合")
        version = parsed.get("schemaVersion")
        fingerprints, aliases, prev_dirs, prev_catalog, extras_err = _snapshot_extras(parsed)
        if extras_err is not None:
            # 附加表形态坏 ⇒ 判坏档而不是"当没有":别名一丢,那条"行仍在源路径下"的记录
            # 就没了 ⇒ 下一轮会把源路径当"已删除"去清切片,改名后的文件从索引里静默消失。
            return SnapshotRead({}, SNAPSHOT_STATE_CORRUPT, extras_err)
        if version is None:
            # v1 老档:内容可用,但**没有自证凭据**。判 legacy,不冒充 ok。
            return SnapshotRead(
                cast(dict[str, str], files),
                SNAPSHOT_STATE_LEGACY,
                "旧版档无 schemaVersion/fileCount ⇒ 坏档无法自证,本轮起按 v2 重写",
                fingerprints,
                aliases,
                prev_dirs,
                prev_catalog,
            )
        if version != SNAPSHOT_SCHEMA_VERSION:
            return SnapshotRead({}, SNAPSHOT_STATE_CORRUPT, f"schemaVersion={version!r} 不在认得的档位里")
        declared_count = parsed.get("fileCount")
        if not isinstance(declared_count, int) or declared_count != len(files):
            return SnapshotRead(
                {},
                SNAPSHOT_STATE_TRUNCATED,
                f"声明 fileCount={declared_count!r} 与实际 {len(files)} 条不符 ⇒ 判截断",
            )
        declared_root = parsed.get("merkleRoot")
        recomputed = _merkle_root(files)
        if not isinstance(declared_root, str) or declared_root != recomputed:
            return SnapshotRead(
                {},
                SNAPSHOT_STATE_TRUNCATED,
                "merkleRoot 与 files 重算值不符 ⇒ 档被改写过或尾部缺失",
            )
        return SnapshotRead(
            cast(dict[str, str], files),
            SNAPSHOT_STATE_OK,
            None,
            fingerprints,
            aliases,
            prev_dirs,
            prev_catalog,
        )

    def _snapshot_blocks_replace(self, path: Path) -> bool:
        """空快照可以换成新的。非空损坏、解不开或根不是对象时不能覆盖。"""
        if not path.is_file():
            return False
        try:
            raw = path.read_bytes()
        except OSError:
            return True
        if raw.strip() == b"":
            return False
        if raw[:2] == b"\x1f\x8b":
            try:
                text = gzip.decompress(raw).decode("utf-8")
            except (OSError, UnicodeDecodeError, EOFError):
                return True
        else:
            try:
                text = raw.decode("utf-8")
            except UnicodeDecodeError:
                return True
        try:
            parsed = json.loads(text)
        except ValueError:
            return True
        return not isinstance(parsed, dict)

    def _save_snapshot(
        self,
        repo_id: str,
        root: Path,
        file_hashes: dict[str, str],
        *,
        fingerprints: dict[str, str] | None = None,
        aliases: dict[str, str] | None = None,
        dir_rhashes: dict[str, str] | None = None,
        catalog: Catalog | None = None,
    ) -> None:
        """持久化本轮快照(原子写:先写逐轮唯一的临时件,再 replace 落位)。

        `fingerprints` / `aliases` 是**附加输入**(P85):前者供下一轮判近同改名,
        后者记录"精确改名后行仍留在源路径下"这件事。`dir_rhashes` 是目录级递归前像
        (T12 缺口表 #1,2026-11-01),供下一轮做整枝比对与整枝搬家识别。
        `catalog` 是文件/符号目录(2026-11-06),供本地检索腿与"增量只重建变化文件"
        的目录维护。四者都不参与 `files` 的自证,所以旧版读侧只是不认这几枚键,
        不会把档判坏;`catalog=None` 时该键缺席(不写空目录冒充"查过了")。
        """
        tmp: Path | None = None
        try:
            _MERKLE_SNAPSHOT_DIR.mkdir(parents=True, exist_ok=True)
            path = self._snapshot_path(repo_id, root)
            if self._snapshot_blocks_replace(path):
                logger.warning("Merkle 快照损坏,不能把它覆盖成新快照: %s", path)
                return
            tmp = path.with_name(f"{path.name}.{os.getpid()}-{uuid.uuid4().hex[:8]}.tmp")
            payload: dict[str, Any] = {
                "schemaVersion": SNAPSHOT_SCHEMA_VERSION,
                "merkleRoot": _merkle_root(file_hashes),
                "fileCount": len(file_hashes),
                "files": file_hashes,
                "simhashes": dict(fingerprints or {}),
                "aliases": dict(aliases or {}),
            }
            if dir_rhashes is not None:
                payload["dirRhashes"] = dict(dir_rhashes)
            if catalog is not None:
                payload[CATALOG_KEY] = catalog.to_payload()
            # 压缩层只包 IO(T12 缺口表 #8,2026-11-01):payload 结构与自证判据一字不动,
            # 只在落盘前把 JSON 字节 gzip 一道;关闭时逐字节保持明文现状。
            text = json.dumps(payload, ensure_ascii=False, indent=0)
            if _snapshot_compress_enabled():
                tmp.write_bytes(gzip.compress(text.encode("utf-8")))
            else:
                tmp.write_text(text, encoding="utf-8")
            tmp.replace(path)
            tmp = None
        except Exception as e:
            # 快照写失败不阻断本轮(下轮退化为全量索引),但**必须出声**:
            # 安静退化会让"这仓有索引"和"没有"在响应上长得一模一样(§0.3)。
            # 实测:八路并发写同一仓时,Windows 的瞬时文件锁会挡下其中一路的 replace。
            logger.warning("保存 Merkle 快照失败(%s): %s ⇒ 下轮退化为全量索引", repo_id, e)
        finally:
            # 落地失败也不能把临时件留在盘上:留在 snaps 目录里会被下一轮的 glob 误认成档案。
            if tmp is not None:
                try:
                    tmp.unlink(missing_ok=True)
                except OSError as cleanup_error:  # pragma: no cover - 锁仍未放
                    logger.warning("快照临时件清不掉 %s: %s", tmp, cleanup_error)

    # ==========================================================================
    # 文件/符号目录读取与"仅目录重建"(2026-11-06)
    # ==========================================================================

    def load_catalog(self, repo_id: str, root: Path) -> Catalog | None:
        """读某仓当前的目录(按快照 mtime/size 失效的进程内缓存;缺席返回 None)。"""
        snapshot_path = self._snapshot_path(repo_id, root)
        try:
            stat = snapshot_path.stat()
        except OSError:
            return None
        key = str(snapshot_path)
        cached = self._catalog_cache.get(key)
        if cached is not None and cached[0] == stat.st_mtime_ns and cached[1] == stat.st_size:
            return cached[2]
        snapshot = self._load_snapshot_read(repo_id, root)
        catalog = snapshot.catalog
        while len(self._catalog_cache) >= 8 and key not in self._catalog_cache:
            self._catalog_cache.pop(next(iter(self._catalog_cache)), None)
        self._catalog_cache[key] = (stat.st_mtime_ns, stat.st_size, catalog)
        return catalog

    def rebuild_catalog(self, repo_path: str, repo_id: str | None = None) -> IndexResult:
        """只重建文件/符号目录(零 embedding、零远端调用)。

        用途:旧快照没有目录(本能力上线前的档)、或目录被判缺席时的**本地补齐**。
        只收录"盘上内容与快照逐字一致"的文件 —— 已漂移的文件本轮**不收录并点名**,
        因为把新符号挂在旧 hash 上等于同一份档自相矛盾(该走 refresh 重算那些文件)。

        磁盘上的文件才是符号的真相:快照里有、盘上没了的文件不进目录(它已失效)。
        """
        root = Path(repo_path).resolve()
        root_kind = classify_fs_path(root)
        if root_kind != "dir":
            return IndexResult(
                repo_id=repo_id or "",
                errors=[f"仓库路径读不到或不是目录,不能重建目录: {repo_path}"],
            )
        repo_id = repo_id or _default_repo_id(root)
        snapshot = self._load_snapshot_read(repo_id, root)
        result = IndexResult(repo_id=repo_id)
        result.snapshot_state = snapshot.state
        result.snapshot_detail = snapshot.detail
        if snapshot.state not in (SNAPSHOT_STATE_OK, SNAPSHOT_STATE_LEGACY):
            result.errors.append(
                f"快照档 {snapshot.state} 不可用 ⇒ 无基准可挂目录;请先 index_repository(incremental=True) 或 refresh"
            )
            return result

        files, _prov, ignore_report = self.collect_code_files_with_provenance(root)
        result.files_scanned = len(files)
        result.files_ignored = ignore_report.files_ignored
        result.ignored_by = ignore_report.ignored_by
        entries: dict[str, FileEntry] = {}
        for file_path, language in files:
            rel_path = str(file_path.relative_to(root)).replace("\\", "/")
            if rel_path not in snapshot.files:
                result.errors.append(f"{rel_path}: 不在快照里(索引未收录)⇒ 本轮目录不含它")
                continue
            digest, read_error = file_index_digest(file_path)
            if read_error is not None:
                result.errors.append(f"{rel_path}: 读盘失败({read_error})⇒ 本轮目录不含它")
                continue
            if digest != snapshot.files[rel_path]:
                result.errors.append(
                    f"{rel_path}: 内容已漂移(与快照不一致)⇒ 本轮目录不含它,先 refresh 重算"
                )
                continue
            if digest is None:
                entries[rel_path] = FileEntry(rel_path, language, ())
                continue
            try:
                if file_path.suffix.lower() in _DOC_EXTS:
                    # 文档无 AST 符号:保留文件级条目,不抽取正文(那是有 embedding 成本的事)
                    entries[rel_path] = FileEntry(rel_path, language, ())
                else:
                    text = file_path.read_text(encoding="utf-8", errors="replace")
                    chunks = self._chunk_by_ast(text, language)
                    entries[rel_path] = entry_from_chunks(
                        rel_path,
                        language,
                        chunks,
                        exclude_symbol_types=SUMMARY_SYMBOL_TYPES,
                    )
            except Exception as e:  # noqa: BLE001 - 单文件失败记 error 续批
                result.errors.append(f"{rel_path}: 目录派生失败: {e}")

        catalog = Catalog(files=entries, aliases=dict(snapshot.aliases), complete=True)
        self._save_snapshot(
            repo_id,
            root,
            snapshot.files,
            fingerprints=snapshot.fingerprints,
            aliases=snapshot.aliases,
            dir_rhashes=snapshot.dir_rhashes,
            catalog=catalog,
        )
        result.files_indexed = len(entries)
        return result

    # ==========================================================================
    # 三层语义索引:模块层 + 架构层合成切片(2026-09-07 立,对齐 CodeBuddy)
    # ==========================================================================

    def _build_module_summary_chunks(
        self, rel_path: str, language: str, symbol_chunks: list[CodeChunk]
    ) -> CodeChunk | None:
        """模块层摘要切片:文件意图(头部 imports/常量)+ 符号清单。

        仅当文件符号切片数 ≥ MODULE_SUMMARY_MIN_CHUNKS 时生成
        (小文件其函数层切片已足够表达,摘要切片无检索收益)。
        """
        if len(symbol_chunks) < MODULE_SUMMARY_MIN_CHUNKS:
            return None
        symbols = [
            f"- {c.symbol_type}: {c.symbol_name} (L{c.line_start}-{c.line_end})"
            for c in symbol_chunks
            if c.symbol_name
        ]
        if not symbols:
            return None
        # 自包含语义摘要:符号清单 + 文件路径(利于 embedding 检索"模块是干什么的")
        content = (
            f"Module summary: {rel_path} ({language})\n"
            f"This module contains {len(symbols)} symbols:\n" + "\n".join(symbols)
        )
        content = _truncate(content)
        return CodeChunk(
            file_path=rel_path,
            line_start=1,
            line_end=max(c.line_end for c in symbol_chunks),
            content=content,
            language=language,
            symbol_name=Path(rel_path).name,
            symbol_type="module_summary",
        )

    def _build_architecture_summary_chunks(
        self, rel_paths: list[tuple[str, str, int]]
    ) -> list[CodeChunk]:
        """架构层摘要切片:每个含 ≥ARCH_SUMMARY_MIN_FILES 个源文件的目录一个合成切片。

        按文件实际父目录聚合(monorepo 下 apps/web 与 apps/api 是两个有意义
        的架构单元,按深度 1 聚合会把它们混成一团)。

        Args:
            rel_paths: [(rel_path, language, symbol_count), ...]
        Returns:
            架构摘要切片列表(symbol_type=architecture_summary)。
        """
        # 排序保证两路径逐字等值(增量轮 merged dict 插入序 ≠ 全量枚举序;§0.6 共用判据)
        by_dir: dict[str, list[str]] = {}
        for rel_path, _lang, sym_count in sorted(rel_paths):
            directory = rel_path.rsplit("/", 1)[0] if "/" in rel_path else "(root)"
            by_dir.setdefault(directory, []).append(f"{rel_path} ({sym_count} symbols)")

        chunks: list[CodeChunk] = []
        for directory, files in sorted(by_dir.items()):
            if len(files) < ARCH_SUMMARY_MIN_FILES:
                continue
            content = (
                f"Architecture summary: directory '{directory}'\n"
                f"Contains {len(files)} indexed source files:\n"
                + "\n".join(files[:200])
            )
            content = _truncate(content)
            chunks.append(
                CodeChunk(
                    file_path=f"{directory}/",
                    line_start=1,
                    line_end=1,
                    content=content,
                    language=None,
                    symbol_name=directory,
                    symbol_type="architecture_summary",
                )
            )
        return chunks

    async def index_repository(
        self,
        repo_path: str,
        repo_id: str | None = None,
        api_token: str | None = None,
        incremental: bool = True,
        internal_user_id: str | None = None,
    ) -> IndexResult:
        """同仓单飞行索引(租约层):后到的调用并到正在跑的那一轮,而不是各跑一遍。

        对齐取证目标 Qoder 的带租约串行协议(`startSync` 拿 token、期间 `refreshLock`、
        收尾 `endSync` 必须见 `released`;T9 §4.2-5)。本仓此前**根本没有这一层**:
        懒索引闸门与 `index_codebase` 工具两条路都会发起整仓索引,同一仓并发时
        每轮都实打实花一遍 embedding,还会抢同一枚临时快照文件名。

        三条不安静失效的方向:
        - 并进去的那轮在响应上写 `lockState=coalesced-waited`,统计与那一轮同源;
        - 等过窗口仍没跑完 ⇒ 返回 `over-window` 且 `errors` 点名"本轮未开工",
          `files_indexed=0` 绝不被读成"没东西可索引"(§0.3);
        - 租约只在**在飞期间**合并,跑完即摘 ⇒ 不做"结果缓存",不存在拿到陈旧结果的通道。
        """
        key = f"{repo_id or '-'}|{Path(repo_path).resolve()}"
        running = _INDEX_LEASES.get(key)
        if running is not None and not running.done():
            wait_s = _lease_wait_seconds()
            try:
                shared = await asyncio.wait_for(asyncio.shield(running), timeout=wait_s)
            except TimeoutError:
                refused = IndexResult(repo_id=repo_id or "")
                refused.lock_state = INDEX_LEASE_OVER_WINDOW
                refused.lock_detail = f"等待同仓在飞轮次超过 {wait_s}s"
                refused.errors.append(
                    f"同仓索引正在飞行中({key})⇒ 本轮未开工,files_indexed=0 不得读成「没东西可索引」;"
                    "可调 IHUI_INDEX_LEASE_WAIT_S 或稍后重试"
                )
                return refused
            joined = copy.copy(shared)
            joined.errors = list(shared.errors)
            joined.lock_state = INDEX_LEASE_COALESCED
            joined.lock_detail = "本轮并入了先起跑的同仓索引,统计与那一轮同源"
            joined.errors.append(joined.lock_detail)
            return joined

        task = asyncio.create_task(
            self._index_repository_unleased(
                repo_path,
                repo_id=repo_id,
                api_token=api_token,
                incremental=incremental,
                internal_user_id=internal_user_id,
            )
        )
        _INDEX_LEASES[key] = task

        def _release(done: "asyncio.Task[IndexResult]") -> None:
            if _INDEX_LEASES.get(key) is done:
                _INDEX_LEASES.pop(key, None)

        task.add_done_callback(_release)
        try:
            out = await task
        finally:
            _release(task)
        out.lock_state = INDEX_LEASE_ACQUIRED
        return out

    async def _index_repository_unleased(
        self,
        repo_path: str,
        repo_id: str | None = None,
        api_token: str | None = None,
        incremental: bool = True,
        internal_user_id: str | None = None,
    ) -> IndexResult:
        """索引整个仓库(Merkle 增量同步,2026-09-07 起)。

        流程:
        1. 扫描仓库 → 计算每个代码文件的内容 sha256(Merkle 叶子);枚举后再过一遍 ignore 规则
           (P84;"跟踪但被忽略"默认保留并点名,口径见 `apply_index_ignore_rules`)
        2. 与上轮快照对比:未变文件零成本跳过(不切片/embedding/写入)
        3. 差集里先判改名(P85):同 content-hash ⇒ 不重嵌入、不清旧切片,行留在源路径下并
           记入快照别名;近同(汉明距离 ≤ 阈值)只作为候选报数,内容变过仍按变更重嵌入
        4. 其余变更文件重新切片 + embedding + 写入(indexChunks 自带先删旧后插新)
        5. 其余已删除文件 → DELETE /repo/:repoId/files 清除幽灵切片
        6. 三层语义索引:函数层(符号切片)+ 模块层 + 架构层(合成摘要切片)
        7. 持久化本轮快照(原子写;附指纹与改名别名)

        Args:
            repo_path: 仓库根目录绝对路径。
            repo_id: 仓库标识(为空时用路径 hash)。
            api_token: API JWT token(写入时鉴权用)。
            incremental: 是否启用 Merkle 增量(False 时全量重索引)。

        Returns:
            IndexResult 统计信息。
        """
        root = Path(repo_path).resolve()
        root_kind = classify_fs_path(root)
        if root_kind == "unread":
            return IndexResult(
                repo_id=repo_id or "",
                errors=[f"仓库路径读不到,不能把它说成不存在或不是目录: {repo_path}"],
            )
        if root_kind != "dir":
            return IndexResult(
                repo_id=repo_id or "",
                errors=[f"仓库路径不存在或不是目录: {repo_path}"],
            )

        if not repo_id:
            repo_id = _default_repo_id(root)

        result = IndexResult(repo_id=repo_id)
        files, traversal_prov, ignore_report = self.collect_code_files_with_provenance(root)
        result.files_scanned = len(files)
        # P84:剪枝回执随响应透出 —— "被剪"与"本来就没有"不许长得一样。
        result.files_ignored = ignore_report.files_ignored
        result.ignored_by = ignore_report.ignored_by
        result.files_tracked_ignored_kept = ignore_report.tracked_kept
        result.tracked_ignored_kept = ignore_report.tracked_kept_paths
        result.ignore_notes = ignore_report.errors
        # V75 判据 4:遍历出处与耗时随响应透出(降级不得只在日志里)。
        result.traversal_engine = traversal_prov.engine
        result.traversal_duration_s = traversal_prov.duration_s
        result.traversal_files_seen = traversal_prov.counted
        result.traversal_degraded_reason = traversal_prov.degraded_reason

        # --- Merkle 增量:计算本轮文件 hash 并与快照对比 ---
        snapshot = (
            self._load_snapshot_read(repo_id, root)
            if incremental
            else SnapshotRead({}, SNAPSHOT_STATE_SKIPPED)
        )
        prev_snapshot = snapshot.files
        prev_fingerprints = snapshot.fingerprints
        prev_aliases = snapshot.aliases if incremental else {}
        new_hashes: dict[str, str] = {}
        new_fingerprints: dict[str, str] = {}
        changed: list[tuple[Path, str, str]] = []  # [(abs_path, rel_path, language)]
        abs_by_rel: dict[str, Path] = {}
        lang_by_rel_input: dict[str, str] = {}
        for file_path, language in files:
            rel_path = str(file_path.relative_to(root)).replace("\\", "/")
            abs_by_rel[rel_path] = file_path
            lang_by_rel_input[rel_path] = language
            fingerprint: str | None = None
            try:
                if file_path.suffix.lower() in _DOC_EXTS:
                    # 文档格式:扫描轮仅读原始字节算 hash,昂贵的 anydoc 抽取留给切片轮
                    # (所以文档面这一轮不产指纹,近同改名对它们只走精确档)
                    content_hash = hashlib.sha256(
                        await asyncio.to_thread(file_path.read_bytes)
                    ).hexdigest()
                else:
                    content = await asyncio.to_thread(
                        file_path.read_text, encoding="utf-8", errors="replace"
                    )
                    if not content.strip():
                        continue
                    content_hash = _file_content_hash(content)
                    fingerprint = fingerprint_hex(compute_simhash(content))
            except Exception as e:
                result.errors.append(f"{file_path}: {e}")
                continue
            new_hashes[rel_path] = content_hash
            if incremental and prev_snapshot.get(rel_path) == content_hash:
                result.files_unchanged += 1
                # 内容没变 ⇒ 指纹必然同,沿用上一轮:指纹是 O(token×位宽) 的活,
                # 每轮全仓重算会把"增量"变成分钟级(这条若被删,增量轮会先慢一个数量级)。
                if prev_fingerprints.get(rel_path):
                    new_fingerprints[rel_path] = prev_fingerprints[rel_path]
                continue
            if fingerprint is not None:
                new_fingerprints[rel_path] = fingerprint
            changed.append((file_path, rel_path, language))

        # --- 目录级递归前像(T12 缺口表 #1 后半程):本轮算一次,差分与落盘共用 ---
        # 缺口表 #1 的补法建议里有"rhash 相同的目录整枝跳过"这一档,但本仓的逐文件
        # 判据(上行)已经以同样的读盘成本做到"未变文件零重嵌入",目录级前置剪在这里
        # 省不出第二遍 IO —— 所以本维的真实增量价值在**整枝搬家识别**(读数回执),
        # 不冒充"还省了一轮扫描"。差分只读不改:不参与上面任何"删/留/别名"决策,
        # 与 P85 改名判定各说各的,两维不许互相冒充。
        cur_dir_rhashes = dir_rhash_map(new_hashes)

        # --- 改名别名:精确改名之后,那批切片**行仍留在源路径下**(P85) ---
        # 只保留"新路径还在、源路径没复活"的别名。源路径复活 ⇒ 两枚文件会共用同一批行,
        # 必须当场拆开:别名作废,新路径强制重新入索引(见下面 revived_targets)。
        live_aliases: dict[str, str] = {}
        revived_targets: list[str] = []
        for new_path, source in prev_aliases.items():
            if new_path not in new_hashes:
                continue
            if source in new_hashes:
                revived_targets.append(new_path)
                continue
            live_aliases[new_path] = source

        # 别名目标的内容变了 ⇒ 它得按**真实路径**重新入索引;留在源路径下的那批旧行
        # 同时必须清掉,否则同一份内容会在索引里出现两次(新旧路径各一份)。
        # 注意源路径**不在**上一轮快照里(改名那轮它就被换掉了),所以这里必须显式
        # 点名清理,不能指望那份 `prev - new` 的差集把它带出来。
        changed_rels_now = {rel for _p, rel, _l in changed}
        dropped_alias_sources: set[str] = set()
        for target, source in list(live_aliases.items()):
            if target in changed_rels_now:
                live_aliases.pop(target, None)
                if source not in new_hashes:
                    dropped_alias_sources.add(source)

        # 已删除文件:上轮快照有、本轮无 → 清除幽灵切片(别名源路径除外:那些行还活着)
        protected_sources: set[str] = set(live_aliases.values())
        deleted_paths = (
            [
                p
                for p in prev_snapshot
                if p not in new_hashes and p not in protected_sources
            ]
            if incremental
            else []
        )
        result.snapshot_state = snapshot.state
        result.snapshot_detail = snapshot.detail
        # 目录前像差分:只在上一轮档**自证通过**(ok)或可用(legacy)时做;坏/截断档的
        # files 已被清空,拿它差分等于拿垃圾读数,这一轮宁可报"没做"。
        if incremental and snapshot.state in (SNAPSHOT_STATE_OK, SNAPSHOT_STATE_LEGACY):
            dir_diff = diff_dir_rhash(snapshot.dir_rhashes, cur_dir_rhashes)
            result.dir_rhash_note = dir_diff.as_note()
            result.dirs_moved = [
                {"newPath": new_path, "oldPath": old_path}
                for new_path, old_path in sorted(dir_diff.moved.items())
            ]
        if incremental and (traversal_prov.unread_dirs or traversal_prov.saturated):
            # 没列全的差集里,缺席的路径可能还在读不到的目录里,或在触顶之后。
            # 拿它去删切片,等于把没量到说成已删除。
            deleted_paths = []
            if traversal_prov.unread_dirs:
                result.errors.append(
                    f"有 {traversal_prov.unread_dirs} 个目录读不到,"
                    "不能把没列到的文件当成已删除,本轮跳过幽灵切片清理"
                )
            if traversal_prov.saturated:
                result.errors.append(
                    "枚举触顶,没列到的文件不能当成已删除,本轮跳过幽灵切片清理"
                )
        if incremental and snapshot.state in (SNAPSHOT_STATE_CORRUPT, SNAPSHOT_STATE_TRUNCATED):
            # 坏档派生的"已删除集"不可信:宁可这一轮不清幽灵切片,也不拿一份自证失败的档
            # 去删活文件的切片。上一轮这条是安静退化成 prev={} 的,于是"没清理"被读成"清理完了"。
            deleted_paths = []
            result.errors.append(
                f"快照自证失败({snapshot.state}:{snapshot.detail})⇒ 本轮跳过增量复用与幽灵切片清理,"
                "已按全量重索引,下轮好档自动恢复"
            )
        if dropped_alias_sources and incremental:
            deleted_paths = [
                *deleted_paths,
                *(p for p in sorted(dropped_alias_sources) if p not in deleted_paths),
            ]

        # --- 改名候选:同 content-hash 直判 + simhash 汉明距离候选(P85) ---
        rename_report = RenameReport()
        if incremental and deleted_paths and changed:
            removed_hashes = {p: prev_snapshot[p] for p in deleted_paths if p in prev_snapshot}
            added_hashes = {p: h for p, h in new_hashes.items() if p not in prev_snapshot}
            if removed_hashes and added_hashes:
                removed_fp = {
                    p: prev_fingerprints[p] for p in removed_hashes if p in prev_fingerprints
                }
                added_fp = {p: new_fingerprints[p] for p in added_hashes if p in new_fingerprints}
                rename_report = detect_renames(
                    removed_hashes,
                    added_hashes,
                    prev_fingerprints=removed_fp or None,
                    cur_fingerprints=added_fp or None,
                    max_hamming=RENAME_MAX_HAMMING,
                )
        alias_add: dict[str, str] = {}
        for rename in rename_report.exact:
            source = _resolve_alias_source(rename.old_path, prev_aliases)
            if source in new_hashes:
                # 行居所已被一枚真文件占住:这条不能靠"留行"复用,按变更处理(宁可多嵌入一次)
                continue
            alias_add[rename.new_path] = source
        if alias_add:
            changed = [c for c in changed if c[1] not in alias_add]
            # 改名链里被"换掉"的那些路径都不该进删除集:链条中段从没持有过行,
            # 真正持有行的那一枚由 `protected_sources` 保住(见下面)。
            renamed_sources = {
                *(r.old_path for r in rename_report.exact if r.new_path in alias_add),
                *alias_add.values(),
            }
            deleted_paths = [p for p in deleted_paths if p not in renamed_sources]
            live_aliases.update(alias_add)
            protected_sources.update(alias_add.values())
        if revived_targets:
            changed_rels = {rel for _p, rel, _l in changed}
            for rel in revived_targets:
                if rel in changed_rels or rel not in abs_by_rel:
                    continue
                changed.append((abs_by_rel[rel], rel, lang_by_rel_input[rel]))
                result.errors.append(
                    f"改名别名失效:{rel} 的源路径重新出现 ⇒ 本轮重新索引该路径"
                    "(两枚文件不得共用同一批切片)"
                )
        result.files_renamed = len(alias_add)
        result.rename_candidates = [
            {
                "oldPath": r.old_path,
                "newPath": r.new_path,
                "basis": r.basis,
                "hamming": r.hamming,
            }
            for r in rename_report.renames
        ]
        if rename_report.near_stage in (
            NEAR_STAGE_SKIPPED_NO_FINGERPRINTS,
            NEAR_STAGE_SKIPPED_TOO_MANY,
        ):
            result.rename_note = (
                f"近同改名判定本轮未做({rename_report.near_stage})⇒ 只判了精确改名,"
                "差集里剩下的仍按「删除 + 新增」处理"
            )
        deletion_failed = False
        if deleted_paths:
            deleted = await self._delete_files_from_api(
                repo_id, deleted_paths, api_token, internal_user_id
            )
            if deleted is None:
                # AIS-027:删失败必须留在快照里,否则下一轮 prev-new 不再包含它 ⇒
                # 幽灵切片永不清理,而响应仍显示"增量同步完成"。
                deletion_failed = True
                result.files_deleted = 0
                result.errors.append(
                    f"删除幽灵切片失败({len(deleted_paths)} 个路径):已保留在快照中,"
                    "下轮删除重试(本轮文件检索仍可能召回已删除文件)"
                )
            else:
                result.files_deleted = deleted

        result.merkle_root = _merkle_root(new_hashes)

        # --- 变更文件切片(函数层)+ 三层合成切片(模块层/架构层) ---
        all_chunks: list[CodeChunk] = []
        layer_inputs: list[tuple[str, str, int]] = []  # (rel_path, language, symbol_count)
        #: 变更文件的目录条目(2026-11-06):逐文件重建,未变文件沿用上一轮目录。
        changed_entries: dict[str, FileEntry] = {}
        for file_path, rel_path, language in changed:
            try:
                if file_path.suffix.lower() in _DOC_EXTS:
                    # 文档格式:经 anydoc 抽取 Markdown(线程池执行,避免阻塞事件循环);
                    # 失败则跳过该文件并记 error
                    content = await asyncio.to_thread(_extract_document_markdown, file_path)
                else:
                    content = await asyncio.to_thread(
                        file_path.read_text, encoding="utf-8", errors="replace"
                    )
                file_chunks = self._chunk_by_ast(content, language)
                for c in file_chunks:
                    c.file_path = rel_path
                all_chunks.extend(file_chunks)
                result.files_indexed += 1
                layer_inputs.append((rel_path, language, len(file_chunks)))
                changed_entries[rel_path] = entry_from_chunks(
                    rel_path,
                    language,
                    file_chunks,
                    exclude_symbol_types=SUMMARY_SYMBOL_TYPES,
                )
                module_chunk = self._build_module_summary_chunks(rel_path, language, file_chunks)
                if module_chunk:
                    all_chunks.append(module_chunk)
            except Exception as e:
                result.errors.append(f"{file_path}: {e}")

        # 架构层:对"全仓可见文件"生成(不只变更文件,保证架构切片始终最新)
        lang_by_rel = {
            str(f.relative_to(root)).replace("\\", "/"): l for f, l in files
        }
        symbol_count_by_rel = {r: s for r, _l, s in layer_inputs}
        all_visible: list[tuple[str, str, int]] = [
            (rel_path, lang_by_rel.get(rel_path, ""), symbol_count_by_rel.get(rel_path, 0))
            for rel_path in new_hashes
        ]
        arch_chunks = self._build_architecture_summary_chunks(all_visible)
        # 架构切片随变更批次写入(indexChunks 按 file_path 先删后插,幂等);
        # 零变更轮次跳过(内容必然与上轮一致,省 embedding 成本)
        if changed or deleted_paths or not incremental:
            all_chunks.extend(arch_chunks)

        # --- 文件/符号目录(2026-11-06):全量重建 or 增量合并 ---
        # 全量轮:从本轮全部切片派生,并把"零符号文件"也补成空条目(文件级查找要用);
        # 增量轮:变更文件重建条目、删除文件摘除、未变文件沿用上一轮 —— 上一轮没有目录
        # (旧档/首轮)时候 `complete=False`,绝不把"只覆盖重建过的文件"读成"全仓都查过"。
        prev_catalog = (
            snapshot.catalog
            if incremental and snapshot.state in (SNAPSHOT_STATE_OK, SNAPSHOT_STATE_LEGACY)
            else None
        )
        if incremental:
            catalog = merge_catalog(
                prev_catalog,
                changed_entries,
                [] if deletion_failed else deleted_paths,
                aliases=live_aliases,
            )
            # 本轮新出现的零符号文件(被跳过切片/文档无符号)也要有文件级条目。
            for rel_path, lang in lang_by_rel.items():
                if rel_path in new_hashes and rel_path not in catalog.files:
                    catalog.files[rel_path] = FileEntry(rel_path, lang, ())
            if prev_catalog is None and not snapshot.files:
                # 上一轮**没有可比前像**(absent/corrupt/truncated):本轮全部文件都在变更集里,
                # 目录确实覆盖全仓 —— 不把"全量重建"标成 partial,否则每轮都会判 stale、永不收敛。
                catalog.complete = True
        else:
            catalog = build_catalog(
                all_chunks,
                exclude_symbol_types=SUMMARY_SYMBOL_TYPES,
                pathless_symbol_types=PATHLESS_CHUNK_TYPES,
                language_by_path=lang_by_rel,
            )
            for rel_path, lang in lang_by_rel.items():
                if rel_path in new_hashes and rel_path not in catalog.files:
                    catalog.files[rel_path] = FileEntry(rel_path, lang, ())
        result.chunks_created = len(all_chunks)
        committed_hashes = self._hashes_to_commit(
            new_hashes,
            prev_hashes=prev_snapshot,
            deleted_paths=deleted_paths,
            deletion_failed=deletion_failed,
        )
        if not all_chunks:
            self._save_snapshot(
                repo_id,
                root,
                committed_hashes,
                fingerprints=new_fingerprints,
                aliases=live_aliases,
                dir_rhashes=cur_dir_rhashes,
                catalog=catalog,
            )
            return result

        # 批量生成 embedding
        result.chunks_vectorized = await self._generate_embeddings_batch(all_chunks)

        # 分批写入 API(批次大小单源 = 模块常量,增量路径共用同一写通道)
        BATCH_WRITE = _WRITE_BATCH_SIZE
        failed_batches: list[list[CodeChunk]] = []
        for i in range(0, len(all_chunks), BATCH_WRITE):
            batch = all_chunks[i : i + BATCH_WRITE]
            try:
                await self._write_to_api(repo_id, batch, api_token, internal_user_id, root=root)
            except Exception as e:
                result.errors.append(f"写入批次 {i}-{i + len(batch)} 失败: {e}")
                failed_batches.append(batch)

        # AIS-027:写失败的文件不进快照 ⇒ 下轮按"新增/变更"重做(不再判 unchanged)。
        committed_hashes = self._hashes_to_commit(
            new_hashes,
            failed_batches=failed_batches,
            prev_hashes=prev_snapshot,
            deleted_paths=deleted_paths,
            deletion_failed=deletion_failed,
        )
        if failed_batches:
            result.errors.append(
                f"写入失败的 {len(failed_batches)} 个批次已从快照剔除,下轮重试"
            )

        # 持久化快照(下轮增量对比基准;附指纹、改名别名、目录前像与文件符号目录)
        self._save_snapshot(
            repo_id,
            root,
            committed_hashes,
            fingerprints=new_fingerprints,
            aliases=live_aliases,
            dir_rhashes=cur_dir_rhashes,
            catalog=catalog,
        )
        return result

    async def index_file(
        self,
        file_path: str,
        repo_id: str,
        language: str | None = None,
        api_token: str | None = None,
        internal_user_id: str | None = None,
    ) -> IndexResult:
        """索引单个文件(增量更新)。

        Args:
            file_path: 文件绝对路径。
            repo_id: 仓库标识。
            language: 编程语言(为空时按扩展名推断)。
            api_token: API JWT token。
            internal_user_id: 内部用户 ID(写入向量化 chunk 时隔离归属)。
        """
        path = Path(file_path).resolve()
        path_kind = classify_fs_path(path)
        if path_kind == "unread":
            return IndexResult(
                repo_id=repo_id,
                errors=[f"文件读不到,不能把它说成不存在: {file_path}"],
            )
        if path_kind != "file":
            return IndexResult(
                repo_id=repo_id,
                errors=[f"文件不存在: {file_path}"],
            )

        if not language:
            ext = path.suffix.lower()
            language = _EXT_TO_LANG.get(ext, "unknown")

        result = IndexResult(repo_id=repo_id, files_scanned=1)
        try:
            if path.suffix.lower() in _DOC_EXTS:
                # 文档格式:经 anydoc 抽取 Markdown 后入索引
                content = await asyncio.to_thread(_extract_document_markdown, path)
            else:
                content = await asyncio.to_thread(
                    path.read_text, encoding="utf-8", errors="replace"
                )
            if not content.strip():
                return result
            chunks = self._chunk_by_ast(content, language)
            for c in chunks:
                c.file_path = str(path.name)
            result.chunks_created = len(chunks)
            result.files_indexed = 1
            if chunks:
                result.chunks_vectorized = await self._generate_embeddings_batch(chunks)
                # 单文件索引档不传 root(不产导入边):该档 file_path 是 basename,
                # 与整仓档的仓库相对路径不是同一口径,产边会造出与切片对不上的边行。
                await self._write_to_api(repo_id, chunks, api_token, internal_user_id)
        except Exception as e:
            result.errors.append(f"{file_path}: {e}")
        return result

    async def search(
        self,
        query: str,
        repo_id: str | None = None,
        language: str | None = None,
        top_k: int = 10,
        api_token: str | None = None,
        internal_user_id: str | None = None,
        symbol_expand: bool | None = None,
        merge_gap_lines: int | None = None,
        symbol_name: str | None = None,
    ) -> list[dict[str, Any]]:
        """语义搜索代码片段(委托给 API 端点;出口带两跳后处理)。

        召回面(2026-11-05 Z12 补,对齐 triage ② #4/#5):
        - **符号扩召回**:命中片里的真符号(排除 `SUMMARY_SYMBOL_TYPES` 那两类合成摘要片)
          至多取 `DEFAULT_SYMBOL_EXPAND_SEEDS` 枚当种子,各补一跳 `mode=keyword` 查询,
          回来的候选按身份键去重并入(命中片**不会**被复制成两份),逐条打
          `symbol_expanded` / `expanded_from`。env `IHUI_CODEBASE_SYMBOL_EXPAND` 关词可关。
        - **行区间就近合并**:同文件内间隔 ≤ `merge_gap_lines` 的碎片并成一片下发,
          被跳过的行在 `content` 里留显式 gap 标记并计 `gap_lines_skipped`。
          env `IHUI_CODEBASE_MERGE_GAP_LINES`(缺省 3)。

        Args:
            query: 自然语言查询(如"用户认证逻辑")。
            repo_id: 限定仓库(为空则在调用者自己的全部索引内搜索)。
            language: 限定语言(如 typescript/python)。
            top_k: 返回 top-K 结果。
            api_token: API JWT token。
            internal_user_id: 内部通道用户身份(2026-10-03 新增,**检索面同样
                按归属隔离**)。api 侧从 X-User-Id 头取 req.userId 决定可见范围;
                不传则检索被拒(401)。这与写入面是同一条纪律 —— 只隔离写不隔离读,
                等于数据换个方向就又漏出去了。
            symbol_expand: 三态。None = 听 env `IHUI_CODEBASE_SYMBOL_EXPAND`(缺省**开**);
                True/False = 本次调用显式覆盖 —— 开关两跑就是"符号维到底带来了哪几枚
                候选"的正向对照,不需要第二把尺。
            merge_gap_lines: None = 听 env(缺省 3);数字 = 本次显式间隔(0 = 只并重叠/相接)。
            symbol_name: 符号名**精确**过滤位(goal-b49 Z37 下推)。None/空串 = 不过滤,
                这一格今天长什么样就还长什么样(连 HTTP 请求体都不新增键);非空 = 逐字
                等值条件随首跳一起交给 api 的 `/api/v1/codebase/search`,由 **api 侧单源**
                `rowBudget()` 决定取回上限(Z36 立:`SYMBOL_SCOPED_ROW_CAP`),本层不复算
                那份预算,更不在这里做「先截后滤」(§0.6)。取不到响应 ⇒ 抛
                `SymbolFilterUndetermined`,不返回 `[]` 冒充「库里没有」(§0.3)。

        Returns:
            切片列表,每个含 file_path/line_start/line_end/content/symbol_name/symbol_type/score;
            走过扩召回/并片的条目另带在账键 `symbol_expanded`/`expanded_from`/
            `lines_merged`/`merged_ranges`/`gap_lines_skipped`(计数随片下发,不另开读数面)。
        """
        out = await self.search_with_recall(
            query,
            repo_id=repo_id,
            language=language,
            top_k=top_k,
            api_token=api_token,
            internal_user_id=internal_user_id,
            symbol_expand=symbol_expand,
            merge_gap_lines=merge_gap_lines,
            symbol_name=symbol_name,
        )
        return cast(list[dict[str, Any]], out["chunks"])

    async def _query_chunks(
        self, payload: dict[str, Any], headers: dict[str, str]
    ) -> tuple[list[dict[str, Any]], str | None]:
        """一次检索查询的唯一出口 → (切片, 未判定原委)。

        三态分立:`([], None)` = 判过了、确实无命中;`([], 原委)` = **没判**(HTTP 4xx/5xx、
        网络异常、响应形态不合)。调用方必须把后一档带进回执,不得把"取不到"写成"没有"
        (§0.3;此前 `search()` 两种情况都只 return [],消费方无从分辨)。
        """
        import httpx

        url = f"{self._api_base_url}/api/v1/codebase/search"
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(url, json=payload, headers=headers)
                if resp.status_code >= 400:
                    logger.warning(
                        "语义搜索 API 失败 HTTP %d: %s",
                        resp.status_code,
                        resp.text[:200],
                    )
                    return [], f"HTTP {resp.status_code}"
                data = resp.json()
                # API 返回 { code, message, data: { chunks: [...] } }
                inner = data.get("data", data) if isinstance(data, dict) else {}
                if not isinstance(inner, dict):
                    return [], "响应体不是对象,取不到 chunks"
                return cast(list[dict[str, Any]], inner.get("chunks", [])), None
        except Exception as e:
            logger.warning("语义搜索失败: %s", e)
            return [], f"{type(e).__name__}:{e}"

    async def search_with_recall(
        self,
        query: str,
        repo_id: str | None = None,
        language: str | None = None,
        top_k: int = 10,
        api_token: str | None = None,
        internal_user_id: str | None = None,
        *,
        symbol_expand: bool | None = None,
        merge_gap_lines: int | None = None,
        symbol_name: str | None = None,
    ) -> dict[str, Any]:
        """`search()` 的完整形态:切片 + 一份召回账(`recall`)。

        `recall` 只报本轮**量到**的数:`base`(第一跳回来几条)、`seeds`(取了哪几枚符号种子)、
        `symbol_added`(补一跳净增几条)、`merged`(并片并掉几条)、`failures`(哪一跳没判成),
        开关对照读 `base` 与 `symbol_added` 两格即可解释。

        Z37 补一格 `symbol_filter`:只在**请求了**符号名过滤时出现(`recall["symbol_name"]`
        是下传的那枚串,`recall["symbol_pushdown"]` 是 `pushed` / `unjudged:<原委>`)。
        缺省档这两个键都不存在 ⇒ 召回账形状与今天逐字节相同。
        """
        base_payload: dict[str, Any] = {
            "query": query,
            "topK": top_k,
            # hybrid=向量+关键词 RRF 融合(服务端默认,显式声明契约,2026-09-07 立)
            "mode": "hybrid",
        }
        if repo_id:
            base_payload["repoId"] = repo_id
        if language:
            base_payload["language"] = language
        # Z37 下推:符号名精确过滤位进**请求体**(不是回来再挑)。
        # 空串一律不进 payload —— api 侧 searchSchema 是 `min(1)`,把 "" 发过去会拿到 400,
        # 而 400 在符号档的语义是「未判定」,会把一次本来不该发起过滤的缺省查询顶成红。
        # 所以「空 = 不过滤」在这一格仍然是逐字节等价于今天(连 payload 都不多一个键)。
        sym_filter = str(symbol_name or "").strip()
        if sym_filter:
            base_payload["symbolName"] = sym_filter
        # 2026-10-03:检索面按归属隔离,身份必须带上(与写入面同一纪律)
        headers = self._internal_auth_headers(api_token, internal_user_id)

        base, base_error = await self._query_chunks(base_payload, headers)
        union = list(base)
        recall: dict[str, Any] = {
            "query": query,
            "top_k": top_k,
            "base": len(base),
            "seeds": [],
            "symbol_added": 0,
            "merged": 0,
            "gap_lines": 0,
            "failures": [f"首跳未判定:{base_error}"] if base_error else [],
        }
        if sym_filter:
            recall["symbol_name"] = sym_filter
            # 下推成不成,必须是量出来的两档,不许都读成「库里没有该符号」:
            #   unjudged —— 首跳根本没判成(HTTP/网络/响应形态),抛出具名异常交消费方定档;
            #   pushed   —— 首跳判过了(哪怕回来 0 条,那也是「查过了,没有」这一格)。
            recall["symbol_pushdown"] = "unjudged" if base_error else "pushed"
        if sym_filter and base_error:
            raise SymbolFilterUndetermined(
                f"symbol_name={sym_filter} 已下推,但检索腿未判定:{base_error}"
            )

        expand_on = (
            _recall_env_flag(SYMBOL_EXPAND_ENV, True)
            if symbol_expand is None
            else bool(symbol_expand)
        )
        recall["symbol_expand"] = expand_on
        if expand_on and base:
            seeds = symbol_seeds(base, limit=DEFAULT_SYMBOL_EXPAND_SEEDS, exclude_symbol_types=SUMMARY_SYMBOL_TYPES)
            recall["seeds"] = seeds
            if seeds:
                seed_top_k = max(1, top_k // 2)
                legs = await asyncio.gather(
                    *[
                        self._query_chunks(
                            {
                                **base_payload,
                                "query": seed,
                                "topK": seed_top_k,
                                # 补一跳只认标识符,走词法腿;语义腿会把"名字像"的邻近概念
                                # 一起拉进来,那一跳的召回增益无法归因到符号名本身。
                                "mode": "keyword",
                                # Z37:base_payload 里的 symbolName 随 `**` 一起透传下来
                                # (与 Z36 在 hybridSearch 里向下透传同一纪律)——补一跳不得
                                # 把过滤丢掉,否则符号档会在扩召回这一步重新引进别符号的片,
                                # 而 api 侧那份 rowBudget 也白脱钩了。
                            },
                            headers,
                        )
                        for seed in seeds
                    ]
                )
                for seed, (rows, err) in zip(seeds, legs, strict=True):
                    if err:
                        recall["failures"].append(f"符号腿 {seed} 未判定:{err}")
                        continue
                    union, added = merge_recall(union, rows, seed=seed)
                    recall["symbol_added"] += added

        gap = (
            _recall_env_int(MERGE_GAP_ENV, DEFAULT_MERGE_GAP_LINES)
            if merge_gap_lines is None
            else int(merge_gap_lines)
        )
        recall["gap_lines"] = gap
        try:
            folded = fold_adjacent_hits(union, gap_lines=gap, max_chars=MAX_CHUNK_CHARS)
        except ValueError as e:
            # 畸形行区间不得让整次检索空手而归:原样下发 + 点名,判据不冒绿。
            logger.warning("行区间就近合并未生效(回落原样下发): %s", e)
            folded = [dict(h) for h in union]
            recall["failures"].append(f"并片未判定:{e}")
        recall["merged"] = len(union) - len(folded)
        return {"chunks": folded, "recall": recall}


codebase_indexer = CodebaseIndexer()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
