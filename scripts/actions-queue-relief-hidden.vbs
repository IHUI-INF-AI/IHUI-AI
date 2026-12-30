' ============================================================================
' actions-queue-relief-hidden.vbs
' Launch github-actions-queue-relief.mjs with SW_HIDE (no console window).
' WHY: the git-guardian round can run 30-40 minutes; queue relief must keep
' its own 4-minute cadence independent of the long round. wscript.exe is GUI
' subsystem so objShell.Run(..., 0, True) stays fully hidden.
' Registration: the scheduled task runs wscript.exe with this file; bWaitOnReturn
' = True keeps MultipleInstances=IgnoreNew serializing ticks. ASCII-ONLY file.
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
    nodeBin = "node.exe"
Else
    nodeBin = Trim(raw)
End If

If InStr(nodeBin, " ") = 0 Then
    cmd = nodeBin & " """ & target & """"
Else
    cmd = """" & nodeBin & """ """ & target & """"
End If

Call shell.Run(cmd, 0, True)

Set shell = Nothing
Set fso = Nothing
