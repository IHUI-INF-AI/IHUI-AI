// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from "vitest";
import { runInNewContext } from "node:vm";
import { publishArtifact } from "../src/services/relay-magpie-artifacts.js";
import { ARTIFACT_RUNTIME_JS } from "../src/services/relay-magpie-artifacts-runtime.js";

const SELF_ID = "a".repeat(26);
const CHILD_ID = "b".repeat(26);

class FakeNode {
  localName: string;
  attrs: Record<string, string> = {};
  style: Record<string, string> = {};
  handlers: Record<string, (e?: unknown) => void> = {};
  children: FakeNode[] = [];
  parentNode: FakeNode | null = null;
  removed = false;
  inert = false;
  host: FakeNode | null = null;
  referrerPolicy = "";
  title = "";
  src = "";
  name = "";
  href = "";
  target = "";
  rel = "";
  className = "";
  dataset: Record<string, string> = {};
  events: Array<Record<string, unknown>> = [];
  contentWindow: {
    posted: unknown[];
    postMessage: (m: unknown, t?: string) => void;
  } | null = null;
  private _text = "";

  constructor(tag: string) {
    this.localName = tag;
  }

  get textContent() {
    return this._text;
  }

  set textContent(v: string) {
    this._text = String(v);
    for (const c of this.children) c.parentNode = null;
    this.children = [];
  }

  get child(): FakeNode | null {
    return this.children[0] ?? null;
  }

  setAttribute(k: string, v: string) {
    this.attrs[k] = String(v);
    if (k === "src") this.src = String(v);
  }

  getAttribute(k: string) {
    return this.attrs[k] ?? null;
  }

  appendChild(n: FakeNode) {
    if (n.parentNode) n.remove();
    n.parentNode = this;
    n.removed = false;
    this.children.push(n);
    return n;
  }

  replaceChildren(...nodes: FakeNode[]) {
    for (const c of this.children) c.parentNode = null;
    this.children = [];
    this._text = "";
    for (const n of nodes) {
      if (n) this.appendChild(n);
    }
  }

  remove() {
    if (this.parentNode) {
      this.parentNode.children = this.parentNode.children.filter(
        (x) => x !== this,
      );
      this.parentNode = null;
    }
    this.removed = true;
  }

  addEventListener(type: string, fn: (e?: unknown) => void) {
    this.handlers[type] = fn;
  }

  dispatchEvent(ev: Record<string, unknown>) {
    this.events.push(ev);
    return true;
  }

  getBoundingClientRect() {
    return { left: 10, top: 20, width: 200, height: 100 };
  }
}

class FakeHTMLElement extends FakeNode {
  shadowRoot: FakeNode | null = null;
  host: FakeHTMLElement | null = null;
  shadowThrows = false;

  constructor() {
    super("div");
  }

  attachShadow() {
    if (this.shadowThrows) throw new Error("no shadow root available");
    const root = new FakeNode("#shadow-root");
    root.host = this;
    this.shadowRoot = root;
    return root;
  }

  closest(sel: string) {
    if (sel === "[inert]") return this.inert ? this : null;
    return null;
  }
}

class FakeWheelEvent {
  type: string;
  [key: string]: unknown;

  constructor(type: string, init: Record<string, unknown> = {}) {
    this.type = type;
    Object.assign(this, init);
  }
}

class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  cb: (
    entries: Array<{ target: FakeHTMLElement; isIntersecting: boolean }>,
  ) => void;
  options: Record<string, unknown>;
  observed: FakeHTMLElement[] = [];
  unobserved: FakeHTMLElement[] = [];

  constructor(
    cb: (
      entries: Array<{ target: FakeHTMLElement; isIntersecting: boolean }>,
    ) => void,
    options: Record<string, unknown>,
  ) {
    this.cb = cb;
    this.options = options;
    FakeIntersectionObserver.instances.push(this);
  }

  observe(el: FakeHTMLElement) {
    this.observed.push(el);
  }

  unobserve(el: FakeHTMLElement) {
    this.unobserved.push(el);
  }

  trigger(
    entries: Array<{ target: FakeHTMLElement; isIntersecting: boolean }>,
  ) {
    this.cb(entries);
  }
}

