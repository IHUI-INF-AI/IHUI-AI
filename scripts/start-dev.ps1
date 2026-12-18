# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#requires -Version 7
<#
.SYNOPSIS
  IHUI-AI 8 端 dev 服务启动器(根治 SIGINT 免疫)
.DESCRIPTION
  解决 自研 IDE / 终端关闭窗口时,前台运行的 pnpm dev 被外部 SIGINT
  (即 "Terminate batch job (Y/N)?") 反复中断的问题。

  核心机制:服务进程用 Start-Process 派生到隐藏 cmd.exe 窗口,日志重定向
  到 .ihui-agent/tmp/dev-logs/<name>.log,PID 写入 .ihui-agent/tmp/dev-logs/pids.json。
  关闭本脚本窗口不会级联关闭 dev server。

  用法:
    pwsh -File scripts/start-dev.ps1                       # 启动默认组 web+api
    pwsh -File scripts/start-dev.ps1 -Services web,api,ai-service
    pwsh -File scripts/start-dev.ps1 -All                  # 启动 8 端
    pwsh -File scripts/start-dev.ps1 -Foreground           # 前台模式(不推荐,会被 SIGINT)
    pwsh -File scripts/start-dev.ps1 -Status               # 查看运行状态
    pwsh -File scripts/start-dev.ps1 -Stop                 # 停止所有 start-dev 启动的服务
    pwsh -File scripts/start-dev.ps1 -Clean                # 清理所有 IHUI 端口 + 残留 dev 进程
    pwsh -File scripts/start-dev.ps1 -Force                # 端口冲突时强制 kill 占用进程

  端口 + 命令注册表:scripts/dev-port-registry.json
  端口权威来源:docs/port-management.md(必须保持同步)
.NOTES
  要求 PowerShell 7+(pwsh)。项目内所有 .ps1 由 scripts/check-pwsh-version.mjs 守门,必须 `#requires -Version 7`;请勿用 Windows PowerShell 5.1 调用本脚本(否则会被 #requires 拒绝)。
#>

[CmdletBinding()]
param(
  [string[]]$Services,
  [switch]$All,
  [switch]$Default,
  [switch]$Desktop,
  [switch]$Foreground,
  [switch]$Status,
  [switch]$Stop,
  [switch]$Clean,
  [switch]$Force,
  [switch]$Fast,
  [switch]$Help
)

$ErrorActionPreference = 'Stop'

# 2026-08-26 修复:兼容 `pwsh -File ... -Services web,api,ai-service` 传参。
# pwsh -File 的 CLI 解析把 "web,api,ai-service" 当作单个字符串传给 [string[]]。
# (PowerShell 交互式下逗号会被解析为数组,但 -File 原生调用不会)。
# 这里展开逗号分隔 + 去空白 + 去空,保证文档示例用法真实可用。
$Services = @(
  $Services | ForEach-Object { $_ -split ',' } |
    ForEach-Object { $_.Trim() } |
    Where-Object { $_ }
)

# ============================================================
# 路径常量
# ============================================================
$ScriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = (Resolve-Path (Join-Path $ScriptRoot '..')).Path
$RegistryPath = Join-Path $ScriptRoot 'dev-port-registry.json'
$LogDir = Join-Path $RepoRoot '.ihui-agent\tmp\dev-logs'
$PidFile = Join-Path $LogDir 'pids.json'

# ============================================================
# 函数:Write-* 颜色输出
# ============================================================
function Write-Info([string]$msg) { Write-Host "  [INFO]  $msg" -ForegroundColor Cyan }
function Write-Ok([string]$msg)   { Write-Host "  [OK]    $msg" -ForegroundColor Green }
function Write-Warn([string]$msg) { Write-Host "  [WARN]  $msg" -ForegroundColor Yellow }
function Write-Err([string]$msg)  { Write-Host "  [ERR]   $msg" -ForegroundColor Red }
function Write-Hdr([string]$msg)  {
  Write-Host ''
  Write-Host ('=' * 70) -ForegroundColor DarkGray
  Write-Host "  $msg" -ForegroundColor White
  Write-Host ('=' * 70) -ForegroundColor DarkGray
}

# ============================================================
# 函数:加载注册表
# ============================================================
function Get-ServiceRegistry {
  if (-not (Test-Path $RegistryPath)) {
    throw "注册表不存在: $RegistryPath"
  }
  $raw = Get-Content -Raw -Path $RegistryPath -Encoding UTF8
  try {
    $json = $raw | ConvertFrom-Json
  } catch {
    throw "注册表 JSON 解析失败: $($_.Exception.Message)"
  }
  return $json
}

# ============================================================
# 函数:读取 / 写入 PID 文件
# ============================================================
function Get-PidMap {
  if (-not (Test-Path $PidFile)) { return @{} }
  try {
    $content = Get-Content -Raw -Path $PidFile -Encoding UTF8
    if ([string]::IsNullOrWhiteSpace($content)) { return @{} }
    $obj = $content | ConvertFrom-Json
    $map = @{}
    foreach ($prop in $obj.PSObject.Properties) {
      $map[$prop.Name] = $prop.Value
    }
    return $map
  } catch {
    Write-Warn "PID 文件解析失败,忽略: $PidFile"
    return @{}
  }
}

function Save-PidMap([hashtable]$map) {
  if (-not (Test-Path $LogDir)) {
    New-Item -ItemType Directory -Path $LogDir -Force | Out-Null
  }
  $map | ConvertTo-Json -Depth 5 | Set-Content -Path $PidFile -Encoding UTF8
}

function Remove-PidEntry([string]$name) {
  $map = Get-PidMap
  if ($map.ContainsKey($name)) {
    $map.Remove($name)
    Save-PidMap $map
  }
}

# ============================================================
# 函数:检测端口是否被占用
# ============================================================
# 2026-12-06:部分机器没有 NetTCPIP 模块,Get-NetTCPConnection 不可用。
# 端口检测改为“优先 cmdlet,缺失时回退 netstat”,不改变原有启动/停止语义。
# 2026-12-15:同一端口可能有**多个**进程同时监听(Windows 允许 SO_REUSEADDR 重复绑定),
# 旧实现只取第一个 owner 就把这件事抹掉了 —— 实测 8801 上同时挂着两个 next dev,
# 其中一个在系统会话(Session 0)里跑旧代码,请求打过去页面就一直是旧文案,
# 排查时被误判成"turbopack 缓存没刷新"。这里保留全量 owner,供 -Status 报出来。
function Get-ListeningOwners([int]$port) {
  $owners = @()
  if (Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue) {
    $conn = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    if ($conn) {
      $owners = @($conn | ForEach-Object { [int]$_.OwningProcess } | Where-Object { $_ -gt 0 })
    }
  } else {
    $lines = netstat -ano | Select-String -Pattern ":$port\s+.*LISTENING"
    foreach ($line in $lines) {
      $parts = ($line.Line -split '\s+') | Where-Object { $_ }
      if ($parts.Count -lt 5) { continue }
      $owner = 0
      if ([int]::TryParse([string]$parts[-1], [ref]$owner) -and $owner -gt 0) { $owners += $owner }
    }
  }
  return @($owners | Sort-Object -Unique)
}

function Get-ListeningOwner([int]$port) {
  $owners = @(Get-ListeningOwners $port)
  if ($owners.Count -eq 0) { return $null }
  return [int]$owners[0]
}

function Test-PortInUse([int]$port) {
  return ($null -ne (Get-ListeningOwner $port))
}

function Get-PortOwner([int]$port) {
  return (Get-ListeningOwner $port)
}

# ============================================================
# 函数:检测进程是否还活着
# ============================================================
function Test-PidAlive([int]$procId) {
  if ($procId -le 0) { return $false }
  $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
  return ($null -ne $p -and -not $p.HasExited)
}

# ============================================================
# 函数:检测服务是否已由 dev-stack 托管
# 2026-11-14 API 周期性卡死事故:另一会话用 run-start-dev -Force 又拉了一条
# node --watch 链,与 dev-stack 抢 8802,产生 EADDRINUSE 与冷启动空窗。
# dev-stack 把受管服务的 PID 写在 .tmp-sync/dev-stack-<name>.pid;只有
# "PID 存活且(端口未监听或监听者正是该 PID)"才认定托管,避免陈旧 pid 文件误判。
# ============================================================
function Get-DevStackManagedPid([string]$name, [int]$port) {
  $pidFile = Join-Path $RepoRoot ".tmp-sync\dev-stack-$name.pid"
  if (-not (Test-Path $pidFile)) { return $null }
  try {
    $raw = (Get-Content -Raw -Path $pidFile -Encoding UTF8).Trim()
    if (-not $raw) { return $null }
    $managedPid = [int]$raw
  } catch {
    return $null
  }
  if (-not (Test-PidAlive $managedPid)) { return $null }
  $owner = Get-PortOwner $port
  if ($owner -and $owner -ne $managedPid) { return $null }
  return $managedPid
}

# ============================================================
# 函数:通过 HTTP 探活
# 2026-08-07 修复:默认超时 3s → 10s。api/ai-service 冷启动首次响应
# (tsx 编译 + DB 连接 + provider 探活)常超 2s,探针超时短会误判 FAIL
# ("模型连接失败/任务列表加载失败"排查链中的自检误报根因)。
# ============================================================
function Test-HealthUrl([string]$url, [int]$timeoutSec = 10) {
  # 2026-12-15：本机 8801/8802 前面挂着端口转发（见 Get-PortForwardMap），偶发一次
  # ECONNRESET 就足以让单次探测判成「服务挂了」—— 实测同一条 api 在 -Status 里
  # 报 NO-RESP，紧接着手工探 200（几十毫秒内交替）。结论性读数必须探两次：
  # 第一次失败隔 400ms 再探一次，只有连续失败才判不健康。
  for ($attempt = 1; $attempt -le 2; $attempt++) {
    try {
      $resp = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec $timeoutSec -ErrorAction Stop
      return ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 500)
    } catch {
      if ($attempt -eq 2) { return $false }
      Start-Sleep -Milliseconds 400
    }
  }
  return $false
}

