# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""从数据库拉实测 PASS 的模型,逐个真打网关验证,重建 Codex 模型目录。

为什么必须实调(2026-12-06 定):
  DB 的 last_test_status 是"某个渠道某次探测"的历史结论,不代表这个统一名
  现在从网关调得通。实测踩到三类:同一条 PASS 的 GLM-5.3-Flash 第一次超时
  第二次才通;DeepSeek-V4.1-Flash 两条渠道都 PASS 但网关 60 秒不出结果;
  thinkingmachines/inkling-2-mini 带前缀 402、剥成裸名反而 200。
  所以目录只收"刚刚真的回了 200"的,slug 用那个真能通的名字。

口径:
- 候选池 = last_test_status='PASS' 且 is_relay_public is not false 的去重名
- 排除图像/语音/OCR/向量类(Codex 只吃对话)
- 候选名按 裸名 → 原名 → 原名小写 逐个试,第一个 200 的当 slug
- 全都不通:不写目录,并把该统一名回写 FAIL(下次探测会重判)
- 验证结果缓存 6 小时,避免守护每 10 分钟全量重打
- Doubao-Seed-Code 固定 priority=1

用法:
    python scripts/ops/sync-codex-catalog.py [--catalog <path>] [--no-verify] [--verify-ttl-hours N]
