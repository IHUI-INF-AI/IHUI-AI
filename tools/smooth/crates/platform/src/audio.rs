//! Volume, outputs, per-app volume, and the live levels behind the music animation.
#![allow(non_snake_case)] // for `IPolicyConfig`, whose names are not ours
use crate::util::{process_path, take};
use crate::Post;
use smooth_core::hush::{out, Hush};
use std::sync::atomic::{AtomicU32, Ordering::Relaxed};
use std::sync::mpsc::{channel, RecvTimeoutError, Sender};
use std::time::Duration;
use windows::core::*;
use windows::Win32::Devices::Properties::DEVPKEY_Device_FriendlyName;
use windows::Win32::Foundation::{E_ACCESSDENIED, PROPERTYKEY};
use windows::Win32::Media::Audio::Endpoints::*;
use windows::Win32::Media::Audio::*;
use windows::Win32::System::Com::*;

#[derive(Clone, Debug, PartialEq, Default)]
pub struct Device {
    pub id: String,
    pub name: String,
    pub headphones: bool,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Session {
    /// Program path, or empty for system sounds.
    pub exe: String,
    pub volume: f32,
    pub muted: bool,
    pub playing: bool,
}
#[derive(Clone, Debug, PartialEq, Default)]
pub struct Sound {
    pub volume: f32,
    pub muted: bool,
    /// Whether all microphones are muted; `None` when there is none, or nobody has asked yet.
    pub quiet: Option<bool>,
    /// Id of the output in use; empty when there is none.
    pub device: String,
    pub devices: Vec<Device>,
    pub sessions: Vec<Session>,
    /// The program that `SessionStep` was just for, and how loud it is now.
    pub stepped: Option<(String, f32)>,
}
#[derive(Clone, Debug)]
pub enum Cmd {
    Refresh,
    Volume(f32),
    /// Change by hundredths.
    Step(i32),
    /// Let hear how loud it is now.
    Chime,
    ToggleMute,
    Device(String),
    Session(String, f32),
    /// Change the volume of one app by hundredths.
    SessionStep(String, i32),
    SessionMute(String, bool),
    /// Keep the per-app list fresh; only while someone is looking at it.
    Watch(bool),
    /// The same for the microphones.
    WatchMicrophones(bool),
    /// Mute every microphone, or let them hear again.
    MuteMicrophones(bool),
}

#[interface("f8679f50-850a-41cf-9c72-430f290290c8")]
unsafe trait IPolicyConfig: IUnknown {
    fn a(&self) -> HRESULT;
    fn b(&self) -> HRESULT;
    fn c(&self) -> HRESULT;
    fn d(&self) -> HRESULT;
    fn e(&self) -> HRESULT;
    fn f(&self) -> HRESULT;
    fn g(&self) -> HRESULT;
    fn h(&self) -> HRESULT;
    fn i(&self) -> HRESULT;
    fn j(&self) -> HRESULT;
    fn SetDefaultEndpoint(&self, id: PCWSTR, role: ERole) -> HRESULT;
}
const POLICY: GUID = GUID::from_u128(0x870af99c_171d_4f9e_af0d_e63df40c2bc9);

#[implement(IAudioEndpointVolumeCallback, IMMNotificationClient, IAudioSessionNotification, IAudioSessionEvents)]
struct Listener(Box<dyn Fn()>);
impl IAudioEndpointVolumeCallback_Impl for Listener_Impl {
    fn OnNotify(&self, _: *mut AUDIO_VOLUME_NOTIFICATION_DATA) -> Result<()> {
        self.0();
        Ok(())
    }
}
impl IMMNotificationClient_Impl for Listener_Impl {
    fn OnDeviceStateChanged(&self, _: &PCWSTR, _: DEVICE_STATE) -> Result<()> {
        self.0();
        Ok(())
    }
    fn OnDeviceAdded(&self, _: &PCWSTR) -> Result<()> {
        self.0();
        Ok(())
    }
    fn OnDeviceRemoved(&self, _: &PCWSTR) -> Result<()> {
        Ok(())
    }
    fn OnDefaultDeviceChanged(&self, _: EDataFlow, _: ERole, _: &PCWSTR) -> Result<()> {
        self.0();
        Ok(())
    }
    fn OnPropertyValueChanged(&self, _: &PCWSTR, _: &PROPERTYKEY) -> Result<()> {
        Ok(())
    }
}
impl IAudioSessionNotification_Impl for Listener_Impl {
    fn OnSessionCreated(&self, _: Ref<IAudioSessionControl>) -> Result<()> {
        self.0();
        Ok(())
    }
}
impl IAudioSessionEvents_Impl for Listener_Impl {
    fn OnStateChanged(&self, _: AudioSessionState) -> Result<()> {
        self.0();
        Ok(())
    }
    fn OnSessionDisconnected(&self, _: AudioSessionDisconnectReason) -> Result<()> {
        self.0();
        Ok(())
    }
    fn OnDisplayNameChanged(&self, _: &PCWSTR, _: *const GUID) -> Result<()> {
        Ok(())
    }
    fn OnIconPathChanged(&self, _: &PCWSTR, _: *const GUID) -> Result<()> {
        Ok(())
    }
    fn OnSimpleVolumeChanged(&self, _: f32, _: BOOL, _: *const GUID) -> Result<()> {
        Ok(())
    }
    fn OnChannelVolumeChanged(&self, _: u32, _: *const f32, _: u32, _: *const GUID) -> Result<()> {
        Ok(())
    }
    fn OnGroupingParamChanged(&self, _: *const GUID, _: *const GUID) -> Result<()> {
        Ok(())
    }
}

fn enumerator() -> Result<IMMDeviceEnumerator> {
    unsafe { CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL) }
}
fn devices(e: &IMMDeviceEnumerator) -> Result<Vec<Device>> {
    unsafe {
        let c = e.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE)?;
        let mut out = vec![];
        for i in 0..c.GetCount()? {
            let d = c.Item(i)?;
            let p = d.OpenPropertyStore(STGM_READ)?;
            let key = PROPERTYKEY { fmtid: DEVPKEY_Device_FriendlyName.fmtid, pid: DEVPKEY_Device_FriendlyName.pid };
            let form = p.GetValue(&PKEY_AudioEndpoint_FormFactor).ok().and_then(|v| u32::try_from(&v).ok()).unwrap_or(1);
            out.push(Device { id: take(d.GetId()?), name: p.GetValue(&key)?.to_string(), headphones: matches!(form as i32, 3 | 5) });
        }
        Ok(out)
    }
}

