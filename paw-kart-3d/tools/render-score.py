"""Render Paw Kart's original score. Usage: python tools/render-score.py GeneralUser-GS.sf2
Needs NumPy, libfluidsynth 3 and ffmpeg. Only the mixed performances ship to the phone.
"""

import ctypes as C
from ctypes.util import find_library
from pathlib import Path
import random
import subprocess
import sys
import numpy as np

OUT = Path(__file__).resolve().parents[1] / "dist/assets/audio"
RATE = 44100
# Each line is an eight-bar head. Each note specifies sixteenth, chromatic
# interval from tonic, and length. Silences between phrases are intentional.
# Key, tempo, lead/comp/bass/answer programs, swing, chord chart, melody.
SCORES = {
    "menu": (
        62,
        100,
        (4, 26, 32, 11),
        0.16,
        "0M 7d 4m 9d 2m 7d 0M 7d",
        "2:4:3 6:7:2 9:9:4|2:7:2 5:4:3 12:2:2|0:7:5 8:11:2 11:9:3|2:8:4 9:4:3|0:5:2 3:9:2 6:12:5|3:11:2 6:9:2 9:5:4|0:4:6 10:2:2 13:0:2|0:2:4 10:-1:2",
    ),
    "meadow": (
        60,
        146,
        (56, 25, 32, 66),
        0.13,
        "0M 5M 2m 7d 0M 9m 2m 7d",
        "0:7:3 5:9:2 8:12:4 14:9:1|0:5:5 9:4:2 12:2:2|2:5:2 5:9:3 10:7:4|0:2:5 12:5:2|0:7:3 5:9:2 8:16:4|2:12:4 9:9:3|0:5:3 4:4:2 8:2:4|0:-1:4 9:2:2 12:5:2",
    ),
    "candy": (
        65,
        126,
        (114, 27, 33, 12),
        0.02,
        "0M 2m 5M 7d 9m 2m 7d 0M",
        "0:4:2 3:7:2 6:9:4 12:7:2|2:5:3 8:2:2 11:5:3|0:9:3 6:12:3 12:14:2|1:11:5 11:7:2|0:12:3 4:9:2 7:7:3|1:5:3 7:2:2 10:5:2|0:11:3 6:9:3 12:5:2|0:4:5 10:0:2",
    ),
    "starlight": (
        57,
        128,
        (89, 4, 38, 11),
        0.015,
        "0m 8M 3M 10d 5m 8M 3M 7d",
        "0:7:7 10:10:2 13:12:2|0:15:6 12:12:2|2:10:5 10:7:3|3:5:7|0:8:6 10:12:2 14:15:2|1:19:6 11:15:2|0:10:4 6:7:3 12:3:2|0:2:6 12:-1:2",
    ),
    "snow": (
        63,
        136,
        (10, 46, 32, 45),
        0.055,
        "0M 4m 5M 7d 9m 2m 5M 7d",
        "0:12:2 3:16:2 6:14:3 11:7:3|1:11:6 11:7:2|0:9:3 4:12:2 8:17:4|2:14:5 12:11:2|0:16:3 5:12:2 8:9:4|2:5:4 10:9:3|0:12:3 4:9:2 8:5:5|2:2:4 10:7:2",
    ),
    "desert": (
        62,
        130,
        (25, 15, 32, 71),
        0.045,
        "0d 1M 0d 7m 5m 1M 7m 0d",
        "0:0:2 3:1:1 4:4:3 9:7:4|0:8:3 4:5:3 11:1:2|0:4:5 8:1:2 11:0:2|3:-2:5 12:2:2|0:5:3 4:8:2 7:12:4|0:13:4 7:8:2 11:5:3|0:7:3 4:5:2 8:2:3|0:4:3 5:1:2 8:0:5",
    ),
    "harbour": (
        58,
        116,
        (66, 7, 33, 59),
        0.105,
        "0m 0m 5m 7d 8M 5m 7d 0m",
        "3:0:2 6:3:1 8:5:2 11:7:3|2:10:3 7:7:2 13:3:2|1:5:2 4:8:4 12:10:2|1:11:5 11:7:2|0:12:3 5:10:1 7:8:3|2:5:3 9:3:2|0:2:2 3:5:2 6:11:3|2:7:3 8:3:2 11:0:3",
    ),
    "grove": (
        62,
        110,
        (73, 107, 32, 12),
        0.075,
        "0M 9m 5M 0M 2m 5M 7d 0M",
        "2:2:2 5:7:5 13:9:2|0:12:6 10:9:3|2:7:3 7:5:2 11:2:3|0:4:7|0:2:3 5:5:2 8:9:5|2:12:5 11:9:2|1:7:3 6:2:5|0:0:7 13:2:2",
    ),
    "citadel": (
        60,
        152,
        (60, 48, 43, 56),
        0.025,
        "0m 8M 5m 7d 3M 8M 5m 7d",
        "0:0:4 6:7:3 12:10:3|0:8:5 8:3:4|0:5:3 5:8:2 8:12:4|0:11:7 12:7:2|0:15:4 6:10:3 12:7:2|0:8:4 6:12:4|0:5:3 4:8:3 10:7:3|0:2:4 8:-1:5",
    ),
    "orbit": (
        60,
        142,
        (90, 50, 38, 10),
        0.0,
        "5M 7d 9m 0M 5M 2m 7d 7d",
        "0:9:6 8:12:3 12:16:3|0:14:7 11:11:2 14:7:2|0:9:5 6:12:3 10:16:3 14:19:2|0:16:9 12:12:3|0:17:5 8:16:3 12:12:3|0:14:6 8:9:6|0:11:4 6:7:2 10:14:4|0:11:6 8:7:2 11:9:1 13:11:2",
    ),
    "mine": (
        62,
        148,
        (105, 25, 32, 40),
        0.20,
        "0m 0m 5m 7d 0m 3M 5m 7d",
        "0:0:2 3:3:1 4:7:2 7:7:1 8:10:2 12:7:2|0:12:4 6:10:2 8:7:3 14:3:1|0:5:2 3:8:1 4:12:3 10:8:2 12:5:2|0:7:3 6:11:3 10:7:4|0:0:2 3:3:1 4:7:2 7:7:1 8:12:2 12:10:2|0:15:4 6:10:2 8:7:4|0:5:2 3:8:1 4:12:3 8:8:3 12:5:3|0:7:2 3:11:1 4:14:3 8:11:2 12:2:2",
    ),
    "reef": (
        60,
        124,
        (11, 4, 33, 73),
        0.085,
        "0M 9m 2m 7d 4m 9m 2m 7d",
        "2:4:2 5:7:3 10:11:2 13:12:3|3:9:3 8:4:5|2:5:2 5:9:3 10:12:2 13:14:3|3:11:3 9:7:4|2:7:2 5:11:3 10:14:2 13:16:3|3:12:2 6:9:3 11:4:3|0:5:3 6:9:2 9:12:3 14:14:2|0:11:4 7:7:2 10:5:2 13:2:2",
    ),
}
# The bridge is passed between the two soloists, rather than doubling the head.
# Each phrase uses the same notation as the head above.
BRIDGES = {
    "menu": "0:11:2 3:9:2 6:7:4 14:4:1|0:5:6 9:2:3|2:4:2 5:7:2 8:11:3 13:14:2|0:13:5 7:9:3 12:7:2|0:5:5 7:4:1 8:2:3|0:2:2 4:5:2 7:7:3 12:11:2|0:9:4 7:7:3 11:4:2|2:5:3 8:2:3 14:-1:1",
    "meadow": "2:16:2 5:14:2 8:12:3|0:9:3 6:12:3 10:9:1 12:5:2|3:5:2 6:9:2 9:12:5|0:11:4 6:7:2 9:5:2 12:2:2|2:4:2 6:7:4 12:11:3|0:12:2 3:11:2 6:9:2 10:7:4|0:5:3 6:9:4 12:12:2|0:11:4 6:7:2 11:5:1 13:2:2",
    "candy": "0:12:2 6:16:2 9:14:2 12:12:2|2:9:3 6:5:2 9:2:4|0:5:2 3:9:2 6:12:3 11:9:2|0:7:5 9:11:3|2:9:3 6:7:2 10:4:4|0:5:2 3:4:2 6:2:4|2:2:2 6:5:2 9:7:2 12:11:2|0:12:6 10:7:2 13:4:2",
    "starlight": "0:12:11 13:15:2|0:12:5 9:8:6|3:7:4 9:10:6|0:14:7 11:10:2 14:7:2|0:5:5 7:8:2 10:12:4|2:15:7 13:12:2|0:10:5 7:7:2 11:3:3|0:2:4 6:5:2 9:7:3 13:11:2",
    "snow": "0:16:5 8:19:3 13:16:2|0:14:3 6:11:4 12:7:2|0:9:6 8:5:3 12:9:2|0:11:4 6:14:6|1:12:3 5:9:2 8:4:4|2:5:3 6:9:2 10:12:4|0:9:5 8:5:2 11:4:3|0:2:6 11:7:2 14:11:1",
    "desert": "0:12:4 7:10:2 10:7:4|0:8:2 3:7:1 4:5:4 11:1:2|2:4:3 6:7:2 10:10:3|0:10:4 6:7:3 11:5:2|0:8:4 6:7:2 9:5:4|0:5:3 5:8:2 8:13:4|0:14:3 5:10:2 8:7:5|1:4:3 6:1:1 7:0:5",
    "harbour": "0:12:4 7:10:2 11:7:3|1:3:2 5:7:4 11:10:2|0:12:4 7:8:2 10:5:3|0:2:4 6:5:2 9:11:5|1:12:2 4:15:2 7:12:4|0:8:4 6:5:2 9:3:4|0:2:4 7:5:2 11:7:2 14:11:2|0:12:4 8:7:2 11:3:3",
    "grove": "0:7:7 9:9:2 13:12:2|0:16:5 7:12:6|0:9:6 10:5:2 13:9:2|1:7:8 13:4:2|0:5:4 6:9:2 9:12:5|1:9:4 8:5:3|0:7:2 3:5:2 6:2:5 13:-1:2|0:0:9",
    "citadel": "0:12:6 8:10:3 12:7:3|0:8:3 4:12:3 8:15:5|0:17:3 4:12:3 10:8:3|0:7:6 8:11:6|0:15:3 4:10:2 7:7:4 12:10:2|0:12:6 8:8:5|2:5:2 6:8:3 10:12:5|0:11:5 6:7:3 10:5:2 13:2:2",
    "orbit": "2:12:3 6:17:6 13:16:2|0:14:5 7:11:3 12:7:2|2:9:2 6:12:3 10:16:5|0:19:9 11:16:4|0:12:4 6:9:5 13:5:2|0:9:4 6:12:4 12:14:3|0:17:7 9:14:3|0:11:5 7:7:3 12:5:3",
    "mine": "0:12:5 6:10:2 9:7:4|0:3:4 6:0:3 12:3:2|0:5:6 7:8:2 11:12:4|0:11:4 5:7:2 8:2:4 13:7:2|0:12:3 5:15:3 8:12:5|0:10:5 6:7:6|0:8:4 6:5:2 8:12:5|0:11:2 3:7:2 6:5:2 8:2:3 12:-1:3",
    "reef": "0:16:5 7:14:2 10:12:4|0:9:3 4:7:2 8:4:4|1:5:4 7:9:3 11:12:4|2:14:4 8:11:5|0:7:3 4:11:2 7:14:5|0:12:6 9:9:5|1:5:3 5:9:3 9:12:4|0:11:5 8:7:4 14:2:2",
}
# Bass figures (sixteenth, semitones, gate). None walks into the next root.
BASS = {
    "menu": [(0, 0, 5), (7, 7, 1.5), (10, 12, 2), (14, None, 1.6)],
    "meadow": [(0, 0, 3), (4, 7, 2), (7, 12, 1), (10, 7, 2), (14, None, 1.6)],
    "candy": [(0, 0, 3), (6, 12, 1.5), (10, 7, 2), (13, 12, 1)],
    "starlight": [(2, 0, 1.7), (6, 12, 1.7), (10, 0, 1.7), (14, 7, 1.7)],
    "snow": [(0, 0, 5), (8, 7, 2.5), (11, 12, 2), (14, None, 1.6)],
    "desert": [(0, 0, 2.5), (3, 7, 2), (8, 12, 2), (11, 7, 3)],
    "harbour": [(0, 0, 3.5), (4, 7, 3.3), (8, 12, 3.5), (12, None, 3.2)],
    "grove": [(0, 0, 6.7), (9, 7, 4.2)],
    "citadel": [(0, 0, 4.5), (6, 0, 1.6), (8, 12, 3), (12, 7, 2.8)],
    "orbit": [(0, 0, 3.5), (5, 12, 2), (8, 0, 3), (12, 7, 1.8), (14, 12, 1.6)],
    "mine": [(0, 0, 3.1), (4, 12, 2), (8, 7, 3.1), (12, 12, 1.7), (14, None, 1)],
    "reef": [(0, 0, 4.6), (6, 7, 1.4), (8, 7, 4.6), (14, 12, 1.5)],
}
# Kick placements, characteristic percussion voice and comp figures per ensemble.
GROOVES = {
    "menu": ([0, 10], 37, [2, 9, 14]),
    "meadow": ([0, 7, 10], 38, [2, 6, 10, 14]),
    "candy": ([0, 6, 10], 64, [3, 6, 11, 14]),
    "starlight": ([0, 4, 8, 12], 39, [0, 10]),
    "snow": ([0, 8, 11], 54, [0, 6, 10]),
    "desert": ([0, 3, 10], 63, [0, 7, 12]),
    "harbour": ([0, 6, 10, 15], 40, [1, 6, 11, 14]),
    "grove": ([0, 9], 76, [0, 7, 12]),
    "citadel": ([0, 6, 12], 47, [0, 6, 12]),
    "orbit": ([0, 4, 8, 12], 46, [2, 10]),
    "mine": ([0, 6, 8, 11], 56, [2, 6, 10, 14]),
    "reef": ([0, 6, 8, 14], 64, [0, 3, 7, 10, 14]),
}
# The second lap moves to a different eight-bar progression with its own
# melody and an answering voice. A third instrument colours the reprise.
# (second lead, backing texture, rhythm instrument), chord chart, melody.
CHASE = {
    "menu": (
        (65, 48, 26),
        "5M 4m 3d 2m 5M 7d 2m 7d",
        "1:9:4 7:12:2 10:16:4|1:14:3 6:11:2 10:7:4|0:7:2 4:10:3 9:7:3 13:3:2|2:5:5 9:4:2 12:2:3|1:9:2 4:12:2 7:16:5|0:17:5 7:14:3 11:11:3|1:9:3 6:5:3 11:2:3|0:5:4 6:2:2 11:-1:3",
    ),
    "meadow": (
        (65, 61, 4),
        "5M 7d 4m 9m 2m 5M 7d 7d",
        "0:9:3 4:12:2 7:16:2 10:17:5|2:14:3 6:11:3 10:7:3|0:7:2 4:11:2 7:14:2 10:16:5|2:12:2 5:9:5 12:4:2|0:5:2 3:9:3 7:12:5 13:14:2|0:17:4 7:16:2 11:12:3|0:11:3 6:7:3 10:5:3|0:2:3 4:5:2 7:7:2 10:11:3",
    ),
    "candy": (
        (73, 48, 4),
        "9m 4m 2m 7d 5M 4m 2m 7d",
        "2:12:2 5:9:2 8:4:4 13:7:2|0:11:3 5:7:2 8:4:3|2:5:2 5:7:2 8:9:4 13:12:2|0:11:5 9:7:3|2:9:2 5:12:2 8:16:2 11:17:3|0:14:4 7:11:3 12:7:2|0:5:4 6:2:2 10:9:4|0:7:6 10:5:2 13:2:2",
    ),
    "starlight": (
        (81, 89, 10),
        "8M 10d 7m 0m 8M 5m 2m 7d",
        "0:12:8 10:15:2 13:19:3|0:17:6 9:14:4|0:10:4 7:14:2 10:17:5|0:19:7 10:15:4|0:12:3 6:15:3 10:19:5|2:17:5 10:12:4|0:9:4 5:12:3 10:14:4|0:11:6 9:7:3 13:2:2",
    ),
    "snow": (
        (45, 49, 8),
        "2m 7d 0M 9m 5M 4m 2m 7d",
        "0:5:2 3:9:2 6:12:5 13:14:2|0:11:3 5:7:2 8:5:4|0:4:2 3:7:2 6:11:2 9:12:5|0:9:4 6:4:3 11:7:2|0:9:5 6:12:2 10:17:3 14:16:2|0:14:5 8:11:2 12:7:2|0:5:3 6:9:3 10:12:4|0:11:3 5:7:2 8:5:2 11:2:2",
    ),
    "desert": (
        (71, 48, 46),
        "5m 1M 7m 0d 5m 1M 0d 0d",
        "0:12:4 6:8:1 7:7:2 10:5:4|0:8:4 5:5:2 8:1:3 13:5:2|0:7:3 5:10:2 8:14:5|0:13:1 1:12:6 10:7:3|0:8:3 4:12:4 11:17:3|0:13:5 6:12:2 9:8:4|0:7:2 3:4:3 7:1:3 11:0:3|1:1:1 2:4:4 8:7:3 13:1:2",
    ),
    "harbour": (
        (57, 61, 26),
        "8M 10d 3M 0m 5m 5m 7d 7d",
        "0:8:2 3:12:2 6:15:4 12:12:2|1:14:2 4:10:2 9:5:5|0:7:2 3:10:2 6:15:4 12:10:2|1:12:3 6:7:2 10:3:4|0:5:3 5:8:1 7:12:3 11:15:3|0:17:4 6:12:3 11:8:3|2:11:2 6:7:2 9:5:4|0:2:5 7:-1:3 12:2:2",
    ),
    "grove": (
        (107, 48, 46),
        "5M 0M 2m 9m 5M 0M 2m 7d",
        "1:9:2 4:12:6 12:9:2|0:7:4 6:4:2 10:0:4|2:2:3 6:5:2 9:9:5|0:12:5 6:9:2 10:4:4|2:5:2 5:9:3 10:12:3 14:16:1|0:19:6 9:16:2 12:12:2|0:9:4 5:5:3 10:2:4|0:7:8 12:2:2",
    ),
    "citadel": (
        (56, 48, 45),
        "8M 3M 10d 0m 5m 8M 7d 7d",
        "0:8:3 4:12:2 8:15:6|0:19:3 5:15:3 10:10:4|0:14:4 6:10:2 9:5:5|0:7:6 10:12:4|0:17:3 4:12:2 7:8:3 12:12:2|0:15:5 6:12:4 12:8:3|0:11:3 4:14:3 8:17:5|0:14:4 6:11:3 10:7:4",
    ),
    "orbit": (
        (81, 50, 98),
        "9m 7d 5M 4m 2m 9m 5M 7d",
        "0:9:2 3:12:2 6:16:4 12:19:3|0:17:6 9:14:4|0:12:2 3:9:2 6:5:4 12:9:3|0:7:5 7:11:2 10:14:4|0:17:2 3:14:2 6:12:4 12:9:3|0:16:6 8:12:5|0:9:4 6:12:2 9:16:4|0:14:3 5:11:2 8:7:4 13:5:2",
    ),
    "mine": (
        (40, 21, 105),
        "3M 10d 5m 0m 3M 5m 7d 7d",
        "0:3:3 4:7:2 7:10:3 12:15:3|0:14:4 6:10:2 9:5:4|0:5:2 3:8:2 6:12:2 8:15:3 12:12:2|0:10:3 5:7:2 9:3:4|0:7:2 3:10:2 6:15:5 13:10:2|0:8:2 4:12:3 8:17:5|0:14:3 4:11:2 7:7:2 10:5:3|0:2:4 6:5:2 8:7:2 11:11:3",
    ),
    "reef": (
        (73, 89, 12),
        "5M 4m 2m 7d 9m 4m 5M 7d",
        "0:12:4 6:9:2 9:5:4|2:7:3 6:11:2 10:14:3 14:16:2|0:17:4 6:14:3 10:9:4|1:11:2 5:7:3 9:5:4|0:4:2 3:7:2 6:9:3 11:12:3|2:11:4 9:7:4|0:9:3 5:12:3 10:16:4|0:14:3 6:11:2 9:7:4",
    ),
}

