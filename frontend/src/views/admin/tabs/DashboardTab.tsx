import React from "react";
import { useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import type { RootState } from "../../../store";
import api from "../../../services/api";
import {
  Users, BookOpen, Layers, FileCheck, Video, Award,
  TrendingUp, Activity, Clock, Plus, CheckCircle2,
} from "lucide-react";
import {
  BarChart, Bar, Cell, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid,
} from "recharts";
import {
  PageHeader,
  StatCard,
  SectionCard,
  PrimaryButton,
  SecondaryButton,
  StatCardSkeleton,
} from "../../../components/ui";

/* ─── types ─── */
interface AdminStats {
  pending_assignments: number;
  total_staff: number;
  active_staff: number;
  total_students: number;
  active_students?: number;
  expired_students?: number;
  total_courses: number;
  total_categories?: number;
  total_lessons?: number;
  total_videos?: number;
  total_assignments?: number;
  total_quizzes?: number;
  certificates_issued?: number;
  attendance_percentage?: number;
  live_classes_today?: number;
  recent_activity: any[];
  live_classes_trend?: { date: string; count: number }[];
  total_live_classes?: number;
}

interface DashboardTabProps {
  onNavigate: (tab: string) => void;
  liveMode?: boolean;
}

/* ── Chart colors (meaning-based) ── */
const CHART_COLORS = ['#4338ca', '#047857', '#b45309', '#be123c', '#0369a1', '#7c3aed'];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-2xl bg-white border border-[#E6E3F8] px-4 py-2.5 shadow-hadescore">
      <p className="text-xs font-semibold text-ink-muted mb-1">{label}</p>
      <p className="text-sm font-bold text-ink">{payload[0].value}</p>
    </div>
  );
};

