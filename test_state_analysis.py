"""Quick test to verify state analysis works with envelope extraction"""
import soundfile as sf
from sound_sync import analyze_audio_state, get_state

# Test with alpha_demo.wav
print("Testing state analysis with alpha_demo.wav...")
data, sr = sf.read('alpha_demo.wav')
print(f"Loaded: shape={data.shape}, sr={sr}")

# Analyze with envelope (default for stereo)
state_name, confidence, state_scores, bandpowers = analyze_audio_state(
    data, sr, relative=True, use_envelope=True
)

print("\n=== Results with Envelope Analysis ===")
print(f"Detected State: {state_name or 'None'}")
print(f"Confidence: {confidence:.2%}")

print("\nBand Powers (from envelope):")
for band, power in bandpowers.items():
    print(f"  {band:8s}: {power:.6f}")

print("\nState Scores:")
for state, score in sorted(state_scores.items(), key=lambda x: x[1], reverse=True):
    state_obj = get_state(state)
    print(f"  {state_obj.name:25s}: {score:.2%}")

# Also test without envelope for comparison
print("\n=== Comparison: Without Envelope Analysis ===")
state_name2, confidence2, state_scores2, bandpowers2 = analyze_audio_state(
    data, sr, relative=True, use_envelope=False
)

print("Band Powers (from raw audio):")
for band, power in bandpowers2.items():
    print(f"  {band:8s}: {power:.6f}")

