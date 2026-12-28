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
    "nano", "air", "large", "small", "medium", "tiny", "free",
)
FAMILY_FIX = {
    "kimi-k-code": "kimi-k",
    # 同厂同族被前缀/别名拆成两个族,代际判据随即各算各的(2026-12-08)。
    "nvidia-nemotron": "nemotron",
    "gemini-flash": "gemini",
    "gemini-flash-lite": "gemini",
    "doubao-seed-evolving": "doubao-seed",
    # 2026-12-08 补:hy 是 Hunyuan 的缩写 —— hy4flash / hy4std 在库里的显示名
    # 就是 "Hunyuan 4 Flash / Hunyuan 4 Standard"。不并族时 `hunyuan-chat`
    # (无版本号)与混元 4 代各成一个族,前者拿不到代际判据就进了目录,菜单里
    # 出现两个混元;并族后它按"无版本号而 hunyuan 族存在多代"淘汰。
    "hy": "hunyuan",
}
# 版本号大小与真实代际相反的族:人工核定的真序(新→旧),只给有公开证据的族。
# nemotron-4 是 2024 年的 340B instruct,比 2026 年的 nemotron-3/3.5 老,
# 但数字 4 会永远压过 3.5 —— 不显式给序就必然把老模型当最新代。
FAMILY_ORDER_OVERRIDE = {
    "nemotron": [(3, 5), (3, 0), (4, 0)],
}
FORCE_KEEP = {"Doubao-Seed-Code"}
# 无版本号但人工核定属于当前代的模型(名字表达不出代际,族内多代会被规则误杀)。
# 每加一条必须写理由,审计报告逐条点名 —— 这条通道只给"确实当前代"的模型,
# 不是给"想留就留"开口子。
EXPLICIT_KEEP = {
    "Doubao-Seed-Evolving": "豆包自演化实验版,与 Doubao-Seed 2.1 同期在线,不是历史代",
}

_RE_VERSION = re.compile(r"(?<!\d)(\d{1,2}(?:[.-]\d{1,2}){0,2})(?!\d)")
_RE_PARAM_SCALE_JOIN = re.compile(r"^\d+(?:\.\d+)?[bkmtae](?:[-_]|$)", re.I)
_VAR_SUFFIX = re.compile(r"^(.*?)-(?:" + "|".join(VARIANTS) + r")$", re.I)
# `xxx-latest` 是厂商"当前最新"别名,不是一个独立族;剥掉再归族,
# 否则它永远拿不到版本号,永远逃过代际判据(2026-12-08 用户实报)。
_LATEST_SUFFIX = re.compile(r"[-_.]latest$", re.I)
# 早于这个日期的 release_date 是导入占位值(1993-04-26 / 2021-07-20 两型),
# 拿它排序会把 Grok 4.20 这类"数字大但实际老"的模型顶上最新代。
MIN_TRUSTED_DATE = "2025-01-01"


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
    stripped = _LATEST_SUFFIX.sub("", base) or base
    fam, ver = _extract_family_and_version(stripped)
    fam = (fam or "").lower()
    if ver is None:
        m = _VAR_SUFFIX.match(fam)
        if m and m.group(1):
            fam = m.group(1)
    fam = FAMILY_FIX.get(fam, fam)
    nums = tuple(int(x) for x in re.findall(r"\d+", ver or ""))
    return fam, nums


def variant_sig(name: str) -> str:
    # `-free` 是同模型的不同计费入口(免费额度/付费 key),不是不同型号,
    # 参与去重时等于同一条,避免菜单里出现两个一模一样的模型(2026-12-08)。
    base = re.sub(r"[-_.]free$", "", norm(name).lower())
    return re.sub(r"\d+(?:[.-]\d+)*", "", base).strip("-.")


def trusted_date(value: str) -> str:
    """只接受 2025 年以后的发布时间;占位值(1993/2021)一律当拿不到。"""
    d = (value or "").strip()
    if not d or d < MIN_TRUSTED_DATE:
        return ""
    return d


