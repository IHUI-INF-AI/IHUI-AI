' Hidden launcher for the qoder pool mini-gateway (8813, OpenAI-compatible relay).
' SW_HIDE: zero visible console window. Started by deploy\local-prod\ensure-prod-stack.ps1
' when 8813 is not listening. ASCII-only by design: wscript decodes .vbs via the ANSI codepage.
' 2026-12-04: runs pool-gw.cmd so node stdout/stderr land in .ihui-agent\state\pool-gw.log
' (previous direct node launch had no log and crash causes were invisible).
' 2026-12-04 fix: use absolute cmd.exe path. wscript-launched shells do not always inherit
' PATH entries for cmd.exe; a bare "cmd" silently failed and the gateway never started.
' 2026-12-05 fix: repo root was hard-coded to C:\IHUI-AI, but that directory is only an
' anchor (deploy/douyin-cli-integration); scripts\pool-gw.cmd does not exist there, so every
' run opened a cmd, failed with "path not found" and exited instantly (a visible black flash).
' Resolve the root from this script's own location instead.
Option Explicit
Dim fso, root, shell
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
shell.Run "C:\Windows\System32\cmd.exe /d /c """ & root & "\scripts\pool-gw.cmd""", 0, False
