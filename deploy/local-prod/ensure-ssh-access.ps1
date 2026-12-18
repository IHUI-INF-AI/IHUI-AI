# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# ensure-ssh-access.ps1 —— 修好本机 OpenSSH 的「公钥登录 + known_hosts 指纹」两件事。
#
# 背景（2026-12-14 实测立档）：
#   ssh.aizhs.top 的隧道 ingress 是 ssh://127.0.0.1:22，也就是连回本机。
#   sshd_config 里 `Match Group administrators` 把 Administrator 的 authorized_keys
#   指到了 __PROGRAMDATA__/ssh/administrators_authorized_keys，用户级
#   ~/.ssh/authorized_keys 对管理员账户**根本不生效**。那个文件不存在时，
#   公钥登录必然失败，表现为 `Permission denied (publickey,...)`。
#   同时主机重装会把 host key 换掉，known_hosts 里的旧指纹会触发
#   REMOTE HOST IDENTIFICATION HAS CHANGED，并临时禁用密码认证。
#
# 本脚本幂等：已有的不重复写，ACL 不对才修，指纹对得上就不动 known_hosts。
# 必须以管理员身份运行（脚本会自检并尝试自提权）。

$ErrorActionPreference = 'Stop'
$invokedAsScript = $MyInvocation.MyCommand.Path

# ---- 自提权 ----
$id = [Security.Principal.WindowsIdentity]::GetCurrent()
$pr = New-Object Security.Principal.WindowsPrincipal($id)
if (-not $pr.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Host '[ensure-ssh-access] 需要管理员权限，正在请求提权（会弹一次 UAC）...'
    Start-Process -FilePath 'pwsh.exe' -Verb RunAs -Wait -ArgumentList @(
        '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $invokedAsScript
    )
    exit $LASTEXITCODE
}

$pubKey = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOJqPtZZY97Rv4sxJhpSOUBUV2PFh9ltPkT7MT6P4sla ihui-client-LICHUNCHUAN'
$adminKeys = Join-Path $env:ProgramData 'ssh\administrators_authorized_keys'
$userKeys = Join-Path $env:USERPROFILE '.ssh\authorized_keys'
$knownHosts = Join-Path $env:USERPROFILE '.ssh\known_hosts'
$hostName = 'ssh.aizhs.top'

# ---- 1) 写公钥到管理员 authorized_keys ----
$lines = @()
if (Test-Path -LiteralPath $adminKeys) { $lines = @(Get-Content -LiteralPath $adminKeys | Where-Object { $_.Trim() }) }
if ($lines -notcontains $pubKey) {
    $lines += $pubKey
    Set-Content -LiteralPath $adminKeys -Value $lines -Encoding ASCII
    Write-Host "[ensure-ssh-access] 已写入公钥 -> $adminKeys"
} else {
    Write-Host '[ensure-ssh-access] 公钥已存在，跳过写入'
}
# 用户级文件留一份（不影响 Match 规则，但便于用其他账户登录时排查）
if (-not (Test-Path -LiteralPath $userKeys) -or (@(Get-Content -LiteralPath $userKeys) -notcontains $pubKey)) {
    $dir = Split-Path $userKeys -Parent
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    Add-Content -LiteralPath $userKeys -Value $pubKey -Encoding ASCII
    Write-Host "[ensure-ssh-access] 已写入用户级 authorized_keys"
}

# ---- 2) 严格 ACL（Windows OpenSSH 要求，否则 sshd 直接忽略该文件）----
try {
    icacls $adminKeys /inheritance:r /grant 'SYSTEM:(F)' /grant 'BUILTIN\Administrators:(F)' | Out-Null
    Write-Host '[ensure-ssh-access] ACL 已收敛为 SYSTEM + Administrators'
} catch {
    Write-Warning "[ensure-ssh-access] ACL 设置失败: $($_.Exception.Message)"
}

# ---- 3) 清掉与该主机真实指纹不符的 known_hosts 记录 ----
try {
    $scan = & ssh-keyscan -t ed25519 127.0.0.1 2>$null
    if ($scan) {
        $realFp = ($scan | & ssh-keygen -lf - 2>$null) -join ''
        $stored = @()
        if (Test-Path -LiteralPath $knownHosts) {
            $stored = @(Get-Content -LiteralPath $knownHosts | Where-Object { $_ -match [regex]::Escape($hostName) })
        }
        $needClean = $true
        if ($stored.Count -gt 0 -and $realFp -match 'SHA256:(\S+)') {
            $want = $Matches[1]
            foreach ($ln in $stored) {
                $parts = $ln -split '\s+'
                if ($parts.Count -ge 3) {
                    $blob = [Convert]::FromBase64String($parts[2])
                    $fp = [Convert]::ToBase64String([Security.Cryptography.SHA256]::Create().ComputeHash($blob)).TrimEnd('=')
                    if ($fp -eq $want) { $needClean = $false }
                }
            }
        }
        if ($needClean) {
            Copy-Item -LiteralPath $knownHosts -Destination ($knownHosts + '.bak') -Force -ErrorAction SilentlyContinue
            & ssh-keygen -R $hostName -f $knownHosts 2>&1 | Out-Null
            & ssh-keygen -R "[${hostName}]:443" -f $knownHosts 2>&1 | Out-Null
            Write-Host '[ensure-ssh-access] known_hosts 里的旧指纹已清除（下次连接自动接受新指纹）'
        } else {
            Write-Host '[ensure-ssh-access] known_hosts 指纹与当前 host key 一致，跳过'
        }
    }
} catch {
    Write-Warning "[ensure-ssh-access] known_hosts 校验失败: $($_.Exception.Message)"
}

# ---- 4) 确认 sshd 在跑 ----
$svc = Get-Service sshd -ErrorAction SilentlyContinue
if (-not $svc) {
    Write-Warning '[ensure-ssh-access] sshd 服务不存在，先装 OpenSSH Server 再用本脚本'
} elseif ($svc.Status -ne 'Running') {
    Start-Service sshd
    Write-Host '[ensure-ssh-access] sshd 已启动'
} else {
    Write-Host '[ensure-ssh-access] sshd 运行中'
}

Write-Host '[ensure-ssh-access] 完成。验证: ssh -o BatchMode=yes prod "echo CONNECT_OK"'
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
