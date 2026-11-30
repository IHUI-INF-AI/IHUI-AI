$ErrorActionPreference = "Stop"
Set-Location D:\DevEnv\ihui-prod\apps\web
$env:IHUI_BUILD_DIST = ".next-news6"
$env:NODE_OPTIONS = "--max-old-space-size=8192"
$env:NEXT_PUBLIC_API_BASE_URL = ""
& D:\DevEnv\runtimes\node22-lts\node.exe node_modules\next\dist\bin\next build --webpack *> D:\DevEnv\ihui-prod\web-build-news6.log
Write-Output ("BUILD_EXIT=" + $LASTEXITCODE) | Out-File -Append -Encoding utf8 D:\DevEnv\ihui-prod\web-build-news6.log

