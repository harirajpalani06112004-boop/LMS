import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import { motion, type Variants } from 'framer-motion';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import { 
  FileText, Upload, Download, 
  Loader2, X, Trash2, CheckCircle2, Clock, 
  AlertCircle, Sparkles, Filter, FileCheck, ExternalLink, Lock
} from 'lucide-react';
import { downloadFileDirectly } from '../../../utils/downloadHelper';
import { formatDisplayDateTime } from '../../../utils/dateTimeUtils';

const parseAttachment = (raw?: string) => {
  if (!raw) return { fileUrl: '', fileName: '', externalLink: '' };
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      return {
        fileUrl: parsed.file_url || '',
        fileName: parsed.file_name || (parsed.file_url ? parsed.file_url.split('/').pop() : 'Starter_Files.zip'),
        externalLink: parsed.link_url || ''
      };
    } catch {
      // fallback
    }
  }
  const isWebUrl = raw.startsWith('http://') || raw.startsWith('https://');
  const isDriveOrGit = raw.includes('drive.google.com') || raw.includes('github.com') || raw.includes('docs.google.com');
  if (isDriveOrGit) {
    return { fileUrl: '', fileName: '', externalLink: raw };
  }
  return { fileUrl: raw, fileName: raw.split('/').pop() || 'Starter_Files.zip', externalLink: '' };
};

interface Assignment {
  id: number;
  module: number;
  module_title: string;
  course_title: string;
  title: string;
  description: string;
  file_attachment?: string;
  due_date?: string;
}

interface Submission {
  id: number;
  assignment: number;
  file_submission: string;
  notes?: string;
  status: 'PENDING' | 'GRADED' | 'REJECTED';
  grade?: string;
  feedback?: string;
  plagiarism_score?: number;
  submitted_at: string;
  evaluation_remaining_minutes?: number;
  evaluation_message?: string;
  evaluation_status?: string;
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.06 }
  }
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" } }
};

