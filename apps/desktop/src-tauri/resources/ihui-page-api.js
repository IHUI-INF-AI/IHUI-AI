// GENERATED FILE — 由 scripts/build-desktop-page-api.mjs 从 @ihui/dom-actions 生成，禁止手改。
// 桌面端 WebView2 窗口初始化脚本：把共享页内核（语义快照 + 活句柄 API）装到每个文档（含跨域 iframe）。
(function () {
  try {
    var useLex = false;
    try { useLex = (typeof __ihuiLexical !== "undefined" && __ihuiLexical === true); } catch (e) {}
    if (window.top !== window) __ihuiFrameAssist = true;
    var scope = "";
    try {
      var pool = "abcdefghijklmnopqrstuvwxyz0123456789";
      var bytes = new Uint8Array(8);
      if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
      for (var i = 0; i < bytes.length; i++) scope += pool.charAt(bytes[i] % pool.length);
    } catch (e) { scope = String(Date.now()) + String(Math.random()).slice(2, 6); }
    var __IHUI_OPTS__ = {"globalKey":"__ihuiPageApiV1","prefix":"el","scope":scope,"schema":1,"interactiveSelector":"a[href],area[href],button,input,select,textarea,summary,details,iframe,[role=\"button\"],[role=\"link\"],[role=\"checkbox\"],[role=\"radio\"],[role=\"combobox\"],[role=\"listbox\"],[role=\"menuitem\"],[role=\"menuitemcheckbox\"],[role=\"tab\"],[role=\"switch\"],[role=\"slider\"],[role=\"searchbox\"],[role=\"textbox\"],[role=\"option\"],[onclick],[contenteditable=\"true\"],[tabindex]","bodySelector":"h1, h2, h3, h4, h5, h6, p, li, figcaption, blockquote, article","attrWhitelist":["href","src","type","name","id","placeholder","alt","aria-expanded","aria-checked","aria-current","aria-disabled","data-testid","target","download","accept","maxlength","min","max","step","rows"]};
    if (useLex) { try { if (__ihuiPageApiV1 && !globalThis.__ihuiPageApiV1) globalThis.__ihuiPageApiV1 = __ihuiPageApiV1; } catch (e) {} }
    var result = (function () {

return (function installIhuiPageApi(opts) {
    var globalKey = opts.globalKey;
    var prefix = opts.prefix;
    var scope = opts.scope;
    var schema = opts.schema;
    var interactiveSelector = opts.interactiveSelector;
    var bodySelector = opts.bodySelector;
    var attrWhitelist = opts.attrWhitelist;
    var holder = globalThis;
    var existing = holder[globalKey];
    if (existing && existing.schema === schema) {
        return { installed: true, scope: existing.scope, schema, reused: true };
    }
    // 句柄 ↔ 元素。WeakMap 保证同一元素跨多轮快照拿到**同一个**句柄（这就是"句柄稳定"的定义）；
    // WeakRef 保证元素被页面移除后不因我们的登记表而泄漏。
    var handleOf = new WeakMap();
    var refOf = new Map();
    var nextSerial = 0;
    function ensureHandle(el) {
        var known = handleOf.get(el);
        if (known)
            return known;
        var serial = nextSerial;
        nextSerial = nextSerial + 1;
        var handle = prefix + ':' + scope + ':' + serial.toString(36);
        handleOf.set(el, handle);
        refOf.set(handle, new WeakRef(el));
        return handle;
    }
    function fail(code, message) {
        return { ok: false, errorCode: code, error: message, dispatched: false };
    }
    function lookup(handle) {
        if (typeof handle !== 'string') {
            return { failure: fail('HANDLE_MALFORMED', 'handle 必须是字符串') };
        }
        var parts = handle.split(':');
        if (parts.length !== 3 || parts[0] !== prefix || !parts[1] || !parts[2]) {
            return { failure: fail('HANDLE_MALFORMED', '句柄格式不符 ' + prefix + ':<scope>:<serial>') };
        }
        if (parts[1] !== scope) {
            return { failure: fail('HANDLE_SCOPE_MISMATCH', '页面实例已更换（导航或整树重建），须重拍快照') };
        }
        var ref = refOf.get(handle);
        var el = ref ? ref.deref() : undefined;
        if (!el || !el.isConnected) {
            return { failure: fail('HANDLE_STALE', '该句柄指向的元素已被移除') };
        }
        return { el: el };
    }
    function collapse(value) {
        return value.replace(/\s+/g, ' ').trim();
    }
    function bound(value, max) {
        if (value.length <= max)
            return value;
        return value.slice(0, Math.max(1, max - 1)) + '…';
    }
    /** 敏感控件取值脱敏：密码框、支付卡、一次性验证码与强敏感名称一律回掩码。 */
    function redactValue(el, raw) {
        try {
            var tag = el.tagName.toLowerCase();
            if (tag !== 'input' && tag !== 'textarea')
                return raw;
            var ty = String(el.getAttribute('type') || '').toLowerCase();
            var ac = String(el.getAttribute('autocomplete') || '').toLowerCase();
            var nm = String(el.getAttribute('name') || '').toLowerCase();
            if (ty === 'password')
                return raw ? '••••' : '';
            if (/cc-number|cc-csc|cc-exp|one-time-code|current-password|new-password/.test(ac))
                return '••••';
            if (/(^|[-_])(password|passwd|pwd|cvv|cvc)([-_]|$)/.test(nm))
                return '••••';
        }
        catch (e) { }
        return raw;
    }
    /**
     * 深度查询：除当前根外还进入开放 Shadow DOM。现代 Web Component / 设计系统
     * 常把按钮与输入框封在 shadowRoot 里，只查 document 会把它们整片漏掉。
     */
    function deepQuery(root, selector, out) {
        var direct = root.querySelectorAll(selector);
        for (var i = 0; i < direct.length; i++)
            out.push(direct[i]);
        var all = root.querySelectorAll('*');
        for (var j = 0; j < all.length; j++) {
            var shadow = all[j].shadowRoot;
            if (shadow)
                deepQuery(shadow, selector, out);
        }
    }
    function visible(el) {
        var html = el;
        if (html.hidden)
            return false;
        if ((html.getAttribute('type') || '').toLowerCase() === 'hidden')
            return false;
        var style = window.getComputedStyle(html);
        if (style.display === 'none' || style.visibility === 'hidden')
            return false;
        if (Number.parseFloat(style.opacity || '1') === 0)
            return false;
        return true;
    }
    var ROLE_BY_INPUT_TYPE = {
        text: 'textbox',
        search: 'searchbox',
        email: 'textbox',
        tel: 'textbox',
        url: 'textbox',
        password: 'textbox',
        number: 'spinbutton',
        date: 'textbox',
        'datetime-local': 'textbox',
        month: 'textbox',
        week: 'textbox',
        time: 'textbox',
        color: 'textbox',
        file: 'button',
        checkbox: 'checkbox',
        radio: 'radio',
        range: 'slider',
        button: 'button',
        submit: 'button',
        reset: 'button',
        image: 'button',
    };
    function roleOf(el) {
        var explicit = el.getAttribute('role');
        if (explicit)
            return collapse(explicit).split(' ')[0] || 'generic';
        var tag = el.tagName.toLowerCase();
        if (tag === 'a' || tag === 'area')
            return 'link';
        if (tag === 'button' || tag === 'summary')
            return 'button';
        if (tag === 'select')
            return el.hasAttribute('multiple') ? 'listbox' : 'combobox';
        if (tag === 'textarea')
            return 'textbox';
        if (tag === 'input') {
            return ROLE_BY_INPUT_TYPE[(el.getAttribute('type') || 'text').toLowerCase()] || 'textbox';
        }
        if (tag === 'iframe')
            return 'frame';
        if (tag === 'option')
            return 'option';
        if (tag === 'details')
            return 'group';
        if (el.isContentEditable)
            return 'textbox';
        return tag;
    }
    function textOf(el) {
        var html = el;
        var inner = typeof html.innerText === 'string' ? html.innerText : '';
        return collapse(inner.length > 0 ? inner : html.textContent || '');
    }
    /**
     * 可访问名：脱离上下文必须自证成立，故顺序为
     * aria-labelledby → aria-label → label[for]/包裹 label → 控件面值 → placeholder → alt → 自身文本。
     * 刻意不取 title —— 本仓 §4 禁用原生提示窗，页面里的 title 不是给人看的名字。
     */
    function nameOf(el) {
        var doc = el.ownerDocument || document;
        var labelledby = el.getAttribute('aria-labelledby');
        if (labelledby) {
            var parts = [];
            for (var i = 0; i < labelledby.split(/\s+/).length; i++) {
                var id = labelledby.split(/\s+/)[i];
                var node = id ? doc.getElementById(id) : null;
                if (node)
                    parts.push(textOf(node));
            }
            var joined = collapse(parts.join(' '));
            if (joined)
                return joined;
        }
        var ariaLabel = el.getAttribute('aria-label');
        if (ariaLabel && collapse(ariaLabel))
            return collapse(ariaLabel);
        if (el.id) {
            var escaped = el.id.replace(/["\\]/g, '\\$&');
            var explicit = doc.querySelector('label[for="' + escaped + '"]');
            if (explicit)
                return textOf(explicit);
        }
        var wrapping = el.closest('label');
        if (wrapping)
            return textOf(wrapping);
        var tag = el.tagName.toLowerCase();
        if (tag === 'input') {
            var input = el;
            var type = (input.getAttribute('type') || 'text').toLowerCase();
            if (type === 'submit' || type === 'button' || type === 'reset') {
                var faceValue = collapse(input.value || '');
                if (faceValue)
                    return faceValue;
            }
        }
        var placeholder = el.getAttribute('placeholder');
        if (placeholder && collapse(placeholder))
            return collapse(placeholder);
        var alt = el.getAttribute('alt');
        if (alt && collapse(alt))
            return collapse(alt);
        var own = textOf(el);
        if (own)
            return own;
        var control = el.closest('a[href],button,[role],input,select,textarea,[onclick]');
        return control && control !== el ? textOf(control) : '';
    }
    function valueOf(el, budget) {
        var tag = el.tagName.toLowerCase();
        if (tag === 'select') {
            var select = el;
            var option = select.options[select.selectedIndex];
            return option ? collapse(option.text) || option.value : '';
        }
        if (tag === 'textarea' || tag === 'input') {
            var input = el;
            if ((input.getAttribute('type') || '').toLowerCase() === 'password') {
                return input.value ? '***' : '';
            }
            return collapse(input.value || '');
        }
        if (el.isContentEditable)
            return bound(textOf(el), budget.labelChars);
        return undefined;
    }
    function stateOf(el) {
        var out = {};
        var field = el;
        if (field.disabled === true || el.getAttribute('aria-disabled') === 'true')
            out.disabled = true;
        var role = roleOf(el);
        if (role === 'checkbox' || role === 'radio' || role === 'switch' || el.hasAttribute('aria-checked')) {
            if (typeof field.checked === 'boolean')
                out.checked = field.checked;
            else {
                var ariaChecked = el.getAttribute('aria-checked');
                if (ariaChecked === 'true')
                    out.checked = true;
                else if (ariaChecked === 'false')
                    out.checked = false;
            }
        }
        return out;
    }
    /** 有界属性集：白名单键 + 每值 60 字符 + 每行 attrsChars 总预算，先到先止。 */
    function attrsOf(el, budget) {
        var out = {};
        var used = 0;
        var list = el.attributes;
        for (var i = 0; i < list.length; i++) {
            var name = list[i].name.toLowerCase();
            if (attrWhitelist.indexOf(name) < 0)
                continue;
            var value = list[i].value || '';
            if (value.indexOf('javascript:') === 0)
                value = 'javascript:';
            var clipped = bound(collapse(value), 60);
            if (!clipped)
                continue;
            var cost = name.length + clipped.length + 2;
            if (used + cost > budget.attrsChars)
                break;
            out[name] = clipped;
            used = used + cost;
        }
        return Object.keys(out).length > 0 ? out : undefined;
    }
    /**
     * 矩形换算到**顶层窗口视口坐标**：同源 iframe 里的元素若按自身文档坐标派发，
     * 宿主按视口坐标点击必然打偏（iframe 有偏移时 100% 错）。
     */
    function rectOf(el) {
        var box = el.getBoundingClientRect();
        var x = box.left;
        var y = box.top;
        var view = el.ownerDocument ? el.ownerDocument.defaultView : null;
        var guard = 0;
        while (view && view !== window && guard < 10) {
            var owner = view.frameElement;
            if (!owner)
                break;
            var ownerBox = owner.getBoundingClientRect();
            x = x + ownerBox.left;
            y = y + ownerBox.top;
            view = owner.ownerDocument ? owner.ownerDocument.defaultView : null;
            guard = guard + 1;
        }
        return [
            Math.round(x),
            Math.round(y),
            Math.round(Math.max(box.width, 0)),
            Math.round(Math.max(box.height, 0)),
        ];
    }
    function inViewportOf(rect) {
        return (rect[1] + rect[3] > 0 &&
            rect[1] < window.innerHeight &&
            rect[0] + rect[2] > 0 &&
            rect[0] < window.innerWidth);
    }
    function depthOf(el) {
        var depth = 0;
        var node = el;
        while (node && node.parentElement && depth < 40) {
            node = node.parentElement;
            depth = depth + 1;
        }
        return depth;
    }
    var BODY_SKIP_TAGS = ['nav', 'footer', 'aside', 'header', 'form', 'script', 'style', 'noscript'];
    function collectRows(doc, framePath, rows, counter, budget) {
        var nodes = [];
        deepQuery(doc, interactiveSelector, nodes);
        for (var i = 0; i < nodes.length; i++) {
            var el = nodes[i];
            if (el.tagName.toLowerCase() === 'iframe') {
                var childDoc = null;
                try {
                    childDoc = el.contentDocument;
                }
                catch {
                    childDoc = null;
                }
                if (childDoc) {
                    var index = counter.frames;
                    counter.frames = counter.frames + 1;
                    collectRows(childDoc, framePath === '' ? String(index) : framePath + '/' + index, rows, counter, budget);
                    continue;
                }
                counter.cross = counter.cross + 1;
            }
            if (!visible(el))
                continue;
            counter.found = counter.found + 1;
            // 配额吃紧时**只停止出行，不停止计数**：宿主要靠 found/emitted 的差额判断还有多少没看见。
            if (rows.length >= budget.maxRows)
                continue;
            var handle = ensureHandle(el);
            var row = { handle: handle, role: roleOf(el) };
            var name = bound(nameOf(el), budget.labelChars);
            if (name)
                row.name = name;
            var text = bound(textOf(el), budget.labelChars);
            if (text && text !== name)
                row.text = text;
            var value = valueOf(el, budget);
            if (typeof value === 'string' && value !== '' && value !== name && value !== text) {
                row.value = bound(value, budget.labelChars);
            }
            var state = stateOf(el);
            if (state.disabled)
                row.disabled = true;
            if (typeof state.checked === 'boolean')
                row.checked = state.checked;
            var parentElement = el.parentElement;
            var parentHandle = parentElement ? handleOf.get(parentElement) : undefined;
            if (parentHandle)
                row.parent = parentHandle;
            if (framePath !== '')
                row.frame = framePath;
            var rect = rectOf(el);
            row.inViewport = inViewportOf(rect);
            row.depth = depthOf(el);
            var attrs = attrsOf(el, budget);
            if (attrs)
                row.attrs = attrs;
            row.rect = rect;
            rows.push(row);
        }
    }
    /** 最近的前置标题：让模型知道这段正文在讲什么，而不只是一串字符。 */
    function headingOf(el) {
        var node = el;
        var guard = 0;
        while (node && guard < 30) {
            var sibling = node.previousElementSibling;
            while (sibling && guard < 30) {
                var tag = sibling.tagName.toLowerCase();
                if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
                    return bound(textOf(sibling), 60);
                }
                sibling = sibling.previousElementSibling;
                guard = guard + 1;
            }
            node = node.parentElement;
            guard = guard + 1;
        }
        return undefined;
    }
    function collectBody(doc, blocks, counter, budget) {
        var nodes = [];
        deepQuery(doc, bodySelector, nodes);
        for (var i = 0; i < nodes.length; i++) {
            var el = nodes[i];
            var tag = el.tagName.toLowerCase();
            if (BODY_SKIP_TAGS.indexOf(tag) >= 0)
                continue;
            if (!visible(el))
                continue;
            var text = collapse(el.textContent || '');
            // 短文本（列表项里的按钮标签、单个词）属句柄面，不该占正文预算。
            if (text.length < 12)
                continue;
            // 落在可交互元素内部的文本由那一行负责，不重复占正文。
            if (el.closest(interactiveSelector))
                continue;
            counter.found = counter.found + text.length;
            if (counter.chars >= budget.bodyChars || blocks.length >= budget.maxBodyBlocks)
                continue;
            var room = budget.bodyChars - counter.chars;
            var heading = headingOf(el);
            var clipped = bound(text, Math.max(0, room - (heading ? heading.length + 2 : 0)));
            if (!clipped)
                continue;
            counter.chars = counter.chars + clipped.length;
            blocks.push(heading ? { text: clipped, heading: heading } : { text: clipped });
        }
    }
    function snapshot(budget) {
        var rows = [];
        var blocks = [];
        var counter = { found: 0, cross: 0, frames: 0 };
        var bodyCounter = { chars: 0, found: 0 };
        collectRows(document, '', rows, counter, budget);
        collectBody(document, blocks, bodyCounter, budget);
        return {
            schema: schema,
            scope: scope,
            title: collapse(document.title || ''),
            url: typeof location === 'undefined' ? '' : location.href,
            rows: rows,
            body: blocks,
            counts: {
                interactiveFound: counter.found,
                rowsEmitted: rows.length,
                bodyCharsFound: bodyCounter.found,
                bodyCharsEmitted: bodyCounter.chars,
                crossOriginFrames: counter.cross,
            },
        };
    }
    /**
     * 滚动到可见后**重新量一次**矩形：滚动前量到的坐标在滚动完成即失效，
     * 拿旧坐标派发是这一族工具最常见的打偏原因。
     */
    function resolve(handle) {
        var found = lookup(handle);
        if (found.failure)
            return found.failure;
        var el = found.el;
        el.scrollIntoView({ block: 'center', inline: 'nearest' });
        var rect = rectOf(el);
        if (rect[2] <= 0 || rect[3] <= 0) {
            return fail('HANDLE_NOT_RENDERED', '元素无可点击矩形（可能未展开或在折叠容器内）');
        }
        return {
            ok: true,
            dispatched: false,
            detail: {
                x: rect[0] + rect[2] / 2,
                y: rect[1] + rect[3] / 2,
                w: rect[2],
                h: rect[3],
                inViewport: inViewportOf(rect),
                role: roleOf(el),
                name: nameOf(el),
            },
        };
    }
    function setNativeValue(el, value) {
        var proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        var setter = Object.getOwnPropertyDescriptor(proto, 'value');
        var write = setter ? setter.set : undefined;
        // React 受控组件：直接写原型 setter 后 DOM 变了，但挂载在元素上的 `_valueTracker`
        // 仍记着旧值，onChange 会判定「没变」而不触发。先把 tracker 记账清零。
        try {
            var tracker = el._valueTracker;
            if (tracker && typeof tracker.setValue === 'function')
                tracker.setValue('');
        }
        catch (e) { }
        if (write)
            write.call(el, value);
        else
            el.value = value;
    }
    /** 完整指针序列：只发 click 会漏掉一切监听 pointerdown/mousedown 的框架代码。 */
    function pointerSequence(el, x, y) {
        var target = document.elementFromPoint(x, y) || el;
        var base = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y };
        target.dispatchEvent(new MouseEvent('mouseover', base));
        target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0 }));
        target.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0 }));
        target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0 }));
    }
    /**
     * 页内动作派发（供 content script 这类"没有浏览器级输入通道"的端使用）。
     * `dispatched` 是宿主判 sideEffect 的唯一依据：为真即 uncertain，绝不自称无副作用。
     */
    function act(action, handle, params, budget) {
        if (typeof action !== 'string' || action === '')
            return fail('PARAM_INVALID', '缺少 action');
        var found = lookup(handle);
        if (found.failure)
            return found.failure;
        var el = found.el;
        if (action === 'page_hover') {
            var hoverRect = rectOf(el);
            el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, view: window }));
            el.dispatchEvent(new MouseEvent('mousemove', {
                bubbles: true,
                view: window,
                clientX: hoverRect[0] + hoverRect[2] / 2,
                clientY: hoverRect[1] + hoverRect[3] / 2,
            }));
            return { ok: true, dispatched: true };
        }
        if (action === 'page_click') {
            var box = el.getBoundingClientRect();
            pointerSequence(el, box.left + box.width / 2, box.top + box.height / 2);
            return { ok: true, dispatched: true };
        }
        if (action === 'page_select') {
            if (el.tagName.toLowerCase() !== 'select')
                return fail('TARGET_NOT_SELECTABLE', '目标不是 <select>');
            var select = el;
            var wantedRaw = params.value != null ? params.value : params.label != null ? params.label : params.text;
            var wanted = typeof wantedRaw === 'string' ? collapse(wantedRaw) : '';
            var wantedValues = Array.isArray(params.values)
                ? params.values.map(function (v) { return String(v); }).filter(function (v) { return v !== ''; })
                : [];
            var matched;
            for (var i = 0; i < select.options.length; i++) {
                var option = select.options[i];
                var label = collapse(option.text);
                if ((wanted !== '' && (option.value === wanted || label === wanted || option.value.toLowerCase() === wanted.toLowerCase() || label.toLowerCase() === wanted.toLowerCase())) ||
                    wantedValues.indexOf(option.value) >= 0 ||
                    wantedValues.indexOf(label) >= 0) {
                    matched = option;
                    break;
                }
            }
            if (!matched && typeof params.index === 'number' && select.options[params.index]) {
                matched = select.options[params.index];
            }
            if (!matched)
                return fail('EXECUTION_FAILED', '未找到该选项：' + (wanted || wantedValues.join(',')));
            if (select.multiple) {
                var selectedValues = [];
                for (var k = 0; k < select.options.length; k++) {
                    var opt = select.options[k];
                    var optLabel = collapse(opt.text);
                    opt.selected =
                        opt === matched ||
                            wantedValues.indexOf(opt.value) >= 0 ||
                            wantedValues.indexOf(optLabel) >= 0;
                    if (opt.selected)
                        selectedValues.push(opt.value);
                }
                select.dispatchEvent(new Event('input', { bubbles: true }));
                select.dispatchEvent(new Event('change', { bubbles: true }));
                return { ok: true, dispatched: true, detail: { selected: selectedValues } };
            }
            select.value = matched.value;
            select.dispatchEvent(new Event('input', { bubbles: true }));
            select.dispatchEvent(new Event('change', { bubbles: true }));
            return {
                ok: true,
                dispatched: true,
                detail: { selected: matched.value, label: collapse(matched.text), index: matched.index },
            };
        }
        if (action === 'page_type' || action === 'page_press_key') {
            var editable = el.tagName.toLowerCase() === 'input' ||
                el.tagName.toLowerCase() === 'textarea' ||
                el.isContentEditable;
            if (!editable)
                return fail('TARGET_NOT_EDITABLE', '目标不是可输入控件');
            if (typeof el.focus === 'function')
                el.focus();
            if (action === 'page_press_key') {
                var key = typeof params.key === 'string' ? params.key : '';
                if (!key)
                    return fail('PARAM_INVALID', '缺少 key');
                var keyCode = Number(params.keyCode) || 0;
                el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: key, code: key, keyCode: keyCode }));
                el.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: key, code: key, keyCode: keyCode }));
                return { ok: true, dispatched: true, detail: { key: key } };
            }
            var input = el;
            if (el.tagName.toLowerCase() === 'input' && (input.type === 'checkbox' || input.type === 'radio')) {
                var next = typeof params.checked === 'boolean' ? params.checked : !input.checked;
                input.checked = next;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
                return { ok: true, dispatched: true, detail: { checked: input.checked } };
            }
            var field = el;
            var text = typeof params.text === 'string' ? params.text : '';
            if (params.clear === true) {
                if (el.isContentEditable)
                    el.textContent = '';
                else
                    setNativeValue(field, '');
            }
            if (el.isContentEditable) {
                var okExec = false;
                try {
                    okExec = document.execCommand('insertText', false, text);
                }
                catch (e) {
                    okExec = false;
                }
                if (!okExec)
                    el.textContent = (params.clear === true ? '' : el.textContent || '') + text;
            }
            else {
                setNativeValue(field, field.value + text);
            }
            try {
                field.dispatchEvent(new InputEvent('input', { bubbles: true, data: text }));
            }
            catch (e) {
                field.dispatchEvent(new Event('input', { bubbles: true }));
            }
            field.dispatchEvent(new Event('change', { bubbles: true }));
            if (params.submit === true) {
                el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter', code: 'Enter', keyCode: 13 }));
                var form = el.closest('form');
                if (form)
                    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
            }
            var after = el.isContentEditable ? textOf(el) : field.value;
            return {
                ok: true,
                dispatched: true,
                detail: {
                    length: text.length,
                    value: bound(collapse(redactValue(el, after || '')), budget.labelChars),
                },
            };
        }
        return fail('PARAM_INVALID', '未知动作：' + action);
    }
    /**
     * 坐标反查兜底动词：句柄体系失效（快照过期、动态列表重排）时，模型仍能凭截图报坐标
     * 拿到**一个新句柄**，而不是退回每轮用选择器重解析。
     */
    function pick(x, y, budget) {
        var px = Number(x);
        var py = Number(y);
        if (!Number.isFinite(px) || !Number.isFinite(py))
            return fail('PARAM_INVALID', '坐标必须是数字');
        if (px < 0 || py < 0 || px > window.innerWidth || py > window.innerHeight) {
            return fail('COORD_OUT_OF_BOUNDS', '坐标不在视口内');
        }
        var hit = document.elementFromPoint(px, py);
        if (!hit)
            return fail('NO_ELEMENT_AT_POINT', '该坐标没有元素');
        var control = hit.closest(interactiveSelector);
        if (!control)
            return fail('NO_ELEMENT_AT_POINT', '该坐标不是可交互元素');
        return {
            ok: true,
            dispatched: false,
            detail: {
                handle: ensureHandle(control),
                role: roleOf(control),
                name: bound(nameOf(control), budget.labelChars),
                rect: rectOf(control),
            },
        };
    }
    /** 读取句柄元素的自检信息：AI 判断「勾没勾、禁用没、在哪、属性是什么」用。 */
    function inspect(handle, attrs) {
        var found = lookup(handle);
        if (found.failure)
            return found.failure;
        var el = found.el;
        var rect = rectOf(el);
        var detail = {
            tag: el.tagName.toLowerCase(),
            role: roleOf(el),
            name: bound(nameOf(el), 300),
            text: bound(textOf(el), 500),
            rect: rect,
            visible: visible(el) && rect[2] > 0 && rect[3] > 0,
            inViewport: inViewportOf(rect),
        };
        if (el.disabled === true || el.getAttribute('aria-disabled') === 'true')
            detail.disabled = true;
        if (typeof el.checked === 'boolean')
            detail.checked = el.checked;
        if (el.hasAttribute('aria-checked'))
            detail.ariaChecked = el.getAttribute('aria-checked');
        if (typeof el.selected === 'boolean')
            detail.selected = el.selected;
        if (el.multiple === true)
            detail.multiple = true;
        if ('value' in el && el.value != null) {
            if (Array.isArray(el.value)) {
                detail.value = el.value.map(function (v) { return bound(collapse(String(v)), 80); });
            }
            else {
                detail.value = bound(collapse(redactValue(el, String(el.value))), 500);
            }
        }
        var list = [];
        if (Array.isArray(attrs)) {
            for (var i = 0; i < attrs.length && list.length < 30; i++) {
                var rawName = String(attrs[i] || '').trim().toLowerCase();
                if (/^[a-z][a-z0-9_:-]{0,39}$/.test(rawName) && list.indexOf(rawName) < 0)
                    list.push(rawName);
            }
        }
        if (list.length > 0) {
            var out = {};
            for (var j = 0; j < list.length; j++) {
                var name = list[j];
                var value = el.getAttribute(name);
                if (value == null)
                    continue;
                if (value.indexOf('javascript:') === 0)
                    value = 'javascript:';
                out[name] = bound(collapse(redactValue(el, value)), 300);
            }
            detail.attrs = out;
        }
        return { ok: true, dispatched: false, detail: detail };
    }
    function element(handle) {
        var found = lookup(handle);
        if (found.failure)
            return null;
        return found.el ?? null;
    }
    function state() {
        return { handles: refOf.size, nextSerial: nextSerial };
    }
    holder[globalKey] = {
        schema: schema,
        scope: scope,
        api: { scope: scope, schema: schema, snapshot: snapshot, resolve: resolve, act: act, pick: pick, inspect: inspect, element: element, state: state },
    };
    return { installed: true, scope: scope, schema: schema, reused: false };
})(__IHUI_OPTS__);
})();
    if (useLex) { try { __ihuiPageApiV1 = globalThis.__ihuiPageApiV1 || __ihuiPageApiV1 || null; delete globalThis.__ihuiPageApiV1; } catch (e) {} }
    __ihuiAgentPageApiInstall = result;
  } catch (e) {
    __ihuiAgentPageApiError = String((e && e.message) || e);
  }
})();
