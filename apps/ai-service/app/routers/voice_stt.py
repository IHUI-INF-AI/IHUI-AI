# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="attr-defined"

"""Voice STT 路由 — 语音转文字(零成本本地推理版)。

POST /api/voice/stt 接收 multipart/form-data 音频文件,调用本地转写引擎进行 STT。
完全免费、离线可用,不依赖任何付费 API。

2026-12-18 起首选 SenseVoiceSmall ONNX int8(sherpa-onnx,239MB 本地模型):
中文/英文/日韩粤多语种自动识别 + 标点 + ITN,本机实测单句约 0.3s;配置不到
位或推理失败自动回落 faster-whisper(原有链路完整保留)。``transcribe_path_sync``
是全仓唯一引擎选择入口,``/voice/stt``、实时语音、MCP 工具桥全部复用它。

2026-07-28 重构:从 litellm.atranscription(走 OpenAI Whisper 付费 API)迁移到
faster-whisper 本地推理(CTranslate2 后端,base 模型 74MB,首次下载后离线)。
- 用户硬约束:不想花一分钱
- 模型:size 默认 "small"(2026-08-31 从 base 升级,483MB,中文识别精度显著提升,
  CPU int8 下短语音推理约 2-5 秒仍可接受);可用环境变量 WHISPER_MODEL_SIZE 覆盖
- 模型缓存:首次使用自动下载到 ~/.cache/huggingface,之后永久离线
- 线程安全:全局单例 _whisper_model,首次请求懒加载

2026-10-15 修复(STT 一直是 stub、返回假文本的根因):
  旧实现**只有**"从 HuggingFace 下载到 ~/.cache/huggingface"这一条路,而生产
  ai-service 以 **LocalSystem** 账号跑(nssm IHUI-AI-SERVICE),它的 HOME 是
  `C:\\Windows\\System32\\config\\systemprofile`,与交互式用户不是同一个目录;再加
  本机到 huggingface.co 直连不通 ⇒ 两条路同时断,每次请求都抛异常 → 被 except 兜成
  `stub=True` 的假文本(界面上表现为"能录音、能返回,但永远是错的/空的")。
  新增 `WHISPER_MODEL_DIR`:指向**预先下好的本地模型目录**时直接加载,不再联网、
  不看 HOME。这是服务形态下唯一可靠的加载方式,也让"离线可用"真正成立。
"""

import asyncio
import contextlib
import io
import logging
import os
import re
import wave
from collections.abc import Iterator
from pathlib import Path
from threading import Lock
from typing import Any

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

# 必须排在任何 os.environ.get 之前:导入即把 .env 同步进 os.environ(SENSEVOICE_* /
# WHISPER_* 都在本模块导入期读成常量)。不导入 config 的入口(如单独的语音进程)
# 会静默读不到 .env,这是 2026-12-16 生产 STT 恒 stub 的根因,这里显式兜住。
from app.core import config as _core_config  # noqa: F401 - 导入副作用:F401 仅为同步环境变量
from app.utils.atomic_io import write_bytes_to_tempfile

logger = logging.getLogger(__name__)

router = APIRouter()

# STT 模型尺寸(环境变量可覆盖;small=483MB 中文精度优先,base=74MB 内存受限时回退)
_WHISPER_SIZE = os.environ.get("WHISPER_MODEL_SIZE", "small")

# 本地模型目录(2026-10-15 新增,服务形态下的**首选**加载方式,见模块 docstring)。
# 指向一个已下好的 CTranslate2 模型目录(含 config.json + model.bin)时直接加载,
# 不联网、不依赖 HOME/用户缓存。为空则回落旧的"按尺寸名从 HF 下载"逻辑。
_WHISPER_MODEL_DIR = os.environ.get("WHISPER_MODEL_DIR", "").strip()

# 推理设备(2026-12-01 新增):`auto` 先试 CUDA 再落 CPU;`cuda`/`cpu` 则只认显式设备,
# 配了跑不起来就报错,不静默换档。CPU int8 转写一句 9 秒语音实测 2707ms(本机 i7),
# 而 RTX 3060 上同模型通常 5~10 倍,这是"实时对话"首响里最大的一块。
_WHISPER_DEVICE = os.environ.get("WHISPER_DEVICE", "auto").strip().lower() or "auto"
_WHISPER_COMPUTE_TYPE = os.environ.get("WHISPER_COMPUTE_TYPE", "").strip().lower()

# 转写引导词(2026-12-03 定):一句简体中文的"这是办公会议记录"能把两件事一次压住 ——
# ① 繁体输出:同一段中文音频,不给引导词时 Whisper 会把「票据/双远端/别」写成繁体,
#   与简体索引混在一张表里,检索直接失配;② 上下文错字:纪要被写成"既要"、兜底写成"都底"。
# 实测(六条合成语音):无引导词 10.52% → 有引导词 3.48%;另六条留出集 15.62% → 2.07%。
# 英文音频实测不受影响(同一份 wav 加不加引导词输出逐字相同),所以不做语言分支。
# 留空(`WHISPER_INITIAL_PROMPT=""`)即回到无引导词的老行为。
_WHISPER_INITIAL_PROMPT = os.environ.get(
    "WHISPER_INITIAL_PROMPT", "以下内容是简体中文的办公会议记录，请用简体中文输出。"
).strip()

