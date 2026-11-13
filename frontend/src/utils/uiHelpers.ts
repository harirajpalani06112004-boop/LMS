/**
 * UI Helper Utilities for Premium Orange Theme
 * Common patterns and helper functions
 */

// Animation Delays for Staggered Content
export const getStaggerDelay = (index: number, baseDelay: number = 0.1): number => {
  return index * baseDelay;
};

// Generate animation class with delay
export const getAnimationClass = (
  type: 'fade' | 'scale' | 'slide-right' | 'slide-left' = 'fade',
  delayMs: number = 0
): string => {
  const animationMap = {
    fade: 'animate-fade-in',
    scale: 'animate-scale-up',
    'slide-right': 'animate-slide-right',
    'slide-left': 'animate-slide-left',
  };

  const delayClass = delayMs > 0 ? `animate-delay-${delayMs}` : '';
  return `${animationMap[type]} ${delayClass}`.trim();
};

// Format large numbers with commas
export const formatNumber = (num: number): string => {
  return new Intl.NumberFormat('en-US').format(num);
};

// Format numbers with K/M suffixes
export const formatCompactNumber = (num: number): string => {
  if (num >= 1000000) {
    return `${(num / 1000000).toFixed(1)}M`;
  }
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}K`;
  }
  return num.toString();
};

// Get trend icon and color
export const getTrendStyle = (
  trend: 'up' | 'down' | 'neutral'
): { icon: string; color: string } => {
  const trendMap = {
    up: { icon: '↑', color: 'text-green-600' },
    down: { icon: '↓', color: 'text-red-600' },
    neutral: { icon: '→', color: 'text-slate-500' },
  };
  return trendMap[trend];
};

// Generate gradient class based on intensity
export const getOrangeGradient = (
  intensity: 'light' | 'medium' | 'strong' = 'medium'
): string => {
  const gradients = {
    light: 'from-orange-400 to-orange-500',
    medium: 'from-orange-500 to-orange-600',
    strong: 'from-orange-600 to-orange-700',
  };
  return `bg-gradient-to-r ${gradients[intensity]}`;
};

// Get glass card classes with options
export const getGlassCardClasses = (options: {
  interactive?: boolean;
  glow?: boolean;
  shine?: boolean;
  hover?: boolean;
}): string => {
  const { interactive = false, glow = false, shine = true, hover = true } = options;

  const classes = ['app-card'];
  if (interactive) classes.push('interactive-card', 'cursor-pointer');
  if (glow) classes.push('stat-card-glow');
  if (shine) classes.push('glass-shine');

  return classes.join(' ');
};

// Get badge variant classes
export const getBadgeClasses = (
  variant: 'default' | 'shimmer' | 'premium' | 'success' | 'warning' | 'danger' = 'default'
): string => {
  const variants = {
    default: 'cyber-glass-pill',
    shimmer: 'shimmer-badge',
    premium: 'premium-badge',
    success: 'bg-green-100 text-green-700 border border-green-300 px-3 py-1 rounded-full text-xs font-semibold',
    warning: 'bg-amber-100 text-amber-700 border border-amber-300 px-3 py-1 rounded-full text-xs font-semibold',
    danger: 'bg-red-100 text-red-700 border border-red-300 px-3 py-1 rounded-full text-xs font-semibold',
  };
  return variants[variant];
};

// Calculate percentage for progress bars
export const calculatePercentage = (current: number, total: number): number => {
  if (total === 0) return 0;
  return Math.round((current / total) * 100);
};

// Get status color
export const getStatusColor = (
  status: 'active' | 'pending' | 'completed' | 'cancelled' | 'draft'
): string => {
  const colors = {
    active: 'text-green-600 bg-green-100',
    pending: 'text-amber-600 bg-amber-100',
    completed: 'text-blue-600 bg-blue-100',
    cancelled: 'text-red-600 bg-red-100',
    draft: 'text-slate-600 bg-slate-100',
  };
  return colors[status] || colors.draft;
};

// Generate orange glow shadow
export const getOrangeGlowShadow = (intensity: 'soft' | 'medium' | 'strong' = 'medium'): string => {
  const shadows = {
    soft: '0 0 20px rgba(249, 115, 22, 0.25)',
    medium: '0 0 30px rgba(249, 115, 22, 0.35)',
    strong: '0 0 40px rgba(249, 115, 22, 0.5)',
  };
  return shadows[intensity];
};

// Responsive grid classes generator
export const getResponsiveGrid = (
  cols: { mobile?: number; tablet?: number; desktop?: number } = {}
): string => {
  const { mobile = 1, tablet = 2, desktop = 3 } = cols;
  return `grid grid-cols-${mobile} md:grid-cols-${tablet} lg:grid-cols-${desktop}`;
};

// Get icon container classes with orange hover
export const getIconContainerClasses = (
  size: 'sm' | 'md' | 'lg' = 'md',
  withHover: boolean = true
): string => {
  const sizeMap = {
    sm: 'p-2',
    md: 'p-3',
    lg: 'p-4',
  };

  const baseClasses = `rounded-xl ${sizeMap[size]} transition-all duration-300`;
  const hoverClass = withHover ? 'icon-hover-orange' : 'bg-orange-50';

  return `${baseClasses} ${hoverClass}`;
};

// Generate button classes with orange theme
export const getOrangeButtonClasses = (
  variant: 'solid' | 'outline' | 'ghost' = 'solid',
  size: 'sm' | 'md' | 'lg' = 'md'
): string => {
  const sizeMap = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-6 py-3 text-base',
  };

  const variantMap = {
    solid: 'btn-hover-orange text-white font-semibold',
    outline: 'border-2 border-orange-500 text-orange-600 hover:bg-orange-50 font-semibold',
    ghost: 'text-orange-600 hover:bg-orange-50 font-semibold',
  };

  return `${sizeMap[size]} ${variantMap[variant]} rounded-xl transition-all duration-300`;
};

// Get text gradient classes
export const getTextGradient = (
  colors: string[] = ['#f97316', '#fb923c']
): { style: React.CSSProperties } => {
  return {
    style: {
      background: `linear-gradient(135deg, ${colors.join(', ')})`,
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      backgroundClip: 'text',
    },
  };
};

// Time-based greeting
export const getGreeting = (): string => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 18) return 'Good Afternoon';
  return 'Good Evening';
};

// Debounce helper for search/filter
export const debounce = <T extends (...args: any[]) => any>(
  func: T,
  wait: number
): ((...args: Parameters<T>) => void) => {
  let timeout: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
};

// Generate card hover classes
export const getCardHoverClasses = (interactive: boolean = true): string => {
  if (!interactive) return '';
  return 'hover:translate-y-[-4px] hover:shadow-lg transition-all duration-300 cursor-pointer';
};

// Get loading skeleton classes
export const getSkeletonClasses = (
  width: string = 'w-full',
  height: string = 'h-20'
): string => {
  return `skeleton ${width} ${height} rounded-xl`;
};

export default {
  getStaggerDelay,
  getAnimationClass,
  formatNumber,
  formatCompactNumber,
  getTrendStyle,
  getOrangeGradient,
  getGlassCardClasses,
  getBadgeClasses,
  calculatePercentage,
  getStatusColor,
  getOrangeGlowShadow,
  getResponsiveGrid,
  getIconContainerClasses,
  getOrangeButtonClasses,
  getTextGradient,
  getGreeting,
  debounce,
  getCardHoverClasses,
  getSkeletonClasses,
};
