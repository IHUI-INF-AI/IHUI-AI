# -*- coding: utf-8 -*-
import os
import subprocess

PY = r"D:\DevEnv\ihui-prod\apps\ai-service\.venv\Scripts\python.exe"
SCRIPT = r"D:\DevEnv\ihui-prod\douyin_login_wait.py"
LOG = r"D:\DevEnv\ihui-prod\douyin_login_wait.log"
env = dict(os.environ)
env["PUBLISH_CREDENTIALS_KEY"] = "afSfl398QYoXNUvn6bIh97n0411V4kfsT1pLLoz6gXI="
env["PYTHONIOENCODING"] = "utf-8"
f = open(LOG, "a", encoding="utf-8")
p = subprocess.Popen(
    [PY, SCRIPT],
    cwd=r"D:\DevEnv\ihui-prod\apps\ai-service",
    env=env,
    stdout=f,
    stderr=subprocess.STDOUT,
    stdin=subprocess.DEVNULL,
    creationflags=0x00000008 | 0x00000200,
    close_fds=True,
)
print("PID", p.pid)
