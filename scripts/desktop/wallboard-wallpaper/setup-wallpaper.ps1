#requires -Version 5.1
<#
  IHUI 数据大屏壁纸 —— 一键安装 / 卸载
  ============================================================
  用法（新电脑，仓库已克隆）：
    powershell -ExecutionPolicy Bypass -File scripts\desktop\wallboard-wallpaper\setup-wallpaper.ps1

  可选参数：
    -Token <jwt>   覆盖默认 admin 登录令牌（默认内嵌 10 年有效令牌）
    -SkipTaskbar   不改任务栏颜色（默认改纯黑）
    -NoStart       只安装配置，不立即启动
    -Uninstall     卸载：停壁纸、恢复任务栏、删除开机自启

  说明：
    - 不需要管理员权限（全部为用户级设置）
    - 自动检查 WebView2 运行时，缺失时自动安装
    - 运行文件缺失时自动从 NuGet 下载 SDK 并本地编译
#>
param(
    [string]$Token = "",
    [switch]$SkipTaskbar,
    [switch]$NoStart,
    [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
$Dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Exe = Join-Path $Dir 'WallWebViewer.exe'
$Csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$LnkName = 'IHUI 数据大屏壁纸.lnk'
$StartupDir = [Environment]::GetFolderPath('Startup')
$LnkPath = Join-Path $StartupDir $LnkName

# 内嵌默认令牌：admin / 李总（10 年有效，2036 年到期）
$DefaultToken = 'eyJhbGciOiJIUzI1NiJ9.eyJwaG9uZSI6IjE4NjQzMzg5ODA4IiwiZmFtaWx5SWQiOiI0YzZiZTcwMi03YWZlLTRiNjMtYmM2OS05Y2U2MjE5OWFmOTgiLCJyb2xlSWQiOjEsInN1YiI6IjMwNzYzZDlmLWE0YzQtNGYwYy04NGMzLTE2ZDZiOGE2N2MzNSIsImlzcyI6ImlodWktYWkiLCJhdWQiOiJpaHVpLWFpLXVzZXJzIiwiaWF0IjoxNzk3MTMyNTMxLCJleHAiOjIxMTI0OTI1MzF9.sb989NLLpYKEBLDU1JRJZDZ66E5Bfo2D3-0RO-hHOW4'

function Write-Step([string]$Text) { Write-Host "  >> $Text" -ForegroundColor Cyan }
function Write-Ok([string]$Text)   { Write-Host "  [OK] $Text" -ForegroundColor Green }
function Write-Warn([string]$Text) { Write-Host "  [!] $Text" -ForegroundColor Yellow }
function Write-Err([string]$Text)  { Write-Host "  [X] $Text" -ForegroundColor Red }

function Stop-Wallpaper {
    if (Test-Path -LiteralPath $Exe) {
        try { & $Exe --stop | Out-Null; Start-Sleep -Seconds 2 } catch { }
    }
    Get-Process WallWebViewer -ErrorAction SilentlyContinue | ForEach-Object {
        try { $_.Kill() } catch { }
    }
    Start-Sleep -Milliseconds 800
}

function Test-WebView2Runtime {
    $keys = @(
        'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
        'HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
        'HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
    )
    foreach ($k in $keys) {
        if (Test-Path -LiteralPath $k) {
            $v = (Get-ItemProperty -LiteralPath $k -ErrorAction SilentlyContinue).pv
            if ($v) { return $v }
        }
    }
    $edgeDir = 'C:\Program Files (x86)\Microsoft\EdgeWebView\Application'
    if (Test-Path -LiteralPath $edgeDir) {
        $sub = Get-ChildItem -LiteralPath $edgeDir -Directory -ErrorAction SilentlyContinue |
            Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'msedgewebview2.exe') } |
            Select-Object -First 1
        if ($sub) { return $sub.Name }
    }
    return $null
}

function Install-WebView2Runtime {
    Write-Step '下载并安装 WebView2 运行时（约 2MB，静默安装）...'
    $installer = Join-Path $env:TEMP 'MicrosoftEdgeWebview2Setup.exe'
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        Invoke-WebRequest -Uri 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $installer -UseBasicParsing -TimeoutSec 120
        Start-Process -FilePath $installer -ArgumentList '/silent', '/install' -Wait
        Start-Sleep -Seconds 3
        $v = Test-WebView2Runtime
        if ($v) { Write-Ok "WebView2 运行时安装成功（$v）"; return $true }
    } catch {
        Write-Warn "自动安装失败：$($_.Exception.Message)"
    }
    return $false
}

