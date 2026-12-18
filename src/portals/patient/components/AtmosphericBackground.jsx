/**
 * AtmosphericBackground.jsx
 * Fixed full-screen animated background for the light portal (matching landing page).
 * Uses canvas particles + CSS gradient orbs + grid overlay + light trails.
 * prefers-reduced-motion → static gradient only (no canvas, no animations).
 */
import React, { useEffect, useRef } from 'react';

const AtmosphericBackground = () => {
  const canvasRef = useRef(null);
  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (reduceMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let raf;
    let particles = [];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    // Spawn light particles with teal, cyan, and emerald hints
    const spawnParticle = () => ({
      x: Math.random() * canvas.width,
      y: canvas.height + Math.random() * 40,
      r: Math.random() * 1.6 + 0.6,
      speed: Math.random() * 0.3 + 0.1,
      drift: (Math.random() - 0.5) * 0.25,
      opacity: Math.random() * 0.35 + 0.1,
      color: Math.random() > 0.6 ? '#0D9488' : Math.random() > 0.5 ? '#0891B2' : '#10B981',
    });

    for (let i = 0; i < 45; i++) {
      const p = spawnParticle();
      p.y = Math.random() * canvas.height;
      particles.push(p);
    }

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p, i) => {
        p.y -= p.speed;
        p.x += p.drift;
        if (p.y < -10) particles[i] = spawnParticle();

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.opacity;
        ctx.fill();
        ctx.globalAlpha = 1;
      });
      raf = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [reduceMotion]);

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        background: '#F8FAFC',
      }}
    >
      {/* ── Base ambient gradient ─────────────────────────────── */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(13,148,136,0.06) 0%, transparent 65%),' +
            'radial-gradient(ellipse 60% 40% at 100% 80%, rgba(8,145,178,0.05) 0%, transparent 65%),' +
            'radial-gradient(ellipse 50% 60% at 0% 60%, rgba(16,185,129,0.04) 0%, transparent 60%)',
        }}
      />

      {/* ── Floating gradient orbs ─────────────────────────────── */}
      {!reduceMotion && (
        <>
          <div
            style={{
              position: 'absolute',
              top: '8%',
              left: '15%',
              width: 550,
              height: 550,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(13,148,136,0.08) 0%, transparent 70%)',
              animation: 'orbFloat1 28s ease-in-out infinite',
              willChange: 'transform',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '45%',
              right: '8%',
              width: 480,
              height: 480,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(8,145,178,0.07) 0%, transparent 70%)',
              animation: 'orbFloat2 36s ease-in-out infinite',
              willChange: 'transform',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: '10%',
              left: '30%',
              width: 420,
              height: 420,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(16,185,129,0.06) 0%, transparent 70%)',
              animation: 'orbFloat3 32s ease-in-out infinite',
              willChange: 'transform',
            }}
          />
        </>
      )}

      {/* ── Light Grid overlay ─────────────────────────────────── */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'linear-gradient(rgba(15,23,42,0.025) 1px, transparent 1px),' +
            'linear-gradient(90deg, rgba(15,23,42,0.025) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* ── Light trails ───────────────────────────────────────── */}
      {!reduceMotion && (
        <>
          <div
            style={{
              position: 'absolute',
              top: '20%',
              left: '-20%',
              width: '60%',
              height: 2,
              background: 'linear-gradient(90deg, transparent, rgba(13,148,136,0.12), transparent)',
              transform: 'rotate(35deg)',
              animation: 'lightTrail 18s linear infinite',
              willChange: 'transform, opacity',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '60%',
              left: '-20%',
              width: '50%',
              height: 1.5,
              background: 'linear-gradient(90deg, transparent, rgba(8,145,178,0.10), transparent)',
              transform: 'rotate(-20deg)',
              animation: 'lightTrail 24s linear infinite 8s',
              willChange: 'transform, opacity',
            }}
          />
        </>
      )}

      {/* ── Canvas particles ───────────────────────────────────── */}
      {!reduceMotion && (
        <canvas
          ref={canvasRef}
          style={{ position: 'absolute', inset: 0, opacity: 0.8 }}
        />
      )}
    </div>
  );
};

export default AtmosphericBackground;
