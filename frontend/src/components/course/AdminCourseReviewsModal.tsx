import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import {
  Star,
  X,
  Search,
  MessageSquareQuote,
  Loader2,
  BookOpen,
  CheckCircle2,
  Award,
} from 'lucide-react';

interface ReviewItem {
  id: number;
  rating: number;
  feedback: string;
  created_at: string;
  course_id: number;
  course_title: string;
  student_id: number;
  student_name: string;
  student_email: string;
}

interface AdminReviewsResponse {
  total: number;
  average_rating: number;
  rating_counts: Record<number, number>;
  reviews: ReviewItem[];
}

interface AdminCourseReviewsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCourseId?: number | null;
  coursesList?: Array<{ id: number; title: string }>;
}

export const AdminCourseReviewsModal: React.FC<AdminCourseReviewsModalProps> = ({
  isOpen,
  onClose,
  initialCourseId = null,
  coursesList = [],
}) => {
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<number | 'ALL'>(
    initialCourseId ? initialCourseId : 'ALL'
  );
  const [selectedStarFilter, setSelectedStarFilter] = useState<number | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const { data, isLoading } = useQuery<AdminReviewsResponse>({
    queryKey: ['admin-course-reviews', selectedCourseFilter],
    queryFn: async () => {
      const url =
        selectedCourseFilter === 'ALL'
          ? 'courses/admin/all-reviews/'
          : `courses/admin/all-reviews/?courseId=${selectedCourseFilter}`;
      const res = await api.get(url);
      return res.data;
    },
    enabled: isOpen,
    staleTime: 30000,
  });

  if (!isOpen) return null;

  const reviews = data?.reviews || [];
  const total = data?.total || 0;
  const avgRating = data?.average_rating || 5.0;
  const ratingCounts = data?.rating_counts || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  // Filter reviews by star and search query
  const filteredReviews = reviews.filter((r) => {
    if (selectedStarFilter !== 'ALL' && Math.round(r.rating) !== selectedStarFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = r.student_name?.toLowerCase().includes(q);
      const matchEmail = r.student_email?.toLowerCase().includes(q);
      const matchFeedback = r.feedback?.toLowerCase().includes(q);
      const matchCourse = r.course_title?.toLowerCase().includes(q);
      if (!matchName && !matchEmail && !matchFeedback && !matchCourse) return false;
    }
    return true;
  });

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-4 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
        />

        {/* Modal Dialog (Positioned neatly near top of viewport) */}
        <motion.div
          initial={{ scale: 0.94, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.94, opacity: 0, y: 15 }}
          transition={{ duration: 0.2 }}
          className="relative z-10 w-full max-w-4xl bg-white dark:bg-card border border-slate-200 dark:border-border rounded-3xl p-5 sm:p-7 shadow-2xl text-slate-900 dark:text-foreground mt-6 sm:mt-10 mb-8"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-border/60 pb-5">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-0.5 rounded-full border border-teal-200 dark:border-teal-800 flex items-center gap-1.5">
                  <Award size={12} className="text-teal-600" />
                  Course Feedback & Ratings
                </span>
                <span className="text-xs text-slate-300 dark:text-slate-700">•</span>
                <span className="text-xs text-slate-500 dark:text-muted-foreground font-semibold">
                  {total} {total === 1 ? 'Total Review' : 'Total Reviews'}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-foreground tracking-tight">
                Student Feedback & Course Ratings
              </h2>
              <p className="text-xs text-slate-500 dark:text-muted-foreground mt-0.5">
                Inspect real-time student learning experiences, suggestions, and 1 to 5 star ratings submitted upon completing coursework.
              </p>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer shrink-0"
              title="Close modal"
            >
              <X size={18} />
            </button>
          </div>

          {/* KPI Summary Cards (Unified, Sleek, Real Icons) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 my-5">
            {/* Average Rating */}
            <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-muted/30 border border-slate-200/80 dark:border-border flex items-center gap-3.5 shadow-2xs">
              <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-amber-400 to-yellow-300 text-slate-950 flex flex-col items-center justify-center font-black shadow-xs shrink-0">
                <span className="text-lg leading-none">{avgRating.toFixed(1)}</span>
                <div className="flex items-center gap-0.5 mt-0.5">
                  <Star size={9} className="fill-slate-950 text-slate-950" />
                </div>
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block">
                  Platform Rating
                </span>
                <div className="flex items-center gap-0.5 my-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={13}
                      className={
                        star <= Math.round(avgRating)
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-200 dark:text-slate-700'
                      }
                    />
                  ))}
                </div>
                <span className="text-[11px] text-slate-500 dark:text-muted-foreground font-medium truncate block">
                  Based on {total} {total === 1 ? 'student rating' : 'student ratings'}
                </span>
              </div>
            </div>

            {/* Total Reviews Card */}
            <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-muted/30 border border-slate-200/80 dark:border-border flex items-center gap-3.5 shadow-2xs">
              <div className="w-13 h-13 rounded-2xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 border border-teal-200/60 dark:border-teal-800/60 flex items-center justify-center font-black shadow-xs shrink-0">
                <MessageSquareQuote size={22} />
              </div>
              <div>
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block">
                  Total Submissions
                </span>
                <div className="text-2xl font-black text-slate-900 dark:text-foreground leading-tight my-0.5">
                  {total}
                </div>
                <span className="text-[11px] text-teal-700 dark:text-teal-400 flex items-center gap-1 font-semibold">
                  <CheckCircle2 size={12} className="text-teal-600" />
                  Verified Student Accounts
                </span>
              </div>
            </div>

            {/* Rating Breakdown Bar */}
            <div className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-muted/30 border border-slate-200/80 dark:border-border flex flex-col justify-between text-[11px] shadow-2xs">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                Rating Breakdown
              </span>
              <div className="space-y-1">
                {[5, 4, 3, 2, 1].map((s) => {
                  const count = ratingCounts[s] || 0;
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                  return (
                    <div key={s} className="flex items-center gap-2">
                      <div className="flex items-center gap-0.5 w-6 text-slate-600 dark:text-slate-300 font-bold text-[10px]">
                        <span>{s}</span>
                        <Star size={9} className="fill-amber-400 text-amber-400" />
                      </div>
                      <div className="flex-1 h-1.5 bg-slate-200/80 dark:bg-slate-700/80 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-400 rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-5 text-right font-mono text-[9px] text-slate-400 font-semibold">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Controls: Course selector & Search & Star filter (Real Icons) */}
          <div className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between pb-4 border-b border-slate-100 dark:border-border/60">
            {/* Course Selector Dropdown */}
            {coursesList.length > 0 && (
              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-muted/50 p-1.5 rounded-xl border border-slate-200 dark:border-border shrink-0">
                <BookOpen size={13} className="text-slate-500 ml-1.5 shrink-0" />
                <select
                  value={selectedCourseFilter}
                  onChange={(e) =>
                    setSelectedCourseFilter(
                      e.target.value === 'ALL' ? 'ALL' : Number(e.target.value)
                    )
                  }
                  className="bg-transparent text-xs font-bold text-slate-800 dark:text-foreground outline-none cursor-pointer pr-2"
                >
                  <option value="ALL">All Courses ({total} {total === 1 ? 'review' : 'reviews'})</option>
                  {coursesList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Search Input */}
            <div className="relative flex-1">
              <Search
                size={13}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Search by student name, email, or feedback text..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-muted/30 border border-slate-200 dark:border-border focus:border-teal-500 rounded-xl text-xs text-slate-800 dark:text-foreground outline-none"
              />
            </div>

            {/* Star Filter Pills with REAL ICONS */}
            <div className="flex items-center gap-1 shrink-0 overflow-x-auto pb-1 md:pb-0">
              <button
                onClick={() => setSelectedStarFilter('ALL')}
                className={`px-3 py-1.5 rounded-xl text-[10px] font-black transition-all cursor-pointer ${
                  selectedStarFilter === 'ALL'
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-muted-foreground hover:bg-slate-200'
                }`}
              >
                All
              </button>
              {([5, 4, 3, 2, 1] as const).map((starOption) => {
                const isSelected = selectedStarFilter === starOption;
                return (
                  <button
                    key={starOption}
                    onClick={() => setSelectedStarFilter(starOption)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[10px] font-black transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-400 text-slate-950 shadow-2xs'
                        : 'bg-slate-100 dark:bg-muted hover:bg-slate-200 text-slate-600 dark:text-muted-foreground'
                    }`}
                  >
                    <span>{starOption}</span>
                    <Star
                      size={10}
                      className={
                        isSelected ? 'fill-slate-950 text-slate-950' : 'fill-amber-400 text-amber-400'
                      }
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reviews List */}
          <div className="mt-4 max-h-[420px] overflow-y-auto space-y-3 pr-1">
            {isLoading ? (
              <div className="py-16 flex flex-col items-center justify-center text-slate-400 gap-2">
                <Loader2 className="animate-spin text-teal-600" size={26} />
                <span className="text-xs font-semibold">Loading student feedback...</span>
              </div>
            ) : filteredReviews.length === 0 ? (
              <div className="py-16 text-center text-slate-400 dark:text-muted-foreground bg-slate-50/50 dark:bg-muted/20 border border-dashed border-slate-200 dark:border-border rounded-2xl">
                <MessageSquareQuote size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                <h4 className="font-extrabold text-sm text-slate-700 dark:text-slate-300">
                  No Reviews Found
                </h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
                  {searchQuery || selectedStarFilter !== 'ALL' || selectedCourseFilter !== 'ALL'
                    ? 'No reviews match your current filter or search keyword.'
                    : 'When students rate and review completed courses, their feedback will appear here in real time.'}
                </p>
              </div>
            ) : (
              filteredReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 bg-slate-50/70 dark:bg-muted/30 border border-slate-200/80 dark:border-border/80 rounded-2xl hover:border-teal-400/50 dark:hover:border-teal-700/50 transition-all space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    {/* Student Info with Circular Avatar */}
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-teal-500 to-emerald-400 text-white font-black text-xs flex items-center justify-center shadow-xs shrink-0">
                        {rev.student_name ? rev.student_name.charAt(0).toUpperCase() : 'S'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-foreground">
                            {rev.student_name}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {rev.student_email}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-black bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                            <BookOpen size={9} className="text-teal-600 shrink-0" />
                            <span className="truncate max-w-[180px]">{rev.course_title}</span>
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium">
                            {new Date(rev.created_at).toLocaleDateString(undefined, {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Star Rating Badge (Real Icons) */}
                    <div className="flex items-center gap-1 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-xl border border-amber-200 dark:border-amber-800/60 shadow-2xs shrink-0">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          size={12}
                          className={
                            star <= rev.rating
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-slate-200 dark:text-slate-700'
                          }
                        />
                      ))}
                      <span className="ml-1 text-[11px] font-black text-amber-900 dark:text-amber-200 font-mono">
                        {rev.rating}.0
                      </span>
                    </div>
                  </div>

                  {/* Clean Testimonial Quote Bubble */}
                  {rev.feedback ? (
                    <div className="pl-3.5 border-l-2 border-teal-500/80 py-1 text-xs text-slate-700 dark:text-slate-200 leading-relaxed bg-white/70 dark:bg-card/70 rounded-r-xl p-2.5 border border-slate-100 dark:border-border shadow-2xs">
                      <p className="italic font-medium">"{rev.feedback}"</p>
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-400 italic">
                      Student submitted a {rev.rating}-star rating with no text comment.
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
export default AdminCourseReviewsModal;
