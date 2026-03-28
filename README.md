# Sound Synchronization Toolkit

A Python toolkit for generating and analyzing audio designed to explore brainwave-targeted stimulation (Delta, Theta, Alpha, Beta, Gamma) with **Mental State Choreography** for guided meditation journeys.

## Features

- Generate pure tones, binaural beats, and isochronic pulses
- **Mental State Choreography**: Define and generate audio for named mental states (Awake Focus, Relaxed Body, Mind Awake/Body Asleep, Deep Inner, Integration)
- **Enhanced Spectrogram Visualization**: High-quality spectrograms with multiple display modes and colormaps
- Compute PSD/FFT and band powers for standard EEG bands
- Analyze audio to detect which mental state it represents
- Create smooth state sequences for meditation journeys
- CLI demos to write WAVs, analyze audio, and visualize spectrograms

Key Brainwave Frequency Bands

- Delta: 0.5–4 Hz — deep sleep, unconscious
- Theta: 4–8 Hz — deep relaxation, drowsiness, memory
- Alpha: 8–12 Hz — relaxed alertness, creativity
- Beta: 12–35 Hz — alertness and active thinking (high-beta linked to stress)
- Gamma: >35 Hz (commonly 35–60 Hz in this toolkit) — concentration, high-level processing

Supported Modes

- `sine`: single-channel or duplicated stereo sine tone at a target frequency
- `binaural`: stereo beats where left/right carriers differ by `beat_freq` (requires headphones)
- `isochronic`: amplitude-modulated tone using a pulse train (single-channel or stereo)

Mode Parameters (quick guide)

- `carrier`: base tone frequency in Hz (commonly 200–1000 Hz for comfortable perception)
- `beat_freq` / `pulse_rate`: target brainwave frequency (e.g., 10 Hz for alpha)
- `duration`: seconds
- `amp`: peak amplitude 0..1 (keep low for comfort; 0.1–0.5 typical)
- `duty`: duty cycle for isochronic pulses (0..1)

Quick Start

1. Create and activate a virtual environment, then install dependencies:

```powershell
python -m venv .venv
. .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

2. Generate a 30s binaural alpha demo (writes `alpha_demo.wav`):

```powershell
python examples/run_demo.py --mode binaural --band alpha --duration 30 --out alpha_demo.wav
```

3. Play the WAV (optional):

```powershell
python examples/run_demo.py --mode binaural --band alpha --duration 30 --out alpha_demo.wav --play
```

## Mental State Choreography

The toolkit includes a **Mental State Choreography** system that maps EEG bands to named mental states, providing a higher-level abstraction for meditation and brainwave entrainment.

### Available Mental States

| State Name | Dominant Bands | Frequency Range | Purpose |
|------------|----------------|-----------------|---------|
| **Awake Focus** | Beta → Alpha | 10-15 Hz | Entry, grounding |
| **Relaxed Body** | Alpha | 8-12 Hz | Muscle release |
| **Mind Awake / Body Asleep** | Theta + Alpha | 6-10 Hz | Core meditation |
| **Deep Inner** | Theta → Delta | 2-6 Hz | Deep introspection |
| **Integration** | Alpha → Beta | 12-20 Hz | Return to waking |

### Generate Audio for All States

```powershell
# List all available states
python examples/state_choreography_demo.py --list

# Generate audio for each state (30 seconds each)
python examples/state_choreography_demo.py --generate awake_focus --duration 30 --out awake_focus.wav
python examples/state_choreography_demo.py --generate relaxed_body --duration 30 --out relaxed_body.wav
python examples/state_choreography_demo.py --generate mind_awake_body_asleep --duration 30 --out mind_awake.wav
python examples/state_choreography_demo.py --generate deep_inner --duration 30 --out deep_inner.wav
python examples/state_choreography_demo.py --generate integration --duration 30 --out integration.wav

# Generate a complete meditation journey (sequence of states)
python examples/state_choreography_demo.py --sequence awake_focus relaxed_body mind_awake_body_asleep deep_inner integration --duration 300 --out meditation_journey.wav

# Generate with frequency transitions within each state
python examples/state_choreography_demo.py --generate relaxed_body --duration 30 --transition --out relaxed_transition.wav
```

### Analyze Audio to Detect State

```powershell
# Analyze an existing audio file to determine its mental state
python examples/state_choreography_demo.py --analyze alpha_demo.wav

# Run full analysis with state detection
python examples/run_analysis.py --in alpha_demo.wav
```

## Spectrogram Visualization

The toolkit includes enhanced spectrogram visualization with multiple display modes and customization options.

### Generate Spectrograms

```powershell
# Basic spectrogram (mono mode)
python examples/plot_spectrogram_demo.py --in alpha_demo.wav --out alpha_spec.png

# Stereo mode (separate left/right channels)
python examples/plot_spectrogram_demo.py --in alpha_demo.wav --spec-mode stereo --out alpha_spec_stereo.png

# Both mode (combined + separate views)
python examples/plot_spectrogram_demo.py --in alpha_demo.wav --spec-mode both --out alpha_spec_both.png

# Custom colormap and frequency range
python examples/plot_spectrogram_demo.py --in alpha_demo.wav --cmap magma --freq-max 50 --out alpha_spec_magma.png

