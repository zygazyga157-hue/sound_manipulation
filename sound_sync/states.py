"""
Mental State Choreography System

Defines named mental states that map to EEG band combinations,
providing a higher-level abstraction for brainwave entrainment.
"""
from typing import Dict, List, Tuple, Optional
from dataclasses import dataclass
import numpy as np


# Standard EEG bands
EEG_BANDS = {
    'delta': (0.5, 4.0),
    'theta': (4.0, 8.0),
    'alpha': (8.0, 12.0),
    'beta': (12.0, 35.0),
    'gamma': (35.0, 60.0)
}


@dataclass
class MentalState:
    """Represents a mental state with its band characteristics."""
    name: str
    dominant_bands: List[str]  # List of band names that dominate this state
    transition_bands: Optional[List[str]] = None  # Bands involved in transitions
    target_freq: Optional[float] = None  # Primary target frequency (Hz)
    target_freq_range: Optional[Tuple[float, float]] = None  # Frequency range for this state
    purpose: str = ""
    description: str = ""
    
    def get_band_ranges(self) -> List[Tuple[float, float]]:
        """Get frequency ranges for dominant bands."""
        return [EEG_BANDS[band] for band in self.dominant_bands if band in EEG_BANDS]
    
    def get_primary_freq(self) -> float:
        """Get the primary target frequency for this state."""
        if self.target_freq is not None:
            return self.target_freq
        
        if self.target_freq_range is not None:
            return (self.target_freq_range[0] + self.target_freq_range[1]) / 2.0
        
        # Default: center of first dominant band
        if self.dominant_bands:
            band_range = EEG_BANDS.get(self.dominant_bands[0])
            if band_range:
                return (band_range[0] + band_range[1]) / 2.0
        
        return 10.0  # Default alpha


# Define mental states
MENTAL_STATES: Dict[str, MentalState] = {
    'awake_focus': MentalState(
        name='Awake Focus',
        dominant_bands=['beta', 'alpha'],
        transition_bands=['beta', 'alpha'],
        target_freq_range=(10.0, 15.0),  # Beta → Alpha transition
        purpose='Entry, grounding',
        description='Transition from alert beta to relaxed alpha for focused awareness'
    ),
    
    'relaxed_body': MentalState(
        name='Relaxed Body',
        dominant_bands=['alpha'],
        target_freq_range=(8.0, 12.0),
        purpose='Muscle release',
        description='Pure alpha state for physical relaxation and muscle tension release'
    ),
    
    'mind_awake_body_asleep': MentalState(
        name='Mind Awake / Body Asleep',
        dominant_bands=['theta', 'alpha'],
        target_freq_range=(6.0, 10.0),  # Theta + Alpha blend
        purpose='Core meditation',
        description='Hypnagogic state combining theta relaxation with alpha awareness'
    ),
    
    'deep_inner': MentalState(
        name='Deep Inner',
        dominant_bands=['theta', 'delta'],
        transition_bands=['theta', 'delta'],
        target_freq_range=(2.0, 6.0),  # Theta → Delta transition
        purpose='Deep introspection',
        description='Deep meditative state transitioning from theta to delta for inner exploration'
    ),
    
    'integration': MentalState(
        name='Integration',
        dominant_bands=['alpha', 'beta'],
        transition_bands=['alpha', 'beta'],
        target_freq_range=(12.0, 20.0),  # Alpha → Beta transition
        purpose='Return to waking',
        description='Gradual return from meditative states to active awareness'
    ),
}


def get_state(name: str) -> Optional[MentalState]:
    """Get a mental state by name."""
    return MENTAL_STATES.get(name)


def list_states() -> List[str]:
    """List all available mental state names."""
    return list(MENTAL_STATES.keys())


def get_state_by_band(band_name: str) -> List[MentalState]:
    """Get all states that include a given band."""
    return [state for state in MENTAL_STATES.values() 
            if band_name in state.dominant_bands or 
            (state.transition_bands and band_name in state.transition_bands)]


def analyze_state(
    bandpowers: Dict[str, float],
    threshold: float = 0.3,
    use_relative: bool = True
) -> Tuple[Optional[str], float, Dict[str, float]]:
    """Analyze which mental state best matches the given band powers.
    
    Args:
        bandpowers: Dictionary mapping band names to their power values
        threshold: Minimum confidence threshold (0-1) for state match
        use_relative: If True, treats bandpowers as relative (sum to 1)
    
    Returns:
        Tuple of (state_name, confidence, state_scores)
        - state_name: Best matching state name, or None if below threshold
        - confidence: Confidence score (0-1)
        - state_scores: Dictionary of all state scores
    """
    if not bandpowers:
        return None, 0.0, {}
    
    # Normalize if needed
    if use_relative:
        total = sum(bandpowers.values())
        if total > 0:
            bandpowers = {k: v / total for k, v in bandpowers.items()}
    
    state_scores = {}
    
    for state_name, state in MENTAL_STATES.items():
        score = 0.0
        total_weight = 0.0
        
        # Score based on dominant bands
        for band in state.dominant_bands:
            if band in bandpowers:
                weight = 1.0
                score += bandpowers[band] * weight
                total_weight += weight
        
        # Bonus for transition bands if present
        if state.transition_bands:
            for band in state.transition_bands:
                if band in bandpowers and band not in state.dominant_bands:
                    weight = 0.5
                    score += bandpowers[band] * weight
                    total_weight += weight
        
        # Normalize by number of bands considered
        if total_weight > 0:
            score = score / total_weight
        
        state_scores[state_name] = score
    
    # Find best match
    if not state_scores:
        return None, 0.0, {}
    
    best_state = max(state_scores.items(), key=lambda x: x[1])
    state_name, confidence = best_state
    
    if confidence < threshold:
        return None, confidence, state_scores
    
    return state_name, confidence, state_scores


