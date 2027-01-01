import { http } from '@kit.NetworkKit';
import { webview } from '@kit.ArkWeb';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { bundleManager } from '@kit.AbilityKit';
import { BusinessError, deviceInfo } from '@kit.BasicServicesKit';

const DOMAIN = 0x0000;
const TAG = 'IHUIHarmonyPush';
const API_BASE = 'https://api.aizhs.top/api';
const WEB_BASE = 'https://www.aizhs.top';

/** 读取当前安装包版本，避免升级后仍上报写死的旧版本号。 */
function currentAppVersion(): string {
  try {
    const bundleInfo = bundleManager.getBundleInfoForSelfSync(
      bundleManager.BundleFlag.GET_BUNDLE_INFO_DEFAULT,
    );
    return (bundleInfo.versionName || 'unknown').slice(0, 50);
  } catch (e) {
    return 'unknown';
  }
}

/**
 * 从 ArkWeb Cookie 罐返回的 Cookie 串中取指定名称的值。
 * Web 登录凭据是 httpOnly Cookie，页面 JS 与 localStorage 都读不到，只能由原生侧读取。
 */
function authTokenFromCookies(cookieHeader: string): string {
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    const index = trimmed.indexOf('=');
    if (index <= 0) continue;
    if (trimmed.slice(0, index) === 'auth_token') {
      return trimmed.slice(index + 1);
    }
  }
  return '';
}

/**
 * ArkWeb 与鸿蒙原生推送之间的桥。
 *
 * Web 版登录态由服务端写入 httpOnly Cookie（auth_token），不落 localStorage；
 * 原生侧从 ArkWeb Cookie 罐读取该会话，再用 Push Kit 拿到的 Harmony token
 * 调服务端登记。服务端只认 pushProvider=huawei-harmony，不会把 Harmony token
 * 误投给 Android v1 接口。
 */
export class PushBridge {
  private inFlightKey: string = '';
  private registeredKey: string = '';
  private rejectedKey: string = '';
  /** 最近一次 sync 看到的 Push token，用于在 tokenUpdate 后清理旧 token 的登记。 */
  private lastPushToken: string = '';
  /** 已主动注销的 auth_token：在 Cookie 轮换/重新登录前阻止定时同步把它重新登记回去。 */
  private suppressedToken: string = '';
  private unregisterBusy: boolean = false;
  private unregisterCompleted: boolean = false;

  /**
   * 同步一次设备登记。由页面加载完成、Push token 就绪以及前台定时器共同驱动：
   * Web 登录成功是 SPA 内状态切换，不一定触发页面重载，靠定时器兜住 Cookie 变化。
   */
  async sync(): Promise<void> {
    const pushToken = AppStorage.get<string>('ihui_push_token') ?? '';
    if (!pushToken) return;
    const previousPushToken = this.lastPushToken;
    this.lastPushToken = pushToken;

    let cookieHeader = '';
    try {
      cookieHeader = await webview.WebCookieManager.fetchCookie(WEB_BASE);
    } catch (e) {
      // 没有任何 Cookie 时 fetchCookie 会抛 17100002；按未登录处理，不刷日志。
      return;
    }
    const authToken = authTokenFromCookies(cookieHeader);
    if (!authToken) return;
    if (this.suppressedToken) {
      if (authToken === this.suppressedToken) return;
      this.suppressedToken = '';
    }
    // 出现新的有效会话 Cookie 后，允许下一次退出重新走注销。
    this.unregisterCompleted = false;
    // Push Kit 换了新 token：用当前仍有效的会话注销旧 token 的服务器登记，避免设备表残留。
    if (previousPushToken && previousPushToken !== pushToken) {
      this.unregisterStaleToken(previousPushToken, authToken);
    }

    const key = `${pushToken}:${authToken}`;
    if (key === this.registeredKey || key === this.rejectedKey || key === this.inFlightKey) return;
    this.inFlightKey = key;

    const manufacturer = (deviceInfo.manufacture || 'Huawei').slice(0, 50);
    const deviceModel = (deviceInfo.marketName || deviceInfo.productModel || 'HarmonyOS').slice(0, 100);
    const osVersion = (deviceInfo.displayVersion || deviceInfo.osFullName || 'HarmonyOS').slice(0, 50);
    const appVersion = currentAppVersion();
    const body = JSON.stringify({
      deviceToken: pushToken,
      deviceType: 'harmony',
      pushProvider: 'huawei-harmony',
      manufacturer,
      deviceModel,
      osVersion,
      appVersion,
    });
    hilog.info(DOMAIN, TAG, 'registering model=%{public}s os=%{public}s app=%{public}s',
      deviceModel, osVersion, appVersion);
    const request = http.createHttp();
    // auth_token 本身就是服务端签发的访问令牌，走 Bearer 头最直接；
    // 原生 HTTP 只带 Cookie 时会被服务端 CSRF 校验拒绝（实测 403）。
    request.request(
      `${API_BASE}/push/devices/register`,
      {
        method: http.RequestMethod.POST,
        header: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        extraData: body,
        connectTimeout: 15_000,
        readTimeout: 15_000,
      },
      (err: BusinessError, data: http.HttpResponse) => {
        if (this.inFlightKey === key) this.inFlightKey = '';
        if (err) {
          hilog.warn(DOMAIN, TAG, 'register failed: %{public}s', err.message);
        } else if (data.responseCode >= 200 && data.responseCode < 300) {
          this.registeredKey = key;
          AppStorage.setOrCreate('ihui_push_registered', true);
          hilog.info(DOMAIN, TAG, 'register ok code=%{public}d', data.responseCode);
        } else {
          if (data.responseCode === 401 || data.responseCode === 403) this.rejectedKey = key;
          const respText = data.result ? String(data.result).slice(0, 240) : '';
          hilog.warn(DOMAIN, TAG, 'register rejected code=%{public}d body=%{public}s', data.responseCode, respText);
        }
        request.destroy();
      },
    );
  }

