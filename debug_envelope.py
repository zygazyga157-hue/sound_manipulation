"""Debug script to understand envelope extraction and band power calculation"""
import soundfile as sf
import numpy as np
from scipy.signal import hilbert
from sound_sync import analysis, EEG_BANDS

# Load audio
data, sr = sf.read('alpha_demo.wav')
print(f"Loaded: shape={data.shape}, sr={sr}")
print(f"Duration: {len(data) / sr:.2f} seconds")

# Extract envelope
left = data[:, 0]
right = data[:, 1]
env_left = np.abs(hilbert(left))
env_right = np.abs(hilbert(right))
envelope = (env_left + env_right) / 2.0

print(f"\nEnvelope stats:")
print(f"  Min: {envelope.min():.6f}, Max: {envelope.max():.6f}")
print(f"  Mean: {envelope.mean():.6f}, Std: {envelope.std():.6f}")

# Check PSD of envelope
f, Pxx = analysis.compute_psd(envelope, sr)
print(f"\nPSD of envelope:")
print(f"  Frequency range: {f.min():.2f} - {f.max():.2f} Hz")
print(f"  Max power at: {f[np.argmax(Pxx)]:.2f} Hz")
print(f"  Power at 10 Hz: {Pxx[np.argmin(np.abs(f - 10.0))]:.6e}")

# Check band powers on envelope
print(f"\nBand powers from envelope:")
for band_name, (low, high) in EEG_BANDS.items():
    idx = np.logical_and(f >= low, f <= high)
    if idx.any():
        band_power = np.trapz(Pxx[idx], f[idx])
        print(f"  {band_name:8s} ({low:4.1f}-{high:4.1f} Hz): {band_power:.6e}")
    else:
        print(f"  {band_name:8s} ({low:4.1f}-{high:4.1f} Hz): No data in range")

# Try with bandpowers function
print(f"\nUsing bandpowers() function:")
bandpowers_dict = analysis.bandpowers(envelope, sr, EEG_BANDS, relative=False)
for band, power in bandpowers_dict.items():
    print(f"  {band:8s}: {power:.6e}")

# Try relative
print(f"\nRelative band powers:")
bandpowers_rel = analysis.bandpowers(envelope, sr, EEG_BANDS, relative=True)
total = sum(bandpowers_rel.values())
print(f"  Total (should be ~1.0): {total:.6f}")
for band, power in bandpowers_rel.items():
    print(f"  {band:8s}: {power:.6f}")

