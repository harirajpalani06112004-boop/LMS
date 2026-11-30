import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { updateUser, logout } from '../../features/authSlice';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { 
  User, Mail, Award, Save, Loader2, KeyRound, 
  Eye, EyeOff, LogOut, ShieldCheck
} from 'lucide-react';
import { getInitials, cleanDisplayName } from '../../utils/stringUtils';
import { motion } from 'framer-motion';
import { useQuery, useQueryClient } from '@tanstack/react-query';

interface ProfileData {
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  categories: string[];
  student_type?: string;
  is_live?: boolean;
}

const StudentProfile: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleLogout = () => {
    dispatch(logout());
    localStorage.clear();
    sessionStorage.clear();
    navigate('/login');
    toast.success('Logged out successfully');
  };

  const { data: profile } = useQuery<ProfileData>({
    queryKey: ['student-profile-tab'],
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const res = await api.get('users/profile/');
      setFirstName(res.data.first_name || '');
      setLastName(res.data.last_name || '');
      return res.data;
    }
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload: any = {
        first_name: firstName,
        last_name: lastName,
      };
      if (password.trim().length >= 6) {
        payload.password = password.trim();
      } else if (password.trim().length > 0 && password.trim().length < 6) {
        toast.error('Password must be at least 6 characters');
        setSaving(false);
        return;
      }

      await api.post('users/profile/', payload);
      toast.success('Profile updated successfully!');
      dispatch(updateUser({
        first_name: firstName,
        last_name: lastName,
      }));
      
      setPassword('');
      queryClient.invalidateQueries({ queryKey: ['student-profile-tab'] });
    } catch {
      toast.error('Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const isLiveRoute = typeof window !== 'undefined' && (window.location.pathname.startsWith('/live-student') || window.location.pathname.includes('/live'));
  const isStudentLive = 
    profile?.student_type === 'LIVE' ||
    profile?.student_type === 'LIVE_CLASS' ||
    Boolean(profile?.is_live) ||
    isLiveRoute;

  return (
    <div className="w-full max-w-4xl space-y-5 animate-fade-in text-xs pb-16 select-none text-slate-900">
      
      {/* ── HEADER WITH AVATAR & LOGOUT ── */}
      <div className={`p-5 sm:p-6 rounded-3xl backdrop-blur-2xl flex items-center justify-between gap-4 ${
        isStudentLive
          ? 'bg-white/80 border-[1.5px] border-white/90 shadow-[0_8px_20px_-4px_rgba(120,105,90,0.06)]'
          : 'bg-white/92 border border-white/95 shadow-[0_8px_24px_-4px_rgba(20,60,140,0.06)]'
      }`}>
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-2xl font-black text-lg flex items-center justify-center shadow-sm ${
            isStudentLive
              ? 'bg-stone-900 text-amber-50 border border-stone-800'
              : 'bg-gradient-to-br from-[#0052FF] to-blue-700 text-white'
          }`}>
            {getInitials(cleanDisplayName(profile), 'S')}
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              {cleanDisplayName(profile)}
            </h1>
            <p className={`text-xs font-bold uppercase tracking-wider ${
              isStudentLive ? 'text-amber-700' : 'text-[#0052FF]'
            }`}>
              {isStudentLive ? 'Live Track Student' : 'Course Track Student'}
            </p>
          </div>
        </div>
        
        {/* Logout Button */}
        <button
          onClick={handleLogout}
          className="px-4 py-2 bg-white/80 hover:bg-rose-50 text-slate-700 hover:text-rose-700 font-bold border border-slate-200/80 rounded-xl flex items-center gap-2 shadow-2xs hover:border-rose-200 transition-all cursor-pointer"
          title="Sign out of your account"
        >
          <LogOut size={15} />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>

      {/* ── PROFILE FORM CARD ── */}
      <motion.div 
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className={`rounded-3xl p-6 md:p-8 backdrop-blur-2xl space-y-5 ${
          isStudentLive
            ? 'bg-white/80 border-[1.5px] border-white/90 shadow-[0_12px_28px_-6px_rgba(120,105,90,0.06)]'
            : 'bg-white/92 border border-white/95 shadow-[0_12px_28px_-6px_rgba(20,60,140,0.06)]'
        }`}
      >
        <h3 className="text-sm font-black pb-3 border-b border-slate-200/60 flex items-center gap-2 text-slate-900 uppercase tracking-wide">
          <User className={isStudentLive ? "text-amber-800" : "text-[#0052FF]"} size={16} />
          <span>Account Settings & Credentials</span>
        </h3>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">First Name</label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full h-11 px-4 rounded-2xl bg-slate-100/60 border border-slate-200/80 text-slate-900 font-semibold outline-none focus:border-blue-400 focus:bg-white transition-all shadow-inner"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Last Name</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full h-11 px-4 rounded-2xl bg-slate-100/60 border border-slate-200/80 text-slate-900 font-semibold outline-none focus:border-blue-400 focus:bg-white transition-all shadow-inner"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Email Address (Read-only)</label>
            <div className="relative">
              <Mail className="absolute left-4 top-3.5 text-slate-400" size={15} />
              <input
                type="email"
                value={profile?.email || ''}
                disabled
                className="w-full h-11 pl-11 pr-4 rounded-2xl bg-slate-100/40 border border-slate-200/50 text-slate-500 font-bold outline-none cursor-not-allowed"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Update Password (Optional)</label>
            <div className="relative">
              <KeyRound className="absolute left-4 top-3.5 text-slate-400" size={15} />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password to update"
                className="w-full h-11 pl-11 pr-11 rounded-2xl bg-slate-100/60 border border-slate-200/80 text-slate-900 font-semibold outline-none focus:border-blue-400 focus:bg-white transition-all shadow-inner"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors p-1 cursor-pointer"
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <button
              type="submit"
              disabled={saving}
              className={`px-6 h-11 font-bold rounded-2xl flex items-center gap-2 shadow-sm transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 cursor-pointer ${
                isStudentLive
                  ? 'bg-stone-900 hover:bg-stone-800 text-amber-50'
                  : 'bg-[#0052FF] hover:bg-blue-600 text-white shadow-xs shadow-blue-500/25'
              }`}
            >
              {saving ? <Loader2 className="animate-spin" size={15} /> : <Save size={15} />}
              <span>Save Profile Changes</span>
            </button>
          </div>
        </form>
      </motion.div>

      {/* ── ASSIGNED LEARNING DOMAINS ── */}
      {profile?.categories && profile.categories.length > 0 && (
        <motion.div 
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className={`rounded-3xl p-6 backdrop-blur-2xl space-y-3 ${
            isStudentLive
              ? 'bg-white/80 border-[1.5px] border-white/90 shadow-[0_8px_20px_-4px_rgba(120,105,90,0.06)]'
              : 'bg-white/92 border border-white/95 shadow-[0_8px_24px_-4px_rgba(20,60,140,0.06)]'
          }`}
        >
          <h3 className="text-sm font-black pb-2 border-b border-slate-200/60 flex items-center gap-2 text-slate-900 uppercase tracking-wide">
            <Award className={isStudentLive ? "text-amber-800" : "text-[#0052FF]"} size={16} />
            <span>Assigned Learning Domains</span>
          </h3>
          <div className="flex flex-wrap gap-2 pt-1">
            {profile.categories.map((cat) => (
              <span
                key={cat}
                className={`text-[10px] font-bold uppercase tracking-wider px-3.5 py-1 rounded-full shadow-2xs border ${
                  isStudentLive
                    ? 'bg-amber-100/90 text-amber-950 border-amber-300/80'
                    : 'bg-blue-50 text-[#0052FF] border-blue-200'
                }`}
              >
                {cat}
              </span>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default StudentProfile;
