// Plays standard MIDI files (.mid, format 0 and 1) with a small Web Audio synth.
// Midi.parse(arrayBuffer) -> song; Midi.player(ctx, output, song, startTime) -> run(untilTime), loops forever.
(function () {
  function parse(buf) {
    const d = new DataView(buf); let p = 0;
    const tag = () => { const s = String.fromCharCode(d.getUint8(p), d.getUint8(p + 1), d.getUint8(p + 2), d.getUint8(p + 3)); p += 4; return s; };
    if (buf.byteLength < 14 || tag() !== 'MThd') throw new Error('not a MIDI file');
    const hl = d.getUint32(p); const div = d.getUint16(p + 8); p += 4 + hl;
    const ev = []; let n = 0;
    while (p + 8 <= buf.byteLength) {
      const id = tag(), len = d.getUint32(p); p += 4; const end = Math.min(p + len, buf.byteLength);
      if (id === 'MTrk') {
        let tick = 0, st = 0;
        const vl = () => { let v = 0, b; do { b = d.getUint8(p++); v = v * 128 + (b & 127); } while (b & 128 && p < end); return v; };
        while (p < end) {
          tick += vl(); if (p >= end) break;
          let b = d.getUint8(p); if (b & 128) p++; else b = st;
          if (b === 0xFF) { const m = d.getUint8(p++), l = vl(); if (m === 0x51 && l === 3) ev.push({ tick, n: n++, k: 'tempo', v: (d.getUint8(p) << 16) | d.getUint16(p + 1) }); p += l; if (m === 0x2F) break; }
          else if (b === 0xF0 || b === 0xF7) { const l = vl(); p += l; }
          else if (b >= 0x80 && b < 0xF0) {
            st = b; const c = b & 15, t = b >> 4, x = d.getUint8(p++), y = t === 12 || t === 13 ? 0 : d.getUint8(p++);
            if (t === 9 && y) ev.push({ tick, n: n++, k: 'on', c, x, y }); else if (t === 8 || t === 9) ev.push({ tick, n: n++, k: 'off', c, x });
            else if (t === 11 && (x === 7 || x === 11 || x === 64)) ev.push({ tick, n: n++, k: 'cc', c, x, y }); else if (t === 12) ev.push({ tick, n: n++, k: 'pc', c, x });
          } else throw new Error('broken MIDI file');
        }
      }
      p = end;
    }
    ev.sort((a, b) => a.tick - b.tick || a.n - b.n);
    // ticks to seconds, note on/off pairs to notes with a length
    const smpte = div & 0x8000 ? 1 / ((256 - (div >> 8)) * (div & 255)) : 0;
    let spt = smpte || 0.5 / div, at = 0, last = 0; const notes = [], open = {}, held = {}, ch = Array.from({ length: 16 }, () => ({ pg: 0, vol: 100, exp: 127, ped: false }));
    const close = (o) => { o.len = Math.max(0.04, at - o.t); };
    for (const e of ev) {
      at += (e.tick - last) * spt; last = e.tick;
      const C = ch[e.c], key = e.c + ':' + e.x;
      if (e.k === 'tempo') { if (!smpte) spt = e.v / 1e6 / div; }
      else if (e.k === 'pc') C.pg = e.x;
      else if (e.k === 'cc') { if (e.x === 7) C.vol = e.y; else if (e.x === 11) C.exp = e.y; else { C.ped = e.y >= 64; if (!C.ped) { (held[e.c] || []).forEach(close); held[e.c] = []; } } }
      else if (e.k === 'on') { const o = { t: at, len: 0, c: e.c, note: e.x, pg: C.pg, v: Math.pow(e.y / 127 * C.vol / 127 * C.exp / 127, 1.3) }; notes.push(o); (open[key] = open[key] || []).push(o); }
      else { const o = open[key] && open[key].shift(); if (o) { if (C.ped) (held[e.c] = held[e.c] || []).push(o); else close(o); } }
    }
    notes.forEach(o => { if (!o.len) close(o); o.len = Math.min(o.len, 12); });
    if (!notes.length) throw new Error('no notes');
    const t0 = notes[0].t; let end = 0; notes.forEach(o => { o.t -= t0; end = Math.max(end, o.t + o.len); });
    return { notes, length: end + 0.6 };
  }
  // General MIDI families of 8: [wave, level, decays like a plucked string, low-pass in harmonics]
  const FAM = [['triangle', 1, 1, 8], ['sine', 1, 1, 9], ['square', .35, 0, 4], ['sawtooth', .45, 1, 5], ['triangle', 1.3, 1, 6], ['sawtooth', .35, 0, 5], ['sawtooth', .35, 0, 4], ['sawtooth', .4, 0, 6],
    ['square', .35, 0, 5], ['sine', 1, 0, 8], ['square', .4, 0, 8], ['sawtooth', .28, 0, 3], ['triangle', .7, 0, 6], ['triangle', .9, 1, 8], ['triangle', .9, 1, 8], ['sine', .2, 1, 8]];
  function player(ac, dest, song, start) {
    const out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 6; const pre = ac.createGain(); pre.gain.value = 0.7; pre.connect(out); out.connect(dest);
    const nb = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.5), ac.sampleRate), nd = nb.getChannelData(0); for (let k = 0; k < nd.length; k++) nd[k] = Math.random() * 2 - 1;
    const hiss = (t, len, v, f) => { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 0.7; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(q); q.connect(g); g.connect(pre); s.start(t); s.stop(t + len + 0.02); };
    const thump = (t, len, v, a, b) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len * 0.7); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g); g.connect(pre); o.start(t); o.stop(t + len + 0.02); };
    const drum = (n, t, v) => {
      if (n === 35 || n === 36) thump(t, 0.2, v, 130, 45);
      else if (n === 38 || n === 40 || n === 39 || n === 37) { hiss(t, 0.18, v * 0.9, 1900); if (n !== 39) thump(t, 0.08, v * 0.4, 220, 150); }
      else if (n === 41 || n === 43 || n === 45 || n === 47 || n === 48 || n === 50) thump(t, 0.28, v * 0.8, 90 + (n - 41) * 14, 60 + (n - 41) * 9);
      else if (n === 46) hiss(t, 0.28, v * 0.4, 8500);
      else if (n === 49 || n === 52 || n === 55 || n === 57) hiss(t, 0.9, v * 0.45, 6000);
      else if (n === 51 || n === 53 || n === 59) hiss(t, 0.35, v * 0.25, 9000);
      else hiss(t, 0.05, v * 0.35, 8500);
    };
    const tone = (o, t) => {
      const F = FAM[o.pg >> 3], f = 440 * Math.pow(2, (o.note - 69) / 12), v = Math.max(0.001, o.v * F[1] * 0.5), end = t + o.len, rel = end + (F[2] ? 0.12 : 0.08);
      const s = ac.createOscillator(), q = ac.createBiquadFilter(), g = ac.createGain(); s.type = F[0]; s.frequency.value = f; q.type = 'lowpass'; q.frequency.value = Math.min(9000, f * F[3] + 300);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.008);
      const hold = F[2] ? Math.max(0.0008, v * Math.exp(-o.len * 1.8)) : v * 0.8; g.gain.exponentialRampToValueAtTime(hold, Math.max(end, t + 0.02)); g.gain.exponentialRampToValueAtTime(0.0005, rel);
      s.connect(q); q.connect(g); g.connect(pre); s.start(t); s.stop(rel + 0.02);
    };
    let i = 0, base = start;
    return (until) => { for (;;) {
      if (i >= song.notes.length) { i = 0; base += song.length; }
      const o = song.notes[i], t = base + o.t; if (t >= until) return;
      if (o.v > 0) { if (o.c === 9) drum(o.note, t, o.v); else tone(o, t); } i++;
    } };
  }
  window.Midi = { parse, player };
})();