/// The microphones that are there. This does not listen to any of them.
fn microphones(e: &IMMDeviceEnumerator) -> Result<Vec<(String, IMMDevice)>> {
    unsafe {
        let c = e.EnumAudioEndpoints(eCapture, DEVICE_STATE_ACTIVE)?;
        (0..c.GetCount()?).map(|i| c.Item(i).and_then(|d| Ok((take(d.GetId()?), d)))).collect()
    }
}

type Control = (IAudioSessionControl2, ISimpleAudioVolume, String);
fn controls(d: &IMMDevice) -> Result<Vec<Control>> {
    controls_of(&unsafe { d.Activate(CLSCTX_ALL, None)? })
}
fn controls_of(m: &IAudioSessionManager2) -> Result<Vec<Control>> {
    unsafe {
        let l = m.GetSessionEnumerator()?;
        let mut out = vec![];
        for i in 0..l.GetCount()? {
            let c: IAudioSessionControl2 = l.GetSession(i)?.cast()?;
            if c.GetState()? == AudioSessionStateExpired {
                continue;
            }
            let exe = if c.IsSystemSoundsSession().0 == 0 { String::new() } else { c.GetProcessId().ok().and_then(process_path).unwrap_or_default() };
            if exe.is_empty() && c.IsSystemSoundsSession().0 != 0 {
                continue;
            }
            let v = c.cast()?;
            out.push((c, v, exe));
        }
        Ok(out)
    }
}
fn render_devices(e: &IMMDeviceEnumerator) -> Vec<IMMDevice> {
    let mut out = vec![];
    let mut seen = vec![];
    unsafe {
        if let Ok(d) = e.GetDefaultAudioEndpoint(eRender, eMultimedia) {
            if let Ok(id) = d.GetId().map(take) {
                seen.push(id);
            }
            out.push(d);
        }
        if let Ok(c) = e.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE) {
            for i in 0..c.GetCount().unwrap_or(0) {
                if let Ok(d) = c.Item(i) {
                    let id = d.GetId().map(take).unwrap_or_default();
                    if !seen.iter().any(|x| x == &id) {
                        seen.push(id);
                        out.push(d);
                    }
                }
            }
        }
    }
    out
}

/// Extract the `\WindowsApps\<PackageFolder>` prefix when a path belongs to a Store package.
fn windows_app_package(path: &str) -> Option<&str> {
    let marker = "\\windowsapps\\";
    let idx = path.to_ascii_lowercase().find(marker)?;
    let start = idx + marker.len();
    let end = path[start..].find('\\')?;
    Some(&path[..start + end])
}

