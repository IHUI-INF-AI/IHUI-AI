//! The sessions of OpenCode, from the database it keeps on this computer. Nothing is written there.
use crate::sqlite::Db;
use smooth_core::agents::Row;
use std::ffi::CString;
use std::fs::File;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

/// Its database, if OpenCode has been used on this computer.
pub fn database() -> Option<PathBuf> {
    let dir = |k: &str| std::env::var_os(k).filter(|v| !v.is_empty()).map(PathBuf::from);
    let data = dir("XDG_DATA_HOME").or_else(|| Some(dir("USERPROFILE")?.join(r".local\share")))?;
    Some(data.join(r"opencode\opencode.db")).filter(|f| f.is_file())
}
/// Changes whenever something was written.
pub fn stamp(db: &Path) -> Option<(u64, SystemTime)> {
    // New entries go to a second file first. The time in the folder lags behind, only an open file tells the real one.
    let m = File::open(db.with_extension("db-wal")).or_else(|_| File::open(db)).ok()?.metadata().ok()?;
    Some((m.len(), m.modified().ok()?))
}

/// Since version 2 a session says itself how it goes. `?1` is now, in thousandths of a second. Whoever crashes says nothing any more, so
/// a run has to have been heard of within half a day. A question holds up its session, so only the last message can have an open one. The
/// others stay unread: what tools gave back can be many megabytes.
const SESSIONS: &str = "
s AS (SELECT *, COALESCE(time_busy > COALESCE(time_idle, 0), 0) AND time_updated > ?1 - 43200000 AS busy FROM session_v2
  WHERE time_updated > ?1 - 172800000 AND time_archived IS NULL)
SELECT id, title, directory, parent_id, time_busy,
  CASE WHEN busy THEN 'running' WHEN idle_outcome = 'succeeded' THEN 'completed' WHEN idle_outcome = 'failed' THEN 'failed' END,
  CASE WHEN busy AND EXISTS (SELECT 1 FROM session_part p WHERE p.type = 'tool'
    AND p.message_id = (SELECT m.id FROM session_message m WHERE m.session_id = s.id AND m.type = 'assistant' ORDER BY m.seq DESC LIMIT 1)
    AND json_extract(p.data, '$.name') = 'question' AND json_extract(p.data, '$.state.status') = 'running') THEN 'user_input' END
FROM s";
/// Before that only its last message tells. One that ends with the use of a tool is followed by another. After half an hour without a word
/// nothing goes on any more, but a question can wait for half a day.
const OLDER: &str = "
s AS (SELECT s.*, m.id AS last, m.data, json_extract(m.data, '$.error.name') AS error,
    COALESCE((SELECT MAX(p.time_updated) FROM part p WHERE p.message_id = m.id), m.time_created) AS heard
  FROM session s LEFT JOIN message m ON m.id = (SELECT n.id FROM message n WHERE n.session_id = s.id ORDER BY n.time_created DESC, n.id DESC LIMIT 1)
  WHERE s.time_updated > ?1 - 172800000 AND s.time_archived IS NULL)
SELECT id, title, directory, parent_id, last,
  CASE WHEN error = 'MessageAbortedError' THEN '' WHEN error IS NOT NULL THEN 'failed'
    WHEN json_extract(data, '$.time.completed') IS NOT NULL AND COALESCE(json_extract(data, '$.finish'), '') NOT IN ('tool-calls', 'unknown') THEN 'completed'
    WHEN heard > ?1 - 1800000 THEN 'running' END,
  CASE WHEN heard > ?1 - 43200000 AND EXISTS (SELECT 1 FROM part p WHERE p.message_id = last
    AND json_extract(p.data, '$.tool') = 'question' AND json_extract(p.data, '$.state.status') = 'running') THEN 'user_input' END
FROM s";

/// `None` when there is no such database, or one of a version this does not understand.
pub fn read(db: &Path) -> Option<Vec<Row>> {
    sessions(&Db::open(db)?, "", crate::util::now() * 1000)
}
/// `tables`: takes the place of those in the database.
fn sessions(db: &Db, tables: &str, now: i64) -> Option<Vec<Row>> {
    let ask = |what: &str| db.rows(&CString::new(format!("WITH {tables}{what}")).ok()?, now);
    // After an update both are there, but only one is still written to.
    let rows = ask(SESSIONS).filter(|r| !r.is_empty()).or_else(|| ask(OLDER))?;
    let row = |v: Vec<String>| {
        let [id, title, directory, parent, run, status, request] = <[String; 7]>::try_from(v).ok()?;
        let project = directory.trim_end_matches(['/', '\\']).rsplit(['/', '\\']).next().unwrap_or_default().to_string();
        let title = if title.trim().is_empty() { "OpenCode".into() } else { title };
        Some(Row { id, title, project, parent, run, status, request, ..Default::default() })
    };
    rows.into_iter().map(row).collect()
}