export const AssignmentsTab: React.FC = () => {
  const { user, accessToken } = useSelector((state: RootState) => state.auth);
  const queryClient = useQueryClient();
  const [localUrls, setLocalUrls] = useState<Record<number, string>>({});
  const [localNotes, setLocalNotes] = useState<Record<number, string>>({});
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'NOT_SUBMITTED' | 'PENDING' | 'GRADED'>('ALL');

  // 1. Fetch Assignments
  const { data: assignments = [] } = useQuery<Assignment[]>({
    queryKey: ['assignments-tracker'],
    enabled: Boolean(accessToken && user),
    placeholderData: (prev) => prev,
    refetchInterval: 8000,
    queryFn: async () => {
      const res = await api.get('assignments/list/');
      return res.data;
    }
  });

  // 2. Fetch Submissions
  const { data: submissions = [] } = useQuery<Submission[]>({
    queryKey: ['submissions-tracker'],
    enabled: Boolean(accessToken && user),
    placeholderData: (prev) => prev,
    refetchInterval: 8000,
    queryFn: async () => {
      const res = await api.get('assignments/submissions/');
      return res.data;
    }
  });

  // Submit Homework Mutation
  const submitHomeworkMutation = useMutation({
    mutationFn: async ({ assignId, url, notes }: { assignId: number; url: string; notes: string }) => {
      await api.post('assignments/submissions/', {
        assignment: assignId,
        file_submission: url,
        notes: notes
      });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['submissions-tracker'] });
      queryClient.invalidateQueries({ queryKey: ['enrolled-courses-preview'] });
      queryClient.invalidateQueries({ queryKey: ['courses-list'] });
      setLocalUrls(prev => ({ ...prev, [variables.assignId]: '' }));
      setLocalNotes(prev => ({ ...prev, [variables.assignId]: '' }));
      toast.success('Homework uploaded successfully!');
    },
    onError: () => {
      toast.error('Failed to upload homework.');
    }
  });

  // Delete Submission Mutation
  const deleteSubmissionMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`assignments/submissions/${id}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['submissions-tracker'] });
      queryClient.invalidateQueries({ queryKey: ['enrolled-courses-preview'] });
      queryClient.invalidateQueries({ queryKey: ['courses-list'] });
      toast.success('Submission removed.');
    },
    onError: () => {
      toast.error('Failed to delete submission.');
    }
  });

  const handleDeleteSubmission = (id: number) => {
    if (window.confirm('Are you sure you want to delete your submission?')) {
      deleteSubmissionMutation.mutate(id);
    }
  };

  const handleFileUpload = async (assignId: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', `assignments/submissions/task_${assignId}`);

    setUploadingId(assignId);
    try {
      const res = await api.post('core/upload/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setLocalUrls(prev => ({ ...prev, [assignId]: res.data.url }));
      toast.success(`Uploaded: ${file.name}`);
    } catch {
      toast.error('File upload failed.');
    } finally {
      setUploadingId(null);
    }
  };

  const nowMs = Date.now();
  const filteredAssignments = assignments
    .filter(assign => {
      const sub = submissions.find(s => s.assignment === assign.id);
      if (filterStatus === 'ALL') return true;
      if (filterStatus === 'NOT_SUBMITTED') return !sub;
      if (filterStatus === 'PENDING') return sub?.status === 'PENDING';
      if (filterStatus === 'GRADED') return sub?.status === 'GRADED';
      return true;
    })
    .sort((a, b) => {
      const isExpiredA = a.due_date ? new Date(a.due_date).getTime() < nowMs : false;
      const isExpiredB = b.due_date ? new Date(b.due_date).getTime() < nowMs : false;
      if (!isExpiredA && isExpiredB) return -1;
      if (isExpiredA && !isExpiredB) return 1;
      return Number(b.id) - Number(a.id);
    });

  return (
    <div className="w-full space-y-4 text-xs animate-fade-in px-4 sm:px-6 lg:px-8">
      {/* ── UNIFIED COMPACT HEADER & FILTERS BAR ────────────────────────── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-border/50 pb-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-black shadow-md shadow-emerald-500/20 border border-emerald-400">
            <FileCheck size={20} />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-foreground flex items-center gap-2">
              <span>Homework & Deliverables</span>
            </h1>
            <p className="text-[11px] text-muted-foreground mt-0.5 font-medium">
              Submit coursework, track grading, view mentor feedback.
            </p>
          </div>
        </div>

        {/* Filter Pills (Integrated in header row) */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {[
            { label: `All (${assignments.length})`, val: 'ALL' },
            { label: `Pending (${assignments.filter(a => !submissions.some(s => s.assignment === a.id)).length})`, val: 'NOT_SUBMITTED' },
            { label: `Review (${submissions.filter(s => s.status === 'PENDING').length})`, val: 'PENDING' },
            { label: `Graded (${submissions.filter(s => s.status === 'GRADED').length})`, val: 'GRADED' },
          ].map(tab => (
            <button
              key={tab.val}
              onClick={() => setFilterStatus(tab.val as any)}
              className={`px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap border cursor-pointer ${
                filterStatus === tab.val
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-transparent shadow-sm shadow-emerald-500/20 scale-102'
                  : 'bg-card text-muted-foreground border-border/80 hover:bg-muted hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="space-y-4"
      >
        {filteredAssignments.length === 0 ? (
          <div className="py-16 text-center text-slate-500 bg-white border border-dashed border-stone-200/90 rounded-3xl p-8 shadow-xs">
            <FileCheck size={40} className="mx-auto mb-3 opacity-40 text-emerald-600" />
            <p className="font-bold text-sm text-slate-800">No assignments match the selected status.</p>
            <p className="text-xs text-slate-400 mt-1">Check back later or switch filter to see other tasks.</p>
          </div>
        ) : (
          filteredAssignments.map(assign => {
            const submission = submissions.find(s => s.assignment === assign.id);
            const isExpired = assign.due_date ? new Date(assign.due_date).getTime() < nowMs : false;
            const uUrl = localUrls[assign.id] || '';
            const uNotes = localNotes[assign.id] || '';
            const { fileUrl, fileName, externalLink } = parseAttachment(assign.file_attachment);

            return (
              <motion.div 
                variants={itemVariants}
                key={assign.id} 
                className={`bg-white border rounded-3xl p-6 shadow-xs space-y-4 hover:shadow-md transition-all flex flex-col justify-between ${
                  isExpired ? 'border-rose-200/80 bg-rose-50/20' : 'border-stone-200/90'
                }`}
              >
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-stone-100 pb-3.5">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                      {assign.course_title || 'Hadescore Track'} &rsaquo; {assign.module_title || 'Live Homework'}
                    </span>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="font-extrabold text-base leading-snug text-slate-900">{assign.title}</h3>
                      {assign.due_date ? (
                        isExpired ? (
                          <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold flex items-center gap-1">
                            <AlertCircle size={10} />
                            Deadline Passed: {formatDisplayDateTime(assign.due_date)}
                          </span>
                        ) : (
                          <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-bold">
                            Due: {formatDisplayDateTime(assign.due_date)}
                          </span>
                        )
                      ) : (
                        <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                          Open Submission • No Deadline
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    {!submission ? (
                      <span className="text-[10px] px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                        Not Submitted
                      </span>
                    ) : submission.status === 'PENDING' ? (
                      <span className="text-[10px] px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-bold uppercase tracking-wider flex items-center gap-1">
                        <Clock size={11} /> Submitted • Pending Review
                      </span>
                    ) : submission.status === 'GRADED' ? (
                      <span className="text-[10px] px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold uppercase tracking-wider flex items-center gap-1">
                        <CheckCircle2 size={11} /> Graded ({submission.grade})
                      </span>
                    ) : (
                      <span className="text-[10px] px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold uppercase tracking-wider flex items-center gap-1">
                        <AlertCircle size={11} /> Needs Revision
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{assign.description}</p>

                {/* Starter Materials / Project Files / Drive Links */}
                {(fileUrl || externalLink) && (
                  <div className="flex items-center gap-2.5 flex-wrap pt-1">
                    {fileUrl && (
                      <button
                        type="button"
                        onClick={() => downloadFileDirectly(fileUrl, fileName)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3.5 py-2 rounded-xl transition-all cursor-pointer shadow-2xs"
                      >
                        <Download size={13} className="text-emerald-700" />
                        <span>Download Project Starter ({fileName})</span>
                      </button>
                    )}
                    {externalLink && (
                      <a
                        href={externalLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3.5 py-2 rounded-xl transition-all cursor-pointer shadow-2xs"
                      >
                        <ExternalLink size={13} className="text-blue-700" />
                        <span>Open Project / Drive Link</span>
                      </a>
                    )}
                  </div>
                )}

                {/* Submissions & reviews */}
                {submission && (
                  <div className="p-4 bg-slate-50 border border-slate-200/90 rounded-2xl space-y-3 text-xs">
                    <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                      <span className="text-[10px] font-extrabold text-slate-500 block uppercase tracking-wider">Submission Details</span>
                      {submission.status !== 'GRADED' && (
                        <button
                          onClick={() => handleDeleteSubmission(submission.id)}
                          disabled={deleteSubmissionMutation.isPending}
                          className="px-2.5 py-1 text-[10px] text-rose-600 hover:bg-rose-50 disabled:opacity-50 rounded-xl transition-all font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 size={12} />
                          <span>Delete Submission</span>
                        </button>
                      )}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 block uppercase">Submission File</span>
                        <button
                          type="button"
                          onClick={() => downloadFileDirectly(submission.file_submission, `Submission_${submission.id || 'Homework'}`)}
                          className="text-emerald-700 hover:underline font-bold truncate block text-left cursor-pointer flex items-center gap-1.5 mt-0.5"
                        >
                          <Download size={12} className="shrink-0" />
                          <span className="truncate">{submission.file_submission?.split('/').pop() || 'Submitted Homework File'}</span>
                        </button>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 block uppercase">Submitted At</span>
                        <span className="text-slate-900 font-semibold">{formatDisplayDateTime(submission.submitted_at)}</span>
                      </div>
                    </div>

                    {submission.notes && (
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 block uppercase">Submission Notes</span>
                        <p className="text-slate-600 italic mt-0.5">"{submission.notes}"</p>
                      </div>
                    )}

                    {submission.status === 'PENDING' && (
                      <div className="pt-3 border-t border-slate-200 bg-amber-50/70 -mx-4 -mb-4 p-4 rounded-b-2xl space-y-1">
                        <span className="text-[10px] font-bold text-amber-800 uppercase block tracking-wider flex items-center gap-1.5">
                          <Clock size={12} className="text-amber-700" />
                          Awaiting Mentor Evaluation
                        </span>
                        <p className="text-slate-700 leading-relaxed text-xs font-normal">
                          Your deliverable has been submitted successfully and is awaiting review and grading by your assigned mentor.
                        </p>
                      </div>
                    )}

                    {(submission.feedback || submission.grade) && (
                      <div className="pt-3 border-t border-slate-200 bg-emerald-50/70 -mx-4 -mb-4 p-4 rounded-b-2xl space-y-1">
                        <span className="text-[10px] font-bold text-emerald-800 uppercase block tracking-wider">Mentor Review Verdict</span>
                        {submission.grade && <p className="font-bold text-slate-900">Score / Grade: <span className="text-emerald-700 font-extrabold">{submission.grade}</span></p>}
                        {submission.feedback && <p className="text-slate-600 leading-relaxed mt-1 italic">"{submission.feedback}"</p>}
                      </div>
                    )}
                  </div>
                )}

                {(!submission || submission.status === 'REJECTED') && (
                  isExpired ? (
                    <div className="pt-3 border-t border-stone-100">
                      <div className="p-3.5 bg-rose-50/70 border border-rose-200/90 rounded-2xl flex items-center gap-2.5 text-xs text-rose-800 font-semibold">
                        <Lock size={15} className="shrink-0 text-rose-600" />
                        <span>Submission Window Closed: The deadline for this assignment ({formatDisplayDateTime(assign.due_date)}) has passed. New submissions are no longer accepted.</span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 pt-3 border-t border-stone-100">
                      <h5 className="font-bold text-xs text-slate-900">{submission ? 'Submit Revised Deliverable' : 'Upload Deliverable'}</h5>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-[10px] text-slate-500 uppercase mb-1 font-bold">Assignment File (.zip, .pdf, .docx)</label>
                          {uUrl ? (
                            <div className="flex items-center gap-2 h-11 px-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl">
                              <FileText size={14} className="shrink-0 text-emerald-600" />
                              <span className="text-[11px] truncate flex-1 font-bold">{uUrl.split('/').pop()}</span>
                              <button onClick={() => setLocalUrls(prev => ({ ...prev, [assign.id]: '' }))} className="text-rose-500 hover:text-rose-700 cursor-pointer p-1"><X size={13} /></button>
                            </div>
                          ) : (
                            <label className="flex items-center justify-center gap-2 h-11 px-3 bg-slate-50 border border-dashed border-slate-300 rounded-xl cursor-pointer hover:border-emerald-500 hover:bg-emerald-50/30 transition text-slate-600 font-semibold text-xs">
                              {uploadingId === assign.id ? <Loader2 size={14} className="animate-spin text-emerald-600" /> : <Upload size={14} className="text-emerald-600" />}
                              <span>Select Deliverable (.zip, .pdf, .docx...)</span>
                              <input type="file" onChange={(e) => handleFileUpload(assign.id, e)} className="hidden" />
                            </label>
                          )}
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-500 uppercase mb-1 font-bold">Notes for Grader</label>
                          <input
                            type="text"
                            value={uNotes}
                            onChange={(e) => setLocalNotes(prev => ({ ...prev, [assign.id]: e.target.value }))}
                            placeholder="Enter notes for grader (optional)"
                            className="w-full h-11 px-3.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-slate-900 focus:bg-white text-slate-800 font-medium transition"
                          />
                        </div>
                      </div>
                      <button
                        onClick={() => submitHomeworkMutation.mutate({ assignId: assign.id, url: uUrl, notes: uNotes })}
                        disabled={!uUrl || submitHomeworkMutation.isPending}
                        className="py-2.5 px-5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl disabled:opacity-40 transition flex items-center justify-center gap-2 self-start cursor-pointer shadow-xs"
                      >
                        <Upload size={13} />
                        <span>{submission ? 'Resubmit Deliverable' : 'Push Submission'}</span>
                      </button>
                    </div>
                  )
                )}
              </motion.div>
            );
          })
        )}
      </motion.div>
    </div>
  );
};
