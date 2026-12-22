// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 内置浏览器 AI 观测初始化脚本（WebView2 initialization_script）。
 * 在页面任何业务脚本之前挂载 window.__ihuiAgentObs（顶层与跨域 iframe 同一份），有界采集：
 * - console 输出 / 未捕获异常（含堆栈与源码位置）/ 未处理 Promise 拒绝 / 资源加载失败
 * - fetch / XMLHttpRequest 元数据（方法、URL、状态码、耗时、失败原因；失败响应或显式开启时附带截断的文本/JSON 响应体）
 * - WebSocket / EventSource / sendBeacon / Worker 创建与消息计数（仅元数据，不记录消息内容）
 * - 导航事件（Navigation API / history.pushState / replaceState）与资源加载耗时（Resource Timing）
 * - 在途请求计数（供 wait_for networkIdle 使用；WebSocket 握手完成即视为不再占用）
 * 不向页面暴露任何宿主 IPC；页面就算删掉该对象也只是少一份诊断数据。
 */
(function () {
  try {
    if (window.top !== window) window.__ihuiFrameAssist = true;
    if (window.__ihuiAgentObs) return;
    var LIMIT = 200;
    var MAX_STR = 600;
    var MAX_BODY = 2000;
    var MAX_BODY_SOURCE = 65536;
    var MAX_HEADERS = 40;
    var MAX_FRAME = 600;
    var MAX_FRAMES = 50;
    var consoleList = [];
    var networkList = [];
    var seq = 0;
    var pending = 0;
    // 默认开启有界响应体采集(文本/JSON/XML,单条 ≤ 2000 字、源响应 ≤ 64KB):
    // wait_for_response 支持响应体断言,且顺序调用时响应可能已经完成,只有默认采集
    // 才能回溯匹配;响应体仍只在显式 includeBodies/断言时返回给调用方。
    var captureBodies = true;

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
      return item;
    }

    function recordConsole(level, args, extra) {
      var parts = [];
      for (var i = 0; i < args.length && i < 12; i++) parts.push(clip(args[i], 300));
      var item = {
        id: ++seq,
        ts: Date.now(),
        level: level,
        text: clip(parts.join(' '), MAX_STR),
      };
      if (extra && typeof extra === 'object') {
        for (var k in extra) {
          if (Object.prototype.hasOwnProperty.call(extra, k) && extra[k] !== undefined && extra[k] !== '') item[k] = extra[k];
        }
      }
      push(consoleList, item);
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
          var text = ev && ev.message ? ev.message : 'Uncaught error';
          var extra = {};
          try {
            if (ev && ev.error && ev.error.stack) extra.stack = clip(String(ev.error.stack), 800);
            if (ev && ev.filename) extra.source = clip(String(ev.filename), 300);
            if (ev && ev.lineno) extra.line = Number(ev.lineno) || 0;
            if (ev && ev.colno) extra.col = Number(ev.colno) || 0;
          } catch (e) {}
          recordConsole('error', [text], extra);
        } catch (e) {}
      }, true);
      window.addEventListener('unhandledrejection', function (ev) {
        try {
          var reason = ev && ev.reason;
          var extra = {};
          try {
            if (reason && reason.stack) extra.stack = clip(String(reason.stack), 800);
          } catch (e) {}
          recordConsole('error', ['UnhandledRejection: ' + clip(reason, 500)], extra);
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

    function headersToObject(headers) {
      var out = {};
      try {
        if (!headers) return out;
        var count = 0;
        if (typeof headers.forEach === 'function') {
          headers.forEach(function (v, k) {
            if (count >= MAX_HEADERS) return;
            out[clip(String(k || ''), 80)] = clip(String(v == null ? '' : v), 600);
            count += 1;
          });
        } else if (typeof headers === 'object' && Object.prototype.toString.call(headers) !== '[object Array]') {
          for (var k in headers) {
            if (!Object.prototype.hasOwnProperty.call(headers, k)) continue;
            if (count >= MAX_HEADERS) break;
            out[clip(String(k), 80)] = clip(String(headers[k] == null ? '' : headers[k]), 600);
            count += 1;
          }
        }
      } catch (e) {}
      return out;
    }

    function headerValue(headers, name) {
      if (!headers) return '';
      var want = String(name || '').toLowerCase();
      for (var k in headers) {
        if (Object.prototype.hasOwnProperty.call(headers, k) && String(k).toLowerCase() === want) return String(headers[k] || '');
      }
      return '';
    }

    function requestBodyText(body) {
      try {
        if (body === null || body === undefined) return '';
        if (typeof body === 'string') return clip(body, MAX_BODY);
        if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) return clip(body.toString(), MAX_BODY);
        if (typeof body === 'object' && typeof body.toString === 'function' && Object.prototype.toString.call(body) === '[object URLSearchParams]') return clip(body.toString(), MAX_BODY);
      } catch (e) {}
      return '';
    }

    function parseRawHeaders(raw) {
      var out = {};
      try {
        var lines = String(raw || '').split(/\r?\n/);
        var count = 0;
        for (var i = 0; i < lines.length && count < MAX_HEADERS; i++) {
          var line = lines[i];
          var idx = line.indexOf(':');
          if (idx <= 0) continue;
          var k = line.slice(0, idx).trim();
          var v = line.slice(idx + 1).trim();
          if (!k) continue;
          out[clip(k, 80)] = clip(v, 600);
          count += 1;
        }
      } catch (e) {}
      return out;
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

    function bodyCaptureAllowed(contentType, sizeHint) {
      if (sizeHint > MAX_BODY_SOURCE) return false;
      var ct = String(contentType || '').toLowerCase();
      if (!ct) return true;
      return /json|text|xml|javascript|ecmascript|x-www-form-urlencoded/.test(ct);
    }

    function attachFetchBody(res, entry) {
      try {
        if (!res || typeof res.clone !== 'function') return;
        var headers = res.headers;
        var ct = headers && typeof headers.get === 'function' ? headers.get('content-type') || '' : '';
        var cl = headers && typeof headers.get === 'function' ? Number(headers.get('content-length') || 0) : 0;
        var status = Number(res.status) || 0;
        entry.responseHeaders = headersToObject(headers);
        if (ct) entry.responseContentType = clip(ct, 120);
        if (!captureBodies && status < 400) return;
        if (!bodyCaptureAllowed(ct, cl)) return;
        res.clone().text().then(function (body) {
          try {
            if (typeof body === 'string' && body.length > 0) entry.responseBody = clip(body, MAX_BODY);
          } catch (e) {}
        }, function () {});
      } catch (e) {}
    }

    try {
      if (typeof window.fetch === 'function') {
        var origFetch = window.fetch;
        window.fetch = function (input, init) {
          var method = (init && init.method) || (input && input.method) || 'GET';
          var url = typeof input === 'string' ? input : (input && input.url) || '';
          var ticket = startRequest('fetch', method, url);
          try {
            var reqHeaders = headersToObject(input && input.headers);
            var initHeaders = headersToObject(init && init.headers);
            for (var hk in initHeaders) {
              if (Object.prototype.hasOwnProperty.call(initHeaders, hk)) reqHeaders[hk] = initHeaders[hk];
            }
            if (Object.keys(reqHeaders).length > 0) ticket.entry.requestHeaders = reqHeaders;
            var bodyText = init && init.body !== undefined ? requestBodyText(init.body) : '';
            if (bodyText) ticket.entry.requestBody = bodyText;
            if (init && init.body && typeof init.body === 'object') {
              try {
                if (typeof init.body.size === 'number' && !bodyText) ticket.entry.requestBody = '[binary ' + init.body.size + ' bytes]';
              } catch (e) {}
            }
          } catch (e) {}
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
              try { attachFetchBody(res, ticket.entry); } catch (e) {}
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
        var origSetReqHeader = XMLHttpRequest.prototype.setRequestHeader;
        if (typeof origSetReqHeader === 'function') {
          XMLHttpRequest.prototype.setRequestHeader = function (name, value) {
            try {
              if (!this.__ihuiObsReqHeaders) this.__ihuiObsReqHeaders = {};
              if (Object.keys(this.__ihuiObsReqHeaders).length < MAX_HEADERS) {
                this.__ihuiObsReqHeaders[clip(String(name || ''), 80)] = clip(String(value == null ? '' : value), 600);
              }
            } catch (e) {}
            return origSetReqHeader.apply(this, arguments);
          };
        }
        XMLHttpRequest.prototype.open = function (method, url) {
          try {
            this.__ihuiObsMethod = method;
            this.__ihuiObsUrl = url;
            this.__ihuiObsReqHeaders = {};
          } catch (e) {}
          return origOpen.apply(this, arguments);
        };
        XMLHttpRequest.prototype.send = function (body) {
          var xhr = this;
          var ticket = startRequest('xhr', xhr.__ihuiObsMethod, xhr.__ihuiObsUrl);
          try {
            if (xhr.__ihuiObsReqHeaders && Object.keys(xhr.__ihuiObsReqHeaders).length > 0) ticket.entry.requestHeaders = xhr.__ihuiObsReqHeaders;
            var xhrBody = requestBodyText(body);
            if (xhrBody) ticket.entry.requestBody = xhrBody;
            xhr.addEventListener('loadend', function () {
              var status = Number(xhr.status) || 0;
              var err = status === 0 ? 'network-or-abort' : '';
              try {
                var rawHeaders = xhr.getAllResponseHeaders ? xhr.getAllResponseHeaders() : '';
                var rh = parseRawHeaders(rawHeaders);
                if (Object.keys(rh).length > 0) {
                  ticket.entry.responseHeaders = rh;
                  var rct = headerValue(rh, 'content-type');
                  if (rct) ticket.entry.responseContentType = clip(rct, 120);
                }
              } catch (e) {}
              finishRequest(ticket, status, err);
              try {
                var rt = xhr.responseType;
                var textOk = rt === '' || rt === 'text';
                if (textOk && bodyCaptureAllowed(xhr.getResponseHeader && xhr.getResponseHeader('content-type'), 0) && (captureBodies || status >= 400)) {
                  var body = xhr.responseText;
                  if (typeof body === 'string' && body.length > 0) ticket.entry.responseBody = clip(body, MAX_BODY);
                } else if (rt === 'json' && captureBodies && xhr.response !== null && xhr.response !== undefined) {
                  var jsonBody = '';
                  try { jsonBody = JSON.stringify(xhr.response); } catch (e2) {}
                  if (typeof jsonBody === 'string' && jsonBody.length > 0) ticket.entry.responseBody = clip(jsonBody, MAX_BODY);
                }
              } catch (e) {}
            });
          } catch (e) {}
          return origSend.apply(this, arguments);
        };
      }
    } catch (e) {}

    // WebSocket：记连接元数据、消息计数与最近帧片段（有界），握手完成即释放 pending。
    try {
      if (typeof window.WebSocket === 'function') {
        var OrigWebSocket = window.WebSocket;
        var PatchedWebSocket = function (url, protocols) {
          var entry = {
            id: ++seq,
            ts: Date.now(),
            kind: 'websocket',
            method: 'WS',
            url: cleanUrl(url),
            status: 0,
            failed: false,
            durationMs: 0,
            messagesSent: 0,
            messagesReceived: 0,
            lastMessageBytes: 0,
            frames: [],
            framesDropped: 0,
          };
          function addWsFrame(direction, data) {
            try {
              var size = typeof data === 'string' ? data.length : (data && (data.byteLength || data.size || data.length)) || 0;
              var text = typeof data === 'string' ? clip(data, MAX_FRAME) : '[binary ' + Number(size) + ' bytes]';
              entry.frames.push({ ts: Date.now(), direction: direction, size: Number(size) || 0, data: text });
              if (entry.frames.length > MAX_FRAMES) {
                entry.frames.shift();
                entry.framesDropped = (entry.framesDropped || 0) + 1;
              }
            } catch (e) {}
          }
          push(networkList, entry);
          pending += 1;
          var settled = false;
          function settle(status, err) {
            if (settled) return;
            settled = true;
            pending = Math.max(0, pending - 1);
            entry.status = status;
            entry.durationMs = Date.now() - entry.ts;
            if (err) {
              entry.failed = true;
              entry.error = clip(err, 200);
            }
          }
          var ws = protocols === undefined ? new OrigWebSocket(url) : new OrigWebSocket(url, protocols);
          try {
            if (protocols !== undefined) {
              entry.protocols = clip(typeof protocols === 'string' ? protocols : Array.prototype.join.call(protocols, ','), 200);
            }
          } catch (e) {}
          try {
            ws.addEventListener('open', function () {
              try {
                settle(101, '');
                entry.connected = true;
                entry.failed = false;
                delete entry.error;
              } catch (e) {}
            });
            ws.addEventListener('error', function () {
              try { settle(0, 'websocket-error'); } catch (e) {}
            });
            ws.addEventListener('close', function (ev) {
              try {
                entry.closed = true;
                entry.closeCode = ev && ev.code ? Number(ev.code) || 0 : 0;
                if (!settled) {
                  settle(0, ev && ev.wasClean ? 'websocket-closed' : 'websocket-closed-abnormal');
                } else if (entry.status === 101 && entry.closeCode && entry.closeCode !== 1000 && entry.closeCode !== 1001) {
                  entry.failed = true;
                  if (!entry.error) entry.error = 'websocket-close-' + entry.closeCode;
                }
                entry.durationMs = Date.now() - entry.ts;
              } catch (e) {}
            });
            ws.addEventListener('message', function (ev) {
              try {
                entry.messagesReceived += 1;
                var d = ev && ev.data;
                var n = typeof d === 'string' ? d.length : (d && (d.byteLength || d.size || d.length)) || 0;
                entry.lastMessageBytes = Number(n) || 0;
                addWsFrame('in', d);
              } catch (e) {}
            });
            var origWsSend = ws.send;
            ws.send = function (data) {
              try {
                entry.messagesSent += 1;
                var n = typeof data === 'string' ? data.length : (data && (data.byteLength || data.size || data.length)) || 0;
                entry.lastMessageBytes = Number(n) || 0;
                addWsFrame('out', data);
              } catch (e) {}
              return origWsSend.apply(ws, arguments);
            };
          } catch (e) {}
          return ws;
        };
        PatchedWebSocket.prototype = OrigWebSocket.prototype;
        try {
          PatchedWebSocket.CONNECTING = OrigWebSocket.CONNECTING;
          PatchedWebSocket.OPEN = OrigWebSocket.OPEN;
          PatchedWebSocket.CLOSING = OrigWebSocket.CLOSING;
          PatchedWebSocket.CLOSED = OrigWebSocket.CLOSED;
        } catch (e) {}
        window.WebSocket = PatchedWebSocket;
      }
    } catch (e) {}

    // EventSource：记录连接状态、重连与消息计数。
    try {
      if (typeof window.EventSource === 'function') {
        var OrigEventSource = window.EventSource;
        var PatchedEventSource = function (url, config) {
          var entry = {
            id: ++seq,
            ts: Date.now(),
            kind: 'eventsource',
            method: 'GET',
            url: cleanUrl(url),
            status: 0,
            failed: false,
            durationMs: 0,
            messagesReceived: 0,
            frames: [],
            framesDropped: 0,
          };
          function addSseFrame(eventName, ev) {
            try {
              var data = ev && ev.data !== undefined ? ev.data : (ev && ev.detail !== undefined ? ev.detail : '');
              var text = clip(typeof data === 'string' ? data : String(data), MAX_FRAME);
              var frame = { ts: Date.now(), event: clip(String(eventName || 'message'), 80), data: text };
              if (ev && ev.lastEventId) frame.lastEventId = clip(String(ev.lastEventId), 120);
              entry.frames.push(frame);
              if (entry.frames.length > MAX_FRAMES) {
                entry.frames.shift();
                entry.framesDropped = (entry.framesDropped || 0) + 1;
              }
            } catch (e) {}
          }
          push(networkList, entry);
          pending += 1;
          var settled = false;
          function release() {
            if (settled) return;
            settled = true;
            pending = Math.max(0, pending - 1);
          }
          var es = config === undefined ? new OrigEventSource(url) : new OrigEventSource(url, config);
          try {
            es.addEventListener('open', function () {
              try {
                release();
                entry.status = 200;
                entry.connected = true;
                entry.failed = false;
                delete entry.error;
                entry.durationMs = Date.now() - entry.ts;
              } catch (e) {}
            });
            es.addEventListener('error', function () {
              try {
                if (!settled) {
                  release();
                  entry.failed = true;
                  entry.error = 'eventsource-error';
                } else if (entry.status === 200) {
                  entry.reconnecting = true;
                }
                entry.durationMs = Date.now() - entry.ts;
              } catch (e) {}
            });
            es.addEventListener('message', function (ev) {
              try {
                entry.messagesReceived += 1;
                if (ev && ev.lastEventId) entry.lastEventId = clip(String(ev.lastEventId), 120);
                var d = ev && ev.data;
                entry.lastMessageBytes = Number(typeof d === 'string' ? d.length : 0) || 0;
                addSseFrame('message', ev);
              } catch (e) {}
            });
            // 自定义事件名（SSE `event: foo`）不会触发 message；包一层 addEventListener 记录最近帧。
            try {
              var origEsAdd = es.addEventListener;
              if (typeof origEsAdd === 'function') {
                es.addEventListener = function (type, listener, options) {
                  var t = String(type || '');
                  if (t && t !== 'message' && t !== 'open' && t !== 'error' && typeof listener === 'function') {
                    var wrapped = function (ev) {
                      try { entry.messagesReceived += 1; addSseFrame(t, ev); } catch (e) {}
                      return listener.apply(this, arguments);
                    };
                    return origEsAdd.call(es, type, wrapped, options);
                  }
                  return origEsAdd.call(es, type, listener, options);
                };
              }
            } catch (e) {}
          } catch (e) {}
          return es;
        };
        PatchedEventSource.prototype = OrigEventSource.prototype;
        try {
          PatchedEventSource.CONNECTING = 0;
          PatchedEventSource.OPEN = 1;
          PatchedEventSource.CLOSED = 2;
        } catch (e) {}
        window.EventSource = PatchedEventSource;
      }
    } catch (e) {}

    // sendBeacon：记录上报请求，返回是否被浏览器接受。
    try {
      if (navigator && typeof navigator.sendBeacon === 'function') {
        var origBeacon = navigator.sendBeacon;
        navigator.sendBeacon = function (url, data) {
          var ticket = startRequest('beacon', 'POST', url);
          try {
            var ok = origBeacon.apply(navigator, arguments);
            if (!ok) finishRequest(ticket, 0, 'beacon-rejected');
            else finishRequest(ticket, 204, '');
            return ok;
          } catch (e) {
            finishRequest(ticket, 0, e && e.message ? e.message : String(e));
            throw e;
          }
        };
      }
    } catch (e) {}

    // Worker 创建与运行错误（不拦截 Worker 内部脚本）。跨域 Worker 的 error 事件可能只有 generic message。
    try {
      if (typeof window.Worker === 'function') {
        var OrigWorker = window.Worker;
        var PatchedWorker = function (url, options) {
          var entry = {
            id: ++seq,
            ts: Date.now(),
            kind: 'worker',
            method: 'GET',
            url: cleanUrl(url),
            status: 0,
            failed: false,
            durationMs: 0,
          };
          var worker;
          try {
            worker = options === undefined ? new OrigWorker(url) : new OrigWorker(url, options);
          } catch (e) {
            entry.failed = true;
            entry.error = clip(e && e.message ? e.message : String(e), 200);
            push(networkList, entry);
            throw e;
          }
          entry.status = 200;
          push(networkList, entry);
          try {
            worker.addEventListener('error', function (ev) {
              entry.failed = true;
              entry.error = clip((ev && ev.message) || 'worker-error', 200);
              if (ev && ev.filename) entry.source = clip(String(ev.filename), 300);
            });
          } catch (e) {}
          return worker;
        };
        PatchedWorker.prototype = OrigWorker.prototype;
        window.Worker = PatchedWorker;
      }
    } catch (e) {}

    // 导航：Navigation API 的 navigate 事件，以及 SPA 的 pushState / replaceState。
    try {
      if (window.navigation && typeof window.navigation.addEventListener === 'function') {
        window.navigation.addEventListener('navigate', function (ev) {
          try {
            var dest = ev && ev.destination;
            push(networkList, {
              id: ++seq,
              ts: Date.now(),
              kind: 'navigation',
              method: 'NAVIGATE',
              url: cleanUrl(dest && dest.url),
              status: 0,
              failed: false,
              durationMs: 0,
              navigationType: clip(String((ev && ev.navigationType) || ''), 40),
            });
          } catch (e) {}
        });
      }
    } catch (e) {}
    try {
      var historyMethods = ['pushState', 'replaceState'];
      for (var hi = 0; hi < historyMethods.length; hi++) {
        (function (method) {
          var orig = history[method];
          if (typeof orig !== 'function') return;
          history[method] = function (state, title, url) {
            var result = orig.apply(this, arguments);
            try {
              if (url !== undefined && url !== null && String(url) !== '') {
                push(networkList, {
                  id: ++seq,
                  ts: Date.now(),
                  kind: 'navigation',
                  method: method === 'pushState' ? 'PUSH' : 'REPLACE',
                  url: cleanUrl(String(url)),
                  status: 200,
                  failed: false,
                  durationMs: 0,
                });
              }
            } catch (e) {}
            return result;
          };
        })(historyMethods[hi]);
      }
    } catch (e) {}

    // 资源加载耗时（PerformanceObserver 只报已落地的资源；fetch/xhr/beacon 已有专门记录，跳过避免重复）。
    try {
      if (typeof PerformanceObserver === 'function' && typeof performance !== 'undefined') {
        var seenResources = {};
        var resourceObserver = new PerformanceObserver(function (list) {
          try {
            var entries = list.getEntries() || [];
            for (var i = 0; i < entries.length; i++) {
              var e = entries[i];
              var type = String(e.initiatorType || '');
              if (type === 'fetch' || type === 'xmlhttprequest' || type === 'beacon') continue;
              var rs = Number(e.responseStatus) || 0;
              var encoded = Number(e.encodedBodySize) || 0;
              var decoded = Number(e.decodedBodySize) || 0;
              if (rs === 0 && encoded === 0 && decoded === 0) continue;
              var key = String(e.name || '') + '|' + Math.round(Number(e.startTime) || 0);
              if (seenResources[key]) continue;
              seenResources[key] = true;
              var ts = (performance.timeOrigin ? Number(performance.timeOrigin) : Date.now()) + (Number(e.startTime) || 0);
              push(networkList, {
                id: ++seq,
                ts: Math.round(ts),
                kind: 'resource',
                method: 'GET',
                url: cleanUrl(e.name),
                status: rs || 200,
                failed: rs >= 400,
                error: rs >= 400 ? 'http-' + rs : '',
                durationMs: Math.round(Number(e.duration) || 0),
                initiator: clip(type, 40),
                transferSize: Number(e.transferSize) || 0,
                encodedBodySize: encoded,
              });
            }
          } catch (e) {}
        });
        resourceObserver.observe({ entryTypes: ['resource'] });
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
          bodies: captureBodies,
          url: String(location.href || ''),
        };
      },
      setBodyCapture: function (flag) {
        captureBodies = !!flag;
        return { ok: true, bodies: captureBodies };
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