// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 内置浏览器 AI 观测初始化脚本（WebView2 initialization_script）。
 * 在页面任何业务脚本之前挂载 window.__ihuiAgentObs，有界采集：
 * - console 输出 / 未捕获异常 / 未处理 Promise 拒绝 / 资源加载失败
 * - fetch / XMLHttpRequest 元数据（方法、URL、状态码、耗时、失败原因；不读响应体）
 * - 在途请求计数（供 wait_for networkIdle 使用）
 * 不向页面暴露任何宿主 IPC；页面就算删掉该对象也只是少一份诊断数据。
 */
(function () {
  try {
    if (window.top !== window) return;
    if (window.__ihuiAgentObs) return;
    var LIMIT = 200;
    var MAX_STR = 600;
    var consoleList = [];
    var networkList = [];
    var seq = 0;
    var pending = 0;

    function clip(value, max) {
      var text;
      if (typeof value === 'string') text = value;
      else if (value instanceof Error) text = value.name + ': ' + value.message;
      else {
        try {
          text = typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value);
        } catch (e) {
          text = String(value);
        }
      }
      if (text.length > max) text = text.slice(0, max - 1) + '…';
      return text;
    }

    function push(list, item) {
      if (list.length >= LIMIT) list.shift();
      list.push(item);
    }

    function recordConsole(level, args) {
      var parts = [];
      for (var i = 0; i < args.length && i < 12; i++) parts.push(clip(args[i], 300));
      push(consoleList, {
        id: ++seq,
        ts: Date.now(),
        level: level,
        text: clip(parts.join(' '), MAX_STR),
      });
    }

    try {
      var levels = ['log', 'info', 'warn', 'error', 'debug'];
      for (var li = 0; li < levels.length; li++) {
        (function (level) {
          var orig = console[level];
          if (typeof orig !== 'function') return;
          console[level] = function () {
            try { recordConsole(level, arguments); } catch (e) {}
            try { return orig.apply(console, arguments); } catch (e) {}
          };
        })(levels[li]);
      }
    } catch (e) {}

    try {
      window.addEventListener('error', function (ev) {
        try {
          var target = ev && ev.target;
          if (target && target !== window && target.tagName) {
            var tag = String(target.tagName).toLowerCase();
            if (tag === 'img' || tag === 'script' || tag === 'link' || tag === 'video' || tag === 'audio' || tag === 'iframe') {
              push(networkList, {
                id: ++seq,
                ts: Date.now(),
                kind: 'resource',
                method: 'GET',
                url: clip(String(target.currentSrc || target.src || target.href || ''), 500),
                status: 0,
                failed: true,
                error: '资源加载失败(' + tag + ')',
                durationMs: 0,
              });
              return;
            }
          }
          recordConsole('error', [ev && ev.message ? ev.message : 'Uncaught error']);
        } catch (e) {}
      }, true);
      window.addEventListener('unhandledrejection', function (ev) {
        try {
          var reason = ev && ev.reason;
          recordConsole('error', ['UnhandledRejection: ' + clip(reason, 500)]);
        } catch (e) {}
      });
    } catch (e) {}

    function cleanUrl(raw) {
      var text = String(raw || '');
      try {
        var u = new URL(text, location.href);
        u.hash = '';
        text = u.href;
      } catch (e) {}
      return clip(text, 500);
    }

    function startRequest(kind, method, url) {
      pending += 1;
      var entry = {
        id: ++seq,
        ts: Date.now(),
        kind: kind,
        method: String(method || 'GET').toUpperCase(),
        url: cleanUrl(url),
        status: 0,
        failed: false,
        durationMs: 0,
      };
      return { entry: entry, startedAt: Date.now(), settled: false };
    }

    function finishRequest(ticket, status, error) {
      if (!ticket || ticket.settled) return;
      ticket.settled = true;
      pending = Math.max(0, pending - 1);
      ticket.entry.status = Number(status) || 0;
      ticket.entry.durationMs = Date.now() - ticket.startedAt;
      if (error) {
        ticket.entry.failed = true;
        ticket.entry.error = clip(error, 200);
      } else if (ticket.entry.status >= 400) {
        ticket.entry.failed = true;
      }
      push(networkList, ticket.entry);
    }

    try {
      if (typeof window.fetch === 'function') {
        var origFetch = window.fetch;
        window.fetch = function (input, init) {
          var method = (init && init.method) || (input && input.method) || 'GET';
          var url = typeof input === 'string' ? input : (input && input.url) || '';
          var ticket = startRequest('fetch', method, url);
          var p;
          try {
            p = origFetch.apply(this, arguments);
          } catch (e) {
            finishRequest(ticket, 0, e && e.message ? e.message : String(e));
            throw e;
          }
          return p.then(
            function (res) {
              finishRequest(ticket, res && res.status, res && res.type === 'opaque' ? 'opaque' : '');
              return res;
            },
            function (err) {
              finishRequest(ticket, 0, err && err.message ? err.message : String(err));
              throw err;
            }
          );
        };
      }
    } catch (e) {}

    try {
      if (window.XMLHttpRequest) {
        var origOpen = XMLHttpRequest.prototype.open;
        var origSend = XMLHttpRequest.prototype.send;
        XMLHttpRequest.prototype.open = function (method, url) {
          try {
            this.__ihuiObsMethod = method;
            this.__ihuiObsUrl = url;
          } catch (e) {}
          return origOpen.apply(this, arguments);
        };
        XMLHttpRequest.prototype.send = function () {
          var xhr = this;
          var ticket = startRequest('xhr', xhr.__ihuiObsMethod, xhr.__ihuiObsUrl);
          try {
            xhr.addEventListener('loadend', function () {
              var err = xhr.status === 0 ? 'network-or-abort' : '';
              finishRequest(ticket, xhr.status, err);
            });
          } catch (e) {}
          return origSend.apply(this, arguments);
        };
      }
    } catch (e) {}

    window.__ihuiAgentObs = {
      read: function () {
        return {
          ok: true,
          pending: pending,
          console: consoleList.slice(),
          network: networkList.slice(),
          seq: seq,
        };
      },
      clear: function (kind) {
        if (kind === 'console') consoleList.length = 0;
        else if (kind === 'network') networkList.length = 0;
        else if (kind === 'all') {
          consoleList.length = 0;
          networkList.length = 0;
        }
        return { ok: true };
      },
    };
  } catch (e) {}
})();