function runRuntime(
  caps: Record<string, unknown>,
  parent: Record<string, unknown> | null,
  opts: { ctx?: Record<string, unknown>; win?: Record<string, unknown> } = {},
) {
  const listeners: Record<string, (e: Record<string, unknown>) => void> = {};
  const frames: FakeNode[] = [];
  const doc = {
    readyState: "complete",
    documentElement: {
      nodeType: 1,
      tagName: "HTML",
      dataset: {},
      style: {},
      scrollHeight: 777,
    },
    addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
      listeners[`doc:${type}`] = fn;
    },
    querySelectorAll: () => [],
    querySelector: () => null,
    createElement(tag: string) {
      const node = new FakeNode(tag);
      if (tag === "iframe") {
        const posted: unknown[] = [];
        node.contentWindow = {
          posted,
          postMessage(m: unknown) {
            posted.push(m);
          },
        };
        frames.push(node);
      }
      return node;
    },
  };
  const win: Record<string, unknown> = {
    __MAGPIE_ARTIFACT__: {
      api: `/a/${SELF_ID}`,
      token: "tok",
      caps,
      version: 1,
      pinned: false,
      home: `/a/${SELF_ID}/`,
      viewer: { id: "owner", name: "", owner: true, guest: false },
    },
    parent,
    document: doc,
    location: { reload() {} },
    navigator: {},
    innerWidth: 800,
    innerHeight: 600,
    name: "",
    addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
      listeners[type] = fn;
    },
    removeEventListener(type: string) {
      delete listeners[type];
    },
    getSelection: () => "",
  };
  win.parent = parent ?? win;
  Object.assign(win, opts.win ?? {});
  const ctx: Record<string, unknown> = {
    window: win,
    navigator: win.navigator,
    document: doc,
    location: win.location,
    CSS: { escape: (s: string) => s },
    HTMLElement: FakeHTMLElement,
    fetch: async () => ({
      status: 200,
      json: async () => ({ can: "available", role: "page" }),
    }),
    TextEncoder,
    AbortController,
    Blob,
    setTimeout,
    clearTimeout,
    Promise,
    Map,
    Set,
    JSON,
    Object,
    Error,
    TypeError,
    String,
    Array,
    Uint8Array,
    WheelEvent: FakeWheelEvent,
    getComputedStyle: () => ({ position: "static" }),
    ...(opts.ctx ?? {}),
  };
  runInNewContext(ARTIFACT_RUNTIME_JS, ctx);
  return { win, listeners, frames, doc };
}

type EmbedHandle = {
  list: () => Promise<Array<Record<string, unknown>>>;
  input: () => unknown;
  onInput: (fn: (v: unknown) => void) => () => void;
  fit: (h?: number) => void;
  emit: (data: unknown) => void;
  render: (el: unknown, target: unknown) => Promise<Record<string, any>>;
  picture: (el: unknown, linkOrId: unknown) => Promise<{ remove: () => void }>;
};

async function getEmbed(
  caps: Record<string, unknown>,
  parent: Record<string, unknown> | null,
  opts: { ctx?: Record<string, unknown>; win?: Record<string, unknown> } = {},
) {
  const runtime = runRuntime(caps, parent, opts);
  const claude = runtime.win.claude as {
    use: (name: string) => Promise<EmbedHandle | null>;
  };
  const embed = await claude.use("embed");
  return { ...runtime, embed };
}

