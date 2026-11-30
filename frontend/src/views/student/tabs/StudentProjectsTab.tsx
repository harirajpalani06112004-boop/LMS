import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import {
  Briefcase, Search, Calendar, CheckCircle2, Clock,
  ExternalLink, FileText, X, Send, Layers, ShieldCheck,
  Download, GitBranch, Globe, Sparkles, Check
} from 'lucide-react';

interface StudentProjectsTabProps {
  isLive?: boolean;
}

// ── SLEEK RADIAL PROGRESS GAUGE FOR SCORE ──
const ScoreCard: React.FC<{ score: number; maxScore?: number }> = ({ score, maxScore = 100 }) => {
  const percentage = Math.min(100, Math.max(0, Math.round((score / maxScore) * 100)));
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div className="flex flex-col items-center text-center space-y-3.5 py-2 w-full">
      {/* Gauge Display with explicit dimensions */}
      <div className="relative flex items-center justify-center w-28 h-28 shrink-0">
        <svg className="w-28 h-28 -rotate-90 transform" viewBox="0 0 100 100">
          <circle
            cx="50"
            cy="50"
            r={radius}
            className="stroke-slate-100"
            strokeWidth="8"
            fill="transparent"
          />
          <circle
            cx="50"
            cy="50"
            r={radius}
            className="stroke-emerald-500 transition-all duration-700 ease-out"
            strokeWidth="8"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center select-none">
          <span className="text-3xl font-black text-slate-900 tracking-tight leading-none">
            {Math.round(score)}
          </span>
          <span className="text-[11px] font-bold text-slate-400 leading-tight mt-1">
            /{maxScore} pts
          </span>
        </div>
      </div>

      {/* Grade and Verification Status */}
      <div className="space-y-1.5 w-full">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold shadow-2xs">
          <Check size={13} strokeWidth={2.5} className="text-emerald-600 shrink-0" />
          <span>{percentage}% Score · Requirements Met</span>
        </div>
        <p className="text-[11px] font-medium text-slate-500">
          Official Faculty Evaluation Confirmed
        </p>
      </div>
    </div>
  );
};

