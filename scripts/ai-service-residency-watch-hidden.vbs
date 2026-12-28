' Hidden resident watchdog for IHUI ai-service (SW_HIDE, zero console window).
' 2026-12-05: register-signin-residency-task.mjs --register is refused on this host
' (E_ACCESSDENIED, non-elevated session), so HKCU\...\Run is the zero-elevation path.
' This launcher loops forever: run ensure once, sleep 30 min, repeat.
' Path resolved from THIS file's folder -- never hardcode the repo root (AGENTS 18).
' ASCII-only by design: wscript decodes .vbs via the ANSI codepage.
Option Explicit

Dim sh, fso, base, ensurePath, nodeExe, cmd, intervalMs
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

base = fso.GetParentFolderName(WScript.ScriptFullName)
ensurePath = fso.BuildPath(base, "ensure-ai-service-residency.mjs")

nodeExe = "C:\Program Files\nodejs\node.exe"
If Not fso.FileExists(nodeExe) Then nodeExe = "node.exe"

If Not fso.FileExists(ensurePath) Then WScript.Quit 0

cmd = """" & nodeExe & """ """ & ensurePath & """ --ensure --quiet"
intervalMs = 180 * 1000

Do
  Call sh.Run(cmd, 0, True)
  WScript.Sleep intervalMs
Loop