# 推理束宽(2026-12-16 实测后定档):10 句中文合成语音、生产同款 small / CPU int8 两轮对照 ——
# beam_size=5 平均 CER 10.10% / 6.61s,beam_size=1 平均 CER 10.34% / 5.41s(快约 18%,
# 字错率只差 0.24 个百分点,第一轮 10 句两档逐字相同)。默认取 1;WHISPER_BEAM_SIZE 可退回 5。
_WHISPER_BEAM_SIZE = max(1, int(os.environ.get("WHISPER_BEAM_SIZE") or "1"))

# STT 默认模型名(用于响应字段,标识用的引擎)
_DEFAULT_STT_MODEL = f"whisper-{_WHISPER_SIZE}-local"

# faster-whisper 模型单例(懒加载,线程安全)
# 首次请求时下载/加载模型(默认 small 483MB,CPU int8 推理)
_whisper_model: Any = None
_whisper_model_lock = Lock()
# 推理锁(不是加载锁):同一个 WhisperModel 不能被两条线程同时 transcribe。
# 见 _transcribe_sync 的注释 —— 2026-12-03 实测并发会把 3 秒音频拖到 11 秒。
_whisper_infer_lock = Lock()

# add_dll_directory 返回的句柄必须一直持有,否则目录会被系统撤销
_DLL_DIR_HANDLES: list[Any] = []

# ── SenseVoice 本地引擎(2026-12-18 接入) ─────────────────────────────────────
# 阿里开源 FunASR SenseVoiceSmall 的 ONNX int8 量化版(sherpa-onnx 2.x 推理):
# 中/英/日/韩/粤多语种自动识别 + 标点 + ITN(逆文本归一化,把"早上九点"写成 9 点),
# 本机实测官方 zh.wav 单句约 0.29s,比 faster-whisper small(约 2.7~3s)快一个数量级;
# 模型 239MB,完全离线、零成本。作为**首选引擎**:配置到位且依赖已装时优先走它,
# 任何异常(解码失败/模型不在位/加载失败)自动回落 faster-whisper,既有链路不断。
_SENSEVOICE_MODEL_DIR = os.environ.get("SENSEVOICE_MODEL_DIR", "").strip()
_SENSEVOICE_ENABLED = os.environ.get("SENSEVOICE_ENABLED", "1").strip().lower() not in {
    "0",
    "false",
    "off",
    "no",
    "disabled",
}
_SENSEVOICE_MODEL_FILE = (
    os.environ.get("SENSEVOICE_MODEL_FILE", "model.int8.onnx").strip() or "model.int8.onnx"
)
_SENSEVOICE_TOKENS_FILE = (
    os.environ.get("SENSEVOICE_TOKENS_FILE", "tokens.txt").strip() or "tokens.txt"
)
_SENSEVOICE_NUM_THREADS = max(1, int(os.environ.get("SENSEVOICE_NUM_THREADS") or "2"))
# 响应里的模型标识(客户端/日志按它区分实际服务的引擎)
_SENSEVOICE_MODEL_NAME = "sensevoice-small-local"
# sherpa-onnx 结果文本里可能残留 <|zh|>/<|NEUTRAL|>/<|Speech|> 这类标签,统一清掉
_SENSEVOICE_TAG_RE = re.compile(r"<\|[^|>]*\|>")

# SenseVoice 模型单例(懒加载,线程安全);推理同样串行(原生解码器不是线程安全的)
_sensevoice_model: Any = None
_sensevoice_model_lock = Lock()
_sensevoice_infer_lock = Lock()
_sensevoice_warmed = False
_sensevoice_missing_warned = False


def _ensure_nvidia_dll_dirs() -> None:
    """把 pip 装的 nvidia-*-cu12 的 bin 目录注册进 DLL 搜索路径。

    Windows 上 ctranslate2 加载 CUDA 后端时按名字直接找 `cublas64_12.dll` /
    `cudnn64_9.dll`,这两个 DLL 不在系统 PATH 里就报 "Library ... not found or
    cannot be loaded"。这里在加载模型前把 site-packages/nvidia/*/bin 全部注册进去,
    做到"装了就能跑",不去动系统 PATH(动 PATH 要重启进程才生效,还会污染其他程序)。
    """
    roots: list[str] = []
    with contextlib.suppress(Exception):
        import site

        roots.extend(site.getsitepackages())
    with contextlib.suppress(Exception):
        import sysconfig

        purelib = sysconfig.get_paths().get("purelib")
        if purelib:
            roots.append(purelib)
    for root in dict.fromkeys(roots):
        nvidia = Path(root) / "nvidia"
        if not nvidia.is_dir():
            continue
        for bin_dir in sorted(nvidia.glob("*/bin")):
            if not bin_dir.is_dir():
                continue
            # 两种机制一起上:add_dll_directory 管 ctypes 一路,进程 PATH 管 LoadLibrary 一路
            # (ctranslate2 的 CUDA loader 走后者,只加前者会继续报 cublas64_12.dll 找不到)。
            os.environ["PATH"] = f"{bin_dir}{os.pathsep}" + os.environ.get("PATH", "")
            with contextlib.suppress(OSError, AttributeError):
                _DLL_DIR_HANDLES.append(os.add_dll_directory(str(bin_dir)))