/// Match audio sessions belonging to the same executable or the same Store/UWP package folder
/// (e.g. Apple Music `AppleMusic.exe` + `AMPLibraryAgent.exe`).
fn same_audio_app(session_exe: &str, target_exe: &str) -> bool {
    if session_exe.eq_ignore_ascii_case(target_exe) {
        return true;
    }
    if let (Some(a), Some(b)) = (windows_app_package(session_exe), windows_app_package(target_exe)) {
        return a.eq_ignore_ascii_case(b);
    }
    false
}

fn all_sessions(e: &IMMDeviceEnumerator) -> Vec<Session> {
    let mut out: Vec<Session> = vec![];
    for d in render_devices(e) {
        for (c, v, exe) in controls(&d).unwrap_or_default() {
            unsafe {
                let s = Session { exe, volume: v.GetMasterVolume().unwrap_or(1.0), muted: v.GetMute().is_ok_and(|m| m.as_bool()), playing: c.GetState().is_ok_and(|st| st == AudioSessionStateActive) };
                match out.iter_mut().find(|o| o.exe.eq_ignore_ascii_case(&s.exe)) {
                    Some(o) => {
                        if s.playing && !o.playing {
                            o.volume = s.volume;
                            o.muted = s.muted;
                        }
                        o.playing |= s.playing;
                    }
                    None => out.push(s),
                }
            }
        }
    }
    out.sort_by_key(|s| (s.exe.is_empty(), !s.playing, s.exe.to_lowercase()));
    out
}

fn device_sessions(d: &IMMDevice) -> Vec<Session> {
    controls(d)
        .unwrap_or_default()
        .into_iter()
        .map(|(c, v, exe)| unsafe {
            Session { exe, volume: v.GetMasterVolume().unwrap_or(1.0), muted: v.GetMute().is_ok_and(|m| m.as_bool()), playing: c.GetState().is_ok_and(|s| s == AudioSessionStateActive) }
        })
        .collect()
}

/// Tracks which programs use a microphone.
pub struct Ears {
    e: IMMDeviceEnumerator,
    listener: ComObject<Listener>,
    /// Our event subscriptions. Must be kept alive, and renewed on each call to `recording`.
    held: Vec<(IAudioSessionManager2, Vec<Control>)>,
    /// Microphones Windows or a security program keeps from us. Some ask the user every time, so they are left alone
    /// until they are plugged in anew.
    refused: Vec<String>,
}
impl Ears {
    /// `changed` is called on other threads and must return at once. After it, ask `recording` again.
    pub fn new(changed: impl Fn() + 'static) -> Result<Ears> {
        let ears = Ears { e: enumerator()?, listener: ComObject::new(Listener(Box::new(changed))), held: vec![], refused: vec![] };
        unsafe { ears.e.RegisterEndpointNotificationCallback(&ears.listener.to_interface::<IMMNotificationClient>())? };
        Ok(ears)
    }
    /// Register before reading so we don't miss any events.
    pub fn recording(&mut self) -> Vec<String> {
        let (on_new, on_state): (IAudioSessionNotification, IAudioSessionEvents) = (self.listener.to_interface(), self.listener.to_interface());
        let mut out = vec![];
        unsafe {
            for (m, list) in self.held.drain(..) {
                let _ = m.UnregisterSessionNotification(&on_new);
                list.iter().for_each(|c| drop(c.0.UnregisterAudioSessionNotification(&on_state)));
            }
            let Ok(all) = self.e.EnumAudioEndpoints(eCapture, DEVICE_STATE_ACTIVE) else { return out };
            let all: Vec<_> = (0..all.GetCount().unwrap_or(0)).filter_map(|i| all.Item(i).ok()).filter_map(|d| Some((d.GetId().map(take).ok()?, d))).collect();
            self.refused.retain(|r| all.iter().any(|d| d.0 == *r));
            for (id, d) in all {
                if self.refused.contains(&id) {
                    continue;
                }
                let m = match d.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) {
                    Ok(m) => m,
                    Err(e) => {
                        if e.code() == E_ACCESSDENIED {
                            self.refused.push(id);
                        }
                        continue;
                    }
                };
                let _ = m.RegisterSessionNotification(&on_new);
                // Windows only reports new sessions after the existing ones have been counted, which this does.
                let list = controls_of(&m).unwrap_or_default();
                for (c, _, exe) in &list {
                    let _ = c.RegisterAudioSessionNotification(&on_state);
                    if !exe.is_empty() && c.GetState().is_ok_and(|s| s == AudioSessionStateActive) {
                        out.push(exe.clone());
                    }
                }
                self.held.push((m, list));
            }
        }
        out.sort();
        out.dedup();
        out
    }
}

