' Hidden launcher for IHUI WorkBuddy Growth Sweep (SW_HIDE, zero visible console window).
' ASCII-only by design: wscript decodes .vbs via the ANSI codepage.
' Path is DERIVED from this file's own location (scripts\ -> repo root), never hardcoded.
Option Explicit
Dim fso, sh, selfName, rootDir, cmdPath, logPath, comspec, cmdLine, rc, ts

Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
selfName = WScript.ScriptFullName
rootDir = fso.GetParentFolderName(fso.GetParentFolderName(selfName))
cmdPath = rootDir & "\deploy\win\workbuddy-growth-sweep.cmd"
logPath = rootDir & "\.ihui-agent\state\workbuddy-growth-launcher.log"

Sub LogLine(msg)
  On Error Resume Next
  Set ts = fso.OpenTextFile(logPath, 8, True)
  ts.WriteLine Now & " " & msg
  ts.Close
End Sub

' Wait for completion and propagate the real exit code: fire-and-forget made the
' scheduled task always report LastTaskResult=0 even when both steps failed.
' Resolve cmd.exe explicitly and trap runtime errors: an unhandled WSH error opens
' a hidden modal dialog and leaves the scheduled task stuck in Running forever.
comspec = sh.ExpandEnvironmentStrings("%ComSpec%")
If comspec = "%ComSpec%" Or Not fso.FileExists(comspec) Then comspec = "C:\Windows\System32\cmd.exe"
If Not fso.FileExists(cmdPath) Then
  LogLine "missing_cmd path=" & cmdPath
  WScript.Quit 2
End If
cmdLine = """" & comspec & """ /c """ & cmdPath & """"
LogLine "start"
On Error Resume Next
rc = sh.Run(cmdLine, 0, True)
If Err.Number <> 0 Then
  LogLine "run_error " & Err.Number & " " & Err.Description
  WScript.Quit 1
End If
On Error GoTo 0
LogLine "done rc=" & rc
WScript.Quit rc
