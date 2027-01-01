import { http } from '@kit.NetworkKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { BusinessError } from '@kit.BasicServicesKit';

const DOMAIN = 0x0000;
const TAG = 'IHUIHarmonyPush';
const API_BASE = 'https://api.aizhs.top/api';

/**
 * ArkWeb 与鸿蒙原生推送之间的桥。
 *
 * WebView 里的 Web 版登录态在 localStorage['ihui-auth']，原生侧不复制账号体系；
 * 页面加载完成后由 Index.ets 注入一段 JS，把 Web 的 access token 交给这里，
 * 这里再用 Push Kit 拿到的 Harmony token 去服务端登记。服务端只认
 * pushProvider=huawei-harmony，不会把 Harmony token 误投给 Android v1 接口。
 */
export class PushBridge {
  register(webAccessToken: string): void {
    const pushToken = AppStorage.get<string>('ihui_push_token') ?? '';
    if (!pushToken || !webAccessToken) {
      hilog.warn(DOMAIN, TAG, 'push token or web token missing');
      return;
    }
    const body = JSON.stringify({
      deviceToken: pushToken,
      deviceType: 'harmony',
      pushProvider: 'huawei-harmony',
      manufacturer: 'Huawei',
      deviceModel: 'HarmonyOS NEXT',
      osVersion: 'HarmonyOS NEXT',
      appVersion: '1.28.6',
    });
    const request = http.createHttp();
    request.request(
      `${API_BASE}/push/devices/register`,
      {
        method: http.RequestMethod.POST,
        header: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${webAccessToken}`,
        },
        extraData: body,
        connectTimeout: 15_000,
        readTimeout: 15_000,
      },
      (err: BusinessError, data: http.HttpResponse) => {
        if (err) {
          hilog.warn(DOMAIN, TAG, 'register failed: %{public}s', err.message);
        } else if (data.responseCode >= 200 && data.responseCode < 300) {
          AppStorage.setOrCreate('ihui_push_registered', true);
          hilog.info(DOMAIN, TAG, 'register ok code=%{public}d', data.responseCode);
        } else {
          hilog.warn(DOMAIN, TAG, 'register rejected code=%{public}d body=%{public}s',
            data.responseCode, String(data.result).slice(0, 200));
        }
        request.destroy();
      },
    );
  }
}
