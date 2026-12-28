' IHUI zero-spend guard hidden launcher (2026-12-07)
Option Explicit
Dim sh, cmd
Set sh = CreateObject("WScript.Shell")
cmd = "cmd.exe /c """"D:\DevEnv\runtimes\node\node.exe"" ""D:\IHUI-AI\ops\edge\zero-spend-guard.mjs"" --check >> ""D:\IHUI-AI\logs\zero-spend-guard.log"" 2>&1"""
sh.Run cmd, 0, False
