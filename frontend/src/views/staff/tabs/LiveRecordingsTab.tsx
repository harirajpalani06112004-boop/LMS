'use client';

import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Film, Plus, Calendar, Clock, Users, Play,
  Trash2, Edit3, Send, CheckCircle2, Eye,
  AlertCircle, Loader2, Search, X, FileText,
  ShieldCheck, ArrowUpRight, CheckSquare, Square, User
} from 'lucide-react';
import { formatDisplayDate } from '../../../utils/dateTimeUtils';
import { DateTimePickerWithAmPm } from '../../../components/shared/DateTimePickerWithAmPm';
import { DragDropUploader } from '../../../components/shared/DragDropUploader';
import UniversalVideoPlayer from '../../../components/UniversalVideoPlayer';

interface StudentInfo {
  id: number;
  name?: string;
  first_name?: string;
  last_name?: string;
  email: string;
}

interface LiveSessionRecording {
  id: number;
  title: string;
  description?: string;
  scheduled_time: string;
  meeting_url?: string;
  recording_url?: string;
  status: string;
  created_by_name: string;
  instructor_id?: number;
  students: number[];
  students_details?: { id: number; name: string; email: string }[];
  has_viewed_recording?: boolean;
}

interface LiveRecordingsTabProps {
  isAdmin?: boolean;
}

