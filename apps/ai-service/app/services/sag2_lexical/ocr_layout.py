# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="assignment"

"""OCR 文本行的阅读顺序重排（纯几何，不依赖任何引擎）。

为什么需要
----------
RapidOCR 按视觉块输出。多栏画面上，它会把左栏、中间列表、右侧卡片交替吐出：
2026-12-03 实测扣子工作台三栏页，行召回 100%、字符重合 98.1%，整段字符错误率 56%。
这是**顺序错位**，不是认错。直接拼进索引会让语义错位，检索命中变成"有字但读不懂"。

判序策略（保守优先，宁可不动也不拆坏）
--------------------------------------
1. 原始顺序已经是"逐行自上而下、行内自左而右" ⇒ **一字不动**。
   单栏正文、普通列表、以及"左标签 + 右取值"的表单都落在这一档；
   这类画面按栏切反而会把一行拆成两段。
   判据不只看 y：同一行里若右边先出（y 没回头但 x 反了），仍要修正。
2. 否则做 XY 切：先找竖直空白沟切栏，切不开再按横向空白切带。
   有横跨元素（通栏标题）时竖切不成立，只横切 —— 标题先出，栏区块后出。
3. 切出并排的多栏后判是不是表格：两栏的行 y 大量对齐 ⇒ 按行输出（左→右）；
   否则按栏输出（栏内自上而下）。三栏界面属后者，数据表属前者。

坐标约定
--------
框为 ``(x0, y0, x1, y1)``，原点左上、y 向下，单位与图像像素一致。
纯函数、无 IO，可脱离 OCR 引擎单测。
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any, TypeVar

T = TypeVar("T")

Box = tuple[float, float, float, float]
Line = tuple[Box, T]

#: 一条"栏间空白沟"至少要占页面宽度的这个比例（再窄的多是段间距，不是栏）。
MIN_COLUMN_GAP_RATIO = 0.025

#: 绝对的栏间空白下限（小图上按比例算会切得过细）。
MIN_COLUMN_GAP_PX = 8.0

#: 递归层数上限：防止在一堆噪声框上来回切。
MAX_DEPTH = 6

#: 两个框算"同一行"的纵向重叠比例（相对较矮那个）。
ROW_OVERLAP_RATIO = 0.5

#: 并排两栏里，行对齐到多少比例才判成表格。
TABLE_ALIGN_RATIO = 0.5

#: 一栏至少要有页面宽度的这个比例，才承认它是"栏"。
#:
#: 2026-12-03 实测：增值税发票票面上「购买方信息」五个字是竖排的窄条（宽约 20px，
#: 占 1600px 页面的 1.2%），它和右侧取值之间那条空白被当成栏间沟切开 ⇒ 整页判成
#: ``multicol``、按栏输出，行序崩掉，字形全对但整段字符错误率 3.3% → 42%。
#: 真正的并排栏（三栏工作台那种）每栏都在页面 20% 以上，用 10% 作下限足够区分。
#: 只加「宽度」这一道：行数比例（碎片闸）试过，会把「通栏标题 + 侧栏」这类合法版式
#: 一起卡掉（3 条既有单测红），而且票面右半边递归到横带里仍能凑够比例 —— 阈值调不动，
#: 说明**票面得靠行结构识别，不是靠统计**。
MIN_COLUMN_WIDTH_RATIO = 0.10

#: 一行里至少几个单元才算"表格行"。
#:
#: 票面明细表的表头一行就有 8 个单元（货物名称/规格/单位/数量/单价/金额/税率/税额），
#: 而正文多栏页一行最多是"每栏一个单元"（三栏页就是 3 个）。用 4 把两者分开。
DENSE_ROW_CELLS = 4

#: 表格行至少要有几行、占全部行的多少，才认定整页是表单/票面。
#:
#: 2026-12-03 实测（三档合成发票）：判成"票面"后只做行序、不做 XY 切，
#: 整段字符错误率 clean 3.29% / tilt 36.62% → 15.02% / photo 31.46% → 3.05%；
#: 同一条规则对三栏正文页不生效（一行只有 3 个单元），所以不伤多栏。
DENSE_ROW_MIN = 3
DENSE_ROW_SHARE = 0.10

#: 表单/票面的"表格线"判据：内区至少几条横线、跨度多大。
#:
#: 2026-12-03 实测（Hough 直线，按图宽归一）。票面三档都数得到内区横线：
#: clean 13 条 / 跨度 0.55，tilt 5 条 / 0.34，photo 21 条 / 0.54；
#: 网页与小程序截图 0–2 条、跨度 ≤0.05。这是**画面里真实存在的线**，比统计阈值可靠。
#:
#: 为什么还要它：``DENSE_ROW_CELLS`` 靠行内单元数，翻拍噪声会把相邻格子并成一行，
#: photo 档只数到 1 行（占比 0.05），阈值再调就会误伤正文页 —— 数不出来不等于不是表。
FORM_RULE_MIN = 3
FORM_RULE_SPREAD = 0.25
#: 一条横线至少占图宽的这个比例才算表格线（更短的多是下划线、分割条）。
FORM_RULE_LENGTH_RATIO = 0.35
#: 检测在缩放后的灰度图上做，只判结构，不求像素级精度。
FORM_RULE_WIDTH = 1000

# 注：试过再压一道「一侧不足整页 25% 行数就不算栏」的碎片闸 —— 能把翻拍照的票面
# 救回来，但会误伤真三栏页（三栏里最窄一栏常低于两成五，实测 coze 工作台核心错字率
# 1.94% → 27.18%），已撤回。票面这条腿只认「表格线」这一把尺子。



def _x0(line: Line[Any]) -> float:
    return line[0][0]


def _y0(line: Line[Any]) -> float:
    return line[0][1]


def _x1(line: Line[Any]) -> float:
    return line[0][2]


def _y1(line: Line[Any]) -> float:
    return line[0][3]


def _v_overlap(a: Box, b: Box) -> float:
    """两个框纵向重叠的像素高度。"""
    return max(0.0, min(a[3], b[3]) - max(a[1], b[1]))


def _v_overlap_ratio(a: Box, b: Box) -> float:
    """纵向重叠占较矮那个框高度的比例。"""
    shorter = min(a[3] - a[1], b[3] - b[1])
    if shorter <= 0:
        return 0.0
    return _v_overlap(a, b) / shorter


def _h_overlap(a: Box, b: Box) -> bool:
    """横向是否相交（同一行里不该左右重叠）。"""
    return min(a[2], b[2]) > max(a[0], b[0])


def _same_row(a: Box, b: Box) -> bool:
    """两个框是否属于同一视觉行：纵向中心对齐，而不是"稍微压到一点"。

    只判"有重叠"会把上下错开半行的两栏误判成表格行；
    真表格的同一行中心线是对齐的，这里按中心距 ≤ 较矮框高度的 1/4 判。
    """
    if _h_overlap(a, b):
        return False
    shorter = min(a[3] - a[1], b[3] - b[1])
    if shorter <= 0:
        return False
    return abs((a[1] + a[3]) / 2 - (b[1] + b[3]) / 2) <= shorter * 0.25


def _free_spans(intervals: Sequence[tuple[float, float]], lo: float, hi: float) -> list[tuple[float, float]]:
    """把若干已占用区间从 [lo, hi] 里扣掉，返回剩下的空白段。"""
    clipped: list[tuple[float, float]] = []
    for start, end in intervals:
        a = max(start, lo)
        b = min(end, hi)
        if b > a:
            clipped.append((a, b))
    clipped.sort()
    free: list[tuple[float, float]] = []
    cursor = lo
    for a, b in clipped:
        if a > cursor:
            free.append((cursor, a))
        cursor = max(cursor, b)
    if cursor < hi:
        free.append((cursor, hi))
    return free


def _band_range(lines: Sequence[Line[Any]]) -> float:
    if not lines:
        return 0.0
    top = min(_y0(line) for line in lines)
    bottom = max(_y1(line) for line in lines)
    return max(0.0, bottom - top)


def _union_box(lines: Sequence[Line[Any]]) -> Box:
    return (
        min(_x0(line) for line in lines),
        min(_y0(line) for line in lines),
        max(_x1(line) for line in lines),
        max(_y1(line) for line in lines),
    )


def _already_reading_order(lines: Sequence[Line[Any]]) -> bool:
    """原始顺序是否已经是"逐行自上而下、行内自左而右"。

    不只看 y：同一视觉行里若右边先出（y 没回头但 x 反了）也要修正。
    判据就是"按行重排一遍会不会变"，比自定义阈值更不容易自相矛盾。
    """
    return _order_rows(lines) == list(lines)


def _group_rows(lines: Sequence[Line[Any]]) -> list[list[Line[Any]]]:
    """把行按视觉行分组：纵向交叠且横向不重叠的算同一行。"""

    rows: list[list[Line[Any]]] = []
    for line in sorted(lines, key=lambda item: (_y0(item), _x0(item))):
        box = line[0]
        for row in rows:
            head = row[0]
            if _v_overlap_ratio(box, head[0]) >= ROW_OVERLAP_RATIO and not any(
                _h_overlap(box, other[0]) for other in row
            ):
                row.append(line)
                break
        else:
            rows.append([line])
    return rows


def _order_rows(lines: Sequence[Line[Any]]) -> list[Line[Any]]:
    """按视觉行输出：行间自上而下，行内自左而右。"""

    ordered: list[Line[Any]] = []
    for row in sorted(_group_rows(lines), key=lambda group: min(_y0(item) for item in group)):
        ordered.extend(sorted(row, key=_x0))
    return ordered


def _dense_row_count(lines: Sequence[Line[Any]]) -> tuple[int, float]:
    """有多少行是"一行里挤着四五个单元"的表格行，以及它占全部行的比例。

    票面、表单的每一行都有多个格子（名称/信用代码/数量/单价/金额…），而正文多栏页
    一行最多也就"每栏一个单元"。这是**排版事实**，与字号、清晰度无关，所以能当判据。
    """
    rows = _group_rows(lines)
    if not rows:
        return 0, 0.0
    dense = sum(1 for row in rows if len(row) >= DENSE_ROW_CELLS)
    return dense, dense / len(rows)


def table_rule_stats(gray: Any) -> tuple[int, float]:
    """数画面里的"表格横线"：返回 ``(条数, 纵向跨度)``，都由页面高度归一。

    只在灰度图（H×W 的二维数组）上做边缘 + Hough，判的是结构不是字。
    OpenCV 只是 RapidOCR 的传递依赖，取不到就返回 ``(0, 0.0)`` —— 判不了就不改行为，
    绝不因为少一个可选包把整条 OCR 链路带崩。
    """
    try:
        import cv2  # noqa: PLC0415 - 可选依赖，随 RapidOCR 一起装
        import numpy as np  # noqa: PLC0415
    except Exception:  # noqa: BLE001
        return 0, 0.0
    try:
        array = np.asarray(gray, dtype=np.uint8)
        if array.ndim != 2 or array.size == 0:
            return 0, 0.0
        height, width = array.shape
        if width <= 0 or height <= 0:
            return 0, 0.0
        scale = FORM_RULE_WIDTH / width
        if abs(scale - 1.0) > 0.01:
            array = cv2.resize(array, (FORM_RULE_WIDTH, max(1, int(height * scale))), interpolation=cv2.INTER_AREA)
        height, width = array.shape
        edges = cv2.Canny(array, 50, 150)
        lines = cv2.HoughLinesP(
            edges,
            rho=1,
            theta=np.pi / 180,
            threshold=80,
            minLineLength=int(width * FORM_RULE_LENGTH_RATIO),
            maxLineGap=int(width * 0.02),
        )
    except Exception:  # noqa: BLE001
        return 0, 0.0
    if lines is None:
        return 0, 0.0
    ys: list[float] = []
    for x1, y1, x2, y2 in lines[:, 0]:
        dx, dy = int(x2) - int(x1), int(y2) - int(y1)
        if abs(dy) <= abs(dx) * 0.05 and abs(dx) >= width * FORM_RULE_LENGTH_RATIO:
            ys.append(((y1 + y2) / 2) / height)
    ys.sort()
    # 只留内区：页眉页脚那条通栏边线不是表格线（小程序首页实测就是这个假阳性）。
    inner: list[float] = []
    for y in ys:
        if not 0.05 < y < 0.95:
            continue
        if inner and y - inner[-1] <= 0.01:
            continue
        inner.append(round(y, 3))
    if len(inner) < 2:
        return len(inner), 0.0
    return len(inner), round(inner[-1] - inner[0], 3)


def looks_like_form(gray: Any) -> bool:
    """画面是不是票面/表单：内区表格线够多、且纵向铺开。"""
    count, spread = table_rule_stats(gray)
    return bool(count >= FORM_RULE_MIN and spread >= FORM_RULE_SPREAD)


def _split_by_vertical_gutter(
    lines: Sequence[Line[Any]],
    width: float,
) -> tuple[list[Line[Any]], list[Line[Any]]] | None:
    if len(lines) < 4 or width <= 0:
        return None
    min_gap = max(MIN_COLUMN_GAP_PX, width * MIN_COLUMN_GAP_RATIO)
    gaps = _free_spans([(_x0(line), _x1(line)) for line in lines], 0.0, width)
    gaps.sort(key=lambda gap: gap[1] - gap[0], reverse=True)
    for gut_start, gut_end in gaps:
        if gut_end - gut_start < min_gap:
            break  # 已按宽度降序排好，后面的只会更窄
        left = [line for line in lines if _x1(line) <= gut_start]
        right = [line for line in lines if _x0(line) >= gut_end]
        if len(left) < 2 or len(right) < 2:
            continue
        if len(left) + len(right) != len(lines):
            continue  # 有横跨元素（通栏标题），这个切点不成立
        # 窄条不算栏：竖排标签（「购买方」这种）只有页面 1%–2% 宽，
        # 把它当左栏会让整页按栏输出、行序崩掉（见 MIN_COLUMN_WIDTH_RATIO）。
        min_width = width * MIN_COLUMN_WIDTH_RATIO
        if _union_box(left)[2] - _union_box(left)[0] < min_width:
            continue
        if _union_box(right)[2] - _union_box(right)[0] < min_width:
            continue
        # 真并排的两栏必须纵向大幅交叠；上下两段文字不该被当成左右两栏。
        shorter = min(_band_range(left), _band_range(right))
        if shorter <= 0:
            continue
        if _v_overlap(_union_box(left), _union_box(right)) < shorter * 0.3:
            continue
        return left, right
    return None


def _split_by_horizontal_belt(lines: Sequence[Line[Any]], height: float) -> tuple[list[Line[Any]], list[Line[Any]]] | None:
    if len(lines) < 2 or height <= 0:
        return None
    min_belt = max(6.0, height * 0.01)
    gaps = _free_spans([(_y0(line), _y1(line)) for line in lines], 0.0, height)
    gaps.sort(key=lambda gap: gap[1] - gap[0], reverse=True)
    for belt_start, belt_end in gaps:
        if belt_end - belt_start < min_belt:
            break
        above = [line for line in lines if _y1(line) <= belt_start]
        below = [line for line in lines if _y0(line) >= belt_end]
        if not above or not below:
            continue
        if len(above) + len(below) != len(lines):
            continue
        return above, below
    return None


def _aligned_ratio(column: Sequence[Line[Any]], other: Sequence[Line[Any]]) -> float:
    """本栏里有多少行在另一栏里找得到同行（中心线对齐）的同伴。"""
    if not column:
        return 0.0
    hits = 0
    for line in column:
        box = line[0]
        if any(_same_row(box, peer[0]) for peer in other):
            hits += 1
    return hits / len(column)


def _looks_like_table(left: Sequence[Line[Any]], right: Sequence[Line[Any]]) -> bool:
    return _aligned_ratio(left, right) >= TABLE_ALIGN_RATIO and _aligned_ratio(right, left) >= TABLE_ALIGN_RATIO


def _xy_cut(lines: list[Line[Any]], width: float, height: float, depth: int) -> list[Line[Any]]:
    if len(lines) <= 1 or depth >= MAX_DEPTH:
        return _order_rows(lines)
    columns = _split_by_vertical_gutter(lines, width)
    if columns is not None:
        left, right = columns
        if _looks_like_table(left, right):
            return _order_rows(left + right)
        return _xy_cut(left, width, height, depth + 1) + _xy_cut(right, width, height, depth + 1)
    belts = _split_by_horizontal_belt(lines, height)
    if belts is not None:
        above, below = belts
        return _xy_cut(above, width, height, depth + 1) + _xy_cut(below, width, height, depth + 1)
    return _order_rows(lines)


def reading_order(
    lines: Sequence[Line[Any]],
    *,
    width: float,
    height: float,
    form_like: bool = False,
) -> list[Line[Any]]:
    """把 OCR 行按阅读顺序重排。

    ``width`` / ``height`` 是原图像素尺寸，用于按比例判断栏宽与行距。
    ``form_like`` 由调用方给（``looks_like_form`` 数画面里的表格线得出）：
    票面/表单按行读，绝不做栏切 —— 栏切会把"金额/税率/税额"甩到整段末尾。
    返回新列表，不修改入参；原始顺序已自上而下时原样返回（保序保稳）。
    """
    ordered = list(lines)
    if len(ordered) <= 1:
        return ordered
    if _already_reading_order(ordered):
        return ordered
    # 表单/票面：行结构本身就是表格，任何"按栏切"都会把同一行的几个格子拆到两栏里去。
    if form_like:
        return _order_rows(ordered)
    dense, share = _dense_row_count(ordered)
    if dense >= DENSE_ROW_MIN and share >= DENSE_ROW_SHARE:
        return _order_rows(ordered)
    return _xy_cut(ordered, width, height, 0)


def detect_layout(lines: Sequence[Line[Any]], *, width: float, height: float) -> str:
    """判这张图是单栏、多栏还是表格——只用于**决定要不要升级到看图转写**。

    返回 ``single`` / ``multicol`` / ``table`` / ``unknown``（行数为 0）。

    判据与 ``reading_order`` 同源，不另立一套：能按竖直空白沟切开、且不像表格
    ⇒ ``multicol``。这条口径的用处不是排版学，而是分流成本——实测视觉模型在
    多栏上把核心错字率从 36.9% 降到 1%，在单栏上只有 7.3%（与本地 OCR 持平），
    所以只该为多栏付这一次模型调用。
    """
    rows = list(lines)
    if not rows:
        return "unknown"
    if len(rows) <= 1:
        return "single"
    columns = _split_by_vertical_gutter(rows, width)
    if columns is None:
        return "single"
    left, right = columns
    if _looks_like_table(left, right):
        return "table"
    return "multicol"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
