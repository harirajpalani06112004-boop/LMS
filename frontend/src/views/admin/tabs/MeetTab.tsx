import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import { cleanDisplayName } from '../../../utils/stringUtils';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Video,
  Calendar,
  Clock,
  BookOpen,
  Users,
  User,
  Search,
  ExternalLink,
  X,
  Plus,
  AlertCircle,
  Trash2,
  CheckCircle2,
  Check,
  Edit2,
  Film,
  Download,
  Play,
  Copy,
  Radio,
  UserCheck,
  ChevronDown,
} from 'lucide-react';

interface MeetTabProps {
  mode?: 'COURSE' | 'LIVE';
}

interface MeetingSessionItem {
  id: number;
  meeting_id: string;
  secure_room_id: string;
  title: string;
  description?: string;
  meeting_type: string;
  course_id?: number;
  course_title?: string;
  organizer_name: string;
  assigned_mentor_id?: number;
  mentor_name?: string;
  scheduled_start_at: string;
  scheduled_end_at: string;
  duration_minutes: number;
  status: string;
  participant_count?: number;
  participants_count?: number;
  is_live: boolean;
  is_upcoming: boolean;
  is_completed: boolean;
  recording_url?: string | null;
  has_recording?: boolean;
  student_names?: string[];
  students?: { id: number; name: string; email?: string }[];
}

