# 公网 HTTP/3(UDP 8444) 本地守护：每 5 分钟检查并自愈几类会让 QUIC 静默不可达的问题。
# 1) Windows 防火墙残留的 caddy.exe 入站阻止规则（网络切到“公用”后会覆盖显式放行）；
# 2) UDP 8444 放行规则被禁用/删除/改坏；
# 3) IHUI-PUBLIC-EDGE-H3 服务停止或进程在跑但没有监听 UDP 8444。
# 只记录状态变化到 logs/public-edge-h3-guard.log，不发送任何通知、不弹窗。
param([switch]$DryRun)
$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$logDir = Join-Path $repoRoot 'logs'
$logFile = Join-Path $logDir 'public-edge-h3-guard.log'
$stateFile = Join-Path $logDir 'public-edge-h3-guard.state.json'
$actions = New-Object System.Collections.Generic.List[string]

function Write-GuardLog([string]$message) {
  try {
    if (-not (Test-Path -LiteralPath $logDir)) { New-Item -ItemType Directory -Force -Path $logDir | Out-Null }
    if (Test-Path -LiteralPath $logFile) {
      if ((Get-Item -LiteralPath $logFile).Length -gt 512KB) { Clear-Content -LiteralPath $logFile }
    }
    Add-Content -LiteralPath $logFile -Value ("[" + (Get-Date).ToString('o') + "] " + $message) -Encoding UTF8
  } catch {}
}

function Add-Action([string]$name) {
  $actions.Add($name) | Out-Null
}

$serviceStatus = 'unknown'
$udpListenerCount = 0
$allowRuleState = 'unknown'
$blockRuleCount = 0

