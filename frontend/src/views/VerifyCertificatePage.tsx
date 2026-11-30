import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import { 
  Download, AlertTriangle, 
  ArrowLeft, CheckCircle2
} from 'lucide-react';
import { downloadFileDirectly } from '../utils/downloadHelper';

interface VerifyResponse {
  valid: boolean;
  message?: string;
  certificate_code?: string;
  certificate_type?: 'COURSE' | 'PROJECT' | 'INTERNSHIP';
  student_name?: string;
  course_title?: string;
  start_date?: string;
  end_date?: string;
  issue_date?: string;
  file_url?: string;
  institution?: string;
}

export const VerifyCertificatePage: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();

  const { data, isLoading, isError } = useQuery<VerifyResponse>({
    queryKey: ['verify-certificate', code],
    queryFn: async () => {
      if (!code) throw new Error('No certificate code provided');
      const res = await api.get(`certificates/verify/${encodeURIComponent(code)}/`);
      return res.data;
    },
    enabled: Boolean(code),
    retry: 1,
  });

  const certType = (data?.certificate_type || 'COURSE').toUpperCase();
  const isProject = certType === 'PROJECT';
  const isInternship = certType === 'INTERNSHIP';

  const templateImage = isProject
    ? '/certificates/project_completion_clean.png'
    : isInternship
    ? '/certificates/internship_completion_clean.png'
    : '/certificates/course_completion_clean.png';

  const typeLabel = isProject
    ? 'Project Completion'
    : isInternship
    ? 'Internship Completion'
    : 'Course Completion';

  const recipientName = (data?.student_name || 'STUDENT').toUpperCase();
  const certFocus = data?.course_title || 'Accredited Program';
  const startDate = data?.start_date || '27 Nov 2026';
  const endDate = data?.end_date || '27 Dec 2026';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between py-6 px-4 sm:px-8 select-none">
      
      {/* ── TOP HEADER / BRAND BAR ── */}
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between pb-6 border-b border-slate-200/70">
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-slate-950 transition-colors py-1.5 px-3 rounded-xl hover:bg-slate-200/60 cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Back to Home</span>
        </button>
      </header>

      {/* ── MAIN CONTENT ── */}
      <main className="w-full max-w-5xl mx-auto my-6 sm:my-8 space-y-8">
        {isLoading ? (
          <div className="w-full max-w-lg mx-auto bg-white rounded-3xl p-12 text-center shadow-lg border border-slate-200/80 space-y-4">
            <div className="w-10 h-10 border-3 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto" />
            <h2 className="text-base font-bold text-slate-800">Verifying Official Credential...</h2>
            <p className="text-xs text-slate-400 font-mono">Querying Hadescore registry for record verification</p>
          </div>
        ) : isError || !data?.valid ? (
          <div className="w-full max-w-lg mx-auto bg-white rounded-3xl p-8 sm:p-12 text-center shadow-xl border border-rose-200 space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto text-rose-600 shadow-2xs">
              <AlertTriangle size={28} />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-black text-slate-900 tracking-tight">Credential Not Verified</h2>
              <p className="text-xs text-slate-600 leading-relaxed max-w-sm mx-auto">
                No active or authentic certificate was found matching this verification query. This credential may be expired, revoked, or mistyped.
              </p>
            </div>
            <button
              onClick={() => navigate('/')}
              className="px-6 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 transition cursor-pointer"
            >
              Return to Hadescore Learning
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            
            {/* ── VERIFICATION STATUS BAR & ACTION ── */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 size={22} className="stroke-[2.5]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                      Officially Verified Credential
                    </h1>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200">
                      Authentic
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Conferred by <span className="font-bold text-slate-800">Hadescore Private Limited</span> • Certificate of {typeLabel}
                  </p>
                </div>
              </div>

              {/* Direct PDF Download */}
              <button
                onClick={() => downloadFileDirectly(
                  data.file_url || `/api/certificates/pdf?code=${data.certificate_code}`,
                  `${(data?.student_name || 'Certificate').trim().replace(/[^a-zA-Z0-9_-]/g, '_').toUpperCase()}${isProject ? '_Project' : isInternship ? '_Internship' : ''}.pdf`
                )}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer hover:scale-[1.01] active:scale-[0.99]"
              >
                <Download size={14} />
                <span>Download Official PDF</span>
              </button>
            </div>

            {/* ══ THE AUTHENTIC OFFICIAL CERTIFICATE SHOWCASE ══ */}
            <div className="w-full relative rounded-2xl shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)] border border-slate-300 overflow-hidden bg-white aspect-[2526/1786]">
              {/* 300 DPI Clean Official Template with 4-Color Stripe, ISO Globe, Skill India, Startup India, Real Signatures, Hadescore Rubber Stamp, AICTE, MSME */}
              <img 
                src={templateImage}
                alt="Official Certificate" 
                className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
              />

              {/* Dynamic Student Name Overlay (Positioned right above the underline) */}
              <div className="absolute left-0 right-0 top-[45%] text-center px-8 sm:px-16 pointer-events-none">
                <h2 className="font-serif font-black tracking-wider text-slate-950 uppercase text-[clamp(13px,2.6vw,30px)]">
                  {recipientName}
                </h2>
              </div>

              {/* Dynamic Paragraph Text Overlay (Positioned exactly in the paragraph zone) */}
              <div className="absolute left-[13.5%] right-[13.5%] top-[56.5%] text-center pointer-events-none text-slate-800 text-[clamp(7.5px,1.2vw,13px)] leading-[1.65]">
                {isProject ? (
                  <p>
                    has successfully completed the <strong className="font-extrabold text-slate-950">{certFocus}</strong> project at Hadescore Private Limited. During the project, the candidate demonstrated active participation, fulfilled the assigned responsibilities, and effectively applied relevant knowledge and practical skills in the respective domain.
                  </p>
                ) : isInternship ? (
                  <p>
                    has successfully completed an internship in <strong className="font-extrabold text-slate-950">{certFocus}</strong> at Hadescore Private Limited, from <strong className="font-extrabold text-slate-950">{startDate}</strong> to <strong className="font-extrabold text-slate-950">{endDate}</strong>. During the internship period, the candidate actively participated in assigned activities, completed the designated tasks, and gained practical knowledge and professional experience in the respective domain.
                  </p>
                ) : (
                  <p>
                    has successfully completed the <strong className="font-extrabold text-slate-950">{certFocus}</strong> course offered by Hadescore Private Limited, from <strong className="font-extrabold text-slate-950">{startDate}</strong> to <strong className="font-extrabold text-slate-950">{endDate}</strong>. During the course period, the candidate actively participated in the learning sessions, completed the assigned assessments and activities, and gained relevant knowledge and skills in the respective domain.
                  </p>
                )}
              </div>
            </div>

          </div>
        )}
      </main>

      {/* ── FOOTER ── */}
      <footer className="w-full max-w-5xl mx-auto pt-4 border-t border-slate-200/70 text-center">
        <p className="text-[11px] text-slate-400 font-medium">
          © 2025 Hadescore Private Limited. All official credentials are permanently verifiable.
        </p>
      </footer>
    </div>
  );
};

export default VerifyCertificatePage;
