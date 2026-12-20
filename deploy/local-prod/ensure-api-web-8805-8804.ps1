# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 生产 8805 API + 8804 Web 自愈：开机与每分钟调用。
# 只做三件事：端口没监听就拉起、监听但 HTTP 不通就尝试收敛、日志留痕。
$ErrorActionPreference = 'Continue'

# 自隐藏：计划任务拉起时先藏掉本进程控制台，避免桌面闪黑框。
try {
  if (-not ('IHUI.ConsoleHide' -as [type])) {
    Add-Type -Namespace IHUI -Name ConsoleHide -MemberDefinition @'
[DllImport("kernel32.dll")] public static extern IntPtr GetConsoleWindow();
[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
'@
  }
  $h = [IHUI.ConsoleHide]::GetConsoleWindow()
  if ($h -ne [IntPtr]::Zero) { [void][IHUI.ConsoleHide]::ShowWindow($h, 0) }
} catch { }

$Root = if ($env:IHUI_PROD_ROOT -and (Test-Path -LiteralPath $env:IHUI_PROD_ROOT)) {
  $env:IHUI_PROD_ROOT
} else {
  Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
}
$Pwsh = 'C:\Program Files\PowerShell\7\pwsh.exe'
if (-not (Test-Path -LiteralPath $Pwsh)) { $Pwsh = 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe' }
$LogDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$Log = Join-Path $LogDir 'prod-ensure-8805-8804.log'
$ApiStartMarker = Join-Path $LogDir 'start-api-8805.marker'
$Web6StartMarker = Join-Path $LogDir 'start-web-8806.marker'

# 单实例闸：计划任务与常驻循环可能同时触发，两个实例会互相停掉刚拉起的 API/Web。
# 命名互斥量随进程退出自动释放；拿不到就静默退出，交给正在运行的那一个。
$EnsureMutex = $null
$EnsureHeld = $false
try {
  $EnsureMutex = New-Object System.Threading.Mutex($false, 'Local\IHUIEnsureApiWeb8805')
  try { $EnsureHeld = $EnsureMutex.WaitOne(0) }
  catch [System.Threading.AbandonedMutexException] { $EnsureHeld = $true }
} catch { $EnsureMutex = $null }
if ($EnsureMutex -and -not $EnsureHeld) { exit 0 }

# 任务每分钟写一行；启动时超 20MB 轮转，保留一份旧档，避免自愈日志无界增长。
. (Join-Path $PSScriptRoot '_log-rotation.ps1')
[void](Rotate-LogFileIfLarge -Path $Log -MaxBytes 20MB -Keep 1)

function Write-Log([string]$Message) {
  Add-Content -LiteralPath $Log -Value ("{0:o} {1}" -f (Get-Date), $Message) -Encoding UTF8
}

function Get-ListenerPids([int]$Port) {
  @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique | Where-Object { $_ -gt 0 })
}

function Test-Http([string]$Url) {
  try {
    $r = Invoke-WebRequest -Uri $Url -TimeoutSec 6 -UseBasicParsing -ErrorAction Stop
    return ($r.StatusCode -ge 200 -and $r.StatusCode -lt 400)
  } catch {
    return $false
  }
}

# API 首次启动会跑迁移和预热，实测可超过 5 分钟；这段时间端口没起来是正常的，
# 每分钟再拉一份只会堆出多个 node 抢 CPU。用标记文件做启动冷却，成功监听后清掉。
function Test-StartCooling([string]$Marker, [int]$Seconds) {
  if (-not (Test-Path -LiteralPath $Marker)) { return $false }
  return ((Get-Date) - (Get-Item -LiteralPath $Marker).LastWriteTime).TotalSeconds -lt $Seconds
}

# 先交给 SYSTEM 常驻任务（开机场景需要提权）；任务 ACL 拒绝当前用户时，
# 退回当前用户直接拉起同一启动脚本，保证登录态下也能自愈（2026-12-07 实测
# 非提权会话 schtasks /run 返回 Access is denied，不能因此让自愈整条失效）。
function Start-RunTaskOrDirect([string]$TaskName, [string]$ScriptPath, [int]$Port = 0, [string[]]$ScriptArgs = @()) {
  $out = & schtasks.exe /run /tn $TaskName 2>&1
  $code = $LASTEXITCODE
  $out | ForEach-Object { Write-Log ("$TaskName task: " + $_) }
  if ($code -eq 0) {
    # schtasks 返回 0 不代表真的把服务拉起来了：任务可能已不存在、被 ACL 挡住，
    # 或实例残留卡在「正在运行」。这里必须用端口结果说话，起不来就走直接拉起。
    if ($Port -gt 0) {
      for ($i = 0; $i -lt 15; $i++) {
        Start-Sleep -Seconds 3
        if ((Get-ListenerPids $Port).Count -gt 0) {
          Write-Log "$TaskName task started port $Port"
          return
        }
      }
      Write-Log "$TaskName task reported success but port $Port still down -> direct $ScriptPath"
    } else {
      return
    }
  } else {
    Write-Log "$TaskName task run failed(code=$code) -> direct $ScriptPath"
  }
  Start-Process -FilePath $Pwsh -ArgumentList (@(
    '-NoLogo', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden',
    '-ExecutionPolicy', 'Bypass', '-File', $ScriptPath
  ) + $ScriptArgs) -WindowStyle Hidden | Out-Null
}

# Cloudflare 隧道：没有 tunnel run 进程就交给常驻任务拉起（远端 ingress 固定 8804/8805）。
$cf = @(Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -and $_.CommandLine -like '*tunnel*' -and $_.CommandLine -like '*run*' })
if ($cf.Count -eq 0) {
  Write-Log 'cloudflared down -> run task IHUI-Cloudflared-Run'
  Start-RunTaskOrDirect 'IHUI-Cloudflared-Run' (Join-Path $PSScriptRoot 'start-cloudflared.ps1')
} else {
  Write-Log "cloudflared ok pid=$($cf.ProcessId -join ',')"
}

