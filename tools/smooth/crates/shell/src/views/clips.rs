//! What was copied: the list under Win+V with a closer look at what is selected, and the card of a
//! screenshot that was just taken.
use super::home::ago;
use crate::icons::BIG;
use crate::state::*;
use crate::ui::*;
use smooth_compose::{Align, TextStyle};
use smooth_core::i18n::{pair, plural, tr};
use smooth_core::qr::Code;
use smooth_core::stash::{Sort, StashItem, StashKind};
use smooth_core::{rect, Rect};

const PAD: f32 = 18.0;
const TOP: f32 = 44.0;
const LIST: f32 = 440.0;
const ROW: f32 = 56.0;
const HEAD: f32 = 28.0;
/// Pictures stand next to each other when there is nothing else in the list.
pub const COLS: usize = 4;
const CELL: f32 = 138.0;
/// How many rows Page Up and Page Down go.
pub const PAGE: usize = 6;

pub fn size(ctx: Ctx) -> (f32, f32) {
    (800.0f32.min(ctx.w - 24.0), (PAD + TOP + 12.0 + LIST + 12.0 + 20.0 + PAD).min(ctx.h - 24.0))
}
fn grid(st: &State) -> bool {
    st.sort == Sort::Pictures
}

pub fn draw(ui: &mut Ui) {
    let (st, c) = (ui.st, ui.c);
    let mut a = ui.p.area().inset(PAD, PAD);
    let mut top = a.cut_top(TOP);
    let sorts: Vec<_> = Sort::ALL.iter().map(|s| (sort_name(*s).to_string(), *s == st.sort, Act::Sort(*s))).collect();
    let w: f32 = sorts.iter().map(|s| ui.p.measure(&s.0, 12.5, 600) + 26.0).fold(0.0, f32::max) * sorts.len() as f32;
    ui.segments(top.cut_right(w.min(top.w * 0.55)), &sorts);
    top.cut_right(10.0);
    // What is kept for good stays, so there has to be something else to clear. Next to a single one, large, it would not be clear what goes.
    if !st.peek && st.clips.iter().any(|id| st.stash.get(*id).is_some_and(|i| !i.pinned)) {
        let b = top.cut_left(TOP);
        top.cut_left(10.0);
        // The shape of the field it stands next to.
        ui.plate(b, 14.0, c.well);
        ui.p.icon(g::DELETE, b, 16.0, c.dim);
        let all = st.sort == Sort::All && st.draft(Field::Clips).trim().is_empty();
        let clear = if all { tr("Clear everything") } else { tr("Delete what is shown") };
        // Without words on it, it says them when pointed at.
        ui.spot(b, clear, 14.0, Act::ClipsClear).tip = Some(clear.to_string());
    }
    ui.field(top, Field::Clips, tr("Search what you copied"), Some(g::SEARCH), 15.0);
    a.cut_top(12.0);

    let mut foot = a.cut_bottom(20.0);
    a.cut_bottom(12.0);
    let n = plural(st.clips.len() as u64, "item", "items");
    let w = ui.p.measure(&n, 11.5, 400) + 4.0;
    ui.right(&n, foot.cut_right(w), 11.5, 400, c.faint);
    // With something typed, the space belongs to the search.
    let space = (!st.peek && st.query(Field::Clips).is_empty()).then(|| (tr("Space"), tr("Enlarge")));
    for (key, what) in [("Enter", tr("Paste")), ("Ctrl + Enter", tr("Only copy"))].into_iter().chain(space).chain([
        ("Ctrl + P", tr("Keep")),
        ("Del", tr("Delete")),
        ("Esc", if st.peek { tr("Back") } else { tr("Close") }),
    ]) {
        if foot.w < ui.p.measure(key, 11.0, 600) + ui.p.measure(what, 11.5, 400) + 19.0 {
            break;
        }
        let k = foot.cut_left(ui.p.measure(key, 11.0, 600) + 12.0);
        ui.plate(k, 6.0, c.track);
        ui.center(key, k, 11.0, 600, c.dim);
        foot.cut_left(7.0);
        let w = ui.p.measure(what, 11.5, 400) + 18.0;
        ui.text(what, foot.cut_left(w), 11.5, 400, c.faint);
    }

    if st.clips.is_empty() {
        let q = st.query(Field::Clips);
        if !q.trim().is_empty() {
            return ui.empty(a, g::SEARCH, tr("Nothing found"), &q);
        }
        if !st.cfg.feeds.clipboard {
            ui.empty(rect(a.x, a.y, a.w, a.h - 40.0), g::STASH, tr("What you copy is not remembered"), tr("You decide that in the settings, under Privacy"));
            ui.button(rect(a.cx() - 80.0, a.cy() + 26.0, 160.0, 32.0), None, tr("Open settings"), Kind::Normal, Act::Open(What::Settings(Page::Privacy)));
            return;
        }
        return ui.empty(a, g::STASH, tr("Nothing here yet"), tr("What you copy waits here for you"));
    }
    let chosen = st.clips.get(st.selected).and_then(|id| st.stash.get(*id));
    if let Some(i) = chosen.filter(|_| st.peek) {
        return closer(ui, i, a);
    }
    if grid(st) {
        ui.out.body = Some((a, st.clips.len().div_ceil(COLS) as f32 * CELL));
        return;
    }
    let side = a.cut_right(a.w * 0.42);
    a.cut_right(14.0);
    let pins = pins(st);
    ui.out.body = Some((a, st.clips.len() as f32 * ROW + if pins > 0 { HEAD * if pins < st.clips.len() { 2.0 } else { 1.0 } } else { 0.0 }));
    if let Some(i) = chosen {
        closer(ui, i, side);
    }
}