class STTResponse(BaseModel):
    """STT 转写响应。"""

    text: str
    stub: bool
    model: str


def _get_whisper_model() -> Any:
    """懒加载 faster-whisper 模型单例(线程安全)。

    默认 small 模型(483MB,中文精度优先)+ int8 量化(CPU 友好,零 GPU 依赖),
    可用环境变量 WHISPER_MODEL_SIZE 覆盖(如内存受限时设为 "base")。

    加载来源二选一(优先级从高到低):
      1. `WHISPER_MODEL_DIR`(推荐、服务形态必配):已下好的本地模型目录,
         直接加载 —— 不联网、不读 HOME 缓存。目录不在位则**报错**,不静默回退。
      2. 按 `WHISPER_MODEL_SIZE` 从 HuggingFace 下载到 ~/.cache/huggingface,
         之后永久离线(仅交互式用户可用;LocalSystem 服务账号下该缓存不可达)。

    Returns:
        faster_whisper.WhisperModel 实例。

    Raises:
        ImportError: faster-whisper 未安装。
        RuntimeError: 模型加载失败。
    """
    global _whisper_model
    if _whisper_model is not None:
        return _whisper_model

    with _whisper_model_lock:
        # 双重检查锁,避免多请求时重复加载
        if _whisper_model is not None:
            return _whisper_model

        try:
            from faster_whisper import WhisperModel
        except ImportError as e:
            raise ImportError(
                "faster-whisper 未安装,无法进行本地 STT 转写。"
                "请运行:pip install faster-whisper"
            ) from e

        model_ref = _WHISPER_SIZE
        if _WHISPER_MODEL_DIR:
            # 显式指定了本地目录:**不静默回退**。配了却不生效最阴——它会在界面上
            # 表现成"录音正常、返回正常、内容永远是假的",排查成本极高。目录不在位
            # 就明说,让运维一眼看到,而不是悄悄走回那条必然失败的联网下载路。
            if not os.path.isdir(_WHISPER_MODEL_DIR):
                raise RuntimeError(
                    f"WHISPER_MODEL_DIR={_WHISPER_MODEL_DIR!r} 不存在(或不是目录)。"
                    "服务以 LocalSystem 运行时 HOME 缓存不可达,故不回退联网下载 —— "
                    "请把模型目录放到位后重启服务。"
                )
            model_ref = _WHISPER_MODEL_DIR
            logger.info("从本地目录加载 faster-whisper 模型(离线): %s", model_ref)
        else:
            logger.info("加载 faster-whisper %s 模型(int8,CPU 推理,首次会下载)...", _WHISPER_SIZE)

        candidates: list[tuple[str, str]] = []
        if _WHISPER_DEVICE == "cuda":
            candidates.append(("cuda", _WHISPER_COMPUTE_TYPE or "float16"))
        elif _WHISPER_DEVICE == "cpu":
            candidates.append(("cpu", _WHISPER_COMPUTE_TYPE or "int8"))
        else:  # auto:先吃显卡,跑不起来再退 CPU
            candidates.append(("cuda", _WHISPER_COMPUTE_TYPE or "float16"))
            candidates.append(("cpu", "int8"))

        last_error: Exception | None = None
        dll_dirs_ready = False
        for device, compute in candidates:
            if device == "cuda" and not dll_dirs_ready:
                _ensure_nvidia_dll_dirs()
                dll_dirs_ready = True
            try:
                candidate = WhisperModel(
                    model_ref,
                    device=device,
                    compute_type=compute,
                )
                if device == "cuda":
                    # CUDA 的 WhisperModel 构造只登记设备,不会真正加载算子;cublas/cudnn
                    # 缺失要等第一次解码才炸(2027-01-01 现场:auto 选到 cuda 后启动预热
                    # 报 cublas64_12.dll not found,模型单例却留在 cuda,之后每句语音都卡到
                    # 转写超时)。auto 档必须先用一段非静音音频跑通真实推理,失败就换下一档。
                    import numpy as np

                    probe = (0.3 * np.sin(2 * np.pi * 440 * np.arange(16000) / 16000)).astype(
                        np.float32
                    )
                    probe_segments, _ = candidate.transcribe(
                        probe, language="zh", vad_filter=False, beam_size=1
                    )
                    for _ in probe_segments:  # 必须消费生成器才会真正执行推理
                        pass
            except Exception as exc:  # noqa: BLE001 - 设备不可用属于本机环境差异
                last_error = exc
                logger.warning(
                    "faster-whisper 以 device=%s compute=%s 加载或试跑失败,尝试下一档: %s",
                    device,
                    compute,
                    exc,
                )
                continue
            _whisper_model = candidate
            logger.info(
                "faster-whisper 模型加载完成: %s (device=%s, compute=%s)",
                model_ref,
                device,
                compute,
            )
            break

        if _whisper_model is None:
            raise RuntimeError(f"faster-whisper 模型加载失败: {last_error}")
        return _whisper_model


