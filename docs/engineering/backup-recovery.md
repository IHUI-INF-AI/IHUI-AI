<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 数据备份与恢复指南（大白话版）

> 适用对象：这台 Windows 生产服务器（IHUI-AI）。每天 03:00 由备份调度器自动跑
> `deploy/prod-bundle/pg-backup-scheduler.ps1` → `deploy/prod-bundle/pg-backup.ps1`（源 = `deploy/win/`，两侧逐字节等值）。
> 调度器由当前用户开机启动项 `IHUI-PgBackup`（`scripts/pg-backup-autostart-hidden.vbs`，无窗口）和系统计划任务 `\IHUI-PG-BACKUP` 双载体拉起，脚本自带单实例锁，不会重复跑；打开“自动登录”后重启也会自动恢复备份与 WAL 归档。

## 1. 每天备份了什么、放在哪

| 内容 | 本机（明文，恢复快） | 百度网盘同步目录（密文，永久保留不删） |
| --- | --- | --- |
| 数据库 `ihui`（pg_dump 全量） | `C:\DevEnv\backups\pg\ihui_YYYYMMDD_HHMMSS.dump` | `C:\Users\admin\Documents\BaiduSyncdisk\IHUI-PG-BACKUP\prod-daily\ihui_YYYYMMDD_HHMMSS.dump.enc` |
| 配置小包（`.env` + `secrets` + 上传文件 + 隧道配置/git 凭据/Redis 快照） | `C:\DevEnv\backups\config\ihui_config_YYYYMMDD_HHMMSS.zip.enc` | `C:\Users\admin\Documents\BaiduSyncdisk\IHUI-PG-BACKUP\prod-config\ihui_config_YYYYMMDD_HHMMSS.zip.enc` |
| PITR 基础备份（`pg_basebackup`，每 6 天一份，约 1.5GB） | `C:\DevEnv\backups\pg-base\ihui_base_YYYYMMDD_HHMMSS\`（`base.tar.gz` / `pg_wal.tar.gz` / `backup_manifest`，保留 14 天） | `C:\Users\admin\Documents\BaiduSyncdisk\IHUI-PG-BACKUP\prod-base\ihui_base_YYYYMMDD_HHMMSS\*.enc`（永久保留） |
| PITR 增量 WAL（`pg_receivewal` 持续归档，每段 16MB） | `C:\DevEnv\pg_archives\000000010000000D00000034`（24 位十六进制段名，保留 7 天） | `C:\Users\admin\Documents\BaiduSyncdisk\IHUI-PG-BACKUP\prod-wal\<段名>.enc`（守护每 20 秒巡检同步，永久保留） |

- 每份数据库备份都是**独立的完整全量**：任意挑一份就能把整个库恢复到备份那一刻，不需要拼链条。
- **PITR（精确到某一刻）** = 基础备份打底 + WAL 段回放：每日全量只能回到每天 ~03:00；有了基础备份和 WAL 归档，就能恢复到任意时刻（例如误删数据前 1 分钟）。普通恢复仍优先用 3.1 的每日全量（最简单）；需要精确时点才用 3.3。
- WAL 归档不依赖修改 `archive_mode`（改它要重启 PG）：守护进程用 `pg_receivewal` 走复制协议、复制槽 `ihui_wal_slot` 持续接收 WAL，由备份调度器在开机/每轮备份时拉起；`max_slot_wal_keep_size=64GB` 是防磁盘被撑满的上限。守护每 20 秒巡检一次，把结果写入 `C:\DevEnv\logs\pg-wal-guard.state.json`（最近成功时间、复制槽是否活跃）；备份脚本每轮调 `--once` 检查，**如果守护进程在跑但状态超过 15 分钟没成功、带错误、或复制槽不活跃，同样算失败**（告警 + 退出码 1），不会因为进程活着就假装正常。
- 云同步目录不依赖环境变量：备份脚本与 WAL 守护优先读 `IHUI_BACKUP_CLOUD_DIR`，未设置时自动识别 `C:\Users\admin\Documents\BaiduSyncdisk\IHUI-PG-BACKUP\prod-daily`（或旧盘 `D:\BaiduSyncdisk\...` 若存在），重启后的无环境变量运行也能同步到正确位置。
- 每日告警新鲜度检查（`alert-check-service`）只盯真实存在的主库 `ihui`（`C:\DevEnv\backups\pg\ihui_*.dump`，可用 `IHUI_BACKUP_PG_DIR` 覆盖），不再盯已不存在的 `keycloak`/旧 `ihui_dev` 名称，避免每天误报。
- 本机已实跑 PITR 恢复演练（2026-12-21）：网盘 `prod-base` 的 `base.tar.gz.enc` 解密后与本地 sha256 一致，解出后 `pg_verifybackup` 判定 `backup successfully verified`；分别验证了「回放到 WAL 最新」和「按 `recovery_target_time='2026-12-21 20:12:00+08'` 停下并提升」两条路径，临时实例在 8819 端口可写、`ihui` 库 967 张 public 表可查；演练实例已停库清理。
- 网盘密文复验（2026-12-21）：最新 `prod-daily\ihui_20261221_201209.dump.enc` 解密后与本地 dump 的 SHA-256 一致，`pg_restore --list` 退出 0（7417 条 TOC、969 个 TABLE DATA）；最新 `prod-config\ihui_config_20261221_201354.zip.enc` 解密解压成功（73 个文件，含 `.env`、`pg_password.txt`、cloudflared、PG/Redis 配置，且按设计不含加密钥匙）。
- 配置小包内部分四类：`repo/`（各 `.env`、`apps\api\uploads`、`apps\api\storage`、审计签名密钥 `apps\api\.audit-keys`、平台证书 `apps\api\cert`、`apps\ai-service\data` 运行密钥、Let's Encrypt 证书 `deploy\win\public-edge\lego`）、`secrets/`（运行密钥，加密钥匙除外）、`machine/`（cloudflared 隧道配置与凭据、git 推送凭据 `.git-credentials/.gitconfig`、PG 集群配置 `postgres\*`、监控配置 `monitor\*`）、`runtime/redis/dump.rdb`（Redis 最近落盘快照）。包内 `MANIFEST.txt` 列出每个文件原来的绝对路径；`apps\web\updates` 等构建产物可重建，不在包内。
- 本机保留：每日全量 7 天、配置小包 7 天、WAL 归档 7 天（只在本轮备份成功后清理）、基础备份 14 天；网盘**只增不删**（2026-12-21 机主定规，网盘 10T）。
- 每天大约新增：数据库 ≈ 650 MB、配置小包 ≈ 0.6 MB、WAL 按写入量增长（每段 16 MB，写完切段后 20 秒内加密同步到网盘）、基础备份 ≈ 1.5 GB / 6 天。
- 每日全量 / 配置小包 / PITR 基础备份 / WAL 归档都走同一把钥匙、同一种 `IHUIBAK1` 密文格式；
  `prod-wal`、`prod-base` 同样只增不删（网盘 10T）。查当前 WAL 守护状态看 `C:\DevEnv\logs\pg-wal-guard.state.json`
  与 `C:\DevEnv\logs\pg-wal-guard.log`、`C:\DevEnv\logs\pg-wal-receiver.log`；看调度日志看 `C:\DevEnv\logs\pg-backup-scheduler.log`。
- 任何一步失败（库导出、本地清理、云同步、配置小包、WAL 同步、基础备份）都会让本轮退出码为 1（调度器 30 分钟后重试，最多 4 次），并同时尝试两条到人通道：① 经 Resend（已验证域名 `aizhs.top`，现有密钥在网盘 `密钥\resend apikey.txt`）发到企业邮箱 `lizong@aizhs.top`（中文模板）；② 推到 admin 账号的微信智联 ClawBot（总管收件会话，脚本 `scripts/notify-admin-clawbot.mjs`，用共享 `JWT_SECRET` 现签 60 秒 `master-notify` 内部票调本机 `/api/im-gateway/send`）。同一 `alert-id` 4 小时内两条通道各自只发一次，避免重试刷屏；只有**两条通道都失败**才留下 `pg-backup-alert-UNDELIVERED.json` 未送达标记（巡检 P8 能看到）并写 `[ERROR]`。邮件发送配置在 `apps/api/.env`：`MAIL_PROVIDER=resend`、`RESEND_API_KEY`（来自网盘密钥文件）、`RESEND_FROM=lizong@aizhs.top`、`ALERT_EMAIL_TO=lizong@aizhs.top`（仅企业邮箱接收）；改完 `.env` 后全站事务邮件需重启 API 生效，备份告警脚本每次启动都会现读 `.env`，不依赖重启。

## 2. 加密与钥匙（最重要）

- 算法：AES-256-CBC（PBKDF2-HMAC-SHA256 迭代 10 万次派生密钥，随机盐 + 随机 IV）。
- 文件格式：`IHUIBAK1`(8B) + 盐(16B) + IV(16B) + 密文。`.dump.enc` 解密后就是标准 pg_dump 文件，`.zip.enc` 解密后就是标准 zip，`prod-wal\*.enc` 解密后就是 PostgreSQL WAL 段，`prod-base\*.enc` 解密后就是基础备份文件。
- 钥匙文件：本机 `C:\DevEnv\secrets\backup_encryption_key.txt`（64 位十六进制 = 32 字节）；网盘同步目录另存一份 `C:\Users\admin\Documents\BaiduSyncdisk\密钥\backup_encryption_key.txt`（2026-12-21 机主指示由 agent 放入，换机/电脑坏了直接从网盘取回这一份）。
  - 钥匙**不进配置小包**（`ihui_config_*.zip.enc` 里没有它）。
  - 钥匙与密文同在一个网盘 ⇒ 百度网盘账号本身要守好（开二次验证、不外借）；账号失守则备份可被解密。
  - 重装/换机首次会自动生成**新**钥匙；旧密文仍要用旧钥匙解，旧钥匙文件（含网盘这份）不要覆盖或删除。
  - 查看命令：`notepad C:\DevEnv\secrets\backup_encryption_key.txt`（内容不要发到聊天/群/邮件）。
- 签到凭证专用钥匙（`CHECKIN_FERNET_KEY`，用来解 `checkin_accounts.jwt_enc` 的 Fernet 密文；与上面那把备份钥匙不是同一把）：
  - 存在两处：① 配置小包里的 `repo\apps\ai-service\.env` 和 `repo\apps\ai-service\data\checkin_fernet_key`（同一把）；② 数据库表 `checkin_fernet_key_backups`（用 `CREDENTIALS_ENCRYPTION_KEY` 包裹的云端托管副本，只存密文）。
  - ai-service 启动时的取钥顺序：环境变量 → 本地 `data\checkin_fernet_key` → 从库表 `checkin_fernet_key_backups` 解包并写回本地文件 → 都没有才生成新钥。换过钥时旧钥自动进「解密环」随托管表保存，旧密文仍可解。
  - 因此换机只要按 3.2 恢复配置小包 + 按 3.1 恢复数据库，签到密文即能解开，不用另外找旧钥（2026-12-28 用真备份演练过：启用中的签到账号 36/36 可解）。
- 凭据加密主钥 `CREDENTIALS_ENCRYPTION_KEY`（AES-256-GCM，号池 token/cookie、税局凭据、`enc:v1` 字段共用；配置包 `.env` 与 `secrets\credentials_key.txt` 各一份）：**轮换时**把旧钥用英文逗号写进 `CREDENTIALS_ENCRYPTION_KEY_LEGACY`（apps/api 与 ai-service 同 env），旧密文仍可解 —— `apps/api/src/utils/crypto.ts` 与 `app/core/cred_key_ring.py` 解密按主钥→历史钥依次试，加密只用主钥。
- 发布凭据钥 `PUBLISH_CREDENTIALS_KEY` 另有 `publish_credentials_key_backups` 托管行 + 解密环（见 `credentials_crypto.py`）。

## 3. 恢复步骤

> 不确定就交回 agent：说「用某天那份恢复」即可。以下命令自己也能跑（PowerShell，逐段复制）。

### 3.0 解密（所有密文通用）

> 换了电脑、本机钥匙没了：先把网盘 `密钥\backup_encryption_key.txt` 拷到 `C:\DevEnv\secrets\backup_encryption_key.txt`，或把下面函数第一行路径改成网盘那份。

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
# ② 包内结构（按 MANIFEST.txt 原绝对路径拷回即可）：
#    repo\...                    → 按原相对路径拷回仓库根
#    secrets\*                   → 拷回 C:\DevEnv\secrets\
#    machine\cloudflared\*       → 拷回 C:\ProgramData\cloudflared\（公网隧道配置与凭据，丢了公网入口回不来）
#    machine\home\<用户名>\*     → 拷回 C:\Users\<用户名>\（git 推送凭据、浏览器会话现场 .ihui\browser-sessions.json）
#    machine\postgres\*          → 拷回 C:\DevEnv\data\pgdata\（数据库集群配置）
#    machine\monitor\<组件>\*    → 拷回 C:\DevEnv\monitor\<组件>\（监控配置）
#    repo\apps\api\.audit-keys、apps\api\cert、apps\ai-service\data、deploy\win\public-edge\lego → 按原路径拷回仓库
#    runtime\redis\dump.rdb      → 停 Redis 后拷回 C:\DevEnv\runtimes\redis-data\dump.rdb（不拷也可，Redis 只是缓存/队列）
#    Caddy 配置在仓库里（deploy\win\Caddyfile-quic），随代码恢复，不在小包内
Get-Content 'C:\DevEnv\backups\restore\config\MANIFEST.txt'
```

