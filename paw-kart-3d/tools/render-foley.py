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
        latch(0.034 * i, 0.47)
    chime(0.034 * stage, [568, 758, 955][stage - 1], 0.27, 0.104)
take("release", 0.45)
latch(0.014, 0.8)
air(0.034, 0.35, 200, 2500, 0.60)
ring(0.02, 90, 0.085, 0.24, 110)
take("nitroReady", 0.48)
latch(0, 0.72)
latch(0.072, 0.55)
chime(0.083, 1260, 0.29, 0.14)
take("nitro", 1.15)
latch(0, 0.95)
air(0.019, 0.22, 2100, 5200, 0.43)
ring(0.047, 81, 0.17, 0.62, 90)
air(0.046, 0.95, 145, 1450, 0.85, 0.055)
air(0.15, 0.82, 780, 3650, 0.38, 0.18)
take("boost", 0.67)
ring(0.012, 101, 0.105, 0.53, 55)
air(0.012, 0.55, 325, 2400, 0.76, 0.045)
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
