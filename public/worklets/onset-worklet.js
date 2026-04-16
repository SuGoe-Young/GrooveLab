/**
 * AudioWorkletProcessor for onset detection.
 * Detects when a note starts by monitoring amplitude envelope.
 * Posts messages with onset timestamps.
 */
class OnsetProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._threshold = 0.05;
    this._releaseThreshold = 0.02;
    this._isAboveThreshold = false;
    this._lastOnsetTime = 0;
    this._minOnsetInterval = 0.05; // 50ms minimum between onsets
    this._envelope = 0;
    this._attackCoeff = 0.1;
    this._releaseCoeff = 0.001;

    this.port.onmessage = (e) => {
      if (e.data.type === 'setThreshold') {
        this._threshold = e.data.value;
        this._releaseThreshold = e.data.value * 0.4;
      }
    };
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    const channel = input[0];

    // Compute RMS of this block
    let sumSquares = 0;
    for (let i = 0; i < channel.length; i++) {
      sumSquares += channel[i] * channel[i];
    }
    const rms = Math.sqrt(sumSquares / channel.length);

    // Envelope follower
    if (rms > this._envelope) {
      this._envelope += this._attackCoeff * (rms - this._envelope);
    } else {
      this._envelope += this._releaseCoeff * (rms - this._envelope);
    }

    const now = currentTime;

    // Onset detection: rising edge crosses threshold
    if (!this._isAboveThreshold && this._envelope > this._threshold) {
      if (now - this._lastOnsetTime > this._minOnsetInterval) {
        this._isAboveThreshold = true;
        this._lastOnsetTime = now;
        this.port.postMessage({
          type: 'onset',
          time: now,
          amplitude: this._envelope,
        });
      }
    }

    // Release: envelope drops below release threshold
    if (this._isAboveThreshold && this._envelope < this._releaseThreshold) {
      this._isAboveThreshold = false;
    }

    return true;
  }
}

registerProcessor('onset-processor', OnsetProcessor);
