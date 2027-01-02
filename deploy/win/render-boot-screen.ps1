# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# render-boot-screen.ps1 — 开机状态屏内容渲染（2026-12-16 最小重写，旧脚本丢失）
# 生成一份静态 HTML 状态页（服务/端口/数据库连接摘要）到 logs\boot-screen.html，供看板或本地打开查看。
$ErrorActionPreference = 'Continue'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$outDir = Join-Path $Root 'logs'; New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$ports = 22, 8801, 8802, 8803, 8810, 8811
$rows = foreach ($p in $ports) {
    $ok = $false
    try { $c = New-Object Net.Sockets.TcpClient; $t = $c.ConnectAsync('127.0.0.1', $p); $ok = ($t.Wait(800) -and $c.Connected); $c.Close() } catch { }
    "<tr><td>$p</td><td>$(if ($ok) { '监听中' } else { '未监听' })</td></tr>"
}
$fontCss = @'
<style>@font-face{font-family:'HarmonyOS Sans SC';src:url('https://api.aizhs.top/fonts/HarmonyOS_SansSC_Light.woff2') format('woff2');font-weight:300;font-display:swap}@font-face{font-family:'HarmonyOS Sans SC';src:url('https://api.aizhs.top/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2') format('woff2');font-weight:500;font-display:swap}@font-face{font-family:'HarmonyOS Sans SC';src:url('https://api.aizhs.top/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2') format('woff2');font-weight:600 800;font-display:swap}@font-face{font-family:'HarmonyOS Sans SC';src:url('https://api.aizhs.top/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2') format('woff2');font-weight:400;font-display:swap}body{font-family:'HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif}</style>
'@
$html = "<!doctype html><html lang=`"zh-CN`"><head><meta charset=`"utf-8`"><title>IHUI 开机状态</title>$($fontCss)</head><body><h1>IHUI 开机状态</h1><p>生成时间: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')</p><table border=`"1`" cellpadding=`"6`"><tr><th>端口</th><th>状态</th></tr>$($rows -join '')</table></body></html>"
$file = Join-Path $outDir 'boot-screen.html'
Set-Content -LiteralPath $file -Value $html -Encoding UTF8
Write-Output "[render-boot-screen] 已生成 $file"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