### 3.3 精确到某一刻（PITR）恢复

> 适合「误删了数据，想回到误删前 1 分钟」。先执行 3.0 的 `Unprotect-IhuiFile` 定义。
> 下面用临时端口 **8819** 和临时目录，不动正在运行的 8810 生产库；确认数据对后再由 agent 切回生产。

```powershell
$bin = 'C:\DevEnv\runtimes\pgsql\bin'
$rest = 'C:\DevEnv\backups\restore\pitr'
New-Item -ItemType Directory -Force $rest | Out-Null

# ① 选一份基础备份并解密三件套（时间按实际的改；网盘 prod-base 下）
$base = 'C:\Users\admin\Documents\BaiduSyncdisk\IHUI-PG-BACKUP\prod-base\ihui_base_20261221_200838'
Unprotect-IhuiFile "$base\base.tar.gz.enc" "$rest\base.tar.gz"
Unprotect-IhuiFile "$base\pg_wal.tar.gz.enc" "$rest\pg_wal.tar.gz"
Unprotect-IhuiFile "$base\backup_manifest.enc" "$rest\backup_manifest"

# ② 解出基础备份（约 20 秒）并校验完整性（应显示 backup successfully verified）
New-Item -ItemType Directory -Force "$rest\data" | Out-Null
tar.exe -xzf "$rest\base.tar.gz" -C "$rest\data"
New-Item -ItemType Directory -Force "$rest\data\pg_wal" | Out-Null
tar.exe -xzf "$rest\pg_wal.tar.gz" -C "$rest\data\pg_wal"
Copy-Item "$rest\backup_manifest" "$rest\data\backup_manifest" -Force
& "$bin\pg_verifybackup.exe" "$rest\data"

# ③ 准备 WAL 目录：本机 7 天内直接拷；网盘 prod-wal 中更早的逐个解密补齐
New-Item -ItemType Directory -Force "$rest\wal" | Out-Null
Get-ChildItem 'C:\DevEnv\pg_archives' -File |
  Where-Object { $_.Name -match '^[0-9A-F]{24}$' } |
  ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination "$rest\wal\$($_.Name)" -Force }
Get-ChildItem 'C:\Users\admin\Documents\BaiduSyncdisk\IHUI-PG-BACKUP\prod-wal' -Filter '*.enc' |
  ForEach-Object {
    $walDst = Join-Path "$rest\wal" ($_.Name -replace '\.enc$', '')
    if (-not (Test-Path -LiteralPath $walDst)) { Unprotect-IhuiFile $_.FullName $walDst }
  }

# ④ 写恢复配置（恢复目标时间按需要改；想回到 WAL 最新就删掉 recovery_target_time 那行）
Add-Content -LiteralPath "$rest\data\postgresql.auto.conf" -Value @'
port = 8819
listen_addresses = 'localhost'
restore_command = 'copy /y "C:\\DevEnv\\backups\\restore\\pitr\\wal\\%f" "%p"'
recovery_target_time = '2026-12-21 20:12:00+08'
recovery_target_action = 'promote'
'@
New-Item -ItemType File -Force "$rest\data\recovery.signal" | Out-Null

# ⑤ 启动临时实例（8819），等恢复真正结束（pg_is_in_recovery 从 true 变 false）再查数据
& "$bin\pg_ctl.exe" -D "$rest\data" -l "$rest\pg.log" -w -t 120 start
$env:PGPASSWORD = (Get-Content 'C:\DevEnv\secrets\pg_password.txt' -Raw).Trim()
$inRec = 't'
for ($i = 0; $i -lt 60; $i++) {
  $inRec = (& "$bin\psql.exe" -w -h localhost -p 8819 -U ihui -d ihui -At -c "select pg_is_in_recovery();" 2>$null | Out-String).Trim()
  if ($inRec -eq 'f') { break }
  Start-Sleep -Seconds 2
}
"in_recovery=$inRec"
& "$bin\psql.exe" -w -h localhost -p 8819 -U ihui -d ihui -At -c "select count(*) from information_schema.tables where table_schema='public';"
# 用完停掉临时实例：& "$bin\pg_ctl.exe" -D "$rest\data" -m fast -w stop
```

