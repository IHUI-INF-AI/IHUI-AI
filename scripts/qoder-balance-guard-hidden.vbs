' Hidden launcher for IHUI-Qoder-Balance-Guard (SW_HIDE, zero visible console window).
' ASCII-only by design: wscript decodes .vbs via the ANSI codepage.
' 2026-12-05 fix: repo root was hard-coded to C:\IHUI-AI, but that directory is only an
' anchor (deploy/douyin-cli-integration); scripts\qoder-balance-guard.cmd does not exist
' there, so every run opened a cmd, failed with "path not found" and exited instantly
' (a visible black flash). Resolve the root from this script's own location instead,
' and use the absolute cmd.exe path for the same reason as pool-gw-hidden.vbs.
Option Explicit
Dim fso, root, shell
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
shell.Run "C:\Windows\System32\cmd.exe /d /c """ & root & "\scripts\qoder-balance-guard.cmd""", 0, False
