"""Which part properties a published board keeps.

A board export carries every property its CAD files gave each part. Most of them
are the CAD workstation's own bookkeeping: library and project paths, account
names, file shares, part-numbering and sourcing fields. None of that is needed to
draw a board, and none of it is ours to publish. So this site keeps an ALLOWLIST
of keys, not a denylist: a list of today's unwanted keys would not survive the
next board, whose files spell them differently.

Keys are compared after normalisation (lowercased, non-alphanumerics dropped), so
`Voltage_Rating`, `VoltageRating` and `Voltage Rating` are one key.

Kept, each because it describes the part and nothing about where it was drawn:
  value                        the electrical value (10K, 100NF, 26MHZ)
  parttype                     the class word (RESISTOR, CAPACITOR, IC)
  tolerance, dielectric        a passive's tolerance (1%) and dielectric (X7R)
  voltage and current ratings  what a reader needs to judge a part's derating
  height                       the part's height above the board
Not kept, although some look harmless: descriptions (they carry part-number
strings), timestamps and pin counts, and every part-number, supplier, library,
source-path and datasheet field.

A kept key can still carry a misfiled value, so a value that looks like a path,
a share, a URL, an address or a CAD file name is dropped too.

gen-layout-data.py applies it to every part it publishes; check-site.py checks
the published data against it.
"""

import re

KEEP = frozenset({
    "value",
    "parttype",
    "tolerance",
    "dielectric",
    "voltagerating", "voltageratingv", "ratingvoltage", "ratedvoltage",
    "voltage", "cvoltage",
    "currentrating", "ratedcurrent",
    "geometryheight", "heightlimit", "zheight",
})

VALUE_REJECT = re.compile(
    r"""(?x)
      [A-Za-z]:[\\/]          # a drive-letter path   C:\ , D:/
    | \\\\                    # a share               \\server\...
    | //[A-Za-z0-9_.-]+/      # //server/share
    | [a-zA-Z][a-zA-Z0-9+.-]*://   # any URL scheme
    | @[A-Za-z0-9.-]+\.[A-Za-z]{2,}   # an e-mail address
    | \.(?:olb|dsn|brd|pcb|dra|psm|schdoc|prjpcb|zip|rar|pdf)\b  # a CAD or document file
    """,
    re.IGNORECASE,
)


def key(k):
    """A property key in its comparison form."""
    return re.sub(r"[^a-z0-9]", "", k.lower())


def properties(props):
    """The publishable subset of one part's properties; the kept keys keep their spelling."""
    out = {}
    for k, v in props.items():
        if key(k) not in KEEP:
            continue
        if isinstance(v, str) and VALUE_REJECT.search(v):
            continue
        out[k] = v
    return out
