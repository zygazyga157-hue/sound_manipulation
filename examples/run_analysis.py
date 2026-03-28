import argparse
import numpy as np
import soundfile as sf
import matplotlib.pyplot as plt
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sound_sync import analysis, analyze_audio_state

BANDS = {
    'delta': (0.5, 4.0),
    'theta': (4.0, 8.0),
    'alpha': (8.0, 12.0),
    'beta': (12.0, 35.0),
    'gamma': (35.0, 60.0)
}


def main():
    p = argparse.ArgumentParser(description='Run analysis on a WAV file')
    p.add_argument('--in', dest='infile', default='alpha_demo.wav')
    p.add_argument('--out-psd', default='psd.png')
    p.add_argument('--out-spec', default='spec.png')
    p.add_argument('--analysis-signal', choices=['auto', 'raw', 'entrainment'], default='auto',
                   help='Signal used for bandpowers/PSD (auto uses entrainment for stereo).')
    p.add_argument('--nperseg', type=int, default=1024,
                   help='Base Welch nperseg (auto-adjusted for low-frequency EEG bands).')
    p.add_argument('--state-threshold', type=float, default=0.3)
    p.add_argument('--relative', action='store_true')
    args = p.parse_args()

    data, sr = sf.read(args.infile)
    print(f'Read {args.infile}: samples={data.shape} sr={sr}')

    is_stereo = data.ndim == 2 and data.shape[1] >= 2
    signal_mode = args.analysis_signal
    if signal_mode == 'auto':
        signal_mode = 'entrainment' if is_stereo else 'raw'

    if signal_mode == 'entrainment' and is_stereo:
        analysis_data = data[:, 0] * data[:, 1]
        analysis_data = analysis_data - np.mean(analysis_data)
        print('Analysis signal: entrainment (stereo channel product)')
    else:
        analysis_data = data
        print('Analysis signal: raw audio')

    # bandpowers
    powers = analysis.bandpowers(
        analysis_data,
        sr,
        BANDS,
        method='welch',
        relative=args.relative,
        nperseg=args.nperseg,
    )
    print('Band powers (relative)' if args.relative else 'Band powers (absolute)')
    for k, v in powers.items():
        print(f'  {k}: {v:.6f}')

    # PSD plot
    n_samples = analysis_data.shape[0] if np.asarray(analysis_data).ndim > 0 else 0
    if signal_mode == 'entrainment':
        psd_nperseg = min(n_samples, max(args.nperseg, sr))
    else:
        psd_nperseg = min(n_samples, args.nperseg)
    psd_nperseg = max(psd_nperseg, 8)

    f, Pxx = analysis.compute_psd(analysis_data, sr, nperseg=psd_nperseg)
    plt.figure(figsize=(8, 4))
    plt.semilogy(f, Pxx)
    plt.title('Power Spectral Density')
    plt.xlabel('Frequency (Hz)')
    plt.ylabel('Power')
    plt.xlim(0, 100)
    plt.grid(True)
    plt.tight_layout()
    plt.savefig(args.out_psd)
    print('Wrote', args.out_psd)

    # spectrogram
    f, t, Sxx = analysis.spectrogram(analysis_data, sr)
    plt.figure(figsize=(8, 4))
    plt.pcolormesh(t, f, 10 * np.log10(Sxx + 1e-12), shading='gouraud')
    plt.ylabel('Frequency [Hz]')
    plt.xlabel('Time [sec]')
    plt.ylim(0, 100)
    plt.colorbar(label='dB')
    plt.tight_layout()
    plt.savefig(args.out_spec)
    print('Wrote', args.out_spec)

    # State detection (uses entrainment-aware logic for stereo audio)
    state_name, confidence, state_scores, state_bandpowers = analyze_audio_state(
        data,
        sr=sr,
        threshold=args.state_threshold,
        relative=True,
        method='welch',
        nperseg=args.nperseg,
        use_envelope=True,
    )
    print('\nState detection:')
    print(f'  Detected state: {state_name or "None"}')
    print(f'  Confidence: {confidence:.2%}')
    print('  State scores:')
    for state, score in sorted(state_scores.items(), key=lambda x: x[1], reverse=True):
        print(f'    {state}: {score:.6f}')
    print('  Entrainment band powers (relative):')
    for band, power in state_bandpowers.items():
        print(f'    {band}: {power:.6f}')


if __name__ == '__main__':
    main()
