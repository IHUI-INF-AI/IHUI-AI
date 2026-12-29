#requires -Version 5.1
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# IHUI 桌面壁纸 · 手动触发入口（可选，正常不需要跑——项目服务会自动装配）
# 自动链路：IHUI-DEPLOYLOOP 每轮调用 ensure-wallpaper.ps1 → 注册计划任务 → 登录/触发时
#           由 session-boot.ps1 补齐令牌、自启、任务栏并启动壁纸。
# 本脚本只用于：想立刻在当前会话生效，或卸载。
param([switch]$Uninstall)

$ErrorActionPreference = 'Continue'
$Dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Exe = Join-Path $Dir 'WallWebViewer.exe'
$TaskName = 'IHUI-DesktopWallpaper'

function Say([string]$t, [string]$c = 'Cyan') { Write-Host "  >> $t" -ForegroundColor $c }

if ($Uninstall) {
    Say '停止壁纸并恢复桌面...'
    if (Test-Path -LiteralPath $Exe) { & $Exe --stop | Out-Null }
    Start-Sleep -Seconds 2
    Get-Process WallWebViewer -ErrorAction SilentlyContinue | ForEach-Object { try { $_.Kill() } catch { } }
    Say '删除计划任务与开机自启...'
    & schtasks.exe /Delete /F /TN $TaskName 2>&1 | Out-Null
    $lnkPath = Join-Path ([Environment]::GetFolderPath('Startup')) 'IHUI 数据大屏壁纸.lnk'
    if (Test-Path -LiteralPath $lnkPath) { Remove-Item -LiteralPath $lnkPath -Force }
    if (Test-Path -LiteralPath $Exe) { & $Exe --taskbar-restore | Out-Null }
    Say '卸载完成，任务栏颜色已恢复' 'Green'
    exit 0
}

Say '运行自愈装配（计划任务注册 + 会话引导）...'
& (Join-Path $Dir 'ensure-wallpaper.ps1')
& (Join-Path $Dir 'session-boot.ps1')
Start-Sleep -Seconds 4
$proc = Get-Process WallWebViewer -ErrorAction SilentlyContinue | Where-Object { $_.SessionId -ne 0 -and $_.Responding }
if ($proc) {
    Say ('壁纸已运行 pid=' + ($proc | Select-Object -First 1).Id) 'Green'
} else {
    Say '壁纸进程未就绪，查看日志 %LOCALAPPDATA%\IHUIWallpaper\host.log' 'Yellow'
}
Say '完成。开机/登录自动挂载，无需再手动执行任何命令。' 'Green'
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
