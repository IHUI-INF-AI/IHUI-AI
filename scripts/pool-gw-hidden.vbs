' Hidden launcher for the qoder pool mini-gateway (8813, OpenAI-compatible relay).
' SW_HIDE: zero visible console window. Started by deploy\local-prod\ensure-prod-stack.ps1
' when 8813 is not listening. ASCII-only by design: wscript decodes .vbs via the ANSI codepage.
' 2026-12-04: runs pool-gw.cmd so node stdout/stderr land in .ihui-agent\state\pool-gw.log
' (previous direct node launch had no log and crash causes were invisible).
' 2026-12-04 fix: use absolute cmd.exe path. wscript-launched shells do not always inherit
' PATH entries for cmd.exe; a bare "cmd" silently failed and the gateway never started.
Option Explicit
Dim shell
Set shell = CreateObject("WScript.Shell")
shell.Run "C:\Windows\System32\cmd.exe /d /c ""C:\IHUI-AI\scripts\pool-gw.cmd""", 0, False
