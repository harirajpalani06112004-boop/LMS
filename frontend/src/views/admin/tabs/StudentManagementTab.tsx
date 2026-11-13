import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import { 
  UserPlus, Trash2, Edit3, Key, ShieldCheck, ShieldAlert, X, Save, Search, 
  Loader2, Download, UserCheck, ExternalLink, Award, CheckCircle, Eye, EyeOff, 
  RotateCw, Calendar, AlertCircle, Lock, AlertTriangle, ArrowRight, ArrowLeft,
  Sparkles, BookOpen, Check, Layers, Copy, CheckCheck, Mail
} from 'lucide-react';
import { DragDropUploader } from '../../../components/shared/DragDropUploader';
import { downloadFileDirectly } from '../../../utils/downloadHelper';
import { cleanDisplayName } from '../../../utils/stringUtils';
import { motion, AnimatePresence } from 'framer-motion';

interface StaffMentor {
  id: number;
  name: string;
  email: string;
  category?: string | null;
}

interface Category {
  id: number;
  name: string;
}

interface Student {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  course_duration: string;
  is_active: boolean;
  assigned_staff: number | null;
  assigned_staff_name: string | null;
  assigned_live_staff: number | null;
  assigned_live_staff_name: string | null;
  student_type: string;
  courses: number[];
  courses_names: string[];
  enrolled_categories?: number[];
  attendance_rate?: number;
  current_streak?: number;
  total_watch_time?: number;
  completed_lessons_count?: number;
  highest_streak?: number;
  has_certificate?: boolean;
  start_date?: string;
  end_date?: string;
  is_expired?: boolean;
  days_remaining?: number;
}

const DURATION_PRESETS = [
  { label: '30 Days', val: '30' },
  { label: '90 Days', val: '90' },
  { label: '6 Months', val: '180' },
  { label: '1 Year', val: '365' },
  { label: '2 Years', val: '730' },
];

interface StudentManagementTabProps {
  type?: 'COURSE' | 'LIVE';
}

