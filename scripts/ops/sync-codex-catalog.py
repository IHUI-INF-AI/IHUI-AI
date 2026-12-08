# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""从数据库拉号池全量候选,逐个真打网关验证,重建 Codex 模型目录。

为什么必须实调(2026-12-06 定):
  DB 的 last_test_status 是"某个渠道某次探测"的历史结论,不代表这个统一名
  现在从网关调得通。实测踩到三类:同一条 PASS 的 GLM-5.3-Flash 第一次超时
  第二次才通;DeepSeek-V4.1-Flash 两条渠道都 PASS 但网关 60 秒不出结果;
  thinkingmachines/inkling-2-mini 带前缀 402、剥成裸名反而 200。
  所以目录只收"刚刚真的回了 200"的,slug 用那个真能通的名字。

口径(2026-12-06 第二版,用户要求"号池能获取的全"+"按真实能力区分"):
- 候选池 = enabled 且 config.enabled 且 owner_uuid IS NULL 的全部模型名,
  **不再只看 last_test_status='PASS'** —— 库里有 400 多条从未被探测过的
  (NULL),它们里的能调通,漏掉就是"获取不全"。
- 排除图像/语音/OCR/向量类(Codex 只吃对话)。
- 能力字段按平台唯一判据 `apps/api/src/services/relay-model-spec.ts` 推导
  (经 `apps/api/scripts/model-spec-export.mjs` 出口),不再对所有模型硬编码
  "128000 + 三档推理 + 纯文本"。
- 上下文窗口取该模型所有配置里的 max(context_length) —— 同模型常有默认
  32000 的假值与真实 1M 两条并存,取小会把长对话切碎。
- 候选名按 原名 → 裸名 → 裸名小写 逐个试,第一个 200 的当 slug。
- 全都不通:不写目录,并把该统一名回写 FAIL(下次探测会重判)。
- 验证结果缓存 6 小时,避免守护每 10 分钟全量重打。
- Doubao-Seed-Code 固定 priority=1。

用法:
    python scripts/ops/sync-codex-catalog.py [--catalog <path>] [--no-verify] [--verify-ttl-hours N]