fn sort_name(s: Sort) -> &'static str {
    match s {
        Sort::All => tr("All"),
        Sort::Pictures => tr("Pictures"),
        Sort::Texts => tr("Texts"),
        Sort::Files => tr("Files"),
    }
}
/// How many of those in the list are kept for good; they come first.
fn pins(st: &State) -> usize {
    st.clips.iter().take_while(|id| st.stash.get(**id).is_some_and(|i| i.pinned)).count()
}

pub fn body(ui: &mut Ui) {
    let (st, c) = (ui.st, ui.c);
    let mut a = ui.p.area();
    if grid(st) {
        for (n, row) in st.clips.chunks(COLS).enumerate() {
            for (k, (id, r)) in row.iter().zip(a.cut_top(CELL).columns(COLS, 10.0)).enumerate() {
                if let Some(i) = st.stash.get(*id) {
                    cell(ui, i, r, n * COLS + k);
                }
            }
        }
        return;
    }
    let pins = pins(st);
    let mut chosen = None;
    for (n, id) in st.clips.iter().enumerate() {
        if pins > 0 && (n == 0 || n == pins) {
            ui.text(if n == 0 { tr("Kept") } else { tr("Recent") }, a.cut_top(HEAD).inset(6.0, 0.0), 12.0, 600, c.faint);
        }
        let r = a.cut_top(ROW);
        if let Some(i) = st.stash.get(*id) {
            row(ui, i, r, n);
            if n == st.selected {
                chosen = Some((i, r));
            }
        }
    }
    // After all rows, so that no row changes its place among the others when the pointer chooses another one.
    if let Some((i, r)) = chosen {
        actions(ui, i, r.inset(2.0, 1.5));
    }
}

/// Room at the end of the chosen row for what can be done with it.
const ACTIONS: f32 = 3.0 * 32.0 + 6.0;
/// What can be done with the chosen row without going to the other side for it.
fn actions(ui: &mut Ui, i: &StashItem, q: Rect) {
    let mut r = q.inset(10.0, 0.0);
    let pin = if i.pinned { (g::UNPIN, tr("Unpin")) } else { (g::PIN, tr("Keep")) };
    // From the right, in the order they have next to the big button.
    for (glyph, label, act) in [(g::DELETE, tr("Delete"), Act::StashDelete(i.id)), (pin.0, pin.1, Act::StashPin(i.id)), (g::COPY, tr("Only copy"), Act::StashCopy(i.id))] {
        ui.icon_button(r.cut_right(32.0).center(30.0, 30.0), glyph, label, act).tip = Some(label.into());
    }
}

