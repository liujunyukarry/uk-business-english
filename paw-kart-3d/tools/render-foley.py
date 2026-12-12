"""Bake the game's mechanical one-shots and timing cues. Uses NumPy, SciPy and ffmpeg."""

from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt

RATE = 32000
rng = np.random.default_rng(212)
bank = []
markers = []


def take(name, length):
    global wave, t
    wave = np.zeros(round(RATE * length))
    t = np.arange(len(wave)) / RATE
    markers.append((name, sum(map(len, bank)) / RATE, length))
    bank.append(wave)


def ring(at, hz, decay, gain, bend=0):
    x = np.maximum(0, t - at)
    phase = 2 * np.pi * (hz * x + bend * 0.038 * (1 - np.exp(-x / 0.038)))
    wave[:] += gain * np.sin(phase) * np.exp(-x / decay) * np.minimum(x / 0.0018, 1)


def air(at, duration, low, high, gain, attack=0.008):
    noise = sosfilt(
        butter(2, [low, high], fs=RATE, btype="bandpass", output="sos"),
        rng.normal(0, 1, len(t)),
    )
    x = np.maximum(t - at, 0)
    wave[:] += gain * noise * np.minimum(x / attack, 1) * np.exp(-4 * x / duration)


def latch(at, weight=1):
    for hz, decay, level in [
        (428, 0.028, 0.33),
        (1103, 0.016, 0.18),
        (2290, 0.011, 0.09),
    ]:
        ring(at, hz, decay, level * weight)
    air(at, 0.035, 880, 5700, weight * 0.18, 0.001)


def chime(at, hz, weight, decay=0.16):
    for ratio, level, tail in [(1, 1, 1), (2.01, 0.32, 0.7), (3.89, 0.12, 0.33)]:
        ring(at, hz * ratio, decay * tail, weight * level)


def turbine(duration, pitch, lift, gain):
    # Build pressure over the first 85 ms. No impulse at ignition. The
    # descending air band and rising shaft pitch travel in opposite directions.
    x = np.minimum(t / duration, 1)
    envelope = np.sin(x * np.pi) ** 1.32 * np.exp(-1.28 * x)
    phase = 2 * np.pi * duration * (pitch * x + lift * (x * x - x * x * x / 3))
    wave[:] += (
        gain
        * envelope
        * (
            0.58 * np.sin(phase)
            + 0.31 * np.sin(phase * 2.01)
            + 0.10 * np.sin(phase * 4.025)
        )
    )
    for i, center in enumerate((2300, 1420, 880, 520, 300)):
        noise = sosfilt(
            butter(
                2, [center * 0.6, center * 1.5], fs=RATE, btype="bandpass", output="sos"
            ),
            rng.normal(0, 1, len(t)),
        )
        wave[:] += (
            gain * 1.5 * noise * envelope * np.exp(-(((x - i * 0.16) / 0.25) ** 2))
        )


take("tap", 0.20)
latch(0, 0.52)
take("tick", 0.29)
latch(0, 0.65)
chime(0.009, 740, 0.36, 0.074)
take("go", 0.78)
latch(0, 0.85)
chime(0.007, 988, 0.40)
chime(0.062, 1480, 0.22, 0.22)
take("driftStart", 0.32)
air(0, 0.15, 820, 2630, 0.65)
ring(0.012, 390, 0.045, 0.17, -140)
for stage in range(1, 4):
    take("drift" + str(stage), 0.43)
    for i in range(stage):
        latch(0.034 * i, 0.32)
    chime(0.034 * stage, [440, 554, 659][stage - 1], 0.215, 0.12)
