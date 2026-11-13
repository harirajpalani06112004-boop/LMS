import React from 'react';
import { motion } from 'framer-motion';

interface InteractiveCardProps {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  hoverScale?: number;
  delay?: number;
}

/**
 * InteractiveCard — Card with smooth hover animations and teal accent
 * Features: lift on hover, subtle teal border glow, click scale feedback
 */
export default function InteractiveCard({
  children,
  onClick,
  className = '',
  hoverScale = 1.01,
  delay = 0,
}: InteractiveCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.4,
        delay,
        ease: [0.16, 1, 0.3, 1],
      }}
      whileHover={{
        y: -2,
        scale: hoverScale,
        boxShadow: '0 4px 12px rgba(0,0,0,0.08), 0 12px 32px rgba(0,0,0,0.06), 0 0 0 1px rgba(0,158,134,0.12)',
        borderColor: 'rgba(0,158,134,0.25)',
        transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] },
      }}
      whileTap={onClick ? { scale: 0.98 } : undefined}
      onClick={onClick}
      className={`
        bg-white border border-[#e4e6ea] rounded-[14px]
        shadow-[0_1px_4px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.03)]
        transition-all duration-300
        ${onClick ? 'cursor-pointer' : ''}
        ${className}
      `}
      style={{
        willChange: 'transform, box-shadow, border-color',
      }}
    >
      {children}
    </motion.div>
  );
}