def _decode_wav_handle_to_array(wf: Any, target_sr: int = 16000) -> Any:
    """把已打开的 PCM-WAV 句柄解成 float32 单声道数组(文件路径与内存字节共用)。"""
    import numpy as np

    if wf.getcomptype() != "NONE":
        raise ValueError(f"不支持的压缩 WAV: {wf.getcomptype()}")
    channels = wf.getnchannels()
    sample_width = wf.getsampwidth()
    sample_rate = wf.getframerate()
    raw = wf.readframes(wf.getnframes())

    if not raw:
        return np.zeros(0, dtype=np.float32)
    if sample_width == 2:
        arr = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    elif sample_width == 4:
        arr = np.frombuffer(raw, dtype="<i4").astype(np.float32) / 2147483648.0
    elif sample_width == 1:
        arr = (np.frombuffer(raw, dtype=np.uint8).astype(np.float32) - 128.0) / 128.0
    else:
        raise ValueError(f"不支持的位宽: {sample_width}")

    if channels > 1:
        arr = arr.reshape(-1, channels).mean(axis=1)

    if sample_rate != target_sr and arr.size > 1:
        n_out = int(round(arr.size * target_sr / sample_rate))
        if n_out > 1:
            idx = np.linspace(0, arr.size - 1, n_out, dtype=np.float64)
            arr = np.interp(idx, np.arange(arr.size, dtype=np.float64), arr).astype(
                np.float32
            )
    return np.ascontiguousarray(arr, dtype=np.float32)


def _decode_wav_bytes_to_array(data: bytes, target_sr: int = 16000) -> Any:
    """PCM-WAV 字节直接解成 float32 单声道数组,免落临时文件。"""
    with wave.open(io.BytesIO(data), "rb") as wf:
        return _decode_wav_handle_to_array(wf, target_sr)


def _decode_wav_to_array(path: str, target_sr: int = 16000) -> Any:
    """标准库直接解 PCM-WAV 成 float32 单声道数组,绕开 PyAV 的版本差异。

    faster-whisper 1.2.1 调 `av.open(..., metadata_errors="ignore")`,而本机 PyAV 19
    的 Python 包装层没有这个形参 —— 结果每次转写都在 `decode_audio()` 抛
    TypeError,表现为"模型加载成功、转写 100% 失败"。语音链路的输入本来就是
    客户端 PCM 封的 WAV,标准库 `wave` 完全够用,不必让整条链路被一个可选
    解码库的版本卡死。

    非 WAV(如 mp3)或压缩 WAV 会抛异常,由调用方回落模型自带的解码路径。
    """
    with wave.open(path, "rb") as wf:
        return _decode_wav_handle_to_array(wf, target_sr)


def _decode_with_av(path: str, target_sr: int = 16000) -> Any:
    """用 PyAV 解任意音轨(mp3/m4a/mp4…)成 float32 单声道 16k 数组。

    为什么必须自己解:模型自带的 `decode_audio()` 在本机 PyAV 19 上必抛
    `TypeError`(它传了 `metadata_errors="ignore"`,而 19 的包装层没有这个形参)。
    结果是**只有 WAV 能转、mp3 会议录音 100% 失败** —— 2026-12-03 实测六条
    mp3 全部 `asr-failed:TypeError`,而同一模型读 wav 正常。这里绕开模型解码层,
    PyAV 自己解 + 重采样,把这条腿接回来。

    解不了(不是音轨/文件坏)就抛异常,由调用方回落路径。
    """
    import av  # noqa: PLC0415 - 可选依赖,随 faster-whisper 装
    import numpy as np  # noqa: PLC0415

    container = av.open(path)
    try:
        streams = list(container.streams.audio)
        if not streams:
            raise ValueError("no-audio-stream")
        resampler = av.AudioResampler(format="flt", layout="mono", rate=target_sr)
        chunks: list[Any] = []
        for frame in container.decode(streams[0]):
            for out in resampler.resample(frame) or []:
                chunks.append(out.to_ndarray().reshape(-1))
        if not chunks:
            return np.zeros(0, dtype=np.float32)
        return np.ascontiguousarray(np.concatenate(chunks), dtype=np.float32)
    finally:
        container.close()


