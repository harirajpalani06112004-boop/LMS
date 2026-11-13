import React from 'react';
import { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';

/* ─── Types ─── */
interface PageHeaderProps {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  chip?: string;
  actions?: React.ReactNode;
}

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: number | string;
  footer: string;
  gradientFrom?: string;
  gradientTo?: string;
  onClick?: () => void;
}

interface SectionCardProps {
  className?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

interface ButtonProps {
  icon?: LucideIcon;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | string;
}

/* ─── Color Tokens ─── */
const C = {
  bg: '#ffffff',
  bgPage: '#F3F2FD',
  border: '#E6E3F8',
  text: '#1a1d23',
  muted: '#6b7280',
  faint: '#9ca3af',
  brand: '#ff6b2c',
  brandBg: '#fff5f0',
};

/* ─── PageHeader Component ─── */
export const PageHeader: React.FC<PageHeaderProps> = ({
  icon: Icon,
  title,
  subtitle,
  chip,
  actions,
}) => (
  <motion.div
    initial={{ opacity: 0, y: -10 }}
    animate={{ opacity: 1, y: 0 }}
    className="rounded-[28px] p-5 sm:p-6"
    style={{
      background: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
      border: `1px solid ${C.border}`,
    }}
  >
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-2xl bg-white/20 backdrop-blur-sm">
          <Icon size={24} className="text-white" strokeWidth={2} />
        </div>
        <div>
          {chip && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider mb-1.5 bg-white/20 text-white backdrop-blur-sm">
              {chip}
            </div>
          )}
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            {title}
          </h1>
          <p className="text-xs text-white/80 mt-0.5">{subtitle}</p>
        </div>
      </div>
      <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>
    </div>
  </motion.div>
);

/* ─── StatCard Component ─── */
export const StatCard: React.FC<StatCardProps> = ({
  icon: Icon,
  label,
  value,
  footer,
  gradientFrom = 'from-purple-700',
  gradientTo = 'to-purple-800',
  onClick,
}) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    whileHover={onClick ? { y: -4, transition: { duration: 0.2 } } : undefined}
    onClick={onClick}
    className={`rounded-2xl p-4 relative overflow-hidden ${onClick ? 'cursor-pointer' : ''}`}
    style={{
      background: `linear-gradient(135deg, var(--tw-gradient-from), var(--tw-gradient-to))`,
      border: `1px solid ${C.border}`,
    }}
  >
    {/* Gradient classes applied via Tailwind */}
    <div className={`absolute inset-0 bg-gradient-to-br ${gradientFrom} ${gradientTo}`} />
    
    {/* Decorative circles */}
    <div className="absolute -top-3 -right-3 w-20 h-20 rounded-full bg-white/10" />
    <div className="absolute -bottom-4 -left-4 w-24 h-24 rounded-full bg-white/5" />

    {/* Content */}
    <div className="relative z-10">
      <div className="flex items-center justify-between mb-3">
        <div className="p-2 rounded-xl bg-white/20 backdrop-blur-sm">
          <Icon size={18} className="text-white" strokeWidth={2.5} />
        </div>
      </div>
      <p className="text-xs font-semibold text-white/90 mb-1">{label}</p>
      <p className="text-3xl font-black text-white mb-1.5">{value}</p>
      <p className="text-[11px] text-white/70">{footer}</p>
    </div>
  </motion.div>
);

/* ─── SectionCard Component ─── */
export const SectionCard: React.FC<SectionCardProps> = ({
  className = '',
  title,
  description,
  action,
  children,
}) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    className={`rounded-2xl p-4 ${className}`}
    style={{
      background: C.bg,
      border: `1px solid ${C.border}`,
    }}
  >
    <div className="flex items-center justify-between mb-4">
      <div>
        <h3 className="text-sm font-bold" style={{ color: C.text }}>
          {title}
        </h3>
        {description && (
          <p className="text-[11px] mt-0.5" style={{ color: C.muted }}>
            {description}
          </p>
        )}
      </div>
      {action && <div>{action}</div>}
    </div>
    {children}
  </motion.div>
);

/* ─── PrimaryButton Component ─── */
export const PrimaryButton: React.FC<ButtonProps> = ({
  icon: Icon,
  onClick,
  children,
  className = '',
}) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer active:scale-95 ${className}`}
    style={{ background: '#1a1d23' }}
  >
    {Icon && <Icon size={16} />}
    <span>{children}</span>
  </button>
);

/* ─── SecondaryButton Component ─── */
export const SecondaryButton: React.FC<ButtonProps> = ({
  icon: Icon,
  onClick,
  children,
  className = '',
}) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer active:scale-95 ${className}`}
    style={{
      background: C.bg,
      border: `1px solid ${C.border}`,
      color: C.text,
    }}
  >
    {Icon && <Icon size={16} />}
    <span>{children}</span>
  </button>
);

/* ─── StatCardSkeleton Component ─── */
export const StatCardSkeleton: React.FC = () => (
  <div
    className="rounded-2xl p-6 animate-pulse"
    style={{
      background: C.bg,
      border: `1px solid ${C.border}`,
    }}
  >
    <div className="flex items-center justify-between mb-4">
      <div className="w-12 h-12 rounded-xl bg-gray-200" />
    </div>
    <div className="w-24 h-4 bg-gray-200 rounded mb-2" />
    <div className="w-16 h-8 bg-gray-200 rounded mb-2" />
    <div className="w-32 h-3 bg-gray-200 rounded" />
  </div>
);
