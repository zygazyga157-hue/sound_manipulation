# Brainwave Chladni WebGL

Standalone WebGL2 prototype aligned to `brainwave_chladni_webgl_full_spec.md`.

## Isolation

This project is isolated in `brainwave_chladni_webgl/` and does not modify the Python toolkit runtime.

## Case Studies

The app streams the ZYGA audio set from `../zyga-sm-audios/`:

- `awake-focus.mp3`
- `relaxed_body.mp3`
- `mind_awake_body_asleep.mp3`
- `deep_inner.mp3`
- `integration.mp3`

## Implemented Pipeline

1. Time-domain audio via `AnalyserNode`
2. Envelope follower + DC removal
3. Goertzel extraction at `[2, 6, 10, 20, 40]` Hz
4. Driven damped plate sim (`u,v`) with bi-Laplacian stiffness
5. EMA energy accumulation (`u^2` + optional `v^2` blend)
6. Nodal line rendering (Scientific/Mystical styles)

## Spec Features Implemented

- Scientific and Mystical render modes
- Balanced and Max quality tiers
- Auto-quality adaptive resolution (`1024/768/512/384/256` steps, tier-aware bounds)
- Intensity metric:
  - `intensity = clamp(0.8*gamma + 0.5*beta + 0.2*theta - 0.3*alpha, 0, 1)`
- Intensity-driven remapping:
  - damping (`gamma`) remap
  - drive gain remap
  - frequency-scale drift by dominant band
- Edge clamp mask in sim shader to stabilize boundaries
- Timeline seek + playback controls
- Multi-tab visualization modes:
- `Chladni Plate` (WebGL)
- `Band Rings` (2D polar bands)
- `Phase Portrait` (envelope state-space)
- `Lissajous Trail` (mono delay plot)
- `Sand Field` (band-driven particle drift)

## Controls

- Case study select
- Play / Pause
- Timeline seek
- Reset plate
- Volume
- Drive trim
- Damping trim
- Stiffness (`alpha`)
- Restore (`w0`)
- Nodal level
- Render mode
- Quality tier
- Auto-quality toggle
- Visualization tabs
- Per-tab visualization controls
- Preset save/load/reset per case study (local storage)
- Live band bars, dominant band label, intensity meter, quality/FPS status

## Analysis Patterns And Theories

This section is interpretive guidance for the visualizations. It is not a clinical or diagnostic model.

**Chladni Plate**

Assume: Band energies drive modal patterns; nodal clarity tracks harmonic stability.
Expect: Stable, high-contrast nodal lines during coherent alpha/theta; chaotic flicker under broadband arousal.
Interpret: Symmetry and stillness read as sustained coherence; rapid morphing suggests transient, mixed-band activation.
Meaning: Aesthetic proxy for "ordered vs. agitated" energy distribution, not brainwave ground truth.
Caveats: Sensitive to gain, damping, and quality tier; plate patterns are a stylized simulation.

**Envelope Band Rings**

Assume: Each ring is a normalized band envelope, smoothed for readability.
Expect: A slow, breathing alpha ring in relaxed states; broadened beta/gamma in alert states.
Interpret: Relative ring thickness and glow show band dominance and steadiness.
Meaning: Good for at-a-glance state summary, not temporal dynamics.
Caveats: Over-smoothing can hide short bursts; band mix does not imply mental content.

**Phase Portrait**

Assume: Plot of `env(t)` vs `env(t-τ)` reveals temporal structure.
Expect: Tight, compact loops in stable states; noisy clouds under mixed or unstable input.
Interpret: Compactness implies low variance and steady rhythm; sprawling loops imply variability or modulation.
Meaning: Shows dynamics and stability, not frequency identity.
Caveats: Sensitive to `τ` and envelope smoothing; small changes can reshape the attractor.

**Lissajous Trail**

Assume: Stereo or delayed mono plotted in XY; trail shows recent motion.
Expect: Thin, smooth loops when phase is stable; tangled shapes when phase or envelope drifts.
Interpret: Clean loops imply consistent phase relation; fuzziness implies drift or multi-band interference.
Meaning: Best for "coherence vs drift" visualization.
Caveats: Depends on delay and trail length; not a direct measure of inter-hemispheric coherence.

**Sand Field**

Assume: Particles are pushed by band-weighted drift and envelope-driven jitter.
Expect: Gentle flow fields in calm segments; turbulent scattering during high intensity.
Interpret: Coherent direction implies a dominant band; diffusive motion implies broad activation.
Meaning: Uses motion language to express energy distribution and volatility.
Caveats: Perceptual bias is strong; tune drift/jitter carefully to avoid overstating changes.

## Run

Serve from repository root so relative audio paths resolve:

```powershell
python -m http.server 8080
```

Open:

```text
http://localhost:8080/brainwave_chladni_webgl/
```

## CORS Proxy (For Remote URLs)

Some remote audio sources (including Spotify) block browser access via CORS. A local proxy can solve this for testing.

Start the proxy:

```powershell
node brainwave_chladni_webgl/proxy-server.js
```

Then enable "Use local CORS proxy" in the UI and keep the default base URL:

```text
http://localhost:7070/proxy?url=
```

Notes:
- This proxy is for development and should not be exposed publicly.
- It cannot bypass DRM or provider restrictions; it only adds CORS headers for allowed content.

## Requirements

- Browser with WebGL2
- `EXT_color_buffer_float`
- Local HTTP serving (not `file://`)
