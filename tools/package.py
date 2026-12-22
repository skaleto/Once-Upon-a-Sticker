"""Check that all platforms carry the same game and create the four downloads."""
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import shutil
import stat
import struct
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
OUTPUT = DIST / "release"
VERSION = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
NAME = f"Once-Upon-a-Sticker-{VERSION}"
ANDROID = "{http://schemas.android.com/apk/res/android}"


def require(value, message):
    if not value:
        raise ValueError(message)


def sha256(file):
    digest = hashlib.sha256()
    with file.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def files(folder):
    for source in sorted(folder.rglob("*")):
        if source.is_symlink():
            raise ValueError(f"Unexpected symlink in {folder.name}")
        if source.is_file() and source.name != ".DS_Store" and not source.name.startswith("._"):
            require(source.suffix.lower() not in {".pdb", ".env", ".log", ".pem", ".jks", ".key", ".p12"},
                    f"Unexpected file type inside {folder.name}")
            yield source, source.relative_to(folder.parent).as_posix()


def write_zip(dest, entries):
    # Supply only the relative filename and executable bit. Do not carry over
    # system owner IDs, Finder attributes, absolute paths or local timestamps.
    expected = {}
    with zipfile.ZipFile(dest, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as output:
        for file, name in entries:
            info = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            info.create_system = 3
            executable = name.endswith(".exe") or "/Contents/MacOS/" in name
            info.external_attr = (stat.S_IFREG | (0o755 if executable else 0o644)) << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            require(name not in expected and ".." not in Path(name).parts and not Path(name).is_absolute(), "Bad archive name")
            expected[name] = sha256(file)
            with file.open("rb") as src, output.open(info, "w") as sink:
                shutil.copyfileobj(src, sink, length=1024 * 1024)
    with zipfile.ZipFile(dest) as archive:
        require(set(archive.namelist()) == set(expected), "Unexpected archive entries")
        for name, expected_hash in expected.items():
            with archive.open(name) as file:
                digest = hashlib.sha256()
                for block in iter(lambda: file.read(1024 * 1024), b""):
                    digest.update(block)
            require(digest.hexdigest() == expected_hash, f"Archive verification failed for {name}")


def main():
    require(re.fullmatch(r"\d+\.\d+\.\d+", VERSION), "Unexpected version")
    html = DIST / "h5" / "index.html"
    mac = DIST / "mac" / "从前有张贴纸.app"
    windows = DIST / "windows" / "Once Upon a Sticker"
    android = DIST / "android" / "Once-Upon-a-Sticker.apk"
    entry = windows / "resources" / "app"
    binary = windows / "Once Upon a Sticker.exe"
    digest = sha256(html)
    require(sha256(mac / "Contents/Resources/Folio.html") == digest, "Rebuild the Mac app")
    require(sha256(entry / "index.html") == digest, "Rebuild the Windows app")
    require(sha256(entry / "sticker.ico") == sha256(DIST / "icons/sticker.ico"), "Windows icon mismatch")
    require(json.loads((entry / "package.json").read_text())["version"] == VERSION, "Windows version mismatch")
    with binary.open("rb") as file:
        require(file.read(2) == b"MZ", "Not a PE executable")
        file.seek(0x3C)
        file.seek(struct.unpack("<I", file.read(4))[0])
        require(file.read(6) == b"PE\x00\x00\x64\x86", "Expected Windows x64")
    for notice in ("LICENSE", "LICENSES.chromium.html"):
        require((windows / notice).is_file(), f"Missing {notice}")
    with (mac / "Contents/Info.plist").open("rb") as file:
        require(plistlib.load(file)["CFBundleShortVersionString"] == VERSION, "Mac version mismatch")
    subprocess.run(["codesign", "--verify", "--deep", "--strict", mac], check=True)
    subprocess.run(["xcrun", "lipo", mac / "Contents/MacOS/Folio", "-verify_arch", "arm64", "x86_64"], check=True)
    manifest = ET.parse(ROOT / "platforms/android/AndroidManifest.xml").getroot()
    require(manifest.attrib[ANDROID + "versionName"] == VERSION, "Android version mismatch")
    with zipfile.ZipFile(android) as apk:
        require(apk.testzip() is None, "APK CRC error")
        require(hashlib.sha256(apk.read("assets/index.html")).hexdigest() == digest, "Rebuild the Android app")
        require({"classes.dex", "resources.arsc", "AndroidManifest.xml"} <= set(apk.namelist()), "Incomplete APK")
    sdk = Path(os.getenv("ANDROID_HOME") or os.environ["ANDROID_SDK_ROOT"])
    bt = sdk / "build-tools" / os.getenv("BUILD_TOOLS", "36.1.0")
    subprocess.run([bt / "apksigner", "verify", android], check=True)
    details = subprocess.check_output([bt / "aapt2", "dump", "badging", android], text=True)
    require(f"versionName='{VERSION}'" in details, "APK version mismatch")
    require(re.findall(r"uses-permission: name='([^']+)'", details) == ["android.permission.INTERNET"],
            "The APK should ask only for network access to read game updates")
    require("application-label:'从前有张贴纸'" in details, "Missing Android app name")
    require("application-label-en:'Once Upon a Sticker'" in details, "Missing Android English app name")
    print("All four game payloads match", digest, flush=True)
    OUTPUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=DIST) as temp:
        stage = Path(temp)
        write_zip(stage / f"{NAME}-H5.zip", [(html, "index.html")])
        write_zip(stage / f"{NAME}-macOS-universal.zip", files(mac))
        write_zip(stage / f"{NAME}-Windows-x64.zip", files(windows))
        shutil.copyfile(android, stage / f"{NAME}-Android.apk")
        downloads = sorted(stage.iterdir())
        require(len(downloads) == 4, "Four downloads expected")
        sums = [f"{sha256(p)}  {p.name}\n" for p in downloads]
        (stage / "SHA256SUMS.txt").write_text("".join(sums), encoding="ascii")
        for file in sorted(stage.iterdir()):
            print(file.name, f"{file.stat().st_size / 1048576:.2f} MiB")
            file.replace(OUTPUT / file.name)


if __name__ == "__main__":
    main()
