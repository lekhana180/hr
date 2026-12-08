import React, { useEffect, useRef, useState } from 'react';

const ADVICE_LIST = [
  'Coffee first, work next\u2026 Loading!',
  'Your salary is safe.',
  'Even Monday needs a loading screen!',
  'Updating employee excuses\u2026',
  'Boss is watching\u2026 Please wait!',
  'Loading\u2026 Don\u2019t forget your attendance!',
  'Calculating leaves\u2026 Nice try!',
  'Hang on! Even HR needs a break!',
  'Loading productivity\u2026 Coffee required!',
  'Fetching employee happiness\u2026'
];

const MARKS = [
  ['inhale', 0.53],
  ['hic', 0.595],
  ['pop', 0.955]
];

const FILL_STEPS = 5;

const LoadingScreen = ({ message }) => {
  const charRef = useRef(null);
  const fillRef = useRef(null);
  const bubbleRef = useRef(null);
  const soundBtnRef = useRef(null);
  const audioCtxRef = useRef(null);
  const soundOnRef = useRef(false);

  const [soundState, setSoundState] = useState('initial'); // 'initial' | 'on' | 'off'

  const ensureAudioContext = () => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        audioCtxRef.current = new AudioCtx();
      }
    }
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  };

  const playSound = (name, force = false) => {
    const ctx = audioCtxRef.current;
    if ((!soundOnRef.current && !force) || !ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const tone = (f0, f1, dur, type, vol) => {
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    };

    const noise = (dur, vol, filterType, freq) => {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      src.buffer = buf;
      f.type = filterType;
      f.frequency.value = freq;
      g.gain.setValueAtTime(vol, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      src.connect(f).connect(g).connect(ctx.destination);
      src.start();
    };

    if (name === 'inhale') {
      noise(0.25, 0.08, 'bandpass', 700);
    } else if (name === 'hic') {
      tone(520, 170, 0.13, 'triangle', 0.5);
      tone(1000, 320, 0.05, 'square', 0.08);
      noise(0.03, 0.2, 'highpass', 1800);
    } else if (name === 'pop') {
      noise(0.05, 0.25, 'highpass', 1500);
      tone(1200, 380, 0.07, 'sine', 0.2);
    }
  };

  const setSound = (on) => {
    ensureAudioContext();
    soundOnRef.current = on;
    setSoundState(on ? 'on' : 'off');
    if (on) {
      playSound('hic', true);
    }
  };

  useEffect(() => {
    const handlePointerDown = (e) => {
      if (!audioCtxRef.current && soundBtnRef.current && !soundBtnRef.current.contains(e.target)) {
        setSound(true);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);

    let rafId = 0;
    let anim = null;
    let lastP = 0;
    let lastIter = 0;
    let adviceIndex = 0;
    let fillStep = 0;

    const stepFill = () => {
      const fillEl = fillRef.current;
      if (!fillEl) return;
      fillStep = (fillStep + 1) % (FILL_STEPS + 1);
      if (fillStep === 0) {
        fillEl.style.transition = 'none';
        fillEl.style.transform = 'scaleY(0)';
        fillEl.getBoundingClientRect();
        fillEl.style.transition = '';
      } else {
        fillEl.style.transform = `scaleY(${fillStep / FILL_STEPS})`;
      }
    };

    const fire = (from, to) => {
      MARKS.forEach(([name, m]) => {
        if (m > from && m <= to) {
          if (name === 'hic') stepFill();
          playSound(name);
        }
      });
    };

    const tick = () => {
      if (!anim && charRef.current?.getAnimations) {
        anim = charRef.current.getAnimations().find((a) => a.animationName === 'dh-hic') || null;
      }
      if (anim?.effect?.getComputedTiming) {
        const t = anim.effect.getComputedTiming();
        const p = t.progress || 0;
        const it = t.currentIteration || 0;
        if (it !== lastIter) {
          fire(lastP, 1);
          lastP = 0;
          lastIter = it;
          adviceIndex = (adviceIndex + 1) % ADVICE_LIST.length;
          if (bubbleRef.current) {
            bubbleRef.current.textContent = ADVICE_LIST[adviceIndex];
          }
        }
        fire(lastP, p);
        lastP = p;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('pointerdown', handlePointerDown);
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const isSoundOn = soundState === 'on';
  const soundLabel =
    soundState === 'initial'
      ? '\uD83D\uDD07 Tap anywhere for sound'
      : isSoundOn
      ? '\uD83D\uDD0A Sound on'
      : '\uD83D\uDD07 Sound off';

  return (
    <div className="dh-screen">
      <button
        ref={soundBtnRef}
        type="button"
        className="dh-sound"
        aria-pressed={isSoundOn}
        onClick={() => setSound(!isSoundOn)}
      >
        {soundLabel}
      </button>

      <div className="dh-loader" role="status" aria-live="polite">
        <div className="dh-bubble" ref={bubbleRef}>
          {ADVICE_LIST[0]}
        </div>
        <span className="dh-hic">hic!</span>

        <svg
          viewBox="0 0 120 140"
          aria-label="Dr. Hiccup, a square doctor with a blue antenna who fills with dark blue as he loads"
        >
          <defs>
            <linearGradient id="dh-blue" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#4dabf7" />
              <stop offset="1" stopColor="#d0ebff" />
            </linearGradient>
            <clipPath id="dh-clip">
              <rect x="22" y="46" width="76" height="74" rx="16" />
            </clipPath>
          </defs>
          <ellipse className="dh-shadow" cx="60" cy="130" rx="36" ry="5" fill="rgba(0,0,0,.4)" />
          <g className="dh-char" ref={charRef}>
            {/* White body; the dark blue fills it from the bottom up as loading goes */}
            <g fill="#fff">
              <ellipse cx="44" cy="122" rx="12" ry="6" />
              <ellipse cx="76" cy="122" rx="12" ry="6" />
              <rect x="22" y="46" width="76" height="74" rx="16" />
            </g>
            <g clipPath="url(#dh-clip)">
              <rect
                className="dh-fill"
                ref={fillRef}
                x="0"
                y="46"
                width="120"
                height="74"
                fill="url(#dh-blue)"
              />
            </g>
            <g fill="none" stroke="rgba(0,0,0,.28)" strokeWidth="2">
              <ellipse cx="44" cy="122" rx="12" ry="6" />
              <ellipse cx="76" cy="122" rx="12" ry="6" />
              <rect x="22" y="46" width="76" height="74" rx="16" />
            </g>
            <g className="dh-antenna">
              <line x1="60" y1="46" x2="60" y2="24" stroke="#111" strokeWidth="3" />
              <circle cx="60" cy="20" r="6" fill="#4dabf7" />
            </g>
            <g className="dh-eyes">
              <circle cx="46" cy="76" r="10" fill="#fff" />
              <circle cx="74" cy="76" r="10" fill="#fff" />
              <circle cx="48" cy="77" r="4.5" fill="#111" />
              <circle cx="76" cy="77" r="4.5" fill="#111" />
            </g>
            {/* Black square specs */}
            <g fill="rgba(255,255,255,.1)" stroke="#111" strokeWidth="1.5" strokeLinejoin="round">
              <rect x="34" y="64" width="24" height="24" rx="4" />
              <rect x="62" y="64" width="24" height="24" rx="4" />
              <line x1="58" y1="74" x2="62" y2="74" fill="none" />
              <line x1="34" y1="72" x2="24" y2="70" fill="none" />
              <line x1="86" y1="72" x2="96" y2="70" fill="none" />
            </g>
            <g className="dh-mouth">
              <ellipse cx="60" cy="102" rx="10" ry="9" fill="#3b0d1a" />
              <ellipse cx="60" cy="107" rx="6" ry="4" fill="#ff7a8a" />
            </g>
          </g>
        </svg>

        <div className="dh-label">
          Loading<i>.</i>
          <i>.</i>
          <i>.</i>
        </div>
        {message && <div className="dh-sublabel">{message}</div>}
      </div>

      <style>{`
        .dh-screen {
          position: fixed;
          inset: 0;
          z-index: 50;
          background: radial-gradient(ellipse at 50% 55%, #1b2033 0%, #0f1118 70%);
          color: #cfd6ee;
          font-family: system-ui, -apple-system, sans-serif;
          display: grid;
          place-items: center;
          user-select: none;
        }

        .dh-loader {
          --hic: 4.2s;
          position: relative;
          width: 200px;
          padding-top: 150px;
          text-align: center;
        }
        .dh-loader svg {
          display: block;
          width: 200px;
          height: 233px;
          overflow: visible;
        }

        .dh-char {
          transform-origin: 60px 126px;
          animation: dh-hic var(--hic) ease-in-out infinite;
        }
        @keyframes dh-hic {
          0%, 52% { transform: translateY(0) scale(1, 1); }
          56%     { transform: translateY(0) scale(1.04, .94); }
          60%     { transform: translateY(-22px) scale(.96, 1.06); }
          66%     { transform: translateY(0) scale(1.06, .93); }
          72%     { transform: translateY(0) scale(.99, 1.01); }
          78%, 100% { transform: translateY(0) scale(1, 1); }
        }

        .dh-shadow {
          transform-origin: 60px 130px;
          animation: dh-shadow var(--hic) ease-in-out infinite;
        }
        @keyframes dh-shadow {
          0%, 52%, 72%, 100% { transform: scaleX(1); opacity: 1; }
          60% { transform: scaleX(.7); opacity: .6; }
          66% { transform: scaleX(1.12); }
        }

        .dh-mouth {
          transform-box: fill-box;
          transform-origin: center;
          animation: dh-mouth var(--hic) ease-in-out infinite;
        }
        @keyframes dh-mouth {
          0%, 54%, 74%, 100% { transform: scale(1); }
          58%, 66% { transform: scale(1.35, 1.5); }
        }

        .dh-antenna {
          transform-origin: 60px 46px;
          animation: dh-antenna var(--hic) ease-in-out infinite;
        }
        @keyframes dh-antenna {
          0%, 58%, 90%, 100% { transform: rotate(0deg); }
          60% { transform: rotate(-16deg); }
          66% { transform: rotate(13deg); }
          72% { transform: rotate(-7deg); }
          80% { transform: rotate(3deg); }
        }

        .dh-fill {
          transform-box: fill-box;
          transform-origin: 50% 100%;
          transform: scaleY(0);
          transition: transform .3s ease-out;
        }

        .dh-eyes {
          transform-box: fill-box;
          transform-origin: center;
          animation: dh-blink 2.4s infinite;
        }
        @keyframes dh-blink {
          0%, 90%, 100% { transform: scaleY(1); }
          94% { transform: scaleY(.08); }
        }

        .dh-hic {
          position: absolute;
          right: -6px;
          top: 232px;
          font-weight: 700;
          font-size: 20px;
          color: #ffa8a8;
          opacity: 0;
          animation: dh-hic-text var(--hic) ease-out infinite;
        }
        @keyframes dh-hic-text {
          0%, 58% { opacity: 0; transform: translate(0, 0) rotate(0); }
          61%     { opacity: 1; transform: translate(6px, -10px) rotate(8deg); }
          72%     { opacity: 0; transform: translate(16px, -24px) rotate(12deg); }
          100%    { opacity: 0; }
        }

        .dh-bubble {
          position: absolute;
          left: 50%;
          top: 218px;
          width: 150px;
          height: 150px;
          display: grid;
          place-items: center;
          padding: 18px;
          box-sizing: border-box;
          border-radius: 50%;
          border: 2px solid rgba(150, 220, 255, .7);
          background:
            radial-gradient(circle at 30% 25%, rgba(255,255,255,.35), transparent 28%),
            radial-gradient(circle at 50% 50%, rgba(77, 171, 247, .16), rgba(77, 171, 247, .06) 70%);
          box-shadow: 0 0 18px rgba(77, 171, 247, .35), inset 0 0 14px rgba(150, 220, 255, .25);
          font-size: 13px;
          line-height: 1.35;
          color: #e3f4ff;
          opacity: 0;
          transform: translate(-50%, 0) scale(0);
          animation: dh-bubble var(--hic) ease-out infinite;
        }
        @keyframes dh-bubble {
          0%, 59% { opacity: 0; transform: translate(-50%, 0) scale(0); }
          64%     { opacity: 1; transform: translate(-50%, -10px) scale(.5); }
          70%     { opacity: 1; transform: translate(-50%, -60px) scale(.9); }
          77%     { opacity: 1; transform: translate(-50%, -185px) scale(1); }
          96%     { opacity: 1; transform: translate(-50%, -195px) scale(1); }
          100%    { opacity: 0; transform: translate(-50%, -200px) scale(1); }
        }

        .dh-label {
          margin-top: 14px;
          font-size: 15px;
          letter-spacing: .04em;
          color: #9aa3c4;
        }
        .dh-label i {
          font-style: normal;
          animation: dh-dots 1.2s steps(1) infinite;
        }
        .dh-label i:nth-child(2) { animation-delay: .2s; }
        .dh-label i:nth-child(3) { animation-delay: .4s; }
        @keyframes dh-dots {
          0%, 100% { opacity: .15; }
          30% { opacity: 1; }
        }

        .dh-sublabel {
          margin-top: 6px;
          font-size: 11px;
          color: #6d7698;
          letter-spacing: .02em;
        }

        .dh-sound {
          position: fixed;
          top: 16px;
          right: 16px;
          padding: 9px 16px;
          border-radius: 999px;
          border: 1px solid #3a4163;
          background: #171b2b;
          color: #cfd6ee;
          font: 14px system-ui, sans-serif;
          cursor: pointer;
        }
        .dh-sound:hover { border-color: #4dabf7; }
        .dh-sound:focus-visible { outline: 2px solid #4dabf7; outline-offset: 2px; }
        .dh-sound[aria-pressed="false"] { animation: dh-nudge 2s ease-in-out infinite; }
        @keyframes dh-nudge {
          0%, 100% { box-shadow: 0 0 0 0 rgba(77,171,247,0); }
          50% { box-shadow: 0 0 0 6px rgba(77,171,247,.25); }
        }

        @media (prefers-reduced-motion: reduce) {
          .dh-loader { --hic: 9s; }
        }
      `}</style>
    </div>
  );
};

export default LoadingScreen;
