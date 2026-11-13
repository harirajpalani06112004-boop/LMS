import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import { 
  FileText, Download, Trash2, Search, X, Loader2, ArrowLeft,
  Users, Tag, Sparkles
} from 'lucide-react';
import { downloadFileDirectly } from '../../../utils/downloadHelper';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDisplayDate } from '../../../utils/dateTimeUtils';

interface Submission {
  id: number;
  student_email: string;
  student_first_name?: string;
  student_last_name?: string;
  student_name?: string;
  student_category?: string;
  assignment_title: string;
  assignment_created_by?: string;
  submitted_at: string;
  status: 'PENDING' | 'GRADED' | 'REJECTED';
  grade?: string;
  feedback?: string;
  file_submission?: string;
  notes?: string;
  plagiarism_score?: number;
  student_delay_remaining_minutes?: number;
}

export const AssignmentsTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [subSearch, setSubSearch] = useState('');
  const [selectedStudentEmail, setSelectedStudentEmail] = useState<string | null>(null);

  const [liveMode, setLiveMode] = React.useState(localStorage.getItem('super_adminLiveMode') === 'true');
  React.useEffect(() => {
    const handleStorage = () => setLiveMode(localStorage.getItem('super_adminLiveMode') === 'true');
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Grading Modal states
  const [showGradeModal, setShowGradeModal] = useState(false);
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);
  const [gradeInput, setGradeInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');
  const [gradeAction, setGradeAction] = useState<'grade' | 'reject'>('grade');

  // Fetch Submissions (Course Mode Only)
  const { data: submissions = [] } = useQuery<Submission[]>({
    queryKey: ['staff-submissions-list', liveMode],
    queryFn: async () => {
      const res = await api.get('assignments/submissions/?live_mode=false');
      return res.data;
    },
    refetchInterval: 5000
  });

  // Grade/Evaluate Mutation
  const gradeMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSub) return;
      await api.post(`assignments/submissions/${selectedSub.id}/grade/`, {
        grade: gradeAction === 'grade' ? gradeInput : undefined,
        feedback: feedbackInput,
        action: gradeAction
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-submissions-list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
      setShowGradeModal(false);
      setSelectedSub(null);
      setGradeInput('');
      setFeedbackInput('');
      toast.success('Submission evaluation saved.');
    },
    onError: (err: any) => {
      const errMsg = err.response?.data?.error || 'Failed to submit grading.';
      toast.error(errMsg);
    }
  });

  const [isAiGrading, setIsAiGrading] = useState(false);
  const handleAiAutoGrade = async (subId: number) => {
    try {
      setIsAiGrading(true);
      const res = await api.post(`assignments/submissions/${subId}/ai-grade/`);
      toast.success(`AI Evaluated! Score: ${res.data.score}%`);
      setGradeInput(String(res.data.score));
      setFeedbackInput(res.data.feedback || '');
      setGradeAction('grade');
      queryClient.invalidateQueries({ queryKey: ['staff-submissions-list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
    } catch {
      toast.error('AI Auto-Grading failed.');
    } finally {
      setIsAiGrading(false);
    }
  };

  const deleteSubmissionMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`assignments/submissions/${id}/`);
    },
    onMutate: async (id: number) => {
      await queryClient.cancelQueries({ queryKey: ['staff-submissions-list', liveMode] });
      const previousSubmissions = queryClient.getQueryData(['staff-submissions-list', liveMode]);
      queryClient.setQueryData(['staff-submissions-list', liveMode], (old: any) =>
        (old || []).filter((s: any) => s.id !== id)
      );
      return { previousSubmissions };
    },
    onError: (_err, _id, context: any) => {
      if (context?.previousSubmissions) {
        queryClient.setQueryData(['staff-submissions-list', liveMode], context.previousSubmissions);
      }
      toast.error('Failed to delete submission.');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-submissions-list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
      toast.success('Submission deleted.');
    }
  });

  const deleteStudentDeliverablesMutation = useMutation({
    mutationFn: async (email: string) => {
      await api.delete(`assignments/submissions/delete_student/?email=${encodeURIComponent(email)}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-submissions-list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      setSelectedStudentEmail(null);
      toast.success('All deliverables for this student removed.');
    },
    onError: () => {
      toast.error('Failed to remove student deliverables.');
    }
  });

  const handleDeleteAllForStudent = (email: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete all assignment submissions for ${name}?`)) {
      deleteStudentDeliverablesMutation.mutate(email);
    }
  };

  const openGradeModal = (sub: Submission) => {
    setSelectedSub(sub);
    setGradeInput(sub.grade || '');
    setFeedbackInput(sub.feedback || '');
    setGradeAction(sub.status === 'REJECTED' ? 'reject' : 'grade');
    setShowGradeModal(true);
  };

  // Group submissions by student email
  const studentMap = new Map<string, {
    email: string;
    name: string;
    category: string;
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
        submissions: []
      });
    }
    studentMap.get(email)!.submissions.push(sub);
  });

  const studentsList = Array.from(studentMap.values());

  // Filter based on search query
  let filteredStudents = studentsList;
  const selectedStudentData = selectedStudentEmail ? studentMap.get(selectedStudentEmail) : null;
  let filteredSubsForStudent: Submission[] = [];

  if (selectedStudentEmail && selectedStudentData) {
    filteredSubsForStudent = selectedStudentData.submissions.filter(sub =>
      sub.assignment_title?.toLowerCase().includes(subSearch.toLowerCase()) ||
      sub.assignment_created_by?.toLowerCase().includes(subSearch.toLowerCase())
    );
  } else {
    filteredStudents = studentsList.filter(stu =>
      stu.name.toLowerCase().includes(subSearch.toLowerCase()) ||
      stu.email.toLowerCase().includes(subSearch.toLowerCase()) ||
      stu.category.toLowerCase().includes(subSearch.toLowerCase())
    );
  }

  return (
    <div className="space-y-6 text-xs animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Assignment Submissions Inbox</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Review student deliverables, evaluate submissions, and grade coursework across all enrolled students.
          </p>
          <span className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/25 text-primary text-[10px] font-extrabold uppercase tracking-wider">
            <Users size={11} />
            All Student Submissions — Global Multi-Domain View
          </span>
        </div>
      </div>

      {/* Filter and search */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-muted/20 border border-border/50 p-4 rounded-2xl">
        <span className="font-bold text-muted-foreground block">
          {selectedStudentData 
            ? `Student: ${selectedStudentData.name} • Domain: ${selectedStudentData.category} (${filteredSubsForStudent.length} tasks)`
            : `Total Enrolled Students: ${studentsList.length} with submitted tasks`}
        </span>
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3.5 top-3 text-muted-foreground" size={14} />
          <input
            type="text"
            value={subSearch}
            onChange={(e) => setSubSearch(e.target.value)}
            placeholder={
              selectedStudentData
                ? "Search assignment deliverables..."
                : "Search student by name, email, or domain..."
            }
            className="w-full h-10 pl-10 pr-4 bg-background border border-border rounded-xl outline-none focus:border-primary/45"
          />
        </div>
      </div>

      {/* Submissions Inbox View */}
      {selectedStudentData ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <button
              onClick={() => { setSelectedStudentEmail(null); setSubSearch(''); }}
              className="flex items-center gap-1 text-primary font-bold hover:underline cursor-pointer"
            >
              <ArrowLeft size={13} />
              <span>Back to Student Roster</span>
            </button>
            <button
              onClick={() => handleDeleteAllForStudent(selectedStudentData.email, selectedStudentData.name)}
              className="flex items-center gap-1 text-xs font-bold text-destructive hover:bg-destructive/10 px-3 py-1.5 rounded-xl border border-destructive/20 transition-colors w-fit cursor-pointer"
              title="Delete all deliverables for this student"
            >
              <Trash2 size={13} />
              <span>Delete All Deliverables</span>
            </button>
          </div>

          <div className="rounded-2xl border border-border bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border text-muted-foreground uppercase font-bold text-[10px] tracking-wider bg-muted/20">
                    <th className="py-3 px-4">Assignment Title</th>
                    <th className="py-3 px-4">Submitted At</th>
                    <th className="py-3 px-4">Evaluation Status</th>
                    <th className="py-3 px-4">Grade / Score</th>
                    <th className="py-3 px-4">Deliverable File</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredSubsForStudent.map(sub => (
                    <tr key={sub.id} className="hover:bg-muted/10 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-foreground/80">
                        <div>
                          <span>{sub.assignment_title}</span>
                          {sub.assignment_created_by && (
                            <span className="block text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                              By {sub.assignment_created_by}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-muted-foreground font-mono">
                        {sub.submitted_at ? formatDisplayDate(sub.submitted_at) : 'N/A'}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <span className={`inline-flex items-center gap-1 text-[9px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${
                            sub.status === 'GRADED' ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-500' :
                            sub.status === 'REJECTED' ? 'bg-destructive/10 border-destructive/25 text-destructive' :
                            'bg-amber-500/10 border-amber-500/25 text-amber-500'
                          }`}>
                            <span>{sub.status}</span>
                          </span>
                          {sub.student_delay_remaining_minutes !== undefined && sub.student_delay_remaining_minutes > 0 && (
                            <span className="block text-[9px] font-semibold text-amber-600 dark:text-amber-400">
                              Releases in {sub.student_delay_remaining_minutes}m
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold">
                        {sub.grade ? (
                          <span className="text-foreground">{sub.grade}</span>
                        ) : (
                          <span className="text-muted-foreground italic font-normal">Pending Score</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {sub.file_submission ? (
                          <button
                            type="button"
                            onClick={() => downloadFileDirectly(sub.file_submission!, `Submission_${selectedStudentData.name}_${sub.assignment_title}.pdf`)}
                            className="inline-flex items-center gap-1 text-primary font-bold hover:underline cursor-pointer"
                          >
                            <Download size={11} />
                            <span>Attachment</span>
                          </button>
                        ) : (
                          <span className="text-[10px] text-muted-foreground italic">No File</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {sub.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => handleAiAutoGrade(sub.id)}
                              disabled={isAiGrading}
                              className="px-2.5 py-1 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-bold rounded-lg text-xs flex items-center gap-1 cursor-pointer transition-all disabled:opacity-50"
                              title="Instant AI Auto-Grade"
                            >
                              <Sparkles size={11} className={isAiGrading ? 'animate-spin' : ''} />
                              <span>AI Grade</span>
                            </button>
                          )}
                          <button
                            onClick={() => openGradeModal(sub)}
                            className="px-2.5 py-1 bg-primary text-primary-foreground hover:brightness-110 font-bold rounded-lg transition-all text-xs inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FileText size={11} />
                            <span>{sub.status === 'GRADED' ? 'Review Score' : 'Evaluate'}</span>
                          </button>
                          <button
                            onClick={() => { if (window.confirm('Delete this submission?')) deleteSubmissionMutation.mutate(sub.id); }}
                            className="p-1.5 hover:bg-destructive/10 hover:text-destructive rounded-lg text-muted-foreground transition-colors cursor-pointer"
                            title="Delete Submission"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredSubsForStudent.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-muted-foreground font-medium">
                        No submissions matched search criteria for this student.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStudents.map(stu => {
            const pendingCount = stu.submissions.filter(s => s.status === 'PENDING').length;
            const gradedCount = stu.submissions.filter(s => s.status === 'GRADED').length;

            return (
              <div
                key={stu.email}
                onClick={() => setSelectedStudentEmail(stu.email)}
                className="bg-card border border-border p-4 rounded-2xl hover:border-primary/50 transition-all cursor-pointer flex flex-col justify-between group shadow-sm hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-sm text-foreground group-hover:text-primary transition-colors truncate">
                      {stu.name}
                    </h3>
                    <span className="shrink-0 text-[10px] font-mono px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                      {stu.submissions.length} Total
                    </span>
                  </div>
                  <p className="text-muted-foreground font-mono text-[11px] truncate mt-0.5">
                    {stu.email}
                  </p>
                  <div className="mt-2.5 flex items-center gap-1.5">
                    <Tag size={12} className="text-primary/70 shrink-0" />
                    <span className="text-[10px] font-bold text-foreground/80 bg-primary/5 px-2 py-0.5 rounded-md border border-primary/10 truncate">
                      {stu.category}
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-[11px]">
                  <div className="flex gap-2">
                    {pendingCount > 0 && (
                      <span className="text-amber-500 font-bold bg-amber-500/10 px-1.5 py-0.5 rounded">
                        {pendingCount} Pending
                      </span>
                    )}
                    {gradedCount > 0 && (
                      <span className="text-emerald-500 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded">
                        {gradedCount} Graded
                      </span>
                    )}
                  </div>
                  <span className="text-primary font-bold group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5">
                    View & Grade &rarr;
                  </span>
                </div>
              </div>
            );
          })}
          {filteredStudents.length === 0 && (
            <div className="sm:col-span-2 lg:col-span-3 py-16 text-center text-muted-foreground bg-card border border-dashed border-border rounded-2xl">
              No students found with assignment submissions matching your search.
            </div>
          )}
        </div>
      )}

      {/* Grade / Evaluation Modal */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showGradeModal && selectedSub && (
            <div onClick={() => setShowGradeModal(false)} className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
              <motion.div onClick={(e) => e.stopPropagation()} initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
                className="bg-card border border-border w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4"
              >
                <div className="flex justify-between items-center border-b border-border pb-3">
                  <h3 className="font-extrabold text-sm text-foreground">Grade Student Deliverable</h3>
                  <button onClick={() => setShowGradeModal(false)} className="cursor-pointer text-muted-foreground hover:text-foreground"><X size={16} /></button>
                </div>

                <div className="space-y-3">
                  <div className="p-3 bg-muted/30 border border-border/60 rounded-xl space-y-1">
                    <p className="text-[11px] font-bold text-foreground">{selectedSub.assignment_title}</p>
                    <p className="text-[10px] text-muted-foreground font-mono">{selectedSub.student_email}</p>
                    {selectedSub.file_submission && (
                      <div className="pt-1.5">
                        <button
                          type="button"
                          onClick={() => downloadFileDirectly(selectedSub.file_submission!, `Deliverable_${selectedSub.assignment_title}.pdf`)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 text-primary font-bold rounded-lg text-[10px] hover:bg-primary/20 transition-colors cursor-pointer"
                        >
                          <Download size={11} />
                          <span>Download Student Attachment</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setGradeAction('grade')}
                      className={`flex-1 py-1.5 rounded-xl font-bold text-xs border transition-all cursor-pointer ${
                        gradeAction === 'grade'
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-500'
                          : 'bg-muted/40 border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Approve & Grade
                    </button>
                    <button
                      type="button"
                      onClick={() => setGradeAction('reject')}
                      className={`flex-1 py-1.5 rounded-xl font-bold text-xs border transition-all cursor-pointer ${
                        gradeAction === 'reject'
                          ? 'bg-destructive/15 border-destructive text-destructive'
                          : 'bg-muted/40 border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Reject / Needs Revision
                    </button>
                  </div>

                  {gradeAction === 'grade' && (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[10px] text-muted-foreground uppercase font-bold">Grade / Score *</label>
                        <button
                          type="button"
                          onClick={() => handleAiAutoGrade(selectedSub.id)}
                          disabled={isAiGrading}
                          className="text-[10px] text-indigo-500 font-bold hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Sparkles size={10} className={isAiGrading ? 'animate-spin' : ''} />
                          <span>Auto-suggest with AI</span>
                        </button>
                      </div>
                      <input 
                        type="text" 
                        value={gradeInput} 
                        onChange={(e) => setGradeInput(e.target.value)} 
                        placeholder="e.g. 95/100, A+, Excellent" 
                        className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl font-semibold outline-none focus:border-primary" 
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Mentor Feedback & Comments</label>
                    <textarea 
                      value={feedbackInput} 
                      onChange={(e) => setFeedbackInput(e.target.value)} 
                      rows={3} 
                      placeholder="Provide constructive feedback for the student..." 
                      className="w-full p-3 bg-muted/40 border border-border rounded-xl outline-none focus:border-primary text-xs" 
                    />
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button 
                      onClick={() => setShowGradeModal(false)} 
                      className="flex-1 py-2.5 bg-muted rounded-xl font-bold cursor-pointer hover:bg-muted/80 transition-colors"
                    >
                      Cancel
                    </button>
                    <button 
                      onClick={() => gradeMutation.mutate()} 
                      disabled={gradeMutation.isPending} 
                      className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-xl font-bold hover:brightness-110 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all"
                    >
                      {gradeMutation.isPending && <Loader2 size={13} className="animate-spin" />}
                      <span>Submit Evaluation</span>
                    </button>
                  </div>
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

export const AssignmentTab = AssignmentsTab;
export default AssignmentsTab;
