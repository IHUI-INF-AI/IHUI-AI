' Hidden launcher for IHUI-Qoder-Balance-Guard (SW_HIDE, zero visible console window).
' ASCII-only by design: wscript decodes .vbs via the ANSI codepage.
Option Explicit
Dim shell
Set shell = CreateObject("WScript.Shell")
shell.Run "cmd /c ""C:\IHUI-AI\scripts\qoder-balance-guard.cmd""", 0, False
