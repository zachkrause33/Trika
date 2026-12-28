#!/usr/bin/env python3
"""Synthesize original background music beds for the Trika clips.

Everything here is generated from scratch, so the result is original audio:
no licensing exposure and safe for TikTok auto-publish (which only permits
original sound).
"""
import numpy as np
import wave
import sys

import os as _os
WORK = _os.environ.get("WORK", "/home/claude/social-work")

SR = 44100


def midi(n):
    return 440.0 * (2.0 ** ((n - 69) / 12.0))


def pluck(freq, dur, harmonics, decay, amp=1.0, detune=0.0):
    """A struck-tone voice: fast attack, exponential decay, few harmonics.

    Reads as marimba / kalimba / music box depending on decay + harmonic mix.
    """
    n = max(1, int(dur * SR))
    t = np.arange(n) / SR
    w = np.zeros(n)
    for h, a in harmonics:
        f = freq * h
        if detune:
            w += a * 0.5 * np.sin(2 * np.pi * f * (1 + detune) * t)
            w += a * 0.5 * np.sin(2 * np.pi * f * (1 - detune) * t)
        else:
            w += a * np.sin(2 * np.pi * f * t)
    w *= np.exp(-t / decay)
    atk = min(n, int(0.004 * SR))
    if atk > 1:
        w[:atk] *= np.linspace(0.0, 1.0, atk)
    return amp * w


def kick(dur=0.20, amp=0.52):
    n = int(dur * SR)
    t = np.arange(n) / SR
    # pitch sweep 110 -> 45 Hz
    f = 110 * np.exp(-t / 0.035) + 45
    phase = 2 * np.pi * np.cumsum(f) / SR
    w = np.sin(phase) * np.exp(-t / 0.085)
    return amp * w


def noise_band(dur, lo, hi, decay, amp, seed, attack=0.0015):
    """Band-limited noise burst via FFT mask.

    A proper bandpass matters here: a difference-filter high-pass leaves
    energy across the whole spectrum, which masks the melody and reads as
    hiss rather than percussion.
    """
    n = max(8, int(dur * SR))
    rng = np.random.default_rng(seed)
    w = rng.standard_normal(n)
    W = np.fft.rfft(w)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    mask = np.zeros_like(freqs)
    inside = (freqs >= lo) & (freqs <= hi)
    mask[inside] = 1.0
    # taper the band edges so the burst isn't ringy
    edge = max(1, int(0.12 * inside.sum()))
    idx = np.flatnonzero(inside)
    if idx.size > 2 * edge:
        mask[idx[:edge]] = np.linspace(0, 1, edge)
        mask[idx[-edge:]] = np.linspace(1, 0, edge)
    w = np.fft.irfft(W * mask, n)
    t = np.arange(n) / SR
    w *= np.exp(-t / decay)
    a = max(1, int(attack * SR))
    w[:a] *= np.linspace(0, 1, a)
    peak = np.max(np.abs(w)) or 1.0
    return amp * w / peak


def hat(dur=0.055, amp=0.16, seed=0):
    return noise_band(dur, 7000, 12500, 0.013, amp, seed)


def shaker(dur=0.085, amp=0.10, seed=0):
    return noise_band(dur, 4000, 9000, 0.028, amp, seed, attack=0.004)


