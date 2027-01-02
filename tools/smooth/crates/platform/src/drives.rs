//! Sticks, cards and disks that can be pulled out, and how to let go of them before that.
use crate::stats::{ask, ask_with, disk, drive, letters, Disk, FIXED};
use crate::util::utf16;
use windows::core::*;
use windows::Win32::Devices::DeviceAndDriverInstallation::*;
use windows::Win32::Devices::Properties::*;
use windows::Win32::Foundation::*;
use windows::Win32::Storage::FileSystem::*;
use windows::Win32::System::Ioctl::*;
use windows::Win32::System::IO::DeviceIoControl;

const REMOVABLE: u32 = 2;

/// One device, with all the letters it has.
#[derive(Clone, Debug, PartialEq, Default)]
pub struct Drive {
    pub number: u32,
    pub disks: Vec<Disk>,
}
impl Drive {
    pub fn name(&self) -> String {
        self.disks.iter().map(Disk::name).collect::<Vec<_>>().join(", ")
    }
    /// Not known while all of it is locked.
    pub fn free(&self) -> Option<u64> {
        self.disks.iter().any(|d| d.total > 0).then(|| self.disks.iter().map(|d| d.free).sum())
    }
    fn same(&self, other: &Drive) -> bool {
        self.number == other.number && self.disks.iter().map(|d| d.letter).eq(other.disks.iter().map(|d| d.letter))
    }
}

/// Those that are plugged in now. A slot without a card is none, and neither is the drive Windows runs from.
pub fn list() -> Vec<Drive> {
    let system = std::env::var("SystemDrive").ok().and_then(|d| drive(d.chars().next()?));
    let there = letters().into_iter().filter(|(l, kind)| outside(*l, *kind));
    // One that is locked says nothing of itself but can be pulled out, too.
    group(there.filter_map(|(letter, _)| Some((drive(letter)?, disk(letter).unwrap_or(Disk { letter, ..Default::default() })))), system)
}
fn group(all: impl Iterator<Item = (u32, Disk)>, system: Option<u32>) -> Vec<Drive> {
    let mut out: Vec<Drive> = vec![];
    for (number, disk) in all.filter(|(n, _)| Some(*n) != system) {
        match out.iter_mut().find(|d| d.number == number) {
            Some(d) => d.disks.push(disk),
            None => out.push(Drive { number, disks: vec![disk] }),
        }
    }
    out
}
/// Windows calls a large disk in a case of its own a fixed one, so the cable has to tell.
fn outside(letter: char, kind: u32) -> bool {
    let path = format!(r"\\.\{letter}:");
    match kind {
        REMOVABLE => ask::<u32>(&path, IOCTL_STORAGE_CHECK_VERIFY2).is_some(),
        FIXED => {
            let q = STORAGE_PROPERTY_QUERY { PropertyId: StorageDeviceProperty, QueryType: PropertyStandardQuery, ..Default::default() };
            ask_with::<_, STORAGE_DEVICE_DESCRIPTOR>(&path, IOCTL_STORAGE_QUERY_PROPERTY, Some(&q)).is_some_and(|d| [BusTypeUsb, BusType1394].contains(&d.BusType))
        }
        _ => false,
    }
}

