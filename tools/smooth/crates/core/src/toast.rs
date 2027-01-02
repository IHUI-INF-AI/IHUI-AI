//! What a notification says and shows, taken from its original text (XML).

/// The words in it, one entry for each piece of text that is not empty. `values` are the names and words
/// that Windows keeps beside the text, for the places where it only says `{name}`.
pub fn lines(xml: &str, values: &[(String, String)]) -> Vec<String> {
    visual(xml, values).lines
}
/// Where it comes from, if it says so apart from the message. Browsers put the address of the website there.
pub fn source(xml: &str, values: &[(String, String)]) -> Option<String> {
    visual(xml, values).source
}

#[derive(Default)]
pub struct Visual {
    pub lines: Vec<String>,
    pub source: Option<String>,
    pub face: Option<Face>,
}
/// Read the visible parts together. A picture written as part of the message
/// or belonging to a button is never the sender's picture.
pub fn visual(xml: &str, values: &[(String, String)]) -> Visual {
    let mut out = Visual::default();
    let mut picture = None;
    // Buttons and fields come after the visible part.
    let mut rest = xml;
    while let Some((name, tag, after)) = tags(rest).next() {
        if name == "/visual" || name == "actions" || name == "visual" && tag.ends_with('/') {
            break;
        }
        rest = after;
        if name == "image" && picture.is_none() && attr(tag, "placement").is_some_and(|p| p.eq_ignore_ascii_case("appLogoOverride")) {
            picture = Some(tag);
        }
        if name != "text" || tag.ends_with('/') {
            continue;
        }
        let Some((text, tail)) = text_content(after) else { break };
        rest = tail;
        let words = value(text.trim(), values).unwrap_or(text.trim());
        if !words.is_empty() {
            // However a file ends its lines, XML has only one way.
            if attr(tag, "placement").is_some_and(|p| p.eq_ignore_ascii_case("attribution")) {
                out.source.get_or_insert_with(|| words.strip_prefix("www.").unwrap_or(words).replace("\r\n", "\n"));
            } else {
                out.lines.push(words.replace("\r\n", "\n"));
            }
        }
    }
    out.face = picture.and_then(|tag| {
        let path = file(&attr(tag, "src")?)?;
        Some(Face { path, round: attr(tag, "hint-crop").is_some_and(|c| c.eq_ignore_ascii_case("circle")) })
    });
    out
}
/// The name, attributes and remaining XML of each real tag. Comments, processing
/// instructions and literal text can all contain what looks like another tag.
fn tags(mut xml: &str) -> impl Iterator<Item = (&str, &str, &str)> {
    std::iter::from_fn(move || loop {
        let (_, rest) = xml.split_once('<')?;
        if let Some((body, end)) = [("!--", "-->"), ("?", "?>"), ("![CDATA[", "]]>")].iter().find_map(|(start, end)| Some((rest.strip_prefix(start)?, end))) {
            xml = body.split_once(end)?.1;
            continue;
        }
        if rest.starts_with('!') {
            return None;
        }
        let end = end_of_tag(rest)?;
        let tag = &rest[..end];
        let bare = tag.strip_suffix('/').unwrap_or(tag);
        let name = bare.split_once(char::is_whitespace).map_or(bare, |(name, _)| name);
        xml = &rest[end + 1..];
        return Some((name, &tag[name.len()..], xml));
    })
}
/// What a piece of text says, and what follows it. In CDATA everything is meant as it stands, also what looks like a tag.
fn text_content(mut s: &str) -> Option<(String, &str)> {
    let mut out = String::new();
    loop {
        let (words, tag) = s.split_once('<')?;
        out.push_str(&plain(words));
        if let Some(tail) = tag.strip_prefix("/text") {
            return Some((out, tail));
        }
        s = if let Some(comment) = tag.strip_prefix("!--") {
            comment.split_once("-->")?.1
        } else if let Some(instruction) = tag.strip_prefix('?') {
            instruction.split_once("?>")?.1
        } else if let Some(literal) = tag.strip_prefix("![CDATA[") {
            let (literal, tail) = literal.split_once("]]>")?;
            out.push_str(literal);
            tail
        } else {
            &tag[end_of_tag(tag)? + 1..]
        };
    }
}
/// What `{name}` stands for. A name without a value is no name, but something in braces.
fn value<'a>(words: &str, values: &'a [(String, String)]) -> Option<&'a str> {
    let name = words.strip_prefix('{')?.strip_suffix('}')?;
    values.iter().find(|(k, _)| k == name).map(|(_, v)| v.trim())
}
/// A `>` inside of quotes does not end a tag.
fn end_of_tag(s: &str) -> Option<usize> {
    let mut quote = None;
    s.char_indices().find_map(|(i, c)| {
        match (quote, c) {
            (None, '>') => return Some(i),
            (None, '"' | '\'') => quote = Some(c),
            (Some(q), _) if q == c => quote = None,
            _ => {}
        }
        None
    })
}

