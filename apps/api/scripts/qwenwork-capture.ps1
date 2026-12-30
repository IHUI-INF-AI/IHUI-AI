# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
#requires -Version 7
<#
.SYNOPSIS
  本机千问办公(QwenWork CN)登录态捕获(号池一键导入工具的捕获段,2026-12-30 立)。
.DESCRIPTION
  读取 %APPDATA%\QwenWorkCN\Local State 的 os_crypt.encrypted_key(DPAPI)解出 AES-256 密钥,
  解密 auth-v2.dat(优先;v10 + nonce12 + ct+tag16,AES-256-GCM)得到登录态 JSON;
  缺 auth-v2.dat 时回落 auth.dat。只输出导入所需字段(不含任何日志/落盘)。
  输出 { sessions: [...] } JSON(含明文凭证 —— 只在本机内存/管道使用,勿落盘勿入仓)。
.PARAMETER OutFile
  可选:把会话 JSON 写文件(默认只写 stdout,由调用方管道捕获)。
.EXAMPLE
  pwsh -NoProfile -File qwenwork-capture.ps1
  pwsh -NoProfile -File qwenwork-capture.ps1 -OutFile session.json
#>
param(
    [string]$OutFile = ""
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function ConvertTo-IsoUtc($v) {
    if ($null -eq $v) { return '' }
    if ($v -is [datetime]) {
        return $v.ToUniversalTime().ToString(
            "yyyy-MM-dd'T'HH:mm:ss'Z'",
            [System.Globalization.CultureInfo]::InvariantCulture
        )
    }
    return "$v".Trim()
}

$base = $env:APPDATA
if (-not $base) { Write-Error 'APPDATA 未设置(非 Windows 交互会话?)'; exit 2 }
$dir = Join-Path $base 'QwenWorkCN'
$statePath = Join-Path $dir 'Local State'
$v2Path = Join-Path $dir 'auth-v2.dat'
$v1Path = Join-Path $dir 'auth.dat'
if (-not (Test-Path $dir)) {
    Write-Error "未找到千问办公数据目录($dir);请先在本机登录千问办公客户端"
    exit 2
}
if (-not (Test-Path $statePath)) {
    Write-Error "未找到千问办公 Local State($statePath);请先在本机登录千问办公客户端"
    exit 2
}

try {
    $ls = Get-Content $statePath -Raw | ConvertFrom-Json
    $enc = [Convert]::FromBase64String($ls.os_crypt.encrypted_key)
} catch {
    Write-Error '千问办公 Local State 读取/解析失败'
    exit 2
}
if ([Text.Encoding]::ASCII.GetString($enc[0..4]) -ne 'DPAPI') {
    Write-Error '千问办公 Local State 的 encrypted_key 缺 DPAPI 前缀'
    exit 2
}
try {
    $key = [System.Security.Cryptography.ProtectedData]::Unprotect(
        $enc[5..($enc.Length - 1)], $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser
    )
} catch {
    Write-Error '千问办公登录态 DPAPI 解密失败(须以登录千问办公的同一 Windows 用户运行)'
    exit 2
}

$session = $null
$sourceFile = ''
foreach ($candidate in @($v2Path, $v1Path)) {
    if (-not (Test-Path $candidate)) { continue }
    try {
        $raw = [IO.File]::ReadAllBytes($candidate)
        if ($raw.Length -lt 32) { continue }
        if ([Text.Encoding]::ASCII.GetString($raw[0..2]) -ne 'v10') { continue }
        $nonce = $raw[3..14]
        $ctAndTag = $raw[15..($raw.Length - 1)]
        $ct = $ctAndTag[0..($ctAndTag.Length - 17)]
        $tag = $ctAndTag[($ctAndTag.Length - 16)..($ctAndTag.Length - 1)]
        $aes = [System.Security.Cryptography.AesGcm]::new($key, 16)
        $plain = [byte[]]::new($ct.Length)
        $aes.Decrypt($nonce, $ct, $tag, $plain)
        $session = [Text.Encoding]::UTF8.GetString($plain) | ConvertFrom-Json
        $sourceFile = Split-Path $candidate -Leaf
        break
    } catch {
        continue
    }
}
if ($null -eq $session) {
    Write-Error '千问办公 auth-v2.dat / auth.dat 均未解出登录态(文件缺失或解密失败)'
    exit 1
}

$token = "$($session.token)".Trim()
if (-not $token) { Write-Error '千问办公登录态缺 token'; exit 1 }
$user = $session.user
if ($null -eq $user) { Write-Error '千问办公登录态缺 user 字段'; exit 1 }
$uid = "$($user.id)".Trim()
if (-not $uid) { $uid = "$($user.userId)".Trim() }
if (-not $uid) { Write-Error '千问办公登录态解析不出 uid(user.id 缺失)'; exit 1 }

$name = "$($user.name)".Trim()
if (-not $name) { $name = "$($user.nickname)".Trim() }
if (-not $name) { $name = "$($user.username)".Trim() }
if (-not $name) { $name = "$($user.email)".Trim() }

$endpoints = $null
if ($null -ne $session.endpoints) {
    $apiOrigin = "$($session.endpoints.apiOrigin)".Trim()
    $authOrigin = "$($session.endpoints.authOrigin)".Trim()
    $webOrigin = "$($session.endpoints.webIdentityApiOrigin)".Trim()
    if ($apiOrigin -or $authOrigin -or $webOrigin) {
        $endpoints = [ordered]@{}
        if ($apiOrigin) { $endpoints.apiOrigin = $apiOrigin }
        if ($authOrigin) { $endpoints.authOrigin = $authOrigin }
        if ($webOrigin) { $endpoints.webIdentityApiOrigin = $webOrigin }
    }
}

$sessions = New-Object System.Collections.ArrayList
[void]$sessions.Add([ordered]@{
    sourceFile       = $sourceFile
    uid              = $uid
    token            = $token
    refreshToken     = "$($session.refreshToken)".Trim()
    expiresAt        = ConvertTo-IsoUtc $session.expiresAt
    name             = $name
    planName         = "$($user.planName)".Trim()
    planSubscribed   = [bool]$user.planIsSubscribed
    authRealm        = "$($session.authRealm)".Trim()
    loginMethod      = "$($session.loginMethod)".Trim()
    identityVersion  = $session.identityVersion
    loginDeviceId    = "$($session.loginDeviceId)".Trim()
    endpoints        = $endpoints
})

$json = @{ sessions = @($sessions) } | ConvertTo-Json -Depth 12
if ($OutFile) {
    $json | Out-File -FilePath $OutFile -Encoding utf8NoBOM
    Write-Output "SAVED=$OutFile"
} else {
    Write-Output $json
}