# 8805 API
$apiPids = Get-ListenerPids 8805
if ($apiPids.Count -gt 0) {
  if (Test-Http 'http://127.0.0.1:8805/api/health') {
    Remove-Item -LiteralPath $ApiStartMarker -Force -ErrorAction SilentlyContinue
    Write-Log "api 8805 ok pid=$($apiPids -join ',')"
  } else {
    # 监听在但健康失败：可能是数据库恢复、构建占满 CPU 或事件循环短暂卡顿。
    # 2026-12-07 实测：一次健康超时就把 8805 停掉，反而把整站打成 5 分钟 502。
    # 这里只记录、不杀；端口掉线才走下面的拉起逻辑。
    Write-Log "api 8805 listening but health failed pid=$($apiPids -join ',') (keep, no kill)"
  }
} else {
  if (Test-StartCooling $ApiStartMarker 360) {
    Write-Log 'api 8805 down but start marker recent (<6m) -> wait, no duplicate start'
  } else {
    Set-Content -LiteralPath $ApiStartMarker -Value (Get-Date -Format o) -Encoding UTF8
    Write-Log 'api 8805 down -> run task IHUI-API-8805-Run'
    Start-RunTaskOrDirect 'IHUI-API-8805-Run' (Join-Path $PSScriptRoot 'start-api-8805.ps1') 8805
  }
}

# 8804 Web
$webPids = Get-ListenerPids 8804
if ($webPids.Count -gt 0) {
  if (Test-Http 'http://127.0.0.1:8804/login') {
    Write-Log "web 8804 ok pid=$($webPids -join ',')"
  } else {
    # 8804 健康检查走 /login，会间接触发 API；API 抖动时很容易 6 秒超时。
    # 这里绝不能因为一次探针超时就把正在服务的 Web 杀掉（2026-12-07 实测：
    # 每分钟杀一次，公网一直命中旧缓存/502）。只记录，交给端口级自愈。
    Write-Log "web 8804 listening but health failed pid=$($webPids -join ',') (keep, no kill)"
  }
} else {
  $manifest = Join-Path $Root 'apps\web\.next-prod\routes-manifest.json'
  if (-not (Test-Path -LiteralPath $manifest)) {
    Write-Log 'web 8804 skipped: .next-prod/routes-manifest.json missing'
  } else {
    Write-Log 'web 8804 down -> run task IHUI-Web-8804-Run'
    Start-RunTaskOrDirect 'IHUI-Web-8804-Run' (Join-Path $PSScriptRoot 'start-web-8804.ps1')
  }
}

# 8806 Web：当前公网入口。它和 8804 共用同一份 .next-prod，
# 但必须独立自愈；否则构建脚本只重启 8801、8806 挂了以后公网仍会 502。
$web6Pids = Get-ListenerPids 8806
if ($web6Pids.Count -gt 0) {
  if (Test-Http 'http://127.0.0.1:8806/vip') {
    Remove-Item -LiteralPath $Web6StartMarker -Force -ErrorAction SilentlyContinue
    Write-Log "web 8806 ok pid=$($web6Pids -join ',')"
  } else {
    # 公网首页是 SSR，数据库恢复期可能超过 6 秒；一次探针超时就杀进程
    # 会把刚起来的 8806 反复打断（2026-12-07 实测 15:33 / 15:34 两次 churn）。
    # 监听在就保留，只在端口真的掉线时拉起。
    Write-Log "web 8806 listening but health failed pid=$($web6Pids -join ',') (keep, no kill)"
  }
} else {
  $manifest = Join-Path $Root 'apps\web\.next-prod\routes-manifest.json'
  if (-not (Test-Path -LiteralPath $manifest)) {
    Write-Log 'web 8806 skipped: .next-prod/routes-manifest.json missing'
  } elseif (Test-StartCooling $Web6StartMarker 180) {
    Write-Log 'web 8806 down but start marker recent (<3m) -> wait, no duplicate start'
  } else {
    Set-Content -LiteralPath $Web6StartMarker -Value (Get-Date -Format o) -Encoding UTF8
    Write-Log 'web 8806 down -> start direct'
    Start-RunTaskOrDirect 'IHUI-Web-8806-Run' (Join-Path $PSScriptRoot 'start-web-8804.ps1') 8806 @('-Port', '8806', '-ApiPort', '8805', '-OutLog', 'web-8806.out.log', '-ErrLog', 'web-8806.err.log')
  }
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
