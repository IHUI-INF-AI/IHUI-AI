import os
import plistlib
import shutil
import subprocess
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
HOME = os.path.expanduser('~')
DIST = os.path.join(HOME, 'mac-dist')
APP = os.path.join(DIST, '智汇AI.app')
BRIDGE = os.environ.get('IHUI_BRIDGE_URL', 'http://10.0.2.2:8766')
LOG_PATH = os.path.join(ROOT, 'installer_build.log')
STATUS_PATH = os.path.join(ROOT, 'installer_build_status.txt')
log_file = open(LOG_PATH, 'w', encoding='utf-8')
BUILD_OK = False


def upload(name, path):
    try:
        with open(path, 'rb') as f:
            data = f.read()
        req = urllib.request.Request(
            BRIDGE + '/received/' + name,
            data=data,
            method='PUT',
            headers={'Content-Length': str(len(data))},
        )
        with urllib.request.urlopen(req, timeout=600) as r:
            result = r.read().decode('utf-8', 'replace')
        print('UPLOAD', name, result, flush=True)
    except Exception as e:
        print('UPLOAD_ERR', name, e, flush=True)


def out(*a):
    s = ' '.join(str(x) for x in a)
    print(s)
    log_file.write(s + '\n')
    log_file.flush()


def run(cmd, **kw):
    out('$', ' '.join(cmd))
    p = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, **kw)
    if p.stdout:
        out(p.stdout.strip())
    out('rc', p.returncode)
    return p.returncode


def download(url, dst):
    out('DOWNLOAD', url)
    with urllib.request.urlopen(url, timeout=60) as r:
        data = r.read()
    with open(dst, 'wb') as f:
        f.write(data)
    out('DOWNLOADED', dst, len(data))


def fatal(msg):
    out('ERROR', msg)
    raise RuntimeError(msg)


