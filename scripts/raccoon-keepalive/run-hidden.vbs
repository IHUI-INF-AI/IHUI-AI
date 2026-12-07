Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
base = fso.GetParentFolderName(WScript.ScriptFullName)
script = fso.BuildPath(base, "run.ps1")
pwsh = shell.ExpandEnvironmentStrings("%ProgramFiles%\PowerShell\7\pwsh.exe")
If Not fso.FileExists(pwsh) Then pwsh = "pwsh.exe"
cmd = """" & pwsh & """ -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File """ & script & """"
shell.Run cmd, 0, False
