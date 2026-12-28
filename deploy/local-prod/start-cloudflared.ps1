# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 公网隧道启动器（2026-12-11 双隧道版）：
#   隧道 A 516969d7（ihui-local）—— Zero Trust 控制台 remote config（www/aizhs.top/api/sso），
#     一律用 token 模式；本地 config 写了也会被云端覆盖，不要给它配本地 ingress。
#   隧道 B 7c192d60（ihui-legs-20261211）—— 无 remote config，本地 ingress = ihui-legs.yml
#     （bsm/file/ai/ssh/rdp/sso404），可改 yml 后重启本隧道即生效。
# 说明：2026-12-11 之前单隧道 + remote config 的形态导致 bsm/file/ai/ssh/rdp 五条腿长期 530
# （云端只剩 5 条旧规则且旧隧道 e675929a 已删除）；双隧道形态把「云端管的」与「本地管的」分开。
$Root = if ($env:IHUI_PROD_ROOT -and (Test-Path -LiteralPath $env:IHUI_PROD_ROOT)) {
  $env:IHUI_PROD_ROOT
} else {
  (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
}
$exe = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
$token = 'C:\ProgramData\cloudflared\token-ihui-local'
$legsConfig = 'C:\Users\Administrator\.cloudflared\ihui-legs.yml'
$logDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
if (-not (Test-Path -LiteralPath $exe)) { throw "cloudflared 不存在: $exe" }
if (-not (Test-Path -LiteralPath $token)) { throw "cloudflared token 不存在: $token" }
if (-not (Test-Path -LiteralPath $legsConfig)) { throw "legs 隧道配置不存在: $legsConfig" }
. (Join-Path $PSScriptRoot '_log-rotation.ps1')
$serviceLog = Join-Path $logDir 'cloudflared-service.log'
$legsLog = Join-Path $logDir 'cloudflared-legs.log'
[void](Rotate-LogFileIfLarge -Path $serviceLog -MaxBytes 50MB -Keep 1)
[void](Rotate-LogFileIfLarge -Path $legsLog -MaxBytes 50MB -Keep 1)
Start-Process -FilePath $exe -ArgumentList @(
  'tunnel','--no-autoupdate','--protocol','http2','--logfile',$serviceLog,'run','--token-file',$token
) -WindowStyle Hidden
Start-Process -FilePath $exe -ArgumentList @(
  'tunnel','--config',$legsConfig,'--logfile',$legsLog,'run'
) -WindowStyle Hidden
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
