import numpy as np
from scipy import signal
import soundfile as sf


def _to_float32(x: np.ndarray) -> np.ndarray:
    x = np.asarray(x, dtype=np.float32)
    # avoid clipping beyond [-1, 1]
    maxv = np.max(np.abs(x))
    if maxv > 1.0:
        x = x / maxv
    return x


def generate_sine(freq: float, duration: float, sr: int = 44100, amp: float = 0.5, phase: float = 0.0, channels: int = 1) -> np.ndarray:
    """Generate a sine wave.

    Args:
        freq: Frequency in Hz.
        duration: Seconds.
        sr: Sample rate.
        amp: Peak amplitude (0..1).
        phase: Initial phase in radians.
        channels: 1 for mono, 2 for stereo (duplicates channel).

    Returns:
        np.ndarray shape (n,) for mono or (n,2) for stereo, dtype float32.
    """
    n = int(sr * duration)
    t = np.linspace(0, duration, n, endpoint=False)
    data = amp * np.sin(2 * np.pi * freq * t + phase)
    data = _to_float32(data)
    if channels == 2:
        return np.vstack((data, data)).T
    return data


def generate_binaural(carrier: float, beat_freq: float, duration: float, sr: int = 44100, amp: float = 0.5) -> np.ndarray:
    """Generate a binaural beat stereo signal.

    The beat frequency is the difference between the two ears. We split it
    equally around the carrier: left = carrier - beat/2, right = carrier + beat/2.
    """
    left = generate_sine(carrier - beat_freq / 2.0, duration, sr, amp, channels=1)
    right = generate_sine(carrier + beat_freq / 2.0, duration, sr, amp, channels=1)
    stereo = np.vstack((left, right)).T
    return _to_float32(stereo)


def generate_isochronic(carrier_freq: float, pulse_rate: float, duration: float, sr: int = 44100, amp: float = 0.5, duty: float = 0.5, channels: int = 1) -> np.ndarray:
    """Generate an isochronic tone: carrier amplitude-modulated by a pulse train.

    Args:
        carrier_freq: Carrier frequency in Hz (tone frequency).
        pulse_rate: Pulse repetition rate in Hz (the brainwave-targeting rate).
        duty: Duty cycle for the pulse (0..1).
    """
    n = int(sr * duration)
    t = np.linspace(0, duration, n, endpoint=False)
    carrier = np.sin(2 * np.pi * carrier_freq * t)
    # square wave ranges -1..1; convert to 0..1 envelope
    envelope = 0.5 * (1.0 + signal.square(2 * np.pi * pulse_rate * t, duty=duty))
    out = amp * carrier * envelope
    out = _to_float32(out)
    if channels == 2:
        return np.vstack((out, out)).T
    return out


def save_wav(path: str, data: np.ndarray, sr: int = 44100, subtype: str = None) -> None:
    """Write data to WAV. If data is float32 it's written as-is; otherwise SF will convert.

    Args:
        path: Output path.
        data: Mono (n,) or stereo (n,2) array.
        sr: Sample rate.
        subtype: Optional soundfile subtype (e.g. 'PCM_16').
    """
    data = _to_float32(data)
    if subtype:
        sf.write(path, data, sr, subtype=subtype)
    else:
        sf.write(path, data, sr)


def apply_ramp(data: np.ndarray, sr: int = 44100, attack: float = 0.01, release: float = 0.01) -> np.ndarray:
    """Apply linear-sin ramps (attack/release) to avoid clicks.

    attack and release are in seconds.
    """
    data = np.asarray(data)
    n = data.shape[0]
    atk_n = int(round(sr * attack))
    rel_n = int(round(sr * release))
    env = np.ones(n, dtype=np.float32)
    if atk_n > 0:
        atk = 0.5 * (1 - np.cos(np.pi * np.linspace(0, 1, atk_n, endpoint=False)))
        env[:atk_n] = atk
    if rel_n > 0:
        rel = 0.5 * (1 - np.cos(np.pi * np.linspace(1, 0, rel_n, endpoint=False)))
        env[-rel_n:] = rel
    if data.ndim == 2:
        return (data.T * env).T
    return data * env


