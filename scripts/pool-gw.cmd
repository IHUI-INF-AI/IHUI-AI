@echo off
echo %DATE% %TIME% boot >> C:\IHUI-AI\.ihui-agent\state\pool-gw-boot.log
cd /d C:\IHUI-AI\apps\api
echo %DATE% %TIME% cwd=%CD% >> C:\IHUI-AI\.ihui-agent\state\pool-gw-boot.log
"C:\Program Files\nodejs\node.exe" "C:\IHUI-AI\node_modules\.pnpm\tsx@4.23.15\node_modules\tsx\dist\cli.mjs" scripts\pool-mini-gateway.ts >> C:\IHUI-AI\.ihui-agent\state\pool-gw.log 2>&1
echo %DATE% %TIME% node_exit=%ERRORLEVEL% >> C:\IHUI-AI\.ihui-agent\state\pool-gw-boot.log
