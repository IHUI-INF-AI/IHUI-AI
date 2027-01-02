//! Bluetooth devices: what each one is, and which of the batteries Windows knows belongs to it.

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum DeviceKind {
    #[default]
    Other,
    Headphones,
    Speaker,
    Keyboard,
    Mouse,
    Gamepad,
    Phone,
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Bluetooth {
    pub name: String,
    pub connected: bool,
    pub battery: Option<u8>,
    pub kind: DeviceKind,
    /// Its number in Windows; 0 if it has none.
    pub container: u128,
    /// Whether it can be asked to connect. Whatever makes no sound decides that for itself.
    pub audio: bool,
}

/// One way a device is paired. Many are there twice, once for each sort of Bluetooth.
#[derive(Clone, Debug, Default)]
pub struct Paired {
    pub name: String,
    pub connected: bool,
    pub low_energy: bool,
    /// The same number on everything that belongs to one device; 0 if Windows does not know.
    pub container: u128,
    pub kind: DeviceKind,
}
/// A battery, with the name and the number of what it was found on.
#[derive(Clone, Debug, Default)]
pub struct Level {
    pub name: String,
    pub container: u128,
    pub percent: u8,
}

/// The kind of a device from the numbers it introduces itself with: its class, or its appearance with low energy.
pub fn kind(class: Option<(u16, u16)>, appearance: Option<u16>) -> DeviceKind {
    match class {
        Some((2, _)) => return DeviceKind::Phone,
        Some((4, 5 | 7 | 8 | 10)) => return DeviceKind::Speaker,
        Some((4, _)) => return DeviceKind::Headphones,
        // The upper two bits say keyboard or mouse. One that is both counts as a keyboard.
        Some((5, m)) if m & 0x10 != 0 => return DeviceKind::Keyboard,
        Some((5, m)) if m & 0x20 != 0 => return DeviceKind::Mouse,
        Some((5, m)) if matches!(m & 0xF, 1 | 2) => return DeviceKind::Gamepad,
        _ => {}
    }
    match appearance.unwrap_or(0) {
        0x040..=0x07F => DeviceKind::Phone,
        0x3C1 => DeviceKind::Keyboard,
        0x3C2 => DeviceKind::Mouse,
        0x3C3 | 0x3C4 => DeviceKind::Gamepad,
        0x840..=0x87F => DeviceKind::Speaker,
        0x940..=0x97F => DeviceKind::Headphones,
        _ => DeviceKind::Other,
    }
}

/// Every device once, those that are connected first. `sound` are the outputs and microphones that belong to one of them, and
/// whether each is there right now.
pub fn devices(paired: Vec<Paired>, levels: &[Level], sound: &[(u128, bool)]) -> Vec<Bluetooth> {
    let mut all: Vec<(Bluetooth, Vec<Paired>)> = vec![];
    let join = |d: &mut Bluetooth, ways: &mut Vec<Paired>, p: Paired| {
        d.connected |= p.connected;
        if d.kind == DeviceKind::Other {
            d.kind = p.kind;
        }
        ways.push(p);
    };
    for p in paired.into_iter().filter(|p| !p.name.is_empty()) {
        // By their container id first: Windows gives every sub-device of one physical product (classic + both LE earbuds) the same number.
        let same = |o: &Paired| p.container != 0 && o.container == p.container;
        match all.iter_mut().find(|(_, ways)| ways.iter().any(same)) {
            Some((d, ways)) => join(d, ways, p),
            None => all.push((Bluetooth { name: p.name.clone(), connected: p.connected, kind: p.kind, ..Default::default() }, vec![p])),
        }
    }
    // Some have two numbers or none. Then two of the same name are one device if each is of the other sort and there is no
    // third. Otherwise somebody has two of a model.
    let mut i = 0;
    while i < all.len() {
        if all[i].1.len() == 1 {
            let p = &all[i].1[0];
            let mut same = all.iter().enumerate().filter(|(j, (_, ways))| *j != i && ways.len() == 1 && ways[0].name == p.name);
            if let Some((j, (_, ways))) = same.next() {
                if j > i && ways[0].low_energy != p.low_energy && same.next().is_none() {
                    let (_, mut ways) = all.remove(j);
                    let (d, own) = &mut all[i];
                    join(d, own, ways.pop().unwrap());
                }
            }
        }
        i += 1;
    }
    for (d, ways) in &mut all {
        let numbers = || ways.iter().map(|p| p.container).filter(|n| *n != 0);
        let ends: Vec<_> = sound.iter().filter(|e| numbers().any(|n| n == e.0)).collect();
        d.container = ends.first().map(|e| e.0).or(numbers().next()).unwrap_or(0);
        d.audio = !ends.is_empty();
        if d.audio {
            // Only the sound tells whether headphones are connected: the other half of them may stay with us without it.
            d.connected = ends.iter().any(|e| e.1);
        }
    }
    // Exact container matches first, aggregating the lower reading (e.g. dual earbuds) regardless of order.
    let mut exact = vec![false; all.len()];
    let mut rest = vec![];
    for l in levels.iter().filter(|l| l.percent <= 100) {
        let here = |(_, ways): &(Bluetooth, Vec<Paired>)| ways.iter().any(|p| l.container != 0 && p.container == l.container);
        if let Some(i) = all.iter().position(here) {
            if all[i].0.connected {
                all[i].0.battery = Some(all[i].0.battery.map_or(l.percent, |b| b.min(l.percent)));
                exact[i] = true;
            }
        } else {
            rest.push(l);
        }
    }
    // Some are only known by a name that begins like that of the device. Where it fits two as well, it is nobody's.
    // Never let a name-only reading override an exact container reading.
    for l in rest {
        let like = || all.iter().enumerate().filter(|(_, (d, _))| d.connected && l.name.starts_with(&d.name));
        let Some(longest) = like().map(|(_, (d, _))| d.name.len()).max() else { continue };
        let mut best = like().filter(|(_, (d, _))| d.name.len() == longest);
        if let Some((i, _)) = best.next().filter(|(i, _)| best.next().is_none() && !exact[*i]) {
            all[i].0.battery = Some(all[i].0.battery.map_or(l.percent, |b| b.min(l.percent)));
        }
    }
    let mut all: Vec<Bluetooth> = all.into_iter().map(|(d, _)| d).collect();
    all.sort_by_key(|d| (!d.connected, d.name.to_lowercase()));
    all
}

/// Those with a ring on the bar. There is room for three, and what is nearly empty matters most.
pub fn rings(devices: &[Bluetooth]) -> Vec<(&Bluetooth, u8)> {
    let mut all: Vec<_> = devices.iter().filter(|d| d.connected).filter_map(|d| Some((d, d.battery?))).collect();
    while all.len() > 3 {
        let fullest = (0..all.len()).max_by_key(|i| all[*i].1).unwrap_or(0);
        all.remove(fullest);
    }
    all
}

#[cfg(test)]
mod tests {
    use super::*;
    fn paired(name: &str, container: u128, low_energy: bool, connected: bool) -> Paired {
        Paired { name: name.into(), container, low_energy, connected, kind: DeviceKind::Other }
    }
    fn level(name: &str, container: u128, percent: u8) -> Level {
        Level { name: name.into(), container, percent }
    }
    fn found(paired: Vec<Paired>, levels: &[Level]) -> Vec<(String, bool, Option<u8>)> {
        devices(paired, levels, &[]).into_iter().map(|d| (d.name, d.connected, d.battery)).collect()
    }
    #[test]
    fn numbers_say_what_a_device_is() {
        assert_eq!([kind(Some((4, 1)), None), kind(Some((4, 6)), None), kind(Some((4, 5)), None)], [DeviceKind::Headphones, DeviceKind::Headphones, DeviceKind::Speaker]);
        assert_eq!(
            [kind(Some((5, 0x10)), None), kind(Some((5, 0x20)), None), kind(Some((5, 0x30)), None), kind(Some((5, 2)), None)],
            [DeviceKind::Keyboard, DeviceKind::Mouse, DeviceKind::Keyboard, DeviceKind::Gamepad]
        );
        assert_eq!(
            [kind(None, Some(0x3C2)), kind(Some((0, 0)), Some(0x941)), kind(None, Some(0x3C4)), kind(None, None)],
            [DeviceKind::Mouse, DeviceKind::Headphones, DeviceKind::Gamepad, DeviceKind::Other]
        );
    }
    #[test]
    fn a_device_paired_both_ways_is_one() {
        let v = found(vec![paired("Buds", 7, false, false), paired("LE_Buds", 7, true, true), paired("Pen", 0, false, true), paired("Pen", 0, true, false)], &[]);
        assert_eq!(v, [("Buds".into(), true, None), ("Pen".into(), true, None)]);
        let two = found(vec![paired("Pad", 1, false, true), paired("Pad", 2, false, true)], &[level("Pad", 2, 40), level("Pad", 1, 90)]);
        assert_eq!(two, [("Pad".into(), true, Some(90)), ("Pad".into(), true, Some(40))], "two of the same model");
    }
    #[test]
    fn two_devices_with_the_same_name_keep_their_own_pairings() {
        let all = [paired("Pad", 1, false, true), paired("Pad", 2, false, true), paired("Pad", 1, true, true), paired("Pad", 2, true, true)];
        let levels = [level("Pad", 2, 40), level("Pad", 1, 90)];
        for order in [[0, 1, 3, 2], [0, 3, 1, 2], [3, 0, 2, 1], [2, 3, 1, 0]] {
            let mut got: Vec<_> = devices(order.map(|i| all[i].clone()).to_vec(), &levels, &[]).into_iter().map(|d| (d.container, d.battery)).collect();
            got.sort_by_key(|d| d.0);
            assert_eq!(got, [(1, Some(90)), (2, Some(40))], "order {order:?}");
        }
    }
    #[test]
    fn an_offline_devices_battery_does_not_belong_to_its_connected_twin() {
        let all = vec![paired("Pad", 1, false, false), paired("Pad", 2, false, true)];
        let got = devices(all, &[level("Pad", 1, 17)], &[]);
        assert_eq!(got.iter().map(|d| (d.container, d.battery)).collect::<Vec<_>>(), [(2, None), (1, None)]);
    }
    #[test]
    fn an_unnamed_identity_does_not_choose_between_identical_devices() {
        let all = vec![paired("Pad", 1, false, true), paired("Pad", 2, false, true)];
        let got = devices(all, &[level("Pad", 0, 40), level("Pad", 1, 90)], &[]);
        assert_eq!(got.iter().map(|d| (d.container, d.battery)).collect::<Vec<_>>(), [(1, Some(90)), (2, None)]);
        let all = vec![paired("Pad", 1, false, true), paired("Pad", 2, false, true), paired("Pad", 3, true, true)];
        assert_eq!(devices(all, &[], &[]).len(), 3, "either could be the other half of the third");
        // A device that was paired once more leaves its old entry behind.
        let all = vec![paired("Pad", 1, false, false), paired("Pad", 2, false, true)];
        let got = devices(all, &[level("Pad", 0, 40)], &[]);
        assert_eq!(got.iter().map(|d| (d.container, d.battery)).collect::<Vec<_>>(), [(2, Some(40)), (1, None)]);
    }
    #[test]
    fn a_battery_finds_its_device() {
        let all = || vec![paired("Desk", 0, false, true), paired("Desk Mouse", 0, true, true), paired("Headphones", 5, false, true), paired("Old", 6, false, false)];
        let v = found(all(), &[level("Desk Mouse HID", 0, 30), level("Anything Hands-Free", 5, 80), level("Old", 6, 50), level("Desk", 0, 255)]);
        assert_eq!(v, [("Desk".into(), true, None), ("Desk Mouse".into(), true, Some(30)), ("Headphones".into(), true, Some(80)), ("Old".into(), false, None)]);
    }
    #[test]
    fn headphones_are_connected_when_their_sound_is() {
        // Paired both ways, and one of them stays connected without any sound. The others have a number for each way.
        let all = vec![paired("Buds", 1, false, false), paired("Buds", 1, true, true), paired("Mouse", 2, true, true), paired("Big", 3, true, false), paired("Big", 4, false, true)];
        let v = devices(all, &[], &[(1, false), (1, false), (4, false), (4, true), (0, true)]);
        assert_eq!(v.iter().map(|d| (d.container, d.audio, d.connected)).collect::<Vec<_>>(), [(4, true, true), (2, false, true), (1, true, false)]);
    }
    #[test]
    fn dual_earbud_headset_sharing_a_container_is_shown_once_with_lower_battery() {
        // Classic + two LE Audio earbuds sharing one Windows ContainerId (e.g. Galaxy Buds2 Pro).
        let all = vec![paired("Buds2 Pro", 9, false, true), paired("Buds2 Pro", 9, true, true), paired("Buds2 Pro", 9, true, true)];
        for levels in [[level("Buds2 Pro", 9, 93), level("Buds2 Pro", 9, 95)], [level("Buds2 Pro", 9, 95), level("Buds2 Pro", 9, 93)]] {
            let got = devices(all.clone(), &levels, &[(9, true)]);
            assert_eq!(got.len(), 1);
            assert_eq!((got[0].name.as_str(), got[0].connected, got[0].audio, got[0].battery), ("Buds2 Pro", true, true, Some(93)));
        }
        // An exact container reading beats a lower name-only fallback regardless of order.
        for levels in [[level("Buds2 Pro", 0, 10), level("Buds2 Pro", 9, 93)], [level("Buds2 Pro", 9, 93), level("Buds2 Pro", 0, 10)]] {
            let got = devices(all.clone(), &levels, &[(9, true)]);
            assert_eq!(got[0].battery, Some(93));
        }
    }
    #[test]
    fn three_rings_at_most_and_never_without_the_emptiest() {
        let d = |name: &str, connected, battery| Bluetooth { name: name.into(), connected, battery, ..Default::default() };
        let all = [d("a", true, Some(90)), d("b", true, Some(12)), d("c", true, None), d("d", true, Some(100)), d("e", true, Some(50)), d("f", false, Some(1))];
        assert_eq!(rings(&all).iter().map(|(d, v)| (d.name.as_str(), *v)).collect::<Vec<_>>(), [("a", 90), ("b", 12), ("e", 50)]);
    }
}