export const MeetTab: React.FC<MeetTabProps> = ({ mode: propMode }) => {
  const location = useLocation();
  const queryClient = useQueryClient();

  // Detect mode: 'COURSE' vs 'LIVE'
  const isLiveMode = propMode
    ? propMode === 'LIVE'
    : (location.pathname.startsWith('/admin/live') ||
      (location.pathname === '/admin/meet' &&
        typeof window !== 'undefined' &&
        localStorage.getItem('super_adminLiveMode') === 'true'));
  const currentMode: 'COURSE' | 'LIVE' = isLiveMode ? 'LIVE' : 'COURSE';

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'LIVE' | 'SCHEDULED' | 'COMPLETED'>('ALL');
  const [activeSubTab, setActiveSubTab] = useState<'sessions' | 'attendance'>('sessions');
  const [selectedSessionForAttendance, setSelectedSessionForAttendance] = useState<number | null>(null);

  // Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [viewingMenteesSession, setViewingMenteesSession] = useState<MeetingSessionItem | null>(null);

  // Target Mentees Floating Dropdown (Zero-clipping fixed popup)
  const [openDropdown, setOpenDropdown] = useState<{
    id: number;
    meetingId: string;
    title: string;
    students: { id: number; name: string; email?: string }[];
    pos: { top: number; left: number };
  } | null>(null);

  const handleOpenDropdown = (e: React.MouseEvent, s: MeetingSessionItem) => {
    e.stopPropagation();
    if (openDropdown?.id === s.id) {
      setOpenDropdown(null);
      return;
    }
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const dropdownWidth = 270;
    let left = rect.left;
    if (left + dropdownWidth > window.innerWidth - 16) {
      left = Math.max(16, window.innerWidth - dropdownWidth - 16);
    }
    const dropdownHeight = 250;
    let top = rect.bottom + 6;
    if (top + dropdownHeight > window.innerHeight - 16) {
      top = Math.max(16, rect.top - dropdownHeight - 6);
    }
    setOpenDropdown({
      id: s.id,
      meetingId: s.meeting_id,
      title: s.title,
      students: s.students || [],
      pos: { top, left },
    });
  };

  // Form Fields
  const [selectedCourseId, setSelectedCourseId] = useState<number | ''>('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [timeHour, setTimeHour] = useState('10');
  const [timeMinute, setTimeMinute] = useState('00');
  const [timePeriod, setTimePeriod] = useState<'AM' | 'PM'>('AM');
  const [durationMinutes, setDurationMinutes] = useState(60);

  // Student selection (1:1, Group, or Course Batch via checkboxes)
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [studentSearchTerm, setStudentSearchTerm] = useState('');

  // Mentor assignment
  const [selectedMentorId, setSelectedMentorId] = useState<number | ''>('');

  // 1. Fetch Sessions (Strictly filtered by mode)
  const meetingTypeParam = currentMode === 'COURSE' ? 'COURSE' : 'LIVE';

  const { data: sessionsData, isLoading: loadingSessions } = useQuery<{
    items?: MeetingSessionItem[];
    meetings?: MeetingSessionItem[];
    total: number;
  }>({
    queryKey: ['admin-meeting-sessions', currentMode, statusFilter, searchTerm],
    queryFn: async () => {
      const res = await api.get('meet/admin/meetings/', {
        params: {
          type: meetingTypeParam,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          search: searchTerm.trim() || undefined,
          limit: 50,
        },
      });
      return res.data;
    },
    refetchInterval: 15000,
  });

  const sessions: MeetingSessionItem[] =
    (sessionsData as any)?.items || (sessionsData as any)?.meetings || [];

  useEffect(() => {
    if (currentMode === 'COURSE' && activeSubTab === 'attendance') {
      setActiveSubTab('sessions');
    }
  }, [currentMode, activeSubTab]);

  // Attendance query for selected session (Live Mode only)
  const { data: attendanceLogs = [], isLoading: loadingAttendance } = useQuery<any[]>({
    queryKey: ['admin-meeting-attendance', selectedSessionForAttendance],
    enabled: currentMode === 'LIVE' && Boolean(selectedSessionForAttendance),
    queryFn: async () => {
      const res = await api.get(`meet/admin/attendance/${selectedSessionForAttendance}/`);
      return res.data;
    },
    refetchInterval: 15000,
  });

  // 2. Fetch Courses (Course Mode only)
  const { data: courses = [] } = useQuery<any[]>({
    queryKey: ['admin-course-picker-list'],
    enabled: showCreateModal && currentMode === 'COURSE',
    queryFn: async () => {
      const res = await api.get('courses/list/?live_mode=false');
      return res.data;
    },
  });

  useEffect(() => {
    if (showCreateModal && currentMode === 'COURSE' && courses.length > 0 && !selectedCourseId && !editingSessionId) {
      setSelectedCourseId(courses[0].id);
    }
  }, [showCreateModal, currentMode, courses, selectedCourseId, editingSessionId]);

  // 3. Fetch Enrolled Students for Selected Course
  const { data: enrolledStudents = [], isLoading: loadingEnrolled } = useQuery<any[]>({
    queryKey: ['course-enrolled-students', selectedCourseId],
    enabled: showCreateModal && currentMode === 'COURSE' && Boolean(selectedCourseId),
    queryFn: async () => {
      const res = await api.get(`meet/admin/course-live/enrolled-students/${selectedCourseId}/`);
      return res.data;
    },
  });

  // 4. Fetch All Students (for Direct 1:1 or Group selection)
  const { data: allStudents = [], isLoading: loadingAllStudents } = useQuery<any[]>({
    queryKey: ['students-directory-list', currentMode],
    enabled: showCreateModal,
    queryFn: async () => {
      const res = await api.get(`students/?live_mode=${currentMode === 'LIVE'}&type=${currentMode}`);
      return res.data;
    },
  });

  // 5. Fetch Staff / Mentors
  const { data: staffList = [] } = useQuery<any[]>({
    queryKey: ['staff-mentors-picker'],
    enabled: showCreateModal,
    queryFn: async () => {
      const res = await api.get('users/staff/');
      return res.data;
    },
  });

  // 6. Create Course Doubt Session Mutation
  const createCourseLiveMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post('meet/admin/course-live/', payload);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data.message || 'Session scheduled successfully');
      queryClient.invalidateQueries({ queryKey: ['admin-meeting-sessions'] });
      resetAndCloseModal();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to create session');
    },
  });

  // 7. Create Direct Student Live / 1:1 / Group Mutation
  const createStudentLiveMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post('meet/admin/student-live/', payload);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data.message || 'Session scheduled successfully');
      queryClient.invalidateQueries({ queryKey: ['admin-meeting-sessions'] });
      resetAndCloseModal();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to create session');
    },
  });

  // 8. Delete Meeting Mutation (Permanent CRUD Delete)
  const deleteMeetingMutation = useMutation({
    mutationFn: async (meetingId: string) => {
      const res = await api.delete(`meet/admin/meetings/${meetingId}/`);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || 'Session permanently deleted');
      queryClient.invalidateQueries({ queryKey: ['admin-meeting-sessions'] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to delete session');
    },
  });

  // 9. Update Meeting Mutation (CRUD Edit)
  const updateMeetingMutation = useMutation({
    mutationFn: async ({ meetingId, payload }: { meetingId: string; payload: any }) => {
      const res = await api.patch(`meet/admin/meetings/${meetingId}/`, payload);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || 'Session updated successfully');
      queryClient.invalidateQueries({ queryKey: ['admin-meeting-sessions'] });
      resetAndCloseModal();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to update session');
    },
  });

  // 10. Cancel Meeting Mutation
  const cancelMeetingMutation = useMutation({
    mutationFn: async (meetingId: string) => {
      const res = await api.post(`meet/admin/meetings/${meetingId}/cancel/`);
      return res.data;
    },
    onSuccess: () => {
      toast.success('Session cancelled');
      queryClient.invalidateQueries({ queryKey: ['admin-meeting-sessions'] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to cancel session');
    },
  });

  const handleEditSession = (s: MeetingSessionItem) => {
    setEditingSessionId(s.meeting_id);
    setTitle(s.title || '');
    setDescription(s.description || '');
    const dur = s.duration_minutes || 60;
    setDurationMinutes(dur);
    setSelectedStudentIds((s.students || []).map((st: any) => st.id));
    setSelectedMentorId(s.assigned_mentor_id ? Number(s.assigned_mentor_id) : '');
    setStudentSearchTerm('');

    const d = new Date(s.scheduled_start_at);
    setStartDate(d.toISOString().split('T')[0]);
    let hours = d.getHours();
    const period = hours >= 12 ? 'PM' : 'AM';
    if (hours > 12) hours -= 12;
    if (hours === 0) hours = 12;
    setTimeHour(hours.toString().padStart(2, '0'));
    const mins = d.getMinutes();
    setTimeMinute(mins.toString().padStart(2, '0'));
    setTimePeriod(period);

    setShowCreateModal(true);
  };

  const resetAndCloseModal = () => {
    setEditingSessionId(null);
    setSelectedCourseId('');
    setTitle('');
    setDescription('');
    setStartDate('');
    setTimeHour('10');
    setTimeMinute('00');
    setTimePeriod('AM');
    setDurationMinutes(60);
    setSelectedStudentIds([]);
    setStudentSearchTerm('');
    setSelectedMentorId('');
    setShowCreateModal(false);
  };

  // Filter students by course (if selected) or show all (strictly students only - never admin or staff)
  const activeStudentPool = useMemo(() => {
    const raw = selectedCourseId && enrolledStudents.length > 0 ? enrolledStudents : allStudents;
    return raw.filter((st: any) => {
      const role = (st.role || '').toUpperCase();
      const email = (st.email || '').toLowerCase();
      if (role && role !== 'STUDENT') return false;
      if (email.includes('admin') || email.includes('staff')) return false;
      return true;
    });
  }, [selectedCourseId, enrolledStudents, allStudents]);

  const filteredStudents = useMemo(() => {
    if (!studentSearchTerm.trim()) return activeStudentPool;
    const term = studentSearchTerm.toLowerCase();
    return activeStudentPool.filter((st: any) => {
      const fullName = `${st.first_name || ''} ${st.last_name || ''}`.toLowerCase();
      const email = (st.email || '').toLowerCase();
      return fullName.includes(term) || email.includes(term);
    });
  }, [activeStudentPool, studentSearchTerm]);

  const handleToggleSelectAll = () => {
    if (selectedStudentIds.length === filteredStudents.length && filteredStudents.length > 0) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(filteredStudents.map((s: any) => s.id));
    }
  };

  const handleStudentCheckbox = (id: number) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim() || !startDate) {
      toast.error('Please fill in title and select a date');
      return;
    }

    let hourNum = parseInt(timeHour, 10);
    if (timePeriod === 'PM' && hourNum < 12) hourNum += 12;
    if (timePeriod === 'AM' && hourNum === 12) hourNum = 0;
    const safeMinute = Math.min(59, Math.max(0, parseInt(timeMinute, 10) || 0)).toString().padStart(2, '0');
    const formattedTime = `${hourNum.toString().padStart(2, '0')}:${safeMinute}:00`;

    const scheduledStartAt = new Date(`${startDate}T${formattedTime}`).toISOString();
    const finalDuration = Math.max(1, Number(durationMinutes) || 60);
    const scheduledEndAt = new Date(
      new Date(`${startDate}T${formattedTime}`).getTime() + finalDuration * 60000
    ).toISOString();

    // EDIT MODE: Update existing session
    if (editingSessionId) {
      updateMeetingMutation.mutate({
        meetingId: editingSessionId,
        payload: {
          title: title.trim(),
          description: description.trim() || undefined,
          scheduled_start_at: scheduledStartAt,
          scheduled_end_at: scheduledEndAt,
          duration_minutes: finalDuration,
          student_ids: selectedStudentIds,
          mentor_id: selectedMentorId ? Number(selectedMentorId) : undefined,
          mode: currentMode,
        },
      });
      return;
    }

    // STRICT ISOLATION: Course Mode creates Doubt Clearing; Live Mode creates Live Classes
    if (currentMode === 'COURSE') {
      const targetCourseId = selectedCourseId ? Number(selectedCourseId) : (courses.length > 0 ? Number(courses[0].id) : undefined);
      if (!targetCourseId) {
        toast.error('Please select an enrolled course for Doubt Clearing');
        return;
      }
      createCourseLiveMutation.mutate({
        course_id: targetCourseId,
        title: title.trim(),
        description: description.trim() || undefined,
        scheduled_start_at: scheduledStartAt,
        scheduled_end_at: scheduledEndAt,
        student_ids: selectedStudentIds,
      });
      return;
    }

    // LIVE MODE: Strictly Live Classes
    createStudentLiveMutation.mutate({
      title: title.trim(),
      description: description.trim() || undefined,
      meeting_type: 'LIVE_CLASS',
      course_id: undefined,
      scheduled_start_at: scheduledStartAt,
      scheduled_end_at: scheduledEndAt,
      student_ids: selectedStudentIds,
      assigned_mentor_id: selectedMentorId ? Number(selectedMentorId) : undefined,
    });
  };

  const isSubmitting =
    createCourseLiveMutation.isPending ||
    createStudentLiveMutation.isPending ||
    updateMeetingMutation.isPending;

  return (
    <div className="space-y-5 select-none font-sans text-slate-800">
      {/* ── TOP HEADER ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/90 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-xs flex-shrink-0">
            <Video size={18} strokeWidth={2} />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 leading-tight">
              {currentMode === 'COURSE' ? 'Doubt Clearing Sessions' : 'Live Classes (Monitoring)'}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
              {currentMode === 'COURSE'
                ? 'Schedule 1:1, small group, or batch doubt-clearing sessions for students'
                : 'Monitor active and upcoming live classes scheduled and conducted by Staff Mentors'}
            </p>
          </div>
        </div>

        {currentMode === 'COURSE' ? (
          <button
            onClick={() => setShowCreateModal(true)}
            className="w-full sm:w-auto px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} />
            <span>Schedule Doubt Session</span>
          </button>
        ) : (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-50 border border-indigo-200/80 text-indigo-700 text-xs font-bold shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
            <span>Staff Mentor Managed • Monitoring View</span>
          </div>
        )}
      </div>

      {/* ── SUB-TAB NAVIGATION (Only in LIVE mode) ── */}
      {currentMode === 'LIVE' && (
        <div className="flex gap-2 border-b border-slate-200 pb-2">
          <button
            onClick={() => setActiveSubTab('sessions')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              activeSubTab === 'sessions'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Live Sessions
          </button>
          <button
            onClick={() => {
              setActiveSubTab('attendance');
              if (!selectedSessionForAttendance && sessions.length > 0) {
                setSelectedSessionForAttendance(sessions[0].id);
              }
            }}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer ${
              activeSubTab === 'attendance'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <UserCheck size={14} />
            Attendance Ledger
          </button>
        </div>
      )}

      {/* ── 1. SESSIONS TAB VIEW ── */}
      {(currentMode === 'COURSE' || activeSubTab === 'sessions') && (
        <div className="space-y-4">
          {/* ── FILTER & SEARCH BAR ── */}
          <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/90 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
            {/* Status Pills */}
            <div className="flex items-center gap-1.5 text-xs font-bold overflow-x-auto pb-1 sm:pb-0">
              {(['ALL', 'LIVE', 'SCHEDULED', 'COMPLETED'] as const).map((status) => (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                    statusFilter === status
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200/80 text-slate-600'
                  }`}
                >
                  {status === 'ALL'
                    ? 'All Sessions'
                    : status === 'LIVE'
                    ? 'Live Now'
                    : status === 'SCHEDULED'
                    ? 'Upcoming'
                    : 'Completed'}
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="relative w-full md:w-72">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by title or ID..."
                className="w-full pl-10 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 transition-all"
              />
            </div>
          </div>

          {/* ── SESSIONS TABLE ── */}
          <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[620px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Session Title</th>
                    <th className="py-3 px-3">{currentMode === 'LIVE' ? 'Target Mentee(s)' : 'Audience / Course'}</th>
                    <th className="py-3 px-3">{currentMode === 'LIVE' ? 'Host Mentor' : 'Host / Mentor'}</th>
                    <th className="py-3 px-3">Date & Time</th>
                    <th className="py-3 px-3">Duration</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3 text-center">Recording</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {loadingSessions ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        Loading sessions...
                      </td>
                    </tr>
                  ) : sessions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        No sessions found. Click &quot;{currentMode === 'COURSE' ? 'Schedule Doubt Session' : 'Schedule Live Class'}&quot; to begin.
                      </td>
                    </tr>
                  ) : (
                    sessions.map((s) => {
                      const attendeeCount = s.participant_count ?? s.participants_count ?? 0;
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 text-sm">{s.title}</div>
                            <div className="text-[10px] text-slate-400 font-mono mt-0.5">{s.meeting_id}</div>
                          </td>

                          <td className="py-3 px-3">
                            {currentMode === 'LIVE' ? (
                              (() => {
                                const studentsList = s.students || [];
                                const menteeCount = studentsList.length || (s.student_names || []).length || attendeeCount;

                                if (menteeCount === 0) {
                                  return <span className="text-slate-400 text-[11px] italic">No mentees</span>;
                                }

                                return (
                                  <button
                                    type="button"
                                    onClick={(e) => handleOpenDropdown(e, s)}
                                    className="p-1 rounded-xl hover:bg-slate-100 transition cursor-pointer text-left group inline-flex flex-col gap-0.5"
                                    title="Click to view enrolled mentees"
                                  >
                                    {menteeCount === 1 ? (
                                      <div className="flex items-center gap-2">
                                        <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-[11px] uppercase shrink-0">
                                          {(studentsList[0]?.name || s.student_names?.[0] || 'S').charAt(0).toUpperCase()}
                                        </div>
                                        <div className="min-w-0">
                                          <span className="font-bold text-slate-800 block truncate text-xs max-w-[130px] group-hover:text-indigo-600 transition">
                                            {studentsList[0]?.name || s.student_names?.[0] || '1 Mentee'}
                                          </span>
                                          <span className="text-[10px] text-slate-400 block font-medium">1:1 Mentee</span>
                                        </div>
                                        <ChevronDown size={11} className="text-slate-400 group-hover:text-slate-700 transition ml-0.5" />
                                      </div>
                                    ) : (
                                      <div className="space-y-0.5">
                                        <div className="flex items-center gap-1 font-bold text-slate-800 text-xs max-w-[150px] truncate group-hover:text-indigo-600 transition">
                                          <Users size={11} className="text-purple-600 shrink-0" />
                                          <span className="truncate">
                                            {studentsList[0]?.name || s.student_names?.[0] || 'Mentee'} +{menteeCount - 1} more
                                          </span>
                                          <ChevronDown size={11} className="text-slate-400 shrink-0" />
                                        </div>
                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-bold">
                                          Live Cohort ({menteeCount} Mentees)
                                        </span>
                                      </div>
                                    )}
                                  </button>
                                );
                              })()
                            ) : s.course_title ? (
                              <div className="space-y-0.5">
                                <div className="font-semibold text-slate-800">{s.course_title}</div>
                                {attendeeCount > 0 && (
                                  <span className="text-[10px] text-slate-400 font-medium">
                                    {attendeeCount === 1 ? '1 Student' : `${attendeeCount} Students`}
                                  </span>
                                )}
                              </div>
                            ) : attendeeCount === 1 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold text-[10px] border border-blue-200">
                                <User size={10} /> 1:1 Student Session
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 font-bold text-[10px] border border-purple-200">
                                <Users size={10} /> Group ({attendeeCount} Students)
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                              <UserCheck size={12} className="text-indigo-600 shrink-0" />
                              <span className="truncate max-w-[130px]">{s.mentor_name || s.organizer_name || 'Admin'}</span>
                            </div>
                          </td>

                          <td className="py-3 px-3 text-slate-600">
                            <div>{new Date(s.scheduled_start_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                            <div className="text-[10px] font-bold text-slate-500">
                              {new Date(s.scheduled_start_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })}
                            </div>
                          </td>

                          <td className="py-3 px-3 text-slate-600 font-medium">
                            {s.duration_minutes || 60} Mins
                          </td>

                          <td className="py-3 px-3 text-center">
                            {s.status === 'LIVE' || s.status === 'ACTIVE' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping" />
                                Live Now
                              </span>
                            ) : s.status === 'SCHEDULED' ? (
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                                Upcoming
                              </span>
                            ) : s.status === 'COMPLETED' ? (
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-medium">
                                Completed
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-medium">
                                Cancelled
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-3 text-center">
                            {s.has_recording ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px] border border-emerald-200">
                                <Radio size={10} className="text-emerald-600" />
                                Recorded
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-50 text-slate-400 font-medium text-[10px] border border-slate-200">
                                Not Recorded
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Attendance Ledger Shortcut (Only in LIVE mode) */}
                              {currentMode === 'LIVE' && (
                                <button
                                  onClick={() => {
                                    setSelectedSessionForAttendance(s.id);
                                    setActiveSubTab('attendance');
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200/80 font-bold text-[11px] shadow-2xs transition cursor-pointer"
                                  title="View Mentee Attendance Ledger"
                                >
                                  <UserCheck size={11} className="text-indigo-700" />
                                  <span>Attendance</span>
                                </button>
                              )}

                              {s.status !== 'CANCELLED' && s.status !== 'COMPLETED' && (
                                <a
                                  href={`/meet/room/${s.secure_room_id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold text-[11px] hover:bg-slate-800 shadow-xs transition"
                                >
                                  <span>Enter Room</span>
                                  <ExternalLink size={11} />
                                </a>
                              )}

                              {s.status !== 'CANCELLED' && (
                                <>
                                  <button
                                    onClick={() => {
                                      const link = `${window.location.origin}/meet/room/${s.secure_room_id}`;
                                      navigator.clipboard.writeText(link);
                                      toast.success('Meeting link copied to clipboard!');
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200/90 font-bold text-[11px] shadow-2xs transition cursor-pointer"
                                    title="Copy Meeting Link"
                                  >
                                    <Copy size={11} className="text-slate-600" />
                                    <span>Copy Link</span>
                                  </button>

                                  {currentMode === 'COURSE' && (
                                    <button
                                      onClick={() => handleEditSession(s)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 font-bold text-[11px] shadow-2xs transition cursor-pointer"
                                      title="Edit Session Details"
                                    >
                                      <Edit2 size={11} className="text-amber-700" />
                                      <span>Edit</span>
                                    </button>
                                  )}
                                </>
                              )}

                              <button
                                onClick={() => {
                                  if (confirm(`Permanently delete "${s.title}"? This cannot be undone.`)) {
                                    deleteMeetingMutation.mutate(s.meeting_id);
                                  }
                                }}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                title="Delete Session"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── 2. ATTENDANCE INSPECTOR (LIVE MODE) ── */}
      {currentMode === 'LIVE' && activeSubTab === 'attendance' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200/90 space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Live Mentoring Attendance Ledger</h3>
              <p className="text-xs text-slate-500">Track exact session durations and connection timestamps for students</p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Session:</span>
              <select
                value={selectedSessionForAttendance || ''}
                onChange={(e) => setSelectedSessionForAttendance(e.target.value ? Number(e.target.value) : null)}
                className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none font-medium"
              >
                <option value="">-- Select Session --</option>
                {sessions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.meeting_id} - {m.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedSessionForAttendance ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-3 px-3">Student Name</th>
                    <th className="py-3 px-3">Email</th>
                    <th className="py-3 px-3">Join Time</th>
                    <th className="py-3 px-3">Leave Time</th>
                    <th className="py-3 px-3 text-center">Duration</th>
                    <th className="py-3 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {attendanceLogs
                    .filter((a: any) => {
                      const email = (a.student_email || '').toLowerCase();
                      const name = (a.student_name || '').toLowerCase();
                      const role = (a.user_role || a.role || '').toUpperCase();
                      if (role && role !== 'STUDENT') return false;
                      if (email.includes('admin') || name.includes('admin')) return false;
                      if (email.includes('staff') || role === 'STAFF' || role === 'MENTOR') return false;
                      return true;
                    })
                    .map((log: any) => (
                      <tr key={log.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-3 font-bold text-slate-900">{log.student_name || 'Student'}</td>
                        <td className="py-3 px-3 text-slate-600 font-mono text-[11px]">{log.student_email}</td>
                        <td className="py-3 px-3 text-slate-600">{new Date(log.joined_at).toLocaleTimeString()}</td>
                        <td className="py-3 px-3 text-slate-600">
                          {log.left_at ? new Date(log.left_at).toLocaleTimeString() : 'In Session'}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-slate-900">
                          {Math.floor(log.duration_seconds / 60)}m {log.duration_seconds % 60}s
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              log.connection_status === 'ACTIVE'
                                ? 'bg-emerald-100 text-emerald-800 animate-pulse'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {log.connection_status}
                          </span>
                        </td>
                      </tr>
                    ))}

                  {attendanceLogs.filter((a: any) => {
                    const email = (a.student_email || '').toLowerCase();
                    const name = (a.student_name || '').toLowerCase();
                    const role = (a.user_role || a.role || '').toUpperCase();
                    if (role && role !== 'STUDENT') return false;
                    if (email.includes('admin') || name.includes('admin')) return false;
                    if (email.includes('staff') || role === 'STAFF' || role === 'MENTOR') return false;
                    return true;
                  }).length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400 font-medium">
                        No student attendance recorded for this session yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
              Please choose a session from the dropdown above to view mentee attendance logs.
            </div>
          )}
        </div>
      )}

      {/* ── HIGHLY FLEXIBLE SCHEDULE / EDIT SESSION MODAL (1:1, Group, or Course) ── */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="max-w-2xl w-full bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  {editingSessionId
                    ? 'Edit Session'
                    : currentMode === 'COURSE'
                    ? 'Schedule Doubt Clearing Session'
                    : 'Schedule Live Class'}
                </h3>
                <p className="text-xs text-slate-500">
                  {editingSessionId
                    ? 'Update session title, description, target students, host mentor, date, and timing'
                    : currentMode === 'COURSE'
                    ? 'Create a 1:1 session for a specific student, a custom small group session, or a course batch session'
                    : 'Create a 1:1 Live Class for a mentee, a custom small group session, or a live batch class'}
                </p>
              </div>
              <button onClick={resetAndCloseModal} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Target Course Selector (Required in Course Mode) */}
              {currentMode === 'COURSE' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Target Course for Doubt Clearing *
                  </label>
                  <select
                    value={selectedCourseId}
                    onChange={(e) => {
                      const cId = e.target.value ? Number(e.target.value) : '';
                      setSelectedCourseId(cId);
                      setSelectedStudentIds([]);
                    }}
                    required
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 font-semibold text-slate-800"
                  >
                    <option value="">-- Select Course --</option>
                    {courses.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Session will be strictly isolated to this course and its enrolled students.
                  </span>
                </div>
              )}

              {/* Target Student Selection (Available in both Create and Edit) */}
              <div className="space-y-3.5 bg-slate-50/70 p-4 rounded-xl border border-slate-200">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-xs font-bold text-slate-700">
                        Target Student(s) <span className="font-normal text-slate-400">(Optional)</span>
                      </label>
                      <span className="text-[11px] text-slate-500">
                        Select students for 1:1 or group session, or leave unselected for an open session
                      </span>
                    </div>

                    {selectedStudentIds.length === 1 ? (
                      <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 font-bold text-[10px] border border-blue-200">
                        {currentMode === 'COURSE' ? '1-on-1 Doubt Session' : '1-on-1 Live Class'}
                      </span>
                    ) : selectedStudentIds.length > 1 ? (
                      <span className="px-2.5 py-1 rounded-full bg-purple-100 text-purple-800 font-bold text-[10px] border border-purple-200">
                        Group Session ({selectedStudentIds.length} Selected)
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-medium text-[10px] border border-slate-200">
                        Open Session (0 Selected)
                      </span>
                    )}
                  </div>

                  {/* Search Bar & Select All */}
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search size={13} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        value={studentSearchTerm}
                        onChange={(e) => setStudentSearchTerm(e.target.value)}
                        placeholder="Search student by name or email..."
                        className="w-full pl-10 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleSelectAll}
                      className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 whitespace-nowrap cursor-pointer transition"
                    >
                      {selectedStudentIds.length === filteredStudents.length && filteredStudents.length > 0
                        ? 'Deselect All'
                        : `Select All (${filteredStudents.length})`}
                    </button>
                  </div>

                  {/* Student Checkbox List */}
                  <div className="border border-slate-200 rounded-xl p-2 max-h-44 overflow-y-auto space-y-1 bg-white">
                    {loadingAllStudents || loadingEnrolled ? (
                      <div className="text-xs text-slate-400 text-center py-4">Loading students...</div>
                    ) : filteredStudents.length === 0 ? (
                      <div className="text-xs text-slate-400 text-center py-4">
                        {selectedCourseId ? 'No students enrolled in this course.' : 'No students found.'}
                      </div>
                    ) : (
                      filteredStudents.map((st: any) => {
                        const isChecked = selectedStudentIds.includes(st.id);
                        return (
                          <label
                            key={st.id}
                            className={`flex items-center justify-between p-2 rounded-lg cursor-pointer text-xs transition ${
                              isChecked ? 'bg-slate-100/90 font-bold' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[11px]">
                                {st.first_name ? st.first_name[0] : 'S'}
                              </div>
                              <div className="min-w-0">
                                <div className="text-slate-900 font-semibold">
                                  {cleanDisplayName(st, `${st.first_name || ''} ${st.last_name || ''}`.trim() || 'Student')}
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono truncate">{st.email}</div>
                              </div>
                            </div>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleStudentCheckbox(st.id)}
                            />
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Session Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    selectedStudentIds.length === 1
                      ? 'e.g. 1-on-1 Code Review & Doubt Clearing'
                      : selectedStudentIds.length > 1
                      ? 'e.g. Small Group Project Doubt Clearing'
                      : 'e.g. Topic Doubt Clearing Session'
                  }
                  required
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 font-medium"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description (Optional)</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Notes, agenda, or doubts to prepare for this call..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              {/* Date, Time, Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Date *</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Start Time (12-Hr AM/PM) *</label>
                  <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-1 focus-within:ring-2 focus-within:ring-slate-900 focus-within:bg-white transition-all">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      value={timeHour}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        if (val === '') { setTimeHour(''); return; }
                        const num = Math.min(12, Math.max(1, parseInt(val, 10) || 1));
                        setTimeHour(String(num));
                      }}
                      onBlur={() => {
                        const num = parseInt(timeHour, 10);
                        if (!num || num < 1 || num > 12) setTimeHour('10');
                        else setTimeHour(String(num).padStart(2, '0'));
                      }}
                      placeholder="HH"
                      title="Custom Hour (1-12)"
                      className="w-12 px-1.5 py-1 text-xs font-bold text-center rounded-lg bg-white border border-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-900"
                    />

                    <span className="font-bold text-slate-400">:</span>

                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      value={timeMinute}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        if (val === '') {
                          setTimeMinute('');
                          return;
                        }
                        const num = Math.min(59, Math.max(0, parseInt(val, 10) || 0));
                        setTimeMinute(String(num));
                      }}
                      onBlur={() => {
                        if (timeMinute === '') {
                          setTimeMinute('00');
                        } else {
                          setTimeMinute(timeMinute.padStart(2, '0'));
                        }
                      }}
                      placeholder="MM"
                      title="Custom Minutes (0-59)"
                      className="w-12 px-1.5 py-1 text-xs font-bold text-center rounded-lg bg-white border border-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-900"
                    />

                    <div className="flex items-center rounded-lg border border-slate-200 overflow-hidden bg-slate-100 p-0.5 ml-auto">
                      <button
                        type="button"
                        onClick={() => setTimePeriod('AM')}
                        className={`px-2 py-1 text-[11px] font-bold rounded-md transition cursor-pointer ${
                          timePeriod === 'AM'
                            ? 'bg-slate-900 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        AM
                      </button>
                      <button
                        type="button"
                        onClick={() => setTimePeriod('PM')}
                        className={`px-2 py-1 text-[11px] font-bold rounded-md transition cursor-pointer ${
                          timePeriod === 'PM'
                            ? 'bg-slate-900 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        PM
                      </button>
                    </div>
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">Duration (Minutes) *</label>
                    <span className="text-[11px] text-slate-500 font-bold">{durationMinutes} Mins</span>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      min={1}
                      max={480}
                      value={durationMinutes || ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                          setDurationMinutes(0 as any);
                        } else {
                          setDurationMinutes(Math.max(1, Math.min(480, parseInt(raw, 10) || 1)));
                        }
                      }}
                      onBlur={() => {
                        if (!durationMinutes || Number(durationMinutes) < 1) {
                          setDurationMinutes(60);
                        }
                      }}
                      placeholder="Enter custom minutes"
                      className="w-full px-3 py-2 pr-12 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 font-bold"
                      required
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                      Mins
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                    {[15, 30, 45, 60, 90, 120].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setDurationMinutes(mins)}
                        className={`px-2 py-0.5 text-[10px] font-bold rounded-lg border transition cursor-pointer ${
                          durationMinutes === mins
                            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={resetAndCloseModal}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl disabled:opacity-40 transition shadow-xs cursor-pointer"
                >
                  {isSubmitting
                    ? 'Saving...'
                    : editingSessionId
                    ? 'Update Session'
                    : 'Schedule Session'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── TARGET MENTEES MODAL (ZERO-OVERFLOW FLOATING DIALOG) ── */}
      <AnimatePresence>
        {viewingMenteesSession && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden flex flex-col max-h-[85vh]"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/50">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center font-bold">
                    <Users size={16} />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">Target Mentee(s) Roster</h4>
                    <p className="text-[11px] text-slate-500 font-mono">
                      {viewingMenteesSession.meeting_id} • {viewingMenteesSession.title}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingMenteesSession(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-4 overflow-y-auto space-y-2 max-h-72">
                {viewingMenteesSession.students && viewingMenteesSession.students.length > 0 ? (
                  viewingMenteesSession.students.map((st) => (
                    <div
                      key={st.id}
                      className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100 hover:border-slate-200 transition"
                    >
                      <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs uppercase shrink-0">
                        {st.name ? st.name.charAt(0) : 'S'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-slate-900 text-xs truncate">{st.name}</p>
                        {st.email && <p className="text-[11px] text-slate-500 font-mono truncate">{st.email}</p>}
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold border border-indigo-200">
                        Student
                      </span>
                    </div>
                  ))
                ) : viewingMenteesSession.student_names && viewingMenteesSession.student_names.length > 0 ? (
                  viewingMenteesSession.student_names.map((name, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100"
                    >
                      <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs uppercase shrink-0">
                        {name.charAt(0)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-slate-900 text-xs truncate">{name}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold border border-indigo-200">
                        Student
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="py-6 text-center text-xs text-slate-400">No mentees assigned</div>
                )}
              </div>

              <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500">
                  Total:{' '}
                  <strong>
                    {viewingMenteesSession.students?.length ||
                      viewingMenteesSession.student_names?.length ||
                      0}{' '}
                    Mentee(s)
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => setViewingMenteesSession(null)}
                  className="px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── TARGET MENTEES FLOATING POPOVER DROPDOWN (ZERO-CLIPPING FIXED POPUP) ── */}
      {openDropdown && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpenDropdown(null)}
          />
          <div
            style={{
              position: 'fixed',
              top: openDropdown.pos.top,
              left: openDropdown.pos.left,
              width: 280,
              zIndex: 50,
            }}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-3.5 space-y-2.5 animate-in fade-in zoom-in-95 duration-100"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-1.5">
                <Users size={13} className="text-purple-600" />
                <span className="font-bold text-slate-800 text-xs">
                  Target Mentee(s) ({openDropdown.students.length})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOpenDropdown(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <X size={12} />
              </button>
            </div>

            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-0.5">
              {openDropdown.students.length > 0 ? (
                openDropdown.students.map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-50/80 border border-slate-100 hover:bg-slate-100/70 transition"
                  >
                    <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs uppercase shrink-0">
                      {st.name ? st.name.charAt(0) : 'S'}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-900 text-xs truncate">{st.name}</p>
                      {st.email && (
                        <p className="text-[10px] text-slate-400 font-mono truncate">{st.email}</p>
                      )}
                    </div>
                    <span className="px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[9px] font-bold border border-indigo-200 shrink-0">
                      Student
                    </span>
                  </div>
                ))
              ) : (
                <div className="py-4 text-center text-xs text-slate-400">No mentees found</div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
              <span className="font-mono">{openDropdown.meetingId}</span>
              <button
                type="button"
                onClick={() => setOpenDropdown(null)}
                className="font-bold text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default MeetTab;
