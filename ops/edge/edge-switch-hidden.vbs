' edge-switch-hidden.vbs
' Launch edge-switch-guard.mjs with SW_HIDE so the desktop never sees a console.
' ASCII only: wscript reads .vbs in the ANSI codepage; non-ASCII comments break it.

Option Explicit

Dim fso, shell, here, target, nodeBin, cmd, raw

Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

here = fso.GetParentFolderName(WScript.ScriptFullName)
target = fso.BuildPath(here, "edge-switch-guard.mjs")

If Not fso.FileExists(target) Then
    WScript.Quit 1
End If

raw = shell.Environment("Process").Item("IHUI_NODE_BIN") & ""
If Len(Trim(raw)) = 0 Then
    nodeBin = "D:\DevEnv\runtimes\node22-lts\node.exe"
Else
    nodeBin = Trim(raw)
End If

If InStr(nodeBin, " ") = 0 Then
    cmd = nodeBin & " """ & target & """ --once"
Else
    cmd = """" & nodeBin & """ """ & target & """ --once"
End If

' 0 = SW_HIDE. True = wait, so Task Scheduler IgnoreNew serializes ticks.
Call shell.Run(cmd, 0, True)

Set shell = Nothing
Set fso = Nothing
