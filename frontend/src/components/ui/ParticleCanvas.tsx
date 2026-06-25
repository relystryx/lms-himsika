'use client';

import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  shape: 'circle' | 'rect';
  opacity: number;
}

/**
 * Background layer global: partikel geometris (bulat & kotak) biru-indigo yang
 * bergerak lambat dan dihubungkan garis tipis dinamis. Dirender `fixed` di
 * z-index 0 sehingga mengikuti scroll dan berada di belakang seluruh konten.
 * Menghormati prefers-reduced-motion: digambar sekali tanpa animasi.
 */
export function ParticleCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let W = 0;
    let H = 0;
    let particles: Particle[] = [];
    let rafId = 0;

    const init = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W;
      canvas.height = H;

      // Jumlah partikel proporsional dengan luas layar, minimum 24.
      const count = Math.max(24, Math.floor((W * H) / 9000));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        // Kecepatan sangat lambat agar tidak mengganggu keterbacaan konten.
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        r: Math.random() * 2.2 + 0.8,
        shape: Math.random() > 0.5 ? 'circle' : 'rect',
        opacity: Math.random() * 0.35 + 0.1,
      }));
    };

    const render = (move: boolean) => {
      ctx.clearRect(0, 0, W, H);

      // Garis penghubung antar partikel yang berdekatan.
      const maxDist = W < 768 ? 90 : 120;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * 0.15;
            ctx.beginPath();
            ctx.strokeStyle = `rgba(99, 102, 241, ${alpha})`;
            ctx.lineWidth = 0.7;
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }

      // Partikel: lingkaran (biru) dan kotak kecil (indigo).
      for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = p.opacity;
        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = '#3b82f6';
          ctx.fill();
        } else {
          const s = p.r * 2.2;
          ctx.fillStyle = '#6366f1';
          ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        }
        ctx.restore();

        if (move) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0 || p.x > W) p.vx *= -1;
          if (p.y < 0 || p.y > H) p.vy *= -1;
        }
      }

      if (move) rafId = requestAnimationFrame(() => render(true));
    };

    const handleResize = () => {
      cancelAnimationFrame(rafId);
      init();
      render(!reduceMotion);
    };

    init();
    render(!reduceMotion);
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        // z-index 0: di belakang konten, di depan warna background halaman.
        zIndex: 0,
        // Tidak menghalangi klik/interaksi apa pun.
        pointerEvents: 'none',
      }}
    />
  );
}
