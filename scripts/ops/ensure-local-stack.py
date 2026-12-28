# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""确保本机验收栈(ai-service + 网关 8821)活着;死了就地拉起,不弹窗。

2026-12-08 改端口:原来独立起一份 ai-service 在 8807,而 8821 网关实际用的是
watch 起的 8803 —— 两个进程跑同一个 app.main:app,双份内存,还可能双份定时签到
(签到次数翻倍对上游是风控信号),而 8807 那份只有一个 /health 在被探,不承载任何
请求。现在统一到 AI_PORT=8803:既是真实链路也是验收保险丝,只留一份进程。
注意 ensure 只做"端口活着就复用",不会去抢 watch 正在拉起的那一份。

2026-12-07 实测:ai-service 会被并发会话/build 杀掉,日志无 traceback(外部终止)。
Codex 目录验收里那批走 ai-service 路由的模型(gemini/grok/nvidia/mistral/kimi 等)
因此 1-3s 内直接失败,被误判成"模型不可用"。判"能不能用"前必须先自愈栈。

用法:
  python scripts/ops/ensure-local-stack.py            # 检查并按需拉起
  python scripts/ops/ensure-local-stack.py --check    # 只检查,不拉起
退出码 0 = 都在;2 = 起不来(打印未判定原因)
"""
import argparse
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(r"C:\IHUI-AI")
LOG = ROOT / ".tmp" / "gw-guard"
AI_PY = ROOT / "apps" / "ai-service" / ".venv" / "Scripts" / "python.exe"
FLAGS = 0x08000000 | 0x00000008  # CREATE_NO_WINDOW | DETACHED_PROCESS
AI_PORT = 8803                 # 与 apps/api/.env 的 AI_SERVICE_URL、watch 拉起的一致
CATALOG = Path.home() / ".codex" / "model-catalog.local.json"


_NO_PROXY_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def alive(url: str, timeout: float = 3.0) -> bool:
    try:
        with _NO_PROXY_OPENER.open(url, timeout=timeout) as r:
            return 200 <= r.status < 300
    except Exception:
        return False


def spawn(argv, cwd: Path, log_name: str, env_extra: dict | None = None):
    LOG.mkdir(parents=True, exist_ok=True)
    fo = open(LOG / f"{log_name}.log", "a", encoding="utf-8", errors="ignore")
    fe = open(LOG / f"{log_name}.err", "a", encoding="utf-8", errors="ignore")
    env = dict(os.environ)
    env.setdefault("PYTHONIOENCODING", "utf-8")
    env.setdefault("PYTHONUTF8", "1")
    if env_extra:
        env.update(env_extra)
    p = subprocess.Popen(argv, cwd=str(cwd), stdout=fo, stderr=fe, stdin=subprocess.DEVNULL,
                         creationflags=FLAGS, env=env, close_fds=True)
    return p


def ensure_ai() -> bool:
    if alive(f"http://127.0.0.1:{AI_PORT}/health"):
        return True
    spawn([str(AI_PY), "-X", "utf8", "-m", "uvicorn", "app.main:app", "--app-dir",
           str(ROOT / "apps" / "ai-service"), "--host", "127.0.0.1", "--port", str(AI_PORT)],
          ROOT / "apps" / "ai-service", "ai-auto")
    for _ in range(90):
        if alive(f"http://127.0.0.1:{AI_PORT}/health"):
            return True
        time.sleep(1)
    return False


def gateway_token() -> str:
    """从 Codex 配置里取网关令牌(验收面与用户点开的面同一套),不写死不进仓。"""
    cfg = Path.home() / ".codex" / "config.toml"
    try:
        for line in cfg.read_text(encoding="utf-8", errors="ignore").splitlines():
            m = re.search(r"Bearer\s+([A-Za-z0-9._\-]+)", line)
            if m:
                return m.group(1)
    except OSError:
        pass
    return ""


def gateway_probe_model() -> str:
    """网关真调探针用哪个模型。

    原来硬编码 step-5 —— 目录一变(剔除/改名)这条深探针就跟着失效,而它恰恰是
    "僵死网关"的唯一识别手段。现在从当前目录里挑:优先 step-5(实测 2.5s 最快),
    没有就退回目录第一条;目录也读不到才用 step-5 兜底。
    """
    try:
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        slugs = [m.get("slug") for m in (data.get("models") or []) if m.get("slug")]
        if "step-5" in slugs:
            return "step-5"
        if slugs:
            return slugs[0]
    except Exception:
        pass
    return "step-5"


def gateway_ok(timeout: float = 20.0) -> bool:
    """不只是 /health:真打一发非流式,验证 DB/路由/上游整条链没被卡住。

    2026-12-07 实测:/health 200 但 /v1/responses 能挂 60s+(DB 连接池/号池状态被拖死),
    只看健康口会把"僵死网关"当活的,验收于是全线 timeout。
    """
    token = gateway_token()
    if not token:
        return alive("http://127.0.0.1:8821/health")
    body = json.dumps({"model": gateway_probe_model(), "input": "say OK", "stream": False}).encode()
    req = urllib.request.Request("http://127.0.0.1:8821/v1/responses", data=body,
                                 headers={"Authorization": f"Bearer {token}",
                                          "Content-Type": "application/json"})
    # 本机回环绝不能走系统代理(HTTP_PROXY 指向 Clash 时 urllib 会把 127.0.0.1 也塞进代理)
    opener = _NO_PROXY_OPENER
    try:
        with opener.open(req, timeout=timeout) as r:
            return 200 <= r.status < 300
    except Exception as e:
        print(f"[ensure] gateway probe failed: {type(e).__name__}: {e}")
        return False


def kill_port(port: int) -> None:
    """按端口找占用进程并杀掉(仅本机自愈用,只动监听该端口的那个 pid)。"""
    try:
        raw = subprocess.run(["netstat", "-ano", "-p", "tcp"], capture_output=True, timeout=20).stdout
        out = raw.decode("utf-8", "ignore") if isinstance(raw, bytes) else raw
        if "LISTENING" not in out:  # 本机码页是 GBK,按 utf-8 解不出来就再按 gbk 解
            out = raw.decode("gbk", "ignore") if isinstance(raw, bytes) else out
        for line in out.splitlines():
            parts = line.split()
            if len(parts) >= 5 and parts[1].endswith(f":{port}") and parts[3].upper() == "LISTENING":
                subprocess.run(["taskkill", "/PID", parts[4], "/F"], capture_output=True, timeout=15)
    except Exception:
        pass


def ensure_api(deep: bool = True) -> bool:
    if alive("http://127.0.0.1:8821/health") and not deep:
        return True
    if alive("http://127.0.0.1:8821/health") and deep and gateway_ok():
        return True
    if alive("http://127.0.0.1:8821/health"):
        # 健康口活着但真调挂住 ⇒ 僵死网关,重启一次(实测可恢复 2 秒响应)
        LOG.mkdir(parents=True, exist_ok=True)
        with open(LOG / "api-8821-auto.err", "a", encoding="utf-8") as fh:
            fh.write(f"{time.strftime('%Y-%m-%d %H:%M:%S')} [ensure] deep probe failed, restarting 8821\n")
        kill_port(8821)
        time.sleep(2)
    spawn(["node", "--import", "tsx", "--env-file=.env", "src/index.ts"], ROOT / "apps" / "api",
          "api-8821-auto", {"PORT": "8821", "AI_SERVICE_URL": f"http://127.0.0.1:{AI_PORT}"})
    for _ in range(90):
        if alive("http://127.0.0.1:8821/health"):
            break
        time.sleep(1)
    if not deep:
        return alive("http://127.0.0.1:8821/health")
    # 健康口先起、路由后熟:实测健康 200 时首调仍可能 fetch failed,给 3 次机会
    for _ in range(3):
        if gateway_ok():
            return True
        time.sleep(5)
    return False


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--shallow", action="store_true", help="只看健康口,不做真调探针")
    a = ap.parse_args()
    deep = not a.shallow
    state = {f"ai{AI_PORT}": alive(f"http://127.0.0.1:{AI_PORT}/health"),
             "api8821": gateway_ok() if deep else alive("http://127.0.0.1:8821/health")}
    if not a.check:
        if not state[f"ai{AI_PORT}"]:
            state[f"ai{AI_PORT}"] = ensure_ai()
        if not state["api8821"]:
            state["api8821"] = ensure_api(deep=deep)
            if deep and state["api8821"]:
                state["api8821"] = gateway_ok()
    print(json.dumps(state, ensure_ascii=False))
    return 0 if all(state.values()) else 2


if __name__ == "__main__":
    sys.exit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
