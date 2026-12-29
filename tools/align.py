"""Rewrites an APK so that big uncompressed files start on a chosen boundary, or checks that they do.

    python3 align.py in.apk out.apk 32
    python3 align.py --check in.apk 32

Native libraries keep a 16 KB boundary and other stored files keep 4 bytes, as Android expects. Any old signature block is left
behind, so sign the result afterwards.
"""
import shutil, struct, sys, zipfile

BIG = ('.gguf',)
def want(i, n): return n if i.filename.endswith(BIG) else 16384 if i.filename.endswith('.so') else 4
def start(f, i):
    f.seek(i.header_offset + 26); a, b = struct.unpack('<HH', f.read(4)); return i.header_offset + 30 + a + b

if sys.argv[1] == '--check':
    path, n = sys.argv[2], int(sys.argv[3])
    with zipfile.ZipFile(path) as z, open(path, 'rb') as f:
        for i in z.infolist():
            if i.filename.endswith(BIG):
                at = start(f, i); ok = i.compress_type == 0 and at % n == 0; print(f'{i.filename} at {at}: {"lined up" if ok else "NOT lined up"}')
                if not ok: sys.exit(1)
    sys.exit()

src, dst, n = sys.argv[1], sys.argv[2], int(sys.argv[3])
with zipfile.ZipFile(src) as z, open(src, 'rb') as f, open(dst, 'wb') as out:
    central = []
    for i in z.infolist():
        at = start(f, i); name = i.filename.encode(); here = out.tell(); pad = 0
        if i.compress_type == 0:
            w = want(i, n); pad = -(here + 30 + len(name)) % w
            # Extra data needs a 4 byte header of its own: id 0xD935 is the alignment field, holding the boundary itself.
            while pad and pad < 6: pad += w
        extra = struct.pack('<HHH', 0xD935, pad - 4, want(i, n)) + b'\0' * (pad - 6) if pad else b''
        d = i.date_time; time = d[3] << 11 | d[4] << 5 | d[5] // 2; date = (d[0] - 1980) << 9 | d[1] << 5 | d[2]
        flags = i.flag_bits & ~8
        out.write(struct.pack('<IHHHHHIIIHH', 0x04034B50, 20, flags, i.compress_type, time, date, i.CRC, i.compress_size, i.file_size, len(name), len(extra)) + name + extra)
        f.seek(at); left = i.compress_size
        while left: b = f.read(min(left, 1 << 20)); out.write(b); left -= len(b)
        central.append(struct.pack('<IHHHHHHIIIHHHHHII', 0x02014B50, 20, 20, flags, i.compress_type, time, date, i.CRC, i.compress_size, i.file_size, len(name), 0, 0, 0, i.internal_attr, i.external_attr, here) + name)
    at = out.tell(); body = b''.join(central); out.write(body); out.write(struct.pack('<IHHHHIIH', 0x06054B50, 0, 0, len(central), len(central), len(body), at, 0))