/// A picture shown beside the words, usually whoever wrote them.
#[derive(Clone, Debug, PartialEq)]
pub struct Face {
    pub path: String,
    pub round: bool,
}

/// The picture that stands in for the app's icon, if it is a file on this PC.
pub fn face(xml: &str) -> Option<Face> {
    visual(xml, &[]).face
}

/// Whether it waits for an answer, as a call, an alarm and a reminder do. That takes its buttons.
pub fn asks(xml: &str) -> bool {
    head(xml).and_then(|t| attr(t, "scenario")).is_some_and(|s| ["alarm", "reminder", "incomingCall"].iter().any(|a| s.eq_ignore_ascii_case(a)))
}
/// What the first tag says about all of it.
fn head(xml: &str) -> Option<&str> {
    let (name, tag, _) = tags(xml).next()?;
    (name == "toast").then_some(tag)
}

/// What a click on a notification does.
#[derive(Clone, Debug, PartialEq)]
pub enum Click {
    /// It opens an address.
    Open(String),
    /// The program that sent it gets these words back, and only that one knows what they mean.
    Tell(String),
    /// It says nothing about clicks, but has this name, by which its program may know it.
    Named(String),
}
/// What a click on it does, if it says so.
pub fn click(xml: &str) -> Option<Click> {
    activation(head(xml)?)
}
fn activation(tag: &str) -> Option<Click> {
    let words = attr(tag, "launch").filter(|w| !w.is_empty())?;
    match attr(tag, "activationType").unwrap_or_default().to_ascii_lowercase().as_str() {
        "protocol" => is_link(&words).then_some(Click::Open(words)),
        "" | "foreground" | "background" => Some(Click::Tell(words)),
        _ => None,
    }
}
/// What a click on one with this name does. Programs made with Electron rarely write anything about clicks into a
/// notification: they remember which one leads where.
pub fn click_named(xml: &str, tag: &str) -> Option<Click> {
    // Mostly the first tag says nothing at all.
    let toast = head(xml)?;
    activation(toast).or_else(|| (attr(toast, "activationType").is_none() && tag_words(tag).is_some()).then(|| Click::Named(tag.into())))
}
/// How a program made with Electron is told that the notification of this name was clicked. It takes the words apart at
/// these signs, so a name with one of them would not arrive whole.
pub fn tag_words(tag: &str) -> Option<String> {
    (!tag.is_empty() && !tag.contains(['&', '='])).then(|| format!("type=click&tag={tag}"))
}
/// The class that an app of a package names for such words, in the manifest of the package.
pub fn listener(manifest: &str, app: &str) -> Option<String> {
    let of = |s: &str, name| attr(&s[..end_of_tag(s)?], name);
    let own = manifest.split("<Application").skip(1).find(|a| of(a, "Id").is_some_and(|id| id == app))?;
    of(&own[own.find("ToastNotificationActivation")?..], "ToastActivatorCLSID")
}
/// An address for a sender that says it only in the group of its notifications: the desktop app of Claude keeps
/// those of one session together, and has an address for every session.
pub fn session(aumid: &str, group: &str) -> Option<String> {
    let id = group.strip_prefix("session-").filter(|_| aumid.starts_with("Claude_"))?;
    let rest = id.strip_prefix("local_")?;
    let fine = (1..=64).contains(&rest.len()) && rest.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-');
    fine.then(|| format!("claude://code/continue?session={id}"))
}
/// `ms-settings:…` or `https://…`, but no file and nothing that starts a program by its path. A notification has no reason
/// either to look through folders of another computer, or to start a troubleshooter that runs what it is told.
fn is_link(s: &str) -> bool {
    let Some((scheme, _)) = s.split_once(':') else { return false };
    // One letter is a drive.
    let named = scheme.len() > 1 && scheme.starts_with(|c: char| c.is_ascii_alphabetic()) && scheme.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '+' | '-' | '.'));
    named && !["file", "shell", "search", "search-ms", "ms-msdt"].iter().any(|n| scheme.eq_ignore_ascii_case(n))
}

