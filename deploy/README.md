<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# IHUI-AI 图片 CDN 部署与运维指南

> 当前形态（2027-01-01 收口）：图片与语言包不再使用独立图片域名，
> 也不再走“家庭宽带端口映射 + win-acme 证书”的旧方案。现统一由本机 nssm 服务
> **`IHUI-IMAGE-CDN`** 常驻承载，经主站 `https://aizhs.top/remote-images/*`、
> `/remote-locales/*`、`/downloads/*` 反代对外提供。

## 架构

```
浏览器 / 小程序 / 客户端
        │ HTTPS
        ▼
https://aizhs.top  (Cloudflare → Next.js 主站)
        │ next.config.ts 反代
        ▼
IHUI-IMAGE-CDN（nssm 服务，HIGH_PRIORITY_CLASS，仅监听 127.0.0.1:80）
  └─ deploy/cdn-server.js --root deploy/server-root --http-port 80 --host 127.0.0.1
       ├── remote-images/   本地真图全集（61 张，源缺失即 404/410，不造假占位）
       ├── remote-locales/  en/ja/ko/zh-TW 语言包（部署环按 SHA256 同步）
       ├── sys-mini/、tabbar/ 等静态资源
       └── downloads/       安装包、扩展包、桌面包（Publish-DownloadsSurface 维护）
```

**行为：**

- 文件存在且非空 → 返回真文件（图片 7 天浏览器缓存）。
- 文件不存在（或 0 字节）→ `404/410` JSON + `no-store`，让前端 `onError` 与监控可见；
  仅显式调试请求 `?placeholder=1` 才返回灰色占位 PNG + `X-Placeholder: missing-image`。
- 非法百分号编码、`%00` 等畸形路径统一返回 `400`，不得抛异常打死服务进程。
- 仅监听 `127.0.0.1:80`；公网流量一律经主站反代进入，不直接暴露 CDN 端口。

## 服务与单一所有者

- 唯一运行载体：nssm 服务 **`IHUI-IMAGE-CDN`**（Running / Automatic）。
- 安装或就地更新（幂等，推荐唯一入口）：

```powershell
pwsh -File deploy\win\install-image-cdn-service.ps1
# 需要验证“杀掉后会被自动拉起”时加 -ProveRestart
pwsh -File deploy\win\install-image-cdn-service.ps1 -ProveRestart
```

- 安装器写入：High 优先级、`AppExit Default Restart`、SCM 失败恢复（5 秒 × 3 次）、
  日志轮转（10MB）、仅环回监听，并**禁用**旧计划任务 `IHUI-ImageCDN`（回退壳
  `deploy/win/run-cdn.bat` 检测到服务存在时拒绝启动第二个进程）。
- 换机/重建：`deploy/win/bootstrap-autonomy.ps1` 发现缺失 `IHUI-IMAGE-CDN` 时，
  必须委托给 `deploy/win/install-image-cdn-service.ps1`，禁止走通用 `nssm install`
  （否则会回退低优先级裸服务，部署构建抢 CPU 时再次饿死 CDN）。
- 服务配置对账目录：`deploy/win/nssm-service-reconcile.ps1`（Auto / priority=128 /
  Restart / 日志轮转 / 127.0.0.1）。
- 旧脚本 `deploy/win/cdn-watchdog.ps1` 已退役，仅保留注释说明；若被误调度，检测到
  `IHUI-IMAGE-CDN` 服务存在会立即退出，不会另起第二份。

## 静态载荷同步（部署环自动完成）

`deploy/win/ihui-deploy.ps1` 的 `Publish-CdnStaticPayload` 每轮发布自动：

1. 从 `apps/miniapp-taro/src/assets/remote-locales` 同步 4 个语言包到
   `deploy/server-root/remote-locales/`（**SHA256 逐文件比对**，不一致才覆盖）。
2. 调用 `node scripts/generate-remote-images.mjs --no-miniapp --only-missing`：
   按登记表 17 条 + 代码引用补充 44 条 = 61 条，从仓库内真源逐字节比较补齐
   `deploy/server-root/remote-images/`；已有真图跳过，无源不造假，失败 0。
