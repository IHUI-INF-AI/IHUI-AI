' ============================================================================
' IHUI-AI Orphan Reaper - Hidden VBS Launcher
' ============================================================================
' Launches orphan-reaper.ps1 -Apply -Quiet with SW_HIDE (windowStyle=0) so no
' console window can ever appear when triggered by Task Scheduler.
' wscript.exe is a GUI-subsystem binary (no console at all), unlike
' powershell.exe -WindowStyle Hidden which still flashes a console window.
'
' Waits for completion (third arg True): the scheduled task then stays
' "Running" for the whole sweep, so MultipleInstances=IgnoreNew serializes
' ticks and two reapers can never overlap.
'
' Paths are auto-derived from this script's location - never hardcoded.
' ============================================================================

Set fso = CreateObject("Scripting.FileSystemObject")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
ps1Path = scriptDir & "\orphan-reaper.ps1"

If Not fso.FileExists(ps1Path) Then
    WScript.Quit 1
End If

pwshExe = "C:\Program Files\PowerShell\7\pwsh.exe"
If Not fso.FileExists(pwshExe) Then
    pwshExe = "pwsh.exe"
End If

Set WshShell = CreateObject("WScript.Shell")
' 0 = hidden window, True = wait for completion
rc = WshShell.Run("""" & pwshExe & """ -ExecutionPolicy Bypass -NoProfile -WindowStyle Hidden -File """ & ps1Path & """ -Apply -Quiet", 0, True)
WScript.Quit rc
