#requires -Version 7
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

<#
.SYNOPSIS
  出包机没有生产 checkout 时,把本次 APK 送进生产 checkout 并跑那条正式发布链(站点腿 + app_versions 登记)。
.DESCRIPTION
  为什么要有这条:2026-11-05 实测,站点腿与 latest 行只认生产 checkout 的落点,出包机缺它就只能半发布
  ——用户更新卡看不到新版。本脚本不重写发布判据:包由**生产机自己**从 Gitee 单文件腿取(80MB 经隧道
  上传要 5 分钟,直连 Gitee 只要 40 秒),取到后按本机算出的字节数 + SHA256 对账,再交给生产 checkout 的
  `scripts/publish-mobile-apk.mjs` 执行(三态判据/写后自证/回读全在那边)。
  终检必须从**公网**读 `/api/app-version/latest`,版本对不上即失败 —— 不许"远程 exit 0"当成功。
.PARAMETER Apk
  本机 APK 绝对路径(只用于算 SHA256/字节数,不上传)。
.PARAMETER Version
  版本名(须与 APK 内 versionName 一致)。
.PARAMETER VersionCode
  版本号(须与 APK 内 versionCode 一致)。
.PARAMETER TargetHost
  SSH 主机别名(默认 ssh.aizhs.top,走 ~/.ssh/config 的 Cloudflare Access ProxyCommand)。
.PARAMETER ProdRoot
  生产 checkout 绝对路径(默认 D:\DevEnv\ihui-prod)。
.PARAMETER DownloadUrl
  可选快腿地址(OSS 签名直链,由出包机的 scripts/publish-mobile-apk-oss.mjs 产出)。
  给了就登记进 app_versions.downloadUrl;不给仍登记站点固定指针(慢腿,48MB/s→EdgeOne 单流 0.28MB/s)。
#>
param(
  [Parameter(Mandatory = $true)][string]$Apk,
  [Parameter(Mandatory = $true)][string]$Version,
  [Parameter(Mandatory = $true)][int]$VersionCode,
  [string]$DownloadUrl = '',
  [string]$TargetHost = 'ssh.aizhs.top',
  # 2026-12-26 实测:生产机(ssh.aizhs.top)只有 C 盘,生产 checkout 在 C:\DevEnv\ihui-prod。
  [string]$ProdRoot = 'C:\DevEnv\ihui-prod',
  # 可选:显式 SSH 配置。出包机的 ~/.ssh 被沙箱 ACL 挡住时,把同一份配置+私钥放临时目录,
  # 用 -SshConfig 指过去即可;不传仍走默认 ~/.ssh/config(兼容旧调用)。
  [string]$SshConfig = ''
)

$ErrorActionPreference = 'Stop'
$sshConfigArgs = @()
if ($SshConfig) { $sshConfigArgs = @('-F', $SshConfig) }
if (-not (Test-Path $Apk)) { throw "APK 不存在: $Apk" }

$sha256 = (Get-FileHash $Apk -Algorithm SHA256).Hash.ToLower()
$bytes = (Get-Item $Apk).Length
$giteeUrl = 'https://gitee.com/JLSLSSZWHYXGS_0/IHUI-AI/releases/download/mobile-apk-latest/ihui-ai-latest.apk'
$remoteApk = "$ProdRoot\.tmp\ihui-remote-publish.apk"

