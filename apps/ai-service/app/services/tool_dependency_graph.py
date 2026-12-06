# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具依赖图（ToolGraph 规则版）。

把工具 schema 里"共享的业务键"变成一张有向图：读工具 → 写工具。解决的问题
不是"选哪个工具"，而是"先读后写"的次序约束与重复调用循环：

- 写工具的必填业务键（如 ``document_id``/``ticket_id``）若也出现在某个读工具
  的参数里，则写之前应当先读；这是 ``preconditions`` 的来源。
- 从当前工具出发，共享同一业务键的写工具就是合理的下一步候选；这是
  ``suggest_next`` 的来源。
- 同一工具连续三次以相同参数出现，判为循环；这是 ``detect_loop`` 的来源。

三条纪律：
1. 纯函数、零 IO、零全局状态：输入是工具列表与调用历史，输出是数据；
2. 只认 schema 里真实存在的键，不猜业务语义（``COMMON_KEYS`` 只做降噪）；
3. 判不出时返回空集，不阻断主循环 —— 图是"建议层"，不是"执行闸"。

参考方向：ToolGraph（arXiv 2606.23112）用 schema 构图、用成功轨迹定边权；
本模块先落规则版地板（schema 拓扑），轨迹权重后续再叠加，不一次做满。
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any

#: 通用参数：出现在几乎每个工具里，不能当业务键（否则整张图会连成一团）。
COMMON_KEYS: frozenset[str] = frozenset(
    {
        "path",
        "file_path",
        "pattern",
        "query",
        "limit",
        "offset",
        "content",
        "message",
        "text",
        "url",
        "name",
        "title",
        "description",
        "timeout",
        "timeout_ms",
        "max_tokens",
        "reason",
        "format",
        "encoding",
        "force",
        "dry_run",
        "dryRun",
        "session_id",
        "user_id",
    }
)

#: 读工具名前缀（只用于判定"这个工具能提供业务键"，不决定权限）。
READ_PREFIXES: tuple[str, ...] = (
    "get_",
    "list_",
    "search_",
    "read_",
    "query_",
    "find_",
    "check_",
    "view_",
    "show_",
    "describe_",
    "inspect_",
)

#: 写工具名前缀（生成前置门与下一步建议时用）。
WRITE_PREFIXES: tuple[str, ...] = (
    "create_",
    "update_",
    "delete_",
    "remove_",
    "send_",
    "submit_",
    "approve_",
    "refund_",
    "publish_",
    "upload_",
    "write_",
    "edit_",
    "save_",
    "apply_",
    "configure_",
    "schedule_",
    "cancel_",
    "pay_",
    "book_",
)

#: 业务键的最低形态：以 _id 结尾，或是常见的短键名（团队里已存在的写法）。
_ID_SUFFIX = "_id"
_SHORT_BUSINESS_KEYS: frozenset[str] = frozenset(
    {"cell", "sheet", "range", "status", "owner", "assignee", "priority", "due"}
)


@dataclass(frozen=True)
class ToolNode:
    """一个工具的图节点：只保留构图需要的字段。"""

    name: str
    required: tuple[str, ...]
    properties: tuple[str, ...]
    is_read: bool
    is_write: bool

    @property
    def business_keys(self) -> tuple[str, ...]:
        return tuple(
            key
            for key in self.required + self.properties
            if key not in COMMON_KEYS and (key.endswith(_ID_SUFFIX) or key in _SHORT_BUSINESS_KEYS)
        )


@dataclass(frozen=True)
class ToolEdge:
    """一条"读 → 写"的共享业务键边。"""

    reader: str
    writer: str
    key: str