/// Makes a place in the list behave: choose, paste, menu, drag.
fn choice(ui: &mut Ui, i: &StashItem, q: Rect, radius: f32, n: usize) {
    let on = n == ui.st.selected;
    if on {
        ui.out.ring = Some((q, radius));
    }
    let label = format!("{}, {}", title(i), ago(ui.st, i.at));
    let s = ui.spot(q, &label, radius, Act::Paste(i.id));
    s.role = Role::Radio(on);
    s.alt = Act::Open(What::Menu(Menu::Stash(i.id)));
    s.take = Some(i.id);
}
fn row(ui: &mut Ui, i: &StashItem, r: Rect, n: usize) {
    let (st, c) = (ui.st, ui.c);
    let q = r.inset(2.0, 1.5);
    choice(ui, i, q, 14.0, n);
    if !ui.p.sees(q) {
        return;
    }
    let mut r = q.inset(5.0, 0.0);
    tile(ui, i, r.cut_left(44.0).center(43.0, 43.0), 10.0);
    r.cut_left(12.0);
    r.cut_right(5.0);
    if n == st.selected {
        r.cut_right(ACTIONS);
    } else if i.pinned {
        ui.p.icon(g::PIN, r.cut_right(18.0), 12.0, c.accent);
    }
    let weight = if matches!(i.kind, StashKind::Text(_)) { 400 } else { 600 };
    ui.p.verbatim(|| ui.text(&title(i), rect(r.x, r.y + 8.0, r.w, 20.0), 13.0, weight, c.text));
    let sub = [ago(st, i.at), about(i)].into_iter().filter(|s| !s.is_empty()).collect::<Vec<_>>().join(" · ");
    ui.text(&sub, rect(r.x, r.y + 28.0, r.w, 17.0), 11.5, 400, c.dim);
}
fn cell(ui: &mut Ui, i: &StashItem, r: Rect, n: usize) {
    let (st, c) = (ui.st, ui.c);
    let q = rect(r.x + 2.0, r.y + 2.0, r.w - 4.0, r.h - 6.0);
    choice(ui, i, q, 15.0, n);
    if !ui.p.sees(q) {
        return;
    }
    let mut a = q.inset(5.0, 5.0);
    let line = a.cut_bottom(20.0);
    tile(ui, i, a, 11.0);
    if i.pinned {
        let b = rect(a.right() - 25.0, a.y + 5.0, 20.0, 20.0);
        ui.p.fill(b, 10.0, c.accent);
        ui.p.icon(g::PIN, b, 10.0, c.on_accent);
    }
    let when = ago(st, i.at);
    let w = ui.p.measure(&when, 11.0, 400) + 3.0;
    let mut line = line.inset(4.0, 0.0);
    ui.right(&when, line.cut_right(w), 11.0, 400, c.faint);
    ui.p.verbatim(|| ui.text(&title(i), line, 11.5, 400, c.dim));
}

