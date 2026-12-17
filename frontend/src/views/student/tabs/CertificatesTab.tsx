import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { useNavigate, useLocation } from 'react-router-dom';
import type { RootState } from '../../../store';
import api from '../../../services/api';
import { 
  Award, Download, ShieldCheck, 
  Lock, GraduationCap
} from 'lucide-react';
import { downloadFileDirectly } from '../../../utils/downloadHelper';
import { formatDisplayDate } from '../../../utils/dateTimeUtils';
import toast from 'react-hot-toast';

interface Certificate {
  id: number;
  course?: number;
  course_title: string;
  certificate_type?: 'COURSE' | 'PROJECT' | 'INTERNSHIP';
  mode?: 'COURSE' | 'LIVE';
  title?: string;
  certificate_code: string;
  file_url: string;
  issued_at: string;
  is_unlocked?: boolean;
  student_name?: string;
  start_date?: string;
  end_date?: string;
}

interface CertificatesTabProps {
  mode?: 'COURSE' | 'LIVE';
}

export const CertificatesTab: React.FC<CertificatesTabProps> = ({ mode }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, accessToken } = useSelector((state: RootState) => state.auth);

  const targetMode: 'COURSE' | 'LIVE' = mode || (location.pathname.includes('/live') ? 'LIVE' : 'COURSE');

  const studentName = (user?.first_name || user?.last_name)
    ? `${user.first_name || ''} ${user.last_name || ''}`.trim()
    : user?.name || user?.email?.split('@')[0] || 'Student';

  const { data: certificates = [] } = useQuery<Certificate[]>({
    queryKey: ['certificates', targetMode],
    enabled: Boolean(accessToken && user),
    placeholderData: (prev) => prev,
    refetchInterval: 30000,
    queryFn: async () => {
      const res = await api.get(`certificates/?mode=${targetMode}`);
      return res.data;
    }
  });

  const { data: enrolledCourses = [] } = useQuery<any[]>({
    queryKey: ['enrolled-courses-preview', targetMode],
    enabled: Boolean(accessToken && user),
    queryFn: async () => {
      const res = await api.get(`courses/list/?is_mentoring_track=${targetMode === 'LIVE'}`);
      return res.data;
    }
  });

  const handleLinkedInAdd = (cert: Certificate) => {
    const issueDate = cert.issued_at ? new Date(cert.issued_at) : new Date();
    const year = issueDate.getFullYear();
    const month = issueDate.getMonth() + 1;
    const verifyUrl = `${window.location.origin}/verify-certificate/${cert.certificate_code}`;
    const orgName = 'Hadescore Institute of Technology';
    const certTitle = cert.title || cert.course_title || 'Accredited Program';
    
    const url = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(certTitle)}&organizationName=${encodeURIComponent(orgName)}&issueYear=${year}&issueMonth=${month}&certUrl=${encodeURIComponent(verifyUrl)}&certId=${encodeURIComponent(cert.certificate_code)}`;
    
    window.open(url, '_blank', 'noopener,noreferrer');
    toast.success('Opening LinkedIn to add verified credential!');
  };

  return (
    <div className="w-full space-y-7 pb-20 text-slate-900 animate-fade-in select-none">
      
      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-200/70">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-2xs border ${
            targetMode === 'LIVE'
              ? 'bg-amber-100/90 border-amber-300/80 text-amber-900'
              : 'bg-blue-100 border-blue-200 text-[#0052FF]'
          }`}>
            <Award size={20} className={targetMode === 'LIVE' ? 'text-amber-800' : 'text-[#0052FF]'} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                Verified Certificates & Credentials
              </h1>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                targetMode === 'LIVE'
                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                  : 'bg-blue-100 text-blue-900 border border-blue-200'
              }`}>
                {targetMode === 'LIVE' ? 'Live Track' : 'Course Track'}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              {targetMode === 'LIVE'
                ? 'Official accreditation for completed live batches, mentorship programs, and evaluated internships.'
                : 'Official tamper-proof accreditation, cryptographic verification, and printable credentials for completed courses.'}
            </p>
          </div>
        </div>

        <span className={`px-3.5 py-1.5 rounded-full text-xs font-bold shadow-2xs flex items-center gap-1.5 border ${
          targetMode === 'LIVE'
            ? 'bg-amber-100/90 border-amber-300/80 text-amber-950'
            : 'bg-blue-50 border-blue-200 text-blue-900'
        }`}>
          <ShieldCheck size={13} className={targetMode === 'LIVE' ? 'text-amber-800' : 'text-[#0052FF]'} />
          <span>{certificates.length} {targetMode === 'LIVE' ? 'Live' : 'Course'} Credential{certificates.length !== 1 ? 's' : ''}</span>
        </span>
      </div>

      {/* ── EMPTY STATE IF NO CERTIFICATES EARNED YET ── */}
      {certificates.length === 0 ? (
        <div className={`w-full rounded-3xl p-8 sm:p-14 backdrop-blur-2xl text-center space-y-6 ${
          targetMode === 'LIVE'
            ? 'bg-white/80 border-[1.5px] border-white/90 shadow-[0_16px_36px_-8px_rgba(120,105,90,0.09),inset_0_1px_1px_rgba(255,255,255,1)]'
            : 'bg-white/92 border border-white/95 shadow-[0_16px_36px_-8px_rgba(20,60,140,0.06)]'
        }`}>
          <div className={`w-16 h-16 rounded-3xl flex items-center justify-center mx-auto shadow-xs border ${
            targetMode === 'LIVE'
              ? 'bg-amber-100/90 border-amber-300/80 text-amber-900'
              : 'bg-blue-50 border-blue-200 text-[#0052FF]'
          }`}>
            <Lock size={28} className={targetMode === 'LIVE' ? 'text-amber-800' : 'text-[#0052FF]'} />
          </div>

          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              No Certificates Earned Yet
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
              Course 100% complete aana udaney ungaloda official verified certificate unlock aagi inga preview and download option varum. Ella video lessons and checkpoint quizzes-ah finish pannunga!
            </p>
          </div>

          {/* Active Enrolled Courses Progress Tracker */}
          {enrolledCourses.length > 0 && (
            <div className="max-w-xl mx-auto pt-4 space-y-3 text-left">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Active Courses in Progress
              </span>
              <div className="space-y-2.5">
                {enrolledCourses.map((c: any) => {
                  const progress = Math.min(100, Math.round(c.progress || c.progress_percentage || 0));
                  return (
                    <div key={c.id} className="p-4 rounded-2xl bg-white/80 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <h4 className="font-bold text-xs text-slate-900 truncate">{c.title}</h4>
                        <div className="w-full max-w-xs bg-slate-100 h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              targetMode === 'LIVE' ? 'bg-amber-600' : 'bg-[#0052FF]'
                            }`}
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <span className={`text-[10px] font-bold ${targetMode === 'LIVE' ? 'text-amber-900' : 'text-blue-700'}`}>{progress}% Completed</span>
                      </div>
                      <button
                        onClick={() => navigate('/student/courses')}
                        className={`px-4 py-2 rounded-xl font-bold text-xs shadow-xs transition-all whitespace-nowrap cursor-pointer hover:scale-[1.02] ${
                          targetMode === 'LIVE'
                            ? 'bg-stone-900 hover:bg-stone-800 text-amber-50'
                            : 'bg-[#0052FF] hover:bg-blue-600 text-white'
                        }`}
                      >
                        Continue Course →
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ── ONE-BY-ONE SCROLLABLE VERTICAL CERTIFICATES FEED ── */
        <div className="space-y-10">
          {certificates.map((cert) => {
            const isProject = cert.certificate_type === 'PROJECT';
            const isInternship = cert.certificate_type === 'INTERNSHIP';
            
            const themeConfig = isProject
              ? {
                  titleAccent: 'PROJECT COMPLETION',
                  colorText: 'text-blue-600 dark:text-blue-400',
                  accentGradient: 'from-blue-600 via-indigo-600 to-sky-600',
                  badgeBg: 'bg-blue-50 text-blue-800 border-blue-200',
                  badgeText: 'Project Credential',
                  iconBg: 'bg-blue-100 text-blue-600 border border-blue-200',
                  templateImage: '/certificates/project_completion_clean.png',
                }
              : isInternship
              ? {
                  titleAccent: 'INTERNSHIP COMPLETION',
                  colorText: 'text-emerald-600 dark:text-emerald-400',
                  accentGradient: 'from-emerald-500 via-green-500 to-teal-600',
                  badgeBg: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
                  badgeText: 'Internship Credential',
                  iconBg: 'bg-emerald-100 text-emerald-700 border border-emerald-300',
                  templateImage: '/certificates/internship_completion_clean.png',
                }
              : {
                  titleAccent: 'COURSE COMPLETION',
                  colorText: 'text-amber-600 dark:text-amber-400',
                  accentGradient: 'from-amber-500 via-orange-500 to-amber-600',
                  badgeBg: 'bg-amber-50 text-amber-800 border border-amber-200',
                  badgeText: 'Course Credential',
                  iconBg: 'bg-amber-100 text-amber-800 border border-amber-300',
                  templateImage: '/certificates/course_completion_clean.png',
                };

            const rawFocus = cert.title || cert.course_title || '';
            const certFocus = rawFocus.replace(/^Certificate of (Project|Course|Internship) Completion - /i, '').trim() || rawFocus || 'Accredited Program';
            const recipientName = ((cert as any).student_name || studentName || 'Student').toUpperCase();

            const certStartDate = cert.start_date
              || ((user as any)?.start_date ? formatDisplayDate((user as any).start_date) : '')
              || ((user as any)?.created_at ? formatDisplayDate((user as any).created_at) : '');
            const certEndDate = cert.end_date
              || ((user as any)?.end_date ? formatDisplayDate((user as any).end_date) : '');

            return (
              <div
                key={cert.id || cert.certificate_code}
                className={`w-full rounded-3xl p-6 sm:p-8 backdrop-blur-2xl space-y-6 ${
                  targetMode === 'LIVE'
                    ? 'bg-white/90 border-[1.5px] border-white/95 shadow-[0_16px_36px_-8px_rgba(120,105,90,0.09)]'
                    : 'bg-white/95 border border-slate-200/80 shadow-[0_16px_36px_-8px_rgba(20,60,140,0.06)]'
                }`}
              >
                {/* Certificate Card Action & Header Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold shadow-2xs ${themeConfig.iconBg}`}>
                      <Award size={18} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm sm:text-base font-black tracking-wide text-slate-900">
                          Certificate of {themeConfig.titleAccent}
                        </h2>
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${themeConfig.badgeBg}`}>
                          {themeConfig.badgeText}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                        Issued: {formatDisplayDate(cert.issued_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Add to LinkedIn Button */}
                    <button
                      onClick={() => handleLinkedInAdd(cert)}
                      className="px-3.5 py-1.5 rounded-xl bg-[#0A66C2] hover:bg-[#004182] text-white font-bold text-xs shadow-sm transition-all flex items-center gap-1.5 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                      title="Add Verified Credential to your LinkedIn Profile"
                    >
                      <svg className="w-3.5 h-3.5 fill-current shrink-0" viewBox="0 0 24 24">
                        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                      </svg>
                      <span>LinkedIn</span>
                    </button>

                    {/* PDF Download Button */}
                    <button
                      onClick={() => downloadFileDirectly(
                        cert.file_url || `/api/certificates/${cert.id}/download/`,
                        `${(cert.student_name || 'Certificate').trim().replace(/[^a-zA-Z0-9_-]/g, '_').toUpperCase()}${cert.certificate_type === 'PROJECT' ? '_Project' : cert.certificate_type === 'INTERNSHIP' ? '_Internship' : ''}.pdf`
                      )}
                      className={`px-4 py-1.5 rounded-xl font-bold text-xs shadow-sm transition-all flex items-center gap-1.5 cursor-pointer hover:scale-[1.01] active:scale-[0.99] ${
                        targetMode === 'LIVE'
                          ? 'bg-stone-900 hover:bg-stone-800 text-amber-50'
                          : 'bg-[#0052FF] hover:bg-blue-600 text-white'
                      }`}
                    >
                      <Download size={13} />
                      <span>Download PDF</span>
                    </button>
                  </div>
                </div>

                {/* ══ REAL OFFICIAL CERTIFICATE PREVIEW (100% MATCHING OFFICIAL TEMPLATE) ══ */}
                <div className="w-full max-w-4xl mx-auto relative rounded-2xl shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)] border border-slate-300 overflow-hidden bg-white aspect-[2526/1786]">
                  {/* The Authentic Template with 4-color stripe, ISO, Skill India, Hadescore Logo, Watermark, AICTE, Real Signatures, Rubber Stamp, MSME */}
                  <img 
                    src={themeConfig.templateImage}
                    alt="Official Certificate" 
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
                  />

                  {/* Dynamic Student Name Overlay (Positioned right above the underline) */}
                  <div className="absolute left-0 right-0 top-[45%] text-center px-8 sm:px-16 pointer-events-none">
                    <h3 className="font-serif font-black tracking-wider text-slate-950 uppercase text-[clamp(13px,2.6vw,30px)]">
                      {recipientName}
                    </h3>
                  </div>

                  {/* Dynamic Paragraph Text Overlay (Positioned exactly in the paragraph zone) */}
                  <div className="absolute left-[13.5%] right-[13.5%] top-[56.5%] text-center pointer-events-none text-slate-800 text-[clamp(7.5px,1.2vw,13px)] leading-[1.65]">
                    {isProject ? (
                      <p>
                        has successfully completed the <strong className="font-extrabold text-slate-950">{certFocus}</strong> project at Hadescore Private Limited. During the project, the candidate demonstrated active participation, fulfilled the assigned responsibilities, and effectively applied relevant knowledge and practical skills in the respective domain.
                      </p>
                    ) : isInternship ? (
                      <p>
                        has successfully completed an internship in <strong className="font-extrabold text-slate-950">{certFocus}</strong> at Hadescore Private Limited, from <strong className="font-extrabold text-slate-950">{certStartDate}</strong> to <strong className="font-extrabold text-slate-950">{certEndDate}</strong>. During the internship period, the candidate actively participated in assigned activities, completed the designated tasks, and gained practical knowledge and professional experience in the respective domain.
                      </p>
                    ) : (
                      <p>
                        has successfully completed the <strong className="font-extrabold text-slate-950">{certFocus}</strong> course offered by Hadescore Private Limited, from <strong className="font-extrabold text-slate-950">{certStartDate}</strong> to <strong className="font-extrabold text-slate-950">{certEndDate}</strong>. During the course period, the candidate actively participated in the learning sessions, completed the assigned assessments and activities, and gained relevant knowledge and skills in the respective domain.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};

export default CertificatesTab;
