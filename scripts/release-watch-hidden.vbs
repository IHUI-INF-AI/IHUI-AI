' ============================================================================
' IHUI-AI Release Watch - Hidden VBS Launcher (2026-12-15)
' ============================================================================
' Launches release-watch.ps1 with SW_HIDE so no console window ever shows
' when triggered by Task Scheduler (AGENTS zero-console rule).
' wscript.exe is a GUI-subsystem binary (no console at all), unlike
' powershell.exe -WindowStyle Hidden which still flashes a console window.
' Path is auto-derived from script location - never hardcode absolute paths.
' Same wrapper pattern as git-guardian-hidden.vbs / check-guardian-leg-health-hidden.vbs.
' ============================================================================
Set fso = CreateObject("Scripting.FileSystemObject")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
ps1Path = scriptDir & "\release-watch.ps1"

If Not fso.FileExists(ps1Path) Then
    ' Silent fail - cannot show UI from non-interactive task
    WScript.Quit 1
End If

Set WshShell = CreateObject("WScript.Shell")
' 0 = hidden window, False = do not wait for completion
WshShell.Run "pwsh.exe -ExecutionPolicy Bypass -NoProfile -WindowStyle Hidden -File """ & ps1Path & """", 0, False