def main():
    out('STEP installer build started', time.strftime('%H:%M:%S'))
    if not os.path.isdir(APP):
        fatal('missing app: ' + APP)
    info_path = os.path.join(APP, 'Contents/Info.plist')
    with open(info_path, 'rb') as f:
        app_info = plistlib.load(f)
    version = str(app_info.get('CFBundleShortVersionString') or '1.40.9')
    out('APP_VERSION', version)

    src_dir = os.path.join(ROOT, 'src')
    os.makedirs(src_dir, exist_ok=True)
    swift_path = os.path.join(src_dir, 'InstallerApp.swift')
    download(BRIDGE + '/mac_sync/installer/InstallerApp.swift', swift_path)

    build_dir = os.path.join(ROOT, 'build')
    shutil.rmtree(build_dir, ignore_errors=True)
    os.makedirs(build_dir)

    sdk = subprocess.check_output(['xcrun', '--show-sdk-path'], text=True).strip()
    out('SDK', sdk)

    for arch in ('x86_64', 'arm64'):
        out_path = os.path.join(build_dir, 'IHUIInstaller-' + arch)
        rc = run([
            'swiftc', '-O', '-swift-version', '5',
            '-target', f'{arch}-apple-macos11.0',
            '-sdk', sdk,
            swift_path,
            '-o', out_path,
        ])
        if rc != 0:
            fatal('swiftc failed for ' + arch)

    universal = os.path.join(build_dir, 'IHUIInstaller')
    rc = run(['lipo', '-create',
              os.path.join(build_dir, 'IHUIInstaller-x86_64'),
              os.path.join(build_dir, 'IHUIInstaller-arm64'),
              '-output', universal])
    if rc != 0:
        fatal('lipo failed')
    run(['lipo', '-info', universal])

    ascii_name = 'IHUIInstaller.app'
    display_name = '智汇AI 安装器'
    app_stage = os.path.join(build_dir, ascii_name)
    contents = os.path.join(app_stage, 'Contents')
    macos_dir = os.path.join(contents, 'MacOS')
    resources_dir = os.path.join(contents, 'Resources')
    os.makedirs(macos_dir)
    os.makedirs(resources_dir)
    shutil.copy2(universal, os.path.join(macos_dir, 'IHUIInstaller'))
    os.chmod(os.path.join(macos_dir, 'IHUIInstaller'), 0o755)

    # 安装器界面字体（与项目 Web/桌面端同一套 HarmonyOS Sans SC TTF）：
    # 随安装器 .app 打进 Contents/Resources/fonts，并由 ATSApplicationFontsPath + CoreText 进程内注册。
    font_dir = os.path.join(resources_dir, 'fonts')
    os.makedirs(font_dir, exist_ok=True)
    font_sources = {
        'HarmonyOS_Sans_SC.ttf': [
            'https://www.aizhs.top/fonts/HarmonyOS_Sans_SC.ttf',
            'https://raw.githubusercontent.com/IHUI-INF-AI/IHUI-AI/main/apps/api/src/assets/fonts/HarmonyOS_Sans_SC.ttf',
        ],
        'HarmonyOS_Sans_SC_Bold.ttf': [
            'https://www.aizhs.top/fonts/HarmonyOS_Sans_SC_Bold.ttf',
            'https://raw.githubusercontent.com/IHUI-INF-AI/IHUI-AI/main/apps/api/src/assets/fonts/HarmonyOS_Sans_SC_Bold.ttf',
        ],
    }
    for font_name, urls in font_sources.items():
        font_path = os.path.join(font_dir, font_name)
        downloaded = False
        last_err = None
        for url in urls:
            try:
                download(url, font_path)
                with open(font_path, 'rb') as font_file:
                    header = font_file.read(4)
                if header not in (b'\x00\x01\x00\x00', b'OTTO', b'ttcf') or os.path.getsize(font_path) < 500000:
                    raise RuntimeError('invalid ttf payload from ' + url)
                downloaded = True
                break
            except Exception as font_err:
                last_err = font_err
                out('FONT_DOWNLOAD_RETRY', font_name, url, font_err)
        if not downloaded:
            fatal(f'missing bundled installer font {font_name}: {last_err}')

    plist = {
        'CFBundleDevelopmentRegion': 'zh_CN',
        'CFBundleDisplayName': display_name,
        'CFBundleExecutable': 'IHUIInstaller',
        'CFBundleIconFile': 'installer',
        'CFBundleIdentifier': 'com.ihui.desktop.installer',
        'CFBundleInfoDictionaryVersion': '6.0',
        'CFBundleName': display_name,
        'CFBundlePackageType': 'APPL',
        'CFBundleShortVersionString': version,
        'CFBundleVersion': '1',
        'LSApplicationCategoryType': 'public.app-category.utilities',
        'LSMinimumSystemVersion': '11.0',
        'NSHighResolutionCapable': True,
        'NSPrincipalClass': 'NSApplication',
        'ATSApplicationFontsPath': 'fonts',
    }
    with open(os.path.join(contents, 'Info.plist'), 'wb') as f:
        plistlib.dump(plist, f)
    with open(os.path.join(contents, 'PkgInfo'), 'w') as f:
        f.write('APPL????')

    icon_src = os.path.join(APP, 'Contents/Resources/icon.icns')
    if not os.path.isfile(icon_src):
        fatal('missing app icon: ' + icon_src)
    shutil.copy2(icon_src, os.path.join(resources_dir, 'installer.icns'))
    icon_png = os.path.join(resources_dir, 'icon.png')
    rc = run(['sips', '-s', 'format', 'png', icon_src, '--out', icon_png])
    if rc != 0 or not os.path.isfile(icon_png):
        fatal('sips failed to convert icon')
    run(['sips', '-z', '256', '256', icon_png])
    run(['sips', '-g', 'pixelWidth', '-g', 'pixelHeight', icon_png])

    payload_dir = os.path.join(resources_dir, 'Payload')
    os.makedirs(payload_dir)
    rc = run(['ditto', APP, os.path.join(payload_dir, '智汇AI.app')])
    if rc != 0:
        fatal('ditto payload failed')

    rc = run(['codesign', '--force', '--sign', '-', app_stage])
    if rc != 0:
        fatal('codesign installer failed')
    run(['codesign', '--verify', '--verbose=2', app_stage])

    out('INSTALLER_APP_READY', app_stage)

    # DMG with only the installer app, centered icon, no drag-to-Applications alias.
    vol_name = '智汇AI 安装器'
    stage = os.path.join(build_dir, 'dmg-stage')
    os.makedirs(stage)
    final_app_name = display_name + '.app'
    rc = run(['ditto', app_stage, os.path.join(stage, final_app_name)])
    if rc != 0:
        fatal('ditto final app failed')

    rw = os.path.join(build_dir, 'ihui-installer-rw.dmg')
    rc = run(['hdiutil', 'create', '-volname', vol_name, '-srcfolder', stage,
              '-ov', '-format', 'UDRW', '-fs', 'HFS+', rw])
    if rc != 0:
        fatal('hdiutil create failed')
    mount = '/Volumes/' + vol_name
    if os.path.exists(mount):
        run(['hdiutil', 'detach', mount, '-force'])
    rc = run(['hdiutil', 'attach', '-readwrite', '-noverify', '-noautoopen', rw])
    if rc != 0:
        fatal('hdiutil attach failed')

    # Native Finder background (no static bitmap), so light/dark mode follows macOS automatically.
    finder_script = f'''
tell application "Finder"
    tell disk "{vol_name}"
        open
        set current view of container window to icon view
        set toolbar visible of container window to false
        set statusbar visible of container window to false
        set the bounds of container window to {{400, 260, 960, 600}}
        set viewOptions to the icon view options of container window
        set arrangement of viewOptions to not arranged
        set icon size of viewOptions to 132
        set text size of viewOptions to 14
        set position of item "{final_app_name}" of container window to {{280, 140}}
        close
        open
        update without registering applications
        delay 1.5
    end tell
end tell
'''
    run(['osascript', '-e', finder_script])
    time.sleep(2)
    run(['sync'])
    run(['hdiutil', 'detach', mount, '-force'])

    out_dmg = os.path.join(DIST, f'ihui-{version}-macos.dmg')
    if os.path.exists(out_dmg):
        os.remove(out_dmg)
    rc = run(['hdiutil', 'convert', rw, '-format', 'UDZO',
              '-imagekey', 'zlib-level=9', '-o', out_dmg])
    if rc != 0:
        fatal('hdiutil convert failed')
    out('DMG_READY', out_dmg, os.path.getsize(out_dmg))
    upload(f'ihui-{version}-macos.dmg', out_dmg)
    out('DMG_UPLOADED')
    with open(STATUS_PATH, 'w', encoding='utf-8') as f:
        f.write('DONE version=%s size=%d at %s\n' % (version, os.path.getsize(out_dmg), time.strftime('%H:%M:%S')))


try:
    main()
    BUILD_OK = True
except Exception as e:
    try:
        with open(STATUS_PATH, 'w', encoding='utf-8') as f:
            f.write('FAILED %r\n' % (e,))
    except Exception:
        pass
finally:
    log_file.close()
    try:
        upload('installer_build.log', LOG_PATH)
        if os.path.isfile(STATUS_PATH):
            upload('installer_build_status.txt', STATUS_PATH)
    except Exception as e:
        print('final upload failed', e)
    sys.exit(0 if BUILD_OK else 1)