take("release", 0.45)
latch(0.005, 0.46)
air(0.012, 0.42, 350, 2600, 0.52, 0.042)
turbine(0.44, 114, 153, 0.49)
take("nitroReady", 0.48)
latch(0, 0.44)
chime(0.012, 659, 0.20, 0.075)
chime(0.083, 880, 0.21, 0.125)
take("nitro", 1.15)
latch(0, 0.48)
air(0.006, 0.45, 1200, 4700, 0.56, 0.034)
air(0.039, 1.15, 120, 1360, 0.98, 0.114)
turbine(1.12, 82, 199, 0.72)
take("boost", 0.67)
air(0.012, 0.66, 325, 2400, 0.66, 0.055)
turbine(0.65, 93, 120, 0.54)
take("transform", 0.48)
latch(0.0, 0.55)
air(0.03, 0.25, 340, 1400, 0.31, 0.03)
latch(0.115, 0.70)
latch(0.212, 0.97)
ring(0.217, 210, 0.065, 0.25)
take("coin", 0.34)
chime(0, 1175, 0.24, 0.09)
chime(0.067, 1568, 0.20, 0.14)
take("pass", 0.28)
air(0, 0.19, 280, 1900, 0.32)
latch(0.035, 0.43)
take("bump", 0.35)
ring(0, 113, 0.075, 0.5, 58)
air(0.006, 0.16, 170, 1350, 0.50)
latch(0.045, 0.22)
take("wall", 0.53)
ring(0, 88, 0.09, 0.62, 65)
air(0, 0.27, 340, 2100, 0.76)
latch(0.032, 0.65)
ring(0.043, 498, 0.12, 0.13)
take("pickup", 0.68)
for i, gain in enumerate([0.38, 0.44, 0.54, 0.65]):
    latch([0.0, 0.08, 0.16, 0.26][i], gain)
chime(0.35, 1047, 0.27, 0.12)
# A three-note pit signal returns at the line, harmonised differently for a podium.
for name, notes in [
    ("lastLap", [67, 74, 76]),
    ("finish", [67, 74, 72]),
    ("podium", [67, 74, 76, 79, 84]),
]:
    take(name, 1.7)
    for i, n in enumerate(notes):
        hz = 440 * 2 ** ((n - 69) / 12)
        at = [0, 0.15, 0.365, 0.57, 0.81][i]
        chime(at, hz, 0.27, 0.22 if i + 1 < len(notes) else 0.48)
        ring(at, hz / 2, 0.16, 0.16)
    latch(0.002, 0.46)
# The spring catches, unloads its coil and breathes out. Ring and suspension
# are separate contacts so they can follow the physics at any approach speed.
take("spring", 0.54)
latch(0, 0.66)
air(0.024, 0.42, 370, 2050, 0.49, 0.044)
ring(0.012, 124, 0.067, 0.39, 105)
x = np.maximum(t - 0.024, 0)
freq = (
    178
    + 310 * (1 - np.exp(-x / 0.14))
    + 86 * np.sin(2 * np.pi * 14 * x) * np.exp(-x / 0.102)
)
coil = 2 * np.pi * np.cumsum(freq) / RATE
wave[:] += (
    (0.24 * np.sin(coil) + 0.078 * np.sin(2.04 * coil))
    * np.exp(-x / 0.116)
    * np.minimum(x / 0.008, 1)
)
take("ring", 0.53)
chime(0, 1174.66, 0.19, 0.088)
chime(0.056, 1760, 0.15, 0.108)
ring(0.056, 880, 0.127, 0.13)
air(0.012, 0.22, 3500, 6900, 0.095)
take("landing", 0.37)
for at, weight in [(0, 1), (0.053, 0.55)]:
    air(at, 0.18, 130, 820, 0.83 * weight, 0.003)
    ring(at, 79, 0.068, 0.40 * weight, 99)
    ring(at + 0.005, 172, 0.035, 0.21 * weight, 86)
latch(0.073, 0.29)
take("springJet", 0.61)
turbine(0.58, 210, 390, 0.45)
air(0.034, 0.55, 610, 2810, 0.62, 0.043)
for name, start, length in markers:
    print(f"  {name}: [{start:.3f}, {length}],")
for clip in bank:
    clip[:32] *= np.linspace(0, 1, 32)
    clip[-256:] *= np.linspace(1, 0, 256)
wave = np.concatenate(bank)
file = Path(__file__).resolve().parents[1] / "dist/assets/audio/pit-kit.mp3"
subprocess.run(
    [
        "ffmpeg",
        "-loglevel",
        "error",
        "-f",
        "f32le",
        "-ar",
        str(RATE),
        "-ac",
        "1",
        "-i",
        "pipe:0",
        "-af",
        "alimiter=limit=0.84:level=0:latency=1",
        "-codec:a",
        "libmp3lame",
        "-b:a",
        "96k",
        "-map_metadata",
        "-1",
        "-y",
        str(file),
    ],
    input=wave.astype("<f4").tobytes(),
    check=True,
)
