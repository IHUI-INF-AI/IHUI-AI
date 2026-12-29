#requires -Version 5.1
# 说明(2026-12-29):计划任务宿主 pwsh 7 优先、缺失时回落系统自带 powershell.exe 5.1，
# 原 #requires -Version 7 会让回落路径直接报版本不满足；脚本正文不依赖 PS7 语法。
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# IHUI 数据大屏壁纸 · 自愈装配（项目自带，随服务自动生效）
# 由 IHUI-DEPLOYLOOP 每轮调用；也可独立执行。适配迁移到新电脑：
#   - 找得到桌面（有 explorer 进程）才动作，Session 0 无桌面时自动跳过；
#   - 注册计划任务 IHUI-DesktopWallpaper（用户登录触发，Session 0 无法直接拉起桌面进程）；
#   - 当前会话里没有壁纸进程时，触发计划任务在用户会话执行 session-boot.ps1；
#   - 运行文件、令牌、自启、任务栏全部由 session-boot.ps1 幂等补齐。
param([switch]$Quiet)

$ErrorActionPreference = 'Continue'
$Dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Exe = Join-Path $Dir 'WallWebViewer.exe'
$BootScript = Join-Path $Dir 'session-boot.ps1'
$TaskName = 'IHUI-DesktopWallpaper'
# 计划任务宿主：pwsh 7 优先，系统自带 powershell.exe 兜底
$PsExe = Join-Path $env:ProgramFiles 'PowerShell\7\pwsh.exe'
if (-not (Test-Path -LiteralPath $PsExe)) { $PsExe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe' }
$StateDir = Join-Path $env:ProgramData 'IHUI'
$StateFile = Join-Path $StateDir 'wallpaper-ensure.json'
$EnsureLog = Join-Path $StateDir 'ensure.log'

New-Item -ItemType Directory -Force -Path $StateDir | Out-Null
function ELog([string]$m) {
    if ($Quiet) { return }
    ('[' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '] ' + $m) |
        Out-File -LiteralPath $EnsureLog -Append -Encoding UTF8
}

# 0) 环境门槛：非 Windows / 无桌面会话 / 运行文件缺失 → 静默跳过
if ($env:OS -ne 'Windows_NT') { exit 0 }
$explorer = Get-Process explorer -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $explorer) { exit 0 }

if (-not (Test-Path -LiteralPath $Exe) -or -not (Test-Path -LiteralPath $BootScript)) { ELog 'runner files missing, skip'; exit 0 }

# 0.5) admin 限定（2026-12-13 立）：数据大屏壁纸注入的是 10 年 admin 令牌，
#      只许装配在 admin 账号的电脑上。解析 session-boot.ps1 内嵌 JWT 的 roleId，
#      不是 admin(roleId=1) 就静默退出 —— 普通用户电脑上跑这个仓库也不会装出
#      「别人的 admin 大屏」；普通用户用桌面端设置里的「首页常驻桌面」自助开关。
$isAdminHost = $false
try {
    $bootText = Get-Content -LiteralPath $BootScript -Raw
    $m = [regex]::Match($bootText, 'eyJ[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+')
    if ($m.Success) {
        $payload = ($m.Value.Split('.'))[1].Replace('-', '+').Replace('_', '/')
        switch ($payload.Length % 4) { 2 { $payload += '==' } 3 { $payload += '=' } }
        $payloadJson = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)) | ConvertFrom-Json
        if ($payloadJson.roleId -eq 1) { $isAdminHost = $true }
    }
} catch { }
if (-not $isAdminHost) { ELog 'not admin host, skip (普通用户仅支持自助首页壁纸)'; exit 0 }


# 1) 计划任务：不存在或指向旧路径时重建（迁移后 repo 路径变化会自动纠正）
$needCreate = $true
try {
    $xmlOut = & schtasks.exe /Query /TN $TaskName /XML 2>$null
    if ($LASTEXITCODE -eq 0 -and $xmlOut) {
        $joined = ($xmlOut -join "`n")
        if ($joined -match [regex]::Escape('session-boot.ps1') -and $joined.IndexOf($BootScript, [StringComparison]::OrdinalIgnoreCase) -ge 0) {
            $needCreate = $false
        }
    }
} catch { }

