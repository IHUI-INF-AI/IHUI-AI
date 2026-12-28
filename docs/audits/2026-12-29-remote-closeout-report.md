<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 2026-12-29 远程控制与远程电源收尾验收记录

## 结论摘要

- 已修复并提交被控端 `host_caps` 永不上报缺陷：`apps/desktop/remote-host/host.py`（提交 `c8497b764b`）。修复后生产 `/api/remote/devices` 对 `lichunchuan-desktop` 返回 `powerMode=simulate`、`actions=lock,sleep,shutdown,reboot`。
- 已在真机 Android（WIKO JLG-AN00，Android 14，720×1612）上复验：远程控制列表、设备实时预览（约 59 FPS）、电源按钮、关机二次确认弹窗（延时 15 秒、确认短语校验）、模拟关机倒计时与取消操作。
- 生产 API 实测模拟关机全链路：创建 intent → 30 秒倒计时 → `/api/remote/devices` 返回 `powerState=power_countdown` → 取消后恢复 `online`、`lastPowerAction=shutdown`、`lastPowerErrorCode=null`；管理员远程电源审计页已有新记录（截图 `p14-admin-remote-power-audit-prod.png`）。
- 真机预览依赖已在本机基础 Python 环境补齐（`av`、`dxcam`、`mss`、`aiortc`、`soundcard`、`opencv-python-headless`）；补依赖后 `LICHUNCHUAN 桌面` 预览编码正常（`h264_nvenc 640x268@60`、59 FPS）。
- 本机 C 盘 BitLocker 实测状态：`Conversion Status: Fully Decrypted`、`Protection Status: Protection Off`、`Key Protectors: None Found`，因此当前不存在 BitLocker 预启动解锁阻塞。

## 真机与生产证据

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| 被控端电源能力上报 | `powerMode=simulate`、`actions=lock,sleep,shutdown,reboot` | `apps/desktop/remote-host/host.py` 修复 + 生产接口返回值 |
| 真机远程设备列表与电源按钮 | 显示 `LICHUNCHUAN 桌面`、`锁定/睡眠/关机/重启` | `rn-android-remote-power-list.png`、`rn-android-remote-power-actions.png` |
| 真机实时预览 | `LICHUNCHUAN 桌面` 59 FPS，`ADMIN-PC 桌面` 52 FPS | `rn-android-remote-preview-59fps.png` |
| 关机二次确认弹窗 | 标题与确认短语输入框显示正常 | `rn-android-remote-power-shutdown-dialog.png` |
| 模拟关机倒计时与取消 | 真机显示「将在 24 秒后执行关机」与「取消操作」；API 取消后恢复在线 | `rn-android-remote-power-shutdown-countdown.png`、生产接口与审计记录 |
| 管理员审计页 | 生产页面可见审计记录 | `p14-admin-remote-power-audit-prod.png` |
| 真机扫码入口 | 相机权限弹窗与扫码取景页可打开 | `rn-android-remote-scan-permission.png`、`rn-android-remote-scan-camera.png` |
| 真机 Web 协助码页 | `/remote` 在真机 WebView 正常显示连接入口与同账号在线设备 | `rn-android-web-remote-pairing.png` |

## 测试与检查

- `python -m py_compile apps/desktop/remote-host/host.py`：通过。
- `python -m unittest apps/desktop/remote-host/test_power.py`：19 项通过。
- 生产接口 `/api/remote/devices`、`power-intents`、`power`、`power/cancel`、管理员审计接口：本轮实测通过。
- 既有复核记录：共享层 17 项、Web 接线 16 项、API 远程/电源 26 项、RN 相关单测与真机走查见前序记录。

## 未完成的外部依赖项（未伪造通过）

1. **O51 国内安卓厂商推送凭据与真机到达**：本机、生产环境与 APK 内均没有华为/个推等服务端凭据（仅有 FCM 配置），无法完成真实厂商通道到达验收；需补充服务端凭据或确认只需 FCM。
2. **RP-67 真实 live 电源动作**：涉及真实锁屏/睡眠/关机/重启与倒计时取消，必须在李总在场并确认恢复方案后逐项执行；本轮只做了 `simulate`，没有触发真实关机/重启。
3. **RP-67 真实 WOL**：需要第二台同局域网常开中继设备，并在 BIOS/网卡开启网络唤醒；本机被控端日志显示 `休眠=未启用；唤醒网卡=未探测到 广播=未探测到`。
4. **RP-67 多引擎安全软件零误报扫描**：本机未安装火绒/360/腾讯电脑管家，按既定边界未安装第三方安全软件，故未做多引擎扫描。
5. **RP-21 真实扫码配对**：真机相机权限和扫码取景页已打通，但把手机摄像头物理对准电脑端协助码二维码需要人工操作，脚本无法代替。
6. **RP-23 真实弱网读数**：1Mbps/5Mbps、150/300ms RTT、0/5% 丢包需要系统级网络限速/丢包工具；本轮未在真实网络层注入条件，故不填写未经实测的弱网指标。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