def _audio_source(tmp_path: str) -> Any:
    """优先给模型喂内存数组:先按 PCM-WAV 解,再按通用音轨解,都不行才回路径。

    通用音轨这一层是修"mp3 全失败"的关键:模型自带的 `decode_audio()` 在本机
    必抛 TypeError,回落到它等于没修。
    """
    for decoder in (_decode_wav_to_array, _decode_with_av):
        try:
            arr = decoder(tmp_path)
        except Exception:  # noqa: BLE001 - 解不了不是错误,换下一条腿
            continue
        if getattr(arr, "size", 0) > 0:
            return arr
    return tmp_path


def _sensevoice_configured() -> bool:
    """SenseVoice 是否可用:开关打开 ∧ 模型目录已配 ∧ 两个模型文件都在位。"""
    global _sensevoice_missing_warned
    if not _SENSEVOICE_ENABLED or not _SENSEVOICE_MODEL_DIR:
        return False
    model_path = os.path.join(_SENSEVOICE_MODEL_DIR, _SENSEVOICE_MODEL_FILE)
    tokens_path = os.path.join(_SENSEVOICE_MODEL_DIR, _SENSEVOICE_TOKENS_FILE)
    if os.path.isfile(model_path) and os.path.isfile(tokens_path):
        return True
    if not _sensevoice_missing_warned:
        _sensevoice_missing_warned = True
        logger.warning(
            "SENSEVOICE_MODEL_DIR=%s 缺少 %s 或 %s,自动回落 faster-whisper",
            _SENSEVOICE_MODEL_DIR,
            _SENSEVOICE_MODEL_FILE,
            _SENSEVOICE_TOKENS_FILE,
        )
    return False


def _get_sensevoice_model() -> Any:
    """懒加载 SenseVoice ONNX 识别器单例(线程安全)。"""
    global _sensevoice_model
    if _sensevoice_model is not None:
        return _sensevoice_model
    with _sensevoice_model_lock:
        if _sensevoice_model is not None:
            return _sensevoice_model
        try:
            import sherpa_onnx
        except ImportError as e:
            raise ImportError(
                "sherpa-onnx 未安装,无法使用 SenseVoice。请运行:pip install sherpa-onnx"
            ) from e
        model_path = os.path.join(_SENSEVOICE_MODEL_DIR, _SENSEVOICE_MODEL_FILE)
        tokens_path = os.path.join(_SENSEVOICE_MODEL_DIR, _SENSEVOICE_TOKENS_FILE)
        try:
            recognizer = sherpa_onnx.OfflineRecognizer.from_sense_voice(
                model=model_path,
                tokens=tokens_path,
                num_threads=_SENSEVOICE_NUM_THREADS,
                use_itn=True,
                language="auto",
                debug=False,
            )
        except Exception as e:  # noqa: BLE001 - 模型文件损坏/版本不匹配统一转成可读错误
            raise RuntimeError(f"SenseVoice 模型加载失败: {e}") from e
        _sensevoice_model = recognizer
        logger.info(
            "SenseVoice 模型加载完成: %s (num_threads=%s)",
            model_path,
            _SENSEVOICE_NUM_THREADS,
        )
        return _sensevoice_model


def _clean_sensevoice_text(text: str) -> str:
    """去掉 SenseVoice 结果里可能残留的 <|zh|>/<|NEUTRAL|> 控制标签与首尾空白。"""
    return _SENSEVOICE_TAG_RE.sub("", text or "").strip()


def _decode_audio_to_16k_mono(tmp_path: str) -> Any:
    """把任意支持的音轨解成 16k 单声道 float32 数组(复用既有两条解码腿)。"""
    last_error: Exception | None = None
    for decoder in (_decode_wav_to_array, _decode_with_av):
        try:
            arr = decoder(tmp_path)
        except Exception as exc:  # noqa: BLE001 - 换下一条解码腿
            last_error = exc
            continue
        if arr is not None:
            return arr
    raise ValueError(f"无法解码音频: {last_error}")


def _sensevoice_transcribe_samples_sync(
    samples: Any, language: str | None = None
) -> str:
    """已解码 16k 单声道 float32 音频 → 文本(SenseVoice 推理唯一实现)。"""
    del language
    if getattr(samples, "size", 0) == 0:
        return ""
    recognizer = _get_sensevoice_model()
    with _sensevoice_infer_lock:
        stream = recognizer.create_stream()
        stream.accept_waveform(16000, samples)
        recognizer.decode_stream(stream)
        raw_text = getattr(stream.result, "text", "") or ""
    return _clean_sensevoice_text(raw_text)


def _sensevoice_transcribe_sync(tmp_path: str, language: str | None = None) -> str:
    """SenseVoice 同步转写(供 asyncio.to_thread 调用),返回干净文本。

    ``language`` 保留与 faster-whisper 路径同形;该 ONNX 模型按音频自动判定语种
    (实测初始化与流选项里的 language 都不会强制切换),所以以自动识别为准。
    """
    samples = _decode_audio_to_16k_mono(tmp_path)
    return _sensevoice_transcribe_samples_sync(samples, language)


