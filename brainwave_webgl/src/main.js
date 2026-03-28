
const BAND_NAMES = ["delta", "theta", "alpha", "beta", "gamma"];
const BAND_HZ = [2, 6, 10, 20, 40];
const BAND_POSITIONS = new Float32Array([
  0.2, 0.2,
  0.8, 0.2,
  0.5, 0.5,
  0.2, 0.8,
  0.8, 0.8,
]);

const CASE_STUDIES = [
  { id: "awake_focus", title: "Awake Focus", file: "../zyga-sm-audios/awake-focus.mp3", hz: "12-15 Hz (beta-alpha)", purpose: "Entry and orientation", note: "Calm readiness with sharp attention and low emotional noise." },
  { id: "relaxed_body", title: "Relaxed Body", file: "../zyga-sm-audios/relaxed_body.mp3", hz: "8-12 Hz (alpha)", purpose: "Somatic release", note: "Parasympathetic downshift with body relaxation while mind stays awake." },
  { id: "mind_awake_body_asleep", title: "Mind Awake / Body Asleep", file: "../zyga-sm-audios/mind_awake_body_asleep.mp3", hz: "6-10 Hz (theta-alpha)", purpose: "Core meditation", note: "Hypnagogic blend balancing awareness and deep physical disengagement." },
  { id: "deep_inner", title: "Deep Inner", file: "../zyga-sm-audios/deep_inner.mp3", hz: "2-6 Hz (theta-delta)", purpose: "Depth phase", note: "Low-awareness inward descent for symbolic, subconscious processing." },
  { id: "integration", title: "Integration", file: "../zyga-sm-audios/integration.mp3", hz: "8-18 Hz (alpha-beta ascent)", purpose: "Reorientation", note: "Controlled return into functional waking alertness." },
];

const QUALITY_TIERS = {
  balanced: { label: "Balanced", simRes: 512, minAutoRes: 256, dt: 0.01, w0: 28.0, alpha: 1.0, driveRadius: 0.015, driveGainBase: 28.0, energyK: 0.02, freqScale: 8.0 },
  max: { label: "Max Detail", simRes: 1024, minAutoRes: 384, dt: 0.008, w0: 30.0, alpha: 1.3, driveRadius: 0.012, driveGainBase: 22.0, energyK: 0.018, freqScale: 10.0 },
};

const AUTO_RES_STEPS = [256, 384, 512, 768, 1024];

const RENDER_MODES = {
  scientific: { label: "Scientific", levelMul: 1.0, widthMul: 4.0, linePow: 1.8, glow: 0.0, velocityMix: 0.0 },
  mystical: { label: "Mystical", levelMul: 1.25, widthMul: 8.0, linePow: 1.4, glow: 0.35, velocityMix: 0.35 },
};

const LISSAJOUS_MODES = {
  stereo_lr: "Stereo (L/R)",
  mono_delay: "Mono Delay (raw)",
  env_adaptive: "Envelope Delay (adaptive tau)",
};

const BAND_STATE_HINT = {
  delta: "Deep Inner",
  theta: "MABA",
  alpha: "Relaxed Body",
  beta: "Awake Focus",
  gamma: "High Arousal",
};

const canvas = document.getElementById("gl-canvas");
const canvas2d = document.getElementById("viz-canvas-2d");
const vizStage = document.querySelector(".viz-stage");
const vizTabs = Array.from(document.querySelectorAll(".viz-tab"));
const audioEl = document.getElementById("source-audio");
const caseSelect = document.getElementById("case-study");
const caseCaption = document.getElementById("case-caption");
const customAudioInput = document.getElementById("custom-audio");
const customAudioNameEl = document.getElementById("custom-audio-name");
const customAudioUrlInput = document.getElementById("custom-audio-url");
const customAudioUrlBtn = document.getElementById("custom-audio-load");
const customAudioProxyCheck = document.getElementById("custom-audio-proxy");
const customAudioProxyUrlInput = document.getElementById("custom-audio-proxy-url");
const customAudioUrlNoteEl = document.getElementById("custom-audio-url-note");
const playToggleBtn = document.getElementById("play-toggle");
const resetSimBtn = document.getElementById("reset-sim");
const seekInput = document.getElementById("seek");
const timeReadoutEl = document.getElementById("time-readout");
const volumeInput = document.getElementById("volume");
const dominantBandEl = document.getElementById("dominant-band");
const trackTitleEl = document.getElementById("track-title");
const trackNoteEl = document.getElementById("track-note");
const statusWebGLEl = document.getElementById("status-webgl");
const statusFloatEl = document.getElementById("status-float");
const statusAudioEl = document.getElementById("status-audio");
const statusQualityEl = document.getElementById("status-quality");
const bandMetersEl = document.getElementById("band-meters");
const intensityFillEl = document.getElementById("intensity-fill");
const intensityValueEl = document.getElementById("intensity-value");
const vizControlsEl = document.getElementById("viz-controls");
const presetSaveBtn = document.getElementById("preset-save");
const presetLoadBtn = document.getElementById("preset-load");
const presetResetBtn = document.getElementById("preset-reset");
const presetNoteEl = document.getElementById("preset-note");
const railToggleBtn = document.getElementById("rail-toggle");
const controlRailEl = document.getElementById("control-rail");
const railBackdropEl = document.getElementById("rail-backdrop");
const aboutOpenBtn = document.getElementById("about-open");
const aboutCloseBtn = document.getElementById("about-close");
const aboutModalEl = document.getElementById("about-modal");
const modeBadgeEl = document.getElementById("mode-badge");
const bottomBandEl = document.getElementById("bottom-band");
const bottomIntensityEl = document.getElementById("bottom-intensity");
const bottomQualityEl = document.getElementById("bottom-quality");
const bottomFpsEl = document.getElementById("bottom-fps");
const bottomTimeEl = document.getElementById("bottom-time");
const thermalDotEl = document.getElementById("thermal-dot");
const srStatusEl = document.getElementById("sr-status");

const bandMeterRows = [];
const vizLabels = {
  chladni: "Chladni Plate",
  rings: "Band Rings",
  phase: "Phase Portrait",
  lissajous: "Lissajous Trail",
  sand: "Sand Field",
};

const state = {
  audioCtx: null,
  analyser: null,
  leftAnalyser: null,
  rightAnalyser: null,
  channelSplitter: null,
  gainNode: null,
  mediaSource: null,
  timeBuf: null,
  leftTimeBuf: null,
  rightTimeBuf: null,
  lastTimeBuf: new Float32Array(2048),
  envelopeValue: 0,
  envelopeLPHz: 120,
  envelopeSampleRate: 200,
  envelopeRing: new Float32Array(2048),
  envelopeSnapshot: new Float32Array(2048),
  envelopeWork: new Float32Array(2048),
  envelopeWrite: 0,
  envelopeCount: 0,
  downsampleClock: 0,
  downsampleAccumulator: 0,
  downsampleCount: 0,
  bandOut: new Float32Array(BAND_NAMES.length),
  bandSmoothed: new Float32Array(BAND_NAMES.length),
  bandMax: new Float32Array(BAND_NAMES.length).fill(1e-6),
  dominantIndex: -1,
  intensity: 0,
  meanAmp: 0,
  renderMode: "scientific",
  simFreqScaleCurrent: QUALITY_TIERS.balanced.freqScale,
  simBandFreq: new Float32Array(BAND_HZ.length),
  glApp: null,
  simTime: 0,
  rafId: null,
  activeViz: "chladni",
  ctx2d: null,
  particleField: null,
  vizConfig: {
    rings: { thickness: 0.55, glow: 0.25 },
    phase: { tau: 10, trail: 600, stroke: 1.2 },
    lissajous: {
      mode: "stereo_lr",
      delay: 24,
      adaptiveTau: 24,
      adaptiveMinTau: 6,
      adaptiveMaxTau: 72,
      adaptiveSmooth: 0.2,
      adaptiveScale: 1.0,
      trail: 900,
      stroke: 1.1,
    },
    sand: { count: 1400, drift: 0.35, jitter: 0.25, settle: 0.985 },
  },
  selectedCaseIndex: 0,
  isSeeking: false,
  customAudioUrl: null,
  customAudioName: null,
  uiLastUpdateMs: 0,
  uiRailOpen: false,
  quality: { tier: "balanced", auto: true, targetSize: QUALITY_TIERS.balanced.simRes, currentSize: 0, frameTimes: [], avgFrameMs: 16.7, lastFrameNow: 0, lastQualityChangeMs: 0 },
};

updateSimBandFreq(state.simFreqScaleCurrent);
init();
registerServiceWorker();
function init() {
  normalizeLissajousConfig();
  initCaseStudySelector();
  initBandMeters();
  wireUI();
  syncRailForViewport();
  state.ctx2d = canvas2d.getContext("2d");
  setActiveViz("chladni");
  initVizControls();
  initParticleField();

  applyTier("balanced", true);
  if (state.ui.renderModeSelect) {
    state.ui.renderModeSelect.value = state.renderMode;
  }
  if (state.ui.autoQualityCheckbox) {
    state.ui.autoQualityCheckbox.checked = state.quality.auto;
  }
  if (state.ui.qualityTierSelect) {
    state.ui.qualityTierSelect.value = state.quality.tier;
  }
  updateModeBadge();
  updateBottomStrip(true);

  loadCaseStudy(0);

  const tierCfg = QUALITY_TIERS[state.quality.tier];
  state.glApp = initWebGL(canvas, tierCfg.simRes, tierCfg.minAutoRes);
  if (!state.glApp) {
    trackNoteEl.textContent = "WebGL2 or float render targets unavailable in this browser.";
    return;
  }

  state.quality.currentSize = state.glApp.simSize;
  updateQualityStatus();
  startLoop();
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {
      // Service worker registration is optional for local dev.
    });
  });
}

function initCaseStudySelector() {
  CASE_STUDIES.forEach((study, idx) => {
    const option = document.createElement("option");
    option.value = String(idx);
    option.textContent = study.title;
    caseSelect.appendChild(option);
  });
}

function initBandMeters() {
  BAND_NAMES.forEach((name) => {
    const row = document.createElement("div");
    row.className = "band-row";
    const label = document.createElement("span");
    label.className = "band-label";
    label.textContent = name;

    const track = document.createElement("div");
    track.className = "band-track";
    const fill = document.createElement("div");
    fill.className = "band-fill";
    track.appendChild(fill);

    const value = document.createElement("span");
    value.textContent = "0.00";

    row.appendChild(label);
    row.appendChild(track);
    row.appendChild(value);
    bandMetersEl.appendChild(row);
    bandMeterRows.push({ fill, value, name });
  });
}

