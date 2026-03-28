"""
Demo script for the enhanced spectrogram visualization.

This script demonstrates various spectrogram visualization options
including different colormaps, frequency ranges, and stereo modes.
"""
import argparse
import soundfile as sf
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sound_sync import plot_spectrogram, synth
import matplotlib.pyplot as plt

BANDS = {
    'delta': (0.5, 4.0),
    'theta': (4.0, 8.0),
    'alpha': (8.0, 12.0),
    'beta': (12.0, 35.0),
    'gamma': (35.0, 60.0)
}


def main():
    p = argparse.ArgumentParser(description='Generate and visualize spectrograms')
    p.add_argument('--in', dest='infile', help='Input WAV file to visualize')
    p.add_argument('--generate', action='store_true', 
                   help='Generate a demo audio file instead of reading one')
    p.add_argument('--mode', choices=['binaural', 'isochronic', 'sine'], default='binaural',
                   help='Audio generation mode (if --generate)')
    p.add_argument('--band', choices=BANDS.keys(), default='alpha',
                   help='Target brainwave band (if --generate)')
    p.add_argument('--duration', type=float, default=10.0,
                   help='Duration in seconds (if --generate)')
    p.add_argument('--spec-mode', choices=['mono', 'stereo', 'both'], default='mono',
                   help='Spectrogram display mode')
    p.add_argument('--cmap', default='viridis',
                   help='Colormap (viridis, magma, inferno, plasma, hot, etc.)')
    p.add_argument('--freq-max', type=float, default=100.0,
                   help='Maximum frequency to display (Hz)')
    p.add_argument('--out', default='spectrogram_demo.png',
                   help='Output image file')
    args = p.parse_args()

    if args.generate:
        # Generate demo audio
        band = BANDS[args.band]
        target = (band[0] + band[1]) / 2.0
        sr = 44100
        
        print(f'Generating {args.mode} audio at {target:.1f} Hz ({args.band} band)...')
        
        if args.mode == 'sine':
            data = synth.generate_sine(target, args.duration, sr, channels=1)
        elif args.mode == 'binaural':
            data = synth.generate_binaural(440.0, target, args.duration, sr)
        else:  # isochronic
            data = synth.generate_isochronic(440.0, target, args.duration, sr, channels=1)
        
        print(f'Generated audio: shape={data.shape}, sr={sr}')
    else:
        if not args.infile:
            print('Error: Either provide --in <file> or use --generate')
            return
        data, sr = sf.read(args.infile)
        print(f'Loaded {args.infile}: shape={data.shape}, sr={sr}')

    # Create spectrogram visualization
    print(f'\nCreating spectrogram visualization...')
    print(f'  Mode: {args.spec_mode}')
    print(f'  Colormap: {args.cmap}')
    print(f'  Frequency range: 0-{args.freq_max} Hz')
    
    plot_spectrogram(
        data,
        sr=sr,
        mode=args.spec_mode,
        cmap=args.cmap,
        freq_range=(0, args.freq_max),
        title=f'Spectrogram - {args.spec_mode} mode',
        save_path=args.out
    )
    
    print(f'\nSaved spectrogram to {args.out}')
    print('\nTip: Try different colormaps:')
    print('  --cmap viridis  (default, perceptually uniform)')
    print('  --cmap magma    (dark to bright)')
    print('  --cmap inferno   (dark to bright, yellow)')
    print('  --cmap plasma    (purple to yellow)')
    print('  --cmap hot       (black to red to yellow)')


if __name__ == '__main__':
    main()