/// The sound Windows plays for a new volume. Whoever has chosen none there hears none.
fn chime() {
    let _ = unsafe { PlaySoundW(w!("SystemDefault"), None, SND_ALIAS | SND_ASYNC | SND_NODEFAULT | SND_SYSTEM) };
}
/// Ring like the alarm clock of Windows, for a few seconds or until told to stop.
pub fn ring(on: bool) {
    let file = HSTRING::from(crate::util::system("..\\Media\\Alarm01.wav"));
    let _ = unsafe {
        if on {
            PlaySoundW(&file, None, SND_FILENAME | SND_ASYNC)
        } else {
            PlaySoundW(None, None, SND_PURGE)
        }
    };
}

/// Runs until the sender is dropped.
pub fn start(post: Post<Sound>) -> Sender<Cmd> {
    let (tx, rx) = channel();
    let own = tx.clone();
    crate::util::thread("sound", move || unsafe {
        let Ok(e) = enumerator() else { return };
        let refresh = || {
            let own = own.clone();
            Listener(Box::new(move || drop(own.send(Cmd::Refresh))))
        };
        let on_volume: IAudioEndpointVolumeCallback = refresh().into();
        let on_device: IMMNotificationClient = refresh().into();
        let _ = e.RegisterEndpointNotificationCallback(&on_device);
        let mut open: Option<(IMMDevice, IAudioEndpointVolume, String)> = None;
        let mut last = Sound::default();
        let mut watch = false;
        let mut listen = false;
        let mut inputs: Vec<(String, IAudioEndpointVolume)> = vec![];
        let mut hush = Hush::default();
        let mut next = Cmd::Refresh;
        // Taken from the queue, but not yet its turn.
        let mut kept = None;
        loop {
            let current = e.GetDefaultAudioEndpoint(eRender, eMultimedia).ok();
            let id = current.as_ref().and_then(|d| d.GetId().ok()).map(take).unwrap_or_default();
            if open.as_ref().map_or("", |o| o.2.as_str()) != id {
                if let Some(o) = open.take() {
                    let _ = o.1.UnregisterControlChangeNotify(&on_volume);
                }
                if let Some(d) = current {
                    if let Ok(v) = d.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None) {
                        let _ = v.RegisterControlChangeNotify(&on_volume);
                        open = Some((d, v, id.clone()));
                    }
                }
            }
            let mut stepped = None;
            if let Some((_, v, _)) = &open {
                match &next {
                    Cmd::Volume(x) => {
                        let _ = v.SetMasterVolumeLevelScalar(x.clamp(0.0, 1.0), std::ptr::null());
                        let _ = v.SetMute(*x <= 0.001, std::ptr::null());
                    }
                    Cmd::Step(n) => {
                        let now = v.GetMasterVolumeLevelScalar().unwrap_or(0.0);
                        let x = ((now * 100.0).round() + *n as f32) / 100.0;
                        let _ = v.SetMasterVolumeLevelScalar(x.clamp(0.0, 1.0), std::ptr::null());
                        let _ = v.SetMute(x <= 0.001, std::ptr::null());
                    }
                    Cmd::Chime => {
                        if v.GetMute().is_ok_and(|m| !m.as_bool()) {
                            chime();
                        }
                    }
                    Cmd::ToggleMute => {
                        let m = v.GetMute().is_ok_and(|m| m.as_bool());
                        let _ = v.SetMute(!m, std::ptr::null());
                    }
                    Cmd::Session(exe, x) => {
                        let x = x.clamp(0.0, 1.0);
                        for dev in render_devices(&e) {
                            for (_, s, _) in controls(&dev).unwrap_or_default().iter().filter(|c| same_audio_app(&c.2, exe)) {
                                let _ = s.SetMasterVolume(x, std::ptr::null());
                                let _ = s.SetMute(x <= 0.001, std::ptr::null());
                            }
                        }
                    }
                    Cmd::SessionStep(exe, n) => {
                        let mut stepped_active = false;
                        for dev in render_devices(&e) {
                            for (ctrl, s, _) in controls(&dev).unwrap_or_default().iter().filter(|c| same_audio_app(&c.2, exe)) {
                                let x = ((s.GetMasterVolume().unwrap_or(1.0) * 100.0).round() + *n as f32) / 100.0;
                                let x = x.clamp(0.0, 1.0);
                                let _ = s.SetMasterVolume(x, std::ptr::null());
                                let _ = s.SetMute(x <= 0.001, std::ptr::null());
                                let active = ctrl.GetState().is_ok_and(|st| st == AudioSessionStateActive);
                                if stepped.is_none() || (active && !stepped_active) {
                                    stepped = Some((exe.clone(), x));
                                    stepped_active = active;
                                }
                            }
                        }
                    }
                    Cmd::SessionMute(exe, m) => {
                        for dev in render_devices(&e) {
                            for (_, s, _) in controls(&dev).unwrap_or_default().iter().filter(|c| same_audio_app(&c.2, exe)) {
                                let _ = s.SetMute(*m, std::ptr::null());
                            }
                        }
                    }
                    _ => {}
                }
            }
            match &next {
                Cmd::Device(id) => {
                    if let Ok(p) = CoCreateInstance::<_, IPolicyConfig>(&POLICY, None, CLSCTX_ALL) {
                        let id = HSTRING::from(id);
                        for role in [eConsole, eMultimedia, eCommunications] {
                            let _ = p.SetDefaultEndpoint(PCWSTR(id.as_ptr()), role).ok();
                        }
                    }
                }
                Cmd::Watch(w) => watch = *w,
                Cmd::WatchMicrophones(w) => listen = *w,
                _ => {}
            }
            let there = if listen { microphones(&e).unwrap_or_default() } else { vec![] };
            if !there.iter().map(|m| &m.0).eq(inputs.iter().map(|m| &m.0)) {
                for (_, v) in inputs.drain(..) {
                    let _ = v.UnregisterControlChangeNotify(&on_volume);
                }
                for (id, d) in there {
                    if let Ok(v) = d.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None) {
                        let _ = v.RegisterControlChangeNotify(&on_volume);
                        inputs.push((id, v));
                    }
                }
            }
            let muted = || -> Vec<(String, bool)> { inputs.iter().map(|(id, v)| (id.clone(), v.GetMute().is_ok_and(|m| m.as_bool()))).collect() };
            if let Cmd::MuteMicrophones(mute) = &next {
                let list = hush.set(&muted(), *mute);
                for (_, v) in inputs.iter().filter(|m| list.contains(&m.0)) {
                    let _ = v.SetMute(*mute, std::ptr::null());
                }
            }
            let quiet = if listen { out(&muted()) } else { last.quiet };
            let mut now = Sound { device: id, devices: devices(&e).unwrap_or_default(), quiet, stepped, ..Default::default() };
            if let Some((_, v, _)) = &open {
                now.volume = v.GetMasterVolumeLevelScalar().unwrap_or(0.0);
                now.muted = v.GetMute().is_ok_and(|m| m.as_bool());
                if watch {
                    now.sessions = all_sessions(&e);
                }
            }
            if now != last {
                last = now.clone();
                post(now);
            }
            next = match kept.take() {
                Some(c) => c,
                None => match if watch { rx.recv_timeout(Duration::from_millis(900)) } else { rx.recv().map_err(|_| RecvTimeoutError::Disconnected) } {
                    Ok(c) => c,
                    Err(RecvTimeoutError::Timeout) => Cmd::Refresh,
                    Err(_) => break,
                },
            };
            // A dragged slider sends many values; only the latest matters.
            while let Ok(c) = rx.try_recv() {
                match (&next, &c) {
                    (_, Cmd::Refresh) => {}
                    (Cmd::Refresh, _) | (Cmd::Volume(_), Cmd::Volume(_)) => next = c,
                    (Cmd::Session(a, _), Cmd::Session(b, _)) if a.eq_ignore_ascii_case(b) => next = c,
                    (Cmd::Step(a), Cmd::Step(b)) => next = Cmd::Step(a + b),
                    (Cmd::SessionStep(a, m), Cmd::SessionStep(b, n)) if a.eq_ignore_ascii_case(b) => next = Cmd::SessionStep(b.clone(), m + n),
                    _ => {
                        kept = Some(c);
                        break;
                    }
                }
            }
        }
        let _ = e.UnregisterEndpointNotificationCallback(&on_device);
    });
    tx
}
pub const BANDS: usize = 5;
static LISTENING: AtomicU32 = AtomicU32::new(0);