function setActiveViz(viz) {
  const next = vizLabels[viz] ? viz : "chladni";
  state.activeViz = next;
  if (vizStage) {
    vizStage.dataset.mode = next;
  }
  vizTabs.forEach((tab) => {
    const isActive = tab.dataset.viz === next;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", isActive ? "true" : "false");
  });
  if (resetSimBtn) {
    resetSimBtn.textContent = next === "chladni" ? "Reset Plate" : "Reset Visuals";
  }
  renderVizControls(next);
}

function initVizControls() {
  renderVizControls(state.activeViz);
}

function renderVizControls(mode) {
  if (!vizControlsEl) {
    return;
  }
  normalizeLissajousConfig();
  vizControlsEl.innerHTML = "";
  state.ui = {
    driveGainInput: null,
    dampingInput: null,
    stiffnessInput: null,
    restoreInput: null,
    lineLevelInput: null,
    renderModeSelect: null,
    qualityTierSelect: null,
    autoQualityCheckbox: null,
    qualityNoteEl: null,
  };
  const block = document.createElement("div");
  block.className = "viz-control";

  const renderLabel = document.createElement("label");
  renderLabel.setAttribute("for", "render-mode");
  renderLabel.textContent = "Render Mode";
  const renderSelect = document.createElement("select");
  renderSelect.id = "render-mode";
  Object.keys(RENDER_MODES).forEach((key) => {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = `${RENDER_MODES[key].label}`;
    renderSelect.appendChild(opt);
  });
  renderSelect.value = state.renderMode;
  renderSelect.addEventListener("change", () => {
    state.renderMode = renderSelect.value in RENDER_MODES ? renderSelect.value : "scientific";
    updateModeBadge();
    setQualityNote(`Render mode set to ${RENDER_MODES[state.renderMode].label}.`);
    updateQualityStatus();
  });
  state.ui.renderModeSelect = renderSelect;
  block.appendChild(renderLabel);
  block.appendChild(renderSelect);

  const qualityLabel = document.createElement("label");
  qualityLabel.setAttribute("for", "quality-tier");
  qualityLabel.textContent = "Quality Tier";
  const qualitySelect = document.createElement("select");
  qualitySelect.id = "quality-tier";
  Object.keys(QUALITY_TIERS).forEach((key) => {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = QUALITY_TIERS[key].label;
    qualitySelect.appendChild(opt);
  });
  qualitySelect.value = state.quality.tier;
  qualitySelect.addEventListener("change", () => {
    applyTier(qualitySelect.value, true);
  });
  state.ui.qualityTierSelect = qualitySelect;
  block.appendChild(qualityLabel);
  block.appendChild(qualitySelect);

  const checkLabel = document.createElement("label");
  checkLabel.className = "checkline";
  checkLabel.setAttribute("for", "auto-quality");
  const check = document.createElement("input");
  check.type = "checkbox";
  check.id = "auto-quality";
  check.checked = state.quality.auto;
  const checkText = document.createElement("span");
  checkText.textContent = "Auto quality adaptation";
  checkLabel.appendChild(check);
  checkLabel.appendChild(checkText);
  check.addEventListener("change", () => {
    state.quality.auto = check.checked;
    state.quality.frameTimes.length = 0;
    if (!state.quality.auto && state.glApp) {
      setSimulationResolution(state.quality.targetSize, QUALITY_TIERS[state.quality.tier].minAutoRes);
      setQualityNote("Adaptive resolution disabled. Manual tier resolution locked.");
    } else {
      setQualityNote("Adaptive resolution enabled.");
    }
    updateQualityStatus();
  });
  state.ui.autoQualityCheckbox = check;
  block.appendChild(checkLabel);

  const note = document.createElement("p");
  note.className = "caption";
  note.textContent = state.quality.auto ? "Adaptive resolution enabled." : "Adaptive resolution disabled.";
  state.ui.qualityNoteEl = note;
  block.appendChild(note);

  if (mode === "chladni") {
    const tuning = document.createElement("details");
    tuning.className = "tuning-accordion";
    tuning.open = false;
    const summary = document.createElement("summary");
    summary.textContent = "Tuning (Advanced)";
    tuning.appendChild(summary);

    const drive = makeSlider("Drive Trim", "drive-gain", 0.45, 2.2, 0.01, getChladniValue("driveGain", 1.0), (value) => {
      state.ui.driveGainInput.value = value;
    });
    state.ui.driveGainInput = drive.querySelector("input");
    tuning.appendChild(drive);

    const damping = makeSlider("Damping Trim", "damping", 0.55, 1.8, 0.01, getChladniValue("damping", 1.0), (value) => {
      state.ui.dampingInput.value = value;
    });
    state.ui.dampingInput = damping.querySelector("input");
    tuning.appendChild(damping);

    const stiff = makeSlider("Stiffness (alpha)", "stiffness", 0.05, 2.5, 0.01, getChladniValue("stiffness", QUALITY_TIERS[state.quality.tier].alpha), (value) => {
      state.ui.stiffnessInput.value = value;
    });
    state.ui.stiffnessInput = stiff.querySelector("input");
    tuning.appendChild(stiff);

    const restore = makeSlider("Restore (w0)", "restore", 4, 55, 1, getChladniValue("restore", QUALITY_TIERS[state.quality.tier].w0), (value) => {
      state.ui.restoreInput.value = value;
    });
    state.ui.restoreInput = restore.querySelector("input");
    tuning.appendChild(restore);

    const level = makeSlider("Nodal Level", "line-level", 0.0001, 0.05, 0.0001, getChladniValue("lineLevel", 0.003), (value) => {
      state.ui.lineLevelInput.value = value;
    });
    state.ui.lineLevelInput = level.querySelector("input");
    tuning.appendChild(level);

    block.appendChild(tuning);
  } else if (mode === "rings") {
    block.appendChild(makeSlider("Ring Thickness", "rings-thickness", 0.2, 1.2, 0.01, state.vizConfig.rings.thickness, (value) => {
      state.vizConfig.rings.thickness = value;
    }));
    block.appendChild(makeSlider("Ring Glow", "rings-glow", 0, 0.8, 0.01, state.vizConfig.rings.glow, (value) => {
      state.vizConfig.rings.glow = value;
    }));
  } else if (mode === "phase") {
    block.appendChild(makeSlider("Tau (lag)", "phase-tau", 2, 60, 1, state.vizConfig.phase.tau, (value) => {
      state.vizConfig.phase.tau = Math.round(value);
    }));
    block.appendChild(makeSlider("Trail Length", "phase-trail", 200, 1600, 10, state.vizConfig.phase.trail, (value) => {
      state.vizConfig.phase.trail = Math.round(value);
    }));
    block.appendChild(makeSlider("Stroke Width", "phase-stroke", 0.5, 3.0, 0.1, state.vizConfig.phase.stroke, (value) => {
      state.vizConfig.phase.stroke = value;
    }));
  } else if (mode === "lissajous") {
    const modeLabel = document.createElement("label");
    modeLabel.setAttribute("for", "liss-mode");
    modeLabel.textContent = "Lissajous Source";
    const modeSelect = document.createElement("select");
    modeSelect.id = "liss-mode";
    Object.keys(LISSAJOUS_MODES).forEach((key) => {
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = LISSAJOUS_MODES[key];
      modeSelect.appendChild(opt);
    });
    modeSelect.value = state.vizConfig.lissajous.mode;
    modeSelect.addEventListener("change", () => {
      state.vizConfig.lissajous.mode = modeSelect.value in LISSAJOUS_MODES ? modeSelect.value : "stereo_lr";
      if (state.vizConfig.lissajous.mode === "env_adaptive" && !Number.isFinite(state.vizConfig.lissajous.adaptiveTau)) {
        state.vizConfig.lissajous.adaptiveTau = 24;
      }
      renderVizControls("lissajous");
    });
    block.appendChild(modeLabel);
    block.appendChild(modeSelect);

    block.appendChild(makeSlider("Trail Length", "liss-trail", 200, 2000, 10, state.vizConfig.lissajous.trail, (value) => {
      state.vizConfig.lissajous.trail = Math.round(value);
    }));
    block.appendChild(makeSlider("Stroke Width", "liss-stroke", 0.5, 3.0, 0.1, state.vizConfig.lissajous.stroke, (value) => {
      state.vizConfig.lissajous.stroke = value;
    }));

    if (state.vizConfig.lissajous.mode === "mono_delay") {
      block.appendChild(makeSlider("Delay (raw mode)", "liss-delay", 4, 120, 1, state.vizConfig.lissajous.delay, (value) => {
        state.vizConfig.lissajous.delay = Math.round(value);
      }));
    }

    if (state.vizConfig.lissajous.mode === "env_adaptive") {
      block.appendChild(makeSlider("Tau Min", "liss-adapt-min", 2, 120, 1, state.vizConfig.lissajous.adaptiveMinTau, (value) => {
        state.vizConfig.lissajous.adaptiveMinTau = Math.round(value);
        state.vizConfig.lissajous.adaptiveMaxTau = Math.max(
          state.vizConfig.lissajous.adaptiveMaxTau,
          state.vizConfig.lissajous.adaptiveMinTau + 1
        );
      }));
      block.appendChild(makeSlider("Tau Max", "liss-adapt-max", 4, 180, 1, state.vizConfig.lissajous.adaptiveMaxTau, (value) => {
        state.vizConfig.lissajous.adaptiveMaxTau = Math.round(value);
        state.vizConfig.lissajous.adaptiveMinTau = Math.min(
          state.vizConfig.lissajous.adaptiveMinTau,
          state.vizConfig.lissajous.adaptiveMaxTau - 1
        );
      }));
      block.appendChild(makeSlider("Adaptive Scale", "liss-adapt-scale", 0.5, 2.0, 0.05, state.vizConfig.lissajous.adaptiveScale, (value) => {
        state.vizConfig.lissajous.adaptiveScale = value;
      }));
      block.appendChild(makeSlider("Adaptive Smooth", "liss-adapt-smooth", 0.05, 0.6, 0.01, state.vizConfig.lissajous.adaptiveSmooth, (value) => {
        state.vizConfig.lissajous.adaptiveSmooth = value;
      }));
      const tauInfo = document.createElement("p");
      tauInfo.className = "caption";
      tauInfo.textContent = `Current adaptive tau: ${Math.round(state.vizConfig.lissajous.adaptiveTau)}`;
      block.appendChild(tauInfo);
    }

    const modeHint = document.createElement("p");
    modeHint.className = "caption";
    if (state.vizConfig.lissajous.mode === "stereo_lr") {
      modeHint.textContent = "Stereo mode maps Left channel to X and Right channel to Y.";
    } else if (state.vizConfig.lissajous.mode === "mono_delay") {
      modeHint.textContent = "Mono delay mode compares the signal against a raw delayed copy.";
    } else {
      modeHint.textContent = "Adaptive mode derives tau from dominant band and intensity.";
    }
    block.appendChild(modeHint);
  } else if (mode === "sand") {
    block.appendChild(makeSlider("Particle Count", "sand-count", 300, 5000, 50, state.vizConfig.sand.count, (value) => {
      state.vizConfig.sand.count = Math.round(value);
      initParticleField();
    }));
    block.appendChild(makeSlider("Drift", "sand-drift", 0.05, 1.2, 0.01, state.vizConfig.sand.drift, (value) => {
      state.vizConfig.sand.drift = value;
    }));
    block.appendChild(makeSlider("Jitter", "sand-jitter", 0, 1.0, 0.01, state.vizConfig.sand.jitter, (value) => {
      state.vizConfig.sand.jitter = value;
    }));
    block.appendChild(makeSlider("Settle", "sand-settle", 0.9, 0.999, 0.001, state.vizConfig.sand.settle, (value) => {
      state.vizConfig.sand.settle = value;
    }));
  } else {
    block.appendChild(makeHint("Select a visualization tab to reveal its controls."));
  }

  vizControlsEl.appendChild(block);
}

