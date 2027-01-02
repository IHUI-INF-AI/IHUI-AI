//! What a session of GitHub Copilot is doing, worked out from the list of events it writes down.
use crate::agents::Phase;
use serde::de::IgnoredAny;
use serde::Deserialize;

/// Of an event only what tells how things stand. The words of a conversation are skipped, not kept.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Event {
    #[serde(rename = "type")]
    kind: String,
    #[serde(default)]
    id: String,
    /// There when a helper did it and not the session itself.
    agent_id: Option<IgnoredAny>,
    data: Option<Data>,
}
#[derive(Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Data {
    request_id: Option<String>,
    tool_call_id: Option<String>,
    tool_name: Option<String>,
    tool_requests: Option<Vec<IgnoredAny>>,
    already_in_use: Option<bool>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Session {
    phase: Phase,
    /// The event that ended the last run.
    run: String,
    /// The answer that is being given wants to use a tool, so another one follows.
    tools: bool,
    /// What it waits for, by the id of the request.
    asks: Vec<(String, Phase)>,
    sure: bool,
}
impl Session {
    /// `middle`: the events before the first one that will be read are not known.
    pub fn new(middle: bool) -> Self {
        Self { phase: if middle { Phase::Working } else { Phase::Idle }, run: String::new(), tools: false, asks: vec![], sure: !middle }
    }
    /// Enough was read to know how things stand.
    pub fn sure(&self) -> bool {
        self.sure
    }
    pub fn run(&self) -> &str {
        &self.run
    }
    /// `alive`: the program that runs the session is still there. Without it nothing goes on.
    pub fn phase(&self, alive: bool) -> Phase {
        match (self.asks.last(), self.phase) {
            (_, Phase::Done | Phase::Failed) if !alive => self.phase,
            _ if !alive => Phase::Idle,
            (Some(a), _) => a.1,
            (None, p) => p,
        }
    }
    fn stop(&mut self, p: Phase) {
        self.phase = p;
        self.sure = true;
    }
    /// The next line of the list.
    pub fn read(&mut self, line: &str) {
        let Ok(e) = serde_json::from_str::<Event>(line) else { return };
        let d = e.data.unwrap_or_default();
        let answered = |asks: &mut Vec<(String, Phase)>, id: Option<String>| asks.retain(|a| Some(&a.0) != id.as_ref());
        match e.kind.as_str() {
            "permission.requested" => self.asks.extend(d.request_id.map(|id| (id, Phase::Approval))),
            "permission.completed" => answered(&mut self.asks, d.request_id),
            // The rest matters only when the session itself does it.
            _ if e.agent_id.is_some() => {}
            "user.message" | "assistant.turn_start" => {
                self.tools = false;
                self.stop(Phase::Working);
            }
            // One answer can come in several pieces.
            "assistant.message" => self.tools |= d.tool_requests.is_some_and(|t| !t.is_empty()),
            "tool.execution_start" if matches!(d.tool_name.as_deref(), Some("ask_user" | "exit_plan_mode")) => self.asks.extend(d.tool_call_id.map(|id| (id, Phase::Question))),
            "tool.execution_complete" => answered(&mut self.asks, d.tool_call_id),
            // After an interruption a turn ends too.
            "assistant.turn_end" if self.phase == Phase::Working && !self.tools => (self.phase, self.run) = (Phase::Done, e.id),
            "session.task_complete" => {
                self.run = e.id;
                self.stop(Phase::Done);
            }
            "session.error" => {
                self.run = e.id;
                self.stop(Phase::Failed);
            }
            "abort" => {
                self.asks.clear();
                self.stop(Phase::Idle);
            }
            // Whatever went on when it was closed, or when it crashed, does not any more.
            "session.shutdown" | "session.resume" if d.already_in_use != Some(true) => {
                self.asks.clear();
                if self.phase == Phase::Working {
                    self.stop(Phase::Idle);
                }
            }
            _ => {}
        }
    }
}