"""

import argparse
import atexit
import concurrent.futures as futures
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from model_family import filter_latest_two, filter_latest_two_detailed, is_chat_candidate  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
PSQL = Path(r"C:\Program Files\PostgreSQL\18\bin\psql.exe")
# 候选面判据(EXCLUDE/SPECIAL)已收进 model_family.py 单一真相源 —— 本文件不再私抄。
CATALOG_HOME = Path(os.environ.get("CODEX_HOME", Path.home() / ".codex"))
DEFAULT_CATALOG = CATALOG_HOME / "model-catalog.local.json"
VERIFY_CACHE = CATALOG_HOME / ".catalog-verify.json"
GATEWAY = os.environ.get("IHUI_GATEWAY_URL", "http://127.0.0.1:8821")
VERIFY_TTL_HOURS = 24
# 超时类结果不许按 24 小时缓存:境外渠道走 127.0.0.1:7897 代理,链路抖动极常见,
# 一次 30 秒超时被锁 24 小时 = 一个好模型整天进不了目录(2026-12-07 实测
# gemini-3.5-flash / gemini-3.6-flash / glm-5.4 都是这么被判死的)。
TIMEOUT_KINDS_SHORT_TTL_SEC = 30 * 60
TIMEOUT = 60
# 2026-12-06 实测教训:并发 20 跑 410 条会把上游账号打到限流全超时
# (连平时秒回的 Doubao-Seed-Code 都 60 秒不回)。降到 6:慢一点,但不打爆渠道。
MAX_WORKERS = 2  # 2026-12-07 实测:并发 6 仍会把免费渠道打到限流(agnes 429/pollinations 402),
# 24 条真能通的模型被误标 FAIL,再进不了目录。宁可慢,不能把活的标死。

# Codex 目录里 thinking 不支持时的兜底档:Codex 的 UI 至少要一档能渲染。
FALLBACK_LEVELS = [{"effort": "medium", "description": "默认"}]
LEVEL_DESC = {"low": "快速响应", "medium": "均衡", "high": "深度推理"}


def db_conn() -> tuple[str, str, str]:
    for env in (ROOT / "apps/api/.env", ROOT / "apps/ai-service/.env"):
        if not env.exists():
            continue
        for line in env.read_text(encoding="utf-8", errors="ignore").splitlines():
            if line.startswith("DATABASE_URL="):
                m = re.match(r"postgresql://([^:]+):([^@]+)@([^/:]+)", line[len("DATABASE_URL="):].strip())
                if m:
                    return m.group(1), m.group(2), m.group(3)
    raise SystemExit("DATABASE_URL not found")


def psql(sql: str, user: str, password: str, host: str) -> str:
    env = dict(os.environ, PGPASSWORD=password)
    out = subprocess.run([str(PSQL), "-h", host, "-p", "5432", "-U", user, "-d", "ihui", "-t", "-A", "-c", sql],
                         capture_output=True, text=True, encoding="utf-8", errors="ignore", env=env, timeout=90)
    if out.returncode != 0:
        raise SystemExit(f"psql failed: {out.stderr[:300]}")
    return out.stdout


def api_key() -> str:
    cfg = CATALOG_HOME / "config.toml"
    if cfg.exists():
        # 只取 token 本体,不能把 TOML 引号一起吞进去(踩过:带引号导致全量 401)
        m = re.search(r"Bearer\s+([A-Za-z0-9_.:\-]+)", cfg.read_text(encoding="utf-8", errors="ignore"))
        if m:
            return m.group(1)
    raise SystemExit("config.toml 里找不到 Bearer key")


def load_specs(names: list[str]) -> dict:
    """调平台唯一的能力判据(TS 侧 deriveModelSpec),Python 不复制一份判据。

    tsx 冷启动约 5-10 秒,一次性批量传全部候选名,不逐条起进程。
    """
    if not names:
        return {}
    inp = json.dumps(names, ensure_ascii=False)
    tsx = ROOT / "node_modules" / "tsx" / "dist" / "cli.mjs"
    node = Path(r"C:\Program Files\nodejs\node.exe")
    if not tsx.exists() or not node.exists():
        print(json.dumps({"warn": "tsx/node 不可用,能力字段退回默认"}, ensure_ascii=False), file=sys.stderr)
        return {}
    proc = subprocess.run([str(node), str(tsx), "apps/api/scripts/model-spec-export.mjs"],
                          input=inp, capture_output=True, text=True, encoding="utf-8", errors="ignore",
                          cwd=str(ROOT), timeout=120)
    if proc.returncode != 0:
        print(json.dumps({"warn": "能力导出失败,退回默认", "err": proc.stderr[:200]}, ensure_ascii=False), file=sys.stderr)
        return {}
    try:
        return json.loads(proc.stdout)
    except Exception:
        return {}


def classify(status: int) -> str:
    """把探测结果分类:只有真·上游不可用才配标 FAIL。

    401/403 是凭证或权限问题,不是模型坏了 —— 一次 key 抄错不能把整库标死。
    429/402 是号池限流/额度(实测免费号:agnes 429 "rate limit for free users",
    pollinations 402 "1 reply every 45 seconds per IP")—— 同样不能标模型坏死,
    否则下次额度恢复后目录里已经没它了。
    """
    if status == 200:
        return "ok"
    if status in (401, 403):
        return "credential"
    if status in (402, 429):
        return "quota"
    if status == 0:
        return "timeout"
    return "upstream"


def probe(model: str, key: str, retries: int = 1) -> tuple[int, str]:
    body = json.dumps({"model": model, "messages": [{"role": "user", "content": "hi"}], "max_tokens": 1}).encode()
    last = (0, "")
    for attempt in range(retries + 1):
        req = urllib.request.Request(
            f"{GATEWAY}/v1/chat/completions", data=body, method="POST",
            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                return r.status, r.read(200).decode("utf-8", "ignore")
        except urllib.error.HTTPError as e:
            last = (e.code, e.read(200).decode("utf-8", "ignore"))
            if e.code not in (429, 500, 502, 503, 504):
                break
        except Exception as e:  # 超时/连接失败
            last = (0, f"{type(e).__name__}: {e}")
        if attempt < retries:
            time.sleep(1)
    # 2026-12-07 实测:xAI grok-4.7 这类"只吃 Responses API"的模型,chat/completions
    # 一律 402(错误文案还是 "upstream 402 client error"),但 Codex 自己的 wire_api
    # 就是 responses —— 实测 codex exec -m grok-4.7 200。只按 chat 探测会把
    # 用户点开就能用的模型判死,必须补 responses 探测这一面。
    if last[0] in (400, 402, 404, 422):
        rstatus, rbody = probe_responses(model, key)
        if rstatus == 200:
            return 200, rbody
        if last[0] in (402, 404) or rstatus in (402, 404):
            # 两面都不通时保留信息量更大的那个(优先 quota 语义,避免把额度问题写成坏模型)
            if classify(rstatus) == "quota" and classify(last[0]) != "quota":
                return rstatus, rbody
    return last


def probe_responses(model: str, key: str) -> tuple[int, str]:
    body = json.dumps({"model": model, "input": "hi", "max_output_tokens": 16}).encode()
    req = urllib.request.Request(
        f"{GATEWAY}/v1/responses", data=body, method="POST",
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            return r.status, r.read(200).decode("utf-8", "ignore")
    except urllib.error.HTTPError as e:
        return e.code, e.read(200).decode("utf-8", "ignore")
    except Exception as e:
        return 0, f"{type(e).__name__}: {e}"


def probe_stream(model: str, key: str) -> tuple[int, str]:
    """流式探测:Codex 走的就是流式,非流式 200 不等于能用。

    2026-12-07 实测 glm-5.2:非流式一次 200 进了目录,用户 `codex exec` 却
    连挂三次 "stream disconnected before completion: Upstream service
    temporarily unavailable" —— 上游在流到一半时断流(免费代理常见),
    非流式探测完全看不见。判据:HTTP 200 且首包里有 `data:` 增量或 `delta`;
    200 但首包就是 error / 空流,一律按不通处理,不许进目录。
    """
    body = json.dumps({"model": model, "messages": [{"role": "user", "content": "hi"}],
                       "max_tokens": 16, "stream": True}).encode()
    req = urllib.request.Request(
        f"{GATEWAY}/v1/chat/completions", data=body, method="POST",
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            head = r.read(2048).decode("utf-8", "ignore")
            if r.status != 200:
                return r.status, head
            if '"error"' in head.lower() and "data:" not in head:
                return 502, head
            if not head.strip():
                return 0, "empty stream"
            return 200, head
    except urllib.error.HTTPError as e:
        return e.code, e.read(300).decode("utf-8", "ignore")
    except Exception as e:
        return 0, f"{type(e).__name__}: {e}"


def slug_candidates(name: str) -> list[str]:
    """原名优先:精确匹配最稳。裸名只作兜底 —— 网关的裸名模糊匹配会串到
    没权限的渠道(实测 glm-5.3-flash 裸名 403,GLM-5.3-Flash 原名 200)。"""
    base = name.split("/")[-1]
    out = [name, base, base.lower()]
    return list(dict.fromkeys(out))


def bare_or(hit: str, name: str, key: str) -> str:
    '''目录 slug 统一裸名(用户口径:名字去重后统一裸名)。

    裸名必须在当前网关下实测两次 200 才敢用 —— 网关的裸名路由靠
    relay-channel-router 的两级匹配(lower 整名 + lower 剥 vendor 前缀),
    老版本按精确 eq 查,裸名必然 403/404。不通就退回实测能通的形态:
    宁可目录里名字带前缀,也不能进目录后用户点开就报错。
    '''
    base = name.split('/')[-1]
    if base == hit:
        return hit
    if classify(probe(base, key)) != 'ok':
        return hit
    if classify(probe(base, key)) != 'ok':
        return hit
    return base


def verify_one(name: str, key: str) -> dict:
    """一个名字要连续两次 200 才算数。

    实测 DeepSeek-V4.1-Flash 有一半概率 45 秒不出结果:单次探测选进来的模型
    用户点开会一直转圈。复验一次,把偶发通过的挡在目录外面。
    """
    last = {"model": name, "ok": False, "slug": None, "last_status": 0, "kind": "timeout", "error": ""}
    for cand in slug_candidates(name):
        status, body = probe(cand, key)
        kind = classify(status)
        if kind == "credential":
            return {"model": name, "ok": False, "slug": None, "last_status": status, "kind": kind, "error": body[:180]}
        if kind != "ok":
            last = {"model": name, "ok": False, "slug": None, "last_status": status, "kind": kind, "error": body[:180]}
            continue
        confirm, cbody = probe(cand, key, retries=0)
        if classify(confirm) == "ok":
            # 第三道闸:流式。Codex 只用流式,非流式 200 但首包断流等于进目录就报错。
            sstatus, sbody = probe_stream(cand, key)
            if classify(sstatus) == "ok":
                # 第四道闸:Codex 自己的 wire_api 是 responses。chat 通不代表
                # responses 转换通(2026-12-07 实测:两个模型 chat+stream 都过,
                # codex exec 却 502)。这里直接打 /v1/responses,与用户实际调用同面。
                rstatus, rbody = probe_responses(cand, key)
                if classify(rstatus) == "ok":
                    return {"model": name, "ok": True, "slug": bare_or(cand, name, key), "last_status": 200, "kind": "ok"}
                last = {"model": name, "ok": False, "slug": None, "last_status": rstatus,
                        "kind": "timeout" if rstatus == 0 else "upstream",
                        "error": "responses: " + rbody[:160]}
                continue
            last = {"model": name, "ok": False, "slug": None, "last_status": sstatus,
                    "kind": "timeout" if sstatus == 0 else "upstream", "error": "stream: " + sbody[:160]}
            continue
        last = {"model": name, "ok": False, "slug": None, "last_status": confirm, "kind": classify(confirm), "error": cbody[:180]}
    return last


def load_cache() -> dict:
    if VERIFY_CACHE.exists():
        try:
            data = json.loads(VERIFY_CACHE.read_text(encoding="utf-8"))
            age = time.time() - data.get("_ts", 0)
            if age < VERIFY_TTL_HOURS * 3600:
                # 超时类条目按 30 分钟短 TTL 过期:代理链路抖一下就 timeout,
                # 锁满 24 小时等于把活模型关在目录外一整天。
                if age >= TIMEOUT_KINDS_SHORT_TTL_SEC:
                    data = {k: v for k, v in data.items()
                            if isinstance(v, dict) and v.get("kind") != "timeout"}
                return data
        except Exception:
            pass
    return {}


UPSTREAM_META_PATH = ROOT / ".tmp" / "upstream-meta.json"


def load_upstream_meta() -> dict:
    """上游公开元数据(openrouter /models):逐模型给 context_length / 输入模态 / 是否支持 tools。

    2026-12-07 立:库里的 context_length 有 789 条是抓取时没拿到真值的默认 32000,
    supports_tool_call 也大量未被探测。凭库里字段填目录 = "没按真实能力区分"。
    这份元数据是一手出处,优先级排在族规则之后、DB 之前。
    """
    try:
        return (json.loads(UPSTREAM_META_PATH.read_text(encoding="utf-8")).get("data") or {})
    except Exception:
        return {}


UPSTREAM_META = load_upstream_meta()


_META_NORM: dict[str, dict] = {}


def _norm_key(s: str) -> str:
    """名字归一:去掉 - . _ 空格并小写。号池里的写法与上游目录常不一致
    (hy4flash vs tencent/hy4-flash、Doubao-Seed-2.1-Turbo vs bytedance-seed/seed-2-1-turbo),
    精确匹配会让这些模型的上下文/模态全部落空,退回 32000 假默认值。"""
    return re.sub(r"[-._\s]+", "", s.lower())


def meta_for(name: str) -> dict:
    bare = name.lower().split("/")[-1]
    hit = UPSTREAM_META.get(bare)
    if hit:
        return hit
    if not _META_NORM:
        for k, v in UPSTREAM_META.items():
            _META_NORM.setdefault(_norm_key(k), v)
    nk = _norm_key(bare)
    hit = _META_NORM.get(nk)
    if hit:
        return hit
    # 厂商前缀差异:号池写 Doubao-Seed-2.1-Turbo,上游目录写 bytedance-seed/seed-2-1-turbo。
    # 归一后前者是 doubaoseed21turbo、后者是 seed21turbo —— 前者以后者结尾。
    # 取最长命中,避免 hy4 这类短键误吞 hy4std 之类的长名。
    best_key = ""
    best_val = None
    for k, v in _META_NORM.items():
        if len(k) >= 6 and nk.endswith(k) and len(k) > len(best_key):
            best_key, best_val = k, v
    return best_val or {}


CAP_WORDS = {"gpt": "GPT", "glm": "GLM", "qwen": "Qwen", "vl": "VL", "ai": "AI", "hy": "HY"}

# 上下文真值人工登记(2026-12-08 立)。
# 库里 context_length=32000 在多数模型上是抓取占位假值,所以下面 build_entry
# 会把 32000 清零再兜底 128000。但 Trae 账号池侧的豆包族 32000 是真值:
# 实测 Codex 带 32768 字节项目指令必 `stream disconnected before completion`
# (重连 5 次全败),10000 字节稳定(27.8K tokens),14000 字节顶到 31K 且正文为空。
# 这里登记后目录写 32K,用户按真实额度排上下文才不会踩断连。
CONTEXT_TRUTH = {
    "Doubao-Seed-Code": 32000,
    "Doubao-Seed-2.1-Pro": 32000,
    "Doubao-Seed-2.1-Turbo": 32000,
    "Doubao-Seed-Evolving": 32000,
}

# 展示名人工校准(2026-12-07 用户实报"模型列表没问题吗"后定):
# 自动 humanize 会把版本号拆错(hy4flash→Hy4flash、kimi-k3-1→Kimi K3 1),
# 这批是当前真实在册模型,给确定的人读名;新模型仍走 humanize 兜底。
DISPLAY_OVERRIDES = {
    "Doubao-Seed-Code": "Doubao Seed Code",
    "DeepSeek-V4-Pro-Official": "DeepSeek V4 Pro",
    "Doubao-Seed-2.1-Pro": "Doubao Seed 2.1 Pro",
    "Doubao-Seed-2.1-Turbo": "Doubao Seed 2.1 Turbo",
    "Doubao-Seed-Evolving": "Doubao Seed Evolving",
    "Qwen/qwen3.8-27b": "Qwen3.8 27B",
    "agnes-2.5-flash": "Agnes 2.5 Flash",
    "agnes-3.0-flash": "Agnes 3.0 Flash",
    "deepseek-v3-2-volc": "DeepSeek V3.2 (Volcengine)",
    "gemini-3.5-flash-lite": "Gemini 3.5 Flash Lite",
    "gemini-flash-lite-latest": "Gemini Flash Lite Latest",
    "glm-5.2-sft-harmony": "GLM-5.2 SFT Harmony",
    "grok-4.20-0309-non-reasoning": "Grok 4.20 Non-Reasoning",
    "grok-4.20-0309-reasoning": "Grok 4.20 Reasoning",
    "grok-4.7": "Grok 4.7",
    "hunyuan-chat": "Hunyuan Chat",
    "hy4flash": "Hunyuan 4 Flash",
    "hy4flash-free": "Hunyuan 4 Flash（免费）",
    "hy4std": "Hunyuan 4 Standard",
    "kimi-k2.8-preview": "Kimi K2.8 Preview",
    "kimi-k3-1": "Kimi K3.1",
    "kimi-k3.1-pro": "Kimi K3.1 Pro",
    "minimax-m4": "MiniMax M4",
    "mistralai/mistral-large-4-1t-a52b": "Mistral Large 4 (1T A52B)",
    "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning": "Nemotron 3 Nano Omni 30B",
    "nvidia/nemotron-3.5-bolt-e4b": "Nemotron 3.5 Bolt E4B",
    "nvidia/nemotron-3.5-lightning-30b-a3b": "Nemotron 3.5 Lightning 30B",
    "nvidia/nemotron-3.5-super-vl-120b-a12b": "Nemotron 3.5 Super VL 120B",
    "openai-fast": "OpenAI Fast（免费）",
    "openpangu-2.1-pro": "OpenPangu 2.1 Pro",
    "spark-x2.6": "Spark X2.6",
    "step-5": "Step 5",
}

VENDOR_LABEL = {"qwen": "Qwen", "google": "Google", "x-ai": "xAI", "nvidia": "NVIDIA",
                "mistralai": "Mistral AI", "meta": "Meta", "openai": "OpenAI"}


def fmt_ctx(ctx: int) -> str:
    if ctx >= 1000000:
        return f"{ctx / 1048576:.0f}M"
    return f"{ctx // 1000}K"


def humanize_slug(slug: str) -> str:
    """把裸 slug 变成人能读的名字(只用于 DB 没给 display_name 的兜底)。

    2026-12-07 用户实报"模型列表没问题吗":目录里全是 nvidia/ising-calibration 这类
    原始标识,选模型像看日志。展示名必须是厂商可读名,slug 仍保留做路由键。

    2026-12-08 补:分隔符只认 `-` `_` 空白,**点号必须保留** —— 点号在模型名里几乎
    总是版本号的一部分(spark-x2.6 / kimi-k3.1 / openpangu-2.1),当作分隔符会把
    "X2.6" 拆成 "X2 6"、"2.1" 拆成 "2 1",用户读到的是错的版本号。
    """
    bare = slug.split("/")[-1]
    words = []
    for w in re.split(r"[-_\s]+", bare):
        if not w:
            continue
        # 纯版本号片段(如 "2.1")保持原样,不要被 CAP_WORDS 改写。
        if re.fullmatch(r"\d+(?:\.\d+)+", w):
            words.append(w)
            continue
        words.append(CAP_WORDS.get(w.lower(), w[:1].upper() + w[1:]))
    return " ".join(words) or slug


def clean_display_name(raw: str, slug: str) -> str:
    """清洗库里抓来的展示名:去掉 "Google: " 厂商前缀与 "(原: xxx)" 尾巴。"""
    s = (raw or "").strip()
    if not s or s.lower() == slug.lower():
        return humanize_slug(slug)
    if ": " in s:
        s = s.split(": ", 1)[1].strip()
    s = re.sub(r"\s*\(原[:：].*?\)\s*$", "", s).strip()
    return s or humanize_slug(slug)


def build_entry(slug: str, db_row: dict, spec: dict, priority: int, upstream_name: str = "") -> dict:
    """按平台判据组装一条目录项。能力字段不再硬编码。"""
    caps = set(spec.get("capabilities") or [])
    thinking = spec.get("thinking") or {}
    um = meta_for(upstream_name or slug)
    # 上下文窗口优先级:人工实测真值 > 族规则 > 上游公开元数据 > DB 抓取值。
    # DB 那一档最不可信,只在上面三者都没有时才用。
    # 2026-12-07 补:DB 里大量 32000 是抓取时的占位默认值(不是厂商声明值),
    # 直接写进目录等于向用户谎报能力。拿不到权威值时,退回平台自己的兜底口径
    # 128000(与 apps/ai-service/app/core/model_context_window.py 的
    # DEFAULT_CONTEXT_WINDOW、packages/api-client 的 DEFAULT_CONTEXT_CAPACITY 同值),
    # 与"2026 主流模型 ≥128K、32K 会是假值"这一登记事实一致。
    # 2026-12-08 补 CONTEXT_TRUTH:这条"32000 一律当假值"的防腐规则会误伤真值。
    # Trae 账号池侧的豆包族 context_length 就是 32000 的真值 —— 实测 Codex 带
    # 32768 字节项目指令必 `stream disconnected`(重连 5 次全败),10000 字节稳定
    # 27.8K tokens、14000 字节已顶到 31K 且正文被 reasoning 吃空。
    # 目录若照旧写 128000,用户按 128K 排上下文必踩断连。
    truth = CONTEXT_TRUTH.get(slug)
    db_ctx = db_row.get("ctx") or 0
    if db_ctx == 32000:
        db_ctx = 0
    if truth:
        ctx = truth
    else:
        ctx = spec.get("contextWindow") or um.get("ctx") or db_ctx or 0
    if not ctx or ctx <= 0:
        ctx = 128000
    vision = "vision" in caps or bool(um.get("vision")) or bool(db_row.get("vision"))
    tools = "tools" in caps or bool(um.get("tools")) or bool(db_row.get("tool"))
    levels = thinking.get("levels") or []
    supported_levels = (
        [{"effort": lv, "description": LEVEL_DESC.get(lv, lv)} for lv in levels]
        if thinking.get("supported") and levels
        else FALLBACK_LEVELS
    )
    default_level = thinking.get("defaultLevel") or ("medium" if supported_levels else None)
    # truncation_policy 是 Codex 发请求前切分文本的字节上限,跟着上下文联动,
    # 但不超过 100000(Codex 默认 10000 对 1M 上下文的模型太碎)。
    trunc = min(max(int(ctx * 0.05), 10000), 100000)
    display = DISPLAY_OVERRIDES.get(slug) or clean_display_name(str(db_row.get("display") or ""), slug)
    vendor = VENDOR_LABEL.get(str(db_row.get("vendor") or "").strip().lower(),
                              str(db_row.get("vendor") or "").strip())
    bits = []
    if vendor and vendor.lower() not in display.lower():
        bits.append(vendor)
    bits.append(f"{fmt_ctx(int(ctx))} 上下文")
    if vision:
        bits.append("支持图片")
    bits.append("实测可调通")
    return {
        "slug": slug,
        "display_name": display,
        "description": " · ".join(bits),
        "default_reasoning_level": default_level,
        "supported_reasoning_levels": supported_levels,
        "context_window": int(ctx),
        # 2026-12-08 补:32K 档不能给 95% 的余量。实测 10000 字节项目指令下
        # Doubao-Seed-Code 用到 27.8K tokens 时正文正常,28.9K 时额度被 reasoning
        # 吃空、只回 "tokens used" 没有正文。95% 的 30400 会放行这种"有响应无产出"
        # 的请求;85%(27200) 卡在实测正常区间内,Codex 会更早压缩历史。
        "effective_context_window_percent": 85 if (truth or ctx) <= 32000 else 95,
        "supports_parallel_tool_calls": bool(tools),
        "supports_image_detail_original": bool(vision),
        "input_modalities": ["text", "image"] if vision else ["text"],
        "shell_type": "default",
        "visibility": "list",
        "supported_in_api": True,
        "priority": priority,
        "base_instructions": "",
        "support_verbosity": False,
        "supports_reasoning_summaries": bool(thinking.get("supported")),
        "experimental_supported_tools": [],
        "truncation_policy": {"mode": "bytes", "limit": trunc},
    }


def acquire_write_lock(catalog: Path, stale_minutes: int = 90):
    """目录单写者锁:并发 sync 会互相覆盖(2026-12-07 实测三次被别的会话写坏)。

    O_CREAT|O_EXCL 原子建锁;锁内记 pid+时刻。超过 stale_minutes 视为僵尸锁可接管
    (进程被杀不会留永久死锁),接管时打印点名,不静默。
    """
    lock = catalog.with_suffix(catalog.suffix + ".lock")
    for attempt in (1, 2):
        try:
            fd = os.open(str(lock), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                fh.write(json.dumps({"pid": os.getpid(), "at": time.time()}))
            return lock
        except FileExistsError:
            try:
                age_min = (time.time() - lock.stat().st_mtime) / 60
            except OSError:
                age_min = 0
            # 2026-12-07:进程被杀留下的锁不该等 90 分钟。锁里记了 pid,持有者不在了
            # 就当场接管(与 catalog-guard 同一判据 _proc_alive);活着才是真并发。
            try:
                info = json.loads(lock.read_text(encoding="utf-8") or "{}")
            except Exception:
                info = {}
            try:
                from _proc_alive import pid_alive
            except Exception:
                pid_alive = lambda _p: True  # 取不到判据 ⇒ 保守当还活着
            if pid_alive(int(info.get("pid") or 0)):
                raise SystemExit(f"另一个 sync 正在写目录(锁文件 {lock},已存在 {age_min:.0f} 分钟)")
            if age_min < stale_minutes:
                print(json.dumps({"warn": "接管死进程留下的锁", "lock": str(lock), "pid": info.get("pid")},
                                 ensure_ascii=False))
            else:
                print(json.dumps({"warn": "接管僵尸锁", "lock": str(lock), "age_min": round(age_min)},
                                 ensure_ascii=False))
            lock.unlink(missing_ok=True)
    raise SystemExit("锁获取失败")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--catalog", type=Path, default=DEFAULT_CATALOG)
    ap.add_argument("--no-verify", action="store_true", help="跳过实调(紧急用,不建议)")
    ap.add_argument("--verify-ttl-hours", type=float, default=VERIFY_TTL_HOURS)
    ap.add_argument("--promote-baseline", action="store_true",
                    help="写盘后把新目录登记为验收基准(只有 Codex 本体全验过才该给)")
    # 限定候选来源:补测/复核已有一份实测名单时,只对这份名单重建目录,
    # 不去把 740 条全量重测一遍(全量要 30 分钟,还会把免费渠道再打限流)。
    ap.add_argument("--candidates-from", type=Path, default=None,
                    help="JSON: [{'model':...}] 或 ['名'] —— 限定候选池")
    args = ap.parse_args()
    catalog: Path = args.catalog
    # 单写者 + 快照:并发会话会把别人的目录整份覆盖(2026-12-07 实测三次),
    # 锁拦住同时写,快照拦住"我算的这十几分钟里别人已经更新过"。
    snapshot = catalog.read_bytes() if catalog.exists() else b""
    lock = acquire_write_lock(catalog)
    atexit.register(lambda: lock.unlink(missing_ok=True))

    user, password, host = db_conn()
    # 2026-12-08 补:目录当前已有的条目必须无条件进候选池。
    # 原候选池只有「24 小时内 PASS」窗口,实测 13:03 那轮把 10 条真能调的
    # (Doubao-Seed-Code / DeepSeek-V4-Pro-Official / Doubao-Seed-2.1-Pro /
    # Doubao-Seed-2.1-Turbo / hy4flash / hy4std / kimi-k3-1 / minimax-m4 /
    # openpangu-2.1-pro / step-5)全踢出目录,同时塞进 auto 别名与刚 PASS 的抖动项,
    # 目录因此来回翻。已成功在册的条目不该因为「最近没人复测」被降级 ——
    # 去留只由三面实测决定,不由 last_tested_at 的年龄决定。
    current_slugs: list[str] = []
    if catalog.exists():
        try:
            _cur = json.loads(catalog.read_text(encoding="utf-8"))
            current_slugs = [m.get("slug") for m in _cur.get("models", []) if m.get("slug")]
        except Exception:
            current_slugs = []
    # 候选池(2026-12-07 收紧,用户口径「百分百能调通才能进来」):
    # 只认「最近 6 小时内实测 PASS」的名字,不分 is_relay_public —— 公开位是展示开关,
    # 可用性事实只由网关实测给出。没测过/测挂/超过 6 小时窗口的一律不进候选:
    # 宁可少给,也绝不把调不通的塞进 Codex 菜单。窗口与 VERIFY_TTL_HOURS 同源。
    out = psql(
        "select model_id, coalesce(max(context_length),0), coalesce(max(max_output_tokens),0), "
        "bool_or(coalesce(supports_vision,false)), bool_or(coalesce(supports_tool_call,false)) "
        "from ai_model_config_models m join ai_model_config c on m.config_id=c.id "
        "where m.enabled and c.enabled and c.owner_uuid is null "
        "and m.last_test_status = 'PASS' "
        "and m.last_tested_at::timestamptz > now() - interval '24 hours' "
        "group by model_id order by 1;",
        user, password, host)
    db_rows: dict[str, dict] = {}
    for line in out.splitlines():
        if not line.strip():
            continue
        parts = line.split("|")
        if len(parts) < 5:
            continue
        db_rows[parts[0]] = {"ctx": int(parts[1] or 0), "maxout": int(parts[2] or 0),
                             "vision": parts[3] == "t", "tool": parts[4] == "t"}

    if args.candidates_from:
        raw = json.loads(args.candidates_from.read_text(encoding="utf-8"))
        if isinstance(raw, dict):
            raw = raw.get("keep_list") or raw.get("ok") or raw.get("models") or []
        wanted_in = []
        for d in raw:
            nm = d.get("model") if isinstance(d, dict) else d
            if nm:
                wanted_in.append(nm)
        # 显式候选只校验"库里存在且 enabled",**不限 is_relay_public**。
        # 2026-12-07 实测:is_relay_public 是"是否在模型广场公开展示",不是"能否路由"。
        # gpt-5.4-mini / gpt-5.4-nano / kimi-k2.8-preview / thinkingmachines/inkling
        # 这些最新代模型全是 public=false 但网关实测 200 —— 拿 public 当门槛正是
        # "号池上游模型获取不全"的根因。历史代仍由 filter_latest_two 拦。
        out_all = psql(
            "select model_id, coalesce(max(context_length),0), coalesce(max(max_output_tokens),0), "
            "bool_or(coalesce(supports_vision,false)), bool_or(coalesce(supports_tool_call,false)) "
            "from ai_model_config_models m join ai_model_config c on m.config_id=c.id "
            "where m.enabled and c.enabled and c.owner_uuid is null "
            "group by model_id order by 1;",
            user, password, host)
        db_all: dict[str, dict] = {}
        for line in out_all.splitlines():
            if not line.strip():
                continue
            parts = line.split("|")
            if len(parts) < 5:
                continue
            db_all[parts[0]] = {"ctx": int(parts[1] or 0), "maxout": int(parts[2] or 0),
                                "vision": parts[3] == "t", "tool": parts[4] == "t"}
        names = [n for n in dict.fromkeys(wanted_in) if n in db_all]
        db_rows.update(db_all)
    else:
        names = [n for n in db_rows if is_chat_candidate(n)]
        # 已成功在册的条目补进候选（见上方 current_slugs 的说明）。
        # 它们可能不在 24h 窗口里,所以要单独查一次全量行拿展示元数据;
        # 库里已删/已 disable 的条目查不到就不补(不凭空造模型)。
        if current_slugs:
            out_cur = psql(
                "select model_id, coalesce(max(context_length),0), coalesce(max(max_output_tokens),0), "
                "bool_or(coalesce(supports_vision,false)), bool_or(coalesce(supports_tool_call,false)) "
                "from ai_model_config_models m join ai_model_config c on m.config_id=c.id "
                "where m.enabled and c.enabled and c.owner_uuid is null "
                "group by model_id order by 1;",
                user, password, host)
            db_cur: dict[str, dict] = {}
            for line in out_cur.splitlines():
                if not line.strip():
                    continue
                parts = line.split("|")
                if len(parts) < 5:
                    continue
                db_cur[parts[0]] = {"ctx": int(parts[1] or 0), "maxout": int(parts[2] or 0),
                                    "vision": parts[3] == "t", "tool": parts[4] == "t"}

            # 目录里的 slug 是上游回包名,与库内 model_id 可能只差点号/下划线写法
            # (实测 12 条当前逐字一致,归一化只为将来不被写法差异卡住)。
            def _nk(s: str) -> str:
                return s.lower().replace(".", "-").replace("_", "-")

            db_cur_key = {_nk(k): k for k in db_cur}
            keep_names: list[str] = []
            for s in current_slugs:
                real = db_cur_key.get(_nk(s))
                if real and is_chat_candidate(real):
                    keep_names.append(real)
            names = list(dict.fromkeys(names + keep_names))
            db_rows.update({k: db_cur[k] for k in keep_names})

    # 展示元数据与"不是模型"的判据(2026-12-07 用户实报模型列表异常后补):
    # 号池里混着平台内部路由名(default/fast-model/speed/balanced-model/deep-model/
    # space-bunny)与专用非对话模型(riva-translate 翻译、ising-calibration 量子校准),
    # 还有已退役的 legacy 行(deepseek-v3-2-volc→deepseek-v4-flash)。它们能"调通",
    # 但不是用户能选的模型,进目录只会把菜单变成日志。展示名取库里最长的可读名。
    ALIAS_NOT_MODEL = {"default", "fast-model", "speed", "balanced-model", "deep-model",
                       "space-bunny",
                       # 2026-12-08 补:auto 与上面六个同属号池路由名(网关按负载/价格
                       # 自动挑一条渠道),它"能调通"但不是一个可标注的模型。此前漏在
                       # 黑名单外,靠代际过滤只把 openrouter/auto 当"跟 auto 重复"剔掉,
                       # 裸名 auto 反而进了目录 —— 用户实报"模型列表里混着 auto"。
                       "auto",
                       # 2026-12-08:openai-fast 自成一族(名字里没有可对代际的版本号),
                       # 公开资料两说:keylessai(2026-05)称 GPT-OSS 20B,packagist(2026-11)
                       # 称 GPT-5 Nano;gpt 族真实已到 6.2/6.1。归属不明 + 无版本号
                       # ⇒ 不是可标注的模型,不进目录(证据不足不许进,不是"能出字就算")。
                       "openai-fast"}
    NON_CHAT_HINTS = ("riva-translate", "ising-calibration",
                      # 2026-12-08:gemini-robotics-er-2-streaming-preview 是机器人控制
                      # 专用模型,不是对话模型,能出字但不是用户能选的对话项。
                      "robotics")
    if names:
        inlist = ",".join("'" + n.replace("'", "''") + "'" for n in names)
        meta_out = psql(
            "select model_id||E'\\t'||coalesce((array_agg(display_name order by length(display_name) desc)"
            " filter (where display_name is not null and display_name<>''))[1],'')||E'\\t'||"
            "coalesce(max(vendor),'')||E'\\t'||"
            "bool_or(coalesce(metadata->>'legacy_retired','false')='true')||E'\\t'||"
            "bool_or(coalesce(metadata->>'placeholderDelisted','false')='true') "
            "from ai_model_config_models where model_id in (" + inlist + ") group by model_id",
            user, password, host)
        for line in meta_out.splitlines():
            parts = line.split("\t")
            if len(parts) < 5:
                continue
            nm, disp, vendor, retired, placeholder = parts[:5]
            row = db_rows.setdefault(nm, {})
            # bool_or 与文本拼接后 PostgreSQL 输出 "true"/"false"(不是 t/f),两种都认
            row.update({"display": disp, "vendor": vendor,
                        "retired": retired in ("t", "true"),
                        "placeholder": placeholder in ("t", "true")})

    # 退役标记只做记录,不做准入:平台把"有后继代"的模型标 legacy,但它们仍是
    # 真实上游模型且实测能答(gemini-3.5-flash-lite / grok-4.20 都被标过)。
    # 目录只剔除"不是模型"的名字,不替用户决定历史代要不要用 —— 那由代际过滤管。
    dropped_not_model = [n for n in names
                         if n in ALIAS_NOT_MODEL
                         or any(h in n.lower() for h in NON_CHAT_HINTS)]
    if dropped_not_model:
        names = [n for n in names if n not in dropped_not_model]
    if not names:
        print(json.dumps({"ok": False, "reason": "no candidates"}, ensure_ascii=False))
        return

    # 代际过滤挪到**实调之后**(见下面 ok_names 之后那一段)。原因见 2026-12-07 第三次
    # 实测:候选池里只要有一条"历史 PASS 但早就调不通"的 `gemini-3.8-live`,它就会在
    # 实调之前把 gemini 族的代际顶到 3.8,把真能调的 3.6-flash / 4-hydrogen 判成历史代。
    # 这里先留空,实调完再按"真正 200 的名字"筛。
    legacy_drop: list[str] = []

    key = api_key()
    cache = load_cache()
    results: dict[str, dict] = {}
    to_probe = []
    for n in names:
        hit = cache.get(n)
        # 2026-12-06:成功与失败都复用缓存(TTL 6 小时)——否则每轮把 200 条
        # 调不通的再打一遍,守护每 10 分钟一轮会把网关压垮;过期后自动重测。
        # 2026-12-07 补 quota:402/429 是账号额度/限流,6 小时内重测既不会变通,
        # 还会把限流打得更狠(实测 42 条 quota 每轮重测让整轮多跑 4 分钟)。
        if isinstance(hit, dict) and hit.get("kind") in ("ok", "upstream", "timeout", "quota"):
            results[n] = hit
        else:
            to_probe.append(n)

    if not args.no_verify and to_probe:
        with futures.ThreadPoolExecutor(max_workers=MAX_WORKERS) as ex:
            for r in ex.map(lambda n: verify_one(n, key), to_probe):
                results[r["model"]] = r

    if not args.no_verify:
        # 只把"上游不可用/超时"标 FAIL;凭证错误单独报,不动状态
        failed = [n for n in names if results.get(n, {}).get("kind") in ("upstream", "timeout")]
        cred_err = [n for n in names if results.get(n, {}).get("kind") == "credential"]
        if cred_err:
            print(json.dumps({"warn": "credential error, key 可能抄错,未改任何状态", "models": cred_err[:5]},
                             ensure_ascii=False), file=sys.stderr)
        if failed:
            for i in range(0, len(failed), 200):
                chunk = failed[i:i + 200]
                sql_vals = ",".join("('%s','%s')" % (n.replace("'", "''"), results[n].get("error", "")[:180].replace("'", "''")) for n in chunk)
                # 2026-12-07:实测 PASS 过的模型不因单次抖动降级。并发打满、渠道限流、
                # 上游瞬时超时是常态;一次 timeout 就把 kimi-k2.8-preview / hunyuan-chat
                # 踢出目录 = 把活模型标死,正是"获取不全"的另一面。错误记录照写,状态不降。
                psql(
                    "update ai_model_config_models set last_tested_at=now(), "
                    "last_test_error=v.err from (values %s) as v(mid,err) where model_id=v.mid;" % sql_vals,
                    user, password, host)
                psql(
                    "update ai_model_config_models set last_test_status='FAIL' "
                    "from (values %s) as v(mid,err) where model_id=v.mid "
                    "and last_test_status is distinct from 'PASS';" % sql_vals,
                    user, password, host)

        ok_names = [n for n in names if results.get(n, {}).get("ok")]
        if ok_names:
            # 2026-12-08 修:此处**只写测试结论**,不碰 is_relay_public。
            # 原先这两件事在同一句 UPDATE 里做,执行点在代际过滤之前 —— 老代模型
            # 只要实测 200 就被翻成 public=true,而 legacy-model-retire.py 每 10 分钟
            # 又把老代关回 false,模型广场在"最新/老代"之间来回翻(用户实报列表里有老代)。
            # 公开位只给代际过滤之后真正进目录的那批,见下面 gen_drops 之后那一段。
            for i in range(0, len(ok_names), 200):
                chunk = ok_names[i:i + 200]
                sql_ok = ",".join("'%s'" % n.replace("'", "''") for n in chunk)
                psql(
                    "update ai_model_config_models set last_test_status='PASS', last_tested_at=now(), "
                    "last_test_error=null "
                    "where model_id = any(array[%s]::text[]) "
                    "and last_test_status is distinct from 'PASS';" % sql_ok,
                    user, password, host)

        VERIFY_CACHE.write_text(json.dumps({**results, "_ts": time.time()}, ensure_ascii=False, indent=1), encoding="utf-8")

    ok_names = [n for n in names if args.no_verify or results.get(n, {}).get("ok")]
    if not ok_names:
        print(json.dumps({"ok": False, "reason": "all candidates failed live probe"}, ensure_ascii=False))
        return

    # 代际过滤(2026-12-08 定版):基准 = **平台全量库存**,不是候选自身。
    # 2026-12-07 那版把候选当基准,某族只要一个候选它自动成为"最新",永远不会被判
    # 过时 —— gemini-3.5 / glm-5.2 / deepseek-3.2 / kimi-2.8 就这样漏进了目录,
    # 用户实报"还有过时模型没过滤"。现在:库存里存在更新代 ⇒ 老代必剔,与它是否
    # 实测通过无关;实测只决定"进了最新两代的能不能留下"。
    # 发布时间全量取一次:grok-4.20(3 月)比 4.6(8 月)/4.7(9 月)老,只按数字排
    # 会把 4.20 当"最新";占位日期(1993/2021)由 model_family.trusted_date 丢掉。
    inventory: list[str] = []
    release_dates: dict[str, str] = {}
    inv_out = psql(
        "select m.model_id||E'\\t'||coalesce(max(m.release_date),'') "
        "from ai_model_config_models m join ai_model_config c on m.config_id=c.id "
        "where m.enabled and c.enabled and c.owner_uuid is null "
        "group by m.model_id",
        user, password, host)
    for line in inv_out.splitlines():
        if "\t" not in line:
            continue
        nm, dt = line.split("\t", 1)
        if not is_chat_candidate(nm):
            continue
        inventory.append(nm)
        if dt.strip():
            release_dates[nm] = dt.strip()
    ok_names, gen_drops = filter_latest_two_detailed(
        ok_names, inventory, release_dates=release_dates)
    if not ok_names:
        print(json.dumps({"ok": False, "reason": "all candidates filtered by generation rule",
                          "generation_drops": gen_drops}, ensure_ascii=False))
        return
    if gen_drops:
        print("[generation] 库存 %d 条,剔除 %d 条:" % (len(inventory), len(gen_drops)))
        for nm in sorted(gen_drops):
            print("  - %s: %s" % (nm, gen_drops[nm]))
        try:
            (Path(__file__).resolve().parents[2] / ".tmp" / "catalog-generation-report.json").write_text(
                json.dumps({"inventory": len(inventory), "drops": gen_drops,
                            "keep": ok_names}, ensure_ascii=False, indent=1), encoding="utf-8")
        except OSError:
            pass
    # 只保留最新两代的名字落进目录。
    # 公开位只给这一批(见上面写 PASS 处的 2026-12-08 说明):老代即便实测 200
    # 也不翻 public,否则 legacy-model-retire 关、sync 开,模型广场来回翻。
    if not args.no_verify and ok_names:
        for i in range(0, len(ok_names), 200):
            chunk = ok_names[i:i + 200]
            sql_pub = ",".join("'%s'" % n.replace("'", "''") for n in chunk)
            psql(
                "update ai_model_config_models set is_relay_public=true "
                "where model_id = any(array[%s]::text[]) and is_relay_public is distinct from true;" % sql_pub,
                user, password, host)

    specs = load_specs(ok_names)
    rows: list[dict] = []
    seen_slug: dict[str, int] = {}
    # 2026-12-08 补:上游回包会改写 slug。实测同一轮里候选 `openrouter/auto`
    # 探测通过后 slug 变成 `auto`,而黑名单只在**候选名**上判过一次(精确匹配
    # `n in ALIAS_NOT_MODEL`),改写后的裸名就漏进目录 —— 用户实报"模型列表里
    # 混着 auto"正是这条路径。凡进目录前的最终 slug 必须按同一套黑名单再判。
    PREVIEW_SUFFIX = ("-preview", "-beta", "-alpha", "-rc", "-candidate", "-nightly")
    _final_slugs: list[str] = []
    for n in ok_names:
        slug = n if args.no_verify else (results.get(n) or {}).get("slug") or n
        _final_slugs.append(slug)

    def _base_name(s: str) -> str:
        return s.rsplit("/", 1)[-1].lower()

    _base_set = {_base_name(s) for s in _final_slugs}
    _slug_lower = {s.lower() for s in _final_slugs}

    def _is_preview_dup(s: str) -> bool:
        low = s.lower()
        for suf in PREVIEW_SUFFIX:
            if low.endswith(suf):
                # 比较用去 vendor 前缀的末段:stepfun-ai/step-5-preview 与裸名
                # step-5 是同一个模型的两种写法,前缀不同不代表不是重复。
                base = _base_name(low[: len(low) - len(suf)])
                if base and base in _base_set and base != _base_name(low):
                    return True
        return False

    for n in ok_names:
        # 缓存命中/旧版缓存可能没有 slug 字段;名字本身永远是合法 slug。
        slug = n if args.no_verify else (results.get(n) or {}).get("slug") or n
        # 最终 slug 黑名单复核(见上方说明):精确名 + 去 vendor 前缀后的末段都判。
        _base = slug.rsplit("/", 1)[-1].lower()
        if slug.lower() in ALIAS_NOT_MODEL or _base in ALIAS_NOT_MODEL:
            continue
        if any(h in slug.lower() for h in NON_CHAT_HINTS):
            continue
        if _is_preview_dup(slug):
            continue
        # 同名不同大小写(MiniMax-M3 / minimax-m3)在 Codex 里是两个条目。
        # 用户口径是"名字去重",所以去重键必须 lower 化;先到的胜出,
        # 而 verify 已保证每条都实测两次 200。
        key_slug = slug.lower()
        if key_slug in seen_slug:
            continue
        spec = specs.get(n) or {}
        entry = build_entry(slug, db_rows[n], spec, 0, upstream_name=n)
        seen_slug[key_slug] = 1
        rows.append(entry)

    rows.sort(key=lambda r: (r["slug"] != "Doubao-Seed-Code", r["slug"]))
    for i, row in enumerate(rows):
        row["priority"] = i + 1

    old = json.loads(catalog.read_text(encoding="utf-8")) if catalog.exists() else {"models": []}
    old_models = old.get("models", [])
    # 2026-12-07:变更判据必须是**整条内容**,不能只比 slug/ctx/模态。
    # 实测事故:DB 里把 space-bunny 的 supports_tool_call 改成 true 后重跑,
    # 三元组没变 ⇒ changed=false ⇒ 文件不重写 ⇒ 目录里工具能力永远停在上一次。
    # priority 随排序位置变动、不承载能力信息,比较时排除。
    def _entry_sig(m: dict) -> str:
        return json.dumps({k: v for k, v in m.items() if k != "priority"}, ensure_ascii=False, sort_keys=True)

    old_sig = [_entry_sig(m) for m in old_models]
    new_sig = [_entry_sig(r) for r in rows]
    if old_sig == new_sig:
        print(json.dumps({"ok": True, "changed": False, "count": len(rows),
                          "dropped_not_model": dropped_not_model,
                          "legacy_dropped": legacy_drop,
                          "failed": [n for n in names if results.get(n, {}).get("kind") in ("upstream", "timeout")] if not args.no_verify else []},
                         ensure_ascii=False))
        return

    now_bytes = catalog.read_bytes() if catalog.exists() else b""
    if now_bytes != snapshot:
        raise SystemExit("目录在本次 sync 期间被其他写入者改过,拒绝覆盖(避免抹掉别人的实测结果);请重跑")
    tmp = catalog.with_name(catalog.name + f".tmp{os.getpid()}")
    tmp.write_text(json.dumps({"models": rows}, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, catalog)
    # 2026-12-07 事故定档:sync 绝不自动改验收基准。并发会话里任何旧版 sync 一旦
    # 自动 promote,就会把未过 Codex 本体的名字写成"基准"(实测 41 条里混进 auto /
    # step-5-preview)。基准只能由**显式** --promote-baseline 或人工 catalog-guard
    # --promote 落地,判据永远是 Codex 本体逐条实测结果。
    if args.promote_baseline and not args.no_verify:
        subprocess.run([sys.executable, "-X", "utf8", str(ROOT / "scripts" / "ops" / "catalog-guard.py"),
                        "--promote"], capture_output=True, text=True, timeout=30)
    print(json.dumps({"ok": True, "changed": True, "before": len(old_models), "after": len(rows),
                      "candidates": len(names), "dropped_not_model": dropped_not_model,
                      "legacy_dropped": legacy_drop,
                      "failed": [n for n in names if results.get(n, {}).get("kind") in ("upstream", "timeout")] if not args.no_verify else []},
                     ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except SystemExit as e:
        print(json.dumps({"ok": False, "reason": str(e)}, ensure_ascii=False))
        sys.exit(1)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
