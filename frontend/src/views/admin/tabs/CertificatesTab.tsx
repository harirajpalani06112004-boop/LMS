import React, { useState, useMemo, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import { 
  Award, Trash2, X, Download, Search, Loader2, 
  AlertTriangle, CheckCircle2, RefreshCw, Mail,
  GraduationCap, Briefcase, Layers, Copy, Check,
  Users, ArrowLeft, Calendar, ShieldCheck
} from 'lucide-react';
import { downloadFileDirectly } from '../../../utils/downloadHelper';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDisplayDate } from '../../../utils/dateTimeUtils';

interface Certificate {
  id: number;
  student_email: string;
  student_name: string;
  course_title: string;
  certificate_code: string;
  certificate_type?: 'COURSE' | 'PROJECT' | 'INTERNSHIP';
  mode?: 'COURSE' | 'LIVE';
  student_type?: string;
  title?: string;
  issued_at: string;
  file_url?: string;
  is_issued: boolean;
  progress?: number;
}

interface StudentCredentialGroup {
  key: string;
  student_name: string;
  student_email: string;
  certificates: Certificate[];
  coursesCount: number;
  projectsCount: number;
  internshipsCount: number;
  latestIssuedAt?: string;
}

interface CertificatesTabProps {
  mode?: 'COURSE' | 'LIVE';
}

