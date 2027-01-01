import { http } from '@kit.NetworkKit';
import { webview } from '@kit.ArkWeb';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { bundleManager, common } from '@kit.AbilityKit';
import { preferences } from '@kit.ArkData';
import { BusinessError, deviceInfo } from '@kit.BasicServicesKit';

const DOMAIN = 0x0000;
const TAG = 'IHUIHarmonyPush';
const API_BASE = 'https://api.aizhs.top/api';
const WEB_BASE = 'https://www.aizhs.top';
const PREFS_NAME = 'ihui_push_state';
const LAST_REGISTERED_TOKEN_KEY = 'last_registered_push_token';
const PENDING_UNREGISTER_TOKENS_KEY = 'pending_unregister_push_tokens';
const STALE_CLEANUP_RETRY_MS = 10_000;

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
  /** 最近一次成功登记的 Push token，用于在 token 更新或应用重启后清理旧 token 的登记。 */
  private lastPushToken: string = '';
  /** 等待向服务端注销的历史 token；失败后持久化并在后续前台同步中重试。 */
  private pendingStaleTokens: string[] = [];
  private cleanupInFlight: boolean = false;
  private lastCleanupAttemptAt: number = 0;
  private prefs: preferences.Preferences | null = null;
  /** 已主动注销的 auth_token：在 Cookie 轮换/重新登录前阻止定时同步把它重新登记回去。 */
  private suppressedToken: string = '';
  private unregisterBusy: boolean = false;
  private unregisterCompleted: boolean = false;
  private logoutInProgress: boolean = false;
  private activeRegisterRequests: http.HttpRequest[] = [];
  private initialized: boolean = false;

  /** 读取上次成功登记的 Push token，应用重启后系统换发 token 时仍能清理旧登记。 */
  initialize(context: common.UIAbilityContext): void {
    if (this.initialized) return;
    try {
      this.prefs = preferences.getPreferencesSync(context, { name: PREFS_NAME });
      const stored = this.prefs.getSync(LAST_REGISTERED_TOKEN_KEY, '');
      if (typeof stored === 'string' && stored) {
        this.lastPushToken = stored;
        hilog.info(DOMAIN, TAG, 'push state loaded token length=%{public}d', stored.length);
      }
      const storedPending = this.prefs.getSync(PENDING_UNREGISTER_TOKENS_KEY, '');
      if (typeof storedPending === 'string' && storedPending) {
        const parsed = JSON.parse(storedPending) as string[];
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (typeof item === 'string' && item && this.pendingStaleTokens.indexOf(item) === -1) {
              this.pendingStaleTokens.push(item);
            }
          }
          hilog.info(DOMAIN, TAG, 'pending stale push tokens loaded count=%{public}d',
            this.pendingStaleTokens.length);
        }
      }
      this.initialized = true;
    } catch (err) {
      this.initialized = false;
      const error = err as BusinessError;
      hilog.warn(DOMAIN, TAG, 'push state load failed: %{public}d %{public}s', error.code, error.message);
    }
  }

  private persistRegisteredToken(token: string): void {
    if (!this.prefs) return;
    try {
      this.prefs.putSync(LAST_REGISTERED_TOKEN_KEY, token);
      this.prefs.flush().catch(() => {});
    } catch (err) {
      const error = err as BusinessError;
      hilog.warn(DOMAIN, TAG, 'push state save failed: %{public}d %{public}s', error.code, error.message);
    }
  }

  private persistPendingStaleTokens(): void {
    if (!this.prefs) return;
    try {
      this.prefs.putSync(PENDING_UNREGISTER_TOKENS_KEY, JSON.stringify(this.pendingStaleTokens));
      this.prefs.flush().catch(() => {});
    } catch (err) {
      const error = err as BusinessError;
      hilog.warn(DOMAIN, TAG, 'pending stale push tokens save failed: %{public}d %{public}s',
        error.code, error.message);
    }
  }

  private enqueueStaleToken(token: string): void {
    const currentToken = AppStorage.get<string>('ihui_push_token') ?? '';
    if (!token || token === currentToken) return;
    if (this.pendingStaleTokens.indexOf(token) !== -1) return;
    this.pendingStaleTokens.push(token);
    this.persistPendingStaleTokens();
  }

  private removePendingStaleToken(token: string): void {
    const remaining: string[] = [];
    for (const item of this.pendingStaleTokens) {
      if (item !== token) remaining.push(item);
    }
    if (remaining.length !== this.pendingStaleTokens.length) {
      this.pendingStaleTokens = remaining;
      this.persistPendingStaleTokens();
    }
  }

  /**
   * 同步一次设备登记。由页面加载完成、Push token 就绪以及前台定时器共同驱动：
   * Web 登录成功是 SPA 内状态切换，不一定触发页面重载，靠定时器兜住 Cookie 变化。
   */
  async sync(): Promise<void> {
    const pushToken = AppStorage.get<string>('ihui_push_token') ?? '';
    if (!pushToken) return;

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
      this.logoutInProgress = false;
    }
    // 注销流程正在读取 Cookie 或请求服务端期间，不允许定时器或其他回调把设备重新登记回去。
    if (this.logoutInProgress) return;
    // 出现新的有效会话 Cookie 后，允许下一次退出重新走注销。
    this.unregisterCompleted = false;
    // Push Kit 换了新 token：用当前仍有效的会话注销上次登记过的旧 token，避免设备表残留。
    // 内存先切到新 token，避免定时器每 3 秒重复注销；真正登记成功后再持久化新值。
    const previousPushToken = this.lastPushToken;
    if (previousPushToken && previousPushToken !== pushToken) {
      this.enqueueStaleToken(previousPushToken);
      this.lastPushToken = pushToken;
    }
    this.flushPendingStaleTokens(authToken);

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
    this.activeRegisterRequests.push(request);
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
        const index = this.activeRegisterRequests.indexOf(request);
        if (index !== -1) this.activeRegisterRequests.splice(index, 1);
        if (this.inFlightKey === key) this.inFlightKey = '';
        if (this.logoutInProgress) {
          // 退出注销开始后，迟到的登记响应一律忽略，避免服务端已注销却被本地当作已登记。
          request.destroy();
          let code = 0;
          if (!err && data) code = data.responseCode;
          hilog.info(DOMAIN, TAG, 'register response ignored during logout code=%{public}d', code);
          return;
        }
        if (err) {
          hilog.warn(DOMAIN, TAG, 'register failed: %{public}s', err.message);
        } else if (data.responseCode >= 200 && data.responseCode < 300) {
          this.registeredKey = key;
          AppStorage.setOrCreate('ihui_push_registered', true);
          // 只持久化当前仍是系统最新 token 的成功登记，避免轮换竞态把旧 token 写回去。
          if ((AppStorage.get<string>('ihui_push_token') ?? '') === pushToken) {
            this.lastPushToken = pushToken;
            this.persistRegisteredToken(pushToken);
          }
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
    this.logoutInProgress = true;
    this.abortActiveRegistrations();
    this.runUnregister().then((ok: boolean) => {
      this.unregisterBusy = false;
      if (ok) this.unregisterCompleted = true;
    }).catch(() => {
      this.unregisterBusy = false;
    });
    return 1;
  }

  /** 中止在途登记请求；注销完成后迟到的登记响应不会把设备重新写回 active。 */
  private abortActiveRegistrations(): void {
    const requests = this.activeRegisterRequests.slice();
    this.activeRegisterRequests = [];
    this.inFlightKey = '';
    for (const request of requests) {
      try {
        request.destroy();
      } catch (e) {
        hilog.warn(DOMAIN, TAG, 'abort active register request failed');
      }
    }
  }

  /** 清理单个历史 token 的登记；返回 true 表示服务端已确认注销或该登记已不存在。 */
  private sendStaleUnregister(token: string, authToken: string): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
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
            let done = false;
            if (err) {
              hilog.warn(DOMAIN, TAG, 'stale unregister failed: %{public}s', err.message);
            } else if (data.responseCode >= 200 && data.responseCode < 300) {
              done = true;
              hilog.info(DOMAIN, TAG, 'stale unregister ok code=%{public}d', data.responseCode);
            } else if (data.responseCode === 404) {
              done = true;
              hilog.info(DOMAIN, TAG, 'stale unregister already gone code=404');
            } else {
              hilog.info(DOMAIN, TAG, 'stale unregister code=%{public}d', data.responseCode);
            }
            request.destroy();
            resolve(done);
          },
        );
      } catch (e) {
        request.destroy();
        hilog.warn(DOMAIN, TAG, 'stale unregister request failed');
        resolve(false);
      }
    });
  }

  /** 前台同步时驱动历史 token 清理；网络失败保留队列，按冷却间隔重试。 */
  private flushPendingStaleTokens(authToken: string): void {
    if (this.cleanupInFlight || this.pendingStaleTokens.length === 0) return;
    const now = Date.now();
    if (now - this.lastCleanupAttemptAt < STALE_CLEANUP_RETRY_MS) return;
    this.lastCleanupAttemptAt = now;
    this.cleanupInFlight = true;
    this.runPendingStaleCleanup(authToken).catch(() => {
      this.cleanupInFlight = false;
    });
  }

  private async runPendingStaleCleanup(authToken: string): Promise<void> {
    try {
      const snapshot: string[] = [];
      for (const item of this.pendingStaleTokens) snapshot.push(item);
      for (const token of snapshot) {
        if (this.pendingStaleTokens.indexOf(token) === -1) continue;
        const activeToken = AppStorage.get<string>('ihui_push_token') ?? '';
        if (token === activeToken) {
          this.removePendingStaleToken(token);
          continue;
        }
        const done = await this.sendStaleUnregister(token, authToken);
        if (!done) break;
        this.removePendingStaleToken(token);
      }
    } catch (e) {
      hilog.warn(DOMAIN, TAG, 'stale unregister cleanup failed unexpectedly');
    } finally {
      this.cleanupInFlight = false;
    }
  }

  /**
   * 执行注销：只有服务端返回 2xx 或 404（登记已不存在）才算完成。
   * 网络失败、5xx、401 都返回 false，保持“未完成”，让 Web 50ms 轮询在 3 秒截止前自动重试。
   */
  private async runUnregister(): Promise<boolean> {
    let ok = false;
    try {
      const pushToken = AppStorage.get<string>('ihui_push_token') ?? '';
      if (!pushToken) {
        this.logoutInProgress = false;
        return false;
      }

      let cookieHeader = '';
      try {
        cookieHeader = await webview.WebCookieManager.fetchCookie(WEB_BASE);
      } catch (e) {
        this.logoutInProgress = false;
        return false;
      }
      const authToken = authTokenFromCookies(cookieHeader);
      if (!authToken) {
        this.logoutInProgress = false;
        return false;
      }

      this.suppressedToken = authToken;
      this.registeredKey = '';
      this.rejectedKey = '';
      this.abortActiveRegistrations();
      // 给已 abort 请求的迟到回调留出返回时间，再由注销请求覆盖设备状态。
      await new Promise<void>((resolve) => {
        setTimeout(() => resolve(), 150);
      });

      ok = await new Promise<boolean>((resolve) => {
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
              let done = false;
              if (err) {
                hilog.warn(DOMAIN, TAG, 'unregister failed: %{public}s', err.message);
              } else if (data.responseCode >= 200 && data.responseCode < 300) {
                done = true;
                AppStorage.setOrCreate('ihui_push_registered', false);
                hilog.info(DOMAIN, TAG, 'unregister ok code=%{public}d', data.responseCode);
              } else if (data.responseCode === 404) {
                done = true;
                AppStorage.setOrCreate('ihui_push_registered', false);
                hilog.info(DOMAIN, TAG, 'unregister already gone code=404');
              } else {
                const respText = data.result ? String(data.result).slice(0, 240) : '';
                hilog.warn(DOMAIN, TAG, 'unregister rejected code=%{public}d body=%{public}s',
                  data.responseCode, respText);
              }
              request.destroy();
              resolve(done);
            },
          );
        } catch (e) {
          request.destroy();
          hilog.warn(DOMAIN, TAG, 'unregister request failed');
          resolve(false);
        }
      });
      if (ok) this.flushPendingStaleTokens(authToken);
    } catch (e) {
      hilog.warn(DOMAIN, TAG, 'unregister failed unexpectedly');
    }
    return ok;
  }
}

let sharedPushBridge: PushBridge | null = null;

/** 同一进程内 Index 页面与 PushMessageAbility 共用同一份登记/注销状态，避免并发重复登记。 */
export function getSharedPushBridge(): PushBridge {
  if (!sharedPushBridge) {
    sharedPushBridge = new PushBridge();
  }
  return sharedPushBridge;
}
