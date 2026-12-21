' IHUI remote host hidden launcher (ASCII only; Windows Script Host).
' Runs remote-host-daemon.ps1 with a hidden window so logon autostart never flashes a console.
Option Explicit
Dim fso, shell, here, pwsh, script, cmd
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
here = fso.GetParentFolderName(WScript.ScriptFullName)
pwsh = shell.ExpandEnvironmentStrings("%ProgramFiles%\PowerShell\7\pwsh.exe")
If Not fso.FileExists(pwsh) Then
  pwsh = shell.ExpandEnvironmentStrings("%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe")
End If
script = fso.BuildPath(here, "remote-host-daemon.ps1")
cmd = """" & pwsh & """ -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & script & """"
shell.Run cmd, 0, True