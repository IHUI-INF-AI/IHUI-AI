# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 隧道存活守护(2026-12-11 立,计划任务 IHUI-Tunnel-Legs-Guard 每 5 分钟经 wscript //B 隐藏执行)
#
# 为什么需要:双隧道(516969d7 主站 / 7c192d60 入口腿)是本机公网的全部出口,
# 进程崩溃后没有系统服务托管(nssm 旧服务保持 Stopped 不再使用),只能靠本脚本拉起;
# 原启动链只有登录时的 vbs 一次性拉起,运行中崩溃 = 公网全断直到下次登录。
# 判据 = 命令行特征;两腿都活着时零动作、零日志(不打扰在跑进程,不制造断流)。
$ErrorActionPreference = 'Stop'
$exe = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
$logDir = 'C:\IHUI-AI\logs'
$guardLog = Join-Path $logDir 'cloudflared-guard.log'

function Write-GuardLog([string]$msg) {
  New-Item -ItemType Directory -Force -Path $logDir > $null
  Add-Content -LiteralPath $guardLog -Value "[$(Get-Date -Format o)] $msg" -Encoding UTF8
}

try {
  $procs = @(Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" | Where-Object { $_.CommandLine })
  $hasMain = @($procs | Where-Object { $_.CommandLine -match '516969d7|token-ihui-local' }).Count -gt 0
  $hasLegs = @($procs | Where-Object { $_.CommandLine -match 'ihui-legs\.yml' }).Count -gt 0

  if (-not $hasMain) {
    Start-Process -FilePath $exe -ArgumentList '--no-autoupdate','--protocol','http2','--logfile',(Join-Path $logDir 'cloudflared-service.log'),'run','--token-file','C:\ProgramData\cloudflared\token-ihui-local' -WindowStyle Hidden
    Write-GuardLog '主隧道 516969d7 进程缺失 -> 已按 token-file 形态拉起'
  }
  if (-not $hasLegs) {
    Start-Process -FilePath $exe -ArgumentList '--no-autoupdate','--config','C:\Users\Administrator\.cloudflared\ihui-legs.yml','--logfile',(Join-Path $logDir 'cloudflared-legs.log'),'run' -WindowStyle Hidden
    Write-GuardLog '入口腿隧道 7c192d60 进程缺失 -> 已按 ihui-legs.yml 拉起'
  }
  exit 0
} catch {
  Write-GuardLog "守护执行失败: $($_.Exception.Message)"
  exit 1
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
