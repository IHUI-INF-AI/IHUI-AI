@echo off
rem eo-origin-heal.cmd — EdgeOne 回源自愈入口（2026-12-16 补回仓库；旧机 .ihui-agent\bin\eo-origin-heal.cmd 属运行时目录不入库，迁到 scripts/ops）
rem 主体 = scripts/repair-eo-origin.mjs（仓库已有），本文件只是稳定入口，参数原样透传。
setlocal
node "%~dp0..\repair-eo-origin.mjs" %*
exit /b %ERRORLEVEL%