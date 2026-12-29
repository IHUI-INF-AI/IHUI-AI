#requires -Version 5.1
# 说明(2026-12-26):计划任务 IHUI-DesktopWallpaper 用 powershell.exe(Windows PowerShell 5.1)调本脚本,
# 原 #requires -Version 7 会在 5.1 上直接报版本不满足(Last Result=1),注释改为 5.1;脚本正文不依赖 PS7 语法。
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# IHUI 数据大屏壁纸 · 用户会话引导
# 由计划任务 IHUI-DesktopWallpaper（登录时触发）或自动部署循环服务在用户会话中调起。
# 幂等：可反复执行，只会补齐缺失项。
#   1) 任务栏纯黑（写 HKCU，仅在本机生效）
#   2) 登录令牌 .admin-token（缺失时写入内嵌 10 年令牌）
#   3) 开机自启快捷方式（双保险，与计划任务并存）
#   4) 启动壁纸宿主并挂载桌面
$ErrorActionPreference = 'Continue'
$Dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Exe = Join-Path $Dir 'WallWebViewer.exe'
$LogDir = Join-Path $env:LOCALAPPDATA 'IHUIWallpaper'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$BootLog = Join-Path $LogDir 'boot.log'

function BLog([string]$m) {
    ('[' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '] ' + $m) |
        Out-File -LiteralPath $BootLog -Append -Encoding UTF8
}

# 清理残留的本壁纸 WebView2 进程并等它们真正退出（释放 wv2\EBWebView 用户数据目录锁）：
# 宿主退出后子进程可能还要几秒到几十秒才彻底退出，不等就拉起新宿主会 0x800700AA「请求的资源在使用中」反复重试。
function Clear-StaleWebView2([int]$WaitSeconds = 12) {
    $maxCount = 0
    $attempt = 0
    $deadline = (Get-Date).AddSeconds($WaitSeconds)
    while ($true) {
        try {
            $stale = @(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" -ErrorAction SilentlyContinue |
                Where-Object { $_.CommandLine -and $_.CommandLine -match 'IHUIWallpaper\\wv2\\EBWebView' } |
                Where-Object { Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue })
            if ($stale.Count -eq 0) { break }
            if ($stale.Count -gt $maxCount) { $maxCount = $stale.Count }
            $attempt++
            foreach ($sp in $stale) {
                try { Stop-Process -Id $sp.ProcessId -Force -ErrorAction Stop }
                catch { if ($_.Exception.Message -notmatch 'Cannot find a process') { BLog ('stale webview2 kill failed pid=' + $sp.ProcessId + ': ' + $_.Exception.Message) } }
            }
        } catch { break }
        if ((Get-Date) -ge $deadline) { BLog ('stale webview2 still alive after wait: count=' + $stale.Count + ' attempts=' + $attempt); break }
        Start-Sleep -Milliseconds 500
    }
    return $maxCount
}

# 内嵌默认令牌：admin / 李总（10 年有效，2036 年到期）
$DefaultToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIzMDc2M2Q5Zi1hNGM0LTRmMGMtODRjMy0xNmQ2YjhhNjdjMzUiLCJ1c2VySWQiOiIzMDc2M2Q5Zi1hNGM0LTRmMGMtODRjMy0xNmQ2YjhhNjdjMzUiLCJwaG9uZSI6IjE4NjQzMzg5ODA4IiwiZmFtaWx5SWQiOiI0YzZiZTcwMi03YWZlLTRiNjMtYmM2OS05Y2U2MjE5OWFmOTgiLCJyb2xlSWQiOjEsImlzcyI6ImlodWktYWkiLCJhdWQiOiJpaHVpLWFpLXVzZXJzIiwiaWF0IjoxNzk4NTIzNjc2LCJleHAiOjIxMTM4ODM2NzZ9.rkadCLtypsp7k9xTZNt4F7zx3QSnklITsBNT7O3V4B8'