def add(buf, sig, at):
    i = int(at * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[: j - i]


# Voice presets
MARIMBA = [(1, 1.0), (2, 0.34), (3, 0.11), (4, 0.045)]
BELL = [(1, 1.0), (2, 0.5), (3, 0.22), (4.2, 0.10), (5.4, 0.05)]
BASS = [(1, 1.0), (2, 0.22), (3, 0.06)]


TRACKS = {
    # name: bpm, chords (root-position midi triads), feel
    "01_trika": dict(
        bpm=120,
        bars=[[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]],  # C G Am F
        subdiv=2,          # eighths
        lead=MARIMBA, lead_decay=0.40, lead_amp=0.36,
        octave=12,
        kick_beats=[0, 2], hat_subdiv=2, hat_amp=0.055,
        bass_beats=[0, 2],
        swing=0.0,
    ),
    "02_blitz": dict(
        bpm=138,
        bars=[[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]],  # Am F C G
        subdiv=4,          # sixteenths - driving
        lead=MARIMBA, lead_decay=0.22, lead_amp=0.30,
        octave=12,
        kick_beats=[0, 1, 2, 3], hat_subdiv=2, hat_amp=0.075,
        bass_beats=[0, 2],
        swing=0.0,
    ),
    "03_precision": dict(
        bpm=108,
        bars=[[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]],  # C Am F G
        subdiv=2,
        lead=BELL, lead_decay=0.70, lead_amp=0.32,
        octave=12,
        kick_beats=[0], hat_subdiv=0, hat_amp=0.0,
        bass_beats=[0],
        swing=0.0,
    ),
    "04_survival": dict(
        bpm=132,
        bars=[[57, 60, 64], [57, 60, 64], [53, 57, 60], [55, 59, 62]],  # Am Am F G
        subdiv=2,
        lead=MARIMBA, lead_decay=0.30, lead_amp=0.34,
        octave=12,
        kick_beats=[0, 2], hat_subdiv=2, hat_amp=0.065,
        bass_beats=[0, 2],
        swing=0.0,
    ),
}


def render(spec, seconds):
    bpm = spec["bpm"]
    beat = 60.0 / bpm
    barlen = 4 * beat
    total = seconds + 2.0
    n = int(total * SR)
    buf = np.zeros(n)

    bars = spec["bars"]
    nbars = int(np.ceil(total / barlen)) + 1

    for b in range(nbars):
        t0 = b * barlen
        chord = bars[b % len(bars)]
        root = chord[0]

        # --- arpeggio ---
        sd = spec["subdiv"]
        steps = 4 * sd
        # up-down pattern across two octaves for a little movement
        shape = chord + [chord[0] + spec["octave"], chord[1] + spec["octave"]]
        pattern = shape + shape[-2:0:-1]
        for s in range(steps):
            note = pattern[s % len(pattern)]
            # every other bar, lift the top for variation
            if (b // len(bars)) % 2 == 1 and s % 4 == 0:
                note += 12
            at = t0 + s * (beat / sd)
            dur = min(1.4, (beat / sd) * 6)
            amp = spec["lead_amp"] * (1.0 if s % sd == 0 else 0.62)
            add(buf, pluck(midi(note), dur, spec["lead"],
                           spec["lead_decay"], amp, detune=0.0012), at)

        # --- bass ---
        for kb in spec["bass_beats"]:
            add(buf, pluck(midi(root - 24), beat * 1.6, BASS, 0.55, 0.34), t0 + kb * beat)

        # --- drums ---
        for kb in spec["kick_beats"]:
            add(buf, kick(), t0 + kb * beat)
        if spec["hat_subdiv"]:
            hs = spec["hat_subdiv"]
            for s in range(4 * hs):
                at = t0 + s * (beat / hs)
                if s % 2 == 0:
                    add(buf, shaker(amp=spec["hat_amp"], seed=b * 97 + s), at)
                else:
                    add(buf, hat(amp=spec["hat_amp"] * 0.8, seed=b * 131 + s), at)

    buf = buf[: int(seconds * SR)]

    # gentle fade in / out so the bed tucks under the clip
    fi = int(0.45 * SR)
    fo = int(1.1 * SR)
    buf[:fi] *= np.linspace(0, 1, fi)
    buf[-fo:] *= np.linspace(1, 0, fo)

    # soft limit, then normalize to a bed level
    buf = np.tanh(buf * 1.25) / 1.25
    peak = np.max(np.abs(buf)) or 1.0
    buf = buf / peak * 0.62

    return buf


def write_wav(path, mono):
    st = np.stack([mono, mono], axis=1)
    pcm = (np.clip(st, -1, 1) * 32767).astype('<i2')
    with wave.open(path, 'wb') as f:
        f.setnchannels(2)
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes(pcm.tobytes())


if __name__ == '__main__':
    durations = {"01_trika": 22.0, "02_blitz": 20.0,
                 "03_precision": 21.0, "04_survival": 22.0}
    for name, spec in TRACKS.items():
        d = durations[name]
        audio = render(spec, d)
        out = f"{WORK}/out/music/{name}.wav"
        write_wav(out, audio)
        rms = float(np.sqrt(np.mean(audio ** 2)))
        print(f"{name}: {d:.1f}s  bpm={spec['bpm']}  peak={np.max(np.abs(audio)):.3f}  rms={rms:.4f}")
