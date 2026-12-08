' Hidden launcher for IHUI worktree-ban watcher (SW_HIDE, zero console window).
' 2026-12-04: resolve scriptPath from THIS file's folder.
' Old version hardcoded C:\IHUI-AI\... while the repo lives on D:\IHUI-AI,
' so the launcher silently did nothing (FileExists -> Quit 0).
' ASCII-only by design: wscript decodes .vbs via the ANSI codepage.
Option Explicit
Dim sh, fso, scriptPath, nodeExe, cmd
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
scriptPath = fso.BuildPath(fso.GetParentFolderName(WScript.ScriptFullName), "enforce.mjs")
nodeExe = "C:\Program Files\nodejs\node.exe"
If Not fso.FileExists(nodeExe) Then nodeExe = "node.exe"
If Not fso.FileExists(scriptPath) Then WScript.Quit 0
cmd = """" & nodeExe & """ """ & scriptPath & """ --watch"
Call sh.Run(cmd, 0, False)
