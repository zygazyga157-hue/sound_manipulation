"""Test the product method for extracting binaural beat frequency"""
import soundfile as sf
import numpy as np
from sound_sync import analysis, EEG_BANDS

# Load audio
data, sr = sf.read('alpha_demo.wav')
print(f"Loaded: shape={data.shape}, sr={sr}")

# Extract beat using product method
left = data[:, 0]
right = data[:, 1]
product = left * right

print(f"\nProduct signal stats:")
print(f"  Min: {product.min():.6f}, Max: {product.max():.6f}")
print(f"  Mean: {product.mean():.6f}, Std: {product.std():.6f}")

# Check PSD of product
f, Pxx = analysis.compute_psd(product, sr)
print(f"\nPSD of product signal:")
print(f"  Frequency range: {f.min():.2f} - {f.max():.2f} Hz")
print(f"  Max power at: {f[np.argmax(Pxx)]:.2f} Hz")

# Check power in each band
print(f"\nPower in each band (from product):")
for band_name, (low, high) in EEG_BANDS.items():
    idx = np.logical_and(f >= low, f <= high)
    if idx.any():
        band_power = np.trapz(Pxx[idx], f[idx])
        max_in_band = Pxx[idx].max() if idx.any() else 0
        freq_at_max = f[idx][np.argmax(Pxx[idx])] if idx.any() else 0
        print(f"  {band_name:8s} ({low:4.1f}-{high:4.1f} Hz): {band_power:.6e} (peak at {freq_at_max:.2f} Hz)")
    else:
        print(f"  {band_name:8s} ({low:4.1f}-{high:4.1f} Hz): No data in range")

# Try with bandpowers function
print(f"\nUsing bandpowers() function on product:")
bandpowers_dict = analysis.bandpowers(product, sr, EEG_BANDS, relative=False)
for band, power in bandpowers_dict.items():
    print(f"  {band:8s}: {power:.6e}")

# Try relative
print(f"\nRelative band powers:")
bandpowers_rel = analysis.bandpowers(product, sr, EEG_BANDS, relative=True)
total = sum(bandpowers_rel.values())
print(f"  Total (should be ~1.0): {total:.6f}")
for band, power in bandpowers_rel.items():
    print(f"  {band:8s}: {power:.6f}")

