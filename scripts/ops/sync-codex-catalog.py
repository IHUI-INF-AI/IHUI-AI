# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""从数据库拉实测 PASS 的模型,重建 Codex 模型目录(幂等:内容不变不写盘)。

口径:
- 只收 last_test_status='PASS' 的去重裸名(实测调通才进目录)
- Codex 只吃对话/编码类,图像生成/ASR/OCR/TTS/向量模型排除
- Doubao-Seed-Code 固定 priority=1(config.toml 的 model 指向它)

用法:
    python scripts/ops/sync-codex-catalog.py [--catalog <path>]
默认目录 = %USERPROFILE%\\.codex\\model-catalog.local.json
"""

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PSQL = Path(r"C:\Program Files\PostgreSQL\18\bin\psql.exe")
EXCLUDE = re.compile(r"image|ocr|asr|whisper|diarize|audio|voice|tts|embed", re.I)
DEFAULT_CATALOG = Path(os.environ.get("CODEX_HOME", Path.home() / ".codex")) / "model-catalog.local.json"


def db_conn() -> tuple[str, str, str]:
    for env in (ROOT / "apps/api/.env", ROOT / "apps/ai-service/.env"):
        if not env.exists():
            continue
        for line in env.read_text(encoding="utf-8", errors="ignore").splitlines():
            if line.startswith("DATABASE_URL="):
                url = line[len("DATABASE_URL="):].strip()
                m = re.match(r"postgresql://([^:]+):([^@]+)@([^/:]+)", url)
                if m:
                    return m.group(1), m.group(2), m.group(3)
    raise SystemExit("DATABASE_URL not found")


def fetch_pass(user: str, password: str, host: str) -> list[str]:
    env = dict(os.environ, PGPASSWORD=password)
    sql = "select distinct model_id from ai_model_config_models where last_test_status='PASS' and is_relay_public is not false order by 1;"
    out = subprocess.run(
        [str(PSQL), "-h", host, "-p", "5432", "-U", user, "-d", "ihui", "-t", "-A", "-c", sql],
        capture_output=True, text=True, encoding="utf-8", errors="ignore", env=env, timeout=60,
    )
    if out.returncode != 0:
        raise SystemExit(f"psql failed: {out.stderr[:300]}")
    return [line.strip() for line in out.stdout.splitlines() if line.strip()]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--catalog", type=Path, default=DEFAULT_CATALOG)
    args = ap.parse_args()
    catalog: Path = args.catalog

    user, password, host = db_conn()
    names = fetch_pass(user, password, host)
    chat = [n for n in names if not EXCLUDE.search(n)]
    if "Doubao-Seed-Code" in chat:
        chat.remove("Doubao-Seed-Code")
        chat.insert(0, "Doubao-Seed-Code")
    if not chat:
        print(json.dumps({"ok": False, "reason": "no pass models"}, ensure_ascii=False))
        return

    old = json.loads(catalog.read_text(encoding="utf-8")) if catalog.exists() else {"models": []}
    old_slugs = [m.get("slug") for m in old.get("models", [])]
    if old_slugs == chat:
        print(json.dumps({"ok": True, "changed": False, "count": len(chat)}, ensure_ascii=False))
        return

    tpl = old["models"][0] if old.get("models") else {}
    models = []
    for i, n in enumerate(chat):
        m = dict(tpl)
        m["slug"] = n
        m["display_name"] = n
        m["priority"] = i + 1
        models.append(m)
    catalog.write_text(json.dumps({"models": models}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"ok": True, "changed": True, "before": len(old_slugs), "after": len(chat)}, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except SystemExit as e:
        print(json.dumps({"ok": False, "reason": str(e)}, ensure_ascii=False))
        sys.exit(1)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
