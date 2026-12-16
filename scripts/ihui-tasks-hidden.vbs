' IHUI scheduled-task launcher (SW_HIDE, zero desktop window).
' ASCII-only by design: wscript decodes .vbs via the ANSI codepage.
' Usage: wscript.exe //B ihui-tasks-hidden.vbs <job>
'   job = service  -> start-ihui-services.ps1 (idempotent supervisor, every 5 min)
'   job = backup   -> deploy\win\ihui-pg-backup.ps1 (daily pg_dump)
'   job = secrets  -> backup-ihui-secrets.ps1 (daily .env rotation + key fingerprint)
' PowerShell 7 (pwsh.exe) preferred; Windows PowerShell powershell.exe fallback.
Option Explicit
Dim shell, fso, root, job, cmd, psExe
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
' Repo root = parent of this script's folder (works via C:\IHUI-AI anchor too)
root = Left(WScript.ScriptFullName, InStrRev(WScript.ScriptFullName, "\") - 1)
root = Left(root, InStrRev(root, "\") - 1)
If WScript.Arguments.Count < 1 Then
  WScript.Quit 2
End If
job = LCase(WScript.Arguments(0))
psExe = shell.ExpandEnvironmentStrings("%ProgramFiles%") & "\PowerShell\7\pwsh.exe"
If Not fso.FileExists(psExe) Then psExe = "powershell.exe"
Select Case job
  Case "service"
    cmd = """" & psExe & """ -NoProfile -ExecutionPolicy Bypass -File """ & root & "\scripts\start-ihui-services.ps1"""
  Case "backup"
    cmd = """" & psExe & """ -NoProfile -ExecutionPolicy Bypass -File """ & root & "\deploy\win\ihui-pg-backup.ps1"""
  Case "secrets"
    cmd = """" & psExe & """ -NoProfile -ExecutionPolicy Bypass -File """ & root & "\scripts\backup-ihui-secrets.ps1"""
  Case Else
    WScript.Quit 3
End Select
Dim rc
rc = shell.Run(cmd, 0, True)
WScript.Quit rc