def _sensevoice_transcribe_wav_bytes_sync(
    data: bytes, language: str | None = None
) -> str:
    """WAV 字节 → SenseVoice 文本(实时语音流热路径:免落盘、少一次线程切换)。"""
    samples = _decode_wav_bytes_to_array(data)
    return _sensevoice_transcribe_samples_sync(samples, language)


def _transcribe_sync(
    model: Any, tmp_path: str, language: str | None, *, vad: bool = True
) -> str:
    """同步执行 faster-whisper 转写(供 asyncio.to_thread 调用,避免阻塞事件循环)。

    ``vad`` 默认 True 保住既有调用方与端点的行为;实时语音流会传 False ——
    那边音频已经由能量 VAD 切成整段发言,模型里再跑一次 silero 是重复劳动
    (实测 4 秒中文:带 VAD 154ms、不带 137ms)。

    推理必须串行(2026-12-03 现场):`asyncio.to_thread` 起的线程**取消不掉** ——
    实时语音流里"静音 300ms 先起一次预转写、提交时没命中再转一次"这种写法,
    前一个线程还在 CTranslate2 里跑,后一个又进来,两个并发把一次 3 秒音频的
    转写拖到 11 秒(日志里 Processing audio 打印时间比 LLM 返回晚了 15 秒)。
    CTranslate2 的 WhisperModel 本来也不是线程安全的,锁在这里既保正确也保速度:
    排队是显式的,不会再出现两条线程互相踩。
    """
    # segments 是生成器,segments_iter + info
    # language=None 让模型自动检测;传 language 则强制语言
    with _whisper_infer_lock:
        segments, _info = model.transcribe(
            _audio_source(tmp_path),
            language=language,
            vad_filter=vad,
            initial_prompt=_WHISPER_INITIAL_PROMPT or None,
            beam_size=_WHISPER_BEAM_SIZE,
        )
        # 拼接所有段文本(必须在锁内消费完:生成器是惰性的,出了锁才迭代等于没锁)
        return "".join(segment.text for segment in segments).strip()


def transcribe_path_sync(
    tmp_path: str, language: str | None = None, *, vad: bool = True
) -> tuple[str, str]:
    """本地转写统一入口:优先 SenseVoice,失败/不可用回落 faster-whisper。

    返回 ``(text, model_name)``;两个引擎的偏好与回退只在这里判一次,端点、实时语音、
    工具桥全部复用这一处,避免各写一份路由逻辑导致漂移。
    """
    if _sensevoice_configured():
        try:
            return _sensevoice_transcribe_sync(tmp_path, language), _SENSEVOICE_MODEL_NAME
        except Exception as exc:  # noqa: BLE001 - 首选引擎失败必须保住可用性
            logger.warning("SenseVoice 转写失败,回落 faster-whisper: %s", exc)
    model = _get_whisper_model()
    text = _transcribe_sync(model, tmp_path, language, vad=vad)
    return text, _DEFAULT_STT_MODEL


def warmup_stt_engine() -> str:
    """预热首选转写引擎并返回模型标识(启动/会话预热用,失败向上抛由调用方记日志)。

    SenseVoice 已在启动期或前一条连接预热过时直接返回,不再每条 WebSocket 连接
    都在 ``_sensevoice_infer_lock`` 里跑一遍 1 秒空音频解码;否则用户开口第一句
    的预转写会被这条重复预热排队拖慢(生产日志实测首轮快提交因此错过)。
    """
    global _sensevoice_warmed
    if _sensevoice_configured():
        try:
            if _sensevoice_warmed and _sensevoice_model is not None:
                return _SENSEVOICE_MODEL_NAME
            import numpy as np

            recognizer = _get_sensevoice_model()
            with _sensevoice_infer_lock:
                stream = recognizer.create_stream()
                stream.accept_waveform(16000, np.zeros(16000, dtype=np.float32))
                recognizer.decode_stream(stream)
            _sensevoice_warmed = True
            return _SENSEVOICE_MODEL_NAME
        except Exception as exc:  # noqa: BLE001 - 预热失败退回 whisper 预热
            logger.warning("SenseVoice 预热失败,回落 faster-whisper: %s", exc)
    _get_whisper_model()
    return _DEFAULT_STT_MODEL