function setQualityNote(text) {
  if (state.ui.qualityNoteEl) {
    state.ui.qualityNoteEl.textContent = text;
  }
}

function normalizeLissajousConfig() {
  if (!state.vizConfig.lissajous) {
    state.vizConfig.lissajous = {};
  }
  const cfg = state.vizConfig.lissajous;
  if (!(cfg.mode in LISSAJOUS_MODES)) {
    cfg.mode = "stereo_lr";
  }
  if (!Number.isFinite(cfg.delay)) {
    cfg.delay = 24;
  }
  if (!Number.isFinite(cfg.adaptiveTau)) {
    cfg.adaptiveTau = 24;
  }
  if (!Number.isFinite(cfg.adaptiveMinTau)) {
    cfg.adaptiveMinTau = 6;
  }
  if (!Number.isFinite(cfg.adaptiveMaxTau)) {
    cfg.adaptiveMaxTau = 72;
  }
  if (!Number.isFinite(cfg.adaptiveSmooth)) {
    cfg.adaptiveSmooth = 0.2;
  }
  if (!Number.isFinite(cfg.adaptiveScale)) {
    cfg.adaptiveScale = 1.0;
  }
  cfg.adaptiveMinTau = clamp(Math.round(cfg.adaptiveMinTau), 2, 120);
  cfg.adaptiveMaxTau = clamp(Math.round(cfg.adaptiveMaxTau), cfg.adaptiveMinTau + 1, 180);
  cfg.adaptiveSmooth = clamp(cfg.adaptiveSmooth, 0.05, 0.6);
  cfg.adaptiveScale = clamp(cfg.adaptiveScale, 0.5, 2.0);
  if (!Number.isFinite(cfg.trail)) {
    cfg.trail = 900;
  }
  if (!Number.isFinite(cfg.stroke)) {
    cfg.stroke = 1.1;
  }
}

function getDefaultLissajousModeForStudy(study) {
  return "stereo_lr";
}

function updateModeBadge() {
  if (!modeBadgeEl) {
    return;
  }
  const key = state.renderMode in RENDER_MODES ? state.renderMode : "scientific";
  modeBadgeEl.textContent = `MODE: ${RENDER_MODES[key].label.toUpperCase()}`;
}

function setRailOpen(open) {
  state.uiRailOpen = Boolean(open);
  const shell = document.querySelector(".lab-shell");
  if (shell) {
    if (window.innerWidth <= 1023) {
      shell.classList.toggle("rail-open", state.uiRailOpen);
      shell.classList.remove("rail-collapsed");
    } else {
      shell.classList.remove("rail-open");
      shell.classList.toggle("rail-collapsed", !state.uiRailOpen);
    }
  }
  if (railToggleBtn) {
    railToggleBtn.setAttribute("aria-expanded", state.uiRailOpen ? "true" : "false");
  }
}

function syncRailForViewport() {
  if (window.innerWidth <= 1023) {
    setRailOpen(false);
  } else {
    setRailOpen(true);
  }
}

function setAboutModalOpen(open) {
  if (!aboutModalEl) {
    return;
  }
  aboutModalEl.classList.toggle("show", Boolean(open));
  aboutModalEl.setAttribute("aria-hidden", open ? "false" : "true");
}

function updateBottomStrip(force) {
  const now = performance.now();
  if (!force && (now - state.uiLastUpdateMs) < 80) {
    return;
  }
  state.uiLastUpdateMs = now;

  const dominant = state.dominantIndex >= 0 ? BAND_NAMES[state.dominantIndex].toUpperCase() : "--";
  const cfg = QUALITY_TIERS[state.quality.tier];
  const size = state.quality.currentSize || cfg.simRes;
  const fps = state.quality.avgFrameMs > 0 ? Math.round(1000 / state.quality.avgFrameMs) : 0;
  const qualityMode = state.quality.auto ? "AUTO" : "MANUAL";
  const timeText = timeReadoutEl ? timeReadoutEl.textContent : "00:00 / 00:00";

  if (bottomBandEl) {
    bottomBandEl.textContent = `BAND: ${dominant}`;
  }
  if (bottomIntensityEl) {
    bottomIntensityEl.textContent = `INTENSITY: ${state.intensity.toFixed(2)}`;
  }
  if (bottomQualityEl) {
    bottomQualityEl.textContent = `QUALITY: ${qualityMode} / ${size}`;
  }
  if (bottomFpsEl) {
    bottomFpsEl.textContent = `FPS: ${fps}`;
  }
  if (bottomTimeEl) {
    bottomTimeEl.textContent = `TIME: ${timeText}`;
  }
  if (thermalDotEl) {
    thermalDotEl.classList.remove("warm", "hot");
    if (fps < 38) {
      thermalDotEl.classList.add("hot");
    } else if (fps < 52) {
      thermalDotEl.classList.add("warm");
    }
  }
  if (srStatusEl) {
    srStatusEl.textContent = `Band ${dominant}, intensity ${state.intensity.toFixed(2)}, quality ${qualityMode} ${size}, fps ${fps}.`;
  }
}

function getChladniValue(key, fallback) {
  if (key === "driveGain" && state.ui.driveGainInput) return Number(state.ui.driveGainInput.value);
  if (key === "damping" && state.ui.dampingInput) return Number(state.ui.dampingInput.value);
  if (key === "stiffness" && state.ui.stiffnessInput) return Number(state.ui.stiffnessInput.value);
  if (key === "restore" && state.ui.restoreInput) return Number(state.ui.restoreInput.value);
  if (key === "lineLevel" && state.ui.lineLevelInput) return Number(state.ui.lineLevelInput.value);
  return fallback;
}

function makeSlider(label, id, min, max, step, value, onInput) {
  const wrapper = document.createElement("div");
  const lab = document.createElement("label");
  lab.setAttribute("for", id);
  lab.textContent = label;
  const input = document.createElement("input");
  input.id = id;
  input.type = "range";
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.addEventListener("input", () => {
    onInput(Number(input.value));
  });
  wrapper.appendChild(lab);
  wrapper.appendChild(input);
  return wrapper;
}

function makeHint(text) {
  const p = document.createElement("p");
  p.className = "caption";
  p.textContent = text;
  return p;
}

function wireUI() {
  if (railToggleBtn) {
    railToggleBtn.addEventListener("click", () => {
      setRailOpen(!state.uiRailOpen);
    });
  }
  if (railBackdropEl) {
    railBackdropEl.addEventListener("click", () => {
      setRailOpen(false);
    });
  }
  if (aboutOpenBtn) {
    aboutOpenBtn.addEventListener("click", () => {
      setAboutModalOpen(true);
    });
  }
  if (aboutCloseBtn) {
    aboutCloseBtn.addEventListener("click", () => {
      setAboutModalOpen(false);
    });
  }
  if (aboutModalEl) {
    aboutModalEl.addEventListener("click", (event) => {
      if (event.target === aboutModalEl) {
        setAboutModalOpen(false);
      }
    });
  }
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setAboutModalOpen(false);
      setRailOpen(false);
    }
  });

  vizTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const viz = tab.dataset.viz;
      setActiveViz(viz);
      if (window.innerWidth <= 1023) {
        setRailOpen(false);
      }
    });
  });

  caseSelect.addEventListener("change", (event) => {
    loadCaseStudy(Number(event.target.value));
  });

  if (customAudioInput) {
    customAudioInput.addEventListener("change", (event) => {
      const input = event.target;
      if (!input.files || input.files.length === 0) {
        return;
      }
      loadCustomAudio(input.files[0]);
    });
  }
  if (customAudioUrlBtn && customAudioUrlInput) {
    customAudioUrlBtn.addEventListener("click", () => {
      const url = customAudioUrlInput.value.trim();
      if (!url) {
        if (customAudioUrlNoteEl) {
          customAudioUrlNoteEl.textContent = "Paste a URL before loading.";
        }
        return;
      }
      const useProxy = Boolean(customAudioProxyCheck?.checked);
      const proxyBase = customAudioProxyUrlInput?.value?.trim() || "";
      loadCustomAudioUrl(url, useProxy, proxyBase);
    });
  }
  if (customAudioUrlInput) {
    customAudioUrlInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        customAudioUrlBtn?.click();
      }
    });
  }

  playToggleBtn.addEventListener("click", async () => {
    await togglePlayback();
  });

  resetSimBtn.addEventListener("click", () => {
    resetVisuals();
  });

  volumeInput.addEventListener("input", () => {
    if (state.gainNode) {
      state.gainNode.gain.value = Number(volumeInput.value);
    }
  });

  // Chladni-specific controls are created per-tab in renderVizControls.

  presetSaveBtn.addEventListener("click", () => {
    savePresetForCase();
  });
  presetLoadBtn.addEventListener("click", () => {
    loadPresetForCase(true);
  });
  presetResetBtn.addEventListener("click", () => {
    resetPresetForCase();
  });

  seekInput.addEventListener("pointerdown", () => {
    state.isSeeking = true;
  });

  window.addEventListener("pointerup", () => {
    state.isSeeking = false;
  });

  seekInput.addEventListener("input", () => {
    if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
      audioEl.currentTime = Number(seekInput.value);
      updateTimeReadout();
    }
  });

  audioEl.addEventListener("loadedmetadata", () => {
    if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
      seekInput.max = String(audioEl.duration);
      seekInput.value = "0";
    }
    updateTimeReadout();
  });

  audioEl.addEventListener("timeupdate", () => {
    if (!state.isSeeking && Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
      seekInput.value = String(audioEl.currentTime);
    }
    updateTimeReadout();
  });

  audioEl.addEventListener("pause", () => {
    playToggleBtn.textContent = "Play";
    statusAudioEl.textContent = state.audioCtx ? "Paused" : "Idle";
    updateBottomStrip(true);
  });

  audioEl.addEventListener("play", () => {
    playToggleBtn.textContent = "Pause";
    statusAudioEl.textContent = "Running";
    updateBottomStrip(true);
  });

  window.addEventListener("resize", () => {
    syncRailForViewport();
    if (state.glApp) {
      resizeCanvasToDisplaySize(state.glApp.gl, canvas);
    }
  });
}

