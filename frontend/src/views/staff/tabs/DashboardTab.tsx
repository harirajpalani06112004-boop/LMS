import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import api from '../../../services/api';
import {
  Users, Layers, FileCheck, Video,
  RefreshCw, TrendingUp, Clock, Calendar,
  ChevronRight, ArrowUpRight, AlertCircle, Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid,
} from 'recharts';
import PageTransition from '../../../components/shared/PageTransition';
import InteractiveCard from '../../../components/shared/InteractiveCard';

interface StaffStats {
  total_students: number;
  active_students: number;
  expired_students: number;
  categories_count: number;
  courses_count: number;
  pending_assignments: number;
  today_live_classes: number;
  total_live_classes?: number;
  upcoming_expiry_students: { email: string; name: string; end_date: string }[];
  student_growth?: { week: string; count: number }[];
}
interface DashboardTabProps { onNavigate: (tab: string) => void; }

const C = {
  bg: '#f2f8f5', card: '#ffffff', border: '#d1fae5',
  text: '#042520', muted: '#065f46', faint: '#047857',
  brand: '#009e86', brandBg: '#e6f7f4',
  active: '#009e86',
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl px-3.5 py-2.5 shadow-xl text-xs bg-white border border-emerald-200/90">
      <p className="font-extrabold text-[10px] text-slate-500 uppercase tracking-wider">{label}</p>
      <div className="flex items-center gap-2 mt-1">
        <span className="w-2.5 h-2.5 rounded-full bg-[#009e86]"></span>
        <p className="font-black text-sm text-slate-900 leading-none">{payload[0].value} <span className="text-[10px] text-slate-500 font-semibold">Mentees</span></p>
      </div>
    </div>
  );
};