describe("Magpie Artifacts embed capability", () => {
  it("accepts validated embed declarations and wires the runtime element", async () => {
    const pub = await publishArtifact({
      html: "<!doctype html><title>Embed</title><p>x</p>",
      capabilities: {
        embed: {
          pins: [
            { uuid: "11111111-1111-4111-8111-111111111111", path: "_dep/0/" },
            { id: "pin2", path: "_dep/1/", module: true },
          ],
          frames: true,
          child: { note: "kept" },
        },
      },
    });
    expect(pub.version.capabilities).toEqual({
      embed: {
        pins: [
          { uuid: "11111111-1111-4111-8111-111111111111", path: "_dep/0/" },
          { id: "pin2", path: "_dep/1/", module: true },
        ],
        frames: true,
        child: { note: "kept" },
      },
    });
    const bad: Array<Record<string, unknown>> = [
      { pins: [{ path: "" }] },
      { pins: [{ id: "pin1", path: "/absolute/" }] },
      { pins: [{ id: "pin1", path: "_dep/../escape/" }] },
      { pins: [{ id: "pin1", path: "_dep\\0\\" }] },
      { pins: [{ path: "_dep/0/" }] },
      { pins: [{ uuid: 42, path: "_dep/0/" }] },
      {
        pins: Array.from({ length: 33 }, (_, i) => ({
          id: `p${i}`,
          path: `_dep/${i}/`,
        })),
      },
      { frames: ["/a/frame/"] },
      { frames: [1] },
      { frames: "yes" },
    ];
    for (const embed of bad) {
      await expect(
        publishArtifact({
          html: "<!doctype html><title>Bad</title>",
          capabilities: { embed },
        }),
      ).rejects.toMatchObject({ code: "bad_capabilities" });
    }
    expect(ARTIFACT_RUNTIME_JS).toContain("embed:embed");
    expect(ARTIFACT_RUNTIME_JS).toContain(
      'customElements.define("artifact-embed"',
    );
    expect(ARTIFACT_RUNTIME_JS).toContain("__frame_embed_emit");
    expect(ARTIFACT_RUNTIME_JS).toContain("function embedPicture(");
  });

  it("lists pins, emits/fits to the parent and renders guarded iframes", async () => {
    const posted: Record<string, unknown>[] = [];
    const parent = {
      postMessage(m: Record<string, unknown>) {
        posted.push(m);
      },
    };
    const { win, listeners, frames, embed } = await getEmbed(
      {
        embed: {
          pins: [{ id: "pin1", path: "_dep/pin1/", title: "Pin" }],
          frames: true,
        },
      },
      parent,
    );
    expect(embed).toBeTruthy();
    const pins = await embed!.list();
    expect(pins).toHaveLength(1);
    expect(pins[0]).toMatchObject({
      id: "pin1",
      path: "_dep/pin1/",
      title: "Pin",
    });
    expect(embed!.input()).toBeNull();
    const offInput = embed!.onInput(() => {});
    expect(typeof offInput).toBe("function");
    offInput();
    expect(posted[0]).toEqual({ __frame_embed_hello: true });
    expect(win.name).toBe("");

    embed!.fit(321);
    expect(posted[1]).toEqual({ __frame_embed_child: { height: 321 } });
    embed!.fit();
    expect(posted[2]).toEqual({ __frame_embed_child: { height: 777 } });
    embed!.emit({ hello: "world" });
    expect(posted[3]).toEqual({ __frame_embed_emit: '{"hello":"world"}' });
    expect(() => embed!.emit(undefined)).toThrow(TypeError);

    await expect(embed!.render({}, `/a/${CHILD_ID}/`)).rejects.toMatchObject({
      name: "TypeError",
      code: "invalid",
    });

    const el = new FakeHTMLElement();
    const statuses: Array<Record<string, unknown>> = [];
    const ctl = await embed!.render(el, `/a/${CHILD_ID}/`);
    ctl.onStatus((s: unknown) => statuses.push(s as Record<string, unknown>));
    expect(ctl.status).toBe("loading");
    expect(statuses[0]).toMatchObject({ status: "loading" });
    const frame = frames[0]!;
    expect(frame.src).toBe(`/a/${CHILD_ID}/`);
    expect((frame.attrs as Record<string, string>).sandbox).toBe(
      "allow-scripts allow-forms allow-modals allow-popups",
    );
    (frame.handlers as Record<string, () => void>).load?.();
    expect(ctl.status).toBe("live");

    const messages: unknown[] = [];
    ctl.onMessage((m: unknown) => messages.push(m));
    listeners.message?.({
      source: frame.contentWindow,
      data: {
        __frame_embed_emit: '{"done":true}',
        __frame_embed_child: { height: 321.2 },
      },
    });
    expect(messages).toEqual([{ done: true }]);
    expect((frame.style as Record<string, string>).height).toBe("322px");

    const nested = await embed!.render(el, `/a/${SELF_ID}/`);
    expect(nested.status).toBe("fallback");
    const failed = await embed!.render(el, "not-a-ref");
    expect(failed.status).toBe("fallback");
    ctl.update(`/a/${CHILD_ID}@2/`);
    expect(frames[frames.length - 1]!.src).toBe(`/a/${CHILD_ID}@2/`);
    ctl.remove();
    expect((el.shadowRoot as { textContent: string }).textContent).toBe("");
  });

  it("implements the full render handle bridge: hello/init, input, takes, chips, keys and zoom events", async () => {
    const posted: Record<string, unknown>[] = [];
    const parent = {
      postMessage(m: Record<string, unknown>) {
        posted.push(m);
      },
    };
    const { listeners, frames, embed } = await getEmbed(
      { embed: { frames: true } },
      parent,
    );
    const el = new FakeHTMLElement();
    el.title = "Frame host";
    const ctl = await embed!.render(el, `/a/${CHILD_ID}/`);
    const frame = frames[0]!;
    const childPosted = () => frame.contentWindow!.posted;

    expect(JSON.parse(frame.name)).toEqual({
      __magpie_embed_depth: 1,
      __magpie_embed_chain: [SELF_ID],
    });
    expect(frame.referrerPolicy).toBe("no-referrer");
    expect(frame.title).toBe("Frame host");
    expect(frame.style.cssText).toContain("min-height:240px");

    listeners.message?.({
      source: frame.contentWindow,
      data: { __frame_embed_hello: true },
    });
    const helloInit = childPosted().at(-1) as {
      __frame_embed_init: Record<string, unknown>;
    };
    expect(helloInit.__frame_embed_init).toMatchObject({
      depth: 1,
      chain: [SELF_ID],
      takes: null,
    });
    expect("input" in helloInit.__frame_embed_init).toBe(true);
    expect(helloInit.__frame_embed_init.input).toBeUndefined();

    ctl.takes({ scrolls: 1, drags: 0 });
    expect(childPosted().at(-1)).toEqual({
      __frame_embed_takes: { scrolls: true, drags: false },
    });
    frame.handlers.load?.();
    expect(ctl.status).toBe("live");
    expect(childPosted().at(-1)).toEqual({
      __frame_embed_takes: { scrolls: true, drags: false },
    });

    listeners.message?.({
      source: frame.contentWindow,
      data: { __frame_embed_emit: '{"queued":1}' },
    });
    const messages: unknown[] = [];
    const offMsg = ctl.onMessage((m: unknown) => messages.push(m));
    expect(messages).toEqual([{ queued: 1 }]);
    listeners.message?.({
      source: frame.contentWindow,
      data: { __frame_embed_emit: '{"live":2}' },
    });
    expect(messages).toEqual([{ queued: 1 }, { live: 2 }]);
    offMsg();

    const keys: string[] = [];
    ctl.onKey((k: string) => keys.push(k));
    listeners.message?.({
      source: frame.contentWindow,
      data: { __frame_embed_key: "Escape" },
    });
    expect(keys).toEqual(["Escape"]);

    const zoomEvents: Array<Record<string, unknown>> = [];
    const offZoom = ctl.zooms((e: Record<string, unknown>) =>
      zoomEvents.push(e),
    );
    listeners.message?.({
      source: frame.contentWindow,
      data: { __frame_embed_zoom: { x: 0.5, y: 0.25, deltaY: -120 } },
    });
    expect(zoomEvents[0]).toEqual({
      type: "zoom",
      x: 0.5,
      y: 0.25,
      deltaX: 0,
      deltaY: -120,
    });
    expect(Object.isFrozen(zoomEvents[0])).toBe(true);
    const wheel = el.events.at(-1)!;
    expect(wheel).toMatchObject({
      type: "wheel",
      ctrlKey: true,
      clientX: 110,
      clientY: 45,
      deltaY: -120,
      bubbles: true,
      cancelable: true,
      composed: true,
    });
    listeners.message?.({
      source: frame.contentWindow,
      data: { __frame_embed_pan: { x: 1, y: 0.5, deltaX: 5, deltaY: 0 } },
    });
    expect(zoomEvents[1]).toEqual({
      type: "pan",
      x: 1,
      y: 0.5,
      deltaX: 5,
      deltaY: 0,
    });
    expect(el.events.at(-1)).toMatchObject({
      ctrlKey: false,
      clientX: 210,
      clientY: 70,
      deltaX: 5,
    });
    listeners.message?.({
      source: frame.contentWindow,
      data: { __frame_embed_drag: { dx: 3, dy: -2 } },
    });
    expect(zoomEvents[2]).toEqual({ type: "drag", detail: { dx: 3, dy: -2 } });
    ctl.zooms(false);
    listeners.message?.({
      source: frame.contentWindow,
      data: { __frame_embed_pan: { x: 0.1, y: 0.1, deltaX: 1, deltaY: 1 } },
    });
    expect(zoomEvents).toHaveLength(3);
    ctl.zooms(true);
    offZoom();
    listeners.message?.({
      source: frame.contentWindow,
      data: { __frame_embed_pan: { x: 0.1, y: 0.1, deltaX: 1, deltaY: 1 } },
    });
    expect(zoomEvents).toHaveLength(3);

    ctl.chip({ label: "Open source", href: "https://example.test/x" });
    const chip = el.shadowRoot!.children.find(
      (n) => n.className === "mp-embed-chip",
    )!;
    expect(chip.localName).toBe("a");
    expect(chip.textContent).toBe("Open source");
    expect(chip.href).toBe("https://example.test/x");
    expect(chip.target).toBe("_blank");
    expect(chip.rel).toBe("noreferrer");
    expect(chip.style.cssText).toContain("position:absolute;top:8px;right:8px");
    expect(el.style.position).toBe("relative");
    ctl.chip("Just a note");
    expect(chip.removed).toBe(true);
    const chip2 = el.shadowRoot!.children.find(
      (n) => n.className === "mp-embed-chip",
    )!;
    expect(chip2.localName).toBe("div");
    expect(chip2.textContent).toBe("Just a note");
    ctl.chip(false);
    expect(
      el.shadowRoot!.children.some((n) => n.className === "mp-embed-chip"),
    ).toBe(false);

    const framesBefore = frames.length;
    ctl.update({ slug: `/a/${CHILD_ID}/`, input: { q: 2 } });
    expect(frames.length).toBe(framesBefore);
    expect(ctl.status).toBe("live");
    expect(childPosted().at(-1)).toEqual({ __frame_embed_input: { q: 2 } });
    expect(frame.name).not.toContain("__magpie_embed_input");

    ctl.update({ slug: `/a/${CHILD_ID}@3/`, data: { q: 3 } });
    expect(frames.length).toBe(framesBefore + 1);
    const nextFrame = frames.at(-1)!;
    expect(JSON.parse(nextFrame.name)).toEqual({
      __magpie_embed_depth: 1,
      __magpie_embed_chain: [SELF_ID],
      __magpie_embed_input: { q: 3 },
    });
    expect(ctl.status).toBe("loading");
    nextFrame.handlers.load?.();
    expect(ctl.status).toBe("live");
    expect(nextFrame.contentWindow!.posted).toContainEqual({
      __frame_embed_takes: { scrolls: true, drags: false },
    });
    expect(nextFrame.contentWindow!.posted.at(-1)).toEqual({
      __frame_embed_input: { q: 3 },
    });
    listeners.message?.({
      source: nextFrame.contentWindow,
      data: { __frame_embed_hello: true },
    });
    expect(nextFrame.contentWindow!.posted.at(-1)).toEqual({
      __frame_embed_init: {
        depth: 1,
        chain: [SELF_ID],
        input: { q: 3 },
        takes: { scrolls: true, drags: false },
      },
    });

    const statuses: Array<Record<string, unknown>> = [];
    ctl.onStatus((s: Record<string, unknown>) => statuses.push(s));
    listeners.message?.({
      source: nextFrame.contentWindow,
      data: {
        __frame_embed_status: { status: "blocked", reason: "needs_allow" },
      },
    });
    expect(ctl.status).toBe("blocked");
    expect(nextFrame.style.height).toBeUndefined();
    expect(statuses.at(-1)).toEqual({
      status: "blocked",
      reason: "needs_allow",
    });
    listeners.message?.({
      source: nextFrame.contentWindow,
      data: { __frame_embed_status: { status: "blocked" } },
    });
    expect(nextFrame.style.height).toBe("0px");
    expect(statuses.at(-1)).toEqual({ status: "blocked" });
    listeners.message?.({
      source: nextFrame.contentWindow,
      data: {
        __frame_embed_status: { status: "fallback", reason: "over_cap" },
      },
    });
    expect(ctl.status).toBe("fallback");
    expect(statuses.at(-1)).toEqual({ status: "fallback", reason: "over_cap" });

    ctl.remove();
    expect(nextFrame.removed).toBe(true);
    expect(el.shadowRoot!.textContent).toBe("");

    const el16 = new FakeHTMLElement();
    const shortId = "c".repeat(16);
    const ctl16 = await embed!.render(el16, `/a/${shortId}/?q=1#frag`);
    expect(frames.at(-1)!.src).toBe(`/a/${shortId}/`);
    ctl16.remove();
  });

  it("caps live render iframes at 16 and parks the oldest with fallback over_cap", async () => {
    const { frames, embed } = await getEmbed({ embed: { frames: true } }, null);
    const controls: Array<Record<string, any>> = [];
    const elements: FakeHTMLElement[] = [];
    for (let i = 0; i < 17; i++) {
      const el = new FakeHTMLElement();
      elements.push(el);
      controls.push(await embed!.render(el, `/a/${CHILD_ID}@${i + 1}/`));
    }
    expect(controls[0]!.status).toBe("fallback");
    const firstStatuses: Array<Record<string, unknown>> = [];
    controls[0]!.onStatus((s: Record<string, unknown>) =>
      firstStatuses.push(s),
    );
    expect(firstStatuses.at(-1)).toEqual({
      status: "fallback",
      reason: "over_cap",
    });
    expect(frames[0]!.removed).toBe(true);
    expect(controls[16]!.status).toBe("loading");
    expect(frames.at(-1)!.parentNode).toBe(elements[16]!.shadowRoot);
    for (const ctl of controls) ctl.remove();
  });

  it("receives parent init/input/takes and forwards keys and wheel gestures", async () => {
    const posted: Record<string, unknown>[] = [];
    const parent = {
      postMessage(m: Record<string, unknown>) {
        posted.push(m);
      },
    };
    const { listeners, embed } = await getEmbed(
      { embed: { frames: true } },
      parent,
      {
        win: {
          name: JSON.stringify({
            __magpie_embed_depth: 1,
            __magpie_embed_chain: [SELF_ID],
            __magpie_embed_input: { from: "name" },
          }),
        },
      },
    );
    expect(posted[0]).toEqual({ __frame_embed_hello: true });
    expect(embed!.input()).toEqual({ from: "name" });
    const inputs: unknown[] = [];
    embed!.onInput((v: unknown) => inputs.push(v));
    listeners.message?.({
      source: { not: "parent" },
      data: { __frame_embed_input: { ignored: true } },
    });
    expect(inputs).toHaveLength(0);

    listeners.message?.({
      source: parent,
      data: {
        __frame_embed_init: {
          depth: 2,
          chain: [SELF_ID, CHILD_ID],
          input: { from: "init" },
          takes: { scrolls: true, drags: false },
        },
      },
    });
    expect(embed!.input()).toEqual({ from: "init" });
    expect(Object.isFrozen(embed!.input())).toBe(true);
    expect(inputs.at(-1)).toEqual({ from: "init" });
    listeners.message?.({
      source: parent,
      data: { __frame_embed_input: { from: "update" } },
    });
    expect(embed!.input()).toEqual({ from: "update" });
    expect(inputs).toHaveLength(2);

    listeners.wheel?.({
      clientX: 400,
      clientY: 300,
      deltaX: 1,
      deltaY: 2,
      ctrlKey: false,
    });
    expect(posted.at(-1)).toEqual({
      __frame_embed_pan: { x: 0.5, y: 0.5, deltaX: 1, deltaY: 2 },
    });
    listeners.wheel?.({
      clientX: 800,
      clientY: 600,
      deltaX: 0,
      deltaY: -10,
      ctrlKey: true,
    });
    expect(posted.at(-1)).toEqual({
      __frame_embed_zoom: { x: 1, y: 1, deltaX: 0, deltaY: -10 },
    });
    listeners.message?.({
      source: parent,
      data: { __frame_embed_takes: { scrolls: false, drags: true } },
    });
    const beforeWheel = posted.length;
    listeners.wheel?.({
      clientX: 10,
      clientY: 10,
      deltaX: 1,
      deltaY: 1,
      ctrlKey: false,
    });
    expect(posted.length).toBe(beforeWheel);
    listeners.wheel?.({
      clientX: 10,
      clientY: 10,
      deltaX: 0,
      deltaY: 3,
      ctrlKey: true,
    });
    expect(posted.length).toBe(beforeWheel + 1);

    listeners.keydown?.({ key: "a" });
    expect(posted.at(-1)).not.toHaveProperty("__frame_embed_key");
    listeners.keydown?.({ key: "Escape" });
    expect(posted.at(-1)).toEqual({ __frame_embed_key: "Escape" });
    listeners.keydown?.({ key: "k", ctrlKey: true });
    expect(posted.at(-1)).toEqual({ __frame_embed_key: "k" });

    const second = await getEmbed({ embed: { frames: true } }, parent);
    const beforeInit = posted.length;
    second.listeners.keydown?.({ key: "Escape" });
    expect(posted.length).toBe(beforeInit);
    second.listeners.message?.({
      source: parent,
      data: { __frame_embed_init: { depth: 1, chain: [SELF_ID] } },
    });
    second.listeners.keydown?.({ key: "Escape" });
    expect(posted.at(-1)).toEqual({ __frame_embed_key: "Escape" });
  });

  it("embed.picture lazily mounts inert previews with IntersectionObserver and cleans up", async () => {
    FakeIntersectionObserver.instances = [];
    const { frames, embed } = await getEmbed(
      { embed: { frames: true } },
      null,
      {
        ctx: { IntersectionObserver: FakeIntersectionObserver },
      },
    );
    await expect(embed!.picture({}, `/a/${CHILD_ID}/`)).rejects.toMatchObject({
      name: "TypeError",
      code: "invalid",
    });
    await expect(
      embed!.picture(new FakeHTMLElement(), "nope"),
    ).rejects.toMatchObject({
      code: "invalid",
    });
    await expect(
      embed!.picture(new FakeHTMLElement(), `/a/${SELF_ID}/`),
    ).rejects.toMatchObject({
      code: "invalid",
      message: "picture cannot embed a cyclic artifact.",
    });
    const noShadow = new FakeHTMLElement();
    noShadow.shadowThrows = true;
    await expect(
      embed!.picture(noShadow, `/a/${CHILD_ID}/`),
    ).rejects.toMatchObject({
      code: "invalid",
      message: "picture needs an element of its own, with no shadow root.",
    });

    const el = new FakeHTMLElement();
    el.title = "Preview";
    const ctl = await embed!.picture(el, `/a/${CHILD_ID}/`);
    const frame = frames[0]!;
    const io = FakeIntersectionObserver.instances[0]!;
    expect(io.options).toEqual({ rootMargin: "200px" });
    expect(io.observed).toEqual([el]);
    const root = el.shadowRoot!;
    const style = root.children[0]!;
    expect(style.localName).toBe("style");
    expect(style.textContent).toContain(
      ":host{display:block;position:relative;overflow:hidden;min-height:150px}",
    );
    expect(style.textContent).toContain("pointer-events:none");
    expect(root.children[1]!.localName).toBe("slot");
    expect(root.children).toHaveLength(2);
    expect(frame.parentNode).toBeNull();
    expect(frame.attrs.sandbox).toBe("allow-scripts");
    expect(frame.inert).toBe(true);
    expect(frame.referrerPolicy).toBe("no-referrer");
    expect(frame.title).toBe("Preview");
    expect(JSON.parse(frame.name)).toEqual({
      __magpie_embed_depth: 1,
      __magpie_embed_chain: [SELF_ID],
      __magpie_embed_picture: true,
    });
    expect(frame.src).toBe(`/a/${CHILD_ID}/#picture_${CHILD_ID}`);

    io.trigger([{ target: el, isIntersecting: false }]);
    expect(frame.parentNode).toBeNull();
    io.trigger([{ target: el, isIntersecting: true }]);
    expect(frame.parentNode).toBe(root);
    expect(root.children).toHaveLength(3);
    ctl.remove();
    expect(frame.removed).toBe(true);
    expect(style.removed).toBe(true);
    expect(io.unobserved).toContain(el);
    ctl.remove();

    const many: Array<{ el: FakeHTMLElement; frame: FakeNode }> = [];
    for (let i = 0; i < 13; i++) {
      const e = new FakeHTMLElement();
      await embed!.picture(e, `/a/${CHILD_ID}/`);
      const f = frames.at(-1)!;
      io.trigger([{ target: e, isIntersecting: true }]);
      many.push({ el: e, frame: f });
    }
    for (const m of many) io.trigger([{ target: m.el, isIntersecting: false }]);
    expect(many[0]!.frame.removed).toBe(true);
    expect(many[0]!.frame.parentNode).toBeNull();
    expect(many[1]!.frame.parentNode).toBe(many[1]!.el.shadowRoot);

    const fallback = await getEmbed({ embed: { frames: true } }, null);
    const el2 = new FakeHTMLElement();
    await fallback.embed!.picture(el2, `/a/${"d".repeat(16)}/?x=1`);
    const frame2 = fallback.frames.at(-1)!;
    expect(frame2.parentNode).toBe(el2.shadowRoot);
    expect(frame2.title).toBe("Preview");
    expect(frame2.src).toBe(`/a/${"d".repeat(16)}/#picture_${"d".repeat(16)}`);
    expect(el2.shadowRoot!.children).toHaveLength(3);
  });

  it("returns null when embed is not declared", async () => {
    const { win } = runRuntime({}, { postMessage() {} });
    const claude = win.claude as { use: (name: string) => Promise<unknown> };
    expect(await claude.use("embed")).toBeNull();
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
