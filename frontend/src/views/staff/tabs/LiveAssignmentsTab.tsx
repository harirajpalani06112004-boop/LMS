import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import { 
  FileText, Download, Upload, Trash2, Search, X, Loader2, ArrowLeft,
  Users, Calendar, Plus, CheckCircle2,
  Sparkles, Layers, CheckSquare, Square, Edit2
} from 'lucide-react';
import { downloadFileDirectly } from '../../../utils/downloadHelper';
import { cleanDisplayName } from '../../../utils/stringUtils';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDisplayDate } from '../../../utils/dateTimeUtils';

interface Submission {
  id: number;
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

interface LiveAssignmentItem {
  id: number;
  title: string;
  description: string;
  course?: number;
  course_title?: string;
  due_date?: string;
  max_score: number;
  is_active: boolean;
  created_by_id?: number;
  created_by_name?: string;
}

interface StudentOption {
  id: number;
  name?: string;
  first_name?: string;
  last_name?: string;
  email: string;
  role?: string;
  enrolled_categories?: any[];
}

const cleanPersonName = (name?: string, fallback = 'Mentor') => {
  if (!name) return fallback;
  const clean = name.replace(/[\w.-]+@[\w.-]+\.\w+/g, '').trim();
  return clean || fallback;
};

export const LiveAssignmentsTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const [activeTab, setActiveTab] = useState<'inbox' | 'manage'>('inbox');
  const [subSearch, setSubSearch] = useState('');
  const [selectedStudentEmail, setSelectedStudentEmail] = useState<string | null>(null);

  // New Assignment Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [dueTimeHour, setDueTimeHour] = useState('11');
  const [dueTimeMinute, setDueTimeMinute] = useState('59');
  const [dueTimePeriod, setDueTimePeriod] = useState<'AM' | 'PM'>('PM');
  const [newMaxScore, setNewMaxScore] = useState('100');
  const [newAttachmentUrl, setNewAttachmentUrl] = useState('');
  const [uploadedFileUrl, setUploadedFileUrl] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [menteeSearchTerm, setMenteeSearchTerm] = useState('');

