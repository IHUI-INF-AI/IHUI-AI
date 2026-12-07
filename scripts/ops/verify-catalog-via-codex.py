# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""用 Codex 本体逐条验收目录(CATALOG 里每个 slug 真跑一次 codex exec)。

为什么不用探针:探针只能证明"网关这一面通",用户点开的是 Codex。
差异实测存在(chat+stream 都过、codex exec 仍 502),所以最终验收只能用它本体。
结果落 .tmp/catalog-codex-verify.json,失败项由调用方回写 FAIL 并重建。
"""
import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import importlib.util as _ilu

_stack_spec = _ilu.spec_from_file_location("ensure_local_stack", Path(__file__).with_name("ensure-local-stack.py"))
_stack = _ilu.module_from_spec(_stack_spec)
_stack_spec.loader.exec_module(_stack)

CATALOG = Path.home() / ".codex" / "model-catalog.local.json"
VERIFY_CACHE = Path.home() / ".codex" / ".catalog-verify.json"
OUT = Path(r"C:\IHUI-AI\.tmp\catalog-codex-verify.json")
CX = Path(r"C:\Program Files\WindowsApps\OpenAI.Codex_26.1201.5006.0_x64__2p2nqsd0c76g0\app\resources\codex.exe")
WORK = Path(r"C:\Windows\Temp\cx-test")


def one(slug: str, timeout: int = 70) -> dict:
    """跑一次 codex exec,以"是否真的答完"为准,而不是"进程是否退出"。

    2026-12-07 实测:codex 打完 `codex\\nOK` 与 `tokens used` 后并不立刻退出 ——
    收尾阶段会去连 ab.chatgpt.com(遥测/网关校验),本机经 7897 代理时这一步能挂
    几十秒。旧实现等进程退出 ⇒ 已经答完的模型被记成 timeout,整轮验收又慢又误判。
    现在超时后回看**已经产生的输出**:stderr 出现 `tokens used`(codex 自己统计的
    用量行)即视为本轮已完成;连用量行都没有,才是真的没答。
    """
    args = [str(CX), "exec", "-m", slug, "-c", "mcp_servers={}", "-c", 'approval_policy="never"',
            "-c", 'windows.sandbox="unelevated"', "-s", "read-only", "--skip-git-repo-check",
            "-C", str(WORK), '"say OK"']
    t0 = time.time()
    safe = slug.replace("/", "_").replace(":", "_")
    out_path = OUT.parent / f"cx-{safe}.out"
    err_path = OUT.parent / f"cx-{safe}.err"
    # 输出必须落**文件**再轮询:codex 的 stdout/stderr 走管道时是块缓冲,进程不退出
    # 就一个字节都读不到;写文件则是 OS 级即时可见 —— 这是"答完但收尾挂住"能被
    # 及时认出的唯一可靠方式。
    with open(out_path, "w", encoding="utf-8", errors="ignore") as fo, \
            open(err_path, "w", encoding="utf-8", errors="ignore") as fe:
        p = subprocess.Popen(args, stdout=fo, stderr=fe, stdin=subprocess.DEVNULL,
                             text=True, encoding="utf-8", errors="ignore")
        deadline = t0 + timeout
        done = False
        while time.time() < deadline:
            try:
                if "tokens used" in err_path.read_text(encoding="utf-8", errors="ignore"):
                    done = True
                    break
            except OSError:
                pass
            if p.poll() is not None:
                break
            time.sleep(0.2)
        if p.poll() is None:
            p.kill()
        try:
            p.wait(timeout=5)
        except Exception:
            pass
    out = out_path.read_text(encoding="utf-8", errors="ignore").strip()
    err = err_path.read_text(encoding="utf-8", errors="ignore").strip()
    ok = done or (p.returncode == 0 and ("OK" in out or "tokens used" in err))
    if not ok:
        # 1-3 秒内直接失败、且 8807 不在 ⇒ 是本机栈被并发会话杀掉,不是模型不可用。
        if time.time() - t0 < 4 and not _stack.alive("http://127.0.0.1:8807/health"):
            if _stack.ensure_ai():
                return one(slug, timeout) | {"self_healed": True}
        # 网关侧连接被拒同样属于本机故障,补一次栈自愈后的重试。
        if time.time() - t0 < 4 and not _stack.alive("http://127.0.0.1:8821/health"):
            if _stack.ensure_api():
                return one(slug, timeout) | {"self_healed": True}
    return {"slug": slug, "ok": ok, "rc": p.returncode, "sec": round(time.time() - t0, 1),
            "out": out[-300:],
            "err": ("answered-but-exit-hang; " if (ok and p.returncode not in (0,)) else "") + err[-300:]}


def mark_cache_ok(slug: str) -> None:
    """把 Codex 本体验过的 slug 记进四闸缓存:这是最强证据,后续 sync 不能再拿
    旧的 401/超时缓存把已验收的模型挡在目录外(2026-12-07 grok-4.7 就吃过这一刀)。"""
    try:
        data = json.loads(VERIFY_CACHE.read_text(encoding="utf-8")) if VERIFY_CACHE.exists() else {}
    except Exception:
        data = {}
    if not isinstance(data, dict):
        data = {}
    hit = data.get(slug)
    if isinstance(hit, dict) and hit.get("ok"):
        return
    data[slug] = {"model": slug, "ok": True, "slug": slug, "last_status": 200, "kind": "ok",
                  "source": "codex-exec"}
    VERIFY_CACHE.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")


def mark_cache_bad(slug: str) -> None:
    """Codex 本体这次没通过 ⇒ 把缓存里的 ok 摘掉。

    2026-12-07:此前只写 ok、从不撤销,一条模型只要历史上被 fallback 顶包过一次
    就永远带着 ok;sync 随后会把它重新写进目录,严格模式验出的失败等于白验。
    撤销而不是写一条 ok=False,是为了让四闸下次重新实测而不是直接判死。
    """
    try:
        data = json.loads(VERIFY_CACHE.read_text(encoding="utf-8")) if VERIFY_CACHE.exists() else {}
    except Exception:
        data = {}
    if not isinstance(data, dict) or slug not in data:
        return
    hit = data.get(slug)
    if isinstance(hit, dict) and hit.get("source") == "codex-exec":
        data.pop(slug, None)
        VERIFY_CACHE.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--timeout", type=int, default=70)
    ap.add_argument("--only", default="", help="逗号分隔,只验这些 slug")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--json-out", default=str(OUT))
    ap.add_argument("--resume", action="store_true", help="跳过 json-out 里已 ok 的 slug")
    ap.add_argument("--slugs-file", default="", help="JSON 数组文件,直接指定候选 slug(不依赖目录现状)")
    # 批量分片并行验收时必须关掉:每个分片都去探活/自愈,会把网关探成 502 并互相抢重启
    # (2026-12-08 实测:4 路并行各自 ensure,8821 被反复判定失败重启)。
    ap.add_argument("--no-ensure", action="store_true", help="跳过 8807/8821 探活自愈,由调用方保证服务健康")
    args = ap.parse_args()
    WORK.mkdir(parents=True, exist_ok=True)
    if not args.no_ensure:
        _stack.ensure_ai()
        _stack.ensure_api()
    models = json.loads(CATALOG.read_text(encoding="utf-8"))["models"]
    if args.slugs_file:
        names = json.loads(Path(args.slugs_file).read_text(encoding="utf-8"))
        models = [{"slug": s} for s in names]
    prior = []
    outp = Path(args.json_out)
    if args.resume and outp.exists():
        try:
            prior = json.loads(outp.read_text(encoding="utf-8"))
        except Exception:
            prior = []
    ok_before = {r["slug"] for r in prior if r.get("ok")}
    if args.only:
        wanted = {s.strip() for s in args.only.split(",") if s.strip()}
        models = [m for m in models if m["slug"] in wanted]
    if args.limit:
        models = models[: args.limit]
    if ok_before:
        models = [m for m in models if m["slug"] not in ok_before]
    results = list(prior)
    for i, m in enumerate(models, 1):
        r = one(m["slug"], args.timeout)
        results.append(r)
        print(f"{i}/{len(models)} {'OK ' if r['ok'] else 'BAD'} {r['slug']} {r['sec']}s", flush=True)
        if r["ok"]:
            mark_cache_ok(r["slug"])
        else:
            mark_cache_bad(r["slug"])
        Path(args.json_out).write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")
    bad = [r["slug"] for r in results if not r["ok"]]
    print(json.dumps({"total": len(results), "ok": len(results) - len(bad), "bad": bad}, ensure_ascii=False))
    return 0

if __name__ == "__main__":
    sys.exit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