export const CertificatesTab: React.FC<CertificatesTabProps> = ({ mode }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Mode isolation: detect whether COURSE or LIVE
  const detectedMode = mode || (location.pathname.includes('/live') ? 'LIVE' : 'COURSE');
  const [activeMode, setActiveMode] = useState<'COURSE' | 'LIVE'>(detectedMode);

  useEffect(() => {
    if (mode) setActiveMode(mode);
    else if (location.pathname.includes('/live')) setActiveMode('LIVE');
    else setActiveMode('COURSE');
  }, [mode, location.pathname]);

  const handleTrackSwitch = (targetTrack: 'COURSE' | 'LIVE') => {
    setActiveMode(targetTrack);
    setSelectedStudentKey(null);
    setSearch('');
    if (location.pathname.includes('/admin/')) {
      navigate(targetTrack === 'LIVE' ? '/admin/live/certificates' : '/admin/course/certificates');
    }
  };

  const [search, setSearch] = useState('');
  const [selectedStudentKey, setSelectedStudentKey] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<Certificate | null>(null);
  const [resendingId, setResendingId] = useState<number | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Fetch only certificates earned by students for the active mode
  const { data: certificates = [], isLoading, refetch } = useQuery<Certificate[]>({
    queryKey: ['certificates-list', activeMode],
    queryFn: async () => {
      const res = await api.get(`certificates/?mode=${activeMode}`);
      return res.data;
    },
    refetchInterval: 30000,
  });

  // Resend Certificate Email Mutation
  const handleResendEmail = async (cert: Certificate) => {
    try {
      setResendingId(cert.id);
      await api.post(`certificates/${cert.id}/resend-email/`);
      toast.success(`Certificate email dispatched to ${cert.student_name || cert.student_email}!`);
    } catch {
      toast.error('Failed to resend certificate email.');
    } finally {
      setResendingId(null);
    }
  };

  // Copy Credential Code
  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast.success(`Copied ${code} to clipboard!`);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Revoke Certificate Mutation
  const revokeCertificateMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`certificates/${id}/`);
    },
    onMutate: async (id: number) => {
      await queryClient.cancelQueries({ queryKey: ['certificates-list', activeMode] });
      const previousCerts = queryClient.getQueryData<Certificate[]>(['certificates-list', activeMode]);
      if (previousCerts) {
        queryClient.setQueryData<Certificate[]>(
          ['certificates-list', activeMode],
          previousCerts.filter(c => c.id !== id)
        );
      }
      return { previousCerts };
    },
    onError: (_err, _id, context) => {
      if (context?.previousCerts) {
        queryClient.setQueryData(['certificates-list', activeMode], context.previousCerts);
      }
      toast.error('Failed to revoke certificate.');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['certificates-list', activeMode] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      toast.success('Certificate credentials revoked.');
    }
  });

  // Initials generator
  const getInitials = (name: string) => {
    if (!name) return 'ST';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  // 1. Group certificates by student (strict mode isolated)
  const studentMap = useMemo(() => {
    const map = new Map<string, StudentCredentialGroup>();

    for (const cert of certificates) {
      const isLiveStudent = cert.student_type === 'LIVE' || cert.student_type === 'LIVE_CLASS';

      // Strict student mode isolation:
      // 1. In COURSE mode: ONLY Course students AND Course certificates
      if (activeMode === 'COURSE') {
        if (isLiveStudent || cert.mode !== 'COURSE') {
          continue;
        }
      }
      // 2. In LIVE mode: ONLY Live students AND Live certificates
      if (activeMode === 'LIVE') {
        if (!isLiveStudent || cert.mode !== 'LIVE') {
          continue;
        }
      }

      const email = cert.student_email?.trim() || '';
      const name = cert.student_name?.trim() || 'Student';
      const key = (email || name).toLowerCase();

      if (!map.has(key)) {
        map.set(key, {
          key,
          student_name: name,
          student_email: email,
          certificates: [],
          coursesCount: 0,
          projectsCount: 0,
          internshipsCount: 0,
          latestIssuedAt: cert.issued_at,
        });
      }

      const grp = map.get(key)!;
      grp.certificates.push(cert);
      
      const type = cert.certificate_type || 'COURSE';
      if (type === 'PROJECT') grp.projectsCount++;
      else if (type === 'INTERNSHIP') grp.internshipsCount++;
      else grp.coursesCount++;

      if (cert.issued_at && (!grp.latestIssuedAt || new Date(cert.issued_at) > new Date(grp.latestIssuedAt))) {
        grp.latestIssuedAt = cert.issued_at;
      }
    }

    return map;
  }, [certificates, activeMode]);

  const studentsList = useMemo(() => {
    return Array.from(studentMap.values()).sort((a, b) => {
      const timeA = a.latestIssuedAt ? new Date(a.latestIssuedAt).getTime() : 0;
      const timeB = b.latestIssuedAt ? new Date(b.latestIssuedAt).getTime() : 0;
      return timeB - timeA;
    });
  }, [studentMap]);

  // Selected student data for detail ("ulla pona") view
  const selectedStudentData = selectedStudentKey ? studentMap.get(selectedStudentKey) || null : null;

  // Filter student roster vs student certificates
  const filteredStudents = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return studentsList;
    return studentsList.filter(stu =>
      stu.student_name.toLowerCase().includes(q) ||
      stu.student_email.toLowerCase().includes(q)
    );
  }, [studentsList, search]);

  const filteredCertsForStudent = useMemo(() => {
    if (!selectedStudentData) return [];
    const q = search.toLowerCase().trim();
    if (!q) return selectedStudentData.certificates;
    return selectedStudentData.certificates.filter(cert =>
      cert.course_title?.toLowerCase().includes(q) ||
      cert.certificate_code?.toLowerCase().includes(q) ||
      cert.title?.toLowerCase().includes(q)
    );
  }, [selectedStudentData, search]);

  // Global counts for metrics
  const totalEarnedCerts = studentsList.reduce((acc, s) => acc + s.certificates.length, 0);
  const uniqueGraduates = studentsList.length;
  const uniqueCourses = new Set(
    studentsList.flatMap(s => s.certificates.map(c => c.course_title))
  ).size;

  return (
    <div className="space-y-6 text-xs animate-fade-in pb-12">
      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Certificate Management
            </h1>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
              activeMode === 'LIVE'
                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20'
                : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-500/20'
            }`}>
              {activeMode === 'LIVE' ? 'Live Track (Mentorship & Internship)' : 'Course Track (Self-Paced)'}
            </span>
          </div>
          <p className="text-muted-foreground text-xs sm:text-sm mt-1">
            {activeMode === 'LIVE'
              ? 'Click any student to view their verified live mentorship, project, and industrial internship credentials.'
              : 'Click any student to view their verified course completion and capstone project credentials.'}
          </p>
        </div>

        {/* Track Switcher & Refresh Button */}
        <div className="flex items-center gap-2 self-stretch sm:self-auto justify-between sm:justify-end">
          <div className="flex items-center bg-muted/60 p-1 rounded-xl border border-border/80">
            <button
              type="button"
              onClick={() => handleTrackSwitch('COURSE')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeMode === 'COURSE'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Course Track
            </button>
            <button
              type="button"
              onClick={() => handleTrackSwitch('LIVE')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeMode === 'LIVE'
                  ? 'bg-background text-amber-700 dark:text-amber-400 shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Live Track
            </button>
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            className="flex items-center gap-1.5 px-3 py-2 bg-muted hover:bg-muted/80 text-foreground font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-2xs"
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* ── METRICS ROW (When on main roster) ── */}
      {!selectedStudentData && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="p-4 bg-card border border-border/80 rounded-2xl flex items-center gap-3.5 shadow-xs">
            <div className="p-3 bg-emerald-500/10 text-emerald-600 rounded-xl">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">
                {activeMode === 'LIVE' ? 'Live Credentials Earned' : 'Course Credentials Earned'}
              </p>
              <h3 className="text-2xl font-black text-foreground mt-0.5">{totalEarnedCerts}</h3>
            </div>
          </div>

          <div className="p-4 bg-card border border-border/80 rounded-2xl flex items-center gap-3.5 shadow-xs">
            <div className="p-3 bg-primary/10 text-primary rounded-xl">
              <Users size={20} />
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Certified Students</p>
              <h3 className="text-2xl font-black text-foreground mt-0.5">{uniqueGraduates}</h3>
            </div>
          </div>

          <div className="p-4 bg-card border border-border/80 rounded-2xl flex items-center gap-3.5 shadow-xs">
            <div className="p-3 bg-amber-500/10 text-amber-600 rounded-xl">
              <Award size={20} />
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">
                {activeMode === 'LIVE' ? 'Live Programs & Internships' : 'Accredited Courses'}
              </p>
              <h3 className="text-2xl font-black text-foreground mt-0.5">{uniqueCourses}</h3>
            </div>
          </div>
        </div>
      )}

      {/* ── FILTER & SEARCH BAR (QUIZ STYLE) ── */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-card border border-border/70 p-4 rounded-2xl shadow-xs">
        <span className="font-bold text-muted-foreground block text-xs">
          {selectedStudentData
            ? `Student: ${selectedStudentData.student_name} (${filteredCertsForStudent.length} certificate${filteredCertsForStudent.length !== 1 ? 's' : ''} issued)`
            : `Total Students: ${filteredStudents.length} with earned credentials`}
        </span>

        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" size={14} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              selectedStudentData
                ? "Search course title, program or credential code..."
                : "Search student by name or email..."
            }
            className="w-full h-10 pl-10 pr-4 bg-muted/30 border border-border rounded-xl outline-none focus:border-primary/50 text-xs font-semibold placeholder-muted-foreground/70 transition shadow-2xs"
          />
        </div>
      </div>

      {/* ── CONDITIONAL VIEW: DETAIL ("ULLA PONA") VIEW vs STUDENT ROSTER (QUIZ STYLE) ── */}
      {selectedStudentData ? (
        /* ══════════════════════════════════════════════════════════════════════
           2. DETAIL VIEW: ULLA PONA SCREEN (QUIZ SUBMISSIONS STYLE)
           ══════════════════════════════════════════════════════════════════════ */
        <div className="space-y-4">
          {/* Back Navigation Bar */}
          <div className="flex items-center justify-between gap-3">
            <button
              onClick={() => { setSelectedStudentKey(null); setSearch(''); }}
              className="flex items-center gap-1.5 text-primary font-bold hover:underline cursor-pointer text-xs"
            >
              <ArrowLeft size={14} />
              <span>Back to Student Roster</span>
            </button>
          </div>

          {/* Student Profile Banner */}
          <div className="p-5 bg-card border border-border/80 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className={`h-12 w-12 rounded-2xl flex items-center justify-center font-black text-base shadow-xs shrink-0 ${
                activeMode === 'LIVE'
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                  : 'bg-primary/15 text-primary border border-primary/30'
              }`}>
                {getInitials(selectedStudentData.student_name)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-extrabold text-base text-foreground truncate">
                    {selectedStudentData.student_name}
                  </h3>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                    activeMode === 'LIVE'
                      ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20'
                      : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-500/20'
                  }`}>
                    {activeMode === 'LIVE' ? 'Live Mentee' : 'Course Student'}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground font-mono mt-0.5 truncate">
                  {selectedStudentData.student_email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 shadow-2xs">
                <ShieldCheck size={13} className="text-emerald-600 shrink-0" />
                <span>{selectedStudentData.certificates.length} {selectedStudentData.certificates.length === 1 ? 'Credential Issued' : 'Credentials Issued'}</span>
              </span>
            </div>
          </div>

          {/* Certificates List Inside this Student */}
          <div className="space-y-3">
            {filteredCertsForStudent.map(cert => {
              const isProject = cert.certificate_type === 'PROJECT';
              const isInternship = cert.certificate_type === 'INTERNSHIP';
              
              const badgeConfig = isProject
                ? {
                    label: activeMode === 'LIVE' ? 'Live Project Completion' : 'Capstone Project Completion',
                    icon: Layers,
                    color: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
                    iconBg: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
                  }
                : isInternship
                ? {
                    label: 'Industrial Internship Completion',
                    icon: Briefcase,
                    color: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
                    iconBg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
                  }
                : {
                    label: 'Course Curriculum Completion',
                    icon: GraduationCap,
                    color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
                    iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
                  };

              return (
                <div
                  key={cert.id}
                  className="rounded-2xl border border-border/80 bg-card hover:border-primary/40 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all shadow-xs"
                >
                  {/* Left: Program Information */}
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className={`p-3 rounded-xl shrink-0 ${badgeConfig.iconBg}`}>
                      <badgeConfig.icon size={22} />
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold border ${badgeConfig.color}`}>
                          <span>{badgeConfig.label}</span>
                        </span>
                        <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                          ✓ 100% Completed • Earned
                        </span>
                      </div>

                      <h4 className="font-extrabold text-sm sm:text-base text-foreground leading-snug">
                        {cert.course_title}
                      </h4>

                      <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground pt-0.5">
                        <span className="font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-muted border border-border text-foreground">
                          {cert.certificate_code}
                        </span>
                        {cert.issued_at && (
                          <span className="text-[11px] font-medium flex items-center gap-1">
                            <Calendar size={12} className="text-muted-foreground/60" />
                            <span>Issued on {formatDisplayDate(cert.issued_at)}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Action Buttons */}
                  <div className="flex items-center gap-2 shrink-0 self-end md:self-auto pt-2 md:pt-0 border-t md:border-t-0 border-border/50 w-full md:w-auto justify-end flex-wrap">
                    {/* Copy Credential Code */}
                    <button
                      type="button"
                      onClick={() => handleCopyCode(cert.certificate_code)}
                      className="px-2.5 py-1.5 rounded-xl border border-border text-muted-foreground hover:text-foreground hover:bg-muted text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                      title="Copy credential ID"
                    >
                      {copiedCode === cert.certificate_code ? (
                        <>
                          <Check size={12} className="text-emerald-500" />
                          <span className="text-emerald-600 font-bold">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy size={12} />
                          <span>Copy ID</span>
                        </>
                      )}
                    </button>

                    {/* Resend Email */}
                    <button
                      type="button"
                      disabled={resendingId === cert.id}
                      onClick={() => handleResendEmail(cert)}
                      className="p-2 rounded-xl border border-border text-muted-foreground hover:text-foreground hover:bg-muted text-xs transition cursor-pointer disabled:opacity-50"
                      title="Resend certificate email notification"
                    >
                      {resendingId === cert.id ? (
                        <Loader2 size={14} className="animate-spin text-primary" />
                      ) : (
                        <Mail size={14} />
                      )}
                    </button>

                    {/* Download PDF Button */}
                    <button
                      type="button"
                      onClick={() =>
                        downloadFileDirectly(
                          `/api/certificates/${cert.id}/download/`,
                          `Certificate_${cert.certificate_code || cert.student_name || 'Certificate'}.pdf`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-foreground text-background hover:bg-foreground/90 font-bold rounded-xl text-xs shadow-xs transition cursor-pointer"
                      title="Download Official PDF"
                    >
                      <Download size={13} />
                      <span>Download PDF</span>
                    </button>

                    {/* Revoke Button */}
                    <button
                      type="button"
                      onClick={() => setRevokeTarget(cert)}
                      className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer"
                      title="Revoke certificate"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}

            {filteredCertsForStudent.length === 0 && (
              <div className="py-12 text-center text-muted-foreground bg-card border border-border border-dashed rounded-2xl font-medium">
                No certificates matched your search for this student.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ══════════════════════════════════════════════════════════════════════
           1. ROSTER VIEW: STUDENT CARDS GRID (EXACT QUIZZES TAB STYLE!)
           ══════════════════════════════════════════════════════════════════════ */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStudents.map(stu => {
            const totalCerts = stu.certificates.length;
            const initial = getInitials(stu.student_name);

            return (
              <div
                key={stu.key}
                onClick={() => { setSelectedStudentKey(stu.key); setSearch(''); }}
                className="p-5 bg-card border border-border hover:border-primary/50 hover:shadow-md rounded-2xl flex flex-col justify-between space-y-4 transition-all duration-300 group cursor-pointer"
              >
                {/* Student Info Top */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className={`h-11 w-11 rounded-xl flex items-center justify-center font-black text-sm shadow-xs group-hover:scale-105 transition-transform duration-300 shrink-0 ${
                      activeMode === 'LIVE'
                        ? 'bg-gradient-to-tr from-amber-500/15 to-orange-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/20'
                        : 'bg-gradient-to-tr from-primary/10 to-accent/15 text-primary border border-primary/15'
                    }`}>
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-extrabold text-sm sm:text-base text-foreground truncate group-hover:text-primary transition-colors">
                        {stu.student_name}
                      </h4>
                      <p className="text-xs text-muted-foreground truncate font-mono mt-0.5">
                        {stu.student_email || 'No email attached'}
                      </p>
                    </div>
                  </div>

                  <span className="text-[10px] font-black text-primary bg-primary/10 border border-primary/20 px-2.5 py-1 rounded-xl shrink-0">
                    {totalCerts} {totalCerts === 1 ? 'Cert' : 'Certs'}
                  </span>
                </div>

                {/* Track Summary Stats */}
                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-border/50 text-[10px]">
                  <div className="p-2.5 bg-muted/30 rounded-xl">
                    <span className="text-muted-foreground block text-[9px] uppercase font-extrabold tracking-wider">
                      {activeMode === 'LIVE' ? 'Internships' : 'Courses'}
                    </span>
                    <span className="text-xs font-black text-foreground block mt-0.5">
                      {activeMode === 'LIVE' ? stu.internshipsCount : stu.coursesCount} Completed
                    </span>
                  </div>
                  <div className="p-2.5 bg-muted/30 rounded-xl">
                    <span className="text-muted-foreground block text-[9px] uppercase font-extrabold tracking-wider">
                      Projects
                    </span>
                    <span className="text-xs font-black text-foreground block mt-0.5">
                      {stu.projectsCount} Evaluated
                    </span>
                  </div>
                </div>

                {/* Action Prompt with arrow */}
                <div className="flex items-center justify-between text-xs font-bold text-primary group-hover:underline pt-1">
                  <span>View Earned Certificates</span>
                  <span className="group-hover:translate-x-1 transition-transform">→</span>
                </div>
              </div>
            );
          })}

          {filteredStudents.length === 0 && (
            <div className="sm:col-span-2 lg:col-span-3 py-16 text-center text-muted-foreground bg-card border border-dashed border-border rounded-2xl font-medium space-y-2">
              <Award size={36} className="mx-auto text-muted-foreground/40 mb-1" />
              <p className="font-extrabold text-sm text-foreground">
                No {activeMode === 'LIVE' ? 'Live Track' : 'Course Track'} certificates found.
              </p>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                {search
                  ? `No students matched the query "${search}". Try searching for another name or email.`
                  : activeMode === 'LIVE'
                  ? 'Certificates will appear here once live students submit their projects/internships and staff evaluates them.'
                  : 'Certificates appear here automatically once self-paced students achieve 100% course completion.'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── REVOKE CONFIRMATION MODAL ── */}
      <AnimatePresence>
        {revokeTarget && (
          <div
            onClick={() => setRevokeTarget(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-card border border-border w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start gap-4">
                <div className="p-3 bg-destructive/10 text-destructive rounded-2xl shrink-0">
                  <AlertTriangle size={24} />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-base text-foreground">Revoke Certificate</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Are you sure you want to permanently revoke this issued certificate?
                  </p>
                </div>
                <button
                  onClick={() => setRevokeTarget(null)}
                  className="text-muted-foreground hover:text-foreground p-1 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-3.5 bg-muted/30 border border-border/60 rounded-xl space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Student:</span>
                  <span className="font-bold text-foreground">
                    {revokeTarget.student_name || revokeTarget.student_email}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Program:</span>
                  <span className="font-medium text-foreground">{revokeTarget.course_title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Code:</span>
                  <span className="font-mono text-primary font-bold">{revokeTarget.certificate_code}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRevokeTarget(null)}
                  className="flex-1 py-2.5 bg-muted hover:bg-muted/80 text-foreground font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={revokeCertificateMutation.isPending}
                  onClick={() => {
                    revokeCertificateMutation.mutate(revokeTarget.id);
                    setRevokeTarget(null);
                  }}
                  className="flex-1 py-2.5 bg-destructive hover:bg-destructive/90 text-destructive-foreground font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-md shadow-destructive/20 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {revokeCertificateMutation.isPending ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Trash2 size={13} />
                  )}
                  <span>Revoke Credential</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const CertificateTab = CertificatesTab;
export default CertificatesTab;
