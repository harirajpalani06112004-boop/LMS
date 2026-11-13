'use client';

import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { loginSuccess } from '../../features/authSlice';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Lock, Mail, Briefcase, ArrowLeft, Loader2, CheckCircle2 } from 'lucide-react';

// Validation Schema
const mentorLoginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
});
type MentorLoginFormValues = z.infer<typeof mentorLoginSchema>;

export const MentorLoginPage: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<MentorLoginFormValues>({
    resolver: zodResolver(mentorLoginSchema),
    defaultValues: { rememberMe: false },
  });

  const rememberMe = watch('rememberMe');

  const onSubmit = async (data: MentorLoginFormValues) => {
    try {
      setIsLoading(true);
      const response = await api.post('/auth/login/', {
        email: data.email,
        password: data.password,
      });

      if (response.data && response.data.user && response.data.user.role === 'STAFF') {
        dispatch(
          loginSuccess({
            user: response.data.user,
            access: response.data.access,
            refresh: response.data.refresh,
            loginPath: '/staff',
          })
        );

        if (data.rememberMe) {
          localStorage.setItem('rememberEmail', data.email);
        } else {
          localStorage.removeItem('rememberEmail');
        }

        toast.success(`Welcome back, ${response.data.user.first_name || 'Mentor'}!`);
        navigate('/staff');
      } else {
        toast.error('Invalid credentials. Please use a staff account.');
      }
    } catch (err: any) {
      const message = err.response?.data?.message || 'Login failed. Please try again.';
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 relative overflow-hidden px-4 sm:px-6">
      {/* Animated Background Glows */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-40 left-20 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-40 right-20 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute top-1/2 left-1/2 w-72 h-72 bg-purple-500/5 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2" />
      </div>

      {/* Main Container */}
      <div className="relative z-10 w-full max-w-md">
        {/* Back Button */}
        <button
          onClick={() => navigate('/login')}
          className="flex items-center gap-2 text-slate-400 hover:text-slate-200 text-sm font-medium mb-8 transition-colors cursor-pointer group"
        >
          <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
          <span>Back to Login</span>
        </button>

        {/* Glass Card Container */}
        <div className="rounded-3xl bg-slate-900/40 backdrop-blur-2xl border border-slate-700/50 shadow-2xl p-8 sm:p-10 space-y-8">
          {/* Header */}
          <div className="space-y-3 text-center">
            <div className="flex justify-center">
              <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 backdrop-blur-xl">
                <Briefcase size={32} className="text-indigo-400" />
              </div>
            </div>

            <div>
              <h1 className="text-3xl font-black text-white tracking-tight">
                Staff Portal
              </h1>
              <p className="text-sm text-slate-400 mt-2 leading-relaxed">
                Sign in to manage courses, evaluate submissions, and coordinate live sessions.
              </p>
            </div>

            {/* Badge */}
            <div className="pt-2">
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-bold uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                Mentor & Staff Workspace
              </span>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {/* Email Field */}
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                Email Address
              </label>
              <div className="relative">
                <Mail
                  size={16}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                />
                <input
                  {...register('email')}
                  type="email"
                  placeholder="mentor@hadescore.com"
                  className="w-full h-12 pl-11 pr-4 rounded-2xl bg-slate-800/50 border border-slate-700/50 text-white placeholder-slate-500 text-sm font-medium outline-none focus:border-indigo-500/50 focus:bg-slate-800 transition-all shadow-inner"
                />
              </div>
              {errors.email && (
                <p className="text-xs text-red-400 font-medium flex items-center gap-1">
                  <span className="w-1 h-1 rounded-full bg-red-400" />
                  {errors.email.message}
                </p>
              )}
            </div>

            {/* Password Field */}
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                Password
              </label>
              <div className="relative">
                <Lock
                  size={16}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                />
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="w-full h-12 pl-11 pr-11 rounded-2xl bg-slate-800/50 border border-slate-700/50 text-white placeholder-slate-500 text-sm font-medium outline-none focus:border-indigo-500/50 focus:bg-slate-800 transition-all shadow-inner"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-red-400 font-medium flex items-center gap-1">
                  <span className="w-1 h-1 rounded-full bg-red-400" />
                  {errors.password.message}
                </p>
              )}
            </div>

            {/* Remember & Forgot */}
            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 cursor-pointer group">
                <input
                  {...register('rememberMe')}
                  type="checkbox"
                  className="w-4 h-4 rounded-lg bg-slate-800 border border-slate-700 checked:bg-indigo-500 checked:border-indigo-500 cursor-pointer"
                />
                <span className="text-xs text-slate-400 group-hover:text-slate-300 transition-colors">
                  Remember me
                </span>
              </label>
              <a
                href="#forgot"
                className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold transition-colors"
              >
                Forgot password?
              </a>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 mt-6 rounded-2xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-bold text-sm uppercase tracking-wider shadow-lg shadow-indigo-500/20 hover:shadow-indigo-500/40 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-slate-700/50" />
            <span className="text-xs text-slate-500 font-medium">OR</span>
            <div className="flex-1 h-px bg-slate-700/50" />
          </div>

          {/* Alt Login Options */}
          <div className="space-y-2">
            <button
              onClick={() => navigate('/login')}
              className="w-full h-11 rounded-2xl bg-slate-800/30 border border-slate-700/50 hover:bg-slate-800/50 text-slate-300 hover:text-white font-semibold text-sm transition-all cursor-pointer"
            >
              Student Portal
            </button>
            <button
              onClick={() => navigate('/login')}
              className="w-full h-11 rounded-2xl bg-slate-800/30 border border-slate-700/50 hover:bg-slate-800/50 text-slate-300 hover:text-white font-semibold text-sm transition-all cursor-pointer"
            >
              Admin Panel
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center space-y-2">
          <p className="text-xs text-slate-500">
            Don't have an account? <span className="text-slate-400">Contact your administrator</span>
          </p>
          <p className="text-[10px] text-slate-600">
            © 2024 HADESCORE. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
};

export default MentorLoginPage;
