' Hidden launcher for IHUI-Pool-Sync (SW_HIDE, zero visible console window).
' Canonical task shape per scripts/register-pool-sync-task.mjs: wscript.exe + this VBS.
' Paths corrected 2026-11-27: the previous copy still pointed at C:\IHUI-AI and
' C:\Program Files\nodejs after the repo moved to D:, so it could never have worked.
' bWaitOnReturn = True keeps MultipleInstances=IgnoreNew able to serialize ticks.
' ASCII-only by design: wscript decodes .vbs via the ANSI codepage.
Option Explicit
Dim shell, rc
Set shell = CreateObject("WScript.Shell")
rc = shell.Run("""C:\Users\Administrator\.workbuddy\binaries\node\versions\22.22.2-6\node.exe"" ""D:\IHUI-AI\scripts\relay-account-pool-sync.mjs"" --if-dirty --apply --quiet --log ""D:\IHUI-AI\.tmp\pool-sync.log""", 0, True)
WScript.Quit rc