3. 任何新图片引用必须先在源资产/`apps/web/public` 或 `remote-images` 源池中有真图；
   缺图由 `deploy/tests/cdn-payload-sync.test.mjs` 的 S8 全局根相对引用守门拦截。

## 健康探测与告警

- API `ops-watch`：探针 `http://127.0.0.1/remote-images/model.png`，要求 HTTP **2xx**、
  响应体 **≥512B**、且 `Content-Type` 以 `image/` 开头；10 分钟单飞窗口（原子票据
  `ops-watch-dedup.json.cdn-window-<bucket>.claim`），三色实例共享去重。
- `deploy/win/ihui-monitor.ps1`：独立探测 `cdn(80)` 端口，以及公网
  `/remote-images/model.png` 与 `/remote-locales/en.b64.txt`；资源探针必须通过内容校验
  （图片 `image/*` 且 ≥512B、语言包 `text/plain` 且 ≥1024B，200 HTML 错误页/空图不算健康）。
- `scripts/data/service-auto-restart.json` 中 CDN 自愈判据：连续失败才重启告警，
  正常应答时 `lastVerdict=answering / strikes=0`。

## 快速验证

```powershell
# 本地源站（应返回 200 / image/png / 4232 字节）
curl.exe -s -o NUL -w '%{http_code} %{size_download} %{content_type}\n' http://127.0.0.1/remote-images/model.png

# 公网走主站反代
curl.exe -s -o NUL -w '%{http_code} %{size_download} %{content_type}\n' https://www.aizhs.top/remote-images/model.png
curl.exe -s -o NUL -w '%{http_code} %{size_download} %{content_type}\n' https://www.aizhs.top/remote-locales/en.b64.txt
curl.exe -s -o NUL -w '%{http_code} %{size_download} %{content_type}\n' https://www.aizhs.top/brands/models/cloudflare.svg

# 服务/端口/配置
Get-Service IHUI-IMAGE-CDN | Select-Object Name, Status, StartType
Get-NetTCPConnection -LocalPort 80 -State Listen | Select-Object LocalAddress, LocalPort, OwningProcess
sc.exe qfailure IHUI-IMAGE-CDN

# 回归锁
node --test deploy/tests/cdn-payload-sync.test.mjs deploy/tests/image-cdn-single-owner.test.mjs deploy/tests/cdn-origin-guard.test.mjs deploy/tests/health-check-bare-cdn-port.test.mjs
```

## 下载命名空间

- `/downloads/*` 由 `cdn-server` 从 `server-root/downloads` 直出，Web 只做反代；
  安装包、扩展包、桌面包不进 `apps/web/public`，不占站点构建包。
- 子目录固定为 `downloads/mobile/`（APK/IPA）、`downloads/extension/`（浏览器插件）、
  `downloads/desktop/`（Windows/macOS/Linux 安装包）。
- 桌面端只有逐字节核对过 GitHub 官方 digest 的资产才改走本地链，未镜像的新版本仍回落 GitHub Release。
- 旧 `/remote-images/download/*` 由 cdn-server 内部别名到新目录；新代码/新文档不得再写旧路径。

## 替换或新增真图

1. 在仓库源资产中放入真图（如 `apps/web/public/...`、`apps/miniapp-taro/src/assets/...` 或
   `scripts/generate-remote-images.mjs` 可解析的源池），不要直接手改运行时目录。
2. 执行幂等补齐并核对：

```powershell
node scripts/generate-remote-images.mjs --no-miniapp --only-missing
node scripts/check-image-placeholders.mjs --json
```

3. 部署环下一轮发布自动同步 `deploy/server-root`；若缺图，`cdn-payload-sync` 测试 S8 会直接红灯。

## 代码侧环境变量

`apps/miniapp-taro/src/constants/icon-urls.ts` 支持运行时覆盖 CDN 前缀（默认走主站相对路径）：

```bash
IMAGE_CDN_BASE=https://www.aizhs.top npm run build:weapp
```

## 安全说明

- 服务仅监听 `127.0.0.1:80`，公网入口只有主站反代。
- `cdn-server` 内置防路径穿越（`..` 拦截 + root 白名单校验）与畸形 URL 400 处理。
- 公开静态资源无鉴权；不得在未获明确指令时改动 DNS 解析或新增独立域名记录。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