try {
  # 1) 清理 DisplayName=caddy 且 Program=caddy.exe 的入站 Block 规则
  $caddyRules = @(Get-NetFirewallRule -DisplayName 'caddy' -ErrorAction SilentlyContinue)
  foreach ($rule in $caddyRules) {
    if ($rule.Direction -ne 'Inbound' -or $rule.Action -ne 'Block') { continue }
    $app = $rule | Get-NetFirewallApplicationFilter -ErrorAction SilentlyContinue
    if ($app -and $app.Program -match '(?i)\\caddy\.exe$') {
      $blockRuleCount++
      if (-not $DryRun) { Remove-NetFirewallRule -Name $rule.Name -ErrorAction Stop }
      Add-Action ("removed-caddy-block:" + $rule.Name)
    }
  }

  # 2) 确保 UDP 8444 显式放行规则存在且启用
  $allow = @(Get-NetFirewallRule -DisplayName 'IHUI-ALLOW-PUBLIC-EDGE-8444-H3' -ErrorAction SilentlyContinue) | Select-Object -First 1
  if (-not $allow) {
    if (-not $DryRun) {
      New-NetFirewallRule -DisplayName 'IHUI-ALLOW-PUBLIC-EDGE-8444-H3' -Direction Inbound -Action Allow -Protocol UDP -LocalPort 8444 -Profile Any -ErrorAction Stop | Out-Null
    }
    $allowRuleState = 'created'
    Add-Action 'created-allow-udp-8444'
  } else {
    $portFilter = $allow | Get-NetFirewallPortFilter -ErrorAction SilentlyContinue
    $needsFix = ($allow.Enabled -ne 'True') -or ($allow.Action -ne 'Allow') -or ($allow.Profile -ne 'Any') -or (-not $portFilter) -or ($portFilter.Protocol -ne 'UDP') -or ([string]$portFilter.LocalPort -ne '8444')
    if ($needsFix) {
      if (-not $DryRun) {
        Set-NetFirewallRule -Name $allow.Name -Enabled True -Action Allow -Profile Any -ErrorAction Stop
        $portFilter = $allow | Get-NetFirewallPortFilter -ErrorAction SilentlyContinue
        if (-not $portFilter -or $portFilter.Protocol -ne 'UDP' -or [string]$portFilter.LocalPort -ne '8444') {
          Remove-NetFirewallRule -Name $allow.Name -ErrorAction Stop
          New-NetFirewallRule -DisplayName 'IHUI-ALLOW-PUBLIC-EDGE-8444-H3' -Direction Inbound -Action Allow -Protocol UDP -LocalPort 8444 -Profile Any -ErrorAction Stop | Out-Null
        }
      }
      $allowRuleState = 'repaired'
      Add-Action 'repaired-allow-udp-8444'
    } else {
      $allowRuleState = 'ok'
    }
  }

  # 3) 确保 H3 服务运行且确实监听 UDP 8444
  $svc = Get-Service -Name 'IHUI-PUBLIC-EDGE-H3' -ErrorAction SilentlyContinue
  if (-not $svc) {
    $serviceStatus = 'missing'
    Add-Action 'missing-h3-service'
  } else {
    $serviceStatus = [string]$svc.Status
    if ($svc.Status -ne 'Running') {
      if (-not $DryRun) { Start-Service -Name 'IHUI-PUBLIC-EDGE-H3' -ErrorAction Stop; Start-Sleep -Seconds 1 }
      $serviceStatus = 'started'
      Add-Action ("started-h3-service-from-" + [string]$svc.Status)
    }
    if (-not $DryRun) {
      $udp = @(Get-NetUDPEndpoint -LocalPort 8444 -ErrorAction SilentlyContinue)
      $udpListenerCount = $udp.Count
      if ($udpListenerCount -eq 0 -and $svc.Status -eq 'Running') {
        Restart-Service -Name 'IHUI-PUBLIC-EDGE-H3' -Force -ErrorAction Stop
        Start-Sleep -Seconds 1
        $udp = @(Get-NetUDPEndpoint -LocalPort 8444 -ErrorAction SilentlyContinue)
        $udpListenerCount = $udp.Count
        Add-Action 'restarted-h3-no-udp-listener'
      }
    }
  }

  $ok = ($blockRuleCount -eq 0) -and ($allowRuleState -eq 'ok') -and ($serviceStatus -eq 'Running') -and (($DryRun) -or ($udpListenerCount -gt 0))
  $state = [ordered]@{
    checkedAt = (Get-Date).ToString('o')
    ok = $ok
    dryRun = [bool]$DryRun
    actions = @($actions)
    caddyBlockRulesFound = $blockRuleCount
    allowRule = $allowRuleState
    serviceStatus = $serviceStatus
    udp8444Listeners = $udpListenerCount
  }
  if (-not $DryRun) {
    if (-not (Test-Path -LiteralPath $logDir)) { New-Item -ItemType Directory -Force -Path $logDir | Out-Null }
    # 2027-01-02 修:原来所有实例共用同一个固定临时名 `public-edge-h3-guard.state.json.tmp` —— 两实例
    # 同时写时一个把另一个的 tmp 移走/删掉 ⇒ 日志里反复出现「文件正由另一进程使用」「找不到 .tmp」
    # 「无法移动项」的 ERROR(18:55/19:28/19:59/21:34/22:23/22:52/23:40 实测 7 次),还会把 state 写成 ok=false。
    # 改成按进程 PID 取独立临时名;改名替换失败就退到直接覆盖写(最后写者胜,不再让整轮报 ERROR)。
    $tmp = $stateFile + '.' + $PID + '.tmp'
    $json = ($state | ConvertTo-Json -Depth 5)
    try {
      Set-Content -LiteralPath $tmp -Value $json -Encoding UTF8 -ErrorAction Stop
      Move-Item -LiteralPath $tmp -Destination $stateFile -Force -ErrorAction Stop
    } catch {
      Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
      Set-Content -LiteralPath $stateFile -Value $json -Encoding UTF8 -ErrorAction SilentlyContinue
    }
  }
  if ($actions.Count -gt 0) { Write-GuardLog ("actions=" + ($actions -join ',')) }
  exit 0
} catch {
  $err = [string]$_.Exception.Message
  Write-GuardLog ("ERROR " + $err)
  try {
    if (-not (Test-Path -LiteralPath $logDir)) { New-Item -ItemType Directory -Force -Path $logDir | Out-Null }
    ([ordered]@{ checkedAt=(Get-Date).ToString('o'); ok=$false; dryRun=[bool]$DryRun; actions=@($actions); error=$err } | ConvertTo-Json -Depth 5) | Set-Content -LiteralPath $stateFile -Encoding UTF8
  } catch {}
  exit 1
}