async def transcribe_bytes(
    data: bytes, filename: str, language: str | None = None, *, vad: bool = True
) -> tuple[str, str]:
    """音频字节 → (文本, 模型标识);WAV 走 SenseVoice 内存直转,其余落盘统一入口。

    实时语音流的输入本来就是内存里的 PCM-WAV:旧路径先写临时文件再让
    ``transcribe_path_sync`` 读回来,多一次磁盘往返和线程切换。这里对已配置
    SenseVoice 的 WAV 直接在内存解码并推理,仍是同一套引擎/锁/清理实现
    (``_sensevoice_transcribe_samples_sync``);非 WAV 或直转异常时完整回落到
    既有的临时文件 + ``transcribe_path_sync`` 链路(含 faster-whisper 兜底)。
    """
    if _sensevoice_configured() and _get_suffix(filename) == ".wav":
        try:
            text = await asyncio.to_thread(
                _sensevoice_transcribe_wav_bytes_sync, data, language
            )
            return text, _SENSEVOICE_MODEL_NAME
        except Exception as exc:  # noqa: BLE001 - 解码/推理失败回到统一兜底链路
            logger.warning("SenseVoice 字节直转失败,回落统一文件链路: %s", exc)
    tmp_path = await asyncio.to_thread(write_bytes_to_tempfile, data, _get_suffix(filename))
    try:
        return await asyncio.to_thread(transcribe_path_sync, tmp_path, language, vad=vad)
    finally:
        if tmp_path:
            with contextlib.suppress(OSError):
                os.unlink(tmp_path)


def iter_transcribe_segments(
    model: Any,
    tmp_path: str,
    language: str | None = None,
    *,
    stop_after: int | None = None,
) -> Iterator[dict[str, Any]]:
    """流式分段转写:逐段 yield 带时间戳的转写结果(对齐流式 ASR 语义)。

    与 :func:`_transcribe_sync`(整段一次性返回)的关键差异(本模块的超越轴):
      - **首段早返回**:第一段转写完即产出,调用方可立刻上屏,不必等整段音频处理完;
      - **每段带时间戳**:`{seq, start, end, text}`,调用方按时间轴渲染字幕/高亮;
      - **可提前收尾**:`stop_after=N` 只转写前 N 段(长音频预览/快速试听);
      - **可中途取消**:调用方 `close()` 生成器即可停,已产出段仍有效。

    生成器是惰性的:faster-whisper 的 `transcribe()` 在第一次 `next()` 时才启动。
    以一个 `{"done": True, "segmentCount": int, "fullText": str}` 帧收尾,
    `fullText` 是已产出段的顺次拼接(等价于整段转写结果)。

    注意:本函数复用同一个 faster-whisper 模型单例,不引入新原生依赖;
    离线能力由既有 `_get_whisper_model()` 保证(本地 CTranslate2,零成本零联网)。
    """
    segments, _info = model.transcribe(
        _audio_source(tmp_path),
        language=language,
        vad_filter=True,
        initial_prompt=_WHISPER_INITIAL_PROMPT or None,
        beam_size=_WHISPER_BEAM_SIZE,
    )
    segment_count = 0
    parts: list[str] = []
    for segment in segments:
        if stop_after is not None and segment_count >= stop_after:
            break
        text = (segment.text or "").strip()
        segment_count += 1
        parts.append(text)
        yield {
            "seq": segment_count - 1,
            "start": round(float(getattr(segment, "start", 0.0)), 3),
            "end": round(float(getattr(segment, "end", 0.0)), 3),
            "text": text,
        }
    yield {
        "done": True,
        "segmentCount": segment_count,
        "fullText": "".join(parts).strip(),
    }


# 2026-11-01 安全强化:匿名可调端点的上传上限(见 stt 端点头注)。
MAX_STT_UPLOAD_BYTES = 25 * 1024 * 1024
# 分块读 + 上限的实现在 ``app/utils/upload_read.py``(全仓唯一一份,四个上传端点共用)。
# 这里保留 ``_read_capped`` 这个名字:同文件与既有测试都按它调用,判据本体不在这里复查。
from ..utils.upload_read import read_capped as _read_capped


