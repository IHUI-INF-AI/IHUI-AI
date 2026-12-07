# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""模型族/代际判据的唯一真相源。

被两处共用:
- `scripts/ops/legacy-model-retire.py` —— 用全平台库存判"最新两代",批量改公开状态
- `scripts/ops/sync-codex-catalog.py` —— 生成 Codex 目录前先按同一判据剔除历史代

判据说明(来自用户口径):
- 代际基准 = 平台全量库存(不限实测状态)。平台有过 m3/m3.1,就不许再留 m2.5。
- 每族按版本号降序取前两个版本(最新代 + 前一代),同档位不同版本都留。
- 无版本旧命名:族内有版本号的一律淘汰;族内无版本时可留。
- `kimi-k-code` 不是独立产线,归回 `kimi-k` 族。
- 同版本同档位多名字(带 vendor 前缀/大小写变体) = 别名,只留最短的。
"""

import re
from collections import defaultdict

# ---- 候选面判据(两个脚本共用,禁止各写一份) ----
# 非对话类:Codex 只会拿它当对话模型用,即使 chat/completions 回 200 也是错的。
EXCLUDE = re.compile(r"image|ocr|asr|whisper|diarize|audio|voice|tts|embed|video|speech", re.I)
# 功能性/非通用对话:嵌入、安全审查、代码补全、GUI agent、重排、图像生成。
# `@cf/` 是 Cloudflare Workers AI 的命名空间:实测全量探测 0 通(免费额度独立且极紧),
# 且带命名空间前缀的写法在客户端侧不友好,整段排除。
SPECIAL = re.compile(
    r"[:~]|^person-|^sn-|^custom_|^pro/|^~|^test-|^sre-|^azureml|^\d+$"
    r"|bge-|llama-guard|starcoder|moondream|ui-tars|rerank|flux-|schnell|seedance"
    r"|guard|safety|moderation|classif|detect|extract|summariz|^@cf/",
    re.I)


def is_chat_candidate(name: str) -> bool:
    """这个名字能不能当"对话模型候选"进入探测。"""
    return not EXCLUDE.search(name) and not SPECIAL.search(name)

VARIANTS = (
    "ultra", "opus", "max", "pro", "plus", "turbo", "sonnet", "flash", "haiku",
    "thinking", "code", "coder", "instruct", "chat", "base", "lite", "mini",
    "nano", "air", "large", "small", "medium", "tiny",
)
FAMILY_FIX = {"kimi-k-code": "kimi-k"}
FORCE_KEEP = {"Doubao-Seed-Code"}

_RE_VERSION = re.compile(r"(?<!\d)(\d{1,2}(?:[.-]\d{1,2}){0,2})(?!\d)")
_RE_PARAM_SCALE_JOIN = re.compile(r"^\d+(?:\.\d+)?[bkmtae](?:[-_]|$)", re.I)
_VAR_SUFFIX = re.compile(r"^(.*?)-(?:" + "|".join(VARIANTS) + r")$", re.I)


def _extract_family_and_version(name: str):
    m = _RE_VERSION.search(name)
    if not m:
        return (name.strip("-_") or name, None)
    version = m.group(1)
    if len(re.split(r"[.-]", version)) == 1 and name[m.end(): m.end() + 1].lower() in ("b", "m", "k", "t"):
        return (name.strip("-_") or name, None)
    head = name[: m.start()].strip("-_")
    if not head:
        return (name.strip("-_"), version)
    tail = name[m.end():]
    parts = re.split(r"[.-]", version)
    if len(parts) > 1:
        if tail and tail[0] in ("b", "m", "k", "t") or _RE_PARAM_SCALE_JOIN.match(f"{parts[-1]}{tail}"):
            version = ".".join(parts[:2]) if len(parts) > 2 else ".".join(parts[:-1])
    if version.isdigit() and len(version) >= 2 and head.lower().endswith("v"):
        version = f"{version[0]}.{version[1:]}"
    line = (tail.lstrip("-").split("-")[0] or "").lower()
    if line == "codex":
        head = f"{head}-codex"
    elif line in ("code", "coder"):
        head = f"{head}-code"
    return (head, version)


def norm(name: str) -> str:
    base = name.split("/")[-1]
    return re.sub(r"(?<=[0-9])-(?=[0-9])", ".", base)


def fam_info(name: str):
    base = norm(name)
    fam, ver = _extract_family_and_version(base)
    fam = (fam or "").lower()
    if ver is None:
        m = _VAR_SUFFIX.match(fam)
        if m and m.group(1):
            fam = m.group(1)
    fam = FAMILY_FIX.get(fam, fam)
    nums = tuple(int(x) for x in re.findall(r"\d+", ver or ""))
    return fam, nums


def variant_sig(name: str) -> str:
    return re.sub(r"\d+(?:[.-]\d+)*", "", norm(name).lower()).strip("-.")


def top2_by_family(all_names, release_dates=None) -> dict:
    """全库存 → 每族最新两个版本号(降序)。

    2026-12-07:必须只算**对话候选**(is_chat_candidate)——否则 `gpt-6.2-astra:batch`
    这类批处理/非实时接口会把 gpt 族的最新代推到 6.2,实测能通的最新对话模型
    `gpt-5.4-mini` 反被判成"历史代"丢弃,这正是"上游模型获取不全"的一个真因。

    2026-12-07 二次修正:版本号大小不等于代际先后。xAI 的 `grok-4.20` 发布于
    2026-03,比 `grok-4.6`(2026-08)/`grok-4.7`(2026-09)都老,但按数字排
    4.20 会永远压过 4.7,把"最新代+前一代"算成 4.20+4.7,漏掉真正的上一代 4.6。
    传 release_dates(model_id→ISO 时间)时按发布日期排序,拿不到日期才回退版本号。
    """
    groups = defaultdict(set)
    dates: dict[tuple, str] = {}
    for n in all_names:
        if not is_chat_candidate(n):
            continue
        fam, nums = fam_info(n)
        if nums:
            groups[fam].add(nums)
            d = (release_dates or {}).get(n) or ""
            if d and d > dates.get((fam, nums), ""):
                dates[(fam, nums)] = d
    out = {}
    for fam, vers in groups.items():
        if release_dates:
            ordered = sorted(vers, key=lambda v: (dates.get((fam, v), ""), v), reverse=True)
        else:
            ordered = sorted(vers, reverse=True)
        out[fam] = ordered[:2]
    return out


def filter_latest_two(candidates, all_names, force_keep=frozenset(FORCE_KEEP),
                      release_dates=None) -> tuple[list, list]:
    """候选名里只留每族最新两代;同版本同档位多别名只留最短的。

    candidates: 待筛选的名字(如实测能通的名单)
    all_names:  平台全量库存名(判代际基准用,不限实测状态)
    release_dates: 可选 model_id→ISO 发布时间;有日期时按发布时间判代际先后
    返回 (keep, drop),两者都保持稳定顺序。
    """
    top2 = top2_by_family(all_names, release_dates)
    groups = defaultdict(list)
    for n in candidates:
        fam, nums = fam_info(n)
        groups[fam].append((nums, n))
    keep, drop = [], []
    for fam, items in groups.items():
        allowed = set(top2.get(fam, []))
        by_sig = defaultdict(list)
        for v, n in items:
            if not v:
                # 无版本旧命名:2026-12-07 改 —— 族内只有**一个**世代时,它就是这个族
                # 初代的另一种命名(thinkingmachines/inkling 与 inkling-2 是同厂两条
                # 产品线,前者就是初代),按"最新代+前一代"应保留;族内有多代才是
                # 典型的旧命名残留,淘汰。
                if len(allowed) <= 1:
                    by_sig[("", variant_sig(n))].append((v, n))
                else:
                    drop.append(n)
                continue
            if v not in allowed:
                drop.append(n)
                continue
            by_sig[(v, variant_sig(n))].append((v, n))
        for _key, entries in by_sig.items():
            entries.sort(key=lambda x: (len(x[1]), x[1]))
            keep.append(entries[0][1])
            drop.extend(n for _, n in entries[1:])
    for n in force_keep:
        if n in drop:
            drop.remove(n)
        if n not in keep:
            keep.append(n)
    keep_set = set(keep)
    drop = [n for n in drop if n not in keep_set]
    return sorted(keep), sorted(drop)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
