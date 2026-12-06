# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""按"同族只留最新两代"重排模型公开状态,并输出目录清单。

规则(用户口径):
1. 代际基准用平台全量库存(不限实测状态)——平台有过 m3/m3.1,就不许再留 m2.5。
2. 每族按版本号降序取前两个版本(最新代 + 前一代),同档位不同版本都留:
   agnes 3.0-flash 与 2.5-flash 并存。
3. 保底:top2 里一个能调的都没有时,保留该族最高 PASS 的(避免整族消失)。
4. 主模型 Doubao-Seed-Code 强制保留。
5. 剥 vendor 前缀,版本 - 归一成 .;族名小写;无版本旧命名(族内有版本时)淘汰。
6. kimi 的 -code 不是独立产线,归回 kimi 族参与同一套代际比较。
7. 同版本同档位多名字(带前缀/大小写变体)= 别名,留最短的。
"""

import argparse
import json
import os
import re
import subprocess
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PSQL = Path(r"C:\Program Files\PostgreSQL\18\bin\psql.exe")
EXCLUDE = re.compile(r"image|ocr|asr|whisper|diarize|audio|voice|tts|embed|video|speech", re.I)
SPECIAL = re.compile(r"[:~]|^person-|^sn-|^custom_|^pro/|^~")
VARIANTS = (
    "ultra", "opus", "max", "pro", "plus", "turbo", "sonnet", "flash", "haiku",
    "thinking", "code", "coder", "instruct", "chat", "base", "lite", "mini",
    "nano", "air", "large", "small", "medium", "tiny",
)
FAMILY_FIX = {"kimi-k-code": "kimi-k"}
FORCE_KEEP = {"Doubao-Seed-Code"}

_RE_VERSION = re.compile(r"(?<!\d)(\d{1,2}(?:[.-]\d{1,2}){0,2})(?!\d)")
_RE_PARAM_SCALE_JOIN = re.compile(r"^\d+(?:\.\d+)?[bkmtae](?:[-_]|$)", re.I)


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


def db_conn():
    for env in (ROOT / "apps/api/.env", ROOT / "apps/ai-service/.env"):
        if not env.exists():
            continue
        for line in env.read_text(encoding="utf-8", errors="ignore").splitlines():
            if line.startswith("DATABASE_URL="):
                m = re.match(r"postgresql://([^:]+):([^@]+)@([^/:]+)", line[len("DATABASE_URL="):].strip())
                if m:
                    return m.group(1), m.group(2), m.group(3)
    raise SystemExit("no DATABASE_URL")


def psql(sql: str, user: str, password: str, host: str) -> str:
    env = dict(os.environ, PGPASSWORD=password)
    out = subprocess.run([str(PSQL), "-h", host, "-p", "5432", "-U", user, "-d", "ihui", "-t", "-A", "-c", sql],
                         capture_output=True, text=True, encoding="utf-8", errors="ignore", env=env, timeout=120)
    if out.returncode != 0:
        raise SystemExit(f"psql failed: {out.stderr[:300]}")
    return out.stdout


def norm(name: str) -> str:
    base = name.split("/")[-1]
    return re.sub(r"(?<=[0-9])-(?=[0-9])", ".", base)


_VAR_SUFFIX = re.compile(r"^(.*?)-(?:" + "|".join(VARIANTS) + r")$", re.I)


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


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    args = ap.parse_args()

    user, password, host = db_conn()
    pass_names = [l.strip() for l in psql(
        "select distinct model_id from ai_model_config_models where last_test_status='PASS' order by 1;",
        user, password, host).splitlines() if l.strip()]
    all_names = [l.strip() for l in psql(
        "select distinct model_id from ai_model_config_models order by 1;",
        user, password, host).splitlines() if l.strip()]

    base_names = [n for n in all_names if not EXCLUDE.search(n) and not SPECIAL.search(n)]
    base_groups = defaultdict(set)
    for n in base_names:
        fam, nums = fam_info(n)
        if nums:
            base_groups[fam].add(nums)
    top2_by_fam = {fam: sorted(v, reverse=True)[:2] for fam, v in base_groups.items()}

    chat = [n for n in pass_names if not EXCLUDE.search(n) and not SPECIAL.search(n)]
    groups = defaultdict(list)
    for n in chat:
        fam, nums = fam_info(n)
        groups[fam].append((nums, n))

    keep, retire = [], []
    fallback = []
    for fam, items in groups.items():
        top2 = set(top2_by_fam.get(fam, []))
        by_sig = defaultdict(list)
        for v, n in items:
            if not v:
                if top2:
                    retire.append(n)
                else:
                    by_sig[("", variant_sig(n))].append((v, n))
                continue
            if v not in top2:
                fallback.append((fam, v, n))
                continue
            by_sig[(v, variant_sig(n))].append((v, n))
        for key, entries in by_sig.items():
            entries.sort(key=lambda x: (len(x[1]), x[1]))
            keep.append(entries[0][1])
            retire.extend(n for _, n in entries[1:])

    # 保底:某族在 top2 内没有任何可留项时,保留该族最高 PASS 版本的全部档位
    fams_with_keep = {fam_info(n)[0] for n in keep}
    fb_groups = defaultdict(list)
    for fam, v, n in fallback:
        fb_groups[fam].append((v, n))
    for fam, items2 in fb_groups.items():
        if fam in fams_with_keep:
            retire.extend(n for _, n in items2)
            continue
        max_v = max(v for v, _ in items2)
        keep.extend(n for v, n in items2 if v == max_v)
        retire.extend(n for v, n in items2 if v != max_v)

    # 主模型强制保留
    for n in FORCE_KEEP:
        if n in retire:
            retire.remove(n)
        if n not in keep:
            keep.append(n)

    keep = sorted(set(keep) - (set(retire) - set(keep)),
                  key=lambda x: (fam_info(x)[0], tuple(-y for y in fam_info(x)[1]), x))
    retire = sorted(set(retire) - set(keep))

    print(json.dumps({
        "keep": len(keep), "retire": len(retire),
        "fallback": sorted(f"{f}:{v}" for f, v, _ in fallback if f not in fams_with_keep),
        "keep_list": keep, "retire_list": retire,
    }, ensure_ascii=False, indent=1))

    if args.apply:
        if retire:
            sql = "update ai_model_config_models set is_relay_public = false where model_id = any(array[%s]::text[]) and is_relay_public is distinct from false;" % ",".join("'%s'" % n.replace("'", "''") for n in retire)
            print("retired:", psql(sql, user, password, host).strip())
        if keep:
            sql2 = "update ai_model_config_models set is_relay_public = true where model_id = any(array[%s]::text[]) and is_relay_public is distinct from true;" % ",".join("'%s'" % n.replace("'", "''") for n in keep)
            print("restored:", psql(sql2, user, password, host).strip())


if __name__ == "__main__":
    main()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
