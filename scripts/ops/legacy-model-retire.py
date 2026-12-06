# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""按"同族只留最新两代"重排模型公开状态,并输出目录清单。

规则(用户口径):
1. 代际基准用平台全量库存(不限实测状态)。
2. 每族按版本号降序取前两个版本(最新代 + 前一代)。
3. 无保底:top2 里一个能调的都没有时,该族整族不进目录。
4. 主模型 Doubao-Seed-Code 强制保留。
5. 族/版本/别名判据唯一真相源 = `scripts/ops/model_family.py`(本文件不再私藏一份)。

用法:
    python scripts/ops/legacy-model-retire.py [--apply] [--live-file <json>]

`--live-file` 指定一份实测能通名单(JSON 数组或 {"ok":[...]})时,以它代替 DB 的
last_test_status='PASS' 作为"能调通"的输入 —— DB 状态常年滞后(实测有大量
真能通的被标 FAIL),生成目录的流程必须用实测结果。
"""

import argparse
import json
import os
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from model_family import FORCE_KEEP, fam_info, top2_by_family, variant_sig  # noqa: E402

PSQL = Path(r"C:\Program Files\PostgreSQL\18\bin\psql.exe")
EXCLUDE = re.compile(r"image|ocr|asr|whisper|diarize|audio|voice|tts|embed|video|speech", re.I)
SPECIAL = re.compile(r"[:~]|^person-|^sn-|^custom_|^pro/|^~")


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


def load_live(path: Path) -> list[str]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(data, dict):
        for k in ("ok", "keep_list", "models"):
            if isinstance(data.get(k), list):
                data = data[k]
                break
    out = []
    for item in data:
        if isinstance(item, str):
            out.append(item)
        elif isinstance(item, dict) and isinstance(item.get("model"), str) and item.get("ok"):
            out.append(item["model"])
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--live-file", type=Path, default=None,
                    help="实测能通名单(JSON);给了就不看 DB 的 last_test_status")
    args = ap.parse_args()

    user, password, host = db_conn()
    if args.live_file:
        pass_names = [n for n in load_live(args.live_file) if n.strip()]
    else:
        pass_names = [l.strip() for l in psql(
            "select distinct model_id from ai_model_config_models where last_test_status='PASS' order by 1;",
            user, password, host).splitlines() if l.strip()]
    all_names = [l.strip() for l in psql(
        "select distinct model_id from ai_model_config_models order by 1;",
        user, password, host).splitlines() if l.strip()]

    base_names = [n for n in all_names if not EXCLUDE.search(n) and not SPECIAL.search(n)]
    top2_by_fam = top2_by_family(base_names)

    chat = [n for n in pass_names if not EXCLUDE.search(n) and not SPECIAL.search(n)]
    groups = defaultdict(list)
    for n in chat:
        fam, nums = fam_info(n)
        groups[fam].append((nums, n))

    keep, retire = [], []
    dropped_fams = []
    for fam, items in groups.items():
        top2 = set(top2_by_fam.get(fam, []))
        by_sig = defaultdict(list)
        kept_here = 0
        for v, n in items:
            if not v:
                if top2:
                    retire.append(n)
                else:
                    by_sig[("", variant_sig(n))].append((v, n))
                continue
            if v not in top2:
                retire.append(n)
                continue
            by_sig[(v, variant_sig(n))].append((v, n))
        for key, entries in by_sig.items():
            entries.sort(key=lambda x: (len(x[1]), x[1]))
            keep.append(entries[0][1])
            kept_here += 1
            retire.extend(n for _, n in entries[1:])
        if top2 and kept_here == 0:
            dropped_fams.append({"family": fam, "top2": sorted(top2, reverse=True),
                                 "reason": "最新两代无一可调通,整族不进目录"})

    for n in FORCE_KEEP:
        if n in retire:
            retire.remove(n)
        if n not in keep:
            keep.append(n)

    keep = sorted(set(keep) - (set(retire) - set(keep)),
                  key=lambda x: (fam_info(x)[0], tuple(-y for y in fam_info(x)[1]), x))
    retire = sorted(set(retire) - set(keep))

    print(json.dumps({
        "keep": len(keep), "retire": len(retire), "dropped_families": dropped_fams,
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
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