export const StudentManagementTab: React.FC<StudentManagementTabProps> = ({ type }) => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPassModal, setShowPassModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [modalCourseSearch, setModalCourseSearch] = useState('');
  const [createdCredentials, setCreatedCredentials] = useState<{
    name: string;
    email: string;
    password?: string;
    coursesCount?: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Form Fields
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [certFileUrl, setCertFileUrl] = useState('');
  const [certCode, setCertCode] = useState('');
  const [uploadingCert, setUploadingCert] = useState(false);
  const [duration, setDuration] = useState('365');
  const [assignedStaffId, setAssignedStaffId] = useState<string>('');
  const [assignedLiveStaffId, setAssignedLiveStaffId] = useState<string>('');
  const [studentType, setStudentType] = useState<string>('COURSE');
  const [selectedCourses, setSelectedCourses] = useState<number[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<number[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [studentCertificates, setStudentCertificates] = useState<any[]>([]);
  const [showRenewModal, setShowRenewModal] = useState(false);
  const [renewStudent, setRenewStudent] = useState<Student | null>(null);
  const [renewDays, setRenewDays] = useState('365');

  const generateRandomPassword = () => {
    const generated = 'hades' + Math.floor(1000 + Math.random() * 9000);
    setPassword(generated);
    setShowPassword(true);
    toast.success(`Generated password: ${generated}`);
  };

  const generateRandomStudentEmail = () => {
    const randomId = Math.floor(1000 + Math.random() * 9000);
    const prefix = firstName.trim() ? firstName.trim().toLowerCase().replace(/[^a-z0-9]/g, '') : 'student';
    setEmail(`${prefix}${randomId}@hadescore.com`);
    toast.success('Generated unique Student ID');
  };

  const location = useLocation();
  const isLive = type 
    ? type === 'LIVE' 
    : (location.pathname.includes('/admin/live') || location.pathname.includes('/live')
        ? true 
        : location.pathname.includes('/admin/course') || location.pathname.includes('/course')
          ? false 
          : localStorage.getItem('super_adminLiveMode') === 'true');

  const [liveMode, setLiveMode] = React.useState<boolean>(isLive);

  React.useEffect(() => {
    if (type) {
      setLiveMode(type === 'LIVE');
    } else if (location.pathname.includes('/admin/live') || location.pathname.includes('/live')) {
      setLiveMode(true);
    } else if (location.pathname.includes('/admin/course') || location.pathname.includes('/course')) {
      setLiveMode(false);
    } else {
      setLiveMode(localStorage.getItem('super_adminLiveMode') === 'true');
    }
  }, [type, location.pathname]);

  React.useEffect(() => {
    const handleStorage = () => {
      if (!type && !location.pathname.includes('/course') && !location.pathname.includes('/live')) {
        setLiveMode(localStorage.getItem('super_adminLiveMode') === 'true');
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [type, location.pathname]);

  const { data: courses = [] } = useQuery<any[]>({
    queryKey: ['courses-dropdown-list', liveMode],
    queryFn: async () => {
      const res = await api.get(`courses/list/?is_mentoring_track=${liveMode}`);
      return res.data;
    },
    refetchOnMount: 'always'
  });

  const { data: staffMentors = [] } = useQuery<StaffMentor[]>({
    queryKey: ['staff-mentors-list'],
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const res = await api.get('users/mentors/');
      return res.data;
    }
  });

  const { data: allCategories = [] } = useQuery<any[]>({
    queryKey: ['categories-list'],
    queryFn: async () => {
      const res = await api.get('courses/categories/');
      return res.data;
    }
  });

  // Filter mentoring domains strictly for Live Mode (only categories created for LIVE track)
  const mentoringDomains = React.useMemo(() => {
    return allCategories.filter((c: any) => (c.category_type || '').toUpperCase() === 'LIVE');
  }, [allCategories]);


  // Auto-select first course for certificate linking
  React.useEffect(() => {
    if (courses.length > 0 && !selectedCourseId) {
      setSelectedCourseId(String(courses[0].id));
    }
  }, [courses]);

  const handleCertUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    setUploadingCert(true);
    try {
      const res = await api.post('core/upload/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setCertFileUrl(res.data.url);
      toast.success('Certificate file uploaded successfully.');
    } catch {
      toast.error('Failed to upload certificate.');
    } finally {
      setUploadingCert(false);
    }
  };

  // Queries
  const { data: students = [], isLoading: loadingStudents, refetch: refetchStudents } = useQuery<Student[]>({
    queryKey: ['students-list', liveMode ? 'LIVE' : 'COURSE'],
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const res = await api.get(`students/?live_mode=${liveMode}&type=${liveMode ? 'LIVE' : 'COURSE'}`);
      return res.data;
    }
  });

  const isDuplicateEmail = Boolean(email.trim()) && students.some(s => s.email.toLowerCase() === email.trim().toLowerCase());

  const createStudentMutation = useMutation({
    mutationFn: async (payload: { 
      email: string; 
      firstName: string; 
      lastName: string; 
      password?: string; 
      studentType: string; 
      duration: string; 
      assignedStaffId: string; 
      assignedLiveStaffId: string; 
      courses: number[];
      categories?: number[];
      certFileUrl?: string;
      certCode?: string;
      selectedCourseId?: string;
    }) => {
      console.log("Create Student Mutation Payload:", payload);
      const cleanEmail = payload.email.trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail.endsWith('@')) {
        throw new Error("Please enter a valid email address.");
      }
      if (!payload.firstName || !payload.firstName.trim()) {
        throw new Error("Please enter first name.");
      }
      if (!payload.lastName || !payload.lastName.trim()) {
        throw new Error("Please enter last name.");
      }
      const activeStudentType = liveMode ? 'LIVE_CLASS' : (payload.studentType || 'COURSE');
      const res = await api.post(`students/?live_mode=${liveMode}`, {
        email: cleanEmail,
        first_name: payload.firstName.trim(),
        last_name: payload.lastName.trim(),
        password: payload.password && payload.password.trim() ? payload.password.trim() : undefined,
        course_duration: payload.duration,
        student_type: activeStudentType,
        live_mode: liveMode,
        assigned_staff: payload.assignedStaffId ? Number(payload.assignedStaffId) : null,
        assigned_live_staff: payload.assignedLiveStaffId ? Number(payload.assignedLiveStaffId) : null,
        courses: payload.courses,
        categories: payload.categories
      });
      const studentId = res.data.id;
      if (studentId && payload.certFileUrl) {
        try {
          await api.post('certificates/', {
            student: studentId,
            course: payload.selectedCourseId ? Number(payload.selectedCourseId) : (payload.courses?.[0] || courses[0]?.id || null),
            certificate_code: payload.certCode || undefined,
            file_url: payload.certFileUrl,
            is_issued: true
          });
        } catch (certErr) {
          console.error("Non-blocking certificate pre-upload error:", certErr);
        }
      }
      return res.data;
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ['students-list', liveMode] });
      const previousStudents = queryClient.getQueryData<Student[]>(['students-list', liveMode]);
      
      const days = parseInt(payload.duration, 10) || 365;
      const todayStr = new Date().toISOString().split('T')[0];
      const newEndDate = new Date(Date.now() + days * 86400000).toISOString().split('T')[0];

      const newStudentOpt: Student = {
        id: -Date.now(),
        email: payload.email.trim(),
        first_name: payload.firstName.trim(),
        last_name: payload.lastName.trim(),
        course_duration: String(days),
        start_date: todayStr,
        end_date: newEndDate,
        days_remaining: days,
        is_expired: false,
        is_active: true,
        student_type: payload.studentType || (liveMode ? 'LIVE_CLASS' : 'COURSE'),
        assigned_staff: payload.assignedStaffId ? Number(payload.assignedStaffId) : null,
        assigned_staff_name: staffMentors.find(m => m.id === Number(payload.assignedStaffId))?.name || null,
        assigned_live_staff: payload.assignedLiveStaffId ? Number(payload.assignedLiveStaffId) : null,
        assigned_live_staff_name: staffMentors.find(m => m.id === Number(payload.assignedLiveStaffId))?.name || null,
        courses: payload.courses,
        courses_names: courses.filter(c => payload.courses.includes(c.id)).map(c => c.title),
        enrolled_categories: payload.categories,
        has_certificate: !!payload.certFileUrl
      };

      if (previousStudents) {
        queryClient.setQueryData<Student[]>(
          ['students-list', liveMode],
          [newStudentOpt, ...previousStudents]
        );
      }
      return { previousStudents };
    },
    onError: (err: any, variables, context) => {
      if (context?.previousStudents) {
        queryClient.setQueryData(['students-list', liveMode], context.previousStudents);
      }
      setShowAddModal(true); // Re-open modal on error so user can fix and retry
      const msg = err.message || err.response?.data?.email?.[0] || err.response?.data?.password?.[0] || err.response?.data?.detail || 'Failed to register student.';
      toast.error(msg);
    },
    onSuccess: (data, variables) => {
      if (data) {
        queryClient.setQueryData<Student[]>(['students-list', liveMode], (old) =>
          old ? [data, ...old.filter(s => s.id > 0)] : [data]
        );
      }
      refetchStudents();
      queryClient.invalidateQueries({ queryKey: ['students-list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });

      // Show student login credentials popup
      setCreatedCredentials({
        name: `${variables.firstName} ${variables.lastName}`,
        email: variables.email,
        password: variables.password || 'hadescore123',
        coursesCount: variables.courses?.length || 0
      });

      setShowAddModal(false);
      resetForm();
      toast.success('Student account enrolled.');
    }
  });

  const updateStudentMutation = useMutation({
    mutationFn: async (payload: { 
      id: number;
      email: string; 
      firstName: string; 
      lastName: string; 
      duration: string; 
      studentType: string; 
      assignedStaffId: string; 
      assignedLiveStaffId: string; 
      courses: number[];
      categories?: number[];
      certFileUrl?: string;
      certCode?: string;
      selectedCourseId?: string;
    }) => {
      const updatePayload: Record<string, any> = {
        email: payload.email,
        first_name: payload.firstName,
        last_name: payload.lastName,
        course_duration: payload.duration,
        student_type: payload.studentType,
        assigned_staff: payload.assignedStaffId ? Number(payload.assignedStaffId) : null,
        assigned_live_staff: payload.assignedLiveStaffId ? Number(payload.assignedLiveStaffId) : null,
        courses: payload.courses,
        categories: payload.categories
      };
      const res = await api.put(`students/${payload.id}/?live_mode=${liveMode}`, updatePayload);

      if (payload.certFileUrl) {
        try {
          const courseIdToUse = payload.selectedCourseId ? Number(payload.selectedCourseId) : (payload.courses?.[0] || courses[0]?.id || null);
          if (courseIdToUse) {
            await api.post('certificates/', {
              student: payload.id,
              course: courseIdToUse,
              certificate_code: payload.certCode || undefined,
              file_url: payload.certFileUrl,
              is_issued: true
            });
          }
        } catch (certErr) {
          console.error("Non-blocking certificate edit error:", certErr);
        }
      }
      return res.data;
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ['students-list', liveMode] });
      const previousStudents = queryClient.getQueryData<Student[]>(['students-list', liveMode]);
      const currentItem = previousStudents?.find(s => s.id === payload.id);
      
      const days = parseInt(payload.duration, 10) || 365;
      const todayStr = new Date().toISOString().split('T')[0];
      const newEndDate = new Date(Date.now() + days * 86400000).toISOString().split('T')[0];

      const updatedStudent: Student = {
        id: payload.id,
        email: payload.email,
        first_name: payload.firstName,
        last_name: payload.lastName,
        course_duration: String(days),
        start_date: currentItem?.start_date || todayStr,
        end_date: newEndDate,
        days_remaining: days,
        is_expired: false,
        is_active: true,
        student_type: payload.studentType,
        assigned_staff: payload.assignedStaffId ? Number(payload.assignedStaffId) : null,
        assigned_staff_name: staffMentors.find(m => m.id === Number(payload.assignedStaffId))?.name || null,
        assigned_live_staff: payload.assignedLiveStaffId ? Number(payload.assignedLiveStaffId) : null,
        assigned_live_staff_name: payload.assignedLiveStaffId ? (staffMentors.find(m => m.id === Number(payload.assignedLiveStaffId))?.name || null) : null,
        courses: payload.courses,
        courses_names: courses.filter(c => payload.courses.includes(c.id)).map(c => c.title),
        enrolled_categories: payload.categories,
        has_certificate: !!payload.certFileUrl
      };

      if (previousStudents) {
        queryClient.setQueryData<Student[]>(
          ['students-list', liveMode],
          previousStudents.map(item => item.id === payload.id ? updatedStudent : item)
        );
      }
      setShowEditModal(false);
      resetForm();
      return { previousStudents };
    },
    onError: (err, variables, context) => {
      if (context?.previousStudents) {
        queryClient.setQueryData(['students-list', liveMode], context.previousStudents);
      }
      setShowEditModal(true);
      toast.error('Failed to update student profile.');
    },
    onSuccess: (data) => {
      if (data && data.id) {
        queryClient.setQueryData<Student[]>(['students-list', liveMode], (old) =>
          old ? old.map(item => item.id === data.id ? { ...item, ...data } : item) : [data]
        );
      }
      refetchStudents();
      queryClient.invalidateQueries({ queryKey: ['students-list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
      toast.success('Student coordinates modified.');
    }
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async () => {
      if (!selectedStudent) return;
      await api.post(`students/${selectedStudent.id}/reset-password/`, {
        password: newPassword
      });
    },
    onSuccess: () => {
      setShowPassModal(false);
      resetForm();
      toast.success('Password update applied.');
    }
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async (s: Student) => {
      await api.post(`students/${s.id}/toggle-active/`);
    },
    onMutate: async (s: Student) => {
      await queryClient.cancelQueries({ queryKey: ['students-list', liveMode] });
      const previousStudents = queryClient.getQueryData<Student[]>(['students-list', liveMode]);
      if (previousStudents) {
        queryClient.setQueryData<Student[]>(
          ['students-list', liveMode],
          previousStudents.map(item => item.id === s.id ? { ...item, is_active: !item.is_active } : item)
        );
      }
      return { previousStudents };
    },
    onError: (err, s, context) => {
      if (context?.previousStudents) {
        queryClient.setQueryData(['students-list', liveMode], context.previousStudents);
      }
      toast.error('Failed to toggle status.');
    },
    onSuccess: () => {
      refetchStudents();
      queryClient.invalidateQueries({ queryKey: ['students-list'] });
      toast.success('Student account status updated.');
    }
  });

  const quickAssignMentorMutation = useMutation({
    mutationFn: async ({ studentId, staffId }: { studentId: number; staffId: number | null }) => {
      const res = await api.put(`students/${studentId}/?live_mode=${liveMode}`, {
        assigned_live_staff: staffId,
        assigned_staff: staffId
      });
      return res.data;
    },
    onMutate: async ({ studentId, staffId }) => {
      await queryClient.cancelQueries({ queryKey: ['students-list', liveMode] });
      const previousStudents = queryClient.getQueryData<Student[]>(['students-list', liveMode]);
      const mentorName = staffMentors.find(m => m.id === staffId)?.name || null;

      if (previousStudents) {
        queryClient.setQueryData<Student[]>(
          ['students-list', liveMode],
          previousStudents.map(item => 
            item.id === studentId 
              ? { ...item, assigned_live_staff: staffId, assigned_live_staff_name: mentorName, assigned_staff: staffId, assigned_staff_name: mentorName }
              : item
          )
        );
      }
      return { previousStudents };
    },
    onError: (err, variables, context) => {
      if (context?.previousStudents) {
        queryClient.setQueryData(['students-list', liveMode], context.previousStudents);
      }
      toast.error('Failed to update live mentor assignment.');
    },
    onSuccess: () => {
      refetchStudents();
      queryClient.invalidateQueries({ queryKey: ['students-list'] });
      queryClient.invalidateQueries({ queryKey: ['mentor-assignments'] });
      toast.success('Live mentor assignment updated.');
    }
  });

  const deleteStudentMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`students/${id}/`);
    },
    onMutate: async (id: number) => {
      await queryClient.cancelQueries({ queryKey: ['students-list', liveMode] });
      const previousStudents = queryClient.getQueryData<Student[]>(['students-list', liveMode]);
      if (previousStudents) {
        queryClient.setQueryData<Student[]>(
          ['students-list', liveMode],
          previousStudents.filter(s => s.id !== id)
        );
      }
      return { previousStudents };
    },
    onError: (err: any, id, context) => {
      if (context?.previousStudents) {
        queryClient.setQueryData(['students-list', liveMode], context.previousStudents);
      }
      if (err?.response?.status === 404) {
        toast.error('Student not found or has already been deleted.');
        refetchStudents();
        queryClient.invalidateQueries({ queryKey: ['students-list'] });
      } else {
        toast.error('Failed to delete student.');
      }
    },
    onSuccess: (data, id) => {
      queryClient.setQueryData<Student[]>(['students-list', liveMode], (old) =>
        old ? old.filter(s => s.id !== id) : []
      );
      refetchStudents();
      queryClient.invalidateQueries({ queryKey: ['students-list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
      toast.success('Student account removed.');
    }
  });

  const renewStudentMutation = useMutation({
    mutationFn: async ({ studentId, days }: { studentId: number; days: string | number }) => {
      const res = await api.post(`students/${studentId}/extend/`, {
        course_duration: String(days)
      });
      return res.data;
    },
    onMutate: async ({ studentId, days }) => {
      await queryClient.cancelQueries({ queryKey: ['students-list', liveMode] });
      const previousStudents = queryClient.getQueryData<Student[]>(['students-list', liveMode]);
      const daysNum = Number(days) || 30;
      const today = new Date();
      const newEndDate = new Date(today.getTime() + daysNum * 86400000).toISOString().split('T')[0];

      if (previousStudents) {
        queryClient.setQueryData<Student[]>(
          ['students-list', liveMode],
          previousStudents.map(s => s.id === studentId ? {
            ...s,
            is_active: true,
            is_expired: false,
            end_date: newEndDate,
            days_remaining: daysNum,
            course_duration: String(daysNum),
          } : s)
        );
      }
      return { previousStudents };
    },
    onError: (err, variables, context) => {
      if (context?.previousStudents) {
        queryClient.setQueryData(['students-list', liveMode], context.previousStudents);
      }
      toast.error('Failed to renew student access.');
    },
    onSuccess: (data, variables) => {
      setShowRenewModal(false);
      setRenewStudent(null);
      refetchStudents();
      queryClient.invalidateQueries({ queryKey: ['students-list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      toast.success(`Student access renewed for ${variables.days} days!`);
    }
  });

  const [resendingStudentId, setResendingStudentId] = useState<number | null>(null);

  const resendEmailMutation = useMutation({
    mutationFn: async (studentId: number) => {
      setResendingStudentId(studentId);
      const res = await api.post(`students/${studentId}/resend-credentials/`);
      return res.data;
    },
    onSuccess: (data) => {
      setResendingStudentId(null);
      toast.success(data?.message || 'Login credentials successfully sent to student email!');
    },
    onError: (err: any) => {
      setResendingStudentId(null);
      const msg = err.response?.data?.message || err.message || 'Failed to send credentials.';
      toast.error(msg);
    }
  });

  const openRenew = (s: Student) => {
    setRenewStudent(s);
    setRenewDays('365');
    setShowRenewModal(true);
  };

  const handleExportCSV = async () => {
    try {
      const res = await api.get('students/bulk-export/', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'students_ledger.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Roster export compiled.');
    } catch {
      toast.error('Failed to export student roster.');
    }
  };

  const openEdit = async (s: Student) => {
    setSelectedStudent(s);
    setEmail(s.email);
    setFirstName(s.first_name);
    setLastName(s.last_name);
    setDuration(String(s.course_duration || s.days_remaining || '365'));
    setStudentType(s.student_type);
    setAssignedStaffId(s.assigned_staff ? String(s.assigned_staff) : '');
    setAssignedLiveStaffId(s.assigned_live_staff ? String(s.assigned_live_staff) : '');
    setSelectedCourses(s.courses || []);
    setSelectedCategories(((s.enrolled_categories || (s as any).categories || []) as any[]).map(Number));
    setSelectedStudent(s);

    try {
      if (!liveMode) {
        const res = await api.get(`certificates/?student=${s.id}`);
        const certs = res.data || [];
        setStudentCertificates(certs); // Store all certificates
        
        if (certs.length > 0) {
          // Show the first certificate by default, but user can see all of them
          const cert = certs.find((c: any) => !c.is_issued) || certs[0];
          setSelectedCourseId(String(cert.course));
          setCertCode(cert.certificate_code || '');
          setCertFileUrl(cert.file_url || '');
        } else {
          setSelectedCourseId('');
          setCertCode('');
          setCertFileUrl('');
        }
      }
    } catch (err) {
      console.error('Error loading certificates for student:', err);
      setStudentCertificates([]);
      setSelectedCourseId('');
      setCertCode('');
      setCertFileUrl('');
    }

    setShowEditModal(true);
  };

  const openPass = (s: Student) => {
    setSelectedStudent(s);
    setShowPassModal(true);
  };

  const resetForm = () => {
    setEmail('');
    setFirstName('');
    setLastName('');
    setPassword('');
    setShowPassword(false);
    setNewPassword('');
    setDuration('365');
    setStudentType(liveMode ? 'LIVE_CLASS' : 'COURSE');
    setAssignedStaffId('');
    setAssignedLiveStaffId('');
    setSelectedCourses([]);
    setSelectedCategories([]);
    setSelectedStudent(null);
    setSelectedCourseId('');
    setCertFileUrl('');
    setCertCode('');
    setModalCourseSearch('');
  };

  const handleCompleteEnrollment = () => {
    if (createStudentMutation.isPending) return;

    if (!firstName.trim() || !lastName.trim()) {
      toast.error('First name and last name are required.');
      return;
    }

    if (!email.trim() || !email.includes('@')) {
      toast.error('Valid email address / Student ID is required.');
      return;
    }

    if (email.trim().toLowerCase() === 'hadescore.apex.technologies@gmail.com') {
      toast.error('Cannot register with Root Admin email! Please use a unique student email.');
      return;
    }

    // Step 2 validations
    if (liveMode) {
      if (selectedCategories.length === 0) {
        toast.error('Please select at least one Mentoring Domain for this Live Student.');
        return;
      }
    } else {
      if (selectedCourses.length === 0) {
        toast.error('Please select at least one Course to enroll this student.');
        return;
      }
    }

    const finalPassword = password.trim() || ('hades' + Math.floor(1000 + Math.random() * 9000));

    createStudentMutation.mutate({
      email: email.trim().toLowerCase(),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      password: finalPassword,
      studentType: liveMode ? 'LIVE_CLASS' : 'COURSE',
      duration,
      assignedStaffId,
      assignedLiveStaffId,
      courses: selectedCourses,
      categories: selectedCategories,
      certFileUrl,
      certCode,
      selectedCourseId
    });
  };

  const displayStudents = students.filter(s => {
    const sType = (s.student_type || 'COURSE').toUpperCase();

    // 1. Strict track isolation
    if (liveMode) {
      if (sType !== 'LIVE_CLASS' && sType !== 'LIVE' && sType !== 'BOTH') return false;
    } else {
      if (sType !== 'COURSE' && sType !== 'BOTH') return false;
    }

    const matchesSearch = 
      (s.first_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (s.last_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (s.email || '').toLowerCase().includes(search.toLowerCase());
      
    return matchesSearch;
  });

  return (
    <div className="space-y-6 text-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            {liveMode ? 'Live Class Student Roster' : 'Course Mode Student Directory'}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {liveMode 
              ? 'Manage Live Mentoring students, assigned mentors, and active live tracks.'
              : 'Manage self-paced course students, enrolled courses, and certificate releases.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleExportCSV} className="flex items-center gap-1.5 px-3 py-2 bg-muted hover:bg-muted/80 rounded-xl font-bold border border-border">
            <Download size={13} />
            <span>Export CSV</span>
          </button>
          <button onClick={() => { resetForm(); setShowAddModal(true); }} className="flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground font-bold rounded-xl shadow shadow-primary/10">
            <UserPlus size={14} />
            <span>Add Student</span>
          </button>
        </div>
      </div>

      {/* Control filters */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-muted/20 border border-border/50 p-4 rounded-2xl">
        <div className="relative w-full sm:max-w-md flex items-center gap-2">
          <div className="relative w-full">
            <Search className="absolute left-3.5 top-3 text-muted-foreground" size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Enter student name or email to search..."
              className="w-full h-10 pl-10 pr-4 bg-background border border-border rounded-xl outline-none focus:border-primary/45"
            />
          </div>
        </div>
      </div>

      {/* Table grid */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
        
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-muted-foreground uppercase font-bold text-[10px] tracking-wider bg-muted/20">
                  <th className="py-3 px-4">Student Profile</th>
                  {!liveMode && <th className="py-3 px-4">Courses</th>}
                  {liveMode ? (
                    <th className="py-3 px-4">Mentoring Domain</th>
                  ) : (
                    <th className="py-3 px-4">Type</th>
                  )}
                  <th className="py-3 px-4">Duration</th>
                  {liveMode && <th className="py-3 px-4">Live Mentor</th>}
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {displayStudents.map((s, idx) => {
                  const todayStr = new Date().toISOString().split('T')[0];
                  const isExpired = s.is_expired ?? Boolean(s.end_date && s.end_date < todayStr);
                  const daysLeft = s.days_remaining !== undefined
                    ? s.days_remaining
                    : (s.end_date ? Math.max(0, Math.ceil((new Date(s.end_date).getTime() - Date.now()) / 86400000)) : 0);

                  return (
                    <tr key={`${s.id}-${s.email || idx}`} className="hover:bg-muted/10 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-foreground">{s.first_name} {s.last_name}</div>
                      <div className="text-[10px] text-muted-foreground">{s.email}</div>
                    </td>
                    {!liveMode && (
                      <td className="py-3.5 px-4 max-w-[150px] truncate">
                        {s.courses_names && s.courses_names.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {s.courses_names.map((cName: string, idx: number) => (
                              <span key={idx} className="inline-flex items-center text-[9px] font-bold uppercase px-2 py-0.5 rounded border bg-indigo-500/10 text-indigo-500 border-indigo-500/20">
                                {cName}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[10px] text-muted-foreground italic">None</span>
                        )}
                      </td>
                    )}
                    {liveMode ? (
                      <td className="py-3.5 px-4">
                        {(() => {
                          const directNames: string[] = Array.isArray((s as any).category_names) ? (s as any).category_names : [];
                          if (directNames.length > 0) {
                            return (
                              <div className="flex flex-wrap gap-1">
                                {directNames.map((name: string, idx: number) => (
                                  <span key={idx} className="inline-flex items-center gap-1 text-[9px] font-bold uppercase px-2.5 py-0.5 rounded-full border bg-violet-500/10 text-violet-600 border-violet-500/20 shadow-xs">
                                    <Layers size={9} />
                                    {name}
                                  </span>
                                ))}
                              </div>
                            );
                          }
                          const catIds = Array.isArray(s.enrolled_categories) 
                            ? s.enrolled_categories 
                            : Array.isArray((s as any).categories) 
                              ? (s as any).categories 
                              : [];
                          if (catIds.length > 0) {
                            return (
                              <div className="flex flex-wrap gap-1">
                                {catIds.map((item: any, idx: number) => {
                                  const rawId = typeof item === 'object' && item?.id ? item.id : item;
                                  const cat = allCategories.find(c => Number(c.id) === Number(rawId) || c.name?.toLowerCase() === String(rawId).toLowerCase());
                                  const label = cat ? cat.name : (typeof item === 'object' && item?.name ? item.name : `Domain #${rawId}`);
                                  return (
                                    <span key={idx} className="inline-flex items-center gap-1 text-[9px] font-bold uppercase px-2.5 py-0.5 rounded-full border bg-violet-500/10 text-violet-600 border-violet-500/20 shadow-xs">
                                      <Layers size={9} />
                                      {label}
                                    </span>
                                  );
                                })}
                              </div>
                            );
                          }
                          const mentorDept = (s as any).mentor_department;
                          if (mentorDept && mentorDept.toLowerCase() !== 'general' && !mentorDept.toLowerCase().includes('general domain')) {
                            return (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase px-2.5 py-0.5 rounded-full border bg-violet-500/10 text-violet-600 border-violet-500/20 shadow-xs">
                                <Layers size={9} />
                                {mentorDept}
                              </span>
                            );
                          }
                          const mentorStaff = staffMentors.find(m => m.id === Number(s.assigned_live_staff));
                          if (mentorStaff && (mentorStaff as any).department && (mentorStaff as any).department.toLowerCase() !== 'general' && !(mentorStaff as any).department.toLowerCase().includes('general domain')) {
                            return (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase px-2.5 py-0.5 rounded-full border bg-violet-500/10 text-violet-600 border-violet-500/20 shadow-xs">
                                <Layers size={9} />
                                {(mentorStaff as any).department}
                              </span>
                            );
                          }
                          return (
                            <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-amber-600 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">
                              <Layers size={9} />
                              Not Assigned
                            </span>
                          );
                        })()}
                      </td>
                    ) : (
                      <td className="py-3.5 px-4">
                        <span className="text-[10px] font-bold uppercase text-muted-foreground">
                          {s.student_type === 'COURSE' ? 'Course' : s.student_type === 'LIVE_CLASS' ? 'Live Class' : 'Both'}
                        </span>
                      </td>
                    )}
                    <td className="py-3.5 px-4">
                      <div className="font-mono font-bold text-xs">{s.course_duration} Days</div>
                      {s.end_date && (
                        <div className={`text-[10px] font-mono mt-0.5 ${isExpired ? 'text-destructive font-bold' : 'text-muted-foreground'}`}>
                          {isExpired ? `Expired: ${s.end_date}` : `Ends: ${s.end_date}`}
                        </div>
                      )}
                    </td>
                    {liveMode && (
                      <td className="py-3.5 px-4">
                        <select
                          value={s.assigned_live_staff ? String(s.assigned_live_staff) : ''}
                          onChange={(e) => {
                            const val = e.target.value ? Number(e.target.value) : null;
                            quickAssignMentorMutation.mutate({ studentId: s.id, staffId: val });
                          }}
                          className="text-xs font-bold px-2.5 py-1 bg-card border border-border rounded-lg outline-none text-foreground cursor-pointer hover:border-primary focus:border-primary transition-all max-w-[170px] truncate"
                        >
                          <option value="">-- Assign Mentor --</option>
                          {staffMentors.map(m => (
                            <option key={m.id} value={String(m.id)}>
                              {m.name} {m.category ? `(${m.category})` : ''}
                            </option>
                          ))}
                        </select>
                      </td>
                    )}

                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => isExpired ? openRenew(s) : toggleStatusMutation.mutate(s)}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold border text-[9px] uppercase ${isExpired ? 'bg-rose-500/10 text-rose-500 border-rose-500/25 hover:bg-rose-500/20' : s.is_active ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 'bg-destructive/10 text-destructive border-destructive/20'}`}
                      >
                        {isExpired ? <ShieldAlert size={10} /> : s.is_active ? <ShieldCheck size={10} /> : <Lock size={10} />}
                        <span>{isExpired ? 'Expired' : s.is_active ? 'Active' : 'Locked'}</span>
                      </button>
                      {isExpired ? (
                        <button type="button" onClick={() => openRenew(s)} className="text-[9px] text-primary hover:underline font-bold flex items-center gap-0.5 mt-1 cursor-pointer">
                          <RotateCw size={9} /> Renew Access
                        </button>
                      ) : s.is_active && s.end_date ? (
                        <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-bold block mt-0.5">{daysLeft}d left</span>
                      ) : null}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => resendEmailMutation.mutate(s.id)}
                          disabled={resendingStudentId === s.id}
                          className="p-1.5 hover:bg-primary/10 rounded-lg text-primary transition-colors cursor-pointer"
                          title="Resend Welcome Email & Login Credentials"
                        >
                          {resendingStudentId === s.id ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Mail size={13} />
                          )}
                        </button>
                        <button onClick={() => openRenew(s)} className="p-1.5 hover:bg-emerald-500/10 rounded-lg text-emerald-600 dark:text-emerald-400 transition-colors" title="Renew / Extend Course Access"><RotateCw size={13} /></button>
                        <button onClick={() => openPass(s)} className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground transition-colors" title="Password"><Key size={13} /></button>
                        <button onClick={() => openEdit(s)} className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground transition-colors" title="Edit"><Edit3 size={13} /></button>
                        <button onClick={() => setDeleteTarget(s)} className="p-1.5 hover:bg-destructive/10 rounded-lg text-muted-foreground hover:text-destructive transition-colors" title="Delete"><Trash2 size={13} /></button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
                {displayStudents.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-muted-foreground font-medium">No student matching metrics.</td>
                  </tr>
                )}

              </tbody>
            </table>
          </div>
      </div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <div onClick={() => setDeleteTarget(null)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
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
                  <h3 className="font-bold text-base text-foreground">Delete Student Account</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Are you sure you want to delete <span className="font-semibold text-foreground">{deleteTarget.first_name} {deleteTarget.last_name}</span>?
                  </p>
                </div>
                <button onClick={() => setDeleteTarget(null)} className="text-muted-foreground hover:text-foreground p-1 cursor-pointer">
                  <X size={18} />
                </button>
              </div>

              <div className="p-3.5 bg-muted/30 border border-border/60 rounded-xl space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Email:</span>
                  <span className="font-mono font-medium text-foreground">{deleteTarget.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Mode:</span>
                  <span className="font-semibold text-foreground uppercase">{deleteTarget.student_type}</span>
                </div>
                {deleteTarget.courses_names?.length > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Enrolled Courses:</span>
                    <span className="font-medium text-foreground">{deleteTarget.courses_names.length} course(s)</span>
                  </div>
                )}
              </div>

              <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-xl text-xs text-destructive flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>This will permanently revoke all access, course progress, and issued credentials.</span>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 py-2.5 bg-muted hover:bg-muted/80 text-foreground font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleteStudentMutation.isPending}
                  onClick={() => {
                    deleteStudentMutation.mutate(deleteTarget.id);
                    setDeleteTarget(null);
                  }}
                  className="flex-1 py-2.5 bg-destructive hover:bg-destructive/90 text-destructive-foreground font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-md shadow-destructive/20 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {deleteStudentMutation.isPending ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                  <span>Delete Student</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add Student Modal - Modern 2-Step Stepper */}
      <AnimatePresence>
        {showAddModal && (
          <div onClick={() => setShowAddModal(false)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card border border-border w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden"
            >
              {/* Header */}
              <div className="flex justify-between items-center px-6 py-4 border-b border-border bg-card">
                <div>
                  <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                    <UserPlus size={18} className="text-primary" />
                    <span>Enroll New Student</span>
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {liveMode ? 'Enroll student into live mentoring tracks and assign domain mentors' : 'Enroll student into self-paced course tracks and grant access'}
                  </p>
                </div>
                <button onClick={() => setShowAddModal(false)} className="p-1 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer">
                  <X size={18} />
                </button>
              </div>

              {/* Modal Body - Single Unified Form */}
              <form 
                autoComplete="off"
                onSubmit={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleCompleteEnrollment();
                }}
                className="flex-1 overflow-y-auto p-6 space-y-5"
              >
                <div className="space-y-4">
                  {/* Names */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">First Name *</label>
                      <input
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        required
                        placeholder="e.g. Alex"
                        className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl text-xs outline-none focus:border-primary/50"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">Last Name *</label>
                      <input
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        required
                        placeholder="e.g. Morgan"
                        className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl text-xs outline-none focus:border-primary/50"
                      />
                    </div>
                  </div>

                  {/* Email */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase">Email Address / Student ID *</label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={generateRandomStudentEmail}
                          className="text-[10px] text-primary hover:underline font-bold flex items-center gap-1 cursor-pointer"
                          title="Auto-generate unique Student ID"
                        >
                          <Sparkles size={11} /> Auto Student ID
                        </button>
                        {isDuplicateEmail && (
                          <span className="text-[10px] text-destructive font-semibold flex items-center gap-1">
                            <AlertCircle size={11} /> Email already enrolled
                          </span>
                        )}
                      </div>
                    </div>
                    <input
                      type="email"
                      autoComplete="new-password"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      placeholder="student@example.com"
                      className={`w-full h-10 px-3 bg-muted/40 border rounded-xl text-xs outline-none transition-colors ${
                        email.trim().toLowerCase() === 'hadescore.apex.technologies@gmail.com'
                          ? 'border-destructive focus:border-destructive text-destructive font-semibold'
                          : isDuplicateEmail
                          ? 'border-destructive/60 focus:border-destructive'
                          : 'border-border focus:border-primary/50'
                      }`}
                    />
                    {email.trim().toLowerCase() === 'hadescore.apex.technologies@gmail.com' && (
                      <div className="p-2.5 mt-1.5 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-[11px] font-semibold flex items-center gap-1.5">
                        <AlertTriangle size={13} className="shrink-0" />
                        <span>Root Administrator Email detected. You cannot register students with the Admin Root ID!</span>
                      </div>
                    )}
                  </div>

                  {/* Password */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase">
                        Initial Password <span className="text-muted-foreground/60 normal-case font-normal">(Optional)</span>
                      </label>
                      <button
                        type="button"
                        onClick={generateRandomPassword}
                        className="text-[10px] text-primary hover:underline font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles size={11} /> Auto Generate
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password || ''}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="new-password"
                        placeholder="Leave blank for auto-generated password"
                        className="w-full h-10 pl-3 pr-10 bg-muted/40 border border-border rounded-xl text-xs font-mono outline-none focus:border-primary/50"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1 cursor-pointer"
                      >
                        {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>

                  {/* Duration Limit with Quick Presets */}
                  <div className="pt-2">
                    <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1.5">{liveMode ? 'Live Access Duration' : 'Course Access Duration'}</label>
                    <div className="grid grid-cols-5 gap-2 mb-2">
                      {DURATION_PRESETS.map((p) => (
                        <button
                          key={p.val}
                          type="button"
                          onClick={() => setDuration(p.val)}
                          className={`py-2 px-1 text-center text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                            duration === p.val
                              ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                              : 'bg-muted/30 border-border hover:bg-muted text-foreground'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        value={duration}
                        onChange={(e) => setDuration(e.target.value)}
                        placeholder="Or enter custom duration in days..."
                        className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl text-xs font-mono font-bold outline-none focus:border-primary/50"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-semibold">Days</span>
                    </div>
                  </div>

                  {/* Live Mentor Assignment - Live Mode */}
                  {liveMode && (
                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1 flex items-center gap-1.5">
                        <UserCheck size={13} className="text-primary" />
                        <span>Assign Live Mentor</span>
                      </label>
                      <select
                        value={assignedLiveStaffId}
                        onChange={(e) => setAssignedLiveStaffId(e.target.value)}
                        className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl text-xs outline-none focus:border-primary/50"
                      >
                        <option value="">-- No mentor assigned --</option>
                        {staffMentors.map(m => (
                          <option key={m.id} value={String(m.id)}>
                            {cleanDisplayName(m, m.name)} {m.category ? `[${m.category}]` : '[Mentor]'}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Live Mode: Mentoring Domains / Clusters Selection */}
                  {liveMode && (
                    <div className="space-y-2 pt-2 border-t border-border/60">
                      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
                        <div className="flex items-center gap-2">
                          <Layers size={14} className="text-primary" />
                          <label className="text-[11px] font-bold text-muted-foreground uppercase">
                            Assign Mentoring Domains ({selectedCategories.length} selected) *
                          </label>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedCategories(mentoringDomains.map(c => c.id))}
                            className="text-[10px] text-primary hover:underline font-bold cursor-pointer"
                          >
                            Select All
                          </button>
                          <span className="text-muted-foreground text-[10px]">•</span>
                          <button
                            type="button"
                            onClick={() => setSelectedCategories([])}
                            className="text-[10px] text-muted-foreground hover:text-foreground font-bold cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto p-2 bg-muted/20 border border-border rounded-xl">
                        {mentoringDomains.map((c) => {
                          const isChecked = selectedCategories.includes(c.id);
                          return (
                            <label
                              key={c.id}
                              className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-all ${
                                isChecked
                                  ? 'bg-primary/10 border-primary/40 text-foreground font-bold'
                                  : 'bg-card/50 border-border hover:bg-muted text-muted-foreground'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedCategories(prev => [...prev, c.id]);
                                  } else {
                                    setSelectedCategories(prev => prev.filter(id => id !== c.id));
                                  }
                                }}
                                className="rounded text-primary focus:ring-primary h-3.5 w-3.5"
                              />
                              <span className="truncate flex-1 font-semibold">{c.name}</span>
                              <span className="text-[9px] uppercase px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground font-bold">
                                LIVE
                              </span>
                            </label>
                          );
                        })}
                        {mentoringDomains.length === 0 && (
                          <span className="text-muted-foreground text-xs p-2 col-span-2 text-center">No live mentoring domains found</span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Course Selection */}
                  {!liveMode && (
                    <div className="space-y-2 pt-2 border-t border-border/60">
                      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
                        <div className="flex items-center gap-2">
                          <BookOpen size={14} className="text-primary" />
                          <label className="text-[11px] font-bold text-muted-foreground uppercase">
                            Assign Courses ({selectedCourses.length} selected)
                          </label>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedCourses(courses.map(c => c.id))}
                            className="text-[10px] text-primary hover:underline font-bold cursor-pointer"
                          >
                            Select All
                          </button>
                          <span className="text-muted-foreground text-[10px]">•</span>
                          <button
                            type="button"
                            onClick={() => setSelectedCourses([])}
                            className="text-[10px] text-muted-foreground hover:text-foreground font-bold cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>

                      {/* Search courses */}
                      {courses.length > 4 && (
                        <div className="relative">
                          <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                          <input
                            type="text"
                            value={modalCourseSearch}
                            onChange={(e) => setModalCourseSearch(e.target.value)}
                            placeholder="Search available courses..."
                            className="w-full h-8 pl-8 pr-3 bg-muted/30 border border-border rounded-lg text-xs outline-none"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 bg-muted/20 border border-border rounded-xl">
                        {courses
                          .filter(c => !modalCourseSearch.trim() || c.title.toLowerCase().includes(modalCourseSearch.toLowerCase()))
                          .map((c) => {
                            const isChecked = selectedCourses.includes(c.id);
                            return (
                              <label
                                key={c.id}
                                className={`flex items-center gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-all ${
                                  isChecked
                                    ? 'bg-primary/10 border-primary/40 text-foreground font-bold'
                                    : 'bg-card/50 border-border hover:bg-muted text-muted-foreground'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedCourses(prev => [...prev, c.id]);
                                    } else {
                                      setSelectedCourses(prev => prev.filter(id => id !== c.id));
                                    }
                                  }}
                                  className="rounded text-primary focus:ring-primary h-3.5 w-3.5"
                                />
                                <span className="truncate flex-1">{c.title}</span>
                              </label>
                            );
                          })}
                        {courses.length === 0 && (
                          <span className="text-muted-foreground text-xs p-2 col-span-2 text-center">No courses found</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Buttons */}
                <div className="flex items-center justify-between gap-3 pt-3 border-t border-border">
                  <button
                    key="btn-cancel-modal"
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2.5 bg-muted hover:bg-muted/80 text-foreground font-bold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    key="btn-complete-enrollment"
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleCompleteEnrollment();
                    }}
                    disabled={createStudentMutation.isPending}
                    className="px-6 py-2.5 bg-primary text-primary-foreground font-bold rounded-xl text-xs flex items-center gap-2 shadow-md shadow-primary/20 hover:brightness-110 active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {createStudentMutation.isPending ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                    <span>{createStudentMutation.isPending ? 'Enrolling Student...' : 'Enroll Student Now'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Student Created Credentials Modal */}
      <AnimatePresence>
        {createdCredentials && (
          <div onClick={() => setCreatedCredentials(null)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card border border-border w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start gap-3.5">
                <div className="p-3 bg-emerald-500/10 text-emerald-500 rounded-2xl shrink-0">
                  <CheckCircle size={24} />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-base text-foreground">Student Enrolled Successfully!</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Account is active. Copy the login credentials below and share with the student.
                  </p>
                </div>
                <button onClick={() => setCreatedCredentials(null)} className="text-muted-foreground hover:text-foreground p-1 cursor-pointer">
                  <X size={18} />
                </button>
              </div>

              {/* Credentials Box */}
              <div className="p-4 bg-muted/30 border border-border rounded-xl space-y-2.5 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-medium">Student Name:</span>
                  <span className="font-bold text-foreground">{createdCredentials.name}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-medium">Student Login ID / Email:</span>
                  <span className="font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-lg border border-primary/20">{createdCredentials.email}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-medium">Initial Password:</span>
                  <span className="font-mono font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/20">{createdCredentials.password}</span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-border/50">
                  <span className="text-muted-foreground font-medium">Portal URL:</span>
                  <span className="font-mono text-[11px] text-foreground">https://lms.hadescoretech.com/login</span>
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const text = `🎉 Welcome to Hadescore LMS!\n\nHi ${createdCredentials.name},\nYour student account has been created.\n\n🔗 Login Portal: https://lms.hadescoretech.com/login\n📧 Login ID / Email: ${createdCredentials.email}\n🔑 Password: ${createdCredentials.password}\n\nHappy Learning!`;
                    navigator.clipboard.writeText(text);
                    setCopied(true);
                    toast.success('Credentials copied to clipboard!');
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="flex-1 py-2.5 bg-primary hover:brightness-110 text-primary-foreground font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-md shadow-primary/20 transition-all cursor-pointer"
                >
                  {copied ? <CheckCheck size={14} /> : <Copy size={14} />}
                  <span>{copied ? 'Copied to Clipboard!' : 'Copy Login Credentials'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCreatedCredentials(null)}
                  className="px-4 py-2.5 bg-muted hover:bg-muted/80 text-foreground font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Student Modal - Modern & Spacious */}
      <AnimatePresence>
        {showEditModal && (
          <div onClick={() => setShowEditModal(false)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card border border-border w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden"
            >
              {/* Header */}
              <div className="flex justify-between items-center px-6 py-4 border-b border-border bg-card">
                <div>
                  <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                    <Edit3 size={18} className="text-primary" />
                    <span>Edit Student Profile</span>
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Update student credentials, access duration, and curriculum details
                  </p>
                </div>
                <button onClick={() => setShowEditModal(false)} className="p-1 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer">
                  <X size={18} />
                </button>
              </div>

              {/* Form Body */}
              <form onSubmit={(e) => {
                e.preventDefault();
                if (!selectedStudent || updateStudentMutation.isPending) return;
                updateStudentMutation.mutate({
                  id: selectedStudent.id,
                  email: email.trim(),
                  firstName: firstName.trim(),
                  lastName: lastName.trim(),
                  duration,
                  studentType,
                  assignedStaffId,
                  assignedLiveStaffId,
                  courses: selectedCourses,
                  categories: selectedCategories,
                  certFileUrl,
                  certCode,
                  selectedCourseId
                });
              }} className="flex-1 overflow-y-auto p-6 space-y-5">
                {/* Names */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">First Name *</label>
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      required
                      className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl text-xs outline-none focus:border-primary/50"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">Last Name *</label>
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      required
                      className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl text-xs outline-none focus:border-primary/50"
                    />
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">Email Address *</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl text-xs outline-none focus:border-primary/50"
                  />
                </div>

                {/* Duration Limit with Quick Presets */}
                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1.5">{liveMode ? 'Live Access Duration' : 'Course Access Duration'}</label>
                  <div className="grid grid-cols-5 gap-2 mb-2">
                    {DURATION_PRESETS.map((p) => (
                      <button
                        key={p.val}
                        type="button"
                        onClick={() => setDuration(p.val)}
                        className={`py-2 px-1 text-center text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                          duration === p.val
                            ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                            : 'bg-muted/30 border-border hover:bg-muted text-foreground'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl text-xs font-mono font-bold outline-none focus:border-primary/50"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-semibold">Days</span>
                  </div>
                </div>

                {/* Live Mentor Assignment - Live Mode */}
                {liveMode && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1 flex items-center gap-1.5">
                        <UserCheck size={13} className="text-primary" />
                        <span>Assign Live Mentor</span>
                      </label>
                      <select
                        value={assignedLiveStaffId}
                        onChange={(e) => setAssignedLiveStaffId(e.target.value)}
                        className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl text-xs outline-none focus:border-primary/50"
                      >
                        <option value="">-- No mentor assigned --</option>
                        {staffMentors.map(m => (
                          <option key={m.id} value={String(m.id)}>
                            {m.name} ({m.email}) {m.category ? `[${m.category}]` : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] font-bold text-muted-foreground uppercase flex items-center gap-1.5">
                          <Layers size={13} className="text-primary" />
                          <span>Assigned Mentoring Domains ({selectedCategories.length} selected)</span>
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedCategories(mentoringDomains.map(c => c.id))}
                            className="text-[10px] text-primary hover:underline font-bold cursor-pointer"
                          >
                            Select All
                          </button>
                          <span className="text-muted-foreground text-[10px]">•</span>
                          <button
                            type="button"
                            onClick={() => setSelectedCategories([])}
                            className="text-[10px] text-muted-foreground hover:text-foreground font-bold cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2 bg-muted/20 border border-border rounded-xl">
                        {mentoringDomains.map((c) => {
                          const isChecked = selectedCategories.includes(c.id);
                          return (
                            <label
                              key={c.id}
                              className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer transition-all ${
                                isChecked
                                  ? 'bg-primary/10 border-primary/40 text-foreground font-bold'
                                  : 'bg-card/50 border-border hover:bg-muted text-muted-foreground'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedCategories(prev => [...prev, c.id]);
                                  } else {
                                    setSelectedCategories(prev => prev.filter(id => id !== c.id));
                                  }
                                }}
                                className="rounded text-primary focus:ring-primary h-3.5 w-3.5"
                              />
                              <span className="truncate flex-1 font-semibold">{c.name}</span>
                              <span className="text-[9px] uppercase px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground font-bold">
                                LIVE
                              </span>
                            </label>
                          );
                        })}
                        {mentoringDomains.length === 0 && (
                          <span className="text-muted-foreground text-xs p-2 col-span-2 text-center">No live mentoring domains found</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Courses Selection */}
                {!liveMode && (
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <label className="text-[11px] font-bold text-muted-foreground uppercase flex items-center gap-1.5">
                        <BookOpen size={13} className="text-primary" />
                        <span>Assign Courses ({selectedCourses.length} selected)</span>
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedCourses(courses.map(c => c.id))}
                          className="text-[10px] text-primary hover:underline font-bold cursor-pointer"
                        >
                          Select All
                        </button>
                        <span className="text-muted-foreground text-[10px]">•</span>
                        <button
                          type="button"
                          onClick={() => setSelectedCourses([])}
                          className="text-[10px] text-muted-foreground hover:text-foreground font-bold cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-2 bg-muted/20 border border-border rounded-xl">
                      {courses.map((c) => {
                        const isChecked = selectedCourses.includes(c.id);
                        return (
                          <label
                            key={c.id}
                            className={`flex items-center gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-all ${
                              isChecked
                                ? 'bg-primary/10 border-primary/40 text-foreground font-bold'
                                : 'bg-card/50 border-border hover:bg-muted text-muted-foreground'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedCourses(prev => [...prev, c.id]);
                                } else {
                                  setSelectedCourses(prev => prev.filter(id => id !== c.id));
                                }
                              }}
                              className="rounded text-primary focus:ring-primary h-3.5 w-3.5"
                            />
                            <span className="truncate flex-1">{c.title}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Footer Buttons */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="px-4 py-2.5 bg-muted hover:bg-muted/80 text-foreground font-bold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updateStudentMutation.isPending}
                    className="px-5 py-2.5 bg-primary text-primary-foreground font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-primary/20 hover:brightness-110 active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {updateStudentMutation.isPending ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                    <span>Save Changes</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Renew Course Duration Modal */}
      <AnimatePresence>
        {showRenewModal && renewStudent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="w-full max-w-md bg-card border border-border rounded-2xl p-6 shadow-2xl space-y-4">
              <div className="flex justify-between items-center border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-emerald-500/10 text-emerald-500 rounded-xl">
                    <RotateCw size={16} />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm">Renew Student Course Access</h3>
                    <p className="text-[11px] text-muted-foreground">{renewStudent.first_name} {renewStudent.last_name} ({renewStudent.email})</p>
                  </div>
                </div>
                <button onClick={() => setShowRenewModal(false)}><X size={16} /></button>
              </div>

              <div className="p-3 bg-muted/30 border border-border rounded-xl space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Current Expiration:</span>
                  <span className="font-mono font-bold text-foreground">{renewStudent.end_date || 'N/A'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Account Status:</span>
                  <span className={`font-bold ${(renewStudent.is_expired ?? (renewStudent.end_date && renewStudent.end_date < new Date().toISOString().split('T')[0])) ? 'text-destructive' : 'text-emerald-500'}`}>
                    {(renewStudent.is_expired ?? (renewStudent.end_date && renewStudent.end_date < new Date().toISOString().split('T')[0])) ? 'Expired' : 'Active'}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Select Extension Duration</label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {[
                    { label: '30 Days', val: '30' },
                    { label: '90 Days', val: '90' },
                    { label: '180 Days', val: '180' },
                    { label: '1 Year', val: '365' },
                  ].map(opt => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setRenewDays(opt.val)}
                      className={`py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${renewDays === opt.val ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted/40 hover:bg-muted border-border'}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    value={renewDays}
                    onChange={(e) => setRenewDays(e.target.value)}
                    placeholder="Or enter custom days..."
                    className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl outline-none text-xs font-mono font-bold"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-semibold">Days</span>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRenewModal(false)}
                  className="flex-1 py-2.5 bg-muted hover:bg-muted/80 text-foreground font-bold rounded-xl text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={renewStudentMutation.isPending || !renewDays || Number(renewDays) <= 0}
                  onClick={() => renewStudentMutation.mutate({ studentId: renewStudent.id, days: renewDays })}
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20 disabled:opacity-50 cursor-pointer"
                >
                  {renewStudentMutation.isPending ? <Loader2 size={13} className="animate-spin" /> : <RotateCw size={13} />}
                  <span>Confirm Renewal</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>



      {/* Password Modal */}
      <AnimatePresence>
        {showPassModal && (
          <div onClick={() => setShowPassModal(false)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div onClick={(e) => e.stopPropagation()} initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
              className="bg-card border border-border w-full max-w-sm rounded-2xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex justify-between items-center border-b border-border pb-3">
                <h3 className="font-bold text-sm">Reset Lock Password</h3>
                <button onClick={() => setShowPassModal(false)}><X size={16} /></button>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); resetPasswordMutation.mutate(); }} className="space-y-4">
                <div>
                  <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">New Security Password *</label>
                  <div className="relative">
                    <input 
                      type={showNewPassword ? "text" : "password"} 
                      value={newPassword} 
                      onChange={(e) => setNewPassword(e.target.value)} 
                      required 
                      autoComplete="new-password" 
                      className="w-full h-10 pl-3 pr-10 bg-muted/40 border border-border rounded-xl outline-none" 
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
                      title={showNewPassword ? "Hide password" : "Show password"}
                    >
                      {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={resetPasswordMutation.isPending} className="w-full py-2.5 bg-primary text-primary-foreground font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-primary/10">
                  <Key size={12} />
                  <span>Update Password</span>
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
export default StudentManagementTab;