"""

import argparse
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

ROOT = Path(__file__).resolve().parents[2]
PSQL = Path(r"C:\Program Files\PostgreSQL\18\bin\psql.exe")
EXCLUDE = re.compile(r"image|ocr|asr|whisper|diarize|audio|voice|tts|embed|video|speech", re.I)
SPECIAL = re.compile(r"[:~]|^person-|^sn-|^custom_|^pro/|^~|^test-|^sre-|^azureml")
CATALOG_HOME = Path(os.environ.get("CODEX_HOME", Path.home() / ".codex"))
DEFAULT_CATALOG = CATALOG_HOME / "model-catalog.local.json"
VERIFY_CACHE = CATALOG_HOME / ".catalog-verify.json"
GATEWAY = os.environ.get("IHUI_GATEWAY_URL", "http://127.0.0.1:8821")
VERIFY_TTL_HOURS = 6
TIMEOUT = 45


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


def classify(status: int) -> str:
    """把探测结果分类:只有真·上游不可用才配标 FAIL。

    401/403 是凭证或权限问题,不是模型坏了 —— 一次 key 抄错不能把整库标死。
    """
    if status == 200:
        return "ok"
    if status in (401, 403):
        return "credential"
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
                return last
        except Exception as e:  # 超时/连接失败
            last = (0, f"{type(e).__name__}: {e}")
        if attempt < retries:
            time.sleep(2)
    return last


def slug_candidates(name: str) -> list[str]:
    """原名优先:精确匹配最稳。裸名只作兜底 —— 网关的裸名模糊匹配会串到
    没权限的渠道(实测 glm-5.3-flash 裸名 403,GLM-5.3-Flash 原名 200)。"""
    base = name.split("/")[-1]
    out = [name, base, base.lower()]
    return list(dict.fromkeys(out))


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
            return {"model": name, "ok": True, "slug": cand, "last_status": 200, "kind": "ok"}
        last = {"model": name, "ok": False, "slug": None, "last_status": confirm, "kind": classify(confirm), "error": cbody[:180]}
    return last


def load_cache() -> dict:
    if VERIFY_CACHE.exists():
        try:
            data = json.loads(VERIFY_CACHE.read_text(encoding="utf-8"))
            if time.time() - data.get("_ts", 0) < VERIFY_TTL_HOURS * 3600:
                return data
        except Exception:
            pass
    return {}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--catalog", type=Path, default=DEFAULT_CATALOG)
    ap.add_argument("--no-verify", action="store_true", help="跳过实调(紧急用,不建议)")
    ap.add_argument("--verify-ttl-hours", type=float, default=VERIFY_TTL_HOURS)
    args = ap.parse_args()
    catalog: Path = args.catalog

    user, password, host = db_conn()
    names = [l.strip() for l in psql(
        "select distinct model_id from ai_model_config_models "
        "where last_test_status='PASS' and is_relay_public is not false order by 1;",
        user, password, host).splitlines() if l.strip()]
    chat = [n for n in names if not EXCLUDE.search(n) and not SPECIAL.search(n)]
    if not chat:
        print(json.dumps({"ok": False, "reason": "no pass models"}, ensure_ascii=False))
        return

    key = api_key()
    cache = load_cache()
    results: dict[str, dict] = {}
    to_probe = []
    for n in chat:
        hit = cache.get(n)
        if isinstance(hit, dict) and hit.get("ok"):
            results[n] = hit
        else:
            to_probe.append(n)

    if not args.no_verify and to_probe:
        with futures.ThreadPoolExecutor(max_workers=6) as ex:
            for r in ex.map(lambda n: verify_one(n, key), to_probe):
                results[r["model"]] = r

    if not args.no_verify:
        # 只把"上游不可用/超时"标 FAIL;凭证错误单独报,不动状态
        failed = [n for n in chat if results.get(n, {}).get("kind") in ("upstream", "timeout")]
        cred_err = [n for n in chat if results.get(n, {}).get("kind") == "credential"]
        if cred_err:
            print(json.dumps({"warn": "credential error, key 可能抄错,未改任何状态", "models": cred_err[:5]},
                             ensure_ascii=False), file=sys.stderr)
        if failed:
            sql_vals = ",".join("('%s','%s')" % (n.replace("'", "''"), results[n].get("error", "")[:180].replace("'", "''")) for n in failed)
            psql(
                "update ai_model_config_models set last_test_status='FAIL', last_tested_at=now(), "
                "last_test_error=v.err from (values %s) as v(mid,err) where model_id=v.mid;" % sql_vals,
                user, password, host)

        ok_names = [n for n in chat if results.get(n, {}).get("ok")]
        if ok_names:
            sql_ok = ",".join("'%s'" % n.replace("'", "''") for n in ok_names)
            psql(
                "update ai_model_config_models set last_test_status='PASS', last_tested_at=now(), last_test_error=null "
                "where model_id = any(array[%s]::text[]) and last_test_status is distinct from 'PASS';" % sql_ok,
                user, password, host)

        VERIFY_CACHE.write_text(json.dumps({**results, "_ts": time.time()}, ensure_ascii=False, indent=1), encoding="utf-8")

    rows = []
    for n in chat:
        r = results.get(n)
        if args.no_verify:
            rows.append({"slug": n, "display_name": n})
        elif r and r.get("ok"):
            rows.append({"slug": r["slug"], "display_name": n})
    # 去掉 slug 重复(同 slug 只留 display 最短的)
    dedup = {}
    for row in rows:
        cur = dedup.get(row["slug"])
        if cur is None or len(row["display_name"]) < len(cur["display_name"]):
            dedup[row["slug"]] = row
    rows = list(dedup.values())
    rows.sort(key=lambda r: (r["display_name"] != "Doubao-Seed-Code", r["display_name"]))
    for i, row in enumerate(rows):
        row["priority"] = i + 1

    if not rows:
        print(json.dumps({"ok": False, "reason": "all candidates failed live probe"}, ensure_ascii=False))
        return

    old = json.loads(catalog.read_text(encoding="utf-8")) if catalog.exists() else {"models": []}
    old_slugs = [m.get("slug") for m in old.get("models", [])]
    old_pairs = [(m.get("slug"), m.get("display_name")) for m in old.get("models", [])]
    new_pairs = [(r["slug"], r["slug"]) for r in rows]
    if old_pairs == new_pairs:
        print(json.dumps({"ok": True, "changed": False, "count": len(rows),
                          "failed": [n for n in chat if results.get(n, {}).get("kind") in ("upstream", "timeout")] if not args.no_verify else []},
                         ensure_ascii=False))
        return

    tpl = old["models"][0] if old.get("models") else {}
    models = []
    for row in rows:
        m = dict(tpl)
        m["slug"] = row["slug"]
        # 下拉里显示的和发出去的名字保持一致:vendor 前缀(moonshotai/ 等)
        # 对用户是噪音,slug 已经验证能通,就拿它当显示名
        m["display_name"] = row["slug"]
        m["priority"] = row["priority"]
        models.append(m)
    catalog.write_text(json.dumps({"models": models}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"ok": True, "changed": True, "before": len(old_slugs), "after": len(rows),
                      "failed": [n for n in chat if results.get(n, {}).get("kind") in ("upstream", "timeout")] if not args.no_verify else []},
                     ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except SystemExit as e:
        print(json.dumps({"ok": False, "reason": str(e)}, ensure_ascii=False))
        sys.exit(1)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