CHORDS = {"M": (0, 4, 7, 11), "m": (0, 3, 7, 10), "d": (0, 4, 7, 10)}

fluid = C.CDLL(find_library("fluidsynth"))
ptr, integer, string = C.c_void_p, C.c_int, C.c_char_p


def bind(name, result, *args):
    fn = getattr(fluid, name)
    fn.restype, fn.argtypes = result, args
    return fn


settings = bind("new_fluid_settings", ptr)()
bind("fluid_settings_setnum", integer, ptr, string, C.c_double)(
    settings, b"synth.sample-rate", RATE
)
bind("fluid_settings_setnum", integer, ptr, string, C.c_double)(
    settings, b"synth.gain", 0.65
)
synth = bind("new_fluid_synth", ptr, ptr)(settings)
bank = bind("fluid_synth_sfload", integer, ptr, string, integer)(
    synth, sys.argv[1].encode(), 1
)
if bank < 0:
    raise SystemExit("Cannot load SoundFont")
program = bind(
    "fluid_synth_program_select", integer, ptr, integer, integer, integer, integer
)
note_on = bind("fluid_synth_noteon", integer, ptr, integer, integer, integer)
note_off = bind("fluid_synth_noteoff", integer, ptr, integer, integer)
control = bind("fluid_synth_cc", integer, ptr, integer, integer, integer)
render = bind(
    "fluid_synth_write_float",
    integer,
    ptr,
    integer,
    ptr,
    integer,
    integer,
    ptr,
    integer,
    integer,
)
reset = bind("fluid_synth_system_reset", integer, ptr)