export const DashboardTab: React.FC<DashboardTabProps> = ({ onNavigate }) => {
  const { user, accessToken } = useSelector((state: RootState) => state.auth);

  const { data: stats, isLoading, refetch } = useQuery<StaffStats>({
    queryKey: ['staff-dashboard-stats', true],
    enabled: Boolean(accessToken && user),
    placeholderData: p => p,
    refetchInterval: 5000,
    refetchIntervalInBackground: true,
    queryFn: async () => {
      const res = await api.get('analytics/dashboard/?live_mode=true');
      return res.data;
    },
  });

  const handleSync = () => {
    toast.promise(refetch(), {
      loading: 'Syncing…', success: 'Updated!', error: 'Failed.',
    });
  };

  const growthData = (stats?.student_growth || [
    { week: 'Wk 1', count: 0 }, { week: 'Wk 2', count: 0 },
    { week: 'Wk 3', count: 0 }, { week: 'Wk 4', count: 0 },
    { week: 'Wk 5', count: 0 },
  ]).map(d => ({ ...d, week: d.week.replace(/^W(\d+)$/, 'Wk $1') }));

  const cards = [
    { 
      label: 'Live Mentees',    
      value: stats?.total_students ?? 0, 
      sub: `${stats?.active_students ?? 0} actively enrolled`,    
      icon: Users,     
      tab: 'students',
      gradient: 'from-emerald-500 to-teal-600',
      glow: 'shadow-emerald-500/20',
      badge: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
      cardBg: 'from-white via-white to-emerald-50/40',
      borderHover: 'hover:border-emerald-500/60',
      badgeText: 'Active Cohort',
    },
    { 
      label: 'Mentoring Domains', 
      value: stats?.categories_count ?? (stats as any)?.total_categories ?? 0, 
      sub: 'Assigned specializations',
      icon: Layers,    
      tab: 'recordings',
      gradient: 'from-indigo-500 to-blue-600',
      glow: 'shadow-indigo-500/20',
      badge: 'bg-indigo-50 text-indigo-800 border-indigo-200/80',
      cardBg: 'from-white via-white to-indigo-50/40',
      borderHover: 'hover:border-indigo-500/60',
      badgeText: 'Live Clusters',
    },
    { 
      label: 'Live Sessions',    
      value: stats?.total_live_classes ?? stats?.today_live_classes ?? 0,
      sub: `${stats?.today_live_classes ?? (stats as any)?.live_classes_today ?? 0} scheduled today`,  
      icon: Video,     
      tab: 'live',
      gradient: 'from-rose-500 to-pink-600',
      glow: 'shadow-rose-500/20',
      badge: 'bg-rose-50 text-rose-800 border-rose-200/80',
      cardBg: 'from-white via-white to-rose-50/40',
      borderHover: 'hover:border-rose-500/60',
      badgeText: 'Interactive Meet',
    },
    { 
      label: 'Pending Reviews', 
      value: stats?.pending_assignments ?? 0, 
      sub: 'Awaiting grading',
      icon: FileCheck, 
      tab: 'live-assignments',
      gradient: 'from-amber-500 to-orange-600',
      glow: 'shadow-amber-500/20',
      badge: 'bg-amber-50 text-amber-800 border-amber-200/80',
      cardBg: 'from-white via-white to-amber-50/40',
      borderHover: 'hover:border-amber-500/60',
      badgeText: 'Submissions',
    },
  ];

  const quickActions = [
    { title: 'Enrol Student',           desc: 'Register credentials',      target: 'students',        icon: Users,     color: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' },
    { title: 'Upload Recorded Session', desc: 'Add class recordings',      target: 'recordings',      icon: Video,     color: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20' },
    { title: 'Schedule Live Class',     desc: 'Set up 1:1 or group room',  target: 'live',            icon: Clock,     color: 'bg-rose-500/10 text-rose-600 border-rose-500/20' },
    { title: 'Grade Assignments',       desc: 'Review submissions',        target: 'live-assignments',icon: FileCheck, color: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  ];

  if (isLoading && !stats) return (
    <PageTransition>
      <div className="space-y-4">
        <div className="h-16 rounded-2xl skeleton" />
        <div className="grid grid-cols-4 gap-3">{[...Array(4)].map((_,i)=>(
          <div key={i} className="h-28 rounded-2xl skeleton" />
        ))}</div>
      </div>
    </PageTransition>
  );

  return (
    <PageTransition className="space-y-5 pb-8">

      {/* ── HEADER ── */}
      <motion.div initial={{ opacity:0, y:-8 }} animate={{ opacity:1, y:0 }}
        className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-6 py-4.5 rounded-2xl bg-white border border-emerald-100/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[#006b5b] text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-[#009e86] animate-pulse"></span>
              <span>Mentor Command Center</span>
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 flex items-center gap-2">
            Welcome back, {user?.first_name || 'Instructor'}!
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Monitor cohorts, conduct live sessions, and track mentee progress in real-time.
          </p>
        </div>
        <button onClick={handleSync}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 bg-[#f2f8f5] hover:bg-[#e6f7f3] border border-emerald-200/80 text-[#006b5b] shadow-2xs"
        >
          <RefreshCw size={13} />
          <span>Refresh Analytics</span>
        </button>
      </motion.div>

      {/* ── METRIC CARDS ── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c, i) => (
          <motion.div key={i}
            initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }}
            transition={{ duration:0.3, delay:0.05 + i*0.07 }}
            whileHover={{ y:-3, transition:{ duration:0.15 } }}
            onClick={() => onNavigate(c.tab)}
            className={`rounded-2xl p-5 cursor-pointer group bg-gradient-to-br ${c.cardBg} border border-slate-200/80 ${c.borderHover} shadow-xs hover:shadow-md transition-all duration-200 relative overflow-hidden`}
          >
            {/* Top Bar: Icon + Badge */}
            <div className="flex items-start justify-between mb-3.5">
              <div className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${c.gradient} text-white flex items-center justify-center shadow-md ${c.glow} group-hover:scale-105 transition-transform`}>
                <c.icon size={18} strokeWidth={2.2} />
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${c.badge}`}>
                {c.badgeText}
              </span>
            </div>

            {/* Metric Value */}
            <div className="text-3xl font-black text-slate-900 group-hover:text-[#009e86] transition-colors leading-none tracking-tight">
              {c.value.toLocaleString()}
            </div>
            
            {/* Label */}
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mt-1.5">{c.label}</p>
            
            {/* Subtext info */}
            <div className="text-[11px] font-bold text-slate-600 mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
              <span>{c.sub}</span>
              <ArrowUpRight size={13} className="text-slate-400 group-hover:text-[#009e86] group-hover:translate-x-0.5 transition-all" />
            </div>
          </motion.div>
        ))}
      </div>

      {/* ── CHART + QUICK MENU ── */}
      <div className="grid gap-4 lg:grid-cols-3">

        {/* Growth chart */}
        <motion.div initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }}
          transition={{ delay:0.24 }}
          className="lg:col-span-2 rounded-2xl p-5 bg-white border border-slate-200/80 shadow-xs"
        >
          <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[#009e86] flex items-center justify-center">
                <TrendingUp size={16} strokeWidth={2.2} />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">Weekly Mentee Velocity</h3>
                <p className="text-[11px] text-slate-500 font-medium">Cohort admissions across the past 5 weeks</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-extrabold">
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-[#006b5b] border border-emerald-200/80 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#009e86]"></span>
                Live Cohort Velocity
              </span>
            </div>
          </div>

          <div style={{ height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={growthData} margin={{ top:8, right:10, left:-20, bottom:4 }}>
                <defs>
                  <linearGradient id="staffGrowthGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#009e86" stopOpacity={0.28} />
                    <stop offset="65%" stopColor="#06b6d4" stopOpacity={0.08} />
                    <stop offset="100%" stopColor="#009e86" stopOpacity={0.00} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="week" axisLine={false} tickLine={false}
                  tick={{ fontSize:11, fill: '#64748b', fontWeight: 600 }} dy={6} />
                <YAxis axisLine={false} tickLine={false}
                  tick={{ fontSize:11, fill: '#64748b', fontWeight: 600 }} allowDecimals={false} dx={-6} />
                <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#009e86', strokeDasharray: '3 3' }} />
                <Area 
                  type="monotone" 
                  dataKey="count" 
                  name="Enrolled"
                  stroke="#009e86" 
                  strokeWidth={2.5} 
                  fill="url(#staffGrowthGradient)"
                  dot={{ r:3.5, fill: '#009e86', strokeWidth: 1.5, stroke: '#ffffff' }}
                  activeDot={{ r:6, fill: '#009e86', strokeWidth: 2.5, stroke: '#ffffff' }} 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Summary footer */}
          <div className="grid grid-cols-3 gap-3 mt-4 pt-3.5 border-t border-slate-100">
            <div className="text-center p-2 rounded-xl bg-emerald-50/50 border border-emerald-100/60">
              <p className="text-lg font-black text-[#006b5b]">{stats?.total_students ?? 0}</p>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700/80 mt-0.5">Total Mentees</p>
            </div>
            <div className="text-center p-2 rounded-xl bg-indigo-50/50 border border-indigo-100/60">
              <p className="text-lg font-black text-indigo-700">{stats?.active_students ?? 0}</p>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700/80 mt-0.5">Active Learners</p>
            </div>
            <div className="text-center p-2 rounded-xl bg-amber-50/50 border border-amber-100/60">
              <p className="text-lg font-black text-amber-700">{stats?.expired_students ?? 0}</p>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700/80 mt-0.5">Past Cohorts</p>
            </div>
          </div>
        </motion.div>

        {/* Quick actions */}
        <motion.div initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }}
          transition={{ delay:0.28 }}
          className="rounded-2xl p-5 flex flex-col bg-white border border-slate-200/80 shadow-xs"
        >
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 flex items-center justify-center">
              <Zap size={15} strokeWidth={2.2} />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">Quick Mentor Actions</h3>
              <p className="text-[11px] text-slate-500 font-medium">Direct operational shortcuts</p>
            </div>
          </div>
          <div className="flex flex-col gap-1.5 flex-1">
            {quickActions.map((a, i) => (
              <motion.button key={i}
                initial={{ opacity:0, x:6 }} animate={{ opacity:1, x:0 }}
                transition={{ delay:0.32 + i*0.05 }}
                onClick={() => onNavigate(a.target)}
                className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer hover:bg-slate-50/80 border border-transparent hover:border-slate-200 group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`p-2 rounded-xl shrink-0 border ${a.color}`}>
                    <a.icon size={14} strokeWidth={2} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 group-hover:text-[#009e86] transition-colors truncate">{a.title}</p>
                    <p className="text-[10px] text-slate-500 font-medium truncate">{a.desc}</p>
                  </div>
                </div>
                <ChevronRight size={13} className="text-slate-400 group-hover:text-[#009e86] group-hover:translate-x-0.5 transition-all shrink-0" />
              </motion.button>
            ))}
          </div>

          {/* Expiry alert */}
          {(stats?.upcoming_expiry_students?.length ?? 0) > 0 && (
            <div className="mt-3 p-3 rounded-xl flex items-start gap-2.5 bg-amber-50 border border-amber-200">
              <AlertCircle size={14} className="shrink-0 mt-0.5 text-amber-600" />
              <div>
                <p className="text-xs font-black text-amber-900">
                  {stats?.upcoming_expiry_students?.length} mentee(s) expiring soon
                </p>
                <button onClick={() => onNavigate('students')}
                  className="text-[11px] font-bold text-amber-700 hover:text-amber-800 mt-0.5 cursor-pointer underline">
                  Review &amp; extend access →
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </PageTransition>
  );
};
export default DashboardTab;