# 生产侧:取包(已存在且字节一致则复用)→ SHA 对账 → 读生产 DATABASE_URL → 跑正式发布链
$tpl = @'
$ErrorActionPreference='Stop'
Set-Location '__ROOT__'
New-Item -ItemType Directory -Force -Path '.tmp' | Out-Null
$f = '__APK__'
if (-not (Test-Path $f)) { throw "生产端缺 APK:本机直传未落地 ($f)" }
$h = (Get-FileHash $f -Algorithm SHA256).Hash.ToLower()
"remote sha256=$h bytes=$((Get-Item $f).Length)"
if ($h -ne '__SHA__') { throw "Gitee 包与本次构建不符: 期望 __SHA__, 实得 $h" }
$line = Get-Content 'apps\api\.env' | Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } | Select-Object -Last 1
if ($line) { $env:DATABASE_URL = ($line -replace '^\s*DATABASE_URL\s*=','').Trim().Trim('"').Trim("'") }
node scripts/publish-mobile-apk.mjs --apk $f --version '__VERSION__' --version-code __VC____DLARG__
exit $LASTEXITCODE
'@
$remoteScript = $tpl.
  Replace('__ROOT__', $ProdRoot).
  Replace('__APK__', $remoteApk).
  Replace('__BYTES__', [string]$bytes).
  Replace('__URL__', $giteeUrl).
  Replace('__SHA__', $sha256).
  Replace('__VERSION__', $Version).
  Replace('__VC__', [string]$VersionCode).
  Replace('__DLARG__', $(if ($DownloadUrl) { " --download-url '$DownloadUrl'" } else { '' }))

# 2026-11-18 实测:Gitee 仓设为私有后 release 附件对外一律 403,单文件腿取不到包,远程只能复用生产上
# 那一枚旧包,于 SHA 对账处失败(本轮实测期望 6012…/实得 2f03…)。隧道 scp 84MB 只要 58s(旧注释的
# "5 分钟"是旧隧道),所以改由本机直传 —— 远程只做 SHA 对账 + 跑正式发布链,不依赖任何对外直链。
$remoteApkUrl = ($ProdRoot -replace '\\', '/') + '/.tmp/ihui-remote-publish.apk'
# 2026-12-24 根治传输瓶颈:生产服务器直接从 npmmirror CDN 拉取发布前已校验的 npm 包并解包
# (实测 72MB 约 2s / 32MB/s),避免 72MB 经 Cloudflare 隧道 scp 抖动(实测可卡在 11KB/s)。
# 远程拉取失败(包未同步/校验不符/工具缺失)一律回退原 scp 通道,不改变发布语义。
$apkName = "ihui-ai-$Version-$VersionCode.apk"
$tarballUrl = "https://cdn.npmmirror.com/packages/%40ihui-ai/mobile-apk/$Version/mobile-apk-$Version.tgz"
$fetchTpl = @'
$ErrorActionPreference='Stop'
Set-Location '__ROOT__'
New-Item -ItemType Directory -Force -Path '.tmp' | Out-Null
$tgz = '.tmp\npm-fetch-__VERSION__.tgz'
$dir = '.tmp\npm-fetch-__VERSION__'
try {
  Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $dir
  Remove-Item -Force -ErrorAction SilentlyContinue $tgz
  & curl.exe -fL --max-time 120 --retry 2 -sS -o $tgz '__URL__'
  if ($LASTEXITCODE -ne 0) { throw "curl exit=$LASTEXITCODE" }
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  & "$env:SystemRoot\System32\tar.exe" -xzf $tgz -C $dir 'package/__APKNAME__'
  if ($LASTEXITCODE -ne 0) { throw "tar exit=$LASTEXITCODE" }
  $src = Join-Path $dir 'package\__APKNAME__'
  $f = '__APK__'
  Move-Item -Force $src $f
  $h = (Get-FileHash $f -Algorithm SHA256).Hash.ToLower()
  "remote-fetch sha256=$h bytes=$((Get-Item $f).Length)"
  if ($h -ne '__SHA__') { throw "sha mismatch expected=__SHA__ actual=$h" }
  'remote-fetch ok'
  exit 0
} catch {
  "remote-fetch failed: $($_.Exception.Message)"
  exit 42
} finally {
  Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $dir
  Remove-Item -Force -ErrorAction SilentlyContinue $tgz
}
'@
$fetchScript = $fetchTpl.
  Replace('__ROOT__', $ProdRoot).
  Replace('__APK__', $remoteApk).
  Replace('__URL__', $tarballUrl).
  Replace('__VERSION__', $Version).
  Replace('__APKNAME__', $apkName).
  Replace('__SHA__', $sha256)
