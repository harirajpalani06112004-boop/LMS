import React from 'react';
import { motion } from 'framer-motion';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  glow?: boolean;
  interactive?: boolean;
  delay?: number;
  onClick?: () => void;
}

/**
 * Premium Glass Morphism Card with Orange Shine Effect
 * - Glassmorphism with blur and transparency
 * - Orange border highlight
 * - Smooth hover animations
 * - Optional glow effect
 */
export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  hover = true,
  glow = false,
  interactive = false,
  delay = 0,
  onClick,
}) => {
  const baseClasses = `
    app-card glass-shine
    ${interactive ? 'interactive-card cursor-pointer' : ''}
    ${glow ? 'stat-card-glow' : ''}
    ${className}
  `.trim();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] }}
      className={baseClasses}
      onClick={onClick}
      whileHover={hover ? { y: -2, scale: interactive ? 1.01 : 1 } : undefined}
      whileTap={interactive ? { scale: 0.99 } : undefined}
    >
      {children}
    </motion.div>
  );
};

interface GlassPanelProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}

/**
 * Elevated Glass Panel for important sections
 */
export const GlassPanel: React.FC<GlassPanelProps> = ({
  children,
  className = '',
  delay = 0,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] }}
      className={`glass-panel ${className}`}
    >
      {children}
    </motion.div>
  );
};

interface StatCardProps {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  delay?: number;
  className?: string;
}

/**
 * Glass Card optimized for displaying statistics with orange glow
 */
export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  icon,
  trend,
  trendValue,
  delay = 0,
  className = '',
}) => {
  const getTrendColor = () => {
    if (trend === 'up') return 'text-green-600';
    if (trend === 'down') return 'text-red-600';
    return 'text-slate-500';
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, delay, ease: [0.16, 1, 0.3, 1] }}
      className={`stat-card-glow ${className}`}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-slate-600 mb-2">{label}</p>
          <div className="flex items-baseline gap-2">
            <h3 className="number-highlight">{value}</h3>
            {trendValue && (
              <span className={`text-sm font-semibold ${getTrendColor()}`}>
                {trend === 'up' && '↑'}
                {trend === 'down' && '↓'}
                {trendValue}
              </span>
            )}
          </div>
        </div>
        {icon && (
          <div className="icon-hover-orange">
            {icon}
          </div>
        )}
      </div>
    </motion.div>
  );
};

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'shimmer' | 'premium';
  className?: string;
}

/**
 * Glass Badge with Orange styling
 */
export const GlassBadge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  className = '',
}) => {
  const variantClasses = {
    default: 'cyber-glass-pill',
    shimmer: 'shimmer-badge',
    premium: 'premium-badge',
  };

  return (
    <span className={`${variantClasses[variant]} ${className}`}>
      {children}
    </span>
  );
};

export default GlassCard;