function loadCustomAudio(file) {
  if (!file) {
    return;
  }

  if (state.customAudioUrl) {
    URL.revokeObjectURL(state.customAudioUrl);
  }
  const objectUrl = URL.createObjectURL(file);
  state.customAudioUrl = objectUrl;
  state.customAudioName = file.name || "Custom Audio";
  if (customAudioUrlInput) {
    customAudioUrlInput.value = "";
  }

  const wasPlaying = !audioEl.paused;
  audioEl.src = objectUrl;
  audioEl.load();

  caseCaption.textContent = "Custom upload | Local file";
  trackTitleEl.textContent = `Track: ${state.customAudioName}`;
  trackNoteEl.textContent = "Custom audio loaded. Press Play to begin analysis.";
  if (customAudioNameEl) {
    customAudioNameEl.textContent = state.customAudioName;
  }
  if (customAudioUrlNoteEl) {
    customAudioUrlNoteEl.textContent = "Remote URLs must allow audio playback (CORS).";
  }
  state.vizConfig.lissajous.mode = "stereo_lr";
  if (state.activeViz === "lissajous") {
    renderVizControls("lissajous");
  }

  resetBandAnalysisState();
  updateBottomStrip(true);
  if (wasPlaying) {
    audioEl.play().catch(() => {
      statusAudioEl.textContent = "Ready";
    });
  }
}

function loadCustomAudioUrl(url, useProxy, proxyBase) {
  if (!url) {
    return;
  }
  if (!/^https?:\/\//i.test(url)) {
    if (customAudioUrlNoteEl) {
      customAudioUrlNoteEl.textContent = "URL must start with http:// or https://";
    }
    return;
  }

  if (state.customAudioUrl) {
    URL.revokeObjectURL(state.customAudioUrl);
    state.customAudioUrl = null;
  }
  state.customAudioName = url;

  const wasPlaying = !audioEl.paused;
  let src = url;
  if (useProxy && proxyBase) {
    const encoded = encodeURIComponent(url);
    src = `${proxyBase}${encoded}`;
  }
  audioEl.src = src;
  audioEl.load();

  caseCaption.textContent = "Custom URL | Remote source";
  trackTitleEl.textContent = useProxy ? "Track: Custom URL (proxied)" : "Track: Custom URL";
  trackNoteEl.textContent = "Remote audio loaded. Press Play to begin analysis.";
  if (customAudioNameEl) {
    customAudioNameEl.textContent = url;
  }
  if (customAudioUrlNoteEl) {
    customAudioUrlNoteEl.textContent = useProxy
      ? "If playback fails, confirm the proxy is running and reachable."
      : "If playback fails, the source may block CORS.";
  }
  state.vizConfig.lissajous.mode = "stereo_lr";
  if (state.activeViz === "lissajous") {
    renderVizControls("lissajous");
  }

  resetBandAnalysisState();
  updateBottomStrip(true);
  if (wasPlaying) {
    audioEl.play().catch(() => {
      statusAudioEl.textContent = "Ready";
    });
  }
}

function resetVisuals() {
  resetBandAnalysisState();
  state.simTime = 0;

  if (state.glApp) {
    resetSimulation(state.glApp);
  }

  if (state.ctx2d) {
    const w = canvas2d.width || canvas2d.clientWidth;
    const h = canvas2d.height || canvas2d.clientHeight;
    state.ctx2d.clearRect(0, 0, w, h);
  }

  if (state.activeViz === "sand") {
    initParticleField();
  }
  updateBottomStrip(true);
}

function loadCaseStudy(index) {
  const nextIndex = clamp(Math.round(index), 0, CASE_STUDIES.length - 1);
  state.selectedCaseIndex = nextIndex;
  const study = CASE_STUDIES[nextIndex];
  const wasPlaying = !audioEl.paused;

  caseSelect.value = String(nextIndex);
  audioEl.src = study.file;
  audioEl.load();

  caseCaption.textContent = `${study.purpose} | ${study.hz}`;
  trackTitleEl.textContent = `Track: ${study.title}`;
  trackNoteEl.textContent = study.note;
  if (customAudioNameEl) {
    customAudioNameEl.textContent = "Load a local audio file to analyze.";
  }
  state.vizConfig.lissajous.mode = getDefaultLissajousModeForStudy(study);
  state.vizConfig.lissajous.adaptiveTau = 24;
  if (state.activeViz === "lissajous") {
    renderVizControls("lissajous");
  }

  resetBandAnalysisState();
  loadPresetForCase(false);
  updateBottomStrip(true);

  if (wasPlaying) {
    audioEl.play().catch(() => {
      statusAudioEl.textContent = "Ready";
    });
  }
}

function resetBandAnalysisState() {
  state.envelopeValue = 0;
  state.envelopeWrite = 0;
  state.envelopeCount = 0;
  state.downsampleClock = 0;
  state.downsampleAccumulator = 0;
  state.downsampleCount = 0;
  state.envelopeRing.fill(0);
  state.envelopeSnapshot.fill(0);
  state.envelopeWork.fill(0);
  state.bandOut.fill(0);
  state.bandSmoothed.fill(0);
  state.bandMax.fill(1e-6);
  state.dominantIndex = -1;
  state.intensity = 0;
  state.meanAmp = 0;
}
function applyTier(tierKey, resetControls) {
  const tier = tierKey in QUALITY_TIERS ? tierKey : "balanced";
  const cfg = QUALITY_TIERS[tier];

  state.quality.tier = tier;
  state.quality.targetSize = cfg.simRes;
  if (state.ui.qualityTierSelect) {
    state.ui.qualityTierSelect.value = tier;
  }

  if (resetControls && state.ui) {
    if (state.ui.stiffnessInput) state.ui.stiffnessInput.value = cfg.alpha.toFixed(2);
    if (state.ui.restoreInput) state.ui.restoreInput.value = cfg.w0.toFixed(0);
    if (state.ui.driveGainInput) state.ui.driveGainInput.value = "1.00";
    if (state.ui.dampingInput) state.ui.dampingInput.value = "1.00";
    if (state.ui.lineLevelInput) state.ui.lineLevelInput.value = "0.003";
  }

  state.simFreqScaleCurrent = cfg.freqScale;
  updateSimBandFreq(state.simFreqScaleCurrent);

  if (state.glApp) {
    setSimulationResolution(cfg.simRes, cfg.minAutoRes);
    state.quality.frameTimes.length = 0;
  }

  setQualityNote(`${cfg.label} defaults applied (${cfg.simRes}px baseline).`);
  updateQualityStatus();
}

function getPresetKey() {
  const study = CASE_STUDIES[state.selectedCaseIndex];
  return `zyga_chladni_preset_${study ? study.id : "default"}`;
}

function buildPresetSnapshot() {
  return {
    renderMode: state.renderMode,
    qualityTier: state.quality.tier,
    autoQuality: state.quality.auto,
    volume: Number(volumeInput.value),
    driveGain: getChladniValue("driveGain", 1.0),
    damping: getChladniValue("damping", 1.0),
    stiffness: getChladniValue("stiffness", QUALITY_TIERS[state.quality.tier].alpha),
    restore: getChladniValue("restore", QUALITY_TIERS[state.quality.tier].w0),
    lineLevel: getChladniValue("lineLevel", 0.003),
    vizConfig: JSON.parse(JSON.stringify(state.vizConfig)),
  };
}

function applyPresetSnapshot(preset) {
  if (!preset) {
    return;
  }
  state.renderMode = preset.renderMode || state.renderMode;
  updateModeBadge();
  if (state.ui.renderModeSelect) {
    state.ui.renderModeSelect.value = state.renderMode;
  }

  if (preset.qualityTier) {
    applyTier(preset.qualityTier, false);
  }
  state.quality.auto = typeof preset.autoQuality === "boolean" ? preset.autoQuality : state.quality.auto;
  if (state.ui.autoQualityCheckbox) {
    state.ui.autoQualityCheckbox.checked = state.quality.auto;
  }

  if (Number.isFinite(preset.volume)) {
    volumeInput.value = preset.volume;
    if (state.gainNode) {
      state.gainNode.gain.value = preset.volume;
    }
  }
  if (Number.isFinite(preset.driveGain)) {
    if (state.ui.driveGainInput) state.ui.driveGainInput.value = preset.driveGain;
  }
  if (Number.isFinite(preset.damping)) {
    if (state.ui.dampingInput) state.ui.dampingInput.value = preset.damping;
  }
  if (Number.isFinite(preset.stiffness)) {
    if (state.ui.stiffnessInput) state.ui.stiffnessInput.value = preset.stiffness;
  }
  if (Number.isFinite(preset.restore)) {
    if (state.ui.restoreInput) state.ui.restoreInput.value = preset.restore;
  }
  if (Number.isFinite(preset.lineLevel)) {
    if (state.ui.lineLevelInput) state.ui.lineLevelInput.value = preset.lineLevel;
  }
  if (preset.vizConfig) {
    state.vizConfig = preset.vizConfig;
    normalizeLissajousConfig();
    renderVizControls(state.activeViz);
  }
}

function savePresetForCase() {
  const preset = buildPresetSnapshot();
  const key = getPresetKey();
  localStorage.setItem(key, JSON.stringify(preset));
  presetNoteEl.textContent = "Preset saved for this case study.";
}

function loadPresetForCase(showMessage) {
  const key = getPresetKey();
  const raw = localStorage.getItem(key);
  if (!raw) {
    if (showMessage) {
      presetNoteEl.textContent = "No saved preset found for this case study.";
    }
    return;
  }
  try {
    const preset = JSON.parse(raw);
    applyPresetSnapshot(preset);
    if (showMessage) {
      presetNoteEl.textContent = "Preset loaded.";
    }
  } catch (_error) {
    if (showMessage) {
      presetNoteEl.textContent = "Preset data is invalid.";
    }
  }
}

