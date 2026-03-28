import numpy as np
from scipy import signal
import matplotlib.pyplot as plt
from typing import Optional, Tuple, Literal


def _ensure_mono(data: np.ndarray) -> np.ndarray:
    """Convert stereo to mono by averaging channels if necessary."""
    data = np.asarray(data)
    if data.ndim == 1:
        return data
    if data.ndim == 2 and data.shape[1] == 2:
        return data.mean(axis=1)
    # if multi-channel, average across last axis
    return data.mean(axis=-1)


def compute_fft(data: np.ndarray, sr: int = 44100):
    """Compute FFT magnitude for input data (mono or stereo).

    Returns:
        freqs, magnitude
    """
    mono = _ensure_mono(data)
    n = len(mono)
    freqs = np.fft.rfftfreq(n, 1.0 / sr)
    fft = np.fft.rfft(mono)
    mag = np.abs(fft) / n
    return freqs, mag


def compute_psd(data: np.ndarray, sr: int = 44100, nperseg: int = 1024, window: str = 'hann'):
    """Compute power spectral density using Welch's method."""
    mono = _ensure_mono(data)
    f, Pxx = signal.welch(mono, sr, window=window, nperseg=nperseg)
    return f, Pxx


def _recommended_nperseg(sr: int, n_samples: int, nperseg: int, bands: Optional[dict] = None) -> int:
    """Choose an nperseg that preserves low-frequency resolution for narrow EEG bands."""
    resolved = max(8, int(nperseg))

    if bands:
        widths = []
        highs = []
        for low, high in bands.values():
            widths.append(max(1e-6, float(high - low)))
            highs.append(float(high))

        # For low-frequency bands (e.g. EEG), enforce sub-1 Hz resolution.
        if highs and max(highs) <= 80.0:
            target_resolution_hz = min(1.0, min(widths) / 2.0)
            target_resolution_hz = max(0.25, target_resolution_hz)
            target_nperseg = int(np.ceil(sr / target_resolution_hz))
            resolved = max(resolved, target_nperseg)

    return max(1, min(resolved, int(n_samples)))


def _compute_power_spectrum(
    data: np.ndarray,
    sr: int,
    method: str,
    nperseg: int,
    bands: Optional[dict] = None,
) -> Tuple[np.ndarray, np.ndarray]:
    """Compute a one-sided power spectrum for Welch or FFT methods."""
    mono = _ensure_mono(data)
    n = len(mono)
    if n == 0:
        return np.array([]), np.array([])

    method = method.lower()
    if method == 'welch':
        nperseg_eff = _recommended_nperseg(sr, n, nperseg, bands=bands)
        f, Pxx = signal.welch(mono, sr, window='hann', nperseg=nperseg_eff)
        return f, Pxx
    if method == 'fft':
        f, mag = compute_fft(mono, sr)
        return f, mag ** 2

    raise ValueError(f"Unknown method '{method}'. Use 'welch' or 'fft'.")


def _integrate_band_power(f: np.ndarray, Pxx: np.ndarray, band: tuple) -> float:
    """Integrate power inside a frequency band."""
    if f.size == 0 or Pxx.size == 0:
        return 0.0

    idx = np.logical_and(f >= band[0], f <= band[1])
    if not idx.any():
        return 0.0

    f_sel = f[idx]
    p_sel = Pxx[idx]
    if f_sel.size == 1:
        return float(p_sel[0])
    return float(np.trapezoid(p_sel, f_sel))


def bandpower(data: np.ndarray, sr: int, band: tuple, method: str = 'welch', relative: bool = False, nperseg: int = 1024) -> float:
    """Compute absolute or relative band power for a given frequency band.

    Args:
        data: Audio samples (mono or stereo).
        sr: Sample rate.
        band: (low, high) in Hz.
        method: 'welch' (default) or 'fft'.
        relative: If True, return power fraction relative to total power.
    """
    f, Pxx = _compute_power_spectrum(
        data,
        sr,
        method=method,
        nperseg=nperseg,
        bands={'target': band},
    )
    band_power = _integrate_band_power(f, Pxx, band)

    if relative:
        # total power across 0..Nyquist
        total = float(np.trapezoid(Pxx, f)) if f.size > 1 else float(np.sum(Pxx))
        return float(band_power / total) if total > 0 else 0.0
    return float(band_power)


def bandpowers(data: np.ndarray, sr: int, bands: dict, method: str = 'welch', relative: bool = False, nperseg: int = 1024) -> dict:
    """Compute band powers for multiple named bands.

    Args:
        bands: mapping name -> (low, high)
    Returns:
        dict name -> power
    """
    if not bands:
        return {}

    f, Pxx = _compute_power_spectrum(
        data,
        sr,
        method=method,
        nperseg=nperseg,
        bands=bands,
    )

    total = None
    if relative:
        total = float(np.trapezoid(Pxx, f)) if f.size > 1 else float(np.sum(Pxx))

    results = {}
    for name, band in bands.items():
        bp = _integrate_band_power(f, Pxx, band)
        if relative:
            results[name] = float(bp / total) if total and total > 0 else 0.0
        else:
            results[name] = bp
    return results