- 日志里出现 `last completed transaction was at log time ...` / `archive recovery complete` / `database system is ready to accept connections` 即回放成功；`in_recovery=false` 后可查数据（若一直 `true`，看 `pg.log` 是不是缺某个 WAL 段）。
- 两个常见报错：① 目标时间早于这份基础备份完成时刻 → `requested recovery stop point is before consistent recovery point`，把目标时间改到基础备份完成之后（例如 `ihui_base_20261221_200838` 这份要 ≥ 20:10:45）；② 目标时间晚于最后一段可用 WAL → 恢复日志会一直等缺失的 WAL 段（或报 `recovery ended before configured recovery target was reached`），把目标时间改到已归档段范围内，或等最新 WAL 段切出并同步后再试。
- WAL 只把**写完切出的整段**（24 位十六进制）加密同步；正在写的活动段是 `.partial`，要等约 5 分钟/写满 16MB 切段后才可回放（这是 PostgreSQL 整段归档的固有粒度）。目标时间请避开最近这几分钟内还在 `.partial` 里的时刻。

### 3.4 整机/硬盘坏了：换机恢复总顺序

> 遇到整台电脑坏了/系统盘损坏，不要按日子一份份翻，按下面顺序做；每一步的详细命令都在 3.0–3.3。

1. **先保住网盘里的两样东西**：从百度网盘下载整个 `IHUI-PG-BACKUP` 文件夹（数据库/配置/PITR 密文）和 `密钥` 文件夹（`backup_encryption_key.txt` 加密钥匙，以及 `db-backup\ihui-backup.txt` 备份专用角色口令）。这两个都在同一个百度网盘里，换电脑前先确认能下载。
2. **准备新机器**：安装同版本数据库 **PostgreSQL 18.1** 和 **Node 22**，从 Git 远端把代码仓库拉回 `C:\DevEnv\ihui-prod`。把网盘 `密钥` 文件夹放回 `C:\Users\admin\Documents\BaiduSyncdisk\密钥`，并确认加密钥匙放到 `C:\DevEnv\secrets\backup_encryption_key.txt`（或按 3.0 说明改函数里的路径）。
3. **先恢复配置小包**（3.2）：里面有各模块 `.env`、`secrets`、上传文件、cloudflared 公网隧道配置与凭据、git 凭据、数据库/监控配置、Redis 快照；按包内 `MANIFEST.txt` 的原路径拷回。注意 `machine\postgres\*` 是原库配置，**不要直接覆盖 3.3 的临时恢复实例**（3.3 会追加 8819 端口配置）。
4. **恢复数据库**（二选一）：
   - 只要回到最近一次日常备份：按 3.1 解密最新 `prod-daily\ihui_*.dump.enc`，还原到空库（最快，推荐先这样把业务跑起来）。
   - 要回到误删前的某一刻：按 3.3 用最新 `prod-base` 基础备份 + `prod-wal` 日志回放到指定时间。
   - 新集群先建回登录角色 `ihui`（超级用户，口令见 `C:\DevEnv\secrets\pg_password.txt`）和备份角色 `beifen`（`BYPASSRLS`，口令见网盘 `密钥\db-backup\ihui-backup.txt`）；`pg_dump` 只包含库内对象，不含这两个登录角色，不建的话应用或定时备份会连不上。
