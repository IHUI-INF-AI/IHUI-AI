@echo off
rem eo-origin-heal.cmd — EdgeOne 回源自愈入口（仓库与运行时 .ihui-agent\bin 共用同一份稳定入口）
rem 主体 = scripts/repair-eo-origin.mjs（仓库已有），本文件只是稳定入口，参数原样透传。
setlocal
for %%I in ("%~dp0..\..") do set "REPO_ROOT=%%~fI"
for %%I in ("%REPO_ROOT%\..") do set "DEVENV_ROOT=%%~fI"
set "NODE=%DEVENV_ROOT%\runtimes\node22-lts\node.exe"
if not exist "%NODE%" set "NODE=node"
"%NODE%" "%REPO_ROOT%\scripts\repair-eo-origin.mjs" %*
exit /b %ERRORLEVEL%