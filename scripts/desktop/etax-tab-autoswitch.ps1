# etax-tab-autoswitch.ps1 — 「电子税务局」窗口标签自动轮播切换（2026-12-16 最小重写，旧脚本丢失）
# 用法：-EverySeconds 30 -Rounds 0（0=一直轮播，Ctrl+C 停）；每轮把焦点给电子税务局窗口并发 Ctrl+Tab。
param([int]$EverySeconds = 30, [int]$Rounds = 0)
$ErrorActionPreference = 'Stop'
Add-Type @"
using System; using System.Runtime.InteropServices;
public class EtaxFocus { [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h); }
"@
$n = 0
while ($true) {
    $p = Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -match '电子税务局' } | Select-Object -First 1
    if ($p) { [EtaxFocus]::SetForegroundWindow($p.MainWindowHandle) | Out-Null; $ws = New-Object -ComObject WScript.Shell; $ws.SendKeys('^{TAB}') }
    else { Write-Output '[etax-tab-autoswitch] 未找到电子税务局窗口' }
    $n++; if ($Rounds -gt 0 -and $n -ge $Rounds) { break }
    Start-Sleep -Seconds $EverySeconds
}