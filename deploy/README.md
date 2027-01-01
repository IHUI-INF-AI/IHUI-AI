<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# IHUI-AI 图片 CDN 部署指南

> 替换已失效的原项目图库 `file.aizhs.top` / `mp-aab956eb-*.cdn.bspapp.com`，
> 在自己电脑（端口映射方案）重建图片服务，域名 `img.aizhs.top`。

## 架构

```
微信小程序 ──HTTPS──▶ img.aizhs.top (DNS A 记录)
                          │
                   家庭宽带公网 IP
                          │ 路由器端口映射 443→本机443, 80→本机80
                          ▼
              另一台电脑: cdn-server.js (Node)
              静态根目录 server-root/（不入库，由部署环 Publish-CdnStaticPayload 从仓内真源补齐）
              ├── remote-images/...   (本地真图全集 + 登记表/活代码引用路径，scripts/generate-remote-images.mjs 自动落盘)
              ├── remote-locales/...  (en/ja/ko/zh-TW 语言包，部署环从 apps/miniapp-taro/src/assets/remote-locales 同步)
              ├── sys-mini/...        (小图标，生成器/本地真图补齐)
              ├── tabbar/...
              └── downloads/...       (下载面，Publish-DownloadsSurface 维护)
```

**行为：**

- 文件存在且非空 → 返回真文件（图片 7 天浏览器缓存）
- 文件不存在（或 0 字节）→ 404 / 410 JSON + `no-store`，让前端 onError 与监控都能看见；仅显式调试请求 `?placeholder=1` 才回灰色占位 PNG + `X-Placeholder: missing-image`（2027-01-01 现读口径）

## 前置条件（一次性）

### 1. DNS 解析

到域名服务商（aizhs.top 所在平台）添加：

| 类型 | 主机记录 | 记录值              |
| ---- | -------- | ------------------- |
| A    | img      | 你的家庭宽带公网 IP |

- 不知道公网 IP：在承载电脑上访问 `https://ip.me` 查看
- **家用宽带多为动态 IP**：建议同时配 DDNS（路由器自带或 `ddns-go`），避免每次重启都要改解析

### 2. 路由器端口映射

| 外部端口 | 内部 IP        | 内部端口 | 协议 |
| -------- | -------------- | -------- | ---- |
| 443      | 承载电脑内网IP | 443      | TCP  |
| 80       | 承载电脑内网IP | 80       | TCP  |

### 3. HTTPS 证书 —— ⚠️ 关键，不能用自签

**微信小程序强制要求**：网络请求与图片域名的 HTTPS 证书必须由受信任 CA 签发，
自签证书会直接加载失败（控制台报 SSL 错误）。

推荐 **Let's Encrypt 免费证书**（90 天有效，自动续期）。两种签发方式任选：

#### 方式一：HTTP-01（最简单，适合能开放 80 端口的场景）

