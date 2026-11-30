import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store';
import { useBranding } from '../../hooks/useBranding';
import { TRACKS_DATA, TrackData } from '../../data/tracksData';
import {
  ArrowLeft, ArrowRight, Check, Star, Video,
  Clock, Award, Users, BookOpen, Layers,
  ChevronRight, Play, ExternalLink
} from 'lucide-react';

export const TrackDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { branding } = useBranding();
  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);

  // Retrieve track by slug, or fallback to 'full-stack' if not found
  const trackKey = slug && TRACKS_DATA[slug] ? slug : 'full-stack';
  const track: TrackData = TRACKS_DATA[trackKey];

  // Dynamic Scroll Progress state for the vertical syllabus timeline
  // Tracks how many modules are active (scrolled into view)
  const [activeModuleCount, setActiveModuleCount] = useState<number>(3);
  const moduleRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    // Scroll to top on page mount or slug change
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [slug]);

  // Real scroll-triggered progressive illumination of the green line and dots
  useEffect(() => {
    const handleScroll = () => {
      const windowHeight = window.innerHeight;
      let count = 0;

      moduleRefs.current.forEach((ref, index) => {
        if (ref) {
          const rect = ref.getBoundingClientRect();
          // If the module's top is in the top 75% of viewport, consider it reached
          if (rect.top <= windowHeight * 0.72) {
            count = index + 1;
          }
        }
      });

      // At least module 1 is active, up to all modules
      setActiveModuleCount(Math.max(1, count));
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll(); // Initial check

    return () => window.removeEventListener('scroll', handleScroll);
  }, [track.modules.length]);

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.role === 'SUPER_ADMIN') return '/admin';
    if (user.role === 'STAFF') return '/staff';
    return '/student';
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans antialiased selection:bg-blue-600 selection:text-white">
      {/* ── 1. FIXED TOP NAVIGATION BAR ── */}
      <header className="fixed top-0 inset-x-0 z-50 h-16 sm:h-20 bg-white/95 backdrop-blur-xl border-b border-slate-200/80 shadow-xs px-4 sm:px-8 flex items-center justify-between">
        <div className="flex items-center gap-4 sm:gap-6">
          <Link
            to="/#tracks"
            className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-600 hover:text-[#0052FF] transition-colors group cursor-pointer"
          >
            <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
            <span>All Programs</span>
          </Link>

          <div className="h-5 w-px bg-slate-200 hidden sm:block" />

          {/* Brand Logo & Name (Official Font from Image 1) */}
          <Link to="/" className="flex items-center group">
            <img
              src="/hadescore_brand_logo.png"
              alt="HADESCORE"
              className="h-7 sm:h-8 w-auto object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/logo.png';
              }}
            />
          </Link>
        </div>

        {/* Right CTA Actions */}
        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <button
              onClick={() => navigate(getDashboardPath())}
              className="px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl bg-[#0052FF] hover:bg-blue-700 text-white font-extrabold text-xs shadow-sm shadow-blue-500/25 transition-all cursor-pointer"
            >
              <span>Go to Dashboard</span>
            </button>
          ) : (
            <Link
              to="/login"
              className="px-4 py-2 sm:px-6 sm:py-2.5 rounded-xl bg-[#0052FF] hover:bg-blue-700 text-white font-extrabold text-xs sm:text-sm shadow-sm shadow-blue-500/25 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span>Sign In to Enroll</span>
              <ArrowRight size={14} />
            </Link>
          )}
        </div>
      </header>

      {/* Spacer for fixed top navbar */}
      <div className="h-16 sm:h-20" aria-hidden="true" />

      {/* ── 2. DARK HERO SECTION (Exact Match to User Image 1) ── */}
      <section className="bg-slate-950 text-white relative overflow-hidden py-14 sm:py-20 px-4 sm:px-8">
        {/* Ambient Dark Neon Glow */}
        <div className="absolute top-1/2 right-1/4 -translate-y-1/2 w-96 h-96 bg-gradient-to-tr from-rose-600/20 via-purple-600/20 to-blue-600/20 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Track Info & Stats */}
          <div className="lg:col-span-7 space-y-6">
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-tight">
              {track.title}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-normal max-w-2xl">
              {track.description}
            </p>

            {/* Stats Row (3 Metrics with vertical dividers) */}
            <div className="flex items-center gap-6 sm:gap-10 pt-2 border-y border-slate-800/80 py-4">
              <div>
                <span className="block text-xl sm:text-2xl font-black text-white">{track.enrollments}</span>
                <span className="text-[11px] sm:text-xs text-slate-400 font-medium">Enrollments</span>
              </div>
              <div className="h-8 w-px bg-slate-800" />
              <div>
                <span className="block text-xl sm:text-2xl font-black text-white">{track.reviewers}</span>
                <span className="text-[11px] sm:text-xs text-slate-400 font-medium">Project Reviewers</span>
              </div>
              <div className="h-8 w-px bg-slate-800" />
              <div>
                <span className="block text-xl sm:text-2xl font-black text-white">{track.viewers}</span>
                <span className="text-[11px] sm:text-xs text-slate-400 font-medium">Viewers</span>
              </div>
            </div>

            {/* Rating Stars & Enrolled Avatar Circles (Authentic Indian Students) */}
            <div className="flex items-center gap-4 pt-1">
              <div className="flex -space-x-2">
                <img
                  src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=120&auto=format&fit=crop&q=80"
                  alt="Indian Student 1"
                  className="w-9 h-9 rounded-full border-2 border-slate-900 object-cover"
                />
                <img
                  src="https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=120&auto=format&fit=crop&q=80"
                  alt="Indian Student 2"
                  className="w-9 h-9 rounded-full border-2 border-slate-900 object-cover"
                />
                <img
                  src="https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=120&auto=format&fit=crop&q=80"
                  alt="Indian Student 3"
                  className="w-9 h-9 rounded-full border-2 border-slate-900 object-cover"
                />
              </div>

              <div>
                <div className="flex items-center gap-1 text-[#36b447] text-sm">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={15} className="fill-[#36b447] text-[#36b447]" />
                  ))}
                </div>
                <span className="text-xs font-bold text-slate-300">
                  {track.ratingText}
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Student Image with Floating Video Hours Badge */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end relative">
            <div className="relative">
              {/* Colored Glow Disc behind student */}
              <div className="w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-gradient-to-tr from-rose-600 via-purple-600 to-indigo-600 blur-2xl opacity-60 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
              <div className="w-56 h-56 sm:w-72 sm:h-72 rounded-full bg-gradient-to-tr from-red-600 to-purple-700 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -z-0 opacity-80" />

              <img
                src="/student_hero.png"
                alt="Enrolled Student"
                className="relative z-10 w-64 sm:w-80 h-auto object-contain drop-shadow-2xl"
              />

              {/* Floating Badge: "21+ hours on demand video" */}
              <div className="absolute -bottom-3 right-0 sm:-right-4 z-20 px-4 py-2.5 rounded-2xl bg-white text-slate-900 shadow-xl border border-slate-100 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#0052FF] flex items-center justify-center font-black">
                  <Play size={16} className="fill-[#0052FF]" />
                </div>
                <div className="text-left">
                  <span className="block text-sm font-black text-slate-900 leading-tight">
                    {track.videoHours.split(' ')[0]}
                  </span>
                  <span className="block text-[10px] text-slate-500 font-semibold leading-tight">
                    on-demand video
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 3. OVERVIEW SECTION (What You'll Learn & Program Highlights) ── */}
      <section className="py-14 sm:py-20 px-4 sm:px-8 max-w-7xl mx-auto border-b border-slate-200">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: What you'll learn */}
          <div className="lg:col-span-8 space-y-6">
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              What you&apos;ll learn
            </h2>

            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              {track.whatYoullLearn.map((item, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  <Check size={16} className="text-emerald-600 shrink-0 mt-0.5" strokeWidth={2.5} />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Program Highlights (Sticky Floating Card - Image 1) */}
          <div className="lg:col-span-4">
            <div className="sticky top-28 rounded-3xl p-6 sm:p-7 bg-white border border-slate-200/90 shadow-xl space-y-5">
              <div className="pb-3 border-b border-slate-100">
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  Program Highlights
                </h3>
              </div>

              <div className="space-y-4">
                {track.highlights.map((h, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-blue-50 text-[#0052FF] flex items-center justify-center shrink-0 mt-0.5">
                      <Check size={12} strokeWidth={3} />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 leading-tight">
                        {h.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                        {h.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3">
                <Link
                  to="/#contact"
                  className="w-full py-3.5 rounded-xl bg-slate-950 hover:bg-slate-900 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
                >
                  <span>Request a Callback / Enroll</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 4. SYLLABUS SECTION WITH DYNAMIC GREEN SCROLL TIMELINE & STICKY SIDE IMAGE (Image 2) ── */}
      <section className="py-16 sm:py-24 px-4 sm:px-8 max-w-7xl mx-auto">
        {/* Large Centered Title */}
        <div className="text-center mb-14 sm:mb-20">
          <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 uppercase">
            SYLLABUS
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-2">
            Progressive module checkpoints structured for complete practical mastery.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 relative items-stretch">
          {/* Left Column: Vertical Timeline Syllabus with Connected Line (Scrolls freely) */}
          <div className="lg:col-span-7 relative pb-16">
            {/* Base Vertical Timeline Line (Grey Background) */}
            <div className="absolute left-[7px] top-3 bottom-8 w-[3px] bg-slate-200" />

            {/* Dynamic Green Line Fill (Expands as user scrolls!) */}
            <div
              className="absolute left-[7px] top-3 w-[3px] bg-emerald-500 transition-all duration-300"
              style={{
                height: `${Math.min(
                  100,
                  (activeModuleCount / track.modules.length) * 100
                )}%`,
              }}
            />

            {/* Modules List */}
            <div className="space-y-12">
              {track.modules.map((mod, idx) => {
                const isReached = idx < activeModuleCount;

                return (
                  <div
                    key={idx}
                    ref={(el) => {
                      moduleRefs.current[idx] = el;
                    }}
                    className="relative pl-8 sm:pl-10 group"
                  >
                    {/* Circle Node on Timeline (Green when reached, Grey when upcoming) */}
                    <div
                      className={`absolute left-0 top-1.5 w-4 h-4 rounded-full transition-all duration-300 border-2 ${
                        isReached
                          ? 'bg-emerald-500 border-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)] scale-110'
                          : 'bg-white border-slate-300'
                      }`}
                    />

                    {/* Module Content */}
                    <div className="space-y-2">
                      <span
                        className={`text-[11px] font-bold uppercase tracking-wider block transition-colors ${
                          isReached ? 'text-emerald-600' : 'text-slate-400'
                        }`}
                      >
                        {mod.number}
                      </span>

                      <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                        {mod.title}
                      </h3>

                      {/* Topic Bullet Points */}
                      <ul className="space-y-1.5 pt-1.5">
                        {mod.topics.map((t, tIdx) => (
                          <li
                            key={tIdx}
                            className="text-xs sm:text-sm text-slate-600 flex items-start gap-2"
                          >
                            <span className="text-slate-400 mt-1">•</span>
                            <span>{t}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: FIXED / STICKY Side Image with Rotated Gradient Rhombus */}
          <div className="hidden lg:block lg:col-span-5 relative self-stretch">
            <div
              className="sticky top-24 sm:top-28 flex flex-col items-center justify-start p-4 z-20"
              style={{ position: 'sticky', top: '7rem' }}
            >
              <div className="relative flex items-center justify-center w-full max-w-[320px] h-[340px]">
                {/* Rotated Gradient Diamond/Rhombus behind student */}
                <div className="w-56 h-56 rounded-3xl bg-gradient-to-tr from-rose-500 via-purple-600 to-indigo-600 rotate-45 shadow-2xl opacity-90 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 transition-transform duration-500 hover:rotate-50" />

                {/* Student Cutout in front of diamond */}
                <img
                  src="/student_hero.png"
                  alt="Hadescore Student"
                  className="relative z-10 w-full h-auto object-contain max-h-[320px] drop-shadow-xl select-none pointer-events-none"
                />
              </div>

              {/* Helpful Enrollment Card under the sticky illustration */}
              <div className="mt-6 p-5 rounded-2xl bg-white border border-slate-200/90 shadow-sm text-center w-full max-w-[320px] space-y-2.5">
                <span className="text-xs font-bold text-slate-900 block">
                  Questions about this curriculum?
                </span>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Talk to an academic advisor or enroll to access lecture videos and code sandboxes immediately.
                </p>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-[#0052FF] hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                >
                  <span>Start Learning Now</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default TrackDetailPage;