/// Listen to what `app` plays and report how much each band moves, about 30 times a second. `app` is the name the
/// player has in the media controls.
/// Only the levels leave this function; the sound itself is thrown away.
pub fn listen(app: String, post: Post<[f32; BANDS]>) {
    let me = LISTENING.fetch_add(1, Relaxed) + 1;
    crate::util::thread("levels", move || {
        let mut flat = true;
        while LISTENING.load(Relaxed) == me {
            // The output may change or vanish; start over with whatever is there.
            let _ = capture(me, &app, &post, &mut flat);
            if LISTENING.load(Relaxed) != me {
                break;
            }
            if !flat {
                post([0.0; BANDS]);
                flat = true;
            }
            std::thread::sleep(Duration::from_millis(500));
        }
    });
}
pub fn stop_listening() {
    LISTENING.fetch_add(1, Relaxed);
}

/// The output that `app` plays on. Many players hide behind a name that says nothing, and then it is the usual output,
/// or the loudest one if the usual one is silent.
fn output_of(e: &IMMDeviceEnumerator, app: &str) -> Result<IMMDevice> {
    unsafe {
        let usual = e.GetDefaultAudioEndpoint(eRender, eMultimedia)?;
        let all = e.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE)?;
        if all.GetCount()? < 2 {
            return Ok(usual);
        }
        let mut best = (rank(app, &device_sessions(&usual), peak(&usual), true), usual);
        for d in (0..all.GetCount()?).filter_map(|i| all.Item(i).ok()) {
            let r = rank(app, &device_sessions(&d), peak(&d), false);
            if r > best.0 {
                best = (r, d);
            }
        }
        Ok(best.1)
    }
}
fn peak(d: &IMMDevice) -> f32 {
    unsafe { d.Activate::<IAudioMeterInformation>(CLSCTX_ALL, None).and_then(|m| m.GetPeakValue()).unwrap_or(0.0) }
}
/// The player itself, then the usual output with any sound at all, then the loudest.
fn rank(app: &str, playing: &[Session], peak: f32, usual: bool) -> (bool, bool, f32) {
    let app = app.to_lowercase();
    let its = |s: &Session| {
        let stem = std::path::Path::new(&s.exe).file_stem().map(|n| n.to_string_lossy().to_lowercase()).unwrap_or_default();
        s.playing && stem.len() > 2 && app.contains(&stem)
    };
    (playing.iter().any(its), usual && peak > 0.0, peak)
}