def get_state_sequence(start_state: str, end_state: str) -> List[str]:
    """Get a suggested sequence of states for transitioning from start to end.
    
    This provides a simple linear progression. More sophisticated choreography
    could be added later.
    """
    state_order = ['awake_focus', 'relaxed_body', 'mind_awake_body_asleep', 
                   'deep_inner', 'integration']
    
    try:
        start_idx = state_order.index(start_state)
        end_idx = state_order.index(end_state)
    except ValueError:
        return [start_state, end_state]
    
    if start_idx <= end_idx:
        return state_order[start_idx:end_idx + 1]
    else:
        # Reverse sequence
        return state_order[end_idx:start_idx + 1][::-1]


def get_state_frequencies(state_name: str, num_points: int = 5) -> np.ndarray:
    """Get an array of frequencies for a state, useful for transitions.
    
    Args:
        state_name: Name of the mental state
        num_points: Number of frequency points to generate
    
    Returns:
        Array of frequencies in Hz
    """
    state = get_state(state_name)
    if not state:
        return np.array([10.0])
    
    if state.target_freq_range:
        low, high = state.target_freq_range
        return np.linspace(low, high, num_points)
    
    # Use dominant band centers
    bands = state.get_band_ranges()
    if bands:
        freqs = [(b[0] + b[1]) / 2.0 for b in bands]
        return np.array(freqs)
    
    return np.array([state.get_primary_freq()])


def analyze_audio_state(
    data: np.ndarray,
    sr: int = 44100,
    threshold: float = 0.3,
    relative: bool = True,
    method: str = 'welch',
    nperseg: int = 1024,
    use_envelope: bool = True
) -> Tuple[Optional[str], float, Dict[str, float], Dict[str, float]]:
    """Analyze audio data to determine which mental state it best represents.
    
    For binaural beats and isochronic tones, the beat/pulse frequency appears
    in the envelope, not the raw audio spectrum. This function automatically
    extracts the envelope for analysis when appropriate.
    
    Args:
        data: Audio samples (mono or stereo)
        sr: Sample rate
        threshold: Minimum confidence threshold for state match
        relative: Use relative band powers
        method: 'welch' or 'fft' for power computation
        nperseg: Segment length for Welch's method
        use_envelope: If True, analyze envelope for stereo signals (binaural beats)
    
    Returns:
        Tuple of (state_name, confidence, state_scores, bandpowers)
        - state_name: Best matching state name, or None if below threshold
        - confidence: Confidence score (0-1)
        - state_scores: Dictionary of all state scores
        - bandpowers: Dictionary of computed band powers
    """
    # Import here to avoid circular import
    from . import analysis
    
    # For stereo signals (likely binaural beats), analyze the envelope
    # to capture the beat frequency rather than the carrier frequency
    if use_envelope and data.ndim == 2 and data.shape[1] >= 2:
        # For binaural beats, the beat frequency is the difference between carrier frequencies
        # The product of two sine waves contains the difference frequency:
        # sin(a) * sin(b) = 0.5 * [cos(a-b) - cos(a+b)]
        # So the product signal will have the beat frequency at low frequencies
        left = data[:, 0]
        right = data[:, 1]
        
        # Multiply channels to extract the difference frequency (beat)
        product = left * right
        product = product - np.mean(product)
        
        # The product contains both sum and difference frequencies
        # The difference (beat) is at low frequencies, which is what we want
        # Analyze the product signal directly - it contains the beat frequency
        bandpowers_dict = analysis.bandpowers(
            product, sr, EEG_BANDS, 
            method=method, 
            relative=relative, 
            nperseg=nperseg
        )
    else:
        # For mono signals or when envelope analysis is disabled, analyze raw audio
        bandpowers_dict = analysis.bandpowers(
            data, sr, EEG_BANDS, 
            method=method, 
            relative=relative, 
            nperseg=nperseg
        )
    
    # Analyze state
    state_name, confidence, state_scores = analyze_state(
        bandpowers_dict, 
        threshold=threshold, 
        use_relative=relative
    )
    
    return state_name, confidence, state_scores, bandpowers_dict