def top2_by_family(all_names, release_dates=None) -> dict:
    """全库存 → 每族最新两个版本号(降序)。

    2026-12-07:必须只算**对话候选**(is_chat_candidate)——否则 `gpt-6.2-astra:batch`
    这类批处理/非实时接口会把 gpt 族的最新代推到 6.2,实测能通的最新对话模型
    `gpt-5.4-mini` 反被判成"历史代"丢弃,这正是"上游模型获取不全"的一个真因。

    2026-12-07 二次修正:版本号大小不等于代际先后。xAI 的 `grok-4.20` 发布于
    2026-03,比 `grok-4.6`(2026-08)/`grok-4.7`(2026-09)都老,但按数字排
    4.20 会永远压过 4.7,把"最新代+前一代"算成 4.20+4.7,漏掉真正的上一代 4.6。
    传 release_dates(model_id→ISO 时间)时按发布日期排序,拿不到日期才回退版本号。

    2026-12-08 三次修正(用户实报"还有过时模型没过滤"):基准必须是**全平台库存**。
    sync 此前把候选自身当基准,某族只有一个候选时它自动成为"最新",永远不会被判过时
    —— gemini-3.5 / glm-5.2 / deepseek-3.2 / kimi-2.8 就是这么漏进来的。
    """
    groups = defaultdict(set)
    dates: dict[tuple, str] = {}
    dated: set[tuple] = set()
    for n in all_names:
        if not is_chat_candidate(n):
            continue
        fam, nums = fam_info(n)
        if nums:
            groups[fam].add(nums)
            d = trusted_date((release_dates or {}).get(n) or "")
            if d:
                dated.add((fam, nums))
                if d > dates.get((fam, nums), ""):
                    dates[(fam, nums)] = d
    out = {}
    for fam, vers in groups.items():
        if fam in FAMILY_ORDER_OVERRIDE:
            # 真序优先级最高:显式表里有的版本按表排序,表外的排最后
            order = FAMILY_ORDER_OVERRIDE[fam]
            ordered = sorted(vers, key=lambda v: order.index(v) if v in order else len(order))
        elif dates and all((fam, v) in dated for v in vers):
            # 日期只在**整族都有可信发布日期**时采用。部分缺失时按日期排等于把
            # "未知"当"最老"—— glm-5.4 / kimi-3.1 / minimax-4 就是这么被 5.0/3.0/2.5
            # 顶掉的(2026-12-08 实测)。缺日期时版本号序更稳。
            ordered = sorted(vers, key=lambda v: (dates.get((fam, v), ""), v), reverse=True)
        else:
            ordered = sorted(vers, reverse=True)
        out[fam] = ordered[:2]
    return out


def filter_latest_two_detailed(candidates, all_names, force_keep=frozenset(FORCE_KEEP),
                               release_dates=None,
                               explicit_keep=frozenset(EXPLICIT_KEEP)) -> tuple[list, dict]:
    """同 filter_latest_two,但每条被剔的模型带一句可审计的理由。"""
    top2 = top2_by_family(all_names, release_dates)
    groups = defaultdict(list)
    for n in candidates:
        fam, nums = fam_info(n)
        groups[fam].append((nums, n))
    keep: list[str] = []
    drops: dict[str, str] = {}
    for fam, items in groups.items():
        allowed = set(top2.get(fam, []))
        latest_txt = " / ".join(".".join(map(str, v)) for v in top2.get(fam, [])) or "无"
        by_sig = defaultdict(list)
        for v, n in items:
            if not v:
                # 无版本旧命名:族内只有**一个**世代时,它是这个族初代的另一种命名
                # (thinkingmachines/inkling 与 inkling-2 是同厂两条产品线,前者就是
                # 初代),按"最新代+前一代"应保留;族内有多代才是旧命名残留。
                if n in explicit_keep:
                    by_sig[("", variant_sig(n))].append((v, n))
                elif len(allowed) <= 1:
                    by_sig[("", variant_sig(n))].append((v, n))
                else:
                    drops[n] = f"无版本号,而 {fam} 族存在多代({latest_txt}),按旧命名淘汰"
                continue
            if v not in allowed:
                drops[n] = f"{fam} 族第 {'.'.join(map(str, v))} 代不在最新两代({latest_txt})内"
                continue
            by_sig[(v, variant_sig(n))].append((v, n))
        for _key, entries in by_sig.items():
            entries.sort(key=lambda x: (len(x[1]), x[1]))
            keep.append(entries[0][1])
            for _, n in entries[1:]:
                drops[n] = f"与同族同代同档的 {entries[0][1]} 重复,保留最短名"
    for n in list(force_keep) + list(explicit_keep):
        if n in candidates:
            drops.pop(n, None)
            if n not in keep:
                keep.append(n)
    keep_set = set(keep)
    drops = {n: r for n, r in drops.items() if n not in keep_set}
    return sorted(keep), drops


def filter_latest_two(candidates, all_names, force_keep=frozenset(FORCE_KEEP),
                      release_dates=None) -> tuple[list, list]:
    """候选名里只留每族最新两代;同版本同档位多别名只留最短的。

    candidates: 待筛选的名字(如实测能通的名单)
    all_names:  平台全量库存名(判代际基准用,不限实测状态)
    release_dates: 可选 model_id→ISO 发布时间;有日期时按发布时间判代际先后
    返回 (keep, drop),两者都保持稳定顺序。
    """
    keep, drops = filter_latest_two_detailed(candidates, all_names, force_keep, release_dates)
    return keep, sorted(drops)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
