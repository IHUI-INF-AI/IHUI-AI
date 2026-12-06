# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""逐文件盘点测试可跑性,产出「本机到底哪些测试能跑」的事实清单。

为什么逐文件而不是一次 `pytest tests`:
全量单进程跑需要 3 小时以上,而且任何一枚卡死的用例都会把整轮拖住,拿不到
"哪个文件有问题"的定位。逐文件各起一个子进程 + 硬超时,能保证:
  - 每个文件都有明确结论(通过/失败/超时/崩溃),不存在"整轮挂住没结果";
  - 卡死的文件被 taskkill 掉并点名,不影响后续文件;
  - 耗时逐文件记录,能按耗时排序找慢文件。

为什么要 `--batch N`(分组冒烟 + 疑似拆单):
pytest 每起一个进程要 import 全套 settings/conftest,单文件空跑约 7 秒、CPU 满载
时能涨到 40 秒,1564 个文件逐文件跑要 3 小时。分组冒烟把启动开销摊到 N 个文件,
**整组 rc=0 就等于组内全部通过**(结论同等可信),只有出问题的组才拆成单文件
逐枚复核。本机实测:纯逐文件 2.6-8.4 个/分钟,分组冒烟后总时长降到 ~1/4。

用法:
    python tests-inventory.py --start 0 --count 40          # 逐文件小批
    python tests-inventory.py --all --jobs 6 --batch 12     # 全量分组冒烟
    python tests-inventory.py --all --jobs 6 --resume       # 断点续跑
结果追加写 <repo>/.ihui-agent/tmp/pytest-inventory.jsonl,汇总打屏。
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import time
from pathlib import Path

TESTS = Path(__file__).resolve().parents[1] / "tests"
PY = Path(__file__).resolve().parents[1] / ".venv" / "Scripts" / "python.exe"


def _find_repo_root(start: Path) -> Path:
    """从脚本自身位置向上找 .git —— 脚本挪动位置(scripts/ 或 .ihui-agent/tmp/)都能用。

    项目铁律:不许写死盘符,根由当次实测取。
    """
    for cand in (start, *start.parents):
        if (cand / ".git").exists():
            return cand
    raise SystemExit("找不到仓库根(向上未见 .git)")


OUT = _find_repo_root(Path(__file__).resolve().parent) / ".ihui-agent" / "tmp" / "pytest-inventory.jsonl"

LAST = re.compile(r"^(?:=+\s*)?(\d+) (passed|failed|error|skipped|xfailed|xpassed)", re.MULTILINE)


def kill_tree(pid: int) -> None:
    subprocess.run(
        ["taskkill", "/F", "/T", "/PID", str(pid)],
        capture_output=True, check=False,
    )