def bandpass_filter(data: np.ndarray, sr: int, low: float, high: float, order: int = 4) -> np.ndarray:
    """Apply zero-phase Butterworth bandpass filter."""
    mono = _ensure_mono(data)
    nyq = 0.5 * sr
    lowc = low / nyq
    highc = high / nyq
    if lowc <= 0 and highc >= 1:
        return mono
    if lowc <= 0:
        b, a = signal.butter(order, highc, btype='low')
    elif highc >= 1:
        b, a = signal.butter(order, lowc, btype='high')
    else:
        b, a = signal.butter(order, [lowc, highc], btype='band')
    filtered = signal.filtfilt(b, a, mono)
    return filtered


def spectrogram(data: np.ndarray, sr: int = 44100, nperseg: int = 1024, noverlap: int | None = None):
    """Compute spectrogram (frequencies, times, Sxx)."""
    mono = _ensure_mono(data)
    if noverlap is None:
        noverlap = nperseg // 2
    f, t, Sxx = signal.spectrogram(mono, sr, nperseg=nperseg, noverlap=noverlap)
    return f, t, Sxx


def plot_spectrogram(
    data: np.ndarray,
    sr: int = 44100,
    nperseg: int = 1024,
    noverlap: int | None = None,
    cmap: str = 'viridis',
    freq_range: Optional[Tuple[float, float]] = None,
    db_range: Optional[Tuple[float, float]] = None,
    mode: Literal['mono', 'stereo', 'both'] = 'mono',
    figsize: Tuple[float, float] = (12, 6),
    title: Optional[str] = None,
    show_colorbar: bool = True,
    colorbar_label: str = 'Power (dB)',
    save_path: Optional[str] = None,
    dpi: int = 100
) -> Tuple[plt.Figure, plt.Axes]:
    """Plot a high-quality spectrogram visualization.
    
    Args:
        data: Audio samples (mono or stereo).
        sr: Sample rate.
        nperseg: Length of each segment for FFT.
        noverlap: Number of points to overlap between segments.
        cmap: Colormap name (e.g., 'viridis', 'magma', 'inferno', 'plasma', 'hot').
        freq_range: (low, high) frequency range to display in Hz. If None, shows full range.
        db_range: (min, max) dB range for color scaling. If None, uses data range.
        mode: 'mono' (average channels), 'stereo' (show left/right separately), 
              'both' (show combined and separate).
        figsize: Figure size (width, height) in inches.
        title: Plot title. If None, auto-generates.
        show_colorbar: Whether to show colorbar.
        colorbar_label: Label for colorbar.
        save_path: Optional path to save figure.
        dpi: Resolution for saved figure.
    
    Returns:
        (figure, axes) tuple for further customization.
    """
    data = np.asarray(data)
    is_stereo = data.ndim == 2 and data.shape[1] >= 2
    
    if mode == 'stereo' and not is_stereo:
        mode = 'mono'
    
    if mode == 'mono':
        # Single spectrogram
        mono = _ensure_mono(data)
        f, t, Sxx = spectrogram(mono, sr, nperseg=nperseg, noverlap=noverlap)
        
        fig, ax = plt.subplots(figsize=figsize)
        Sxx_db = 10 * np.log10(Sxx + 1e-12)
        
        im = ax.pcolormesh(t, f, Sxx_db, shading='gouraud', cmap=cmap, 
                          vmin=db_range[0] if db_range else None,
                          vmax=db_range[1] if db_range else None)
        
        if freq_range:
            ax.set_ylim(freq_range)
        else:
            ax.set_ylim(0, min(100, sr / 2))
        
        ax.set_ylabel('Frequency [Hz]')
        ax.set_xlabel('Time [sec]')
        ax.set_title(title or 'Spectrogram')
        
        if show_colorbar:
            cbar = plt.colorbar(im, ax=ax)
            cbar.set_label(colorbar_label)
        
    elif mode == 'stereo':
        # Two subplots for left and right channels
        left = data[:, 0]
        right = data[:, 1]
        
        f_l, t_l, Sxx_l = spectrogram(left, sr, nperseg=nperseg, noverlap=noverlap)
        f_r, t_r, Sxx_r = spectrogram(right, sr, nperseg=nperseg, noverlap=noverlap)
        
        fig, (ax1, ax2) = plt.subplots(2, 1, figsize=figsize, sharex=True, sharey=True)
        
        Sxx_l_db = 10 * np.log10(Sxx_l + 1e-12)
        Sxx_r_db = 10 * np.log10(Sxx_r + 1e-12)
        
        # Use consistent dB range across both channels
        if db_range is None:
            vmin = min(Sxx_l_db.min(), Sxx_r_db.min())
            vmax = max(Sxx_l_db.max(), Sxx_r_db.max())
        else:
            vmin, vmax = db_range
        
        im1 = ax1.pcolormesh(t_l, f_l, Sxx_l_db, shading='gouraud', cmap=cmap, 
                            vmin=vmin, vmax=vmax)
        im2 = ax2.pcolormesh(t_r, f_r, Sxx_r_db, shading='gouraud', cmap=cmap, 
                            vmin=vmin, vmax=vmax)
        
        if freq_range:
            ax1.set_ylim(freq_range)
            ax2.set_ylim(freq_range)
        else:
            ax1.set_ylim(0, min(100, sr / 2))
            ax2.set_ylim(0, min(100, sr / 2))
        
        ax1.set_ylabel('Frequency [Hz]')
        ax1.set_title(title or 'Spectrogram - Left Channel')
        ax2.set_ylabel('Frequency [Hz]')
        ax2.set_xlabel('Time [sec]')
        ax2.set_title('Right Channel')
        
        if show_colorbar:
            cbar = plt.colorbar(im1, ax=[ax1, ax2], location='right')
            cbar.set_label(colorbar_label)
        
    else:  # mode == 'both'
        # Combined view + separate channels
        mono = _ensure_mono(data)
        f_m, t_m, Sxx_m = spectrogram(mono, sr, nperseg=nperseg, noverlap=noverlap)
        
        if is_stereo:
            left = data[:, 0]
            right = data[:, 1]
            f_l, t_l, Sxx_l = spectrogram(left, sr, nperseg=nperseg, noverlap=noverlap)
            f_r, t_r, Sxx_r = spectrogram(right, sr, nperseg=nperseg, noverlap=noverlap)
            
            fig, axes = plt.subplots(3, 1, figsize=(figsize[0], figsize[1] * 1.5), 
                                    sharex=True, sharey=True)
            
            Sxx_m_db = 10 * np.log10(Sxx_m + 1e-12)
            Sxx_l_db = 10 * np.log10(Sxx_l + 1e-12)
            Sxx_r_db = 10 * np.log10(Sxx_r + 1e-12)
            
            if db_range is None:
                vmin = min(Sxx_m_db.min(), Sxx_l_db.min(), Sxx_r_db.min())
                vmax = max(Sxx_m_db.max(), Sxx_l_db.max(), Sxx_r_db.max())
            else:
                vmin, vmax = db_range
            
            im0 = axes[0].pcolormesh(t_m, f_m, Sxx_m_db, shading='gouraud', cmap=cmap,
                                    vmin=vmin, vmax=vmax)
            im1 = axes[1].pcolormesh(t_l, f_l, Sxx_l_db, shading='gouraud', cmap=cmap,
                                    vmin=vmin, vmax=vmax)
            im2 = axes[2].pcolormesh(t_r, f_r, Sxx_r_db, shading='gouraud', cmap=cmap,
                                    vmin=vmin, vmax=vmax)
            
            if freq_range:
                for ax in axes:
                    ax.set_ylim(freq_range)
            else:
                for ax in axes:
                    ax.set_ylim(0, min(100, sr / 2))
            
            axes[0].set_ylabel('Frequency [Hz]')
            axes[0].set_title(title or 'Spectrogram - Combined')
            axes[1].set_ylabel('Frequency [Hz]')
            axes[1].set_title('Left Channel')
            axes[2].set_ylabel('Frequency [Hz]')
            axes[2].set_xlabel('Time [sec]')
            axes[2].set_title('Right Channel')
            
            if show_colorbar:
                cbar = plt.colorbar(im0, ax=axes, location='right')
                cbar.set_label(colorbar_label)
        else:
            # Mono signal, just show one plot
            fig, ax = plt.subplots(figsize=figsize)
            Sxx_m_db = 10 * np.log10(Sxx_m + 1e-12)
            
            im = ax.pcolormesh(t_m, f_m, Sxx_m_db, shading='gouraud', cmap=cmap,
                              vmin=db_range[0] if db_range else None,
                              vmax=db_range[1] if db_range else None)
            
            if freq_range:
                ax.set_ylim(freq_range)
            else:
                ax.set_ylim(0, min(100, sr / 2))
            
            ax.set_ylabel('Frequency [Hz]')
            ax.set_xlabel('Time [sec]')
            ax.set_title(title or 'Spectrogram')
            
            if show_colorbar:
                cbar = plt.colorbar(im, ax=ax)
                cbar.set_label(colorbar_label)
    
    plt.tight_layout()
    
    if save_path:
        fig.savefig(save_path, dpi=dpi, bbox_inches='tight')
        print(f'Saved spectrogram to {save_path}')
    
    return fig, ax if mode == 'mono' or not is_stereo else (axes if mode == 'both' else (ax1, ax2))
