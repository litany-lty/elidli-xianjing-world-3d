"""Build in an empty directory and package the playable world without local test data."""
import argparse
import hashlib
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "outputs"
# The v1.0.0 archive contains the original gallery and field reports.
GALLERY_SHA256 = "1b687c1802ae860e22d4b2218bc6aa3f29963d1507b948174616c623b9bf2937"


def digest(file):
    with file.open("rb") as src:
        return hashlib.file_digest(src, "sha256").hexdigest()


def write_member(archive, name, data):
    # Stable timestamps make repeated packages comparable.
    item = ZipInfo(name)
    item.create_system = 3
    item.external_attr = 0o100644 << 16
    archive.writestr(item, data, compress_type=ZIP_DEFLATED, compresslevel=6)


def package(stage, gallery):
    game = stage / "仙境游园.html"
    if game.read_bytes() != (stage / "烟柳·太湖与黄山.html").read_bytes():
        raise ValueError("The two game entry points differ")
    files = {p.relative_to(stage).as_posix(): p for p in stage.rglob("*") if p.is_file()}
    files.update({name: ROOT / name for name in ("LICENSE", "NOTICES.md")})
    play = stage.parent / "xianjing-play.zip"
    with ZipFile(play, "w") as archive:
        for name, file in sorted(files.items()):
            write_member(archive, name, file.read_bytes())
    packages = [play]
    if gallery:
        full = stage.parent / "xianjing-complete.zip"
        shutil.copyfile(play, full)
        with ZipFile(gallery) as old, ZipFile(full, "a") as archive:
            for name in sorted(old.namelist()):
                if name in files:
                    continue
                if name.startswith("仙境游园/三维地图/") or name.startswith("烟柳"):
                    raise ValueError(f"Unexpected legacy entry {name}")
                write_member(archive, name, old.read(name))
        packages.append(full)
    lines = []
    for path in packages:
        with ZipFile(path) as archive:
            bad = archive.testzip()
            if bad is not None:
                raise ValueError(f"CRC mismatch for {bad}")
        lines.append(f"{digest(path)}  {path.name}\n")
    checksums = stage.parent / "SHA256SUMS.txt"
    checksums.write_text("".join(lines), encoding="ascii")
    for path in [*packages, checksums]:
        path.replace(OUTPUT / path.name)
    print("".join(lines), end="")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--gallery-v1", type=Path, help="also retain the gallery from the original v1.0.0 ZIP")
    args = parser.parse_args()
    if args.gallery_v1 and digest(args.gallery_v1) != GALLERY_SHA256:
        parser.error("Expected the unmodified v1.0.0 gallery ZIP")
    OUTPUT.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=OUTPUT) as tmp:
        stage = Path(tmp) / "game"
        subprocess.run(["node", "work/twin/build.mjs", f"--out={stage}"], cwd=ROOT, check=True)
        package(stage, args.gallery_v1)


if __name__ == "__main__":
    main()