export const DashboardTab: React.FC<DashboardTabProps> = ({ onNavigate, liveMode: propLiveMode }) => {
  const { user, accessToken } = useSelector((state: RootState) => state.auth);
  const location = useLocation();

  const isLivePath = location.pathname.startsWith('/admin/live');
  const isCoursePath = location.pathname.startsWith('/admin/course');
  const liveMode = propLiveMode !== undefined
    ? propLiveMode
    : (isLivePath ? true : isCoursePath ? false : localStorage.getItem("super_adminLiveMode") === "true");

  const { data: stats, isLoading } = useQuery<AdminStats>({
    queryKey: ["admin-dashboard-stats", liveMode],
    enabled: Boolean(accessToken && user),
    queryFn: async () => {
      const res = await api.get(`analytics/dashboard/?live_mode=${liveMode}`);
      return res.data;
    },
    placeholderData: p => p,
    refetchInterval: accessToken ? 5000 : false,
    refetchIntervalInBackground: true,
  });

  /* ── Stat cards configuration ── */
  const statCards = liveMode
    ? [
        {
          icon: Video,
          label: 'Live Sessions',
          value: stats?.total_live_classes ?? 0,
          footer: `${stats?.live_classes_today ?? 0} scheduled today`,
          gradientFrom: 'from-pink-700',
          gradientTo: 'to-rose-700',
          onClick: () => onNavigate('meet'),
        },
        {
          icon: Users,
          label: 'Live Students',
          value: stats?.total_students ?? 0,
          footer: `${stats?.active_students ?? 0} currently active`,
          gradientFrom: 'from-emerald-700',
          gradientTo: 'to-teal-700',
          onClick: () => onNavigate('students'),
        },
        {
          icon: Users,
          label: 'Active Mentors',
          value: stats?.total_staff ?? 0,
          footer: `${stats?.active_staff ?? 0} active mentors`,
          gradientFrom: 'from-indigo-700',
          gradientTo: 'to-indigo-800',
          onClick: () => onNavigate('staff'),
        },
      ]
    : [
        {
          icon: BookOpen,
          label: 'Courses',
          value: stats?.total_courses ?? 0,
          footer: `${stats?.total_categories ?? 0} categories`,
          gradientFrom: 'from-indigo-700',
          gradientTo: 'to-indigo-800',
          onClick: () => onNavigate('courses'),
        },
        {
          icon: Users,
          label: 'Students',
          value: stats?.total_students ?? 0,
          footer: `${stats?.active_students ?? 0} active learners`,
          gradientFrom: 'from-emerald-700',
          gradientTo: 'to-teal-700',
          onClick: () => onNavigate('students'),
        },
        {
          icon: Layers,
          label: 'Lessons',
          value: stats?.total_lessons ?? 0,
          footer: `${stats?.total_videos ?? 0} video lessons`,
          gradientFrom: 'from-amber-700',
          gradientTo: 'to-orange-700',
          onClick: () => onNavigate('courses'),
        },
        {
          icon: Award,
          label: 'Certificates',
          value: stats?.certificates_issued ?? 0,
          footer: `${stats?.pending_assignments ?? 0} pending review`,
          gradientFrom: 'from-rose-700',
          gradientTo: 'to-pink-700',
          onClick: () => onNavigate('certificates'),
        },
      ];

  /* ── Chart data ── */
  const chartData = liveMode
    ? (stats?.live_classes_trend || []).map(d => ({ name: d.date, value: d.count }))
    : [
        { name: 'Categories', value: stats?.total_categories || 0 },
        { name: 'Courses', value: stats?.total_courses || 0 },
        { name: 'Lessons', value: stats?.total_lessons || 0 },
        { name: 'Videos', value: stats?.total_videos || 0 },
        { name: 'Quizzes', value: stats?.total_quizzes || 0 },
        { name: 'Assignments', value: stats?.total_assignments || 0 },
      ];

  /* ── System health metrics ── */
  const systemMetrics = liveMode
    ? [
        { label: 'Live Categories', value: stats?.total_categories ?? 0, icon: Layers },
        { label: 'Active Mentors', value: stats?.active_staff ?? 0, icon: Users },
        { label: 'Live Deliverables', value: stats?.total_assignments ?? 0, icon: FileCheck },
        {
          label: 'Attendance Rate',
          value: stats?.attendance_percentage != null ? `${Math.round(stats.attendance_percentage)}%` : '—',
          icon: Activity,
        },
      ]
    : [
        { label: 'Categories', value: stats?.total_categories ?? 0, icon: Layers },
        { label: 'Videos', value: stats?.total_videos ?? 0, icon: Video },
        { label: 'Quizzes', value: stats?.total_quizzes ?? 0, icon: FileCheck },
        { label: 'Assignments', value: stats?.total_assignments ?? 0, icon: FileCheck },
        { label: 'Certificates', value: stats?.certificates_issued ?? 0, icon: Award },
      ];



  if (isLoading && !stats) {
    return (
      <div className="space-y-4 pb-4" style={{ background: '#F3F2FD', minHeight: '100vh' }}>
        <div className="h-28 rounded-[28px] bg-white/50 animate-pulse" />
        <div className={`grid gap-4 grid-cols-1 md:grid-cols-2 ${liveMode ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
          {[...Array(liveMode ? 3 : 4)].map((_, i) => (
            <StatCardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-4" style={{ background: '#F3F2FD' }}>
      {/* ══ PAGE HEADER ══ */}
      <PageHeader
        icon={TrendingUp}
        title={liveMode ? "Live Class Command Center" : "Platform Dashboard"}
        subtitle={liveMode
          ? "Real-time sessions & attendance monitoring"
          : "Course analytics & content engine overview"}
        chip={liveMode ? "LIVE MODE" : "COURSE MODE"}
        actions={
          <>
            <SecondaryButton
              icon={Plus}
              onClick={() => onNavigate('students')}
            >
              Add Student
            </SecondaryButton>
            {liveMode ? (
              <PrimaryButton
                icon={Plus}
                onClick={() => onNavigate('staff')}
              >
                Add Staff
              </PrimaryButton>
            ) : (
              <PrimaryButton
                icon={Plus}
                onClick={() => onNavigate('courses')}
              >
                New Course
              </PrimaryButton>
            )}
          </>
        }
      />

      {/* ══ STAT CARDS ══ */}
      <div className={`grid gap-4 grid-cols-1 md:grid-cols-2 ${liveMode ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
        {statCards.map((card, i) => (
          <StatCard key={i} {...card} />
        ))}
      </div>

      {/* ══ CONTENT SECTION ══ */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* ── CHART CARD ── */}
        <SectionCard
          className={liveMode ? 'lg:col-span-12' : 'lg:col-span-8'}
          title={liveMode ? 'Daily Active Mentees' : 'Platform Content Distribution'}
          description={liveMode ? 'Student logins over last 7 days' : 'Breakdown of all educational resources'}
          action={
            <div className="flex gap-2">
              <button className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 transition-colors">
                All time
              </button>
              <button className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 transition-colors">
                30 days
              </button>
            </div>
          }
        >
          {chartData.length > 0 ? (
            <div style={{ height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="4 4" stroke="#E6E3F8" vertical={false} />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#5B5F7A', fontWeight: 500 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#5B5F7A', fontWeight: 500 }}
                    allowDecimals={false}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: '#F3F2FD' }} />
                  <Bar dataKey="value" radius={[8, 8, 0, 0]} barSize={32}>
                    {chartData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-indigo-50">
                <TrendingUp size={28} className="text-indigo-700" strokeWidth={1.8} />
              </div>
              <p className="mb-2 text-sm font-semibold text-ink">No data available yet</p>
              <p className="mb-4 max-w-sm text-center text-xs text-ink-muted">
                Content metrics will appear here once you add courses, lessons, and assignments.
              </p>
              <PrimaryButton icon={Plus} onClick={() => onNavigate('courses')} size="sm">
                Add Content
              </PrimaryButton>
            </div>
          )}
        </SectionCard>

        {/* ── SYSTEM HEALTH (COMPACT) ── */}
        {!liveMode && (
          <div className="lg:col-span-4">
            <SectionCard title="System Health" description="Live platform metrics">
              <div className="space-y-2">
                {systemMetrics.map((metric, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-xl border border-[#E6E3F8] bg-white px-3 py-2.5 transition-all hover:shadow-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50">
                        <metric.icon size={13} className="text-indigo-700" strokeWidth={2} />
                      </div>
                      <span className="text-xs font-semibold text-ink">{metric.label}</span>
                    </div>
                    <span className="text-base font-black text-ink">
                      {typeof metric.value === 'number' ? metric.value.toLocaleString() : metric.value}
                    </span>
                  </div>
                ))}
              </div>

              {/* Auto-refresh indicator */}
              <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-ink-muted">
                <div className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                <Clock size={11} strokeWidth={2} />
                <span className="font-medium">Auto-refresh 8s</span>
              </div>
            </SectionCard>
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardTab;
