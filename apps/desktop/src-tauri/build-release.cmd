@echo off
setlocal
call "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat" >nul
if errorlevel 1 exit /b 1
set "CARGO_TARGET_DIR=D:\DevEnv\Temp\ihui-build-1292"
cd /d "D:\DevEnv\ihui-prod\apps\desktop\src-tauri"
cargo build --release
exit /b %errorlevel%
