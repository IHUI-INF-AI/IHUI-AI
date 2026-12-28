' log-prune-hidden.vbs — 无黑窗运行日志清理（2026-12-16 补回仓库）
' 主体 = 同目录 scripts/log-prune.cmd；本包装只负责 CREATE_NO_WINDOW(0) 隐藏执行，符合零弹窗铁律。
Option Explicit
Dim fso, sh, here, target, rc
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
here = fso.GetParentFolderName(WScript.ScriptFullName)
target = fso.BuildPath(here, "log-prune.cmd")
If Not fso.FileExists(target) Then WScript.Quit 2
rc = sh.Run("cmd.exe /c """ & target & """", 0, True)
WScript.Quit rc