fn base(path: &str) -> &str {
    path.trim_end_matches(['\\', '/']).rsplit(['\\', '/']).next().unwrap_or(path)
}
/// What a copied thing is called.
pub fn title(i: &StashItem) -> String {
    match &i.kind {
        StashKind::Text(_) => match i.link() {
            Some(l) => l.split_once("://").map_or(l, |x| x.1).trim_start_matches("www.").trim_end_matches('/').to_string(),
            None => i.line(),
        },
        StashKind::Files(f) => {
            let first = f.first().map(|f| base(f)).unwrap_or_default();
            if f.len() > 1 {
                format!("{first} +{}", f.len() - 1)
            } else {
                first.to_string()
            }
        }
        StashKind::Image(_) if i.shot() => tr("Screenshot").into(),
        StashKind::Image(_) => tr("Picture").into(),
        StashKind::Code { code, .. } => super::bar::spaced(code),
    }
}
/// A few words more.
pub fn about(i: &StashItem) -> String {
    match &i.kind {
        StashKind::Image(_) => i.picture.map_or(String::new(), |p| smooth_core::i18n::together(format!("{} × {}", p.w, p.h))),
        StashKind::Code { from, .. } => tr("Code from {}").replace("{}", from),
        StashKind::Text(t) => match t.chars().filter(|c| !c.is_whitespace()).count() {
            n if n > 60 && i.link().is_none() => plural(n as u64, "character", "characters"),
            _ => String::new(),
        },
        StashKind::Files(f) => f.first().and_then(|f| f.rsplit_once(['\\', '/'])).map(|(dir, _)| base(dir).to_string()).unwrap_or_default(),
    }
}
/// The small picture of it: itself, its icon, its colour, or a sign.
pub fn tile(ui: &Ui, i: &StashItem, r: Rect, radius: f32) {
    let c = ui.c;
    if !ui.p.sees(r) {
        return;
    }
    let sign = match &i.kind {
        _ if i.face().is_some() => match i.face().and_then(|p| ui.st.icon(&format!("preview:{p}"))) {
            Some(b) => {
                ui.p.image(&b, r, radius, 1.0);
                return ui.p.stroke(r, radius, 1.0, c.line);
            }
            None => g::PICTURE,
        },
        StashKind::Text(_) if i.link().is_some() => g::LINK,
        StashKind::Text(_) => match i.color() {
            Some(col) => {
                ui.p.fill(r, radius, col);
                return ui.p.stroke(r, radius, 1.0, c.line);
            }
            None => g::TEXT,
        },
        StashKind::Code { .. } => g::KEY,
        StashKind::Files(f) => {
            let s = (r.h * 0.74).min(34.0);
            return ui.picture(&IconRef::File(f.first().cloned().unwrap_or_default()), r.center(s, s));
        }
        StashKind::Image(_) => g::PICTURE,
    };
    ui.plate(r, radius, c.track);
    ui.p.icon(sign, r, (r.h * 0.4).min(22.0), c.dim);
}