def _run_pytest(paths: list[Path], timeout_s: int, case_timeout: int = 60) -> tuple[int, str, float, bool]:
    """跑一条 pytest 命令(一个或多个文件),返回 (rc, 输出, 耗时, 是否超时被杀)。

    case_timeout 是 pytest-timeout 的**单用例**线,pytest 自己会给出 "Timeout" 失败;
    timeout_s 是外层硬线,超了直接 taskkill 整棵进程树。
    """
    started = time.time()
    proc = subprocess.Popen(
        [
            str(PY), "-m", "pytest", *[str(p) for p in paths], "-q", "-n", "0",
            "-p", "no:cacheprovider", "--timeout", str(case_timeout),
        ],
        cwd=str(TESTS.parent),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    timed_out = False
    try:
        out, _ = proc.communicate(timeout=timeout_s)
    except subprocess.TimeoutExpired:
        timed_out = True
        kill_tree(proc.pid)
        try:
            out, _ = proc.communicate(timeout=20)
        except subprocess.TimeoutExpired:
            out = ""
    return proc.returncode, out or "", round(time.time() - started, 1), timed_out


def run_one(path: Path, timeout_s: int, case_timeout: int = 60) -> dict:
    rc, out, elapsed, timed_out = _run_pytest([path], timeout_s, case_timeout)

    counts: dict[str, int] = {}
    for value, kind in LAST.findall(out):
        counts[kind] = int(value)

    failed = sorted({
        line.split("::", 1)[-1].strip()
        for line in out.splitlines()
        if line.startswith("FAILED ")
    })
    tail = [ln for ln in out.strip().splitlines() if ln.strip()]
    last_line = tail[-1][:160] if tail else ""

    if timed_out:
        verdict = "timeout"
    elif rc == 0:
        verdict = "pass"
    elif counts.get("failed") or counts.get("error"):
        verdict = "fail"
    else:
        verdict = "crash"

    return {
        "file": path.name,
        "verdict": verdict,
        "rc": rc,
        "elapsed_s": elapsed,
        "counts": counts,
        "failed_tests": failed[:8],
        "last_line": last_line,
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--start", type=int, default=0)
    ap.add_argument("--count", type=int, default=40)
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--timeout", type=int, default=150, help="单文件(或单组)硬超时秒数")
    ap.add_argument("--jobs", type=int, default=1)
    ap.add_argument("--batch", type=int, default=1, help=">1 时先按 N 个一组冒烟,出问题的组再拆单")
    ap.add_argument(
        "--resume",
        action="store_true",
        help="跳过结果文件里已有结论的文件(断点续跑;中断后换并发数不重跑已完成的)",
    )
    ap.add_argument(
        "--only",
        default="",
        help="只跑结果文件里已判为这些结论的文件(逗号分隔,如 crash,timeout);用于长超时复跑",
    )
    ap.add_argument(
        "--case-timeout",
        type=int,
        default=60,
        help="pytest-timeout 的单用例线(秒);慢文件复跑时放大到 300+",
    )
    ap.add_argument(
        "--no-write",
        action="store_true",
        help="只打屏不写结果文件(复跑验证用,避免覆盖原结论)",
    )
    ap.add_argument("--dry-run", action="store_true", help="只打印本轮会跑哪些文件,不执行")
    args = ap.parse_args()

    files = sorted(TESTS.glob("test_*.py"))
    if not args.all:
        files = files[args.start : args.start + args.count]

    if args.resume and OUT.exists():
        seen: set[str] = set()
        for line in OUT.read_text(encoding="utf-8").splitlines():
            try:
                seen.add(json.loads(line)["file"])
            except (ValueError, KeyError):
                continue
        files = [f for f in files if f.name not in seen]
        print(f"[resume] 跳过已盘点 {len(seen)} 个,本轮剩 {len(files)} 个", flush=True)

    if args.only and OUT.exists():
        wanted = {v.strip() for v in args.only.split(",") if v.strip()}
        # 同名取**最后一条**:历史上有失败、后来修好的文件不该被反复复跑。
        # 匹配键必须用文件名:记录里存的是完整路径,`f.name` 只有基名,
        # 早先直接拿完整路径去比 `f.name` ⇒ 交集恒空、`--only` 静默命中 0 个。
        latest: dict[str, dict] = {}
        for line in OUT.read_text(encoding="utf-8").splitlines():
            try:
                row = json.loads(line)
            except ValueError:
                continue
            if row.get("file"):
                latest[Path(row["file"]).name] = row
        picked = {name for name, row in latest.items() if row.get("verdict") in wanted}
        # `--only` 必须基于**全量**文件重选:上面的 `files` 已被 `--start/--count`
        # 截成前 N 个,拿它再过滤等于"只在第一页里找",命中恒为 0。
        files = sorted(f for f in TESTS.glob("test_*.py") if f.name in picked)
        print(f"[only={args.only}] 命中 {len(files)} 个待复跑", flush=True)

    if args.dry_run:
        print("[dry-run] 命中文件:", flush=True)
        for f in files:
            print(f"  {f.name}", flush=True)
        return 0

    OUT.parent.mkdir(parents=True, exist_ok=True)
    tally: dict[str, int] = {}
    slow: list[tuple[float, str]] = []
    done = 0
    total = len(files)

    def handle(row: dict) -> None:
        nonlocal done
        done += 1
        tally[row["verdict"]] = tally.get(row["verdict"], 0) + 1
        slow.append((row["elapsed_s"], row["file"]))
        flag = {"pass": "OK ", "fail": "FAIL", "timeout": "TIME", "crash": "ERR "}[row["verdict"]]
        print(
            f"[{done}/{total}] {flag} {row['elapsed_s']:>7.1f}s {row['file']}"
            + (f"  {row['failed_tests'][:2]}" if row["failed_tests"] else "")
            + (f"  {row['last_line']}" if row["verdict"] == "timeout" else ""),
            flush=True,
        )

    with OUT.open("a", encoding="utf-8") as sink:
        import threading

        _emit_lock = threading.Lock()

        def emit(row: dict) -> None:
            with _emit_lock:  # 阶段一并发冒烟,写行与计数必须串起来,否则行会交错
                if not args.no_write:
                    sink.write(json.dumps(row, ensure_ascii=False) + "\n")
                    sink.flush()
                handle(row)

        # 阶段一:分组冒烟。整组 rc=0 即组内全部通过;出问题的组进 suspects 逐枚拆。
        suspects: list[Path] = []
        if args.batch > 1 and files:
            from concurrent.futures import ThreadPoolExecutor, as_completed

            groups = [files[i : i + args.batch] for i in range(0, len(files), args.batch)]
            print(f"[batch] {len(groups)} 组 × ≤{args.batch} 个,{args.jobs} 并发冒烟", flush=True)
            with ThreadPoolExecutor(max_workers=args.jobs) as pool:
                futures = {
                    pool.submit(_run_pytest, grp, args.timeout, args.case_timeout): (gi, grp)
                    for gi, grp in enumerate(groups, 1)
                }
                for fut in as_completed(futures):
                    gi, grp = futures[fut]
                    rc, out, elapsed, timed_out = fut.result()
                    if rc == 0 and not timed_out:
                        per = round(elapsed / len(grp), 1)
                        for p in grp:
                            emit({
                                "file": p.name, "verdict": "pass", "rc": 0, "elapsed_s": per,
                                "counts": {}, "failed_tests": [],
                                "last_line": f"batch{len(grp)} 整组通过",
                            })
                    else:
                        suspects.extend(grp)
                        flag = "超时" if timed_out else f"rc={rc}"
                        print(
                            f"[batch {gi}/{len(groups)}] 需拆单 ({flag}, {elapsed}s): "
                            + ", ".join(p.stem for p in grp),
                            flush=True,
                        )
            files = suspects
            if files:
                print(f"[batch] 待逐文件复核 {len(files)} 个", flush=True)

        # 阶段二:逐文件精确结论(只跑冒烟出问题的 + 未启用 batch 时的全部)
        if args.jobs <= 1:
            for path in files:
                emit(run_one(path, args.timeout, args.case_timeout))
        elif files:
            from concurrent.futures import ThreadPoolExecutor, as_completed

            with ThreadPoolExecutor(max_workers=args.jobs) as pool:
                futures = {
                    pool.submit(run_one, path, args.timeout, args.case_timeout): path
                    for path in files
                }
                for fut in as_completed(futures):
                    emit(fut.result())

    print("\n== 汇总 ==")
    for key in ("pass", "fail", "timeout", "crash"):
        print(f"  {key}: {tally.get(key, 0)}")
    print("\n最慢 5 个:")
    for secs, name in sorted(slow, reverse=True)[:5]:
        print(f"  {secs:>7.1f}s {name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