/// Let go of it, after everything has been written. `false` if somebody still uses it. Blocks, at times for many seconds.
pub fn eject(d: &Drive) -> bool {
    // The number may belong to another one by now. It only counts as pulled out if none of its letters is left.
    if !list().iter().any(|now| now.same(d)) {
        return !d.disks.iter().any(|d| drive(d.letter).is_some());
    }
    match device(d.number) {
        // Given a place for the answer, Windows shows no message of its own.
        Some(node) => unsafe {
            let (mut why, mut who) = (PNP_VETO_TYPE::default(), [0u16; 260]);
            CM_Request_Device_EjectW(node, Some(&mut why), Some(&mut who), 0) == CR_SUCCESS
        },
        None => d.disks.iter().all(|d| take_out(d.letter)),
    }
}
/// The part that is pulled out: what the disk hangs on. None for a reader that is built in or has several slots, which
/// would be gone with all its cards.
fn device(number: u32) -> Option<u32> {
    let (mut node, mut parent, mut child, mut next) = (0, 0, 0, 0);
    unsafe {
        let id = property(|kind, b, n| CM_Get_Device_Interface_PropertyW(&HSTRING::from(interface(number)?), &DEVPKEY_Device_InstanceId, kind, b, n, 0).into())?;
        (CM_Locate_DevNodeW(&mut node, &HSTRING::from(utf16(&id)), CM_LOCATE_DEVNODE_NORMAL) == CR_SUCCESS).then_some(())?;
        (CM_Get_Parent(&mut parent, node, 0) == CR_SUCCESS).then_some(())?;
        let can = property(|kind, b, n| CM_Get_DevNode_PropertyW(parent, &DEVPKEY_Device_Capabilities, kind, b, n, 0).into())?;
        let alone = CM_Get_Child(&mut child, parent, 0) == CR_SUCCESS && CM_Get_Sibling(&mut next, child, 0) != CR_SUCCESS;
        (alone && u32::from_le_bytes(can.try_into().ok()?) & CM_DEVCAP_REMOVABLE.0 != 0).then_some(parent)
    }
}
fn property(get: impl Fn(&mut DEVPROPTYPE, Option<*mut u8>, &mut u32) -> Option<CONFIGRET>) -> Option<Vec<u8>> {
    let (mut kind, mut n, mut b) = (DEVPROPTYPE::default(), 1024, vec![0u8; 1024]);
    (get(&mut kind, Some(b.as_mut_ptr()), &mut n)? == CR_SUCCESS).then(|| {
        b.truncate(n as usize);
        b
    })
}
/// The path of the drive with that number.
fn interface(number: u32) -> Option<String> {
    let mut n = 0;
    let mut b = unsafe {
        (CM_Get_Device_Interface_List_SizeW(&mut n, &GUID_DEVINTERFACE_DISK, None, CM_GET_DEVICE_INTERFACE_LIST_PRESENT) == CR_SUCCESS).then_some(())?;
        let mut b = vec![0u16; n as usize];
        (CM_Get_Device_Interface_ListW(&GUID_DEVINTERFACE_DISK, None, &mut b, CM_GET_DEVICE_INTERFACE_LIST_PRESENT) == CR_SUCCESS).then_some(b)?
    };
    b.push(0);
    let all = b.split(|c| *c == 0).filter(|p| !p.is_empty()).map(String::from_utf16_lossy);
    all.into_iter().find(|p| ask::<STORAGE_DEVICE_NUMBER>(p, IOCTL_STORAGE_GET_DEVICE_NUMBER).is_some_and(|d| d.DeviceNumber == number))
}
/// What Explorer does with a card. Once it is locked and dismounted, all of it is written.
fn take_out(letter: char) -> bool {
    unsafe {
        let path = HSTRING::from(format!(r"\\.\{letter}:"));
        let Ok(h) = CreateFileW(&path, GENERIC_READ.0 | GENERIC_WRITE.0, FILE_SHARE_READ | FILE_SHARE_WRITE, None, OPEN_EXISTING, Default::default(), None) else { return false };
        let mut n = 0;
        let mut tell = |code| DeviceIoControl(h, code, None, 0, None, 0, Some(&mut n), None).is_ok();
        let done = tell(FSCTL_LOCK_VOLUME) && tell(FSCTL_DISMOUNT_VOLUME);
        if done {
            // Not every reader can do this, and the card is safe without it.
            tell(IOCTL_STORAGE_EJECT_MEDIA);
        }
        let _ = CloseHandle(h);
        done
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn letters_of_one_device_go_together_and_windows_stays() {
        let one = |n, letter, free| (n, Disk { letter, free, total: free, ..Default::default() });
        let all = group([one(0, 'C', 1), one(2, 'E', 2), one(3, 'F', 4), one(2, 'G', 8), one(0, 'H', 16)].into_iter(), Some(0));
        assert_eq!(all.iter().map(|d| (d.number, d.disks.iter().map(|d| d.letter).collect::<String>(), d.free())).collect::<Vec<_>>(), [(2, "EG".into(), Some(10)), (3, "F".into(), Some(4))]);
        assert_eq!(group([one(4, 'I', 0)].into_iter(), None)[0].free(), None, "locked");
        // Another stick under the same number is not the one that was meant.
        assert!(all[0].same(&all[0].clone()) && !all[0].same(&Drive { number: 2, disks: all[1].disks.clone() }));
    }
    #[test]
    fn the_drive_of_windows_is_never_offered() {
        let system = std::env::var("SystemDrive").unwrap().chars().next().unwrap();
        assert!(list().iter().flat_map(|d| &d.disks).all(|d| d.letter != system));
        // What is not in the list any more, but still there, is not safe to pull out.
        assert!(!eject(&Drive { number: u32::MAX, disks: vec![Disk { letter: system, ..Default::default() }] }));
    }
}
