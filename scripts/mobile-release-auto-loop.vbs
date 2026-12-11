' Hidden loop launcher for IHUI-Mobile-Release-Auto (SW_HIDE, zero visible console window).
' Generated 2026-12-09 by the mobile auto-release closure -- do not edit by hand.
' ASCII-only by design: wscript decodes .vbs via the ANSI codepage.
' Behavior: every INTERVAL seconds run scripts/mobile-release-on-clean-main.ps1 ONCE
' (the script owns a single-instance lock, so overlapping rounds are impossible).
Option Explicit
Dim shell, pwshPath, scriptPath, intervalSec
Set shell = CreateObject("WScript.Shell")
pwshPath = "C:\Program Files\PowerShell\7\pwsh.exe"
scriptPath = "C:\IHUI-AI\scripts\mobile-release-on-clean-main.ps1"
intervalSec = 3600
Do
  shell.Run """" & pwshPath & """ -NoProfile -ExecutionPolicy Bypass -File """ & scriptPath & """", 0, True
  WScript.Sleep intervalSec * 1000
Loop