# 读健康响应里的 service 标识（2026-12-15 立）。
# 为什么要它：端口"UP + HTTP 200"不代表**跑的是这个服务**。本机实测 mobile-rn 的
# 8805 上返回的是 `{"service":"@ihui/api"}` —— api 被起在了 mobile-rn 的端口上，
# mobile-rn 自己根本没起，但旧读数只报 UP，看起来一切正常。把服务标识打在行尾，
# 一眼就能看出"这个端口上的不是它"。
function Get-HealthServiceTag([string]$url, [int]$timeoutSec = 5) {
  try {
    $resp = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec $timeoutSec -ErrorAction Stop
    $m = [regex]::Match([string]$resp.Content, '"service"\s*:\s*"([^"]+)"')
    if ($m.Success) { return $m.Groups[1].Value }
  } catch {
    return ''
  }
  return ''
}

# ============================================================
# 函数:进程守卫(2026-11-21 立,治"共享端口假绿")
# registry 里带 processName 的服务(desktop),它的 port/health 是**别人的**(共享 web 的
# 8801)—— 只看 HTTP 200 就等于"web 在跑"冒充"desktop 在跑",失败也报 PASS。
# 这类服务的"真活着"由本函数判定:目标进程必须在。取不到进程名 ⇒ 不参与判定(不影响
# 其他服务的既有语义)。
# ============================================================
function Test-ProcessGuard([string]$processName) {
  if ([string]::IsNullOrEmpty($processName)) { return $true }
  return [bool](Get-Process -Name $processName -ErrorAction SilentlyContinue)
}

# ============================================================
# 函数:健康检查(带超时轮询)
# ============================================================
function Wait-Healthy([string]$name, [int]$port, [string]$healthUrl, [int]$timeoutSec) {
  if ($timeoutSec -le 0) { return $true }
  Write-Info "$name 等待健康检查(最多 ${timeoutSec}s)..."

  $deadline = (Get-Date).AddSeconds($timeoutSec)
  while ((Get-Date) -lt $deadline) {
    # 端口先开
    if (Test-PortInUse $port) {
      # HTTP 健康检查(可选)
      if ([string]::IsNullOrEmpty($healthUrl)) {
        return $true
      }
      if (Test-HealthUrl $healthUrl 10) {
        return $true
      }
    }
    Start-Sleep -Seconds 1
  }
  return $false
}

# ============================================================
# 函数:杀进程树
# ============================================================
function Stop-ProcessTree([int]$procId, [string]$label) {
  if (-not (Test-PidAlive $procId)) { return $true }
  $output = & taskkill /F /T /PID $procId 2>&1
  Write-Info "taskkill $label PID=$procId : $output"
  Start-Sleep -Milliseconds 500
  return (-not (Test-PidAlive $procId))
}

# ============================================================
# 函数:停止单个服务
# ============================================================
function Stop-ServiceProcess([string]$name) {
  $map = Get-PidMap
  if (-not $map.ContainsKey($name)) {
    Write-Warn "$name 未在 PID 注册表中"
    return
  }
  $entry = $map[$name]
  $procId = [int]$entry.pid
  Write-Info "停止 $name (PID=$procId, port=$($entry.port))"
  if (Stop-ProcessTree $procId $name) {
    Write-Ok "$name 已停止"
  } else {
    Write-Warn "$name 进程仍存活,请手动检查"
  }
  Remove-PidEntry $name
}

