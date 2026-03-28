import argparse
import numpy as np
import soundfile as sf
import sounddevice as sd
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sound_sync import synth, analysis

BANDS = {
    'delta': (0.5, 4.0),
    'theta': (4.0, 8.0),
    'alpha': (8.0, 12.0),
    'beta': (12.0, 35.0),
    'gamma': (35.0, 60.0)
}


def main():
    p = argparse.ArgumentParser(description='Generate demo tones targeting brainwave bands')
    p.add_argument('--mode', choices=['binaural', 'isochronic', 'sine'], default='binaural')
    p.add_argument('--band', choices=BANDS.keys(), default='alpha')
    p.add_argument('--freq', type=float, help='Specific beat frequency (Hz) instead of band center')
    p.add_argument('--carrier', type=float, default=440.0)
    p.add_argument('--duration', type=float, default=30.0)
    p.add_argument('--out', default='demo.wav')
    p.add_argument('--play', action='store_true')
    args = p.parse_args()

    band = BANDS[args.band]
    target = args.freq if args.freq is not None else (band[0] + band[1]) / 2.0

    sr = 44100

    if args.mode == 'sine':
        data = synth.generate_sine(target, args.duration, sr)
    elif args.mode == 'binaural':
        data = synth.generate_binaural(args.carrier, target, args.duration, sr)
    else:
        data = synth.generate_isochronic(args.carrier, target, args.duration, sr)

    sf.write(args.out, data, sr)
    print('Wrote', args.out)

    if args.play:
        sd.play(data, sr)
        sd.wait()

if __name__ == '__main__':
    main()