try {
    if (-not (Test-Path -LiteralPath $Exe)) { BLog 'exe missing, skip'; exit 0 }
    BLog 'session boot start'

    # ---------- 0) 运行库兜底：仓库 *.dll 被 gitignore，新克隆/清理后宿主同目录可能缺 WebView2 运行库；
    # 缺失时从打包资源目录(apps/desktop/src-tauri/wallboard)补回，避免宿主启动即退出。
    try {
        $pkgDir = [IO.Path]::GetFullPath((Join-Path $Dir '..\..\..\apps\desktop\src-tauri\wallboard'))
        foreach ($dll in 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll') {
            $dstDll = Join-Path $Dir $dll
            if (-not (Test-Path -LiteralPath $dstDll)) {
                $srcDll = Join-Path $pkgDir $dll
                if (Test-Path -LiteralPath $srcDll) {
                    try { Copy-Item -LiteralPath $srcDll -Destination $dstDll -Force; BLog ('restored runtime dll ' + $dll) } catch { }
                }
            }
        }
    } catch { }

    # ---------- 1) 任务栏纯黑（幂等，值不符才写并重启资源管理器） ----------
    $pers = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize'
    $dwm = 'HKCU:\Software\Microsoft\Windows\DWM'
    $accent = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Accent'
    $blackOk = $false
    try {
        $cp = (Get-ItemProperty -LiteralPath $pers -Name ColorPrevalence -ErrorAction SilentlyContinue).ColorPrevalence
        $et = (Get-ItemProperty -LiteralPath $pers -Name EnableTransparency -ErrorAction SilentlyContinue).EnableTransparency
        $ac = (Get-ItemProperty -LiteralPath $dwm -Name AccentColor -ErrorAction SilentlyContinue).AccentColor
        $acm = (Get-ItemProperty -LiteralPath $accent -Name AccentColorMenu -ErrorAction SilentlyContinue).AccentColorMenu
        $acU = 0
        if ($null -ne $ac) { $acU = [uint32]([int64]$ac -band 0xFFFFFFFF) }
        $acmU = 0
        if ($null -ne $acm) { $acmU = [uint32]([int64]$acm -band 0xFFFFFFFF) }
        if ($cp -eq 1 -and $et -eq 0 -and $acU -eq 4278190080 -and $acmU -eq 4278190080) { $blackOk = $true }
    } catch { }
    if (-not $blackOk) {
        try {
            function Set-Dword([string]$sub, [string]$name, [int]$value) {
                $k = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey($sub)
                if ($k) { $k.SetValue($name, $value, [Microsoft.Win32.RegistryValueKind]::DWord); $k.Close() }
            }
            Set-Dword 'Software\Microsoft\Windows\DWM' 'AccentColor' -16777216
            Set-Dword 'Software\Microsoft\Windows\CurrentVersion\Explorer\Accent' 'AccentColorMenu' -16777216
            Set-Dword 'Software\Microsoft\Windows\CurrentVersion\Themes\Personalize' 'ColorPrevalence' 1
            Set-Dword 'Software\Microsoft\Windows\CurrentVersion\Themes\Personalize' 'EnableTransparency' 0
            BLog 'taskbar black written; restarting explorer'
            Get-Process explorer -ErrorAction SilentlyContinue | ForEach-Object { try { $_.Kill() } catch { } }
            Start-Sleep -Seconds 4
        } catch { BLog ('taskbar black error: ' + $_.Exception.Message) }
    } else {
        BLog 'taskbar already black'
    }

    # ---------- 2) 登录令牌 ----------
    $tokenPath = Join-Path $Dir '.admin-token'
    $needToken = $false
    if (-not (Test-Path -LiteralPath $tokenPath)) {
        $needToken = $true
    } else {
        # 令牌续期兜底：.admin-token 里的 JWT 已过期、格式损坏或剩余不足 30 天 → 用内嵌 10 年令牌覆盖
        try {
            $curTok = (Get-Content -LiteralPath $tokenPath -Raw).Trim()
            $parts = $curTok.Split('.')
            if ($parts.Length -ne 3) { $needToken = $true }
            else {
                $pl = $parts[1].Replace('-', '+').Replace('_', '/')
                switch ($pl.Length % 4) { 2 { $pl += '==' } 3 { $pl += '=' } }
                $payload = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($pl)) | ConvertFrom-Json
                $threshold = ([DateTimeOffset]::UtcNow.AddDays(30)).ToUnixTimeSeconds()
                if (-not $payload.exp -or [int64]$payload.exp -lt $threshold) { $needToken = $true }
            }
        } catch { $needToken = $true }
    }
    if ($needToken) {
        [IO.File]::WriteAllText($tokenPath, $DefaultToken, (New-Object System.Text.UTF8Encoding($false)))
        BLog 'admin token written'
    }

    # ---------- 3) 开机自启快捷方式（双保险） ----------
    try {
        $lnkPath = Join-Path ([Environment]::GetFolderPath('Startup')) 'IHUI 数据大屏壁纸.lnk'
        $needLnk = $true
        if (Test-Path -LiteralPath $lnkPath) {
            $sh0 = New-Object -ComObject WScript.Shell
            $cur = $sh0.CreateShortcut($lnkPath)
            if ($cur.TargetPath -eq $Exe) { $needLnk = $false }
        }
        if ($needLnk) {
            $sh = New-Object -ComObject WScript.Shell
            $lnk = $sh.CreateShortcut($lnkPath)
            $lnk.TargetPath = $Exe
            $lnk.WorkingDirectory = $Dir
            $lnk.Description = 'IHUI 数据大屏可交互桌面壁纸'
            $lnk.Save()
            BLog 'startup shortcut created'
        }
    } catch { BLog ('startup lnk error: ' + $_.Exception.Message) }

    # ---------- 4) 启动壁纸 ----------
    # 用户模式优先（2026-12-13 立）：普通用户开了「首页常驻桌面」时，admin 大屏不再抢占。
    $modeFile = Join-Path $env:LOCALAPPDATA 'IHUIWallpaper\mode.txt'
    if ((Test-Path -LiteralPath $modeFile) -and ((Get-Content -LiteralPath $modeFile -Raw).Trim() -eq 'user')) {
        BLog 'user wallpaper active, skip admin wallpaper'
        exit 0
    }
    $running = Get-Process WallWebViewer -ErrorAction SilentlyContinue | Where-Object { $_.SessionId -ne 0 }
    if ($running) {
        $responsive = $running | Where-Object { $_.Responding }
        if ($responsive) {
            BLog ('already running pid=' + ($responsive | Select-Object -First 1).Id)
        } else {
            # 宿主进程在但窗口无响应（卡死）→ 杀掉重走启动流程
            BLog 'running host not responding, restart'
            $running | ForEach-Object { try { $_.Kill() } catch { } }
            Start-Sleep -Seconds 2
            $running = $null
        }
    }
    if (-not $running) {
        # 清掉上次宿主退出后可能残留的本壁纸 WebView2 进程并等目录锁释放：它们若还占着用户数据目录(wv2\EBWebView)，
        # 新宿主初始化会报 0x800700AA「请求的资源在使用中」并反复重试几十秒。
        try {
            $cleaned = Clear-StaleWebView2 12
            if ($cleaned -gt 0) { BLog ('cleaned stale webview2 procs=' + $cleaned) }
        } catch { }
        $hostLog = Join-Path $LogDir 'host.log'
        $logMark = 0
        if (Test-Path -LiteralPath $hostLog) { try { $logMark = (Get-Item -LiteralPath $hostLog).Length } catch { } }
        Start-Process -FilePath $Exe -WorkingDirectory $Dir | Out-Null
        BLog 'wallpaper started'
        # 健康检查：最多等 60 秒，每秒检查本次启动后追加的 host.log——见到 cookie injected / nav done
        # 立即算健康并结束。计划任务(提权上下文)里 WebView2 冷启动实测要 13~17 秒；若旧 WebView2 进程
        # 释放数据目录锁慢，宿主会每 5 秒自重试 init（实测累计可达 45 秒+），等足 60 秒避免把马上要成功的
        # 宿主误杀重来。到点仍未见才杀掉重试一次。
        # 只认本次启动之后新追加的日志：旧实现 Tail 8 会把上一次会话的 cookie injected/nav done 误判成本次健康。
        $healthy = $false
        for ($sec = 0; $sec -lt 60; $sec++) {
            Start-Sleep -Seconds 1
            if (-not (Test-Path -LiteralPath $hostLog)) { continue }
            try {
                $fs = [IO.File]::Open($hostLog, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
                try {
                    if ($fs.Length -lt $logMark) { $logMark = 0 }  # 日志刚被轮转清空 → 从头读
                    if ($fs.Length -gt $logMark) {
                        $fs.Seek($logMark, [IO.SeekOrigin]::Begin) | Out-Null
                        $sr = New-Object IO.StreamReader($fs)
                        $appended = $sr.ReadToEnd()
                        if ($appended -match 'cookie injected|nav done') { $healthy = $true }
                    }
                } finally { $fs.Close() }
            } catch { }
            if ($healthy) { break }
        }
        if (-not $healthy) {
            BLog 'startup unhealthy, retry once'
            Get-Process WallWebViewer -ErrorAction SilentlyContinue | ForEach-Object { try { $_.Kill() } catch { } }
            Start-Sleep -Seconds 3
            try {
                $cleaned = Clear-StaleWebView2 12
                if ($cleaned -gt 0) { BLog ('cleaned stale webview2 procs=' + $cleaned) }
            } catch { }
            Start-Process -FilePath $Exe -WorkingDirectory $Dir | Out-Null
            BLog 'wallpaper restarted'
        }
    }
} catch {
    BLog ('fatal: ' + $_.Exception.Message)
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
