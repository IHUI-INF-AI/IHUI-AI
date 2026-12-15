' ============================================================================
' IHUI-AI Release Watch - Hidden VBS Launcher (2026-12-15, v2 self-healing)
' ============================================================================
' Launches release-watch.ps1 with SW_HIDE so no console window ever shows
' when triggered by Task Scheduler (AGENTS zero-console rule).
' wscript.exe is a GUI-subsystem binary (no console at all), unlike
' powershell.exe -WindowStyle Hidden which still flashes a console window.
' v2: Run(..., 0, True) 阻塞等待 + Do 循环 —— pwsh 崩溃/异常退出后 30 秒自动重启，
'     守望器不再一次死掉就永久静默。单实例锁保证多份 vbs 循环下只有一个真干活。
' 停止守望器：taskkill /F /IM wscript.exe （连带终止本循环）+ 杀掉 pwsh release-watch 进程；
'     并从注册表 HKCU\...\Run 删除 IHUI-Release-Watch 防止下次登录再拉起。
' ============================================================================
Set fso = CreateObject("Scripting.FileSystemObject")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
ps1Path = scriptDir & "\release-watch.ps1"

If Not fso.FileExists(ps1Path) Then
    ' Silent fail - cannot show UI from non-interactive task
    WScript.Quit 1
End If

Set WshShell = CreateObject("WScript.Shell")
Do
    ' 0 = hidden window, True = wait for process exit before looping again
    WshShell.Run "pwsh.exe -ExecutionPolicy Bypass -NoProfile -WindowStyle Hidden -File """ & ps1Path & """", 0, True
    WScript.Sleep 30000
Loop