# ============================================================
# 函数:启动单个服务(后台 / 前台)
# ============================================================
function Start-ServiceProcess {
  param(
    [string]$Name,
    [string]$Cmd,
    [string[]]$ScriptArgs,
    [string]$Cwd,
    [int]$Port,
    [string]$HealthUrl,
    [string]$ReusePortOf,
    [int]$TimeoutSec,
    [bool]$IsForeground,
    [bool]$SkipHealth
  )

  Write-Hdr "启动 $Name"

  # 0. 单链路守卫:dev-stack(watchdog/dev-with-warmup)已托管本服务时,绝不再拉第二条链。
  #    -Force 也不越过:Force 的语义只是"杀掉非受管的外部端口占用者",重复拉起
  #    会与 dev-stack 抢同一端口(node --watch 子进程 EADDRINUSE 崩溃/重启),
  #    造成周期性不可用。需要本脚本接管时,先停止 dev-with-warmup/dev-stack。
  $devStackPid = Get-DevStackManagedPid -name $Name -port $Port
  if ($devStackPid) {
    Write-Warn "$Name 已由 dev-stack 托管(PID=$devStackPid, port=$Port)⇒ 跳过,不重复拉起。"
    Write-Host "       -Force 不覆盖此判定(重复拉起会抢端口并造成 API 周期性不可用)。" -ForegroundColor DarkGray
    Write-Host "       如需本脚本接管:先停止 dev-with-warmup / dev-stack,再运行。" -ForegroundColor DarkGray
    return $true
  }

  # 1a. 端口转发感知(2026-12-15 立)。
  #     本机 8802 上挂着一条 netsh portproxy 规则(8802 → 8805),真正的 api 只能跑在 8805。
  #     旧行为是拿 8802 判冲突 → 报 EADDRINUSE 中止,于是 api 长期以"没人管"的游离进程
  #     跑在 8805 上:改代码不重载、限流被打满也没人看得见。删转发规则要管理员,不是每次
  #     都能做;能自动落位就别让人肉记着。落位时把 PORT 注入子进程,健康探测仍打注册端口
  #     (经转发照常通),对外行为不变。
  $launchPort = $Port
  if (-not $ReusePortOf) {
    $forwardMap = Get-PortForwardMap
    if ($forwardMap.ContainsKey([int]$Port)) {
      $forwardHostPort = [string]$forwardMap[[int]$Port]
      $forwardTarget = [int]($forwardHostPort.Split(':')[-1])
      if ($forwardTarget -gt 0 -and $forwardTarget -ne [int]$Port) {
        $launchPort = $forwardTarget
        Write-Ok "端口 $Port 被端口转发规则占用(→ $launchPort)⇒ $Name 实际起在 $launchPort,对外仍走 $Port"
      }
    }
  }

  # 1. 端口冲突检测
  # 共享端口(reusePortOf):desktop 的 8801 不是它自己的端口 —— tauri 不自占端口,
  # devUrl 指向共享 web(registry: reusePortOf="web")。共享方已 UP ⇒ 复用,不判冲突、
  # 不 kill(§0.12 铁律:多会话复用同一套 dev server;再拉一份 next dev 会撞端口并把
  # tauri 拖死在等 devUrl)。共享方 DOWN ⇒ 落到下面的常规判定(beforeDevCommand 会自起)。
  $reusePort = 0
  if ($ReusePortOf) {
    $reuseSvc = $registry.services.$ReusePortOf
    if ($null -ne $reuseSvc) { $reusePort = [int]$reuseSvc.port }
  }
  if ($ReusePortOf -and $reusePort -gt 0 -and $reusePort -eq $Port -and (Test-PortInUse $reusePort)) {
    Write-Ok "端口 $Port 已由 $ReusePortOf 占用 ⇒ $Name 复用之(不再重复拉起该端口上的服务)"
  } elseif (Test-PortInUse $launchPort) {
    # 端口上可能有多个监听者（Windows 允许重复绑定）。旧实现只 kill 第一个，
    # 剩下的那个继续吃请求，于是"重启了但页面还是旧的"。这里逐个清，清不掉就中止启动。
    $owners = @(Get-ListeningOwners $launchPort)
    $ownerLabel = if ($owners.Count -gt 0) { $owners -join ',' } else { [string](Get-PortOwner $launchPort) }
    if ($Force) {
      Write-Warn "端口 $launchPort 被 $($owners.Count) 个进程占用(PID=$ownerLabel),-Force 模式逐个 kill"
      foreach ($one in $owners) {
        if ($one -gt 0) { Stop-ProcessTree $one "$Name 旧进程" | Out-Null }
      }
      Start-Sleep -Seconds 2
      if (Test-PortInUse $launchPort) {
        $still = (@(Get-ListeningOwners $launchPort)) -join ','
        Write-Err "端口 $launchPort 仍被占用(PID=$still),启动已中止 —— 再起一个只会让两个实例抢同一端口。"
        Write-Host "       系统会话(SessionId=0)里的进程需要管理员权限:以管理员身份执行 Stop-Process -Id <pid> -Force" -ForegroundColor DarkGray
        return $false
      }
    } else {
      Write-Err "端口 $launchPort 已被占用(PID=$ownerLabel)。"
      Write-Host "       选项:" -ForegroundColor DarkGray
      Write-Host "       1) 重新运行带 -Force 自动 kill 占用进程" -ForegroundColor DarkGray
      Write-Host "       2) 手动跑:pwsh -File scripts/start-dev.ps1 -Clean" -ForegroundColor DarkGray
      Write-Host "       3) 跳过该服务:$Name" -ForegroundColor DarkGray
      return $false
    }
  }

  # 1b. 运行时解析:ai-service 的声明式 cmd 是 uv,但 uv 只存在于第三方运行时目录、
  #     不在系统 PATH(2026-12-05 实测:pnpm dev 起 ai-service 必报「'uv' 不是内部或外部命令」)。
  #     venv python -m uvicorn 是等价入口(项目自带 .venv 含完整依赖),且不依赖 uv;
  #     解析顺序与 scripts/ensure-ai-service-residency.mjs 的 pickRuntime 一致:venv 优先。
  if ($Name -eq 'ai-service') {
    $venvPy = Join-Path $Cwd '.venv\Scripts\python.exe'
    if (Test-Path -LiteralPath $venvPy) {
      $Cmd = $venvPy
      # 2026-12-15：uvicorn 的 reloader 在无控制台的后台会话里重启子进程时会
      # os.kill(pid, CTRL_C_EVENT) 失败（OSError [WinError 6] 句柄无效），
      # 表现是 ai-service 起了又立刻退、状态里永远是 DOWN。本脚本一律静默后台拉起，
      # 所以默认不带 --reload；前台调样式要热重载时设 IHUI_DEV_ALLOW_RELOAD=1。
      $reloadArgs = @()
      if ($env:IHUI_DEV_ALLOW_RELOAD -eq '1') {
        $reloadArgs = @('--reload')
        Write-Info "$Name 已按 IHUI_DEV_ALLOW_RELOAD=1 打开热重载（仅前台会话可用）"
      }
      $ScriptArgs = @('-m', 'uvicorn', 'app.main:app') + $reloadArgs + @('--host', '0.0.0.0', '--port', [string]$Port)
      Write-Info "$Name 运行时:venv python(绕开 PATH 中的 uv 依赖)"
    }
  }

  # 2. 拼 cmd 行(pnpm 在 Windows 是 .cmd shim,Start-Process 调 pnpm.exe
  #    会报 "%1 is not a valid Win32 application"。用 cmd.exe /c 包装最稳。)
  $argList = $ScriptArgs | ForEach-Object {
    if ($_ -match '\s') { '"' + $_ + '"' } else { $_ }
  }
  # 2026-10-09 根治:dev 服务一律不需要 stdin,显式接 NUL。
  # 背景(当日实证):tsx watch 在 stdin 无绑定的隐藏窗口 / 管道 stdio 环境下
  # 会静默挂起(零日志、不监听);本仓另有「Node 子进程 stdin 管道 EBUSY」病灶族。
  # < NUL 让整条 pnpm→node 子进程链的 stdin 落到设备空端,斩断该族病根。
  # 端口转发落位时子进程必须知道真实监听端口(api 读 process.env.PORT),否则它还会去抢注册端口。
  $envPrefix = ''
  if ($launchPort -ne $Port) { $envPrefix = "set PORT=$launchPort && " }
  $cmdLine = $envPrefix + "$Cmd " + ($argList -join ' ') + ' < NUL'

  # 3. 准备日志
  if (-not (Test-Path $LogDir)) {
    New-Item -ItemType Directory -Path $LogDir -Force | Out-Null
  }
  $logPath = Join-Path $LogDir "$Name.log"
  $errPath = Join-Path $LogDir "$Name.log.err"

  if ($IsForeground) {
    # 前台模式:在当前终端跑,会被外部 SIGINT 影响(不推荐)
    Write-Warn "前台模式:本窗口关闭/外部 SIGINT 会中断 $Name"
    Write-Info "$Name → $cmdLine (cwd: $Cwd)"
    Write-Host ''
    Push-Location $Cwd
    try {
      & cmd.exe /c $cmdLine
    } finally {
      Pop-Location
    }
    return $true
  }

  # 4. 后台模式(默认,SIGINT 免疫)
  Write-Info "后台启动 $Name → $logPath"
  Write-Info "  cmd: cmd.exe /c $cmdLine"
  Write-Info "  cwd: $Cwd"

  $procId = $null
  $spawnTier = 'start-process'

  # 通道 1(首选,宿主退出免疫):WMI Win32_Process.Create —— 父进程为 WmiPrvSE,
  # 天然在调用方作业树之外,宿主应用退出(JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE)
  # 杀不到服务(2026-10-09 实证:Start-Process 派生的服务随宿主重启全灭)。
  # 经 Start-Job + 20s 超时守卫执行:沙箱/受限会话里 CIM IPC 可能被 stall,
  # 超时即降级通道 2,绝不卡死启动链。stdin 已由 $cmdLine 尾部 `< NUL` 断开。
  try {
    $cmdFull = "$env:ComSpec /c `"cd /d `"$Cwd`" && ($cmdLine) >> `"$logPath`" 2>> `"$errPath`"`""
    $job = Start-Job -ScriptBlock {
      param($cmdFull)
      # 2026-11-27 实测(WMI 派生禁窗口径,本机取样):CreateFlags 是 STARTUPINFO.dwFlags,不是
      # CreateProcess 创建标志 —— 填 CREATE_NO_WINDOW(0x08000000) 会让 Invoke-CimMethod 返回 21(进程起不来);
      # 且 ShowWindow 必须显式 [uint16]0:写成裸 0 时建出的是 SInt32,Create 抛"类型不匹配"
      # (旧写法一直在静默降级到通道 2,breakaway 从未生效)。[uint16]0 时 cmd.exe / node.exe
      # 的新控制台实测 visible=False。**不要在这里加 CreateFlags。**
      $startup = New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ ShowWindow = [uint16]0 }
      Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{
        CommandLine               = $cmdFull
        ProcessStartupInformation = $startup
      }
    } -ArgumentList $cmdFull
    if (Wait-Job $job -Timeout 20) {
      $createResult = Receive-Job $job
      if ($createResult -and $createResult.ReturnValue -eq 0 -and $createResult.ProcessId) {
        $procId = $createResult.ProcessId
        $spawnTier = 'wmi-breakaway'
      }
    } else {
      Stop-Job $job
      # WMI 通道超时了,但它可能**已经**把进程建出来 —— job 只是没来得及回传结果。
      # 直接降级会在同一端口再起一条链:Windows 允许重复绑定,两个实例同时 LISTEN,
      # 请求随机落到其中一个,于是"改了代码只生效一半、限流时有时无"(2026-12-15 实测:
      # 那个 Session 0 的幽灵监听者就是这么来的,排查被它带偏了两轮)。
      # 先给端口 6×500ms,若已监听就认定 WMI 其实成功,反查 pid 收编,不再降级。
      $latePid = 0
      for ($i = 0; $i -lt 6; $i++) {
        Start-Sleep -Milliseconds 500
        $latePid = [int](Get-PortOwner $launchPort)
        if ($latePid -gt 0) { break }
      }
      if ($latePid -gt 0) {
        $procId = $latePid
        $spawnTier = 'wmi-late'
        Write-Ok "WMI 迟到的进程已在端口 $launchPort 监听(PID=$latePid),不再降级起第二条链"
      } else {
        Write-Warn "WMI 通道 20s 超时(沙箱/受限会话),降级 Start-Process"
      }
    }
    Remove-Job $job -Force -ErrorAction SilentlyContinue
  } catch {
    Write-Warn "WMI 通道异常($($_.Exception.Message)),降级 Start-Process"
  }

  # 通道 2(降级):Start-Process。沙箱/受限会话里可用,但服务进程挂在调用方
  # 作业树内 —— 宿主应用退出会被连带杀掉(已知代价,重启宿主后需重跑 dev:safe)。
  if (-not $procId) {
    try {
      $proc = Start-Process -FilePath 'cmd.exe' `
        -ArgumentList @('/c', $cmdLine) `
        -WorkingDirectory $Cwd `
        -WindowStyle Hidden `
        -RedirectStandardOutput $logPath `
        -RedirectStandardError $errPath `
        -PassThru `
        -ErrorAction Stop
      $procId = $proc.Id
      $spawnTier = 'start-process'
    } catch {
      Write-Err "启动 $Name 失败:$($_.Exception.Message)"
      return $false
    }
  }

  Write-Ok "$Name 启动成功 PID=$procId (通道:$spawnTier)"

  # 4b. 双监听自检(2026-12-15):Windows 允许重复绑定,历史上因此积下过多套幽灵实例,
  # 请求随机落到旧代码上 —— 表现是"改了代码只生效一半""限流时有时无",极难自查。
  # 这里当场点名,不等事后排查。
  try {
    $listenerOwners = @(Get-ListeningOwners $launchPort)
    if ($listenerOwners.Count -gt 1) {
      Write-Warn "⚠ 端口 $launchPort 上有 $($listenerOwners.Count) 个监听者(PID=$($listenerOwners -join ',')) —— 请求会随机落到旧实例上,请用 -Force 重跑或逐个 Stop-Process 清掉多余的"
    }
  } catch {
    # 取不到监听者不影响启动
  }

  # 5. 写 PID 注册表
  $map = Get-PidMap
  $map[$Name] = @{
    pid        = $procId
    spawn_tier = $spawnTier
    port       = $Port
    health     = $HealthUrl
    log        = $logPath
    err        = $errPath
    started_at = (Get-Date).ToString('o')
  }
  Save-PidMap $map

  # 6. 健康检查(异步轮询,不阻塞其他服务启动)
  if ($SkipHealth) {
    Write-Info "$Name 跳过健康检查(由合并自检阶段统一探测)"
    return $true
  }
  if (Wait-Healthy $Name $Port $HealthUrl $TimeoutSec) {
    Write-Ok "$Name 健康(端口 $Port 监听中)"
  } else {
    Write-Warn "$Name 启动超时($TimeoutSec s),请检查日志:$logPath"
  }
  return $true
}