5. **起服务并核对**：按实际部署方式启动 API/Web 等，核对主库表数量（`ihui` 约 967 张 public 表）和核心页面；确认签到凭证能解开（启用中的 `checkin_accounts` 账号应全部可解，2026-12-28 演练 36/36，个别解不开的只会是已停用的历史旧行）；然后手动跑一次备份脚本（`pwsh -NoProfile -ExecutionPolicy Bypass -File deploy\win\ihui-pg-backup.ps1`）确认新机器的自动备份、云同步与 WAL 守护都恢复。
6. 不想自己动手：直接跟 AI 说「用某天那份恢复」或「回到几点几分」，由 AI 按本指南解密、还原、回放并核对。

## 4. 健康检查（巡检 P7 自动看）

`scripts/check-ops-patrol.mjs` 的 P7 每轮比对：保留期内每份本机 `.dump` 在网盘副本里都有对应 `.dump.enc`（覆盖对账）、副本够新鲜（≤26h）、最新一对「源明文 sha256 == 密文解密后 sha256」（同哈希，需钥匙文件在位）。三行全绿才说明网盘副本真实可用。

另有 **P7c 四行**（2026-12-28 起）：保留期内的配置小包 `backups\config\ihui_config_*.zip.enc` 在网盘 `prod-config` 里逐名都在（覆盖）、副本最新一份够新鲜（≤26h）、最新一对源/副本 sha256 同值（同哈希）、网盘 `密钥\backup_encryption_key.txt` 在位**且与本机 `C:\DevEnv\secrets\backup_encryption_key.txt` 逐字一致**（不一致判 finding——换过钥匙忘更新网盘那份时换机拿旧钥解不开新备份）。

再有 **P7d 两行**（2026-12-28 起，PITR「回到几点几分」的原料）：网盘 `prod-base` 最新一份基础备份距今 ≤ 8 天（每 6 天一份 + 2 天余量）、`prod-wal` 最新一段 WAL 距今 ≤ 2 小时。这两处云同步断了不会有人喊，换机时才发现只能回到 03:00 的日常备份。

另有 **P7e 两行**（2026-12-28 起）：库表 `checkin_fernet_key_backups`（签到钥）与 `publish_credentials_key_backups`（发布钥）的托管行必须在位、且指纹与本地现用钥一致——托管行被清或换钥时平时无感（env/文件在，业务照跑），等到换机才断，所以拿本地现用钥的 sha256 前 32 位去对库里的 fingerprint。P7 + P7c 全绿才说明「换机时含 `.env`/密钥的配置包和钥匙都拿得到」。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
