'use client';

import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Home, Search, AlertCircle, Zap, LayoutDashboard, BookOpen, MessageSquare } from 'lucide-react';

export default function NotFoundPage() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 relative overflow-hidden px-4 sm:px-6">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 bg-cyan-500/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute top-1/2 left-1/2 w-80 h-80 bg-purple-500/5 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2" />
      </div>

      {/* Content */}
      <div className="relative z-10 max-w-2xl mx-auto text-center space-y-8">
        {/* 404 Display */}
        <div className="space-y-4">
          <div className="flex items-center justify-center">
            <div className="text-9xl sm:text-[150px] font-black bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-600 bg-clip-text text-transparent leading-none">
              404
            </div>
          </div>

          {/* Error Icon */}
          <div className="flex justify-center">
            <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 backdrop-blur-xl">
              <AlertCircle size={48} className="text-red-500" />
            </div>
          </div>
        </div>

        {/* Error Message */}
        <div className="space-y-3">
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            Page Not Found
          </h1>
          <p className="text-lg sm:text-xl text-slate-400 leading-relaxed max-w-lg mx-auto">
            The page you're looking for doesn't exist or has been moved. Don't worry, we'll help you find your way back!
          </p>
        </div>

        {/* Attempted URL Display */}
        <div className="p-4 rounded-2xl bg-slate-800/50 border border-slate-700/50 backdrop-blur-xl">
          <p className="text-xs text-slate-500 font-medium mb-2">ATTEMPTED URL:</p>
          <p className="text-sm text-cyan-400 font-mono truncate break-all">
            {location.pathname}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm sm:text-base border border-slate-700 transition-all hover:border-slate-600 cursor-pointer w-full sm:w-auto"
          >
            <ArrowLeft size={18} />
            <span>Go Back</span>
          </button>

          <button
            onClick={() => navigate('/login')}
            className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white font-bold text-sm sm:text-base shadow-lg shadow-cyan-500/20 transition-all active:scale-95 cursor-pointer w-full sm:w-auto"
          >
            <Home size={18} />
            <span>Go to Home</span>
          </button>
        </div>

        {/* Helpful Links */}
        <div className="pt-8 border-t border-slate-700/50">
          <p className="text-xs text-slate-500 font-medium mb-4">QUICK LINKS:</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: 'Dashboard', path: '/student', icon: LayoutDashboard },
              { label: 'Courses', path: '/student/courses', icon: BookOpen },
              { label: 'Support', path: '/student/forum', icon: MessageSquare },
            ].map((link) => {
              const IconComp = link.icon;
              return (
                <button
                  key={link.path}
                  onClick={() => navigate(link.path)}
                  className="flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl bg-slate-800/40 border border-slate-700/40 hover:bg-slate-700/50 hover:border-cyan-500/40 text-slate-300 hover:text-white text-xs font-semibold transition-all cursor-pointer group"
                >
                  <IconComp size={20} className="text-cyan-400 group-hover:scale-110 transition-transform" />
                  <p>{link.label}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer Note */}
        <div className="pt-8 text-xs text-slate-600">
          <p>
            If you think this is an error, please <span className="text-cyan-400">contact support</span> with the URL above.
          </p>
        </div>
      </div>

      {/* Corner Decoration */}
      <div className="absolute top-8 right-8 text-cyan-500/20 pointer-events-none hidden lg:block">
        <Zap size={64} />
      </div>
    </div>
  );
}