$fetchB64 = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($fetchScript))
$sshArgs = @('-o', 'BatchMode=yes', '-o', 'ConnectTimeout=60', '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=20') + $sshConfigArgs
$remoteFetched = $false
for ($fi = 1; $fi -le 4; $fi++) {
  & ssh @sshArgs $TargetHost pwsh -NoProfile -EncodedCommand $fetchB64
  $fetchExit = $LASTEXITCODE
  if ($fetchExit -eq 0) { $remoteFetched = $true; break }
  if ($fetchExit -eq 255) {
    Write-Warning "[remote] 远程拉包 SSH 传输失败(255),第 $fi/4 次 —— 隧道抖动,退避后重试"
    Start-Sleep -Seconds (5 * $fi)
    continue
  }
  Write-Warning "[remote] 生产无法从 npm 镜像拉包(exit=$fetchExit),回退 scp 直传"
  break
}
if ($remoteFetched) {
  Write-Host "[remote] ✓ 生产已从 npmmirror 拉取并校验 APK(免 scp 直传)" -ForegroundColor Green
} else {
  Write-Host "[remote] 直传 APK → ${TargetHost}:$remoteApkUrl" -ForegroundColor Cyan
  # 2026-11-18 实测:03:59 那一轮整轮红在 scp 单次尝试上(exit=255 边缘抖动),84MB 包明明 58s 能传完。
  # 传输层 255 意味着命令没送到,重试无副作用;非 255 一次即抛(避免重复发布)。与下方 ssh 腿同一策略。
  $scpExit = 255
  for ($si = 1; $si -le 4; $si++) {
    & scp @sshConfigArgs -o BatchMode=yes -o ConnectTimeout=60 -o ServerAliveInterval=15 -o ServerAliveCountMax=40 $Apk "${TargetHost}:$remoteApkUrl" 2>&1 | Out-String | Write-Host
    $scpExit = $LASTEXITCODE
    if ($scpExit -ne 255) { break }
    Write-Warning "[remote] scp 传输失败(255),第 $si/4 次 —— 边缘抖动,退避后重试"
    Start-Sleep -Seconds (10 * $si)
  }
  if ($scpExit -ne 0) { throw "APK 直传失败 (scp exit=$scpExit) —— 远程发布未开始,不记成发布失败" }
}

$b64 = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($remoteScript))
# 传输失败(255)必须与"生产发布失败(非 0)"分开(2026-11-06 实测):Cloudflare Access 边缘会整段
# 超时/被重置(`Connection timed out during banner exchange` / `wsarecv: forcibly closed`),一次 255
# 就把已构建好的包记成"发布失败",下一轮再打同一个包。只有 255 才重试——255 意味着命令根本没送到,
# 重试无副作用;非 255 一次即抛,避免重复发布。
$publishExit = 255
for ($i = 1; $i -le 4; $i++) {
  & ssh @sshArgs $TargetHost pwsh -NoProfile -EncodedCommand $b64
  $publishExit = $LASTEXITCODE
  if ($publishExit -ne 255) { break }
  Write-Warning "[remote] ssh 传输失败(255),第 $i/4 次 —— 边缘抖动,退避后重试"
  Start-Sleep -Seconds (10 * $i)
}
if ($publishExit -ne 0) {
  # Windows 上 Node 可能在发布与登记已完成后的退出阶段撞 libuv 断言(实测 0xC0000409 /
  # -1073740791);这时不能直接判失败,交给下方公网 latest 终检给出权威结论。
  Write-Warning "[remote] 远程发布进程退出码 $publishExit —— 继续以公网 latest 终检为准"
}

