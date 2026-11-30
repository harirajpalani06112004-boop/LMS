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
          className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        />

        {/* Modal Dialog */}
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 15 }}
          transition={{ duration: 0.2 }}
          className="relative z-10 w-full max-w-4xl bg-card border border-border rounded-3xl p-5 sm:p-7 shadow-2xl text-foreground mt-6 sm:mt-10 mb-8"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-border pb-5">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20 flex items-center gap-1.5">
                  <Award size={12} className="text-amber-500" />
                  Course Feedback & Ratings
                </span>
                <span className="text-xs text-muted-foreground/40">•</span>
                <span className="text-xs text-muted-foreground font-semibold">
                  {total} {total === 1 ? 'Total Review' : 'Total Reviews'}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
                Student Feedback & Course Ratings
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Inspect real-time student learning experiences, suggestions, and 1 to 5 star ratings submitted upon completing coursework.
              </p>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-all cursor-pointer shrink-0"
              title="Close modal"
            >
              <X size={18} />
            </button>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 my-5">
            {/* Average Rating KPI */}
            <div className="p-4 rounded-2xl bg-muted/20 border border-border/80 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                  Platform Rating
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-black text-foreground tracking-tight">
                    {avgRating.toFixed(1)}
                  </span>
                  <span className="text-xs font-bold text-muted-foreground">/ 5.0</span>
                </div>
              </div>
              <div className="mt-2.5">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={14}
                      className={
                        star <= Math.round(avgRating)
                          ? 'text-amber-500 fill-amber-500'
                          : 'text-muted/60'
                      }
                    />
                  ))}
                </div>
                <span className="text-[11px] text-muted-foreground font-medium mt-1 block">
                  Based on {total} {total === 1 ? 'student rating' : 'student ratings'}
                </span>
              </div>
            </div>

            {/* Total Submissions KPI */}
            <div className="p-4 rounded-2xl bg-muted/20 border border-border/80 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                  Total Submissions
                </span>
                <div className="text-3xl font-black text-foreground tracking-tight my-0.5">
                  {total}
                </div>
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-semibold mt-1">
                  <CheckCircle2 size={13} className="text-emerald-500" />
                  Verified Student Accounts
                </span>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                <MessageSquareQuote size={22} />
              </div>
            </div>

            {/* Rating Breakdown Bar */}
            <div className="p-4 rounded-2xl bg-muted/20 border border-border/80 flex flex-col justify-between text-[11px]">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  Rating Breakdown
                </span>
                <span className="text-[10px] font-semibold text-muted-foreground">{total} total</span>
              </div>
              <div className="space-y-1">
                {[5, 4, 3, 2, 1].map((s) => {
                  const count = ratingCounts[s] || 0;
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                  return (
                    <div key={s} className="flex items-center gap-2">
                      <div className="flex items-center gap-0.5 w-6 text-foreground font-bold text-[10px]">
                        <span>{s}</span>
                        <Star size={9} className="fill-amber-500 text-amber-500" />
                      </div>
                      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-500 rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-5 text-right font-mono text-[10px] text-muted-foreground font-semibold">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Controls: Course selector & Search & Star filter */}
          <div className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between pb-4 border-b border-border">
            {/* Course Selector Dropdown */}
            {coursesList.length > 0 && (
              <div className="flex items-center gap-1.5 bg-muted/40 p-1.5 rounded-xl border border-border shrink-0">
                <BookOpen size={13} className="text-muted-foreground ml-1.5 shrink-0" />
                <select
                  value={selectedCourseFilter}
                  onChange={(e) =>
                    setSelectedCourseFilter(
                      e.target.value === 'ALL' ? 'ALL' : Number(e.target.value)
                    )
                  }
                  className="bg-transparent text-xs font-bold text-foreground outline-none cursor-pointer pr-2"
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
                size={14}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
              />
              <input
                type="text"
                placeholder="Search by student name, email, or feedback text..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-3 py-2 bg-muted/30 border border-border focus:border-amber-500 rounded-xl text-xs text-foreground outline-none transition-colors"
              />
            </div>

            {/* Star Filter Pills */}
            <div className="flex items-center gap-1 shrink-0 overflow-x-auto pb-1 md:pb-0">
              <button
                onClick={() => setSelectedStarFilter('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  selectedStarFilter === 'ALL'
                    ? 'bg-foreground text-background shadow-xs'
                    : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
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
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <span>{starOption}</span>
                    <Star
                      size={11}
                      className={
                        isSelected ? 'fill-white text-white' : 'fill-amber-500 text-amber-500'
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
              <div className="py-16 flex flex-col items-center justify-center text-muted-foreground gap-2">
                <Loader2 className="animate-spin text-primary" size={26} />
                <span className="text-xs font-semibold">Loading student feedback...</span>
              </div>
            ) : filteredReviews.length === 0 ? (
              <div className="py-16 text-center text-muted-foreground bg-muted/10 border border-dashed border-border rounded-2xl">
                <MessageSquareQuote size={32} className="mx-auto text-muted-foreground/50 mb-2" />
                <h4 className="font-extrabold text-sm text-foreground">
                  No Reviews Found
                </h4>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
                  {searchQuery || selectedStarFilter !== 'ALL' || selectedCourseFilter !== 'ALL'
                    ? 'No reviews match your current filter or search keyword.'
                    : 'When students rate and review completed courses, their feedback will appear here in real time.'}
                </p>
              </div>
            ) : (
              filteredReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 sm:p-5 bg-card border border-border/80 rounded-2xl hover:border-amber-500/30 transition-all space-y-3 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    {/* Student Info with Clean Warm Avatar */}
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-500 to-orange-400 text-white font-bold text-sm flex items-center justify-center shadow-xs shrink-0">
                        {rev.student_name ? rev.student_name.charAt(0).toUpperCase() : 'S'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-xs sm:text-sm text-foreground">
                            {rev.student_name || 'Enrolled Student'}
                          </span>
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {rev.student_email}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-muted/60 text-foreground border border-border/60">
                            <BookOpen size={10} className="text-amber-500 shrink-0" />
                            <span className="truncate max-w-[200px]">{rev.course_title}</span>
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {new Date(rev.created_at).toLocaleDateString(undefined, {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Star Rating Badge */}
                    <div className="flex items-center gap-1 bg-amber-500/10 px-2.5 py-1 rounded-xl border border-amber-500/20 shrink-0">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          size={12}
                          className={
                            star <= rev.rating
                              ? 'text-amber-500 fill-amber-500'
                              : 'text-muted-foreground/30'
                          }
                        />
                      ))}
                      <span className="ml-1 text-xs font-bold text-amber-700 dark:text-amber-300 font-mono">
                        {rev.rating}.0
                      </span>
                    </div>
                  </div>

                  {/* Clean Testimonial Quote */}
                  {rev.feedback ? (
                    <div className="pl-3.5 border-l-2 border-amber-500/60 py-1 text-xs sm:text-sm text-foreground/90 font-medium leading-relaxed bg-muted/20 rounded-r-xl p-3">
                      <p className="italic">"{rev.feedback}"</p>
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground italic pl-1">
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
