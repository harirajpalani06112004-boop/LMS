import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import api from '../../../services/api';
import { 
  Search, BookOpen, 
  X, Play, CheckCircle2, 
  Clock, User, Sparkles, Filter
} from 'lucide-react';
import { LiveReplayModal } from '../../../components/student/LiveReplayModal';

interface Course {
  id: number;
  title: string;
  description: string;
  thumbnail?: string;
  banner?: string;
  category: number;
  category_name: string;
  status?: string;
  requirements?: string;
  instructor_name?: string;
  instructor_role?: string;
  progress_percentage?: number;
  total_lessons?: number;
  completed_lessons?: number;
}

interface CoursesTabProps {
  onOpenCourse: (course: Course) => void;
}

export const CoursesTab: React.FC<CoursesTabProps> = ({ onOpenCourse }) => {
  const location = useLocation();
  const { user, accessToken } = useSelector((state: RootState) => state.auth);
  const [selectedReplay, setSelectedReplay] = useState<any>(null);
  const liveMode = 
    (user as any)?.student_type === 'LIVE_CLASS' || 
    (user as any)?.student_type === 'LIVE' || 
    (user as any)?.student_profile?.student_type === 'LIVE_CLASS' ||
    (user as any)?.student_profile?.student_type === 'LIVE' ||
    localStorage.getItem('studentLiveMode') === 'true' ||
    Boolean((user as any)?.enrolled_categories?.length) ||
    Boolean((user as any)?.student_profile?.enrolled_categories?.length) ||
    location.pathname.startsWith('/live-student') ||
    location.pathname.startsWith('/live');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState<'title' | 'category' | 'progress'>('progress');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'IN_PROGRESS' | 'COMPLETED'>('ALL');

  const { data: courses = [], isLoading } = useQuery<Course[]>({
    queryKey: ['courses-list', liveMode],
    enabled: Boolean(accessToken && user),
    placeholderData: (prev) => prev,
    refetchInterval: 30000,
    queryFn: async () => {
      const res = await api.get(`courses/list/?live_mode=${liveMode}`);
      return res.data;
    }
  });

  const cleanDisplayName = (name?: string, fallback = 'Staff Mentor') => {
    if (!name) return fallback;
    const clean = name.replace(/[\w.-]+@[\w.-]+\.\w+/g, '').trim();
    return clean || fallback;
  };

  const categories = Array.from(new Set((courses || []).map(c => c.category_name).filter(Boolean)));
  const totalCourses = (courses || []).length;
  const completedCourses = (courses || []).filter(c => 
    Math.round(Number(c.progress_percentage ?? 0)) === 100
  ).length;
  const inProgressCourses = courses.filter(c => {
    const p = Math.round(Number(c.progress_percentage ?? 0));
    return p > 0 && p < 100;
  }).length;

  const filteredCourses = courses
    .filter(c => {
      if (!c) return false;
      const titleText = (c.title || '').toLowerCase();
      const descText = (c.description || '').toLowerCase();
      const query = (search || '').toLowerCase().trim();
      const matchesSearch = !query || titleText.includes(query) || descText.includes(query);
      const matchesCategory = !categoryFilter || c.category_name === categoryFilter;
      const pct = Math.round(Number(c.progress_percentage ?? 0));
      const matchesStatus = 
        statusFilter === 'ALL' ? true :
        statusFilter === 'IN_PROGRESS' ? (pct > 0 && pct < 100) :
        statusFilter === 'COMPLETED' ? (pct === 100) : true;
      return matchesSearch && matchesCategory && matchesStatus;
    })
    .sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'category') return (a.category_name || '').localeCompare(b.category_name || '');
      const pA = Math.round(Number(a.progress_percentage ?? 0));
      const pB = Math.round(Number(b.progress_percentage ?? 0));
      return pB - pA;
    });

  return (
    <div className="w-full space-y-5 pb-16 text-slate-900 animate-fade-in select-none">
      
      {/* ══ HEADER & QUICK STATS ══ */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-2 border-b border-slate-200/70">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-2xs border bg-blue-100 text-[#0052FF] border-blue-200">
            <BookOpen size={20} className="text-[#0052FF]" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
              {liveMode ? 'Live Class Recorded Sessions' : 'My Academic Courses'}
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              {liveMode ? 'Access recorded sessions, checkpoints, and module homework' : 'Continue learning modules, video lessons, and capstone checkpoints'}
            </p>
          </div>
        </div>

        {/* Interactive Status Filter Tabs */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
              statusFilter === 'ALL'
                ? liveMode ? 'bg-stone-900 text-amber-50 shadow-sm scale-105' : 'bg-[#0052FF] text-white shadow-xs scale-105'
                : 'bg-white/80 hover:bg-white text-slate-700 border border-slate-200/80 shadow-[0_4px_12px_rgba(20,60,140,0.05)]'
            }`}
          >
            {liveMode ? 'All Live Classes' : 'All Courses'} ({totalCourses})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('IN_PROGRESS')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
              statusFilter === 'IN_PROGRESS'
                ? liveMode ? 'bg-amber-600 text-white shadow-sm scale-105 border border-amber-600' : 'bg-blue-600 text-white shadow-xs scale-105 border border-blue-600'
                : liveMode ? 'bg-amber-100/90 hover:bg-amber-100 border border-amber-300/80 text-amber-950 shadow-2xs' : 'bg-blue-50 hover:bg-blue-100/80 border border-blue-200 text-blue-900 shadow-2xs'
            }`}
          >
            In Progress ({inProgressCourses})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('COMPLETED')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'COMPLETED'
                ? 'bg-emerald-600 text-white shadow-sm scale-105 border border-emerald-600'
                : 'bg-emerald-50 hover:bg-emerald-100/80 text-emerald-800 border border-emerald-200 shadow-2xs'
            }`}
          >
            <CheckCircle2 size={12} className={statusFilter === 'COMPLETED' ? 'text-white' : 'text-emerald-600'} />
            <span>Completed ({completedCourses})</span>
          </button>
        </div>
      </div>

      {/* ══ SEARCH & CATEGORY PILLS BAR ══ */}
      <div className="p-4 rounded-3xl bg-white/92 backdrop-blur-xl border border-white/95 shadow-[0_8px_24px_-4px_rgba(20,60,140,0.06)] space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search */}
          <div className="flex-1 relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search course title, syllabus topic, or keywords..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl text-xs font-medium bg-slate-100/60 border border-slate-200/80 text-slate-900 placeholder-slate-400 outline-none focus:border-blue-400 focus:bg-white transition-all shadow-inner"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider hidden sm:inline">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-4 py-2.5 rounded-2xl text-xs font-semibold bg-slate-100/60 border border-slate-200/80 text-slate-800 outline-none focus:border-blue-400 transition-colors shadow-2xs cursor-pointer"
            >
              <option value="progress">Sort by Progress</option>
              <option value="title">Sort by Title</option>
              <option value="category">Sort by Category</option>
            </select>
          </div>
        </div>

        {/* 1-Click Category Filter Pills */}
        {categories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pt-1 pb-0.5 scrollbar-none">
            <button
              onClick={() => setCategoryFilter('')}
              className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                categoryFilter === ''
                  ? liveMode ? 'bg-stone-900 text-amber-50 shadow-2xs' : 'bg-[#0052FF] text-white shadow-2xs'
                  : 'bg-white/80 hover:bg-white text-slate-600 border border-slate-200/80'
              }`}
            >
              All Tracks ({courses.length})
            </button>
            {categories.map(cat => {
              const count = courses.filter(c => c.category_name === cat).length;
              const isActive = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(isActive ? '' : cat)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? liveMode ? 'bg-stone-900 text-amber-50 shadow-2xs' : 'bg-[#0052FF] text-white shadow-2xs'
                      : 'bg-white/80 hover:bg-white text-slate-600 border border-slate-200/80'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ══ COURSES GRID ══ */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-64 rounded-3xl animate-pulse bg-white/70 border border-white/80" />
          ))}
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="p-16 rounded-3xl text-center bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_8px_20px_-4px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] space-y-3">
          <BookOpen size={44} className="text-stone-400 mx-auto opacity-70" />
          <h3 className="text-base font-bold text-stone-900">
            {liveMode ? 'No recorded sessions match your filter' : 'No courses match your filter'}
          </h3>
          <p className="text-xs text-stone-500">
            {liveMode 
              ? 'Try clearing the search or filter to view all available recorded sessions.' 
              : 'Try clearing the search or category filter to view all enrolled courses.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCourses.map((course) => {
            const progress = Math.round(Number(course.progress_percentage ?? 0));
            const isCompleted = progress === 100;
            const notStarted = progress === 0;
            const thumbUrl = course.thumbnail || course.banner;

            return (
              <div
                key={course.id}
                onClick={() => {
                  onOpenCourse(course);
                }}
                className={`relative rounded-3xl p-4 sm:p-5 backdrop-blur-2xl transition-all cursor-pointer flex flex-col justify-between group overflow-hidden ${
                  liveMode
                    ? 'bg-white/80 border-[1.5px] border-white/90 shadow-[0_8px_20px_-4px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] hover:border-white hover:shadow-[0_12px_28px_-6px_rgba(120,105,90,0.12)] hover:-translate-y-1'
                    : 'bg-white/92 border border-white/95 shadow-[0_8px_24px_-4px_rgba(20,60,140,0.06)] hover:border-white hover:shadow-[0_12px_32px_-6px_rgba(20,60,140,0.12)] hover:-translate-y-1'
                }`}
              >
                {/* Course Banner Image / Thumbnail */}
                <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden bg-slate-100 mb-3.5 border border-slate-200/60 shadow-inner group/thumb flex items-center justify-center">
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={course.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-blue-50/60 via-slate-100 to-blue-100/30 text-slate-400">
                      <BookOpen size={28} className="text-slate-400 opacity-60 mb-1" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Academic Track</span>
                    </div>
                  )}

                  {/* Gradient Overlay for high-contrast badges */}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-slate-950/15 to-transparent" />

                  {/* Category Pill */}
                  <div className="absolute top-2.5 left-2.5 z-10">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-900/80 backdrop-blur-md text-white border border-white/20 shadow-xs">
                      {course.category_name || 'Academic Track'}
                    </span>
                  </div>

                  {/* Progress / Done Badge */}
                  <div className="absolute top-2.5 right-2.5 z-10">
                    {isCompleted ? (
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-950 bg-emerald-400/95 backdrop-blur-md px-2 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                        <CheckCircle2 size={11} className="text-emerald-950" /> Done
                      </span>
                    ) : (
                      <span className="text-[11px] font-black text-white bg-slate-900/85 backdrop-blur-md px-2.5 py-0.5 rounded-full font-mono border border-white/20 shadow-xs">
                        {progress}%
                      </span>
                    )}
                  </div>

                  {/* Hover Quick-Play Button */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <div className="w-11 h-11 rounded-full bg-white/90 backdrop-blur-md text-blue-600 flex items-center justify-center shadow-lg border border-white/60 transform scale-90 group-hover:scale-100 transition-transform">
                      <Play size={16} className="fill-blue-600 ml-0.5" />
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 relative z-10 flex-1">
                  {/* Course Title */}
                  <h3 className="text-base font-black text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-2 leading-snug">
                    {course.title}
                  </h3>

                  {/* Description */}
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed font-normal">
                    {course.description || 'Full comprehensive curriculum with video lectures, code checkpoints, and projects.'}
                  </p>

                  {/* Mentor & Lesson Count */}
                  <div className="flex items-center gap-3 text-[11px] text-slate-500 font-medium pt-1">
                    <span className="flex items-center gap-1">
                      <User size={12} className="text-slate-400" />
                      <span>{cleanDisplayName(course.instructor_name || (course as any).created_by_name, 'Staff Mentor')}</span>
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock size={12} className="text-slate-400" />
                      <span>{course.total_lessons || 1} {liveMode ? 'Recorded Sessions' : 'Lessons'}</span>
                    </span>
                  </div>
                </div>

                <div className="pt-3 mt-3.5 border-t border-slate-100 space-y-3 relative z-10">
                  {/* Progress Bar */}
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${
                        isCompleted ? 'bg-emerald-600' : liveMode ? 'bg-stone-900' : 'bg-[#0052FF]'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(6, progress))}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 font-medium">
                      {course.completed_lessons || 0} of {course.total_lessons || 1} {liveMode ? 'sessions watched' : 'completed'}
                    </span>

                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCourse(course);
                      }}
                      className={`px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-2xs hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer ${
                        liveMode
                          ? 'bg-stone-900 hover:bg-stone-800 text-amber-50'
                          : 'bg-[#0052FF] hover:bg-blue-600 text-white shadow-xs shadow-blue-500/20'
                      }`}
                    >
                      <Play size={11} className={liveMode ? "fill-amber-50" : "fill-white"} />
                      <span>{liveMode ? 'Open Recorded Sessions' : (isCompleted ? 'Review' : notStarted ? 'Start' : 'Continue')}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 1-Click Modal Video Replay Player */}
      <LiveReplayModal
        isOpen={Boolean(selectedReplay)}
        session={selectedReplay}
        onClose={() => setSelectedReplay(null)}
      />
    </div>
  );
};

export default CoursesTab;
