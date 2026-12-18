# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# 税局会话独立保活进程启动器（2026-12-18 立）
# 由 Windows 服务 TaxSessionKeepalive 调用；不依赖 API 蓝绿进程，发布/重启期间仍持续保活。
$env:PATH = "C:\DevEnv\runtimes\node22;C:\DevEnv\runtimes\node;C:\DevEnv\tools\npm-global;$env:PATH"

$ihuiRootCommon = Join-Path $PSScriptRoot '..\..\..\deploy\win\ihui-root-common.ps1'
if (-not (Test-Path -LiteralPath $ihuiRootCommon)) {
    throw "run-tax-keepalive.ps1: 自 $PSScriptRoot 上溯 3 级未命中 deploy\win\ihui-root-common.ps1(实算:$ihuiRootCommon)"
}
. $ihuiRootCommon
$Root = Resolve-IhuiProjectRoot -StartDir $PSScriptRoot
Set-Location (Join-Path $Root 'apps\api')

$tsxLoaderUri = ([Uri](Join-Path $Root 'apps\api\node_modules\tsx\dist\loader.mjs')).AbsoluteUri
$nodeExe = $env:IHUI_NODE_EXE
if (-not $nodeExe -or -not (Test-Path -LiteralPath $nodeExe)) { $nodeExe = $null }
if (-not $nodeExe) {
  foreach ($candidate in @(
    'C:\DevEnv\runtimes\node22\node.exe',
    'C:\DevEnv\runtimes\node\node.exe',
    'D:\DevEnv\runtimes\node22\node.exe',
    'D:\DevEnv\runtimes\node\node.exe'
  )) {
    if (Test-Path -LiteralPath $candidate) { $nodeExe = $candidate; break }
  }
}
if (-not $nodeExe -or -not (Test-Path -LiteralPath $nodeExe)) {
  $nodeCmd = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($nodeCmd -and (Test-Path -LiteralPath $nodeCmd.Source)) { $nodeExe = $nodeCmd.Source }
}
if (-not $nodeExe -or -not (Test-Path -LiteralPath $nodeExe)) {
  throw "run-tax-keepalive.ps1: 找不到可执行的 node.exe,拒绝启动税局独立保活服务"
}

$nodeArgs = @(
  '--require', (Join-Path $Root 'apps\api\node_modules\tsx\dist\preflight.cjs'),
  '--import', $tsxLoaderUri,
  'src/workers/tax-session-keepalive-worker.ts'
)
& $nodeExe @nodeArgs
exit $LASTEXITCODE
