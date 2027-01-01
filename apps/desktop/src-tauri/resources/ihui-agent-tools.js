// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 内置浏览器 AI 定位与页面动作辅助层（WebView2 initialization_script）。
 * 与 @ihui/dom-actions 的页内核共存：
 * - 句柄(ref) 一律交给 __ihuiPageApiV1.api（唯一真相源），这里不重造句柄表；
 * - CSS / XPath / 文本 / 角色 / label / placeholder / 坐标 作为兼容定位与兜底定位；
 * - 只返回纯数据，所有 DOM 操作都在调用当刻重新解析并滚动到可见后量坐标。
 */
(function () {
  try {
    if (window.top !== window) __ihuiFrameAssist = true;
    if (__ihuiAgentTools) return;
    // 原生 drop 到达时间戳：跨框架拖拽 CDP 结束后若目标框架最近 600ms 内已收到真实 drop，
    // 就不再补发合成 drop(避免同一落点被投放两次)；否则用合成 drop 完成跨进程投放。
    try {
      window.__ihuiNativeDropAt = 0;
      window.__ihuiTrustedDropAt = 0;
      window.addEventListener('drop', function (e) { try { window.__ihuiNativeDropAt = Date.now(); if (e && e.isTrusted) window.__ihuiTrustedDropAt = Date.now(); } catch (e2) {} }, true);
    } catch (e) {}

    // 跨域框架几何桥：子框架 announce 后，父框架通过 postMessage 的 event.source
    // 认领对应的 iframe 元素（跨域也能比较 contentWindow 引用），再按需量取矩形。
    var FRAME_CHILDREN = {};
    try { __ihuiFrameChildEls = FRAME_CHILDREN; } catch (e) {}
    try {
      window.addEventListener('message', function (ev) {
        var d = ev.data;
        if (!d || typeof d !== 'object' || !d.__ihuiFrameRegister) return;
        var fid = String(d.__ihuiFrameRegister);
        try {
          var list = document.querySelectorAll('iframe,frame');
          for (var i = 0; i < list.length; i++) {
            if (list[i].contentWindow === ev.source) { FRAME_CHILDREN[fid] = list[i]; break; }
          }
        } catch (e) {}
      });
    } catch (e) {}
    try {
      __ihuiFrameAnnounce = function (fid) {
        __ihuiFrameFid = String(fid);
        try { if (window.parent !== window) window.parent.postMessage({ __ihuiFrameRegister: String(fid) }, '*'); } catch (e) {}
        return { ok: true };
      };
      __ihuiFrameRectOf = function (fid) {
        fid = String(fid);
        if (String(__ihuiFrameFid || '') === fid) {
          return { ok: true, self: true, x: 0, y: 0, w: window.innerWidth, h: window.innerHeight, scrollX: window.scrollX || 0, scrollY: window.scrollY || 0, vw: window.innerWidth, vh: window.innerHeight };
        }
        var el = FRAME_CHILDREN[fid];
        if (!el || !el.isConnected) return { ok: false, code: 'FRAME_NOT_REGISTERED' };
        var r = el.getBoundingClientRect();
        var cs = window.getComputedStyle(el);
        var bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;
        var br = parseFloat(cs.borderRightWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
        var pl = parseFloat(cs.paddingLeft) || 0, pt = parseFloat(cs.paddingTop) || 0;
        var pr = parseFloat(cs.paddingRight) || 0, pb = parseFloat(cs.paddingBottom) || 0;
        return {
          ok: true,
          x: r.left + bl + pl,
          y: r.top + bt + pt,
          w: Math.max(0, r.width - bl - br - pl - pr),
          h: Math.max(0, r.height - bt - bb - pt - pb),
          scrollX: window.scrollX || 0,
          scrollY: window.scrollY || 0,
          vw: window.innerWidth,
          vh: window.innerHeight
        };
      };
    } catch (e) {}

    var INTERACTIVE = 'a[href],button,input,textarea,select,summary,iframe,audio[controls],video[controls],[contenteditable=""],[contenteditable="true"],[role="button"],[role="link"],[role="checkbox"],[role="radio"],[role="switch"],[role="tab"],[role="menuitem"],[role="option"],[role="textbox"],[role="combobox"],[tabindex]:not([tabindex="-1"])';

    function pageApi() {
      try {
        var holder = __ihuiPageApiV1;
        return holder && holder.schema === 1 ? holder.api : null;
      } catch (e) {
        return null;
      }
    }

    function collapse(value) {
      return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    }

    function clip(value, max) {
      var text = collapse(value);
      return text.length > max ? text.slice(0, Math.max(1, max - 1)) + '…' : text;
    }

    function redactValue(el, raw) {
      try {
        var tag = String(el.tagName || '').toLowerCase();
        if (tag !== 'input' && tag !== 'textarea') return raw;
        var ty = String((el.getAttribute && el.getAttribute('type')) || '').toLowerCase();
        var ac = String((el.getAttribute && el.getAttribute('autocomplete')) || '').toLowerCase();
        var nm = String((el.getAttribute && el.getAttribute('name')) || '').toLowerCase();
        if (ty === 'password') return raw ? '••••' : '';
        if (/cc-number|cc-csc|cc-exp|one-time-code|current-password|new-password/.test(ac)) return '••••';
        if (/(^|[-_])(password|passwd|pwd|cvv|cvc)([-_]|$)/.test(nm)) return '••••';
      } catch (e) {}
      return raw;
    }

    function isVisible(el) {
      try {
        if (!el || !el.getBoundingClientRect) return false;
        var r = el.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0)) return false;
        var view = (el.ownerDocument && el.ownerDocument.defaultView) || window;
        var cs = view.getComputedStyle(el);
        if (!cs || cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false;
        return true;
      } catch (e) {
        return false;
      }
    }

    function rectOf(el) {
      try {
        var box = el.getBoundingClientRect();
        var x = box.left;
        var y = box.top;
        var view = el.ownerDocument && el.ownerDocument.defaultView;
        var guard = 0;
        while (view && view !== window && guard < 10) {
          var owner = view.frameElement;
          if (!owner) break;
          var ob = owner.getBoundingClientRect();
          x += ob.left;
          y += ob.top;
          view = owner.ownerDocument && owner.ownerDocument.defaultView;
          guard += 1;
        }
        return { x: Math.round(x), y: Math.round(y), w: Math.round(Math.max(box.width, 0)), h: Math.round(Math.max(box.height, 0)) };
      } catch (e) {
        return { x: 0, y: 0, w: 0, h: 0 };
      }
    }

    function composedContains(ancestor, node) {
      var cur = node;
      var guard = 0;
      while (cur && guard < 60) {
        if (cur === ancestor) return true;
        cur = cur.parentNode || cur.host || null;
        guard += 1;
      }
      return false;
    }

    function topFrameOwner(el) {
      var top = el;
      var guard = 0;
      while (top && top.ownerDocument && top.ownerDocument.defaultView && top.ownerDocument.defaultView.frameElement && guard < 10) {
        top = top.ownerDocument.defaultView.frameElement;
        guard += 1;
      }
      return top;
    }

    function textOf(el) {
      try {
        if (!el) return '';
        var tag = String(el.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea') return String(el.value || '');
        if (tag === 'select') return String(el.value || '');
        return String(el.innerText != null ? el.innerText : el.textContent || '');
      } catch (e) {
        return '';
      }
    }

    function valueOf(el) {
      try {
        if (!el || !('value' in el) || el.value == null) return undefined;
        if (Array.isArray(el.value)) return el.value.map(function (v) { return clip(v, 80); });
        return clip(redactValue(el, String(el.value)), 300);
      } catch (e) {
        return undefined;
      }
    }

    function roleOf(el) {
      try {
        var explicit = el.getAttribute && el.getAttribute('role');
        if (explicit) return String(explicit).toLowerCase().split(/\s+/)[0] || 'generic';
        var tag = String(el.tagName || '').toLowerCase();
        if (tag === 'a') return el.hasAttribute('href') ? 'link' : 'generic';
        if (tag === 'button' || tag === 'summary') return 'button';
        if (tag === 'textarea') return 'textbox';
        if (tag === 'select') return el.multiple ? 'listbox' : 'combobox';
        if (tag === 'img') return 'img';
        if (tag === 'iframe') return 'iframe';
        if (/^h[1-6]$/.test(tag)) return 'heading';
        if (tag === 'input') {
          var ty = String(el.getAttribute('type') || 'text').toLowerCase();
          if (ty === 'checkbox') return 'checkbox';
          if (ty === 'radio') return 'radio';
          if (ty === 'button' || ty === 'submit' || ty === 'reset' || ty === 'image') return 'button';
          if (ty === 'range') return 'slider';
          if (ty === 'file') return 'button';
          if (ty === 'hidden') return 'generic';
          return 'textbox';
        }
        return 'generic';
      } catch (e) {
        return 'generic';
      }
    }

    function labelTextOf(el) {
      var parts = [];
      try {
        var aria = el.getAttribute && el.getAttribute('aria-label');
        if (aria) parts.push(aria);
        var by = el.getAttribute && el.getAttribute('aria-labelledby');
        if (by) {
          var doc = el.ownerDocument || document;
          by.split(/\s+/).forEach(function (id) {
            var refEl = doc.getElementById(id);
            if (refEl) parts.push(refEl.innerText || refEl.textContent || '');
          });
        }
        var id = el.id;
        if (id) {
          var doc2 = el.ownerDocument || document;
          var labels = doc2.querySelectorAll ? doc2.querySelectorAll('label[for="' + String(id).replace(/"/g, '\\"') + '"]') : [];
          for (var i = 0; i < labels.length; i++) parts.push(labels[i].innerText || labels[i].textContent || '');
        }
        var parent = el.parentElement;
        if (parent && parent.tagName && String(parent.tagName).toLowerCase() === 'label') {
          parts.push(parent.innerText || parent.textContent || '');
        }
      } catch (e) {}
      return collapse(parts.join(' '));
    }

    function nameOf(el) {
      var label = labelTextOf(el);
      if (label) return label;
      try {
        var tag = String(el.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea') {
          if (el.getAttribute('placeholder')) return collapse(el.getAttribute('placeholder'));
          if (el.getAttribute('title')) return collapse(el.getAttribute('title'));
          if (el.value) return clip(redactValue(el, el.value), 120);
        }
        if (tag === 'img') return collapse(el.getAttribute('alt') || el.getAttribute('title') || '');
      } catch (e) {}
      return clip(textOf(el), 120);
    }

    function deepQueryAll(root, selector, out, depth) {
      if (!root || (depth || 0) > 8) return;
      try {
        var direct = root.querySelectorAll(selector);
        for (var i = 0; i < direct.length; i++) out.push(direct[i]);
      } catch (e) {
        throw e;
      }
      try {
        var all = root.querySelectorAll('iframe,frame');
        for (var f = 0; f < all.length; f++) {
          try {
            var doc = all[f].contentDocument;
            if (doc) deepQueryAll(doc, selector, out, (depth || 0) + 1);
          } catch (e2) {}
        }
      } catch (e3) {}
      try {
        var nodes = root.querySelectorAll('*');
        for (var j = 0; j < nodes.length; j++) {
          var shadow = nodes[j].shadowRoot;
          if (shadow) deepQueryAll(shadow, selector, out, (depth || 0) + 1);
        }
      } catch (e4) {}
    }

    function allElements() {
      var out = [];
      function walk(root, depth) {
        if (!root || depth > 8) return;
        try {
          var nodes = root.querySelectorAll('*');
          for (var i = 0; i < nodes.length && out.length < 20000; i++) {
            out.push(nodes[i]);
            if (nodes[i].shadowRoot) walk(nodes[i].shadowRoot, depth + 1);
            if (nodes[i].tagName && String(nodes[i].tagName).toLowerCase() === 'iframe') {
              try {
                if (nodes[i].contentDocument) walk(nodes[i].contentDocument, depth + 1);
              } catch (e) {}
            }
          }
        } catch (e) {}
      }
      walk(document, 0);
      return out;
    }

    function matchText(actual, wanted, exact) {
      var a = collapse(actual).toLowerCase();
      var w = collapse(wanted).toLowerCase();
      if (!w) return false;
      return exact ? a === w : a.indexOf(w) >= 0;
    }

    function hasLocator(spec) {
      if (!spec) return false;
      return !!(spec.ref || spec.selector || spec.xpath || spec.textMatch || spec.role || spec.label || spec.placeholder || spec.title || spec.alt ||
        (Number.isFinite(Number(spec.x)) && Number.isFinite(Number(spec.y)) && spec.x !== undefined && spec.y !== undefined));
    }

    // 纯坐标定位：只给 x/y 时按用户落点精确操作（不滚动、不吸附元素中心），用于画布/地图/PDF/封闭 Shadow DOM。
    function isPurePoint(spec) {
      if (!spec || spec.x === undefined || spec.y === undefined) return false;
      return !(spec.ref || spec.selector || spec.xpath || spec.textMatch || spec.role || spec.label || spec.placeholder || spec.title || spec.alt);
    }

    function fail(code, error, extra) {
      var out = { ok: false, code: code, error: error };
      if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) out[k] = extra[k];
      return out;
    }

    function resolve(spec) {
      spec = spec || {};
      var api = pageApi();
      if (spec.ref) {
        if (!api) return fail('PAGE_API_UNAVAILABLE', '页内核未安装，请刷新页面后重试');
        var inspected = api.inspect(spec.ref, []);
        if (!inspected || !inspected.ok) {
          var code = (inspected && inspected.errorCode) || 'HANDLE_STALE';
          return fail(code, (inspected && inspected.error) || '句柄已失效，请重新调用 snapshot 获取新 ref', { ref: spec.ref });
        }
        var refEl = api.element(spec.ref);
        if (!refEl) return fail('HANDLE_STALE', '句柄已失效，请重新调用 snapshot 获取新 ref', { ref: spec.ref });
        return { ok: true, el: refEl, via: 'ref' };
      }
      if (spec.selector) {
        var sel = String(spec.selector);
        var list = [];
        try {
          deepQueryAll(document, sel, list, 0);
        } catch (e) {
          return fail('PARAM_INVALID', 'CSS 选择器语法错误: ' + sel);
        }
        if (list.length > 0) return { ok: true, el: list[0], via: 'selector' };
        return fail('ELEMENT_NOT_FOUND', '未找到匹配选择器的元素: ' + sel, { selector: sel });
      }
      if (spec.xpath) {
        try {
          var xr = document.evaluate(String(spec.xpath), document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
          if (xr && xr.singleNodeValue && xr.singleNodeValue.nodeType === 1) return { ok: true, el: xr.singleNodeValue, via: 'xpath' };
        } catch (e) {
          return fail('PARAM_INVALID', 'XPath 语法错误或不可用');
        }
        return fail('ELEMENT_NOT_FOUND', 'XPath 未匹配到元素', { xpath: spec.xpath });
      }
      if (spec.role || spec.roleName || spec.label || spec.placeholder || spec.title || spec.alt || spec.textMatch) {
        var nodes = allElements();
        var visible = [];
        for (var i = 0; i < nodes.length; i++) {
          var el = nodes[i];
          if (el.closest && el.closest('[id^="__ihui_"]')) continue;
          if (!isVisible(el)) continue;
          if (spec.role && roleOf(el) !== String(spec.role).toLowerCase()) continue;
          if (spec.roleName && !matchText(nameOf(el), spec.roleName, spec.exact === true)) continue;
          if (spec.label && !matchText(labelTextOf(el), spec.label, spec.exact === true)) continue;
          if (spec.placeholder) {
            var ph = el.getAttribute && el.getAttribute('placeholder');
            if (!matchText(ph || '', spec.placeholder, spec.exact === true)) continue;
          }
          if (spec.title) {
            var tt = el.getAttribute && el.getAttribute('title');
            if (!matchText(tt || '', spec.title, spec.exact === true)) continue;
          }
          if (spec.alt) {
            var alt = el.getAttribute && el.getAttribute('alt');
            if (!matchText(alt || '', spec.alt, spec.exact === true)) continue;
          }
          if (spec.textMatch) {
            var txt = textOf(el);
            if (!matchText(txt, spec.textMatch, spec.exact === true)) continue;
          }
          visible.push(el);
        }
        if (visible.length === 0) {
          return fail('ELEMENT_NOT_FOUND', '未找到匹配的可见元素', { locator: compactSpec(spec) });
        }
        // 文本定位优先选「命中文本最短的最深元素」；可交互节点加优先。
        if (spec.textMatch) {
          var best = visible[0];
          var bestScore = -1e9;
          for (var j = 0; j < visible.length; j++) {
            var cand = visible[j];
            var tlen = collapse(textOf(cand)).length;
            var score = -tlen;
            if (cand.closest && cand.closest(INTERACTIVE)) score += 80;
            try { if (cand.getAttribute && cand.getAttribute('role')) score += 10; } catch (e) {}
            if (score > bestScore) {
              bestScore = score;
              best = cand;
            }
          }
          // 命中容器时若内部有唯一可交互后代，交给更具体的那个
          try {
            var inner = best.querySelectorAll ? best.querySelectorAll(INTERACTIVE) : [];
            if (inner.length === 1) best = inner[0];
          } catch (e) {}
          return { ok: true, el: best, via: 'text' };
        }
        return { ok: true, el: visible[0], via: 'semantic' };
      }
      if (spec.x !== undefined && spec.y !== undefined) {
        var px = Number(spec.x);
        var py = Number(spec.y);
        if (!Number.isFinite(px) || !Number.isFinite(py)) return fail('PARAM_INVALID', '坐标必须是数字');
        if (px < 0 || py < 0 || px > window.innerWidth || py > window.innerHeight) return fail('COORD_OUT_OF_BOUNDS', '坐标不在视口内');
        var hit = document.elementFromPoint(px, py);
        if (!hit) return fail('NO_ELEMENT_AT_POINT', '该坐标没有元素');
        return { ok: true, el: hit, via: 'coord' };
      }
      return fail('PARAM_INVALID', '缺少定位条件：可用 ref、selector、xpath、textMatch、role+roleName、label、placeholder、title、alt 或 x/y 坐标');
    }

    function compactSpec(spec) {
      var out = {};
      ['ref', 'selector', 'xpath', 'textMatch', 'role', 'roleName', 'label', 'placeholder', 'title', 'alt', 'x', 'y', 'exact'].forEach(function (k) {
        if (spec && spec[k] !== undefined) out[k] = spec[k];
      });
      return out;
    }

    function metaOf(el) {
      var rect = rectOf(el);
      var out = {
        tag: String(el.tagName || '').toLowerCase(),
        role: roleOf(el),
        name: clip(nameOf(el), 200),
        text: clip(redactValue(el, textOf(el)), 240),
        rect: rect,
        visible: isVisible(el),
        inViewport: rect.y + rect.h > 0 && rect.y < window.innerHeight && rect.x + rect.w > 0 && rect.x < window.innerWidth,
      };
      try { if (el.id) out.id = clip(el.id, 100); } catch (e) {}
      if (typeof el.checked === 'boolean') out.checked = el.checked;
      if (typeof el.disabled === 'boolean') out.disabled = el.disabled;
      if (el.getAttribute && el.getAttribute('aria-disabled') === 'true') out.disabled = true;
      var val = valueOf(el);
      if (val !== undefined) out.value = val;
      return out;
    }

    function sensitiveOf(el) {
      try {
        var tg = String(el.tagName || '').toUpperCase();
        var ty = String((el.getAttribute && el.getAttribute('type')) || '').toLowerCase();
        var label = String(el.innerText || el.value || el.getAttribute('aria-label') || '').slice(0, 120);
        var formText = el.form ? String(el.form.innerText || '').slice(0, 400) : '';
        return (tg === 'INPUT' && (ty === 'password' || ty === 'file'))
          || /提交|保存|发布|支付|付款|下单|购买|发送|上传|确认|授权|删除/.test(label)
          || /支付|付款|下单/.test(formText);
      } catch (e) {
        return false;
      }
    }

    function prepare(spec, opts) {
      opts = opts || {};
      var found = resolve(spec);
      if (!found.ok) return found;
      var el = found.el;
      if (el.disabled === true || (el.getAttribute && el.getAttribute('aria-disabled') === 'true')) {
        return fail('ELEMENT_DISABLED', '目标元素处于禁用状态', { meta: metaOf(el) });
      }
      var api = pageApi();
      if (spec && spec.ref && api) {
        var rr = api.resolve(spec.ref);
        if (!rr || !rr.ok) return fail((rr && rr.errorCode) || 'HANDLE_STALE', (rr && rr.error) || '句柄解析失败', { ref: spec.ref });
      } else if (spec && spec.x !== undefined && spec.y !== undefined) {
        // 坐标点击不滚动、不改写用户给的落点
      } else {
        try { el.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' }); } catch (e) {
          try { el.scrollIntoView(); } catch (e2) {}
        }
      }
      var rect = rectOf(el);
      if (spec && spec.x !== undefined && spec.y !== undefined) {
        var px = Number(spec.x), py = Number(spec.y);
        if (!Number.isFinite(px) || !Number.isFinite(py)) return fail('PARAM_INVALID', '坐标必须是数字');
        return { ok: true, x: px, y: py, meta: metaOf(el), sensitive: sensitiveOf(el), occluded: false, via: 'coord', scroll: { x: window.scrollX, y: window.scrollY } };
      }
      if (!(rect.w > 0 && rect.h > 0)) return fail('ELEMENT_NOT_VISIBLE', '目标元素没有可点击矩形（可能被隐藏或折叠）', { meta: metaOf(el) });
      var cx = rect.x + rect.w / 2;
      var cy = rect.y + rect.h / 2;
      if (cx < 0 || cy < 0 || cx > window.innerWidth || cy > window.innerHeight) {
        return fail('ELEMENT_NOT_VISIBLE', '目标元素滚动后仍不在视口内', { meta: metaOf(el) });
      }
      var occluder = null;
      try {
        // AI 自己的操作锁罩(__ihui_agent_shield)在 AI operating 期间 pointer-events:auto,
        // 真正发鼠标键前 cdp_* 会 set_busy 放行；命中检测必须把它当透明层跳过，
        // 否则 click/hover/drag 的 prepare 会把锁罩当成遮挡层误报 ELEMENT_OCCLUDED
        // （2026-12-27 真机自检撞到：页面按钮全被自己的锁罩判成"被遮挡"）。
        var hits = (typeof document.elementsFromPoint === 'function')
          ? (document.elementsFromPoint(cx, cy) || [])
          : [];
        var hit = null;
        for (var hi = 0; hi < hits.length; hi++) {
          var cand = hits[hi];
          if (!cand) continue;
          var cid = cand.id ? String(cand.id) : '';
          if (cid === '__ihui_agent_shield' || cid === '__ihui_agent_cursor') continue;
          hit = cand;
          break;
        }
        if (!hits.length) {
          hit = document.elementFromPoint(cx, cy);
          if (hit && (hit.id === '__ihui_agent_shield' || hit.id === '__ihui_agent_cursor')) hit = null;
        }
        var top = topFrameOwner(el);
        if (hit && !(composedContains(el, hit) || composedContains(hit, el) || hit === top)) {
          occluder = { tag: String(hit.tagName || '').toLowerCase(), id: hit.id ? String(hit.id).slice(0, 60) : undefined, cls: typeof hit.className === 'string' ? hit.className.slice(0, 80) : undefined };
        }
      } catch (e) {}
      if (occluder && opts.force !== true) {
        return fail('ELEMENT_OCCLUDED', '目标元素被其它元素遮挡（可传 force=true 强制点击或先关闭遮挡层）', { occluder: occluder, meta: metaOf(el), x: cx, y: cy });
      }
      return {
        ok: true,
        x: cx,
        y: cy,
        meta: metaOf(el),
        sensitive: sensitiveOf(el),
        occluded: !!occluder,
        via: found.via,
        scroll: { x: window.scrollX, y: window.scrollY },
      };
    }

    function pointerSequence(el, x, y, button, mods) {
      var base = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: button || 0,
        ctrlKey: !!(mods && mods.ctrl), shiftKey: !!(mods && mods.shift), altKey: !!(mods && mods.alt), metaKey: !!(mods && mods.meta) };
      function make(type, extra) {
        var init = {};
        for (var k in base) init[k] = base[k];
        if (extra) for (var j in extra) init[j] = extra[j];
        if (type.indexOf('pointer') === 0 && typeof PointerEvent !== 'undefined') {
          init.pointerId = 1;
          init.pointerType = 'mouse';
          init.isPrimary = true;
          return new PointerEvent(type, init);
        }
        return new MouseEvent(type, init);
      }
      ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach(function (t) {
        try { el.dispatchEvent(make(t)); } catch (e) {}
      });
    }

    function clickSynthetic(spec, opts) {
      opts = opts || {};
      var found = resolve(spec);
      if (!found.ok) return found;
      var el = found.el;
      if (el.disabled === true || (el.getAttribute && el.getAttribute('aria-disabled') === 'true')) {
        return fail('ELEMENT_DISABLED', '目标元素处于禁用状态', { selector: spec && spec.selector, ref: spec && spec.ref, meta: metaOf(el) });
      }
      if (!opts.noScroll) {
        try { el.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' }); } catch (e) { try { el.scrollIntoView(); } catch (e2) {} }
      }
      var rect = rectOf(el);
      var cx = opts.x !== undefined ? Number(opts.x) : rect.x + rect.w / 2;
      var cy = opts.y !== undefined ? Number(opts.y) : rect.y + rect.h / 2;
      var button = opts.button === 'right' ? 2 : opts.button === 'middle' ? 1 : 0;
      var count = Math.max(1, Math.min(3, Number(opts.clickCount) || 1));
      var mods = opts.modifiers || {};
      try { if (typeof el.focus === 'function') el.focus(); } catch (e) {}
      if (button === 2) {
        try {
          var ctx = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window, clientX: cx, clientY: cy, button: 2 });
          el.dispatchEvent(ctx);
        } catch (e) {}
      } else {
        for (var i = 0; i < count; i++) {
          pointerSequence(el, cx, cy, button, mods);
          try { if (typeof el.click === 'function') el.click(); else el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: cx, clientY: cy, button: 0 })); } catch (e) {}
        }
        if (count >= 2) {
          try { el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window, clientX: cx, clientY: cy, button: 0 })); } catch (e) {}
        }
      }
      return { ok: true, selector: spec && spec.selector, ref: spec && spec.ref, x: cx, y: cy, clickCount: count, button: opts.button || 'left', meta: metaOf(el), url: location.href, sensitive: sensitiveOf(el) };
    }

    function nativeSet(el, value) {
      var tag = String(el.tagName || '').toUpperCase();
      var proto = tag === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      var desc = Object.getOwnPropertyDescriptor(proto, 'value');
      if (!desc || !desc.set) return false;
      try { if (el._valueTracker && el._valueTracker.setValue) el._valueTracker.setValue(''); } catch (e) {}
      desc.set.call(el, value);
      return true;
    }

    function typeInto(spec, opts) {
      opts = opts || {};
      var found = resolve(spec);
      if (!found.ok) return found;
      var el = found.el;
      if (el.disabled === true) return fail('ELEMENT_DISABLED', '目标输入框处于禁用状态', { meta: metaOf(el) });
      var tag = String(el.tagName || '').toUpperCase();
      if (tag === 'INPUT') {
        var ty = String(el.getAttribute('type') || 'text').toLowerCase();
        if (ty === 'file') return fail('NOT_AN_INPUT', '文件选择框请用 upload_file 动作，不要用 type');
        if (ty === 'checkbox' || ty === 'radio') {
          var next = typeof opts.checked === 'boolean' ? opts.checked : (opts.text === 'false' ? false : true);
          el.checked = next;
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
          return { ok: true, meta: metaOf(el), checked: el.checked };
        }
      }
      var editable = tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
      if (!editable) return fail('NOT_AN_INPUT', '目标不是可输入的输入框/文本域/富文本编辑器', { meta: metaOf(el) });
      try { el.focus(); } catch (e) {}
      var text = String(opts.text == null ? '' : opts.text);
      var clear = opts.clear !== false;
      if (el.isContentEditable) {
        if (clear) el.textContent = '';
        var okExec = false;
        try { okExec = document.execCommand('insertText', false, text); } catch (e) {}
        if (!okExec) el.textContent = (clear ? '' : el.textContent || '') + text;
      } else {
        var nextVal = clear ? text : String(el.value || '') + text;
        if (!nativeSet(el, nextVal)) {
          el.value = nextVal;
        }
        try { el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text })); } catch (e) { el.dispatchEvent(new Event('input', { bubbles: true })); }
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
      var raw = String(el.value != null ? el.value : textOf(el)).slice(0, 500);
      return { ok: true, selector: spec && spec.selector, ref: spec && spec.ref, value: clip(redactValue(el, raw), 300), sensitive: sensitiveOf(el), meta: metaOf(el) };
    }

    function readInput(spec) {
      var found = resolve(spec);
      if (!found.ok) return found;
      var el = found.el;
      var tag = String(el.tagName || '').toUpperCase();
      var ty = tag === 'INPUT' ? String(el.getAttribute('type') || 'text').toLowerCase() : '';
      var editable = tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable === true;
      var raw = String(el.value != null ? el.value : textOf(el)).slice(0, 500);
      return {
        ok: true,
        editable: editable,
        inputType: tag === 'INPUT' ? ty : tag === 'TEXTAREA' ? 'textarea' : el.isContentEditable ? 'contenteditable' : tag.toLowerCase(),
        checkable: tag === 'INPUT' && (ty === 'checkbox' || ty === 'radio'),
        fileInput: tag === 'INPUT' && ty === 'file',
        checked: el.checked === true,
        disabled: el.disabled === true || !!(el.getAttribute && el.getAttribute('aria-disabled') === 'true'),
        selector: spec && spec.selector,
        ref: spec && spec.ref,
        value: clip(redactValue(el, raw), 300),
        sensitive: sensitiveOf(el),
        meta: metaOf(el),
      };
    }

    function selectOption(spec, opts) {
      opts = opts || {};
      var found = resolve(spec);
      if (!found.ok) return found;
      var el = found.el;
      if (String(el.tagName || '').toLowerCase() !== 'select') {
        return fail('TARGET_NOT_SELECTABLE', '目标不是原生 <select>；自定义下拉请用 snapshot 找到选项后 click', { meta: metaOf(el) });
      }
      var select = el;
      var wantedRaw = opts.value !== undefined ? opts.value : opts.label !== undefined ? opts.label : opts.text;
      var wanted = wantedRaw === undefined || wantedRaw === null ? '' : collapse(wantedRaw);
      var values = Array.isArray(opts.values) ? opts.values.map(String).filter(function (v) { return v !== ''; }) : [];
      var matched = null;
      for (var i = 0; i < select.options.length; i++) {
        var option = select.options[i];
        var label = collapse(option.text);
        if ((wanted !== '' && (option.value === wanted || label === wanted || option.value.toLowerCase() === wanted.toLowerCase() || label.toLowerCase() === wanted.toLowerCase()))
          || values.indexOf(option.value) >= 0 || values.indexOf(label) >= 0) {
          matched = option;
          break;
        }
      }
      if (!matched && typeof opts.index === 'number' && select.options[opts.index]) matched = select.options[opts.index];
      if (!matched) return fail('ELEMENT_NOT_FOUND', '未找到该下拉选项：' + (wanted || values.join(',')), { options: Array.prototype.map.call(select.options, function (o) { return { value: o.value, label: clip(o.text, 80) }; }).slice(0, 60) });
      if (select.multiple) {
        var selected = [];
        for (var k = 0; k < select.options.length; k++) {
          var opt = select.options[k];
          var optLabel = collapse(opt.text);
          opt.selected = opt === matched || values.indexOf(opt.value) >= 0 || values.indexOf(optLabel) >= 0;
          if (opt.selected) selected.push(opt.value);
        }
        select.dispatchEvent(new Event('input', { bubbles: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));
        return { ok: true, selected: selected, label: clip(matched.text, 120), meta: metaOf(select) };
      }
      select.value = matched.value;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return { ok: true, selected: matched.value, label: clip(matched.text, 120), index: matched.index, meta: metaOf(select) };
    }

    function hoverSynthetic(spec) {
      var found = resolve(spec);
      if (!found.ok) return found;
      var el = found.el;
      try { el.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' }); } catch (e) {}
      var r = rectOf(el);
      var cx = r.x + r.w / 2;
      var cy = r.y + r.h / 2;
      ['pointerover', 'pointerenter', 'mouseover', 'mouseenter', 'pointermove', 'mousemove'].forEach(function (t) {
        try {
          if (t.indexOf('pointer') === 0 && typeof PointerEvent !== 'undefined') {
            el.dispatchEvent(new PointerEvent(t, { bubbles: t !== 'pointerenter', cancelable: true, view: window, clientX: cx, clientY: cy, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
          } else {
            el.dispatchEvent(new MouseEvent(t, { bubbles: t !== 'mouseenter', cancelable: true, view: window, clientX: cx, clientY: cy }));
          }
        } catch (e) {}
      });
      return { ok: true, x: cx, y: cy, meta: metaOf(el), synthetic: true };
    }

    function inspectLocator(spec, attrs) {
      if (spec && spec.ref) {
        var api = pageApi();
        if (!api) return fail('PAGE_API_UNAVAILABLE', '页内核未安装，请刷新页面后重试');
        return api.inspect(spec.ref, attrs || []);
      }
      var found = resolve(spec);
      if (!found.ok) return found;
      var el = found.el;
      var detail = metaOf(el);
      detail.attrs = {};
      var names = Array.isArray(attrs) ? attrs.slice(0, 30) : [];
      for (var i = 0; i < names.length; i++) {
        var name = String(names[i] || '').trim().toLowerCase();
        if (!/^[a-z][a-z0-9_:-]{0,39}$/.test(name)) continue;
        var v = el.getAttribute ? el.getAttribute(name) : null;
        if (v == null) continue;
        if (String(v).indexOf('javascript:') === 0) v = 'javascript:';
        detail.attrs[name] = clip(redactValue(el, String(v)), 300);
      }
      if (el.multiple === true) detail.multiple = true;
      if (el.selected === true) detail.selected = true;
      if (el.getAttribute && el.getAttribute('aria-checked') != null) detail.ariaChecked = el.getAttribute('aria-checked');
      return { ok: true, dispatched: false, detail: detail };
    }

    function focusLocator(spec, opts) {
      opts = opts || {};
      var found = resolve(spec);
      if (!found.ok) return found;
      var el = found.el;
      if (!opts.noScroll) {
        try { el.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' }); } catch (e) { try { el.scrollIntoView(); } catch (e2) {} }
      }
      try { if (typeof el.focus === 'function') el.focus(); } catch (e) {}
      var active = document.activeElement === el || el.contains(document.activeElement);
      return { ok: true, focused: active, meta: metaOf(el) };
    }

    function keySynthetic(spec, opts) {
      opts = opts || {};
      var target = document.activeElement || document.body;
      if (spec && hasLocator(spec)) {
        var found = resolve(spec);
        if (!found.ok) return found;
        target = found.el;
      }
      var key = String(opts.key || '');
      if (!key) return fail('PARAM_INVALID', '缺少 key');
      try { if (typeof target.focus === 'function') target.focus(); } catch (e) {}
      var code = String(opts.code || key);
      var keyCode = Number(opts.keyCode) || (key === 'Enter' ? 13 : key === 'Escape' ? 27 : key === 'Tab' ? 9 : key === ' ' ? 32 : key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0);
      var init = { bubbles: true, cancelable: true, key: key, code: code, keyCode: keyCode, which: keyCode,
        ctrlKey: !!opts.ctrl, shiftKey: !!opts.shift, altKey: !!opts.alt, metaKey: !!opts.meta };
      ['keydown', 'keypress', 'keyup'].forEach(function (t) {
        try { target.dispatchEvent(new KeyboardEvent(t, init)); } catch (e) {}
      });
      if (key === 'Enter' && target.form && typeof target.form.requestSubmit === 'function') {
        // 合成键盘事件不会触发浏览器默认提交，显式补一次表单提交（避免重复）。
      }
      return { ok: true, key: key, active: metaOf(target), synthetic: true };
    }

    function pageInfo() {
      var loginWall = false;
      var captcha = false;
      var risk = false;
      var message = '';
      try {
        if (/(^|\.)(login|signin|passport|sso|auth)\./.test(location.hostname)
            || /(login|signin|sign_in|passport|\/auth\/|sso)/i.test(location.pathname)) loginWall = true;
        var pwd = null;
        var pwds = document.querySelectorAll('input[type=password]');
        for (var i = 0; i < pwds.length; i++) if (isVisible(pwds[i])) { pwd = pwds[i]; break; }
        if (!loginWall && pwd) loginWall = true;
        var capSelectors = 'iframe[src*="captcha" i],iframe[src*="recaptcha" i],iframe[src*="hcaptcha" i],iframe[src*="turnstile" i],[class*="captcha" i],[id*="captcha" i],[class*="geetest" i],[class*="verify-slider" i],[class*="slider-verify" i]';
        var caps = document.querySelectorAll(capSelectors);
        for (var c = 0; c < caps.length; c++) if (isVisible(caps[c])) { captcha = true; break; }
        var bodyText = String(document.body && document.body.innerText || '').slice(0, 8000);
        var head = String(location.href + ' ' + document.title + ' ' + bodyText).toLowerCase();
        if (!captcha && /(人机验证|安全验证|滑动验证|滑块验证|请完成验证|验证码校验|verify you are human|checking your browser|complete the security check)/i.test(head)) captcha = true;
        if (/(访问异常|操作过于频繁|异常访问|请求被拦截|access denied|request blocked|too many requests)/i.test(head)) risk = true;
        if (captcha && /验证/.test(document.title + bodyText)) message = '页面出现人机/安全验证，需要用户手动完成';
        else if (risk) message = '页面提示访问异常或风控拦截，需要用户手动处理';
        else if (loginWall) message = '页面需要登录，建议 handoff 让用户登录后 resume';
      } catch (e) {}
      var obs = __ihuiAgentObs ? __ihuiAgentObs.read() : null;
      return {
        ok: true,
        url: location.href,
        title: document.title,
        readyState: document.readyState,
        scrollY: window.scrollY,
        scrollX: window.scrollX,
        viewport: { w: window.innerWidth, h: window.innerHeight },
        loginWall: loginWall,
        challenge: { loginWall: loginWall, captcha: captcha, risk: risk, message: message },
        observation: obs ? { pendingRequests: obs.pending, consoleCount: obs.console.length, networkCount: obs.network.length } : null,
      };
    }

    function observeRead(kind, clear, opts) {
      var obs = __ihuiAgentObs;
      if (!obs) return fail('PAGE_API_UNAVAILABLE', '观测脚本尚未安装，请刷新页面后重试');
      if (opts && typeof opts === 'object' && opts.includeBodies === true && typeof obs.setBodyCapture === 'function') {
        obs.setBodyCapture(true);
      }
      var data = obs.read();
      var out = { ok: true, pending: data.pending, frameUrl: data.url || '' };
      if (kind === 'console' || kind === 'all') out.console = data.console;
      if (kind === 'network' || kind === 'all') out.network = data.network;
      if (clear === true || clear === kind) obs.clear(kind === 'all' ? 'all' : kind);
      return out;
    }

    function responseBrief(e) {
      var brief = {
        id: e.id,
        ts: e.ts,
        kind: e.kind,
        method: e.method,
        url: e.url,
        status: e.status,
        failed: e.failed === true,
        durationMs: Number(e.durationMs) || 0,
      };
      if (typeof e.responseBody === 'string') brief.responseBody = e.responseBody;
      if (e.error) brief.error = String(e.error);
      return brief;
    }

    // wait_for_response 的页内探测器:按条件在观测缓冲中查找/等待 HTTP 响应。
    // includeExisting 默认 true:AI 工具调用是顺序的,点击后响应可能已经完成,允许回溯
    // 匹配最近缓冲;需要严格只等新响应时传 includeExisting=false(首轮记录水线,只认之后完成)。
    function responseWaitProbe(params) {
      var obs = __ihuiAgentObs;
      if (!obs) return fail('PAGE_API_UNAVAILABLE', '观测脚本尚未安装，请刷新页面后重试');
      var data;
      try {
        if (typeof obs.setBodyCapture === 'function') obs.setBodyCapture(true);
        data = obs.read();
      } catch (e) {
        return fail('SCRIPT_ERROR', (e && e.message) || String(e));
      }
      if (params._reset === true || typeof __ihuiRespFloor !== 'number') {
        __ihuiRespFloor = params.responseIncludeExisting === false ? Number(data.seq || 0) : -1;
      }
      var urlContains = params.responseUrlContains ? String(params.responseUrlContains) : '';
      var urlRe = null;
      if (params.responseUrlRegex) {
        try { urlRe = new RegExp(String(params.responseUrlRegex)); } catch (e) { return fail('PARAM_INVALID', 'urlRegex 语法错误: ' + ((e && e.message) || e)); }
      }
      var bodyContains = params.responseBodyContains ? String(params.responseBodyContains) : '';
      var bodyRe = null;
      if (params.responseBodyRegex) {
        try { bodyRe = new RegExp(String(params.responseBodyRegex)); } catch (e) { return fail('PARAM_INVALID', 'bodyRegex 语法错误: ' + ((e && e.message) || e)); }
      }
      var wantMethod = params.responseMethod ? String(params.responseMethod).toUpperCase() : '';
      var kindSpec = params.responseKind ? String(params.responseKind).toLowerCase() : 'fetch,xhr';
      var kinds = kindSpec === 'any' ? null : kindSpec.split(',').filter(function (x) { return !!x; });
      var hasExactStatus = typeof params.responseStatus === 'number' && isFinite(params.responseStatus);
      var hasStatusMin = typeof params.responseStatusMin === 'number' && isFinite(params.responseStatusMin);
      var hasStatusMax = typeof params.responseStatusMax === 'number' && isFinite(params.responseStatusMax);
      var wantBody = !!bodyContains || !!bodyRe;
      var list = Array.isArray(data.network) ? data.network : [];
      var candidate = null;
      for (var i = list.length - 1; i >= 0; i--) {
        var e = list[i];
        if (!e || typeof e !== 'object') continue;
        if (Number(e.id || 0) <= __ihuiRespFloor) continue;
        var kind = String(e.kind || '').toLowerCase();
        if (kinds && kinds.indexOf(kind) < 0) continue;
        if (wantMethod && String(e.method || '').toUpperCase() !== wantMethod) continue;
        var url = String(e.url || '');
        if (urlContains && url.indexOf(urlContains) < 0) continue;
        if (urlRe && !urlRe.test(url)) continue;
        var st = Number(e.status || 0);
        if (hasExactStatus && st !== params.responseStatus) continue;
        if (hasStatusMin && st < params.responseStatusMin) continue;
        if (hasStatusMax && st > params.responseStatusMax) continue;
        // 从新到旧找到第一条元数据匹配的响应就定案:若它响应体断言未过,应继续等更新的
        // 响应,而不是回落到更老的旧响应造成误判。
        if (wantBody) {
          var bodyKnown = typeof e.responseBody === 'string';
          var body = bodyKnown ? e.responseBody : '';
          var bodyOk = bodyKnown && (!bodyContains || body.indexOf(bodyContains) >= 0) && (!bodyRe || bodyRe.test(body));
          if (!bodyOk) {
            candidate = responseBrief(e);
            break;
          }
        }
        return { ok: true, matched: true, response: responseBrief(e), pending: data.pending, frameUrl: String(data.url || '') };
      }
      var out = { ok: true, matched: false, pending: data.pending, frameUrl: String(data.url || '') };
      if (candidate) out.candidate = candidate;
      return out;
    }

    function waitProbe(params) {
      params = params || {};
      if (params.waitResponse === true) return responseWaitProbe(params);
      var out = { ok: true, matched: false };
      try {
        out.url = location.href;
        out.readyState = document.readyState;
        var readyWanted = params.readyState ? String(params.readyState).toLowerCase() : '';
        if (readyWanted) {
          if (readyWanted === 'interactive') out.readyMatched = document.readyState !== 'loading';
          else out.readyMatched = document.readyState === readyWanted;
        }
        if (params.urlContains) out.urlMatched = out.url.indexOf(String(params.urlContains)) >= 0;
        if (params.urlRegex) {
          try { out.urlMatched = new RegExp(String(params.urlRegex)).test(out.url); } catch (e) { return fail('PARAM_INVALID', 'urlRegex 语法错误'); }
        }
        if (params.text) {
          var body = String(document.body && (document.body.innerText || document.body.textContent) || '');
          out.textMatched = body.indexOf(String(params.text)) >= 0;
        }
        if (params.selector || params.ref) {
          var found = resolve({ ref: params.ref, selector: params.selector });
          out.elementFound = !!found.ok;
          if (found.ok) {
            var r = rectOf(found.el);
            out.elementVisible = isVisible(found.el) && r.w > 0 && r.h > 0;
          } else {
            out.elementVisible = false;
            if (found.code && found.code !== 'ELEMENT_NOT_FOUND' && found.code !== 'HANDLE_STALE') return found;
          }
        }
        if (params.networkIdle === true) {
          out.pendingRequests = __ihuiAgentObs ? __ihuiAgentObs.read().pending : 0;
          var quietMs = Number(params.networkIdleQuietMs) > 0 ? Number(params.networkIdleQuietMs) : 400;
          out.networkIdleQuietMs = quietMs;
          if (params._reset === true) __ihuiNetIdleSince = 0;
          var completeNow = document.readyState === 'complete';
          // 网络空闲必须是“连续安静一段时间”，不能看到瞬时 pending=0 就放行：
          // 点击后 setTimeout 200ms 才发起的请求，立刻判空闲会直接漏掉并返回 0ms。
          if (!completeNow || out.pendingRequests !== 0) {
            __ihuiNetIdleSince = 0;
          } else if (!__ihuiNetIdleSince) {
            __ihuiNetIdleSince = Date.now();
          }
          out.networkIdle = completeNow && out.pendingRequests === 0 && !!__ihuiNetIdleSince && (Date.now() - __ihuiNetIdleSince) >= quietMs;
        }
        var conditions = [];
        if (readyWanted) conditions.push(!!out.readyMatched);
        if (params.urlContains || params.urlRegex) conditions.push(!!out.urlMatched);
        if (params.text) conditions.push(!!out.textMatched);
        if (params.selector || params.ref) {
          var state = params.state || 'visible';
          if (state === 'visible') conditions.push(!!out.elementFound && !!out.elementVisible);
          else if (state === 'attached') conditions.push(!!out.elementFound);
          else if (state === 'hidden') conditions.push(!out.elementFound || !out.elementVisible);
          else if (state === 'detached') conditions.push(!out.elementFound);
          else return fail('PARAM_INVALID', '不支持的 state: ' + state + '（可用 visible/hidden/attached/detached）');
        }
        if (params.networkIdle === true) conditions.push(!!out.networkIdle);
        if (conditions.length === 0) return fail('PARAM_INVALID', 'wait_for 至少需要一个等待条件：selector/ref/state、text、urlContains/urlRegex、readyState 或 networkIdle');
        out.matched = conditions.every(function (v) { return v === true; });
      } catch (e) {
        return fail('SCRIPT_ERROR', (e && e.message) || String(e));
      }
      return out;
    }

    function dragCenter(el) {
      var r = rectOf(el);
      return { x: r.x + r.w / 2, y: r.y + r.h / 2, w: r.w, h: r.h };
    }

    // 跨框架拖拽(2026-12-27):在目标元素所在框架内求视口中心坐标,由 Rust 侧叠加该框架
    // 相对顶层视口的偏移后交 CDP 真鼠键。元素会先滚动到本框架视口中央(坐标终点不做滚动)。
    function centerOfLocator(spec) {
      try {
        if (!spec) return fail('PARAM_INVALID', '缺少目标定位');
        if (isPurePoint(spec)) {
          var px = Number(spec.x), py = Number(spec.y);
          if (!Number.isFinite(px) || !Number.isFinite(py)) return fail('PARAM_INVALID', '目标坐标必须是数字');
          if (px < 0 || py < 0 || px > window.innerWidth || py > window.innerHeight) return fail('COORD_OUT_OF_BOUNDS', '目标坐标不在视口内');
          return { ok: true, x: px, y: py, meta: null };
        }
        var found = resolve(spec);
        if (!found.ok) return found;
        var el = found.el;
        try { el.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' }); } catch (e) { try { el.scrollIntoView(); } catch (e2) {} }
        var r = rectOf(el);
        if (!(r.w > 0 && r.h > 0)) return fail('ELEMENT_NOT_VISIBLE', '拖拽目标没有可见尺寸', { meta: metaOf(el) });
        var c = dragCenter(el);
        if (c.x < 0 || c.y < 0 || c.x > window.innerWidth || c.y > window.innerHeight) {
          return fail('ELEMENT_NOT_VISIBLE', '拖拽目标滚动后仍不在视口内', { meta: metaOf(el) });
        }
        return { ok: true, x: c.x, y: c.y, w: r.w, h: r.h, meta: metaOf(el) };
      } catch (e) {
        return fail('SCRIPT_ERROR', (e && e.message) || String(e));
      }
    }

    function syntheticDrop(spec, payload) {
      try {
        var found = resolve(spec);
        if (!found.ok) return found;
        var el = found.el;
        if (typeof window.__ihuiNativeDropAt === 'number' && Date.now() - window.__ihuiNativeDropAt < 600) {
          return { ok: true, skipped: true, reason: 'native-drop-received', meta: metaOf(el) };
        }
        var dt = null;
        try { dt = new DataTransfer(); } catch (e) { dt = null; }
        if (dt) { try { dt.setData('text/plain', String(payload == null ? '' : payload)); } catch (e) {} }
        function fire(type) {
          var ev;
          try { ev = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }); }
          catch (e) { ev = document.createEvent('Event'); ev.initEvent(type, true, true); if (dt) { try { ev.dataTransfer = dt; } catch (e2) {} } }
          return el.dispatchEvent(ev);
        }
        fire('dragenter');
        fire('dragover');
        var accepted = fire('drop') === false;
        return { ok: true, accepted: accepted, synthetic: true, meta: metaOf(el) };
      } catch (e) {
        return fail('SCRIPT_ERROR', (e && e.message) || String(e));
      }
    }

    function dropState() {
      var now = Date.now();
      var received = typeof window.__ihuiNativeDropAt === 'number' && window.__ihuiNativeDropAt > 0 && now - window.__ihuiNativeDropAt < 600;
      var trusted = typeof window.__ihuiTrustedDropAt === 'number' && window.__ihuiTrustedDropAt > 0 && now - window.__ihuiTrustedDropAt < 600;
      return { ok: true, received: received, trusted: trusted };
    }

    function prepareDrag(fromSpec, toSpec, opts) {
      opts = opts || {};
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      var fromPoint = isPurePoint(fromSpec);
      var fromPx = 0, fromPy = 0;
      var fromEl = null, fromFound;
      if (fromPoint) {
        fromPx = Number(fromSpec.x);
        fromPy = Number(fromSpec.y);
        if (!Number.isFinite(fromPx) || !Number.isFinite(fromPy)) return fail('PARAM_INVALID', '拖拽起点坐标必须是数字');
        if (fromPx < 0 || fromPy < 0 || fromPx > vw || fromPy > vh) return fail('COORD_OUT_OF_BOUNDS', '拖拽起点坐标不在视口内');
        fromEl = document.elementFromPoint(fromPx, fromPy);
        if (!fromEl) return fail('NO_ELEMENT_AT_POINT', '拖拽起点坐标没有元素');
        fromFound = { ok: true, el: fromEl, via: 'coord' };
      } else {
        fromFound = resolve(fromSpec);
        if (!fromFound.ok) return { ok: false, code: fromFound.code, error: fromFound.error, from: fromFound };
        fromEl = fromFound.el;
      }
      if (fromEl.disabled === true || (fromEl.getAttribute && fromEl.getAttribute('aria-disabled') === 'true')) {
        return { ok: false, code: 'ELEMENT_DISABLED', error: '拖拽起点处于禁用状态', from: { meta: metaOf(fromEl) } };
      }
      // 跨框架拖拽只取起点(2026-12-27):终点在另一个框架里,由 Rust 侧对目标框架单独求中心。
      if (opts.onlyFrom === true) {
        if (!fromPoint && opts.noScroll !== true) {
          try { fromEl.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' }); } catch (e) { try { fromEl.scrollIntoView(); } catch (e2) {} }
        }
        var onlyC = fromPoint ? { x: fromPx, y: fromPy } : dragCenter(fromEl);
        if (!fromPoint) {
          var onlyR = rectOf(fromEl);
          if (!(onlyR.w > 0 && onlyR.h > 0) || onlyC.x < 0 || onlyC.y < 0 || onlyC.x > vw || onlyC.y > vh) {
            return fail('ELEMENT_NOT_VISIBLE', '拖拽起点滚动后仍不在视口内', { meta: metaOf(fromEl) });
          }
        }
        var dragText = '';
        try { dragText = String((fromEl.getAttribute && fromEl.getAttribute('data-drag-text')) || fromEl.innerText || fromEl.textContent || '').slice(0, 4000); } catch (e) {}
        return { ok: true, from: { x: onlyC.x, y: onlyC.y, meta: metaOf(fromEl) }, dragText: dragText, scroll: { x: window.scrollX, y: window.scrollY }, onlyFrom: true };
      }
      var toEl = null, toX = 0, toY = 0;
      var toPoint = isPurePoint(toSpec);
      if (toPoint) {
        toX = Number(toSpec.x);
        toY = Number(toSpec.y);
        if (!Number.isFinite(toX) || !Number.isFinite(toY)) return fail('PARAM_INVALID', '拖拽终点坐标必须是数字', { from: { meta: metaOf(fromEl) } });
        if (toX < 0 || toY < 0 || toX > vw || toY > vh) return fail('COORD_OUT_OF_BOUNDS', '拖拽目标坐标不在视口内', { from: { meta: metaOf(fromEl) } });
        toEl = document.elementFromPoint(toX, toY);
        if (!toEl) return fail('NO_ELEMENT_AT_POINT', '拖拽终点坐标没有元素', { from: { meta: metaOf(fromEl) } });
      } else if (toSpec && hasLocator(toSpec)) {
        var toFound = resolve(toSpec);
        if (!toFound.ok) return { ok: false, code: toFound.code, error: toFound.error, from: { meta: metaOf(fromEl) }, to: toFound };
        toEl = toFound.el;
      } else {
        toX = Number(opts.toX);
        toY = Number(opts.toY);
        if (!Number.isFinite(toX) || !Number.isFinite(toY)) return fail('PARAM_INVALID', 'drag 需要目标定位(to 的 ref/selector/...)或 toX/toY 坐标');
        toPoint = true;
      }
      // 坐标起点/坐标终点按“当前视口”理解：不自动滚动，避免落点在滚动后失准。
      // 只有元素到元素才做“同一次滚动后的视口坐标”居中：旧实现先算起点、再为终点滚一次页，
      // 起点坐标会立刻过期，mousedown 落到空白处（真机验收已复现）。
      if (!fromPoint && !toPoint) {
        try { fromEl.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' }); } catch (e) {
          try { fromEl.scrollIntoView(); } catch (e2) {}
        }
      }
      if (!fromPoint && !toPoint && toEl) {
        var fr0 = rectOf(fromEl);
        var tr0 = rectOf(toEl);
        var sx = window.scrollX || 0;
        var sy = window.scrollY || 0;
        var minX = Math.min(fr0.x, tr0.x) + sx;
        var maxX = Math.max(fr0.x + fr0.w, tr0.x + tr0.w) + sx;
        var minY = Math.min(fr0.y, tr0.y) + sy;
        var maxY = Math.max(fr0.y + fr0.h, tr0.y + tr0.h) + sy;
        var tx = (minX + maxX) / 2 - vw / 2;
        var ty = (minY + maxY) / 2 - vh / 2;
        try { window.scrollTo({ left: tx, top: ty, behavior: 'instant' }); } catch (e) { window.scrollTo(tx, ty); }
      }
      var fc = fromPoint ? { x: fromPx, y: fromPy } : dragCenter(fromEl);
      if (!fromPoint) {
        var fr = rectOf(fromEl);
        if (!(fr.w > 0 && fr.h > 0) || fc.x < 0 || fc.y < 0 || fc.x > vw || fc.y > vh) {
          if (toPoint) {
            return fail('ELEMENT_NOT_VISIBLE', '拖拽起点不在视口内；坐标终点按当前视口计算，请先滚动让起点可见', { meta: metaOf(fromEl) });
          }
          // 两端离得太远时至少让起点可抓，再把终点真实坐标交给 CDP（视口外由浏览器忽略或报错）
          try { fromEl.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' }); } catch (e) {}
          fr = rectOf(fromEl);
          fc = dragCenter(fromEl);
          if (!(fr.w > 0 && fr.h > 0) || fc.x < 0 || fc.y < 0 || fc.x > vw || fc.y > vh) {
            return fail('ELEMENT_NOT_VISIBLE', '拖拽起点滚动后仍不在视口内', { meta: metaOf(fromEl) });
          }
        }
      }
      if (!toPoint && toEl) {
        var tc = dragCenter(toEl);
        toX = tc.x;
        toY = tc.y;
        if (toX < 0 || toY < 0 || toX > vw || toY > vh) {
          return fail('ELEMENT_NOT_VISIBLE', '拖拽起点与目标无法同时位于视口内，请先滚动页面让二者同屏', { from: { meta: metaOf(fromEl) }, to: { meta: metaOf(toEl) } });
        }
      } else if (toPoint && (toX < 0 || toY < 0 || toX > vw || toY > vh)) {
        return fail('COORD_OUT_OF_BOUNDS', '拖拽目标坐标不在视口内', { from: { meta: metaOf(fromEl) } });
      }
      return {
        ok: true,
        from: { x: fc.x, y: fc.y, meta: metaOf(fromEl) },
        to: { x: toX, y: toY, meta: toEl ? metaOf(toEl) : null },
        scroll: { x: window.scrollX, y: window.scrollY },
      };
    }

    function elementFor(spec) {
      if (spec && spec.ref) {
        var api = pageApi();
        return api ? api.element(spec.ref) : null;
      }
      var found = resolve(spec);
      return found.ok ? found.el : null;
    }

    function validateUpload(spec) {
      var found = resolve(spec);
      if (!found.ok) return found;
      var el = found.el;
      var tag = String(el.tagName || '').toLowerCase();
      var ty = String((el.getAttribute && el.getAttribute('type')) || '').toLowerCase();
      if (tag !== 'input' || ty !== 'file') {
        return fail('NOT_AN_INPUT', 'upload_file 目标必须是 <input type="file">；请传入该 input 的选择器/句柄', { meta: metaOf(el) });
      }
      return {
        ok: true,
        meta: metaOf(el),
        multiple: !!el.multiple,
        accept: el.getAttribute ? String(el.getAttribute('accept') || '') : '',
        existingFiles: el.files ? Array.prototype.map.call(el.files, function (f) { return f.name; }) : [],
      };
    }

    function afterUpload(spec) {
      var found = resolve(spec);
      if (!found.ok) return found;
      var el = found.el;
      try {
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      } catch (e) {}
      return {
        ok: true,
        files: el.files ? Array.prototype.map.call(el.files, function (f) { return { name: f.name, size: f.size, type: f.type }; }) : [],
        meta: metaOf(el),
      };
    }

    function extractData(opts) {
      opts = opts || {};
      var modes = Array.isArray(opts.modes) ? opts.modes.map(function (m) { return String(m); }) : [];
      var maxItems = Math.max(1, Math.min(200, Number(opts.maxItems) || 60));
      var maxRows = Math.max(1, Math.min(500, Number(opts.maxRows) || 100));
      var maxChars = Math.max(20, Math.min(1000, Number(opts.maxChars) || 200));
      var maxTables = Math.max(1, Math.min(30, Number(opts.maxTables) || 10));
      var articleMaxChars = Math.max(500, Math.min(50000, Number(opts.articleMaxChars) || 12000));
      var sel = opts.selector ? String(opts.selector) : '';
      var root = document;
      if (sel) {
        try { root = document.querySelector(sel); } catch (e) { return fail('PARAM_INVALID', 'selector 不是合法的 CSS 选择器', { selector: sel }); }
        if (!root) return fail('ELEMENT_NOT_FOUND', '未找到提取范围元素', { selector: sel });
      }
      function text(value, max) {
        return clip(value == null ? '' : String(value), Math.max(1, Number(max) || maxChars));
      }
      function absUrl(raw) {
        try { return new URL(String(raw), location.href).href; } catch (e) { return String(raw == null ? '' : raw); }
      }
      function rootAll(selector) {
        var arr = [];
        try {
          if (root !== document && root.matches && root.matches(selector)) arr.push(root);
          var found = root.querySelectorAll(selector);
          for (var i = 0; i < found.length; i++) arr.push(found[i]);
        } catch (e) {}
        return arr;
      }
      function attr(el, name, max) {
        var v = el && el.getAttribute ? el.getAttribute(name) : null;
        return v ? text(v, max || 120) : '';
      }
      var out = { ok: true, url: location.href, title: String(document.title || ''), modes: modes };
      var counts = {};
      function hasMode(mode) { return modes.indexOf(mode) >= 0; }

      if (hasMode('meta')) {
        var meta = {
          title: text(document.title || '', 500),
          description: '',
          keywords: '',
          author: '',
          canonical: '',
          icon: '',
          lang: attr(document.documentElement, 'lang', 40),
          charset: text(document.characterSet || '', 40),
          viewport: '',
          robots: '',
          themeColor: '',
          og: {},
          twitter: {},
        };
        var metas = document.querySelectorAll('meta');
        for (var mi = 0; mi < metas.length; mi++) {
          var mEl = metas[mi];
          var mName = String(mEl.getAttribute('name') || mEl.getAttribute('property') || mEl.getAttribute('http-equiv') || '').toLowerCase();
          if (!mName) continue;
          var mContent = text(mEl.getAttribute('content') || '', 500);
          if (mName === 'description' && !meta.description) meta.description = mContent;
          else if (mName === 'keywords' && !meta.keywords) meta.keywords = mContent;
          else if (mName === 'author' && !meta.author) meta.author = mContent;
          else if (mName === 'viewport' && !meta.viewport) meta.viewport = mContent;
          else if (mName === 'robots' && !meta.robots) meta.robots = mContent;
          else if (mName === 'theme-color' && !meta.themeColor) meta.themeColor = mContent;
          else if (mName.indexOf('og:') === 0 && !meta.og[mName.slice(3)]) meta.og[mName.slice(3)] = mContent;
          else if (mName.indexOf('twitter:') === 0 && !meta.twitter[mName.slice(8)]) meta.twitter[mName.slice(8)] = mContent;
        }
        var canonEl = document.querySelector('link[rel~="canonical"]');
        if (canonEl) meta.canonical = absUrl(canonEl.getAttribute('href') || '');
        var iconEl = document.querySelector('link[rel~="icon"]');
        if (iconEl) meta.icon = absUrl(iconEl.getAttribute('href') || '');
        out.meta = meta;
        counts.meta = 1;
      }

      if (hasMode('jsonld')) {
        var jsonLd = [];
        var ldScripts = document.querySelectorAll('script[type="application/ld+json"]');
        for (var li = 0; li < ldScripts.length && jsonLd.length < maxItems; li++) {
          var rawLd = String(ldScripts[li].textContent || '').trim();
          if (!rawLd) continue;
          var ldItem = { index: jsonLd.length, ok: false };
          try {
            if (rawLd.length > 200000) {
              ldItem.truncated = true;
              ldItem.raw = text(rawLd, 1000);
            } else {
              var parsedLd = JSON.parse(rawLd);
              var serialized = JSON.stringify(parsedLd);
              if (serialized && serialized.length > 200000) {
                ldItem.truncated = true;
                ldItem.raw = text(rawLd, 1000);
              } else {
                ldItem.ok = true;
                ldItem.data = parsedLd;
              }
            }
          } catch (e) {
            ldItem.error = text((e && e.message) || String(e), 200);
            ldItem.raw = text(rawLd, 500);
          }
          jsonLd.push(ldItem);
        }
        out.jsonLd = jsonLd;
        counts.jsonLd = jsonLd.length;
      }

      if (hasMode('outline')) {
        var outline = [];
        var headingEls = rootAll('h1,h2,h3,h4,h5,h6,[role="heading"]');
        for (var hi = 0; hi < headingEls.length && outline.length < maxItems; hi++) {
          var hEl = headingEls[hi];
          if (!isVisible(hEl)) continue;
          var hText = text(hEl.innerText != null ? hEl.innerText : hEl.textContent || '', 200);
          if (!hText) continue;
          var level = Number(hEl.getAttribute('aria-level')) || Number(String(hEl.tagName || '').replace(/[^0-9]/g, '')) || 2;
          outline.push({ level: Math.max(1, Math.min(6, level)), text: hText });
        }
        out.outline = outline;
        counts.outline = outline.length;
      }

      if (hasMode('tables')) {
        function cellText(cell) {
          try { return text(cell.innerText != null ? cell.innerText : cell.textContent || '', maxChars); } catch (e) { return ''; }
        }
        var tableEls = rootAll('table');
        var tables = [];
        for (var ti = 0; ti < tableEls.length && tables.length < maxTables; ti++) {
          var table = tableEls[ti];
          if (!isVisible(table)) continue;
          var trs = [];
          try { trs = Array.prototype.slice.call(table.rows || []); } catch (e) { trs = []; }
          if (!trs.length) continue;
          var grid = [];
          var colCount = 0;
          for (var ri = 0; ri < trs.length; ri++) {
            var tr = trs[ri];
            if (!tr.cells || !tr.cells.length) continue;
            if (!grid[ri]) grid[ri] = [];
            var col = 0;
            for (var ci = 0; ci < tr.cells.length; ci++) {
              var cell = tr.cells[ci];
              while (grid[ri][col] !== undefined) col++;
              var cs = Math.max(1, Math.min(50, Number(cell.colSpan) || 1));
              var rs = Math.max(1, Math.min(500, Number(cell.rowSpan) || 1));
              var cellVal = cellText(cell);
              for (var dr = 0; dr < rs && ri + dr < trs.length; dr++) {
                if (!grid[ri + dr]) grid[ri + dr] = [];
                for (var dc = 0; dc < cs; dc++) {
                  if (grid[ri + dr][col + dc] === undefined) grid[ri + dr][col + dc] = (dr === 0 && dc === 0) ? cellVal : '';
                }
              }
              col += cs;
              if (col > colCount) colCount = col;
            }
          }
          var rowsAll = [];
          for (var gr = 0; gr < grid.length; gr++) {
            if (!grid[gr]) continue;
            var grow = [];
            for (var gc = 0; gc < colCount; gc++) grow.push(grid[gr][gc] === undefined ? '' : grid[gr][gc]);
            rowsAll.push(grow);
          }
          if (!rowsAll.length || colCount <= 0) continue;
          var headerIndexes = {};
          var thead = table.tHead;
          if (thead && thead.rows && thead.rows.length) {
            for (var thri = 0; thri < thead.rows.length && thri < rowsAll.length; thri++) headerIndexes[thri] = true;
          } else if (trs[0] && trs[0].cells && trs[0].cells.length) {
            var allTh = true;
            for (ci = 0; ci < trs[0].cells.length; ci++) {
              if (String(trs[0].cells[ci].tagName || '').toUpperCase() !== 'TH') { allTh = false; break; }
            }
            if (allTh) headerIndexes[0] = true;
          }
          var headerRows = [];
          var bodyRows = [];
          for (var rri = 0; rri < rowsAll.length; rri++) {
            if (headerIndexes[rri]) headerRows.push(rowsAll[rri]);
            else bodyRows.push(rowsAll[rri]);
          }
          var headers = [];
          if (headerRows.length) {
            headers = headerRows[0].slice();
            for (var hri = 1; hri < headerRows.length; hri++) {
              for (gc = 0; gc < colCount; gc++) {
                if (headerRows[hri][gc]) headers[gc] = headers[gc] ? headers[gc] + ' / ' + headerRows[hri][gc] : headerRows[hri][gc];
              }
            }
          }
          var hasHeaders = false;
          for (gc = 0; gc < headers.length; gc++) { if (headers[gc]) { hasHeaders = true; break; } }
          var limitedRows = bodyRows.slice(0, maxRows);
          var records = [];
          if (hasHeaders) {
            for (rri = 0; rri < limitedRows.length; rri++) {
              var rec = {};
              for (gc = 0; gc < colCount; gc++) {
                var recKey = headers[gc] || ('column_' + (gc + 1));
                if (Object.prototype.hasOwnProperty.call(rec, recKey)) recKey = recKey + '_' + (gc + 1);
                rec[recKey] = limitedRows[rri][gc] || '';
              }
              records.push(rec);
            }
          }
          var caption = '';
          try {
            if (table.caption) caption = text(table.caption.innerText || table.caption.textContent || '', maxChars);
          } catch (e) {}
          if (!caption) caption = attr(table, 'aria-label', maxChars) || attr(table, 'summary', maxChars);
          tables.push({
            index: tables.length,
            caption: caption,
            columns: colCount,
            rowCount: bodyRows.length,
            totalRows: rowsAll.length,
            headers: headers,
            rows: limitedRows,
            records: records,
            truncated: bodyRows.length > limitedRows.length,
          });
        }
        out.tables = tables;
        counts.tables = tables.length;
        counts.tablesFound = tableEls.length;
      }

      if (hasMode('links')) {
        var links = [];
        var seenLinks = {};
        var linksFound = 0;
        var anchorEls = rootAll('a[href],area[href]');
        for (var ai = 0; ai < anchorEls.length; ai++) {
          var aEl = anchorEls[ai];
          if (!isVisible(aEl)) continue;
          var rawHref = String(aEl.getAttribute('href') || '').trim();
          if (!rawHref || rawHref.charAt(0) === '#' || /^javascript:/i.test(rawHref)) continue;
          var href = absUrl(rawHref);
          if (!/^https?:|^mailto:|^tel:/i.test(href)) continue;
          var linkText = text(aEl.innerText != null ? aEl.innerText : aEl.textContent || aEl.getAttribute('aria-label') || attr(aEl, 'title', maxChars), maxChars);
          var dedupKey = href + '\n' + linkText;
          if (seenLinks[dedupKey]) continue;
          seenLinks[dedupKey] = true;
          linksFound++;
          if (links.length >= maxItems) continue;
          var internal = false;
          try { internal = new URL(href).origin === location.origin; } catch (e) {}
          links.push({
            text: linkText,
            href: href,
            title: attr(aEl, 'title', 120),
            target: attr(aEl, 'target', 20),
            rel: attr(aEl, 'rel', 60),
            download: aEl.hasAttribute('download') ? (attr(aEl, 'download', 120) || 'true') : null,
            internal: internal,
          });
        }
        out.links = links;
        counts.links = links.length;
        counts.linksFound = linksFound;
      }

      if (hasMode('forms')) {
        function fieldInfo(el) {
          var tag = String(el.tagName || '').toLowerCase();
          var type = tag === 'input' ? String(el.getAttribute('type') || 'text').toLowerCase() : tag;
          if (tag === 'input' && (type === 'hidden' || type === 'submit' || type === 'button' || type === 'reset' || type === 'image')) return null;
          var item = { tag: tag, type: type };
          var nm = attr(el, 'name', 80);
          if (nm) item.name = nm;
          var id = attr(el, 'id', 80);
          if (id) item.id = id;
          var label = labelTextOf(el);
          if (label) item.label = text(label, 120);
          var ph = attr(el, 'placeholder', 120);
          if (ph) item.placeholder = ph;
          if (el.disabled) item.disabled = true;
          if (el.readOnly) item.readonly = true;
          if (el.required) item.required = true;
          if (attr(el, 'aria-required', 10) === 'true') item.required = true;
          if (attr(el, 'aria-disabled', 10) === 'true') item.disabled = true;
          var role = attr(el, 'role', 30).toLowerCase();
          if (type === 'checkbox' || type === 'radio' || role === 'checkbox' || role === 'radio' || role === 'switch') {
            item.checked = el.checked === true || attr(el, 'aria-checked', 10) === 'true';
          } else if (tag === 'select') {
            item.value = text(redactValue(el, String(el.value || '')), maxChars);
            item.multiple = !!el.multiple;
            var opts = [];
            var allOpts = el.options || [];
            for (var k = 0; k < allOpts.length && k < 30; k++) {
              opts.push({ value: text(allOpts[k].value, maxChars), label: text(allOpts[k].text, maxChars), selected: !!allOpts[k].selected, disabled: !!allOpts[k].disabled });
            }
            item.options = opts;
            item.optionCount = allOpts.length;
          } else if (tag === 'input' || tag === 'textarea') {
            item.value = text(redactValue(el, String(el.value || '')), maxChars);
            if (type === 'file') {
              var acc = attr(el, 'accept', 100);
              if (acc) item.accept = acc;
              item.multiple = !!el.multiple;
            }
            var maxLen = Number(el.getAttribute('maxlength'));
            if (maxLen > 0) item.maxLength = maxLen;
            var minV = attr(el, 'min', 60); if (minV) item.min = minV;
            var maxV = attr(el, 'max', 60); if (maxV) item.max = maxV;
            var pat = attr(el, 'pattern', 120); if (pat) item.pattern = pat;
          } else {
            item.value = text(el.innerText != null ? el.innerText : el.textContent || '', maxChars);
            item.editable = el.isContentEditable === true;
          }
          return item;
        }
        var controlSel = 'input,textarea,select,[contenteditable=""],[contenteditable="true"],[role="checkbox"],[role="radio"],[role="combobox"],[role="textbox"],[role="switch"]';
        var forms = [];
        var formEls = rootAll('form');
        for (var fi = 0; fi < formEls.length && forms.length < maxItems; fi++) {
          var formEl = formEls[fi];
          if (!isVisible(formEl)) continue;
          var controls = formEl.querySelectorAll(controlSel);
          var fields = [];
          for (var qi = 0; qi < controls.length && fields.length < 80; qi++) {
            var info = fieldInfo(controls[qi]);
            if (info) fields.push(info);
          }
          if (!fields.length) continue;
          var fObj = { index: forms.length, method: text((formEl.getAttribute('method') || 'get').toLowerCase(), 10), fields: fields, fieldCount: fields.length };
          var fId = attr(formEl, 'id', 80); if (fId) fObj.id = fId;
          var fName = attr(formEl, 'name', 80); if (fName) fObj.name = fName;
          var fAction = attr(formEl, 'action', 500); if (fAction) fObj.action = absUrl(fAction);
          forms.push(fObj);
        }
        if (!forms.length) {
          var loose = rootAll(controlSel);
          var looseFields = [];
          for (qi = 0; qi < loose.length && looseFields.length < 80; qi++) {
            var lEl = loose[qi];
            if (!isVisible(lEl)) continue;
            if (lEl.closest && lEl.closest('form')) continue;
            var lInfo = fieldInfo(lEl);
            if (lInfo) looseFields.push(lInfo);
          }
          if (looseFields.length) forms.push({ index: 0, synthetic: true, method: '', fields: looseFields, fieldCount: looseFields.length });
        }
        out.forms = forms;
        counts.forms = forms.length;
        counts.formsFound = formEls.length;
        var fieldTotal = 0;
        for (fi = 0; fi < forms.length; fi++) fieldTotal += forms[fi].fieldCount || 0;
        counts.formFields = fieldTotal;
      }

      if (hasMode('article')) {
        var articleBase = sel ? root : (document.body || document.documentElement);
        var articleCandidates = [];
        var candSel = 'article,main,[role="main"],[itemprop="articleBody"],.article,.article-content,.post-content,.entry-content,.markdown-body,.rich_media_content,#js_content,#article,#content';
        function pushCand(el) { if (el && articleCandidates.indexOf(el) < 0) articleCandidates.push(el); }
        if (sel) pushCand(root);
        var primaryCands = articleBase.querySelectorAll ? articleBase.querySelectorAll(candSel) : [];
        for (var pi = 0; pi < primaryCands.length && pi < 40; pi++) pushCand(primaryCands[pi]);
        function candidateMetrics(el) {
          var rawTextValue = String(el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
          var len = rawTextValue.length;
          if (len < 80) return null;
          var linkLen = 0;
          try {
            var anchors = el.querySelectorAll('a');
            for (var ai = 0; ai < anchors.length && ai < 200; ai++) linkLen += String(anchors[ai].innerText || anchors[ai].textContent || '').length;
          } catch (e) {}
          var density = len ? linkLen / len : 1;
          var paras = 0;
          try { paras = el.querySelectorAll('p,pre,blockquote,li').length; } catch (e) {}
          var tag = String(el.tagName || '').toLowerCase();
          var role = attr(el, 'role', 30).toLowerCase();
          var clsId = ((el.id || '') + ' ' + (typeof el.className === 'string' ? el.className : '')).toLowerCase();
          var score = Math.min(len, 4000) / 10 + Math.min(paras, 40) * 35 + (len >= 300 ? 80 : 0);
          if (attr(el, 'itemprop', 30) === 'articleBody') score += 420;
          else if (tag === 'article') score += 420;
          else if (role === 'main') score += 200;
          else if (tag === 'main') score += 150;
          if (/article|content|post|entry|main|markdown|body/.test(clsId)) score += 80;
          if (/(^|\s)(nav|menu|footer|header|sidebar|comment|related|recommend|advert|banner|breadcrumb)/.test(clsId)) score -= 260;
          if (tag === 'nav' || tag === 'aside' || tag === 'footer' || tag === 'header' || tag === 'form') score -= 500;
          if (density > 0.45) score -= (density - 0.45) * 900;
          if (density > 0.7) score -= 400;
          return { el: el, len: len, paras: paras, density: density, score: score };
        }
        var best = null;
        for (var ci = 0; ci < articleCandidates.length; ci++) {
          var cm = candidateMetrics(articleCandidates[ci]);
          if (cm && (!best || cm.score > best.score)) best = cm;
        }
        if (!best && !sel) {
          var divs = articleBase.querySelectorAll ? articleBase.querySelectorAll('div,section') : [];
          var scanned = 0;
          for (var di = 0; di < divs.length && scanned < 160; di++) {
            var dEl = divs[di];
            try {
              var dLen = String(dEl.innerText || dEl.textContent || '').length;
              if (dLen < 150) continue;
            } catch (e) { continue; }
            scanned++;
            var dm = candidateMetrics(dEl);
            if (dm && (!best || dm.score > best.score)) best = dm;
          }
        }
        if (!best && articleBase && articleBase !== document) best = candidateMetrics(articleBase);
        var article = { title: '', byline: '', publishedAt: '', excerpt: '', text: '', charCount: 0, textLength: 0, truncated: false, paragraphCount: 0, linkDensity: 0, container: '' };
        if (best) {
          var aEl = best.el;
          var aTag = String(aEl.tagName || '').toLowerCase();
          var aId = attr(aEl, 'id', 60);
          var aClass = attr(aEl, 'class', 80);
          article.container = aTag + (aId ? '#' + aId : '') + (aClass ? '.' + aClass.split(/\s+/).slice(0, 2).join('.') : '');
          var titleEl = aEl.querySelector ? aEl.querySelector('h1') : null;
          if (!titleEl) titleEl = document.querySelector('meta[property="og:title"]');
          if (titleEl && titleEl.tagName && String(titleEl.tagName).toLowerCase() !== 'meta') article.title = text(titleEl.innerText || titleEl.textContent || '', 300);
          var ogTitleEl = document.querySelector('meta[property="og:title"]');
          if (!article.title && ogTitleEl) article.title = text(ogTitleEl.getAttribute('content') || '', 300);
          if (!article.title) article.title = text(document.title || '', 300);
          var authorEl = document.querySelector('meta[name="author"], meta[property="article:author"]');
          if (authorEl) article.byline = text(authorEl.getAttribute('content') || '', 160);
          if (!article.byline && aEl.querySelector) {
            var byEl = aEl.querySelector('[rel="author"], [itemprop="author"], .author, .byline, [class*="byline"]');
            if (byEl) article.byline = text(byEl.innerText || byEl.textContent || '', 160);
          }
          var timeEl = document.querySelector('meta[property="article:published_time"], meta[name="pubdate"], time[datetime]');
          if (timeEl) article.publishedAt = text(timeEl.getAttribute('content') || timeEl.getAttribute('datetime') || '', 80);
          var descEl = document.querySelector('meta[name="description"], meta[property="og:description"]');
          if (descEl) article.excerpt = text(descEl.getAttribute('content') || '', 300);
          var blocks = [];
          try {
            var pNodes = aEl.querySelectorAll('p,pre,blockquote,h2,h3,li');
            for (var pj = 0; pj < pNodes.length && blocks.length < 300; pj++) {
              var pn = pNodes[pj];
              if (!isVisible(pn)) continue;
              if (pn.closest && pn.closest('nav,footer,aside,header,form,[aria-hidden="true"],[id^="__ihui_"],[class*="comment"],[class*="related"],[class*="recommend"],[class*="advert"],[class*="share"]')) continue;
              var pText = String(pn.innerText || pn.textContent || '').replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();
              if (pText.length < 2) continue;
              var pTag = String(pn.tagName || '').toLowerCase();
              if ((pTag === 'h2' || pTag === 'h3') && pText.length > 160) continue;
              if (blocks.length && blocks[blocks.length - 1] === pText) continue;
              blocks.push(pText);
            }
          } catch (e) {}
          if (blocks.length < 2) {
            var fallbackText = String(aEl.innerText || aEl.textContent || '').replace(/\r/g, '');
            var lines = fallbackText.split(/\n+/).map(function (s) { return s.replace(/[ \t]+/g, ' ').trim(); }).filter(function (s) { return s.length >= 2; });
            if (lines.length > blocks.length) blocks = lines.slice(0, 300);
          }
          var joined = blocks.join('\n\n');
          article.paragraphCount = blocks.length;
          article.textLength = joined.length;
          article.charCount = joined.length;
          if (joined.length > articleMaxChars) {
            article.text = joined.slice(0, Math.max(1, articleMaxChars - 1)) + '…';
            article.truncated = true;
          } else {
            article.text = joined;
          }
          article.charCount = article.text.length;
          article.linkDensity = Math.round(best.density * 1000) / 1000;
          if (!article.excerpt && blocks.length) article.excerpt = blocks[0].slice(0, 300);
        }
        out.article = article;
        counts.article = best ? 1 : 0;
        counts.articleChars = article.text.length;
      }

      out.counts = counts;
      return out;
    }

    function isSensitiveStorageKey(key) {
      var k = String(key || '');
      if (/(密码|令牌|密钥|凭证|会话|授权码)/.test(k)) return true;
      return /(^|[-_.])(pass(word|wd)?|pwd|secret|token|auth|session|sid|csrf|credential|bearer|jwt|api[-_]?key|access[-_]?key|private[-_]?key|refresh[-_]?token)([-_.]|$)/i.test(k)
        || /(password|passwd|access[_-]?token|refresh[_-]?token|api[_-]?key|apikey|sessionid|csrf[_-]?token|auth[_-]?token)/i.test(k);
    }

    function parseDocumentCookies() {
      var out = [];
      var raw = '';
      try { raw = String(document.cookie || ''); } catch (e) { return out; }
      if (!raw.trim()) return out;
      var parts = raw.split(';');
      for (var i = 0; i < parts.length; i++) {
        var part = parts[i].trim();
        if (!part) continue;
        var eq = part.indexOf('=');
        if (eq < 0) continue;
        var k = part.slice(0, eq).trim();
        if (!k) continue;
        var v = part.slice(eq + 1).trim();
        try { v = decodeURIComponent(v); } catch (e) {}
        out.push({ key: k, value: v });
      }
      return out;
    }

    function storageAction(opts) {
      opts = opts || {};
      var area = String(opts.area || opts.scope || 'local').toLowerCase();
      if (area === 'localstorage') area = 'local';
      if (area === 'sessionstorage') area = 'session';
      if (area === 'cookies') area = 'cookie';
      var op = String(opts.operation || 'list').toLowerCase();
      var maxItems = Math.max(1, Math.min(500, Number(opts.maxItems) || 100));
      var maxChars = Math.max(20, Math.min(5000, Number(opts.maxChars) || 500));
      var prefix = opts.prefix == null ? '' : String(opts.prefix);
      var key = opts.key == null ? '' : String(opts.key);
      var value = opts.value == null ? '' : String(opts.value);
      var clipRaw = function (raw) {
        var s = String(raw == null ? '' : raw);
        return s.length > maxChars ? s.slice(0, Math.max(1, maxChars - 1)) + '…' : s;
      };
      if (op !== 'list' && op !== 'get' && op !== 'set' && op !== 'remove' && op !== 'clear') {
        return fail('PARAM_INVALID', 'storage 不支持的 operation: ' + op + '（可选 list/get/set/remove/clear）');
      }
      if (area === 'local' || area === 'session') {
        var store = null;
        try {
          store = area === 'local' ? window.localStorage : window.sessionStorage;
          if (!store) return fail('STORAGE_UNAVAILABLE', '浏览器未提供 ' + area + 'Storage');
        } catch (e) {
          return fail('STORAGE_UNAVAILABLE', '无法访问 ' + area + 'Storage（可能被浏览器策略或第三方存储隔离禁用）');
        }
        if (op === 'list') {
          var keys = [];
          try {
            for (var i = 0; i < store.length; i++) {
              var k0 = store.key(i);
              if (k0 == null || (prefix && k0.indexOf(prefix) !== 0)) continue;
              keys.push(k0);
            }
          } catch (e2) {
            return fail('STORAGE_UNAVAILABLE', '读取 ' + area + 'Storage 失败: ' + ((e2 && e2.message) || String(e2)));
          }
          var entries = [];
          var truncated = keys.length > maxItems;
          for (var ei = 0; ei < keys.length && ei < maxItems; ei++) {
            var ek = keys[ei];
            var ev = null;
            try { ev = store.getItem(ek); } catch (e3) {}
            var es = isSensitiveStorageKey(ek);
            entries.push({ key: ek, value: es ? '••••' : clipRaw(ev), sensitive: es });
          }
          var anySensitive = entries.some(function (x) { return x.sensitive; });
          return { ok: true, area: area, operation: 'list', total: keys.length, count: entries.length, truncated: truncated, entries: entries, sensitive: anySensitive };
        }
        if (op === 'get') {
          if (!key) return fail('PARAM_INVALID', 'storage get 需要 key');
          var rawVal = null;
          try { rawVal = store.getItem(key); } catch (e4) {
            return fail('STORAGE_UNAVAILABLE', '读取 ' + area + 'Storage 失败: ' + ((e4 && e4.message) || String(e4)));
          }
          var found = rawVal !== null;
          var sens = isSensitiveStorageKey(key);
          return { ok: true, area: area, operation: 'get', key: key, found: found, value: !found ? '' : (sens ? '••••' : clipRaw(rawVal)), sensitive: found && sens };
        }
        if (op === 'set') {
          if (!key) return fail('PARAM_INVALID', 'storage set 需要 key');
          if (key.length > 512) return fail('PARAM_INVALID', 'storage key 过长（上限 512 字符）');
          if (value.length > 200000) return fail('PARAM_INVALID', 'storage value 过长（上限 200000 字符）');
          var sensSet = isSensitiveStorageKey(key);
          try { store.setItem(key, value); } catch (e5) {
            return fail('STORAGE_UNAVAILABLE', '写入 ' + area + 'Storage 失败（可能已超出配额）: ' + ((e5 && e5.message) || String(e5)));
          }
          return { ok: true, area: area, operation: 'set', key: key, value: sensSet ? '••••' : clipRaw(value), sensitive: sensSet, length: store.length };
        }
        if (op === 'remove') {
          if (!key) return fail('PARAM_INVALID', 'storage remove 需要 key');
          var existed = false;
          try { existed = store.getItem(key) !== null; store.removeItem(key); } catch (e6) {
            return fail('STORAGE_UNAVAILABLE', '删除 ' + area + 'Storage 失败: ' + ((e6 && e6.message) || String(e6)));
          }
          return { ok: true, area: area, operation: 'remove', key: key, removed: existed, length: store.length };
        }
        if (op === 'clear') {
          var cleared = 0;
          var removedKeys = [];
          try {
            var allKeys = [];
            for (var ci = 0; ci < store.length; ci++) {
              var ck = store.key(ci);
              if (ck == null) continue;
              if (prefix && ck.indexOf(prefix) !== 0) continue;
              allKeys.push(ck);
            }
            for (var cj = 0; cj < allKeys.length; cj++) { store.removeItem(allKeys[cj]); cleared++; removedKeys.push(allKeys[cj]); }
          } catch (e7) {
            return fail('STORAGE_UNAVAILABLE', '清空 ' + area + 'Storage 失败: ' + ((e7 && e7.message) || String(e7)));
          }
          return { ok: true, area: area, operation: 'clear', prefix: prefix, cleared: cleared, length: store.length, keys: removedKeys.slice(0, 50) };
        }
      }
      if (area === 'cookie') {
        var cPath = opts.cookiePath != null ? String(opts.cookiePath) : (opts.path != null ? String(opts.path) : '/');
        if (!cPath) cPath = '/';
        if (/[;\r\n]/.test(cPath)) return fail('PARAM_INVALID', 'cookiePath 不能包含分号或换行');
        var cDomain = opts.domain != null ? String(opts.domain).trim() : '';
        if (cDomain && /[;\s\r\n]/.test(cDomain)) return fail('PARAM_INVALID', 'domain 不能包含空白或分号');
        var buildCookieAttrs = function (forClear) {
          var attrs = '';
          if (forClear) return '; path=' + cPath + (cDomain ? '; domain=' + cDomain : '') + '; max-age=0';
          if (cPath) attrs += '; path=' + cPath;
          if (cDomain) attrs += '; domain=' + cDomain;
          if (opts.maxAge != null && opts.maxAge !== '') {
            var ma = Math.floor(Number(opts.maxAge));
            if (!Number.isFinite(ma)) return null;
            attrs += '; max-age=' + ma;
          }
          if (opts.sameSite != null && opts.sameSite !== '') {
            var ssRaw = String(opts.sameSite).toLowerCase();
            var ss = ssRaw === 'strict' ? 'Strict' : ssRaw === 'lax' ? 'Lax' : ssRaw === 'none' ? 'None' : '';
            if (!ss) return null;
            attrs += '; samesite=' + ss;
          }
          if (opts.secure === true) attrs += '; secure';
          return attrs;
        };
        var validateCookieKey = function (k) { return !!k && !/[\s;=,\r\n]/.test(k); };
        if (op === 'list') {
          var allCookies = parseDocumentCookies();
          var matched = allCookies.filter(function (c) { return !prefix || c.key.indexOf(prefix) === 0; });
          var cEntries = [];
          for (var ck2 = 0; ck2 < matched.length && ck2 < maxItems; ck2++) {
            var cSens = isSensitiveStorageKey(matched[ck2].key);
            cEntries.push({ key: matched[ck2].key, value: cSens ? '••••' : clipRaw(matched[ck2].value), sensitive: cSens });
          }
          return { ok: true, area: 'cookie', operation: 'list', total: matched.length, count: cEntries.length, truncated: matched.length > cEntries.length, entries: cEntries, sensitive: cEntries.some(function (x) { return x.sensitive; }), note: 'document.cookie 仅含当前页面可见 Cookie，HttpOnly Cookie 不可见' };
        }
        if (op === 'get') {
          if (!validateCookieKey(key)) return fail('PARAM_INVALID', 'cookie get 需要合法 key（不能包含空白、分号、等号或逗号）');
          var cookieHit = parseDocumentCookies().filter(function (c) { return c.key === key; })[0];
          var cGetSens = isSensitiveStorageKey(key);
          return { ok: true, area: 'cookie', operation: 'get', key: key, found: !!cookieHit, value: cookieHit ? (cGetSens ? '••••' : clipRaw(cookieHit.value)) : '', sensitive: !!cookieHit && cGetSens };
        }
        if (op === 'set') {
          if (!validateCookieKey(key)) return fail('PARAM_INVALID', 'cookie set 需要合法 key（不能包含空白、分号、等号或逗号）');
          if (/[\r\n]/.test(value)) return fail('PARAM_INVALID', 'cookie value 不能包含换行');
          var attrsSet = buildCookieAttrs(false);
          if (attrsSet == null) return fail('PARAM_INVALID', 'cookie 属性不合法（maxAge 须为数字，sameSite 仅支持 Lax/Strict/None）');
          var cSetSens = isSensitiveStorageKey(key);
          try { document.cookie = key + '=' + encodeURIComponent(value) + attrsSet; } catch (e8) {
            return fail('STORAGE_UNAVAILABLE', '写入 Cookie 失败: ' + ((e8 && e8.message) || String(e8)));
          }
          var readBack = parseDocumentCookies().filter(function (c) { return c.key === key; })[0];
          return { ok: true, area: 'cookie', operation: 'set', key: key, value: cSetSens ? '••••' : clipRaw(value), sensitive: cSetSens, cookiePath: cPath, domain: cDomain || undefined, verified: !!readBack };
        }
        if (op === 'remove') {
          if (!validateCookieKey(key)) return fail('PARAM_INVALID', 'cookie remove 需要合法 key');
          var existedCookie = parseDocumentCookies().some(function (c) { return c.key === key; });
          try { document.cookie = key + '=' + buildCookieAttrs(true); } catch (e9) {
            return fail('STORAGE_UNAVAILABLE', '删除 Cookie 失败: ' + ((e9 && e9.message) || String(e9)));
          }
          var stillThere = parseDocumentCookies().some(function (c) { return c.key === key; });
          return { ok: true, area: 'cookie', operation: 'remove', key: key, existed: existedCookie, removed: existedCookie && !stillThere, remaining: stillThere, cookiePath: cPath };
        }
        if (op === 'clear') {
          var listed = parseDocumentCookies().filter(function (c) { return !prefix || c.key.indexOf(prefix) === 0; });
          var attempted = 0;
          for (var cc = 0; cc < listed.length; cc++) {
            try {
              document.cookie = listed[cc].key + '=; path=' + cPath + (cDomain ? '; domain=' + cDomain : '') + '; max-age=0';
              attempted++;
            } catch (e10) {}
          }
          var remainingCookies = parseDocumentCookies().filter(function (c) { return !prefix || c.key.indexOf(prefix) === 0; });
          return { ok: true, area: 'cookie', operation: 'clear', prefix: prefix, attempted: attempted, cleared: listed.length - remainingCookies.length, remaining: remainingCookies.length, note: '仅清理当前路径下页面可见 Cookie；HttpOnly 或其它路径 Cookie 需用 clear_data 清理站点数据' };
        }
      }
      return fail('PARAM_INVALID', 'storage area 不支持: ' + area + '（可选 local/session/cookie）');
    }

    function selectionInputInfo(el) {
      try {
        if (!el) return null;
        var tag = String(el.tagName || '').toLowerCase();
        if (tag !== 'input' && tag !== 'textarea') return null;
        var ty = String((el.getAttribute && el.getAttribute('type')) || '').toLowerCase();
        if (tag === 'input' && ['', 'text', 'search', 'url', 'tel', 'password', 'email'].indexOf(ty) < 0) return null;
        return { el: el, tag: tag, type: ty };
      } catch (e) { return null; }
    }

    function blurSelectionInput() {
      try {
        var ae = document.activeElement;
        if (selectionInputInfo(ae) && ae.blur) ae.blur();
      } catch (e) {}
    }

    function readSelectionState(maxChars) {
      var info = {
        text: '', length: 0, truncated: false, collapsed: true, rangeCount: 0,
        rects: [], rect: null, anchor: null, editable: false, sensitive: false, source: 'document'
      };
      maxChars = Math.max(20, Math.min(200000, Number(maxChars) || 4000));
      var active = null;
      try { active = document.activeElement; } catch (e0) {}
      var inputInfo = selectionInputInfo(active);
      if (inputInfo && typeof active.selectionStart === 'number' && typeof active.selectionEnd === 'number' && active.selectionEnd > active.selectionStart) {
        var rawVal = String(active.value || '');
        var ss = Math.max(0, Math.min(rawVal.length, active.selectionStart));
        var se = Math.max(ss, Math.min(rawVal.length, active.selectionEnd));
        var selectedRaw = rawVal.slice(ss, se);
        var masked = redactValue(active, selectedRaw);
        var isSensitive = masked !== selectedRaw || inputInfo.type === 'password';
        info.source = 'input';
        info.editable = true;
        info.sensitive = isSensitive;
        info.collapsed = false;
        info.length = isSensitive ? 4 : masked.length;
        info.text = isSensitive ? masked : masked.slice(0, Math.max(1, maxChars - 1)) + (masked.length > maxChars ? '…' : '');
        info.truncated = !isSensitive && masked.length > maxChars;
        var ir = rectOf(active);
        info.rect = ir;
        info.rects = [ir];
        var ia = { tag: inputInfo.tag, role: roleOf(active) };
        try { if (active.id) ia.id = clip(active.id, 80); } catch (e1) {}
        var ian = clip(nameOf(active), 120);
        if (ian) ia.name = ian;
        info.anchor = ia;
        if (!isSensitive) { info.selectionStart = ss; info.selectionEnd = se; }
        return info;
      }
      var sel = null;
      try { sel = window.getSelection ? window.getSelection() : null; } catch (e2) {}
      if (!sel) return info;
      info.rangeCount = sel.rangeCount || 0;
      var rawText = '';
      try { rawText = String(sel.toString() || ''); } catch (e3) {}
      info.collapsed = sel.isCollapsed === true || rawText.length === 0;
      info.length = rawText.length;
      info.editable = !!(active && (active.isContentEditable || selectionInputInfo(active)));
      if (rawText.length > maxChars) {
        info.text = rawText.slice(0, Math.max(1, maxChars - 1)) + '…';
        info.truncated = true;
      } else {
        info.text = rawText;
      }
      if (sel.rangeCount > 0) {
        try {
          var range = sel.getRangeAt(0);
          var rect = range.getBoundingClientRect();
          if (rect && (rect.width > 0 || rect.height > 0)) {
            info.rect = { x: Math.round(rect.left), y: Math.round(rect.top), w: Math.round(rect.width), h: Math.round(rect.height) };
          }
          var list = range.getClientRects();
          for (var i = 0; i < list.length && info.rects.length < 8; i++) {
            var rr = list[i];
            if (rr.width > 0 && rr.height > 0) {
              info.rects.push({ x: Math.round(rr.left), y: Math.round(rr.top), w: Math.round(rr.width), h: Math.round(rr.height) });
            }
          }
        } catch (e4) {}
        var anchorEl = null;
        try {
          var an = sel.anchorNode;
          anchorEl = an && (an.nodeType === 1 ? an : an.parentElement);
        } catch (e5) {}
        if (anchorEl && anchorEl.closest && anchorEl.closest('[id^="__ihui_"]')) anchorEl = null;
        if (anchorEl) {
          var ai = { tag: String(anchorEl.tagName || '').toLowerCase(), role: roleOf(anchorEl) };
          try { if (anchorEl.id) ai.id = clip(anchorEl.id, 80); } catch (e6) {}
          var anName = clip(nameOf(anchorEl), 120);
          if (anName) ai.name = anName;
          info.anchor = ai;
        }
      }
      return info;
    }

    function selectionAction(opts) {
      opts = opts || {};
      var op = String(opts.operation || 'read').trim().toLowerCase();
      if (op === 'selectall' || op === 'select-all' || op === 'all') op = 'select_all';
      if (op === 'deselect' || op === 'remove') op = 'clear';
      var maxChars = Math.max(20, Math.min(200000, Number(opts.maxChars) || 4000));
      function finish(info, extra) {
        var out = {
          ok: true,
          operation: op,
          collapsed: info.collapsed,
          rangeCount: info.rangeCount,
          text: info.text,
          length: info.length,
          truncated: info.truncated,
          rect: info.rect,
          rects: info.rects,
          anchor: info.anchor,
          editable: info.editable,
          sensitive: info.sensitive,
          source: info.source,
        };
        if (info.selectionStart !== undefined && !info.sensitive) {
          out.selectionStart = info.selectionStart;
          out.selectionEnd = info.selectionEnd;
        }
        if (extra) {
          for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) out[k] = extra[k];
        }
        return out;
      }
      if (op === 'read' || op === 'copy') {
        return finish(readSelectionState(maxChars), { title: String(document.title || '') });
      }
      if (op === 'clear') {
        try {
          var s0 = window.getSelection ? window.getSelection() : null;
          if (s0) s0.removeAllRanges();
        } catch (e0) {}
        var ae = null;
        try { ae = document.activeElement; } catch (e1) {}
        if (selectionInputInfo(ae)) {
          try { ae.setSelectionRange(0, 0); } catch (e2) {}
        }
        return finish(readSelectionState(Math.min(maxChars, 300)));
      }
      if (op === 'select_all') {
        blurSelectionInput();
        var root = document.body || document.documentElement;
        if (!root) return fail('ELEMENT_NOT_FOUND', '页面没有可选内容');
        try {
          var rAll = document.createRange();
          rAll.selectNodeContents(root);
          var selAll = window.getSelection();
          selAll.removeAllRanges();
          selAll.addRange(rAll);
        } catch (e3) {
          return fail('TARGET_NOT_SELECTABLE', '全选页面文字失败: ' + ((e3 && e3.message) || String(e3)));
        }
        return finish(readSelectionState(Math.min(maxChars, 300)));
      }
      if (op === 'select') {
        if (!hasLocator(opts)) {
          return fail('PARAM_INVALID', 'selection select 需要定位条件（ref/selector/xpath/textMatch/role/label 等），或改用 operation=select_all');
        }
        var found = resolve(opts);
        if (!found.ok) return found;
        var el = found.el;
        if (el.closest && el.closest('[id^="__ihui_"]')) return fail('ELEMENT_NOT_FOUND', '不能选择宿主导入的界面元素');
        if (!isVisible(el)) return fail('ELEMENT_NOT_VISIBLE', '目标元素不可见，无法选择内容', { meta: metaOf(el) });
        var inputSel = selectionInputInfo(el);
        var hasStart = opts.start !== undefined && opts.start !== null && opts.start !== '';
        var hasEnd = opts.end !== undefined && opts.end !== null && opts.end !== '';
        if (inputSel) {
          var val = String(el.value || '');
          var st = 0;
          var en = val.length;
          if (hasStart) st = Math.floor(Number(opts.start));
          if (hasEnd) en = Math.floor(Number(opts.end));
          if (!Number.isFinite(st) || !Number.isFinite(en)) return fail('PARAM_INVALID', 'selection 的 start/end 必须是数字');
          st = Math.max(0, Math.min(val.length, st));
          en = Math.max(0, Math.min(val.length, en));
          if (st > en) return fail('PARAM_INVALID', 'selection 的 start 不能大于 end');
          try {
            el.focus();
            el.setSelectionRange(st, en);
          } catch (e4) {
            return fail('TARGET_NOT_SELECTABLE', '该输入框不支持选择文字: ' + ((e4 && e4.message) || String(e4)));
          }
        } else {
          if (hasStart || hasEnd) return fail('PARAM_INVALID', 'selection select 的 start/end 仅适用于 input/textarea');
          blurSelectionInput();
          try {
            if (el.scrollIntoView) el.scrollIntoView({ block: 'center', inline: 'center' });
          } catch (e5) {}
          try {
            var rr = document.createRange();
            rr.selectNodeContents(el);
            var s1 = window.getSelection();
            s1.removeAllRanges();
            s1.addRange(rr);
          } catch (e6) {
            return fail('TARGET_NOT_SELECTABLE', '该元素不支持选择内容: ' + ((e6 && e6.message) || String(e6)));
          }
        }
        var info = readSelectionState(Math.min(maxChars, 300));
        info.editable = inputSel ? true : (el.isContentEditable === true);
        return finish(info, { selectedTarget: metaOf(el) });
      }
      return fail('PARAM_INVALID', 'selection 不支持的 operation: ' + op + '（可选 read/select/select_all/clear/copy）');
    }

    var HIGHLIGHT_COLORS = {
      yellow: '#facc15', green: '#22c55e', blue: '#3b82f6',
      red: '#ef4444', purple: '#a855f7', orange: '#f97316'
    };
    var highlightState = null;
    var highlightRaf = 0;
    var highlightListeners = false;
    var HIGHLIGHT_ROOT_ID = '__ihui_agent_highlight_root';

    function highlightEnsure() {
      if (highlightState) return highlightState;
      try {
        var old = document.getElementById(HIGHLIGHT_ROOT_ID);
        if (old && old.parentNode) old.parentNode.removeChild(old);
      } catch (e0) {}
      var root = document.createElement('div');
      root.id = HIGHLIGHT_ROOT_ID;
      root.setAttribute('aria-hidden', 'true');
      root.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483647;overflow:visible;';
      (document.documentElement || document.body).appendChild(root);
      highlightState = { root: root, marks: [], seq: 0 };
      if (!highlightListeners) {
        highlightListeners = true;
        try {
          window.addEventListener('scroll', highlightSchedule, true);
          window.addEventListener('resize', highlightSchedule, true);
        } catch (e1) {}
      }
      return highlightState;
    }

    function highlightSchedule() {
      if (highlightRaf) return;
      try {
        highlightRaf = requestAnimationFrame(function () {
          highlightRaf = 0;
          highlightRefresh();
        });
      } catch (e) {
        highlightRefresh();
      }
    }

    function highlightRefresh() {
      var st = highlightState;
      if (!st) return;
      for (var i = 0; i < st.marks.length; i++) {
        var m = st.marks[i];
        var r = null;
        try {
          if (m.el && m.el.isConnected && m.el.getBoundingClientRect) r = m.el.getBoundingClientRect();
        } catch (e0) {}
        if (!r && m.rect) r = m.rect;
        if (!r || !m.box) continue;
        var pad = m.padding || 0;
        var left = Math.round(r.left - pad);
        var top = Math.round(r.top - pad);
        var w = Math.max(1, Math.round(r.width + pad * 2));
        var h = Math.max(1, Math.round(r.height + pad * 2));
        m.box.style.left = left + 'px';
        m.box.style.top = top + 'px';
        m.box.style.width = w + 'px';
        m.box.style.height = h + 'px';
        m.boxRect = { x: left, y: top, w: w, h: h };
        if (m.labelEl) m.labelEl.style.top = (top >= 28 ? -26 : 4) + 'px';
      }
    }

    function highlightRemove(id) {
      var st = highlightState;
      if (!st) return { removed: 0, remaining: 0 };
      var removed = 0;
      var wanted = id ? String(id) : '';
      for (var i = st.marks.length - 1; i >= 0; i--) {
        var m = st.marks[i];
        if (wanted && m.id !== wanted) continue;
        if (m.timer) {
          try { clearTimeout(m.timer); } catch (e0) {}
        }
        try {
          if (m.box && m.box.parentNode) m.box.parentNode.removeChild(m.box);
        } catch (e1) {}
        st.marks.splice(i, 1);
        removed++;
        if (wanted) break;
      }
      var remaining = st.marks.length;
      if (!remaining) {
        try {
          if (st.root && st.root.parentNode) st.root.parentNode.removeChild(st.root);
        } catch (e2) {}
        highlightState = null;
      }
      return { removed: removed, remaining: remaining };
    }

    function highlightList() {
      var st = highlightState;
      var marks = [];
      if (st) {
        highlightRefresh();
        for (var i = 0; i < st.marks.length; i++) {
          var m = st.marks[i];
          marks.push({
            id: m.id,
            annotation: m.annotation,
            label: m.label,
            color: m.color,
            padding: m.padding,
            rect: m.boxRect || null,
          });
        }
      }
      return {
        ok: true,
        operation: 'list',
        count: marks.length,
        marks: marks,
        rootPresent: !!(document.getElementById && document.getElementById(HIGHLIGHT_ROOT_ID)),
      };
    }

    function highlightAction(opts) {
      opts = opts || {};
      var op = String(opts.operation || 'show').trim().toLowerCase();
      if (op === 'mark' || op === 'add') op = 'show';
      if (op === 'remove' || op === 'hide') op = 'clear';
      if (op === 'list') return highlightList();
      if (op === 'clear') {
        var clearId = opts.id !== undefined && opts.id !== null ? String(opts.id) : '';
        var res = highlightRemove(clearId);
        return { ok: true, operation: 'clear', id: clearId || null, removed: res.removed, remaining: res.remaining };
      }
      if (op !== 'show') return fail('PARAM_INVALID', 'highlight 不支持的 operation: ' + op + '（可选 show/list/clear）');
      var colorName = String(opts.color || 'yellow').trim().toLowerCase();
      if (!HIGHLIGHT_COLORS[colorName]) {
        return fail('PARAM_INVALID', 'highlight 的 color 不支持: ' + colorName + '（可选 yellow/green/blue/red/purple/orange）');
      }
      var color = HIGHLIGHT_COLORS[colorName];
      var annotation = clip(opts.annotation === undefined || opts.annotation === null ? '' : String(opts.annotation), 80);
      var padding = Math.floor(Number(opts.padding));
      if (!Number.isFinite(padding)) padding = 4;
      padding = Math.max(0, Math.min(40, padding));
      var el = null;
      var targetRect = null;
      var via = '';
      if (opts.rect && typeof opts.rect === 'object') {
        var rx = Number(opts.rect.x);
        var ry = Number(opts.rect.y);
        var rw = Number(opts.rect.w !== undefined ? opts.rect.w : opts.rect.width);
        var rh = Number(opts.rect.h !== undefined ? opts.rect.h : opts.rect.height);
        if (!Number.isFinite(rx) || !Number.isFinite(ry) || !Number.isFinite(rw) || !Number.isFinite(rh) || rw <= 0 || rh <= 0) {
          return fail('PARAM_INVALID', 'highlight 的 rect 需要合法的 x/y/w/h（w、h 必须大于 0）');
        }
        if (Math.abs(rx) > 200000 || Math.abs(ry) > 200000 || rw > 200000 || rh > 200000) {
          return fail('PARAM_INVALID', 'highlight 的 rect 超出允许范围');
        }
        if (rx + rw <= 0 || ry + rh <= 0 || rx >= window.innerWidth || ry >= window.innerHeight) {
          return fail('COORD_OUT_OF_BOUNDS', 'highlight 的 rect 不在当前视口内');
        }
        targetRect = { left: rx, top: ry, width: rw, height: rh };
        via = 'rect';
      } else {
        if (!hasLocator(opts)) {
          return fail('PARAM_INVALID', 'highlight show 需要定位条件（ref/selector/xpath/textMatch/role/label 等）或 rect');
        }
        var found = resolve(opts);
        if (!found.ok) return found;
        el = found.el;
        if (el.closest && el.closest('[id^="__ihui_"]')) return fail('ELEMENT_NOT_FOUND', '不能高亮宿主导入的界面元素');
        if (opts.autoScroll !== false) {
          try {
            if (el.scrollIntoView) el.scrollIntoView({ block: 'center', inline: 'center' });
          } catch (e0) {}
        }
        if (!isVisible(el)) return fail('ELEMENT_NOT_VISIBLE', '目标元素不可见，无法高亮', { meta: metaOf(el) });
        targetRect = el.getBoundingClientRect();
        if (!(targetRect.width > 0 && targetRect.height > 0)) {
          return fail('ELEMENT_NOT_VISIBLE', '目标元素尺寸为 0，无法高亮', { meta: metaOf(el) });
        }
        if (targetRect.left >= window.innerWidth || targetRect.top >= window.innerHeight || targetRect.left + targetRect.width <= 0 || targetRect.top + targetRect.height <= 0) {
          return fail('COORD_OUT_OF_BOUNDS', '目标元素不在当前视口内，无法高亮', { meta: metaOf(el) });
        }
        via = found.via || 'locator';
      }
      var st = highlightEnsure();
      st.seq += 1;
      var id = 'hl-' + st.seq;
      var box = document.createElement('div');
      box.setAttribute('data-ihui-highlight-id', id);
      box.style.cssText = 'position:absolute;box-sizing:border-box;border:3px solid ' + color + ';border-radius:6px;background:' + color + '24;box-shadow:0 0 0 2px rgba(255,255,255,0.92),0 0 18px rgba(0,0,0,0.35);';
      var labelEl = null;
      var labelText = annotation || String(st.seq);
      if (labelText) {
        labelEl = document.createElement('div');
        labelEl.textContent = labelText;
        labelEl.style.cssText = 'position:absolute;left:-3px;top:-26px;display:inline-block;max-width:320px;padding:2px 8px;border-radius:6px;background:#111827;color:#ffffff;font:600 12px/18px "HarmonyOS Sans SC Reader","HarmonyOS Sans SC UI","HarmonyOS Sans SC","PingFang SC","Microsoft YaHei",sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 8px rgba(0,0,0,0.35);';
        box.appendChild(labelEl);
      }
      st.root.appendChild(box);
      var mark = {
        id: id,
        annotation: annotation,
        label: labelText,
        color: colorName,
        padding: padding,
        el: el,
        rect: targetRect,
        box: box,
        labelEl: labelEl,
        timer: null,
        boxRect: null,
      };
      st.marks.push(mark);
      while (st.marks.length > 100) {
        var oldest = st.marks.shift();
        if (oldest) {
          if (oldest.timer) { try { clearTimeout(oldest.timer); } catch (e1) {} }
          try {
            if (oldest.box && oldest.box.parentNode) oldest.box.parentNode.removeChild(oldest.box);
          } catch (e2) {}
        }
      }
      highlightRefresh();
      var duration = Math.floor(Number(opts.durationMs) || 0);
      if (!Number.isFinite(duration) || duration < 0) duration = 0;
      duration = Math.min(60000, duration);
      if (duration > 0) {
        if (duration < 300) duration = 300;
        mark.timer = setTimeout(function () { highlightRemove(id); }, duration);
      }
      var out = {
        ok: true,
        operation: 'show',
        id: id,
        annotation: annotation,
        label: labelText,
        color: colorName,
        padding: padding,
        via: via,
        rect: mark.boxRect,
        count: st.marks.length,
      };
      if (duration > 0) out.durationMs = duration;
      if (el) out.target = metaOf(el);
      else if (targetRect) out.targetRect = { x: Math.round(targetRect.left), y: Math.round(targetRect.top), w: Math.round(targetRect.width), h: Math.round(targetRect.height) };
      return out;
    }

    var INSPECT_DEFAULT_PROPS = [
      'display', 'position', 'visibility', 'opacity', 'pointer-events', 'z-index', 'box-sizing',
      'overflow-x', 'overflow-y', 'color', 'background-color', 'background-image',
      'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width',
      'border-top-style', 'border-top-color', 'border-radius', 'box-shadow',
      'outline-style', 'outline-width', 'outline-color', 'font-family', 'font-size', 'font-weight',
      'font-style', 'line-height', 'letter-spacing', 'text-align', 'text-decoration-line',
      'text-transform', 'white-space', 'cursor', 'transform', 'flex-direction', 'flex-wrap',
      'justify-content', 'align-items', 'gap', 'grid-template-columns', 'width', 'height',
      'min-width', 'min-height', 'max-width', 'max-height'
    ];

    function inspectRound2(n) {
      var v = Number(n);
      if (!Number.isFinite(v)) return 0;
      return Math.round(v * 100) / 100;
    }

    function inspectParent(node) {
      if (!node) return null;
      var p = node.parentElement || null;
      if (!p && node.getRootNode) {
        try {
          var root = node.getRootNode();
          if (root && root.host) p = root.host;
        } catch (e) {}
      }
      return p || null;
    }

    function inspectNormalizeProps(list) {
      var src = Array.isArray(list) && list.length ? list : INSPECT_DEFAULT_PROPS;
      var out = [];
      for (var i = 0; i < src.length && out.length < 40; i++) {
        var raw = String(src[i] == null ? '' : src[i]).trim();
        if (!raw) continue;
        var name = raw.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
        if (!/^(--[a-z0-9-]{1,38}|[a-z][a-z0-9-]{0,38})$/.test(name)) continue;
        if (out.indexOf(name) < 0) out.push(name);
      }
      return out;
    }

    function inspectParseColor(raw) {
      var s = String(raw == null ? '' : raw).trim().toLowerCase();
      if (!s || s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
      var m = s.match(/^rgba?\(([^)]+)\)$/);
      if (m) {
        var parts = m[1].replace(/\//g, ' ').split(/[\s,]+/).filter(function (v) { return v !== ''; });
        if (parts.length >= 3) {
          var r = Number(parts[0]), g = Number(parts[1]), b = Number(parts[2]);
          var a = parts.length > 3 ? Number(parts[3]) : 1;
          if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) && Number.isFinite(a)) {
            return {
              r: Math.max(0, Math.min(255, r)),
              g: Math.max(0, Math.min(255, g)),
              b: Math.max(0, Math.min(255, b)),
              a: Math.max(0, Math.min(1, a))
            };
          }
        }
      }
      var srgb = s.match(/^color\(srgb\s+([^)]+)\)$/);
      if (srgb) {
        var sp = srgb[1].replace(/\//g, ' ').split(/\s+/).filter(function (v) { return v !== ''; });
        if (sp.length >= 3) {
          var sr = Number(sp[0]) * 255, sg = Number(sp[1]) * 255, sb = Number(sp[2]) * 255;
          var sa = sp.length > 3 ? Number(sp[3]) : 1;
          if (Number.isFinite(sr) && Number.isFinite(sg) && Number.isFinite(sb) && Number.isFinite(sa)) {
            return {
              r: Math.max(0, Math.min(255, sr)),
              g: Math.max(0, Math.min(255, sg)),
              b: Math.max(0, Math.min(255, sb)),
              a: Math.max(0, Math.min(1, sa))
            };
          }
        }
      }
      return null;
    }

    function inspectComposite(fg, bg) {
      var a = fg.a + bg.a * (1 - fg.a);
      if (!(a > 0)) return { r: 0, g: 0, b: 0, a: 0 };
      return {
        r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
        g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
        b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
        a: a
      };
    }

    function inspectLuminance(c) {
      function channel(v) {
        var n = v / 255;
        return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
      }
      return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
    }

    function inspectBackground(el, view) {
      var layers = [];
      var cur = el;
      var guard = 0;
      while (cur && cur.nodeType === 1 && guard < 40) {
        var c = null;
        try { c = inspectParseColor(view.getComputedStyle(cur).backgroundColor); } catch (e) {}
        if (c && c.a > 0.0001) {
          layers.push(c);
          if (c.a >= 0.999) break;
        }
        cur = inspectParent(cur);
        guard += 1;
      }
      var base = { r: 255, g: 255, b: 255, a: 1 };
      for (var i = layers.length - 1; i >= 0; i--) base = inspectComposite(layers[i], base);
      return base;
    }

    function inspectActiveElement(doc) {
      var a = doc && doc.activeElement ? doc.activeElement : null;
      var guard = 0;
      while (a && a.shadowRoot && a.shadowRoot.activeElement && guard < 10) {
        a = a.shadowRoot.activeElement;
        guard += 1;
      }
      return a;
    }

    function inspectStyleAction(opts) {
      opts = opts || {};
      if (!hasLocator(opts)) {
        return fail('PARAM_INVALID', 'inspect 需要定位条件（ref/selector/xpath/textMatch/role/label 等或 x/y 坐标）');
      }
      var found = resolve(opts);
      if (!found.ok) return found;
      var el = found.el;
      if (el.closest && el.closest('[id^="__ihui_"]')) {
        return fail('ELEMENT_NOT_FOUND', '不能检查宿主导入的界面元素');
      }
      if (opts.autoScroll !== false && found.via !== 'coord') {
        try {
          if (el.scrollIntoView) el.scrollIntoView({ block: 'center', inline: 'center' });
        } catch (e0) {}
      }
      var doc = el.ownerDocument || document;
      var view = doc.defaultView || window;
      var cs = view.getComputedStyle(el);
      var rect = el.getBoundingClientRect();
      var vw = Number(view.innerWidth) || 0;
      var vh = Number(view.innerHeight) || 0;
      var vx0 = Math.max(0, rect.left);
      var vy0 = Math.max(0, rect.top);
      var vx1 = Math.min(vw, rect.right);
      var vy1 = Math.min(vh, rect.bottom);
      var iw = Math.max(0, vx1 - vx0);
      var ih = Math.max(0, vy1 - vy0);
      var area = Math.max(0, rect.width) * Math.max(0, rect.height);
      var visibleRatio = area > 0 ? (iw * ih) / area : 0;

      var props = inspectNormalizeProps(opts.props);
      var computed = {};
      for (var pi = 0; pi < props.length; pi++) {
        var val = '';
        try { val = String(cs.getPropertyValue(props[pi]) || ''); } catch (e1) {}
        computed[props[pi]] = clip(val, 160);
      }

      var box = {
        padding: [
          inspectRound2(parseFloat(cs.paddingTop) || 0),
          inspectRound2(parseFloat(cs.paddingRight) || 0),
          inspectRound2(parseFloat(cs.paddingBottom) || 0),
          inspectRound2(parseFloat(cs.paddingLeft) || 0)
        ],
        border: [
          inspectRound2(parseFloat(cs.borderTopWidth) || 0),
          inspectRound2(parseFloat(cs.borderRightWidth) || 0),
          inspectRound2(parseFloat(cs.borderBottomWidth) || 0),
          inspectRound2(parseFloat(cs.borderLeftWidth) || 0)
        ],
        margin: [
          inspectRound2(parseFloat(cs.marginTop) || 0),
          inspectRound2(parseFloat(cs.marginRight) || 0),
          inspectRound2(parseFloat(cs.marginBottom) || 0),
          inspectRound2(parseFloat(cs.marginLeft) || 0)
        ],
        scrollWidth: Number(el.scrollWidth) || 0,
        scrollHeight: Number(el.scrollHeight) || 0,
        clientWidth: Number(el.clientWidth) || 0,
        clientHeight: Number(el.clientHeight) || 0,
        scrollTop: inspectRound2(el.scrollTop),
        scrollLeft: inspectRound2(el.scrollLeft)
      };

      var hitTest = { skipped: true };
      if (opts.includeHitTest !== false) {
        if (!(rect.width > 0 && rect.height > 0)) {
          hitTest = { skipped: true, reason: 'zero_size' };
        } else if (!(vx1 > vx0 && vy1 > vy0)) {
          hitTest = { skipped: true, reason: 'out_of_viewport' };
        } else {
          var px = (vx0 + vx1) / 2;
          var py = (vy0 + vy1) / 2;
          var hit = null;
          try { hit = doc.elementFromPoint(px, py); } catch (e2) {}
          hitTest = {
            skipped: false,
            sampled: 'visible_center',
            x: inspectRound2(px),
            y: inspectRound2(py),
            occluded: hit ? !composedContains(el, hit) : false,
            hit: null
          };
          if (hit) {
            var hitInfo = { tag: String(hit.tagName || '').toLowerCase() };
            try { if (hit.id) hitInfo.id = clip(hit.id, 80); } catch (e3) {}
            try {
              var hcls = typeof hit.className === 'string' ? hit.className : (hit.getAttribute && hit.getAttribute('class')) || '';
              if (hcls) hitInfo.className = clip(hcls, 80);
            } catch (e4) {}
            try {
              var hrole = hit.getAttribute && hit.getAttribute('role');
              if (hrole) hitInfo.role = clip(hrole, 40);
            } catch (e5) {}
            try { hitInfo.text = clip(redactValue(hit, textOf(hit)), 80); } catch (e6) {}
            hitTest.hit = hitInfo;
            if (hitTest.occluded) hitTest.occluder = hitInfo;
          } else {
            hitTest.occluded = null;
            hitTest.reason = 'no_element_at_point';
          }
        }
      }

      var maxAnc = Math.floor(Number(opts.ancestors));
      if (!Number.isFinite(maxAnc)) maxAnc = 4;
      maxAnc = Math.max(0, Math.min(12, maxAnc));
      var ancestors = [];
      var cur = inspectParent(el);
      var guard = 0;
      while (cur && cur.nodeType === 1 && guard < maxAnc) {
        var cr = cur.getBoundingClientRect();
        var item = {
          tag: String(cur.tagName || '').toLowerCase(),
          rect: {
            x: inspectRound2(cr.left),
            y: inspectRound2(cr.top),
            w: inspectRound2(Math.max(0, cr.width)),
            h: inspectRound2(Math.max(0, cr.height))
          }
        };
        try { if (cur.id) item.id = clip(cur.id, 80); } catch (e7) {}
        try {
          var ccls = typeof cur.className === 'string' ? cur.className : (cur.getAttribute && cur.getAttribute('class')) || '';
          if (ccls) item.className = clip(ccls, 80);
        } catch (e8) {}
        try {
          var crole = cur.getAttribute && cur.getAttribute('role');
          if (crole) item.role = clip(crole, 40);
        } catch (e9) {}
        ancestors.push(item);
        cur = inspectParent(cur);
        guard += 1;
      }

      var contrast = null;
      var fg = inspectParseColor(cs.color);
      if (fg) {
        var bg = inspectBackground(el, view);
        var fgOver = inspectComposite(fg, bg);
        var l1 = inspectLuminance(fgOver);
        var l2 = inspectLuminance(bg);
        var ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        var fontSize = parseFloat(cs.fontSize) || 0;
        var fontWeight = parseInt(cs.fontWeight, 10) || 400;
        var largeText = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
        contrast = {
          foreground: 'rgb(' + Math.round(fgOver.r) + ', ' + Math.round(fgOver.g) + ', ' + Math.round(fgOver.b) + ')',
          background: 'rgb(' + Math.round(bg.r) + ', ' + Math.round(bg.g) + ', ' + Math.round(bg.b) + ')',
          ratio: inspectRound2(ratio),
          largeText: largeText,
          wcagAA: largeText ? ratio >= 3 : ratio >= 4.5,
          wcagAAA: largeText ? ratio >= 4.5 : ratio >= 7
        };
      }

      var active = inspectActiveElement(doc);
      return {
        ok: true,
        via: found.via || 'locator',
        target: metaOf(el),
        rect: {
          x: inspectRound2(rect.left),
          y: inspectRound2(rect.top),
          w: inspectRound2(Math.max(0, rect.width)),
          h: inspectRound2(Math.max(0, rect.height))
        },
        viewport: { w: vw, h: vh, dpr: Number(view.devicePixelRatio) || 1 },
        scroll: {
          x: inspectRound2(view.scrollX || 0),
          y: inspectRound2(view.scrollY || 0),
          docWidth: Number(doc.documentElement && doc.documentElement.scrollWidth) || 0,
          docHeight: Number(doc.documentElement && doc.documentElement.scrollHeight) || 0
        },
        visible: isVisible(el),
        displayed: cs.display !== 'none',
        visibleRatio: Math.round(visibleRatio * 1000) / 1000,
        inViewport: visibleRatio > 0,
        focused: !!active && active === el,
        focusWithin: !!active && composedContains(el, active),
        box: box,
        hitTest: hitTest,
        computed: computed,
        ancestors: ancestors,
        contrast: contrast
      };
    }

    // ==================== 页面体检 audit：无障碍 / 搜索引擎 / 性能 ====================
    var AUDIT_CATEGORIES = ['a11y', 'seo', 'performance'];

    function auditCss(el) {
      try {
        var tag = String(el.tagName || '').toLowerCase();
        if (!tag) return '';
        var out = tag;
        if (el.id) out += '#' + clip(el.id, 60);
        else {
          var cls = typeof el.className === 'string' ? el.className : (el.getAttribute && el.getAttribute('class')) || '';
          var first = collapse(cls).split(' ')[0];
          if (first) out += '.' + clip(first, 40);
        }
        return out;
      } catch (e) {
        return '';
      }
    }

    function auditRef(el, extra) {
      var out = { selector: auditCss(el) };
      try {
        var tag = String(el.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') {
          var ty = el.getAttribute && el.getAttribute('type');
          var hint = (el.getAttribute && (el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.getAttribute('title') || el.getAttribute('name'))) || '';
          out.text = clip((ty ? '[' + ty + '] ' : '') + hint, 80);
        } else {
          var txt = el.getAttribute && el.getAttribute('alt');
          if (!txt) txt = el.innerText || el.textContent || '';
          out.text = clip(redactValue(el, String(txt)), 80);
        }
      } catch (e1) {}
      if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) out[k] = extra[k];
      return out;
    }

    function auditSkip(el) {
      try {
        if (!el || el.nodeType !== 1) return true;
        if (el.closest && el.closest('[id^="__ihui_"]')) return true;
        var tag = String(el.tagName || '').toLowerCase();
        return tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'template' || tag === 'head' || tag === 'meta' || tag === 'link' || tag === 'title';
      } catch (e) {
        return true;
      }
    }

    function auditAccessibleName(el) {
      var label = labelTextOf(el);
      if (label) return label;
      try {
        var tag = String(el.tagName || '').toLowerCase();
        if (tag === 'img') return collapse(el.getAttribute('alt') || el.getAttribute('title') || '');
        if (tag === 'input') {
          var ty = String(el.getAttribute('type') || 'text').toLowerCase();
          if (ty === 'button' || ty === 'submit' || ty === 'reset') return collapse(el.value || '');
          if (ty === 'image') return collapse(el.getAttribute('alt') || el.value || '');
        }
        if (el.getAttribute && el.getAttribute('title')) return collapse(el.getAttribute('title'));
        if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
          var txt = collapse(el.innerText || el.textContent || '');
          if (!txt && el.querySelector) {
            var im = el.querySelector('img[alt]');
            if (im) txt = collapse(im.getAttribute('alt') || '');
          }
          return txt;
        }
      } catch (e) {}
      return '';
    }

    function auditDirectText(el) {
      try {
        var parts = [];
        var nodes = el.childNodes || [];
        for (var i = 0; i < nodes.length; i++) {
          if (nodes[i] && nodes[i].nodeType === 3) {
            var v = collapse(nodes[i].nodeValue || '');
            if (v) parts.push(v);
          }
        }
        return parts.join(' ');
      } catch (e) {
        return '';
      }
    }

    function auditHeadingLevel(el) {
      var tag = String(el.tagName || '').toLowerCase();
      return /^h[1-6]$/.test(tag) ? Number(tag.charAt(1)) : 0;
    }

    function auditDomStats() {
      var count = 0;
      var maxDepth = 0;
      var guard = 0;
      function walk(node, depth) {
        if (!node || guard > 30000) return;
        var kids = node.children || [];
        for (var i = 0; i < kids.length; i++) {
          guard += 1;
          if (guard > 30000) return;
          count += 1;
          if (depth + 1 > maxDepth) maxDepth = depth + 1;
          var child = kids[i];
          if (child.shadowRoot) walk(child.shadowRoot, depth + 1);
          walk(child, depth + 1);
        }
      }
      try { walk(document, 0); } catch (e) {}
      return { nodes: count, maxDepth: maxDepth };
    }

    function auditColorContrast(el, view, cs) {
      var fg = inspectParseColor(cs.color);
      if (!fg) return null;
      var bg = inspectBackground(el, view);
      var fgOver = inspectComposite(fg, bg);
      var l1 = inspectLuminance(fgOver);
      var l2 = inspectLuminance(bg);
      var ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      var fontSize = parseFloat(cs.fontSize) || 0;
      var fontWeight = parseInt(cs.fontWeight, 10) || 400;
      var largeText = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      return {
        ratio: inspectRound2(ratio),
        required: largeText ? 3 : 4.5,
        largeText: largeText,
        foreground: 'rgb(' + Math.round(fgOver.r) + ', ' + Math.round(fgOver.g) + ', ' + Math.round(fgOver.b) + ')',
        background: 'rgb(' + Math.round(bg.r) + ', ' + Math.round(bg.g) + ', ' + Math.round(bg.b) + ')'
      };
    }

    function auditPage(opts) {
      opts = opts || {};
      var wanted = Array.isArray(opts.categories) && opts.categories.length ? opts.categories : AUDIT_CATEGORIES.slice();
      var includePassed = opts.includePassed === true;
      var maxExamples = Math.floor(Number(opts.maxExamples));
      if (!Number.isFinite(maxExamples)) maxExamples = 2;
      maxExamples = Math.max(0, Math.min(5, maxExamples));
      var known = {};
      for (var wc = 0; wc < wanted.length; wc++) {
        if (AUDIT_CATEGORIES.indexOf(wanted[wc]) < 0) {
          return fail('PARAM_INVALID', 'audit 的 categories 只支持 a11y / seo / performance');
        }
        known[wanted[wc]] = true;
      }

      var all = allElements();
      var visible = [];
      for (var ai = 0; ai < all.length; ai++) {
        var ael = all[ai];
        if (auditSkip(ael)) continue;
        if (isVisible(ael)) visible.push(ael);
      }
      var doc = document;
      var view = window;
      var head = doc.head || doc.documentElement;
      var htmlEl = doc.documentElement;
      var checks = { a11y: [], seo: [], performance: [] };
      var stats = {
        elements: all.length,
        visibleElements: visible.length,
        images: 0,
        links: 0,
        buttons: 0,
        inputs: 0,
        forms: 0,
        headings: 0,
        iframes: 0,
        videos: 0,
        scripts: doc.scripts ? doc.scripts.length : 0,
        stylesheets: 0
      };
      var i, el, tag, rect, cls;

      function addCheck(cat, id, title, status, weight, count, detail, examples) {
        var ex = Array.isArray(examples) ? examples.slice(0, maxExamples) : [];
        checks[cat].push({
          id: id,
          title: title,
          status: status,
          weight: weight,
          count: count || 0,
          detail: clip(detail || '', 400),
          examples: ex
        });
      }

      function addCountCheck(cat, id, title, severity, weight, count, detail, examples) {
        addCheck(cat, id, title, count > 0 ? severity : 'pass', weight, count, count > 0 ? detail : '', examples || []);
      }

      // ---------- 共用统计 ----------
      var imgs = [], links = [], buttons = [], controls = [], inputs = [], forms = [], headings = [], iframes = [], videos = [], ids = {};
      var duplicateEls = [];
      var docs = [];
      for (i = 0; i < all.length; i++) {
        el = all[i];
        if (auditSkip(el)) continue;
        tag = String(el.tagName || '').toLowerCase();
        if (tag === 'img') imgs.push(el);
        if (tag === 'a') links.push(el);
        if (tag === 'button') buttons.push(el);
        if (tag === 'form') forms.push(el);
        if (tag === 'iframe' || tag === 'frame') iframes.push(el);
        if (tag === 'video') videos.push(el);
        if (tag === 'input' || tag === 'textarea' || tag === 'select') inputs.push(el);
        if (tag === 'link' && String(el.getAttribute('rel') || '').toLowerCase().split(/\s+/).indexOf('stylesheet') >= 0) stats.stylesheets += 1;
        var hl = auditHeadingLevel(el);
        if (hl) headings.push(el);
        if (el.id) {
          var di = docs.indexOf(el.ownerDocument || doc);
          if (di < 0) { docs.push(el.ownerDocument || doc); di = docs.length - 1; }
          var key = di + '::' + el.id;
          ids[key] = (ids[key] || 0) + 1;
          if (ids[key] === 2) duplicateEls.push(el);
        }
      }
      stats.images = imgs.length;
      stats.links = links.length;
      stats.buttons = buttons.length;
      stats.inputs = inputs.length;
      stats.forms = forms.length;
      stats.headings = headings.length;
      stats.iframes = iframes.length;
      stats.videos = videos.length;

      // ---------- 无障碍 a11y ----------
      if (known.a11y) {
        addCountCheck('a11y', 'html-lang', '页面语言声明', 'warn', 8,
          htmlEl && !collapse(htmlEl.getAttribute('lang') || '') ? 1 : 0,
          '缺少 html[lang]，屏幕阅读器无法选择正确发音', [auditRef(htmlEl || doc.body || doc)]);

        var noAlt = [];
        for (i = 0; i < imgs.length; i++) {
          el = imgs[i];
          if (!isVisible(el)) continue;
          if (el.getAttribute('aria-hidden') === 'true') continue;
          if (String(el.getAttribute('role') || '').toLowerCase() === 'presentation') continue;
          if (!el.hasAttribute('alt')) noAlt.push(auditRef(el));
        }
        addCountCheck('a11y', 'image-alt', '图片替代文本', 'fail', 12, noAlt.length, '图片缺少 alt 文本，读屏用户无法获知图片含义', noAlt);

        var badControl = [];
        for (i = 0; i < visible.length; i++) {
          el = visible[i];
          tag = String(el.tagName || '').toLowerCase();
          var role = String((el.getAttribute && el.getAttribute('role')) || '').toLowerCase().split(/\s+/)[0];
          var interactive = (tag === 'a' && el.hasAttribute('href')) || tag === 'button' || role === 'button' || role === 'link' || role === 'checkbox' || role === 'radio' || role === 'switch' || role === 'tab' || role === 'menuitem' || role === 'option';
          if (tag === 'input') {
            var ity = String(el.getAttribute('type') || 'text').toLowerCase();
            interactive = ity === 'button' || ity === 'submit' || ity === 'reset' || ity === 'image';
          }
          if (!interactive) continue;
          if (el.disabled === true || (el.getAttribute && el.getAttribute('aria-disabled') === 'true')) continue;
          if (!collapse(auditAccessibleName(el))) badControl.push(auditRef(el));
        }
        addCountCheck('a11y', 'control-name', '按钮与链接可访问名称', 'fail', 15, badControl.length, '按钮或链接没有可读名称（文字、aria-label 或 title）', badControl);

        var noLabel = [], placeholderOnly = [];
        for (i = 0; i < inputs.length; i++) {
          el = inputs[i];
          if (!isVisible(el)) continue;
          tag = String(el.tagName || '').toLowerCase();
          var ty = String((el.getAttribute && el.getAttribute('type')) || 'text').toLowerCase();
          if (tag === 'input' && (ty === 'hidden' || ty === 'submit' || ty === 'button' || ty === 'reset' || ty === 'image')) continue;
          if (tag === 'input' && ty === 'file') continue;
          if (el.disabled === true) continue;
          if (collapse(labelTextOf(el)) || collapse(el.getAttribute && el.getAttribute('title') || '')) continue;
          if (tag === 'input' && (ty === 'button' || ty === 'submit' || ty === 'reset')) continue;
          if (collapse(el.getAttribute && el.getAttribute('placeholder') || '')) placeholderOnly.push(auditRef(el));
          else noLabel.push(auditRef(el));
        }
        addCountCheck('a11y', 'form-label', '表单控件标签', 'fail', 15, noLabel.length, '输入控件缺少 label、aria-label 或 title，读屏用户无法辨认字段', noLabel);
        addCountCheck('a11y', 'placeholder-label', '仅用占位提示代替标签', 'warn', 6, placeholderOnly.length, '控件只有 placeholder，输入后提示会消失，建议补充正式标签', placeholderOnly);

        var jumpEls = [], prevLevel = 0;
        for (i = 0; i < headings.length; i++) {
          el = headings[i];
          if (!isVisible(el)) continue;
          var lv = auditHeadingLevel(el);
          if (prevLevel > 0 && lv > prevLevel + 1) jumpEls.push(auditRef(el, { from: prevLevel, to: lv }));
          prevLevel = lv;
        }
        addCountCheck('a11y', 'heading-order', '标题层级顺序', 'warn', 6, jumpEls.length, '标题层级出现跳级（例如 h2 直接跳到 h4），会打乱读屏和文档大纲', jumpEls);

        addCountCheck('a11y', 'duplicate-id', '重复的元素 id', 'fail', 8, duplicateEls.length, '同一文档内出现重复 id，会导致标签关联和无障碍属性引用错位', duplicateEls.map(function (x) { return auditRef(x, { id: clip(x.id, 60) }); }));

        var noTitleFrame = [];
        for (i = 0; i < iframes.length; i++) {
          el = iframes[i];
          if (!isVisible(el)) continue;
          if (!collapse(el.getAttribute('title') || '')) noTitleFrame.push(auditRef(el));
        }
        addCountCheck('a11y', 'iframe-title', '内嵌框架标题', 'fail', 8, noTitleFrame.length, 'iframe 缺少 title，读屏用户无法知道框架内容', noTitleFrame);

        var posTab = [];
        for (i = 0; i < all.length; i++) {
          el = all[i];
          if (auditSkip(el)) continue;
          var ti = el.getAttribute && el.getAttribute('tabindex');
          if (ti != null && Number(ti) > 0) posTab.push(auditRef(el, { tabindex: Number(ti) }));
        }
        addCountCheck('a11y', 'positive-tabindex', '正数 tabindex', 'warn', 5, posTab.length, '正数 tabindex 会打乱自然键盘焦点顺序，建议用 0 或 DOM 顺序控制', posTab);

        var lowContrast = [];
        var contrastScanned = 0;
        for (i = 0; i < visible.length && contrastScanned < 800; i++) {
          el = visible[i];
          tag = String(el.tagName || '').toLowerCase();
          if (tag === 'select' || tag === 'option' || tag === 'optgroup' || tag === 'textarea' || tag === 'input') continue;
          if (el.closest && el.closest('[aria-hidden="true"]')) continue;
          if (el.disabled === true) continue;
          var direct = auditDirectText(el);
          if (!direct) continue;
          var ownerView = (el.ownerDocument && el.ownerDocument.defaultView) || view;
          var ecs;
          try { ecs = ownerView.getComputedStyle(el); } catch (eC) { continue; }
          if (!ecs || ecs.visibility === 'hidden' || ecs.display === 'none' || Number(ecs.opacity) === 0) continue;
          contrastScanned += 1;
          var cc = auditColorContrast(el, ownerView, ecs);
          if (cc && cc.ratio < cc.required) {
            lowContrast.push(auditRef(el, { text: clip(direct, 60), ratio: cc.ratio, required: cc.required, largeText: cc.largeText, foreground: cc.foreground, background: cc.background }));
          }
        }
        addCountCheck('a11y', 'contrast', '文字对比度', 'fail', 12, lowContrast.length, '按计算颜色估算，' + lowContrast.length + ' 处文字对比度低于 WCAG 标准（普通文字 4.5:1，大字号 3:1）；背景图不参与计算', lowContrast);

        var smallTap = [];
        for (i = 0; i < visible.length; i++) {
          el = visible[i];
          tag = String(el.tagName || '').toLowerCase();
          var rl = String((el.getAttribute && el.getAttribute('role')) || '').toLowerCase().split(/\s+/)[0];
          var tappable = tag === 'button' || tag === 'summary' || tag === 'select' || (tag === 'a' && el.hasAttribute('href')) || rl === 'button' || rl === 'link' || rl === 'checkbox' || rl === 'radio' || rl === 'switch' || rl === 'tab';
          if (tag === 'input') {
            var tty = String(el.getAttribute('type') || 'text').toLowerCase();
            tappable = tty === 'checkbox' || tty === 'radio' || tty === 'button' || tty === 'submit' || tty === 'reset' || tty === 'file';
          }
          if (!tappable) continue;
          if (el.disabled === true) continue;
          if (tag === 'a') {
            try {
              var acs = ((el.ownerDocument && el.ownerDocument.defaultView) || view).getComputedStyle(el);
              var parentText = el.parentElement ? collapse(el.parentElement.innerText || '') : '';
              if (acs.display === 'inline' && parentText.length > collapse(textOf(el)).length + 8) continue;
            } catch (eT) {}
          }
          rect = el.getBoundingClientRect();
          if (!(rect.width > 0 && rect.height > 0)) continue;
          if (rect.width < 24 || rect.height < 24) {
            smallTap.push(auditRef(el, { width: inspectRound2(rect.width), height: inspectRound2(rect.height), min: 24 }));
          }
        }
        addCountCheck('a11y', 'tap-target', '触控目标尺寸', 'warn', 6, smallTap.length, '可点击目标小于 24×24 像素（WCAG 2.5.8 最低档），移动端容易误触', smallTap);

        var noTrack = [];
        for (i = 0; i < videos.length; i++) {
          el = videos[i];
          if (!isVisible(el)) continue;
          var tracks = el.querySelectorAll ? el.querySelectorAll('track') : [];
          var hasCaption = false;
          for (var tk = 0; tk < tracks.length; tk++) {
            var kind = String(tracks[tk].getAttribute('kind') || '').toLowerCase();
            if ((kind === 'captions' || kind === 'subtitles') && tracks[tk].hasAttribute('src')) { hasCaption = true; break; }
          }
          if (!hasCaption) noTrack.push(auditRef(el));
        }
        addCountCheck('a11y', 'video-captions', '视频字幕轨道', 'warn', 6, noTrack.length, '视频缺少 captions 或 subtitles 字幕轨道', noTrack);
      }

      // ---------- 搜索引擎 seo ----------
      if (known.seo) {
        var title = collapse(doc.title || '');
        var titleLen = title.length;
        if (!title) addCheck('seo', 'title', '页面标题', 'fail', 12, 1, '页面没有 title，搜索结果无法显示标题', []);
        else if (titleLen < 10 || titleLen > 60) addCheck('seo', 'title', '页面标题', 'warn', 5, 1, '当前标题 ' + titleLen + ' 字，建议控制在 10-60 字：' + clip(title, 80), []);
        else addCheck('seo', 'title', '页面标题', 'pass', 5, 0, '', []);

        var desc = '';
        var metas = doc.querySelectorAll ? doc.querySelectorAll('meta') : [];
        var robots = '';
        var og = { 'og:title': '', 'og:description': '', 'og:image': '' };
        for (i = 0; i < metas.length; i++) {
          var mn = String(metas[i].getAttribute('name') || metas[i].getAttribute('property') || '').toLowerCase();
          var mc = collapse(metas[i].getAttribute('content') || '');
          if (mn === 'description') desc = mc;
          if (mn === 'robots') robots = mc.toLowerCase();
          if (Object.prototype.hasOwnProperty.call(og, mn) && mc) og[mn] = mc;
        }
        var descLen = desc.length;
        if (!desc) addCheck('seo', 'description', '页面描述', 'fail', 10, 1, '缺少 meta description，搜索摘要可能被随机截取', []);
        else if (descLen < 20 || descLen > 160) addCheck('seo', 'description', '页面描述', 'warn', 5, 1, '当前描述 ' + descLen + ' 字，建议控制在 20-160 字', []);
        else addCheck('seo', 'description', '页面描述', 'pass', 5, 0, '', []);

        var h1s = [];
        for (i = 0; i < headings.length; i++) {
          if (String(headings[i].tagName || '').toLowerCase() === 'h1' && isVisible(headings[i])) h1s.push(headings[i]);
        }
        if (h1s.length === 0) addCheck('seo', 'h1', '页面主标题 h1', 'fail', 8, 1, '页面没有 h1 主标题，主题层级不清晰', []);
        else if (h1s.length > 1) addCheck('seo', 'h1', '页面主标题 h1', 'warn', 4, h1s.length, '页面有 ' + h1s.length + ' 个 h1，建议保留 1 个主标题', h1s.map(function (x) { return auditRef(x); }));
        else addCheck('seo', 'h1', '页面主标题 h1', 'pass', 8, 0, '', []);

        var vp = null;
        for (i = 0; i < metas.length; i++) {
          if (String(metas[i].getAttribute('name') || '').toLowerCase() === 'viewport') vp = collapse(metas[i].getAttribute('content') || '');
        }
        if (!vp) addCheck('seo', 'viewport', '移动端视口配置', 'fail', 8, 1, '缺少 viewport 元信息，移动端会按桌面宽度缩放', []);
        else if (/user-scalable\s*=\s*no/.test(vp) || /maximum-scale\s*=\s*1(\.0+)?(\s*,|$)/.test(vp)) addCheck('seo', 'viewport', '移动端视口配置', 'warn', 5, 1, 'viewport 禁止或限制缩放：' + vp, []);
        else addCheck('seo', 'viewport', '移动端视口配置', 'pass', 5, 0, '', []);

        var canon = doc.querySelectorAll ? doc.querySelectorAll('link[rel="canonical"]') : [];
        if (canon.length === 0) addCheck('seo', 'canonical', '规范链接 canonical', 'info', 0, 1, '未声明 canonical（可选项，多地址同内容站点建议补充）', []);
        else if (canon.length > 1) addCheck('seo', 'canonical', '规范链接 canonical', 'warn', 3, canon.length, '页面声明了多个 canonical 链接', []);
        else {
          var chref = collapse(canon[0].getAttribute('href') || '');
          if (!/^https?:\/\//i.test(chref)) addCheck('seo', 'canonical', '规范链接 canonical', 'warn', 3, 1, 'canonical 不是绝对地址：' + clip(chref, 100), []);
          else addCheck('seo', 'canonical', '规范链接 canonical', 'pass', 3, 0, '', []);
        }

        var missingOg = [];
        for (var ogKey in og) if (Object.prototype.hasOwnProperty.call(og, ogKey) && !og[ogKey]) missingOg.push(ogKey);
        addCountCheck('seo', 'social-meta', '社交分享元信息', 'warn', 4, missingOg.length, '缺少 Open Graph 字段：' + missingOg.join('、') + '（分享到社交平台时没有图文预览）', []);

        var jsonLd = doc.querySelectorAll ? doc.querySelectorAll('script[type="application/ld+json"], [itemscope]') : [];
        if (jsonLd.length > 0) addCheck('seo', 'structured-data', '结构化数据', 'pass', 1, 0, '', []);
        else addCheck('seo', 'structured-data', '结构化数据', 'info', 0, 1, '未检测到 JSON-LD 或微数据（可选；商品、文章、问答等页面建议补充）', []);

        addCountCheck('seo', 'noindex', '允许搜索引擎收录', 'warn', 6, /noindex/.test(robots) ? 1 : 0, 'meta robots 声明了 noindex，此页面不会被搜索引擎收录', []);
      }

      // ---------- 性能 performance ----------
      var metrics = {
        url: String(location.href || '').split(/[?#]/)[0],
        readyState: String(doc.readyState || ''),
        viewport: { width: Number(view.innerWidth) || 0, height: Number(view.innerHeight) || 0, dpr: Number(view.devicePixelRatio) || 1 },
        ttfbMs: null,
        fcpMs: null,
        domContentLoadedMs: null,
        loadMs: null,
        resourceCount: 0,
        transferBytes: 0,
        slowResourceCount: 0,
        slowResources: [],
        domNodes: 0,
        maxDomDepth: 0,
        jsHeapUsedMB: null,
        jsHeapTotalMB: null
      };
      try {
        var navEntries = view.performance && view.performance.getEntriesByType ? view.performance.getEntriesByType('navigation') : [];
        var nav = navEntries && navEntries.length ? navEntries[0] : null;
        if (nav) {
          if (nav.responseStart > 0) metrics.ttfbMs = Math.round(nav.responseStart - nav.startTime);
          if (nav.domContentLoadedEventEnd > 0) metrics.domContentLoadedMs = Math.round(nav.domContentLoadedEventEnd - nav.startTime);
          if (nav.loadEventEnd > 0) metrics.loadMs = Math.round(nav.loadEventEnd - nav.startTime);
        } else if (view.performance && view.performance.timing) {
          var tm = view.performance.timing;
          if (tm.responseStart > 0 && tm.navigationStart > 0) metrics.ttfbMs = Math.max(0, tm.responseStart - tm.navigationStart);
          if (tm.domContentLoadedEventEnd > 0 && tm.navigationStart > 0) metrics.domContentLoadedMs = Math.max(0, tm.domContentLoadedEventEnd - tm.navigationStart);
          if (tm.loadEventEnd > 0 && tm.navigationStart > 0) metrics.loadMs = Math.max(0, tm.loadEventEnd - tm.navigationStart);
        }
        var paints = view.performance && view.performance.getEntriesByType ? view.performance.getEntriesByType('paint') : [];
        for (i = 0; paints && i < paints.length; i++) {
          if (paints[i].name === 'first-contentful-paint') metrics.fcpMs = Math.round(paints[i].startTime);
        }
        var resEntries = view.performance && view.performance.getEntriesByType ? view.performance.getEntriesByType('resource') : [];
        metrics.resourceCount = resEntries ? resEntries.length : 0;
        var slow = [];
        for (i = 0; resEntries && i < resEntries.length; i++) {
          var re = resEntries[i];
          var sz = Number(re.transferSize) || Number(re.encodedBodySize) || 0;
          if (sz > 0) metrics.transferBytes += sz;
          if ((Number(re.duration) || 0) > 1000) {
            slow.push({ url: String(re.name || '').split(/[?#]/)[0].slice(0, 120), durationMs: Math.round(re.duration), type: String(re.initiatorType || '') });
          }
        }
        slow.sort(function (a, b) { return b.durationMs - a.durationMs; });
        metrics.slowResourceCount = slow.length;
        metrics.slowResources = slow.slice(0, 3);
        var domStats = auditDomStats();
        metrics.domNodes = domStats.nodes;
        metrics.maxDomDepth = domStats.maxDepth;
        if (view.performance && view.performance.memory) {
          var mem = view.performance.memory;
          if (Number(mem.usedJSHeapSize) > 0) metrics.jsHeapUsedMB = Math.round((Number(mem.usedJSHeapSize) / 1048576) * 10) / 10;
          if (Number(mem.totalJSHeapSize) > 0) metrics.jsHeapTotalMB = Math.round((Number(mem.totalJSHeapSize) / 1048576) * 10) / 10;
        }
      } catch (eP) {}

      if (known.performance) {
        function perfCheck(id, title, value, goodAt, warnAt, weight, unit, extra) {
          if (value == null || !Number.isFinite(Number(value))) {
            addCheck('performance', id, title, 'info', 0, 1, '当前环境未提供该指标', extra || []);
            return;
          }
          var v = Number(value);
          var status = v <= goodAt ? 'pass' : v <= warnAt ? 'warn' : 'fail';
          addCheck('performance', id, title, status, weight, status === 'pass' ? 0 : 1, status === 'pass' ? '' : title + ' ' + Math.round(v) + unit + '，建议 ≤ ' + goodAt + unit, extra || []);
        }
        perfCheck('ttfb', '首字节时间 TTFB', metrics.ttfbMs, 800, 1800, 10, ' 毫秒', [{ selector: 'document', text: 'TTFB' }]);
        perfCheck('fcp', '首次内容绘制 FCP', metrics.fcpMs, 1800, 3000, 10, ' 毫秒', [{ selector: 'document', text: 'FCP' }]);
        perfCheck('load', '页面加载完成时间', metrics.loadMs, 2500, 5000, 8, ' 毫秒', [{ selector: 'document', text: 'load' }]);
        perfCheck('dom-size', 'DOM 节点数量', metrics.domNodes, 1500, 3000, 6, ' 个', [{ selector: 'document', text: 'DOM' }]);
        perfCheck('resource-count', '资源请求数量', metrics.resourceCount, 100, 200, 4, ' 个', []);
        perfCheck('slow-resources', '慢资源数量（>1 秒）', metrics.slowResourceCount, 0, 3, 5, ' 个', metrics.slowResources);
        if (metrics.transferBytes > 0) {
          var mb = metrics.transferBytes / 1048576;
          var rStatus = mb <= 2 ? 'pass' : mb <= 5 ? 'warn' : 'fail';
          addCheck('performance', 'transfer-bytes', '资源传输体积', rStatus, 6, rStatus === 'pass' ? 0 : 1, rStatus === 'pass' ? '' : '已统计资源传输 ' + Math.round(mb * 10) / 10 + ' MB，建议 ≤ 2 MB（跨域资源可能未提供体积）', []);
        } else {
          addCheck('performance', 'transfer-bytes', '资源传输体积', 'info', 0, 1, '当前环境未返回资源传输体积（可能是跨域或缓存资源）', []);
        }
        var blocking = 0;
        if (head) {
          var headScripts = head.querySelectorAll ? head.querySelectorAll('script[src]') : [];
          for (i = 0; i < headScripts.length; i++) {
            var sc = headScripts[i];
            var stype = String(sc.getAttribute('type') || '').toLowerCase();
            if (stype === 'module') continue;
            if (!sc.hasAttribute('async') && !sc.hasAttribute('defer')) blocking += 1;
          }
        }
        addCountCheck('performance', 'render-blocking-scripts', '阻塞渲染的头部脚本', 'warn', 5, blocking, 'head 中有 ' + blocking + ' 个同步外链脚本会阻塞渲染，建议加 defer/async', []);
      }

      // ---------- 汇总与评分 ----------
      function buildCategory(cat) {
        var list = checks[cat] || [];
        var deduction = 0, passed = 0, warnings = 0, failed = 0, infos = 0;
        for (var ci = 0; ci < list.length; ci++) {
          var item = list[ci];
          if (item.status === 'pass') passed += 1;
          else if (item.status === 'fail') { failed += 1; deduction += item.weight || 0; }
          else if (item.status === 'warn') { warnings += 1; deduction += (item.weight || 0) * 0.5; }
          else infos += 1;
        }
        var score = Math.max(0, Math.round(100 - deduction));
        var outChecks = [];
        for (var co = 0; co < list.length; co++) {
          var c = list[co];
          if (!includePassed && c.status === 'pass') continue;
          outChecks.push({
            id: c.id,
            title: c.title,
            status: c.status,
            count: c.count,
            detail: c.detail,
            examples: c.examples
          });
        }
        return {
          score: score,
          counts: { total: list.length, passed: passed, warnings: warnings, failed: failed, infos: infos },
          checks: outChecks
        };
      }

      var categoryOut = {};
      var scoreSum = 0, scoreCount = 0;
      var totalPassed = 0, totalWarnings = 0, totalFailed = 0, totalInfos = 0, totalChecks = 0;
      var priority = [];
      for (var ci2 = 0; ci2 < wanted.length; ci2++) {
        var catName = wanted[ci2];
        if (catName === 'performance') categoryOut.performance = buildCategory('performance');
        else categoryOut[catName] = buildCategory(catName);
        var built = categoryOut[catName];
        scoreSum += built.score;
        scoreCount += 1;
        totalChecks += built.counts.total;
        totalPassed += built.counts.passed;
        totalWarnings += built.counts.warnings;
        totalFailed += built.counts.failed;
        totalInfos += built.counts.infos;
        var rawList = checks[catName] || [];
        for (var pi = 0; pi < rawList.length; pi++) {
          if (rawList[pi].status === 'fail' || rawList[pi].status === 'warn') {
            priority.push({
              category: catName,
              id: rawList[pi].id,
              title: rawList[pi].title,
              status: rawList[pi].status,
              count: rawList[pi].count,
              weight: rawList[pi].weight || 0
            });
          }
        }
      }
      priority.sort(function (a, b) {
        if (a.status !== b.status) return a.status === 'fail' ? -1 : 1;
        return (b.weight || 0) - (a.weight || 0);
      });
      var topIds = [];
      for (var pj = 0; pj < priority.length && topIds.length < 6; pj++) {
        topIds.push(priority[pj].category + ':' + priority[pj].id);
      }
      var overall = scoreCount ? Math.round(scoreSum / scoreCount) : 0;
      var overallStatus = overall >= 85 ? 'good' : overall >= 60 ? 'fair' : 'poor';
      return {
        ok: true,
        action: 'audit',
        url: metrics.url,
        title: collapse(doc.title || ''),
        generatedAt: Date.now(),
        categories: wanted.slice(),
        summary: {
          overallScore: overall,
          status: overallStatus,
          checks: { total: totalChecks, passed: totalPassed, warnings: totalWarnings, failed: totalFailed, infos: totalInfos },
          scores: (function () {
            var sc = {};
            for (var si = 0; si < wanted.length; si++) sc[wanted[si]] = categoryOut[wanted[si]].score;
            return sc;
          })(),
          topIssues: topIds
        },
        stats: stats,
        metrics: metrics,
        audit: categoryOut
      };
    }

    function snapshot(budget) {
      var api = pageApi();
      if (!api) return fail('PAGE_API_UNAVAILABLE', '页内核未安装；请刷新页面或等待页面加载完成后重试');
      var raw = api.snapshot(budget || {});
      if (!raw || typeof raw !== 'object') return fail('SCRIPT_ERROR', '页内核快照返回为空');
      if (raw.ok === false) return raw;
      // 注入到页面的胶囊/提示条/确认条/工具条属于宿主 UI，不是网页内容：
      // 它们混进 rows 会让模型以为页面有「同意执行」「我已完成」按钮，点出来也无效。
      var allRows = Array.isArray(raw.rows) ? raw.rows : [];
      var kept = allRows.filter(function (row) {
        try {
          var el = api.element ? api.element(row && row.handle) : null;
          if (!el || !el.closest) return false;
          return !el.closest('[id^="__ihui_"]');
        } catch (e) {
          return false;
        }
      });
      if (raw.counts && typeof raw.counts === 'object') {
        var hidden = allRows.length - kept.length;
        raw.counts.interactiveFound = Math.max(0, Number(raw.counts.interactiveFound || 0) - hidden);
        raw.counts.rowsEmitted = kept.length;
      }
      raw.rows = kept;
      raw.ok = true;
      return raw;
    }

    function actHandle(action, handle, params, budget) {
      var api = pageApi();
      if (!api) return fail('PAGE_API_UNAVAILABLE', '页内核未安装，请刷新页面后重试');
      return api.act(action, handle, params || {}, budget || {});
    }

    function inspectHandle(handle, attrs) {
      var api = pageApi();
      if (!api) return fail('PAGE_API_UNAVAILABLE', '页内核未安装，请刷新页面后重试');
      return api.inspect(handle, attrs || []);
    }

    function pageMarkdown(opts) {
      opts = opts || {};
      var mode = String(opts.mode || 'article').toLowerCase() === 'full' ? 'full' : 'article';
      var sel = opts.selector ? String(opts.selector) : '';
      var includeLinks = opts.includeLinks !== false;
      var includeImages = opts.includeImages !== false;
      var maxChars = Math.max(500, Math.min(200000, Number(opts.maxChars) || 200000));
      var BLOCK_TAGS = /^(address|article|aside|blockquote|center|details|dialog|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|summary|table|tbody|td|tfoot|th|thead|tr|ul)$/;
      var SKIP_ALWAYS = /^(script|style|noscript|template|svg|canvas|iframe|object|embed|button|input|select|textarea)$/;
      function tagOf(el) { return String((el && el.tagName) || '').toLowerCase(); }
      function absUrl(raw) {
        try { return new URL(String(raw || ''), location.href).href; } catch (e) { return String(raw || ''); }
      }
      function hiddenByStyle(el) {
        try {
          if (!el || el.nodeType !== 1) return false;
          if (el.hidden) return true;
          if (String(el.getAttribute('aria-hidden') || '').toLowerCase() === 'true') return true;
          var view = (el.ownerDocument && el.ownerDocument.defaultView) || window;
          var cs = view.getComputedStyle(el);
          if (!cs) return false;
          return cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0;
        } catch (e) { return false; }
      }
      function shouldSkip(el) {
        var tag = tagOf(el);
        if (SKIP_ALWAYS.test(tag)) return true;
        var id = String(el.id || '');
        if (id.indexOf('__ihui_') === 0) return true;
        if (mode !== 'full' && /^(nav|footer|aside|form)$/.test(tag)) return true;
        if (mode !== 'full') {
          var cls = ' ' + String(el.className || '') + ' ';
          if (/(^|[\s_-])(comment|comments|comment-list|related|recommend|advert|advertisement|share|social|sidebar|breadcrumb|cookie|newsletter)([\s_-]|$)/i.test(cls)) return true;
        }
        return hiddenByStyle(el);
      }
      function cleanInline(value) {
        return String(value == null ? '' : value)
          .replace(/\u00a0/g, ' ')
          .replace(/[ \t]+/g, ' ')
          .replace(/ *\n */g, '\n')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
      }
      function repeat(str, n) { var out = ''; for (var i = 0; i < n; i++) out += str; return out; }
      function pickRoot() {
        if (sel) {
          try { return document.querySelector(sel); } catch (e) { return null; }
        }
        if (mode === 'full') return document.body || document.documentElement;
        var sels = 'article,main,[role="main"],[itemprop="articleBody"],.article,.article-content,.post-content,.entry-content,.markdown-body,.rich_media_content,#js_content,#article,#content';
        var list = [];
        try { list = document.querySelectorAll(sels); } catch (e) { list = []; }
        var best = null, bestScore = 0;
        for (var i = 0; i < list.length; i++) {
          var el = list[i];
          if (hiddenByStyle(el)) continue;
          var raw = '';
          try { raw = String(el.innerText != null ? el.innerText : el.textContent || ''); } catch (e) { raw = ''; }
          var len = raw.replace(/\s+/g, '').length;
          if (len < 60) continue;
          var tag = tagOf(el);
          var score = len;
          if (tag === 'article' || String(el.getAttribute('itemprop') || '') === 'articleBody') score += 420;
          if (tag === 'main' || String(el.getAttribute('role') || '') === 'main') score += 300;
          var cls = String(el.className || '');
          if (/article|content|post|entry|markdown|body/i.test(cls)) score += 80;
          var links = 0;
          try { links = el.querySelectorAll('a').length; } catch (e) {}
          if (links > 16) score -= (links - 16) * 14;
          if (score > bestScore) { best = el; bestScore = score; }
        }
        return best || document.body || document.documentElement;
      }
      function inlineMd(node) {
        if (!node) return '';
        if (node.nodeType === 3) return String(node.nodeValue || '').replace(/\s+/g, ' ');
        if (node.nodeType !== 1) return '';
        var el = node, tag = tagOf(el);
        if (shouldSkip(el)) return '';
        if (tag === 'br') return '\n';
        if (tag === 'img') {
          if (!includeImages) return '';
          var src = absUrl(el.getAttribute('src') || el.getAttribute('data-src') || '');
          if (!src || /^data:/i.test(src) && src.length > 2000) return '';
          var alt = String(el.getAttribute('alt') || '').replace(/[\[\]]/g, ' ').trim();
          return src ? '![' + alt + '](' + src + ')' : '';
        }
        var inner = '';
        var kids = el.childNodes || [];
        for (var i = 0; i < kids.length; i++) inner += inlineMd(kids[i]);
        if (tag === 'code') {
          var raw = String(el.textContent || '').replace(/\s+/g, ' ').trim();
          if (!raw) return '';
          var tick = raw.indexOf('`') >= 0 ? '``' : '`';
          return tick + raw + tick;
        }
        if (tag === 'a' && includeLinks) {
          var hrefRaw = String(el.getAttribute('href') || '').trim();
          var label = inner.replace(/\s+/g, ' ').trim();
          if (!hrefRaw || /^javascript:/i.test(hrefRaw)) return inner;
          var href = absUrl(hrefRaw);
          if (!label) label = href;
          return '[' + label.replace(/\]/g, '\\]') + '](' + href + ')';
        }
        if (tag === 'strong' || tag === 'b') {
          var bold = inner.trim();
          return bold ? '**' + bold + '**' : inner;
        }
        if (tag === 'em' || tag === 'i') {
          var em = inner.trim();
          return em ? '*' + em + '*' : inner;
        }
        if (tag === 'del' || tag === 's' || tag === 'strike') {
          var del = inner.trim();
          return del ? '~~' + del + '~~' : inner;
        }
        return inner;
      }
      function renderChildren(el, depth) {
        var out = [], buf = '';
        function flush() {
          var t = cleanInline(buf);
          if (t) out.push(t);
          buf = '';
        }
        var kids = el.childNodes || [];
        for (var i = 0; i < kids.length; i++) {
          var child = kids[i];
          if (child.nodeType === 1) {
            var tag = tagOf(child);
            if (BLOCK_TAGS.test(tag)) {
              flush();
              var block = renderBlock(child, depth);
              if (block) out.push(block);
              continue;
            }
          } else if (child.nodeType === 8) {
            continue;
          }
          buf += inlineMd(child);
        }
        flush();
        return out.join('\n\n');
      }
      function renderList(el, depth) {
        var ordered = tagOf(el) === 'ol';
        var idx = ordered ? (parseInt(String(el.getAttribute('start') || '1'), 10) || 1) : 1;
        var lines = [];
        var kids = el.children || [];
        var indent = repeat('  ', depth);
        for (var i = 0; i < kids.length; i++) {
          var li = kids[i];
          if (tagOf(li) !== 'li') continue;
          if (shouldSkip(li)) continue;
          var body = cleanInline(renderChildren(li, depth + 1));
          var bodyLines = body ? body.split('\n') : [''];
          var marker = ordered ? (idx++) + '. ' : '- ';
          lines.push(indent + marker + bodyLines[0]);
          for (var j = 1; j < bodyLines.length; j++) {
            lines.push(bodyLines[j] ? (/^\s/.test(bodyLines[j]) ? bodyLines[j] : indent + '  ' + bodyLines[j]) : '');
          }
        }
        return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
      }
      function renderTable(el) {
        var rows = [];
        try { rows = Array.prototype.slice.call(el.rows || []); } catch (e) { rows = []; }
        if (!rows.length) return '';
        var matrix = [];
        for (var i = 0; i < rows.length && matrix.length < 300; i++) {
          var cells = Array.prototype.slice.call(rows[i].cells || []);
          var row = [];
          for (var c = 0; c < cells.length; c++) {
            row.push(cleanInline(inlineMd(cells[c])).replace(/\|/g, '\\|').replace(/\n+/g, ' '));
          }
          if (row.join('').trim()) matrix.push(row);
        }
        if (!matrix.length) return '';
        var cols = 0;
        for (var r = 0; r < matrix.length; r++) cols = Math.max(cols, matrix[r].length);
        if (!cols) return '';
        function pad(row) { var copy = row.slice(); while (copy.length < cols) copy.push(''); return '| ' + copy.join(' | ') + ' |'; }
        var seps = [];
        for (var k = 0; k < cols; k++) seps.push('---');
        var lines = [pad(matrix[0]), '| ' + seps.join(' | ') + ' |'];
        for (var r2 = 1; r2 < matrix.length; r2++) lines.push(pad(matrix[r2]));
        return lines.join('\n');
      }
      function renderBlock(el, depth) {
        var tag = tagOf(el);
        if (shouldSkip(el)) return '';
        if (/^h[1-6]$/.test(tag)) {
          var txt = cleanInline(inlineMd(el)).replace(/\n+/g, ' ');
          return txt ? repeat('#', Number(tag.slice(1))) + ' ' + txt : '';
        }
        if (tag === 'p') return cleanInline(inlineMd(el));
        if (tag === 'hr') return '---';
        if (tag === 'pre') {
          var raw = String(el.textContent || '').replace(/\r\n/g, '\n').replace(/\u00a0/g, ' ').replace(/^\n+|\n+$/g, '');
          if (!raw) return '';
          var lang = '';
          var codeEl = el.querySelector ? el.querySelector('code') : null;
          var cls = String((codeEl && codeEl.className) || el.className || '');
          var m = cls.match(/language-([a-z0-9_+-]+)/i) || cls.match(/lang-([a-z0-9_+-]+)/i);
          if (m) lang = m[1];
          var runs = raw.match(/`+/g) || [];
          var maxRun = 0;
          for (var ri = 0; ri < runs.length; ri++) maxRun = Math.max(maxRun, runs[ri].length);
          var fence = repeat('`', Math.max(3, maxRun + 1));
          return fence + lang + '\n' + raw + '\n' + fence;
        }
        if (tag === 'blockquote') {
          var inner = renderChildren(el, depth);
          if (!inner) return '';
          return inner.split('\n').map(function (line) { return line ? '> ' + line : '>'; }).join('\n');
        }
        if (tag === 'ul' || tag === 'ol') return renderList(el, depth);
        if (tag === 'table') return renderTable(el);
        if (tag === 'figure') {
          return renderChildren(el, depth);
        }
        var content = renderChildren(el, depth);
        if (content) return content;
        if (!el.children || !el.children.length) {
          var plain = cleanInline(inlineMd(el));
          return plain;
        }
        return '';
      }
      var root = pickRoot();
      if (!root) return fail('EMPTY_PAGE', '页面没有可转换为 Markdown 的内容');
      var markdown = renderBlock(root, 0);
      markdown = String(markdown || '').replace(/\n{3,}/g, '\n\n').trim();
      if (!markdown) return fail('EMPTY_PAGE', '页面没有可转换为 Markdown 的可见内容');
      var fullLen = markdown.length;
      var truncated = false;
      if (fullLen > maxChars) {
        markdown = markdown.slice(0, Math.max(1, maxChars - 1)) + '…';
        truncated = true;
      }
      var ogTitleEl = document.querySelector('meta[property="og:title"]');
      var title = String(document.title || '').trim();
      if (!title && ogTitleEl) title = String(ogTitleEl.getAttribute('content') || '').trim();
      return {
        ok: true,
        url: location.href,
        title: title,
        mode: mode,
        markdown: markdown,
        chars: fullLen,
        truncated: truncated,
        root: tagOf(root) + (root.id ? '#' + root.id : ''),
      };
    }

    __ihuiAgentTools = {
      prepare: prepare,
      click: clickSynthetic,
      type: typeInto,
      readInput: readInput,
      extractData: extractData,
      pageMarkdown: pageMarkdown,
      storage: storageAction,
      selectOption: selectOption,
      hover: hoverSynthetic,
      focus: focusLocator,
      inspect: inspectLocator,
      key: keySynthetic,
      pageInfo: pageInfo,
      observeRead: observeRead,
      waitProbe: waitProbe,
      prepareDrag: prepareDrag,
      centerOf: centerOfLocator,
      syntheticDrop: syntheticDrop,
      dropState: dropState,
      elementFor: elementFor,
      validateUpload: validateUpload,
      afterUpload: afterUpload,
      snapshot: snapshot,
      selection: selectionAction,
      highlight: highlightAction,
      inspectStyle: inspectStyleAction,
      auditPage: auditPage,
      actHandle: actHandle,
      inspectHandle: inspectHandle,
      resolveLocator: resolve,
    };
  } catch (e) {
    try { __ihuiAgentToolsError = String((e && e.message) || e); } catch (_) {}
  }
})();
