import React, { useEffect, useRef } from 'react';

interface AnimatedBackgroundProps {
  speedMultiplier?: number;
}

const AnimatedBackground: React.FC<AnimatedBackgroundProps> = ({ speedMultiplier = 1 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;

    const chars = "01"; // Only binary
    const rainDrops: { x: number; y: number; speed: number; chars: string[]; opacity: number }[] = [];

    const resize = () => {
      if (canvas.parentElement) {
        width = canvas.parentElement.clientWidth;
        height = canvas.parentElement.clientHeight;
        canvas.width = width;
        canvas.height = height;
      } else {
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = width;
        canvas.height = height;
      }
      
      const newRainColumns = Math.floor(width / 15);
      if (newRainColumns > rainDrops.length) {
          for (let i = rainDrops.length; i < newRainColumns; i++) {
              if (Math.random() > 0.4) {
                  rainDrops.push({
                      x: i * 15,
                      y: Math.random() * -height,
                      speed: (Math.random() * 3 + 2) * speedMultiplier,
                      chars: Array.from({ length: 15 }, () => chars[Math.floor(Math.random() * chars.length)]),
                      opacity: Math.random() * 0.4 + 0.1
                  });
              }
          }
      }
    };

    window.addEventListener('resize', resize);
    resize();

    // Digital Rain
    const rainColumns = Math.floor(width / 15); // More columns

    for (let i = 0; i < rainColumns; i++) {
        if (Math.random() > 0.4) { // More frequent rain
            rainDrops.push({
                x: i * 15,
                y: Math.random() * -height,
                speed: (Math.random() * 3 + 2) * speedMultiplier, // Apply speed multiplier
                chars: Array.from({ length: 15 }, () => chars[Math.floor(Math.random() * chars.length)]),
                opacity: Math.random() * 0.4 + 0.1 // More visible
            });
        }
    }

    let time = 0;

    let animationFrameId: number;

    const animate = () => {
      ctx.clearRect(0, 0, width, height);
      
      // Draw background gradient
      const gradient = ctx.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, '#042204'); // More green background
      gradient.addColorStop(1, '#010a01'); // Darker green bottom
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);

      // Draw Digital Rain
      ctx.font = '12px monospace'; // Slightly larger font
      rainDrops.forEach(drop => {
          drop.y += drop.speed;
          if (drop.y > height) {
              drop.y = -100;
              drop.x = Math.random() * width;
          }

          drop.chars.forEach((char, index) => {
              const charY = drop.y + (index * 14);
              if (charY > 0 && charY < height) {
                  // Randomly change characters
                  if (Math.random() > 0.95) drop.chars[index] = chars[Math.floor(Math.random() * chars.length)];
                  
                  // Head of the drop is brighter
                  const isHead = index === drop.chars.length - 1;
                  ctx.fillStyle = isHead 
                    ? `rgba(187, 247, 208, ${Math.min(1, drop.opacity * 2.5)})` // Brighter head
                    : `rgba(34, 197, 94, ${Math.min(1, drop.opacity * 1.8 * (index / drop.chars.length))})`; // Brighter tail
                  
                  ctx.shadowBlur = isHead ? 8 : 0; // More glow
                  ctx.shadowColor = '#22c55e';
                  ctx.fillText(char, drop.x, charY);
                  ctx.shadowBlur = 0;
              }
          });
      });

      // Scanline effect
      const scanY = (time * 2 * speedMultiplier) % height;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.05)'; // Red scanline, slightly more visible
      ctx.fillRect(0, scanY, width, 2);

      time++;
      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 z-0 pointer-events-none"
      style={{ width: '100%', height: '100%' }}
    />
  );
};

export default AnimatedBackground;
