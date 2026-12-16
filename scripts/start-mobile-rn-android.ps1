#requires -Version 7
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# ============================================================
# mobile-rn Android 真机一键启动(机主定案:绝不使用安卓模拟器,2026-11-30)
# ============================================================
<#
.SYNOPSIS
  mobile-rn Android 真机一键启动(替代手工链路,2026-09-03 收敛)
.DESCRIPTION
  顺序:
    1. 幂等注入 RN deepFreeze 兼容补丁(node scripts/patch-rn-deepfreeze.mjs)
    2. 前置检查:adb / 在线真机(无真机直接报错退出,绝不自动启动模拟器)/ 后端 8802(缺失仅告警)
    3. 确保 Metro 在 8806(唯一 Metro 端口;已在监听则复用,未监听则后台起 expo,日志 tmp/metro-mobile-rn.log)
    4. 构建 debug APK(仅当缺失、ABI 不匹配或 -Build;按真机 ABI 单 ABI;前台执行——后台任务会被环境 ~2min 终结)
    5. 安装到真机 + adb reverse tcp:8081 tcp:8806(设备侧 8081 是 RN 硬编码,复用 8806 单 Metro)
    6. 启动 App + 延时截图(tmp/mobile-screen-*.png)

  用法:
    pwsh -File scripts/start-mobile-rn-android.ps1              # 标准启动(APK 存在且 ABI 匹配则跳过构建)
    pwsh -File scripts/start-mobile-rn-android.ps1 -Build       # 强制 gradle 重建 APK
    pwsh -File scripts/start-mobile-rn-android.ps1 -Serial <id> # 指定在线真机(默认取第一台非 emulator 设备)
.PARAMETER Build
  强制重新构建 debug APK(默认 APK 存在且 ABI 匹配即跳过)
.PARAMETER Serial
  指定在线真机序列号;指定 emulator-* 会被拒绝。默认自动选择第一台在线真机。
.PARAMETER WaitSec
  启动 App 后等待秒数,默认 40(首次 bundle 编译需更久,可调大)
.NOTES
  机主定案(2026-11-30):调试必须优先连真机,绝不使用安卓模拟器(资源占用过高)。
  Metro 单实例铁律(2026-10-15,与 dev-stack.mjs 同源规则):全仓库唯一 Metro 端口 = 8806,
  本脚本不再启动 8081;设备侧 8081(RN 硬编码默认)经 reverse tcp:8081 tcp:8806 复用 8806。
  business API 走 adb reverse 8802/8807,不依赖模拟器专属的 10.0.2.2。
  红屏排查速查表见 skill:mobile-rn-android-emulator(仅故障排查文档,不表示允许起模拟器)。
#>
#requires -Version 7
[CmdletBinding()]
param(
  [switch]$Build,
  [string]$Serial,
  [int]$WaitSec = 40
)

$ErrorActionPreference = 'Stop'
$ScriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = (Resolve-Path (Join-Path $ScriptRoot '..')).Path

# ============================================================
# 路径常量
# ============================================================
$Sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME }
       elseif ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT }
       else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$Adb = Join-Path $Sdk 'platform-tools\adb.exe'
$BuildTools = Get-ChildItem (Join-Path $Sdk 'build-tools') -Directory -ErrorAction SilentlyContinue |
  Sort-Object Name -Descending | Select-Object -First 1
$Aapt = if ($BuildTools) { Join-Path $BuildTools.FullName 'aapt.exe' } else { $null }
$MobileRn = Join-Path $RepoRoot 'apps\mobile-rn'
$Apk = Join-Path $MobileRn 'android\app\build\outputs\apk\debug\app-debug.apk'
$TmpDir = Join-Path $RepoRoot 'tmp'
$MetroLog = Join-Path $TmpDir 'metro-mobile-rn.log'
$PatchScript = Join-Path $ScriptRoot 'patch-rn-deepfreeze.mjs'
# applicationId 只认 build.gradle 一处(不写死包名:本仓包名已从 ai.ihui.mobile 改为 zh.ai.sq)
$BuildGradle = Join-Path $MobileRn 'android\app\build.gradle'
$AppIdMatch = Select-String -Path $BuildGradle -Pattern "applicationId\s+'([^']+)'" | Select-Object -First 1
if (-not $AppIdMatch) { throw "未能从 $BuildGradle 解析 applicationId" }
$AppId = $AppIdMatch.Matches[0].Groups[1].Value

# ============================================================
# 颜色输出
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
# 工具函数
# ============================================================
function Test-PortInUse([int]$port) {
  $conn = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  return ($null -ne $conn -and $conn.Count -gt 0)
}