/// The address that shows a session in the app of OpenCode, or in OpenChamber.
pub fn link(app: &str, session: &str) -> String {
    let id = smooth_core::search::encode(session);
    if app.starts_with("OpenChamber") {
        format!("openchamber://session/{id}?host=local")
    } else {
        format!("opencode://session/{id}")
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use smooth_core::agents::{agents, Maker, Phase};
    const NOW: i64 = 1_800_000_000_000;
    const MINUTE: i64 = 60_000;

    fn phases(tables: &str) -> Vec<(String, String, Phase)> {
        let db = Db::open(Path::new(":memory:")).unwrap();
        let rows = sessions(&db, tables, NOW).unwrap();
        agents(&rows, Maker::OpenCode).into_iter().map(|a| (a.id, a.project, a.phase)).collect()
    }
    #[test]
    fn a_session_says_how_it_goes() {
        let s = |id: &str, parent: &str, busy: i64, idle: &str, outcome: &str, ago: i64| format!("('{id}', 'T', 'C:/work/{id}/', {parent}, {}, {idle}, '{outcome}', {}, NULL)", NOW - busy, NOW - ago);
        let sessions = [
            s("done", "NULL", 9, &(NOW - 5).to_string(), "succeeded", 5),
            s("works", "NULL", 5, &(NOW - 9).to_string(), "succeeded", 5),
            s("asks", "NULL", 5, "NULL", "", 5),
            s("went on", "NULL", 5, "NULL", "", 5),
            s("crashed", "NULL", 5, "NULL", "", 800 * MINUTE),
            s("stopped", "NULL", 9, &(NOW - 5).to_string(), "interrupted", 5),
            s("helper", "'works'", 5, "NULL", "", 5),
            s("old", "NULL", 5, "NULL", "", 3000 * MINUTE),
        ];
        // The question of an earlier message is over, whatever it says.
        let messages = [("m1", "asks", "assistant", 1), ("m2", "works", "assistant", 1), ("m3", "went on", "assistant", 1), ("m4", "went on", "assistant", 2)];
        let messages = messages.map(|(id, of, kind, seq)| format!("('{id}', '{of}', '{kind}', {seq})"));
        let part = |of: &str, status: &str| format!("('{of}', 'tool', '{{\"name\":\"question\",\"state\":{{\"status\":\"{status}\"}}}}')");
        let tables = format!(
            "session_v2(id, title, directory, parent_id, time_busy, time_idle, idle_outcome, time_updated, time_archived) AS (VALUES {}),
             session_message(id, session_id, type, seq) AS (VALUES {}),
             session_part(message_id, type, data) AS (VALUES {}, {}, {}),",
            sessions.join(","),
            messages.join(","),
            part("m1", "running"),
            part("m2", "completed"),
            part("m3", "running")
        );
        let want = [("done", Phase::Done), ("works", Phase::Working), ("asks", Phase::Question), ("went on", Phase::Working), ("crashed", Phase::Idle), ("stopped", Phase::Idle)];
        assert_eq!(phases(&tables), want.map(|(id, p)| (id.to_string(), id.to_string(), p)));
    }
    #[test]
    fn older_ones_are_known_by_their_last_message() {
        // What the last message says, what its last part does, and how long ago that was.
        let of = |message: &str, part: &str, ago: i64| {
            let at = NOW - ago * MINUTE;
            let tables = format!(
                "session(id, title, directory, parent_id, time_updated, time_archived) AS (VALUES ('a', '', 'C:\\work', NULL, {at}, NULL)),
                 message(id, session_id, time_created, data) AS (VALUES ('m1', 'a', 1, '{{\"time\":{{\"completed\":1}}}}'), ('m2', 'a', 2, '{message}')),
                 part(message_id, time_updated, data) AS (VALUES ('m2', {at}, '{part}')),"
            );
            phases(&tables)[0].2
        };
        let question = r#"{"type":"tool","tool":"question","state":{"status":"running"}}"#;
        for (message, part, ago, phase) in [
            (r#"{"role":"user"}"#, "{}", 1, Phase::Working),
            (r#"{"role":"assistant","time":{}}"#, "{}", 1, Phase::Working),
            (r#"{"role":"assistant","time":{}}"#, "{}", 31, Phase::Idle),
            (r#"{"role":"assistant","time":{}}"#, question, 31, Phase::Question),
            (r#"{"role":"assistant","time":{}}"#, question, 800, Phase::Idle),
            (r#"{"role":"assistant","time":{"completed":5},"finish":"tool-calls"}"#, "{}", 1, Phase::Working),
            (r#"{"role":"assistant","time":{"completed":5},"finish":"stop"}"#, "{}", 31, Phase::Done),
            (r#"{"role":"assistant","time":{"completed":5},"error":{"name":"MessageAbortedError"}}"#, "{}", 1, Phase::Idle),
            (r#"{"role":"assistant","time":{"completed":5},"error":{"name":"APIError"}}"#, "{}", 1, Phase::Failed),
        ] {
            assert_eq!(of(message, part, ago), phase, "{message} {part} {ago}");
        }
    }
    #[test]
    fn a_database_of_another_kind_is_none() {
        let db = Db::open(Path::new(":memory:")).unwrap();
        assert!(sessions(&db, "", NOW).is_none());
        assert_eq!([link("OpenCode", "ses_a b"), link("OpenChamber", "ses_a")], ["opencode://session/ses_a%20b", "openchamber://session/ses_a?host=local"]);
    }
}