def generate_fm(carrier: float, mod_freq: float, mod_index: float, duration: float, sr: int = 44100, amp: float = 0.5, channels: int = 1) -> np.ndarray:
    """Generate frequency-modulated tone: sin(2πfc t + beta sin(2π fm t)).

    mod_index is the modulation index (beta).
    """
    n = int(sr * duration)
    t = np.linspace(0, duration, n, endpoint=False)
    phase = mod_index * np.sin(2 * np.pi * mod_freq * t)
    data = amp * np.sin(2 * np.pi * carrier * t + phase)
    data = _to_float32(data)
    if channels == 2:
        return np.vstack((data, data)).T
    return data


def generate_pink_noise(duration: float, sr: int = 44100, amp: float = 0.5) -> np.ndarray:
    """Generate simple pink noise using Voss-McCartney algorithm (fast approximation)."""
    # number of samples
    n = int(sr * duration)
    # 16 random sources is enough for audio
    n_rows = 16
    array = np.random.randn(n_rows, n)
    # cumulative sum across rows with decimation to create 1/f spectral slope
    pink = np.sum(array * (1.0 / (2 ** np.arange(n_rows))[:, None]), axis=0)
    # normalize
    pink = pink / np.max(np.abs(pink)) * amp
    return _to_float32(pink)


def _pulse_envelope(t: np.ndarray, pulse_rate: float, duty: float) -> np.ndarray:
    """Create a bandlimited pulse envelope using a raised-cosine pulse shape."""
    period = 1.0 / pulse_rate
    width = max(1e-6, duty * period)
    # position within period
    phase = np.mod(t, period)
    env = np.zeros_like(t, dtype=np.float32)
    inside = phase < width
    if width > 0:
        # raised cosine from 0..1 over the width
        env[inside] = 0.5 * (1 - np.cos(2 * np.pi * (phase[inside] / width)))
    return env


def generate_isochronic_bandlimited(carrier_freq: float, pulse_rate: float, duration: float, sr: int = 44100, amp: float = 0.5, duty: float = 0.2, channels: int = 1) -> np.ndarray:
    """Generate isochronic tone using smooth raised-cosine pulses to reduce high harmonics."""
    n = int(sr * duration)
    t = np.linspace(0, duration, n, endpoint=False)
    carrier = np.sin(2 * np.pi * carrier_freq * t)
    envelope = _pulse_envelope(t, pulse_rate, duty)
    out = amp * carrier * envelope
    out = _to_float32(out)
    if channels == 2:
        return np.vstack((out, out)).T
    return out


def stereo_pan(mono: np.ndarray, pan: float) -> np.ndarray:
    """Convert mono to stereo and apply equal-power panning.

    pan: -1 (left) .. 0 (center) .. +1 (right)
    """
    mono = np.asarray(mono)
    if mono.ndim != 1:
        raise ValueError('stereo_pan expects mono input')
    angle = (pan + 1.0) * (np.pi / 4.0)
    left = np.cos(angle) * mono
    right = np.sin(angle) * mono
    return np.vstack((left, right)).T


