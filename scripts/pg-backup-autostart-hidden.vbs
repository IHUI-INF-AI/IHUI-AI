' ============================================================================
' pg-backup-autostart-hidden.vbs
' Launch the PostgreSQL backup scheduler with SW_HIDE so no console window
' ever appears on the desktop (including after reboot / auto-logon).
' ASCII-only on purpose: wscript decodes .vbs with the ANSI codepage.
' ============================================================================
Option Explicit

Dim fso, shell, scriptDir, repoRoot, target, psBin, cmd

Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
repoRoot = fso.GetParentFolderName(scriptDir)
target = fso.BuildPath(repoRoot, "deploy\win\ihui-pg-backup-scheduler.ps1")

If Not fso.FileExists(target) Then
    WScript.Quit 1
End If

psBin = shell.ExpandEnvironmentStrings("%ProgramFiles%") & "\PowerShell\7\pwsh.exe"
If Not fso.FileExists(psBin) Then
    psBin = shell.ExpandEnvironmentStrings("%SystemRoot%") & "\System32\WindowsPowerShell\v1.0\powershell.exe"
End If

cmd = """" & psBin & """ -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File """ & target & """"

Call shell.Run(cmd, 0, True)

Set shell = Nothing
Set fso = Nothing