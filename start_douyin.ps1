$env:PUBLISH_CREDENTIALS_KEY = 'afSfl398QYoXNUvn6bIh97n0411V4kfsT1pLLoz6gXI='
$env:PYTHONIOENCODING = 'utf-8'
Start-Process -FilePath 'D:\DevEnv\ihui-prod\apps\ai-service\.venv\Scripts\python.exe' `
  -ArgumentList 'D:\DevEnv\ihui-prod\douyin_login_wait.py' `
  -WorkingDirectory 'D:\DevEnv\ihui-prod\apps\ai-service' `
  -RedirectStandardOutput 'D:\DevEnv\ihui-prod\douyin_login_wait.log' `
  -RedirectStandardError 'D:\DevEnv\ihui-prod\douyin_login_wait.err.log' `
  -WindowStyle Hidden
