"""Create the Pelagia editing kit from an explicit set of source files."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
from hashlib import sha256
import sys
from tempfile import NamedTemporaryFile

root = Path(__file__).resolve().parent.parent
target = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else root / 'Pelagia-Source.zip'
if target.suffix.lower() != '.zip':
    raise ValueError('Please choose a .zip file')
entries = set()
for pattern in [
    '.gitignore', '.gitattributes', '.nojekyll', 'README.md', 'GUIDE.md', 'BUILD.md', 'QA.md', 'package.json',
    'showcase.html', 'atlas.html', 'assets/plates/*.webp', 'assets/scan.png', 'assets/mark.svg',
    'assets/screening/*.jpg', 'assets/screening/*.mp4', 'assets/screening/*.m4a',
    'index.html', '*.js', 'ui.css', 'vendor/three.module.js', 'vendor/LICENSE.txt',
    'assets/lagoon.jpg', 'assets/models.gz', 'assets/shore-a.flac', 'assets/surf.m4a',
    'assets/SOURCES.md', 'assets/exhibit/*.webp', 'blender/*.py', 'references/catalog.json',
    'assets/noel/*.webp', 'assets/noel/*.m4a', 'tools/noel/*.py', 'tools/noel/*.js', 'tools/noel/*.cjs', 'tools/noel/*.json',
    'tools/*.mjs', 'tools/*.cjs', 'tools/*.json', 'tools/*.html', 'tools/*.py'
]:
    found = list(root.glob(pattern))
    if not found:
        raise FileNotFoundError(pattern)
    for entry in found:
        if not entry.is_file() or entry.is_symlink() or not entry.resolve().is_relative_to(root):
            raise ValueError('Unexpected source path ' + entry.name)
        entries.add(entry.relative_to(root).as_posix())

manifest = []
def store(z, name, data):
    item = ZipInfo('Pelagia/' + name, date_time=(2026, 12, 12, 0, 0, 0))
    item.create_system = 3
    item.external_attr = 0o100644 << 16
    z.writestr(item, data, compress_type=ZIP_DEFLATED, compresslevel=6)

with NamedTemporaryFile(dir=target.parent, suffix='.zip.tmp', delete=False) as f:
    staged = Path(f.name)
try:
    with ZipFile(staged, 'w') as archive:
        for path in sorted(entries):
            data = (root / path).read_bytes()
            manifest.append(sha256(data).hexdigest() + '  ' + path + '\n')
            store(archive, path, data)
        store(archive, 'SHA256SUMS', ''.join(manifest).encode('utf-8'))
    with ZipFile(staged) as archive:
        if archive.testzip() or len(archive.namelist()) != len(entries) + 1:
            raise ValueError('ZIP validation failed')
        for rec in manifest:
            digest, filename = rec.rstrip('\n').split('  ', 1)
            if digest != sha256(archive.read('Pelagia/' + filename)).hexdigest():
                raise ValueError('Checksum mismatch in ' + filename)
    staged.replace(target)
finally:
    staged.unlink(missing_ok=True)
print(target.name, len(entries), 'source files,', target.stat().st_size, 'bytes')
print('SHA-256', sha256(target.read_bytes()).hexdigest())
