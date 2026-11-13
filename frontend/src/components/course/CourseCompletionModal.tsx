import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Award, Star, X, CheckCircle2, BookOpen } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface CourseCompletionModalProps {
  isOpen: boolean;
  onClose: () => void;
  courseTitle: string;
  studentName: string;
  certificateCode?: string;
  onOpenReview?: () => void;
}

export const CourseCompletionModal: React.FC<CourseCompletionModalProps> = ({
  isOpen,
  onClose,
  courseTitle,
  studentName,
  certificateCode,
  onOpenReview,
}) => {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Canvas Confetti Animation
  useEffect(() => {
    if (!isOpen) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#009e86', '#10b981', '#f59e0b', '#ec4899', '#6366f1', '#3b82f6', '#eab308'];
    const particleCount = 110;
    const particles = Array.from({ length: particleCount }).map(() => ({
      x: canvas.width / 2 + (Math.random() - 0.5) * 200,
      y: canvas.height * 0.28 + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 14,
      vy: Math.random() * -12 - 4,
      size: Math.random() * 8 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * 360,
      vRotation: (Math.random() - 0.5) * 10,
      opacity: 1,
    }));

    let animationId: number;
    let startTime = Date.now();

    const render = () => {
      const elapsed = Date.now() - startTime;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.35; // gravity
        p.vx *= 0.985; // friction
        p.rotation += p.vRotation;

        if (elapsed > 2400) {
          p.opacity = Math.max(0, p.opacity - 0.015);
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.opacity;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      });

      if (elapsed < 4800) {
        animationId = requestAnimationFrame(render);
      }
    };

    animationId = requestAnimationFrame(render);

    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLinkedInAdd = () => {
    const orgName = 'Hadescore Technologies';
    const year = new Date().getFullYear();
    const month = new Date().getMonth() + 1;
    const certCode = certificateCode || 'HC-CERT-GRADUATE';
    const verifyUrl = `https://lms.hadescoretech.com/verify-certificate/${certCode}`;

    const url = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(
      courseTitle
    )}&organizationName=${encodeURIComponent(orgName)}&issueYear=${year}&issueMonth=${month}&certUrl=${encodeURIComponent(
      verifyUrl
    )}&certId=${encodeURIComponent(certCode)}`;

    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleViewCertificates = () => {
    onClose();
    navigate('/student/certificates');
  };

  if (!isOpen) return null;

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-start justify-center p-3 sm:p-4 overflow-y-auto">
        {/* Backdrop blur */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/75 backdrop-blur-md"
        />

        {/* Confetti canvas on top of backdrop */}
        <canvas
          ref={canvasRef}
          className="fixed inset-0 pointer-events-none z-10"
        />

        {/* Modal Window (Directly aligned near the top of viewport) */}
        <motion.div
          initial={{ scale: 0.88, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 15 }}
          transition={{ type: 'spring', damping: 26, stiffness: 360 }}
          className="relative z-20 w-full max-w-lg bg-white dark:bg-card border border-amber-300/60 dark:border-amber-700/60 rounded-3xl p-5 sm:p-7 shadow-2xl text-center overflow-hidden mt-6 sm:mt-10 mb-8"
        >
          {/* Top subtle golden ambient radial shine */}
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 bg-amber-400/20 dark:bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
            title="Close"
          >
            <X size={17} />
          </button>

          {/* Trophy & Badge Icon */}
          <div className="relative inline-flex items-center justify-center mb-3.5">
            <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-3xl bg-gradient-to-tr from-amber-400 via-amber-300 to-yellow-200 text-slate-950 flex items-center justify-center shadow-lg shadow-amber-500/25">
              <Trophy size={36} className="stroke-[2.2]" />
            </div>
            <div className="absolute -bottom-1 -right-1 bg-emerald-500 text-white rounded-full p-1 shadow-md border-2 border-white dark:border-card">
              <CheckCircle2 size={15} />
            </div>
          </div>

          {/* Celebration Titles */}
          <div className="space-y-1 mb-4">
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400">
              Course Milestone Achieved
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-foreground tracking-tight">
              Congratulations!
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-muted-foreground max-w-md mx-auto pt-1 leading-relaxed">
              <strong className="text-slate-900 dark:text-foreground font-extrabold">{studentName}</strong>, you have successfully
              completed 100% of all syllabus lessons, video coursework, and quizzes for:
            </p>

            {/* Clean Course Title Card */}
            <div className="inline-flex items-center gap-2 max-w-full px-4 py-2 bg-slate-50 dark:bg-muted/50 border border-slate-200/80 dark:border-border rounded-xl text-slate-900 dark:text-foreground font-black text-xs sm:text-sm shadow-2xs mt-2">
              <BookOpen size={14} className="text-teal-600 shrink-0" />
              <span className="truncate">{courseTitle}</span>
            </div>
          </div>

          {/* Certificate Credential Pill */}
          <div className="p-3.5 bg-slate-50/80 dark:bg-muted/40 rounded-2xl border border-slate-200/80 dark:border-border text-left mb-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Award size={15} className="text-teal-600" />
                Verified Course Certificate
              </span>
              <span className="font-mono text-[10px] sm:text-[11px] font-black text-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                {certificateCode || 'Issued & Ready'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-muted-foreground leading-relaxed">
              Your official digital credential is fully issued and verified. You can download the high-resolution PDF or add it directly to your LinkedIn certifications.
            </p>
          </div>

          {/* Actions */}
          <div className="space-y-2.5">
            {/* Primary Action: View & Download Certificate */}
            <button
              onClick={handleViewCertificates}
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-md shadow-emerald-600/25 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
            >
              <Award size={16} />
              <span>View & Download Official Certificate</span>
            </button>

            {/* Secondary Actions: LinkedIn + Rate Course */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={handleLinkedInAdd}
                className="py-2.5 px-3 bg-[#0a66c2] hover:bg-[#004182] text-white font-bold text-xs rounded-xl shadow-2xs transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-2"
              >
                {/* Real LinkedIn Official SVG Brand Icon */}
                <svg className="w-3.5 h-3.5 fill-white shrink-0" viewBox="0 0 24 24">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.2V10.9H6.46M7.83 6.7a1.6 1.6 0 1 0 1.6 1.6 1.6 1.6 0 0 0-1.6-1.6Z" />
                </svg>
                <span>Add to LinkedIn</span>
              </button>

              {onOpenReview && (
                <button
                  onClick={() => {
                    onClose();
                    onOpenReview();
                  }}
                  className="py-2.5 px-3 bg-amber-400 hover:bg-amber-500 text-amber-950 font-black text-xs rounded-xl shadow-2xs transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Star size={13} className="text-amber-950 fill-amber-950" />
                  <span>Rate this Course</span>
                </button>
              )}
            </div>

            {/* Subtle dismiss link */}
            <button
              onClick={onClose}
              className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-semibold pt-1 cursor-pointer transition-colors"
            >
              Continue Exploring Course Player
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};
export default CourseCompletionModal;
