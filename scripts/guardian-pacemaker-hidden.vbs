' ============================================================================
' guardian-pacemaker-hidden.vbs
' Launch guardian-pacemaker.mjs --once with SW_HIDE so no console window shows.
'
' WHY A WRAPPER IS REQUIRED
'   Same reason as git-guardian-hidden.vbs (AGENTS section 16): a console
'   subsystem program (node.exe) started directly by Task Scheduler under
'   InteractiveToken flashes a black window. wscript.exe is GUI subsystem and
'   objShell.Run(..., 0, True) applies SW_HIDE with a wait so
'   MultipleInstances=IgnoreNew can actually serialize ticks.
'
' WHY THIS FILE MUST STAY ASCII-ONLY
'   cscript/wscript decode .vbs using the ANSI codepage, NOT UTF-8. Non-ASCII
'   comments get mis-split into bogus quotes and the script dies at COMPILE
'   time with "Syntax error", silently under wscript.
'
' Registration (2026-12-06): task IHUI-Guardian-Pacemaker, every 5 minutes,
'   registered DISABLED on purpose. Enable it only after the dispatch face is
'   clean, otherwise the first tick will pick up tickets that collide with
'   in-flight worktree changes.
' ============================================================================

Option Explicit

Dim fso, shell, scriptsDir, nodeBin, target, cmd, raw

Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

scriptsDir = fso.GetParentFolderName(WScript.ScriptFullName)
target = fso.BuildPath(scriptsDir, "guardian-pacemaker.mjs")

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