/// All channels as one. Headphones that pretend to have eight get music on two of them. The silent ones do not count, or it would
/// be four times too quiet to dance to.
fn together(frame: &[f32]) -> f32 {
    let (sum, loud) = frame.iter().filter(|s| **s != 0.0).fold((0.0, 0), |(sum, n), s| (sum + s, n + 1));
    sum / loud.max(frame.len().min(2)) as f32
}

const N: usize = 1024;
fn capture(me: u32, app: &str, post: &Post<[f32; BANDS]>, flat: &mut bool) -> Result<()> {
    unsafe {
        let e = enumerator()?;
        let d = output_of(&e, app)?;
        let here = take(d.GetId()?);
        let c: IAudioClient = d.Activate(CLSCTX_ALL, None)?;
        let f = c.GetMixFormat()?;
        let (channels, rate, bits) = ((*f).nChannels as usize, (*f).nSamplesPerSec as f32, (*f).wBitsPerSample);
        let r = c.Initialize(AUDCLNT_SHAREMODE_SHARED, AUDCLNT_STREAMFLAGS_LOOPBACK, 2_000_000, 0, f, None);
        CoTaskMemFree(Some(f as _));
        r?;
        // The shared mix is always 32-bit float.
        if bits != 32 || channels == 0 {
            return Ok(());
        }
        let cap: IAudioCaptureClient = c.GetService()?;
        c.Start()?;
        let mut ring = vec![0f32; N];
        let mut at = 0;
        let mut dance = Dance::default();
        while LISTENING.load(Relaxed) == me {
            std::thread::sleep(Duration::from_millis(33));
            if LISTENING.load(Relaxed) != me {
                break;
            }
            let mut any = false;
            while cap.GetNextPacketSize()? > 0 {
                let (mut p, mut n, mut flags) = (std::ptr::null_mut(), 0u32, 0u32);
                cap.GetBuffer(&mut p, &mut n, &mut flags, None, None)?;
                let silent = flags & AUDCLNT_BUFFERFLAGS_SILENT.0 as u32 != 0 || p.is_null();
                for i in 0..n as usize {
                    let s = if silent { 0.0 } else { together(std::slice::from_raw_parts((p as *const f32).add(i * channels), channels)) };
                    ring[at] = s;
                    at = (at + 1) % N;
                }
                any |= n > 0 && !silent;
                cap.ReleaseBuffer(n)?;
            }
            if let Some(levels) = dance.step(if any { bands(&ring, at, rate) } else { [SILENCE; BANDS] }) {
                if LISTENING.load(Relaxed) == me {
                    *flat = levels == [0.0; BANDS];
                    post(levels);
                }
            }
            // Nothing to hear for two seconds: is it playing somewhere else by now?
            if dance.quiet > 0 && dance.quiet % 60 == 0 && take(output_of(&e, app)?.GetId()?) != here {
                break;
            }
        }
        c.Stop()
    }
}

