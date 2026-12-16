# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 生产栈自愈：8801 Web / 8802 API 掉线时拉起；由计划任务开机与每 5 分钟调用。
$ErrorActionPreference = 'Continue'

# 自隐藏兜底：计划任务或任何调用方把本脚本以可见方式拉起时，先把自己的控制台窗口藏掉，
# 避免每 5 分钟在桌面上闪一个 pwsh 黑框。GetConsoleWindow 为 0 表示本就无控制台，直接跳过。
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

# 根目录一律以「本脚本所在位置」为准:deploy\local-prod\x.ps1 ⇒ 上两级 = 仓库根。
# 环境变量只当覆盖用,且必须自证存在 —— deploy2 那种已删掉的旧路径残留在这里时直接忽略,
# 否则自愈脚本会一直去调一个不存在的启动器(2026-12-03 现场:8801 因此永久起不来)。
$Root = if ($env:IHUI_PROD_ROOT -and (Test-Path -LiteralPath $env:IHUI_PROD_ROOT)) {
  $env:IHUI_PROD_ROOT
} else {
  Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
}
$Pwsh = 'C:\Program Files\PowerShell\7\pwsh.exe'
$LogDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

# 重入保护。`Global\` 命名 mutex 需要 SeCreateGlobalPrivilege，普通用户上下文会抛
# "Access to the path 'Global\IHUIProdStackEnsure' is denied"，一旦为 null，
# 下一行 `-not $mutex.WaitOne(0)` 就是对 null 取反 = $true ⇒ 整个自愈脚本静默 exit 0、
# 什么都不拉（2026-12-01 现场：8803 掉了、8801 也掉过，ensure 每五分钟一次全空跑）。
# 这里降级到 `Local\`（同一会话命名空间，够挡重入），再兜底为「无锁照跑」——宁可偶发并跑，
# 也不能静默空跑。`$held` 决定 finally 里是否释放，避免再次碰 null。
$mutex = $null
$held = $false
try { $mutex = New-Object System.Threading.Mutex($false, 'Global\IHUIProdStackEnsure') } catch {
  try { $mutex = New-Object System.Threading.Mutex($false, 'Local\IHUIProdStackEnsure') } catch { $mutex = $null }
}
if ($mutex) {
  try { $held = $mutex.WaitOne(0) } catch { $held = $false }
  if (-not $held) { exit 0 }
}
try {
  # 端口是否有监听者。判据委托 Get-PortOwnerPids（Get-NetTCPConnection 取空时用 netstat 兜底），
  # 两处判活共用同一份真相 —— 2026-12-14 实测：8803 明明有监听，Test-Port 偶发返回 false，
  # 自愈于是多拉一个实例，下一段 Stop-DuplicateListeners 又把老实例收掉 ⇒ 每 5 分钟一次
  # 无谓重启 + 一次请求中断（日志形态：reap 保留 pid=A → start → A 报 shutdown）。
  # Get-PortOwnerPids 在下方定义；PowerShell 函数在调用时才解析，所有调用点都在定义之后。
  function Test-Port([int]$port) {
    return ((@(Get-PortOwnerPids $port)).Count -gt 0)
  }

  # 端口属主 PID，带「CIM 取不到就用 netstat 兜底」的第二条腿。
  # 立因(2026-12-09 现场)：`Get-NetTCPConnection` 的 OwningProcess 在 SYSTEM/提权上下文
  # 偶发为空 —— 此时下面两处收敛逻辑都把「有进程占着」读成「没人占」，野形态(0.0.0.0)
  # 于是既不被杀、Test-Port 又算「已起」，契约实例永远起不来，而且日志里一片正常。
  # netstat -ano 只读系统表，不受该缺陷影响。
  function Get-PortOwnerPids([int]$port) {
    $owners = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
      Select-Object -ExpandProperty OwningProcess -Unique | Where-Object { $_ -gt 0 })
    if ($owners.Count -gt 0) { return $owners }
    $fallback = @()
    foreach ($line in @((& "$env:SystemRoot\System32\netstat.exe" -ano 2>$null) | Select-String ":$port " | Select-String 'LISTENING')) {
      $cols = ($line.ToString().Trim() -split '\s+')
      if ($cols.Count -ge 5 -and $cols[-1] -match '^\d+$') { $fallback += [int]$cols[-1] }
    }
    return @($fallback | Where-Object { $_ -gt 0 } | Select-Object -Unique)
  }

  # 日志轮转：Start-Process 的 -RedirectStandardOutput/-RedirectStandardError 会清空目标文件，
  # 每次自愈重启都会把上一段现场覆盖掉。重启前先把旧日志挪进 logs\archive，
  # 后台 AI 才能回溯"重启前发生了什么"；每类日志只留最近 20 份。
  function Rotate-LogPair([string]$base) {
    $archive = Join-Path $LogDir 'archive'
    New-Item -ItemType Directory -Force -Path $archive | Out-Null
    foreach ($ext in 'out', 'err') {
      $src = Join-Path $LogDir ("{0}-prod.{1}.log" -f $base, $ext)
      if ((Test-Path -LiteralPath $src) -and (Get-Item -LiteralPath $src).Length -gt 0) {
        $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
        Move-Item -LiteralPath $src -Destination (Join-Path $archive ("{0}-prod.{1}.{2}.log" -f $base, $ext, $stamp)) -Force
      }
    }
    Get-ChildItem -LiteralPath $archive -Filter ("{0}-prod.*.log" -f $base) |
      Sort-Object LastWriteTime -Descending | Select-Object -Skip 20 | Remove-Item -Force
  }

  # 无窗口启动：Start-Process 的 -WindowStyle Hidden 一旦与 -RedirectStandardOutput/-Error 同时使用，
  # Windows 会强制为子进程新建可见控制台（WindowStyle 被忽略），watchdog 每拉一次就弹一个 pwsh 黑框。
  # 统一改为 cmd.exe + CreateNoWindow + 文件重定向：控制台从根上不创建（也不会闪一下），
  # 重定向句柄由 cmd 持有，本脚本退出后日志仍持续写入。用 >> 追加，不截断现场。
  $ComSpec = if ($env:ComSpec) { $env:ComSpec } else { 'C:\Windows\System32\cmd.exe' }
  function Start-HiddenLauncher([string]$ScriptPath, [string]$OutLog, [string]$ErrLog) {
    $psi = [System.Diagnostics.ProcessStartInfo]::new()
    $psi.FileName = $ComSpec
    $psi.Arguments = '/d /c ""{0}" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "{1}" 1>>"{2}" 2>>"{3}""' -f $Pwsh, $ScriptPath, $OutLog, $ErrLog
    $psi.WorkingDirectory = $Root
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    [void][System.Diagnostics.Process]::Start($psi)
  }

  # 专属端口只许一个本服务实例。跨地址族各绑一份（旧实例 127.0.0.1 + 新实例 0.0.0.0）看着都"在跑"，
  # 实际是两个进程分走一半流量：旧的不死、新的照起，进程和端口只会越堆越多，Test-Port 又是
  # 任意地址族命中即算"已起"，所以永远不会自愈。这里在拉起前先收敛：保留契约形态的那个
  # （ai-service: --host 127.0.0.1；api: src/index.ts），契约形态不在时才退化为保留最新。
  function Stop-DuplicateListeners([int]$port, [string]$contractLike) {
    $owners = @(Get-PortOwnerPids $port)
    if ($owners.Count -le 1) { return }
    $matched = @($owners | Where-Object {
        $cl = (Get-CimInstance Win32_Process -Filter "ProcessId=$_" -ErrorAction SilentlyContinue).CommandLine
        $cl -and $cl -like $contractLike
      })
    if ($matched.Count -ge 1) {
      # 同为契约形态时保留**最早**启动的那个（2026-12-14 定）：老实例的连接池已建、
      # 可能正在处理请求，原实现「保留最新」让每个新拉的实例都取代老实例 —— 实测
      # 8803 因此每 5 分钟被换一次实例，每次换都打断在建请求。新起的若是多余实例，
      # 它抢不到端口自然成为非监听野实例，交给 Stop-StrayAiServiceInstances 收。
      $keep = @($matched | Sort-Object { (Get-Process -Id $_ -ErrorAction SilentlyContinue).StartTime })[0]
    } else {
      $keep = @($owners | Sort-Object { (Get-Process -Id $_ -ErrorAction SilentlyContinue).StartTime } -Descending)[0]
    }
    foreach ($o in @($owners | Where-Object { $_ -ne $keep })) {
      $nm = (Get-CimInstance Win32_Process -Filter "ProcessId=$o" -ErrorAction SilentlyContinue).Name
      Add-Content -Path (Join-Path $LogDir 'prod-stack.log') -Value ("{0:o} dedupe port {1}: kept pid={2}, killed pid={3}({4})" -f (Get-Date), $port, $keep, $o, $nm)
      Stop-Process -Id $o -Force -ErrorAction SilentlyContinue
    }
  }

  Stop-DuplicateListeners 8802 '*src/index.ts*'

  # 野实例收敛（2026-12-13 立，事故驱动）。
  # 现场：8803 的野形态(0.0.0.0)实例只有一个能绑上端口，其余都卡在 config.load()/lifespan
  # 阶段长期挂着 ——「活着但不监听」，于是 Get-PortOwnerPids / Stop-DuplicateListeners
  # 两个去重函数都不在射程内，它们会被永远留下；而每个实例都已建了 PG 连接池。
  # 实测 42 个实例吃掉 155 条连接，叠加 api 主池把 max_connections=200 打满，
  # PG 崩进 recovery、整条 API 链路 502（杀连接打不过池重连，只有杀实例才真降）。
  # 判据 = 命令行含 app.main:app 且含 --port <port>；保留优先级：
  # 契约形态监听者 > 最新监听者 > 最新启动者；90 秒内启动的不杀（可能正在 bind）。
  # 父进程被杀时连带它的 python/pythonw 子进程（子进程命令行常被截断，单靠 --port 匹配不到）。
  function Stop-StrayAiServiceInstances([int]$port) {
    $pattern = "*--port {0}*" -f $port
    $stray = @(Get-CimInstance Win32_Process -Filter "Name='python.exe' OR Name='pythonw.exe'" -ErrorAction SilentlyContinue |
      Where-Object {
        $_.CommandLine -and $_.CommandLine -like '*app.main:app*' -and $_.CommandLine -like $pattern
      })
    if ($stray.Count -le 1) { return }

    $owners = @(Get-PortOwnerPids $port)
    $keep = $null
    $contract = @($stray | Where-Object { $owners -contains $_.ProcessId -and $_.CommandLine -like '*--host 127.0.0.1*' })
    if ($contract.Count -gt 0) {
      $keep = @($contract | Sort-Object CreationDate -Descending)[0]
    } else {
      $listeners = @($stray | Where-Object { $owners -contains $_.ProcessId })
      if ($listeners.Count -gt 0) { $keep = @($listeners | Sort-Object CreationDate -Descending)[0] }
    }
    if (-not $keep) { $keep = @($stray | Sort-Object CreationDate -Descending)[0] }

    $now = Get-Date
    # keep 的祖先链不得进 killIds（2026-12-14 定，实测根因）：
    #   uvicorn 的本体是「python.exe -m uvicorn … --port 8803」再拉一个 pythonw 子进程去监听，
    #   命令行被截断的是子进程、真正在 accept 的也是子进程。旧逻辑只把「监听者」当 keep，
    #   于是每轮都把**父壳 python.exe** 当「非监听野实例」收掉 —— 父一死，子随之退出，
    #   服务于是每 5 分钟死一次，日志形态就是「reap 保留 pid=A → A 退出 → start」，
    #   而 A 自己没有任何报错。保住祖先链 = 保住整棵树。
    $keepAncestors = @()
    $cursor = (Get-CimInstance Win32_Process -Filter "ProcessId=$($keep.ProcessId)" -ErrorAction SilentlyContinue).ParentProcessId
    $hop = 0
    while ($cursor -and $hop -lt 4) {
      $keepAncestors += $cursor
      $p = Get-CimInstance Win32_Process -Filter "ProcessId=$cursor" -ErrorAction SilentlyContinue
      if (-not $p) { break }
      if (@('python.exe','pythonw.exe','cmd.exe','node.exe','wscript.exe','pwsh.exe') -notcontains $p.Name) { break }
      $cursor = $p.ParentProcessId
      $hop++
    }
    $killIds = @()
    foreach ($p in $stray) {
      if ($p.ProcessId -eq $keep.ProcessId) { continue }
      if ($keepAncestors -contains $p.ProcessId) { continue }
      if (($now - $p.CreationDate).TotalSeconds -lt 90) { continue }
      $killIds += $p.ProcessId
    }
    if ($killIds.Count -eq 0) { return }
    $children = @(Get-CimInstance Win32_Process -Filter "Name='python.exe' OR Name='pythonw.exe'" -ErrorAction SilentlyContinue |
      Where-Object { $killIds -contains $_.ParentProcessId })
    foreach ($c in $children) { if ($killIds -notcontains $c.ProcessId -and $c.ProcessId -ne $keep.ProcessId) { $killIds += $c.ProcessId } }

    foreach ($id in $killIds) { Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }
    Add-Content -Path (Join-Path $LogDir 'prod-stack.log') -Value ("{0:o} reap 8803: killed {1} 个非监听野实例(保留 pid={2})" -f (Get-Date), $killIds.Count, $keep.ProcessId)
    Start-Sleep -Milliseconds 300
  }

  Stop-StrayAiServiceInstances 8803

  if (-not (Test-Port 8802)) {
    $apiOut = Join-Path $LogDir 'api-prod.out.log'
    $apiErr = Join-Path $LogDir 'api-prod.err.log'
    Rotate-LogPair 'api'
    Start-HiddenLauncher (Join-Path $Root 'deploy\local-prod\run-api-prod-auth.ps1') $apiOut $apiErr
    Add-Content -Path (Join-Path $LogDir 'prod-stack.log') -Value ("{0:o} start api (8802)" -f (Get-Date))
  } else {
    Add-Content -Path (Join-Path $LogDir 'prod-stack.log') -Value ("{0:o} api ok (8802)" -f (Get-Date))
  }

  # 构建 / dev 会话持锁时不要抢 8801：那会和生产 web 双绑同一个端口，
  # 表现就是 8801 反复「掉线—拉起」，进程和日志越堆越多。等锁释放再交回自愈。
  # 2026-12-14 修正：让路的判据是「端口已被占」，不是「有锁就一律跳过」。
  # 原写法只要锁在就 skip，等于锁期间 8801 一旦崩溃就没人拉 —— 而公网
  # www/api/file 全部收敛到本机 ihui-local2，8801 空着就是整站不可用。
  $deployLock = Join-Path $Root '.deploy.lock\meta.json'
  $lockMode = ''
  if (Test-Path -LiteralPath $deployLock) {
    try { $lockMode = (Get-Content -LiteralPath $deployLock -Raw | ConvertFrom-Json).mode } catch { $lockMode = 'unknown' }
  }

  $webListening = Test-Port 8801
  if ($lockMode -and $webListening) {
    Add-Content -Path (Join-Path $LogDir 'prod-stack.log') -Value ("{0:o} web skipped: deploy lock held ({1}), 8801 listening" -f (Get-Date), $lockMode)
  } elseif (-not $webListening) {
    $webOut = Join-Path $LogDir 'web-prod.out.log'
    $webErr = Join-Path $LogDir 'web-prod.err.log'
    Rotate-LogPair 'web'
    Start-HiddenLauncher (Join-Path $Root 'deploy\local-prod\run-web-prod-auth.ps1') $webOut $webErr
    $why = if ($lockMode) { "deploy lock held ($lockMode) but 8801 not listening" } else { 'port down' }
    Add-Content -Path (Join-Path $LogDir 'prod-stack.log') -Value ("{0:o} start web (8801): {1}" -f (Get-Date), $why)
  } else {
    Add-Content -Path (Join-Path $LogDir 'prod-stack.log') -Value ("{0:o} web ok (8801)" -f (Get-Date))
  }

  # 暖场（2026-12-14）：公网唯一出口是本机 8801，而 /pricing 这类大页面冷态首字节
  # 实测 13-14s、热态 4-5s；跨境回源一慢，Cloudflare 就出 502。每 5 分钟各打一次
  # 首页与 /pricing 让渲染保持热态，成本两次 GET、失败静默，不参与任何判据。
  if (Test-Port 8801) {
    foreach ($warmPath in @('/', '/pricing')) {
      try {
        Invoke-WebRequest -Uri ("http://127.0.0.1:8801" + $warmPath) -TimeoutSec 8 -UseBasicParsing -SkipHttpErrorCheck -NoProxy > $null
      } catch { }
    }
  }

  # ai-service（8803）：LLM 单点。缺了它问数/对话不会报错，只会静默回落成关键词检索，
  # 所以把它也纳入自愈，别让「功能好像做了但没效果」这种状态长期存在。
  Stop-DuplicateListeners 8803 '*--host 127.0.0.1*'

  # 契约校验：8803 只认「监听环回」（.env 里的 HOST 和 package.json 的 dev 参数都是
  # 0.0.0.0，任何按这几个默认值启动的实例都会把网关暴露到局域网）。更麻烦的是它和
  # 契约实例抢同一端口：先绑上的赢，而 Test-Port 命中即算「已起」，于是野形态一旦占了端口，
  # 契约实例就永远起不来。这里先收敛掉「确证监听通配地址」的形态，再按契约拉起。
  #
  # 2026-12-16 修（现场：8803 每 5 分钟被杀一次，评测跑批整片拿到 WinError 10061）：
  # 旧判据是「命令行里没有 --host 127.0.0.1 就杀」。但同一个合法环回实例有四种写法——
  # `--host 127.0.0.1`、`--host=127.0.0.1`、`-H 127.0.0.1`，以及 `uv run uvicorn …`
  # 时被 uv 重新 exec 出来的真实监听进程（它的命令行是 uv 的 bootstrap，压根不带 host 参数）。
  # 后两种会被误判成野形态杀掉，杀掉后 residency 30 分钟、watchdog 5 分钟各拉起一次，
  # 于是 8803 长期处于「刚起就被杀」的抖动里，所有经 /api/agents/execute 的产品分跑批
  # 都变成连接被拒。改为**只杀确证通配**：命令行里明确出现 0.0.0.0 / :: / * 作为 host
  # 值时才动手；命令行取不到或看不出 host 的，一律放行（宁可漏杀一次，也不能误杀在役实例）。
  $aiOwners = @(Get-PortOwnerPids 8803)
  foreach ($o in $aiOwners) {
    $cl = (Get-CimInstance Win32_Process -Filter "ProcessId=$o" -ErrorAction SilentlyContinue).CommandLine
    if ($cl -and ($cl -match '(--host[ =]+(0\.0\.0\.0|::|\*))' -or $cl -match '(-H[ =]+(0\.0\.0\.0|::|\*))')) {
      Add-Content -Path (Join-Path $LogDir 'prod-stack.log') -Value ("{0:o} dedupe port 8803: killed pid={1} (确证通配 host 形态: {2})" -f (Get-Date), $o, $cl)
      Stop-Process -Id $o -Force -ErrorAction SilentlyContinue
      Start-Sleep -Milliseconds 400
    }
  }

  # 二次确认（2026-12-14 实测）：dev 栈/watchdog 重启同一个服务时有十几秒真空期（旧树已退、
  # 新树还没 bind）。单次 Test-Port 撞进这段窗口就会再拉一个实例抢端口，它抢不到便一直卡在
  # 启动阶段，直到下一轮被当「非监听野实例」收掉 —— 现场表现是每 5 分钟一次无谓重启。
  # 判据改成「等 6 秒再确认一次」：真掉线最多晚 6 秒拉起，误判则整轮跳过。
  $aiUp = Test-Port 8803
  $aiDeferred = $false
  if (-not $aiUp) {
    Start-Sleep -Seconds 6
    $aiUp = Test-Port 8803
    $aiDeferred = $aiUp
  }
  if (-not $aiUp) {
    # 进程在、端口未监听 = 正在加载（该服务要起 Playwright + 同步模型，冷启动实测可达 100s）。
    # 这时再拉一个只会多一个抢端口的野实例：它绑不上，卡在 lifespan，下一轮被当「非监听野实例」
    # 收掉，而监听权的转移又让真实例被打断 —— 现场就是每 5 分钟一轮无谓重启。
    # 判据只看「有没有含 app.main:app 且 --port 8803 的 python 进程」，不猜它是否活得好。
    $aiProcs = @(Get-CimInstance Win32_Process -Filter "Name='python.exe' OR Name='pythonw.exe'" -ErrorAction SilentlyContinue |
      Where-Object { $_.CommandLine -and $_.CommandLine -like '*app.main:app*' -and $_.CommandLine -like '*--port 8803*' })
    if ($aiProcs.Count -gt 0) {
      Add-Content -Path (Join-Path $LogDir 'prod-stack.log') -Value ("{0:o} ai-service starting (8803): 进程在(pid={1})但未监听，本轮不重复拉起" -f (Get-Date), $aiProcs[0].ProcessId)
    } else {
      # 拉起方式（2026-12-14 定）：优先委托给常驻任务 IHUI AI Service Signin Residency。
      # 它内部用 detached spawn 起 uvicorn，服务进程不在本脚本（及其调用者）的 Job Object 里。
      # 反例（本脚本此前用的）：Start-Process run-ai-prod-auth.ps1 拉起的整棵树会随调用方
      # 任务超时收尾被一并杀掉 —— 实测 8803 每 4~5 分钟报一次 Application shutdown 后重启，
      # 日志形态「reap 保留 pid=A → A 退出 → start」，而 A 自己并没有报错。
      # 找不到该任务时才回落本地启动器（保证离线/新机仍能自愈）。
      $aiTaskName = 'IHUI AI Service Signin Residency'
      $aiTask = Get-ScheduledTask -TaskName $aiTaskName -ErrorAction SilentlyContinue
      if ($aiTask) {
        & "$env:SystemRoot\System32\schtasks.exe" /run /tn $aiTaskName *> $null
        Add-Content -Path (Join-Path $LogDir 'prod-stack.log') -Value ("{0:o} start ai-service (8803) via task: {1}" -f (Get-Date), $aiTaskName)
      } else {
        Rotate-LogPair 'ai'
        # 这里不要再给 launcher 加 -RedirectStandardOutput/-RedirectStandardError：
        # 一旦有重定向，Start-Process 会忽略 -WindowStyle Hidden，弹出一个可见的 pwsh 控制台；
        # 而且它会以截断方式打开 ai-prod.*.log，把 run-ai-prod 刚写的日志清成 0 字节。
        # 输出统一由 run-ai-prod.ps1 自己接管（pythonw + cmd 文件重定向，全程无控制台）。
        Start-Process -FilePath $Pwsh -ArgumentList @(
          '-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass',
          '-File', (Join-Path $Root 'deploy\local-prod\run-ai-prod-auth.ps1')
        ) -WorkingDirectory $Root -WindowStyle Hidden | Out-Null
        Add-Content -Path (Join-Path $LogDir 'prod-stack.log') -Value ("{0:o} start ai-service (8803) via launcher" -f (Get-Date))
      }
    }
  } else {
    $aiNote = if ($aiDeferred) { '，二次确认通过（首次探测撞上重启真空期）' } else { '' }
    Add-Content -Path (Join-Path $LogDir 'prod-stack.log') -Value ("{0:o} ai-service ok (8803){1}" -f (Get-Date), $aiNote)
  }
} finally {
  if ($mutex -and $held) { try { $mutex.ReleaseMutex() } catch { } }
  if ($mutex) { try { $mutex.Dispose() } catch { } }
}

# 收尾回收：把用完不走的遗留收掉（可见控制台窗口 / 孤儿进程 / 过期临时日志 /
# 值守脚本重复实例）。放在 mutex 之外，失败也不影响自愈主流程。
try {
  & $Pwsh -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $Root 'deploy\local-prod\reap-prod-stack.ps1') *> $null
} catch { }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
