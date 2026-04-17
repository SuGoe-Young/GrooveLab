/**
 * AudioWorkletProcessor for onset detection.
 *
 * Improvements over naive RMS threshold:
 * 1. Adaptive noise floor (calibrates during first ~0.5s)
 * 2. Hold-off after onset: signal must decay before re-triggering
 *    → prevents sustained notes from causing false onsets
 * 3. Re-trigger requires jump relative to current envelope, not just noise floor
 *    → staccato notes re-trigger easily, legato sustain does not
 */
class OnsetProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._prevRms = 0;
    this._lastOnsetTime = 0;
    this._minOnsetInterval = 0.10; // 100ms minimum between onsets
    this._lastDebugTime = 0;

    // Adaptive noise floor
    this._calibrating = true;
    this._calibrationStart = -1;
    this._calibrationDuration = 0.5; // seconds
    this._calibrationSamples = [];
    this._noiseFloor = 0;
    this._noiseMultiplier = 5.0;

    // Smoothed RMS (EMA)
    this._smoothRms = 0;
    this._smoothAlpha = 0.3;

    // --- Hold-off / envelope tracking ---
    // After an onset, track peak and wait for signal to decay before allowing re-trigger
    this._onsetPeak = 0;       // peak RMS recorded at last onset
    this._envelopePeak = 0;    // running peak for envelope tracking
    this._holdoff = false;     // true = waiting for signal to decay
    this._decayRatio = 0.35;   // signal must drop to this fraction of peak to exit hold-off
    this._retriggerRatio = 2.5; // re-trigger needs jump of this * current level

    this.port.onmessage = (e) => {
      if (e.data.type === 'setParams') {
        if (e.data.noiseMultiplier !== undefined) this._noiseMultiplier = e.data.noiseMultiplier;
        if (e.data.minInterval !== undefined) this._minOnsetInterval = e.data.minInterval;
        if (e.data.calibrationDuration !== undefined) this._calibrationDuration = e.data.calibrationDuration;
        if (e.data.decayRatio !== undefined) this._decayRatio = e.data.decayRatio;
        if (e.data.retriggerRatio !== undefined) this._retriggerRatio = e.data.retriggerRatio;
      } else if (e.data.type === 'recalibrate') {
        this._calibrating = true;
        this._calibrationStart = -1;
        this._calibrationSamples = [];
      }
    };
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    const channel = input[0];
    const now = currentTime;

    // Compute RMS
    let sumSquares = 0;
    for (let i = 0; i < channel.length; i++) {
      sumSquares += channel[i] * channel[i];
    }
    const rms = Math.sqrt(sumSquares / channel.length);

    // EMA smooth
    this._smoothRms = this._smoothAlpha * rms + (1 - this._smoothAlpha) * this._smoothRms;

    // --- Calibration phase ---
    if (this._calibrating) {
      if (this._calibrationStart < 0) this._calibrationStart = now;
      this._calibrationSamples.push(rms);

      if (now - this._calibrationStart >= this._calibrationDuration) {
        const sorted = this._calibrationSamples.slice().sort((a, b) => a - b);
        const p90Index = Math.floor(sorted.length * 0.9);
        this._noiseFloor = sorted[p90Index] || 0.001;
        this._calibrating = false;
        this._calibrationSamples = [];

        this.port.postMessage({
          type: 'calibrated',
          noiseFloor: this._noiseFloor,
          threshold: this._noiseFloor * this._noiseMultiplier,
          samples: sorted.length,
        });
      }

      this._prevRms = this._smoothRms;
      return true;
    }

    // --- Envelope tracking ---
    if (this._smoothRms > this._envelopePeak) {
      this._envelopePeak = this._smoothRms;
    } else {
      // Slow decay to track the overall envelope
      this._envelopePeak *= 0.995;
    }

    // --- Hold-off check ---
    // After an onset, wait for signal to decay before allowing re-trigger
    if (this._holdoff) {
      if (this._smoothRms < this._onsetPeak * this._decayRatio) {
        // Signal has decayed enough — ready for next onset
        this._holdoff = false;
        this._envelopePeak = this._smoothRms;
      }
    }

    // --- Onset detection ---
    const threshold = this._noiseFloor * this._noiseMultiplier;
    const jump = this._smoothRms - this._prevRms;

    // Debug log every second
    if (now - this._lastDebugTime > 1.0) {
      this._lastDebugTime = now;
      this.port.postMessage({
        type: 'debug',
        time: now,
        rms: this._smoothRms,
        prevRms: this._prevRms,
        jump,
        noiseFloor: this._noiseFloor,
        threshold,
        holdoff: this._holdoff,
        onsetPeak: this._onsetPeak,
        envelopePeak: this._envelopePeak,
      });
    }

    // Onset fires when:
    // 1. Not in hold-off (or enough time has passed for a forced re-trigger)
    // 2. Signal exceeds noise threshold
    // 3. Sharp positive jump (attack transient)
    const timeSinceOnset = now - this._lastOnsetTime;
    const pastMinInterval = timeSinceOnset > this._minOnsetInterval;

    if (pastMinInterval && this._smoothRms > threshold && jump > 0) {
      let fire = false;

      if (!this._holdoff) {
        // Normal detection: jump must be significant relative to noise floor
        if (jump > this._noiseFloor * 2 && this._smoothRms > this._prevRms * 1.8) {
          fire = true;
        }
      } else {
        // During hold-off: only fire on a very strong new attack
        // The jump must be large relative to the current envelope level
        if (jump > this._envelopePeak * 0.5 && this._smoothRms > this._prevRms * this._retriggerRatio) {
          fire = true;
        }
      }

      if (fire) {
        this._lastOnsetTime = now;
        this._onsetPeak = this._smoothRms;
        this._envelopePeak = this._smoothRms;
        this._holdoff = true;

        this.port.postMessage({
          type: 'onset',
          time: now,
          amplitude: this._smoothRms,
        });
      }
    }

    this._prevRms = this._smoothRms;
    return true;
  }
}

registerProcessor('onset-processor', OnsetProcessor);
