' Hidden launcher for IHUI-SilentGuard (SW_HIDE, zero visible console window).
' Runs the whole-machine "no popup window" audit + self-heal on demand.
' Dynamic: target derived from own location; repo can move to any drive.
' Node resolution: IHUI_NODE_BIN -> D:\DevEnv runtimes -> system install -> PATH.
'   2026-11-27 fix: the old hardcoded "C:\Program Files\nodejs\node.exe" does not
'   exist on this host, so the guard died with an invisible modal error and the
'   audit log stopped. Every candidate is existence-checked before use.
' ASCII-only by design: wscript decodes .vbs via the ANSI codepage.
Option Explicit
Dim fso, sh, scriptsDir, target, bin, cmd, rc, cands, i, found
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
scriptsDir = fso.GetParentFolderName(WScript.ScriptFullName)
target = fso.BuildPath(scriptsDir, "ensure-silent-tasks.mjs")
If Not fso.FileExists(target) Then
    Set sh = Nothing : Set fso = Nothing
    WScript.Quit 1
End If
found = ""
cands = Array( _
    sh.Environment("Process").Item("IHUI_NODE_BIN") & "", _
    "D:\DevEnv\runtimes\node\node.exe", _
    "D:\DevEnv\runtimes\node22-lts\node.exe", _
    "C:\Program Files\nodejs\node.exe")
For i = 0 To UBound(cands)
    If Len(Trim(cands(i))) > 0 Then
        If fso.FileExists(Trim(cands(i))) Then
            found = Trim(cands(i))
            Exit For
        End If
    End If
Next
If Len(found) = 0 Then found = "node.exe"
If InStr(found, " ") = 0 Then
    cmd = found & " """ & target & """"
Else
    cmd = """" & found & """ """ & target & """"
End If
rc = sh.Run(cmd, 0, True)
WScript.Quit rc
