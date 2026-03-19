import React from 'react';
import { motion } from 'framer-motion';

interface BulletHoleProps {
  x: number;
  y: number;
}

const BulletHole: React.FC<BulletHoleProps> = ({ x, y }) => {
  return (
    <motion.div
      initial={{ scale: 2, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className="absolute pointer-events-none z-20"
      style={{
        left: `${x}px`,
        top: `${y}px`,
        width: '40px',
        height: '40px',
        transform: 'translate(-50%, -50%)',
      }}
    >
        <img 
            src="/3006.png" 
            alt="Bullet Hole" 
            className="w-full h-full object-contain"
            referrerPolicy="no-referrer"
        />
    </motion.div>
  );
};

export default BulletHole;
