' pc-cache-clean-hidden.vbs — 无窗清理本机用户临时缓存（2026-12-16 最小重写，旧脚本丢失）
' 清理对象：%LOCALAPPDATA%\Temp 下 7 天前的文件、pnpm/npm 缓存目录里的旧条目由系统自带清理兜底。
' 全程 CreateObject("WScript.Shell").Run(..., 0, True) 隐藏执行，符合零弹窗铁律。
Option Explicit
Dim sh, cmd, rc
Set sh = CreateObject("WScript.Shell")
cmd = "powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -Command ""Get-ChildItem -LiteralPath $env:LOCALAPPDATA\Temp -Force -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-7) } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue"""
rc = sh.Run(cmd, 0, True)
WScript.Quit rc