/// The app id behind a notification, matching exact id, dotted child id, or display name regardless of letter case.
pub fn sender<'a>(id: &'a str, name: &str, apps: &[(&'a str, &'a str)]) -> &'a str {
    let under = |a: &str| id.strip_prefix(a).is_some_and(|r| r.starts_with('.'));
    let app = apps.iter().find(|(a, _)| *a == id).or_else(|| apps.iter().filter(|(a, _)| under(a)).max_by_key(|(a, _)| a.len()));
    let name = (!name.is_empty()).then(|| name.to_lowercase());
    app.or_else(|| name.as_deref().and_then(|want| apps.iter().find(|(_, n)| n.to_lowercase() == want))).map_or(id, |(a, _)| *a)
}

/// Those of one sender together, as places in the list, which has the newest first. Whoever sent something last comes first.
pub fn groups<K: PartialEq>(from: &[K]) -> Vec<Vec<usize>> {
    let mut out: Vec<Vec<usize>> = vec![];
    for (i, k) in from.iter().enumerate() {
        match out.iter_mut().find(|g| from[g[0]] == *k) {
            Some(g) => g.push(i),
            None => out.push(vec![i]),
        }
    }
    out
}

/// Who sent all these: the one with the most first, and three at the most.
pub fn callers(from: &[&str]) -> String {
    let mut all = groups(from);
    all.sort_by_key(|g| std::cmp::Reverse(g.len()));
    let name = |g: &Vec<usize>| if g.len() > 1 { format!("{} {}", from[g[0]], g.len()) } else { from[g[0]].to_string() };
    all.iter().take(3).map(name).collect::<Vec<_>>().join(" · ")
}

/// What to write on the badge of an app: its number, or nothing for a sign that only wants to be noticed. `None`: no badge.
pub fn badge(xml: &str) -> Option<String> {
    let (name, tag, _) = tags(xml).next()?;
    if name != "badge" {
        return None;
    }
    let v = attr(tag, "value")?;
    match v.trim().parse::<u32>() {
        Ok(0) => None,
        Ok(n) if n > 99 => Some("99+".into()),
        Ok(n) => Some(n.to_string()),
        // The others tell how the app is doing, such as `available` or `playing`.
        Err(_) => ["activity", "alarm", "alert", "attention", "error", "newMessage"].contains(&v.trim()).then(String::new),
    }
}

