#requires -Version 7
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# Register the EdgeOne <-> Cloudflare auto-switch guard as a hidden scheduled task.
# Runs every 3 minutes as SYSTEM, serialized (IgnoreNew), no console window.
#
# NOTE: this host does not ship the ScheduledTasks PowerShell module, so registration
# goes through schtasks.exe. schtasks /SC MINUTE defaults to a 10-minute repetition
# window (Duration=PT10M); we rewrite the XML to P3650D before re-registering.
$ErrorActionPreference = 'Stop'

$TaskName = 'IHUI-EDGE-SWITCH'
$Vbs = 'D:\IHUI-AI\ops\edge\edge-switch-hidden.vbs'
$Node = 'D:\DevEnv\runtimes\node22-lts\node.exe'
$XmlPath = 'D:\IHUI-AI\ops\edge\edge-switch-task.xml'

if (-not (Test-Path -LiteralPath $Vbs)) { throw "missing wrapper: $Vbs" }
if (-not (Test-Path -LiteralPath $Node)) { throw "missing node: $Node" }

$wscript = Join-Path $env:SystemRoot 'System32\wscript.exe'
$tr = '"' + $wscript + '" "' + $Vbs + '"'

schtasks.exe /Create /TN $TaskName /TR $tr /SC MINUTE /MO 3 /RU 'SYSTEM' /RL HIGHEST /F | Out-Null
if ($LASTEXITCODE -ne 0) { throw "schtasks create failed: $LASTEXITCODE" }

$xml = schtasks.exe /Query /TN $TaskName /XML 2>&1
if ($LASTEXITCODE -ne 0) { throw "schtasks query failed: $LASTEXITCODE" }
$xml = $xml -replace '<Duration>PT10M</Duration>', '<Duration>P3650D</Duration>'
$xml = $xml -replace '<DisallowStartIfOnBatteries>true</DisallowStartIfOnBatteries>', '<DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>'
$xml = $xml -replace '<StopIfGoingOnBatteries>true</StopIfGoingOnBatteries>', '<StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>'
if ($xml -notmatch '<StartWhenAvailable>') {
  $xml = $xml -replace '</Settings>', '<StartWhenAvailable>true</StartWhenAvailable></Settings>'
} else {
  $xml = $xml -replace '<StartWhenAvailable>false</StartWhenAvailable>', '<StartWhenAvailable>true</StartWhenAvailable>'
}
$xml | Out-File -FilePath $XmlPath -Encoding Unicode
schtasks.exe /Create /TN $TaskName /XML $XmlPath /F | Out-Null
if ($LASTEXITCODE -ne 0) { throw "schtasks re-create from XML failed: $LASTEXITCODE" }

$check = schtasks.exe /Query /TN $TaskName /XML 2>&1
$dur = ($check | Select-String -Pattern '<Duration>(.+?)</Duration>').Matches.Groups[1].Value
Write-Output ("registered: " + $TaskName + " every 3 min, duration=" + $dur + ", node=" + $Node)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
