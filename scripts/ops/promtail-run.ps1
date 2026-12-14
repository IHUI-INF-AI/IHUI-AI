# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Promtail 服务启动包装（nssm 通过 pwsh -File 调用本文件）。
#
# 立因（2026-12-15）：服务 ihui-promtail 一直处于 Paused，启动即失败。
# 查 nssm Parameters 发现 Application=pwsh.exe、AppParameters=-File 本文件，
# 而本文件当时并不存在 —— 每次启动报 "not recognized as the name of a script file"，
# 同时另有一个手工 Start-Process 起的裸进程占着 9080，两份实例共享同一份 positions.yaml。
# 补上本包装后统一由服务托管，裸进程停用。
#
# 口径：前台运行、不 spawn 后台副本。promtail 自身写 positions.yaml 与自己的日志，
# 这里只负责把退出码原样交给 nssm，让它按服务策略重启。

$ErrorActionPreference = 'Stop'

$exe = 'D:\DevEnv\monitor\promtail\promtail-windows-amd64.exe'
$cfg = 'D:\DevEnv\monitor\promtail\promtail-config.yml'

if (-not (Test-Path -LiteralPath $exe)) {
  Write-Error "promtail 可执行文件不存在: $exe"
  exit 2
}
if (-not (Test-Path -LiteralPath $cfg)) {
  Write-Error "promtail 配置不存在: $cfg"
  exit 3
}

& $exe "-config.file=$cfg"
exit $LASTEXITCODE