import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import type { RootState } from '../../store';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { loginSuccess, logout } from '../../features/authSlice';
import api from '../../services/api';
import toast from 'react-hot-toast';
import {
  Eye, EyeOff, Lock, Mail, ChevronRight, KeyRound, ArrowLeft,
  Shield, Check, AlertCircle, ShieldCheck, Briefcase, Video, GraduationCap, LogIn
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import { BrandQuadMascots, MascotReaction } from './BrandQuadMascots';
import { useBranding } from '../../hooks/useBranding';

// ── Validation Schema ─────────────────────────────────────────────────────────
const loginSchema = z.object({
  email: z.string().email({ message: "Please enter a valid email address" }),
  password: z.string().min(1, { message: "Password is required" }),
  rememberMe: z.boolean().optional(),
});
type LoginFormValues = z.infer<typeof loginSchema>;

interface LoginPageProps {
  role?: 'SUPER_ADMIN' | 'STAFF' | 'STUDENT';
  mode?: 'COURSE' | 'LIVE';
}

// ═══════════════════════════════════════════════════════════════════════════════
// FULL-PAGE MODERN LOGIN — Clean, Immersive Split View With Brand Quad Mascots
// ═══════════════════════════════════════════════════════════════════════════════
const LoginPage: React.FC<LoginPageProps> = ({ role, mode }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  const { branding } = useBranding();

  const currentRole = role || (
    location.pathname.startsWith('/admin') ? 'SUPER_ADMIN' :
    location.pathname.startsWith('/staff') ? 'STAFF' :
    location.pathname.startsWith('/student') || location.pathname.startsWith('/live') ? 'STUDENT' : undefined
  );

  const currentMode = mode || (
    location.pathname.includes('live') ? 'LIVE' : 'COURSE'
  );

  // Portal branding & text config
  const getPortalInfo = () => {
    if (currentRole === 'SUPER_ADMIN') {
      return {
        badge: 'Super Admin Control',
        icon: ShieldCheck,
        iconColor: 'text-teal-600',
        title: 'Admin Sign In',
        subtitle: 'Enter your administrator credentials to access the control panel.',
      };
    }
    if (currentRole === 'STAFF') {
      return {
        badge: 'Staff & Mentor Workspace',
        icon: Briefcase,
        iconColor: 'text-indigo-600',
        title: 'Staff Sign In',
        subtitle: 'Enter your credentials to manage courses, students, and live sessions.',
      };
    }
    if (currentRole === 'STUDENT' && currentMode === 'LIVE') {
      return {
        badge: 'Live Student Portal',
        icon: Video,
        iconColor: 'text-rose-600',
        title: 'Live Student Sign In',
        subtitle: 'Sign in to access your live classes, interactive replays, and sessions.',
      };
    }
    if (currentRole === 'STUDENT') {
      return {
        badge: 'Student Learning Portal',
        icon: GraduationCap,
        iconColor: 'text-amber-600',
        title: 'Student Sign In',
        subtitle: 'Sign in to access your enrolled courses, lessons, and assignments.',
      };
    }
    return {
      badge: 'Portal Access',
      icon: LogIn,
      iconColor: 'text-teal-600',
      title: 'Welcome Back',
      subtitle: 'Sign in to access your dashboard and continue learning.',
    };
  };

  const portalInfo = getPortalInfo();

  // Brand Quad Mascot interactive reaction state
  const [mascotReaction, setMascotReaction] = useState<MascotReaction>('IDLE');

  // Security: When landing on any login page, clear any stale session.
  // The user MUST see the login page first and manually authenticate to enter the dashboard.
  useEffect(() => {
    if (isAuthenticated) {
      dispatch(logout());
    }
  }, []);

  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [view, setView] = useState<'LOGIN' | 'FORGOT_PASSWORD' | 'RESET_PASSWORD'>('LOGIN');
  const [resetEmail, setResetEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const otpDigits = [
    otp[0] || '',
    otp[1] || '',
    otp[2] || '',
    otp[3] || '',
    otp[4] || '',
    otp[5] || '',
  ];

  const handleOtpDigitChange = (val: string, index: number) => {
    const raw = val.replace(/\D/g, '');
    const digit = raw.slice(-1);
    const newDigits = [...otpDigits];
    newDigits[index] = digit;
    const combined = newDigits.join('');
    setOtp(combined);

    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    setOtp(pasted);
    const targetIdx = Math.min(pasted.length, 5);
    otpRefs.current[targetIdx]?.focus();
  };

  // Resend OTP countdown timer
  useEffect(() => {
    let timer: any;
    if (resendCooldown > 0) {
      timer = setInterval(() => {
        setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Pre-warm backend API on page load (Render / cloud cold start helper)
  useEffect(() => {
    try {
      const pingUrl = api.defaults.baseURL ? (api.defaults.baseURL.endsWith('/') ? api.defaults.baseURL : `${api.defaults.baseURL}/`) : '/api/';
      fetch(pingUrl, { method: 'GET', mode: 'no-cors', cache: 'no-cache' }).catch(() => {});
    } catch (_) {}
  }, []);

  // Retrieve remembered email if "Remember this device" was previously checked
  const savedEmail = typeof window !== 'undefined' ? (localStorage.getItem('hadescore_remembered_email') || '') : '';
  const isRemembered = Boolean(savedEmail);

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: savedEmail,
      password: '',
      rememberMe: isRemembered,
    }
  });

  // ── Unified Login Handler ───────────────────────────────────────────────────
  const onSubmit = useCallback(async (data: LoginFormValues) => {
    setLoading(true);
    try {
      // Save or clear remembered email based on user preference
      if (data.rememberMe) {
        localStorage.setItem('hadescore_remembered_email', data.email.trim());
      } else {
        localStorage.removeItem('hadescore_remembered_email');
      }

      const res = await api.post('auth/login/', { email: data.email, password: data.password });
      const { user, access, refresh } = res.data;

      // Brand Mascot celebration reaction on success
      setMascotReaction('SUCCESS');

      // Determine destination automatically based on returned user profile
      let targetPath = '/student';
      const loginPath = location.pathname.includes('login') ? location.pathname : '/login';

      if (user.role === 'SUPER_ADMIN') {
        targetPath = '/admin';
        toast.success(`Welcome back, Administrator ${user.first_name || user.name || ''}!`);
      } else if (user.role === 'STAFF') {
        targetPath = '/staff';
        toast.success(`Welcome to Mentor Workspace, ${user.first_name || user.name || 'Mentor'}!`);
      } else if (user.role === 'STUDENT') {
        const isLiveStudent = user.student_type === 'LIVE_CLASS' || user.student_type === 'LIVE' || currentMode === 'LIVE';
        localStorage.setItem('studentLiveMode', isLiveStudent ? 'true' : 'false');
        targetPath = isLiveStudent ? '/live-student' : '/student';
        toast.success(isLiveStudent ? `Welcome to Live Mentoring, ${user.first_name || user.name || 'Student'}!` : `Welcome back, ${user.first_name || user.name || 'Student'}!`);
      }

      dispatch(loginSuccess({ user, access, refresh, loginPath }));

      // 950ms pause to clearly show the joyful smile with visible teeth & bounce celebration!
      setTimeout(() => {
        navigate(targetPath, { replace: true });
      }, 950);
    } catch (err: any) {
      // Brand Mascot shocked error reaction (bomma head shake only, card stays steady)
      setMascotReaction('ERROR');
      setTimeout(() => setMascotReaction('IDLE'), 2600);

      const errorMsg =
        err.response?.data?.message ||
        err.response?.data?.detail ||
        "Invalid email or password. Please try again.";
      toast.error(errorMsg, { duration: 6000 });
    } finally {
      setLoading(false);
    }
  }, [dispatch, navigate, location.pathname, currentMode]);

  // ── Forgot Password Handlers ────────────────────────────────────────────────
  const handleForgotPasswordSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanResetEmail = resetEmail.trim().toLowerCase();
    if (!cleanResetEmail) {
      toast.error("Please enter your registered email address.");
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('auth/forgot-password/', { email: cleanResetEmail });
      toast.success(res.data.message || res.data.detail || "Verification code sent to your email.");
      setResendCooldown(60);
      setView('RESET_PASSWORD');
    } catch (err: any) {
      setMascotReaction('ERROR');
      setTimeout(() => setMascotReaction('IDLE'), 2600);

      const errorMsg =
        err.response?.data?.message ||
        err.response?.data?.detail ||
        "No registered account found with this email address.";
      toast.error(errorMsg, { duration: 6000 });
    } finally {
      setLoading(false);
    }
  }, [resetEmail]);

  const handleResendOtp = useCallback(async () => {
    const cleanResetEmail = resetEmail.trim().toLowerCase();
    if (!cleanResetEmail || resendCooldown > 0 || loading) return;
    setLoading(true);
    try {
      const res = await api.post('auth/forgot-password/', { email: cleanResetEmail });
      toast.success(res.data.message || res.data.detail || "A new verification code has been sent.");
      setResendCooldown(60);
    } catch (err: any) {
      setMascotReaction('ERROR');
      setTimeout(() => setMascotReaction('IDLE'), 2600);

      const errorMsg =
        err.response?.data?.message ||
        err.response?.data?.detail ||
        "Failed to resend verification code.";
      toast.error(errorMsg, { duration: 6000 });
    } finally {
      setLoading(false);
    }
  }, [resetEmail, resendCooldown, loading]);

  const handleResetPasswordSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOtp = otp.trim();
    if (!cleanOtp || !newPassword || !confirmPassword) {
      toast.error("All fields are required.");
      return;
    }
    if (cleanOtp.length !== 6) {
      toast.error("Verification code must be exactly 6 digits.");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match. Please verify.");
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('auth/reset-password/', {
        email: resetEmail.trim().toLowerCase(),
        otp: cleanOtp,
        new_password: newPassword,
      });

      // Celebration reaction
      setMascotReaction('SUCCESS');
      toast.success(res.data.message || res.data.detail || "Password reset successfully. You can now sign in.", { duration: 5000 });

      // Automatically pre-fill the email in login form
      setValue('email', resetEmail.trim().toLowerCase());
      setValue('password', '');

      // Clean up reset states
      setOtp('');
      setNewPassword('');
      setConfirmPassword('');

      // Return to LOGIN view after celebratory animation
      setTimeout(() => {
        setView('LOGIN');
        setMascotReaction('IDLE');
      }, 1200);
    } catch (err: any) {
      setMascotReaction('ERROR');
      setTimeout(() => setMascotReaction('IDLE'), 2600);

      const errorMsg =
        err.response?.data?.message ||
        err.response?.data?.detail ||
        "Failed to reset password. Please check your verification code.";
      toast.error(errorMsg, { duration: 6000 });
    } finally {
      setLoading(false);
    }
  }, [otp, newPassword, confirmPassword, resetEmail, setValue]);

  return (
    <div className="min-h-screen lg:h-screen w-full flex flex-col lg:flex-row bg-[#f8fafc] text-slate-800 antialiased selection:bg-teal-500/20 selection:text-teal-900 overflow-x-hidden lg:overflow-hidden relative">
      
      {/* ── TOP-LEFT BRAND LOGO ── */}
      <div className="relative lg:absolute top-0 lg:top-7 left-0 lg:left-7 z-30 select-none bg-transparent flex items-center justify-center lg:justify-start gap-2.5 sm:gap-3 pt-6 pb-2 px-4 sm:p-6 lg:p-0 w-full lg:w-auto shrink-0">
        <Link 
          to="/" 
          title="Back to Hadescore Academy Home"
          className="flex items-center gap-2.5 sm:gap-3 group hover:opacity-90 transition-all cursor-pointer"
        >
          <img
            src={branding.logo_url || '/logo.png?v=4'}
            alt={branding.title || 'Brand Logo'}
            className="h-9 sm:h-12 md:h-14 w-auto object-contain bg-transparent drop-shadow-sm group-hover:scale-105 transition-transform"
            loading="eager"
            onError={(e) => {
              (e.target as HTMLImageElement).src = '/logo.png?v=4';
            }}
          />
          <div className="flex flex-col justify-center">
            <span className="font-display font-black text-base sm:text-xl md:text-2xl tracking-wider uppercase text-slate-900 leading-tight">
              {branding.title || 'HADESCORE'}
            </span>
            <span className="text-[10px] sm:text-xs md:text-[13px] font-semibold text-[#009e86] tracking-tight mt-0.5">
              {branding.subtitle || 'Learn • Build • Grow'}
            </span>
          </div>
        </Link>
      </div>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* LEFT COLUMN: FULL HEIGHT STUDENT HERO VISUAL (DESKTOP)          */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <div className="hidden lg:flex lg:w-[50%] xl:w-[52%] h-full relative flex-col items-center justify-end overflow-hidden bg-transparent">
        {/* Full Prominent Student Image (Standing Proudly, Seamless on Same Background) */}
        <div className="relative z-10 w-full h-[92vh] flex items-end justify-center px-8">
          <img
            src="/student_hero.png"
            alt="Student"
            className="h-full max-h-[88vh] w-auto object-contain object-bottom drop-shadow-[0_20px_40px_rgba(15,118,110,0.12)] select-none pointer-events-none"
          />
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* RIGHT COLUMN: FULL HEIGHT CLEAN AUTHENTICATION VIEW           */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <div className="w-full lg:w-[50%] xl:w-[48%] flex-1 lg:h-full flex items-center justify-center px-4 py-8 sm:p-10 relative bg-transparent overflow-y-auto lg:overflow-visible">
        
        {/* Outer container grouping Mascots (behind) and Card (in front) */}
        <div className="relative w-full max-w-[440px] mt-24 sm:mt-28 lg:mt-32 mb-6 lg:mb-0">
          
          {/* ── 4 SQUAD MASCOTS STANDING BEHIND THE CARD (RESPONSIVELY SCALED) ── */}
          <div className="absolute -top-[105px] sm:-top-[125px] lg:-top-[134px] left-1/2 -translate-x-1/2 z-0 pointer-events-none">
            <BrandQuadMascots reaction={mascotReaction} />
          </div>

          {/* Centered Glass Border Card (z-10 sits steady in-front of the mascots) */}
          <div
            className="relative z-10 w-full bg-white/95 backdrop-blur-xl rounded-2xl sm:rounded-[28px] p-5 sm:p-9 pt-7 sm:pt-9 border border-white/90 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.08),0_4px_20px_rgba(15,23,42,0.03)] ring-1 ring-slate-900/[0.05]"
          >
            {/* Header */}
            <div className="mb-6 text-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold mb-2.5 border border-slate-200/80 select-none">
                <portalInfo.icon size={13} className={portalInfo.iconColor} />
                <span>{portalInfo.badge}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {view === 'LOGIN' && portalInfo.title}
                {view === 'FORGOT_PASSWORD' && "Reset Password"}
                {view === 'RESET_PASSWORD' && "Verify & Set Password"}
              </h1>
              
              <p className="text-xs sm:text-sm text-slate-500 mt-2 font-normal leading-relaxed">
                {view === 'LOGIN' && portalInfo.subtitle}
                {view === 'FORGOT_PASSWORD' && "Enter your registered email to receive an OTP code."}
                {view === 'RESET_PASSWORD' && (
                  <>
                    Code sent to <span className="font-semibold text-slate-800">{resetEmail}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setView('FORGOT_PASSWORD');
                        setMascotReaction('IDLE');
                      }}
                      className="ml-1.5 text-teal-700 hover:text-teal-800 font-semibold underline underline-offset-2 cursor-pointer"
                    >
                      (Edit)
                    </button>
                  </>
                )}
              </p>
            </div>

          <AnimatePresence mode="wait">
            
            {/* ── 1. SIGN IN VIEW ── */}
            {view === 'LOGIN' && (
              <motion.div
                key="login-view"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
              >
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  {/* EMAIL */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Email address
                    </label>
                    <div className="relative">
                      <Mail
                        size={16}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                      />
                      <input
                        id="login-email"
                        type="email"
                        placeholder="name@example.com"
                        autoComplete="email"
                        {...register('email')}
                        onFocus={() => {
                          if (mascotReaction !== 'ERROR' && mascotReaction !== 'SUCCESS') {
                            setMascotReaction('EMAIL');
                          }
                        }}
                        onBlur={() => {
                          if (mascotReaction !== 'ERROR' && mascotReaction !== 'SUCCESS') {
                            setMascotReaction('IDLE');
                          }
                        }}
                        className={`w-full h-11 pl-10 pr-4 bg-slate-50/60 hover:bg-white focus:bg-white border rounded-xl text-xs sm:text-sm text-slate-800 font-medium placeholder:text-slate-400 placeholder:font-normal outline-none transition-all duration-150 focus:border-teal-600 focus:ring-3 focus:ring-teal-600/10 ${
                          errors.email ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/10' : 'border-slate-200 hover:border-slate-300'
                        }`}
                      />
                    </div>
                    {errors.email && (
                      <p className="text-rose-500 text-xs font-medium mt-1">
                        {errors.email.message}
                      </p>
                    )}
                  </div>

                  {/* PASSWORD */}
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="block text-xs font-semibold text-slate-700">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => { setView('FORGOT_PASSWORD'); setResetEmail(''); }}
                        className="text-xs font-semibold text-teal-700 hover:text-teal-800 transition-colors cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock
                        size={16}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                      />
                      <input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="••••••••"
                        autoComplete="current-password"
                        {...register('password')}
                        onFocus={() => {
                          if (mascotReaction !== 'ERROR' && mascotReaction !== 'SUCCESS') {
                            setMascotReaction(showPassword ? 'PASSWORD_VISIBLE' : 'IDLE');
                          }
                        }}
                        onBlur={() => {
                          if (mascotReaction !== 'ERROR' && mascotReaction !== 'SUCCESS') {
                            setMascotReaction('IDLE');
                          }
                        }}
                        className={`w-full h-11 pl-10 pr-10 bg-slate-50/60 hover:bg-white focus:bg-white border rounded-xl text-xs sm:text-sm text-slate-800 font-medium placeholder:text-slate-400 placeholder:font-normal outline-none transition-all duration-150 focus:border-teal-600 focus:ring-3 focus:ring-teal-600/10 ${
                          errors.password ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/10' : 'border-slate-200 hover:border-slate-300'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const nextShow = !showPassword;
                          setShowPassword(nextShow);
                          setMascotReaction(nextShow ? 'PASSWORD_VISIBLE' : 'IDLE');
                        }}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="text-rose-500 text-xs font-medium mt-1">
                        {errors.password.message}
                      </p>
                    )}
                  </div>

                  {/* REMEMBER ME */}
                  <div className="flex items-center text-xs pt-0.5">
                    <label className="flex items-center gap-2 cursor-pointer select-none text-slate-600 font-medium">
                      <input
                        type="checkbox"
                        {...register('rememberMe')}
                        className="rounded border-slate-300 text-teal-700 focus:ring-teal-600 h-3.5 w-3.5 cursor-pointer"
                      />
                      <span>Remember this device</span>
                    </label>
                  </div>

                  {/* SUBMIT BUTTON */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 mt-1 rounded-xl text-xs sm:text-sm font-semibold tracking-wide text-white active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-md disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    style={{
                      background: loading
                        ? 'rgba(0,158,134,0.6)'
                        : 'linear-gradient(135deg, #009e86 0%, #00b89a 60%, #00c9a7 100%)',
                      boxShadow: '0 4px 18px rgba(0,158,134,0.35)',
                    }}
                  >
                    {loading ? (
                      <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Sign In</span>
                        <ChevronRight size={15} />
                      </>
                    )}
                  </button>
                </form>
              </motion.div>
            )}

            {/* ── 2. FORGOT PASSWORD VIEW ── */}
            {view === 'FORGOT_PASSWORD' && (
              <motion.div
                key="forgot-view"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
              >
                <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Registered Email Address
                    </label>
                    <div className="relative">
                      <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        id="forgot-email"
                        type="email"
                        placeholder="name@example.com"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        onFocus={() => setMascotReaction('EMAIL')}
                        onBlur={() => setMascotReaction('IDLE')}
                        className="w-full h-11 pl-10 pr-4 bg-slate-50/60 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 font-medium outline-none focus:border-teal-600 focus:ring-3 focus:ring-teal-600/10 transition-all duration-150"
                        required
                        autoFocus
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-xl text-xs sm:text-sm font-semibold text-white active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                    style={{
                      background: loading
                        ? 'rgba(0,158,134,0.6)'
                        : 'linear-gradient(135deg, #009e86 0%, #00b89a 60%, #00c9a7 100%)',
                      boxShadow: '0 4px 18px rgba(0,158,134,0.35)',
                    }}
                  >
                    {loading ? (
                      <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Send Verification Code</span>
                        <ChevronRight size={15} />
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setView('LOGIN');
                      setMascotReaction('IDLE');
                    }}
                    className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors pt-1 cursor-pointer"
                  >
                    <ArrowLeft size={13} /> Back to sign in
                  </button>
                </form>
              </motion.div>
            )}

            {/* ── 3. RESET PASSWORD VIEW ── */}
            {view === 'RESET_PASSWORD' && (
              <motion.div
                key="reset-view"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
              >
                <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                  
                  {/* 6-DIGIT OTP PIN BOXES */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold text-slate-700">
                        Verification Code
                      </label>
                      <span className="text-[11px] text-slate-400 font-normal">
                        6-digit code
                      </span>
                    </div>

                    <div className="flex justify-between items-center gap-1.5 sm:gap-2">
                      {[0, 1, 2, 3, 4, 5].map((idx) => (
                        <input
                          key={idx}
                          ref={(el) => {
                            otpRefs.current[idx] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={otpDigits[idx]}
                          onChange={(e) => handleOtpDigitChange(e.target.value, idx)}
                          onKeyDown={(e) => handleOtpKeyDown(e, idx)}
                          onPaste={handleOtpPaste}
                          onFocus={() => setMascotReaction('EMAIL')}
                          onBlur={() => setMascotReaction('IDLE')}
                          className={`w-11 h-12 sm:w-12 sm:h-12 text-center text-lg font-bold font-mono text-slate-900 rounded-xl border outline-none transition-all duration-150 ${
                            otpDigits[idx]
                              ? 'bg-white border-teal-600 ring-2 ring-teal-600/10 shadow-sm'
                              : 'bg-slate-50/70 border-slate-200 hover:border-slate-300 focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/10'
                          }`}
                        />
                      ))}
                    </div>

                    {/* Resend link */}
                    <div className="flex items-center justify-between text-xs mt-2 px-0.5">
                      <span className="text-[11px] text-slate-400">Didn't get the code?</span>
                      <button
                        type="button"
                        onClick={handleResendOtp}
                        disabled={resendCooldown > 0 || loading}
                        className="text-[11px] font-semibold text-teal-700 hover:text-teal-800 disabled:text-slate-400 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
                      </button>
                    </div>
                  </div>

                  {/* NEW PASSWORD */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      New Password
                    </label>
                    <div className="relative">
                      <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        id="reset-new-password"
                        type={showNewPassword ? "text" : "password"}
                        placeholder="At least 6 characters"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        onFocus={() => setMascotReaction(showNewPassword ? 'PASSWORD_VISIBLE' : 'EMAIL')}
                        onBlur={() => setMascotReaction(showNewPassword ? 'PASSWORD_VISIBLE' : 'IDLE')}
                        className="w-full h-11 pl-10 pr-10 bg-slate-50/60 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 font-medium outline-none focus:border-teal-600 focus:ring-3 focus:ring-teal-600/10 transition-all duration-150"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = !showNewPassword;
                          setShowNewPassword(next);
                          setMascotReaction(next ? 'PASSWORD_VISIBLE' : 'IDLE');
                        }}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                      >
                        {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  {/* CONFIRM NEW PASSWORD */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-slate-700">
                        Confirm New Password
                      </label>
                      {confirmPassword.length > 0 && (
                        newPassword === confirmPassword && newPassword.length >= 6 ? (
                          <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                            <Check size={11} /> Passwords match
                          </span>
                        ) : (
                          <span className="text-[11px] text-rose-500 font-medium">
                            Passwords do not match
                          </span>
                        )
                      )}
                    </div>
                    <div className="relative">
                      <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        id="reset-confirm-password"
                        type={showNewPassword ? "text" : "password"}
                        placeholder="Re-enter your new password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        onFocus={() => setMascotReaction(showNewPassword ? 'PASSWORD_VISIBLE' : 'EMAIL')}
                        onBlur={() => setMascotReaction(showNewPassword ? 'PASSWORD_VISIBLE' : 'IDLE')}
                        className={`w-full h-11 pl-10 pr-4 bg-slate-50/60 hover:bg-white focus:bg-white border rounded-xl text-xs sm:text-sm text-slate-800 font-medium outline-none focus:ring-3 transition-all duration-150 ${
                          confirmPassword.length > 0 && newPassword !== confirmPassword
                            ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/10'
                            : 'border-slate-200 focus:border-teal-600 focus:ring-teal-600/10'
                        }`}
                        required
                      />
                    </div>
                  </div>

                  {/* SUBMIT BUTTON */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-xl text-xs sm:text-sm font-semibold text-white active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer mt-2"
                    style={{
                      background: loading
                        ? 'rgba(0,158,134,0.6)'
                        : 'linear-gradient(135deg, #009e86 0%, #00b89a 60%, #00c9a7 100%)',
                      boxShadow: '0 4px 18px rgba(0,158,134,0.35)',
                    }}
                  >
                    {loading ? (
                      <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <span>Update Password</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setView('LOGIN');
                      setMascotReaction('IDLE');
                    }}
                    className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors pt-1 cursor-pointer"
                  >
                    <ArrowLeft size={13} /> Back to sign in
                  </button>
                </form>
              </motion.div>
            )}

          </AnimatePresence>

        </div>
      </div>

    </div>

  </div>
);
};

export default LoginPage;