function Get-RealNode {
  # agent 沙箱里也有 node.exe,但那份 npm 不完整;必须优先用宿主安装的 Node。
  $cmd = Get-Command node.exe -ErrorAction SilentlyContinue |
    Where-Object { $_.Source -and $_.Source -notmatch 'sandbox_runtime' } |
    Select-Object -First 1
  if ($cmd -and (Test-Path $cmd.Source)) { return $cmd.Source }
  foreach ($p in @(
    (Join-Path $env:ProgramFiles 'nodejs\node.exe'),
    (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe'),
    (Join-Path $env:LOCALAPPDATA 'nodejs\node.exe')
  )) {
    if ($p -and (Test-Path $p)) { return $p }
  }
  throw '未找到宿主 Node(node.exe);请安装 Node.js 并确保不在 agent 沙箱 PATH 内'
}

function Get-OnlineDeviceSerial {
  if (-not (Test-Path $Adb)) { throw "未找到 adb: $Adb(检查 ANDROID_HOME 或 SDK 路径)" }
  $out = & $Adb devices 2>$null
  $real = @()
  foreach ($line in $out) {
    # 无线调试（mDNS）的序列号带空格，形如 `adb-xxx (2)._adb-tls-connect._tcp	device`；
    # 旧写法 `^(\S+)` 会在空格处截断，后面接不上 `device` 整行被跳过 → 误报「未检测到在线真机」。
    if ($line -match '^(.+?)\s+device(\s|$)') {
      $candidate = $Matches[1].Trim()
      # 机主定案:绝不使用模拟器;emulator-* 一律不选。
      if ($candidate -notmatch '^emulator-') { $real += $candidate }
    }
  }
  if ($Serial) {
    if ($Serial -match '^emulator-') { throw "指定设备是 emulator($Serial);机主已定案绝不使用安卓模拟器,请连真机" }
    if ($real -notcontains $Serial) { throw "指定的真机不在线: $Serial。当前在线真机: $($real -join ', ')" }
    return $Serial
  }
  return ($real | Select-Object -First 1)
}

function Get-DeviceAbi([string]$serial) {
  $abi = (& $Adb -s $serial shell getprop ro.product.cpu.abi 2>$null | Out-String).Trim()
  if ($abi -notmatch '^(arm64-v8a|armeabi-v7a|x86_64|x86)$') {
    throw "无法识别真机 ABI: '$abi'(设备 $serial)"
  }
  return $abi
}

function Get-ApkVersionCode([string]$apk) {
  if (-not $Aapt -or -not (Test-Path $Aapt) -or -not (Test-Path $apk)) { return 0 }
  $line = (& $Aapt dump badging $apk 2>$null | Select-String -Pattern "versionCode='" | Select-Object -First 1).Line
  if ($line -match "versionCode='([0-9]+)'") { return [int64]$Matches[1] }
  return 0
}

function Get-InstalledVersionCode([string]$serial) {
  $raw = (& $Adb -s $serial shell dumpsys package $AppId 2>$null | Out-String)
  if ($raw -match 'versionCode=([0-9]+)') { return [int64]$Matches[1] }
  return 0
}

function Wait-BootCompleted([string]$serial, [int]$timeoutSec = 60) {
  $deadline = (Get-Date).AddSeconds($timeoutSec)
  while ((Get-Date) -lt $deadline) {
    $boot = (& $Adb -s $serial shell getprop sys.boot_completed 2>$null | Out-String).Trim()
    if ($boot -eq '1') { return $true }
    Start-Sleep -Seconds 2
  }
  return $false
}

# ============================================================
# 1. deepFreeze 补丁(幂等)
# ============================================================
function Invoke-RnPatch {
  Write-Hdr 'RN deepFreeze 兼容补丁(幂等)'
  $node = Get-RealNode
  if (-not (Test-Path $PatchScript)) { Write-Err "补丁脚本缺失: $PatchScript"; exit 1 }
  & $node $PatchScript
  if ($LASTEXITCODE -ne 0) {
    Write-Err "deepFreeze 补丁失败(exit=$LASTEXITCODE),请先 pnpm install 再重试"
    exit 1
  }
}

# ============================================================
# 2. 设备准备(只连真机,绝不自动起模拟器)
# ============================================================
function Ensure-Device {
  Write-Hdr '真机检查'
  if ($Serial -and $Serial -match '^emulator-') {
    throw "指定设备是 emulator($Serial);机主已定案绝不使用安卓模拟器,请连真机"
  }
  $serial = Get-OnlineDeviceSerial
  if (-not $serial) {
    throw '未检测到在线真机。请先用 USB 或无线 ADB 连接手机并开启 USB 调试;本脚本已禁止自动启动安卓模拟器。'
  }
  if (-not (Wait-BootCompleted $serial 60)) {
    throw "真机 $serial 60s 内未完成 boot,请检查设备连接"
  }
  $model = (& $Adb -s $serial shell getprop ro.product.model 2>$null | Out-String).Trim()
  $abi = Get-DeviceAbi $serial
  Write-Ok "真机在线: $serial(型号 $model,ABI $abi)"
  return $serial
}

# ============================================================
# 3. Metro(单实例铁律:唯一端口 8806,缺失才起;绝不另起 8081)
# ============================================================
function Ensure-Metro {
  Write-Hdr 'Metro(8806,唯一 Metro 端口)'
  if (Test-PortInUse 8806) { Write-Ok '8806 已在监听,复用现有 Metro(浏览器预览/手机 bundle 同源)'; return }
  if (-not (Test-Path $TmpDir)) { New-Item -ItemType Directory -Path $TmpDir -Force | Out-Null }
  $nodeExe = Get-RealNode
  $nodeDir = Split-Path -Parent $nodeExe
  $npx = Join-Path $nodeDir 'npx.cmd'
  if (-not (Test-Path $npx)) { throw "未找到 npx: $npx" }
  Write-Info '启动 Metro @8806(隐藏 cmd.exe,SIGINT 免疫,日志 tmp/metro-mobile-rn.log)...'
  # 显式把宿主 Node 目录放到 PATH 最前,避免 agent 沙箱里的残缺 npm 抢到 npx。
  $metroCmd = "set `"PATH=$nodeDir;%PATH%`" && cd /d `"$MobileRn`" && set CI=1&& set EXPO_NO_TELEMETRY=1&& `"$npx`" expo start --port 8806"
  $proc = Start-Process -FilePath 'cmd.exe' `
    -ArgumentList @('/d', '/c', $metroCmd) `
    -WorkingDirectory $MobileRn `
    -WindowStyle Hidden `
    -RedirectStandardOutput $MetroLog `
    -RedirectStandardError "$MetroLog.err" `
    -PassThru
  Write-Ok "Metro 已派生 PID=$($proc.Id)"
  $deadline = (Get-Date).AddSeconds(90)
  while ((Get-Date) -lt $deadline) {
    try {
      $r = Invoke-WebRequest -Uri 'http://localhost:8806/status' -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
      if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) { Write-Ok 'Metro /status 就绪'; return }
    } catch {}
    Start-Sleep -Seconds 2
  }
  Write-Warn "Metro 90s 未就绪,继续执行(日志: $MetroLog)"
}

