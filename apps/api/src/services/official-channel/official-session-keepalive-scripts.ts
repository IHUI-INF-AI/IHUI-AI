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
    return await new Promise((resolve) => {
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      const timer = setTimeout(() => finish({ ok: false, code: 'timeout', message: '人社会话探活超时' }), cfg.timeoutMs);
      const text = (value) => (typeof value === 'string' || typeof value === 'number') ? String(value) : '';
      const checkPayload = {
        handleItemCode: '',
        handleItemName: '',
        channelId: '',
        contentId: '',
        path: 'personalServices',
        modelid: '',
        preAaz002: '',
      };
      try {
        base.sendRequest('/api/page/getH5Url.do', checkPayload, (res) => {
          clearTimeout(timer);
          const obj = res && typeof res === 'object' ? res : {};
          const result = obj.resultData && typeof obj.resultData === 'object' ? obj.resultData : null;
          const outerCode = obj.code !== undefined && obj.code !== null ? text(obj.code).trim() : '';
          const innerCode = result && result.code !== undefined && result.code !== null ? text(result.code).trim() : '';
          const code = innerCode || outerCode;
          const message = text(obj.message || obj.msg || (result && (result.message || result.msg)) || '').slice(0, 300);
          const okCodes = ['1', '200', '0000', '000000'];
          const ok = innerCode
            ? (innerCode !== '0' && okCodes.includes(innerCode))
            : (obj.success === true || obj.serviceSuccess === true) && (okCodes.includes(outerCode) || outerCode === '0');
          finish({ ok, code, message });
        }, (err) => {
          clearTimeout(timer);
          const obj = err && typeof err === 'object' ? err : {};
          finish({
            ok: false,
            code: text(obj.code || '').trim(),
            message: text(obj.message || obj.msg || '人社会话探活失败').slice(0, 300),
          });
        }, null);
      } catch (e) {
        clearTimeout(timer);
        finish({ ok: false, code: 'error', message: '人社探活调用异常' });
      }
    });
  } catch (e) {
    return { ok: false, code: 'error', message: '人社探活调用异常' };
  }
})()`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
