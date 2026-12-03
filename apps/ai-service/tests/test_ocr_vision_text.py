# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""看图转写（vision_text）与读图三档（read_image_text）的判据测试。

判据只有一条轴：**能读到的必须真读到，读不到必须给具名原因，回落必须留痕**。
所有网络调用都被注入的假 post 替掉，测试不碰真模型、不吃配额。
"""

from __future__ import annotations

import io
import urllib.error

import pytest
from PIL import Image

from app.services.sag2_lexical import ocr_text, vision_text


def _png(width: int = 64, height: int = 40) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (width, height), (255, 255, 255)).save(buffer, format="PNG")
    return buffer.getvalue()


def _ok(text: str):
    def _call(url, payload, key, timeout):
        return {"choices": [{"message": {"content": text}}]}

    return _call


def _http_error(code: int):
    def _call(url, payload, key, timeout):
        raise urllib.error.HTTPError(url, code, "x", {}, io.BytesIO(b""))

    return _call


def _timeout():
    def _call(url, payload, key, timeout):
        raise TimeoutError("slow")

    return _call


@pytest.fixture()
def image_file(tmp_path):
    target = tmp_path / "shot.png"
    target.write_bytes(_png())
    return str(target)


@pytest.fixture()
def _keys(monkeypatch):
    for name in ("AGNES_API_KEY", "OPENROUTER_API_KEY"):
        monkeypatch.setenv(name, "test-key")
    for name in ("AGNES_API_BASE", "OPENROUTER_API_BASE"):
        monkeypatch.delenv(name, raising=False)


# ---------------------------------------------------------------------------
# vision_text
# ---------------------------------------------------------------------------


def test_正常转写带引擎归属(image_file, _keys) -> None:
    text, engine, reason = vision_text.transcribe_image(
        image_file, chain=(("agnes", "agnes-3.0-flash", 30),), post=_ok("第一行正文在这里\n第二行正文也在这里")
    )
    assert text == "第一行正文在这里\n第二行正文也在这里"
    assert engine == "vision:agnes-3.0-flash"
    assert reason == ""


def test_围栏被剥掉(image_file, _keys) -> None:
    body = "```\n这里是被围栏包住的识别正文\n```"
    text, _engine, _reason = vision_text.transcribe_image(
        image_file, chain=(("agnes", "m", 30),), post=_ok(body)
    )
    assert text == "这里是被围栏包住的识别正文"


def test_看图问答把问题带进提示词(image_file, _keys) -> None:
    seen: dict[str, object] = {}

    def _capture(url, payload, key, timeout):
        seen["prompt"] = payload["messages"][0]["content"][0]["text"]
        return {"choices": [{"message": {"content": "210"}}]}

    answer, engine, reason = vision_text.answer_image(
        image_file, "最高那个月的工单量是多少件？", chain=(("agnes", "m", 30),), post=_capture
    )
    assert answer == "210"
    assert engine == "vision:m"
    assert reason == ""
    assert "最高那个月的工单量是多少件？" in str(seen["prompt"])


def test_看图问答允许短答案(image_file, _keys) -> None:
    # 转写档要求 ≥12 字（防噪声当正文），问答档不能沿用：一个数字就是合法答案。
    answer, _engine, _reason = vision_text.answer_image(
        image_file, "几月最高？", chain=(("agnes", "m", 30),), post=_ok("四月")
    )
    assert answer == "四月"


def test_看图问答全档失败给具名原因(image_file, _keys) -> None:
    answer, engine, reason = vision_text.answer_image(
        image_file,
        "几月最高？",
        chain=(("agnes", "m1", 30), ("openrouter", "m2", 30)),
        post=_http_error(402),
    )
    assert (answer, engine) == (None, "none")
    assert "m1:http-402" in reason and "m2:http-402" in reason


def test_配额耗尽自动试下一档(_keys) -> None:
    calls: list[str] = []

    def _post(url, payload, key, timeout):
        calls.append(payload["model"])
        if payload["model"] == "first":
            raise urllib.error.HTTPError(url, 402, "quota", {}, io.BytesIO(b""))
        return {"choices": [{"message": {"content": "第二档读到的正文内容比较长一些"}}]}

    text, engine, _reason = vision_text.transcribe_bytes(
        _png(),
        chain=(("agnes", "first", 30), ("agnes", "second", 30)),
        post=_post,
    )
    assert engine == "vision:second"
    assert text == "第二档读到的正文内容比较长一些"
    assert calls == ["first", "second"]


def test_全部失败逐档报因(_keys) -> None:
    text, engine, reason = vision_text.transcribe_bytes(
        _png(),
        chain=(("agnes", "a", 30), ("openrouter", "b", 30)),
        post=_http_error(429),
    )
    assert text is None and engine == "none"
    assert "a:http-429" in reason and "b:http-429" in reason


def test_超时也算这一档不可用(_keys) -> None:
    text, engine, reason = vision_text.transcribe_bytes(
        _png(), chain=(("agnes", "a", 30),), post=_timeout()
    )
    assert text is None and engine == "none"
    assert reason == "a:TimeoutError"


def test_空结果不算读到(image_file, _keys) -> None:
    text, engine, reason = vision_text.transcribe_image(
        image_file, chain=(("agnes", "a", 30),), post=_ok("   \n  ")
    )
    assert text is None and engine == "none"
    assert reason.endswith(":empty")


def test_缺密钥报缺件而不是发请求(_keys, monkeypatch) -> None:
    for name in ("AGNES_API_KEY", "OPENROUTER_API_KEY"):
        monkeypatch.delenv(name, raising=False)
    called = False

    def _post(url, payload, key, timeout):
        nonlocal called
        called = True
        return {"choices": [{"message": {"content": "不该被调用到这里"}}]}

    text, engine, reason = vision_text.transcribe_bytes(
        _png(), chain=(("agnes", "a", 30),), post=_post
    )
    assert called is False
    assert text is None and reason == "a:missing-key"


def test_坏图给解码原因(_keys) -> None:
    text, engine, reason = vision_text.transcribe_bytes(
        b"not-an-image", chain=(("agnes", "a", 30),), post=_ok("x")
    )
    assert text is None and engine == "none"
    assert reason.startswith("decode-failed:")


def test_默认链把号池Gemini排在免费档之前() -> None:
    """2026-12-03 实测：号池 Gemini 两套题全中，agnes 余额归零时要能接力。"""
    providers = [provider for provider, _model, _timeout in vision_text.DEFAULT_CHAIN]
    assert "gemini" in providers
    assert providers.index("gemini") < providers.index("openrouter")
    assert vision_text._BASES["gemini"].endswith("/v1beta/openai")  # noqa: SLF001 - 判据即这条端点


def test_缩图说明记录原尺寸() -> None:
    _url, note = vision_text.to_data_url(_png(2000, 1000), max_side=1600)
    assert note == "1600x800<-2000x1000"


def test_小图不放大() -> None:
    _url, note = vision_text.to_data_url(_png(320, 200), max_side=1600)
    assert note == "320x200"


def test_未配凭据时模型列表为空(monkeypatch) -> None:
    for name in ("AGNES_API_KEY", "OPENROUTER_API_KEY"):
        monkeypatch.delenv(name, raising=False)
    assert vision_text.available_models() == ()


# ---------------------------------------------------------------------------
# read_image_text 三档
# ---------------------------------------------------------------------------


def test_fast_档不碰视觉模型(image_file, monkeypatch) -> None:
    monkeypatch.setattr(
        vision_text,
        "transcribe_image",
        lambda *a, **k: pytest.fail("fast 档不该调用视觉模型"),
    )
    monkeypatch.setattr(ocr_text, "ocr_image", lambda path, langs=None: ("本地读到的文字", "rapidocr", ""))
    text, engine, _reason = ocr_text.read_image_text(image_file, mode="fast")
    assert (text, engine) == ("本地读到的文字", "rapidocr")


def test_accurate_档走视觉(image_file, monkeypatch) -> None:
    monkeypatch.setattr(
        vision_text,
        "transcribe_image",
        lambda path, chain=None: ("视觉读到的文字", "vision:agnes-3.0-flash", ""),
    )
    text, engine, _reason = ocr_text.read_image_text(image_file, mode="accurate")
    assert (text, engine) == ("视觉读到的文字", "vision:agnes-3.0-flash")


def test_accurate_档视觉失败回落且留痕(image_file, monkeypatch) -> None:
    monkeypatch.setattr(
        vision_text,
        "transcribe_image",
        lambda path, chain=None: (None, "none", "a:http-403"),
    )
    monkeypatch.setattr(ocr_text, "ocr_image", lambda path, langs=None: ("本地兜底文字", "rapidocr", ""))
    text, engine, reason = ocr_text.read_image_text(image_file, mode="accurate")
    assert (text, engine) == ("本地兜底文字", "rapidocr")
    assert reason == "vision-failed:a:http-403"


def test_accurate_档两路都失败给合并原因(image_file, monkeypatch) -> None:
    monkeypatch.setattr(vision_text, "transcribe_image", lambda path, chain=None: (None, "none", "a:empty"))
    monkeypatch.setattr(ocr_text, "ocr_image", lambda path, langs=None: (None, "none", "no-ocr-engine"))
    text, engine, reason = ocr_text.read_image_text(image_file, mode="accurate")
    assert text is None and engine == "none"
    assert reason == "vision-failed:a:empty|ocr:no-ocr-engine"


def test_auto_档顺序可信时不升视觉(image_file, monkeypatch) -> None:
    monkeypatch.setattr(
        ocr_text,
        "ocr_image_detailed",
        lambda path, langs=None: ("OCR 读到的单栏正文", "rapidocr", "", {"layout": "single", "moved": 0.0}),
    )
    monkeypatch.setattr(
        vision_text,
        "transcribe_image",
        lambda *a, **k: pytest.fail("单栏上视觉与 OCR 持平，auto 不该升"),
    )
    text, engine, _reason = ocr_text.read_image_text(image_file, mode="auto")
    assert (text, engine) == ("OCR 读到的单栏正文", "rapidocr")


def test_auto_档位移大也照用OCR只留痕(image_file, monkeypatch) -> None:
    # 视觉模型的顺序是随机量（同一张图 4 遍里 1 遍读反），所以顺序问题不交给它；
    # 位移大只在 reason 里留痕，正文仍用确定性的几何重排结果。
    monkeypatch.setattr(
        ocr_text,
        "ocr_image_detailed",
        lambda path, langs=None: ("OCR 读到的多栏正文", "rapidocr", "", {"layout": "multicol", "moved": 0.92}),
    )
    monkeypatch.setattr(
        vision_text,
        "transcribe_image",
        lambda *a, **k: pytest.fail("位移大不等于要付一次模型调用"),
    )
    text, engine, reason = ocr_text.read_image_text(image_file, mode="auto")
    assert (text, engine) == ("OCR 读到的多栏正文", "rapidocr")
    assert reason == "order-moved:0.92"


def test_auto_档读不到且视觉也不可用给合并原因(image_file, monkeypatch) -> None:
    monkeypatch.setattr(
        ocr_text,
        "ocr_image_detailed",
        lambda path, langs=None: (None, "none", "empty", {"layout": "unknown", "moved": 0.0}),
    )
    monkeypatch.setattr(vision_text, "transcribe_image", lambda path, chain=None: (None, "none", "a:http-429"))
    text, engine, reason = ocr_text.read_image_text(image_file, mode="auto")
    assert text is None and engine == "none"
    assert reason == "ocr:empty|vision:a:http-429"


def test_auto_档读不到才升视觉(image_file, monkeypatch) -> None:
    monkeypatch.setattr(
        ocr_text,
        "ocr_image_detailed",
        lambda path, langs=None: (None, "none", "empty", {"layout": "unknown", "moved": 0.0}),
    )
    monkeypatch.setattr(
        vision_text,
        "transcribe_image",
        lambda path, chain=None: ("视觉补上的文字", "vision:agnes-2.5-flash", ""),
    )
    text, engine, reason = ocr_text.read_image_text(image_file, mode="auto")
    assert (text, engine) == ("视觉补上的文字", "vision:agnes-2.5-flash")
    assert reason == "ocr-failed:empty"


def test_auto_档两路皆空给合并原因(image_file, monkeypatch) -> None:
    monkeypatch.setattr(
        ocr_text, "ocr_image_detailed", lambda path, langs=None: (None, "none", "empty", {"layout": "unknown", "moved": 0.0})
    )
    monkeypatch.setattr(vision_text, "transcribe_image", lambda path, chain=None: (None, "none", "a:missing-key"))
    text, _engine, reason = ocr_text.read_image_text(image_file, mode="auto")
    assert text is None
    assert reason == "ocr:empty|vision:a:missing-key"


def test_未知档位直接拒(image_file) -> None:
    text, engine, reason = ocr_text.read_image_text(image_file, mode="turbo")
    assert text is None and engine == "none"
    assert reason == "bad-mode:turbo"


def test_状态里报出可用视觉模型(monkeypatch) -> None:
    monkeypatch.setenv("AGNES_API_KEY", "k")
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    info = ocr_text.ocr_available()
    assert "agnes-3.0-flash" in info["vision_models"]


def test_llm_providers_优先于过期同名环境变量(monkeypatch) -> None:
    """机器级同名变量是过期密钥时，必须用 LLM_PROVIDERS 里那把手（实测 401 的真因）。"""
    monkeypatch.setenv("AGNES_API_KEY", "stale-key")
    monkeypatch.setenv("LLM_PROVIDERS", '{"agnes": {"api_key": "fresh-key", "api_base": "https://x/v1"}}')
    base, key = vision_text._credential("agnes")
    assert (base, key) == ("https://x/v1", "fresh-key")


def test_llm_providers_缺失时回落单独环境变量(monkeypatch) -> None:
    monkeypatch.delenv("LLM_PROVIDERS", raising=False)
    monkeypatch.setenv("AGNES_API_KEY", "k")
    base, key = vision_text._credential("agnes")
    assert base == "https://apihub.agnes-ai.com/v1" and key == "k"





def test_行位移比例_顺序不变为零_打乱为满分() -> None:
    a, b, c = object(), object(), object()
    assert ocr_text._moved_ratio([id(x) for x in (a, b, c)], [id(x) for x in (a, b, c)]) == 0.0
    assert ocr_text._moved_ratio([id(x) for x in (a, b, c)], [id(x) for x in (c, b, a)]) == 0.6667


def test_auto_档位移未到阈值不升视觉(image_file, monkeypatch) -> None:
    monkeypatch.setattr(
        ocr_text,
        "ocr_image_detailed",
        lambda path, langs=None: ("OCR 正文", "rapidocr", "", {"layout": "multicol", "moved": 0.15}),
    )
    monkeypatch.setattr(
        vision_text,
        "transcribe_image",
        lambda *a, **k: pytest.fail("位移未到 0.4，不该为一次模型调用付钱"),
    )
    text, engine, _reason = ocr_text.read_image_text(image_file, mode="auto")
    assert (text, engine) == ("OCR 正文", "rapidocr")
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
