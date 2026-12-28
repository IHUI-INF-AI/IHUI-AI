@echo off
rem open-wallboard.cmd — 打开运维看板（2026-12-16 最小重写，旧脚本丢失）
rem 缺省开本机 Web 的运维看板路由；可用第一参数覆盖地址。
setlocal
set "URL=%~1"
if "%URL%"=="" set "URL=http://127.0.0.1:8801/admin/ops-wallboard"
start "" "%URL%"
exit /b 0