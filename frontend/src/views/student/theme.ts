// Shared theme for all student pages - Crisp Ice Blue & Royal Electric Cobalt Blue (Modern Glassmorphic Aesthetic)
export const studentTheme = {
  // Page backgrounds - Luminous Ice Frost Blue
  pageBg: '#f0f6fc',
  pageBgLight: '#e4eff9',
  cardBg: 'rgba(255, 255, 255, 0.92)',
  cardHover: 'rgba(255, 255, 255, 0.98)',
  
  // Text colors - Deep crisp slate
  text: '#0f172a',
  textMuted: '#475569',
  textFaint: '#64748b',
  muted: '#475569',
  faint: '#64748b',
  
  // Borders
  border: 'rgba(255, 255, 255, 0.9)',
  borderColor: 'rgba(255, 255, 255, 0.9)',
  borderColorLight: 'rgba(255, 255, 255, 0.95)',
  borderLight: 'rgba(255, 255, 255, 0.95)',
  
  // Accent colors - Royal Electric Cobalt Blue
  accent: '#0052ff',
  accentHover: '#0043d9',
  
  // Cohesive gradients
  gradients: {
    royalBlue: { from: '#0048d8', to: '#0a66f5', bg: 'rgba(0, 82, 255, 0.08)', light: 'rgba(0, 82, 255, 0.15)' },
    iceBlue: { from: '#3b82f6', to: '#60a5fa', bg: 'rgba(59, 130, 246, 0.08)', light: 'rgba(59, 130, 246, 0.15)' },
    amber: { from: '#f59e0b', to: '#d97706', bg: 'rgba(245, 158, 11, 0.08)', light: 'rgba(245, 158, 11, 0.15)' },
  }
};

// Helper to create gradient background
export const gradientBg = (gradient: { from: string; to: string }) => 
  `linear-gradient(135deg, ${gradient.from}, ${gradient.to})`;

// Helper for glass effect
export const glassEffect = {
  background: 'rgba(255, 255, 255, 0.92)',
  backdropFilter: 'blur(20px) saturate(160%)',
  WebkitBackdropFilter: 'blur(20px) saturate(160%)',
  border: '1.5px solid rgba(255, 255, 255, 0.95)',
  boxShadow: '0 10px 30px -4px rgba(20, 60, 140, 0.05), inset 0 1px 2px 0 rgba(255, 255, 255, 1)',
};

// Background pattern for ice blue glass
export const backgroundPattern = `
  radial-gradient(circle at 10% 8%, rgba(214, 233, 255, 0.75) 0%, transparent 42%),
  radial-gradient(circle at 90% 12%, rgba(224, 238, 255, 0.8) 0%, transparent 46%),
  radial-gradient(circle at 50% 65%, rgba(235, 245, 255, 0.6) 0%, transparent 52%),
  radial-gradient(circle at 12% 88%, rgba(210, 230, 255, 0.65) 0%, transparent 45%),
  linear-gradient(145deg, #f3f8fd 0%, #ebf4fb 50%, #e4eff9 100%)
`;
