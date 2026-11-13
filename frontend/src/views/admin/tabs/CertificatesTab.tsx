import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import { 
  Award, Trash2, X, Download, Search, Loader2, 
  AlertTriangle, CheckCircle2, RefreshCw 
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
  issued_at: string;
  file_url?: string;
  is_issued: boolean;
  progress?: number;
}

export const CertificatesTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [revokeTarget, setRevokeTarget] = useState<Certificate | null>(null);
  const [resendingId, setResendingId] = useState<number | null>(null);

  // Fetch only certificates earned by students upon 100% course completion
  const { data: certificates = [], isLoading, refetch } = useQuery<Certificate[]>({
    queryKey: ['certificates-list'],
    queryFn: async () => {
      const res = await api.get('certificates/');
      return res.data;
    },
    refetchInterval: 5000,
  });

  // Resend Certificate Email Mutation
  const handleResendEmail = async (cert: Certificate) => {
    try {
      setResendingId(cert.id);
      await api.post(`certificates/${cert.id}/resend-email/`);
      toast.success(`Certificate email dispatched to ${cert.student_name || cert.student_email} da!`);
    } catch {
      toast.error('Failed to resend certificate email.');
    } finally {
      setResendingId(null);
    }
  };

  // Revoke Certificate Mutation
  const revokeCertificateMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`certificates/${id}/`);
    },
    onMutate: async (id: number) => {
      await queryClient.cancelQueries({ queryKey: ['certificates-list'] });
      const previousCerts = queryClient.getQueryData<Certificate[]>(['certificates-list']);
      if (previousCerts) {
        queryClient.setQueryData<Certificate[]>(
          ['certificates-list'],
          previousCerts.filter(c => c.id !== id)
        );
      }
      return { previousCerts };
    },
    onError: (_err, _id, context) => {
      if (context?.previousCerts) {
        queryClient.setQueryData(['certificates-list'], context.previousCerts);
      }
      toast.error('Failed to revoke certificate.');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['certificates-list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      toast.success('Certificate credentials revoked.');
    }
  });

  // Filter to search results
  const filteredCerts = certificates.filter(c => 
    c.student_email?.toLowerCase().includes(search.toLowerCase()) ||
    c.student_name?.toLowerCase().includes(search.toLowerCase()) ||
    c.course_title?.toLowerCase().includes(search.toLowerCase()) ||
    c.certificate_code?.toLowerCase().includes(search.toLowerCase())
  );

  const uniqueGraduates = new Set(certificates.map(c => c.student_email || c.student_name)).size;
  const uniqueCourses = new Set(certificates.map(c => c.course_title)).size;

  return (
    <div className="space-y-6 text-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">Certificate Management</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Automated credential ledger of students who successfully completed 100% of their course curriculum.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-muted hover:bg-muted/80 text-foreground font-bold rounded-xl text-xs transition-colors cursor-pointer"
        >
          <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 bg-card border border-border rounded-2xl flex items-center gap-3">
          <div className="p-2.5 bg-emerald-500/10 text-emerald-500 rounded-xl">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground uppercase font-bold">Earned Certificates</p>
            <h3 className="text-xl font-extrabold text-foreground mt-0.5">{certificates.length}</h3>
          </div>
        </div>

        <div className="p-4 bg-card border border-border rounded-2xl flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 text-primary rounded-xl">
            <Award size={20} />
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground uppercase font-bold">Certified Graduates</p>
            <h3 className="text-xl font-extrabold text-foreground mt-0.5">{uniqueGraduates}</h3>
          </div>
        </div>

        <div className="p-4 bg-card border border-border rounded-2xl flex items-center gap-3">
          <div className="p-2.5 bg-amber-500/10 text-amber-500 rounded-xl">
            <Award size={20} />
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground uppercase font-bold">Completed Courses</p>
            <h3 className="text-xl font-extrabold text-foreground mt-0.5">{uniqueCourses}</h3>
          </div>
        </div>
      </div>

      {/* Filter and search */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-muted/20 border border-border/50 p-4 rounded-2xl">
        <span className="font-bold text-muted-foreground block">
          Graduates with received certificates: {certificates.length}
        </span>
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3.5 top-3 text-muted-foreground" size={14} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search graduate name, email, course, or credential ID..."
            className="w-full h-10 pl-10 pr-4 bg-background border border-border rounded-xl outline-none focus:border-primary/45 text-xs font-semibold"
          />
        </div>
      </div>

      {/* Credentials list */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredCerts.map(cert => (
          <div key={cert.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-primary/40 transition-all">
            <div className="flex items-start gap-3">
              <div className="p-3 bg-amber-500/10 text-amber-500 rounded-xl flex-shrink-0">
                <Award size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-bold text-sm leading-tight text-foreground truncate">
                  {cert.student_name || 'Graduate Student'}
                </h4>
                {cert.student_email && (
                  <p className="text-[10px] text-muted-foreground font-mono truncate mt-0.5">
                    {cert.student_email}
                  </p>
                )}
                <p className="text-xs font-semibold text-foreground/80 mt-1 line-clamp-1">
                  {cert.course_title}
                </p>

                <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                  <span className="font-mono text-[9px] text-primary bg-primary/10 px-2 py-0.5 rounded-lg border border-primary/20 font-bold">
                    {cert.certificate_code}
                  </span>
                  <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-lg border uppercase bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                    100% Completed • Earned
                  </span>
                  {cert.issued_at && (
                    <span className="text-[10px] text-muted-foreground font-medium">
                      {formatDisplayDate(cert.issued_at)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border/50 pt-3 mt-1">
              <span className="text-[10px] text-muted-foreground font-semibold">
                Auto-Issued on 100% Finish
              </span>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => downloadFileDirectly(`/api/certificates/${cert.id}/download/`, `Certificate_${cert.certificate_code || cert.student_name || 'Certificate'}.pdf`)}
                  className="p-2 bg-muted hover:bg-muted/80 rounded-xl text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                  title="Download Certificate PDF"
                >
                  <Download size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setRevokeTarget(cert)}
                  className="p-2 hover:bg-destructive/10 rounded-xl text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                  title="Revoke Certificate"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          </div>
        ))}

        {filteredCerts.length === 0 && (
          <div className="col-span-full py-16 text-center text-muted-foreground bg-card border border-border border-dashed rounded-2xl font-medium space-y-1">
            <Award size={32} className="mx-auto text-muted-foreground/40 mb-2" />
            <p className="font-bold text-sm">No graduates have received certificates yet.</p>
            <p className="text-xs text-muted-foreground">
              Certificates appear here automatically as soon as enrolled students achieve 100% course completion.
            </p>
          </div>
        )}
      </div>

      {/* Revoke Confirmation Modal */}
      <AnimatePresence>
        {revokeTarget && (
          <div onClick={() => setRevokeTarget(null)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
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
                <button onClick={() => setRevokeTarget(null)} className="text-muted-foreground hover:text-foreground p-1 cursor-pointer">
                  <X size={18} />
                </button>
              </div>

              <div className="p-3.5 bg-muted/30 border border-border/60 rounded-xl space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Student:</span>
                  <span className="font-bold text-foreground">{revokeTarget.student_name || revokeTarget.student_email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Course:</span>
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
                  {revokeCertificateMutation.isPending ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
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
