import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import type { RootState } from '../../../store';
import api from '../../../services/api';
import { 
  Award, Download, ShieldCheck, 
  Lock, Eye, GraduationCap
} from 'lucide-react';
import { downloadFileDirectly } from '../../../utils/downloadHelper';
import { formatDisplayDate } from '../../../utils/dateTimeUtils';
import toast from 'react-hot-toast';

interface Certificate {
  id: number;
  course: number;
  course_title: string;
  certificate_code: string;
  file_url: string;
  issued_at: string;
  is_unlocked?: boolean;
}

export const CertificatesTab: React.FC = () => {
  const navigate = useNavigate();
  const { user, accessToken } = useSelector((state: RootState) => state.auth);
  const [selectedCertId, setSelectedCertId] = useState<number | null>(null);

  const studentName = (user?.first_name || user?.last_name)
    ? `${user.first_name || ''} ${user.last_name || ''}`.trim()
    : user?.name || user?.email?.split('@')[0] || 'Student';

  const { data: certificates = [] } = useQuery<Certificate[]>({
    queryKey: ['certificates'],
    enabled: Boolean(accessToken && user),
    placeholderData: (prev) => prev,
    refetchInterval: 6000,
    queryFn: async () => {
      const res = await api.get('certificates/');
      return res.data;
    }
  });

  const { data: enrolledCourses = [] } = useQuery<any[]>({
    queryKey: ['enrolled-courses-preview'],
    enabled: Boolean(accessToken && user),
    queryFn: async () => {
      const res = await api.get('courses/list/?is_mentoring_track=false');
      return res.data;
    }
  });

  // Active certificate being previewed
  const activeCertificate = certificates.find(c => c.id === selectedCertId) || certificates[0] || null;

  const handleLinkedInAdd = (cert: Certificate) => {
    const issueDate = cert.issued_at ? new Date(cert.issued_at) : new Date();
    const year = issueDate.getFullYear();
    const month = issueDate.getMonth() + 1;
    const verifyUrl = `https://hadescore.io/verify/${cert.certificate_code}`;
    const orgName = 'Hadescore Institute of Technology';
    
    const url = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(cert.course_title)}&organizationName=${encodeURIComponent(orgName)}&issueYear=${year}&issueMonth=${month}&certUrl=${encodeURIComponent(verifyUrl)}&certId=${encodeURIComponent(cert.certificate_code)}`;
    
    window.open(url, '_blank', 'noopener,noreferrer');
    toast.success('Opening LinkedIn to add verified credential! 🎓');
  };

  return (
    <div className="w-full space-y-5 pb-16 text-stone-900 animate-fade-in select-none">
      
      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-1 border-b border-stone-200/70">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-stone-100/80 border border-stone-200/60 flex items-center justify-center text-stone-700 shadow-2xs">
            <Award size={20} className="text-amber-700" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-stone-900">
              Verified Certificates & Credentials
            </h1>
            <p className="text-xs text-stone-500 font-medium">
              Official tamper-proof accreditation, cryptographic verification, and printable credentials.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {certificates.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {certificates.map((cert) => (
                <button
                  key={cert.id}
                  onClick={() => setSelectedCertId(cert.id)}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    activeCertificate?.id === cert.id
                      ? 'bg-stone-900 text-amber-50 shadow-2xs'
                      : 'bg-white/70 hover:bg-white text-stone-700 border border-stone-200/80'
                  }`}
                >
                  {cert.course_title}
                </button>
              ))}
            </div>
          )}
          <span className="px-3.5 py-1.5 rounded-full bg-amber-100/90 border border-amber-300/80 text-xs font-bold text-amber-950 shadow-2xs flex items-center gap-1.5">
            <ShieldCheck size={13} className="text-amber-800" />
            <span>{certificates.length} Accredited</span>
          </span>
        </div>
      </div>

      {/* ── CONDITIONAL DISPLAY: ONLY SHOW CERTIFICATE UPON 100% COMPLETION ── */}
      {certificates.length === 0 ? (
        <div className="w-full rounded-3xl p-8 sm:p-14 bg-white/80 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_16px_36px_-8px_rgba(120,105,90,0.09),inset_0_1px_1px_rgba(255,255,255,1)] text-center space-y-6">
          <div className="w-16 h-16 rounded-3xl bg-amber-100/90 border border-amber-300/80 text-amber-900 flex items-center justify-center mx-auto shadow-xs">
            <Lock size={28} className="text-amber-800" />
          </div>

          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-xl sm:text-2xl font-black text-stone-900 tracking-tight">
              No Certificates Earned Yet
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed font-medium">
              Course 100% complete aana udaney ungaloda official verified certificate unlock aagi inga preview and download option varum. Ella video lessons and checkpoint quizzes-ah finish pannunga!
            </p>
          </div>

          {/* Active Enrolled Courses Progress Tracker */}
          {enrolledCourses.length > 0 && (
            <div className="max-w-xl mx-auto pt-4 space-y-3 text-left">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block">
                Active Courses in Progress
              </span>
              <div className="space-y-2.5">
                {enrolledCourses.map((c: any) => {
                  const progress = Math.min(100, Math.round(c.progress || c.progress_percentage || 0));
                  return (
                    <div key={c.id} className="p-4 rounded-2xl bg-stone-50/90 border border-stone-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <h4 className="font-bold text-xs text-stone-900 truncate">{c.title}</h4>
                        <div className="w-full max-w-xs bg-stone-200/80 h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-amber-600 h-full rounded-full transition-all duration-500"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-bold text-amber-900">{progress}% Completed</span>
                      </div>
                      <button
                        onClick={() => navigate('/student/courses')}
                        className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-50 font-bold text-xs shadow-xs transition-all whitespace-nowrap cursor-pointer hover:scale-[1.02]"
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
        /* ── OFFICIAL REAL ACCREDITED CERTIFICATE (Only shown when earned) ── */
        <div className="w-full rounded-3xl p-6 sm:p-8 bg-white/80 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_16px_36px_-8px_rgba(120,105,90,0.09),inset_0_1px_1px_rgba(255,255,255,1)] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-amber-100/80 border border-amber-300/60 flex items-center justify-center text-amber-900">
                <Eye size={14} />
              </div>
              <div>
                <h2 className="text-sm font-black uppercase tracking-wider text-stone-900">
                  Official Credential Document
                </h2>
                <span className="text-[11px] text-stone-500 font-medium">
                  High-resolution cryptographic certificate sheet with tamper-proof verification seal
                </span>
              </div>
            </div>

            {activeCertificate && (
              <div className="flex items-center gap-2">
                {/* LinkedIn Official Add to Profile Button */}
                <button
                  onClick={() => handleLinkedInAdd(activeCertificate)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#0A66C2] hover:bg-[#004182] text-white font-bold text-xs shadow-sm transition-all flex items-center gap-1.5 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                  title="Add Verified Credential to your LinkedIn Profile"
                >
                  <svg className="w-3.5 h-3.5 fill-current shrink-0" viewBox="0 0 24 24">
                    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                  </svg>
                  <span>Add to LinkedIn</span>
                </button>

                {/* PDF Download */}
                <button
                  onClick={() => downloadFileDirectly(
                    activeCertificate.file_url || `/api/certificates/${activeCertificate.id}/download/`,
                    `Hadescore_Certificate_${activeCertificate.certificate_code}.pdf`
                  )}
                  className="px-4 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-50 font-bold text-xs shadow-sm transition-all flex items-center gap-1.5 cursor-pointer hover:scale-[1.01] active:scale-[0.99]"
                >
                  <Download size={13} />
                  <span>Download PDF</span>
                </button>
              </div>
            )}
          </div>

          {/* ══ REALISTIC HIGH-FIDELITY PARCHMENT CERTIFICATE SHEET ══ */}
          {activeCertificate && (
            <div className="w-full max-w-4xl mx-auto relative rounded-2xl p-6 sm:p-10 shadow-[0_20px_45px_-12px_rgba(120,105,90,0.15)] border-[2px] border-amber-800/20 overflow-hidden bg-[#faf7f2] text-stone-900">
              {/* Subtle Guilloché / Ornate Outer Border */}
              <div className="absolute inset-2 border-[1.5px] border-amber-800/30 rounded-xl pointer-events-none" />
              <div className="absolute inset-3 border-[0.5px] border-dashed border-amber-800/20 rounded-lg pointer-events-none" />

              {/* Watermark in background */}
              <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none select-none">
                <GraduationCap size={400} />
              </div>

              <div className="relative z-10 space-y-6 text-center">
                {/* Top Emblem & Institution Header */}
                <div className="space-y-1">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <img 
                      src="/logo.png?v=4" 
                      alt="Hadescore" 
                      className="h-10 w-auto object-contain"
                      onError={(e) => { (e.target as HTMLImageElement).src = '/logo.png'; }}
                    />
                  </div>
                  <p className="text-[10px] sm:text-xs font-black uppercase tracking-[0.25em] text-amber-900/80">
                    HADESCORE INSTITUTE OF TECHNOLOGY & SYSTEMS
                  </p>
                  <h3 className="text-xl sm:text-3xl font-serif font-bold tracking-tight text-stone-900 pt-1">
                    Certificate of Mastery & Completion
                  </h3>
                  <p className="text-[11px] sm:text-xs text-stone-500 font-medium italic">
                    This verified credential is officially conferred upon
                  </p>
                </div>

                {/* Recipient Name */}
                <div className="py-2">
                  <h4 className="text-2xl sm:text-4xl font-serif font-black tracking-wide text-stone-900 border-b-2 border-stone-900/20 inline-block pb-1 px-8">
                    {studentName}
                  </h4>
                </div>

                {/* Course & Completion Statement */}
                <div className="max-w-xl mx-auto space-y-1.5">
                  <p className="text-xs text-stone-600 font-normal leading-relaxed">
                    for having successfully met all rigorous academic modules, capstone checkpoints, practical assessments, and professional standards in
                  </p>
                  <h5 className="text-base sm:text-xl font-black text-amber-950 tracking-tight">
                    {activeCertificate.course_title}
                  </h5>
                </div>

                {/* Bottom Meta & Signatures Bar */}
                <div className="pt-6 border-t border-amber-900/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-left">
                  {/* Verification & Code */}
                  <div className="space-y-1 text-center sm:text-left">
                    <div className="flex items-center justify-center sm:justify-start gap-1.5 text-[10px] font-bold text-emerald-800">
                      <ShieldCheck size={13} className="text-emerald-700" />
                      <span>Tamper-proof Cryptographic Verification</span>
                    </div>
                    <p className="text-[10px] font-mono font-bold text-stone-600">
                      ID: {activeCertificate.certificate_code}
                    </p>
                    <p className="text-[9px] text-stone-500 font-medium">
                      Issued: {formatDisplayDate(activeCertificate.issued_at)}
                    </p>
                  </div>

                  {/* Gold Medallion Stamp */}
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-400 via-amber-300 to-amber-500 border-2 border-amber-200/90 shadow-md flex flex-col items-center justify-center text-center p-1 text-amber-950 font-black">
                    <Award size={18} className="text-amber-950" />
                    <span className="text-[7px] uppercase font-black tracking-tight leading-none mt-0.5">OFFICIAL SEAL</span>
                  </div>

                  {/* Signatures */}
                  <div className="flex items-center gap-6 text-center">
                    <div className="space-y-1">
                      <div className="font-serif italic text-sm font-bold text-stone-800 border-b border-stone-400 pb-0.5 px-3">
                        A. Ravindran
                      </div>
                      <span className="text-[9px] uppercase font-bold text-stone-500 tracking-wider block">
                        Program Dean
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="font-serif italic text-sm font-bold text-stone-800 border-b border-stone-400 pb-0.5 px-3">
                        M. K. Sharma
                      </div>
                      <span className="text-[9px] uppercase font-bold text-stone-500 tracking-wider block">
                        Chief Instructor
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  );
};

export default CertificatesTab;
