# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 语音栈自愈：8807 本地推理 / 8808 语音专用进程 掉线时拉起；开机与每 5 分钟调用。
#
# 为什么单独一栈：实时语音对首响极敏感（目标 1 秒内）。全功能 ai-service 的
# browser_hub / keepalive / publish.scheduler 会占满 asyncio 线程池，把一次 4 秒
# 音频的转写从 150ms 拖到 7.8 秒；号池渠道的首字又在 1.7~30 秒之间乱跳。
# 因此语音的模型与转写各自独占进程，只准这两件跑在这里。
$ErrorActionPreference = 'Continue'

# 自隐藏兜底：任何调用方以可见方式拉起时，先把自己的控制台窗口藏掉。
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
    try {
      $req = [System.Net.HttpWebRequest]::Create("http://127.0.0.1:$Port/health")
      $req.Timeout = 2500
      $req.ReadWriteTimeout = 2500
      $req.Proxy = $null
      $resp = $req.GetResponse()
      $code = [int]$resp.StatusCode
      $resp.Close()
      return ($code -eq 200)
    } catch {
      return $false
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
  # 按进程名 + 命令行关键字定位，命中即设 High 并返回；找不到就等到超时，不报错。
  function Set-VoicePriority([string]$ProcName, [string]$MatchCmd, [int]$WaitSeconds) {
    $deadline = (Get-Date).AddSeconds($WaitSeconds)
    while ((Get-Date) -lt $deadline) {
      $hit = $false
      foreach ($c in @(Get-Process -Name $ProcName -ErrorAction SilentlyContinue)) {
        if ($MatchCmd) {
          $cl = (Get-CimInstance Win32_Process -Filter "ProcessId=$($c.Id)" -ErrorAction SilentlyContinue).CommandLine
          if (-not $cl -or $cl -notlike "*$MatchCmd*") { continue }
        }
        $hit = $true
        if ($c.PriorityClass -ne 'High') {
          try { $c.PriorityClass = 'High'; Write-Log ("priority High -> {0} {1}" -f $ProcName, $c.Id) } catch { }
        }
      }
      # 命中即把全部同命令行进程（venv 启动壳 + 实际服务子进程）都提权，不再首个就 return。
      if ($hit) { return }
      Start-Sleep -Milliseconds 400
    }
  }

  # ── 8807：本地推理（llama.cpp + Qwen3-4B，CUDA 全量层）───────────────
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
    } else {
      Write-Log 'skip llama-server: exe 或模型不在位'
    }
  } else {
    Write-Log 'llama-server ok (8807)'
  }
  Set-VoicePriority 'llama-server' '' 6

  function Get-VoiceServicePids {
    @(Get-CimInstance Win32_Process -Filter "Name='python.exe' OR Name='pythonw.exe'" -ErrorAction SilentlyContinue |
      Where-Object { $_.CommandLine -and $_.CommandLine -like '*voice_only_app*' } |
      ForEach-Object { [int]$_.ProcessId })
  }

  # ── 8808：语音专用进程（只挂 voice_stt / voice_tts / voice_stream）──────
  $voicePort = Test-Port 8808
  if ($voicePort -and -not (Test-HttpHealth 8808)) {
    $hungPids = @(Get-VoiceServicePids)
    Write-Log ("voice-service unhealthy on 8808 (pids {0}) -> restart" -f ($hungPids -join ','))
    foreach ($procId in $hungPids) {
      try { Stop-Process -Id $procId -Force -ErrorAction Stop } catch { Write-Log ("kill pid {0} failed: {1}" -f $procId, $_.Exception.Message) }
    }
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
    # 已有 voice_only_app 进程在跑（无论监听与否）一律不重复拉起，等它自己就绪。
    $existingVoice = @(Get-VoiceServicePids)
    if ($existingVoice.Count -gt 0) {
      Write-Log ("voice-service loading (pid {0}) skip duplicate start" -f ($existingVoice -join ','))
    } elseif ((Test-Path -LiteralPath $Python) -and (Test-Path -LiteralPath $AiDir)) {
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
      Start-ViaCmd $cmdLine $AiDir
      Write-Log 'start voice-service (8808)'
    } else {
      Write-Log 'skip voice-service: venv 或目录不在位'
    }
  } else {
    Write-Log 'voice-service ok (8808)'
  }
  # 启动器实际拉起的是 .venv\Scripts\python.exe（不是 pythonw），旧调用名对不上，
  # 导致语音进程从未被提到 High 优先级；这里按真实进程名补上。
  Set-VoicePriority 'python' 'voice_only_app' 12
} finally {
  if ($Mutex) {
    if ($Held) { try { [void]$Mutex.ReleaseMutex() } catch { } }
    try { $Mutex.Dispose() } catch { }
  }
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
