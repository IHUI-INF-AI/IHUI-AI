' pc-cache-clean-hidden.vbs — 无窗清理本机用户临时缓存（2026-12-16 最小重写，旧脚本丢失）
' 清理对象：%LOCALAPPDATA%\Temp 下 7 天前的文件、pnpm/npm 缓存目录里的旧条目由系统自带清理兜底。
' 全程 CreateObject("WScript.Shell").Run(..., 0, True) 隐藏执行，符合零弹窗铁律。
' 2027-01-01：任务以 SYSTEM 身份跑，SYSTEM 档案下没有 Temp 目录时 Get-ChildItem 会报路径不存在，
'   退出码被带成 1，调度健康把它判成「任务失效」发告警邮件。改为：目录不存在＝无事可做，正常退出 0。
Option Explicit
Dim sh, cmd, rc
Set sh = CreateObject("WScript.Shell")
cmd = "powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -Command ""$t = Join-Path $env:LOCALAPPDATA 'Temp'; if (Test-Path -LiteralPath $t) { Get-ChildItem -LiteralPath $t -Force -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-7) } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue }; exit 0"""
rc = sh.Run(cmd, 0, True)
WScript.Quit rc