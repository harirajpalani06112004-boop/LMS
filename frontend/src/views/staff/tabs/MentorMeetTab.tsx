import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import {
  Video,
  Users,
  Calendar,
  Clock,
  ArrowRight,
  Search,
  ExternalLink,
  CheckCircle2,
  Download,
  AlertCircle,
  Trash2,
  Copy,
  Edit2,
  X,
  Save,
  UserCheck,
  ChevronDown,
  ChevronUp,
  Check,
  User,
  Radio,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cleanDisplayName } from '../../../utils/stringUtils';

interface MenteeStudent {
  id: number;
  name: string;
  email: string;
}

interface MentorSessionItem {
  id: number;
  meeting_id: string;
  secure_room_id: string;
  title: string;
  description?: string;
  meeting_type: string;
  course_title?: string;
  scheduled_start_at: string;
  scheduled_end_at: string;
  duration_minutes?: number;
  status: string;
  participants_count: number;
  recording_url?: string | null;
  has_recording?: boolean;
  students?: { id: number; name: string; email: string }[];
  student_names?: string[];
}

export const MentorMeetTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeSubTab, setActiveSubTab] = useState<'my_meetings' | 'create_session' | 'attendance'>('my_meetings');

  // Edit Modal State
  const [editingMeeting, setEditingMeeting] = useState<MentorSessionItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTimeHour, setEditTimeHour] = useState('10');
  const [editTimeMinute, setEditTimeMinute] = useState('00');
  const [editTimePeriod, setEditTimePeriod] = useState<'AM' | 'PM'>('AM');
  const [editDuration, setEditDuration] = useState(45);
  const [editSelectedStudentIds, setEditSelectedStudentIds] = useState<number[]>([]);
  const [editMenteeSearch, setEditMenteeSearch] = useState('');

  // Mentees Details Dialog & Floating Dropdown
  const [viewingMenteesSession, setViewingMenteesSession] = useState<MentorSessionItem | null>(null);
  const [openDropdown, setOpenDropdown] = useState<{
    id: number;
    meetingId: string;
    title: string;
    students: { id: number; name: string; email?: string }[];
    pos: { top: number; left: number };
  } | null>(null);

  const handleOpenDropdown = (e: React.MouseEvent, m: MentorSessionItem) => {
    e.stopPropagation();
    if (openDropdown?.id === m.id) {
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
      id: m.id,
      meetingId: m.meeting_id,
      title: m.title,
      students: m.students || [],
      pos: { top, left },
    });
  };

  // Form State for Workflow C
  const [sessionTitle, setSessionTitle] = useState('');
  const [sessionDescription, setSessionDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [timeHour, setTimeHour] = useState('10');
  const [timeMinute, setTimeMinute] = useState('00');
  const [timePeriod, setTimePeriod] = useState<'AM' | 'PM'>('AM');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [menteeSearch, setMenteeSearch] = useState('');

  // Attendance Inspector State
  const [selectedSessionForAttendance, setSelectedSessionForAttendance] = useState<number | null>(null);

  // 1. Fetch Assigned Mentees (Strictly authorized scope: student_profiles.mentor_id = user.id)
  const { data: assignedMentees = [], isLoading: loadingMentees } = useQuery<MenteeStudent[]>({
    queryKey: ['mentor-assigned-students'],
    queryFn: async () => {
      const res = await api.get('meet/mentor/assigned-students/');
      return res.data;
    },
  });

  // 2. Fetch Mentor's Meetings
  const { data: meetings = [], refetch: refetchMeetings } = useQuery<MentorSessionItem[]>({
    queryKey: ['mentor-meetings-list'],
    queryFn: async () => {
      const res = await api.get('meet/mentor/meetings/');
      return res.data;
    },
    refetchInterval: 8000,
  });

  // 3. Fetch Attendance
  const { data: attendanceList = [] } = useQuery<any[]>({
    queryKey: ['mentor-meet-attendance', selectedSessionForAttendance],
    enabled: !!selectedSessionForAttendance,
    queryFn: async () => {
      const res = await api.get(`meet/mentor/attendance/${selectedSessionForAttendance}/`);
      return res.data;
    },
  });

  // Create Mentor Meeting Mutation (Workflow C)
  const createMentorMeetingMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post('meet/mentor/meetings/', payload);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data.message || 'Mentoring session scheduled successfully.');
      queryClient.invalidateQueries({ queryKey: ['mentor-meetings-list'] });
      setSessionTitle('');
      setSessionDescription('');
      setSelectedStudentIds([]);
      setActiveSubTab('my_meetings');
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to schedule mentoring session.');
    },
  });

  // Delete Mentor Meeting Mutation
  const deleteMeetingMutation = useMutation({
    mutationFn: async (meetingId: string) => {
      await api.delete(`meet/mentor/meetings/${meetingId}/`);
    },
    onSuccess: () => {
      toast.success('Session deleted successfully.');
      queryClient.invalidateQueries({ queryKey: ['mentor-meetings-list'] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to delete session.');
    },
  });

  // Update Mentor Meeting Mutation (Edit)
  const updateMeetingMutation = useMutation({
    mutationFn: async ({ meetingId, payload }: { meetingId: string; payload: any }) => {
      const res = await api.patch(`meet/mentor/meetings/${meetingId}/`, payload);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || 'Session updated successfully.');
      queryClient.invalidateQueries({ queryKey: ['mentor-meetings-list'] });
      setEditingMeeting(null);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to update session.');
    },
  });

  const handleEditMeeting = (m: MentorSessionItem) => {
    setEditingMeeting(m);
    setEditTitle(m.title || '');
    setEditDescription(m.description || '');
    setEditDuration(m.duration_minutes || 45);
    setEditSelectedStudentIds((m.students || []).map((s) => s.id));
    setEditMenteeSearch('');

    const d = new Date(m.scheduled_start_at);
    setEditDate(d.toISOString().split('T')[0]);
    let hours = d.getHours();
    const period = hours >= 12 ? 'PM' : 'AM';
    if (hours > 12) hours -= 12;
    if (hours === 0) hours = 12;
    setEditTimeHour(hours.toString().padStart(2, '0'));
    setEditTimeMinute(d.getMinutes().toString().padStart(2, '0'));
    setEditTimePeriod(period);
  };

  const handleToggleEditMentee = (id: number) => {
    setEditSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAllEditMentees = () => {
    if (editSelectedStudentIds.length === filteredEditMentees.length && filteredEditMentees.length > 0) {
      setEditSelectedStudentIds([]);
    } else {
      setEditSelectedStudentIds(filteredEditMentees.map((m) => m.id));
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMeeting) return;
    if (!editTitle.trim()) {
      toast.error('Session title is required.');
      return;
    }
    if (!editDate) {
      toast.error('Session date is required.');
      return;
    }
    if (editSelectedStudentIds.length === 0) {
      toast.error('Please select at least one assigned mentee.');
      return;
    }

    let hourNum = parseInt(editTimeHour, 10);
    if (editTimePeriod === 'PM' && hourNum < 12) hourNum += 12;
    if (editTimePeriod === 'AM' && hourNum === 12) hourNum = 0;
    const safeMinute = Math.min(59, Math.max(0, parseInt(editTimeMinute, 10) || 0)).toString().padStart(2, '0');
    const formattedTime = `${hourNum.toString().padStart(2, '0')}:${safeMinute}:00`;

    const startDateTime = new Date(`${editDate}T${formattedTime}`);
    const endDateTime = new Date(startDateTime.getTime() + editDuration * 60000);

    updateMeetingMutation.mutate({
      meetingId: editingMeeting.meeting_id,
      payload: {
        title: editTitle.trim(),
        description: editDescription.trim(),
        scheduled_start_at: startDateTime.toISOString(),
        scheduled_end_at: endDateTime.toISOString(),
        duration_minutes: editDuration,
        student_ids: editSelectedStudentIds,
      },
    });
  };

  const handleToggleMentee = (id: number) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAllMentees = () => {
    if (selectedStudentIds.length === filteredMentees.length && filteredMentees.length > 0) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(filteredMentees.map((m) => m.id));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionTitle.trim()) {
      toast.error('Please enter a session title.');
      return;
    }
    if (!startDate) {
      toast.error('Please specify a date.');
      return;
    }
    if (selectedStudentIds.length === 0) {
      toast.error('Please select at least one assigned mentee.');
      return;
    }

    let hourNum = parseInt(timeHour, 10);
    if (timePeriod === 'PM' && hourNum < 12) hourNum += 12;
    if (timePeriod === 'AM' && hourNum === 12) hourNum = 0;
    const safeMinute = Math.min(59, Math.max(0, parseInt(timeMinute, 10) || 0)).toString().padStart(2, '0');
    const formattedTime = `${hourNum.toString().padStart(2, '0')}:${safeMinute}:00`;

    const startDateTime = new Date(`${startDate}T${formattedTime}`);
    const endDateTime = new Date(startDateTime.getTime() + durationMinutes * 60000);

    createMentorMeetingMutation.mutate({
      title: sessionTitle.trim(),
      description: sessionDescription.trim(),
      meeting_type: selectedStudentIds.length > 1 ? 'MENTOR_GROUP' : 'MENTOR_DOUBT',
      scheduled_start_at: startDateTime.toISOString(),
      scheduled_end_at: endDateTime.toISOString(),
      student_ids: selectedStudentIds,
    });
  };

  const safeAssignedMentees = assignedMentees.filter(
    (m) =>
      !m.email.toLowerCase().includes('admin') &&
      !m.email.toLowerCase().includes('staff')
  );

  const filteredMentees = safeAssignedMentees.filter(
    (m) =>
      m.name.toLowerCase().includes(menteeSearch.toLowerCase()) ||
      m.email.toLowerCase().includes(menteeSearch.toLowerCase())
  );

  const filteredEditMentees = safeAssignedMentees.filter(
    (m) =>
      m.name.toLowerCase().includes(editMenteeSearch.toLowerCase()) ||
      m.email.toLowerCase().includes(editMenteeSearch.toLowerCase())
  );

  return (
    <div className="space-y-6 select-none font-sans text-slate-800">
      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#009e86] text-white flex items-center justify-center shadow-xs">
            <Video size={18} strokeWidth={2} />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 leading-tight">Live Classes & Mentoring Sessions</h2>
            <p className="text-xs text-slate-500 font-medium">Conduct interactive Live Classes and 1:1 guidance sessions for your assigned mentees</p>
          </div>
        </div>

        <button
          onClick={() => setActiveSubTab('create_session')}
          className="px-4 py-2 bg-[#009e86] hover:bg-[#008773] text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
        >
          <Calendar size={13} />
          <span>Schedule Live Class</span>
        </button>
      </div>

      {/* ── INNER SUB TABS ── */}
      <div className="flex items-center gap-1.5 border-b border-slate-200 pb-2 text-xs font-semibold">
        <button
          onClick={() => setActiveSubTab('my_meetings')}
          className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
            activeSubTab === 'my_meetings'
              ? 'bg-[#009e86] text-white font-bold'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          My Sessions
        </button>
        <button
          onClick={() => setActiveSubTab('create_session')}
          className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
            activeSubTab === 'create_session'
              ? 'bg-[#009e86] text-white font-bold'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Schedule Session (Workflow C)
        </button>
        <button
          onClick={() => setActiveSubTab('attendance')}
          className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
            activeSubTab === 'attendance'
              ? 'bg-[#009e86] text-white font-bold'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Attendance Ledger
        </button>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* 1. MY SESSIONS */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {activeSubTab === 'my_meetings' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200/90 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-base font-bold text-slate-900">Your Scheduled & Active Mentoring Sessions</h3>
            <p className="text-xs text-slate-500">Launch live rooms or review attendance for completed live sessions</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-3">Session Title</th>
                  <th className="py-3 px-3">Target Mentee(s)</th>
                  <th className="py-3 px-3">Date & Time</th>
                  <th className="py-3 px-3">Duration</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-center">Recording</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {meetings.map((m) => {
                  const isLive = m.status === 'LIVE';
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* 1. Session Title & ID */}
                      <td className="py-3 px-3 max-w-[240px]">
                        <span className="font-bold text-slate-900 block truncate text-xs">{m.title}</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono text-[10px] text-slate-400 font-semibold">{m.meeting_id}</span>
                          {m.description && (
                            <span className="text-[10px] text-slate-500 truncate max-w-[140px]" title={m.description}>
                              • {m.description}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 2. Target Mentee(s) */}
                      <td className="py-3 px-3">
                        {m.students && m.students.length > 0 ? (
                          <button
                            type="button"
                            onClick={(e) => handleOpenDropdown(e, m)}
                            className="p-1 rounded-xl hover:bg-slate-100 transition cursor-pointer text-left group inline-flex flex-col gap-0.5"
                            title="Click to view enrolled mentees"
                          >
                            {m.students.length === 1 ? (
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-[11px] uppercase shrink-0">
                                  {m.students[0].name.charAt(0)}
                                </div>
                                <div className="min-w-0">
                                  <span className="font-bold text-slate-800 block truncate text-xs max-w-[130px] group-hover:text-indigo-600 transition">
                                    {m.students[0].name}
                                  </span>
                                  <span className="text-[10px] text-slate-400 block font-medium">1:1 Mentee</span>
                                </div>
                                <ChevronDown size={11} className="text-slate-400 group-hover:text-slate-700 transition ml-0.5" />
                              </div>
                            ) : (
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1 font-bold text-slate-800 text-xs max-w-[150px] truncate group-hover:text-indigo-600 transition">
                                  <Users size={11} className="text-purple-600 shrink-0" />
                                  <span className="truncate">{m.students[0].name} +{m.students.length - 1} more</span>
                                  <ChevronDown size={11} className="text-slate-400 shrink-0" />
                                </div>
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-bold">
                                  Live Cohort ({m.participants_count} Mentees)
                                </span>
                              </div>
                            )}
                          </button>
                        ) : m.participants_count > 0 ? (
                          <div className="flex items-center gap-1.5 font-bold text-slate-700 text-xs">
                            <Users size={11} className="text-indigo-600" />
                            <span>{m.participants_count} {m.participants_count === 1 ? 'Mentee' : 'Mentees'}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-[11px] italic">No mentees</span>
                        )}
                      </td>

                      {/* 3. Date & Time */}
                      <td className="py-3 px-3 text-slate-600">
                        <div className="font-semibold text-slate-700 text-xs">
                          {new Date(m.scheduled_start_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                        </div>
                        <div className="text-[10px] font-bold text-slate-400">
                          {new Date(m.scheduled_start_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })}
                        </div>
                      </td>

                      {/* 4. Duration */}
                      <td className="py-3 px-3 text-slate-600 font-medium text-xs">
                        {m.duration_minutes || 45} Mins
                      </td>

                      {/* 5. Status */}
                      <td className="py-3 px-3 text-center">
                        {isLive ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold animate-pulse">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                            Live Now
                          </span>
                        ) : m.status === 'COMPLETED' ? (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-medium">
                            Completed
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Upcoming
                          </span>
                        )}
                      </td>

                      {/* 6. Recording */}
                      <td className="py-3 px-3 text-center">
                        {m.has_recording || m.recording_url ? (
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

                      {/* 6. Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Attendance */}
                          <button
                            onClick={() => {
                              setSelectedSessionForAttendance(m.id);
                              setActiveSubTab('attendance');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200/80 font-bold text-[11px] shadow-2xs transition cursor-pointer"
                            title="View Mentee Attendance Ledger"
                          >
                            <UserCheck size={11} className="text-indigo-700" />
                            <span>Attendance</span>
                          </button>

                          {/* Start Room */}
                          {m.status !== 'COMPLETED' && m.status !== 'CANCELLED' && (
                            <a
                              href={`/meet/room/${m.secure_room_id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#009e86] text-white font-bold text-[11px] hover:bg-[#008773] shadow-xs transition"
                            >
                              <Video size={11} />
                              <span>Start Room</span>
                            </a>
                          )}

                          {/* Copy Link */}
                          {m.status !== 'CANCELLED' && (
                            <button
                              onClick={() => {
                                const link = `${window.location.origin}/meet/room/${m.secure_room_id}`;
                                navigator.clipboard.writeText(link);
                                toast.success('Meeting link copied to clipboard!');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200/90 font-bold text-[11px] shadow-2xs transition cursor-pointer"
                              title="Copy Meeting Link"
                            >
                              <Copy size={11} className="text-slate-600" />
                              <span>Copy Link</span>
                            </button>
                          )}

                          {/* Edit */}
                          {m.status !== 'CANCELLED' && (
                            <button
                              onClick={() => handleEditMeeting(m)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 font-bold text-[11px] shadow-2xs transition cursor-pointer"
                              title="Edit Session Details"
                            >
                              <Edit2 size={11} className="text-amber-700" />
                              <span>Edit</span>
                            </button>
                          )}

                          {/* Delete */}
                          <button
                            onClick={() => {
                              if (window.confirm(`Permanently delete "${m.title}"? This cannot be undone.`)) {
                                deleteMeetingMutation.mutate(m.meeting_id);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                            title="Delete Session"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {meetings.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400 font-medium">
                      No mentoring sessions scheduled yet. Click "Schedule Live Class" to begin.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* 2. CREATE SESSION (WORKFLOW C: ASSIGNED MENTEES ONLY) */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {activeSubTab === 'create_session' && (
        <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/90 space-y-6">
          <div className="border-b border-slate-200 pb-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Workflow C: Staff Mentor</span>
            <h3 className="text-base font-bold text-slate-900">Schedule Live Class</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Only students officially assigned to you are available for selection. Invitations are delivered directly to their email.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2 space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">Session Title *</label>
              <input
                type="text"
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                placeholder="e.g. Project Review & Live Mentoring"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 transition-all font-medium"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">Scheduled Date *</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 transition-all font-medium"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">Start Time (12-Hr AM/PM) *</label>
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
                      if (val === '') { setTimeMinute(''); return; }
                      const num = Math.min(59, Math.max(0, parseInt(val, 10) || 0));
                      setTimeMinute(String(num));
                    }}
                    onBlur={() => {
                      if (timeMinute === '') setTimeMinute('00');
                      else setTimeMinute(timeMinute.padStart(2, '0'));
                    }}
                    placeholder="MM"
                    title="Custom Minutes (0-59)"
                    className="w-12 px-1.5 py-1 text-xs font-bold text-center rounded-lg bg-white border border-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />

                  {/* AM / PM Toggle */}
                  <div className="flex items-center rounded-lg border border-slate-200 overflow-hidden bg-slate-100 p-0.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => setTimePeriod('AM')}
                      className={`px-2 py-1 text-[11px] font-bold rounded-md transition cursor-pointer ${
                        timePeriod === 'AM'
                          ? 'bg-[#009e86] text-white shadow-xs'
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
                          ? 'bg-[#009e86] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      PM
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700">Duration *</label>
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
                    placeholder="Duration in mins"
                    className="w-full px-3 py-2 pr-12 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#009e86] font-bold"
                    required
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                    Mins
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-1 flex-wrap">
                  {[15, 30, 45, 60, 90, 120].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setDurationMinutes(mins)}
                      className={`px-2 py-0.5 text-[10px] font-bold rounded-lg border transition cursor-pointer ${
                        durationMinutes === mins
                          ? 'bg-[#009e86] text-white border-[#009e86] shadow-xs'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">Agenda / Discussion Points</label>
              <textarea
                value={sessionDescription}
                onChange={(e) => setSessionDescription(e.target.value)}
                rows={2}
                placeholder="Bring your code errors, review checkpoint concepts..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 transition-all font-medium"
              />
            </div>
          </div>

          {/* Mentee Picker Matching Image 1 Style */}
          <div className="space-y-3.5 bg-slate-50/70 p-4 rounded-xl border border-slate-200">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Target Mentee(s) *
                  </label>
                  <span className="text-[11px] text-slate-500">
                    Select 1 mentee for a 1:1 session or multiple for a group
                  </span>
                </div>

                {/* Dynamic Badge */}
                {selectedStudentIds.length === 1 ? (
                  <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 font-bold text-[10px] border border-blue-200">
                    1-on-1 Live Class
                  </span>
                ) : selectedStudentIds.length > 1 ? (
                  <span className="px-2.5 py-1 rounded-full bg-purple-100 text-purple-800 font-bold text-[10px] border border-purple-200">
                    Cohort Group ({selectedStudentIds.length} Selected)
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 font-medium text-[10px]">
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
                    value={menteeSearch}
                    onChange={(e) => setMenteeSearch(e.target.value)}
                    placeholder="Search mentee by name or email..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 font-medium"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleToggleSelectAllMentees}
                  className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 whitespace-nowrap cursor-pointer transition"
                >
                  {selectedStudentIds.length === filteredMentees.length && filteredMentees.length > 0
                    ? 'Deselect All'
                    : `Select All (${filteredMentees.length})`}
                </button>
              </div>

              {/* Mentee Checkbox List */}
              <div className="border border-slate-200 rounded-xl p-2 max-h-48 overflow-y-auto space-y-1 bg-white">
                {loadingMentees ? (
                  <div className="py-6 text-center text-xs text-slate-400">Loading your assigned mentees...</div>
                ) : filteredMentees.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    {assignedMentees.length === 0
                      ? 'You currently have no mentees assigned to your profile.'
                      : 'No mentees matched your search.'}
                  </div>
                ) : (
                  filteredMentees.map((m) => {
                    const isChecked = selectedStudentIds.includes(m.id);
                    const initial = m.name ? m.name[0].toUpperCase() : 'M';
                    return (
                      <label
                        key={m.id}
                        className={`flex items-center justify-between p-2 rounded-lg cursor-pointer text-xs transition ${
                          isChecked ? 'bg-slate-100/90 font-bold' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[11px]">
                            {initial}
                          </div>
                          <div>
                            <div className="text-slate-900 font-semibold">{m.name}</div>
                            <div className="text-[10px] text-slate-400 font-normal">{m.email}</div>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleMentee(m.id)}
                          className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                        />
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-200">
            <span className="text-xs font-semibold text-slate-500">
              Selected Mentees: <strong className="text-slate-900">{selectedStudentIds.length}</strong>
            </span>

            <button
              type="submit"
              disabled={createMentorMeetingMutation.isPending || selectedStudentIds.length === 0}
              className="px-5 py-2.5 bg-[#009e86] hover:bg-[#008773] disabled:opacity-40 text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer"
            >
              {createMentorMeetingMutation.isPending ? 'Scheduling & Dispatching...' : 'Schedule & Dispatch Email Invites'}
            </button>
          </div>
        </form>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* 3. ATTENDANCE INSPECTOR */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {activeSubTab === 'attendance' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200/90 space-y-4">
          <div className="flex justify-between items-center border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Mentee Attendance Logs</h3>
              <p className="text-xs text-slate-500">Track exact session durations and connection timestamps for your mentees</p>
            </div>

            <select
              value={selectedSessionForAttendance || ''}
              onChange={(e) => setSelectedSessionForAttendance(e.target.value ? Number(e.target.value) : null)}
              className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none font-medium"
            >
              <option value="">-- Select Session --</option>
              {meetings.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.meeting_id} - {m.title}
                </option>
              ))}
            </select>
          </div>

          {selectedSessionForAttendance ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-3 px-3">Mentee Name</th>
                    <th className="py-3 px-3">Email</th>
                    <th className="py-3 px-3">Join Time</th>
                    <th className="py-3 px-3">Leave Time</th>
                    <th className="py-3 px-3 text-center">Duration</th>
                    <th className="py-3 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {attendanceList
                    .filter((a: any) => {
                      const email = (a.student_email || '').toLowerCase();
                      const name = (a.student_name || '').toLowerCase();
                      const role = (a.user_role || a.role || '').toUpperCase();
                      if (role && role !== 'STUDENT') return false;
                      if (email.includes('admin') || name.includes('admin')) return false;
                      if (email.includes('staff') || role === 'STAFF' || role === 'MENTOR') return false;
                      return true;
                    })
                    .map((a: any) => {
                      const cleanName = (a.student_name || 'Student').replace(/[\w.-]+@[\w.-]+\.\w+/g, '').trim() || 'Student';
                      return (
                        <tr key={a.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3 font-bold text-slate-900">{cleanName}</td>
                          <td className="py-3 px-3 text-slate-600 font-mono text-[11px]">{a.student_email}</td>
                          <td className="py-3 px-3 text-slate-600">{new Date(a.joined_at).toLocaleTimeString()}</td>
                          <td className="py-3 px-3 text-slate-600">{a.left_at ? new Date(a.left_at).toLocaleTimeString() : 'In Session'}</td>
                          <td className="py-3 px-3 text-center font-bold text-slate-900">
                            {Math.floor(a.duration_seconds / 60)}m {a.duration_seconds % 60}s
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span
                              className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                                a.connection_status === 'ACTIVE'
                                  ? 'bg-emerald-100 text-emerald-800 animate-pulse'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {a.connection_status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}

                  {attendanceList.filter((a: any) => {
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
                        No mentee attendance recorded for this session.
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

      {/* ── EDIT SESSION MODAL ── */}
      <AnimatePresence>
        {editingMeeting && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Edit Mentoring Session</h3>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">ID: {editingMeeting.meeting_id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingMeeting(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="p-6 space-y-4 overflow-y-auto">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">Session Title *</label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="e.g. Project Review & Live Mentoring"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 transition font-medium"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">Agenda / Instructions (Optional)</label>
                  <textarea
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Brief agenda or instructions for your mentee..."
                    rows={2}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 transition font-medium resize-none"
                  />
                </div>

                {/* Target Mentee(s) Selection in Edit Modal */}
                <div className="space-y-2 bg-slate-50/80 p-3.5 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-xs font-bold text-slate-700">
                        Target Mentee(s) *
                      </label>
                      <span className="text-[11px] text-slate-500">
                        Select assigned mentee(s) for this session
                      </span>
                    </div>

                    {editSelectedStudentIds.length === 1 ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold text-[10px] border border-blue-200">
                        1:1 Mentoring
                      </span>
                    ) : editSelectedStudentIds.length > 1 ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 font-bold text-[10px] border border-purple-200">
                        Live Cohort ({editSelectedStudentIds.length} Selected)
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 font-medium text-[10px]">
                        0 Selected
                      </span>
                    )}
                  </div>

                  {/* Search & Select All */}
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={editMenteeSearch}
                        onChange={(e) => setEditMenteeSearch(e.target.value)}
                        placeholder="Search assigned mentees..."
                        className="w-full pl-7 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 font-medium"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleSelectAllEditMentees}
                      className="px-2.5 py-1.5 text-[11px] font-bold rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 whitespace-nowrap cursor-pointer transition"
                    >
                      {editSelectedStudentIds.length === filteredEditMentees.length && filteredEditMentees.length > 0
                        ? 'Deselect All'
                        : `Select All (${filteredEditMentees.length})`}
                    </button>
                  </div>

                  {/* Mentee List */}
                  <div className="border border-slate-200 rounded-xl p-2 max-h-36 overflow-y-auto space-y-1 bg-white">
                    {filteredEditMentees.length === 0 ? (
                      <div className="text-xs text-slate-400 text-center py-3">No assigned mentees found.</div>
                    ) : (
                      filteredEditMentees.map((m) => {
                        const isChecked = editSelectedStudentIds.includes(m.id);
                        return (
                          <label
                            key={m.id}
                            className={`flex items-center justify-between p-2 rounded-lg cursor-pointer text-xs transition ${
                              isChecked ? 'bg-indigo-50/70 border border-indigo-200/80 font-bold' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-[10px] uppercase shrink-0">
                                {m.name ? m.name[0] : 'S'}
                              </div>
                              <div className="min-w-0">
                                <div className="text-slate-900 font-semibold truncate text-[11px]">{m.name}</div>
                                <div className="text-[10px] text-slate-400 font-mono truncate">{m.email}</div>
                              </div>
                            </div>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleEditMentee(m.id)}
                              className="accent-slate-900 rounded cursor-pointer"
                            />
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700">Date *</label>
                    <input
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 transition font-medium"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700">Duration *</label>
                    <select
                      value={editDuration}
                      onChange={(e) => setEditDuration(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 transition font-medium cursor-pointer"
                    >
                      <option value={15}>15 Minutes</option>
                      <option value={30}>30 Minutes</option>
                      <option value={45}>45 Minutes</option>
                      <option value={60}>60 Minutes (1 Hour)</option>
                      <option value={90}>90 Minutes (1.5 Hours)</option>
                      <option value={120}>120 Minutes (2 Hours)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">Start Time *</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      max="12"
                      value={editTimeHour}
                      onChange={(e) => setEditTimeHour(e.target.value)}
                      className="w-16 px-2.5 py-2 text-xs text-center rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 transition font-bold"
                    />
                    <span className="font-bold text-slate-400">:</span>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      value={editTimeMinute}
                      onChange={(e) => setEditTimeMinute(e.target.value)}
                      className="w-16 px-2.5 py-2 text-xs text-center rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 transition font-bold"
                    />
                    <div className="flex rounded-xl border border-slate-200 overflow-hidden text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setEditTimePeriod('AM')}
                        className={`px-3 py-2 transition cursor-pointer ${
                          editTimePeriod === 'AM' ? 'bg-[#009e86] text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        AM
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditTimePeriod('PM')}
                        className={`px-3 py-2 transition cursor-pointer ${
                          editTimePeriod === 'PM' ? 'bg-[#009e86] text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        PM
                      </button>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditingMeeting(null)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updateMeetingMutation.isPending}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#009e86] text-white hover:bg-[#008773] transition cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5 shadow-xs"
                  >
                    <Save size={13} />
                    <span>{updateMeetingMutation.isPending ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
        {/* ── TARGET MENTEES MODAL (ZERO-OVERFLOW FLOATING DIALOG) ── */}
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
                  className="px-4 py-1.5 rounded-xl text-xs font-bold bg-[#009e86] text-white hover:bg-[#008773] transition cursor-pointer"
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

export default MentorMeetTab;

