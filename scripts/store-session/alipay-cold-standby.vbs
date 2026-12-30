' © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
' 无窗口启动支付宝冷备保活脚本（由 Windows 计划任务开机登录后调用）。
Option Explicit
Dim fso, sh, scriptDir, nodeExe, nodeScript, cmd
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
nodeScript = scriptDir & "\alipay-cold-standby.mjs"
nodeExe = sh.ExpandEnvironmentStrings("%ProgramFiles%\nodejs\node.exe")
If Not fso.FileExists(nodeExe) Then nodeExe = "node.exe"
sh.CurrentDirectory = scriptDir
cmd = """" & nodeExe & """ """ & nodeScript & """"
sh.Run cmd, 0, False