const SILENCE: f32 = -120.0;
/// How far below its loudest moments a band can drop before its bar lies flat, in dB. Music as it is sold today stays
/// within a few dB, so measured against full scale the bars would hardly move.
const SPAN: f32 = 22.0;
/// Anything whose peaks are lower than this is shown as quiet, not blown up.
const FAINT: f32 = -38.0;

/// Turns loudness into the height of the bars.
struct Dance {
    /// The loudest each band has been lately.
    top: [f32; BANDS],
    out: [f32; BANDS],
    quiet: u32,
}
impl Default for Dance {
    fn default() -> Dance {
        Dance { top: [FAINT; BANDS], out: [0.0; BANDS], quiet: 0 }
    }
}
impl Dance {
    /// Called about 30 times a second. `None`: still flat, nothing new to show.
    fn step(&mut self, db: [f32; BANDS]) -> Option<[f32; BANDS]> {
        for (t, db) in self.top.iter_mut().zip(db) {
            // It takes some ten seconds to get used to a quieter song.
            *t = (*t - 0.1).max(db).max(FAINT);
        }
        let loudest = self.top.iter().copied().fold(FAINT, f32::max);
        for ((o, db), t) in self.out.iter_mut().zip(db).zip(self.top) {
            // Mostly against its own peaks, and a little against the loudest band, so that a deep voice still looks deep.
            let top = t * 0.8 + loudest * 0.2;
            let now = ((db - top) / SPAN + 1.0).clamp(0.0, 1.0);
            // Up at once, down gently.
            *o = if now > *o { *o + (now - *o) * 0.65 } else { *o * 0.7 + now * 0.3 };
        }
        if self.out.iter().all(|v| *v < 0.01) {
            self.out = [0.0; BANDS];
            self.quiet = self.quiet.saturating_add(1);
        } else {
            self.quiet = 0;
        }
        (self.quiet <= 1).then_some(self.out)
    }
}

