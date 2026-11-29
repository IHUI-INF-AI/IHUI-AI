$ErrorActionPreference = 'Stop'
$env:IHUI_DEPLOY_FORCE_WEB = '1'
$env:HUSKY_SKIP_DANGLING_IMPORTS = '1'
$env:IHUI_DEPLOY_WEB_CACHE_SEED = '0'
& 'D:\DevEnv\ihui-prod\deploy\win\ihui-deploy.ps1' -deployLatest *> 'D:\DevEnv\ihui-prod\deploy\win\manual-analytics-review2.log'
exit $LASTEXITCODE
