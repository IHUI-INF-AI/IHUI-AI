// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方网厅保活页内执行脚本(从保活服务拆出,控制单文件体积)。
 * 仅在已登录的官方页面里运行,不读取/外传页面票据明文。
 */

export const MEDICAL_REFRESH_PATH = '/hsa-pss-pw/web/pw/forward/login/refresh'

export function buildHrssProbeExpression(timeoutMs: number): string {
  const cfg = JSON.stringify({ timeoutMs })
  return `(async () => {
  const cfg = ${cfg};
  try {
    const rootEl = document.querySelector('#app') || (document.body ? document.body.firstElementChild : null);
    const vm = rootEl && rootEl.__vue__;
    const base = (vm && (vm.Base || (vm.$root && vm.$root.Base))) || window.Base;
    if (!base || typeof base.sendRequest !== 'function') {
      return { ok: false, code: 'no-base', message: '人社页面请求能力尚未就绪' };
    }
    const text = (value) => (typeof value === 'string' || typeof value === 'number') ? String(value) : '';
    const call = (path, payload, label) => new Promise((resolve) => {
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      const timer = setTimeout(() => finish({ ok: false, code: 'timeout', message: label + '超时' }), cfg.timeoutMs);
      try {
        base.sendRequest(path, payload, (res) => {
          clearTimeout(timer);
          finish(res && typeof res === 'object' ? res : {});
        }, (err) => {
          clearTimeout(timer);
          finish(err && typeof err === 'object' ? err : { code: 'error', message: label + '失败' });
        }, null);
      } catch (e) {
        clearTimeout(timer);
        finish({ ok: false, code: 'error', message: label + '调用异常' });
      }
    });
    const okCodes = ['1', '200', '0000', '000000'];
    const check = await call('/api/page/getH5Url.do', {
      handleItemCode: '',
      handleItemName: '',
      channelId: '',
      contentId: '',
      path: 'personalServices',
      modelid: '',
      preAaz002: '',
    }, '人社探活');
    const checkResult = check.resultData && typeof check.resultData === 'object' ? check.resultData : null;
    const outerCode = check.code !== undefined && check.code !== null ? text(check.code).trim() : '';
    const innerCode = checkResult && checkResult.code !== undefined && checkResult.code !== null ? text(checkResult.code).trim() : '';
    const checkCode = innerCode || outerCode;
    const checkMessage = text(check.message || check.msg || (checkResult && (checkResult.message || checkResult.msg)) || '').slice(0, 300);
    const h5Ok = String(check.serviceSuccess ?? '').toLowerCase() !== 'false' && (innerCode
      ? (innerCode !== '0' && okCodes.includes(innerCode))
      : (check.success === true || check.serviceSuccess === true) && (okCodes.includes(outerCode) || outerCode === '0'));
    if (!h5Ok) {
      return { ok: false, code: checkCode, message: checkMessage || '人社通道认证未通过' };
    }
    // getH5Url.do 通过不代表登录态仍有效；必须再调用需要登录态的用户信息接口确认。
    const user = await call('/api/user/getUserInfo.do', {}, '人社用户信息探活');
    const userResult = user.resultData && typeof user.resultData === 'object' ? user.resultData : null;
    const userCode = user.code !== undefined && user.code !== null ? text(user.code).trim() : '';
    const userData = userResult ? userResult.data : null;
    const userOk = String(user.serviceSuccess ?? '').toLowerCase() !== 'false'
      && (userCode === '1' || userCode === '100000')
      && userData !== null && userData !== undefined && userData !== '';
    if (!userOk) {
      return {
        ok: false,
        code: userCode || 'expired',
        message: text(user.message || user.msg || '人社登录态已失效，需要重新登录一次后才能恢复自动保活').slice(0, 300),
      };
    }
    return { ok: true, code: userCode || '1', message: '人社用户信息认证通过' };
  } catch (e) {
    return { ok: false, code: 'error', message: '人社探活调用异常' };
  }
})()`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
