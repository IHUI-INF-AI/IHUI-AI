' ============================================================================
' actions-queue-relief-hidden.vbs
' Launch github-actions-queue-relief.mjs with SW_HIDE (no console window).
' WHY: the git-guardian round can run 30-40 minutes; queue relief must keep
' its own 4-minute cadence independent of the long round. wscript.exe is GUI
' subsystem so objShell.Run(..., 0, True) stays fully hidden.
' Registration: the scheduled task runs wscript.exe with this file.
' NOTE 2026-12-31: bWaitOnReturn must be False here. With True, one wscript got
' stuck at 01:55 without any node child (task stayed Running and blocked later
' ticks via IgnoreNew). Overlap is already prevented by the script's own
' single-instance lock (actions-queue-relief.lock), so fire-and-forget is safe.
' ASCII-ONLY file.
' ============================================================================
Option Explicit

Dim fso, shell, scriptsDir, nodeBin, target, cmd, raw

Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

scriptsDir = fso.GetParentFolderName(WScript.ScriptFullName)
target = fso.BuildPath(scriptsDir, "github-actions-queue-relief.mjs")

If Not fso.FileExists(target) Then
    WScript.Quit 1
End If

raw = shell.Environment("Process").Item("IHUI_NODE_BIN") & ""
If Len(Trim(raw)) = 0 Then
    ' Task Scheduler 的精简环境里 PATH 可能不含 node.exe ⇒ 先找固定安装位
    If fso.FileExists("C:\Program Files\nodejs\node.exe") Then
        nodeBin = "C:\Program Files\nodejs\node.exe"
    Else
        nodeBin = "node.exe"
    End If
Else
    nodeBin = Trim(raw)
End If

If InStr(nodeBin, " ") = 0 Then
    cmd = nodeBin & " """ & target & """"
Else
    cmd = """" & nodeBin & """ """ & target & """"
End If

Call shell.Run(cmd, 0, False)

Set shell = Nothing
Set fso = Nothing