  /**
   * Web 显式退出登录前由页面调用：用当前仍有效的 httpOnly 会话注销本机推送 token。
   * ArkWeb 同步代理无法把 Promise 原样交给 H5，改为状态码轮询协议：
   * 1=正在注销请稍等，2=本次会话已注销完成，0=没有可注销的 token。
   * 失败不阻塞 Web 登出；在 Cookie 变化前 suppressedToken 会压住定时同步，避免刚注销又被登记回去。
   */
  unregister(): number {
    if (this.unregisterBusy) return 1;
    if (this.unregisterCompleted) return 2;
    const pushToken = AppStorage.get<string>('ihui_push_token') ?? '';
    if (!pushToken) return 0;
    this.unregisterBusy = true;
    this.runUnregister().catch(() => {
      this.unregisterBusy = false;
      this.unregisterCompleted = true;
    });
    return 1;
  }

  /** 仅用于 token 更新后清理旧 token 的登记，失败不阻塞新 token 登记。 */
  private unregisterStaleToken(token: string, authToken: string): void {
    const request = http.createHttp();
    try {
      request.request(
        `${API_BASE}/push/devices/unregister`,
        {
          method: http.RequestMethod.POST,
          header: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          extraData: JSON.stringify({ deviceToken: token }),
          connectTimeout: 5_000,
          readTimeout: 5_000,
        },
        (err: BusinessError, data: http.HttpResponse) => {
          if (err) {
            hilog.warn(DOMAIN, TAG, 'stale unregister failed: %{public}s', err.message);
          } else if (data.responseCode >= 200 && data.responseCode < 300) {
            hilog.info(DOMAIN, TAG, 'stale unregister ok code=%{public}d', data.responseCode);
          } else {
            hilog.info(DOMAIN, TAG, 'stale unregister code=%{public}d', data.responseCode);
          }
          request.destroy();
        },
      );
    } catch (e) {
      request.destroy();
      hilog.warn(DOMAIN, TAG, 'stale unregister request failed');
    }
  }

  private async runUnregister(): Promise<void> {
    try {
      const pushToken = AppStorage.get<string>('ihui_push_token') ?? '';
      if (!pushToken) return;

      let cookieHeader = '';
      try {
        cookieHeader = await webview.WebCookieManager.fetchCookie(WEB_BASE);
      } catch (e) {
        return;
      }
      const authToken = authTokenFromCookies(cookieHeader);
      if (!authToken) return;

      this.suppressedToken = authToken;
      this.registeredKey = '';
      this.rejectedKey = '';

      await new Promise<void>((resolve) => {
        const request = http.createHttp();
        try {
          request.request(
            `${API_BASE}/push/devices/unregister`,
            {
              method: http.RequestMethod.POST,
              header: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${authToken}`,
              },
              extraData: JSON.stringify({ deviceToken: pushToken }),
              connectTimeout: 1_500,
              readTimeout: 1_500,
            },
            (err: BusinessError, data: http.HttpResponse) => {
              if (err) {
                hilog.warn(DOMAIN, TAG, 'unregister failed: %{public}s', err.message);
              } else if (data.responseCode >= 200 && data.responseCode < 300) {
                AppStorage.setOrCreate('ihui_push_registered', false);
                hilog.info(DOMAIN, TAG, 'unregister ok code=%{public}d', data.responseCode);
              } else {
                const respText = data.result ? String(data.result).slice(0, 240) : '';
                hilog.warn(DOMAIN, TAG, 'unregister rejected code=%{public}d body=%{public}s',
                  data.responseCode, respText);
              }
              request.destroy();
              resolve();
            },
          );
        } catch (e) {
          request.destroy();
          hilog.warn(DOMAIN, TAG, 'unregister request failed');
          resolve();
        }
      });
    } catch (e) {
      hilog.warn(DOMAIN, TAG, 'unregister failed unexpectedly');
    } finally {
      this.unregisterBusy = false;
      this.unregisterCompleted = true;
    }
  }
}