function resetPresetForCase() {
  const key = getPresetKey();
  localStorage.removeItem(key);
  presetNoteEl.textContent = "Preset cleared.";
}

function updateTimeReadout() {
  const current = Number.isFinite(audioEl.currentTime) ? audioEl.currentTime : 0;
  const duration = Number.isFinite(audioEl.duration) ? audioEl.duration : 0;
  timeReadoutEl.textContent = `${formatTime(current)} / ${formatTime(duration)}`;
  updateBottomStrip(false);
}

function formatTime(value) {
  if (!Number.isFinite(value) || value <= 0) {
    return "00:00";
  }

  const total = Math.floor(value);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;

  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

async function togglePlayback() {
  try {
    await ensureAudioGraph();
    if (state.audioCtx.state !== "running") {
      await state.audioCtx.resume();
    }

    if (audioEl.paused) {
      await audioEl.play();
    } else {
      audioEl.pause();
    }
  } catch (error) {
    statusAudioEl.textContent = "Error";
    trackNoteEl.textContent = `Audio error: ${error.message}`;
  }
}

async function ensureAudioGraph() {
  if (state.audioCtx) {
    return;
  }

  state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  state.mediaSource = state.audioCtx.createMediaElementSource(audioEl);
  state.analyser = state.audioCtx.createAnalyser();
  state.leftAnalyser = state.audioCtx.createAnalyser();
  state.rightAnalyser = state.audioCtx.createAnalyser();
  state.channelSplitter = state.audioCtx.createChannelSplitter(2);
  state.analyser.fftSize = 2048;
  state.leftAnalyser.fftSize = 2048;
  state.rightAnalyser.fftSize = 2048;
  state.analyser.smoothingTimeConstant = 0.0;
  state.leftAnalyser.smoothingTimeConstant = 0.0;
  state.rightAnalyser.smoothingTimeConstant = 0.0;

  state.gainNode = state.audioCtx.createGain();
  state.gainNode.gain.value = Number(volumeInput.value);

  state.mediaSource.connect(state.analyser);
  state.mediaSource.connect(state.channelSplitter);
  state.channelSplitter.connect(state.leftAnalyser, 0);
  state.channelSplitter.connect(state.rightAnalyser, 1);
  state.analyser.connect(state.gainNode);
  state.gainNode.connect(state.audioCtx.destination);

  state.timeBuf = new Float32Array(state.analyser.fftSize);
  state.leftTimeBuf = new Float32Array(state.leftAnalyser.fftSize);
  state.rightTimeBuf = new Float32Array(state.rightAnalyser.fftSize);
  statusAudioEl.textContent = "Ready";
}

function lpCoeff(fc, fs) {
  return 1 - Math.exp((-2 * Math.PI * fc) / fs);
}

function goertzelMag(buf, n, targetHz, fs) {
  if (n <= 0) {
    return 0;
  }

  const k = Math.max(0, Math.round((n * targetHz) / fs));
  const w = (2 * Math.PI * k) / n;
  const cosw = Math.cos(w);
  const coeff = 2 * cosw;

  let s0 = 0;
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < n; i += 1) {
    s0 = buf[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }

  const real = s1 - s2 * cosw;
  const imag = s2 * Math.sin(w);
  return Math.hypot(real, imag);
}

function pushEnvelopeSample(sample) {
  state.envelopeRing[state.envelopeWrite] = sample;
  state.envelopeWrite = (state.envelopeWrite + 1) % state.envelopeRing.length;
  state.envelopeCount = Math.min(state.envelopeCount + 1, state.envelopeRing.length);
}

function snapshotEnvelope() {
  const n = state.envelopeCount;
  if (n <= 0) {
    return 0;
  }

  const start = (state.envelopeWrite - n + state.envelopeRing.length) % state.envelopeRing.length;
  for (let i = 0; i < n; i += 1) {
    state.envelopeSnapshot[i] = state.envelopeRing[(start + i) % state.envelopeRing.length];
  }
  return n;
}
function updateBandsFromAudio() {
  if (!state.analyser || !state.timeBuf) {
    for (let i = 0; i < state.bandOut.length; i += 1) {
      state.bandSmoothed[i] *= 0.96;
      state.bandOut[i] = state.bandSmoothed[i];
    }
    return state.bandOut;
  }

  if (audioEl.paused) {
    for (let i = 0; i < state.bandOut.length; i += 1) {
      state.bandSmoothed[i] *= 0.98;
      state.bandOut[i] = state.bandSmoothed[i];
    }
    return state.bandOut;
  }

  state.analyser.getFloatTimeDomainData(state.timeBuf);
  if (state.leftAnalyser && state.leftTimeBuf) {
    state.leftAnalyser.getFloatTimeDomainData(state.leftTimeBuf);
  }
  if (state.rightAnalyser && state.rightTimeBuf) {
    state.rightAnalyser.getFloatTimeDomainData(state.rightTimeBuf);
  }
  state.lastTimeBuf.set(state.timeBuf);
  const fs = state.audioCtx.sampleRate;
  const envCoeff = lpCoeff(state.envelopeLPHz, fs);

  for (let i = 0; i < state.timeBuf.length; i += 1) {
    const sampleAbs = Math.abs(state.timeBuf[i]);
    state.envelopeValue += envCoeff * (sampleAbs - state.envelopeValue);

    state.downsampleAccumulator += state.envelopeValue;
    state.downsampleCount += 1;
    state.downsampleClock += state.envelopeSampleRate;

    if (state.downsampleClock >= fs) {
      const downSampled = state.downsampleCount > 0
        ? state.downsampleAccumulator / state.downsampleCount
        : state.envelopeValue;
      pushEnvelopeSample(downSampled);
      state.downsampleClock -= fs;
      state.downsampleAccumulator = 0;
      state.downsampleCount = 0;
    }
  }

  const n = snapshotEnvelope();
  if (n < 128) {
    return state.bandOut;
  }

  let mean = 0;
  for (let i = 0; i < n; i += 1) {
    mean += state.envelopeSnapshot[i];
  }
  mean /= n;

  for (let i = 0; i < n; i += 1) {
    state.envelopeWork[i] = state.envelopeSnapshot[i] - mean;
  }

  for (let i = 0; i < BAND_NAMES.length; i += 1) {
    const mag = goertzelMag(state.envelopeWork, n, BAND_HZ[i], state.envelopeSampleRate);
    state.bandMax[i] = Math.max(state.bandMax[i] * 0.999, mag);

    let normalized = mag / state.bandMax[i];
    normalized = clamp(normalized, 0, 1);
    normalized = Math.pow(normalized, 0.7);

    state.bandSmoothed[i] += 0.15 * (normalized - state.bandSmoothed[i]);
    state.bandOut[i] = state.bandSmoothed[i];
  }

  return state.bandOut;
}

function updateBandMetrics(values) {
  let dominantIndex = 0;
  let dominantValue = -1;
  let sum = 0;

  for (let i = 0; i < values.length; i += 1) {
    const v = Number(values[i]);
    sum += v;
    bandMeterRows[i].fill.style.width = `${(v * 100).toFixed(1)}%`;
    bandMeterRows[i].value.textContent = v.toFixed(2);

    if (v > dominantValue) {
      dominantValue = v;
      dominantIndex = i;
    }
  }

  state.meanAmp = sum / values.length;

  const delta = values[0];
  const theta = values[1];
  const alpha = values[2];
  const beta = values[3];
  const gamma = values[4];

  state.intensity = clamp((0.8 * gamma) + (0.5 * beta) + (0.2 * theta) - (0.3 * alpha), 0, 1);
  intensityFillEl.style.width = `${(state.intensity * 100).toFixed(1)}%`;
  intensityValueEl.textContent = state.intensity.toFixed(2);

  if (dominantValue > 0.02) {
    state.dominantIndex = dominantIndex;
    const dominantBand = BAND_NAMES[dominantIndex];
    const hint = BAND_STATE_HINT[dominantBand] || "--";
    dominantBandEl.textContent = `Dominant: ${dominantBand.toUpperCase()} (${hint})`;
  } else {
    state.dominantIndex = -1;
    dominantBandEl.textContent = "Dominant: --";
  }
  updateBottomStrip(false);
}

function getTargetScaleForDominant(baseScale, dominantIndex) {
  if (dominantIndex < 0) {
    return baseScale;
  }
  const multipliers = [0.88, 0.94, 1.0, 1.3, 1.65];
  return baseScale * multipliers[dominantIndex];
}

function updateSimBandFreq(scale) {
  for (let i = 0; i < BAND_HZ.length; i += 1) {
    state.simBandFreq[i] = BAND_HZ[i] * scale;
  }
}

function updateFrameTiming(nowMs) {
  if (!Number.isFinite(nowMs)) {
    return;
  }

  const q = state.quality;
  if (!q.lastFrameNow) {
    q.lastFrameNow = nowMs;
    return;
  }

  const frameMs = nowMs - q.lastFrameNow;
  q.lastFrameNow = nowMs;
  if (!Number.isFinite(frameMs) || frameMs <= 0 || frameMs > 1000) {
    return;
  }

  q.frameTimes.push(frameMs);
  if (q.frameTimes.length > 90) {
    q.frameTimes.shift();
  }

  let total = 0;
  for (let i = 0; i < q.frameTimes.length; i += 1) {
    total += q.frameTimes[i];
  }
  q.avgFrameMs = q.frameTimes.length > 0 ? (total / q.frameTimes.length) : 16.7;
}

function nextLowerResolution(current, minAllowed) {
  const candidates = AUTO_RES_STEPS.filter((res) => res < current && res >= minAllowed).sort((a, b) => b - a);
  return candidates.length > 0 ? candidates[0] : current;
}

function nextHigherResolution(current, maxAllowed) {
  const candidates = AUTO_RES_STEPS.filter((res) => res > current && res <= maxAllowed).sort((a, b) => a - b);
  return candidates.length > 0 ? candidates[0] : current;
}

function updateAutoQuality(nowMs) {
  const q = state.quality;
  if (!q.auto || !state.glApp || q.frameTimes.length < 45) {
    return;
  }
  if ((nowMs - q.lastQualityChangeMs) < 2200) {
    return;
  }

  const cfg = QUALITY_TIERS[q.tier];
  const avgMs = q.avgFrameMs;

  if (avgMs > 18.3 && q.currentSize > cfg.minAutoRes) {
    const next = nextLowerResolution(q.currentSize, cfg.minAutoRes);
    if (next !== q.currentSize && setSimulationResolution(next, cfg.minAutoRes)) {
      q.lastQualityChangeMs = nowMs;
      q.frameTimes.length = 0;
      setQualityNote(`Auto quality downshift: ${next}px (~${Math.round(1000 / avgMs)} FPS).`);
    }
    return;
  }

  if (avgMs < 14.2 && q.currentSize < q.targetSize) {
    const next = nextHigherResolution(q.currentSize, q.targetSize);
    if (next !== q.currentSize && setSimulationResolution(next, cfg.minAutoRes)) {
      q.lastQualityChangeMs = nowMs;
      q.frameTimes.length = 0;
      setQualityNote(`Auto quality upshift: ${next}px (~${Math.round(1000 / avgMs)} FPS).`);
    }
  }
}

function updateQualityStatus() {
  const cfg = QUALITY_TIERS[state.quality.tier];
  const fps = state.quality.avgFrameMs > 0 ? Math.round(1000 / state.quality.avgFrameMs) : 0;
  const mode = state.quality.auto ? "Auto" : "Manual";
  const size = state.quality.currentSize || cfg.simRes;
  statusQualityEl.textContent = `${cfg.label} ${size}px | ${mode} | ${fps} FPS`;
  updateModeBadge();
  updateBottomStrip(false);
}

function render2dViz(mode, amps) {
  if (!state.ctx2d) {
    return;
  }
  resizeCanvas2d(canvas2d, state.ctx2d);
  const ctx = state.ctx2d;
  const { width, height } = canvas2d;
  ctx.clearRect(0, 0, width, height);
  render2dBackdrop(ctx, width, height);

  switch (mode) {
    case "rings":
      renderBandRings(ctx, width, height, amps);
      break;
    case "phase":
      renderPhasePortrait(ctx, width, height);
      break;
    case "lissajous":
      renderLissajous(ctx, width, height);
      break;
    case "sand":
      renderSandField(ctx, width, height, amps);
      break;
    default:
      renderBandRings(ctx, width, height, amps);
      break;
  }
}

function resizeCanvas2d(target, ctx) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const displayWidth = Math.max(1, Math.floor(target.clientWidth * dpr));
  const displayHeight = Math.max(1, Math.floor(target.clientHeight * dpr));
  if (target.width !== displayWidth || target.height !== displayHeight) {
    target.width = displayWidth;
    target.height = displayHeight;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function render2dBackdrop(ctx, width, height) {
  const gradient = ctx.createRadialGradient(
    width * 0.5,
    height * 0.3,
    width * 0.1,
    width * 0.5,
    height * 0.5,
    width * 0.7
  );
  gradient.addColorStop(0, "rgba(28, 64, 84, 0.85)");
  gradient.addColorStop(1, "rgba(7, 16, 26, 0.95)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const t = performance.now() * 0.0002;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.03)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    const y = (height * 0.2) + i * (height * 0.12) + Math.sin(t + i) * 18;
    ctx.moveTo(width * 0.1, y);
    ctx.quadraticCurveTo(width * 0.5, y + Math.sin(t * 1.7 + i) * 24, width * 0.9, y);
    ctx.stroke();
  }
}

function renderBandRings(ctx, width, height, amps) {
  const palette = ["#8bd3dd", "#c4f1be", "#ffd166", "#f8961e", "#f94144"];
  const centerX = width * 0.5;
  const centerY = height * 0.52;
  const baseRadius = Math.min(width, height) * 0.12;
  const ringGap = Math.min(width, height) * 0.045;
  const ringWidth = ringGap * state.vizConfig.rings.thickness;
  const glow = state.vizConfig.rings.glow;

  ctx.lineCap = "round";
  for (let i = 0; i < amps.length; i += 1) {
    const radius = baseRadius + ringGap * i;
    const strength = Math.max(0, Math.min(1, amps[i]));
    const sweep = Math.PI * (0.6 + strength * 1.3);

    ctx.strokeStyle = `${palette[i]}cc`;
    ctx.lineWidth = ringWidth;
    ctx.shadowColor = palette[i];
    ctx.shadowBlur = glow * 30;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, -Math.PI * 0.5, -Math.PI * 0.5 + sweep);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(240, 247, 250, 0.8)";
  ctx.font = `${Math.max(12, Math.floor(width * 0.02))}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("Band Energy Rings", centerX, centerY - baseRadius - ringGap * 1.6);
}

function renderPhasePortrait(ctx, width, height) {
  const n = state.envelopeCount;
  if (n < 32) {
    return;
  }
  const tau = Math.max(2, Math.round(state.vizConfig.phase.tau));
  const maxPoints = Math.min(n - tau, Math.round(state.vizConfig.phase.trail));
  const centerX = width * 0.5;
  const centerY = height * 0.52;
  const scale = Math.min(width, height) * 0.32;

  ctx.strokeStyle = "rgba(140, 219, 221, 0.7)";
  ctx.lineWidth = state.vizConfig.phase.stroke;
  ctx.beginPath();

  for (let i = 0; i < maxPoints; i += 1) {
    const x = state.envelopeSnapshot[i] - state.envelopeSnapshot[Math.min(i + 1, n - 1)];
    const y = state.envelopeSnapshot[i + tau] - state.envelopeSnapshot[Math.min(i + tau + 1, n - 1)];
    const px = centerX + x * scale;
    const py = centerY + y * scale;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.stroke();

  ctx.fillStyle = "rgba(240, 247, 250, 0.75)";
  ctx.font = `${Math.max(12, Math.floor(width * 0.02))}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("Envelope Phase Portrait", centerX, centerY - scale - 20);
}

function estimateAdaptiveEnvelopeTau() {
  const cfg = state.vizConfig.lissajous;
  const domHz = state.dominantIndex >= 0 ? BAND_HZ[state.dominantIndex] : 10;
  const base = (state.envelopeSampleRate / Math.max(domHz, 1)) * 0.5;
  const intensityBias = mix(1.12, 0.78, state.intensity);
  const target = clamp(
    Math.round(base * cfg.adaptiveScale * intensityBias),
    cfg.adaptiveMinTau,
    cfg.adaptiveMaxTau
  );
  cfg.adaptiveTau += cfg.adaptiveSmooth * (target - cfg.adaptiveTau);
  return clamp(Math.round(cfg.adaptiveTau), cfg.adaptiveMinTau, cfg.adaptiveMaxTau);
}

function renderLissajous(ctx, width, height) {
  normalizeLissajousConfig();
  const mode = state.vizConfig.lissajous.mode;
  const centerX = width * 0.5;
  const centerY = height * 0.52;
  ctx.strokeStyle = "rgba(255, 193, 123, 0.75)";
  ctx.lineWidth = state.vizConfig.lissajous.stroke;

  if (mode === "stereo_lr") {
    const left = state.leftTimeBuf;
    const right = state.rightTimeBuf;
    if (!left || !right || left.length < 64 || right.length < 64) {
      return;
    }
    const maxPoints = Math.min(left.length, right.length, Math.round(state.vizConfig.lissajous.trail));
    const scale = Math.min(width, height) * 0.35;
    ctx.beginPath();
    for (let i = 0; i < maxPoints; i += 1) {
      const px = centerX + left[i] * scale;
      const py = centerY + right[i] * scale;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.stroke();
    ctx.fillStyle = "rgba(240, 247, 250, 0.75)";
    ctx.font = `${Math.max(12, Math.floor(width * 0.02))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("Lissajous Trail (stereo L/R)", centerX, centerY - scale - 18);
    return;
  }

  if (mode === "env_adaptive") {
    const n = state.envelopeCount;
    if (n < 64) {
      return;
    }
    const tau = estimateAdaptiveEnvelopeTau();
    const maxPoints = Math.min(n - tau - 1, Math.round(state.vizConfig.lissajous.trail));
    if (maxPoints < 16) {
      return;
    }
    const env = state.envelopeSnapshot;
    let mean = 0;
    for (let i = 0; i < maxPoints + tau; i += 1) {
      mean += env[i];
    }
    mean /= (maxPoints + tau);
    let peak = 1e-6;
    for (let i = 0; i < maxPoints; i += 1) {
      const ax = Math.abs(env[i] - mean);
      const ay = Math.abs(env[i + tau] - mean);
      peak = Math.max(peak, ax, ay);
    }
    const scale = (Math.min(width, height) * 0.38) / peak;
    ctx.beginPath();
    for (let i = 0; i < maxPoints; i += 1) {
      const x = env[i] - mean;
      const y = env[i + tau] - mean;
      const px = centerX + x * scale;
      const py = centerY + y * scale;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.stroke();
    ctx.fillStyle = "rgba(240, 247, 250, 0.75)";
    ctx.font = `${Math.max(12, Math.floor(width * 0.02))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(`Lissajous Trail (envelope adaptive tau=${tau})`, centerX, centerY - (Math.min(width, height) * 0.36) - 18);
    return;
  }

  const buffer = state.lastTimeBuf;
  if (!buffer || buffer.length < 32) {
    return;
  }
  const scale = Math.min(width, height) * 0.35;
  const delay = Math.max(4, Math.round(state.vizConfig.lissajous.delay));
  const maxPoints = Math.min(buffer.length - delay - 1, Math.round(state.vizConfig.lissajous.trail));
  ctx.beginPath();
  for (let i = 0; i < maxPoints; i += 1) {
    const x = buffer[i];
    const y = buffer[i + delay];
    const px = centerX + x * scale;
    const py = centerY + y * scale;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.stroke();
  ctx.fillStyle = "rgba(240, 247, 250, 0.75)";
  ctx.font = `${Math.max(12, Math.floor(width * 0.02))}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("Lissajous Trail (mono delay)", centerX, centerY - scale - 18);
}

function initParticleField() {
  const count = Math.max(200, Math.round(state.vizConfig.sand.count));
  const particles = new Array(count);
  for (let i = 0; i < count; i += 1) {
    particles[i] = {
      x: Math.random(),
      y: Math.random(),
      vx: 0,
      vy: 0,
    };
  }
  state.particleField = particles;
}

function renderSandField(ctx, width, height, amps) {
  if (!state.particleField || state.particleField.length === 0) {
    initParticleField();
  }

  const drift = state.vizConfig.sand.drift;
  const jitter = state.vizConfig.sand.jitter;
  const settle = state.vizConfig.sand.settle;

  ctx.fillStyle = "rgba(8, 16, 26, 0.15)";
  ctx.fillRect(0, 0, width, height);

  const centers = [
    { x: 0.2, y: 0.2 },
    { x: 0.8, y: 0.2 },
    { x: 0.5, y: 0.5 },
    { x: 0.2, y: 0.8 },
    { x: 0.8, y: 0.8 },
  ];

  ctx.fillStyle = "rgba(240, 247, 250, 0.7)";
  for (let i = 0; i < state.particleField.length; i += 1) {
    const p = state.particleField[i];
    let ax = 0;
    let ay = 0;

    for (let b = 0; b < amps.length; b += 1) {
      const dx = p.x - centers[b].x;
      const dy = p.y - centers[b].y;
      const dist2 = dx * dx + dy * dy + 0.001;
      const influence = amps[b] * 0.002 / dist2;
      ax += -dx * influence;
      ay += -dy * influence;
    }

    ax += (Math.random() - 0.5) * jitter * 0.002;
    ay += (Math.random() - 0.5) * jitter * 0.002;

    p.vx = (p.vx + ax * drift) * settle;
    p.vy = (p.vy + ay * drift) * settle;

    p.x += p.vx;
    p.y += p.vy;

    if (p.x < 0) p.x += 1;
    if (p.x > 1) p.x -= 1;
    if (p.y < 0) p.y += 1;
    if (p.y > 1) p.y -= 1;

    ctx.fillRect(p.x * width, p.y * height, 1.2, 1.2);
  }

  ctx.fillStyle = "rgba(240, 247, 250, 0.75)";
  ctx.font = `${Math.max(12, Math.floor(width * 0.02))}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("Sand Field (band-driven drift)", width * 0.5, height * 0.12);
}
function startLoop() {
  if (state.rafId !== null) {
    cancelAnimationFrame(state.rafId);
  }

  const tick = (nowMs) => {
    updateFrameTiming(nowMs);

    const amps = updateBandsFromAudio();
    updateBandMetrics(amps);

    if (state.activeViz === "chladni" && state.glApp) {
      const tierCfg = QUALITY_TIERS[state.quality.tier];
      const modeCfg = RENDER_MODES[state.renderMode];

      const targetScale = getTargetScaleForDominant(tierCfg.freqScale, state.dominantIndex);
      state.simFreqScaleCurrent += 0.02 * (targetScale - state.simFreqScaleCurrent);
      updateSimBandFreq(state.simFreqScaleCurrent);

      const gammaMapped = mix(0.016, 0.038, state.intensity);
      const gamma = gammaMapped * getChladniValue("damping", 1.0);

      const driveGainBase = tierCfg.driveGainBase * getChladniValue("driveGain", 1.0);
      const driveGain = driveGainBase * (0.5 + 0.5 * Math.sqrt(Math.max(0, state.meanAmp)));

      const simParams = {
        timeSec: state.simTime,
        dt: tierCfg.dt,
        w0: getChladniValue("restore", QUALITY_TIERS[state.quality.tier].w0),
        gamma,
        alpha: getChladniValue("stiffness", QUALITY_TIERS[state.quality.tier].alpha),
        driveRadius: tierCfg.driveRadius,
        driveGain,
      };

      const energyParams = {
        k: tierCfg.energyK,
        velocityMix: modeCfg.velocityMix,
      };

      const levelBase = getChladniValue("lineLevel", 0.003);
      const renderParams = {
        level: levelBase * modeCfg.levelMul,
        width: Math.max(levelBase * modeCfg.widthMul, 1e-6),
        linePow: modeCfg.linePow,
        mode: state.renderMode === "mystical" ? 1 : 0,
        glow: modeCfg.glow,
      };

      stepSimulation(state.glApp, simParams, amps, state.simBandFreq);
      stepEnergy(state.glApp, energyParams);
      renderFrame(state.glApp, renderParams);

      state.simTime += tierCfg.dt;
      updateAutoQuality(nowMs);
      updateQualityStatus();
    } else {
      if (state.quality.avgFrameMs < 30 || (state.quality.avgFrameMs < 45 && nowMs % 2 < 1)) {
        render2dViz(state.activeViz, amps);
      }
    }

    state.rafId = requestAnimationFrame(tick);
  };

  state.rafId = requestAnimationFrame(tick);
}

function mix(a, b, t) {
  return a + ((b - a) * t);
}

function clamp(x, min, max) {
  return Math.max(min, Math.min(max, x));
}

function createShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(log || "Shader compilation failed");
  }
  return shader;
}

function createProgram(gl, vertSrc, fragSrc) {
  const vert = createShader(gl, gl.VERTEX_SHADER, vertSrc);
  const frag = createShader(gl, gl.FRAGMENT_SHADER, fragSrc);

  const program = gl.createProgram();
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);

  gl.deleteShader(vert);
  gl.deleteShader(frag);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(log || "Program link failed");
  }

  return program;
}

function createFloatTarget(gl, width, height) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, null);

  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteFramebuffer(fbo);
    gl.deleteTexture(tex);
    throw new Error(`Framebuffer incomplete: ${status}`);
  }

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex, fbo, width, height };
}

