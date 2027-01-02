//! When a download is complete. Browsers write to a file with an ending of their own and give it its name at the end.

const UNFINISHED: [&str; 7] = [".crdownload", ".part", ".partial", ".opdownload", ".download", ".!ut", ".!qb"];

fn unfinished(name: &str) -> bool {
    let name = name.to_lowercase();
    // Word saves into `~WRD0001.tmp` and then gives it the name of the document. That is no download.
    UNFINISHED.iter().any(|e| name.ends_with(e)) || name.ends_with(".tmp") && !name.starts_with('~')
}
/// Whether opening the file starts something, which nobody should do by a click on what has just come up in the pill.
pub fn starts_something(name: &str) -> bool {
    // Also what is carried out by another program, and disks, which show up as a drive.
    const PROGRAMS: &str = "exe com scr pif cpl msc msi msp msix msixbundle appx appxbundle appinstaller application appref-ms \
        bat cmd ps1 psm1 vbs vbe js jse wsf wsh ws wsc sct hta chm jar jnlp py pyw ahk xll reg inf diagcab \
        lnk url rdp website library-ms search-ms settingcontent-ms iso img vhd vhdx";
    name.rsplit_once('.').is_some_and(|(_, end)| PROGRAMS.split_whitespace().any(|p| p == end.trim_end().to_lowercase()))
}
/// Whether a file that was called `from` and is now called `to` has just been downloaded.
pub fn complete(from: &str, to: &str) -> bool {
    unfinished(from) && !unfinished(to)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn programs_are_not_opened_by_a_click() {
        assert!(["setup.exe", "photo.jpg.SCR", "tool.PS1", "game.url", "disk.iso"].iter().all(|n| starts_something(n)));
        assert!(["report.pdf", "exe", "notes.exe.txt", "archive.zip"].iter().all(|n| !starts_something(n)));
    }
    #[test]
    fn complete_when_it_gets_its_name() {
        assert!(complete("Unconfirmed 482913.crdownload", "report.pdf"));
        assert!(complete("setup.x7Kd.exe.part", "setup.exe"));
        assert!(!complete("Unconfirmed 482913.crdownload", "report.pdf.crdownload"), "still on its way");
        assert!(!complete("report.pdf", "report (old).pdf"), "somebody tidies up");
        assert!(!complete("~WRL0001.tmp", "~WRL0002.tmp"));
        assert!(!complete("~WRD0001.tmp", "letter.docx"), "Word saves a document like this");
        assert!(complete("3f2a9c1e-7b40.tmp", "report.pdf"));
    }
}