# ============================================================
# 函数:打印状态
# ============================================================
# 读 Windows 端口转发表（netsh interface portproxy，2026-12-15 立）。
# 为什么要它：本机 8802 的监听者是 svchost.exe —— 那是 portproxy 的转发宿主，
# 不是跑代码的服务进程（真实 api 在 8805）。旧 Status 把这种端口一律读成
# 「系统会话旧进程 ⇒ 代码改动不生效」，于是排查方向被带偏两整轮：
# 反复提权去 Stop-Process（svchost 拒绝访问）、反复怀疑 turbopack 缓存。
# 返回值：@(端口 → "目标host:目标port")，无转发时为空表。
function Get-PortForwardMap {
  $map = @{}
  try {
    $lines = netsh interface portproxy show v4tov4 2>$null
  } catch {
    return $map
  }
  foreach ($line in $lines) {
    if ($line -match '^\s*(\S+)\s+(\d+)\s+(\S+)\s+(\d+)\s*$') {
      $map[[int]$Matches[2]] = "$($Matches[3]):$($Matches[4])"
    }
  }
  return $map
}

function Show-Status {
  $registry = Get-ServiceRegistry
  Write-Hdr "IHUI-AI dev 服务状态"

  $map = Get-PidMap
  $multi = @()
  $sysSessions = @()
  $portForwards = Get-PortForwardMap
  $forwarded = @()
  foreach ($name in $registry.all) {
    $svc = $registry.services.$name
    $port = [int]$svc.port
    $health = $svc.health
    $procName = [string]$svc.processName
    $reuseOf = [string]$svc.reusePortOf
    $portInUse = Test-PortInUse $port
    # 共享端口服务(desktop):端口上跑的是别人的服务,UP/DOWN 必须按自己的进程判,
    # 否则 web 在跑就把 desktop 显示成 UP(2026-11-21 实报"双击启动不了"就是被这行假绿骗过)。
    if ($procName) { $portInUse = Test-ProcessGuard $procName }
    $pidInfo = ''
    if ($map.ContainsKey($name)) {
      $procId = [int]$map[$name].pid
      $alive = Test-PidAlive $procId
      if ($alive) {
        $pidInfo = "PID=$procId 存活"
      } else {
        # 注册表里的 pid 早没了、端口却活着：真实服务者是别人（2026-12-15 实测
        # 8801 被系统会话旧进程占着，这里却报「已死(僵尸)」，看着像该重启，
        # 重启只会再叠一个实例）。所以要说清"谁在服务"，别让人照着假读数动手。
        $realOwners = if ($portInUse -and -not $procName) { @(Get-ListeningOwners $port) } else { @() }
        $pidInfo = if ($realOwners.Count -ge 1) {
          "注册 PID=$procId 已不在，实际由 PID=$($realOwners -join ',') 提供服务"
        } else {
          "PID=$procId 已死(僵尸)"
        }
      }
    } elseif ($portInUse -and -not $procName) {
      $realOwners = @(Get-ListeningOwners $port)
      if ($realOwners.Count -ge 1) { $pidInfo = "未注册，实际 PID=$($realOwners -join ',')" }
    }
    $statusText = if ($portInUse) { 'UP' } else { 'DOWN' }
    $statusColor = if ($portInUse) { 'Green' } else { 'DarkGray' }
    $httpText = ''
    if ($portInUse -and -not [string]::IsNullOrEmpty($health)) {
      $ok = Test-HealthUrl $health 10
      $httpText = if ($ok) { ' / HTTP 200' } else { ' / HTTP NO-RESP' }
      # 端口上的服务可能不是注册表里那个（见 Get-HealthServiceTag 注释）。
      if ($ok) {
        $tag = Get-HealthServiceTag $health
        if ($tag) { $httpText += " ($tag)" }
      }
    }
    if ($reuseOf) { $httpText += " (port 共享自 $reuseOf)" }
    $pidText = if ($pidInfo) { "  [$pidInfo]" } else { '' }
    # 端口被多个进程同时监听时，UP/HTTP 200 是假绿：请求可能落在任意一个上，
    # 改完代码"页面不变"就是这么来的（2026-12-15 实测）。
    $shareText = ''
    # 单实例也可能假绿（2026-12-15 二次实测）：端口上就一个进程，但它跑在**系统会话**
    # （SessionId=0，提权/服务方式起的），对文件改动的热更新失效 —— 页面永远停在旧文案，
    # 重启别的实例还会被它抢回端口。这种"一个进程、UP、HTTP 200"在旧读数里完全看不出来，
    # 所以这里把会话归属一并报出来。
    $sessionText = ''
    $forwardText = ''
    if (-not $procName -and $portInUse) {
      $owners = @(Get-ListeningOwners $port)
      # 端口转发优先（原因见 Get-PortForwardMap 注释）：先认转发，再谈会话归属。
      # 转发端口的监听者是 svchost，说它「代码改动不生效」没错但没用 —— 它根本不跑代码，
      # 真正要盯的是转发目标端口上的那个进程。
      $fwdTarget = ''
      if ($portForwards.ContainsKey($port)) {
        $hostOwners = @($owners | Where-Object {
          $op = Get-Process -Id $_ -ErrorAction SilentlyContinue
          $op -and $op.ProcessName -eq 'svchost'
        })
        if ($hostOwners.Count -ge 1) { $fwdTarget = $portForwards[$port] }
      }
      if ($fwdTarget) {
        $fwdPort = ($fwdTarget -split ':')[-1]
        $forwardText = "  [端口转发 → $fwdTarget，真实服务在 $fwdPort，本端口不承载代码]"
        $statusColor = 'Yellow'
        $forwarded += [pscustomobject]@{ Name = $name; Port = $port; Target = $fwdTarget; TargetPort = $fwdPort }
      } else {
      $selfSession = (Get-Process -Id $PID -ErrorAction SilentlyContinue).SessionId
      if ($null -ne $selfSession -and $selfSession -ne 0) {
        $sysOwners = @($owners | Where-Object {
          $sp = Get-Process -Id $_ -ErrorAction SilentlyContinue
          $sp -and $sp.SessionId -eq 0
        })
        if ($sysOwners.Count -ge 1) {
          $sessionText = "  [系统会话进程: $($sysOwners -join ',')，代码改动不生效]"
          $statusColor = 'Yellow'
          $sysSessions += [pscustomobject]@{ Name = $name; Port = $port; Owners = $sysOwners }
        }
      }
      if ($owners.Count -gt 1) {
        $shareText = "  [端口被 $($owners.Count) 个进程分食: $($owners -join ',')]"
        $statusColor = 'Yellow'
        $multi += [pscustomobject]@{ Name = $name; Port = $port; Owners = $owners }
      }
      }
    }
    Write-Host ("  {0,-15} port {1,-5} {2}{3}{4}{5}{6}{7}" -f $name, $port, $statusText, $httpText, $pidText, $shareText, $sessionText, $forwardText) -ForegroundColor $statusColor
  }

  if ($multi.Count -gt 0) {
    Write-Host ''
    Write-Host '  ⚠ 上面标黄的服务，端口上有多个进程同时监听，请求会随机落到其中一个。' -ForegroundColor Yellow
    Write-Host '    表现：代码改了、进程也重启了，打开页面还是旧内容（很容易误判成编译缓存没刷新）。' -ForegroundColor Yellow
    Write-Host '    处置：先盘点这些 pid 各是谁：pwsh -File scripts/ops/kill-port-owners.ps1 -Port <端口>' -ForegroundColor Yellow
    Write-Host '          确认后加 -Apply 逐个结束（系统会话 SessionId=0 的进程需管理员身份运行）。' -ForegroundColor Yellow
  }

  if ($forwarded.Count -gt 0) {
    Write-Host ''
    Write-Host '  ⚠ 上面标黄的端口是 Windows 端口转发（netsh portproxy），不是服务本身。' -ForegroundColor Yellow
    Write-Host '    这种端口上的监听者是 svchost：它只做 TCP 中转，不跑代码。多这一跳还会在长连接/' -ForegroundColor Yellow
    Write-Host '    高并发下掐断连接，页面表现是 socket hang up / ECONNRESET（看着像后端挂了，其实没有）。' -ForegroundColor Yellow
    foreach ($f in $forwarded) {
      Write-Host "      $($f.Name) $($f.Port) → $($f.Target)（真实服务在 $($f.TargetPort)）" -ForegroundColor DarkGray
    }
    Write-Host '    处置：以管理员身份打开 PowerShell 删掉这条转发，再把服务直接起在被占用的那个端口上：' -ForegroundColor Yellow
    foreach ($f in $forwarded) {
      Write-Host "      netsh interface portproxy delete v4tov4 listenport=$($f.Port) listenaddress=127.0.0.1" -ForegroundColor Yellow
    }
  }

  if ($sysSessions.Count -gt 0) {
    Write-Host ''
    Write-Host '  ⚠ 上面标黄的端口，服务进程跑在系统会话（SessionId=0）。' -ForegroundColor Yellow
    Write-Host '    这种进程通常是提权/服务方式起的，对代码改动的热更新失效：改了代码、重启别的实例，' -ForegroundColor Yellow
    Write-Host '    页面仍然停在旧文案（很容易误判成代码没生效或缓存没刷新）。' -ForegroundColor Yellow
    Write-Host '    处置：以管理员身份打开 PowerShell 跑一次：' -ForegroundColor Yellow
    foreach ($s in $sysSessions) {
      Write-Host "      Stop-Process -Id $($s.Owners -join ',') -Force" -ForegroundColor Yellow
    }
    Write-Host '    然后重新 pwsh -File scripts/start-dev.ps1 -Services <服务名>（当前会话起的进程热更新正常）。' -ForegroundColor Yellow
  }

  Write-Host ''
  Write-Host "  PID 注册表: $PidFile" -ForegroundColor DarkGray
  Write-Host "  日志目录:   $LogDir" -ForegroundColor DarkGray

  # 2026-08-27:web Turbopack 缓存卫生提示(预防缓存膨胀 → dev 高内存/CPU)。
  # 缓存由 apps/web 的 dev 启动器(scripts/dev-with-warmup.mjs,拿到 dev 锁之后)自动治理,超 8GB 启动时清;
  # 此处仅作诊断辅助,一眼看出当前缓存是否已逼近阈值。
  $nextCache = Join-Path $RepoRoot 'apps\web\.next\dev\cache\turbopack'
  if (Test-Path $nextCache) {
    $cacheMB = [math]::Round((Get-ChildItem $nextCache -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum / 1MB, 0)
    if ($cacheMB -gt 8192) {
      Write-Host "  web turbopack 缓存: $cacheMB MB ⚠ 超 8GB(重启 web 时自动清理)" -ForegroundColor Yellow
      # 2026-12-15:实测踩过这个坑 —— 缓存 12GB 时改了代码、页面却整页旧文案,
      # 单看 -Status 只是一行黄字,不点破就容易被误判成"代码没生效"。把解法写成能直接抄的命令。
      Write-Host "    改了代码页面却一直是旧样子时,先重启 web 让缓存重建(会顺带清掉超阈值的缓存):" -ForegroundColor Yellow
      Write-Host "      pwsh -File scripts/start-dev.ps1 -Services web -Stop; pwsh -File scripts/start-dev.ps1 -Services web" -ForegroundColor DarkGray
    } else {
      Write-Host "  web turbopack 缓存: $cacheMB MB (阈值 8GB,启动时自动清理)" -ForegroundColor DarkGray
    }
  } else {
    Write-Host "  web turbopack 缓存: 无(首次 dev 启动时生成)" -ForegroundColor DarkGray
  }
}

# ============================================================
# 函数:停止所有 start-dev 启动的服务
# ============================================================
function Stop-AllServices {
  Write-Hdr "停止 start-dev 启动的所有服务"
  $map = Get-PidMap
  if ($map.Count -eq 0) {
    Write-Warn "PID 注册表为空,无服务可停"
    return
  }
  foreach ($name in @($map.Keys)) {
    Stop-ServiceProcess $name
  }
  Write-Ok "所有服务已停止"
}

# ============================================================
# 函数:清理端口 + 残留 dev 进程
# ============================================================
function Invoke-Cleanup {
  Write-Hdr "清理 IHUI dev 端口 + 残留 dev 进程"
  $registry = Get-ServiceRegistry

  # 1. 杀所有注册端口
  foreach ($name in $registry.all) {
    $svc = $registry.services.$name
    $port = [int]$svc.port
    $owner = Get-PortOwner $port
    if ($owner) {
      Write-Info "端口 $port ($name) 被 PID=$owner 占用,kill"
      Stop-ProcessTree $owner "$name 残留" | Out-Null
    } else {
      Write-Info "端口 $port ($name) free"
    }
  }

  # 2. 清 PID 注册表
  $map = Get-PidMap
  foreach ($name in @($map.Keys)) {
    $procId = [int]$map[$name].pid
    if (Test-PidAlive $procId) {
      Stop-ProcessTree $procId "$name 残留" | Out-Null
    }
    $map.Remove($name)
  }
  Save-PidMap $map

  # 3. 扫 IHUI 命令行残留(< 2 小时启动的 node.exe / python.exe)
  $cutoff = (Get-Date).AddHours(-2)
  $zombies = Get-Process -Name node, python -ErrorAction SilentlyContinue |
    Where-Object { $_.StartTime -gt $cutoff }
  $killed = 0
  foreach ($p in $zombies) {
    try {
      $cmd = (Get-CimInstance Win32_Process -Filter "ProcessId=$($p.Id)" -ErrorAction SilentlyContinue).CommandLine
      if ($cmd -and ($cmd -match 'apps[\\/]|@ihui[\\/]|next-server|tsx watch|uvicorn|fastapi')) {
        Stop-ProcessTree $p.Id "$($p.ProcessName) IHUI 残留" | Out-Null
        $killed++
      }
    } catch {}
  }
  Write-Ok "已清理 $killed 个 IHUI 残留 dev 进程"
}

# ============================================================
# 函数:显示帮助
# ============================================================
function Show-Help {
  Write-Hdr "start-dev.ps1 用法"
  Write-Host @"
  启动模式(默认后台模式,SIGINT 免疫):
    pwsh -File scripts/start-dev.ps1                        # 启动默认组 web+api+ai-service
    pwsh -File scripts/start-dev.ps1 -Services web,api,ai-service
    pwsh -File scripts/start-dev.ps1 -Desktop              # 桌面端:api+ai-service+desktop(desktop 复用共享 web 8801,cargo PATH 按当次实测注入)
    pwsh -File scripts/start-dev.ps1 -All                   # 启动全部 8 端(注意:含 desktop 时需先 -Stop 停掉 web,两者互斥)
    pwsh -File scripts/start-dev.ps1 -Foreground            # 前台(不推荐,会被 SIGINT 杀)

  管理命令:
    pwsh -File scripts/start-dev.ps1 -Status                # 查看 8 端运行状态
    pwsh -File scripts/start-dev.ps1 -Stop                  # 停止所有 start-dev 启动的服务
    pwsh -File scripts/start-dev.ps1 -Clean                 # 清理端口 + 残留 dev 进程

  其他:
    -Force   端口冲突时强制 kill 占用进程
    -Help    显示本帮助

  设计原理:
    - 后台模式:Start-Process 派生 cmd.exe 隐藏窗口 + 重定向 stdout/stderr 到日志
    - 关闭本终端不会级联关闭 dev server(SIGINT 只到本 PowerShell 进程)
    - PID 写入 .ihui-agent/tmp/dev-logs/pids.json(可手动清)
    - 日志:  .ihui-agent/tmp/dev-logs/<name>.log + <name>.log.err
    - 注册表: scripts/dev-port-registry.json(端口 + 命令)
"@
}

# ============================================================
# Main
# ============================================================

if ($Help) {
  Show-Help
  exit 0
}

if ($Status) {
  Show-Status
  exit 0
}

if ($Stop) {
  Stop-AllServices
  exit 0
}

if ($Clean) {
  Invoke-Cleanup
  exit 0
}

# ============================================================
# 启动前硬门禁:三端 env 一致性检查(JWT_SECRET / CREDENTIALS_ENCRYPTION_KEY)
# 2026-08-07 立:此前 env 漂移导致全站 401(任务列表/模型连接失败)反复出现,
# 任何不一致直接拒绝启动,绝不带病运行。
# ============================================================
function Invoke-EnvConsistencyGate {
  Write-Hdr "env 一致性门禁(三端 JWT_SECRET / CREDENTIALS_ENCRYPTION_KEY)"
  $node = Get-Command node -ErrorAction SilentlyContinue
  if (-not $node) {
    Write-Err "未找到 node,无法执行一致性门禁(scripts/check-dev-env-consistency.mjs),拒绝启动"
    return $false
  }
  $gateScript = Join-Path $RepoRoot 'scripts\check-dev-env-consistency.mjs'
  if (-not (Test-Path $gateScript)) {
    Write-Err "门禁脚本缺失: $gateScript,拒绝启动"
    return $false
  }
  $output = & node $gateScript 2>&1
  $exitCode = $LASTEXITCODE
  if ($exitCode -eq 0) {
    $output | ForEach-Object { Write-Host $_ }
    Write-Ok "env 一致性门禁通过"
    return $true
  }
  $output | ForEach-Object { Write-Host $_ }
  Write-Err "env 一致性门禁失败(exit=$exitCode):拒绝启动。请先修复 env 配置再重试。"
  return $false
}

# 启动流程
$registry = Get-ServiceRegistry

# 决定要启动的服务列表
$toStart = @()
if ($All) {
  $toStart = $registry.all
} elseif ($Services) {
  foreach ($s in $Services) {
    $s = $s.Trim()
    if ($s -notin $registry.all) {
      Write-Err "未知服务: $s(可选:$($registry.all -join ', '))"
      exit 1
    }
    $toStart += $s
  }
} elseif ($Desktop) {
  # 桌面端模式:desktop 复用共享 web(8801,见 registry reusePortOf),另起 api + ai-service 作后端;
  # 8801 未起时由 beforeDevCommand 自行派生 web dev。
  $toStart = @('api', 'ai-service', 'desktop')
} else {
  # 默认:registry.default
  $toStart = $registry.default
}

if ($toStart.Count -eq 0) {
  Write-Err "无服务可启动。请用 -Services <name> / -All / -Desktop"
  Show-Help
  exit 1
}

# desktop 与 web 可以同组启动(2026-11-21 起):desktop 复用共享 web 的 8801,
# 不再重复拉起 next dev,所以旧版"desktop 自带 web,与 web 互斥"的硬门已取消。
# 仍保留一条提醒:同组时若 8801 尚未就绪,desktop 的 beforeDevCommand 会补起 web,
# 与本脚本起的 web 争同一端口 —— 因此同组时请让 web 先起(Fast 模式并行发射时由
# next dev 的端口单例/dev 锁兜底,不会静默换端口)。
if ($toStart -contains 'desktop' -and $toStart -contains 'web') {
  Write-Info "desktop 与 web 同组:desktop 复用共享 web(8801);若 8801 未就绪,由 beforeDevCommand 补起。"
}

# Tauri 桌面端需要两样东西都在 PATH 上,**不是只有 cargo**:
#   (1) cargo —— 位置按当次实测取:Get-Command 解析到哪儿就用哪儿(本机实测
#       D:\caches\cargo\bin)。旧写法写死 %USERPROFILE%\.cargo\bin,该目录在本机
#       不存在 ⇒ 恒定 WARN 且 cargo 从未被注入(纯噪音,并让人误以为工具链缺失)。
#   (2) MSVC 工具链(提供 link.exe)—— 本脚本**不**注入,见下方只读诊断。
#       .cargo/config.toml 里 `linker = "link.exe"` 是裸名、按 PATH 解析,
#       所以"只有 cargo 也能编"是错的:linker 那一步会在 PATH 上被顶掉或干脆找不到。
if ($toStart -contains 'desktop') {
  # cargo 位置按**当次实测**取(§0/§5f:机器事实不得写死)。本机 cargo 在
  # D:\caches\cargo\bin 且在 PATH 上;旧判据写死的 %USERPROFILE%\.cargo\bin 在本机
  # 不存在 ⇒ 恒定 WARN + cargo 从未被注入(纯噪音,还会让人以为工具链缺失)。
  $cargoCmd = Get-Command cargo.exe -ErrorAction SilentlyContinue
  if ($cargoCmd) {
    $cargoBin = Split-Path -Parent $cargoCmd.Source
    if ($env:PATH -notlike "*$cargoBin*") {
      $env:PATH = "$cargoBin;$env:PATH"
      Write-Ok "已注入 cargo PATH: $cargoBin"
    } else {
      Write-Info "cargo 已在 PATH: $($cargoCmd.Source)"
    }
  } else {
    Write-Warn "PATH 上解析不到 cargo.exe,桌面端 Rust 编译将失败。请安装 Rust 工具链或把 cargo 所在目录加入 PATH。"
  }

  # ── 只读诊断:link.exe 是否会被非 MSVC 的同名程序遮蔽 ────────────────────────
  # 纯 Get-Command + 字符串比对,**不注入 PATH、不改任何变量、不调 vcvars**。
  # MSVC 环境注入的唯一真相源是 scripts/lib/msvc-env.mjs + scripts/desktop-build.mjs;
  # 在 .ps1 里再造一份 vcvars 调用就是第二份判据(§0.6),故这里只报不改。
  # 判据:能解析到 link.exe 但来源不在 \VC\Tools\MSVC\ 下 ⇒ 顶上来的不是 MSVC 链接器。
  #
  # **报什么由"desktop 实际怎么被拉起"决定,不由本 shell 的 PATH 单独决定**(否则必假红):
  # 本脚本自己不注入 MSVC ⇒ 这条读数**恒**是"被遮蔽",但如果 desktop 经由
  # `pnpm --filter @ihui/desktop dev|build`(package.json 的 dev/build 已改走 scripts/desktop-build.mjs)
  # 拉起,那次构建会自行注入,本条只是记录事实;只有 desktop 被指向裸 tauri/cargo 时才真的无路。
  $linkCmd = Get-Command link.exe -ErrorAction SilentlyContinue
  $shadowed = [bool]$linkCmd -and ($linkCmd.Source -notlike '*\VC\Tools\MSVC\*')
  if ($shadowed) {
    $desktopLaunch = (@($registry.services.desktop.cmd) + @($registry.services.desktop.args)) -join ' '
    # 走 pnpm --filter @ihui/desktop <script> ⇒ 经 package.json ⇒ 已被 wrapper 接管(注入在入口里)
    $viaWrapper = ($desktopLaunch -like '*@ihui/desktop*') -and ($desktopLaunch -notlike '*exec tauri*')
    if ($viaWrapper) {
      Write-Info "link.exe 解析到 $($linkCmd.Source)(不在 MSVC 目录)—— 本脚本不注入 MSVC;desktop 经 '$desktopLaunch' 拉起,由 scripts/desktop-build.mjs 自行注入,不受影响。"
      Write-Info "  仅当**裸跑** cargo build / tauri dev / tauri build 时才会撞上遮蔽(症状: link: missing operand after '\377\376')。"
    } else {
      Write-Warn "link.exe 解析到 $($linkCmd.Source),不在 MSVC 工具链目录(\VC\Tools\MSVC\)内 —— 这是 Git usr\bin 的 GNU coreutils link,正在遮蔽 MSVC 链接器。"
      Write-Warn "  desktop 的启动命令 '$desktopLaunch' **不经** scripts/desktop-build.mjs ⇒ 无处注入工具链,构建会在链接阶段失败(症状: link: missing operand after '\377\376')。"
      Write-Warn "  出路:把 dev-port-registry.json 的 desktop 指向 'pnpm --filter @ihui/desktop dev'(package.json 的 dev 已接注入),或在开发 shell 里先加载 vcvars/vsdevcmd;不要在本脚本里补 PATH。"
    }
  }
}

# 硬门禁:env 一致性(仅实际启动时执行,-Status/-Stop/-Clean 跳过;-Fast 也跳过以省 ~2s)
if (-not $Fast -and -not (Invoke-EnvConsistencyGate)) {
  exit 1
}
if ($Fast) {
  Write-Info "[Fast] 已跳过 env 一致性门禁"
}

Write-Hdr "IHUI-AI dev 启动器(后台模式,SIGINT 免疫)"
Write-Info "启动服务:$($toStart -join ', ')"
Write-Info "日志目录:  $LogDir"
Write-Info "PID 注册表:$PidFile"
Write-Info "前台模式:  $(if ($Foreground) { 'YES(不免疫)' } else { 'NO(免疫)' })"
Write-Info "快速模式:  $(if ($Fast) { 'YES(并行启动+合并自检)' } else { 'NO(串行)' })"

if ($Fast -and -not $Foreground) {
  # ============================================================
  # Fast 模式:并行发射所有服务,不做单服务阻塞式健康等待;
  # 由后面统一的合并自检阶段一次性探活。
  # 实测收益:三端 web+api+ai-service 启动耗时从串行 ~240s 上限
  # 压缩到 max(单服务启动) + 合并自检 60s 上限。
  # ============================================================
  # SkipHealth:$true 让 Start-ServiceProcess 发射后立即返回,
  # 串行 for 循环本身耗时已 <1s(仅 Start-Process + 写 pids.json)。
  foreach ($name in $toStart) {
    $svc = $registry.services.$name
    $ok = Start-ServiceProcess `
      -Name $name `
      -Cmd $svc.cmd `
      -ScriptArgs $svc.args `
      -Cwd (Join-Path $RepoRoot $svc.cwd) `
      -Port ([int]$svc.port) `
      -HealthUrl $svc.health `
      -ReusePortOf ([string]$svc.reusePortOf) `
      -TimeoutSec ([int]$svc.timeout_sec) `
      -IsForeground:$false `
      -SkipHealth:$true
    if (-not $ok) { Write-Warn "$name 启动失败" }
  }
}
else {
  foreach ($name in $toStart) {
    $svc = $registry.services.$name
    Start-ServiceProcess `
      -Name $name `
      -Cmd $svc.cmd `
      -ScriptArgs $svc.args `
      -Cwd (Join-Path $RepoRoot $svc.cwd) `
      -Port ([int]$svc.port) `
      -HealthUrl $svc.health `
      -ReusePortOf ([string]$svc.reusePortOf) `
      -TimeoutSec ([int]$svc.timeout_sec) `
      -IsForeground:([bool]$Foreground)
  }
}

Write-Hdr "完成"
Write-Info "查看状态:pwsh -File scripts/start-dev.ps1 -Status"
Write-Info "停止服务:pwsh -File scripts/start-dev.ps1 -Stop"
Write-Info "查看日志:$LogDir"
Write-Info "浏览器:" -NoNewline
foreach ($name in $toStart) {
  $svc = $registry.services.$name
  if ($svc.health) {
    Write-Host " $($svc.health)" -NoNewline -ForegroundColor Cyan
  }
}
Write-Host ''

# ============================================================
# 启动后端到端自检(2026-08-07 立):所有已启动服务做 HTTP 实测,
# 不再只信启动器的健康检查(api/ai-service 编译慢常报超时误判)。
# 每个服务独立等待其 registry timeout_sec(不统一窗口,慢服务给足时间)。
# 任一服务超时不响应 → 打印红色 FAIL + 日志提示,但仍保留进程排查。
# ============================================================
Write-Hdr "端到端自检(HTTP 实测,按服务独立等待)"

# ============================================================
# 自检阶段:
#   - 默认(串行):每个服务独立窗口等待其 timeout_sec,慢服务给足时间
#   - -Fast(合并并行):全部服务放进一个统一窗口(取最大 timeout_sec,
#     上限 60s 以免拖慢日常启动),每轮循环并行探测所有未就绪服务,
#     任一服务的 HTTP 探活耗时不再相加;全部 PASS 立即退出。
# ============================================================
$healthTargets = foreach ($name in $toStart) {
  $svc = $registry.services.$name
  if (-not $svc.health) { continue }
  # 共享端口服务(desktop)不参与 HTTP 自检:它的 health 是共享 web 的地址,HTTP 200
  # 只证明 web 活着;而它自己何时"活"取决于 Rust 编译(冷启动实测 ~3 分钟,远超
  # Fast 的 90s 窗口)——放进来要么假绿(原病灶),要么假红。真判定交给进程 + 窗口,
  # 由入口脚本(启动桌面端.ps1)轮询 MainWindowHandle 完成,本脚本只报当前事实。
  if ($svc.processName) { continue }
  [pscustomobject]@{
    Name    = $name
    Port    = [int]$svc.port
    Health  = $svc.health
    Process = [string]$svc.processName
    Timeout = [int]$svc.timeout_sec
    Ok      = $false
  }
}
$skipTargets = @()
foreach ($name in $toStart) {
  $svc = $registry.services.$name
  if (-not $svc.health) {
    $skipTargets += [pscustomobject]@{ Name = $name; Port = [int]$svc.port }
  }
}
foreach ($s in $skipTargets) {
  Write-Host "  {0,-15} port {1,-5} SKIP(无 HTTP 探针)" -f $s.Name, $s.Port -ForegroundColor DarkGray
}

# 共享端口服务:只报当前进程事实,不参与 PASS/FAIL(编译期不该被记成失败,也不该因
# 共享端口的 HTTP 200 被记成通过)。
$procTargets = @(foreach ($name in $toStart) {
    $svc = $registry.services.$name
    if (-not $svc.processName) { continue }
    [pscustomobject]@{ Name = $name; Port = [int]$svc.port; Process = [string]$svc.processName; Health = [string]$svc.health }
  })
foreach ($s in $procTargets) {
  $proc = Get-Process -Name $s.Process -ErrorAction SilentlyContinue | Select-Object -First 1
  $state = if ($proc) {
    if ($proc.MainWindowHandle -ne 0) { "窗口已显示,pid=$($proc.Id)" } else { "进程已起,窗口待出现,pid=$($proc.Id)" }
  } else { '进程尚未出现(Rust 编译中或已失败,见日志)' }
  $line = "  {0,-15} port {1,-5} SKIP(共享端口,按进程判;{2})" -f $s.Name, $s.Port, $state
  Write-Host $line -ForegroundColor DarkGray
}

if ($Fast) {
  # 合并窗口 90s 硬上限:日常冷启动三端 ~10-20s 就绪,90s 已足够宽裕;
  # 超过视为异常直接 FAIL 出日志,比默认模式串行等 240s 更快发现异常。
  $window = 90
  $deadline = (Get-Date).AddSeconds($window)
  while ((Get-Date) -lt $deadline) {
    $pending = @($healthTargets | Where-Object { -not $_.Ok })
    if ($pending.Count -eq 0) { break }
    $probes = foreach ($p in $pending) {
      $p.Name, ((Test-HealthUrl $p.Health 5) -and (Test-ProcessGuard $p.Process))
    }
    for ($i = 0; $i -lt $pending.Count; $i++) {
      if ($probes[$i * 2 + 1]) { $pending[$i].Ok = $true }
    }
    Start-Sleep -Milliseconds 500
  }
}
else {
  foreach ($t in $healthTargets) {
    $svcDeadline = (Get-Date).AddSeconds($t.Timeout)
    while ((Get-Date) -lt $svcDeadline) {
      if ((Test-HealthUrl $t.Health 10) -and (Test-ProcessGuard $t.Process)) { $t.Ok = $true; break }
      Start-Sleep -Milliseconds 1000
    }
  }
}

foreach ($t in $healthTargets) {
  # 共享端口服务(desktop)的 HTTP 面已经是"别人的",PASS 只是必要条件;
  # 真活着由进程判,进程在但窗口还没画出来时把窗口状态打出来(不再一律绿到底)。
  $procNote = ''
  if ($t.Process) {
    $proc = Get-Process -Name $t.Process -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($proc) {
      $winState = if ($proc.MainWindowHandle -ne 0) { 'window=ready' } else { 'window=pending' }
      $procNote = " [pid=$($proc.Id) $winState]"
    } else {
      $procNote = ' [process=absent]'
    }
  }
  if ($t.Ok) {
    $line = "  {0,-15} port {1,-5} PASS  {2}{3}" -f $t.Name, $t.Port, $t.Health, $procNote
    Write-Host $line -ForegroundColor Green
  } else {
    $line = "  {0,-15} port {1,-5} FAIL  {2}{3}" -f $t.Name, $t.Port, $t.Health, $procNote
    Write-Host $line -ForegroundColor Red
    Write-Host "          ↳ 请检查日志: $LogDir\$($t.Name).log(.err)" -ForegroundColor DarkGray
  }
}

# ============================================================
# 高频 nav 路由预热(2026-09-02 立 · 2026-09-03 回滚 --all → 高频 12 条):
# dev 模式 Turbopack 按需编译,首次点击导航实测 9.8~11.1s/页(见 web.log
# "○ Compiling /publish/history" → 11.8s)。预热把编译提前到启动阶段,
# 用户首次点击即命中已编译路由(~130ms,非冷编译 2.5~4s)。
#
# 2026-09-12 迁移:预热不再由本启动器派生,已并入 dev 入口本身 ——
#   apps/web/package.json 的 `dev` = scripts/dev-with-warmup.mjs(2026-10-02 起:改 next dist 的
#   dev 预取守卫与缓存治理都在这支启动器【之内】、拿到 dev 锁之后跑,不再由 npm 脚本用 && 前置),
#   由它在 next dev 就绪后以 detached 后台进程跑
#   `warm-dev-routes.mjs`(PRIORITY_ROUTES 全量 36 条,默认档才预热;`--purge` / `--no-turbopack`
#   那两档不预热 —— 它们是拿来对照观感与排查编译的逃生档,
#   日志 .ihui-agent/tmp/dev-logs/web-warmup.log)。
#   本注册表里 web 走 `pnpm --filter @ihui/web dev`,desktop 的 beforeDevCommand 亦然,
#   故此处【不得】再派生一次 —— 双份预热互抢 Turbopack 编译队列,反而拖慢首次点击。
#
# 历史教训(勿重蹈):
#   曾升级为 --all 全量预热(194 条)以为"彻底消除时机依赖",但实测反而更慢:
#   全量 194 条 + 客户端 Sidebar 第七刀 ~100 条双份叠加,单次会话把 Turbopack
#   缓存(RocksDB)从 3GB 撑到 40GB → 会话内所有路由(含已编译)单路由 15~19s。
#   故上限维持"约 30 条"(单次会话缓存增长 <1GB),严禁再走 --all。
# ============================================================
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