function destroyTarget(gl, target) {
  if (!target) {
    return;
  }
  if (target.fbo) {
    gl.deleteFramebuffer(target.fbo);
  }
  if (target.tex) {
    gl.deleteTexture(target.tex);
  }
}

function clearTarget(gl, target, r, g, b, a) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
  gl.viewport(0, 0, target.width, target.height);
  gl.clearColor(r, g, b, a);
  gl.clear(gl.COLOR_BUFFER_BIT);
}

function resetSimulation(app) {
  clearTarget(app.gl, app.stateA, 0, 0, 0, 1);
  clearTarget(app.gl, app.stateB, 0, 0, 0, 1);
  clearTarget(app.gl, app.energyA, 0, 0, 0, 1);
  clearTarget(app.gl, app.energyB, 0, 0, 0, 1);
}
function buildResolutionCandidates(requestedSize, minAllowed, maxTextureSize) {
  const capped = Math.max(minAllowed, Math.min(requestedSize, maxTextureSize));
  const set = new Set(AUTO_RES_STEPS.filter((res) => res >= minAllowed && res <= capped));
  set.add(capped);
  return Array.from(set).sort((a, b) => b - a);
}

function rebuildTargets(app, simSize) {
  const gl = app.gl;
  const oldTargets = [app.stateA, app.stateB, app.energyA, app.energyB];
  const newTargets = [];

  try {
    const stateA = createFloatTarget(gl, simSize, simSize);
    newTargets.push(stateA);
    const stateB = createFloatTarget(gl, simSize, simSize);
    newTargets.push(stateB);
    const energyA = createFloatTarget(gl, simSize, simSize);
    newTargets.push(energyA);
    const energyB = createFloatTarget(gl, simSize, simSize);
    newTargets.push(energyB);

    app.stateA = stateA;
    app.stateB = stateB;
    app.energyA = energyA;
    app.energyB = energyB;
    app.simSize = simSize;

    oldTargets.forEach((target) => destroyTarget(gl, target));
    resetSimulation(app);
  } catch (error) {
    newTargets.forEach((target) => destroyTarget(gl, target));
    throw error;
  }
}

