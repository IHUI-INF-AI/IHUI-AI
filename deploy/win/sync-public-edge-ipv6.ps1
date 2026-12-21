# 公网直连边缘 IPv6 自愈同步（零成本）：本机公网 IPv6 因换网/重拨/前缀变化而改变时，
# 自动把 fast.aizhs.top 的 AAAA 记录与 IHUI-PUBLIC-EDGE 服务的监听地址一起换到新地址并重启服务。
# 由计划任务 IHUI-PublicEdgeIPv6Sync 每 2 分钟以 SYSTEM 身份静默运行（-WindowStyle Hidden，零弹窗）。
# 安全边界：只改 fast.aizhs.top 这一条 AAAA（内容与 TTL）；没有可用公网 IPv6 / 查询失败时不动任何东西；
# 地址未变且 TTL 已是 60 时只更新状态文件不写日志（避免日志无限膨胀）。
param([switch]$DryRun)

$ErrorActionPreference = 'Stop'
$ZoneId = '92c4d57a9a073b6ed303d914b3c39bea'
$RecordName = 'fast.aizhs.top'
$DesiredTtl = 60  # 故障切换时效：DNS 缓存最长 60 秒即过期，配合 2 分钟巡检把换网/重拨后的断流窗口压到 3 分钟内
$ServiceName = 'IHUI-PUBLIC-EDGE'
$SvcParamsKey = 'SYSTEM\CurrentControlSet\Services\IHUI-PUBLIC-EDGE\Parameters'

$repoRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$logDir = Join-Path $repoRoot 'logs'
if (-not (Test-Path -LiteralPath $logDir)) { New-Item -ItemType Directory -Force -Path $logDir | Out-Null }
$logFile = Join-Path $logDir 'public-edge-ipv6-sync.log'
$stateFile = Join-Path $logDir 'public-edge-ipv6-sync.state.json'

function Log([string]$m) {
  $line = '[' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '] ' + $m
  try { Add-Content -LiteralPath $logFile -Value $line -Encoding utf8 } catch {}
}

function Write-State([hashtable]$st) {
  try { ($st | ConvertTo-Json -Depth 4) | Set-Content -LiteralPath $stateFile -Encoding utf8 } catch {}
}

# 1) 取本机稳定的公网 IPv6：优先 RA 分配的稳定地址（SuffixOrigin=Link），没有才退到寿命最长的全局地址；
#    隐私临时地址（Random，短寿命会轮换）不选，避免 DNS 跟着临时地址来回跳。
$candidates = @(Get-NetIPAddress -AddressFamily IPv6 -ErrorAction SilentlyContinue | Where-Object {
  $_.AddressState -eq 'Preferred' -and
  $_.PrefixOrigin -eq 'RouterAdvertisement' -and
  $_.SkipAsSource -eq $false -and
  ([string]$_.IPAddress) -match '^[23][0-9a-fA-F]{3}:'
})
$pick = $candidates | Where-Object { $_.SuffixOrigin -eq 'Link' } | Select-Object -First 1
if (-not $pick) {
  $pick = $candidates | Sort-Object { $_.ValidLifetime } -Descending | Select-Object -First 1
}
if (-not $pick) {
  Write-State @{ checkedAt = (Get-Date -Format o); result = 'no-public-ipv6' }
  exit 0
}
$localV6 = ([string]$pick.IPAddress).ToLowerInvariant()

# 2) 读 Cloudflare 凭据（只从文件读，不打印、不落日志）
$envPath = Join-Path $PSScriptRoot '..\cf-preferred-ip.env'
$token = ''
foreach ($line in (Get-Content -LiteralPath $envPath -ErrorAction Stop)) {
  if ($line -match '^\s*CLOUDFLARE_API_TOKEN\s*=\s*(.+?)\s*$') { $token = $matches[1].Trim('"', "'") }
}
if (-not $token) { Log '缺少 CLOUDFLARE_API_TOKEN，放弃本次同步'; exit 1 }
$headers = @{ Authorization = "Bearer $token" }

# 3) 查 fast.aizhs.top 当前 AAAA
try {
  $q = Invoke-RestMethod -NoProxy -Headers $headers -TimeoutSec 25 -Uri "https://api.cloudflare.com/client/v4/zones/$ZoneId/dns_records?type=AAAA&name=$RecordName"
} catch {
  Log ('查询 Cloudflare AAAA 失败(网络原因，下次再试): ' + $_.Exception.Message)
  exit 0
}
if (-not $q.success -or -not $q.result -or @($q.result).Count -lt 1) {
  Log ('查询 Cloudflare AAAA 返回异常: success=' + $q.success + ' errors=' + (($q.errors | ConvertTo-Json -Compress -Depth 3)))
  exit 1
}
$rec = @($q.result)[0]
$recId = [string]$rec.id
$currentDns = ([string]$rec.content).ToLowerInvariant()
$currentTtl = 0
try { $currentTtl = [int]$rec.ttl } catch {}