fn attr(tag: &str, name: &str) -> Option<String> {
    // Most callers give only the portion after the element's name; the manifest
    // lookup also includes that name. Read complete quoted values before looking
    // at the next attribute, so text inside them never becomes another attribute.
    let mut rest = if tag.starts_with(char::is_whitespace) { tag } else { &tag[tag.find(char::is_whitespace)?..] };
    loop {
        rest = rest.trim_start();
        let end = rest.find(|c: char| c.is_whitespace() || c == '=')?;
        let key = &rest[..end];
        if key.is_empty() {
            return None;
        }
        let value = rest[end..].trim_start().strip_prefix('=')?.trim_start();
        let quote = value.chars().next().filter(|c| matches!(c, '"' | '\''))?;
        let value = &value[1..];
        let i = value.find(quote)?;
        if key == name {
            return Some(plain(&value[..i]));
        }
        rest = &value[i + 1..];
        // A following attribute must be separated by whitespace.
        if !rest.starts_with(char::is_whitespace) {
            return None;
        }
    }
}
fn plain(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut rest = s;
    while let Some(i) = rest.find('&') {
        out.push_str(&rest[..i]);
        rest = &rest[i..];
        let end = rest.find(';').unwrap_or(0);
        let c = match rest.get(1..end).unwrap_or("") {
            "quot" => Some('"'),
            "apos" => Some('\''),
            "lt" => Some('<'),
            "gt" => Some('>'),
            "amp" => Some('&'),
            n => n.strip_prefix('#').and_then(|n| n.strip_prefix(['x', 'X']).map_or_else(|| n.parse().ok(), |h| u32::from_str_radix(h, 16).ok())).and_then(char::from_u32),
        };
        // Whatever it is instead stays as it is.
        out.push(c.unwrap_or('&'));
        rest = &rest[if c.is_some() { end + 1 } else { 1 }..];
    }
    out + rest
}
/// `C:\…` or `file:///C:/…`. Whatever would have to be fetched is left alone.
fn file(src: &str) -> Option<String> {
    let p = match src.get(..5) {
        Some(f) if f.eq_ignore_ascii_case("file:") => decode(src[5..].trim_start_matches('/')),
        _ => src.to_string(),
    };
    let p = p.replace('/', "\\");
    let b = p.as_bytes();
    (b.len() > 3 && b[0].is_ascii_alphabetic() && b[1] == b':' && b[2] == b'\\').then_some(p)
}
pub(crate) fn decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = vec![];
    let mut i = 0;
    while i < b.len() {
        match (b[i], s.get(i + 1..i + 3).and_then(|h| u8::from_str_radix(h, 16).ok())) {
            (b'%', Some(c)) => {
                out.push(c);
                i += 3;
            }
            (c, _) => {
                out.push(c);
                i += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn comments_are_not_visible_notification_text() {
        let xml = "<toast><visual><binding template=\"ToastGeneric\"><!-- <text>not visible</text> --><text>Real message</text><!-- </visual> --><text>Second line</text></binding></visual></toast>";
        assert_eq!(lines(xml, &[]), ["Real message", "Second line"]);
        let xml = "<toast><visual><binding><?data <text>not visible</text>?><!-- <text placement='attribution'>false source</text> --><text><![CDATA[Real <text>]]></text><text placement='attribution'>actual source</text></binding></visual></toast>";
        assert_eq!(lines(xml, &[]), ["Real <text>"]);
        assert_eq!(source(xml, &[]).as_deref(), Some("actual source"));
    }
    #[test]
    fn attribute_words_inside_values_are_not_attributes() {
        let xml = r#"<toast><visual><binding><text lang="example placement='attribution'">Message</text><text placement="attribution">Origin</text></binding></visual></toast>"#;
        assert_eq!(lines(xml, &[]), ["Message"]);
        assert_eq!(source(xml, &[]).as_deref(), Some("Origin"));
        let xml = r#"<image alt="Pic placement='appLogoOverride'" placement="hero" src="C:/hero.png"/><image alt="A hint-crop='circle'" src="C:/profile.png" placement='appLogoOverride'/>"#;
        assert_eq!(face(xml), Some(Face { path: "C:\\profile.png".into(), round: false }));
        assert_eq!(attr(r#" other="x name='not it'" name = 'real &amp; value'"#, "name").as_deref(), Some("real & value"));
        assert_eq!(attr(r#" other='x name="not it"'"#, "name"), None);
    }
    #[test]
    fn names_those_who_wrote_the_most() {
        assert_eq!(callers(&["Chat", "Mail", "Mail", "Shop", "News", "Mail"]), "Mail 3 · Chat · Shop");
        assert_eq!(callers(&[]), "");
    }
    #[test]
    fn puts_those_of_one_sender_together() {
        assert_eq!(groups(&["mail", "build", "mail", "build", "build", "clock"]), [vec![0, 2], vec![1, 3, 4], vec![5]]);
        assert!(groups::<&str>(&[]).is_empty());
    }
    #[test]
    fn knows_what_waits_for_an_answer() {
        for x in ["<toast scenario='alarm'>", r#"<toast launch="a>b" scenario="incomingCall"><visual/></toast>"#, "<toast scenario = 'Reminder'/>"] {
            assert!(asks(x), "{x}");
        }
        for x in ["", "<toast", "<toast>", "<toast scenario='default'>", "<toast scenario='urgent'>", "<toasts scenario='alarm'>", "<toast><text scenario='alarm'/></toast>"] {
            assert!(!asks(x), "{x}");
        }
    }
    #[test]
    fn badges() {
        for (xml, text) in [(r#"<badge value="7"/>"#, "7"), (r#"<?xml version="1.0"?><badge version='1' value='250' />"#, "99+"), (r#"<badge value="newMessage"/>"#, "")] {
            assert_eq!(badge(xml).as_deref(), Some(text));
        }
        for none in [r#"<badge value="0"/>"#, r#"<badge value="none"/>"#, r#"<badge value="available"/>"#, "<badge/>", "<badge", "", r#"<toast value="3"/>"#] {
            assert_eq!(badge(none), None, "{none}");
        }
    }
    #[test]
    fn reads_the_words() {
        let xml = &r#"<toast launch="a>b"><visual><binding template="ToastGeneric"><text hint-maxLines="1"> Ola &amp; Jan </text><text/><text></text>
            <image src="x"/><group><subgroup><text id='2' lang="a>b">1 &lt; 2 &#380;&#x142;&nbsp;</text></subgroup></group><text><![CDATA[a & b]]></text><text>c{end}d</text></binding></visual>
            <actions><input id="r" type="text"/><action content="x"/><text>no</text></actions></toast>"#
            .replace("{end}", "\r\n");
        assert_eq!(lines(xml, &[]), ["Ola & Jan", "1 < 2 żł&nbsp;", "a & b", "c\nd"]);
        for x in ["", "<text", "<text>", "<text>ą", "<texts>a</texts>", "<text a=\"", "<toast><visual/></toast>", "&", "<text>&</text"] {
            assert!(lines(x, &[]).iter().all(|l| l == "&"), "{x}");
        }
    }
    /// As Chromium writes them.
    #[test]
    fn keeps_the_website_apart_from_the_message() {
        let of =
            |site: &str| format!(r#"<toast><visual><binding template="ToastGeneric"><text>Instagram</text><text>Yoo</text><text placement="Attribution">{site}</text></binding></visual></toast>"#);
        assert_eq!(lines(&of("www.instagram.com"), &[]), ["Instagram", "Yoo"]);
        assert_eq!(source(&of("www.instagram.com"), &[]).as_deref(), Some("instagram.com"));
        assert_eq!(source(&of("example.com:8080"), &[]).as_deref(), Some("example.com:8080"));
        assert_eq!(source(&of(""), &[]), None);
        // Other programs name a source this way too.
        let sms = "<text placement = 'Attribution'>Via SMS</text><text>a</text>";
        assert_eq!((lines(sms, &[]), source(sms, &[]).as_deref()), (vec!["a".to_string()], Some("Via SMS")));
        assert_eq!(lines(r#"<text hint-placement="attribution">a</text><text placement="">b</text>"#, &[]), ["a", "b"]);
        // What a website writes itself is no source.
        assert_eq!(source("<toast><visual><text>a</text><text>placement=\"attribution\"</text></visual></toast>", &[]), None);
    }
    #[test]
    fn literal_tags_do_not_end_a_notification() {
        let xml = "<visual><text>A &amp; <![CDATA[</text> &amp; </visual>]]> B</text><text>Next</text></visual><text>Action</text>";
        assert_eq!(lines(xml, &[]), ["A & </text> &amp; </visual> B", "Next"]);
        assert_eq!(lines("<text>One<!-- two --> three</text>", &[]), ["One three"]);
        assert_eq!(lines("<text>One<?info > </text> ?> three</text>", &[]), ["One three"]);
        assert_eq!(lines("<text>One <b>two</b></text><text>Next</text>", &[]), ["One two", "Next"]);
        assert!(lines("<text><![CDATA[unfinished</text>", &[]).is_empty());
    }
    #[test]
    fn puts_the_values_in() {
        let of = |words: &[&str]| words.iter().map(|w| format!("<text>{w}</text>")).collect::<String>();
        let values = [("title", "Ola & {body}"), ("body", " 1 &lt; 2\r\n3 "), ("none", "")].map(|(k, v)| (k.to_string(), v.to_string()));
        // They are not XML, and nothing in them is a name again.
        assert_eq!(lines(&of(&["{title}", " {body} ", "{none}"]), &values), ["Ola & {body}", "1 &lt; 2\n3"]);
        // Braces that somebody wrote stay.
        let own = ["{other}", "{Title}", "a {title}", "{}", "{", "}"];
        assert_eq!(lines(&of(&own), &values), own);
        assert_eq!(lines(&of(&["{title}"]), &[]), ["{title}"]);
        assert_eq!(source(r#"<text placement="attribution">{title}</text>"#, &values).as_deref(), Some("Ola & {body}"));
    }
    #[test]
    fn only_the_real_toast_sets_the_click_and_scenario() {
        let xml = "<?xml version='1.0'?><!-- <toast launch='old'/> --><toast launch='new' scenario='alarm'/>";
        assert_eq!(click(xml), Some(Click::Tell("new".into())));
        assert!(asks(xml));
        assert_eq!(click_named("<!--<toast/>-->", "abc"), None);
        assert_eq!(click_named("<toasts/>", "abc"), None);
        assert_eq!(click_named("<toast/>", "abc"), Some(Click::Named("abc".into())));
    }
    #[test]
    fn literal_images_are_ignored() {
        let picture = r"<image placement='appLogoOverride' src='C:\real.png'/>";
        let xml = format!(r"<visual><text><![CDATA[<image placement='appLogoOverride' src='C:\sample.png'/>]]></text>{picture}</visual>");
        assert_eq!(face(&xml).unwrap().path, r"C:\real.png");
        assert_eq!(face(&format!("<!--{picture}-->")), None);
        assert_eq!(face(&picture.replace("<image ", "<images ")), None);
        assert_eq!(face(&format!("<toast><visual/><actions>{picture}</actions></toast>")), None);
    }
    #[test]
    fn the_value_comes_from_the_real_badge() {
        assert_eq!(badge("<!--<badge value='9'/>--><badge value='3'/>").as_deref(), Some("3"));
        assert_eq!(badge("<badges value='4'/>"), None);
    }
    #[test]
    fn reads_a_notification_with_its_sender_and_first_source() {
        let xml = r"<toast><visual><binding>
            <text>{title}</text><text>One &amp; two</text>
            <text placement='attribution'>www.example.com</text><text placement='attribution'>Second</text>
            <image placement='appLogoOverride' src='C:\real.png' hint-crop='circle'/>
            </binding></visual><actions><text>Reply</text></actions></toast>";
        let v = visual(xml, &[("title".into(), "New message".into())]);
        assert_eq!(v.lines, ["New message", "One & two"]);
        assert_eq!(v.source.as_deref(), Some("example.com"));
        assert_eq!(v.face, Some(Face { path: r"C:\real.png".into(), round: true }));
    }
    #[test]
    fn finds_who_wrote() {
        let f = |p: &str, round| Some(Face { path: p.into(), round });
        assert_eq!(face(r#"<toast><image placement="hero" src="C:\a.png"/><image placement="appLogoOverride" hint-crop="circle" src="C:\b &amp; c.png"/></toast>"#), f(r"C:\b & c.png", true));
        assert_eq!(face("<image src='file:///C%3A%5CTemp%5Cz%C4%85b.png' placement = 'appLogoOverride'/>"), f(r"C:\Temp\ząb.png", false));
        assert_eq!(face(r#"<image id="1" placement="appLogoOverride" src="C:\Temp/x"/>"#), f(r"C:\Temp\x", false));
        assert_eq!(face(r#"<image alt="Ola > Jan" placement="appLogoOverride" src="C:\x.png"/>"#), f(r"C:\x.png", false));
    }
    #[test]
    fn finds_where_a_click_leads() {
        let to = |l: &str| Some(Click::Open(l.to_string()));
        assert_eq!(click(r#"<toast activationType="protocol" launch="ms-settings:printers"><visual/></toast>"#), to("ms-settings:printers"));
        assert_eq!(click("<?xml version='1.0'?><toast launch='https://example.com/?a=1&amp;b=>' scenario='reminder' activationType = 'Protocol'/>"), to("https://example.com/?a=1&b=>"));
        for x in [
            "",
            "<toast",
            "<toast>",
            "<toasts activationType=\"protocol\" launch=\"a-b:c\"/>",
            r#"<toast activationType="protocol"/>"#,
            r#"<toast activationType="foreground" launch=""/>"#,
            r#"<toast activationType="system" launch="dismiss"/>"#,
            // A button leads somewhere else than the notification.
            r#"<toast><actions><action activationType="protocol" launch="ms-settings:printers"/></actions></toast>"#,
            // Nothing that would start a program or open a file.
            r#"<toast activationType="protocol" launch=""/>"#,
            r#"<toast activationType="protocol" launch="calc.exe"/>"#,
            r#"<toast activationType="protocol" launch="C:\Windows\notepad.exe"/>"#,
            r#"<toast activationType="protocol" launch="\\server\a.exe"/>"#,
            r#"<toast activationType="protocol" launch="File:///C:/Windows/notepad.exe"/>"#,
            r#"<toast activationType="protocol" launch="shell:AppsFolder\x"/>"#,
            r#"<toast activationType="protocol" launch="search-ms:query=a&amp;crumb=location:\\server\b"/>"#,
            r#"<toast activationType="protocol" launch="Search:query=a"/>"#,
            r#"<toast activationType="protocol" launch="ms-msdt:/id PCWDiagnostic"/>"#,
            r#"<toast activationType="protocol" launch=" ms-settings:printers"/>"#,
            r#"<toast activationType="protocol" launch="1a:b"/>"#,
        ] {
            assert_eq!(click(x), None, "{x}");
        }
        // Only the program itself knows what this means.
        let tell = |l: &str| Some(Click::Tell(l.to_string()));
        assert_eq!(click(r#"<toast launch="ms-settings:printers"/>"#), tell("ms-settings:printers"));
        assert_eq!(click(r#"<toast activationType="Foreground" launch="action=open&amp;chat=7"/>"#), tell("action=open&chat=7"));
    }
    #[test]
    fn a_name_will_do_when_nothing_is_said_about_clicks() {
        let named = |xml, tag| click_named(xml, tag);
        assert_eq!(named("<toast><visual/></toast>", "7c1e-4b"), Some(Click::Named("7c1e-4b".into())));
        assert_eq!(named(r#"<toast launch=""/>"#, "a"), Some(Click::Named("a".into())));
        assert_eq!(named(r#"<toast launch="chat=7"/>"#, "a"), Some(Click::Tell("chat=7".into())));
        for (xml, tag) in [("<toast/>", ""), ("<toast/>", "a&type=reply"), ("<toast/>", "a=b"), ("", "a"), (r#"<toast activationType="protocol" launch="calc.exe"/>"#, "a")] {
            assert_eq!(named(xml, tag), None, "{xml} {tag}");
        }
        assert_eq!(tag_words("n#https://a.b#07").as_deref(), Some("type=click&tag=n#https://a.b#07"));
    }
    #[test]
    fn finds_who_hears_a_click() {
        let m = r#"<Package><Applications><Application Id="Other" Executable="o.exe"><uap:VisualElements/></Application>
            <Application Id="App" Executable="a.exe"><Extensions><desktop:Extension Category="windows.toastNotificationActivation">
            <desktop:ToastNotificationActivation ToastActivatorCLSID="849d5497-0c74-4be8-a4e0-6f1b2a4f2c11"/></desktop:Extension></Extensions></Application></Applications></Package>"#;
        assert_eq!(listener(m, "App").as_deref(), Some("849d5497-0c74-4be8-a4e0-6f1b2a4f2c11"));
        assert_eq!(listener(m, "Third"), None);
        assert_eq!(listener("<Application Id=\"App\"/>", "App"), None);
        assert_eq!(listener("<Application Id=", "App"), None);
    }
    #[test]
    fn leads_to_the_session() {
        let app = "Claude_pzs8sxrjxfjjc!Claude";
        assert_eq!(session(app, "session-local_f2b0-1a").as_deref(), Some("claude://code/continue?session=local_f2b0-1a"));
        for g in ["", "session-", "session-local_", "session-other", "local_f2b0", "session-local_a&b=c", "session-local_a b", "session-local_ą"] {
            assert_eq!(session(app, g), None, "{g}");
        }
        assert_eq!(session(app, &format!("session-local_{}", "a".repeat(65))), None);
        assert_eq!(session("Other_app!App", "session-local_f2b0"), None);
    }
    #[test]
    fn finds_the_sender_regardless_of_case() {
        let apps = [(r"C:\Apps\limusic.exe", "limusic"), ("Example.App", "Example"), ("Example.App.Child", "Example Child")];
        assert_eq!(sender("Example.App", "Other", &apps), "Example.App");
        assert_eq!(sender("Example.App.Sub", "Other", &apps), "Example.App");
        assert_eq!(sender("Example.App.Child.Sub", "Other", &apps), "Example.App.Child");
        assert_eq!(sender("com.limusic.native", "Limusic", &apps), r"C:\Apps\limusic.exe");
        assert_eq!(sender("com.limusic.native", "", &apps), "com.limusic.native");
        assert_eq!(sender("com.unknown.app", "Unknown", &apps), "com.unknown.app");
    }
    #[test]
    fn leaves_the_rest_alone() {
        for x in [
            "",
            "<image",
            "<image >",
            r#"<image src="C:\a.png"/>"#,
            r#"<image placement="appLogoOverride" src="https://example.com/a.png"/>"#,
            r#"<image placement="appLogoOverride" src="ms-appx:///a.png"/>"#,
            r#"<image placement="appLogoOverride" src="\\server\a.png"/>"#,
            r#"<image placement="appLogoOverride" xsrc="C:\a.png"/>"#,
            "<image placement=\"appLogoOverride\" src=\"ą",
        ] {
            assert_eq!(face(x), None, "{x}");
        }
    }
}