function allocateTargetsWithFallback(app, requestedSize, minAllowed) {
  const maxTex = app.gl.getParameter(app.gl.MAX_TEXTURE_SIZE);
  const candidates = buildResolutionCandidates(requestedSize, minAllowed, maxTex);
  for (let i = 0; i < candidates.length; i += 1) {
    try {
      rebuildTargets(app, candidates[i]);
      return candidates[i];
    } catch (_error) {
      continue;
    }
  }
  return 0;
}

function setSimulationResolution(requestedSize, minAllowed) {
  if (!state.glApp) {
    return false;
  }

  const maxTex = state.glApp.gl.getParameter(state.glApp.gl.MAX_TEXTURE_SIZE);
  const candidates = buildResolutionCandidates(requestedSize, minAllowed, maxTex);

  for (let i = 0; i < candidates.length; i += 1) {
    const candidate = candidates[i];
    if (candidate === state.quality.currentSize) {
      return true;
    }
    try {
      rebuildTargets(state.glApp, candidate);
      state.quality.currentSize = candidate;
      state.quality.lastQualityChangeMs = performance.now();
      updateQualityStatus();
      return true;
    } catch (_error) {
      continue;
    }
  }

  trackNoteEl.textContent = "Unable to allocate simulation textures at requested resolution.";
  return false;
}

function resizeCanvasToDisplaySize(gl, targetCanvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.floor(targetCanvas.clientWidth * dpr));
  const height = Math.max(1, Math.floor(targetCanvas.clientHeight * dpr));

  if (targetCanvas.width !== width || targetCanvas.height !== height) {
    targetCanvas.width = width;
    targetCanvas.height = height;
  }
  gl.viewport(0, 0, targetCanvas.width, targetCanvas.height);
}

