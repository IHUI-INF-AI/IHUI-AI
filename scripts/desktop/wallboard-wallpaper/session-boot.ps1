# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#requires -Version 7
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
# 大屏地址单一真相源：显式通过 --url 传给宿主，不再依赖 exe 内硬编码地址。
# 根治「源码改了地址但 exe 没重编译 → 加载旧地址 404」的问题：无论 exe 新旧都以这里为准。
$WallboardUrl = 'https://www.aizhs.top/admin/monitor/panels?view=wallboard'
$LaunchArgs = '--url=' + $WallboardUrl
$LogDir = Join-Path $env:LOCALAPPDATA 'IHUIWallpaper'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$BootLog = Join-Path $LogDir 'boot.log'

function BLog([string]$m) {
    ('[' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '] ' + $m) |
        Out-File -LiteralPath $BootLog -Append -Encoding UTF8
}

# 内嵌默认令牌：admin / 李总（10 年有效，2036 年到期）
$DefaultToken = 'eyJhbGciOiJIUzI1NiJ9.eyJwaG9uZSI6IjE4NjQzMzg5ODA4IiwiZmFtaWx5SWQiOiI0YzZiZTcwMi03YWZlLTRiNjMtYmM2OS05Y2U2MjE5OWFmOTgiLCJyb2xlSWQiOjEsInN1YiI6IjMwNzYzZDlmLWE0YzQtNGYwYy04NGMzLTE2ZDZiOGE2N2MzNSIsImlzcyI6ImlodWktYWkiLCJhdWQiOiJpaHVpLWFpLXVzZXJzIiwiaWF0IjoxNzk3MTMyNTMxLCJleHAiOjIxMTI0OTI1MzF9.sb989NLLpYKEBLDU1JRJZDZ66E5Bfo2D3-0RO-hHOW4'

try {
    if (-not (Test-Path -LiteralPath $Exe)) { BLog 'exe missing, skip'; exit 0 }
    BLog 'session boot start'

    # ---------- 1) 任务栏纯黑（幂等，值不符才写并重启资源管理器） ----------
    $pers = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize'
    $dwm = 'HKCU:\Software\Microsoft\Windows\DWM'
    $accent = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Accent'
    $blackOk = $false
    try {
        $cp = (Get-ItemProperty -LiteralPath $pers -Name ColorPrevalence -ErrorAction SilentlyContinue).ColorPrevalence
        $ac = (Get-ItemProperty -LiteralPath $dwm -Name AccentColor -ErrorAction SilentlyContinue).AccentColor
        $acU = 0
        if ($null -ne $ac) { $acU = [uint32]([int64]$ac -band 0xFFFFFFFF) }
        if ($cp -eq 1 -and $acU -eq 4278190080) { $blackOk = $true }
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
    if (-not (Test-Path -LiteralPath $tokenPath)) {
        [IO.File]::WriteAllText($tokenPath, $DefaultToken, (New-Object System.Text.UTF8Encoding($false)))
        BLog 'admin token written'
    }

    # ---------- 3) 开机自启快捷方式（双保险） ----------
    # 根治：lnk 必须带 --url 参数（与 session-boot 同一真相源），否则会退回 exe 内硬编码的旧地址。
    # 已存在但参数不符（旧 lnk）也要重建。
    try {
        $lnkPath = Join-Path ([Environment]::GetFolderPath('Startup')) 'IHUI 数据大屏壁纸.lnk'
        $needLnk = $true
        if (Test-Path -LiteralPath $lnkPath) {
            $sh0 = New-Object -ComObject WScript.Shell
            $cur = $sh0.CreateShortcut($lnkPath)
            if ($cur.TargetPath -eq $Exe -and $cur.Arguments -eq $LaunchArgs) { $needLnk = $false }
        }
        if ($needLnk) {
            $sh = New-Object -ComObject WScript.Shell
            $lnk = $sh.CreateShortcut($lnkPath)
            $lnk.TargetPath = $Exe
            $lnk.Arguments = $LaunchArgs
            $lnk.WorkingDirectory = $Dir
            $lnk.Description = 'IHUI 数据大屏可交互桌面壁纸'
            $lnk.Save()
            BLog ('startup shortcut created/updated with url=' + $WallboardUrl)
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
        BLog ('already running pid=' + ($running | Select-Object -First 1).Id)
    } else {
        Start-Process -FilePath $Exe -ArgumentList $LaunchArgs -WorkingDirectory $Dir | Out-Null
        BLog ('wallpaper started with url=' + $WallboardUrl)
        # 健康检查：10 秒内 WebView2 未见初始化（受限令牌等环境差异会卡住），杀掉重试一次
        Start-Sleep -Seconds 10
        $hostLog = Join-Path $LogDir 'host.log'
        $healthy = $false
        if (Test-Path -LiteralPath $hostLog) {
            try {
                $tail = Get-Content -LiteralPath $hostLog -Tail 8 -ErrorAction SilentlyContinue
                if (($tail -join "`n") -match 'cookie injected|nav done ok=True') { $healthy = $true }
            } catch { }
        }
        if (-not $healthy) {
            BLog 'startup unhealthy, retry once'
            Get-Process WallWebViewer -ErrorAction SilentlyContinue | ForEach-Object { try { $_.Kill() } catch { } }
            Start-Sleep -Seconds 3
            Start-Process -FilePath $Exe -ArgumentList $LaunchArgs -WorkingDirectory $Dir | Out-Null
            BLog 'wallpaper restarted with url'
        }
    }
} catch {
    BLog ('fatal: ' + $_.Exception.Message)
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