  // Grading Modal states
  const [showGradeModal, setShowGradeModal] = useState(false);
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);
  const [gradeInput, setGradeInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');
  const [gradeAction, setGradeAction] = useState<'grade' | 'reject'>('grade');

  // 1. Fetch Submissions (Live Mode Only for this Mentor)
  const { data: submissions = [] } = useQuery<Submission[]>({
    queryKey: ['staff-live-submissions-list'],
    queryFn: async () => {
      const res = await api.get('assignments/submissions/?live_mode=true');
      return Array.isArray(res.data) ? res.data : (res.data?.results || []);
    },
    refetchInterval: 15000,
  });

  // 2. Fetch Assignments created by this mentor
  const { data: assignments = [], isLoading: loadingAssignments } = useQuery<LiveAssignmentItem[]>({
    queryKey: ['staff-live-assignments-manage'],
    queryFn: async () => {
      const res = await api.get('assignments/?is_live=true');
      return Array.isArray(res.data) ? res.data : (res.data?.results || []);
    },
  });

  // 3. Fetch Assigned Mentees (Try dedicated mentor endpoint first, fallback to students endpoint)
  const { data: mentees = [] } = useQuery<StudentOption[]>({
    queryKey: ['staff-assigned-mentees-options'],
    queryFn: async () => {
      try {
        const res = await api.get('meet/mentor/assigned-students/');
        const data = Array.isArray(res.data) ? res.data : (res.data?.results || []);
        if (data && data.length > 0) return data;
      } catch {
        // quiet fallback to all live mentees
      }
      try {
        const res2 = await api.get('students/?live_mode=true');
        return Array.isArray(res2.data) ? res2.data : (res2.data?.results || []);
      } catch {
        return [];
      }
    },
    refetchInterval: 15000,
  });

  const getStudentDisplayName = (st: StudentOption) => {
    return cleanDisplayName(st, st.name || `${st.first_name || ''} ${st.last_name || ''}`.trim() || 'Student');
  };

  const handleFileStarterUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingFile(true);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.post('core/upload/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadedFileUrl(res.data.url);
      setUploadedFileName(file.name);
      toast.success(`Project file uploaded: ${file.name}`);
    } catch {
      toast.error('Failed to upload project starter file.');
    } finally {
      setIsUploadingFile(false);
    }
  };

  const openCreateModal = () => {
    setEditingTaskId(null);
    setNewTitle('');
    setNewDescription('');
    const tmrw = new Date(Date.now() + 86400000);
    setNewDueDate(tmrw.toISOString().split('T')[0]);
    setDueTimeHour('11');
    setDueTimeMinute('59');
    setDueTimePeriod('PM');
    setNewMaxScore('100');
    setNewAttachmentUrl('');
    setUploadedFileUrl('');
    setUploadedFileName('');
    setSelectedStudentIds(mentees.map(m => m.id));
    setMenteeSearchTerm('');
    setShowCreateModal(true);
  };

  const handleOpenEditModal = (task: any) => {
    setEditingTaskId(task.id);
    setNewTitle(task.title || '');
    setNewDescription(task.description || '');
    setNewMaxScore(String(task.max_score || 100));

    if (task.due_date) {
      const d = new Date(task.due_date);
      setNewDueDate(d.toISOString().split('T')[0]);
      let hours = d.getHours();
      const period = hours >= 12 ? 'PM' : 'AM';
      if (hours > 12) hours -= 12;
      if (hours === 0) hours = 12;
      setDueTimeHour(hours.toString().padStart(2, '0'));
      setDueTimeMinute(d.getMinutes().toString().padStart(2, '0'));
      setDueTimePeriod(period);
    } else {
      setNewDueDate('');
      setDueTimeHour('11');
      setDueTimeMinute('59');
      setDueTimePeriod('PM');
    }

    try {
      if (task.file_attachment?.startsWith('{')) {
        const parsed = JSON.parse(task.file_attachment);
        setUploadedFileUrl(parsed.file_url || '');
        setUploadedFileName(parsed.file_name || '');
        setNewAttachmentUrl(parsed.link_url || '');
      } else {
        setUploadedFileUrl(task.file_attachment || '');
        setUploadedFileName(task.file_attachment ? task.file_attachment.split('/').pop() || 'file' : '');
        setNewAttachmentUrl('');
      }
    } catch {
      setNewAttachmentUrl(task.file_attachment || '');
      setUploadedFileUrl('');
      setUploadedFileName('');
    }

    const studentIds = (task.students || []).map((s: any) => typeof s === 'object' ? s.id : Number(s));
    setSelectedStudentIds(studentIds.length > 0 ? studentIds : mentees.map(m => m.id));
    setMenteeSearchTerm('');
    setShowCreateModal(true);
  };

  // Auto-sync selected students if mentees data arrives after modal is opened
  useEffect(() => {
    if (showCreateModal && selectedStudentIds.length === 0 && mentees.length > 0) {
      setSelectedStudentIds(mentees.map(m => m.id));
    }
  }, [showCreateModal, mentees]);

  const filteredModalMentees = mentees.filter((m) => {
    if (!menteeSearchTerm.trim()) return true;
    const term = menteeSearchTerm.toLowerCase();
    const fullName = getStudentDisplayName(m).toLowerCase();
    return fullName.includes(term) || (m.email || '').toLowerCase().includes(term);
  });

  const handleToggleSelectAllModalMentees = () => {
    if (selectedStudentIds.length === filteredModalMentees.length && filteredModalMentees.length > 0) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(filteredModalMentees.map(m => m.id));
    }
  };

  const handleModalMenteeCheckbox = (id: number) => {
    setSelectedStudentIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  // Create Assignment Mutation
  const createAssignmentMutation = useMutation({
    mutationFn: async () => {
      if (!newTitle.trim()) {
        throw new Error('Please enter an assignment title');
      }
      if (selectedStudentIds.length === 0) {
        throw new Error('Please select at least 1 mentee to assign this task');
      }

      let finalDueDate: string | undefined = undefined;
      if (newDueDate) {
        let hourNum = parseInt(dueTimeHour || '11', 10);
        if (dueTimePeriod === 'PM' && hourNum < 12) hourNum += 12;
        if (dueTimePeriod === 'AM' && hourNum === 12) hourNum = 0;
        const safeMinute = Math.min(59, Math.max(0, parseInt(dueTimeMinute || '59', 10) || 0)).toString().padStart(2, '0');
        const formattedTime = `${hourNum.toString().padStart(2, '0')}:${safeMinute}:00`;
        finalDueDate = new Date(`${newDueDate}T${formattedTime}`).toISOString();
      }

      let finalAttachment: string | undefined = undefined;
      if (uploadedFileUrl && newAttachmentUrl.trim()) {
        finalAttachment = JSON.stringify({
          file_url: uploadedFileUrl,
          file_name: uploadedFileName,
          link_url: newAttachmentUrl.trim()
        });
      } else if (uploadedFileUrl) {
        finalAttachment = JSON.stringify({
          file_url: uploadedFileUrl,
          file_name: uploadedFileName
        });
      } else if (newAttachmentUrl.trim()) {
        finalAttachment = newAttachmentUrl.trim();
      }

      const payload: any = {
        title: newTitle.trim(),
        description: newDescription.trim(),
        max_score: Number(newMaxScore) || 100,
        due_date: finalDueDate,
        attachment: finalAttachment,
        students: selectedStudentIds,
      };
      const res = await api.post('assignments/', payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-live-assignments-manage'] });
      setShowCreateModal(false);
      setNewTitle('');
      setNewDescription('');
      setNewDueDate('');
      setNewMaxScore('100');
      setNewAttachmentUrl('');
      setUploadedFileUrl('');
      setUploadedFileName('');
      setSelectedStudentIds([]);
      toast.success('Live assignment published to mentees successfully!');
    },
    onError: (err: any) => {
      const errMsg = err.response?.data?.detail || err.response?.data?.error || err.message || 'Failed to create assignment';
      toast.error(errMsg);
    }
  });

  // Update Assignment Mutation
  const updateAssignmentMutation = useMutation({
    mutationFn: async () => {
      if (!editingTaskId) return;
      if (!newTitle.trim()) {
        throw new Error('Please enter an assignment title');
      }
      if (selectedStudentIds.length === 0) {
        throw new Error('Please select at least 1 mentee to assign this task');
      }

      let finalDueDate: string | undefined = undefined;
      if (newDueDate) {
        let hourNum = parseInt(dueTimeHour || '11', 10);
        if (dueTimePeriod === 'PM' && hourNum < 12) hourNum += 12;
        if (dueTimePeriod === 'AM' && hourNum === 12) hourNum = 0;
        const safeMinute = Math.min(59, Math.max(0, parseInt(dueTimeMinute || '59', 10) || 0)).toString().padStart(2, '0');
        const formattedTime = `${hourNum.toString().padStart(2, '0')}:${safeMinute}:00`;
        finalDueDate = new Date(`${newDueDate}T${formattedTime}`).toISOString();
      }

      let finalAttachment: string | undefined = undefined;
      if (uploadedFileUrl && newAttachmentUrl.trim()) {
        finalAttachment = JSON.stringify({
          file_url: uploadedFileUrl,
          file_name: uploadedFileName,
          link_url: newAttachmentUrl.trim()
        });
      } else if (uploadedFileUrl) {
        finalAttachment = JSON.stringify({
          file_url: uploadedFileUrl,
          file_name: uploadedFileName
        });
      } else if (newAttachmentUrl.trim()) {
        finalAttachment = newAttachmentUrl.trim();
      }

      const payload: any = {
        title: newTitle.trim(),
        description: newDescription.trim(),
        max_score: Number(newMaxScore) || 100,
        due_date: finalDueDate,
        attachment: finalAttachment,
        students: selectedStudentIds,
      };

      const res = await api.patch(`assignments/${editingTaskId}/`, payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-live-assignments-manage'] });
      setShowCreateModal(false);
      setEditingTaskId(null);
      setNewTitle('');
      setNewDescription('');
      setNewDueDate('');
      setNewMaxScore('100');
      setNewAttachmentUrl('');
      setUploadedFileUrl('');
      setUploadedFileName('');
      setSelectedStudentIds([]);
      toast.success('Assignment updated successfully!');
    },
    onError: (err: any) => {
      const errMsg = err.response?.data?.detail || err.response?.data?.error || err.message || 'Failed to update assignment';
      toast.error(errMsg);
    }
  });

  // Delete Assignment Mutation
  const deleteAssignmentMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`assignments/${id}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-live-assignments-manage'] });
      toast.success('Assignment removed.');
    },
    onError: () => {
      toast.error('Failed to delete assignment.');
    }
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
      queryClient.invalidateQueries({ queryKey: ['staff-live-submissions-list'] });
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
      queryClient.invalidateQueries({ queryKey: ['staff-live-submissions-list'] });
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-live-submissions-list'] });
      toast.success('Submission deleted.');
    }
  });

  const openGradeModal = (sub: Submission) => {
    setSelectedSub(sub);
    setGradeInput(sub.grade || '');
    setFeedbackInput(sub.feedback || '');
    setGradeAction(sub.status === 'REJECTED' ? 'reject' : 'grade');
    setShowGradeModal(true);
  };

  const toggleStudentSelection = (sId: number) => {
    setSelectedStudentIds(prev => 
      prev.includes(sId) ? prev.filter(id => id !== sId) : [...prev, sId]
    );
  };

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
    const rawName = sub.student_first_name || sub.student_last_name 
      ? `${sub.student_first_name || ''} ${sub.student_last_name || ''}`.trim()
      : sub.student_name || 'Student';
    const name = cleanPersonName(rawName, 'Student');
    const category = sub.student_category || 'AI Domain';
    
    if (!studentMap.has(email)) {
      studentMap.set(email, {
        email,
        name,
        category,
        mentor_name: cleanPersonName(sub.mentor_name || (sub as any).assigned_staff_name, 'Staff Mentor'),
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
      stu.category.toLowerCase().includes(subSearch.toLowerCase())
    );
  }

  const nowMs = Date.now();
  const filteredAssignments = assignments
    .filter(a => 
      a.title.toLowerCase().includes(subSearch.toLowerCase()) ||
      (a.description || '').toLowerCase().includes(subSearch.toLowerCase())
    )
    .sort((a, b) => {
      const isExpiredA = a.due_date ? new Date(a.due_date).getTime() < nowMs : false;
      const isExpiredB = b.due_date ? new Date(b.due_date).getTime() < nowMs : false;
      if (!isExpiredA && isExpiredB) return -1;
      if (isExpiredA && !isExpiredB) return 1;
      return Number(b.id) - Number(a.id);
    });

  return (
    <div className="space-y-6 text-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Live Assignments Hub</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Assign homework deliverables to mentees, grade submissions, and provide direct mentor feedback.
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          {/* Sub-Tabs Switcher */}
          <div className="flex items-center bg-muted/60 p-1 rounded-xl border border-border">
            <button
              type="button"
              onClick={() => { setActiveTab('inbox'); setSelectedStudentEmail(null); }}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                activeTab === 'inbox' ? 'bg-primary text-primary-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Submissions Inbox ({submissions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('manage')}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                activeTab === 'manage' ? 'bg-primary text-primary-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Manage & Assign Tasks ({assignments.length})
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#009e86] hover:bg-[#008773] text-white font-bold rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <Plus size={14} />
            <span>Assign New Task</span>
          </button>
        </div>
      </div>

      {/* ── SUBMISSION INBOX TAB ── */}
      {activeTab === 'inbox' && (
        <div className="space-y-4">
          {/* Filter and search */}
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-muted/20 border border-border/50 p-4 rounded-2xl">
            <span className="font-bold text-muted-foreground block">
              {selectedStudentData 
                ? `Student: ${selectedStudentData.name} • Domain: ${selectedStudentData.category} (${filteredSubsForStudent.length} tasks)`
                : `Total Mentees with Submissions: ${studentsList.length} profiles`}
            </span>
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3.5 top-3 text-muted-foreground" size={14} />
              <input
                type="text"
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
                placeholder={selectedStudentData ? "Search tasks..." : "Search student by name, email, or domain..."}
                className="w-full h-10 pl-10 pr-4 bg-background border border-border rounded-xl outline-none focus:border-primary/45 font-medium"
              />
            </div>
          </div>

          {/* Submissions Details or Roster */}
          {selectedStudentData ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => { setSelectedStudentEmail(null); setSubSearch(''); }}
                  className="flex items-center gap-1 text-primary font-bold hover:underline cursor-pointer"
                >
                  <ArrowLeft size={13} />
                  <span>Back to All Students</span>
                </button>
                <span className="text-xs font-semibold px-3 py-1 bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/30 rounded-full flex items-center gap-1">
                  <Layers size={11} />
                  Domain: <strong className="font-bold">{selectedStudentData.category}</strong>
                </span>
              </div>

              <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border text-muted-foreground uppercase font-bold text-[10px] tracking-wider bg-muted/20">
                        <th className="py-3 px-4">Homework Task</th>
                        <th className="py-3 px-4">Created By</th>
                        <th className="py-3 px-4">File Deliverable</th>
                        <th className="py-3 px-4">Evaluation Status</th>
                        <th className="py-3 px-4">Grade Score</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredSubsForStudent.map(sub => (
                        <tr key={sub.id} className="hover:bg-muted/10 transition-colors">
                          <td className="py-3.5 px-4 font-bold text-foreground/80">{sub.assignment_title}</td>
                          <td className="py-3.5 px-4 text-[11px] font-semibold text-primary">
                            {sub.assignment_created_by || 'Staff Mentor'}
                          </td>
                          <td className="py-3.5 px-4">
                            {sub.file_submission ? (
                              <button
                                type="button"
                                onClick={() => downloadFileDirectly(sub.file_submission!, `Submission_${sub.student_name || sub.student_email || 'Live_Student'}`)}
                                className="inline-flex items-center gap-1 text-primary font-bold hover:underline cursor-pointer"
                              >
                                <Download size={12} />
                                <span>Download File</span>
                              </button>
                            ) : (
                              <span className="text-muted-foreground italic">No file attached</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`inline-block text-[9px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${
                              sub.status === 'GRADED' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' :
                              sub.status === 'REJECTED' ? 'bg-destructive/10 border-destructive/20 text-destructive' :
                              'bg-amber-500/10 border-amber-500/20 text-amber-500'
                            }`}>
                              {sub.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-foreground/75 font-mono">{sub.grade || 'N/A'}</td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => openGradeModal(sub)}
                                className="px-2.5 py-1 bg-primary text-primary-foreground hover:brightness-110 font-bold rounded-lg cursor-pointer text-xs"
                              >
                                {sub.status === 'PENDING' ? 'Grade' : 'Review'}
                              </button>
                              <button
                                type="button"
                                onClick={() => { if (window.confirm('Delete submission?')) deleteSubmissionMutation.mutate(sub.id); }}
                                className="p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg cursor-pointer"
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
                          <td colSpan={6} className="py-12 text-center text-muted-foreground font-medium">No submissions matched query.</td>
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

                return (
                  <div
                    key={stu.email}
                    className="p-5 bg-card border border-border/80 hover:border-primary/45 hover:shadow-md rounded-2xl flex flex-col justify-between space-y-4 transition-all duration-300 group cursor-pointer"
                    onClick={() => { setSelectedStudentEmail(stu.email); setSubSearch(''); }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-primary/10 to-accent/15 border border-primary/10 flex items-center justify-center text-primary font-bold text-sm shadow-sm group-hover:scale-105 transition-transform duration-300">
                          {initial}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-sm text-foreground truncate group-hover:text-primary transition-colors">{stu.name}</h4>
                          <div className="flex flex-wrap gap-1 mt-1">
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/30">
                              <Layers size={10} />
                              Domain: <strong className="font-bold">{stu.category}</strong>
                            </span>
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-extrabold text-primary bg-primary/5 border border-primary/15 px-2.5 py-1 rounded-xl shrink-0">
                        {totalSubs} {totalSubs === 1 ? 'Sub' : 'Subs'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-border/40 text-[10px]">
                      <span className="text-muted-foreground font-semibold">
                        Pending: <strong className={pendingSubs > 0 ? 'text-amber-500 font-mono' : 'text-muted-foreground'}>{pendingSubs} Tasks</strong>
                      </span>
                      <button type="button" className="px-3 py-1 bg-primary text-primary-foreground font-bold rounded-lg hover:brightness-110 transition-all text-[11px] flex items-center gap-1 cursor-pointer">
                        <span>Review Deliverables</span>
                      </button>
                    </div>
                  </div>
                );
              })}
              {filteredStudents.length === 0 && (
                <div className="sm:col-span-2 lg:col-span-3 py-16 text-center text-muted-foreground bg-card border border-dashed border-border rounded-2xl space-y-2">
                  <FileText size={24} className="mx-auto text-muted-foreground/50" />
                  <p className="font-bold text-sm text-foreground">No Submissions from Mentees Yet</p>
                  <p className="text-[11px]">When your assigned live students upload homework or deliverables, they will appear here automatically.</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── MANAGE & ASSIGN TASKS TAB ── */}
      {activeTab === 'manage' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-muted/20 border border-border/50 p-4 rounded-2xl">
            <span className="font-bold text-muted-foreground">
              Total Live Assignments: {assignments.length} tasks assigned to mentees
            </span>
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3.5 top-3 text-muted-foreground" size={14} />
              <input
                type="text"
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
                placeholder="Search assigned tasks by title..."
                className="w-full h-10 pl-10 pr-4 bg-background border border-border rounded-xl outline-none focus:border-primary/45 font-medium"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredAssignments.map(task => (
              <div key={task.id} className="p-5 bg-card border border-border rounded-2xl shadow-xs flex flex-col justify-between space-y-3 hover:border-primary/40 transition-colors">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-sm text-foreground leading-snug line-clamp-2">{task.title}</h3>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(task)}
                        className="p-1.5 text-muted-foreground hover:text-amber-600 hover:bg-amber-500/10 rounded-lg cursor-pointer transition"
                        title="Edit Assignment"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => { if (window.confirm('Delete this assignment?')) deleteAssignmentMutation.mutate(task.id); }}
                        className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg cursor-pointer shrink-0 transition"
                        title="Delete Task"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <p className="text-muted-foreground text-[11px] line-clamp-3 mt-1.5 whitespace-pre-wrap">
                    {task.description || 'No detailed instructions provided.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-border/60 space-y-2 text-[10px]">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Calendar size={11} className="text-primary/70" />
                      Due: <strong className="text-foreground">{task.due_date ? formatDisplayDate(task.due_date) : 'No Deadline'}</strong>
                    </span>
                    <span className="font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                      Max {task.max_score} Pts
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-muted-foreground pt-1">
                    <span className="font-semibold text-primary">
                      Assigned by: {cleanPersonName(task.created_by_name, 'You (Mentor)')}
                    </span>
                    {task.due_date && (
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                        new Date(task.due_date).getTime() < nowMs
                          ? 'bg-rose-500/10 border-rose-500/20 text-rose-500'
                          : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'
                      }`}>
                        {new Date(task.due_date).getTime() < nowMs ? 'Deadline Passed' : 'Active'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {filteredAssignments.length === 0 && !loadingAssignments && (
              <div className="sm:col-span-2 lg:col-span-3 py-16 text-center text-muted-foreground bg-card border border-dashed border-border rounded-2xl space-y-3">
                <FileText size={28} className="mx-auto text-muted-foreground/40" />
                <p className="font-bold text-sm text-foreground">No Live Assignments Assigned Yet</p>
                <p className="text-[11px]">Click "Assign New Task" above to create homework or project deliverables for your mentees.</p>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground font-bold rounded-xl shadow-xs hover:brightness-110 cursor-pointer text-xs"
                >
                  <Plus size={13} />
                  <span>Assign New Task Now</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── CREATE NEW ASSIGNMENT MODAL (Rendered at Body Level to Cover Full Viewport) ── */}
      {mounted && typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showCreateModal && (
            <div 
              onClick={() => setShowCreateModal(false)}
              className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
            >
              <motion.div 
                onClick={(e) => e.stopPropagation()} 
                initial={{ scale: 0.96, opacity: 0 }} 
                animate={{ scale: 1, opacity: 1 }} 
                exit={{ scale: 0.96, opacity: 0 }}
                className="max-w-2xl w-full bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-border shadow-2xl p-4 sm:p-6 space-y-4 my-auto max-h-[90vh] overflow-y-auto"
              >
                <div className="flex justify-between items-center border-b border-slate-200 dark:border-border pb-3">
                  <div>
                    <h3 className="font-bold text-base text-slate-900 dark:text-foreground">
                      {editingTaskId ? 'Edit Live Assignment' : 'Assign Live Task'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-muted-foreground">
                      {editingTaskId ? 'Update deliverable instructions, deadline, and assigned mentees.' : 'Deliverable will be published to your live mentees immediately.'}
                    </p>
                  </div>
                  <button 
                    type="button"
                    onClick={() => setShowCreateModal(false)} 
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-muted cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="space-y-4">
                  {/* Target Student(s) Section Matching Image 1 */}
                  <div className="space-y-3.5 bg-slate-50/80 dark:bg-muted/30 p-4 rounded-xl border border-slate-200 dark:border-border">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-foreground">
                            Target Student(s) *
                          </label>
                          <span className="text-[11px] text-slate-500 dark:text-muted-foreground">
                            Select 1 student for a 1:1 session or multiple for a group
                          </span>
                        </div>

                        {/* Dynamic Badge */}
                        {selectedStudentIds.length === 1 ? (
                          <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 font-bold text-[10px] border border-blue-200 dark:border-blue-800">
                            1-on-1 Task
                          </span>
                        ) : selectedStudentIds.length > 1 ? (
                          <span className="px-2.5 py-1 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 font-bold text-[10px] border border-purple-200 dark:border-purple-800">
                            Cohort Task ({selectedStudentIds.length} Selected)
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-muted text-slate-500 dark:text-muted-foreground font-medium text-[10px]">
                            0 Selected
                          </span>
                        )}
                      </div>

                      {/* Search Bar & Select All */}
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                          <input
                            type="text"
                            value={menteeSearchTerm}
                            onChange={(e) => setMenteeSearchTerm(e.target.value)}
                            placeholder="Search student by name..."
                            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-border bg-white dark:bg-background focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-primary font-medium"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleToggleSelectAllModalMentees}
                          className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-border bg-white dark:bg-background hover:bg-slate-100 dark:hover:bg-muted text-slate-700 dark:text-foreground whitespace-nowrap cursor-pointer transition"
                        >
                          {selectedStudentIds.length === filteredModalMentees.length && filteredModalMentees.length > 0
                            ? 'Deselect All'
                            : `Select All (${filteredModalMentees.length})`}
                        </button>
                      </div>

                      {/* Mentee Checkbox List */}
                      <div className="border border-slate-200 dark:border-border rounded-xl p-2 max-h-40 overflow-y-auto space-y-1 bg-white dark:bg-background">
                        {filteredModalMentees.length === 0 ? (
                          <div className="text-xs text-slate-400 dark:text-muted-foreground text-center py-4">
                            No assigned mentees found.
                          </div>
                        ) : (
                          filteredModalMentees.map((st) => {
                            const isChecked = selectedStudentIds.includes(st.id);
                            const displayName = getStudentDisplayName(st);
                            const initial = displayName ? displayName[0].toUpperCase() : 'S';
                            return (
                              <label
                                key={st.id}
                                className={`flex items-center justify-between p-2 rounded-lg cursor-pointer text-xs transition ${
                                  isChecked ? 'bg-slate-100/90 dark:bg-muted font-bold' : 'hover:bg-slate-50 dark:hover:bg-muted/50'
                                }`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-primary/10 text-slate-700 dark:text-primary flex items-center justify-center font-bold text-[11px]">
                                    {initial}
                                  </div>
                                  <div>
                                    <div className="text-slate-900 dark:text-foreground font-semibold">{displayName}</div>
                                    <div className="text-[10px] text-slate-400 dark:text-muted-foreground font-normal">{st.role === 'STAFF' ? 'Mentor' : 'Student'}</div>
                                  </div>
                                </div>
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => handleModalMenteeCheckbox(st.id)}
                                  className="rounded border-slate-300 dark:border-border text-slate-900 dark:text-primary focus:ring-slate-900 cursor-pointer"
                                />
                              </label>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Assignment Title */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-foreground mb-1">
                      Assignment Title *
                    </label>
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="e.g. Build Full Stack Auth Flow with JWT & MySQL"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-border bg-slate-50 dark:bg-muted/30 focus:bg-white dark:focus:bg-background focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-primary font-medium"
                    />
                  </div>

                  {/* Task Description */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-foreground mb-1">
                      Task Description & Deliverable Instructions *
                    </label>
                    <textarea
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      rows={3}
                      placeholder="Outline requirements, submission guidelines, expected deliverables, and test cases..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-border bg-slate-50 dark:bg-muted/30 focus:bg-white dark:focus:bg-background focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-primary font-medium"
                    />
                  </div>

                  {/* Date, Time (12-Hr AM/PM), and Max Score */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-foreground mb-1">Date *</label>
                      <input
                        type="date"
                        value={newDueDate}
                        onChange={(e) => setNewDueDate(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-border bg-slate-50 dark:bg-muted/30 focus:bg-white dark:focus:bg-background focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-primary font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-foreground mb-1">Start Time (12-Hr AM/PM) *</label>
                      <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-muted/30 border border-slate-200 dark:border-border rounded-xl p-1 focus-within:ring-2 focus-within:ring-slate-900 dark:focus-within:ring-primary focus-within:bg-white dark:focus-within:bg-background transition-all">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={2}
                          value={dueTimeHour}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '');
                            if (val === '') { setDueTimeHour(''); return; }
                            const num = Math.min(12, Math.max(1, parseInt(val, 10) || 1));
                            setDueTimeHour(String(num));
                          }}
                          onBlur={() => {
                            const num = parseInt(dueTimeHour, 10);
                            if (!num || num < 1 || num > 12) setDueTimeHour('11');
                            else setDueTimeHour(String(num).padStart(2, '0'));
                          }}
                          placeholder="HH"
                          title="Custom Hour (1-12)"
                          className="w-12 px-1.5 py-1 text-xs font-bold text-center rounded-lg bg-white dark:bg-card border border-slate-200 dark:border-border focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-primary"
                        />

                        <span className="font-bold text-slate-400">:</span>

                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={2}
                          value={dueTimeMinute}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '');
                            if (val === '') { setDueTimeMinute(''); return; }
                            const num = Math.min(59, Math.max(0, parseInt(val, 10) || 0));
                            setDueTimeMinute(String(num));
                          }}
                          onBlur={() => {
                            if (dueTimeMinute === '') setDueTimeMinute('59');
                            else setDueTimeMinute(dueTimeMinute.padStart(2, '0'));
                          }}
                          placeholder="MM"
                          title="Custom Minutes (0-59)"
                          className="w-12 px-1.5 py-1 text-xs font-bold text-center rounded-lg bg-white dark:bg-card border border-slate-200 dark:border-border focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-primary"
                        />

                        {/* AM / PM Toggle */}
                        <div className="flex items-center rounded-lg border border-slate-200 dark:border-border overflow-hidden bg-slate-100 dark:bg-muted p-0.5 ml-auto">
                          <button
                            type="button"
                            onClick={() => setDueTimePeriod('AM')}
                            className={`px-2 py-1 text-[11px] font-bold rounded-md transition cursor-pointer ${
                              dueTimePeriod === 'AM'
                                ? 'bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground shadow-xs'
                                : 'text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-foreground'
                            }`}
                          >
                            AM
                          </button>
                          <button
                            type="button"
                            onClick={() => setDueTimePeriod('PM')}
                            className={`px-2 py-1 text-[11px] font-bold rounded-md transition cursor-pointer ${
                              dueTimePeriod === 'PM'
                                ? 'bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground shadow-xs'
                                : 'text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-foreground'
                            }`}
                          >
                            PM
                          </button>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-foreground mb-1">Max Score Marks *</label>
                      <input
                        type="number"
                        min={1}
                        value={newMaxScore}
                        onChange={(e) => setNewMaxScore(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-border bg-slate-50 dark:bg-muted/30 focus:bg-white dark:focus:bg-background focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-primary font-bold font-mono"
                      />
                    </div>
                  </div>

                  {/* Project Files, Starter ZIP & Cloud Drive Links */}
                  <div className="space-y-2.5 bg-slate-50/80 dark:bg-muted/30 p-3.5 rounded-xl border border-slate-200 dark:border-border">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-700 dark:text-foreground">
                        Project Files, Starter ZIP & Cloud Links (Optional)
                      </label>
                      <span className="text-[10px] text-slate-400 font-medium">Upload ZIP or add Drive link</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* 1. Direct Project File / ZIP Upload */}
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                          Upload Starter File (.zip, .pdf, .docx...)
                        </label>
                        {uploadedFileUrl ? (
                          <div className="flex items-center justify-between gap-2 h-10 px-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800">
                            <div className="flex items-center gap-2 truncate">
                              <FileText size={14} className="shrink-0 text-emerald-600" />
                              <span className="text-xs font-bold truncate">{uploadedFileName || uploadedFileUrl.split('/').pop()}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => { setUploadedFileUrl(''); setUploadedFileName(''); }}
                              className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                              title="Remove file"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <label className="flex items-center justify-center gap-2 h-10 px-3 bg-white dark:bg-card border border-dashed border-slate-300 dark:border-border rounded-xl cursor-pointer hover:border-slate-900 transition text-xs font-bold text-slate-600">
                            {isUploadingFile ? (
                              <Loader2 size={14} className="animate-spin text-slate-900" />
                            ) : (
                              <Upload size={14} className="text-slate-700" />
                            )}
                            <span>{isUploadingFile ? 'Uploading project file...' : 'Choose Project ZIP / File'}</span>
                            <input
                              type="file"
                              onChange={handleFileStarterUpload}
                              disabled={isUploadingFile}
                              className="hidden"
                              accept=".zip,.rar,.tar,.gz,.7z,.pdf,.docx,.doc,.txt,.json,.js,.ts,.py"
                            />
                          </label>
                        )}
                      </div>

                      {/* 2. Google Drive / GitHub / Cloud Link */}
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                          Drive / GitHub / Cloud Link
                        </label>
                        <input
                          type="text"
                          value={newAttachmentUrl}
                          onChange={(e) => setNewAttachmentUrl(e.target.value)}
                          placeholder="https://drive.google.com/... or https://github.com/..."
                          className="w-full h-10 px-3 text-xs rounded-xl border border-slate-200 dark:border-border bg-white dark:bg-card focus:outline-none focus:ring-2 focus:ring-slate-900 font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Buttons */}
                  <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-border">
                    <button 
                      type="button"
                      onClick={() => setShowCreateModal(false)} 
                      className="px-5 py-2.5 bg-slate-100 dark:bg-muted rounded-xl font-bold hover:bg-slate-200 dark:hover:bg-muted/80 text-slate-700 dark:text-foreground cursor-pointer text-xs transition"
                    >
                      Cancel
                    </button>
                    <button 
                      type="button"
                      onClick={() => {
                        if (editingTaskId) {
                          updateAssignmentMutation.mutate();
                        } else {
                          createAssignmentMutation.mutate();
                        }
                      }} 
                      disabled={createAssignmentMutation.isPending || updateAssignmentMutation.isPending || !newTitle.trim()} 
                      className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 text-xs shadow-xs transition"
                    >
                      {(createAssignmentMutation.isPending || updateAssignmentMutation.isPending) && <Loader2 size={13} className="animate-spin" />}
                      <span>{editingTaskId ? 'Save Changes' : 'Assign Task Now'}</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* ── GRADING EVALUATION MODAL ── */}
      {mounted && typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showGradeModal && selectedSub && (
            <div onClick={() => setShowGradeModal(false)} className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
              <motion.div onClick={(e) => e.stopPropagation()} initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
                className="bg-card border border-border w-full max-w-sm rounded-2xl p-6 shadow-2xl space-y-4 my-auto max-h-[90vh] overflow-y-auto"
              >
                <div className="flex justify-between items-center border-b border-border pb-3">
                  <h3 className="font-extrabold text-sm">Grading Evaluation</h3>
                  <button type="button" onClick={() => setShowGradeModal(false)} className="p-1 text-muted-foreground hover:text-foreground cursor-pointer"><X size={16} /></button>
                </div>

                {/* AI Auto-Evaluate Quick Action */}
                <div className="flex items-center justify-between p-3 bg-gradient-to-r from-violet-500/10 to-indigo-500/10 border border-violet-500/25 rounded-xl">
                  <div className="flex items-center gap-2">
                    <Sparkles size={15} className="text-violet-600 dark:text-violet-400" />
                    <span className="text-xs font-bold text-violet-700 dark:text-violet-300">AI Auto-Grader</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAiAutoGrade(selectedSub.id)}
                    disabled={isAiGrading}
                    className="px-3 py-1 bg-violet-600 hover:bg-violet-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {isAiGrading ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                    <span>Evaluate with AI</span>
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Grading Decision</label>
                    <select 
                      value={gradeAction} 
                      onChange={(e) => setGradeAction(e.target.value as any)} 
                      className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl font-bold outline-none focus:border-primary text-xs"
                    >
                      <option value="grade">Approve & Grade Submission</option>
                      <option value="reject">Reject & Ask for Resubmission</option>
                    </select>
                  </div>

                  {gradeAction === 'grade' && (
                    <div>
                      <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Grade Marks / Percentage</label>
                      <input 
                        type="text" 
                        value={gradeInput} 
                        onChange={(e) => setGradeInput(e.target.value)} 
                        placeholder="Enter grade marks or percentage" 
                        className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl font-mono outline-none focus:border-primary text-xs" 
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Feedback / Remarks</label>
                    <textarea 
                      value={feedbackInput} 
                      onChange={(e) => setFeedbackInput(e.target.value)} 
                      rows={3} 
                      placeholder="Enter feedback remarks for mentee..." 
                      className="w-full p-3 bg-muted/40 border border-border rounded-xl outline-none focus:border-primary text-xs" 
                    />
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button 
                      type="button"
                      onClick={() => setShowGradeModal(false)} 
                      className="flex-1 py-2.5 bg-muted rounded-xl font-bold cursor-pointer text-xs"
                    >
                      Cancel
                    </button>
                    <button 
                      type="button"
                      onClick={() => gradeMutation.mutate()} 
                      disabled={gradeMutation.isPending} 
                      className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-xl font-bold hover:brightness-110 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 text-xs"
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

export default LiveAssignmentsTab;