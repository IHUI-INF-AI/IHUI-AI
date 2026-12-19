# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""news_ingestor 纯逻辑单测(不连 DB、不发外网)。"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

from app.services.news_ingestor import (
    NEWS_SOURCE_MARKER,
    _load_font,
    _wrap_text,
    build_content_html,
    classify_category,
    extract_og_image_from_html,
    extract_original_url,
    extract_source_name,
    format_source_time,
    generate_branded_cover,
    is_fetchable_url,
    normalize_title,
)


def test_normalize_title_strips_punctuation_and_spaces():
    assert normalize_title("OpenAI 发布 GPT-6!") == "openai发布gpt6"
    assert normalize_title("  ") == ""


def test_classify_category_keywords_and_fallback():
    assert classify_category({"title": "OpenAI 发布全新多模态模型"}) == "AI 模型发布"
    assert classify_category({"title": "欧盟出台 AI 监管新法规"}) == "政策法规"
    assert classify_category({"title": "某公司获 10 亿融资", "summary": "估值创新高"}) == "创业投资"
    assert classify_category({"title": "论文提出新的证明方法"}) == "AI 学术前沿"
    assert classify_category({"title": "发生了什么", "category": "tip"}) == "科技前沿"
    assert classify_category({"title": "发生了什么"}) == "AI 产业动态"


def test_extract_source_fields():
    item = {
        "source": {"name": "OpenAI 官网动态"},
        "links": {"original": "https://openai.com/index/demo"},
        "publishedAt": "2026-12-18T11:30:00.000Z",
    }
    assert extract_source_name(item) == "OpenAI 官网动态"
    assert extract_original_url(item) == "https://openai.com/index/demo"
    assert format_source_time(item["publishedAt"]) == "2026-12-18 19:30"
    assert extract_source_name({}) == "公开信源"
    assert extract_original_url({"links": {"original": "javascript:alert(1)"}}) == ""


def test_build_content_html_marks_source_and_escapes():
    html_text = build_content_html(
        title="标题",
        summary="<script>alert(1)</script> 摘要 & 更多",
        source_name="A&B 官网",
        original_url="https://example.com/a?x=1&y=2",
        published_at="2026-12-19 08:00",
    )
    assert NEWS_SOURCE_MARKER in html_text
    assert "<script>" not in html_text
    assert "&lt;script&gt;" in html_text
    assert "A&amp;B 官网" in html_text
    assert 'rel="noopener noreferrer nofollow"' in html_text
    assert "原文发布：2026-12-19 08:00" in html_text


def test_extract_og_image_from_html_and_url_safety():
    page = """
    <html><head>
      <meta property="og:title" content="标题">
      <meta property="og:image" content="/images/cover.jpg">
    </head></html>
    """
    assert extract_og_image_from_html(page, "https://news.example.com/a/b") == (
        "https://news.example.com/images/cover.jpg"
    )
    page2 = '<meta name="twitter:image" content="https://cdn.example.com/x.png">'
    assert extract_og_image_from_html(page2, "https://example.com") == "https://cdn.example.com/x.png"
    assert extract_og_image_from_html("<html></html>", "https://example.com") is None
    assert not is_fetchable_url("http://127.0.0.1/x.png")
    assert not is_fetchable_url("http://192.168.1.2/x.png")
    assert not is_fetchable_url("file:///etc/passwd")
    assert is_fetchable_url("https://cdn.example.com/x.png")


def test_wrap_text_keeps_english_words_whole():
    canvas = Image.new("RGB", (960, 540))
    draw = ImageDraw.Draw(canvas)
    font = _load_font(52, bold=True)
    lines = _wrap_text(
        draw,
        "Jan Leike 转发 Neel Nanda 从 Google 辞职：AI 发展过快，需放缓开发、加快安全",
        font,
        max_width=820,
        max_lines=3,
    )
    joined = "".join(line.replace(" ", "") for line in lines)
    assert "Google" in joined
    assert all("G" != line[-1:] for line in lines)
    assert all(draw.textlength(line, font=font) <= 820 for line in lines)


def test_generate_branded_cover_writes_jpeg(tmp_path: Path, monkeypatch):
    monkeypatch.setenv("NEWS_COVER_DIR", str(tmp_path))
    url = generate_branded_cover(
        title="OpenAI 发布新一代多模态模型，推理能力大幅提升",
        category="AI 模型发布",
        source_name="OpenAI 官网动态",
        filename="test-cover.jpg",
    )
    assert url == "/uploads/news-covers/test-cover.jpg"
    saved = tmp_path / "test-cover.jpg"
    assert saved.exists() and saved.stat().st_size > 5000
    assert saved.read_bytes()[:2] == b"\xff\xd8"  # JPEG 魔数
    # 同文件已存在时直接复用,不重复生成
    before = saved.stat().st_mtime_ns
    assert generate_branded_cover(
        title="另一个标题",
        category="AI 产业动态",
        source_name="来源",
        filename="test-cover.jpg",
    ) == url
    assert saved.stat().st_mtime_ns == before
