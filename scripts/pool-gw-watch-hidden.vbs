' Hidden resident watchdog for IHUI pool mini-gateway (8813, SW_HIDE, zero console window).
' 2026-12-05: registering a scheduled task is refused on this host (E_ACCESSDENIED in the
' non-elevated session), so HKCU\...\Run is the zero-elevation path -- same as IHUI-AIServiceResidency.
' Every 5 minutes: probe 127.0.0.1:8813; only when unreachable run ensure-pool-gw.ps1 hidden.
' Single instance: a second wscript launched on the same script quits immediately.
' Path resolved from THIS file's folder -- never hardcode the repo root (AGENTS 18).
' ASCII-only by design: wscript decodes .vbs via the ANSI codepage.
Option Explicit

Dim sh, fso, base, repo, ensurePs1, pwsh, cmd, intervalMs, marker

Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

marker = "pool-gw-watch-hidden.vbs"
If AlreadyRunning() Then WScript.Quit 0

base = fso.GetParentFolderName(WScript.ScriptFullName)
repo = fso.GetParentFolderName(base)
ensurePs1 = fso.BuildPath(repo, "deploy\local-prod\ensure-pool-gw.ps1")

pwsh = "C:\Program Files\PowerShell\7\pwsh.exe"
If Not fso.FileExists(pwsh) Then pwsh = "powershell.exe"
If Not fso.FileExists(ensurePs1) Then WScript.Quit 0

cmd = """" & pwsh & """ -NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File """ & ensurePs1 & """"
intervalMs = 5 * 60 * 1000

Do
  If Not PortUp() Then Call sh.Run(cmd, 0, True)
  WScript.Sleep intervalMs
Loop

Function PortUp()
  Dim http
  PortUp = False
  On Error Resume Next
  Set http = CreateObject("MSXML2.XMLHTTP")
  http.Open "GET", "http://127.0.0.1:8813/", False
  http.Send
  If Err.Number = 0 Then PortUp = True
  Err.Clear
  On Error GoTo 0
End Function

Function AlreadyRunning()
  Dim wmi, col, p, n
  AlreadyRunning = False
  n = 0
  On Error Resume Next
  Set wmi = GetObject("winmgmts:\\.\root\cimv2")
  Set col = wmi.ExecQuery("SELECT CommandLine FROM Win32_Process WHERE Name='wscript.exe'")
  For Each p In col
    If InStr(1, p.CommandLine & "", marker, vbTextCompare) > 0 Then n = n + 1
  Next
  Err.Clear
  On Error GoTo 0
  If n > 1 Then AlreadyRunning = True
End Function