function initWebGL(targetCanvas, initialRequestedSize, minAllowed) {
  const gl = targetCanvas.getContext("webgl2", {
    antialias: false,
    depth: false,
    stencil: false,
    alpha: false,
  });

  if (!gl) {
    statusWebGLEl.textContent = "Unavailable";
    statusFloatEl.textContent = "Unavailable";
    return null;
  }
  statusWebGLEl.textContent = "Ready";

  const ext = gl.getExtension("EXT_color_buffer_float");
  if (!ext) {
    statusFloatEl.textContent = "Missing EXT_color_buffer_float";
    return null;
  }
  statusFloatEl.textContent = "Ready";
  const vertSrc = `#version 300 es
precision highp float;
out vec2 vUV;
void main() {
  vec2 pos;
  if (gl_VertexID == 0) {
    pos = vec2(-1.0, -1.0);
  } else if (gl_VertexID == 1) {
    pos = vec2(3.0, -1.0);
  } else {
    pos = vec2(-1.0, 3.0);
  }
  vUV = 0.5 * (pos + 1.0);
  gl_Position = vec4(pos, 0.0, 1.0);
}`;

  const simFragSrc = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;

uniform sampler2D uState;
uniform vec2 uTexel;
uniform float uDt;
uniform float uTime;
uniform float uW0;
uniform float uGamma;
uniform float uAlpha;
uniform float uBandAmp[5];
uniform float uBandFreq[5];
uniform vec2 uBandPos[5];
uniform float uBandRadius;
uniform float uDriveGain;

float sampleU(vec2 uv) {
  return texture(uState, clamp(uv, vec2(0.0), vec2(1.0))).r;
}

float lap(vec2 uv) {
  float c = sampleU(uv);
  float l = sampleU(uv - vec2(uTexel.x, 0.0));
  float r = sampleU(uv + vec2(uTexel.x, 0.0));
  float b = sampleU(uv - vec2(0.0, uTexel.y));
  float t = sampleU(uv + vec2(0.0, uTexel.y));
  return (l + r + b + t) - 4.0 * c;
}

float biLap(vec2 uv) {
  float c = lap(uv);
  float l = lap(uv - vec2(uTexel.x, 0.0));
  float r = lap(uv + vec2(uTexel.x, 0.0));
  float b = lap(uv - vec2(0.0, uTexel.y));
  float t = lap(uv + vec2(0.0, uTexel.y));
  return (l + r + b + t) - 4.0 * c;
}

float gaussian(vec2 uv, vec2 p, float radius) {
  vec2 d = uv - p;
  return exp(-dot(d, d) / (radius * radius));
}

float edgeMask(vec2 uv) {
  float edgeDist = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
  return smoothstep(0.0, 0.04, edgeDist);
}

float multiDrive(vec2 uv) {
  float sum = 0.0;
  for (int i = 0; i < 5; i++) {
    float g = gaussian(uv, uBandPos[i], uBandRadius);
    float phase = 6.2831853 * uBandFreq[i] * uTime + float(i) * 0.71;
    sum += uBandAmp[i] * g * sin(phase);
  }
  return sum * uDriveGain;
}

void main() {
  vec4 state = texture(uState, vUV);
  float u = state.r;
  float v = state.g;

  float clampMask = edgeMask(vUV);
  float restoring = (uW0 * uW0) * u;
  float stiffness = uAlpha * biLap(vUV);
  float drive = multiDrive(vUV) * clampMask;
  float a = -restoring - (2.0 * uGamma * v) - stiffness + drive;

  v += uDt * a;
  u += uDt * v;
  v *= 0.9994;
  u *= clampMask;
  v *= clampMask;

  u = clamp(u, -8.0, 8.0);
  v = clamp(v, -18.0, 18.0);
  fragColor = vec4(u, v, 0.0, 1.0);
}`;

  const energyFragSrc = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;

uniform sampler2D uState;
uniform sampler2D uEnergyPrev;
uniform float uK;
uniform float uVelocityMix;

void main() {
  vec4 state = texture(uState, vUV);
  float prevE = texture(uEnergyPrev, vUV).r;
  float eu = state.r * state.r;
  float ev = state.g * state.g;
  float instant = mix(eu, ev, uVelocityMix);
  float e = mix(prevE, instant, uK);
  fragColor = vec4(e, 0.0, 0.0, 1.0);
}`;
  const renderFragSrc = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;

uniform sampler2D uEnergy;
uniform float uLevel;
uniform float uWidth;
uniform float uLinePow;
uniform int uMode;
uniform float uGlow;
uniform vec2 uResolution;

vec3 scientificPalette(float eNorm) {
  vec3 bg = vec3(0.02, 0.03, 0.05);
  vec3 cold = vec3(0.15, 0.22, 0.30);
  vec3 hot = vec3(0.75, 0.86, 0.95);
  vec3 mixA = mix(bg, cold, smoothstep(0.0, 0.6, eNorm));
  return mix(mixA, hot, smoothstep(0.65, 1.0, eNorm));
}

vec3 mysticalPalette(float eNorm) {
  vec3 dark = vec3(0.04, 0.08, 0.14);
  vec3 mid = vec3(0.07, 0.40, 0.52);
  vec3 warm = vec3(0.95, 0.56, 0.31);
  vec3 edge = vec3(0.99, 0.93, 0.82);
  vec3 base = mix(dark, mid, smoothstep(0.0, 0.65, eNorm));
  base = mix(base, warm, smoothstep(0.45, 1.0, eNorm));
  return mix(base, edge, smoothstep(0.9, 1.0, eNorm));
}

void main() {
  vec2 texel = 1.0 / uResolution;
  float e = texture(uEnergy, vUV).r;
  float ex = texture(uEnergy, vUV + vec2(texel.x, 0.0)).r;
  float ey = texture(uEnergy, vUV + vec2(0.0, texel.y)).r;
  float grad = length(vec2(ex - e, ey - e));

  float line = 1.0 - smoothstep(uLevel, uLevel + uWidth, e);
  line = pow(line, uLinePow);
  float eNorm = clamp(sqrt(max(e, 0.0)) * 2.0, 0.0, 1.0);

  vec3 color;
  if (uMode == 0) {
    vec3 base = scientificPalette(eNorm);
    vec3 nodes = vec3(0.98);
    color = mix(base, nodes, line);
    color += grad * 0.05;
  } else {
    vec3 base = mysticalPalette(clamp(eNorm + grad * 0.7, 0.0, 1.0));
    vec3 nodes = vec3(0.99, 0.97, 0.91);
    float glow = uGlow * smoothstep(uLevel * 1.2, uLevel * 12.0, e);
    color = mix(base, nodes, line);
    color += glow * vec3(0.18, 0.16, 0.20);
    color += grad * 0.1;
  }

  fragColor = vec4(color, 1.0);
}`;

  try {
    const simProgram = createProgram(gl, vertSrc, simFragSrc);
    const energyProgram = createProgram(gl, vertSrc, energyFragSrc);
    const renderProgram = createProgram(gl, vertSrc, renderFragSrc);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const app = {
      gl,
      vao,
      simSize: 0,
      stateA: null,
      stateB: null,
      energyA: null,
      energyB: null,
      programs: {
        sim: {
          program: simProgram,
          uState: gl.getUniformLocation(simProgram, "uState"),
          uTexel: gl.getUniformLocation(simProgram, "uTexel"),
          uDt: gl.getUniformLocation(simProgram, "uDt"),
          uTime: gl.getUniformLocation(simProgram, "uTime"),
          uW0: gl.getUniformLocation(simProgram, "uW0"),
          uGamma: gl.getUniformLocation(simProgram, "uGamma"),
          uAlpha: gl.getUniformLocation(simProgram, "uAlpha"),
          uBandAmp: gl.getUniformLocation(simProgram, "uBandAmp[0]"),
          uBandFreq: gl.getUniformLocation(simProgram, "uBandFreq[0]"),
          uBandPos: gl.getUniformLocation(simProgram, "uBandPos[0]"),
          uBandRadius: gl.getUniformLocation(simProgram, "uBandRadius"),
          uDriveGain: gl.getUniformLocation(simProgram, "uDriveGain"),
        },
        energy: {
          program: energyProgram,
          uState: gl.getUniformLocation(energyProgram, "uState"),
          uEnergyPrev: gl.getUniformLocation(energyProgram, "uEnergyPrev"),
          uK: gl.getUniformLocation(energyProgram, "uK"),
          uVelocityMix: gl.getUniformLocation(energyProgram, "uVelocityMix"),
        },
        render: {
          program: renderProgram,
          uEnergy: gl.getUniformLocation(renderProgram, "uEnergy"),
          uLevel: gl.getUniformLocation(renderProgram, "uLevel"),
          uWidth: gl.getUniformLocation(renderProgram, "uWidth"),
          uLinePow: gl.getUniformLocation(renderProgram, "uLinePow"),
          uMode: gl.getUniformLocation(renderProgram, "uMode"),
          uGlow: gl.getUniformLocation(renderProgram, "uGlow"),
          uResolution: gl.getUniformLocation(renderProgram, "uResolution"),
        },
  },
};

    const allocated = allocateTargetsWithFallback(app, initialRequestedSize, minAllowed);
    if (!allocated) {
      throw new Error("Unable to allocate simulation textures.");
    }

    app.simSize = allocated;
    resizeCanvasToDisplaySize(gl, targetCanvas);
    return app;
  } catch (error) {
    statusFloatEl.textContent = "Shader/FBO Error";
    trackNoteEl.textContent = `WebGL setup failed: ${error.message}`;
    return null;
  }
}
function bindTexture(gl, texture, unit, uniformLocation) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.uniform1i(uniformLocation, unit);
}

function stepSimulation(app, simParams, amps, simBandFreq) {
  const gl = app.gl;
  const sim = app.programs.sim;

  gl.useProgram(sim.program);
  gl.bindVertexArray(app.vao);
  gl.bindFramebuffer(gl.FRAMEBUFFER, app.stateB.fbo);
  gl.viewport(0, 0, app.simSize, app.simSize);

  bindTexture(gl, app.stateA.tex, 0, sim.uState);
  gl.uniform2f(sim.uTexel, 1 / app.simSize, 1 / app.simSize);
  gl.uniform1f(sim.uDt, simParams.dt);
  gl.uniform1f(sim.uTime, simParams.timeSec);
  gl.uniform1f(sim.uW0, simParams.w0);
  gl.uniform1f(sim.uGamma, simParams.gamma);
  gl.uniform1f(sim.uAlpha, simParams.alpha);
  gl.uniform1fv(sim.uBandAmp, amps);
  gl.uniform1fv(sim.uBandFreq, simBandFreq);
  gl.uniform2fv(sim.uBandPos, BAND_POSITIONS);
  gl.uniform1f(sim.uBandRadius, simParams.driveRadius);
  gl.uniform1f(sim.uDriveGain, simParams.driveGain);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  const swap = app.stateA;
  app.stateA = app.stateB;
  app.stateB = swap;
}

function stepEnergy(app, energyParams) {
  const gl = app.gl;
  const energy = app.programs.energy;

  gl.useProgram(energy.program);
  gl.bindVertexArray(app.vao);
  gl.bindFramebuffer(gl.FRAMEBUFFER, app.energyB.fbo);
  gl.viewport(0, 0, app.simSize, app.simSize);

  bindTexture(gl, app.stateA.tex, 0, energy.uState);
  bindTexture(gl, app.energyA.tex, 1, energy.uEnergyPrev);
  gl.uniform1f(energy.uK, energyParams.k);
  gl.uniform1f(energy.uVelocityMix, energyParams.velocityMix);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  const swap = app.energyA;
  app.energyA = app.energyB;
  app.energyB = swap;
}

function renderFrame(app, renderParams) {
  const gl = app.gl;
  const render = app.programs.render;

  resizeCanvasToDisplaySize(gl, canvas);

  gl.useProgram(render.program);
  gl.bindVertexArray(app.vao);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, canvas.width, canvas.height);

  bindTexture(gl, app.energyA.tex, 0, render.uEnergy);
  gl.uniform1f(render.uLevel, renderParams.level);
  gl.uniform1f(render.uWidth, renderParams.width);
  gl.uniform1f(render.uLinePow, renderParams.linePow);
  gl.uniform1i(render.uMode, renderParams.mode);
  gl.uniform1f(render.uGlow, renderParams.glow);
  gl.uniform2f(render.uResolution, app.simSize, app.simSize);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
