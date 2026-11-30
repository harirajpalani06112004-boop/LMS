import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import {
  Briefcase, Plus, Search, Calendar, CheckCircle2, Clock,
  ExternalLink, FileText, Award, AlertCircle, X,
  UserCheck, ShieldCheck, ChevronRight, Send, Check, Download,
  Layers, User, GitBranch, Sparkles, Filter, Upload, Loader2,
  Edit3, Trash2
} from 'lucide-react';

interface AdminProjectsTabProps {
  mode: 'COURSE' | 'LIVE';
}

export const AdminProjectsTab: React.FC<AdminProjectsTabProps> = ({ mode }) => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'PROJECTS' | 'SUBMISSIONS'>('PROJECTS');
  const [searchQuery, setSearchQuery] = useState('');
  const [projectStatusFilter, setProjectStatusFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showGradeModal, setShowGradeModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [editingProject, setEditingProject] = useState<any>(null);
  const [selectedSubmission, setSelectedSubmission] = useState<any>(null);

  // Form states (Create)
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [requirements, setRequirements] = useState('');
  const [resourcesUrl, setResourcesUrl] = useState('');
  const [documentUrl, setDocumentUrl] = useState('');
  const [documentName, setDocumentName] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [dueDate, setDueDate] = useState('');
  const [maxScore, setMaxScore] = useState(100);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [assignStudentIds, setAssignStudentIds] = useState<number[]>([]);
  const [assignSearchQuery, setAssignSearchQuery] = useState('');
  const [assignTarget, setAssignTarget] = useState<'NONE' | 'SPECIFIC' | 'ALL'>('NONE');
  const [modalStudentSearch, setModalStudentSearch] = useState('');

  // Form states (Edit)
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editRequirements, setEditRequirements] = useState('');
  const [editResourcesUrl, setEditResourcesUrl] = useState('');
  const [editDocumentUrl, setEditDocumentUrl] = useState('');
  const [editDocumentName, setEditDocumentName] = useState('');
  const [uploadingEditDoc, setUploadingEditDoc] = useState(false);
  const [editDueDate, setEditDueDate] = useState('');
  const [editMaxScore, setEditMaxScore] = useState(100);
  const [editCourseId, setEditCourseId] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);

  // Grade state
  const [gradeScore, setGradeScore] = useState<string>('');
  const [gradeFeedback, setGradeFeedback] = useState<string>('');
  const [gradeStatus, setGradeStatus] = useState<'APPROVED' | 'UNDER_REVIEW' | 'REJECTED'>('APPROVED');

  // Fetch Projects
  const { data: projects = [], isLoading: loadingProjects } = useQuery({
    queryKey: ['admin-projects', mode],
    queryFn: async () => {
      const res = await api.get(`projects?mode=${mode}`);
      return res.data || [];
    },
  });

  // Fetch Submissions
  const { data: submissions = [], isLoading: loadingSubmissions } = useQuery({
    queryKey: ['admin-project-submissions', mode],
    queryFn: async () => {
      const res = await api.get(`projects/submissions?mode=${mode}`);
      return res.data || [];
    },
  });

  // Fetch Students for assignment
  const { data: students = [] } = useQuery({
    queryKey: ['admin-students-for-projects', mode],
    queryFn: async () => {
      const res = await api.get(`students?live_mode=${mode === 'LIVE'}`);
      return res.data || [];
    },
  });

  // Fetch Courses for linking (strictly isolated by track)
  const { data: courses = [] } = useQuery({
    queryKey: ['admin-courses-for-projects', mode],
    queryFn: async () => {
      const res = await api.get(`courses?is_mentoring_track=${mode === 'LIVE'}`);
      return res.data || [];
    },
  });

  // Create Project Mutation
  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post('projects', payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-projects', mode] });
      toast.success('Project created successfully!');
      setShowCreateModal(false);
      resetForm();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to create project.');
    },
  });

  // Assign Students Mutation
  const assignMutation = useMutation({
    mutationFn: async ({ projectId, studentIds }: { projectId: number; studentIds: number[] }) => {
      const res = await api.post(`projects/${projectId}/assign`, { student_ids: studentIds });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-projects', mode] });
      toast.success('Students assigned to project successfully!');
      setShowAssignModal(false);
      setAssignStudentIds([]);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to assign students.');
    },
  });

  // Evaluate Submission Mutation
  const evaluateMutation = useMutation({
    mutationFn: async ({ id, score, feedback, status }: any) => {
      const res = await api.post(`projects/submissions/${id}/evaluate`, { score, feedback, status });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-project-submissions', mode] });
      toast.success('Project submission evaluated successfully!');
      setShowGradeModal(false);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to evaluate submission.');
    },
  });

  // Approve Individual Certificate Mutation
  const approveCertMutation = useMutation({
    mutationFn: async ({ submissionId, certType }: { submissionId: number; certType: 'PROJECT' | 'INTERNSHIP' | 'COURSE' }) => {
      const res = await api.post(`projects/submissions/${submissionId}/approve-cert`, { certType });
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-project-submissions', mode] });
      toast.success(`${data.certType} Certificate approved & official email dispatched!`);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to approve certificate.');
    },
  });

  // Update Project Mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: any }) => {
      const res = await api.patch(`projects/${id}`, payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-projects', mode] });
      toast.success('Project updated successfully!');
      setShowEditModal(false);
      setEditingProject(null);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to update project.');
    },
  });

  // Delete Project Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await api.delete(`projects/${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-projects', mode] });
      queryClient.invalidateQueries({ queryKey: ['admin-project-submissions', mode] });
      toast.success('Project removed successfully!');
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to delete project.');
    },
  });

  const handleDeleteProject = (proj: any) => {
    if (window.confirm(`Are you sure you want to delete project "${proj.title}"? All student assignments and submissions for this project will be removed.`)) {
      deleteMutation.mutate(proj.id);
    }
  };

  const handleOpenEditModal = (proj: any) => {
    setEditingProject(proj);
    setEditTitle(proj.title || '');
    setEditDescription(proj.description || '');
    setEditRequirements(proj.requirements || '');
    setEditResourcesUrl(proj.resources_url || '');
    setEditDocumentUrl(proj.document_url || '');
    setEditDocumentName(proj.document_name || '');
    setEditDueDate(proj.due_date ? new Date(proj.due_date).toISOString().split('T')[0] : '');
    setEditMaxScore(proj.max_score || 100);
    setEditCourseId(proj.course_id ? String(proj.course_id) : '');
    setEditIsActive(proj.is_active !== false);
    setShowEditModal(true);
  };

  const handleEditFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 50 * 1024 * 1024) {
      toast.error('File size must be under 50MB.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', 'projects/briefs');

    setUploadingEditDoc(true);
    try {
      const res = await api.post('core/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setEditDocumentUrl(res.data?.url || res.data?.file_url || '');
      setEditDocumentName(file.name);
      toast.success(`Attached: ${file.name}`);
    } catch {
      toast.error('Failed to upload file.');
    } finally {
      setUploadingEditDoc(false);
    }
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) {
      toast.error('Please enter a project title');
      return;
    }
    if (!editingProject?.id) return;

    updateMutation.mutate({
      id: editingProject.id,
      payload: {
        title: editTitle.trim(),
        description: editDescription.trim(),
        requirements: editRequirements.trim(),
        resources_url: editResourcesUrl.trim(),
        document_url: editDocumentUrl || null,
        document_name: editDocumentName || null,
        due_date: editDueDate || null,
        max_score: editMaxScore || 100,
        course_id: editCourseId ? Number(editCourseId) : null,
        is_active: editIsActive,
      },
    });
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setRequirements('');
    setResourcesUrl('');
    setDocumentUrl('');
    setDocumentName('');
    setUploadingDoc(false);
    setDueDate('');
    setMaxScore(100);
    setSelectedCourseId('');
    setAssignStudentIds([]);
    setAssignTarget('NONE');
    setModalStudentSearch('');
  };

  const handleOpenAssignModal = (project: any) => {
    setSelectedProject(project);
    setAssignStudentIds(project.assigned_student_ids || []);
    setAssignSearchQuery('');
    setShowAssignModal(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 50 * 1024 * 1024) {
      toast.error('File size must be under 50MB.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', 'projects/briefs');

    setUploadingDoc(true);
    try {
      const res = await api.post('core/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data?.file_url || res.data?.url || res.data?.cloud_url;
      setDocumentUrl(url);
      setDocumentName(file.name);
      toast.success(`"${file.name}" uploaded successfully!`);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to upload document.');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      toast.error('Title and description are required.');
      return;
    }
    createMutation.mutate({
      title: title.trim(),
      description: description.trim(),
      requirements: requirements.trim(),
      resources_url: resourcesUrl.trim() || null,
      document_url: documentUrl.trim() || null,
      document_name: documentName.trim() || null,
      mode,
      due_date: dueDate || null,
      max_score: maxScore || 100,
      course_id: selectedCourseId ? Number(selectedCourseId) : null,
      student_ids: assignStudentIds,
    });
  };

  const handleEvaluateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubmission) return;
    evaluateMutation.mutate({
      id: selectedSubmission.id,
      score: Number(gradeScore),
      feedback: gradeFeedback,
      status: gradeStatus,
    });
  };

  const isProjectCompleted = (p: any) => {
    if (p.is_active === false) return true;
    if (p.due_date) {
      const dueTime = new Date(p.due_date).getTime();
      const nowTime = new Date().setHours(0, 0, 0, 0);
      if (dueTime < nowTime) return true;
    }
    return false;
  };

  const activeProjectsCount = projects.filter((p: any) => !isProjectCompleted(p)).length;
  const completedProjectsCount = projects.filter((p: any) => isProjectCompleted(p)).length;

  const filteredProjects = projects.filter((p: any) => {
    const matchesSearch =
      (p.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.description || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.course?.title || '').toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    if (projectStatusFilter === 'ACTIVE') return !isProjectCompleted(p);
    if (projectStatusFilter === 'COMPLETED') return isProjectCompleted(p);
    return true;
  });

  const filteredSubmissions = submissions.filter((s: any) => {
    const studentName = `${s.student?.first_name || ''} ${s.student?.last_name || ''}`.toLowerCase();
    const studentEmail = s.student?.email?.toLowerCase() || '';
    const projTitle = s.project?.title?.toLowerCase() || '';
    const q = searchQuery.toLowerCase();
    return studentName.includes(q) || studentEmail.includes(q) || projTitle.includes(q);
  });

  const filteredAssignStudents = students.filter((stu: any) => {
    const sName = `${stu.first_name || ''} ${stu.last_name || ''}`.toLowerCase();
    const sEmail = (stu.email || '').toLowerCase();
    const q = assignSearchQuery.toLowerCase();
    return sName.includes(q) || sEmail.includes(q);
  });

  const filteredModalStudents = students.filter((stu: any) => {
    const sName = `${stu.first_name || ''} ${stu.last_name || ''}`.toLowerCase();
    const sEmail = (stu.email || '').toLowerCase();
    const q = modalStudentSearch.toLowerCase();
    return sName.includes(q) || sEmail.includes(q);
  });

  return (
    <div className="space-y-6 text-xs max-w-7xl animate-fade-in p-2 sm:p-4">
      {/* ── CLEAN & SLEEK HEADER ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              {mode === 'COURSE' ? 'Course Projects & Internship' : 'Live Mentoring Projects'}
            </h1>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              {mode === 'LIVE' ? 'Live Track' : 'Course Track'}
            </span>
          </div>
          <p className="text-slate-500 text-xs sm:text-sm">
            {mode === 'COURSE'
              ? 'Assign projects to course students, evaluate deliverables, and issue verified credentials.'
              : 'Oversee mentor assignments, review submissions, and grant final certificate approval.'}
          </p>
        </div>

        <button
          onClick={() => { resetForm(); setShowCreateModal(true); }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold text-xs shadow-xs transition-all active:scale-95 cursor-pointer shrink-0 self-start sm:self-auto"
        >
          <Plus size={15} />
          <span>New Project</span>
        </button>
      </div>

      {/* ── TABS & FILTER ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Primary Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl border border-slate-200/60 w-fit">
          <button
            onClick={() => setActiveTab('PROJECTS')}
            className={`px-3.5 py-1.5 rounded-lg font-semibold transition-all text-xs cursor-pointer ${activeTab === 'PROJECTS'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-500 hover:text-slate-900'
              }`}
          >
            Projects ({projects.length})
          </button>
          <button
            onClick={() => setActiveTab('SUBMISSIONS')}
            className={`px-3.5 py-1.5 rounded-lg font-semibold transition-all text-xs cursor-pointer ${activeTab === 'SUBMISSIONS'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-500 hover:text-slate-900'
              }`}
          >
            Submissions ({submissions.length})
          </button>
        </div>

        {/* Status Pills + Search on Right */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {activeTab === 'PROJECTS' && (
            <div className="flex items-center gap-1 p-1 bg-slate-100/80 rounded-xl border border-slate-200/60 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setProjectStatusFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${projectStatusFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
                  }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setProjectStatusFilter('ACTIVE')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${projectStatusFilter === 'ACTIVE'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
                  }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Active ({activeProjectsCount})
              </button>
              <button
                type="button"
                onClick={() => setProjectStatusFilter('COMPLETED')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${projectStatusFilter === 'COMPLETED'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
                  }`}
              >
                Completed ({completedProjectsCount})
              </button>
            </div>
          )}

          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={activeTab === 'PROJECTS' ? 'Search projects...' : 'Search student or project...'}
              className="w-full pl-10 pr-4 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 shadow-2xs transition-all"
            />
          </div>
        </div>
      </div>

      {/* ── PROJECTS LIST ── */}
      {activeTab === 'PROJECTS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4.5">
          {filteredProjects.map((project: any) => {
            const isCompleted = isProjectCompleted(project);
            const totalAssigned = project.total_assigned || 0;
            const totalSubmitted = project.total_submitted || 0;
            const percent = totalAssigned > 0 ? Math.round((totalSubmitted / totalAssigned) * 100) : 0;
            const isDuePassed = project.due_date && new Date(project.due_date).getTime() < new Date().setHours(0, 0, 0, 0);

            return (
              <div
                key={project.id}
                className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-2xl p-5 shadow-xs flex flex-col justify-between transition-all group"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {project.course?.title && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold truncate max-w-[150px]">
                          <Layers size={11} className="text-slate-400 shrink-0" />
                          <span className="truncate">{project.course.title}</span>
                        </span>
                      )}
                      {isCompleted ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                          <Clock size={10} /> Completed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Active
                        </span>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 transition">
                      <button
                        type="button"
                        title="Edit Project"
                        onClick={() => handleOpenEditModal(project)}
                        className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        title="Delete Project"
                        onClick={() => handleDeleteProject(project)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Title & Description */}
                  <h3 className="font-bold text-base text-slate-900 mb-1.5 line-clamp-1">
                    {project.title}
                  </h3>
                  <p className="text-slate-500 text-xs line-clamp-2 leading-relaxed mb-3">
                    {project.description || 'No description provided.'}
                  </p>

                  {/* Metadata Row */}
                  <div className="flex flex-wrap items-center gap-3 text-slate-500 text-[11px] font-medium mb-3">
                    {project.due_date && (
                      <div className={`flex items-center gap-1.5 ${isDuePassed ? 'text-rose-600 font-semibold' : 'text-slate-600'}`}>
                        <Calendar size={12} className={isDuePassed ? 'text-rose-500' : 'text-slate-400'} />
                        <span>Due: {new Date(project.due_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                        {isDuePassed && (
                          <span className="text-[9px] uppercase px-1 py-0.2 rounded bg-rose-50 text-rose-700 border border-rose-200">Expired</span>
                        )}
                      </div>
                    )}
                    {project.max_score && (
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <Award size={12} className="text-slate-400" />
                        <span>Max: {project.max_score} pts</span>
                      </div>
                    )}
                  </div>

                  {/* Attached Document / Starter Link */}
                  {(project.document_url || project.resources_url) && (
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      {project.document_url && (
                        <a
                          href={project.document_url}
                          target="_blank"
                          rel="noreferrer"
                          download
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200 rounded-lg text-[11px] font-medium transition"
                        >
                          <FileText size={12} className="text-slate-400" />
                          <span className="truncate max-w-[140px]">{project.document_name || 'Project Document'}</span>
                          <Download size={11} className="text-slate-400" />
                        </a>
                      )}
                      {project.resources_url && (
                        <a
                          href={project.resources_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200 rounded-lg text-[11px] font-medium transition"
                        >
                          <ExternalLink size={11} className="text-slate-400" />
                          <span>Starter Link</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {/* Progress / Submission Meter & Action */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                      <span>Submissions</span>
                      <span className="text-slate-800 font-semibold">{totalSubmitted} / {totalAssigned} ({percent}%)</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-400">
                      {totalAssigned === 0 ? 'No students assigned' : `${totalAssigned} student${totalAssigned > 1 ? 's' : ''} assigned`}
                    </span>
                    <button
                      onClick={() => handleOpenAssignModal(project)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-medium text-xs shadow-2xs transition-all active:scale-95 cursor-pointer"
                    >
                      <UserCheck size={12} />
                      <span>Assign</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {filteredProjects.length === 0 && (
            <div className="col-span-full py-16 text-center text-slate-400 bg-white border border-dashed border-slate-200 rounded-2xl p-8 shadow-xs">
              <Briefcase size={36} className="mx-auto mb-2.5 text-slate-300" />
              <p className="font-bold text-sm text-slate-700">No projects found.</p>
              <p className="text-xs text-slate-400 mt-0.5">
                {searchQuery ? 'Try adjusting your search query.' : 'Click "New Capstone Project" to create your first project.'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── SUBMISSIONS LIST & SEPARATE CERTIFICATE APPROVALS ── */}
      {activeTab === 'SUBMISSIONS' && (
        <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-[820px] w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Project</th>
                  <th className="py-3.5 px-4">Deliverables</th>
                  <th className="py-3.5 px-4">Evaluation</th>
                  <th className="py-3.5 px-4 text-center">
                    {mode === 'COURSE' ? 'Project & Internship Approvals' : 'Project, Internship & Course Approvals'}
                  </th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSubmissions.map((sub: any) => {
                  const studentName = `${sub.student?.first_name || ''} ${sub.student?.last_name || ''}`.trim() || sub.student?.email;

                  return (
                    <tr key={sub.id} className="hover:bg-slate-50/60 transition-all">
                      {/* Student info */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{studentName}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{sub.student?.email}</div>
                      </td>

                      {/* Project info */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 line-clamp-1">{sub.project?.title}</div>
                        <span className="text-[10px] text-slate-400">
                          {new Date(sub.submitted_at).toLocaleDateString()}
                        </span>
                      </td>

                      {/* Deliverables */}
                      <td className="py-3.5 px-4 space-y-1">
                        {sub.github_url && (
                          <a
                            href={sub.github_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-bold text-[11px] transition"
                          >
                            <GitBranch size={12} />
                            <span>Repository</span>
                          </a>
                        )}
                        {sub.live_demo_url && (
                          <a
                            href={sub.live_demo_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg font-bold text-[11px] transition ml-1"
                          >
                            <ExternalLink size={12} />
                            <span>Live Demo</span>
                          </a>
                        )}
                        {sub.file_url && (
                          <a
                            href={sub.file_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-bold text-[11px] transition ml-1"
                          >
                            <FileText size={12} />
                            <span>Docs / File</span>
                          </a>
                        )}
                      </td>

                      {/* Evaluation */}
                      <td className="py-3.5 px-4">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold mb-1 ${sub.status === 'APPROVED'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : sub.status === 'REJECTED'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                          {sub.status === 'APPROVED' ? 'Approved' : sub.status === 'REJECTED' ? 'Rejected' : 'Under Review'}
                        </span>
                        {sub.score !== null && sub.score !== undefined && (
                          <div className="font-bold text-slate-700">
                            Score: {sub.score}/{sub.project?.max_score || 100}
                          </div>
                        )}
                      </td>

                      {/* ── 3 SEPARATE CERTIFICATE APPROVAL BUTTONS ── */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-1.5 items-center">
                          {/* 1. Project Completion Cert */}
                          <div className="flex items-center justify-between w-full max-w-[240px] px-2.5 py-1 bg-slate-50 rounded-xl border border-slate-200/80">
                            <span className="text-[10px] font-bold text-slate-600 flex items-center gap-1">
                              <Award size={11} className="text-slate-700" />
                              <span>Project:</span>
                            </span>
                            {sub.project_cert_status === 'APPROVED' ? (
                              <span className="text-[10px] font-bold text-emerald-700 flex items-center gap-0.5 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                <CheckCircle2 size={11} /> Issued
                              </span>
                            ) : (
                              <button
                                onClick={() => approveCertMutation.mutate({ submissionId: sub.id, certType: 'PROJECT' })}
                                disabled={approveCertMutation.isPending}
                                className={`text-[10px] font-bold px-2.5 py-1 rounded-lg text-white transition-all cursor-pointer ${sub.project_cert_status === 'REQUESTED' ? 'bg-amber-600 hover:bg-amber-700 animate-pulse' : 'bg-slate-900 hover:bg-slate-800'
                                  }`}
                              >
                                {sub.project_cert_status === 'REQUESTED' ? 'Approve Request' : 'Approve & Release'}
                              </button>
                            )}
                          </div>

                          {/* 2. Internship Completion Cert */}
                          <div className="flex items-center justify-between w-full max-w-[240px] px-2.5 py-1 bg-slate-50 rounded-xl border border-slate-200/80">
                            <span className="text-[10px] font-bold text-slate-600 flex items-center gap-1">
                              <Briefcase size={11} className="text-slate-700" />
                              <span>Internship:</span>
                            </span>
                            {sub.internship_cert_status === 'APPROVED' ? (
                              <span className="text-[10px] font-bold text-emerald-700 flex items-center gap-0.5 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                <CheckCircle2 size={11} /> Issued
                              </span>
                            ) : (
                              <button
                                onClick={() => approveCertMutation.mutate({ submissionId: sub.id, certType: 'INTERNSHIP' })}
                                disabled={approveCertMutation.isPending}
                                className={`text-[10px] font-bold px-2.5 py-1 rounded-lg text-white transition-all cursor-pointer ${sub.internship_cert_status === 'REQUESTED' ? 'bg-amber-600 hover:bg-amber-700 animate-pulse' : 'bg-slate-900 hover:bg-slate-800'
                                  }`}
                              >
                                {sub.internship_cert_status === 'REQUESTED' ? 'Approve Request' : 'Approve & Release'}
                              </button>
                            )}
                          </div>

                          {/* 3. Course Completion Cert (Only in Live Mode; in Course Mode, Course Completion is 100% automated upon 100% progress) */}
                          {mode === 'LIVE' && (
                            <div className="flex items-center justify-between w-full max-w-[240px] px-2.5 py-1 bg-slate-50 rounded-xl border border-slate-200/80">
                              <span className="text-[10px] font-bold text-slate-600 flex items-center gap-1">
                                <Layers size={11} className="text-slate-700" />
                                <span>Course:</span>
                              </span>
                              {sub.course_cert_status === 'APPROVED' ? (
                                <span className="text-[10px] font-bold text-emerald-700 flex items-center gap-0.5 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                  <CheckCircle2 size={11} /> Issued
                                </span>
                              ) : (
                                <button
                                  onClick={() => approveCertMutation.mutate({ submissionId: sub.id, certType: 'COURSE' })}
                                  disabled={approveCertMutation.isPending}
                                  className={`text-[10px] font-bold px-2.5 py-1 rounded-lg text-white transition-all cursor-pointer ${sub.course_cert_status === 'REQUESTED' ? 'bg-amber-600 hover:bg-amber-700 animate-pulse' : 'bg-slate-900 hover:bg-slate-800'
                                    }`}
                                >
                                  {sub.course_cert_status === 'REQUESTED' ? 'Approve Request' : 'Approve & Release'}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Evaluate action button */}
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => {
                            setSelectedSubmission(sub);
                            setGradeScore(sub.score ? String(sub.score) : '90');
                            setGradeFeedback(sub.feedback || '');
                            setGradeStatus(sub.status === 'REJECTED' ? 'REJECTED' : 'APPROVED');
                            setShowGradeModal(true);
                          }}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 font-bold rounded-xl text-xs text-slate-800 transition-all cursor-pointer"
                        >
                          {sub.status === 'PENDING' ? 'Evaluate' : 'Edit Review'}
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {filteredSubmissions.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      No project deliverables submitted yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── CREATE PROJECT MODAL (CLEAN APPLE/LINEAR CRAFT) ── */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showCreateModal && (
            <div
              onClick={() => setShowCreateModal(false)}
              className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
            >
              <motion.div
                onClick={(e) => e.stopPropagation()}
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="bg-white border border-slate-200/90 rounded-3xl w-full max-w-xl p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5 my-auto"
              >
                {/* Modal Header */}
                <div className="flex justify-between items-start pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-900 flex items-center justify-center border border-slate-200/80 shadow-sm shrink-0">
                      <Briefcase size={18} strokeWidth={2.2} />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-slate-900">
                        Create Capstone Project
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Define deliverables, requirements, and assign to students ({mode} Mode).
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowCreateModal(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleCreateSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Project Title *
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Distributed Cloud File Storage Architecture"
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Project Description *
                    </label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Detailed project summary, technical goals, and architectural overview..."
                      rows={3}
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition leading-relaxed resize-none"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Deliverables & Technical Requirements
                    </label>
                    <textarea
                      value={requirements}
                      onChange={(e) => setRequirements(e.target.value)}
                      placeholder="e.g. Clean architecture, GitHub CI/CD, Unit tests >80%, Live Demo URL, Swagger API docs"
                      rows={2}
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition leading-relaxed resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Course Association
                      </label>
                      <select
                        value={selectedCourseId}
                        onChange={(e) => setSelectedCourseId(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition cursor-pointer"
                      >
                        <option value="">General Capstone (No Specific Course)</option>
                        {courses.map((c: any) => (
                          <option key={c.id} value={c.id}>{c.title}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Max Score / Points
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={1000}
                        value={maxScore}
                        onChange={(e) => setMaxScore(Number(e.target.value) || 100)}
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Submission Due Date
                      </label>
                      <input
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Starter Resources / GitHub URL
                      </label>
                      <input
                        type="url"
                        value={resourcesUrl}
                        onChange={(e) => setResourcesUrl(e.target.value)}
                        placeholder="https://github.com/... or starter repo link"
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition"
                      />
                    </div>
                  </div>

                  {/* Document & Project Brief Upload */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <FileText size={13} className="text-slate-600" />
                        <span>Project Brief / Documentation File</span>
                      </span>
                      <span className="text-[10px] font-normal text-slate-400">PDF, DOCX, ZIP up to 50MB</span>
                    </label>

                    {!documentUrl ? (
                      <label className="flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100/80 border border-dashed border-slate-300 rounded-2xl cursor-pointer transition group">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-white text-slate-700 flex items-center justify-center border border-slate-200 shadow-2xs group-hover:scale-105 transition">
                            {uploadingDoc ? <Loader2 size={15} className="animate-spin text-slate-800" /> : <Upload size={15} />}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-800">
                              {uploadingDoc ? 'Uploading Document...' : 'Upload Project Brief / Asset'}
                            </div>
                            <div className="text-[10px] text-slate-400">Attach problem statement, rubric, or starter files</div>
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-slate-700 bg-white border border-slate-200 px-3 py-1.5 rounded-xl shadow-2xs group-hover:bg-slate-900 group-hover:text-white transition">
                          Browse
                        </span>
                        <input
                          type="file"
                          className="hidden"
                          accept=".pdf,.doc,.docx,.zip,.pptx,.txt"
                          onChange={handleFileUpload}
                          disabled={uploadingDoc}
                        />
                      </label>
                    ) : (
                      <div className="flex items-center justify-between p-3 bg-emerald-50/70 border border-emerald-200/80 rounded-2xl">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                            <FileText size={16} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-emerald-950 truncate max-w-xs">{documentName}</div>
                            <a
                              href={documentUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[10px] text-emerald-700 underline font-semibold flex items-center gap-1 hover:text-emerald-900"
                            >
                              <ExternalLink size={10} /> Preview Attached Document
                            </a>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => { setDocumentUrl(''); setDocumentName(''); }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-white rounded-xl transition cursor-pointer"
                          title="Remove file"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* ── ASSIGN STUDENTS SECTION (SPECIFIC OR ALL) ── */}
                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <UserCheck size={14} className="text-slate-700" />
                        <span>Assign to Students</span>
                        <span className="text-[10px] font-normal text-slate-400">(Optional)</span>
                      </label>
                      {assignTarget === 'SPECIFIC' && (
                        <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                          {assignStudentIds.length} of {students.length} selected
                        </span>
                      )}
                    </div>

                    {/* Assignment Target Segmented Control */}
                    <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100/80 rounded-xl">
                      <button
                        type="button"
                        onClick={() => {
                          setAssignTarget('NONE');
                          setAssignStudentIds([]);
                        }}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${assignTarget === 'NONE'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-500 hover:text-slate-900'
                          }`}
                      >
                        Assign Later
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setAssignTarget('SPECIFIC');
                        }}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${assignTarget === 'SPECIFIC'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-500 hover:text-slate-900'
                          }`}
                      >
                        Specific Students
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setAssignTarget('ALL');
                          setAssignStudentIds(students.map((s: any) => s.id));
                        }}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${assignTarget === 'ALL'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-500 hover:text-slate-900'
                          }`}
                      >
                        All Students ({students.length})
                      </button>
                    </div>

                    {/* When "Specific Students" is chosen */}
                    {assignTarget === 'SPECIFIC' && (
                      <div className="space-y-2 p-3 bg-slate-50/70 rounded-2xl border border-slate-200/80 animate-in fade-in duration-150">
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <Search size={13} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                            <input
                              type="text"
                              value={modalStudentSearch}
                              onChange={(e) => setModalStudentSearch(e.target.value)}
                              placeholder="Search by name or email..."
                              className="w-full pl-10 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (assignStudentIds.length === filteredModalStudents.length) {
                                setAssignStudentIds([]);
                              } else {
                                setAssignStudentIds(filteredModalStudents.map((s: any) => s.id));
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
                          >
                            {assignStudentIds.length === filteredModalStudents.length ? 'Deselect All' : 'Select All'}
                          </button>
                        </div>

                        <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                          {filteredModalStudents.map((stu: any) => {
                            const isSelected = assignStudentIds.includes(stu.id);
                            const sName = `${stu.first_name || ''} ${stu.last_name || ''}`.trim() || stu.email;
                            return (
                              <label
                                key={stu.id}
                                className={`flex items-center justify-between p-2 rounded-xl cursor-pointer text-xs transition border ${isSelected
                                  ? 'bg-white border-slate-900/40 font-bold shadow-xs'
                                  : 'bg-white/60 border-slate-200/60 hover:bg-white'
                                  }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[10px] shrink-0">
                                    {stu.first_name ? stu.first_name[0] : 'S'}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-slate-900 truncate text-[11px]">{sName}</div>
                                    <div className="text-[10px] text-slate-400 font-mono truncate">{stu.email}</div>
                                  </div>
                                </div>
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => {
                                    setAssignStudentIds((prev) =>
                                      prev.includes(stu.id) ? prev.filter((id) => id !== stu.id) : [...prev, stu.id]
                                    );
                                  }}
                                  className="rounded accent-slate-900 h-3.5 w-3.5 cursor-pointer ml-2"
                                />
                              </label>
                            );
                          })}

                          {filteredModalStudents.length === 0 && (
                            <div className="text-center py-4 text-slate-400 text-xs">
                              No Course Mode students found matching your search.
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* When "All Students" is chosen */}
                    {assignTarget === 'ALL' && (
                      <div className="p-3 bg-emerald-50/70 border border-emerald-200/80 rounded-2xl flex items-center gap-2.5 text-xs text-emerald-800">
                        <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                        <span>
                          This project will be automatically assigned to all <b>{students.length}</b> enrolled Course Mode students upon creation.
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowCreateModal(false)}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={createMutation.isPending}
                      className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs shadow-sm transition active:scale-95 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                    >
                      <Plus size={14} />
                      <span>
                        {createMutation.isPending
                          ? 'Creating Project...'
                          : assignStudentIds.length > 0
                            ? `Create & Assign (${assignStudentIds.length}) Students`
                            : 'Create Project'}
                      </span>
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* ── ASSIGN STUDENTS MODAL (CLEAN LIST & BATCH SELECTION) ── */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showAssignModal && selectedProject && (
            <div
              onClick={() => setShowAssignModal(false)}
              className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
            >
              <motion.div
                onClick={(e) => e.stopPropagation()}
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="bg-white border border-slate-200/90 rounded-3xl w-full max-w-lg p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4 my-auto"
              >
                <div className="flex justify-between items-start pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-900 flex items-center justify-center border border-slate-200/80 shadow-sm shrink-0">
                      <UserCheck size={18} strokeWidth={2.2} />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-slate-900">
                        Assign Students
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 truncate max-w-xs">
                        Project: {selectedProject.title}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowAssignModal(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="relative">
                  <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={assignSearchQuery}
                    onChange={(e) => setAssignSearchQuery(e.target.value)}
                    placeholder="Search students by name or email..."
                    className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition"
                  />
                </div>

                <div className="flex justify-between items-center text-xs px-1">
                  <span className="font-bold text-slate-700">
                    Selected: <b className="text-slate-900">{assignStudentIds.length}</b> of {students.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (assignStudentIds.length === filteredAssignStudents.length) setAssignStudentIds([]);
                      else setAssignStudentIds(filteredAssignStudents.map((s: any) => s.id));
                    }}
                    className="text-xs text-slate-700 font-bold hover:text-black hover:underline cursor-pointer"
                  >
                    {assignStudentIds.length === filteredAssignStudents.length ? 'Deselect All' : 'Select All'}
                  </button>
                </div>

                <div className="space-y-1.5 max-h-64 overflow-y-auto border border-slate-200/80 p-2 rounded-2xl bg-slate-50/50">
                  {filteredAssignStudents.map((stu: any) => {
                    const isSelected = assignStudentIds.includes(stu.id);
                    const sName = `${stu.first_name || ''} ${stu.last_name || ''}`.trim() || stu.email;

                    return (
                      <label
                        key={stu.id}
                        className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer text-xs transition ${isSelected ? 'bg-indigo-50/60 border border-indigo-200 font-bold shadow-2xs' : 'hover:bg-white/80'
                          }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-[11px] shrink-0 ${isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-700'
                            }`}>
                            {stu.first_name ? stu.first_name[0] : 'S'}
                          </div>
                          <div className="min-w-0">
                            <div className="text-slate-900 truncate">{sName}</div>
                            <div className="text-[10px] text-slate-400 font-mono truncate">{stu.email}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {isSelected && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Assigned
                            </span>
                          )}
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {
                              setAssignStudentIds(prev =>
                                prev.includes(stu.id) ? prev.filter(id => id !== stu.id) : [...prev, stu.id]
                              );
                            }}
                            className="rounded accent-slate-900 h-4 w-4 cursor-pointer ml-1"
                          />
                        </div>
                      </label>
                    );
                  })}

                  {filteredAssignStudents.length === 0 && (
                    <div className="text-center py-8 text-slate-400 text-xs">
                      No students found matching your search.
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowAssignModal(false)}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={assignMutation.isPending}
                    onClick={() => assignMutation.mutate({ projectId: selectedProject.id, studentIds: assignStudentIds })}
                    className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs shadow-sm transition active:scale-95 cursor-pointer disabled:opacity-40"
                  >
                    {assignMutation.isPending ? 'Saving...' : `Save Assignments (${assignStudentIds.length} Selected)`}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* ── EVALUATION & GRADING MODAL ── */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showGradeModal && selectedSubmission && (
            <div
              onClick={() => setShowGradeModal(false)}
              className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
            >
              <motion.div
                onClick={(e) => e.stopPropagation()}
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="bg-white border border-slate-200/90 rounded-3xl w-full max-w-md p-6 sm:p-7 shadow-2xl space-y-4 my-auto"
              >
                <div className="flex justify-between items-start pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-900 flex items-center justify-center border border-slate-200/80 shadow-sm shrink-0">
                      <ShieldCheck size={18} strokeWidth={2.2} />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-slate-900">
                        Evaluate Deliverables
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 truncate max-w-xs">
                        Student: {selectedSubmission.student?.email}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowGradeModal(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleEvaluateSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Score (out of {selectedSubmission.project?.max_score || 100}) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={selectedSubmission.project?.max_score || 100}
                      value={gradeScore}
                      onChange={(e) => setGradeScore(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Review Status *
                    </label>
                    <select
                      value={gradeStatus}
                      onChange={(e: any) => setGradeStatus(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition cursor-pointer"
                    >
                      <option value="APPROVED">Approved (Pass / Deliverables Accepted)</option>
                      <option value="UNDER_REVIEW">Under Review (Needs Changes)</option>
                      <option value="REJECTED">Rejected (Failed / Resubmission Required)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Faculty / Mentor Feedback
                    </label>
                    <textarea
                      value={gradeFeedback}
                      onChange={(e) => setGradeFeedback(e.target.value)}
                      placeholder="Code quality, architecture review, and improvement points for the student..."
                      rows={4}
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition leading-relaxed resize-none"
                    />
                  </div>

                  <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowGradeModal(false)}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={evaluateMutation.isPending}
                      className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs shadow-sm transition active:scale-95 cursor-pointer disabled:opacity-50"
                    >
                      {evaluateMutation.isPending ? 'Saving Evaluation...' : 'Save Evaluation'}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* ── EDIT PROJECT MODAL ── */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showEditModal && editingProject && (
            <div
              onClick={() => setShowEditModal(false)}
              className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
            >
              <motion.div
                onClick={(e) => e.stopPropagation()}
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="bg-white border border-slate-200/90 rounded-3xl w-full max-w-xl p-6 sm:p-7 shadow-2xl space-y-4 my-auto max-h-[90vh] overflow-y-auto"
              >
                <div className="flex justify-between items-start pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-900 flex items-center justify-center border border-slate-200/80 shadow-sm shrink-0">
                      <Edit3 size={18} strokeWidth={2.2} />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-slate-900">
                        Edit Capstone Project
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Update specifications, requirements, deadline, and status
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowEditModal(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleEditSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Project Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="e.g. Distributed Cloud File Storage Architecture"
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Project Description *
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Detailed project summary, technical goals, and architectural overview..."
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition leading-relaxed resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Deliverables & Technical Requirements
                    </label>
                    <textarea
                      rows={3}
                      value={editRequirements}
                      onChange={(e) => setEditRequirements(e.target.value)}
                      placeholder="e.g. Clean architecture, GitHub CI/CD, Unit tests >80%, Live Demo URL"
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition leading-relaxed resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Course Association
                      </label>
                      <select
                        value={editCourseId}
                        onChange={(e) => setEditCourseId(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition cursor-pointer"
                      >
                        <option value="">General Capstone (No Specific Course)</option>
                        {courses.map((c: any) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Max Score / Points
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={1000}
                        value={editMaxScore}
                        onChange={(e) => setEditMaxScore(Number(e.target.value) || 100)}
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Submission Due Date
                      </label>
                      <input
                        type="date"
                        value={editDueDate}
                        onChange={(e) => setEditDueDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Project Status
                      </label>
                      <select
                        value={editIsActive ? 'active' : 'completed'}
                        onChange={(e) => setEditIsActive(e.target.value === 'active')}
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition cursor-pointer"
                      >
                        <option value="active">Active (Accepting Submissions)</option>
                        <option value="completed">Completed / Closed</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Starter Resources / GitHub URL
                    </label>
                    <input
                      type="url"
                      value={editResourcesUrl}
                      onChange={(e) => setEditResourcesUrl(e.target.value)}
                      placeholder="https://github.com/... or starter repo link"
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition"
                    />
                  </div>

                  {/* Document & Project Brief Upload */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <FileText size={13} className="text-slate-600" />
                        <span>Project Brief / Documentation File</span>
                      </span>
                      <span className="text-[10px] font-normal text-slate-400">PDF, DOCX, ZIP up to 50MB</span>
                    </label>

                    {!editDocumentUrl ? (
                      <label className="flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100/80 border border-dashed border-slate-300 rounded-2xl cursor-pointer transition group">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-white text-slate-700 flex items-center justify-center border border-slate-200 shadow-2xs group-hover:scale-105 transition">
                            {uploadingEditDoc ? <Loader2 size={15} className="animate-spin text-slate-800" /> : <Upload size={15} />}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-800">
                              {uploadingEditDoc ? 'Uploading Document...' : 'Upload New Project Brief / Asset'}
                            </div>
                            <div className="text-[10px] text-slate-400">Attach problem statement, rubric, or starter files</div>
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-slate-700 bg-white border border-slate-200 px-3 py-1.5 rounded-xl shadow-2xs group-hover:bg-slate-900 group-hover:text-white transition">
                          Browse
                        </span>
                        <input
                          type="file"
                          className="hidden"
                          accept=".pdf,.doc,.docx,.zip,.pptx,.txt"
                          onChange={handleEditFileUpload}
                          disabled={uploadingEditDoc}
                        />
                      </label>
                    ) : (
                      <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200/90 rounded-2xl">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                            <FileText size={14} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-800 truncate">
                              {editDocumentName || 'Attached Brief Document'}
                            </div>
                            <span className="text-[10px] text-slate-400">Ready for student download</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => { setEditDocumentUrl(''); setEditDocumentName(''); }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowEditModal(false)}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={updateMutation.isPending}
                      className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs shadow-sm transition active:scale-95 cursor-pointer disabled:opacity-50"
                    >
                      {updateMutation.isPending ? 'Saving Changes...' : 'Save Project Changes'}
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

export default AdminProjectsTab;
