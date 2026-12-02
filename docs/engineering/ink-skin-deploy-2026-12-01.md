<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 「水墨山河」皮肤上线手册(2026-12-01)

> 适用对象:负责把 `main` 出成生产包的同学。
> 皮肤本体只在 `main` 里(提交 `ee1d67eadd` / `55528fa772`),**`D:\DevEnv\ihui-prod` 这棵生产签出没有皮肤源码**,直接在那棵树上构建不会出现皮肤 —— 必须先让生产签出同步到含皮肤的提交,或在 `D:\IHUI-AI`(main)构建后按本文切换。

## 1. 前提核对(30 秒)

```powershell
cd D:\IHUI-AI
git log --oneline -1                          # 应 ≥ d902338b36(含皮肤提交)
git status --short -- apps/web/src/components/skin apps/web/public/skins   # 应为空
Test-Path apps\web\src\components\skin\ink-scenery.tsx                     # True
Test-Path apps\web\public\skins\ink-scroll.jpg                             # True
```

三项都过 ⇒ 源码侧就绪;任一项不过 ⇒ 先同步仓库,别往下走。

## 2. 构建(约 10–25 分钟)

```powershell
cd D:\IHUI-AI\apps\web
$env:NODE_OPTIONS="--max-old-space-size=8192"
$env:NEXT_TELEMETRY_DISABLED="1"
node node_modules/next/dist/bin/next build --webpack
```

要点:

- **必须带 `--webpack`**。Next 16 默认 Turbopack,而 `apps/web/node_modules/next` 是指向 `C:\Users\Administrator\IHUI-deploy-build\...` 的 junction,Turbopack 的解析根越界,会报 `Could not find the Next.js package`;仓库里 `IHUI_TURBOPACK_ROOT` 只对盘根 `D:\` 生效,仍覆盖不到 C 盘的 realpath。
- **必须 `--max-old-space-size=8192`**。默认 4GB 会在编译段 OOM;超过 8192 会把整机 commit 顶到 32GB 以上(本机 32GB,曾因此把客户端顶掉线)。
- 机器上还有别的构建在跑时**不要并行**:两边各吃 6–9GB,会互相拖死,现象是日志停在 `Creating an optimized production build ...` 十几分钟无产物。
- 构建只写 `apps/web/.next`,不碰 `D:\DevEnv\ihui-prod`,生产零影响。

## 3. 预发核对(不改生产)

```powershell
cd D:\IHUI-AI\apps\web
node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 8853
```

另开一个窗口:

```powershell
(Invoke-WebRequest http://127.0.0.1:8853/ -UseBasicParsing).StatusCode            # 200
(Invoke-WebRequest http://127.0.0.1:8853/skins/ink-scroll.jpg -UseBasicParsing).StatusCode   # 200
```

浏览器打开 `http://127.0.0.1:8853/` → 设置 → 外观 → 第 5 项「水墨山河」,再切亮/暗各看一眼:宣纸底、顶部远山、底部檐口一条、左下版图水印。

## 4. 切换生产 8852(可回滚)

```powershell
# 记录旧进程,便于回滚
$old = (netstat -ano | Select-String ":8852 .*LISTENING") -replace '\s+',' '
$oldPid = ($old -split ' ')[-1]
"old=$oldPid"

# 停旧起新
taskkill /PID $oldPid /F
cd D:\IHUI-AI\apps\web
Start-Process -FilePath "D:\DevEnv\runtimes\node22-lts\node.exe" `
  -ArgumentList "node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","8852" `
  -WorkingDirectory "D:\IHUI-AI\apps\web" -WindowStyle Hidden
Start-Sleep 15
(Invoke-WebRequest http://127.0.0.1:8852/ -UseBasicParsing -TimeoutSec 30).StatusCode   # 200
```

回滚(30 秒,旧构建始终没被删):

```powershell
taskkill /PID <新进程PID> /F
cd D:\DevEnv\ihui-prod\apps\web
Start-Process -FilePath "D:\DevEnv\runtimes\node22-lts\node.exe" `
  -ArgumentList "node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","8852" `
  -WorkingDirectory "D:\DevEnv\ihui-prod\apps\web" -WindowStyle Hidden
```

## 5. 失败判据(出现即停手回滚)

| 现象 | 判断 |
| --- | --- |
| 构建 10 分钟以上停在 `Creating an optimized production build` 且 `.next` 无新文件 | 并行构建/内存争抢,停掉其它构建重来 |
| `next build` 退出码 134 + `Reached heap limit` | 堆不够,确认 `--max-old-space-size=8192` |
| `Could not find the Next.js package` | 漏了 `--webpack` |
| 8853 起来但 `/skins/ink-scroll.jpg` 404 | `public\skins\*.jpg` 没进包,检查 git 是否真的提交了这两个文件 |
| 皮肤选中后页面无变化 | 浏览器缓存:硬刷新;再看 `html` 是否有 `data-skin="ink"` |

## 6. 皮肤自检清单

- [ ] `pnpm --filter @ihui/web exec tsc --noEmit` 0 报错
- [ ] `cd apps\web; pnpm exec vitest run src/lib/theme-skins.test.ts` 10/10
- [ ] `node --test scripts/tests/ink-skin-parity.test.mjs` 6/6
- [ ] 切回其它皮肤后 `data-skin` 消失、装饰层不再占图层
- [ ] 暗档不是"黑底白雾"而是月下淡墨(长卷 screen 7%、瓦墙 screen 30%)
- [ ] 打印预览无底纹(`@media print` 已隐藏)

## 7. 已知边界

- 版图是装饰意象(简化国界、含台/琼/南海虚线框、无审图号、不透明度 ≤9%),**不是标准地图**;印刷/对外正式物料须另配带审图号底图。
- 两张位图随包(合计 194KB),离线可用;若要再瘦身可转 WebP(约 -45%)。
- RN / 小程序以色彩皮肤为主,图像层为辅(RN 各页面不透明底色会盖住底图,这是取舍不是遗漏)。
- `apps/mobile-rn/assets/skins/ink-scroll.jpg` 与 web 端是同一张图,改图要两边同时换。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
