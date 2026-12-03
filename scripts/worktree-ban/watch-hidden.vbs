' Hidden launcher for IHUI worktree-ban watcher (SW_HIDE, zero console window).
' 2026-12-03 ?? scripts/worktree-ban/:??? .ihui-agent/ ? .gitignore ??,???????????
' ASCII-only by design: wscript decodes .vbs via the ANSI codepage.
Option Explicit
Dim sh, fso, scriptPath, nodeExe, cmd
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
scriptPath = "C:\IHUI-AI\scripts\worktree-ban\enforce.mjs"
nodeExe = "C:\Program Files\nodejs\node.exe"
If Not fso.FileExists(nodeExe) Then nodeExe = "node.exe"
If Not fso.FileExists(scriptPath) Then WScript.Quit 0
cmd = """" & nodeExe & """ """ & scriptPath & """ --watch"
Call sh.Run(cmd, 0, False)