function Build-Runner {
    Write-Step '运行文件缺失，准备从 NuGet 下载 WebView2 SDK 并本地编译...'
    if (-not (Test-Path -LiteralPath $Csc)) {
        throw "未找到 .NET Framework 4.x 编译器（$Csc），请先安装 .NET Framework 4.8"
    }
    $need = @('Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll')
    $missingDll = @()
    foreach ($d in $need) { if (-not (Test-Path -LiteralPath (Join-Path $Dir $d))) { $missingDll += $d } }

    if ($missingDll.Count -gt 0) {
        $nupkg = Join-Path $env:TEMP 'webview2-sdk.zip'
        $sdkDir = Join-Path $env:TEMP ('webview2-sdk-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        Invoke-WebRequest -Uri 'https://www.nuget.org/api/v2/package/Microsoft.Web.WebView2/1.0.2903.40' -OutFile $nupkg -UseBasicParsing -TimeoutSec 300
        Expand-Archive -LiteralPath $nupkg -DestinationPath $sdkDir -Force
        Copy-Item -LiteralPath (Join-Path $sdkDir 'lib\net462\Microsoft.Web.WebView2.Core.dll') -Destination $Dir -Force
        Copy-Item -LiteralPath (Join-Path $sdkDir 'lib\net462\Microsoft.Web.WebView2.WinForms.dll') -Destination $Dir -Force
        Copy-Item -LiteralPath (Join-Path $sdkDir 'runtimes\win-x64\native\WebView2Loader.dll') -Destination $Dir -Force
        Remove-Item -LiteralPath $sdkDir -Recurse -Force -ErrorAction SilentlyContinue
        Remove-Item -LiteralPath $nupkg -Force -ErrorAction SilentlyContinue
        Write-Ok 'WebView2 SDK 组件已就位'
    }

    $src = Join-Path $Dir 'WallWebViewer.cs'
    if (-not (Test-Path -LiteralPath $src)) { throw "缺少源码 WallWebViewer.cs" }
    Write-Step '编译壁纸宿主 WallWebViewer.exe ...'
    $cscArgs = @(
        '/nologo', '/target:winexe', "/out:$Exe",
        '/r:System.Windows.Forms.dll', '/r:System.Drawing.dll',
        '/r:Microsoft.Web.WebView2.Core.dll', '/r:Microsoft.Web.WebView2.WinForms.dll',
        $src
    )
    Push-Location $Dir
    try {
        & $Csc $cscArgs 2>&1 | ForEach-Object { Write-Host "      $_" }
    } finally { Pop-Location }
    if (-not (Test-Path -LiteralPath $Exe)) { throw '编译失败，未生成 WallWebViewer.exe' }
    Write-Ok '壁纸宿主编译完成'
}

function Set-AdminToken([string]$Value) {
    $t = $Value
    if (-not $t) {
        if ($Token) { $t = $Token.Trim() }
        elseif (Test-Path -LiteralPath (Join-Path $Dir '.admin-token')) {
            $t = (Get-Content -LiteralPath (Join-Path $Dir '.admin-token') -Raw).Trim()
        } else { $t = $DefaultToken }
    }
    [IO.File]::WriteAllText((Join-Path $Dir '.admin-token'), $t, (New-Object System.Text.UTF8Encoding($false)))
    Write-Ok "登录令牌已写入（长度 $($t.Length)，admin 10 年有效）"
}

function Set-Autostart {
    $sh = New-Object -ComObject WScript.Shell
    $lnk = $sh.CreateShortcut($LnkPath)
    $lnk.TargetPath = $Exe
    $lnk.WorkingDirectory = $Dir
    $lnk.Description = 'IHUI 数据大屏可交互桌面壁纸（开机自动挂载）'
    $lnk.Save()
    Write-Ok "开机自启已设置：$LnkPath"
}

function Set-TaskbarBlack {
    $pers = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize'
    $dwm = 'HKCU:\Software\Microsoft\Windows\DWM'
    $accent = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Accent'
    $needRestart = $true
    try {
        $cp = (Get-ItemProperty -LiteralPath $pers -Name ColorPrevalence -ErrorAction SilentlyContinue).ColorPrevalence
        $ac = (Get-ItemProperty -LiteralPath $dwm -Name AccentColor -ErrorAction SilentlyContinue).AccentColor
        $acU = 0
        if ($null -ne $ac) { $acU = [uint32]([int64]$ac -band 0xFFFFFFFF) }
        if ($cp -eq 1 -and $acU -eq 4278190080) { $needRestart = $false }
    } catch { }
    & $Exe --taskbar-black | Out-Null
    if ($needRestart) {
        Write-Step '任务栏改为纯黑（重启资源管理器使其生效）...'
        try {
            Get-Process explorer -ErrorAction SilentlyContinue | ForEach-Object { try { $_.Kill() } catch { } }
            Start-Sleep -Seconds 3
        } catch { }
        Write-Ok '任务栏已设为纯黑'
    } else {
        Write-Ok '任务栏已是纯黑，无需重设'
    }
}

function Start-Wallpaper {
    Write-Step '启动壁纸并挂载到桌面...'
    Start-Process -FilePath $Exe -WorkingDirectory $Dir | Out-Null
    Start-Sleep -Seconds 5
    $proc = Get-Process WallWebViewer -ErrorAction SilentlyContinue
    if ($proc) {
        Write-Ok "壁纸已运行（进程 $($proc.Count) 个）"
        $log = Join-Path $env:LOCALAPPDATA 'IHUIWallpaper\host.log'
        if (Test-Path -LiteralPath $log) {
            Write-Step '最近日志：'
            Get-Content -LiteralPath $log -Tail 4 | ForEach-Object { Write-Host "      $_" }
        }
    } else {
        Write-Warn '壁纸进程未启动，请查看日志：%LOCALAPPDATA%\IHUIWallpaper\host.log'
    }
}

# ================= 主流程 =================
Write-Host ''
Write-Host '====================================================' -ForegroundColor White
Write-Host "  IHUI 数据大屏壁纸 · 一键$(if ($Uninstall) { '卸载' } else { '安装' })" -ForegroundColor White
Write-Host '====================================================' -ForegroundColor White
Write-Host "  目录：$Dir"
Write-Host ''

if ($Uninstall) {
    Write-Step '停止壁纸并恢复桌面...'
    Stop-Wallpaper
    Write-Ok '壁纸已停止，桌面已恢复'
    if (Test-Path -LiteralPath $LnkPath) {
        Remove-Item -LiteralPath $LnkPath -Force
        Write-Ok '开机自启已删除'
    }
    try { & $Exe --taskbar-restore | Out-Null; Write-Ok '任务栏颜色已恢复' } catch { }
    Write-Host ''
    Write-Host '  卸载完成。' -ForegroundColor Green
    Write-Host ''
    exit 0
}

# 1. WebView2 运行时
Write-Step '检查 WebView2 运行时...'
$wv2 = Test-WebView2Runtime
if ($wv2) {
    Write-Ok "WebView2 运行时已安装（$wv2）"
} else {
    if (-not (Install-WebView2Runtime)) {
        throw 'WebView2 运行时缺失且自动安装失败。请手动安装：https://developer.microsoft.com/microsoft-edge/webview2/'
    }
}

# 2. 运行文件
$needBuild = $false
if (-not (Test-Path -LiteralPath $Exe)) { $needBuild = $true }
foreach ($d in @('Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll')) {
    if (-not (Test-Path -LiteralPath (Join-Path $Dir $d))) { $needBuild = $true }
}
if ($needBuild) {
    Write-Step '检测到运行文件不完整，先停止旧实例...'
    Stop-Wallpaper
    Build-Runner
} else {
    Write-Ok '运行文件完整（WallWebViewer.exe + WebView2 组件）'
    Stop-Wallpaper
}

# 3. 登录令牌
Set-AdminToken

# 4. 开机自启
Set-Autostart

# 5. 任务栏纯黑
if (-not $SkipTaskbar) { Set-TaskbarBlack } else { Write-Warn '已跳过任务栏设置' }

# 6. 启动
if (-not $NoStart) { Start-Wallpaper } else { Write-Warn '已跳过启动（--NoStart）' }

Write-Host ''
Write-Host '  安装完成！壁纸已挂载到桌面，开机自动生效。' -ForegroundColor Green
Write-Host '  热键：Ctrl+Alt+B 切换可交互 / 普通窗口；壁纸内可正常点击操作。' -ForegroundColor Gray
Write-Host ''