def performance(name):
    key, tempo, voices, swing, chart, head = SCORES[name]
    extra, turn, answer = CHASE[name]

    def harmony(text):
        seq = [(int(c[:-1]), CHORDS[c[-1]]) for c in text.split()]
        assert len(seq) == 8
        return seq

    def notes(text):
        seq = [
            [tuple(map(int, n.split(":"))) for n in bar.split()]
            for bar in text.split("|")
        ]
        assert len(seq) == 8 and all(
            0 <= at < 16 and d > 0 for line in seq for at, _, d in line
        )
        return seq

    home, away = harmony(chart), harmony(turn)
    melody, bridge, chase = map(notes, [head, BRIDGES[name], answer])
    rng = random.Random(name)
    step = 60 / tempo / 4
    bars = 24 if name == "menu" else 48
    events = []
    reset(synth)
    for ch, (voice, pan, volume) in enumerate(
        zip(
            voices + extra,
            (58, 85, 64, 37, 69, 47, 93),
            (98, 75, 103, 79, 83 if extra[0] == 81 else 96, 65, 75),
        )
    ):
        program(synth, ch, bank, 0, voice)
        for cc, value in [(10, pan), (7, volume), (91, 33 if ch != 2 else 10), (93, 7)]:
            control(synth, ch, cc, value)
    program(synth, 9, bank, 128, 0)
    control(synth, 9, 7, 91)
    kicks, accent, accents = GROOVES[name]
    for bar in range(-1, bars):
        idx = bar % 8
        # Three separately loopable movements. A new tune and harmony on lap two,
        # then a full ensemble reprise with responses and a double-time top line.
        lift = bar >= 32
        pursuit = 16 <= bar < 24 or bar >= 40
        middle = 8 <= bar < 16 or 24 <= bar < 32 or bar == -1
        chords = away if pursuit else home
        root, voicing = chords[idx]

        def hit(ch, pitch, start, length, velocity):
            # Backbeat sits slightly behind the bass. Keep the grid stable at bar edges.
            time = (bar + 1) * 16 + start + (swing if start % 4 == 2 else 0)
            attack = max(
                0,
                int(
                    (
                        time * step
                        + (0.009 if ch == 1 else 0)
                        + rng.uniform(-0.006, 0.006)
                    )
                    * RATE
                ),
            )
            end = attack + int(length * step * RATE)
            events.extend(
                [
                    (
                        attack,
                        1,
                        ch,
                        pitch,
                        min(123, max(12, velocity + rng.randint(-4, 4))),
                    ),
                    (end, 0, ch, pitch, 0),
                ]
            )

        line = chase[idx] if pursuit else bridge[idx] if middle else melody[idx]
        if pursuit:
            soloist = 0 if lift and idx % 4 < 2 else 4
        elif bar >= 24 and middle:
            soloist = 4 if idx in (0, 3, 4, 7) else 3
        else:
            soloist = 3 if middle and idx in (0, 1, 4, 5) else 0
        # The backing players breathe between changes. Keep the melody in the
        # middle so a phone speaker still carries it when summed to mono.
        if (idx in (0, 2, 5, 6) or bar >= 16) and not (middle and idx == 3):
            for tone in (1, 3):
                hit(
                    5,
                    key - 12 + root + voicing[tone],
                    0.18,
                    13 if idx % 2 == 0 else 8,
                    58 if lift else 49,
                )
        if bar >= 16 or middle:
            pattern = (
                [(2, 1), (5, 2), (7, 3), (10, 2), (12, 1), (14, 2), (15, 3)]
                if lift
                else [(3, 2), (6, 1), (10, 2), (14, 3)]
                if pursuit or bar >= 24
                else [(6, 2), (14, 3)]
            )
            for beat, tone in pattern:
                hit(
                    6,
                    key - 12 + root + voicing[tone],
                    beat,
                    0.88 if lift else 1.36,
                    (74 if beat % 2 else 62) - (12 if name == "menu" else 0),
                )
        for at, interval, duration in line:
            hit(
                soloist,
                key + interval,
                at,
                duration * (0.85 if lift else 0.94),
                79 + (9 if at < 4 else 0) + (5 if lift else 0) + (6 if soloist else 0),
            )
        if lift:
            # Short brass / mallet responses leave the head exposed on the downbeat.
            for beat, tone in (
                [(6, 2), (10, 1), (14, 0)] if idx % 2 else [(8, 1), (14, 2)]
            ):
                hit(3, key + root + voicing[tone], beat, 1.65, 76)
        bass = key - 24 + root
        for at, offset, duration in BASS[name]:
            if offset is None:
                offset = chords[(idx + 1) % 8][0] - root - 1
            if middle and idx == 3 and at >= 8:
                continue
            hit(2, bass + offset, at, duration, 88 if at == 0 else 76)
        if idx in (1, 5) and (lift or pursuit):
            hit(9, 38, 3.15, 0.5, 37)
            hit(9, 38, 9.12, 0.5, 44)
        if lift and idx in (3, 7):
            hit(9, 38, 11, 0.6, 58)
            hit(9, 38, 13, 0.6, 71)
        for beat in accents:
            for j, interval in enumerate(voicing[1:]):
                hit(
                    1,
                    key - 12 + root + interval,
                    beat + j * 0.09,
                    4.6 if name in ("starlight", "grove", "citadel", "orbit") else 1.65,
                    65 + (8 if beat == accents[0] else 0),
                )
        if middle and idx == 3:
            continue
        for beat in sorted(set(kicks) | ({8} if lift else set())):
            hit(9, 36, beat, 1, (96 if beat == 0 else 80) + (5 if lift else 0))
        for beat in (4, 12):
            hit(
                9,
                37 if name in ("menu", "grove", "snow", "reef") else 38,
                beat + 0.07,
                1,
                78 if beat == 4 else 87,
            )
        for beat in range(0, 16, 2):
            if name == "grove" and beat % 4 == 0:
                continue
            hit(
                9,
                42 if name not in ("desert", "grove", "candy", "reef") else 82,
                beat,
                1,
                (48 if beat % 4 == 0 else 65) + (5 if lift else 0),
            )
        if (pursuit or lift) and name != "menu":
            for beat in (5, 11, 15) if idx % 2 else (7, 13):
                hit(9, 42, beat, 0.65, 42 if not lift else 53)
        if idx % 2 or lift:
            for beat in [3, 10, 14] if lift else [7, 14]:
                hit(9, accent, beat, 1.3, 60 if not lift else 76)
        if idx == 7:
            for beat, drum in [(10, 45), (12, 47), (14, 43), (15, 41)]:
                hit(9, drum, beat, 0.9, 64 + beat)
        if lift and idx in (0, 4):
            hit(9, 49, 0, 3.5, 85)
    total = round((bars + 1) * 16 * step * RATE)
    wave = np.zeros((total, 2), dtype=np.float32)
    cursor = 0

    def advance(end):
        nonlocal cursor
        if end > cursor:
            address = wave.ctypes.data + cursor * 8
            render(synth, end - cursor, address, 0, 2, address, 1, 2)
            cursor = end

    for frame, on, ch, pitch, velocity in sorted(events):
        if frame >= total:
            break
        advance(frame)
        if on:
            note_on(synth, ch, pitch, velocity)
        else:
            note_off(synth, ch, pitch)
    advance(total)
    wave = wave[round(16 * step * RATE) :]
    # Round off both sides of *each* loop, including the internal cuts.
    fade = np.sin(np.linspace(0, np.pi / 2, 160, dtype=np.float32)[:, None]) ** 2
    cuts = [0, bars] if name == "menu" else [0, 16, 32, bars]
    for cut in cuts:
        frame = round(16 * step * RATE * cut) if cut != bars else len(wave)
        if frame > 0:
            wave[frame - 160 : frame] *= 1 - fade
        if frame < len(wave):
            wave[frame : frame + 160] *= fade
    raw = wave.tobytes()
    args = [
        "ffmpeg",
        "-hide_banner",
        "-f",
        "f32le",
        "-ar",
        str(RATE),
        "-ac",
        "2",
        "-i",
        "pipe:0",
    ]
    import re

    meter = subprocess.run(
        args + ["-af", "ebur128=peak=true", "-f", "null", "-"],
        input=raw,
        stderr=subprocess.PIPE,
        check=True,
    ).stderr.decode()
    loud = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", meter)[-1])
    gain = -16.5 - loud
    subprocess.run(
        args
        + [
            "-loglevel",
            "error",
            "-af",
            f"volume={gain:.2f}dB,alimiter=limit=0.84:level=0:latency=1",
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "112k",
            "-map_metadata",
            "-1",
            "-y",
            str(OUT / (name + ".mp3")),
        ],
        input=raw,
        check=True,
    )
    print(name, tempo, round(len(wave) / RATE, 2), "seconds", flush=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for song in sys.argv[2:] or SCORES:
        performance(song)
