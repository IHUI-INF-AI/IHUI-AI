//! The mobile hotspot of Windows, which shares the connection that is in use.
use windows::Networking::Connectivity::NetworkInformation;
use windows::Networking::NetworkOperators::{NetworkOperatorTetheringManager as Manager, TetheringOperationStatus, TetheringOperationalState as State};

pub const PAGE: &str = "ms-settings:network-mobilehotspot";

fn manager() -> Option<Manager> {
    Manager::CreateFromConnectionProfile(&NetworkInformation::GetInternetConnectionProfile().ok()?).ok()
}
/// `None` when it cannot be used here, for example without a connection to share.
pub fn get() -> Option<bool> {
    match manager()?.TetheringOperationalState().ok()? {
        State::Off => Some(false),
        // It is on its way there.
        State::On | State::InTransition => Some(true),
        _ => None,
    }
}
/// Whether that worked. It takes a few seconds.
pub fn switch(on: bool) -> bool {
    let done = || {
        let m = manager()?;
        let a = if on { m.StartTetheringAsync() } else { m.StopTetheringAsync() };
        a.ok()?.join().ok()?.Status().ok()
    };
    done() == Some(TetheringOperationStatus::Success)
}