def generate_for_state(
    state_name: str,
    duration: float,
    mode: str = 'binaural',
    carrier: float = 440.0,
    sr: int = 44100,
    amp: float = 0.5,
    transition: bool = False
) -> np.ndarray:
    """Generate audio for a specific mental state.
    
    Args:
        state_name: Name of the mental state (e.g., 'awake_focus', 'relaxed_body')
        duration: Duration in seconds
        mode: 'binaural', 'isochronic', or 'sine'
        carrier: Carrier frequency for binaural/isochronic (Hz)
        sr: Sample rate
        amp: Peak amplitude (0..1)
        transition: If True, creates a frequency sweep across the state's range
    
    Returns:
        Audio array (mono or stereo depending on mode)
    """
    # Import here to avoid circular dependency
    from .states import get_state, get_state_frequencies
    
    state = get_state(state_name)
    if not state:
        raise ValueError(f"Unknown state: {state_name}")
    
    target_freq = state.get_primary_freq()
    
    if transition and state.target_freq_range:
        # Generate a frequency sweep across the state's range
        freqs = get_state_frequencies(state_name, num_points=10)
        segment_duration = duration / len(freqs)
        segments = []
        
        for freq in freqs:
            if mode == 'binaural':
                seg = generate_binaural(carrier, freq, segment_duration, sr, amp)
            elif mode == 'isochronic':
                seg = generate_isochronic(carrier, freq, segment_duration, sr, amp)
            else:  # sine
                seg = generate_sine(freq, segment_duration, sr, amp)
            
            # Apply crossfade between segments
            if segments:
                fade_samples = int(sr * 0.1)  # 100ms crossfade
                if fade_samples > 0 and len(seg) > fade_samples:
                    fade_out = np.linspace(1.0, 0.0, fade_samples)
                    fade_in = np.linspace(0.0, 1.0, fade_samples)
                    if segments[-1].ndim == 1:
                        segments[-1][-fade_samples:] *= fade_out
                        seg[:fade_samples] *= fade_in
                    else:
                        segments[-1][-fade_samples:, :] *= fade_out[:, None]
                        seg[:fade_samples, :] *= fade_in[:, None]
            
            segments.append(seg)
        
        # Concatenate segments
        result = np.concatenate(segments, axis=0)
        return _to_float32(result)
    else:
        # Generate at primary frequency
        if mode == 'binaural':
            return generate_binaural(carrier, target_freq, duration, sr, amp)
        elif mode == 'isochronic':
            return generate_isochronic(carrier, target_freq, duration, sr, amp)
        else:  # sine
            return generate_sine(target_freq, duration, sr, amp)


def generate_state_sequence(
    state_sequence: list,
    duration_per_state: float,
    mode: str = 'binaural',
    carrier: float = 440.0,
    sr: int = 44100,
    amp: float = 0.5,
    crossfade: float = 1.0
) -> np.ndarray:
    """Generate audio for a sequence of mental states with smooth transitions.
    
    Args:
        state_sequence: List of state names in order
        duration_per_state: Duration for each state (seconds)
        mode: 'binaural', 'isochronic', or 'sine'
        carrier: Carrier frequency (Hz)
        sr: Sample rate
        amp: Peak amplitude (0..1)
        crossfade: Crossfade duration between states (seconds)
    
    Returns:
        Concatenated audio array
    """
    segments = []
    
    for i, state_name in enumerate(state_sequence):
        seg = generate_for_state(state_name, duration_per_state, mode, carrier, sr, amp)
        segments.append(seg)
    
    # Apply crossfades
    if crossfade > 0 and len(segments) > 1:
        fade_samples = int(sr * crossfade)
        for i in range(len(segments) - 1):
            if fade_samples > 0:
                current = segments[i]
                next_seg = segments[i + 1]
                
                if current.ndim == 1:
                    if len(current) > fade_samples:
                        fade_out = np.linspace(1.0, 0.0, fade_samples)
                        current[-fade_samples:] *= fade_out
                    if len(next_seg) > fade_samples:
                        fade_in = np.linspace(0.0, 1.0, fade_samples)
                        next_seg[:fade_samples] *= fade_in
                else:
                    if len(current) > fade_samples:
                        fade_out = np.linspace(1.0, 0.0, fade_samples)
                        current[-fade_samples:, :] *= fade_out[:, None]
                    if len(next_seg) > fade_samples:
                        fade_in = np.linspace(0.0, 1.0, fade_samples)
                        next_seg[:fade_samples, :] *= fade_in[:, None]
    
    result = np.concatenate(segments, axis=0)
    return _to_float32(result)