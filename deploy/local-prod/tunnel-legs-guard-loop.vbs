' IHUI-Tunnel-Legs-Guard loop (2026-12-11).
' Every 300s run ensure-tunnel-legs.ps1 hidden; start via wscript //B only (no console window).
' ASCII-only on purpose: wscript reads .vbs as ANSI on zh-CN hosts, non-ASCII comments break parsing.
Do
  CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""C:\IHUI-AI\deploy\local-prod\ensure-tunnel-legs.ps1""", 0, True
  WScript.Sleep 300000
Loop
