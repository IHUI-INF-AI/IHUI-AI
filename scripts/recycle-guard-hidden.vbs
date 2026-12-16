' ============================================================================
' recycle-guard-hidden.vbs
' Launch _rb_guard_loop.ps1 with SW_HIDE so no console window is shown.
'
' WHY A WRAPPER IS REQUIRED
'   The scheduled task runs under InteractiveToken. Executing powershell.exe
'   directly from the task action failed on this host with 0x800704A0
'   (ERROR_NO_SUCH_LOGON_SESSION) and the instance exited immediately.
'   The repo-standard workaround (same as git-guardian-hidden.vbs) is to let
'   wscript.exe (GUI subsystem) start the console program with SW_HIDE.
'
' WHY THIS FILE MUST STAY ASCII-ONLY
'   cscript/wscript decode .vbs using the ANSI codepage, NOT UTF-8. Non-ASCII
'   comments would be mis-split into bogus quotes and the script would die at
'   COMPILE time with "Syntax error", silently under wscript.
'
' bWaitOnReturn MUST be True: the guard loop runs forever; waiting keeps the
'   task instance in Running state so MultipleInstances=IgnoreNew serializes
'   ticks instead of piling up wrappers.
' ============================================================================

Option Explicit

Dim fso, shell, homeDir, target, psBin, cmd

Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

homeDir = shell.ExpandEnvironmentStrings("%USERPROFILE%")
target = fso.BuildPath(homeDir, "_rb_guard_loop.ps1")

' Prefer the repo-owned guard script (single source); keep the legacy
' %USERPROFILE%\_rb_guard_loop.ps1 as fallback for older deployments.
Dim scriptDir, repoGuard
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
repoGuard = fso.BuildPath(scriptDir, "ops\recycle-guard.ps1")
If fso.FileExists(repoGuard) Then
    target = repoGuard
End If

If Not fso.FileExists(target) Then
    WScript.Quit 1
End If

psBin = shell.ExpandEnvironmentStrings("%ProgramFiles%") & "\PowerShell\7\pwsh.exe"
If Not fso.FileExists(psBin) Then psBin = shell.ExpandEnvironmentStrings("%SystemRoot%") & "\System32\WindowsPowerShell\v1.0\powershell.exe"

cmd = """" & psBin & """ -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File """ & target & """"

Call shell.Run(cmd, 0, True)

Set shell = Nothing
Set fso = Nothing
