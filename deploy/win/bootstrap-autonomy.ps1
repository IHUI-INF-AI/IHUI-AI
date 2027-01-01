# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 自治底座引导器(2026-12-13 立)。
# 用途:把仓库拷到一台新的 Windows 机器后,按 deploy/win/autonomy-manifest.json 把
#   39 个服务 + 83 个计划任务 + 外置件检查一次性装回同一套自愈骨架。
# 用法:
#   pwsh -File deploy/win/bootstrap-autonomy.ps1 -Verify   # 只核对,不改任何东西(默认)
#   pwsh -File deploy/win/bootstrap-autonomy.ps1 -Apply    # 缺失才安装,已存在不覆盖
# 约定:路径固定 D:\IHUI-AI(仓) 与 D:\DevEnv(环境);密钥类文件只检查存在,内容必须人带。
param(
  [switch]$Apply,
  [string]$Manifest = ''
)
$ErrorActionPreference = 'Continue'
if (-not $Manifest) { $Manifest = Join-Path $PSScriptRoot 'autonomy-manifest.json' }
. (Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'scripts\lib\nssm-path.ps1')
$nssm = Get-IhuiNssmExePath
$missing = New-Object System.Collections.ArrayList
$fixed = New-Object System.Collections.ArrayList
$failed = New-Object System.Collections.ArrayList

function W($m) { Write-Output $m }

if (-not (Test-Path -LiteralPath $Manifest)) { W "清单不存在: $Manifest"; exit 2 }
$m = Get-Content -LiteralPath $Manifest -Raw | ConvertFrom-Json

W ("=== 自治底座引导 " + ($(if ($Apply) { 'APPLY' } else { 'VERIFY' })) + " ===")
W ("清单: 服务 " + $m.services.Count + " / 任务 " + $m.tasks.Count + " / 外置件 " + $m.external.Count)

# 清单"过期就减效":重建只认最近一次导出,超过 30 天会漏掉后来新增的服务/任务。
# 只告警不改判 —— 时间新旧不是"是否就位"的判据,不能混进来(§3 没判≠判过)。
if ($m.exportedAt) {
  try {
    $ageDays = [int](((Get-Date) - ([datetimeoffset]::Parse($m.exportedAt).LocalDateTime)).TotalDays)
    W ("导出时间: " + $m.exportedAt + " (" + $ageDays + " 天前)")
    if ($ageDays -gt 30) {
      W "  ! 清单已超过 30 天未刷新 —— 重建前请在生产重跑 scripts/ops/export-autonomy-manifest.ps1 并提交"
    }
  } catch {
    W ("导出时间: " + $m.exportedAt + " (无法解析,跳过新旧判断)")
  }
} else {
  W "导出时间: 缺失(老版本清单)"
}

# 0. 运行时
foreach ($rt in @($nssm, 'C:\Program Files\PowerShell\7\pwsh.exe', 'C:\Program Files\Git\cmd\git.exe')) {
  if (-not (Test-Path -LiteralPath $rt)) { [void]$missing.Add("运行时缺失: $rt") }
}

# 1. 外置件(只检查存在;密钥/数据不代传)
foreach ($e in $m.external) {
  if (-not (Test-Path -LiteralPath $e.path)) { [void]$missing.Add("外置件缺失: " + $e.path + " —— " + $e.why) }
}

# 2. 服务
foreach ($s in $m.services) {
  $cur = Get-CimInstance Win32_Service -Filter ("Name='" + $s.name + "'")
  if (-not $cur) {
    [void]$missing.Add("服务缺失: " + $s.name)
    if ($Apply -and $s.application) {
      if ($s.name -eq 'IHUI-IMAGE-CDN') {
        # 2027-01-01: 图片 CDN 必须走专用安装器(High 优先级 / AppExit Restart / SCM failure /
        # 日志轮转 / 仅 127.0.0.1:80 / 禁用旧开机任务),通用 nssm install 会装回低优先级裸服务,
        # 换机重建后又会复现"构建抢 CPU 饿死 CDN"的告警。
        $cdnInstaller = Join-Path $PSScriptRoot 'install-image-cdn-service.ps1'
        if (-not (Test-Path -LiteralPath $cdnInstaller)) {
          [void]$failed.Add("安装失败: " + $s.name + " (缺 " + $cdnInstaller + ")")
        } else {
          try {
            & $cdnInstaller *> $null
            [void]$fixed.Add("已安装服务: " + $s.name + " (install-image-cdn-service.ps1)")
          } catch {
            [void]$failed.Add("安装失败: " + $s.name + " :: " + $_.Exception.Message)
          }
        }
      } else {
        & $nssm install $s.name $s.application $s.appParameters 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) {
          if ($s.appDirectory) { & $nssm set $s.name AppDirectory $s.appDirectory 2>&1 | Out-Null }
          if ($s.start) { & $nssm set $s.name Start $s.start 2>&1 | Out-Null }
          [void]$fixed.Add("已安装服务: " + $s.name)
        } else { [void]$failed.Add("安装失败: " + $s.name) }
      }
    }
    continue
  }
  if ($s.start) {
    $want = switch ($s.start) { 'SERVICE_AUTO_START' { 'Auto' } 'SERVICE_DISABLED' { 'Disabled' } default { 'Manual' } }
    if ($cur.StartMode -ne $want) {
      [void]$missing.Add("服务启动型不符: " + $s.name + " 现=" + $cur.StartMode + " 期望=" + $want)
      if ($Apply) { sc.exe config $s.name start= $(if ($want -eq 'Auto') { 'auto' } elseif ($want -eq 'Disabled') { 'disabled' } else { 'demand' }) | Out-Null }
    }
  }
}

# 3. 计划任务
foreach ($t in $m.tasks) {
  $exists = $null -ne (schtasks /Query /TN $t.name 2>$null)
  if (-not $exists) {
    [void]$missing.Add("任务缺失: " + $t.name)
    if ($Apply) {
      $tmp = Join-Path $env:TEMP ('ihui-task-' + [guid]::NewGuid().ToString('N') + '.xml')
      [IO.File]::WriteAllText($tmp, $t.xml, [Text.UTF8Encoding]::new($false))
      & schtasks /Create /TN $t.name /XML $tmp /F 2>&1 | Out-Null
      if ($LASTEXITCODE -eq 0) { [void]$fixed.Add("已创建任务: " + $t.name) } else { [void]$failed.Add("创建任务失败: " + $t.name) }
    }
  }
}

# 4. 汇总
if ($missing.Count -eq 0) {
  W "结果: 全部就位(服务/任务/外置件/运行时)"
} else {
  W ("结果: 缺 " + $missing.Count + " 项")
  $missing | Select-Object -First 30 | ForEach-Object { W ("  - " + $_) }
  if ($missing.Count -gt 30) { W ("  ... 其余 " + ($missing.Count - 30) + " 项省略") }
}
if ($fixed.Count -gt 0) { W ("已补装 " + $fixed.Count + " 项"); $fixed | ForEach-Object { W ("  + " + $_) } }
if ($failed.Count -gt 0) { W ("失败 " + $failed.Count + " 项"); $failed | ForEach-Object { W ("  ! " + $_) } }

if ($failed.Count -gt 0) { exit 4 }
if ($missing.Count -gt 0 -and -not $Apply) { exit 3 }
exit 0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
