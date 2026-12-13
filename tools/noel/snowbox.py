"""Jingle Bells • Snow Harbour. Render with Python 3, NumPy and FFmpeg.

Melody by J. Pierpont, 1857. The voicings, performance and all the timbres
below are generated for Pelagia. No samples, external files or network.
"""
import argparse
from pathlib import Path
import subprocess
import wave

import numpy as np

SR, BPM = 44100, 78
BEAT = 60 / BPM
rng = np.random.default_rng(24121857)
pi = np.pi
# One short introduction, chorus, verse, chorus and a two-bar coda.
BARS = 27
N = round(SR * BEAT * 4 * BARS)
mix = np.zeros((2, N), np.float32)


def tone(note, length, instrument):
    """A felt-covered hammer, the teeth of a music box, or bowed glass."""
    f = 440 * 2 ** ((note - 69) / 12)
    hold = length * BEAT
    t = np.arange(int((hold + 1.9) * SR)) / SR
    y = np.zeros_like(t)
    phase = 2 * pi * f * t
    if instrument == 'box':
        # The tine has a warm fundamental and a short inharmonic strike.
        for ratio, gain, decay in [(1, 1, .713), (2.003, .116, .364),
                                    (3.003, .038, .29), (5.46, .073, .112),
                                    (9.21, .017, .045)]:
            if ratio * f < 15500:
                y += gain * np.sin(phase * ratio) * np.exp(-t / decay)
        y *= (1 - np.exp(-253 * t)) ** 2
        release = .32
    elif instrument == 'glass':
        for dt in [-.0023, .0018]:
            y += .47 * np.sin(phase * (1 + dt) + .32 * np.sin(14 * t))
        y += .156 * np.sin(2 * phase + .68 * np.sin(7.3 * t))
        y *= (1 - np.exp(-3.6 * t)) * np.exp(-.34 * t)
        release = .59
    else:
        # Two gently beating strings. The higher partials damp first.
        stiffness = .00018 * (f / 440) ** .53
        for i, amp in enumerate([1, .465, .235, .135, .062, .036, .016, .009], 1):
            k = i * np.sqrt(1 + (i*i - 1) * stiffness)
            slope = (.92 + .24 * (i - 1)) * (f / 220) ** .28
            env = np.exp(-slope*t) * (.55 + .45*np.exp(-2.1*i*t))
            angle = k * phase + rng.uniform(-.26, .26)
            y += amp * env * (.66*np.sin(angle) + .34*np.sin(1.00115*angle))
        # Muffled hammer noise, rapidly subsiding after each note.
        felt = np.convolve(rng.standard_normal(t.size), np.hanning(22), mode='same')
        y += .013 * felt * np.exp(-53*t)
        y *= (1 - np.exp(-186*t))**2
        release = .218
    y *= np.exp(-np.maximum(0, t - hold) / release)
    y[-500:] *= np.linspace(1, 0, 500)
    return y


def play(beat, note, vel, sustain=1.4, instrument='keys', pan=0.):
    # Long phrases breathe as one. Only off-beats get a hint of swing.
    sway = .031*np.sin(.5*pi*beat) + .049*np.sin(.115*pi*beat)
    at = (beat + sway + .044*np.sin(pi*beat)**2)*BEAT
    i = round((.064 + at + rng.normal(0, .008)) * SR)
    signal = tone(note, sustain, instrument) * vel * rng.uniform(.945, 1.052)
    angle = (.5 + .5*pan + rng.uniform(-.033, .033)) * pi / 2
    # Fold lingering tails over the opening for a natural repeat.
    first = min(len(signal), N-i)
    for ch, gain in enumerate([np.cos(angle), np.sin(angle)]):
        mix[ch, i:i+first] += gain * signal[:first]
        if first < len(signal):
            mix[ch, :len(signal)-first] += gain * signal[first:]


# D major. Each tuple is the bass and a broken chord under the melody.
D = (38, 57, 62, 66, 69)
A = (37, 57, 61, 64, 71)
Bm = (35, 54, 59, 62, 69)
G = (43, 55, 59, 62, 69)
Em = (40, 55, 59, 62, 66)
F = (42, 54, 57, 62, 64)
A7 = (45, 55, 61, 64, 69)
As = (45, 57, 62, 64, 67)
D6 = (38, 54, 59, 62, 69)


def accompany(bar, chord, soft=1., change=None):
    t = bar*4
    play(t, chord[0], .41*soft, 3.55, pan=-.23)
    play(t+.037, chord[1], .236*soft, 3.2, pan=-.36)
    for beat, i, amp in [(1., 2, .244), (1.5, 3, .142),
                         (2., 4, .203), (3., 3, .142), (3.5, 1, .089)]:
        use = change if change and beat >= 2 else chord
        play(t+beat, use[i], amp*soft, min(1.9, 4.12-beat), pan=-.14+i*.12)
    if change:
        play(t+2, change[0], .296*soft, 1.72, pan=-.19)
    if 8 <= bar < 25:
        for voice, pan in [(1, .41), (2, -.48)]:
            play(t+.08, chord[voice], soft*.115, 2.91, 'glass', pan)

