import hashlib
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import urlsplit
from zipfile import ZipFile


def require(ok, label):
    if not ok:
        raise SystemExit(f"APK verification failed: {label}")


def run(command, *args):
    # The Windows aapt tools cannot reliably open a non-ASCII path.
    with tempfile.TemporaryDirectory(prefix="shantu-apk-verify-", ignore_cleanup_errors=True) as staging:
        adapted = []
        for argument in args:
            if isinstance(argument, pathlib.Path) and not str(argument).isascii():
                copied = pathlib.Path(staging) / argument.name
                shutil.copyfile(argument, copied)
                adapted.append(copied)
            else:
                adapted.append(argument)
        return run_ascii(command, *adapted)


def run_ascii(command, *args):
    tool = pathlib.Path("D:/GodotAndroid/sdk/build-tools/35.0.0") / command
    result = subprocess.run([str(tool), *map(str, args)], capture_output=True)
    require(result.returncode == 0, command)
    return result.stdout.decode("utf-8", errors="replace")


apk, previous, legacy = map(pathlib.Path, sys.argv[1:4])
native_baseline = pathlib.Path(sys.argv[4]) if len(sys.argv) > 4 else previous
endpoint = os.environ.get("VITE_SHANTU_SOCIAL_API_URL", "").strip()
url = urlsplit(endpoint)
require(url.scheme == "https" and url.hostname and not (url.username or url.password or url.query or url.fragment),
        "trusted HTTPS endpoint")
package = run("aapt.exe", "dump", "badging", apk)
require(all(marker in package for marker in ("name='com.shantu.oldengine'", "versionCode='257'", "versionName='0.2.250-neo'")), "manifest identity")
old_cert = run("apksigner.bat", "verify", "--print-certs", previous)
cert = run("apksigner.bat", "verify", "--verbose", "--print-certs", apk)
fingerprint = "certificate SHA-256 digest: 4a941b9dda8cfe6af755949ad690a5e2d4969557f99a2efe67c55637623e6f9f"
require(fingerprint in cert and fingerprint in old_cert, "upgrade signature")
require(re.search(r"Verified using v[23](?:\.\d)? scheme .*: true", cert), "APK signing scheme")
run("zipalign.exe", "-c", "-P", "16", "4", apk)
manifest = run("aapt.exe", "dump", "xmltree", apk, "AndroidManifest.xml")
services = re.split(r"(?m)^\s*E: (?:service|receiver|provider|activity|activity-alias)\b", manifest)
service = next((block for block in services if 'com.guanyun.weather.SocialLocationService' in block), "")
require(service and re.search(r"android:exported.*=\(type 0x12\)0x0\b", service) and
        re.search(r"android:foregroundServiceType.*=\(type 0x11\)0x8\b", service), "non-exported location foreground service")
resources = run("aapt2.exe", "dump", "resources", apk)
resource = re.search(r"string/shantu_social_api_url[^\n]*\n[^\n]*", resources)
require(resource and endpoint in resource.group(), "native endpoint pin")
require("raw/local_earthdata_terrain" not in resources, "no embedded Earthdata resource")
old_resources = run("aapt2.exe", "dump", "resources", legacy)
old_raw = re.search(r"raw/local_earthdata_terrain\s*\r?\n\s*\([^)]*\) \(file\) (res/[^\s]+)", old_resources)
require(old_raw, "identify previous authorization for absence check")
web = pathlib.Path("mobile/dist-hybrid")
with ZipFile(apk) as current, ZipFile(previous) as prior, ZipFile(legacy) as legacy_zip, ZipFile(native_baseline) as native_zip:
    entries = current.namelist()
    require(len(set(entries)) == len(entries) and current.testzip() is None, "ZIP CRC")
    old_token = legacy_zip.read(old_raw.group(1)).strip()
    require(all(old_token not in current.read(name) for name in entries), "prior token absent throughout APK")
    for name in ("assets/native-private-config.json", "assets/native/default-map-sources.json"):
        require(current.read(name) == prior.read(name), "registered private map source parity")
    webfiles = [file for file in web.rglob("*") if file.is_file()]
    require(len(webfiles) > 1900, "fresh web build")
    for file in webfiles:
        require(current.read("assets/" + file.relative_to(web).as_posix()) == file.read_bytes(), "web resource parity")
    native = b"".join(current.read(name) for name in entries if name.endswith(".dex"))
    for marker in (
        b"ShantuSocialLocation",
        b"ShantuChatNotifications",
        b"shantu-chat-messages",
        b"shantu-friends-location",
        b"recording-v2.db",
        b"saved-tracks-v1.json",
        b"setMarkerSelection",
        b"Selected marker ground",
        b"sel-anchor:",
        b"sel-sonar:",
        b"varying float glowCross;",
        b"glowAlpha",
        b"com.guanyun.weather.RECORDING_WATCHDOG",
        b"trip-recording-alert",
    ):
        require(marker in native, f"native declaration {marker.decode()}")
    js = b"\n".join(current.read(name) for name in entries if name.startswith("assets/") and name.endswith(".js"))
    css = b"\n".join(current.read(name) for name in entries if name.startswith("assets/") and name.endswith(".css"))
    for marker in (
        endpoint.encode(),
        b"ShantuSocialLocation",
        b"shantu-social-identity",
        b"text/plain;charset=UTF-8",
        b"trackArchiveWrite",
        b"grantToken",
        b"notificationAccess",
        b"teamSend",
        b"consentNonce",
        b"existingOnly",
        b"teamJoin",
        b"teamLeave",
        b"teamInvite",
        b"neo-sliding-pill",
        b"setMarkerSelection",
        b"guidance-compass-tape",
        b"guidance-cockpit-dock",
        b"navigation-cue-route-core",
        b"#f3b63a",
        b"guidance-view-toggle",
        b"guidance-cockpit-view",
        b"route-summary-fold",
        b"guidance-header-stop",
    ):
        require(marker in js, f"JS marker missing: {marker.decode()}")
    require(b"native-selected-pin-marker" not in js, "WebView selected-pin overlay removed")
    for css_marker in (b"neo-sliding-pill", b"guidance-compass-tape", b"guidance-cockpit-dock", b"neo-position-flash", b"guidance-view-toggle", b"guidance-cockpit-view", b"route-summary-fold"):
        require(css_marker in css, f"CSS marker missing: {css_marker.decode()}")
    libraries = [name for name in native_zip.namelist() if name.startswith("lib/") and name.endswith(".so")]
    require(len(libraries) == 8 and all(current.read(name) == native_zip.read(name) for name in libraries), "native library parity")
with apk.open("rb") as source:
    digest = hashlib.file_digest(source, "sha256").hexdigest()
print(json.dumps({
    "version": "0.2.250-neo",
    "versionCode": 257,
    "bytes": apk.stat().st_size,
    "sha256": digest,
    "originalSignature": True,
    "alignment16KiB": True,
    "noEarthdata": True,
    "tiandituParity": True,
    "nativeForegroundLocation": True,
    "endpointParity": True,
    "continuousGpuGlowShader": True,
    "compactNavAndFoldableRouteSummary": True,
    "recordingWatchdogAndPermissionPrompt": True,
    "webFiles": len(webfiles),
}))
