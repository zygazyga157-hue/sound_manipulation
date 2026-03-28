"""
Demonstrate Mental State Choreography

This script shows how to:
1. Generate audio for specific mental states
2. Analyze audio to determine its state
3. Create state sequences for meditation journeys
"""
import argparse
import soundfile as sf
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sound_sync import (
    generate_for_state,
    generate_state_sequence,
    analyze_audio_state,
    list_states,
    get_state,
    get_state_sequence,
    MENTAL_STATES,
)


def print_state_info():
    """Print information about all available states."""
    print("\n=== Available Mental States ===\n")
    for state_name, state in MENTAL_STATES.items():
        print(f"{state.name} ({state_name})")
        print(f"  Dominant Bands: {', '.join(state.dominant_bands)}")
        if state.target_freq_range:
            print(f"  Frequency Range: {state.target_freq_range[0]:.1f}-{state.target_freq_range[1]:.1f} Hz")
        print(f"  Primary Frequency: {state.get_primary_freq():.1f} Hz")
        print(f"  Purpose: {state.purpose}")
        print(f"  Description: {state.description}")
        print()


def main():
    p = argparse.ArgumentParser(
        description='Mental State Choreography Demo',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # List all available states
  python state_choreography_demo.py --list

  # Generate audio for a specific state
  python state_choreography_demo.py --generate relaxed_body --duration 30 --out relaxed.wav

  # Generate a full meditation sequence
  python state_choreography_demo.py --sequence awake_focus deep_inner --duration 60 --out journey.wav

  # Analyze an existing audio file
  python state_choreography_demo.py --analyze alpha_demo.wav
        """
    )
    p.add_argument('--list', action='store_true', help='List all available mental states')
    p.add_argument('--generate', choices=list_states(), help='Generate audio for a specific state')
    p.add_argument('--sequence', nargs='+', choices=list_states(), 
                   help='Generate a sequence of states (e.g., --sequence awake_focus relaxed_body deep_inner)')
    p.add_argument('--analyze', help='Analyze an audio file to determine its state')
    p.add_argument('--mode', choices=['binaural', 'isochronic', 'sine'], default='binaural',
                   help='Audio generation mode')
    p.add_argument('--carrier', type=float, default=440.0, help='Carrier frequency (Hz)')
    p.add_argument('--duration', type=float, default=30.0, 
                   help='Duration per state in seconds (for sequences, total duration is divided)')
    p.add_argument('--transition', action='store_true',
                   help='Use frequency transitions within each state')
    p.add_argument('--out', default='state_demo.wav', help='Output WAV file')
    args = p.parse_args()

    if args.list:
        print_state_info()
        return

    if args.analyze:
        # Analyze existing audio
        print(f"Analyzing {args.analyze}...")
        data, sr = sf.read(args.analyze)
        print(f"Loaded: shape={data.shape}, sr={sr}")
        
        state_name, confidence, state_scores, bandpowers = analyze_audio_state(data, sr)
        
        print("\n=== Analysis Results ===")
        print(f"\nDetected State: {state_name or 'None (below threshold)'}")
        print(f"Confidence: {confidence:.2%}")
        
        print("\nBand Powers:")
        for band, power in bandpowers.items():
            print(f"  {band:8s}: {power:.4f}")
        
        print("\nState Scores:")
        for state, score in sorted(state_scores.items(), key=lambda x: x[1], reverse=True):
            state_obj = get_state(state)
            print(f"  {state_obj.name:25s} ({state:20s}): {score:.2%}")
        
        return

    if args.generate:
        # Generate single state
        state = get_state(args.generate)
        print(f"Generating audio for: {state.name}")
        print(f"  Target frequency: {state.get_primary_freq():.1f} Hz")
        print(f"  Mode: {args.mode}")
        print(f"  Duration: {args.duration}s")
        
        data = generate_for_state(
            args.generate,
            args.duration,
            mode=args.mode,
            carrier=args.carrier,
            transition=args.transition
        )
        
        sf.write(args.out, data, 44100)
        print(f"\nSaved to {args.out}")
        
        # Analyze the generated audio
        print("\nAnalyzing generated audio...")
        state_name, confidence, _, _ = analyze_audio_state(data, 44100)
        print(f"Detected state: {state_name or 'None'}")
        print(f"Confidence: {confidence:.2%}")
        
    elif args.sequence:
        # Generate state sequence
        print(f"Generating state sequence: {' → '.join([get_state(s).name for s in args.sequence])}")
        duration_per_state = args.duration / len(args.sequence)
        print(f"Duration per state: {duration_per_state:.1f}s")
        
        data = generate_state_sequence(
            args.sequence,
            duration_per_state,
            mode=args.mode,
            carrier=args.carrier,
            crossfade=1.0  # 1 second crossfade between states
        )
        
        sf.write(args.out, data, 44100)
        print(f"\nSaved to {args.out}")
        print(f"Total duration: {len(data) / 44100:.1f}s")
        
    else:
        p.print_help()
        print("\nTip: Use --list to see all available states")


if __name__ == '__main__':
    main()