# Dashes carry the previous note for one eighth. Capital letters are the
# higher octave, and the lower-case a and b are the pickups below D.
pitch = dict(zip('abcdefgAB', (57, 59, 61, 62, 64, 66, 67, 69, 71)))
chorus = ['fff-fff-', 'fAdef---', 'gggggfff', 'feefe-A-',
          'fff-fff-', 'fAdef---', 'gggggfff', 'AAged---']
verse = ['afeda--a', 'afedb--b', 'bgfec--A', 'Agfed--a',
         'afeda--a', 'afedb--b', 'bgfeAAAA', 'BAged--A']


def melody(start, lines, voice):
    for bar, line in enumerate(lines):
        assert len(line) == 8
        for i, key in enumerate(line):
            if key == '-':
                continue
            count = 1
            while i+count < 8 and line[i+count] == '-':
                count += 1
            note = pitch[key]
            t = (bar + start)*4 + .5*i
            amp = [.91, .745, .87, .75, .916, .761, .86, .694][i] * (.976+.041*np.cos(t*.73))
            hold = count*.5 + .16
            if voice == 'piano':
                play(t, note, .634*amp, hold, pan=.095)
                if count > 1 or i == 0:
                    play(t+.04, note+12, .172*amp, hold+.3, 'box', -.29)
            else:
                play(t, note+12, (.465 if voice == 'tines' else .366)*amp, hold+.31, 'box', .14)
                play(t-.019, note, (.373 if voice == 'tines' else .466)*amp, hold, pan=-.128)
                if voice == 'both' and key in 'fgA' and i in (0, 4):
                    play(t+.048, note-4 if key == 'f' else note-3, .155, .93, pan=.2)


def score():
    accompany(0, D6, .71)
    for i, note in enumerate([69, 74, 76, 81]):
        play(1.5+.5*i, note, .175+.036*i, 1.57, 'box', -.36+i*.235)
    changes = [(D, None), (F, Bm), (G, F), (Em, A7),
               (Bm, A), (F, D), (G, F), (As, D6)]
    for start, voice, level in [(1, 'tines', .93), (17, 'both', 1.03)]:
        for bar, (chord, second) in enumerate(changes):
            accompany(start+bar, chord, level, second)
        melody(start, chorus, voice)
        for beat, n in [(7, 71), (7.5, 69), (23, 74), (23.5, 69), (31, 66), (31.5, 64)]:
            play(start*4+beat, n, .181, .81, 'box', -.43)
    for bar, chord in enumerate([D, F, G, D, D, F, G, A7]):
        accompany(9+bar, chord, .87, [None, G, A7, D, None, G, As, D][bar])
    melody(9, verse, 'piano')
    accompany(25, G, .818, A7)
    for t, n, v in [(100, 79, .35), (101, 78, .3), (102, 76, .29),
                    (103.5, 69, .22), (104, 74, .362), (105.5, 81, .183), (106, 86, .119)]:
        play(t, n, v, 1.93, 'box', .11)
    for i, key in enumerate([38, 57, 62, 66, 71, 76]):
        play(104+.091*i, key, .34-.032*i, 3, pan=-.28+.09*i)


def finish():
    # Diffuse stereo room, early reflections and an increasingly dark tail.
    mono = mix.mean(axis=0)
    n = int(SR * 2.7)
    time = np.arange(n) / SR
    fft_len = 2 ** (N+n-1).bit_length()
    spectrum = np.fft.rfft(mono, fft_len)
    for channel in mix:
        tap = rng.standard_normal(n) * np.exp(-3.21*time)
        tap = np.convolve(tap, np.hanning(12), mode='same')
        tap *= (1 - np.exp(-21*np.maximum(0, time-.026)))
        tap *= .333 / np.sqrt(tap @ tap)
        for ms, amount in [(17, .137), (34, -.102), (69, .078), (142, .061)]:
            tap[round((ms+rng.random()*6)*SR/1000)] += amount
        room = np.fft.irfft(spectrum * np.fft.rfft(tap, fft_len))
        channel += room[:N]
        channel[:n] += room[N:N+n]
    mix[:] = np.tanh(mix*.621)
    mix[:] *= .469 / np.max(np.abs(mix))
    print(f'{N/SR:.3f} s, {20*np.log10(np.sqrt(np.mean(mix**2))):.2f} dB RMS')
    return (mix.T * 32766).astype('<i2').tobytes()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--ffmpeg', default='ffmpeg')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2]/'assets/noel/snowbox.m4a')
    args = parser.parse_args()
    score()
    pcm = finish()
    if args.out.suffix == '.wav':
        with wave.open(str(args.out), 'wb') as f:
            f.setparams((2, 2, SR, 0, 'NONE', 'not compressed'))
            f.writeframes(pcm)
    else:
        subprocess.run([args.ffmpeg, '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR),
                        '-ac', '2', '-i', '-', '-c:a', 'aac', '-b:a', '144k',
                        '-metadata', 'title=Jingle Bells · Snow Harbour',
                        '-metadata', 'artist=Pelagia', '-movflags', '+faststart', str(args.out)],
                       input=pcm, check=True)