export const StudentProjectsTab: React.FC<StudentProjectsTabProps> = ({ isLive = false }) => {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'SUBMITTED' | 'APPROVED'>('ALL');
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);

  // Submission Form States
  const [githubUrl, setGithubUrl] = useState('');
  const [liveDemoUrl, setLiveDemoUrl] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [notes, setNotes] = useState('');

  // Fetch Student Assigned Projects
  const { data: assignments = [], isLoading } = useQuery({
    queryKey: ['student-my-projects'],
    queryFn: async () => {
      const res = await api.get('projects/student/my-projects');
      return res.data || [];
    },
  });

  // Submit Deliverables Mutation
  const submitMutation = useMutation({
    mutationFn: async ({ projectId, payload }: { projectId: number; payload: any }) => {
      const res = await api.post(`projects/${projectId}/submit`, payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-my-projects'] });
      toast.success('Project deliverables submitted successfully! Your mentor and faculty have been notified.');
      setShowSubmitModal(false);
      resetForm();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to submit deliverables.');
    },
  });

  const resetForm = () => {
    setGithubUrl('');
    setLiveDemoUrl('');
    setFileUrl('');
    setNotes('');
    setSelectedItem(null);
  };

  const handleOpenSubmitModal = (item: any) => {
    setSelectedItem(item);
    if (item.submission) {
      setGithubUrl(item.submission.github_url || '');
      setLiveDemoUrl(item.submission.live_demo_url || '');
      setFileUrl(item.submission.file_url || '');
      setNotes(item.submission.notes || '');
    } else {
      resetForm();
      setSelectedItem(item);
    }
    setShowSubmitModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!githubUrl.trim() && !liveDemoUrl.trim() && !fileUrl.trim()) {
      toast.error('Please provide at least a GitHub repository, demo URL, or deliverable link.');
      return;
    }
    if (!selectedItem?.project?.id) return;

    submitMutation.mutate({
      projectId: selectedItem.project.id,
      payload: {
        github_url: githubUrl.trim(),
        live_demo_url: liveDemoUrl.trim(),
        file_url: fileUrl.trim(),
        notes: notes.trim(),
      },
    });
  };

  // Filtered Items
  const filteredAssignments = assignments.filter((item: any) => {
    const proj = item.project || {};
    const sub = item.submission;
    const matchesSearch =
      (proj.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (proj.description || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (proj.requirements || '').toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (statusFilter === 'PENDING') {
      return !sub;
    }
    if (statusFilter === 'SUBMITTED') {
      return sub && (sub.status === 'PENDING' || sub.status === 'UNDER_REVIEW');
    }
    if (statusFilter === 'APPROVED') {
      return sub && sub.status === 'APPROVED';
    }
    return true;
  });

  // Calculate Metrics
  const totalAssigned = assignments.length;
  const totalPending = assignments.filter((a: any) => !a.submission).length;
  const totalUnderReview = assignments.filter((a: any) => a.submission && (a.submission.status === 'PENDING' || a.submission.status === 'UNDER_REVIEW')).length;
  const totalApproved = assignments.filter((a: any) => a.submission?.status === 'APPROVED').length;

  return (
    <div className="space-y-6 pb-16 max-w-6xl mx-auto text-xs animate-fade-in">
      {/* ── CLEAN & SLEEK HEADER ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
              Projects & Internship
            </h1>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0052FF] border border-blue-200">
              {isLive ? 'Live Track' : 'Course Track'}
            </span>
          </div>
          <p className="text-slate-500 text-xs sm:text-sm">
            Deliver industry-standard capstone projects, attach verified source repositories, and track faculty evaluation.
          </p>
        </div>
      </div>

      {/* ── UNIFIED FILTER TABS & SEARCH BAR ── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/90 shadow-2xs overflow-x-auto">
          {(
            [
              { key: 'ALL', label: 'All Projects', count: totalAssigned },
              { key: 'PENDING', label: 'Pending', count: totalPending },
              { key: 'SUBMITTED', label: 'In Review', count: totalUnderReview },
              { key: 'APPROVED', label: 'Approved & Evaluated', count: totalApproved },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer flex items-center gap-2 ${
                statusFilter === tab.key
                  ? 'bg-[#0052FF] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-2 py-0.2 rounded-full font-bold ${
                  statusFilter === tab.key
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search projects by title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs font-medium bg-white border border-slate-200/90 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15 focus:border-[#0052FF] text-slate-900 placeholder-slate-400 transition shadow-2xs"
          />
        </div>
      </div>

      {/* ── PROJECTS LIST ── */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-60 bg-white/70 border border-slate-200 rounded-3xl animate-pulse" />
          ))}
        </div>
      ) : filteredAssignments.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-3xl border border-dashed border-slate-200 p-8 shadow-xs">
          <div className="w-12 h-12 mx-auto mb-2.5 rounded-2xl bg-blue-50 text-[#0052FF] flex items-center justify-center">
            <Briefcase size={22} />
          </div>
          <h3 className="text-sm font-bold text-slate-800 mb-1">No Projects Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {searchQuery
              ? 'No projects match your search.'
              : 'You do not have any active project or internship assignments currently.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredAssignments.map((item: any) => {
            const proj = item.project || {};
            const sub = item.submission;
            const isApproved = sub && sub.status === 'APPROVED';
            const isUnderReview = sub && (sub.status === 'PENDING' || sub.status === 'UNDER_REVIEW');

            return (
              <div
                key={item.assignment_id || proj.id}
                className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.04)] hover:shadow-[0_12px_28px_-6px_rgba(0,82,255,0.08)] hover:border-blue-200/90 transition-all duration-300 overflow-hidden"
              >
                {/* ── MODERN DUAL-COLUMN BENTO ARCHITECTURE ── */}
                <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
                  {/* ── LEFT COLUMN: PROJECT WORKSPACE & SPECIFICATION (68%) ── */}
                  <div className="lg:col-span-8 p-6 sm:p-7 space-y-5">
                    {/* Header Row */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {proj.course?.title && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-blue-50 text-[#0052FF] border border-blue-100">
                            <Layers size={13} className="text-[#0052FF]" />
                            <span>{proj.course.title}</span>
                          </span>
                        )}

                        <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-200/70">
                          {proj.mode === 'LIVE' ? 'Live Capstone' : 'Course Project'}
                        </span>

                        {proj.due_date && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 sm:ml-auto">
                            <Calendar size={13} className="text-slate-400" />
                            <span>Due: {new Date(proj.due_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                          </span>
                        )}
                      </div>

                      <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                        {proj.title}
                      </h2>

                      {proj.description && (
                        <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                          {proj.description}
                        </p>
                      )}
                    </div>

                    {/* Project Specifications & Downloadable Brief */}
                    {(proj.requirements || proj.document_url || proj.resources_url) && (
                      <div className="rounded-2xl bg-slate-50/70 border border-slate-200/60 p-4 sm:p-5 space-y-3.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                            <Sparkles size={14} className="text-[#0052FF]" />
                            <span>Project Scope & Specifications</span>
                          </span>
                          {proj.max_score && (
                            <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 shadow-2xs">
                              Target: {proj.max_score} pts
                            </span>
                          )}
                        </div>

                        {proj.requirements && (
                          <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed whitespace-pre-line pl-0.5">
                            {proj.requirements}
                          </p>
                        )}

                        {(proj.document_url || proj.resources_url) && (
                          <div className="flex flex-wrap items-center gap-2.5 pt-2.5 border-t border-slate-200/60">
                            {proj.document_url && (
                              <a
                                href={proj.document_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-blue-50/70 text-slate-800 hover:text-[#0052FF] border border-slate-200 hover:border-blue-200 rounded-xl font-semibold text-xs shadow-2xs transition-all group"
                              >
                                <FileText size={14} className="text-[#0052FF] group-hover:scale-110 transition" />
                                <span className="truncate max-w-[200px] sm:max-w-[260px]">
                                  {proj.document_name || 'Download Project Brief'}
                                </span>
                                <Download size={12} className="text-slate-400 group-hover:text-[#0052FF] ml-0.5" />
                              </a>
                            )}
                            {proj.resources_url && (
                              <a
                                href={proj.resources_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl font-semibold text-xs shadow-2xs transition"
                              >
                                <ExternalLink size={13} className="text-slate-400" />
                                <span>Starter Repo / Resources</span>
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Deliverables Submission Station */}
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                          <GitBranch size={14} className="text-[#0052FF]" />
                          <span>Submitted Deliverables</span>
                        </span>
                      </div>

                      {!sub ? (
                        <div className="p-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-slate-500">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
                              <Clock size={16} />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-800">No deliverables submitted yet</p>
                              <p className="text-[11px] text-slate-500">Upload your GitHub repository and demo link when ready.</p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center gap-2.5">
                            {sub.github_url && (
                              <a
                                href={sub.github_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition group"
                              >
                                <GitBranch size={13} className="text-emerald-400 group-hover:rotate-12 transition" />
                                <span>GitHub Repository</span>
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                <ExternalLink size={11} className="text-slate-400 ml-0.5" />
                              </a>
                            )}
                            {sub.live_demo_url && (
                              <a
                                href={sub.live_demo_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-bold transition"
                              >
                                <Globe size={13} className="text-emerald-600" />
                                <span>Live Hosted Demo</span>
                                <ExternalLink size={11} className="text-emerald-500" />
                              </a>
                            )}
                            {sub.file_url && (
                              <a
                                href={sub.file_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 text-xs font-bold transition"
                              >
                                <FileText size={13} className="text-blue-600" />
                                <span>Project Documentation</span>
                                <ExternalLink size={11} className="text-blue-500" />
                              </a>
                            )}
                          </div>

                          {sub.notes && (
                            <div className="p-3.5 rounded-xl bg-slate-50 border-l-4 border-l-[#0052FF] border border-slate-200/70 space-y-1">
                              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                                Developer Implementation Note:
                              </span>
                              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line font-medium">
                                {sub.notes}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* ── RIGHT COLUMN: EXECUTIVE EVALUATION & ACTION HUB (32%) ── */}
                  <div className="lg:col-span-4 p-6 sm:p-7 bg-gradient-to-b from-slate-50/70 via-white to-blue-50/20 flex flex-col justify-between space-y-6">
                    <div className="space-y-4">
                      {/* Evaluation Status Banner */}
                      <div className="flex items-center justify-between pb-3 border-b border-slate-200/60">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Review Status
                        </span>
                        {!sub ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                            Pending
                          </span>
                        ) : isApproved ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <CheckCircle2 size={13} className="text-emerald-600" />
                            Approved & Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200">
                            <Clock size={13} className="text-blue-600" />
                            Under Review
                          </span>
                        )}
                      </div>

                      {/* Centerpiece Gauge / Score Display */}
                      {sub && sub.score !== null && sub.score !== undefined ? (
                        <div className="p-4 sm:p-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs">
                          <ScoreCard score={Number(sub.score)} maxScore={proj.max_score || 100} />
                        </div>
                      ) : isUnderReview ? (
                        <div className="p-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col items-center text-center space-y-2.5">
                          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0052FF] flex items-center justify-center border border-blue-100">
                            <Clock size={22} className="animate-pulse" />
                          </div>
                          <div>
                            <p className="text-xs sm:text-sm font-bold text-slate-900">Faculty Review In Progress</p>
                            <p className="text-xs text-slate-500 mt-0.5">Your mentor is inspecting your deliverables.</p>
                          </div>
                        </div>
                      ) : (
                        <div className="p-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col items-center text-center space-y-2.5">
                          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0052FF] flex items-center justify-center border border-blue-100">
                            <Briefcase size={22} />
                          </div>
                          <div>
                            <p className="text-xs sm:text-sm font-bold text-slate-900">Awaiting Submission</p>
                            <p className="text-xs text-slate-500 mt-0.5">Upload deliverables to earn your certificate credentials.</p>
                          </div>
                        </div>
                      )}

                      {/* Mentor Feedback Box */}
                      {sub?.feedback && (
                        <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-1.5 text-left">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            <ShieldCheck size={13} className="text-emerald-600" />
                            <span>Faculty Review Remarks</span>
                          </div>
                          <p className="text-xs text-slate-700 leading-relaxed italic">
                            &quot;{sub.feedback}&quot;
                          </p>
                        </div>
                      )}

                      {/* Key Project Specs */}
                      <div className="p-3 rounded-xl bg-white/70 border border-slate-200/60 space-y-2 text-xs text-slate-600">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Target Score:</span>
                          <span className="font-bold text-slate-900">{proj.max_score || 100} pts</span>
                        </div>
                        {proj.due_date && (
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">Submission Due:</span>
                            <span className="font-bold text-slate-900">
                              {new Date(proj.due_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Dedicated Single Action Button */}
                    <div className="pt-2">
                      {!sub ? (
                        <button
                          onClick={() => handleOpenSubmitModal(item)}
                          className="w-full py-3 px-4 text-white bg-[#0052FF] hover:bg-blue-600 rounded-2xl text-xs sm:text-sm font-bold shadow-xs hover:shadow-md transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Send size={14} />
                          <span>Submit Deliverables</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => handleOpenSubmitModal(item)}
                          className="w-full py-2.5 px-4 bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 hover:border-slate-300 rounded-2xl text-xs font-bold shadow-2xs transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <ExternalLink size={13} />
                          <span>Update Submission Links</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── DELIVERABLES SUBMISSION MODAL ── */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showSubmitModal && selectedItem && (
            <div
              onClick={() => setShowSubmitModal(false)}
              className="fixed inset-0 z-[9999] bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
            >
              <motion.div
                onClick={(e) => e.stopPropagation()}
                initial={{ opacity: 0, scale: 0.97, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: 10 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
                className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 my-auto max-h-[90vh] overflow-y-auto"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#0052FF] flex items-center justify-center border border-blue-100 shrink-0">
                      <Briefcase size={18} strokeWidth={2.2} />
                    </div>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900">
                        Submit Project Deliverables
                      </h3>
                      <p className="text-xs text-slate-500 truncate max-w-xs sm:max-w-sm">
                        {selectedItem.project?.title}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowSubmitModal(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                {selectedItem.project?.document_url && (
                  <div className="flex items-center justify-between p-3 bg-blue-50/70 border border-blue-200/70 rounded-2xl">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-[#0052FF] text-white flex items-center justify-center shrink-0">
                        <FileText size={14} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {selectedItem.project.document_name || 'Project Brief & Specifications'}
                        </div>
                        <span className="text-[10px] text-slate-500">Official Project Requirements File</span>
                      </div>
                    </div>
                    <a
                      href={selectedItem.project.document_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0052FF] hover:bg-blue-600 text-white rounded-xl text-xs font-bold shadow-2xs transition"
                    >
                      <Download size={11} />
                      <span>Download</span>
                    </a>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      GitHub Repository URL *
                    </label>
                    <div className="relative">
                      <GitBranch size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        type="url"
                        required
                        placeholder="https://github.com/your-username/project-repo"
                        value={githubUrl}
                        onChange={(e) => setGithubUrl(e.target.value)}
                        className="w-full pl-10 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0052FF]/20 focus:border-[#0052FF] text-slate-900"
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Repository must be public or accessible to your reviewer.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Live Hosted Demo URL (Optional)
                    </label>
                    <div className="relative">
                      <Globe size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        type="url"
                        placeholder="https://your-project-demo.vercel.app"
                        value={liveDemoUrl}
                        onChange={(e) => setLiveDemoUrl(e.target.value)}
                        className="w-full pl-10 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0052FF]/20 focus:border-[#0052FF] text-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Deliverable Documentation / Drive Link (Optional)
                    </label>
                    <div className="relative">
                      <FileText size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        type="url"
                        placeholder="https://drive.google.com/... or project presentation link"
                        value={fileUrl}
                        onChange={(e) => setFileUrl(e.target.value)}
                        className="w-full pl-10 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0052FF]/20 focus:border-[#0052FF] text-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Implementation Notes & Summary
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Briefly describe the key features, tech stack used, and setup instructions..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0052FF]/20 focus:border-[#0052FF] text-slate-900 leading-relaxed resize-none"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowSubmitModal(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitMutation.isPending}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0052FF] hover:bg-blue-600 shadow-xs transition disabled:opacity-50 cursor-pointer"
                    >
                      <Send size={12} />
                      <span>{submitMutation.isPending ? 'Submitting...' : 'Confirm & Submit'}</span>
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
};

export default StudentProjectsTab;