# 4) 读服务环境当前 HOST_V6
$svcV6 = ''
try {
  $k = [Microsoft.Win32.Registry]::LocalMachine.OpenSubKey($SvcParamsKey, $false)
  if ($k) {
    $envLines = [string[]]$k.GetValue('AppEnvironmentExtra')
    $k.Close()
    foreach ($e in $envLines) { if ($e -like 'IHUI_LOCAL_EDGE_HOST_V6=*') { $svcV6 = $e.Substring('IHUI_LOCAL_EDGE_HOST_V6='.Length).ToLowerInvariant() } }
  }
} catch {}

$needDns = ($currentDns -ne $localV6) -or ($currentTtl -ne $DesiredTtl)
$needEnv = ($svcV6 -ne $localV6)
if (-not $needDns -and -not $needEnv) {
  Write-State @{ checkedAt = (Get-Date -Format o); result = 'ok'; address = $localV6; action = 'none' }
  exit 0
}

$summary = '本机稳定 IPv6=' + $localV6 + ' | DNS 现=' + $currentDns + ' TTL=' + $currentTtl + ' | 服务环境现=' + $svcV6
if ($DryRun) { Log ('[DryRun] 需要同步: ' + $summary + ' | needDns=' + $needDns + ' needEnv=' + $needEnv); exit 0 }
Log ('检测到 IPv6 变化，开始同步: ' + $summary)

# 5) 先改服务监听地址并重启（保证新地址在 DNS 切过去之前已经能接流量），再改 DNS。
if ($needEnv) {
  try {
    $k2 = [Microsoft.Win32.Registry]::LocalMachine.OpenSubKey($SvcParamsKey, $true)
    if (-not $k2) { throw '打不开服务参数注册表键（需要管理员/SYSTEM）' }
    $old = [string[]]$k2.GetValue('AppEnvironmentExtra')
    $out = New-Object System.Collections.Generic.List[string]
    $replaced = $false
    foreach ($e in $old) {
      if ($e -like 'IHUI_LOCAL_EDGE_HOST_V6=*') { $out.Add('IHUI_LOCAL_EDGE_HOST_V6=' + $localV6); $replaced = $true }
      else { $out.Add($e) }
    }
    if (-not $replaced) { $out.Add('IHUI_LOCAL_EDGE_HOST_V6=' + $localV6) }
    $k2.SetValue('AppEnvironmentExtra', [string[]]$out.ToArray(), [Microsoft.Win32.RegistryValueKind]::MultiString)
    $k2.Close()
    Log ('已写入服务环境 IHUI_LOCAL_EDGE_HOST_V6=' + $localV6)
  } catch {
    Log ('写服务环境失败: ' + $_.Exception.Message)
    exit 1
  }
  try {
    Restart-Service -Name $ServiceName -Force -ErrorAction Stop
    Log ('已重启服务 ' + $ServiceName)
  } catch {
    Log ('重启服务失败: ' + $_.Exception.Message)
    exit 1
  }
  Start-Sleep -Seconds 3
  $listening = $false
  for ($i = 0; $i -lt 10; $i++) {
    $hit = Get-NetTCPConnection -State Listen -LocalPort 8443 -ErrorAction SilentlyContinue | Where-Object { ([string]$_.LocalAddress).ToLowerInvariant() -eq $localV6 }
    if ($hit) { $listening = $true; break }
    Start-Sleep -Seconds 1
  }
  if (-not $listening) { Log ('警告：重启后 ' + $localV6 + ':8443 未在监听，继续执行 DNS 同步并留待下次巡检重试') }
  else { Log ('已确认监听 ' + $localV6 + ':8443') }
}

# 6) 改 Cloudflare AAAA（TTL 60）
if ($needDns) {
  try {
    $body = @{ content = $localV6; ttl = $DesiredTtl } | ConvertTo-Json -Compress
    $r = Invoke-RestMethod -NoProxy -Method Patch -Headers $headers -ContentType 'application/json' -TimeoutSec 25 -Uri "https://api.cloudflare.com/client/v4/zones/$ZoneId/dns_records/$recId" -Body $body
    if ($r.success) {
      Log ('已更新 DNS：' + $RecordName + ' AAAA ' + $currentDns + ' -> ' + $localV6 + ' TTL ' + $currentTtl + ' -> ' + $DesiredTtl)
    } else {
      Log ('更新 DNS 失败: errors=' + (($r.errors | ConvertTo-Json -Compress -Depth 3)))
      exit 1
    }
  } catch {
    Log ('更新 DNS 异常: ' + $_.Exception.Message)
    exit 1
  }
}

Write-State @{ checkedAt = (Get-Date -Format o); result = 'synced'; address = $localV6; previousDns = $currentDns; previousEnv = $svcV6 }
Log '同步完成'
exit 0