# ============================================================
# 4. gradle 构建(前台;后台任务会被环境 ~2min 终结)
# ============================================================
function Test-ApkHasAbi([string]$apk, [string]$abi) {
  if (-not (Test-Path $apk)) { return $false }
  $zip = $null
  try {
    Add-Type -AssemblyName System.IO.Compression.FileSystem -ErrorAction SilentlyContinue
    $zip = [System.IO.Compression.ZipFile]::OpenRead($apk)
    $hit = $zip.Entries | Where-Object { $_.FullName -like "lib/$abi/*" } | Select-Object -First 1
    return [bool]$hit
  } catch {
    return $false
  } finally {
    if ($zip) { $zip.Dispose() }
  }
}

function Invoke-GradleBuild([string]$Abi, [int64]$MinVersionCode = 0) {
  Write-Hdr 'Gradle debug APK(真机 ABI)'
  $existingCode = Get-ApkVersionCode $Apk
  $abiOk = Test-ApkHasAbi $Apk $Abi
  $needsBuild = $Build -or (-not $abiOk) -or ($MinVersionCode -gt 0 -and $existingCode -lt $MinVersionCode)
  if (-not $needsBuild) {
    Write-Ok "APK 已存在且包含 $Abi(versionCode=$existingCode),跳过构建(强制重建加 -Build): $Apk"
    return
  }
  # 不能拿“旧 APK 里的 versionCode”决定是否传 -PversionCode: 旧 APK 可能是在
  # 设备版本更低时构建的,重建时不传就会回落到 gradle 默认值并再次降级失败。
  # 只要真机已装版本可读,本轮构建就必须严格高于它。
  $targetCode = if ($MinVersionCode -gt 0) { [int64]$MinVersionCode } else { 0 }
  Write-Info "assembleDebug(单 ABI=$Abi,versionCode=$targetCode,前台执行,预计 1-5 分钟)..."
  $buildLog = Join-Path $TmpDir 'gradle-mobile-rn.log'
  $gradleArgs = @(':app:assembleDebug', "-PreactNativeArchitectures=$Abi", '--console=plain')
  if ($targetCode -gt 0) { $gradleArgs = @(':app:assembleDebug', "-PreactNativeArchitectures=$Abi", "-PversionCode=$targetCode", '--console=plain') }
  Push-Location (Join-Path $MobileRn 'android')
  try {
    & .\gradlew.bat @gradleArgs *> $buildLog
    if ($LASTEXITCODE -ne 0) { throw "gradle 构建失败 exit=$LASTEXITCODE(日志: $buildLog)" }
  } finally { Pop-Location }
  Write-Ok "构建成功 → $Apk"
}

