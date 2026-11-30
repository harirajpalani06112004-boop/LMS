import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store';
import { useBranding } from '../../hooks/useBranding';
import {
  ArrowRight, ChevronRight, Star,
  BookOpen, Users, GraduationCap, CheckCircle2,
  ChevronDown, Phone, Mail, MapPin, Globe,
  Compass, Terminal, MessageSquareCode, Award, Sparkles, Video, HelpCircle, FileText
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { branding } = useBranding();
  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);

  // FAQ accordion state
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Smooth scroll to hash on initial load or route change
  useEffect(() => {
    if (location.hash) {
      const id = location.hash.replace('#', '');
      const timer = setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [location.hash]);

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.role === 'SUPER_ADMIN') return '/admin';
    if (user.role === 'STAFF') return '/staff';
    return '/student';
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // 3 Flagship Industry Programs
  const popularCourses = [
    {
      slug: 'full-stack',
      title: 'Full-Stack Web Development',
      category: 'Web Architecture',
      thumbnail: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=700&auto=format&fit=crop&q=80',
      duration: '12 Weeks',
      rating: '4.95',
      reviews: '16k+',
      badge: 'Flagship Program',
      skills: ['React 19', 'Next.js 15', 'Node.js', 'PostgreSQL'],
      desc: 'Build enterprise-grade modern web applications from fluid interactive UI down to production databases and APIs.'
    },
    {
      slug: 'ai-ml',
      title: 'AI & Machine Learning',
      category: 'Deep Learning & Agents',
      thumbnail: 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=700&auto=format&fit=crop&q=80',
      duration: '14 Weeks',
      rating: '4.98',
      reviews: '14k+',
      badge: 'High Demand',
      skills: ['Python', 'PyTorch', 'LangChain', 'Vector DBs'],
      desc: 'Train neural architectures, fine-tune open LLMs, build autonomous agents, and deploy production AI microservices.'
    },
    {
      slug: 'cloud-devops',
      title: 'Cloud Architecture & DevOps',
      category: 'Infrastructure & CI/CD',
      thumbnail: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=700&auto=format&fit=crop&q=80',
      duration: '10 Weeks',
      rating: '4.90',
      reviews: '11k+',
      badge: 'Cloud Native',
      skills: ['Docker', 'Kubernetes', 'AWS', 'Terraform'],
      desc: 'Master container orchestration, automated CI/CD pipelines, secure cloud infrastructure, and cluster telemetry.'
    }
  ];

  // Student FAQs
  const faqs = [
    {
      question: 'How does learning on HADESCORE work for students?',
      answer: 'HADESCORE offers a dual-track architecture: you can learn at your own pace with 40+ structured high-definition video lessons, checkpoint quizzes, and an in-browser code sandbox, or enroll in live 1-on-1 mentorship with scheduled WebRTC classrooms, instant doubt chat, and personal capstone reviews.'
    },
    {
      question: 'Can I practice coding directly in the browser?',
      answer: 'Yes! HADESCORE includes a built-in multi-language Code Sandbox supporting JavaScript, HTML/CSS, and Python. You can experiment with code alongside lecture videos, test algorithms, and get instant contextual AI explanations without installing any complex local software.'
    },
    {
      question: 'How do doubts and live class interactions work?',
      answer: 'Whenever you get stuck, you can ask questions directly in the Doubt Forum with voice notes, code snippets, or timestamped video tags. Students on the live track also attend interactive HADESCORE Meet sessions with real-time screen sharing and mentor feedback.'
    },
    {
      question: 'How do I receive my verified completion credentials?',
      answer: 'Once you achieve 100% curriculum completion or pass your mentor capstone project review, your official accredited certificate is automatically generated with a unique credential code and delivered directly as a high-resolution PDF attachment to your registered email address.'
    },
    {
      question: 'Can I access HADESCORE on mobile and tablet devices?',
      answer: 'Absolutely. HADESCORE LMS is fully responsive with touch-optimized video controls, responsive navigation dock, and smooth mobile video playback so you can learn on your smartphone, tablet, or laptop anytime.'
    }
  ];

  return (
    <div className="w-full min-h-screen bg-white text-slate-900 font-sans antialiased selection:bg-[#36b447] selection:text-white overflow-x-hidden">
      {/* ─────────────────────────────────────────────────────────────
          1. DARK HERO SECTION WITH BORDERLESS TRANSPARENT NAVBAR (100vh Fullscreen First Slide)
         ───────────────────────────────────────────────────────────── */}
      <section className="relative bg-[#0a0b0e] text-white h-screen min-h-[640px] max-h-[1080px] flex flex-col justify-between overflow-hidden select-none">
        {/* ── 1A. CLEAN BORDERLESS TRANSPARENT NAVBAR (Full Size & Confident) ── */}
        <header className="relative z-50 w-full max-w-[1536px] mx-auto px-6 sm:px-10 lg:px-14 pt-4 sm:pt-6 pb-2 flex items-center justify-between shrink-0">
          {/* Left Brand: HADESCORE with Official Custom Font */}
          <Link to="/" className="flex items-center gap-3 group">
            <img
              src="/hadescore_brand_logo_white.png"
              alt="HADESCORE"
              className="h-7.5 sm:h-9 w-auto object-contain drop-shadow-md group-hover:scale-105 transition-transform"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/logo.png';
              }}
            />
          </Link>

          {/* Center Links (Courses, Why Us, Contact — Home removed) */}
          <nav className="hidden md:flex items-center gap-8 lg:gap-12 text-sm lg:text-base font-semibold">
            <button
              type="button"
              onClick={() => scrollToSection('courses')}
              className="text-slate-200 hover:text-[#36b447] transition-colors cursor-pointer"
            >
              Programs
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('why-us')}
              className="text-slate-200 hover:text-[#36b447] transition-colors cursor-pointer"
            >
              Why Us
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('contact')}
              className="text-slate-200 hover:text-[#36b447] transition-colors cursor-pointer"
            >
              Contact
            </button>
          </nav>

          {/* Right Action Button: Sleek Pill (Sign In ->) */}
          <div>
            {isAuthenticated ? (
              <button
                onClick={() => navigate(getDashboardPath())}
                className="px-6 py-2.5 rounded-full border border-white/25 hover:border-[#36b447] hover:text-[#36b447] text-white font-bold text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer backdrop-blur-xs group"
              >
                <span>Sign In</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </button>
            ) : (
              <Link
                to="/login"
                className="px-6 py-2.5 rounded-full border border-white/30 hover:border-[#36b447] hover:text-[#36b447] text-white font-bold text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer group backdrop-blur-xs shadow-xs"
              >
                <span>Sign In</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            )}
          </div>
        </header>

        {/* ── 1B. HERO HEADLINE & CENTER GRAPHIC (Expanded, Rich, & Full-Screen) ── */}
        <div className="relative z-10 w-full max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-14 flex-1 flex flex-col justify-center items-center text-center">
          {/* Main Headline matching Reference Image 2 (Huge Demanded Skills) */}
          <div className="space-y-0.5 sm:space-y-1">
            <p className="text-base sm:text-xl lg:text-2xl font-bold text-white tracking-normal">
              With <span className="text-[#36b447]">{branding.title?.toLowerCase() || 'hadescore'}</span> learn most
            </p>
            <h1 className="text-4xl sm:text-6xl md:text-7xl lg:text-[76px] xl:text-[84px] font-black tracking-tight leading-[1.05]">
              <span className="text-white">demanded </span>
              <span className="text-[#36b447]">skills</span>
            </h1>
          </div>

          {/* ── Main Hero Graphic & Floating Student Reviews Grid ── */}
          <div className="mt-4 sm:mt-6 relative flex items-center justify-center w-full max-w-[1400px] mx-auto">
            {/* Left Floating Student Quote Snippet & Start Now Button (Full Size) */}
            <div className="hidden lg:flex flex-col items-start gap-3 absolute left-2 xl:left-4 top-1/2 -translate-y-1/2 w-72 xl:w-80 text-left z-30">
              <span className="text-4xl font-serif text-[#36b447] leading-none select-none">“</span>
              <div className="bg-slate-900/95 backdrop-blur-md p-4 rounded-2xl border border-white/15 shadow-2xl space-y-2">
                <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed font-normal">
                  “Zero fluff, pure practical coding. Building 4 production capstones helped me crack my dream SDE role!”
                </p>
                <div className="flex items-center gap-2.5 pt-2 border-t border-white/10">
                  <img
                    src="https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=120&auto=format&fit=crop&q=80"
                    alt="Arjun Mehta"
                    className="w-7 h-7 rounded-full object-cover border-2 border-[#36b447]"
                  />
                  <span className="text-xs font-bold text-slate-300">Arjun Mehta • SDE-1 at Razorpay</span>
                </div>
              </div>

              <a
                href="#tracks"
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#36b447] hover:bg-[#2ea33d] text-white text-xs sm:text-sm font-black shadow-xl shadow-[#36b447]/30 transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                <span>Start now</span>
                <ArrowRight size={14} />
              </a>

              <div className="pt-1">
                <span className="text-2xl sm:text-3xl font-black text-[#36b447] block leading-none">40+</span>
                <span className="text-xs text-slate-400 font-medium">Industry Courses</span>
              </div>
            </div>

            {/* ── Center Fluid Organic Blob with Clean Smiling Girl Cutout (Zoomed In & Heroic) ── */}
            <div className="relative flex items-end justify-center w-full max-w-[420px] lg:max-w-[480px] h-[370px] lg:h-[440px] xl:h-[470px] z-20">
              {/* Organic Fluid Blob in Green */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
                <svg
                  viewBox="0 0 200 200"
                  className="w-[340px] lg:w-[420px] xl:w-[450px] h-[340px] lg:h-[420px] xl:h-[450px] text-[#36b447]"
                  fill="currentColor"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M44.7,-76.4C58.8,-69.2,71.8,-59.1,79.6,-45.8C87.4,-32.6,90,-16.3,88.5,-0.9C87,14.6,81.4,29.1,73.1,42.1C64.8,55.1,53.8,66.5,40.7,73.8C27.6,81.1,13.8,84.3,-0.7,85.5C-15.2,86.7,-30.4,85.9,-43.8,79.1C-57.2,72.3,-68.8,59.5,-77.2,45.2C-85.6,30.9,-90.8,15.5,-89.8,0.6C-88.8,-14.3,-81.6,-28.6,-72.4,-41.2C-63.2,-53.8,-52,-64.7,-39.2,-72.4C-26.4,-80.1,-12,-84.6,1.9,-87.9C15.8,-91.2,30.6,-83.6,44.7,-76.4Z"
                    transform="translate(100 100)"
                  />
                </svg>
              </div>

              {/* Smiling Girl Portrait Cutout popping out from the green blob */}
              <img
                src="/hero_girl.png"
                alt="HADESCORE Student"
                className="relative z-10 w-auto h-[360px] lg:h-[430px] xl:h-[460px] max-w-full object-contain drop-shadow-2xl select-none pointer-events-none pb-0"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/student_hero.png';
                }}
              />
            </div>

            {/* Right Floating Student Rating & Review Card (Full Size) */}
            <div className="hidden lg:flex flex-col items-end gap-3 absolute right-2 xl:right-4 top-1/2 -translate-y-1/2 w-72 xl:w-80 text-right z-30">
              <div className="bg-slate-900/95 backdrop-blur-md p-4 rounded-2xl border border-white/15 shadow-2xl space-y-2 text-left">
                <div className="flex items-center gap-2 text-[#36b447]">
                  <Star size={15} className="fill-[#36b447]" />
                  <span className="text-sm font-black text-white">4.9 / 5</span>
                  <span className="text-xs text-slate-400 font-normal">(3,400+ reviews)</span>
                </div>
                <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed font-normal">
                  “The curriculum is co-created with senior tech leads. The in-browser code sandbox made complex DSA effortless!”
                </p>
                <div className="flex items-center gap-2.5 pt-2 border-t border-white/10">
                  <img
                    src="https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=120&auto=format&fit=crop&q=80"
                    alt="Sneha Sharma"
                    className="w-8 h-8 rounded-full object-cover border-2 border-[#36b447]"
                  />
                  <div>
                    <span className="block text-xs font-bold text-white leading-tight">Sneha Sharma</span>
                    <span className="block text-[10px] text-slate-400">Software Engineer at Amazon</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Sleek Bottom-Right Corner Scoop Curve (Enlarged) ── */}
        <div className="absolute bottom-0 right-0 w-64 sm:w-80 md:w-96 lg:w-[460px] xl:w-[500px] h-20 sm:h-28 md:h-32 lg:h-36 xl:h-40 pointer-events-none overflow-hidden z-20">
          <svg
            className="w-full h-full text-white"
            viewBox="0 0 400 120"
            preserveAspectRatio="none"
            fill="currentColor"
          >
            <path d="M400,0 C290,0 200,50 155,80 C110,105 55,120 0,120 L400,120 Z" />
          </svg>
        </div>

        {/* Crisp Mouse Scroll Indicator in Lower Corner Curve (Enlarged) */}
        <div className="absolute bottom-3 sm:bottom-4 md:bottom-5 right-5 sm:right-8 md:right-12 z-30 pointer-events-auto">
          <a
            href="#reviews"
            aria-label="Scroll down to reviews"
            className="w-9 sm:w-11 md:w-12 h-15 sm:h-18 md:h-20 rounded-full border-[2.8px] border-slate-300 hover:border-[#36b447] bg-white shadow-lg flex flex-col items-center pt-2.5 sm:pt-3.5 transition-all hover:scale-105 group cursor-pointer"
          >
            {/* Mouse scroll wheel */}
            <div className="w-1.5 sm:w-2 h-3.5 sm:h-4.5 rounded-full bg-slate-600 group-hover:bg-[#36b447] animate-bounce transition-colors" />
          </a>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          2. "Meet the students around the globe" (Humanized Indian Reviews)
         ───────────────────────────────────────────────────────────── */}
      <section id="reviews" className="relative px-4 sm:px-6 lg:px-14 py-16 sm:py-24 max-w-[1440px] mx-auto">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Column: Heading, Dialogue, CTA, Big Placement Stat */}
          <div className="lg:col-span-5 space-y-6 text-left">
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight leading-tight">
              Meet the students <br />
              around the globe.
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed font-normal">
              Join thousands of ambitious learners from across India who upgraded their careers through structured projects, live code reviews, and industry mentorship.
            </p>

            <div>
              <a
                href="#courses"
                onClick={(e) => { e.preventDefault(); scrollToSection('courses'); }}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#36b447] hover:bg-[#2ea33d] text-white text-xs sm:text-sm font-black shadow-lg shadow-[#36b447]/25 transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                <span>More Reviews</span>
                <ArrowRight size={14} />
              </a>
            </div>

            <div className="pt-6 border-t border-slate-100 flex items-baseline gap-4">
              <span className="text-5xl sm:text-6xl font-black text-slate-900 leading-none">
                98%
              </span>
              <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                Completion & Placement success rate across all specialized career tracks within 6 months.
              </p>
            </div>
          </div>

          {/* Right Column: Authentic Humanized Indian Reviews */}
          <div className="lg:col-span-7 grid sm:grid-cols-2 gap-5">
            {/* Review Card 1 */}
            <div className="rounded-3xl p-6 bg-slate-50 border border-slate-200/80 shadow-xs flex flex-col justify-between space-y-4 hover:border-slate-300 transition-all">
              <div className="space-y-3">
                <span className="text-3xl font-serif text-[#36b447] leading-none select-none">“</span>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-normal">
                  I transitioned from a non-IT background with zero coding foundation. HADESCORE&apos;s structured module roadmaps and hands-on sandboxes helped me build 3 production full-stack projects. Today I&apos;m placed at Zoho!
                </p>
              </div>
              <div className="flex items-center gap-3 pt-3 border-t border-slate-200/60">
                <img
                  src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=120&auto=format&fit=crop&q=80"
                  alt="Priya Natarajan"
                  className="w-10 h-10 rounded-full object-cover border-2 border-[#36b447] shadow-xs"
                />
                <div>
                  <h4 className="text-xs font-bold text-slate-900 leading-tight">Priya Natarajan</h4>
                  <span className="text-[11px] text-slate-500 font-medium">Associate SDE at Zoho • Chennai</span>
                </div>
              </div>
            </div>

            {/* Review Card 2 */}
            <div className="rounded-3xl p-6 bg-slate-50 border border-slate-200/80 shadow-xs flex flex-col justify-between space-y-4 hover:border-slate-300 transition-all">
              <div className="space-y-3">
                <span className="text-3xl font-serif text-[#36b447] leading-none select-none">“</span>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-normal">
                  Most institutes just teach basic syntax. HADESCORE made me deploy real Docker containers, set up Kubernetes clusters, and design microservices. The mock interviews gave me the confidence to crack Swiggy!
                </p>
              </div>
              <div className="flex items-center gap-3 pt-3 border-t border-slate-200/60">
                <img
                  src="https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=120&auto=format&fit=crop&q=80"
                  alt="Karthik Sundaram"
                  className="w-10 h-10 rounded-full object-cover border-2 border-[#36b447] shadow-xs"
                />
                <div>
                  <h4 className="text-xs font-bold text-slate-900 leading-tight">Karthik Sundaram</h4>
                  <span className="text-[11px] text-slate-500 font-medium">Backend Engineer at Swiggy • Bengaluru</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          3. DARK WAVY STATS RIBBON (40+ Courses & Green Accent)
         ───────────────────────────────────────────────────────────── */}
      <section className="px-4 sm:px-6 lg:px-14 py-8 sm:py-12 max-w-[1440px] mx-auto">
        <div className="relative rounded-[2.5rem] bg-[#0c0d12] p-8 sm:p-12 overflow-hidden shadow-2xl border border-white/5">
          {/* Subtle Organic Background Wavy Curves */}
          <div className="absolute inset-0 pointer-events-none opacity-20">
            <svg className="w-full h-full text-slate-400" viewBox="0 0 900 200" fill="none" preserveAspectRatio="none">
              <path d="M0,80 C150,140 350,20 500,80 C650,140 750,30 900,90 L900,200 L0,200 Z" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 6" />
              <path d="M0,120 C180,60 320,160 520,100 C720,40 820,140 900,110" stroke="currentColor" strokeWidth="1" />
            </svg>
          </div>

          {/* 3 Accent Stat Pillars with 40+ Courses in Green */}
          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-8 text-center divide-y sm:divide-y-0 sm:divide-x divide-white/10">
            {/* Stat 1: 40+ Courses */}
            <div className="space-y-1.5 pt-4 sm:pt-0">
              <div className="flex items-center justify-center gap-2 text-slate-400 mb-2">
                <BookOpen size={20} className="text-[#36b447]" />
              </div>
              <span className="text-3xl sm:text-4xl font-black text-[#36b447] tracking-tight block">
                40+ Courses
              </span>
              <span className="text-xs font-semibold text-slate-300">Specialized Curriculums</span>
            </div>

            {/* Stat 2: 25k+ Active Learners */}
            <div className="space-y-1.5 pt-4 sm:pt-0">
              <div className="flex items-center justify-center gap-2 text-slate-400 mb-2">
                <Users size={20} className="text-[#36b447]" />
              </div>
              <span className="text-3xl sm:text-4xl font-black text-[#36b447] tracking-tight block">
                25k+
              </span>
              <span className="text-xs font-semibold text-slate-300">Active Learners</span>
            </div>

            {/* Stat 3: 120+ Mentors */}
            <div className="space-y-1.5 pt-4 sm:pt-0">
              <div className="flex items-center justify-center gap-2 text-slate-400 mb-2">
                <GraduationCap size={20} className="text-[#36b447]" />
              </div>
              <span className="text-3xl sm:text-4xl font-black text-[#36b447] tracking-tight block">
                120+
              </span>
              <span className="text-xs font-semibold text-slate-300">Industry Mentors</span>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          5. "Popular Courses" SECTION (Top 3 Flagship Industry Programs)
         ───────────────────────────────────────────────────────────── */}
      <section id="courses" className="px-4 sm:px-6 lg:px-14 py-16 sm:py-24 max-w-[1440px] mx-auto scroll-mt-6">
        <div id="tracks" className="relative -top-12" />
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-12 sm:mb-16">
          <span className="text-xs font-black tracking-wider uppercase text-[#2ea33d] bg-[#36b447]/10 border border-[#36b447]/25 px-3.5 py-1 rounded-full inline-block">
            Built For Industry
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Popular Courses & Curriculums
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
            Master high-impact skills with our top 3 industry tracks. Inspect the syllabus, interactive code sandboxes, and production capstones below.
          </p>
        </div>

        {/* 3 Prominent Industry Track Cards (Clean & Spacious Grid) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
          {popularCourses.map((course, idx) => (
            <div
              key={idx}
              className="rounded-3xl bg-white border border-slate-200/90 shadow-sm hover:shadow-2xl hover:border-[#36b447] hover:-translate-y-2 transition-all duration-300 flex flex-col justify-between overflow-hidden group"
            >
              <div>
                {/* Top Thumbnail Image with crisp overlays */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                  <img
                    src={course.thumbnail}
                    alt={course.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=700&auto=format&fit=crop&q=80';
                    }}
                  />
                  <div className="absolute top-3.5 right-3.5 px-3 py-1 rounded-full bg-slate-950/85 backdrop-blur-md text-[#36b447] text-[11px] font-black border border-white/10 tracking-wide shadow-sm">
                    {course.badge}
                  </div>
                  <div className="absolute bottom-3.5 left-3.5 px-3 py-1 rounded-full bg-slate-950/80 backdrop-blur-md text-white text-[11px] font-semibold flex items-center gap-1.5 border border-white/10">
                    <span>⏱️ {course.duration}</span>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-6 sm:p-7 space-y-3.5 text-left">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#2ea33d] uppercase tracking-wider text-[11px]">
                      {course.category}
                    </span>
                    <span className="flex items-center gap-1 text-slate-700 font-bold bg-[#36b447]/10 px-2.5 py-0.5 rounded-full border border-[#36b447]/20 text-[11px]">
                      <Star size={11} className="fill-[#36b447] text-[#36b447]" />
                      <span>{course.rating}</span>
                      <span className="text-slate-400 font-normal">({course.reviews})</span>
                    </span>
                  </div>

                  <h3 className="text-xl font-black text-slate-900 group-hover:text-[#2ea33d] transition-colors leading-snug">
                    {course.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-600 line-clamp-2 leading-relaxed font-normal">
                    {course.desc}
                  </p>

                  {/* Skills tags */}
                  <div className="flex flex-wrap gap-1.5 pt-1.5">
                    {course.skills.map((sk, i) => (
                      <span
                        key={i}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 group-hover:bg-[#36b447]/10 group-hover:text-[#2ea33d] transition-colors"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Card Footer: View Track & Syllabus CTA */}
              <div className="p-6 sm:p-7 pt-2">
                <Link
                  to={`/track/${course.slug}`}
                  className="w-full py-3 px-4 rounded-xl bg-[#36b447] hover:bg-[#2ea33d] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm shadow-[#36b447]/25 transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer group/btn"
                >
                  <span>View Track & Syllabus</span>
                  <ChevronRight size={15} className="group-hover/btn:translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          WHY US SLIDE (Hadescore LMS Learning Flow — Clean Light Theme)
         ───────────────────────────────────────────────────────────── */}
      <section id="why-us" className="relative py-16 sm:py-24 bg-[#f8fafc] text-slate-900 overflow-hidden border-t border-slate-200/80 scroll-mt-6">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-14 relative z-10">
          {/* Header */}
          <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 leading-tight">
              Why Us? How learning works <br className="hidden sm:inline" />
              <span className="text-[#36b447]">inside our LMS</span>.
            </h2>
          </div>

          {/* 4-Step Interactive Flow Grid (Light Theme) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative">
            {/* Step 1 */}
            <div className="rounded-3xl p-6 sm:p-7 bg-white border border-slate-200/90 shadow-xs hover:shadow-xl hover:border-[#36b447] hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between group">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-[#36b447]/10 border border-[#36b447]/20 text-[#2ea33d] flex items-center justify-center group-hover:bg-[#36b447] group-hover:text-white transition-all">
                    <BookOpen size={22} />
                  </div>
                  <span className="text-2xl font-black text-slate-300 group-hover:text-[#36b447] transition-colors">01</span>
                </div>
                <div className="inline-block px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold tracking-wide uppercase">
                  Step 1 • Video Lessons
                </div>
                <h3 className="text-lg font-black text-slate-900 group-hover:text-[#2ea33d] transition-colors">
                  Structured Course Modules
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Access comprehensive video lectures chapter-by-chapter. Learn at your own pace anytime with automatic progress tracking and lesson notes.
                </p>
              </div>
            </div>

            {/* Step 2 */}
            <div className="rounded-3xl p-6 sm:p-7 bg-white border border-slate-200/90 shadow-xs hover:shadow-xl hover:border-[#36b447] hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between group">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-[#36b447]/10 border border-[#36b447]/20 text-[#2ea33d] flex items-center justify-center group-hover:bg-[#36b447] group-hover:text-white transition-all">
                    <Video size={22} />
                  </div>
                  <span className="text-2xl font-black text-slate-300 group-hover:text-[#36b447] transition-colors">02</span>
                </div>
                <div className="inline-block px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold tracking-wide uppercase">
                  Step 2 • Live Classes
                </div>
                <h3 className="text-lg font-black text-slate-900 group-hover:text-[#2ea33d] transition-colors">
                  Interactive Live Mentoring
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Join scheduled live cohort sessions with experienced instructors directly on the platform with video, audio, and live screen sharing.
                </p>
              </div>
            </div>

            {/* Step 3 */}
            <div className="rounded-3xl p-6 sm:p-7 bg-white border border-slate-200/90 shadow-xs hover:shadow-xl hover:border-[#36b447] hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between group">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-[#36b447]/10 border border-[#36b447]/20 text-[#2ea33d] flex items-center justify-center group-hover:bg-[#36b447] group-hover:text-white transition-all">
                    <Terminal size={22} />
                  </div>
                  <span className="text-2xl font-black text-slate-300 group-hover:text-[#36b447] transition-colors">03</span>
                </div>
                <div className="inline-block px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold tracking-wide uppercase">
                  Step 3 • Hands-on Tasks
                </div>
                <h3 className="text-lg font-black text-slate-900 group-hover:text-[#2ea33d] transition-colors">
                  Code Sandbox & Tasks
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Practice coding directly in your browser with our built-in code sandbox without installing anything. Submit module assignments for instructor review.
                </p>
              </div>
            </div>

            {/* Step 4 */}
            <div className="rounded-3xl p-6 sm:p-7 bg-white border border-slate-200/90 shadow-xs hover:shadow-xl hover:border-[#36b447] hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between group">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-[#36b447]/10 border border-[#36b447]/20 text-[#2ea33d] flex items-center justify-center group-hover:bg-[#36b447] group-hover:text-white transition-all">
                    <Award size={22} />
                  </div>
                  <span className="text-2xl font-black text-slate-300 group-hover:text-[#36b447] transition-colors">04</span>
                </div>
                <div className="inline-block px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold tracking-wide uppercase">
                  Step 4 • Certification
                </div>
                <h3 className="text-lg font-black text-slate-900 group-hover:text-[#2ea33d] transition-colors">
                  Doubts & Course Certificate
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Never get stuck with dedicated doubt resolution sessions and student discussions. Complete the course modules to receive your verified digital certificate.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          6. DISCOUNT / FINAL CTA BANNER (Green Highlights & Blob)
         ───────────────────────────────────────────────────────────── */}
      <section className="px-4 sm:px-6 lg:px-14 py-12 sm:py-16 max-w-[1440px] mx-auto">
        <div className="relative rounded-[2.5rem] bg-[#0a0b0e] p-8 sm:p-14 lg:p-16 overflow-hidden shadow-2xl border border-white/5 text-white">
          <div className="grid lg:grid-cols-12 gap-8 items-center relative z-10">
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-6 text-left">
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-white/10 text-slate-300">
                #1 Platform for Career Growth
              </span>

              <h2 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight text-white">
                Join now and get <br />
                <span className="text-[#36b447]">60% discount</span> don&apos;t wait!
              </h2>

              <p className="text-xs text-slate-400 font-medium">
                *Offer expires 28th of next month. Get lifetime course access and live mentorship.
              </p>

              <div>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-8 py-4 rounded-full bg-[#36b447] hover:bg-[#2ea33d] text-white text-sm font-black shadow-xl shadow-[#36b447]/30 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                >
                  <span>Join Now</span>
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>

            {/* Right Graphic: Organic Blob with Smiling Girl Cutout */}
            <div className="lg:col-span-5 relative flex items-center justify-center min-h-[300px] sm:min-h-[360px]">
              {/* Organic Fluid Blob in Green */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
                <svg
                  viewBox="0 0 200 200"
                  className="w-[280px] sm:w-[350px] h-[280px] sm:h-[350px] text-[#36b447]"
                  fill="currentColor"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M39.9,-65.7C50.8,-58.6,58.3,-46.8,63.5,-34.5C68.7,-22.2,71.6,-9.3,71.2,3.8C70.8,16.8,67.1,30,59.9,41.2C52.7,52.4,42,61.7,29.9,67.7C17.7,73.7,4.2,76.5,-9.7,77.5C-23.7,78.5,-38.2,77.7,-49.6,70.5C-61,63.3,-69.3,49.7,-74.6,35.3C-79.8,20.8,-82.1,5.6,-79.8,-8.7C-77.5,-23,-70.7,-36.5,-60.7,-46.2C-50.6,-55.9,-37.4,-61.8,-24.5,-67.6C-11.6,-73.4,0.9,-79.1,13.6,-79.2C26.3,-79.3,29,-58.5,39.9,-65.7Z"
                    transform="translate(100 100)"
                  />
                </svg>
              </div>

              {/* Girl Cutout */}
              <img
                src="/hero_girl.png"
                alt="HADESCORE Student Discount"
                className="relative z-10 w-auto h-[320px] sm:h-[380px] max-w-full object-contain drop-shadow-2xl select-none pointer-events-none"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/hero_instructor.png';
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          8. CLEAN & SIMPLE CONTACT SECTION (#contact — Light Theme)
         ───────────────────────────────────────────────────────────── */}
      <section id="contact" className="relative bg-[#f8fafc] text-slate-900 py-14 sm:py-20 overflow-hidden border-t border-slate-200/80 scroll-mt-6">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-14 relative z-10">
          <div className="text-center max-w-2xl mx-auto space-y-2.5 mb-10 sm:mb-14">
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
              Get in touch with <span className="text-[#36b447]">Hadescore</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 font-normal leading-relaxed">
              Have questions regarding courses, batch schedules, or certifications? Reach us directly.
            </p>
          </div>

          {/* 3 Compact & Simple Contact Cards (Light Theme) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Card 1: Direct Hotline */}
            <div className="rounded-2xl p-6 bg-white border border-slate-200/90 shadow-sm hover:shadow-md hover:border-[#36b447] transition-all flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#36b447]/10 border border-[#36b447]/20 text-[#2ea33d] flex items-center justify-center">
                    <Phone size={20} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-[#2ea33d] uppercase tracking-wider block">Admissions Hotline</span>
                    <a href="tel:+919087152252" className="text-base font-black text-slate-900 hover:text-[#2ea33d] transition-colors block">
                      +91 90871 52252
                    </a>
                  </div>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Direct phone & WhatsApp consultation for admissions and course inquiries.
                </p>
              </div>
            </div>

            {/* Card 2: Official Corporate Email */}
            <div className="rounded-2xl p-6 bg-white border border-slate-200/90 shadow-sm hover:shadow-md hover:border-[#36b447] transition-all flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#36b447]/10 border border-[#36b447]/20 text-[#2ea33d] flex items-center justify-center">
                    <Mail size={20} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-[#2ea33d] uppercase tracking-wider block">Official Email</span>
                    <a href="mailto:info@hadescoretech.com" className="text-sm sm:text-base font-black text-slate-900 hover:text-[#2ea33d] transition-colors break-all block">
                      info@hadescoretech.com
                    </a>
                  </div>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Send us your queries, verification requests, or syllabus questions.
                </p>
              </div>
            </div>

            {/* Card 3: Bengaluru Campus */}
            <div className="rounded-2xl p-6 bg-white border border-slate-200/90 shadow-sm hover:shadow-md hover:border-[#36b447] transition-all flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#36b447]/10 border border-[#36b447]/20 text-[#2ea33d] flex items-center justify-center">
                    <MapPin size={20} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-[#2ea33d] uppercase tracking-wider block">Campus Location</span>
                    <h3 className="text-sm sm:text-base font-black text-slate-900">Electronic City, Bengaluru</h3>
                  </div>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Main Road No. 33, 1st Floor, Chikkathoguru, Electronic City Phase 1, Karnataka 560100
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          9. CLEAN & SLEEK FOOTER (Light Theme)
         ───────────────────────────────────────────────────────────── */}
      <footer className="relative bg-white text-slate-900 pt-12 pb-10 overflow-hidden border-t border-slate-200/90">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-14 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-slate-200 items-start">
            {/* Col 1: Brand & Copyright (6 Cols) */}
            <div className="md:col-span-6 space-y-3 text-left">
              <Link to="/" className="inline-block group">
                <img
                  src="/hadescore_brand_logo.png"
                  alt="HADESCORE"
                  className="h-8 w-auto object-contain drop-shadow-xs group-hover:scale-105 transition-transform"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/logo.png';
                  }}
                />
              </Link>
              <p className="text-xs text-slate-600 leading-relaxed max-w-sm">
                Next-generation technology academy specializing in practical development tracks, live mentor masterclasses, and certified online skilling.
              </p>
              <p className="text-[11px] text-slate-500 pt-1">
                © 2025 Hadescore Private Limited. All rights reserved.
              </p>
            </div>

            {/* Col 2: Navigation Links (3 Cols) */}
            <div className="md:col-span-3 space-y-2.5 text-left">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#2ea33d]">
                Quick Links
              </h4>
              <ul className="space-y-2 text-xs text-slate-600">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('courses')}
                    className="hover:text-[#2ea33d] transition-colors cursor-pointer"
                  >
                    Courses & Curriculums
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('why-us')}
                    className="hover:text-[#2ea33d] transition-colors cursor-pointer"
                  >
                    Why Us (LMS Flow)
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('contact')}
                    className="hover:text-[#2ea33d] transition-colors cursor-pointer"
                  >
                    Contact Admissions
                  </button>
                </li>
                <li>
                  <Link to="/login" className="hover:text-[#2ea33d] transition-colors">
                    Student Login Portal
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 3: Popular Programs (3 Cols) */}
            <div className="md:col-span-3 space-y-2.5 text-left">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Popular Tracks
              </h4>
              <ul className="space-y-2 text-xs text-slate-600">
                <li>
                  <Link to="/track/full-stack" className="hover:text-[#2ea33d] transition-colors">
                    Full-Stack Web Dev
                  </Link>
                </li>
                <li>
                  <Link to="/track/ai-ml" className="hover:text-[#2ea33d] transition-colors">
                    AI & Machine Learning
                  </Link>
                </li>
                <li>
                  <Link to="/track/cloud-devops" className="hover:text-[#2ea33d] transition-colors">
                    Cloud & DevOps
                  </Link>
                </li>
                <li>
                  <Link to="/track/cybersecurity" className="hover:text-[#2ea33d] transition-colors">
                    Cybersecurity Defense
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Copyright */}
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-3">
            <p className="text-slate-500 text-xs">
              Bengaluru, Karnataka 560100, India
            </p>

            <a
              href="https://hadescoretech.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#2ea33d] transition-colors text-[#2ea33d] font-medium text-xs"
            >
              hadescoretech.com
            </a>
          </div>
        </div>

        {/* Large Faint Brand Watermark in footer bottom right */}
        <div className="absolute -bottom-6 right-4 sm:right-10 pointer-events-none select-none text-slate-900/5 font-black text-6xl sm:text-8xl tracking-widest uppercase">
          {branding.title || 'HADESCORE'}
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