/// A closer look at what is selected, and all that can be done with it.
fn closer(ui: &mut Ui, i: &StashItem, a: Rect) {
    let (st, c) = (ui.st, ui.c);
    ui.card(a);
    let mut a = a.inset(12.0, 12.0);
    let mut row = a.cut_bottom(36.0);
    let mut more = vec![(g::COPY, tr("Only copy"), Act::StashCopy(i.id))];
    match &i.kind {
        StashKind::Image(p) => {
            more.extend((st.reads == Some(true)).then(|| (g::TEXT, tr("Copy the text in it"), Act::Words(p.clone()))));
            more.extend([(g::EDIT, tr("Draw on it"), Act::Edit(p.clone())), (g::FOLDER, tr("Show in folder"), Act::Reveal(p.clone()))]);
        }
        StashKind::Files(f) => more.extend(f.first().map(|f| (g::FOLDER, tr("Show in folder"), Act::Reveal(f.clone())))),
        StashKind::Text(_) => {
            more.extend(i.link().map(|l| (g::GLOBE, tr("Open link"), Act::Url(l.into()))));
            more.extend(i.link().filter(|_| !st.peek).map(|_| (g::QR, tr("QR code"), Act::Peek)));
        }
        StashKind::Code { .. } => {}
    }
    more.push(if i.pinned { (g::UNPIN, tr("Unpin"), Act::StashPin(i.id)) } else { (g::PIN, tr("Keep"), Act::StashPin(i.id)) });
    more.push((g::DELETE, tr("Delete"), Act::StashDelete(i.id)));
    for (glyph, label, act) in more.into_iter().rev() {
        ui.icon_button(row.cut_right(36.0).center(34.0, 34.0), glyph, label, act).tip = Some(label.into());
    }
    row.cut_right(6.0);
    ui.button(row, None, tr("Paste"), Kind::Primary, Act::Paste(i.id));
    a.cut_bottom(10.0);

    let mut facts = vec![ago(st, i.at), about(i)];
    if let Some(p) = i.picture.filter(|p| p.bytes > 0) {
        facts.push(bytes(p.bytes));
    }
    facts.retain(|f| !f.is_empty());
    ui.center(&facts.join(" · "), a.cut_bottom(18.0), 11.5, 400, c.dim);
    if !matches!(i.kind, StashKind::Text(_)) {
        let line = a.cut_bottom(22.0);
        ui.p.verbatim(|| ui.center(&title(i), line, 14.0, 600, c.text));
    }
    a.cut_bottom(8.0);

    let s = ui.spot(a, if st.peek { tr("Back") } else { tr("Enlarge") }, 12.0, Act::Peek);
    s.alt = Act::Open(What::Menu(Menu::Stash(i.id)));
    s.take = Some(i.id);
    // Light over it would only dull the picture.
    s.glow = None;
    if let Some(p) = i.face() {
        // The small one stands in until the large one is there.
        let large = st.icon(&format!("{BIG}{p}"));
        match large.or_else(|| st.icon(&format!("preview:{p}"))) {
            Some(b) => framed(ui, &b, a),
            None => ui.p.icon(g::PICTURE, a, 34.0, c.faint),
        }
        return;
    }
    match &i.kind {
        StashKind::Text(t) => match i.color() {
            Some(col) => {
                ui.p.fill(a, 12.0, col);
                let ink = if col.luminance() > 0.4 { smooth_core::color::Color::BLACK } else { smooth_core::color::Color::WHITE };
                ui.p.verbatim(|| ui.center(t.trim(), a, 22.0, 600, ink));
            }
            None if i.link().is_some() => {
                let (t, w) = (t.trim(), a.w - 24.0);
                let code = smooth_core::qr::code(t).filter(|_| st.peek);
                let h = ui.p.height(t, 12.5, 400, w).min(if code.is_some() { 36.0 } else { 120.0 });
                // For the camera of a phone, so as large as there is room for.
                let mark = if code.is_some() { (a.h - 16.0 - 24.0 - 4.0 - h).clamp(72.0, 300.0) } else { 72.0 };
                let mut a = a.center(w, mark + 16.0 + 24.0 + 4.0 + h);
                let at = a.cut_top(mark).center(mark, mark);
                match code {
                    Some(q) => squares(ui, &q, at),
                    None => tile(ui, i, at, 20.0),
                }
                a.cut_top(16.0);
                let site = title(i);
                ui.center(site.split(['/', '?', '#']).next().unwrap_or(&site), a.cut_top(24.0), 17.0, 600, c.text);
                a.cut_top(4.0);
                ui.p.clip(a);
                ui.p.text(t, a, TextStyle { size: 12.5, weight: 400, align: Align::Center, color: c.accent, wrap: true });
                ui.p.unclip();
            }
            // A few words get the whole place.
            None if t.trim().chars().count() <= 90 && t.trim().lines().count() <= 3 => {
                let (t, w, size) = (t.trim(), a.w - 24.0, if st.peek { 26.0 } else { 19.0 });
                let h = ui.p.height(t, size, 400, w).min(a.h);
                ui.p.verbatim(|| ui.p.text(t, a.center(w, h + 2.0), TextStyle { size, weight: 400, align: Align::Center, color: c.text, wrap: true }));
            }
            None => {
                let a = a.inset(3.0, 2.0);
                let t: String = t.trim_matches(['\r', '\n']).replace('\t', "    ").chars().take(if st.peek { 5000 } else { 1600 }).collect();
                ui.p.clip(a);
                ui.p.verbatim(|| ui.p.text(&t, a, TextStyle { size: 13.0, weight: 400, align: Align::Left, color: c.text, wrap: true }));
                ui.p.unclip();
            }
        },
        StashKind::Files(f) if f.len() > 1 => {
            for f in f {
                if a.h < 30.0 {
                    break;
                }
                let mut r = a.cut_top(30.0);
                ui.picture(&IconRef::File(f.clone()), r.cut_left(24.0).center(22.0, 22.0));
                r.cut_left(9.0);
                ui.p.verbatim(|| ui.text(base(f), r, 12.5, 400, c.text));
            }
        }
        _ => tile(ui, i, a.center(96.0, 96.0), 22.0),
    }
}
/// A QR code, dark on light in every look: some cameras want it that way.
fn squares(ui: &Ui, q: &Code, a: Rect) {
    use smooth_core::color::Color;
    // With the empty edge that belongs to it.
    let k = a.w / (q.size + 8) as f32;
    ui.p.fill(a, 14.0, Color::WHITE);
    for y in 0..q.size {
        let mut x = 0;
        while x < q.size {
            let run = (x..q.size).take_while(|x| q.dark(*x, y)).count();
            if run > 0 {
                // A little too large, so that no light comes through between two of them.
                let run = rect(a.x + (x + 4) as f32 * k, a.y + (y + 4) as f32 * k, run as f32 * k + 0.2, k + 0.2);
                ui.p.fill(ui.fixed(run, a), 0.0, Color::BLACK);
            }
            x += run + 1;
        }
    }
}
/// A picture as large as fits, but a small one is not blown up much.
fn framed(ui: &Ui, b: &smooth_compose::Bitmap, a: Rect) {
    let (w, h) = (b.w as f32, b.h as f32);
    let k = (a.w / w).min(a.h / h).min(2.0);
    let r = a.center((w * k).round(), (h * k).round());
    let q = 12.0f32.min(r.w.min(r.h) / 4.0);
    ui.p.image(b, r, q, 1.0);
    ui.p.stroke(r, q, 1.0, ui.c.line);
}