@dataclass
class ToolGraph:
    """规则版工具依赖图；构建后只读。"""

    nodes: dict[str, ToolNode] = field(default_factory=dict)
    edges: tuple[ToolEdge, ...] = ()
    #: 写工具 → 必须先读的工具名（多个读工具共享同一键时全部列出，调用方取交集语义）
    preconditions: dict[str, tuple[str, ...]] = field(default_factory=dict)
    #: 业务键 → 接受该键的读工具名
    key_readers: dict[str, tuple[str, ...]] = field(default_factory=dict)

    def node(self, name: str) -> ToolNode | None:
        return self.nodes.get(name)

    def suggest_next(self, current: str, available_keys: Iterable[str] = ()) -> tuple[str, ...]:
        """从当前工具出发，给出共享业务键的写工具候选（先读后写的下一步）。

        ``available_keys`` 是当前上下文里已经拿到的键（例如上一轮结果回填的
        ``document_id``）。给了就只返回这些键能连上的写工具；不给则返回全部邻居。
        """
        keys = {str(key) for key in available_keys}
        names: list[str] = []
        for edge in self.edges:
            if edge.reader != current:
                continue
            if keys and edge.key not in keys:
                continue
            if edge.writer not in names:
                names.append(edge.writer)
        return tuple(names)

    def preconditions_of(self, write_tool: str) -> tuple[str, ...]:
        """写工具的前置读工具；没有登记返回空元组（不阻断）。"""
        return self.preconditions.get(write_tool, ())


def _schema_parts(tool: Any) -> tuple[tuple[str, ...], tuple[str, ...]]:
    schema: Mapping[str, Any] = getattr(tool, "input_schema", None) or {}
    if not isinstance(schema, Mapping):
        return (), ()
    required_raw = schema.get("required") or ()
    required = tuple(str(key) for key in required_raw if isinstance(key, str))
    properties_raw = schema.get("properties") or {}
    properties = tuple(str(key) for key in properties_raw) if isinstance(properties_raw, Mapping) else ()
    return required, properties


def _is_read(name: str) -> bool:
    return name.startswith(READ_PREFIXES)


def _is_write(name: str) -> bool:
    return name.startswith(WRITE_PREFIXES)


def is_write_tool(name: str) -> bool:
    """工具名是否属于写族。

    循环守卫只拦写工具：读工具（轮询任务状态、重读终端输出）连续同参调用是
    正常用法，拦了就是误伤。
    """
    return _is_write(str(name or ""))


def build_tool_graph(tools: Sequence[Any]) -> ToolGraph:
    """按工具 schema 构图；工具列表为空时返回空图。"""
    nodes: dict[str, ToolNode] = {}
    for tool in tools:
        name = str(getattr(tool, "name", "") or "").strip()
        if not name:
            continue
        required, properties = _schema_parts(tool)
        nodes[name] = ToolNode(
            name=name,
            required=required,
            properties=properties,
            is_read=_is_read(name),
            is_write=_is_write(name),
        )

    # 业务键 → 接受它的读工具
    key_readers: dict[str, list[str]] = {}
    for node in nodes.values():
        if not node.is_read:
            continue
        for key in node.business_keys:
            key_readers.setdefault(key, []).append(node.name)

    edges: list[ToolEdge] = []
    preconditions: dict[str, list[str]] = {}
    for node in nodes.values():
        if not node.is_write:
            continue
        for key in node.required:
            if key in COMMON_KEYS:
                continue
            if key not in key_readers:
                continue
            for reader in key_readers[key]:
                if reader == node.name:
                    continue
                edges.append(ToolEdge(reader=reader, writer=node.name, key=key))
                if reader not in preconditions.setdefault(node.name, []):
                    preconditions[node.name].append(reader)

    return ToolGraph(
        nodes=nodes,
        edges=tuple(edges),
        preconditions={key: tuple(values) for key, values in preconditions.items()},
        key_readers={key: tuple(sorted(set(values))) for key, values in key_readers.items()},
    )


@dataclass(frozen=True)
class LoopReport:
    detected: bool
    tool: str | None = None
    count: int = 0


def detect_loop(
    history: Sequence[tuple[str, str]],
    threshold: int = 3,
) -> LoopReport:
    """同一工具连续以相同参数出现 ``threshold`` 次 → 判循环。

    ``history`` 是 ``(tool_name, args_signature)`` 序列；签名由调用方给（通常是
    参数 JSON 的稳定序列化，避免 dict 顺序噪声）。空历史/阈值 < 2 返回未命中。
    """
    if threshold < 2 or not history:
        return LoopReport(detected=False)
    last_name, last_args = history[-1]
    count = 0
    for name, args in reversed(history):
        if name != last_name or args != last_args:
            break
        count += 1
    if count >= threshold:
        return LoopReport(detected=True, tool=last_name, count=count)
    return LoopReport(detected=False, tool=last_name, count=count)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
