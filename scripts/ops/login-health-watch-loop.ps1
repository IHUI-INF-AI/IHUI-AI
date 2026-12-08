# 常驻循环：每 120 秒调用一次登录链路健康哨兵。
# 由 NSSM 服务 IHUI-LOGIN-WATCH 托管，进程挂了由服务管理器自动拉起。
while ($true) {
  try {
    & "$PSScriptRoot\login-health-watch.ps1"
  } catch {
    $line = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' LOOP-ERROR ' + $_.Exception.Message
    Add-Content -LiteralPath 'D:\DevEnv\logs\login-health-watch.log' -Value $line -Encoding utf8
  }
  Start-Sleep -Seconds 120
}
