# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
#
# =============================================================================
# scripts/ops/promtail-run.ps1 — promtail 启动包装器（先自检 positions，再 exec）
#
# 立因（2026-12-13 实测）：
#   ihui-promtail 落到 SERVICE_PAUSED。nssm err 日志原话：
#     error creating promtail: invalid yaml positions file [...positions.yaml]
#   现场取证：positions.yaml = 1862 字节、**全 NUL**、无换行。这是写入被中断后留下的
#   零填充残骸（NTFS 预分配 + 进程被杀/被拦时的典型形态）。promtail 读到就退出，
#   退得太快 ⇒ nssm 节流 ⇒ 服务 PAUSED（按体检判据，PAUSED 是真故障档，不是"停着"）。
#
# 为什么要在服务外面包一层，而不是只手工删一次：
#   这类残骸会随每次异常退出复发。服务定义里放包装器，等于把"启动前自检"变成常驻能力：
#   残骸在场就先归档、再让 promtail 自己新建，永远不给它读到全 NUL 文件的机会。
#
# 判据只认两种**确定损坏**，不做宽松猜测：
#   ① 文件含 NUL 字节（YAML 文本不可能有）；
#   ② 没有 `positions:` 头行（promtail 的合法最小件是 `positions: {}`）。
#   其余形态一律放行 —— 宁可让 promtail 自己报错（那是它的事），也不在这里误删正常位点。
# =============================================================================
param(
    [string]$Dir = 'D:\DevEnv\monitor\promtail'
)

$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

$pos = Join-Path $Dir 'positions.yaml'
$exe = Join-Path $Dir 'promtail-windows-amd64.exe'
$cfg = Join-Path $Dir 'promtail-config.yml'

foreach ($p in @($exe, $cfg)) {
    if (-not (Test-Path -LiteralPath $p)) {
        Write-Output ("PROMTAIL_WRAP: 缺少依赖 {0} ⇒ 退出 78" -f $p)
        exit 78
    }
}

if (Test-Path -LiteralPath $pos) {
    $corrupt = $false
    try {
        $bytes = [IO.File]::ReadAllBytes($pos)
        if ([Array]::IndexOf($bytes, [byte]0) -ge 0) { $corrupt = $true }
        else {
            $txt = [Text.Encoding]::UTF8.GetString($bytes)
            if ($txt -notmatch '(?m)^positions:') { $corrupt = $true }
        }
    } catch {
        # 读不出来 ≠ 损坏：交给 promtail 自己去报（这里不动文件）
        Write-Output ("PROMTAIL_WRAP: 读取 positions 失败(不处置): {0}" -f $_.Exception.Message)
    }
    if ($corrupt) {
        $ts = Get-Date -Format 'yyyyMMdd-HHmmss'
        $bak = Join-Path $Dir ("positions.yaml.corrupt-" + $ts)
        try {
            [IO.File]::Move($pos, $bak)
            Write-Output ("PROMTAIL_WRAP: positions 损坏(全NUL/无头行) 已归档 → {0}" -f (Split-Path $bak -Leaf))
        } catch {
            Write-Output ("PROMTAIL_WRAP: 归档失败(继续启动): {0}" -f $_.Exception.Message)
        }
    }
}

& $exe "--config.file=$cfg"
exit $LASTEXITCODE
