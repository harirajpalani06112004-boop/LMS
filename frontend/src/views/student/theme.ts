// Shared theme for all student pages - Warm Oatmeal & Cashmere Sand (Minimalist Editorial Aesthetic)
export const studentTheme = {
  // Page backgrounds - Warm Cashmere Stone
  pageBg: 'transparent',
  pageBgLight: '#ebe4dc',
  cardBg: 'rgba(255, 255, 255, 0.78)',
  cardHover: 'rgba(255, 255, 255, 0.95)',
  
  // Text colors
  text: '#1c1917',
  textMuted: '#57534e',
  textFaint: '#78716c',
  muted: '#57534e',
  faint: '#78716c',
  
  // Borders
  border: 'rgba(255, 255, 255, 0.9)',
  borderColor: 'rgba(255, 255, 255, 0.9)',
  borderColorLight: 'rgba(255, 255, 255, 0.95)',
  borderLight: 'rgba(255, 255, 255, 0.95)',
  
  // Accent colors
  accent: '#1c1917',
  accentHover: '#292524',
  
  // Cohesive warm stone & amber gradients
  gradients: {
    stone: { from: '#1c1917', to: '#292524', bg: 'rgba(28, 25, 23, 0.05)', light: 'rgba(28, 25, 23, 0.1)' },
    amber: { from: '#b45309', to: '#d97706', bg: 'rgba(180, 83, 9, 0.08)', light: 'rgba(180, 83, 9, 0.15)' },
    warmSand: { from: '#78716c', to: '#a8a29e', bg: 'rgba(120, 113, 108, 0.08)', light: 'rgba(120, 113, 108, 0.15)' },
  }
};

// Helper to create gradient background
export const gradientBg = (gradient: { from: string; to: string }) => 
  `linear-gradient(135deg, ${gradient.from}, ${gradient.to})`;

// Helper for glass effect
export const glassEffect = {
  background: 'rgba(255, 255, 255, 0.78)',
  backdropFilter: 'blur(20px) saturate(140%)',
  WebkitBackdropFilter: 'blur(20px) saturate(140%)',
  border: '1.5px solid rgba(255, 255, 255, 0.9)',
  boxShadow: '0 10px 25px -4px rgba(120, 105, 90, 0.08), inset 0 1px 2px 0 rgba(255, 255, 255, 1)',
};

// Background pattern for warm cashmere stone
export const backgroundPattern = `
  radial-gradient(circle at 12% 12%, rgba(255, 255, 255, 0.75) 0%, transparent 45%),
  radial-gradient(circle at 88% 15%, rgba(234, 225, 214, 0.65) 0%, transparent 50%),
  radial-gradient(circle at 50% 70%, rgba(254, 250, 246, 0.55) 0%, transparent 55%),
  radial-gradient(circle at 10% 85%, rgba(232, 222, 210, 0.6) 0%, transparent 45%),
  linear-gradient(145deg, #f5f0ea 0%, #ece5dc 50%, #e0d7cc 100%)
`;
