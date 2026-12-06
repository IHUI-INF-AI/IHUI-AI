' ============================================================================
' pacemaker-watchdog-hidden.vbs
' Launch pacemaker-watchdog.mjs --once with SW_HIDE so no console window shows.
'
' WHY A WRAPPER IS REQUIRED
'   Same reason as guardian-pacemaker-hidden.vbs (AGENTS section 16): node.exe
'   started directly by Task Scheduler under InteractiveToken flashes a black
'   window. wscript.exe is GUI subsystem and objShell.Run(..., 0, True) hides
'   it and waits so MultipleInstances=IgnoreNew can serialize ticks.
'
' WHY THIS FILE MUST STAY ASCII-ONLY
'   cscript/wscript decode .vbs using the ANSI codepage, NOT UTF-8. Non-ASCII
'   comments break the compile step with "Syntax error", silently under wscript.
'
' Registration (2026-12-06): task IHUI-Guardian-Pacemaker-Watchdog, every 15
'   minutes, RunLevel Highest. This is the watcher of the watcher: it reads
'   guardian-pacemaker.heartbeat.json and re-enables/re-runs the pacemaker task
'   when the heartbeat goes stale.
' ============================================================================

Option Explicit

Dim fso, shell, scriptsDir, nodeBin, target, cmd, raw

Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

scriptsDir = fso.GetParentFolderName(WScript.ScriptFullName)
target = fso.BuildPath(scriptsDir, "pacemaker-watchdog.mjs")

If Not fso.FileExists(target) Then
    WScript.Quit 1
End If

raw = shell.Environment("Process").Item("IHUI_NODE_BIN") & ""
If Len(Trim(raw)) = 0 Then
    nodeBin = "node.exe"
Else
    nodeBin = Trim(raw)
End If

If InStr(nodeBin, " ") = 0 Then
    cmd = nodeBin & " """ & target & """ --once"
Else
    cmd = """" & nodeBin & """ """ & target & """ --once"
End If

Call shell.Run(cmd, 0, True)

Set shell = Nothing
Set fso = Nothing
