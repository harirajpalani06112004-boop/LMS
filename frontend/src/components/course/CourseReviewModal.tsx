import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Star, X, Send, Loader2, CheckCircle2, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';

interface CourseReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  courseId: number;
  courseTitle: string;
}

const RATING_LABELS: Record<number, string> = {
  1: '1 Star - Needs Improvement',
  2: '2 Stars - Fair',
  3: '3 Stars - Good',
  4: '4 Stars - Great Learning Experience',
  5: '5 Stars - Exceptional & Highly Recommended',
};

export const CourseReviewModal: React.FC<CourseReviewModalProps> = ({
  isOpen,
  onClose,
  courseId,
  courseTitle,
}) => {
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [existingReviewId, setExistingReviewId] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen || !courseId) return;

    const fetchMyReview = async () => {
      try {
        setLoading(true);
        const res = await api.get(`courses/${courseId}/my-review/`);
        if (res.data) {
          setRating(res.data.rating || 5);
          setFeedback(res.data.feedback || '');
          setExistingReviewId(res.data.id);
        }
      } catch (err) {
        // No review yet
      } finally {
        setLoading(false);
      }
    };

    fetchMyReview();
  }, [isOpen, courseId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) {
      toast.error('Please choose a star rating.');
      return;
    }

    try {
      setSaving(true);
      await api.post(`courses/${courseId}/reviews/`, {
        rating,
        feedback: feedback.trim(),
      });
      toast.success(
        existingReviewId
          ? 'Your course review has been updated! Thank you.'
          : 'Thank you for your rating & feedback!'
      );
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to submit review.');
    } finally {
      setSaving(false);
    }
  };

  const currentDisplayRating = hoverRating !== null ? hoverRating : rating;

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-start justify-center p-4 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        />

        {/* Modal Card */}
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 15 }}
          className="relative z-10 w-full max-w-md bg-card border border-border rounded-3xl p-6 sm:p-7 shadow-2xl text-foreground mt-8 sm:mt-12 mb-8"
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-all cursor-pointer"
          >
            <X size={16} />
          </button>

          {/* Header */}
          <div className="mb-5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
              Student Feedback
            </span>
            <h3 className="text-xl font-black tracking-tight text-foreground mt-2">
              Rate & Review Course
            </h3>
            <p className="text-xs text-muted-foreground truncate mt-0.5">
              {courseTitle}
            </p>
          </div>

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-muted-foreground gap-2">
              <Loader2 className="animate-spin text-primary" size={24} />
              <span className="text-xs">Loading review details...</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Star Rating Selector */}
              <div className="p-4 bg-muted/30 rounded-2xl border border-border text-center space-y-2">
                <div className="flex items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(null)}
                      onClick={() => setRating(star)}
                      className="p-1 text-muted-foreground/30 hover:scale-125 transition-transform cursor-pointer focus:outline-none"
                    >
                      <Star
                        size={28}
                        className={
                          star <= currentDisplayRating
                            ? 'text-amber-500 fill-amber-500 drop-shadow-sm'
                            : 'text-muted/60'
                        }
                      />
                    </button>
                  ))}
                </div>
                <div className="text-[11px] font-extrabold text-amber-600 dark:text-amber-400 min-h-[16px]">
                  {RATING_LABELS[currentDisplayRating] || ''}
                </div>
              </div>

              {/* Text Feedback */}
              <div>
                <label className="block text-[11px] font-bold text-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <MessageSquare size={13} className="text-amber-500" />
                  Your Experience & Suggestions (Optional)
                </label>
                <textarea
                  rows={4}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="What did you like most about the lessons, projects, and explanations? Any suggestions for improvements?"
                  className="w-full p-3.5 bg-muted/20 border border-border focus:border-amber-500 rounded-xl text-xs text-foreground placeholder-muted-foreground outline-none transition-all resize-none"
                />
              </div>

              {/* Submit Button */}
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-border text-foreground font-bold text-xs hover:bg-muted transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-primary text-primary-foreground font-extrabold text-xs shadow-sm hover:opacity-90 transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 className="animate-spin" size={13} />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <Send size={13} />
                      <span>{existingReviewId ? 'Update Review' : 'Submit Review'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};

