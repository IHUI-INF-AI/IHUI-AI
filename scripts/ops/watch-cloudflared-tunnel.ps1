# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# R28：Cloudflared 隧道健康看门兼容入口。
# 唯一真相源是 deploy/win/watch-cloudflared-tunnel.ps1；计划任务若指向本路径，也只转发到那里，避免两份实现漂移。
# 2026-12-24：参数只声明、默认值全部交给真相源脚本，不再在本壳写死旧默认（此前壳里 CooldownSec=120 覆盖了
# 真相源的 300s，且新增的备用连接器参数传不进来）；显式传入的参数原样透传。
param(
  [string]$ProbeUrl = '',
  [string[]]$ProbeUrls = @('https://api.aizhs.top/api/health', 'https://www.aizhs.top/api/health'),
  [string]$LocalReadyUrl = 'http://127.0.0.1:20241/ready',
  [string]$TaskName = 'IHUI-Cloudflared',
  [int]$TimeoutSec = 8,
  [int]$LocalTimeoutSec = 4,
  [string]$LogPath = 'C:\DevEnv\ihui-prod\logs\cloudflared-watch.log',
  [string]$StatePath = 'C:\DevEnv\ihui-prod\logs\cloudflared-watch.state',
  [int]$CooldownSec = 300,
  [int]$LocalFailThreshold = 5,
  [int]$PublicFailThreshold = 2,
  [int]$RestartWaitSec = 15,
  [int]$ReplicaFailThreshold = 3,
  [string[]]$ReplicaSpecs = @(
    'http://127.0.0.1:20242/ready|IHUI-Cloudflared-B|quic|',
    'http://127.0.0.1:20243/ready|IHUI-Cloudflared-C|quic|6',
    'http://127.0.0.1:20244/ready|IHUI-Cloudflared-D|http2|6'
  ),
  [string]$OriginProbeUrl = 'https://127.0.0.1/api/health',
  [string]$OriginProbeHost = 'api.aizhs.top',
  [switch]$SkipEdgeTcpCheck
)
$target = Join-Path $PSScriptRoot '..\..\deploy\win\watch-cloudflared-tunnel.ps1'
$fwd = @{}
foreach ($k in $PSBoundParameters.Keys) { $fwd[$k] = $PSBoundParameters[$k] }
& $target @fwd
exit $LASTEXITCODE
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