/// Loudness of five bands in dB, from the last `N` samples.
fn bands(ring: &[f32], at: usize, rate: f32) -> [f32; BANDS] {
    let mut re: Vec<f32> = (0..N).map(|i| ring[(at + i) % N] * (0.5 - 0.5 * (std::f32::consts::TAU * i as f32 / N as f32).cos())).collect();
    let mut im = vec![0f32; N];
    fft(&mut re, &mut im);
    const EDGES: [f32; BANDS + 1] = [50.0, 160.0, 400.0, 1000.0, 3000.0, 10000.0];
    std::array::from_fn(|b| {
        let i = |hz: f32| ((hz * N as f32 / rate) as usize).clamp(1, N / 2 - 1);
        let (lo, hi) = (i(EDGES[b]), i(EDGES[b + 1]).max(i(EDGES[b]) + 1));
        let peak = (lo..hi).map(|k| re[k].hypot(im[k])).fold(0.0, f32::max) / (N as f32 / 4.0);
        // Music gets quieter towards the treble; lift it so that all bars dance.
        20.0 * (peak * (1.0 + b as f32 * 0.9)).max(1e-6).log10()
    })
}
fn fft(re: &mut [f32], im: &mut [f32]) {
    let n = re.len();
    let mut j = 0;
    for i in 1..n {
        let mut bit = n >> 1;
        while j & bit != 0 {
            j ^= bit;
            bit >>= 1;
        }
        j |= bit;
        if i < j {
            re.swap(i, j);
            im.swap(i, j);
        }
    }
    let mut len = 2;
    while len <= n {
        let (ws, wc) = (-std::f32::consts::TAU / len as f32).sin_cos();
        for s in (0..n).step_by(len) {
            let (mut cr, mut ci) = (1.0f32, 0.0f32);
            for k in s..s + len / 2 {
                let m = k + len / 2;
                let (tr, ti) = (re[m] * cr - im[m] * ci, re[m] * ci + im[m] * cr);
                (re[m], im[m]) = (re[k] - tr, im[k] - ti);
                re[k] += tr;
                im[k] += ti;
                (cr, ci) = (cr * wc - ci * ws, cr * ws + ci * wc);
            }
        }
        len <<= 1;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_tone_lights_up_its_band() {
        for (hz, band) in [(90.0, 0), (250.0, 1), (700.0, 2), (2000.0, 3), (6000.0, 4)] {
            let ring: Vec<f32> = (0..N).map(|i| (std::f32::consts::TAU * hz * i as f32 / 48000.0).sin() * 0.5).collect();
            let b = bands(&ring, 0, 48000.0);
            let top = (0..BANDS).max_by(|x, y| b[*x].total_cmp(&b[*y])).unwrap();
            assert_eq!(top, band, "{hz} Hz: {b:?}");
        }
        assert!(bands(&vec![0.0; N], 0, 48000.0).iter().all(|db| *db < SILENCE + 1.0));
    }
    #[test]
    fn music_is_as_loud_on_eight_channels_as_on_two() {
        assert_eq!(together(&[0.5, 0.3, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]), together(&[0.5, 0.3]));
        // One side of two stays half as loud, and a film on all of them is their average.
        assert_eq!((together(&[0.5, 0.0]), together(&[0.4]), together(&[0.0; 6])), (0.25, 0.4, 0.0));
        assert!((together(&[0.4; 8]) - 0.4).abs() < 1e-6);
    }
    #[test]
    fn silence_settles_to_exact_zero_and_goes_idle() {
        let mut d = Dance { out: [0.8, 0.6, 0.9, 0.4, 0.5], ..Default::default() };
        let sent: Vec<_> = (0..40).filter_map(|_| d.step([SILENCE; BANDS])).collect();
        assert_eq!(sent.last().copied(), Some([0.0; BANDS]));
        assert_eq!(d.step([SILENCE; BANDS]), None);
    }
    #[test]
    fn the_bars_move_as_much_in_a_quiet_song_as_in_a_loud_one() {
        // A beat twice a second that falls by 12 dB in between, after the bars got used to a loud one.
        let swing = |level: f32| {
            let mut d = Dance { top: [0.0; BANDS], ..Default::default() };
            let heights: Vec<f32> = (0..900).filter_map(|i| d.step([level - (i % 15) as f32 * 0.8; BANDS])).skip(600).map(|v| v[0]).collect();
            heights.iter().copied().fold(0.0, f32::max) - heights.iter().copied().fold(1.0, f32::min)
        };
        let (loud, quiet) = (swing(-6.0), swing(-26.0));
        assert!(loud > 0.25 && (loud - quiet).abs() < 0.05, "{loud} {quiet}");
        // But a whisper stays a whisper.
        let mut d = Dance::default();
        let v = (0..90).filter_map(|_| d.step([-55.0; BANDS])).last().unwrap();
        assert!(v[0] < 0.3, "{v:?}");
    }
    #[test]
    fn the_player_decides_which_output() {
        let s = |exe: &str, playing| Session { exe: exe.into(), volume: 1.0, muted: false, playing };
        let spotify = [s(r"C:\Apps\Spotify\Spotify.exe", true)];
        let game = [s(r"C:\Games\game.exe", true)];
        let app = "SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify";
        assert!(rank(app, &spotify, 0.1, false) > rank(app, &game, 0.9, true));
        // Paused there, or a name that says nothing.
        assert!(rank(app, &[s("Spotify.exe", false)], 0.0, false) < rank(app, &game, 0.9, true));
        assert!(rank("308046B0AF4A39CB", &spotify, 0.9, false) < rank("308046B0AF4A39CB", &game, 0.1, true));
        assert!(rank("308046B0AF4A39CB", &spotify, 0.9, false) > rank("308046B0AF4A39CB", &[], 0.0, true));
    }
    #[test]
    fn store_package_siblings_match_same_audio_app() {
        let a = r"C:\Program Files\WindowsApps\AppleInc.AppleMusicWin_1.5.0.0_x64__nzyj5cx40ttqa\AppleMusic.exe";
        let b = r"C:\Program Files\WindowsApps\AppleInc.AppleMusicWin_1.5.0.0_x64__nzyj5cx40ttqa\AMPLibraryAgent.exe";
        let other = r"C:\Program Files\WindowsApps\SpotifyAB.SpotifyMusic_1.2.0.0_x64__zpdnekdrzrea0\Spotify.exe";
        assert!(same_audio_app(a, &a.to_ascii_uppercase()));
        assert!(same_audio_app(a, b));
        assert!(!same_audio_app(a, other));
        assert!(!same_audio_app(r"C:\Apps\player.exe", r"C:\Apps\other.exe"));
    }
}
