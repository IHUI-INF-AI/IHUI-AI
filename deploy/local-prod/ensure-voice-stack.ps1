# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 语音栈自愈：8807 本地推理 / 8808 语音专用进程 掉线时拉起；单次检查逻辑唯一入口。
# 2026-12-28 起生产由 NSSM 常驻服务 IHUI-VOICE-STACK 运行 ensure-voice-stack-service.ps1，
# 由它每 30 秒调用本脚本一次（开机随 NSSM 服务自动启动，不再使用任务计划程序）。
#
# 为什么单独一栈：实时语音对首响极敏感（目标 1 秒内）。全功能 ai-service 的
# browser_hub / keepalive / publish.scheduler 会占满 asyncio 线程池，把一次 4 秒
# 音频的转写从 150ms 拖到 7.8 秒；号池渠道的首字又在 1.7~30 秒之间乱跳。
# 因此语音的模型与转写各自独占进程，只准这两件跑在这里。
$ErrorActionPreference = 'Continue'

# 2026-12-28 根因修复：原来自隐藏段用 Add-Type 内联 C#，计划任务以 SYSTEM 拉起
# powershell 时会卡在 csc.exe 编译（实测 22:08 启动到 22:09 仍未跑过第一行日志）。
# 计划任务本身在非交互会话里运行、拉起服务走 cmd start /b 无窗口，不再需要 Add-Type。
# 若确实从可见终端手动运行，请用 powershell -WindowStyle Hidden -File 本脚本。
#
# 2026-12-28 生产配置（迁移后）：NSSM 服务 IHUI-VOICE-STACK 以 LocalSystem 常驻运行
# ensure-voice-stack-service.ps1（内部每 30 秒调用本脚本一次），由 NSSM 负责开机自启
# 与守护进程异常拉起；原计划任务 IHUI-Voice-Stack / IHUI-Voice-Stack-Boot 已删除。
# 不再让 SYSTEM 计划任务每次新起 pwsh/powershell 进程——生产机会话 0 桌面堆紧张时
# 计划任务会卡在进程启动阶段，直到 PT2M 被强杀（返回码 0x41306）。

