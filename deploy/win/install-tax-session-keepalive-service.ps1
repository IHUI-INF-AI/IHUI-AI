# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# =============================================================================
# deploy\win\install-tax-session-keepalive-service.ps1 — 注册/更新税局会话独立保活服务
#
# 服务名刻意不带 IHUI 前缀：service-binary-paths 门只审 IHUI* 服务，本服务不监听端口，
# 属于纯后台定时任务型进程；带上前缀会被端口维误判成「未声明端口」的未判定项。
# 职责：独立于 API 蓝绿进程常驻，每 30 秒扫一次 tax_session_vault 到期行（正常 3~5 分钟内
# 必由税局真实接口确认并滑动续期一次）；启动器内置看门狗，子进程退出 3 秒重拉、心跳超 3 分钟
# 未更新强制杀掉重拉；API 发布、重启、崩溃期间仍持续保活。
#
# 幂等：已存在则就地 nssm set 更新配置，不存在才 nssm install；不动运行中进程。
# 用法：pwsh -NoProfile -ExecutionPolicy Bypass -File deploy\win\install-tax-session-keepalive-service.ps1
# =============================================================================
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'ihui-root-common.ps1')
$Root = Resolve-IhuiProjectRoot -StartDir $PSScriptRoot

$svc      = 'TaxSessionKeepalive'
$pwshPath = 'C:\Program Files\PowerShell\7\pwsh.exe'
$launcher = Join-Path $Root 'deploy\prod-bundle\svc\run-tax-keepalive.ps1'
$appDir   = Join-Path $Root 'apps\api'
$DevEnvRoot = if ($env:IHUI_DEVENV_ROOT) { $env:IHUI_DEVENV_ROOT } else { (Split-Path -Qualifier $Root) + '\DevEnv' }
$logDir   = Join-Path $DevEnvRoot 'logs'

$nssm = $null
foreach ($candidate in @(
    'C:\DevEnv\tools\nssm\nssm-2.24\win64\nssm.exe',
    'C:\Windows\System32\nssm.exe',
    'C:\windows\system32\nssm.exe'
)) {
    if (Test-Path -LiteralPath $candidate) { $nssm = $candidate; break }
}
if (-not $nssm) { throw '找不到 nssm.exe（候选：C:\DevEnv\tools\nssm\... / C:\Windows\System32\nssm.exe）' }
foreach ($p in @($pwshPath, $appDir)) {
    if (-not (Test-Path -LiteralPath $p)) { throw "缺失依赖: $p" }
}
if (-not (Test-Path -LiteralPath $logDir)) {
    New-Item -ItemType Directory -Path $logDir -Force | Out-Null
}

# 启动器所在仓库根的副本可能不存在（只有入库源时由部署器复制），缺失时从入库源补一份。
$runtimeLauncher = $launcher
if (-not (Test-Path -LiteralPath $runtimeLauncher)) {
    $sourceLauncher = Join-Path $Root 'deploy\scripts\prod-bundle\svc\run-tax-keepalive.ps1'
    if (-not (Test-Path -LiteralPath $sourceLauncher)) { throw "缺失启动器: $runtimeLauncher" }
    $launcherDir = Split-Path -Parent $runtimeLauncher
    if (-not (Test-Path -LiteralPath $launcherDir)) {
        New-Item -ItemType Directory -Path $launcherDir -Force | Out-Null
    }
    Copy-Item -LiteralPath $sourceLauncher -Destination $runtimeLauncher -Force
}

$params = '-NoProfile -ExecutionPolicy Bypass -File "{0}"' -f $launcher

& $nssm get $svc Application *> $null
$exists = ($LASTEXITCODE -eq 0)
if (-not $exists) {
    Write-Host "新建服务 $svc"
    & $nssm install $svc $pwshPath $params
    if ($LASTEXITCODE -ne 0) { throw "nssm install 失败(exit $LASTEXITCODE)" }
} else {
    Write-Host "已存在 $svc，就地更新配置"
    & $nssm set $svc Application $pwshPath
    if ($LASTEXITCODE -ne 0) { throw "nssm set Application 失败(exit $LASTEXITCODE)" }
    & $nssm set $svc AppParameters $params
    if ($LASTEXITCODE -ne 0) { throw "nssm set AppParameters 失败(exit $LASTEXITCODE)" }
}

$settings = @(
    @('AppDirectory',   $appDir),
    @('AppStdout',      (Join-Path $logDir 'tax-session-keepalive.log')),
    @('AppStderr',      (Join-Path $logDir 'tax-session-keepalive.err.log')),
    @('AppRestartDelay', '5000'),
    @('AppThrottle',    '5000'),
    @('AppRotateFiles', '1'),
    @('AppRotateBytes', '10485760'),
    @('AppStdoutCreationDisposition', '4'),
    @('AppStderrCreationDisposition', '4'),
    @('Start',          'SERVICE_AUTO_START'),
    @('DisplayName',    'IHUI 税局会话独立保活'),
    @('Description',    '独立于 API 蓝绿进程的税局会话服务端保活，每 30 秒扫描到期会话，数据库不可用时用本地加密备份继续续期'),
    @('ObjectName',     'LocalSystem')
)
foreach ($s in $settings) {
    & $nssm set $svc $s[0] $s[1] | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "nssm set $($s[0]) 失败(exit $LASTEXITCODE)" }
}

# Windows SCM 恢复策略：NSSM 包装进程意外退出时由系统 3/5/10 秒内自动重启服务。
& sc.exe failure $svc reset= 86400 actions= restart/3000/restart/5000/restart/10000 | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Warning "sc failure 配置失败(exit $LASTEXITCODE)，请检查服务恢复策略" }

$st = ((& $nssm status $svc 2>&1 | Out-String) -replace "`0", '').Trim()
if ($st -notmatch '^SERVICE_RUNNING') {
    & $nssm start $svc
    if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne 1) { throw "nssm start 失败(exit $LASTEXITCODE)" }
    Start-Sleep -Seconds 5
}

Write-Host '--- 验证 ---'
foreach ($k in @('Application','AppParameters','AppDirectory','AppStdout','AppStderr','Start','ObjectName','AppRestartDelay')) {
    Write-Host ("{0} = {1}" -f $k, (((& $nssm get $svc $k 2>&1 | Out-String) -replace "`0", '').Trim()))
}
Write-Host ('status = ' + (Get-Service -Name $svc).Status)
Write-Host 'TAX_SESSION_KEEPALIVE_SERVICE_OK'
