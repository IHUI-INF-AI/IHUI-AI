# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""OCR 阅读顺序重排的几何判据单测（2026-12-03）。

全部用例只用坐标构造，不起 OCR 引擎：判据是"顺序对不对"，不是"认字准不准"。
每个用例都对应一个真实画面形态，故意覆盖"该动"与"不该动"两面——
只证明多栏能重排、不证明单栏没被拆坏，等于没验证。
"""

import numpy as np
from PIL import Image, ImageDraw

from app.services.sag2_lexical.ocr_layout import looks_like_form, reading_order

PAGE_W = 1200.0
PAGE_H = 1600.0


def _line(text: str, x0: float, y0: float, x1: float, y1: float) -> tuple[tuple[float, float, float, float], str]:
    return ((x0, y0, x1, y1), text)


def _texts(lines: list[tuple[tuple[float, float, float, float], str]]) -> list[str]:
    return [text for _box, text in lines]


def test_empty_returns_empty() -> None:
    assert reading_order([], width=PAGE_W, height=PAGE_H) == []


def test_single_line_untouched() -> None:
    lines = [_line("唯一一行", 100, 200, 400, 230)]
    assert _texts(reading_order(lines, width=PAGE_W, height=PAGE_H)) == ["唯一一行"]


def test_single_column_top_down_untouched() -> None:
    """单栏正文：原始顺序本来就对，重排必须一动不动。"""
    lines = [
        _line("第一行", 100, 100, 900, 130),
        _line("第二行", 100, 160, 900, 190),
        _line("第三行", 100, 220, 880, 250),
        _line("第四行", 100, 280, 760, 310),
    ]
    assert _texts(reading_order(lines, width=PAGE_W, height=PAGE_H)) == [
        "第一行",
        "第二行",
        "第三行",
        "第四行",
    ]


def test_form_label_value_rows_untouched() -> None:
    """表单"左标签 + 右取值"：左右两列都纵向堆叠，但行序本来正确，不能按栏拆开。"""
    lines = [
        _line("姓名", 100, 100, 200, 130),
        _line("李春川", 600, 100, 760, 130),
        _line("电话", 100, 160, 200, 190),
        _line("13800000000", 600, 160, 820, 190),
        _line("地址", 100, 220, 200, 250),
        _line("长春市", 600, 220, 760, 250),
    ]
    assert _texts(reading_order(lines, width=PAGE_W, height=PAGE_H)) == [
        "姓名",
        "李春川",
        "电话",
        "13800000000",
        "地址",
        "长春市",
    ]


def test_three_columns_alternating_reordered() -> None:
    """三栏界面：三栏各自纵向独立，RapidOCR 交替吐出，重排后应整栏读完再进下一栏。"""
    lines = [
        _line("左栏一", 60, 120, 300, 150),
        _line("中栏一", 420, 170, 720, 200),
        _line("右栏一", 900, 140, 1140, 170),
        _line("左栏二", 60, 180, 300, 210),
        _line("中栏二", 420, 230, 720, 260),
        _line("右栏二", 900, 200, 1140, 230),
        _line("左栏三", 60, 240, 300, 270),
        _line("中栏三", 420, 290, 720, 320),
        _line("右栏三", 900, 260, 1140, 290),
    ]
    assert _texts(reading_order(lines, width=PAGE_W, height=PAGE_H)) == [
        "左栏一",
        "左栏二",
        "左栏三",
        "中栏一",
        "中栏二",
        "中栏三",
        "右栏一",
        "右栏二",
        "右栏三",
    ]


def test_column_sequential_order_untouched() -> None:
    """原始顺序已经是"整栏读完再下一栏"且两栏不是表格——那本来就是正确阅读顺序。"""
    lines = [
        _line("左栏一", 60, 120, 300, 150),
        _line("左栏二", 60, 180, 300, 210),
        _line("右栏一", 900, 140, 1140, 170),
        _line("右栏二", 900, 200, 1140, 230),
    ]
    assert _texts(reading_order(lines, width=PAGE_W, height=PAGE_H)) == [
        "左栏一",
        "左栏二",
        "右栏一",
        "右栏二",
    ]


def test_full_width_title_goes_first() -> None:
    """通栏标题横跨两边：竖切不成立，先横切把标题提出来，再切下面的两栏。"""
    lines = [
        _line("左栏一", 60, 300, 300, 330),
        _line("右栏一", 900, 320, 1140, 350),
        _line("左栏二", 60, 360, 300, 390),
        _line("右栏二", 900, 380, 1140, 410),
        _line("通栏标题", 60, 100, 1140, 150),
    ]
    assert _texts(reading_order(lines, width=PAGE_W, height=PAGE_H)) == [
        "通栏标题",
        "左栏一",
        "左栏二",
        "右栏一",
        "右栏二",
    ]


def test_aligned_table_rows_read_row_by_row() -> None:
    """数据表：每列的行在横向上对齐，应按行读（左→右），不能整列读完再下一列。"""
    lines = [
        _line("姓名", 60, 120, 200, 150),
        _line("年龄", 400, 120, 520, 150),
        _line("城市", 760, 120, 900, 150),
        _line("张三", 60, 180, 200, 210),
        _line("28", 400, 180, 520, 210),
        _line("北京", 760, 180, 900, 210),
        _line("李四", 60, 240, 200, 270),
        _line("31", 400, 240, 520, 270),
        _line("上海", 760, 240, 900, 270),
    ]
    assert _texts(reading_order(lines, width=PAGE_W, height=PAGE_H)) == [
        "姓名",
        "年龄",
        "城市",
        "张三",
        "28",
        "北京",
        "李四",
        "31",
        "上海",
    ]


def test_sidebar_block_moves_ahead_when_order_broken() -> None:
    """左窄侧栏 + 右侧正文：原始顺序被打乱时应把侧栏整块提到前面。

    若原始顺序本来就是自上而下（侧栏与正文交错但 y 单调），则按"最上面的先读"
    不动它——那种交错的 y 顺序本身是可读的，强拆反而会打断正文。
    """
    lines = [
        _line("正文一", 400, 120, 1140, 150),
        _line("正文二", 400, 300, 1140, 330),
        _line("侧栏一", 40, 200, 240, 230),
        _line("侧栏二", 40, 380, 240, 410),
        _line("正文三", 400, 480, 1100, 510),
    ]
    assert _texts(reading_order(lines, width=PAGE_W, height=PAGE_H)) == [
        "侧栏一",
        "侧栏二",
        "正文一",
        "正文二",
        "正文三",
    ]


def _canvas(rules: list[tuple[int, int, int, int]]) -> np.ndarray:
    """白底画黑线，模拟票面/界面里的横线。"""
    image = Image.new("L", (800, 600), 255)
    draw = ImageDraw.Draw(image)
    for x0, y0, x1, y1 in rules:
        draw.line((x0, y0, x1, y1), fill=0, width=2)
    return np.asarray(image)


def test_ticket_grid_lines_mean_form() -> None:
    """票面：多条通栏横线纵向铺开 ⇒ 判成表单，按行读。"""
    gray = _canvas([(40, y, 760, y) for y in (120, 220, 320, 420, 500)])
    assert looks_like_form(gray) is True


def test_two_rules_are_not_a_form() -> None:
    """只有页眉页脚两条线，不是表格。"""
    gray = _canvas([(40, 30, 760, 30), (40, 570, 760, 570)])
    assert looks_like_form(gray) is False


def test_form_like_forces_row_order() -> None:
    """给 ``form_like=True`` 时，即使存在竖直空白沟也按行读，不按栏切。"""
    lines = [
        _line("金额", 60, 400, 200, 430),
        _line("1,299.00", 700, 400, 860, 430),
        _line("税额", 60, 480, 200, 510),
        _line("77.94", 700, 480, 820, 510),
    ]
    scrambled = [lines[1], lines[3], lines[0], lines[2]]
    assert _texts(reading_order(scrambled, width=PAGE_W, height=PAGE_H, form_like=True)) == [
        "金额",
        "1,299.00",
        "税额",
        "77.94",
    ]


def test_narrow_gap_is_not_a_column() -> None:
    """两三像素的缝是字间距，不是栏间距：不该被切成两栏。"""
    lines = [
        _line("第一段", 60, 120, 560, 150),
        _line("第二段", 570, 120, 1140, 150),
        _line("第三段", 60, 180, 560, 210),
        _line("第四段", 570, 180, 1140, 210),
    ]
    assert _texts(reading_order(lines, width=PAGE_W, height=PAGE_H)) == [
        "第一段",
        "第二段",
        "第三段",
        "第四段",
    ]


def test_invoice_form_keeps_row_order() -> None:
    """票面/表单：多单元格行占一定比例时按行读，不许按栏切。

    真实病象（2026-12-03 合成发票 tilt 档）：票面左侧「购买方信息」是竖排窄条，
    右边是取值，再往右是金额/税率；按栏切开后「金额、税率、税额」被甩到整段末尾，
    字形全对、整段字符错误率 36.6%。判成表单后只做行序，降到 15.0%。
    """
    expect = [
        ("名称", 60, 300, 140, 330),
        ("吉林省爱智汇人工智能科技有限公司", 400, 300, 1000, 330),
        ("信用代码", 60, 380, 200, 410),
        ("91220100MA17Q4XL8K", 400, 380, 860, 410),
        ("货物名称", 60, 600, 200, 630),
        ("规格", 420, 600, 500, 630),
        ("数量", 620, 600, 700, 630),
        ("单价", 820, 600, 900, 630),
        ("金额", 1020, 600, 1100, 630),
        ("技术服务费", 60, 680, 260, 710),
        ("项", 420, 680, 460, 710),
        ("1", 620, 680, 640, 710),
        ("1,299.00", 820, 680, 960, 710),
        ("1,299.00", 1020, 680, 1160, 710),
        ("合计", 60, 760, 140, 790),
        ("1,299.00", 820, 760, 960, 790),
        ("77.94", 1020, 760, 1120, 790),
    ]
    ordered = [_line(*item) for item in expect]
    # 原始顺序按 x 粗分再拼：先吐右半边（x ≥ 800），再吐左半边，模拟按视觉块输出。
    scrambled = [line for line in ordered if line[0][0] >= 800] + [line for line in ordered if line[0][0] < 800]
    assert _texts(reading_order(scrambled, width=PAGE_W, height=PAGE_H)) == [item[0] for item in expect]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