@router.post("/voice/stt", response_model=STTResponse)
async def voice_stt(
    file: UploadFile = File(..., description="音频文件(wav/mp3/m4a/webm 等)"),
    language: str | None = Form(None, description="语言提示(如 zh/en/ja,可选)"),
    raw_pcm: bool = Form(
        False,
        description="上传内容是裸 PCM(s16le 单声道),服务端自动封装成 WAV 再转写。"
        "小程序连续对话用 PCM 录音(端侧要帧数据做静音断句),裸流 whisper 解不了,必须在这里补头。",
    ),
    sample_rate: int = Form(16000, ge=8000, le=48000, description="裸 PCM 采样率"),
) -> STTResponse:
    """接收音频文件并用本地转写引擎转写为文本(SenseVoice 首选,faster-whisper 回落)。

    完全免费 + 离线可用:
      - SenseVoice ONNX int8(首选,多语种自动识别 + 标点 + ITN,单句约 0.3s)
      - faster-whisper 基于 CTranslate2,本地 CPU 推理(不可用/失败时自动回落)
      - 无需任何 API key,零成本

    Args:
        file: 音频文件(wav/mp3/m4a/webm 等 faster-whisper 支持的格式,内部用 ffmpeg 解码)。
        language: ISO 639-1 语言代码(如 zh/en/ja),可选,提高识别准确率。

    Returns:
        STTResponse: { text, stub, model }
    """
    # 读取上传的音频字节
    # 2026-11-01 安全强化:本端点在 JWT_PUBLIC_PATHS 里(**匿名可调**),而后面接的是本地
    # faster-whisper CPU 推理。原先 `await file.read()` 无上限 ⇒ 任何人不登录就能用一枚
    # 多 GB 的 multipart 体把进程内存吃光,并让每次请求都排进 CPU 队列(DoS)。
    # 分块读到上限即断,不先把整包读进内存再判长度(那样上限本身已经造成了峰值占用)。
    audio_bytes = await _read_capped(file, MAX_STT_UPLOAD_BYTES)
    if audio_bytes is None:
        raise HTTPException(
            status_code=413,
            detail=f"音频超过 {MAX_STT_UPLOAD_BYTES // (1024 * 1024)}MB 上限",
        )
    if not audio_bytes:
        return STTResponse(text="", stub=True, model=_DEFAULT_STT_MODEL)

    # 本地 faster-whisper 推理
    # 2026-12-09:连续对话的 PCM 录音是裸流(s16le 单声道),必须先封 WAV 头 ——
    # faster-whisper 的 wave/PyAV 两条解码腿都按文件头判格式,裸 PCM 会当成未知文件。
    # 若客户端已经自己封了头(RIFF 开头),原样透传,不重复包装。
    if raw_pcm and not audio_bytes.startswith(b"RIFF"):
        if len(audio_bytes) % 2:
            audio_bytes = audio_bytes[:-1]
        audio_bytes = _wrap_raw_pcm_wav(audio_bytes, sample_rate)
        suffix = ".wav"
    else:
        suffix = _get_suffix(file.filename or "audio.wav")
    # Windows 上 NamedTemporaryFile 默认独占打开,faster-whisper 内部 ffmpeg/av
    # 无法重新打开文件读取。改用 mkstemp:返回 fd + path,先 close fd 释放锁,
    # 让 faster-whisper 自由读取,转写完手动删除。
    tmp_path: str = ""
    try:
        # 2026-11-05:mkstemp + write + flush + close 收进**同一个工作线程**。
        # 旧实现 fd 在事件循环线程 fdopen、write/close 分散到不同工作线程,
        # 请求被取消时 close 可能与在飞 write 并发(Windows 上 close 异常/fd 泄漏)。
        tmp_path = await asyncio.to_thread(write_bytes_to_tempfile, audio_bytes, suffix)

        # 首选 SenseVoice(中文更准、快一个数量级),不可用/失败自动回落 faster-whisper;
        # 两条阻塞推理腿都在 transcribe_path_sync 内,由 to_thread 挪出事件循环。
        text, served_model = await asyncio.to_thread(transcribe_path_sync, tmp_path, language)

        return STTResponse(
            text=text,
            stub=False,
            model=served_model,
        )
    except ImportError as e:
        logger.warning("faster-whisper 未安装: %s", e)
        return STTResponse(
            text="[stub] faster-whisper 未安装,无法进行本地 STT 转写。请运行:pip install faster-whisper",
            stub=True,
            model=_DEFAULT_STT_MODEL,
        )
    except Exception as e:
        logger.warning("STT 本地转写失败: %s", e)
        # 失败时返回空文本 + stub 标记(避免 CLI 端崩溃)
        safe_msg = str(e)
        # 敏感信息脱敏(虽然本地推理不太可能含敏感信息,防御性处理)
        for key_field in ("api_key", "apikey", "authorization"):
            if key_field in safe_msg.lower():
                safe_msg = f"STT 调用失败(含敏感信息已脱敏): {type(e).__name__}"
                break
        return STTResponse(
            text=f"[STT 失败] {safe_msg}",
            stub=True,
            model=_DEFAULT_STT_MODEL,
        )
    finally:
        # 临时文件由 helper 在自身线程内关闭,这里只需 unlink。
        if tmp_path:
            with contextlib.suppress(OSError):
                os.unlink(tmp_path)


def _wrap_raw_pcm_wav(pcm: bytes, sample_rate: int = 16000) -> bytes:
    """裸 PCM(s16le 单声道)→ 带 RIFF 头的 WAV。

    小程序连续对话用 RecorderManager 的 PCM 格式(端侧要帧数据算音量做自动断句),
    录出来的临时文件是裸流;这里补头后 ``_decode_wav_to_array`` 才能按标准 WAV 解。
    """
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        w.writeframes(pcm)
    return buf.getvalue()


def _get_suffix(filename: str) -> str:
    """从文件名提取扩展名(含 .),默认 .wav。"""
    if "." in filename:
        ext = filename.rsplit(".", 1)[1].lower()
        # 只允许字母数字(防止路径注入)
        if ext.isalnum() and len(ext) <= 6:
            return f".{ext}"
    return ".wav"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