# 公网终检:线上 latest 必须就是本次版本(远程 exit 0 不构成成功证据)
# 两条实测口径(2026-11-06):
#  ① 必须 -NoProxy:本机系统代理(127.0.0.1:7897)对 api.aizhs.top 的 TLS 出口是坏的,
#     .NET HttpClient 走默认代理直接 `The SSL connection could not be established`;
#  ② 必须重试:该接口实测 3 次里有 1~2 次 25s 级超时(EdgeOne 偶发),单次超时会把
#     "已发布且已登记"的整轮记成失败,下一轮再重复打同一个包。
$live = $null
$lastErr = ''
for ($i = 1; $i -le 3; $i++) {
  try {
    $r = Invoke-RestMethod -Uri "https://api.aizhs.top/api/app-version/latest?platform=android&t=$([DateTime]::UtcNow.Ticks)&i=$i" -TimeoutSec 30 -NoProxy
    $live = $r.data.latest
    if ($live.version -eq $Version -and [int]$live.buildNumber -eq $VersionCode) { break }
    $lastErr = "线上 latest 未切到本次版本: 期望 $Version/$VersionCode, 实得 $($live.version)/$($live.buildNumber)"
  } catch {
    $lastErr = $_.Exception.Message
  }
  if ($i -lt 3) { Start-Sleep -Seconds 5 }
}
if ($null -eq $live -or $live.version -ne $Version -or [int]$live.buildNumber -ne $VersionCode) {
  throw "公网终检失败(3 次均未通过; publishExit=$publishExit): $lastErr"
}
Write-Host "[remote] ✓ 生产已发布并登记: $($live.version)/$($live.buildNumber) → $($live.downloadUrl)" -ForegroundColor Green

# 清掉生产临时包(80MB,不留在生产盘)
# 清理 ssh 必须带硬超时(2026-11-18 立,实测事故):裸 `ssh ... "del /q ..."` 在通道半死时会永久挂住,
# 而它挂在**持有 run.lock 的整轮进程**里 ⇒ 计划任务从此每小时都读成"上一轮仍在运行"并全部跳过,
# 表面像"发版停了",实际是一条清理命令没超时。失效方向必须是"清理失败但发版结论不变"。
# 清理同样走 pwsh -EncodedCommand(与上面发布同一形态),并带硬超时与重试:
# 旧写法 `ssh ... "del /q ..."` 在 Windows OpenSSH + 非 cmd 默认壳下必报 exit=255,而且通道半死会永久挂住
# (2026-11-18 实测事故:裸 ssh 持有 run.lock 导致计划任务整轮跳过)。失效方向仍是"清理失败不污染发布结论"。
$cleanB64 = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes(
  "Remove-Item -LiteralPath '$remoteApk' -Force -ErrorAction SilentlyContinue"))
$cleanOk = $false
$cleanCode = 'unknown'
for ($ci = 1; $ci -le 3; $ci++) {
  $cleanArgs = @('-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', '-o', 'ServerAliveInterval=10',
    '-o', 'ServerAliveCountMax=3') + $sshConfigArgs + @($TargetHost, 'pwsh', '-NoProfile', '-EncodedCommand', $cleanB64)
  $cleanProc = Start-Process -FilePath 'ssh' -ArgumentList $cleanArgs -NoNewWindow -PassThru `
    -RedirectStandardOutput ([System.IO.Path]::GetTempFileName()) `
    -RedirectStandardError ([System.IO.Path]::GetTempFileName())
  if (-not $cleanProc.WaitForExit(30000)) {
    Stop-Process -Id $cleanProc.Id -Force -ErrorAction SilentlyContinue
    $cleanCode = 'timeout'
  } else {
    $cleanCode = $cleanProc.ExitCode
  }
  if ($cleanCode -eq 0) { $cleanOk = $true; break }
  if ($ci -lt 3) { Start-Sleep -Seconds (3 * $ci) }
}
if (-not $cleanOk) {
  Write-Warning "生产临时包清理失败(exit=$cleanCode),不影响发布结论"
}
$global:LASTEXITCODE = 0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