在承载电脑安装 [win-acme](https://www.win-acme.com/)：

```powershell
# 下载解压后运行
wacs.exe --target manual --host img.aizhs.top --webroot ./acme-challenge --emailcert
```

前置：DNS 已生效、路由器 80 端口已映射，然后按向导走完即可。
证书输出默认在 `C:\ProgramData\win-acme\acme-v02\...\img.aizhs.top\` 下，
复制 `cert.pem`（fullchain）和 `key.pem` 到本目录：

```powershell
Copy-Item "C:\ProgramData\win-acme\acme-v02\cabundle\..." .\cert.pem
```

> win-acme 自带续期任务，无需手动管。

#### 方式二：Cloudflare DNS-01（80 端口不通时用）

若 DNS 托管在 Cloudflare：

```powershell
wacs.exe --plugin DNS.CF --host img.aizhs.top --cfapitoken <你的API令牌>
```

### 4. 部署文件传输

把以下内容复制到承载电脑同一目录（如 `D:\ihui-cdn\`）：

```
cdn-server.js
deploy-cdn.ps1
server-root/          ← 生产由部署环自动同步(remote-images/remote-locales/downloads);手工拷贝会漏载荷
```

## 推荐路径：复用 aizhs.top 所在穿透机 + Cloudflare 回源（零证书）

侦察结论（2026-08）：`aizhs.top` 已由另一台电脑经内网穿透对外提供服务，
且 DNS 托管在 Cloudflare（`eve/micah.ns.cloudflare.com`，主域开启橙云代理）。
此架构下 **Cloudflare 负责 HTTPS，源站只需 HTTP**，无需任何证书签发：

```
微信小程序 ──HTTPS──▶ Cloudflare(橙云) ──HTTP──▶ 穿透机:80 (cdn-server.js)
```

在承载电脑上解压 `cdn-package.zip` 后一条命令完成（防火墙规则 + 启动 + 自检）：

```powershell
.\cdn-bootstrap.ps1              # 默认 HTTP :80，自动探测 server-root
.\cdn-bootstrap.ps1 -Install     # 仅在无 nssm 服务时注册旧开机任务；服务 IHUI-IMAGE-CDN 在位会跳过
```

> **本机（`D:\IHUI-AI`）的载体不是那个计划任务**（2026-09-29 改）。开机任务只拉起一次、
> 脚本单发无循环，进程死了要等下次开机才恢复；而 `apps/web/next.config.ts` 把
> `/remote-images/*` 反代到 `http://localhost:80`，源站挂了公网页面图片直接断。
> 现由 nssm 服务 **`IHUI-IMAGE-CDN`** 常驻承载，注册/更新一律走
> `pwsh -File deploy\win\install-image-cdn-service.ps1`（幂等；`-ProveRestart` 用它
> 自己验"杀掉能被拉回"）。该脚本会**禁用** `IHUI-ImageCDN` 计划任务以保证 :80 单一所有者
> ——两者并存时抢输的一方会 flapping。回退：`schtasks /change /tn IHUI-ImageCDN /enable`。
> 活性由 `deploy/win/ihui-monitor.ps1` 的 `cdn(80)` 端口判据每 5 分钟独立探一次
> （不经 prometheus，与 §5e 的"监控整体沉默"同一条兜底思路）。
>
> **下载命名空间（2026-11-24）**：`/downloads/*` 同样由 `cdn-server` 从
> `server-root/downloads` 直出，Web 只做反代 —— 安装包、扩展包、桌面包都不进
> `apps/web/public`，不占站点构建包。子目录固定为 `downloads/mobile/`（APK/IPA）、
> `downloads/extension/`（浏览器插件）、`downloads/desktop/`（Windows/macOS/Linux 安装包）；
> 桌面端只有逐字节核对过 GitHub 官方 digest 的资产才改走本地链，未镜像的新版本仍回落 GitHub Release。
> 旧 `/remote-images/download/*` 由 cdn-server 内部别名到新目录，用户旧链接继续可用，
> 但新代码/新文档不得再把它写出链。图片仍走 `/remote-images/*`，两段路由互不混用。

随后只需两处控制台操作：

| 位置                             | 操作                                                                      |
| -------------------------------- | ------------------------------------------------------------------------- |
| Cloudflare DNS（aizhs.top zone） | 添加 `img` A/CNAME 记录 → 同穿透机，**橙云开**；SSL/TLS 模式保持 Flexible |
| 微信公众平台                     | downloadFile 合法域名加 `https://img.aizhs.top`                           |

验证：浏览器打开 `https://aizhs.top/remote-images/model.png`（活路径真图，404 JSON 表示源站载荷缺失；
调试缺图占位仅在带 `?placeholder=1` 时返回，带 `X-Placeholder: missing-image` 响应头）。

> 若不使用 Cloudflare 回源而要求源站自证 HTTPS，则回到下方 win-acme 方案。

## 本地打包（在开发机生成 cdn-package.zip）

```powershell
Compress-Archive -Path deploy\cdn-server.js,deploy\deploy-cdn.ps1,`
  deploy\cdn-bootstrap.ps1,deploy\generate-placeholders.js,deploy\server-root `
  -DestinationPath deploy\cdn-package.zip -Force
```

## 启动

```powershell
cd D:\ihui-cdn

# 首次（含证书检查 + 打印配置摘要）
.\deploy-cdn.ps1 -FirstTime -HttpsPort 443 -HttpPort 80 -HostName img.aizhs.top

# 日常启动
.\deploy-cdn.ps1

# 验证
curl.exe -I https://img.aizhs.top/remote-images/back.svg
curl.exe -I https://img.aizhs.top/tabbar/home/xia/commission.png   # 占位图响应头 X-Placeholder
```

## 微信后台白名单（必做！）

登录 [微信公众平台](https://mp.weixin.qq.com) → 开发 → 开发管理 → 开发设置 → **服务器域名**：

- `downloadFile 合法域名` 增加：`https://img.aizhs.top`
- （如该域名还承载 API 请求则同时加到 `request 合法域名`）

每月有修改次数限制，谨慎操作。

## 替换真图流程

以后拿到任何一张真图：

```powershell
# 1. 覆盖到对应路径（对照 MANIFEST.txt）
Copy-Item .\king.png .\server-root\tabbar\home\zhongxia\king.png -Force

# 2. 无需重启服务器（实时读盘），最多等 CDN 缓存过期
#    或者给文件改名加版本号刷新缓存，例如 king.v2.png（需同步改代码引用）
```

批量替换后清理清单：删掉 `MANIFEST.txt` 中对应行，全部替换完成时删除本文件所在 placeholder 目录结构。

## 代码侧环境变量

`apps/miniapp-taro/src/constants/icon-urls.ts` 支持运行时覆盖 CDN 前缀：

```bash
# 编译期注入（Taro CI）
IMAGE_CDN_BASE=https://img.aizhs.top npm run build:weapp

# 未来迁移到云存储只改这一处，不动业务代码
IMAGE_CDN_BASE=https://xxx.cos.ap-shanghai.myqcloud.com npm run build:weapp
```

## 安全说明

- 服务器内置防路径穿越（`..` 拦截 + root 白名单校验）
- 全网开放下载无鉴权（图片类公开资源，符合原项目行为）
- 建议 Windows 防火墙仅放行 80/443 入站规则

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
