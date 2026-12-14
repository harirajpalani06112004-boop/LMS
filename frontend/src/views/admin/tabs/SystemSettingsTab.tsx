import React, { useState, useRef } from 'react';
import { useSelector } from 'react-redux';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api';
import { uploadFileToCloud } from '../../../utils/uploadHelper';
import toast from 'react-hot-toast';
import type { RootState } from '../../../store';
import { setCachedBranding } from '../../../hooks/useBranding';
import { 
  Save, Globe, ShieldCheck, ShieldAlert, Upload, 
  RotateCcw, CheckCircle, LogIn, LayoutGrid, GraduationCap
} from 'lucide-react';

const ROOT_EMAILS = [
  'hadescore.apex.technologies@gmail.com',
  'harirajhadescoretech@gmail.com',
];

export const SystemSettingsTab: React.FC = () => {
  const { user } = useSelector((state: RootState) => state.auth);
  const isRoot = user?.role === 'SUPER_ADMIN' && ROOT_EMAILS.includes(user?.email?.toLowerCase().trim() || '');
  const queryClient = useQueryClient();

  // Branding states
  const [title, setTitle] = useState('HADESCORE');
  const [subtitle, setSubtitle] = useState('Learn • Build • Grow');
  const [logoUrl, setLogoUrl] = useState('/logo.png?v=4');
  const [primaryColor, setPrimaryColor] = useState('#009e86');
  const [selectedFileName, setSelectedFileName] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [previewTab, setPreviewTab] = useState<'LOGIN' | 'SIDEBAR' | 'STUDENT'>('LOGIN');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch Settings
  const { isLoading } = useQuery({
    queryKey: ['admin-system-settings'],
    queryFn: async () => {
      const res = await api.get('core/settings/');
      const list = res.data || [];

      const findVal = (key: string) => list.find((s: any) => s.key === key)?.value;

      if (findVal('branding_title')) setTitle(findVal('branding_title')!);
      if (findVal('branding_subtitle')) setSubtitle(findVal('branding_subtitle')!);
      if (findVal('logo_url')) setLogoUrl(findVal('logo_url')!);
      if (findVal('primary_color')) setPrimaryColor(findVal('primary_color')!);

      return list;
    },
    enabled: isRoot,
  });

  // Handle Logo Upload File Selection
  const handleLogoFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file (PNG, JPG, SVG, WebP)');
      return;
    }
    setSelectedFileName(file.name);
    const toastId = toast.loading(`Uploading logo "${file.name}"...`);
    try {
      const res = await uploadFileToCloud(file, { folder: 'branding' });
      const cloudUrl = res.cloud_url || res.file_url || res.url;
      if (cloudUrl) {
        setLogoUrl(cloudUrl);
        toast.success(`Logo "${file.name}" uploaded. Click Save to apply.`, { id: toastId });
        return;
      }
      throw new Error('Missing uploaded logo URL');
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setLogoUrl(reader.result);
          toast.success(`Logo "${file.name}" loaded into preview. Click Save to apply.`, { id: toastId });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleLogoFile(file);
  };

  const handleResetDefaultLogo = () => {
    setLogoUrl('/logo.png?v=4');
    setSelectedFileName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    toast.success('Reset to default Hadescore logo');
  };

  // Save Settings Mutation
  const saveSettingsMutation = useMutation({
    mutationFn: async () => {
      await api.post('core/settings/branding/', {
        title: title.trim(),
        subtitle: subtitle.trim(),
        logo_url: logoUrl,
        primary_color: primaryColor,
      });
    },
    onSuccess: () => {
      // Immediately update local branding and notify all components in real-time
      setCachedBranding({
        title: title.trim(),
        subtitle: subtitle.trim(),
        logo_url: logoUrl,
        primary_color: primaryColor,
      });
      queryClient.invalidateQueries({ queryKey: ['admin-system-settings'] });
      toast.success('Platform Name & Brand Logo saved successfully!');
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to save settings.');
    },
  });

  // Guard: If not root super admin, restrict access completely
  if (!isRoot) {
    return (
      <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl max-w-lg mx-auto mt-16 space-y-4 animate-fade-in">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto">
          <ShieldAlert size={32} />
        </div>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">Settings Access Restricted</h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          Platform Settings and Branding customization are strictly reserved for the Root Super Admin (<span className="font-semibold text-teal-700 dark:text-teal-400 font-mono">hadescore.apex.technologies@gmail.com</span>).
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-xs max-w-4xl animate-fade-in pb-12">
      {/* Page Title & Super Admin Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">System & Brand Settings</h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-1">
            Customize platform branding, platform title, and upload company logo.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 text-xs font-semibold self-start sm:self-center">
          <ShieldCheck size={14} className="text-emerald-600" />
          <span>Root Super Admin Mode</span>
        </div>
      </div>

      <form 
        onSubmit={(e) => { 
          e.preventDefault(); 
          saveSettingsMutation.mutate(); 
        }}
        className="space-y-6"
      >
        {/* ── CARD 1: BRANDING & LOGO UPLOAD ── */}
        <div className="p-6 bg-white rounded-2xl border border-slate-200/90 shadow-sm space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
              <Globe size={16} className="text-teal-600" />
              <span>Platform Brand Identity & Logo</span>
            </h3>
            <span className="text-[11px] font-medium text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full border border-teal-200/60">
              Live Real-time Sync
            </span>
          </div>

          {/* REAL-TIME MULTI-SURFACE PREVIEW */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Live Global Brand Preview
              </label>
              {/* Preview Surface Tabs */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setPreviewTab('LOGIN')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer ${
                    previewTab === 'LOGIN'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <LogIn className="w-3 h-3 text-teal-600" />
                  <span>Login Page View</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('SIDEBAR')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer ${
                    previewTab === 'SIDEBAR'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <LayoutGrid className="w-3 h-3 text-teal-600" />
                  <span>Sidebar Header View</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('STUDENT')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer ${
                    previewTab === 'STUDENT'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <GraduationCap className="w-3.5 h-3.5 text-teal-600" />
                  <span>Student Header View</span>
                </button>
              </div>
            </div>

            {/* PREVIEW CONTAINER */}
            {previewTab === 'LOGIN' && (
              <div className="p-4 sm:p-5 rounded-2xl bg-[#f8fafc] border border-slate-200 shadow-inner flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img
                    src={logoUrl || '/logo.png?v=4'}
                    alt="Login Preview"
                    className="h-10 sm:h-12 w-auto object-contain drop-shadow-sm"
                    onError={(e) => { (e.target as HTMLImageElement).src = '/logo.png?v=4'; }}
                  />
                  <div className="flex flex-col justify-center">
                    <span className="font-display font-black text-lg sm:text-xl tracking-wider uppercase text-slate-900 leading-tight">
                      {title || 'HADESCORE'}
                    </span>
                    <span className="text-[11px] sm:text-xs font-semibold text-[#009e86] tracking-tight mt-0.5">
                      {subtitle || 'Learn • Build • Grow'}
                    </span>
                  </div>
                </div>
                <div className="hidden sm:flex items-center gap-2">
                  <span className="text-[10px] font-extrabold px-3 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                    Live on /login
                  </span>
                </div>
              </div>
            )}

            {previewTab === 'SIDEBAR' && (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#032a32] to-[#054350] border border-teal-700/50 text-white shadow-md flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-1 rounded-lg bg-white/10 border border-white/20 shadow-sm shrink-0 flex items-center justify-center h-10 w-10 overflow-hidden">
                    <img 
                      src={logoUrl || '/logo.png?v=4'} 
                      alt="Sidebar Preview" 
                      className="h-8 w-8 object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.3)]"
                      onError={(e) => { (e.target as HTMLImageElement).src = '/logo.png?v=4'; }}
                    />
                  </div>
                  <div>
                    <h4 className="font-display font-black text-sm tracking-wider uppercase text-white leading-tight">
                      {title || 'HADESCORE'}
                    </h4>
                    <p className="text-[10px] font-semibold text-teal-300/90 tracking-wide mt-0.5">
                      {subtitle || 'Learn • Build • Grow'}
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-400/20 text-teal-200 border border-teal-400/30">
                  Admin & Staff Sidebar Dock
                </span>
              </div>
            )}

            {previewTab === 'STUDENT' && (
              <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img 
                    src={logoUrl || '/logo.png?v=4'} 
                    alt="Student Preview" 
                    className="h-9 w-auto object-contain drop-shadow-sm"
                    onError={(e) => { (e.target as HTMLImageElement).src = '/logo.png?v=4'; }}
                  />
                  <div className="flex flex-col justify-center">
                    <div className="flex items-center gap-2">
                      <span className="text-stone-900 font-black text-sm tracking-wider uppercase leading-none">
                        {title || 'HADESCORE'}
                      </span>
                      <span className="text-[8px] text-amber-950 font-black px-1.5 py-0.5 rounded-full bg-amber-100/90 border border-amber-300/80 leading-none">
                        STUDENT
                      </span>
                    </div>
                    <span className="text-[9px] text-stone-500 font-semibold tracking-tight mt-0.5">
                      {subtitle || 'Learn • Build • Grow'}
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
                  Student Dashboard Navbar
                </span>
              </div>
            )}
          </div>

          {/* NAME & SUBTITLE INPUTS */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Platform / Company Name *
              </label>
              <input 
                type="text" 
                value={title} 
                onChange={(e) => setTitle(e.target.value)} 
                required 
                placeholder="e.g. HADESCORE or Hadescore Academy" 
                className="w-full h-10 px-3.5 bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 rounded-xl font-bold text-slate-800 text-xs transition-all outline-none" 
              />
              <span className="text-[10px] text-slate-400 mt-1 block">Displayed across entire platform: Login page, sidebars, headers, and browser document title.</span>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Brand Tagline / Subtitle *
              </label>
              <input 
                type="text" 
                value={subtitle} 
                onChange={(e) => setSubtitle(e.target.value)} 
                required 
                placeholder="e.g. Learn • Build • Grow" 
                className="w-full h-10 px-3.5 bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 rounded-xl font-medium text-slate-800 text-xs transition-all outline-none" 
              />
              <span className="text-[10px] text-slate-400 mt-1 block">Displayed directly beneath the platform title on the Login screen, Student navbar, and Sidebars.</span>
            </div>
          </div>

          {/* DEDICATED LOGO UPLOAD AREA */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Upload Custom Logo Image
              </label>
              {logoUrl !== '/logo.png?v=4' && (
                <button
                  type="button"
                  onClick={handleResetDefaultLogo}
                  className="text-[11px] text-slate-500 hover:text-teal-700 font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <RotateCcw size={12} />
                  <span>Reset to Default Logo</span>
                </button>
              )}
            </div>

            {/* Drag & Drop Upload Container */}
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`
                relative border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200
                ${isDragging 
                  ? 'border-teal-500 bg-teal-50/60 scale-[1.01]' 
                  : 'border-slate-300 hover:border-teal-500 hover:bg-slate-50/70 bg-slate-50/40'}
              `}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleLogoFile(file);
                }}
                className="hidden"
              />

              <div className="p-3 rounded-2xl bg-teal-500/10 text-teal-700 mb-2">
                <Upload size={22} />
              </div>

              <p className="text-xs font-bold text-slate-800">
                Click to browse or drag & drop logo image here
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Supports PNG, SVG, JPG, WebP (Unlimited size). Transparent background recommended.
              </p>

              {selectedFileName && (
                <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                  <CheckCircle size={13} className="text-emerald-600" />
                  <span>Selected: {selectedFileName}</span>
                </div>
              )}
            </div>

            {/* Direct Image URL input as alternative */}
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Or specify external image URL
              </label>
              <input 
                type="text" 
                value={logoUrl.startsWith('data:') ? '' : logoUrl} 
                onChange={(e) => {
                  setLogoUrl(e.target.value || '/logo.png?v=4');
                  setSelectedFileName('');
                }} 
                placeholder="https://yourdomain.com/brand-logo.png" 
                className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px] text-slate-700 outline-none focus:border-teal-500" 
              />
            </div>
          </div>
        </div>

        {/* ── SAVE BUTTON ── */}
        <button 
          type="submit" 
          disabled={saveSettingsMutation.isPending} 
          className="w-full py-3.5 bg-[#009e86] hover:bg-[#008975] text-white font-extrabold rounded-xl shadow-lg shadow-teal-900/15 flex items-center justify-center gap-2 text-sm transition-all active:scale-[0.99] cursor-pointer"
        >
          <Save size={16} />
          <span>{saveSettingsMutation.isPending ? 'Saving Platform Changes...' : 'Save All Brand & Platform Changes'}</span>
        </button>
      </form>
    </div>
  );
};

export default SystemSettingsTab;
