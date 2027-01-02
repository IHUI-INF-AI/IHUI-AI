# 2027-01-02 O51 华为 Android HMS 推送真机到达验收

## 结论

O51 中「华为 Android 厂商通道缺服务端凭据、缺安卓真机到达证据」两项**已补齐并真实验收通过**：

- 生产 `GET /api/push/provider` 返回 `vendor.huawei=true`、`vendor.huaweiHarmony=true`（说明生产已配置华为 Android/Harmony 服务端凭据，本文不记录任何密钥值）。
- 真机 WIKO `JLG-AN00`（Android 14 / EmotionUI 14.2.1，系统内置 `com.huawei.android.pushagent`、`com.huawei.hwid`）上已安装生产包 `zh.ai.sq` 1.52.4 并授予通知权限；`device_tokens` 中该机以 `platform=android`、`push_provider=huawei`、`app_version=1.52.4` 激活注册（最近更新时间 2027-01-02T11:55:13.205Z）。
- 通过生产管理端 `POST /api/admin/push/send`（本地生产实例 `127.0.0.1:8842`）向该设备活跃华为 token 发送测试消息，指定 `category=WORK`；响应 `HTTP 200 / code 0 / total 1 / success 1 / failed 0`，单条投递 `success=true`、`error=null`。
- 真机通知栏真实收到通知：
  - `dumpsys notification --noredact`：`pkg=zh.ai.sq`、`channel=com.huawei.android.pushagent87341`、`android.title=智汇AI 华为推送验收`、`android.text=O51 真机到达测试：看到这条通知说明华为厂商通道已打通`、`hw_origin_sender_package_name=zh.ai.sq`。
  - 截图证据：`docs/audits/assets/2027-01-02-o51-huawei-push/o51-huawei-push-arrival.png`（通知栏真实显示该标题与正文）。

## 验证边界

- 本轮只验证 **华为 Android HMS 通道**（含生产凭据可用 + 管理端发送成功 + 真机系统通知到达）；HarmonyOS NEXT `huawei-harmony` 通道已有此前真机到达证据。
- `GET /api/push/provider` 仍显示 `getui=false`、`xiaomi=false`、`oppo=false`、`vivo=false`、`unipush=false`，且未配置个推/其他 OEM 服务端凭据，因此**其他国产厂商通道**仍需外部凭据后再接；不把华为通道通过写成全部国产厂商通道已完成。
- 本轮取证前后未记录、未输出任何服务端密钥、JWT 或完整设备推送 token。