$Root = if ($env:IHUI_PROD_ROOT) { $env:IHUI_PROD_ROOT } else { (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path }
# 语音的运行件（模型与 llama.cpp）放在独立目录里，和主仓分开：
# 主仓只放代码，模型/工具几十 GB 不进 git。优先 IHUI_VOICE_ROOT，其次认现场的
# C:\IHUI-AI-voice-new，都没有才回落到主仓自己（便于换机时按同一套目录摆放）。
$VoiceRoot = $Root
if ($env:IHUI_VOICE_ROOT) {
  $VoiceRoot = $env:IHUI_VOICE_ROOT
} elseif (Test-Path -LiteralPath 'C:\IHUI-AI-voice-new\tools\llama\llama-server.exe') {
  $VoiceRoot = 'C:\IHUI-AI-voice-new'
}
$LogDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

$Mutex = $null
$Held = $false
try { $Mutex = New-Object System.Threading.Mutex($false, 'Global\IHUIVoiceStackEnsure') } catch {
  try { $Mutex = New-Object System.Threading.Mutex($false, 'Local\IHUIVoiceStackEnsure') } catch { $Mutex = $null }
}
if ($Mutex) {
  try { $Held = $Mutex.WaitOne(0) } catch { $Held = $false }
  if (-not $Held) { exit 0 }
}

function Write-Log([string]$Text) {
  Add-Content -Path (Join-Path $LogDir 'voice-stack.log') -Value ("{0:o} {1}" -f (Get-Date), $Text)
}

try {
  Write-Log 'ensure-voice-stack start'
  function Test-Port([int]$Port) {
    # 2026-12-27 修复：Get-NetTCPConnection 走 CIM/WMI，在系统连接多或资源紧张时
    # 单次可卡数分钟（实测计划任务进程 5 分钟停在第一个端口探测、连一行日志都没写）。
    # 本地端口探测只用 TCP 直连，250ms 超时、不依赖 WMI。
    $client = New-Object System.Net.Sockets.TcpClient
    try {
      $task = $client.ConnectAsync('127.0.0.1', $Port)
      if ($task.Wait(250) -and $client.Connected) { return $true }
      return $false
    } catch {
      return $false
    } finally {
      $client.Dispose()
    }
  }

  # 2026-12-27 增补：TCP 端口能连上不代表服务还活着（uvicorn 事件循环卡死时内核仍会
  # 接受连接，实测 20:36 后 /health 与 /docs 全部超时、新连接收不到 ready/pong，而旧逻辑
  # 只看 Test-Port 一直报 ok 不重启）。这里用带 2.5 秒硬超时的 HTTP /health 复核。
  function Test-HttpHealth([int]$Port) {
    # 2026-12-28 根因修复：HttpWebRequest 在 SYSTEM 计划任务里实测可拖十几秒（超时设置不生效）；
    # 改为裸 TcpClient 发一条 HTTP/1.0 GET，连接 1s、读取 1.5s 硬上限，不依赖代理栈。
    $client = New-Object System.Net.Sockets.TcpClient
    try {
      $task = $client.ConnectAsync('127.0.0.1', $Port)
      if (-not ($task.Wait(1000) -and $client.Connected)) { return $false }
      $stream = $client.GetStream()
      $stream.ReadTimeout = 1500
      $stream.WriteTimeout = 1500
      $req = [Text.Encoding]::ASCII.GetBytes("GET /health HTTP/1.0`r`nHost: 127.0.0.1`r`nConnection: close`r`n`r`n")
      $stream.Write($req, 0, $req.Length)
      $buf = New-Object byte[] 256
      $n = $stream.Read($buf, 0, $buf.Length)
      if ($n -le 0) { return $false }
      $head = [Text.Encoding]::ASCII.GetString($buf, 0, $n)
      return ($head -match '^HTTP/1\.[01] 200')
    } catch {
      return $false
    } finally {
      $client.Dispose()
    }
  }

  function Rotate-LogPair([string]$Base) {
    $archive = Join-Path $LogDir 'archive'
    New-Item -ItemType Directory -Force -Path $archive | Out-Null
    foreach ($ext in 'out', 'err') {
      $src = Join-Path $LogDir ("{0}.{1}.log" -f $Base, $ext)
      if ((Test-Path -LiteralPath $src) -and (Get-Item -LiteralPath $src).Length -gt 0) {
        $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
        Move-Item -LiteralPath $src -Destination (Join-Path $archive ("{0}.{1}.{2}.log" -f $Base, $ext, $stamp)) -Force
      }
    }
    Get-ChildItem -LiteralPath $archive -Filter ("{0}.*.log" -f $Base) |
      Sort-Object LastWriteTime -Descending | Select-Object -Skip 20 | Remove-Item -Force
  }

  # 无控制台后台拉起：交给 cmd 做重定向，父进程立刻返回，全程不弹窗。
  # 不用 Start-Process 的 -RedirectStandard*：那会让 -WindowStyle Hidden 失效并弹出控制台。
  # start /b 不建窗口；中间再套一层 cmd，让被拉起的进程脱离调用方的进程树 ——
  # 否则调用方被强杀时，它刚拉起的服务会跟着一起消失（实测过一次：强行停掉
  # 自愈脚本，8807/8808 同时掉）。start 的 /high 在本机实测没落到子进程上，
  # 所以优先级不靠它，拉起后用 Set-VoicePriority 补一刀。
  function Start-ViaCmd([string]$CommandLine, [string]$WorkDir) {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = "$env:ComSpec"
    $psi.Arguments = '/d /c start "" /b cmd /d /c "' + $CommandLine + '"'
    $psi.WorkingDirectory = $WorkDir
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    [void][System.Diagnostics.Process]::Start($psi)
  }

  # 语音是交互式负载，必须压过后台构建、流水线与其它 python 任务。
  # 2026-12-28 根因修复：WMI 查询与 netstat -ano 在 SYSTEM 计划任务下实测可卡
  # 20s~数分钟（netstat 实测单次 20s+）。常规路径只用 Get-Process 快照 + 状态文件：
  # 启动前快照现有 python/pythonw PID，启动后新出现的 PID 即本次语音进程并记入
  # logs\voice-service.pids；只有状态文件缺失且服务异常时才兜底一次 netstat。
  function Get-PortListenerPids([int]$Port) {
    $found = @()
    try {
      foreach ($line in @(& netstat.exe -ano -p tcp 2>$null)) {
        if ($line -match ("^\s*TCP\s+\S+:{0}\s+\S+\s+LISTENING\s+(\d+)\s*$" -f $Port)) {
          $procId = [int]$Matches[1]
          if ($found -notcontains $procId) { $found += $procId }
        }
      }
    } catch { }
    return @($found)
  }

  function Get-PythonPids {
    return @(Get-Process -Name python,pythonw -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
  }

  function Get-VoiceStatePids {
    $file = Join-Path $LogDir 'voice-service.pids'
    if (-not (Test-Path -LiteralPath $file)) { return @() }
    $ids = @()
    foreach ($raw in @(Get-Content -LiteralPath $file -ErrorAction SilentlyContinue)) {
      $n = 0
      if ([int]::TryParse(([string]$raw).Trim(), [ref]$n) -and $n -gt 0) {
        if (Get-Process -Id $n -ErrorAction SilentlyContinue) { $ids += $n }
      }
    }
    return @($ids | Select-Object -Unique)
  }

  function Set-ProcessHigh([int[]]$Ids) {
    foreach ($procId in $Ids) {
      $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
      if ($p -and $p.PriorityClass -ne 'High') {
        try {
          $p.PriorityClass = 'High'
          Write-Log ("priority High -> {0} {1}" -f $p.ProcessName, $p.Id)
        } catch { }
      }
    }
  }

  function Set-VoicePriority([string]$ProcName, [int]$Port, [int]$WaitSeconds) {
    $deadline = (Get-Date).AddSeconds($WaitSeconds)
    while ((Get-Date) -lt $deadline) {
      if ($Port -gt 0) {
        $ids = @(Get-VoiceStatePids)
      } else {
        $ids = @(Get-Process -Name $ProcName -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
      }
      if ($ids.Count -gt 0) {
        Set-ProcessHigh $ids
        return
      }
      Start-Sleep -Milliseconds 300
    }
  }

  # ── 8807：本地推理（llama.cpp + Qwen3-4B，CUDA 全量层）───────────────
  $llamaActive = $false
  if (-not (Test-Port 8807)) {
    $Exe = Join-Path $VoiceRoot 'tools\llama\llama-server.exe'
    $Model = Join-Path $VoiceRoot 'models\qwen3-4b\Qwen3-4B-Instruct-2507-Q4_K_M.gguf'
    $llamaDir = Join-Path $VoiceRoot 'tools\llama'
    if ((Test-Path -LiteralPath $Exe) -and (Test-Path -LiteralPath $Model)) {
      Rotate-LogPair 'voice-llama'
      $out = Join-Path $LogDir 'voice-llama.out.log'
      $err = Join-Path $LogDir 'voice-llama.err.log'
      # -np 2：两个并行槽。默认 auto 只给 1 个槽，第二个用户/第二句话必须排队，
      # 实测排队时首字从 0.86 秒涨到 6~10 秒。语音是短上下文，4096/槽足够。
      # -fa on：显式开 Flash Attention，decode 稳定不掉速（auto 在部分卡上会退成 off）。
      # --cache-reuse **暂不启用**(2026-12-03 实测)：它确实能把同一会话第二句起的
      # 引擎耗时压到 22ms，但那一轮同时出现了 6.7 秒首响 / 54 秒长尾。事后定位到
      # 长尾的真凶是预热连接没关（`async for` 里 break 不归还连接池，已在
      # voice_stream._warm_engines 里用 aclose 修掉），所以 cache-reuse 本身未必有害，
      # 只是**没有单独验证过**。撤掉之后实测首响稳定 105~202ms，已经够用；
      # 等哪天要再往下压，先单独开它跑 20 轮看波动，别和别的变量一起动。
      $cmdLine = '"{0}" -m "{1}" --host 127.0.0.1 --port 8807 -ngl 99 -c 8192 -np 2 -fa on --jinja 1>>"{2}" 2>>"{3}"' -f $Exe, $Model, $out, $err
      Start-ViaCmd $cmdLine $llamaDir
      Write-Log 'start llama-server (8807)'
      $llamaActive = $true
    } else {
      Write-Log 'skip llama-server: exe 或模型不在位'
    }
  } else {
    Write-Log 'llama-server ok (8807)'
    $llamaActive = $true
  }
  if ($llamaActive) { Set-VoicePriority 'llama-server' 0 2 }

  $VoicePidsFile = Join-Path $LogDir 'voice-service.pids'
  $StartMarker = Join-Path $LogDir 'voice-service.starting'

  # ── 8808：语音专用进程（只挂 voice_stt / voice_tts / voice_stream）──────
  $voiceSw = [Diagnostics.Stopwatch]::StartNew()
  $voicePort = Test-Port 8808
  $voicePortMs = $voiceSw.ElapsedMilliseconds
  $voiceHealthy = $false
  $voiceHealthMs = -1
  if ($voicePort) {
    $healthSw = [Diagnostics.Stopwatch]::StartNew()
    $voiceHealthy = Test-HttpHealth 8808
    $voiceHealthMs = $healthSw.ElapsedMilliseconds
  }
  Write-Log ("probe 8808 portMs={0} healthy={1} healthMs={2}" -f $voicePortMs, $voiceHealthy, $voiceHealthMs)
  if ($voicePort -and -not $voiceHealthy) {
    $hungPids = @(Get-VoiceStatePids)
    if ($hungPids.Count -eq 0) { $hungPids = @(Get-PortListenerPids 8808) }
    Write-Log ("voice-service unhealthy on 8808 (pids {0}) -> restart" -f ($hungPids -join ','))
    foreach ($procId in $hungPids) {
      try {
        & taskkill.exe /F /T /PID $procId 2>&1 | Out-Null
        Write-Log ("killed pid {0}" -f $procId)
      } catch { Write-Log ("kill pid {0} failed: {1}" -f $procId, $_.Exception.Message) }
    }
    Remove-Item -LiteralPath $VoicePidsFile -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $StartMarker -Force -ErrorAction SilentlyContinue
    for ($w = 0; $w -lt 15; $w++) {
      if (-not (Test-Port 8808)) { break }
      Start-Sleep -Milliseconds 300
    }
    $voicePort = Test-Port 8808
  }
  if (-not $voicePort) {
    $Python = Join-Path $Root 'apps\ai-service\.venv\Scripts\python.exe'
    # 代码取运行副本（voice-new 里有最新改动），没有才回落到主仓。
    $AiDir = if (Test-Path -LiteralPath (Join-Path $VoiceRoot 'apps\ai-service\voice_only_app.py')) { Join-Path $VoiceRoot 'apps\ai-service' } else { Join-Path $Root 'apps\ai-service' }
    $hfHome = if ($env:HF_HOME) { $env:HF_HOME } else { Join-Path $Root '.cache\huggingface' }
    # 2026-12-27 修复：模型加载/预热期间 8808 尚未监听，计划任务每 5 分钟又会
    # 走到这里；旧逻辑不认“正在加载的进程”，反复再拉起一份把内存/磁盘/页文件
    # 挤爆，结果多份模型加载全部卡在 PageIn（实测 19:10 起 13 分钟起不来）。
    # 2026-12-28：状态文件里有活着的语音 PID 即视为仍在加载，不重复拉起；
    # 状态文件缺失时再用启动标记 180 秒兜底；服务健康后立即删除启动标记。
    $loading = $false
    $statePids = @(Get-VoiceStatePids)
    if ($statePids.Count -gt 0) {
      $loading = $true
      Write-Log ("voice-service loading (tracked pids {0}) skip duplicate start" -f ($statePids -join ','))
    } elseif (Test-Path -LiteralPath $StartMarker) {
      $age = ((Get-Date) - (Get-Item -LiteralPath $StartMarker).LastWriteTime).TotalSeconds
      if ($age -lt 180) {
        $loading = $true
        Write-Log ("voice-service loading (start marker {0:N0}s ago) skip duplicate start" -f $age)
      } else {
        Remove-Item -LiteralPath $StartMarker -Force -ErrorAction SilentlyContinue
      }
    }
    if ($loading) { }
    elseif ((Test-Path -LiteralPath $Python) -and (Test-Path -LiteralPath $AiDir)) {
      Rotate-LogPair 'voice-service'
      $out = Join-Path $LogDir 'voice-service.out.log'
      $err = Join-Path $LogDir 'voice-service.err.log'
      # 2026-12-16 修复(公网 STT 一直是 stub 假文本的**第二处**根因):
      # 这里原先硬编码 `WHISPER_DEVICE=auto` / `WHISPER_MODEL_DIR=<Root>/models/faster-whisper-base`
      # / `WHISPER_MODEL_SIZE=base`。生产上那个目录根本不存在(模型在
      # D:\IHUI-AI-models\faster-whisper\small),而 `app/core/config.py` 的
      # `_sync_env_file_to_os()` 是 `os.environ.setdefault(...)` ⇒ **启动器这份永远赢**,
      # .env 里写对的值永远进不来。于是每次请求都抛"目录不存在"被兜成 stub:界面
      # 表现为"能录、能返回、内容永远是假的"。
      # 教训:同一件事在两处定义就是漂移。WHISPER_* 的唯一真相源是
      # `apps/ai-service/.env`,由语音专用入口自己 import config 加载(voice_only_app.py 顶部),
      # 启动器**不得**再设一遍;只保留离线缓存(下载回退路径)需要的那两项。
      $cmdLine = 'set "HF_ENDPOINT=https://hf-mirror.com" && set "HF_HOME={0}" && cd /d "{1}" && "{2}" -m uvicorn voice_only_app:app --host 127.0.0.1 --port 8808 1>>"{3}" 2>>"{4}"' -f $hfHome, $AiDir, $Python, $out, $err
      $beforePids = @(Get-PythonPids)
      Set-Content -LiteralPath $StartMarker -Value ((Get-Date).ToString('o')) -Encoding ASCII
      Start-ViaCmd $cmdLine $AiDir
      # 启动后新出现的 python/pythonw PID 就是本次语音进程（venv 启动壳 + 实际 uvicorn），
      # 记下来供提权与下次异常重启定位；全程不查 WMI/netstat。
      $newPids = @()
      for ($w = 0; $w -lt 12; $w++) {
        Start-Sleep -Milliseconds 250
        foreach ($id in @(Get-PythonPids)) {
          if (($beforePids -notcontains $id) -and ($newPids -notcontains $id)) { $newPids += $id }
        }
        if ($newPids.Count -ge 2) { break }
      }
      if ($newPids.Count -gt 0) {
        Set-Content -LiteralPath $VoicePidsFile -Value ($newPids -join "`r`n") -Encoding ASCII
        Write-Log ("start voice-service (8808) pids={0}" -f ($newPids -join ','))
        Set-ProcessHigh $newPids
      } else {
        Write-Log 'start voice-service (8808) (new pids not seen yet)'
      }
    } else {
      Write-Log 'skip voice-service: venv 或目录不在位'
    }
  } else {
    Write-Log 'voice-service ok (8808)'
    if (Test-Path -LiteralPath $StartMarker) { Remove-Item -LiteralPath $StartMarker -Force -ErrorAction SilentlyContinue }
    $statePids = @(Get-VoiceStatePids)
    if ($statePids.Count -gt 0) { Set-ProcessHigh $statePids }
  }
} finally {
  if ($Mutex) {
    if ($Held) { try { [void]$Mutex.ReleaseMutex() } catch { } }
    try { $Mutex.Dispose() } catch { }
  }
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