export const LiveRecordingsTab: React.FC<LiveRecordingsTabProps> = ({ isAdmin = false }) => {
  const queryClient = useQueryClient();
  const { user } = useSelector((state: RootState) => state.auth);

  // Search & filter
  const [search, setSearch] = useState('');
  const [selectedStudentFilter, setSelectedStudentFilter] = useState<string>('ALL');
  const [selectedMentorFilter, setSelectedMentorFilter] = useState<string>('ALL');
  const [viewingStudents, setViewingStudents] = useState<{ id: number; name: string; email: string }[] | null>(null);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingSession, setEditingSession] = useState<LiveSessionRecording | null>(null);

  // Form Fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [scheduledTime, setScheduledTime] = useState(() => {
    const d = new Date();
    return d.toISOString().slice(0, 16);
  });
  const [recordingUrl, setRecordingUrl] = useState('');
  const [notesUrl, setNotesUrl] = useState('');
  const [targetType, setTargetType] = useState<'ALL' | 'SPECIFIC'>('ALL');
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);

  // Video preview player modal
  const [previewRecording, setPreviewRecording] = useState<{ title: string; url: string } | null>(null);

  // 1. Fetch live staff mentor's assigned students (or all for admin)
  const { data: students = [], isLoading: studentsLoading } = useQuery<StudentInfo[]>({
    queryKey: ['staff-assigned-students', isAdmin],
    queryFn: async () => {
      const res = await api.get('students/');
      const raw = Array.isArray(res.data) ? res.data : (res.data?.results || []);
      return raw.map((s: any) => ({
        id: s.id || s.user_id,
        name: s.first_name ? `${s.first_name} ${s.last_name || ''}`.trim() : (s.name || s.email),
        email: s.email || '',
      }));
    },
    staleTime: 60000,
  });

  // 2. Fetch live class recordings
  const { data: rawSessions = [], isLoading: sessionsLoading, refetch } = useQuery<LiveSessionRecording[]>({
    queryKey: ['live-class-recordings-tab', isAdmin],
    queryFn: async () => {
      const res = await api.get('courses/live/?live_mode=true');
      const list = Array.isArray(res.data) ? res.data : [];
      // Filter for sessions with recording or completed replay sessions
      return list.sort((a, b) => new Date(b.scheduled_time).getTime() - new Date(a.scheduled_time).getTime());
    },
    refetchInterval: 10000,
  });

  // Extract unique staff mentors who have uploaded recordings
  const uniqueMentors = useMemo(() => {
    const set = new Set<string>();
    rawSessions.forEach((s) => {
      const name = s.created_by_name?.trim();
      if (name) set.add(name);
    });
    return Array.from(set).sort();
  }, [rawSessions]);

  // Filter sessions for display
  const sessions = rawSessions.filter((s) => {
    const query = search.toLowerCase();
    const mentorName = (s.created_by_name || '').toLowerCase();
    const matchesQuery =
      s.title.toLowerCase().includes(query) ||
      (s.description || '').toLowerCase().includes(query) ||
      mentorName.includes(query);
    if (!matchesQuery) return false;

    if (isAdmin && selectedMentorFilter !== 'ALL') {
      if (s.created_by_name !== selectedMentorFilter) {
        return false;
      }
    }

    if (selectedStudentFilter !== 'ALL') {
      const stId = Number(selectedStudentFilter);
      return s.students.includes(stId);
    }
    return true;
  });

  // Save (Create / Update) Session Recording
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!title.trim()) throw new Error('Session Topic / Title is required');
      if (!scheduledTime) throw new Error('Session Date is required');
      if (!recordingUrl.trim()) throw new Error('Recording Video URL or File is required');

      // Determine recipient student IDs
      let studentIdsToSend: number[] = [];
      if (targetType === 'ALL') {
        studentIdsToSend = students.map((s) => s.id);
      } else {
        studentIdsToSend = selectedStudentIds;
        if (studentIdsToSend.length === 0) {
          throw new Error('Please select at least one student recipient');
        }
      }

      // Embed notesUrl into description if provided
      let finalDescription = description.trim();
      if (notesUrl.trim()) {
        finalDescription += `\n\n[Session Notes Attachment]: ${notesUrl.trim()}`;
      }

      const payload = {
        title: title.trim(),
        description: finalDescription,
        scheduled_time: new Date(scheduledTime).toISOString(),
        recording_url: recordingUrl.trim(),
        meeting_url: notesUrl.trim() || undefined,
        status: 'COMPLETED',
        students: studentIdsToSend,
      };

      if (editingSession) {
        await api.put(`courses/live/${editingSession.id}/`, payload);
      } else {
        await api.post('courses/live/', payload);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['live-class-recordings-tab'] });
      queryClient.invalidateQueries({ queryKey: ['student-live-sessions'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
      refetch();
      closeModal();
      toast.success(editingSession ? 'Session updated successfully.' : 'Recorded session dispatched to students!');
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to dispatch recorded session');
    },
  });

  // Delete Session
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`courses/live/${id}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['live-class-recordings-tab'] });
      refetch();
      toast.success('Recorded session removed.');
    },
    onError: () => {
      toast.error('Failed to remove recording.');
    },
  });

  // Re-notify students
  const notifyMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.post(`courses/live/${id}/notify/`, {});
    },
    onSuccess: () => {
      toast.success('Email & in-app notifications sent to assigned students!');
    },
    onError: () => {
      toast.error('Failed to dispatch notification.');
    },
  });

  const openCreateModal = () => {
    setEditingSession(null);
    setTitle('');
    setDescription('');
    const now = new Date();
    setScheduledTime(now.toISOString().slice(0, 16));
    setRecordingUrl('');
    setNotesUrl('');
    setTargetType('ALL');
    setSelectedStudentIds(students.map((s) => s.id));
    setShowModal(true);
  };

  const openEditModal = (s: LiveSessionRecording) => {
    setEditingSession(s);
    setTitle(s.title);
    
    // Extract notes if present
    let desc = s.description || '';
    let notes = '';
    const match = desc.match(/\[Session Notes Attachment\]:\s*([^\s]+)/);
    if (match) {
      notes = match[1];
      desc = desc.replace(/\[Session Notes Attachment\]:\s*[^\s]+/, '').trim();
    } else if (s.meeting_url && s.meeting_url.includes('http') && !s.meeting_url.includes('/meet/room')) {
      notes = s.meeting_url;
    }
    
    setDescription(desc);
    setNotesUrl(notes);
    try {
      const d = new Date(s.scheduled_time);
      setScheduledTime(d.toISOString().slice(0, 16));
    } catch {
      setScheduledTime(new Date().toISOString().slice(0, 16));
    }
    setRecordingUrl(s.recording_url || '');
    
    if (s.students && s.students.length > 0 && s.students.length < students.length) {
      setTargetType('SPECIFIC');
      setSelectedStudentIds(s.students);
    } else {
      setTargetType('ALL');
      setSelectedStudentIds(students.map(st => st.id));
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingSession(null);
  };

  const toggleStudentSelection = (stId: number) => {
    setSelectedStudentIds((prev) =>
      prev.includes(stId) ? prev.filter((id) => id !== stId) : [...prev, stId]
    );
  };

  const selectAllStudents = () => {
    setSelectedStudentIds(students.map((s) => s.id));
  };

  const deselectAllStudents = () => {
    setSelectedStudentIds([]);
  };

  return (
    <div className="space-y-6 text-xs pb-10">
      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-card p-5 sm:p-6 rounded-2xl border border-emerald-100 dark:border-border shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-foreground flex items-center gap-2.5">
              <Film className="text-[#009e86]" size={24} />
              <span>Recorded Class Sessions</span>
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/60 text-[#009e86] border border-emerald-200 dark:border-emerald-800">
              Live Mentoring Track
            </span>
          </div>
          <p className="text-slate-600 dark:text-muted-foreground text-xs mt-1 font-medium">
            {isAdmin
              ? 'Audit and oversee live session recordings uploaded by staff mentors across the platform.'
              : 'Upload session recordings with date stamping and dispatch directly to your assigned students.'}
          </p>
        </div>

        {isAdmin ? (
          <div className="flex items-center gap-2 px-3.5 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-[#009e86] rounded-xl border border-emerald-200/60 dark:border-emerald-800 text-xs font-bold shrink-0">
            <ShieldCheck size={16} />
            <span>Staff Recordings Oversight</span>
          </div>
        ) : (
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#009e86] hover:bg-[#008773] active:scale-95 text-white font-bold rounded-xl shadow-md shadow-emerald-600/10 transition-all cursor-pointer shrink-0"
          >
            <Plus size={16} />
            <span>Upload & Send Recording</span>
          </button>
        )}
      </div>

      {/* ── METRICS SUMMARY BAR ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-card border border-emerald-100 dark:border-border shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-[#009e86] flex items-center justify-center font-black">
            <Film size={20} />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              {isAdmin ? 'Total Staff Recordings' : 'Total Sessions Dispatched'}
            </p>
            <p className="text-xl font-black text-slate-900 dark:text-foreground">{rawSessions.length}</p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-card border border-emerald-100 dark:border-border shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 flex items-center justify-center font-black">
            {isAdmin ? <User size={20} /> : <Users size={20} />}
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              {isAdmin ? 'Active Staff Mentors' : 'Assigned Mentees'}
            </p>
            <p className="text-xl font-black text-slate-900 dark:text-foreground">
              {isAdmin
                ? `${uniqueMentors.length} Mentors Uploaded`
                : `${students.length} Students`}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-card border border-emerald-100 dark:border-border shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center font-black">
            <ShieldCheck size={20} />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Anti-Piracy Shield</p>
            <p className="text-sm font-extrabold text-emerald-600">Dynamic Watermark Active</p>
          </div>
        </div>
      </div>

      {/* ── FILTER & SEARCH BAR ── */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative flex-1 w-full sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAdmin ? "Search by session, topic, or staff mentor name..." : "Search by session title or topic..."}
            className="w-full h-10 pl-9 pr-4 rounded-xl bg-white dark:bg-card border border-slate-200 dark:border-border text-xs text-slate-900 dark:text-foreground outline-none focus:border-[#009e86]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {/* Admin Staff Mentor Filter */}
          {isAdmin && uniqueMentors.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-slate-500 text-xs font-semibold shrink-0">Staff Mentor:</span>
              <select
                value={selectedMentorFilter}
                onChange={(e) => setSelectedMentorFilter(e.target.value)}
                className="h-10 px-3 rounded-xl bg-white dark:bg-card border border-slate-200 dark:border-border text-xs text-slate-900 dark:text-foreground outline-none focus:border-[#009e86] cursor-pointer"
              >
                <option value="ALL">All Staff Mentors ({uniqueMentors.length})</option>
                {uniqueMentors.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {students.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-slate-500 text-xs font-semibold shrink-0">Filter by Student:</span>
              <select
                value={selectedStudentFilter}
                onChange={(e) => setSelectedStudentFilter(e.target.value)}
                className="h-10 px-3 rounded-xl bg-white dark:bg-card border border-slate-200 dark:border-border text-xs text-slate-900 dark:text-foreground outline-none focus:border-[#009e86] cursor-pointer"
              >
                <option value="ALL">All Mentees ({students.length})</option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} ({st.email})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* ── SESSIONS LIST (CHRONOLOGICAL TIMELINE) ── */}
      {sessionsLoading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <Loader2 className="animate-spin text-[#009e86]" size={32} />
          <p className="text-xs text-slate-500 font-bold">Loading recorded sessions...</p>
        </div>
      ) : sessions.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-card border border-slate-200 dark:border-border space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-[#009e86] mx-auto flex items-center justify-center">
            <Film size={24} />
          </div>
          <h3 className="font-extrabold text-base text-slate-900 dark:text-foreground">
            {isAdmin ? 'No Recorded Sessions Found' : 'No Recorded Sessions Yet'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto font-medium">
            {isAdmin
              ? 'Staff mentors have not uploaded any session recordings yet. Once mentors dispatch live sessions to their students, they will appear here.'
              : 'Upload your live class recordings, set the session date, and send directly to your assigned students.'}
          </p>
          {!isAdmin && (
            <button
              onClick={openCreateModal}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 bg-[#009e86] text-white font-bold rounded-xl cursor-pointer"
            >
              <Plus size={14} />
              <span>Upload First Recording</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {sessions.map((session) => {
            const hasVideo = Boolean(session.recording_url);
            const notesMatch = session.description?.match(/\[Session Notes Attachment\]:\s*([^\s]+)/);
            const notesLink = notesMatch ? notesMatch[1] : (session.meeting_url && !session.meeting_url.includes('/meet/room') ? session.meeting_url : null);
            const cleanDescription = (session.description || '').replace(/\[Session Notes Attachment\]:\s*[^\s]+/, '').trim();
            const recipientCount = session.students?.length || 0;

            return (
              <div
                key={session.id}
                className="bg-white dark:bg-card border border-slate-200/90 dark:border-border rounded-2xl p-5 hover:border-emerald-300 dark:hover:border-emerald-800 transition-all shadow-2xs space-y-4"
              >
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 pb-3 border-b border-slate-100 dark:border-border">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {/* Session Date Badge (PROMINENT DATE STAMP) */}
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#009e86] border border-emerald-200/70 dark:border-emerald-800 font-black text-xs">
                      <Calendar size={13} />
                      <span>{formatDisplayDate(session.scheduled_time)}</span>
                    </div>

                    <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                      <Clock size={11} />
                      <span>{new Date(session.scheduled_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </span>

                    {/* PROMINENT STAFF MENTOR BADGE */}
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#009e86] border border-teal-200/70 dark:border-teal-800/80 font-black text-xs shadow-2xs">
                      <User size={12} className="text-[#009e86]" />
                      <span>Staff Mentor: <strong>{session.created_by_name || 'Staff Mentor'}</strong></span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    {hasVideo && (
                      <button
                        onClick={() => setPreviewRecording({ title: session.title, url: session.recording_url! })}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs cursor-pointer shadow-xs active:scale-95 transition-all"
                      >
                        <Play size={12} fill="currentColor" />
                        <span>Watch Preview</span>
                      </button>
                    )}

                    <button
                      onClick={() => notifyMutation.mutate(session.id)}
                      disabled={notifyMutation.isPending}
                      className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                      title="Send email alert to students again"
                    >
                      <Send size={14} />
                    </button>

                    {!isAdmin && (
                      <button
                        onClick={() => openEditModal(session)}
                        className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                        title="Edit Session"
                      >
                        <Edit3 size={14} />
                      </button>
                    )}

                    <button
                      onClick={() => {
                        if (window.confirm('Delete this recorded session?')) {
                          deleteMutation.mutate(session.id);
                        }
                      }}
                      className="p-2 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                      title="Delete Session"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Session Title & Description */}
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-foreground">
                    {session.title}
                  </h3>
                  {cleanDescription && (
                    <p className="text-xs text-slate-600 dark:text-muted-foreground whitespace-pre-wrap leading-relaxed">
                      {cleanDescription}
                    </p>
                  )}
                </div>

                {/* Footer Details: Recipients & Notes */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-[11px] text-slate-500">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                      <Users size={13} className="text-[#009e86]" />
                      <span>
                        Sent to:{' '}
                        <strong>
                          {session.students_details && session.students_details.length > 0
                            ? `${session.students_details.length} Students`
                            : recipientCount === 0 || recipientCount === students.length
                            ? `All Mentees (${students.length})`
                            : `${recipientCount} Specific ${recipientCount === 1 ? 'Student' : 'Students'}`}
                        </strong>
                      </span>
                      {session.students_details && session.students_details.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setViewingStudents(session.students_details!)}
                          className="ml-1 text-[10px] text-[#009e86] font-bold hover:underline cursor-pointer"
                        >
                          (View List)
                        </button>
                      )}
                    </span>

                    {notesLink && (
                      <a
                        href={notesLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-[#009e86] hover:underline"
                      >
                        <FileText size={12} />
                        <span>Class Notes Attachment</span>
                        <ArrowUpRight size={10} />
                      </a>
                    )}
                  </div>

                  <span className="text-slate-500 font-mono text-[10px]">
                    Created by Staff: <strong className="text-slate-800 dark:text-slate-200">{session.created_by_name || 'Staff Mentor'}</strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── CREATE / EDIT MODAL ── */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-card border border-slate-200 dark:border-border rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden my-6"
            >
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-slate-100 dark:border-border flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <Film className="text-[#009e86]" size={20} />
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-foreground">
                    {editingSession ? 'Edit Recorded Session' : 'Upload & Send Class Recording'}
                  </h3>
                </div>
                <button
                  onClick={closeModal}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto space-y-5">
                {/* 1. SESSION DATE (User's Direct Requirement!) */}
                <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/60">
                  <DateTimePickerWithAmPm
                    value={scheduledTime}
                    onChange={(val) => setScheduledTime(val)}
                    label="Session Date & Time (Class Date) *"
                    required
                  />
                  <p className="text-[10px] text-emerald-800 dark:text-emerald-400 font-semibold mt-1.5">
                    This date will be stamped on the student's dashboard so they know exactly which day's class this is.
                  </p>
                </div>

                {/* 2. SESSION TITLE */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Session Topic / Title *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Day 1: Python Basics & Object-Oriented Programming"
                    className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-border text-xs text-slate-900 dark:text-foreground outline-none focus:border-[#009e86]"
                  />
                </div>

                {/* 3. SESSION DESCRIPTION */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Session Summary & Key Topics Covered
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Brief bullet points of topics explained in this session..."
                    className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-border text-xs text-slate-900 dark:text-foreground outline-none focus:border-[#009e86] resize-none"
                  />
                </div>

                {/* 4. RECORDING VIDEO SOURCE */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Class Recording Video File *
                  </label>
                  <DragDropUploader
                    value={recordingUrl}
                    onChange={(url) => setRecordingUrl(url)}
                    accept="video/*"
                    maxSizeMB={1024}
                    label="Upload Replay Video (.mp4, .mov, .webm up to 1GB)"
                    helperText="Drag & drop class recording here, or click to browse"
                  />
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-[10px] text-slate-400 font-semibold">OR Video Link / Stream ID:</span>
                    <input
                      type="text"
                      value={recordingUrl}
                      onChange={(e) => setRecordingUrl(e.target.value)}
                      placeholder="https://... or Cloudflare Stream ID"
                      className="flex-1 h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-border text-[11px] text-slate-800 dark:text-foreground outline-none focus:border-[#009e86]"
                    />
                  </div>
                </div>

                {/* 5. NOTES ATTACHMENT */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Session Notes / PDF Attachment (Optional)
                  </label>
                  <DragDropUploader
                    value={notesUrl}
                    onChange={(url) => setNotesUrl(url)}
                    accept=".pdf,.ppt,.pptx,.zip"
                    maxSizeMB={50}
                    label="Upload Notes PDF / PPT"
                    helperText="Drag & drop presentation slides or reference PDF"
                  />
                </div>

                {/* 6. TARGET AUDIENCE SELECTION (User's Requirement!) */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-border space-y-3">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between">
                    <span>Send Recording To:</span>
                    <span className="text-[10px] text-[#009e86] font-semibold">
                      {targetType === 'ALL' ? `All Mentees (${students.length})` : `${selectedStudentIds.length} Selected`}
                    </span>
                  </label>

                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-xs text-slate-700 dark:text-slate-300">
                      <input
                        type="radio"
                        name="target"
                        checked={targetType === 'ALL'}
                        onChange={() => {
                          setTargetType('ALL');
                          setSelectedStudentIds(students.map((s) => s.id));
                        }}
                        className="text-[#009e86] focus:ring-[#009e86]"
                      />
                      <span>All My Assigned Students ({students.length})</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-xs text-slate-700 dark:text-slate-300">
                      <input
                        type="radio"
                        name="target"
                        checked={targetType === 'SPECIFIC'}
                        onChange={() => setTargetType('SPECIFIC')}
                        className="text-[#009e86] focus:ring-[#009e86]"
                      />
                      <span>Specific Student(s)</span>
                    </label>
                  </div>

                  {targetType === 'SPECIFIC' && (
                    <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-border">
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="text-slate-500 font-bold">Select individual mentees:</span>
                        <div className="space-x-2">
                          <button
                            type="button"
                            onClick={selectAllStudents}
                            className="text-[#009e86] hover:underline font-bold cursor-pointer"
                          >
                            Select All
                          </button>
                          <span>•</span>
                          <button
                            type="button"
                            onClick={deselectAllStudents}
                            className="text-slate-500 hover:underline font-bold cursor-pointer"
                          >
                            Deselect All
                          </button>
                        </div>
                      </div>

                      <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                        {students.map((st) => {
                          const isSelected = selectedStudentIds.includes(st.id);
                          return (
                            <div
                              key={st.id}
                              onClick={() => toggleStudentSelection(st.id)}
                              className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-[#009e86]'
                                  : 'bg-white dark:bg-card border-slate-200 dark:border-border hover:bg-slate-50 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              <div className="flex items-center gap-2 truncate">
                                {isSelected ? (
                                  <CheckSquare size={14} className="text-[#009e86] shrink-0" />
                                ) : (
                                  <Square size={14} className="text-slate-400 shrink-0" />
                                )}
                                <span className="font-bold text-xs truncate">{st.name}</span>
                                <span className="text-[10px] text-slate-400 truncate">({st.email})</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 border-t border-slate-100 dark:border-border bg-slate-50/50 dark:bg-slate-900/40 flex justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => saveMutation.mutate()}
                  disabled={saveMutation.isPending}
                  className="flex items-center gap-2 px-5 py-2.5 bg-[#009e86] hover:bg-[#008773] active:scale-95 text-white font-black rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  {saveMutation.isPending ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Dispatching Session...</span>
                    </>
                  ) : (
                    <>
                      <Send size={14} />
                      <span>{editingSession ? 'Update Session' : 'Publish & Send to Students'}</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── VIDEO PLAYER PREVIEW MODAL ── */}
      <AnimatePresence>
        {previewRecording && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-black border border-white/10 rounded-3xl w-full max-w-4xl overflow-hidden shadow-2xl space-y-2 p-4"
            >
              <div className="flex items-center justify-between px-2 pb-2 border-b border-white/10">
                <span className="font-extrabold text-white text-sm truncate">{previewRecording.title}</span>
                <button
                  onClick={() => setPreviewRecording(null)}
                  className="p-1 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="rounded-2xl overflow-hidden bg-black aspect-video flex items-center justify-center">
                <UniversalVideoPlayer src={previewRecording.url} title={previewRecording.title} />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── VIEW RECIPIENTS MODAL ── */}
      <AnimatePresence>
        {viewingStudents && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-card border border-slate-200 dark:border-border rounded-3xl w-full max-w-md max-h-[80vh] flex flex-col shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-100 dark:border-border flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="text-[#009e86]" size={18} />
                  <h3 className="font-extrabold text-sm text-slate-900 dark:text-foreground">
                    Assigned Student Recipients ({viewingStudents.length})
                  </h3>
                </div>
                <button
                  onClick={() => setViewingStudents(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-4 overflow-y-auto divide-y divide-slate-100 dark:divide-border space-y-1">
                {viewingStudents.map((st) => (
                  <div key={st.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-slate-900 dark:text-foreground">{st.name}</p>
                      <p className="text-[11px] text-slate-500">{st.email}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 dark:bg-emerald-950/50 text-[#009e86] border border-emerald-200 dark:border-emerald-800">
                      Dispatched
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LiveRecordingsTab;