/// The title of a session and where it works, from its `workspace.yaml`.
pub fn about(yaml: &str) -> (String, String) {
    let get = |key: &str| {
        let mut lines = yaml.lines();
        let v = lines.find_map(|l| l.strip_prefix(key)?.strip_prefix(':'))?.trim();
        let v = match v.chars().next()? {
            '|' | '>' => lines.next().filter(|l| l.starts_with(' '))?.trim().to_string(),
            '"' => serde_json::from_str(v).ok()?,
            '\'' => v.strip_prefix('\'')?.strip_suffix('\'')?.replace("''", "'"),
            _ => v.to_string(),
        };
        Some(v).filter(|v| !v.is_empty())
    };
    let place = get("repository").or_else(|| get("cwd")).unwrap_or_default();
    let place = place.trim_end_matches(['/', '\\']).rsplit(['/', '\\']).next().unwrap_or_default().to_string();
    match get("name") {
        Some(name) => (name, place),
        None if place.is_empty() => ("GitHub Copilot".into(), place),
        None => (place, String::new()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const START: &str = r#"{"type":"assistant.turn_start","data":{"turnId":"0"},"id":"s"}"#;
    const TOOL: &str = r#"{"type":"assistant.message","data":{"content":"x","toolRequests":[{"name":"view"}]},"id":"m"}"#;
    const TEXT: &str = r#"{"type":"assistant.message","data":{"content":"x","toolRequests":[]},"id":"n"}"#;
    const END: &str = r#"{"type":"assistant.turn_end","data":{"turnId":"0"},"id":"e"}"#;
    const ASK: &str = r#"{"type":"tool.execution_start","data":{"toolCallId":"q","toolName":"ask_user","arguments":{}},"id":"a"}"#;
    const ANSWER: &str = r#"{"type":"tool.execution_complete","data":{"toolCallId":"q","success":true},"id":"b"}"#;
    const MAY_I: &str = r#"{"type":"permission.requested","data":{"requestId":"p"},"id":"c"}"#;
    const YOU_MAY: &str = r#"{"type":"permission.completed","data":{"requestId":"p","result":{"kind":"approved"}},"id":"d"}"#;
    const ABORT: &str = r#"{"type":"abort","data":{"reason":"user_initiated"},"id":"f"}"#;
    const CLOSED: &str = r#"{"type":"session.shutdown","data":{},"id":"g"}"#;

    fn after(lines: &[&str]) -> Session {
        let mut s = Session::new(false);
        lines.iter().for_each(|l| s.read(l));
        s
    }
    fn phase(lines: &[&str]) -> Phase {
        after(lines).phase(true)
    }
    #[test]
    fn it_is_done_when_no_tool_is_wanted() {
        assert_eq!(phase(&[]), Phase::Idle);
        assert_eq!(phase(&[START, TOOL]), Phase::Working);
        assert_eq!(phase(&[START, TOOL, END]), Phase::Working);
        assert_eq!(phase(&[START, TOOL, TEXT, END]), Phase::Working, "an answer in two pieces");
        let s = after(&[START, TOOL, END, START, TEXT, END]);
        assert_eq!((s.phase(true), s.run()), (Phase::Done, "e"));
        assert_eq!(phase(&[START, TEXT, END, START]), Phase::Working);
        assert_eq!(phase(&[START, TOOL, r#"{"type":"session.task_complete","data":{},"id":"t"}"#, END]), Phase::Done);
        assert_eq!(phase(&[START, TEXT, END, r#"{"type":"session.error","data":{},"id":"x"}"#]), Phase::Failed);
    }
    #[test]
    fn it_waits_until_it_is_answered() {
        assert_eq!(phase(&[START, TOOL, ASK]), Phase::Question);
        assert_eq!(phase(&[START, TOOL, ASK, ANSWER]), Phase::Working);
        assert_eq!(phase(&[START, TOOL, MAY_I]), Phase::Approval);
        assert_eq!(phase(&[START, TOOL, MAY_I, YOU_MAY]), Phase::Working);
        assert_eq!(phase(&[START, TOOL, MAY_I, ABORT, END]), Phase::Idle, "a turn ends after an interruption as well");
    }
    #[test]
    fn helpers_do_not_end_it() {
        let helper = |l: &str| l.replacen('{', r#"{"agentId":"h","#, 1);
        assert_eq!(phase(&[START, TOOL, &helper(START), &helper(TEXT), &helper(END)]), Phase::Working);
        assert_eq!(phase(&[START, TOOL, &helper(MAY_I)]), Phase::Approval);
    }
    #[test]
    fn nothing_goes_on_without_the_program() {
        for l in [&[START, TOOL][..], &[START, TOOL, ASK]] {
            assert_eq!(after(l).phase(false), Phase::Idle);
        }
        assert_eq!(after(&[START, TEXT, END]).phase(false), Phase::Done);
        assert_eq!(phase(&[START, TEXT, END, CLOSED]), Phase::Done, "a short one is over before it is seen");
        assert_eq!(phase(&[START, TOOL, ASK, CLOSED]), Phase::Idle);
        let resumed = |used: bool| format!(r#"{{"type":"session.resume","data":{{"alreadyInUse":{used}}},"id":"r"}}"#);
        assert_eq!(phase(&[START, TOOL, &resumed(false)]), Phase::Idle);
        assert_eq!(phase(&[START, TOOL, &resumed(true)]), Phase::Working, "somebody else only looks at it");
    }
    #[test]
    fn it_knows_when_it_cannot_know() {
        let mut s = Session::new(true);
        for l in [r#"ent":"half a line"}"#, TEXT, END] {
            s.read(l);
        }
        assert!(!s.sure());
        s.read(START);
        assert!(s.sure() && after(&[]).sure());
    }
    #[test]
    fn reads_titles() {
        let two = |a: &str, b: &str| (a.to_string(), b.to_string());
        assert_eq!(about("id: 1\ncwd: C:\\work\\notes\nname: Dark theme\nrepository: me/smooth\n"), two("Dark theme", "smooth"));
        assert_eq!(about("cwd: C:\\work\\notes\\\nuser_named: false\n"), two("notes", ""));
        assert_eq!(about("name: |-\n  Fix the bar\n  and more\ncwd: /a/b"), two("Fix the bar", "b"));
        assert_eq!(about("name: \"a: \\\"b\\\"\""), two("a: \"b\"", ""));
        assert_eq!(about("name: 'it''s'"), two("it's", ""));
        assert_eq!(about(""), two("GitHub Copilot", ""));
    }
}
