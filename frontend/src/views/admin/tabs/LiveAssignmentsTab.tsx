import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import { 
  FileText, Download, Trash2, Search, X, ArrowLeft,
  Users, Clock, Layers, ClipboardList, Eye, CheckCircle, 
  AlertCircle, Paperclip, Calendar, UserCheck
} from 'lucide-react';
import { downloadFileDirectly } from '../../../utils/downloadHelper';
import { motion, AnimatePresence } from 'framer-motion';

interface Submission {
  id: number;
  assignment?: number;
  student_email: string;
  student_first_name?: string;
  student_last_name?: string;
  student_name?: string;
  student_category?: string;
  mentor_name?: string | null;
  mentor_id?: number | null;
  assignment_title: string;
  assignment_created_by?: string;
  submitted_at: string;
  status: 'PENDING' | 'GRADED' | 'REJECTED';
  grade?: string;
  feedback?: string;
  file_submission?: string;
  notes?: string;
  plagiarism_score?: number;
}

interface StaffTask {
  id: number;
  title: string;
  description: string;
  course?: number;
  course_title?: string;
  due_date?: string;
  created_at?: string;
  file_attachment?: string;
  created_by_name?: string;
}

export const LiveAssignmentsTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'staff_tasks' | 'submissions'>('staff_tasks');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentEmail, setSelectedStudentEmail] = useState<string | null>(null);

  // Read-only Details Modal State
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);

  // 1. Fetch Staff Created Tasks (Live Mode Only)
  const { data: staffTasks = [], isLoading: loadingTasks } = useQuery<StaffTask[]>({
    queryKey: ['admin-live-staff-tasks'],
    queryFn: async () => {
      const res = await api.get('assignments/?live_mode=true');
      return Array.isArray(res.data) ? res.data : (res.data?.results || []);
    },
    refetchInterval: 30000,
  });

  // 2. Fetch Student Submissions (Live Mode Only)
  const { data: submissions = [], isLoading: loadingSubs } = useQuery<Submission[]>({
    queryKey: ['admin-live-submissions-list'],
    queryFn: async () => {
      const res = await api.get('assignments/submissions/?live_mode=true');
      return Array.isArray(res.data) ? res.data : (res.data?.results || []);
    },
    refetchInterval: 30000,
  });

  // Delete Assignment Mutation (for Admin)
  const deleteTaskMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`assignments/${id}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-live-staff-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['admin-live-submissions-list'] });
      toast.success('Assignment deleted successfully.');
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Failed to delete assignment.');
    }
  });

  // Optional: Delete submission mutation (for admin maintenance)
  const deleteSubmissionMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`assignments/submissions/${id}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-live-submissions-list'] });
      toast.success('Submission record deleted.');
      if (selectedSub?.id) setSelectedSub(null);
    }
  });

  // Filter Staff Tasks
  const filteredTasks = staffTasks.filter(t => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      t.title?.toLowerCase().includes(q) ||
      t.created_by_name?.toLowerCase().includes(q) ||
      t.course_title?.toLowerCase().includes(q) ||
      t.description?.toLowerCase().includes(q)
    );
  });

  // Group submissions by student email
  const studentMap = new Map<string, {
    email: string;
    name: string;
    category: string;
    mentor_name?: string | null;
    submissions: Submission[];
  }>();

  submissions.forEach(sub => {
    const email = sub.student_email || (sub as any).email || (sub as any).student_name || `student-${(sub as any).student || sub.id}@hadescore.com`;
    if (!email) return;
    const name = sub.student_first_name || sub.student_last_name 
      ? `${sub.student_first_name || ''} ${sub.student_last_name || ''}`.trim()
      : sub.student_name || 'Student';
    const category = sub.student_category || 'Mentoring Track';
    
    if (!studentMap.has(email)) {
      studentMap.set(email, {
        email,
        name,
        category,
        mentor_name: sub.mentor_name || (sub as any).assigned_staff_name || null,
        submissions: []
      });
    }
    studentMap.get(email)!.submissions.push(sub);
  });

  const studentsList = Array.from(studentMap.values());
  const selectedStudentData = selectedStudentEmail ? studentMap.get(selectedStudentEmail) : null;

  // Filter student submissions
  let filteredSubsForStudent: Submission[] = [];
  let filteredStudents = studentsList;

  if (selectedStudentEmail && selectedStudentData) {
    filteredSubsForStudent = selectedStudentData.submissions.filter(sub => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        sub.assignment_title?.toLowerCase().includes(q) ||
        sub.assignment_created_by?.toLowerCase().includes(q)
      );
    });
  } else {
    filteredStudents = studentsList.filter(stu => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        stu.name.toLowerCase().includes(q) ||
        stu.email.toLowerCase().includes(q) ||
        stu.category.toLowerCase().includes(q) ||
        (stu.mentor_name && stu.mentor_name.toLowerCase().includes(q))
      );
    });
  }

  // Count submissions per task
  const getSubmissionsCountForTask = (taskId: number, taskTitle: string) => {
    return submissions.filter(s => s.assignment === taskId || s.assignment_title?.toLowerCase() === taskTitle.toLowerCase()).length;
  };

  return (
    <div className="space-y-6 text-xs animate-fade-in">
      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70">
              Live Mode • Monitoring View
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Live Deliverables & Submissions
          </h1>
          <p className="text-slate-500 text-xs mt-0.5">
            Monitor tasks created by Staff Mentors and review student project deliverables in real time.
          </p>
        </div>

        {/* Subtabs Switcher */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
          <button
            onClick={() => { setActiveTab('staff_tasks'); setSearchQuery(''); }}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'staff_tasks'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardList size={13} className={activeTab === 'staff_tasks' ? 'text-indigo-600' : ''} />
            <span>Staff Tasks ({staffTasks.length})</span>
          </button>

          <button
            onClick={() => { setActiveTab('submissions'); setSearchQuery(''); }}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'submissions'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users size={13} className={activeTab === 'submissions' ? 'text-emerald-600' : ''} />
            <span>Student Submissions ({submissions.length})</span>
          </button>
        </div>
      </div>

      {/* ── SEARCH & STATS BAR ── */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs">
        <span className="font-bold text-slate-600 text-xs">
          {activeTab === 'staff_tasks' ? (
            <span>Showing <strong>{filteredTasks.length}</strong> tasks created by Staff Mentors</span>
          ) : selectedStudentData ? (
            <span>Student: <strong>{selectedStudentData.name}</strong> • Domain: <strong>{selectedStudentData.category}</strong> ({filteredSubsForStudent.length} submissions)</span>
          ) : (
            <span>Total Students with Submissions: <strong>{studentsList.length}</strong></span>
          )}
        </span>

        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={14} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeTab === 'staff_tasks'
                ? 'Search task title, mentor name...'
                : selectedStudentData
                ? 'Search student tasks...'
                : 'Search student name, email, mentor...'
            }
            className="w-full h-9 pl-10 pr-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 font-medium text-xs text-slate-800"
          />
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* 1. STAFF CREATED TASKS SUBTAB                                */}
      {/* ══════════════════════════════════════════════════════════════ */}
      {activeTab === 'staff_tasks' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="min-w-[750px] w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px] tracking-wider bg-slate-50/80">
                    <th className="py-3 px-4">Task / Deliverable</th>
                    <th className="py-3 px-4">Created by Mentor</th>
                    <th className="py-3 px-4">Mentoring Track</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4 text-center">Submissions</th>
                    <th className="py-3 px-4">Attachment</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTasks.map(task => {
                    const subCount = getSubmissionsCountForTask(task.id, task.title);
                    return (
                      <tr key={task.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3.5 px-4 font-bold text-slate-800">
                          <div className="text-xs font-bold text-slate-900">{task.title}</div>
                          {task.description && (
                            <p className="text-[11px] text-slate-500 font-normal line-clamp-1 mt-0.5 max-w-md">
                              {task.description}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-2.5 py-0.5 rounded-full">
                            <UserCheck size={11} className="text-indigo-600" />
                            <span>{task.created_by_name || 'Staff Mentor'}</span>
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-[11px] font-semibold text-slate-600">
                          {task.course_title || 'General Mentoring Track'}
                        </td>
                        <td className="py-3.5 px-4 text-[11px] text-slate-600">
                          {task.due_date ? (
                            <span className="flex items-center gap-1 font-medium">
                              <Calendar size={11} className="text-slate-400" />
                              {new Date(task.due_date).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">No deadline</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {subCount} {subCount === 1 ? 'Submission' : 'Submissions'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          {task.file_attachment ? (
                            <button
                              type="button"
                              onClick={() => downloadFileDirectly(task.file_attachment!, `Task_${task.title}.pdf`)}
                              className="inline-flex items-center gap-1 text-indigo-600 font-bold hover:underline cursor-pointer text-[11px]"
                            >
                              <Paperclip size={11} />
                              <span>View / Download</span>
                            </button>
                          ) : (
                            <span className="text-slate-400 italic text-[10px]">None</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Permanently delete assignment "${task.title}"? All submissions associated with it will also be deleted.`)) {
                                deleteTaskMutation.mutate(task.id);
                              }
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1"
                            title="Delete Assignment"
                          >
                            <Trash2 size={13} />
                            <span className="text-[11px] font-semibold text-rose-600">Delete</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredTasks.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">
                        {loadingTasks ? 'Loading staff tasks...' : 'No staff created tasks found.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* 2. STUDENT SUBMISSIONS SUBTAB                                */}
      {/* ══════════════════════════════════════════════════════════════ */}
      {activeTab === 'submissions' && (
        <>
          {selectedStudentData ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <button
                  onClick={() => { setSelectedStudentEmail(null); setSearchQuery(''); }}
                  className="flex items-center gap-1 text-indigo-600 font-bold hover:underline cursor-pointer"
                >
                  <ArrowLeft size={13} />
                  <span>Back to All Students</span>
                </button>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold px-3 py-1 bg-violet-50 text-violet-700 border border-violet-200 rounded-full flex items-center gap-1">
                    <Layers size={11} />
                    Domain: <strong className="font-bold">{selectedStudentData.category}</strong>
                  </span>
                  {selectedStudentData.mentor_name && (
                    <span className="text-xs font-semibold px-3 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-full flex items-center gap-1">
                      <UserCheck size={11} />
                      Mentor: <strong className="font-bold">{selectedStudentData.mentor_name}</strong>
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="min-w-[750px] w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px] tracking-wider bg-slate-50/80">
                        <th className="py-3 px-4">Homework Task</th>
                        <th className="py-3 px-4">Assigned Mentor</th>
                        <th className="py-3 px-4">Submitted At</th>
                        <th className="py-3 px-4">File Deliverable</th>
                        <th className="py-3 px-4">Mentor Evaluation</th>
                        <th className="py-3 px-4">Grade Score</th>
                        <th className="py-3 px-4 text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredSubsForStudent.map(sub => (
                        <tr key={sub.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3.5 px-4 font-bold text-slate-800">
                            <div className="text-xs font-bold text-slate-900">{sub.assignment_title}</div>
                            <div className="text-[10px] font-semibold text-indigo-600 mt-0.5">
                              Created by Mentor: <strong>{sub.assignment_created_by || 'Staff Mentor'}</strong>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-[11px] font-semibold text-slate-700">
                            {sub.mentor_name || 'Assigned Mentor'}
                          </td>
                          <td className="py-3.5 px-4 text-[11px] text-slate-500">
                            {sub.submitted_at ? new Date(sub.submitted_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : 'N/A'}
                          </td>
                          <td className="py-3.5 px-4">
                            {sub.file_submission ? (
                              <button
                                type="button"
                                onClick={() => downloadFileDirectly(sub.file_submission!, `Submission_${sub.student_name || 'Live_Student'}.pdf`)}
                                className="inline-flex items-center gap-1 text-indigo-600 font-bold hover:underline cursor-pointer text-[11px]"
                              >
                                <Download size={11} />
                                <span>Download PDF</span>
                              </button>
                            ) : (
                              <span className="text-slate-400 italic text-[11px]">No file attached</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`inline-block text-[9px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${
                              sub.status === 'GRADED' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' :
                              sub.status === 'REJECTED' ? 'bg-rose-50 border-rose-200 text-rose-700' :
                              'bg-amber-50 border-amber-200 text-amber-700'
                            }`}>
                              {sub.status === 'GRADED' ? 'Evaluated by Mentor' : sub.status === 'REJECTED' ? 'Resubmission Requested' : 'Pending Mentor Review'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-slate-700 font-mono text-[11px]">
                            {sub.grade || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5 justify-end">
                              <button
                                onClick={() => setSelectedSub(sub)}
                                className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg cursor-pointer text-xs inline-flex items-center gap-1 transition-all shadow-2xs"
                                title="Inspect Submission Details"
                              >
                                <Eye size={12} />
                                <span>View</span>
                              </button>
                              <button
                                onClick={() => {
                                  if (window.confirm(`Delete submission from ${sub.student_name || 'student'}?`)) {
                                    deleteSubmissionMutation.mutate(sub.id);
                                  }
                                }}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                title="Delete submission"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filteredSubsForStudent.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">No submissions matched query.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredStudents.map(stu => {
                const initial = stu.name.charAt(0).toUpperCase();
                const totalSubs = stu.submissions.length;
                const pendingSubs = stu.submissions.filter(s => s.status === 'PENDING').length;
                const gradedSubs = stu.submissions.filter(s => s.status === 'GRADED').length;

                return (
                  <div
                    key={stu.email}
                    className="p-5 bg-white border border-slate-200 hover:border-indigo-400 hover:shadow-md rounded-2xl flex flex-col justify-between space-y-4 transition-all duration-300 group cursor-pointer"
                    onClick={() => { setSelectedStudentEmail(stu.email); setSearchQuery(''); }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 font-black text-sm shadow-2xs group-hover:scale-105 transition-transform duration-300">
                          {initial}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-sm text-slate-900 truncate group-hover:text-indigo-600 transition-colors">{stu.name}</h4>
                          <p className="text-[10px] text-slate-500 truncate font-mono">{stu.email}</p>
                          <div className="flex flex-wrap gap-1 mt-1">
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                              <Layers size={9} />
                              {stu.category}
                            </span>
                            {stu.mentor_name && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                                <UserCheck size={9} />
                                Mentor: <strong>{stu.mentor_name}</strong>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-2.5 py-1 rounded-xl shrink-0">
                        {totalSubs} {totalSubs === 1 ? 'Sub' : 'Subs'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[10px]">
                      <span className="text-slate-500 font-medium">
                        Mentor Graded: <strong className="text-emerald-600 font-bold">{gradedSubs}</strong> • Pending: <strong className="text-amber-600 font-bold">{pendingSubs}</strong>
                      </span>
                      <button className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-lg transition-all text-[11px] flex items-center gap-1 cursor-pointer">
                        <Eye size={11} />
                        <span>Inspect</span>
                      </button>
                    </div>
                  </div>
                );
              })}
              {filteredStudents.length === 0 && (
                <div className="sm:col-span-2 lg:col-span-3 py-16 text-center text-slate-400 bg-white border border-dashed border-slate-200 rounded-2xl space-y-2">
                  <FileText size={28} className="mx-auto text-slate-300" />
                  <p className="font-bold text-sm text-slate-700">No Student Submissions Yet</p>
                  <p className="text-xs text-slate-500">When assigned live students submit deliverables, they will appear here automatically for administrative monitoring.</p>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* 3. SUBMISSION INSPECTION MODAL (READ-ONLY MONITORING)       */}
      {/* ══════════════════════════════════════════════════════════════ */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {selectedSub && (
            <div onClick={() => setSelectedSub(null)} className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
              <motion.div 
                onClick={(e) => e.stopPropagation()} 
                initial={{ scale: 0.95, opacity: 0 }} 
                animate={{ scale: 1, opacity: 1 }} 
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white border border-slate-200 w-full max-w-lg rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
              >
                <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                      Submission Inspection (Monitoring Only)
                    </span>
                    <h3 className="font-extrabold text-base text-slate-900 mt-1">
                      {selectedSub.assignment_title}
                    </h3>
                  </div>
                  <button 
                    onClick={() => setSelectedSub(null)} 
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Student & Mentor Details */}
                <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Student</span>
                    <span className="font-bold text-slate-800">{selectedSub.student_name || 'Live Student'}</span>
                    <span className="text-[10px] text-slate-500 block font-mono">{selectedSub.student_email}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Assigned Mentor</span>
                    <span className="font-bold text-indigo-700">{selectedSub.mentor_name || 'Staff Mentor'}</span>
                    <span className="text-[10px] text-slate-500 block">Task Created by: {selectedSub.assignment_created_by || 'Staff'}</span>
                  </div>
                </div>

                {/* Submitted At */}
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Clock size={12} className="text-slate-400" />
                  <span>Submitted on: <strong>{new Date(selectedSub.submitted_at).toLocaleString()}</strong></span>
                </div>

                {/* Student Notes / Summary */}
                {selectedSub.notes && (
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-slate-400">Student Comments / Submission Notes</label>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 whitespace-pre-wrap">
                      {selectedSub.notes}
                    </div>
                  </div>
                )}

                {/* Deliverable File Download */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-slate-400">Attached Deliverable</label>
                  {selectedSub.file_submission ? (
                    <div className="p-3 bg-indigo-50/60 border border-indigo-200 rounded-xl flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FileText size={16} className="text-indigo-600" />
                        <div>
                          <span className="text-xs font-bold text-slate-800 block">Student Uploaded File</span>
                          <span className="text-[10px] text-slate-500">Click to download and inspect content</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadFileDirectly(selectedSub.file_submission!, `Submission_${selectedSub.student_name || 'Live_Student'}.pdf`)}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow-2xs transition-all cursor-pointer"
                      >
                        <Download size={12} />
                        <span>Download</span>
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-400 italic">
                      No attachment uploaded for this task.
                    </div>
                  )}
                </div>

                {/* Mentor Evaluation Section (Read-Only) */}
                <div className="space-y-2 p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] uppercase font-bold text-slate-500">Staff Mentor Evaluation</span>
                    <span className={`text-[9px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${
                      selectedSub.status === 'GRADED' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' :
                      selectedSub.status === 'REJECTED' ? 'bg-rose-50 border-rose-200 text-rose-700' :
                      'bg-amber-50 border-amber-200 text-amber-700'
                    }`}>
                      {selectedSub.status === 'GRADED' ? 'Evaluated' : selectedSub.status === 'REJECTED' ? 'Resubmission Requested' : 'Pending Mentor Review'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-slate-600 font-medium">Grade / Score Awarded:</span>
                    <span className="text-xs font-mono font-bold text-slate-900 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                      {selectedSub.grade ? selectedSub.grade : 'Pending Evaluation'}
                    </span>
                  </div>

                  {selectedSub.feedback && (
                    <div className="pt-2 border-t border-slate-200/80">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1">Mentor Feedback & Remarks</span>
                      <p className="text-xs text-slate-700 italic bg-white p-2.5 rounded-lg border border-slate-200">
                        "{selectedSub.feedback}"
                      </p>
                    </div>
                  )}
                </div>

                {/* Actions Button */}
                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Permanently delete this submission from ${selectedSub.student_name || 'student'}?`)) {
                        deleteSubmissionMutation.mutate(selectedSub.id);
                      }
                    }}
                    className="px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-xl text-xs transition-all cursor-pointer border border-rose-200/80 flex items-center gap-1.5"
                  >
                    <Trash2 size={13} />
                    <span>Delete Submission</span>
                  </button>
                  <button 
                    onClick={() => setSelectedSub(null)} 
                    className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition-all cursor-pointer shadow-xs text-center"
                  >
                    Close Inspection
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
};

export default LiveAssignmentsTab;