const SHOT_W: f32 = 380.0;
const SHOT_PAD: f32 = 10.0;
const SHOT_FOOT: f32 = 40.0;

fn shot_item(st: &State) -> Option<&StashItem> {
    st.stash.get(st.shot?.id)
}
pub fn shot_size(st: &State) -> (f32, f32) {
    let shape = shot_item(st).and_then(|i| i.picture).map_or(0.6, |p| p.h as f32 / p.w.max(1) as f32);
    (SHOT_W, SHOT_PAD + ((SHOT_W - 2.0 * SHOT_PAD) * shape).clamp(96.0, 250.0).round() + 8.0 + SHOT_FOOT + SHOT_PAD)
}
/// The screenshot preview, ready to drag away, draw on, keep or delete.
pub fn shot(ui: &mut Ui) {
    let (st, c) = (ui.st, ui.c);
    let Some(i) = shot_item(st) else { return };
    let Some(p) = i.face() else { return };
    let mut a = ui.p.area().inset(SHOT_PAD, SHOT_PAD);
    let mut foot = a.cut_bottom(SHOT_FOOT);
    a.cut_bottom(8.0);
    ui.plate(a, 18.0, c.well);
    if let Some(b) = st.icon(&format!("{BIG}{p}")) {
        let (w, h) = (b.w as f32, b.h as f32);
        let k = (a.w / w).min(a.h / h).min(2.0);
        let r = a.center(w * k, h * k);
        ui.p.image(&b, r, if r.h > a.h - 2.0 && r.w > a.w - 2.0 { 18.0 } else { 6.0 }, 1.0);
    }
    let s = ui.spot(a, &pair(tr("Screenshot"), tr("Draw on it")), 18.0, Act::Edit(p.into()));
    s.alt = Act::Open(What::Menu(Menu::Stash(i.id)));
    s.take = Some(i.id);
    // Light over it would only dull the picture.
    s.glow = None;
    let keep = if i.pinned { (g::UNPIN, tr("Unpin")) } else { (g::PIN, tr("Keep")) };
    let read = (st.reads == Some(true)).then(|| (g::TEXT, tr("Copy the text in it"), Act::Words(p.into())));
    for (glyph, label, act) in [
        (g::DELETE, tr("Delete"), Act::StashDelete(i.id)),
        (keep.0, keep.1, Act::StashPin(i.id)),
        (g::FOLDER, tr("Show in folder"), Act::Reveal(p.into())),
        (g::EDIT, tr("Draw on it"), Act::Edit(p.into())),
    ]
    .into_iter()
    .chain(read)
    {
        ui.icon_button(foot.cut_right(36.0).center(34.0, 34.0), glyph, label, act);
    }
    foot.cut_left(8.0);
    foot.cut_right(4.0);
    ui.text(tr("Drag it anywhere"), rect(foot.x, foot.y + 3.0, foot.w, 19.0), 13.0, 600, c.text);
    ui.text(&about(i), rect(foot.x, foot.y + 21.0, foot.w, 16.0), 11.5, 400, c.dim);
}