# Generate audio and visualize
python examples/plot_spectrogram_demo.py --generate --mode binaural --band alpha --duration 10 --out alpha_spec.png
```

### Available Colormaps

- `viridis` (default) - Perceptually uniform, good for most cases
- `magma` - Dark to bright, high contrast
- `inferno` - Dark to bright with yellow highlights
- `plasma` - Purple to yellow gradient
- `hot` - Black to red to yellow

### Full Analysis with Spectrograms

```powershell
# Run complete analysis (PSD, envelope, spectrogram, state detection)
python examples/run_analysis.py --in alpha_demo.wav --out-psd alpha_psd.png --out-spec alpha_spec.png

# Custom spectrogram settings
python examples/run_analysis.py --in alpha_demo.wav --spec-mode stereo --spec-cmap inferno --spec-freq-max 60
```

## Programmatic Usage

From Python you can call the helpers in the `sound_sync` package:

### Basic Audio Generation

```python
from sound_sync import synth, analysis

# generate a binaural stereo signal (carrier 440 Hz, 10 Hz beat)
stereo = synth.generate_binaural(440.0, 10.0, duration=30.0)
synth.save_wav('alpha_demo.wav', stereo)

# compute band powers
from sound_sync.analysis import bandpowers
from sound_sync import EEG_BANDS

powers = bandpowers(stereo, sr=44100, bands=EEG_BANDS, relative=True)
print(powers)
```

### Mental State Generation

```python
from sound_sync import generate_for_state, generate_state_sequence, analyze_audio_state, save_wav

# Generate audio for a specific mental state
audio = generate_for_state('relaxed_body', duration=30.0, mode='binaural')
save_wav('relaxed_body.wav', audio)

# Create a meditation journey sequence
sequence = ['awake_focus', 'relaxed_body', 'mind_awake_body_asleep', 'deep_inner', 'integration']
journey = generate_state_sequence(sequence, duration_per_state=60.0, crossfade=1.0)
save_wav('meditation_journey.wav', journey)

# Analyze audio to detect its state
state_name, confidence, scores, bandpowers = analyze_audio_state(audio)
print(f"Detected state: {state_name} (confidence: {confidence:.2%})")
```

### Spectrogram Visualization

```python
from sound_sync import plot_spectrogram
import soundfile as sf

# Load audio
data, sr = sf.read('alpha_demo.wav')

# Basic spectrogram
plot_spectrogram(data, sr, save_path='spec.png')

# Advanced: stereo mode with custom colormap
plot_spectrogram(
    data, sr,
    mode='stereo',
    cmap='magma',
    freq_range=(0, 50),
    title='Alpha Binaural Beat - Stereo View'
)
```

Safety, practical notes, and recommendations

- This toolkit is educational. It is NOT medical advice. Consult qualified professionals for clinical use.
- Binaural beats require stereo headphones; isochronic tones can be played over speakers but close attention to volume and comfort is required.
- Use modest amplitude levels; prolonged exposure at high volumes can damage hearing. We recommend starting below 0.5 peak and lowering as needed.
- For perception and comfort, carriers between ~200–800 Hz often work well. Avoid extreme low/high carriers.
- Timing accuracy depends on your sound hardware and OS; use a sample rate of 44100 or 48000 Hz for best compatibility.

## Files

### Core Modules

- `sound_sync/synth.py`: Synthesis helpers (sine, binaural, isochronic, FM, pink noise, state-based generation)
- `sound_sync/analysis.py`: FFT/PSD, bandpower, filters, spectrogram computation and visualization
- `sound_sync/states.py`: Mental state definitions and state analysis functions
- `sound_sync/__init__.py`: Package exports

### Example Scripts

- `examples/run_demo.py`: CLI demo to create and (optionally) play WAVs
- `examples/run_analysis.py`: Full audio analysis (PSD, spectrogram, state detection)
- `examples/state_choreography_demo.py`: Mental state generation and analysis
- `examples/plot_spectrogram_demo.py`: Standalone spectrogram visualization tool

### Configuration

- `requirements.txt`: Python dependencies

## Quick Reference: Generate All States

```powershell
# Generate all mental states (30s each, binaural mode)
python examples/state_choreography_demo.py --generate awake_focus --duration 30 --out awake_focus.wav
python examples/state_choreography_demo.py --generate relaxed_body --duration 600 --out relaxed_body.wav --carrier 256
python examples/state_choreography_demo.py --generate mind_awake_body_asleep --duration 1200 --out mind_awake.wav --carrier 256
python examples/state_choreography_demo.py --generate deep_inner --duration 600 --out deep_inner.wav --carrier 256
python examples/state_choreography_demo.py --generate integration --duration 120 --out integration.wav --carrier 256

# Generate with isochronic mode
python examples/state_choreography_demo.py --generate relaxed_body --mode isochronic --duration 30 --out relaxed_isochronic.wav

# Generate with frequency transitions
python examples/state_choreography_demo.py --generate deep_inner --transition --duration 30 --out deep_inner_transition.wav

# Create complete meditation journey (5 minutes total, 1 minute per state)
python examples/state_choreography_demo.py --sequence awake_focus relaxed_body mind_awake_body_asleep deep_inner integration --duration 300 --out full_journey.wav
```

## Next Steps

- Add playback tests and CI integration
- Add GUI for interactive parameter control
- Add more sophisticated state transition algorithms
- Add real-time state visualization during playback

License & Disclaimer

This project is provided as-is for exploration and prototyping. Not intended for medical treatment. Use responsibly.