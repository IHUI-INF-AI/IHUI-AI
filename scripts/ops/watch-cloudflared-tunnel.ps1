# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

# R28：Cloudflared 隧道健康看门兼容入口。
# 唯一真相源是 deploy/win/watch-cloudflared-tunnel.ps1；计划任务若指向本路径，也只转发到那里，避免两份实现漂移。
param(
  [string]$ProbeUrl = '',
  [string[]]$ProbeUrls = @('https://api.aizhs.top/api/health', 'https://www.aizhs.top/api/health'),
  [string]$LocalReadyUrl = 'http://127.0.0.1:20241/ready',
  [string]$TaskName = 'IHUI-Cloudflared',
  [int]$TimeoutSec = 8,
  [int]$LocalTimeoutSec = 4,
  [string]$LogPath = 'C:\DevEnv\ihui-prod\logs\cloudflared-watch.log',
  [string]$StatePath = 'C:\DevEnv\ihui-prod\logs\cloudflared-watch.state',
  [int]$CooldownSec = 120
)
$target = Join-Path $PSScriptRoot '..\..\deploy\win\watch-cloudflared-tunnel.ps1'
& $target -ProbeUrl $ProbeUrl -ProbeUrls $ProbeUrls -LocalReadyUrl $LocalReadyUrl -TaskName $TaskName -TimeoutSec $TimeoutSec -LocalTimeoutSec $LocalTimeoutSec -LogPath $LogPath -StatePath $StatePath -CooldownSec $CooldownSec
exit $LASTEXITCODE