# ============================================================
# 5. 安装 + reverse
# ============================================================
function Install-ToDevice([string]$serial) {
  Write-Hdr "安装到 $serial"
  if (-not (Test-Path $Apk)) { Write-Err "APK 不存在: $Apk"; exit 1 }
  # -d 允许 debug 版本号低于机器上已装的较新版本;调试包可降级覆盖,保留应用数据。
  & $Adb -s $serial install -r -d $Apk 2>&1 | Out-Host
  if ($LASTEXITCODE -ne 0) { Write-Err 'APK 安装失败(若为签名不一致,需先确认是否卸载旧包)'; exit 1 }
  & $Adb -s $serial reverse --remove-all 2>$null
  # 设备侧 8081 是 RN 硬编码默认 → 复用 8806 单 Metro;8802/8807 反代给真机调试 API。
  # 真机没有模拟器专属的 10.0.2.2,所以 API 端口必须走 adb reverse。
  & $Adb -s $serial reverse tcp:8081 tcp:8806
  & $Adb -s $serial reverse tcp:8802 tcp:8802
  & $Adb -s $serial reverse tcp:8807 tcp:8807
  Write-Ok 'adb reverse tcp:8081→tcp:8806 / tcp:8802 / tcp:8807 已设置'
}

# ============================================================
# 6. 启动 App + 截图
# ============================================================
function Launch-App([string]$serial) {
  Write-Hdr "启动 App(等待 ${WaitSec}s 后截图)"
  & $Adb -s $serial shell am force-stop $AppId 2>$null
  Start-Sleep -Seconds 1
  & $Adb -s $serial shell am start -n "$AppId/.MainActivity" 2>&1 | Out-Host
  if ($LASTEXITCODE -ne 0) { Write-Err "启动失败: $AppId/.MainActivity"; exit 1 }
  Start-Sleep -Seconds $WaitSec

  if (-not (Test-Path $TmpDir)) { New-Item -ItemType Directory -Path $TmpDir -Force | Out-Null }
  $shot = Join-Path $TmpDir ("mobile-screen-{0:yyyyMMdd-HHmmss}.png" -f (Get-Date))
  # exec-out 为二进制输出,须用 Start-Process 重定向保字节(PS 管道会按文本解码损坏 PNG)
  Start-Process -FilePath $Adb -ArgumentList @('-s', $serial, 'exec-out', 'screencap', '-p') `
    -RedirectStandardOutput $shot -NoNewWindow -Wait | Out-Null
  if ((Get-Item $shot).Length -gt 1000) {
    Write-Ok "截图已保存: $shot"
  } else {
    Write-Warn "截图过小(<1KB),App 可能仍在加载(红屏排查见 skill:mobile-rn-android-emulator)"
  }
}

# ============================================================
# Main
# ============================================================
Write-Hdr 'mobile-rn Android 一键启动(2026-09-03 流程)'
Write-Info "repo: $RepoRoot"
Write-Info "sdk:  $Sdk"

# 后端告警(不阻塞:真机通过 adb reverse 8802 访问 PC API)
if (-not (Test-PortInUse 8802)) {
  Write-Warn '后端 8802 未监听:App 内登录/API 将失败。请先运行 pwsh -File scripts/start-dev.ps1'
} else {
  Write-Ok '后端 8802 监听中'
}

Invoke-RnPatch
$serial = Ensure-Device
$abi = Get-DeviceAbi $serial
# 单 ABI 构建（-PreactNativeArchitectures=<abi>）时 AGP 把产物命名为 app-<abi>-debug.apk，
# 不会再产 app-debug.apk；不切过去，构建成功也会被后面判成「APK 不存在」。
$splitApk = Join-Path $MobileRn "android\app\build\outputs\apk\debug\app-$abi-debug.apk"
if (Test-Path $splitApk) { $Apk = $splitApk }
$installedVersion = Get-InstalledVersionCode $serial
$minVersionCode = if ($installedVersion -gt 0) { $installedVersion + 1 } else { 0 }
if ($installedVersion -gt 0) {
  Write-Info "真机已装版本 versionCode=$installedVersion;本次 debug 构建至少用 $minVersionCode(避免降级被拒)"
}
Ensure-Metro
Invoke-GradleBuild $abi $minVersionCode
Install-ToDevice $serial
Launch-App $serial

Write-Hdr '完成'
Write-Ok "设备: $serial | APK: $Apk"
Write-Ok "Metro 日志: $MetroLog | 截图: $TmpDir\mobile-screen-*.png"
Write-Info '提示:首次 bundle 编译需 1-3 分钟;若红屏且 Metro 无请求,检查 reverse(tcp:8081→tcp:8806)与 8806 端口'
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