if ($needCreate) {
    try {
        $owner = $null
        $cim = Get-CimInstance Win32_Process -Filter "Name='explorer.exe'" -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($cim) { $owner = Invoke-CimMethod -InputObject $cim -MethodName GetOwner }
        $runAs = ''
        if ($owner -and $owner.User) {
            if ($owner.Domain) { $runAs = $owner.Domain + '\' + $owner.User } else { $runAs = $owner.User }
        }
        if (-not $runAs) { ELog 'cannot resolve desktop user, skip task create'; exit 0 }

        $xml = @"
<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>IHUI 数据大屏壁纸 - 登录自动挂载</Description>
  </RegistrationInfo>
  <Triggers>
    <LogonTrigger>
      <Enabled>true</Enabled>
      <UserId>$runAs</UserId>
    </LogonTrigger>
  </Triggers>
  <Principals>
    <Principal id="Author">
      <UserId>$runAs</UserId>
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>HighestAvailable</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowHardTerminate>true</AllowHardTerminate>
    <StartWhenAvailable>true</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable>
    <IdleSettings>
      <StopOnIdleEnd>false</StopOnIdleEnd>
      <RestartOnIdle>false</RestartOnIdle>
    </IdleSettings>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
    <Hidden>false</Hidden>
    <RunOnlyIfIdle>false</RunOnlyIfIdle>
    <WakeToRun>false</WakeToRun>
    <ExecutionTimeLimit>PT15M</ExecutionTimeLimit>
    <Priority>7</Priority>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>$PsExe</Command>
      <Arguments>-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "$BootScript"</Arguments>
    </Exec>
  </Actions>
</Task>
"@
        $xmlPath = Join-Path $env:TEMP ('ihui-wallpaper-task-' + [Guid]::NewGuid().ToString('N').Substring(0, 8) + '.xml')
        [IO.File]::WriteAllText($xmlPath, $xml, [Text.Encoding]::Unicode)
        & schtasks.exe /Create /F /TN $TaskName /XML $xmlPath 2>&1 | Out-Null
        Remove-Item -LiteralPath $xmlPath -Force -ErrorAction SilentlyContinue
        if ($LASTEXITCODE -eq 0) { ELog ('task created for ' + $runAs) } else { ELog 'task create failed' }
    } catch { ELog ('task create error: ' + $_.Exception.Message) }
}

# 2) 壁纸没在用户会话运行 → 触发计划任务（节流 60 秒）
$inSession = $false
try {
    $inSession = [bool](Get-Process WallWebViewer -ErrorAction SilentlyContinue | Where-Object { $_.SessionId -ne 0 -and $_.Responding } | Select-Object -First 1)
} catch { }
$lastRunStr = ''
if (Test-Path -LiteralPath $StateFile) {
    try { $lastRunStr = (Get-Content -LiteralPath $StateFile -Raw | ConvertFrom-Json).lastRun } catch { }
}
if (-not $inSession) {
    $lastRun = [DateTime]::MinValue
    if ($lastRunStr) { try { $lastRun = [DateTime]::Parse($lastRunStr) } catch { } }
    if (((Get-Date) - $lastRun).TotalSeconds -ge 60) {
        & schtasks.exe /Run /TN $TaskName 2>&1 | Out-Null
        $lastRunStr = (Get-Date).ToString('o')
        ELog ('task run rc=' + $LASTEXITCODE)
    }
}
# 心跳：每轮都更新，便于确认服务在巡检（lastCheck 新鲜 = 巡检正常）
[pscustomobject]@{ lastCheck = (Get-Date).ToString('o'); lastRun = $lastRunStr; running = $inSession } |
    ConvertTo-Json -Compress | Out-File -LiteralPath $StateFile -Encoding UTF8
exit 0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
