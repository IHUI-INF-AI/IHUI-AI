<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 数据备份与恢复指南（大白话版）

> 适用对象：这台 Windows 生产服务器（IHUI-AI）。每天 03:00 由计划任务 `\IHUI-PG-BACKUP` 自动跑
> `deploy/prod-bundle/pg-backup.ps1`（源 = `deploy/win/ihui-pg-backup.ps1`，两侧逐字节等值）。

## 1. 每天备份了什么、放在哪

| 内容 | 本机（明文，恢复快） | 百度网盘同步目录（密文，永久保留不删） |
| --- | --- | --- |
| 数据库 `ihui`（pg_dump 全量） | `C:\DevEnv\backups\pg\ihui_YYYYMMDD_HHMMSS.dump` | `C:\Users\admin\Documents\BaiduSyncdisk\IHUI-PG-BACKUP\prod-daily\ihui_YYYYMMDD_HHMMSS.dump.enc` |
| 配置小包（`.env` + `secrets` + 上传文件） | `C:\DevEnv\backups\config\ihui_config_YYYYMMDD_HHMMSS.zip.enc` | `C:\Users\admin\Documents\BaiduSyncdisk\IHUI-PG-BACKUP\prod-config\ihui_config_YYYYMMDD_HHMMSS.zip.enc` |

- 每份数据库备份都是**独立的完整全量**：任意挑一份就能把整个库恢复到备份那一刻，不需要拼链条。
- 本机保留 7 天（自动轮转）；网盘**只增不删**（2026-12-21 机主定规，网盘 10T）。
- 每天大约新增：数据库 ≈ 650 MB、配置小包 ≈ 0.6 MB。
- 任何一步失败都会发告警邮件并让本轮退出码为 1（调度器 30 分钟后重试，最多 4 次）。

## 2. 加密与钥匙（最重要）

- 算法：AES-256-CBC（PBKDF2-HMAC-SHA256 迭代 10 万次派生密钥，随机盐 + 随机 IV）。
- 文件格式：`IHUIBAK1`(8B) + 盐(16B) + IV(16B) + 密文。`.dump.enc` 解密后就是标准 pg_dump 文件，`.zip.enc` 解密后就是标准 zip。
- 钥匙文件：`C:\DevEnv\secrets\backup_encryption_key.txt`（64 位十六进制 = 32 字节）。
  - **不进备份包、不进网盘同步目录**；拿到密文的人没有这把钥匙解不开。
  - **机主必须另存一份到网盘之外**（手机备忘录 / 纸上 / 密码管理器）。丢了钥匙，网盘上的密文永远解不开（本机 7 天明文档也在本机，机器全毁时只剩网盘密文）。
  - 查看命令：`notepad C:\DevEnv\secrets\backup_encryption_key.txt`（内容不要发到聊天/群/邮件）。

## 3. 恢复步骤

> 不确定就交回 agent：说「用某天那份恢复」即可。以下命令自己也能跑（PowerShell，逐段复制）。

### 3.0 解密（两种文件通用）

```powershell
function Unprotect-IhuiFile([string]$in, [string]$out) {
  $hex = (Get-Content 'C:\DevEnv\secrets\backup_encryption_key.txt' -Raw).Trim()
  $key = New-Object byte[] 32
  for ($i = 0; $i -lt 32; $i++) { $key[$i] = [Convert]::ToByte($hex.Substring($i * 2, 2), 16) }
  $fs = [System.IO.File]::OpenRead($in)
  $head = New-Object byte[] 40
  if ($fs.Read($head, 0, 40) -ne 40) { throw '密文头不完整' }
  $aes = [System.Security.Cryptography.Aes]::Create()
  $kdf = [System.Security.Cryptography.Rfc2898DeriveBytes]::new($key, ([byte[]]$head[8..23]), 100000, [System.Security.Cryptography.HashAlgorithmName]::SHA256)
  $aes.Key = $kdf.GetBytes(32); $aes.IV = [byte[]]$head[24..39]
  $outFs = [System.IO.File]::Create($out)
  $cs = [System.Security.Cryptography.CryptoStream]::new($fs, $aes.CreateDecryptor(), [System.Security.Cryptography.CryptoStreamMode]::Read)
  try { $cs.CopyTo($outFs, 1048576) } finally { $cs.Dispose(); $outFs.Dispose(); $fs.Dispose(); $aes.Dispose() }
}
```

### 3.1 恢复数据库（推荐先还原到临时新库，确认后再切换）

```powershell
$bin = 'C:\DevEnv\runtimes\pgsql\bin'
$env:PGPASSWORD = (Get-Content 'C:\DevEnv\secrets\pg_password.txt' -Raw).Trim()
New-Item -ItemType Directory -Force 'C:\DevEnv\backups\restore' | Out-Null
# ① 解密（换成要恢复的那一份；本机 backups\pg 里 7 天内的明文档也可以直接用）
Unprotect-IhuiFile 'C:\Users\admin\Documents\BaiduSyncdisk\IHUI-PG-BACKUP\prod-daily\ihui_20261221_181027.dump.enc' 'C:\DevEnv\backups\restore\ihui_restore.dump'
# ② 建一个空库接住它（不动正在用的 ihui 库；约 3 分钟）
& "$bin\createdb.exe" -h localhost -p 8810 -U ihui ihui_restore
& "$bin\pg_restore.exe" -h localhost -p 8810 -U ihui -d ihui_restore --no-owner --no-privileges -j 4 'C:\DevEnv\backups\restore\ihui_restore.dump'
# ③ 核对：应显示 967
& "$bin\psql.exe" -h localhost -p 8810 -U ihui -d ihui_restore -At -c "select count(*) from information_schema.tables where table_schema='public'"
```

整库回滚（停服务 → `ALTER DATABASE ihui RENAME TO ihui_bak_日期` → `ALTER DATABASE ihui_restore RENAME TO ihui` → 起服务）建议由 agent 操作，几秒钟完成。

### 3.2 恢复配置小包

```powershell
# ① 解密 + 解压
Unprotect-IhuiFile 'C:\Users\admin\Documents\BaiduSyncdisk\IHUI-PG-BACKUP\prod-config\ihui_config_20261221_181223.zip.enc' 'C:\DevEnv\backups\restore\config.zip'
Expand-Archive 'C:\DevEnv\backups\restore\config.zip' 'C:\DevEnv\backups\restore\config' -Force
# ② 包内结构：repo\... → 按原相对路径拷回仓库根；secrets\* → 拷回 C:\DevEnv\secrets\
#    先看 MANIFEST.txt（列出每个文件原来的绝对路径）
Get-Content 'C:\DevEnv\backups\restore\config\MANIFEST.txt'
```

## 4. 健康检查（巡检 P7 自动看）

`scripts/check-ops-patrol.mjs` 的 P7 每轮比对：保留期内每份本机 `.dump` 在网盘副本里都有对应 `.dump.enc`（覆盖对账）、副本够新鲜（≤26h）、最新一对「源明文 sha256 == 密文解密后 sha256」（同哈希，需钥匙文件在位）。三行全绿才说明网盘副本真实可用。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
