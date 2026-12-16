import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api';
import { uploadFileToCloud, formatLessonTitleFromFilename } from '../../../utils/uploadHelper';
import toast from 'react-hot-toast';
import UniversalVideoPlayer from '../../../components/UniversalVideoPlayer';
import { DragDropUploader } from '../../../components/shared/DragDropUploader';
import {
  Plus, Trash2, Video, ChevronRight, ChevronDown, X, PlusCircle, Edit3, Upload, Loader2, ClipboardList, FileText, HelpCircle, Layers, Play, Sparkles, Check, BookOpen, Paperclip
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Course {
  id: number;
  title: string;
  slug: string;
  description: string;
  thumbnail: string;
  category: number;
  category_name: string;
  mentor: number | null;
  mentor_name: string | null;
  is_published: boolean;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  requirements?: string;
  outcomes?: string;
  learning_path?: string;
  instructor_name?: string;
  instructor_role?: string;
}

interface Category {
  id: number;
  name: string;
  slug?: string;
  description?: string;
}

interface Mentor {
  id: number;
  name: string;
  email: string;
}

interface Module {
  id: number;
  course: number;
  title: string;
  order: number;
}

interface Lesson {
  id: number;
  module: number;
  title: string;
  content: string;
  order: number;
  thumbnail?: string;
  video_url?: string;
  cf_stream_id?: string;
  pdf_ppt_url?: string;
  zip_source_url?: string;
  external_links?: string[];
  additional_notes?: string;
}

interface Assignment {
  id: number;
  module: number;
  title: string;
  description: string;
  file_attachment?: string;
  due_date?: string;
  created_at: string;
}

interface Quiz {
  id: number;
  module: number;
  title: string;
  passing_score: number;
  timer_minutes: number;
  max_retries: number;
  randomize_questions: boolean;
}

interface CoursesTabProps {
  isRecordingsMode?: boolean;
}

export const CoursesTab: React.FC<CoursesTabProps> = ({ isRecordingsMode = false }) => {
  const queryClient = useQueryClient();
  const { user } = useSelector((state: RootState) => state.auth);

  // Selection state
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [expandedModuleId, setExpandedModuleId] = useState<number | null>(null);

  // Modals & fields
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [courseTitle, setCourseTitle] = useState('');
  const [courseDesc, setCourseDesc] = useState('');
  const [courseCategory, setCourseCategory] = useState<number>(0);
  const [courseThumb, setCourseThumb] = useState('');
  const [courseMentor, setCourseMentor] = useState<number | ''>('');
  const [instructorName, setInstructorName] = useState('');
  const [instructorRole, setInstructorRole] = useState('');
  const [courseStatus, setCourseStatus] = useState<'DRAFT' | 'PUBLISHED' | 'ARCHIVED'>('PUBLISHED');
  const [courseReqs, setCourseReqs] = useState('');
  const [courseOuts, setCourseOuts] = useState('');

  // Module modal
  const [showModModal, setShowModModal] = useState(false);
  const [modTitle, setModTitle] = useState('');
  const [editingModule, setEditingModule] = useState<Module | null>(null);

  // Lesson modal
  const [showLesModal, setShowLesModal] = useState(false);
  const [lesTitle, setLesTitle] = useState('');
  const [lesContent, setLesContent] = useState('');
  const [lesVideoUrl, setLesVideoUrl] = useState('');
  const [lesPdf, setLesPdf] = useState('');
  const [lesZip, setLesZip] = useState('');
  const [lesNotes, setLesNotes] = useState('');
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [targetModuleId, setTargetModuleId] = useState<number | null>(null);
  const [previewVideoLesson, setPreviewVideoLesson] = useState<{ id: number; title: string; url: string } | null>(null);

  // Assignment modal
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignTitle, setAssignTitle] = useState('');
  const [assignDesc, setAssignDesc] = useState('');
  const [assignDueDate, setAssignDueDate] = useState('');
  const [assignFileUrl, setAssignFileUrl] = useState('');
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [assignModuleId, setAssignModuleId] = useState<number | null>(null);

  // Quiz modal
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [quizModuleId, setQuizModuleId] = useState<number | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<any | null>(null);
  const [quizTitle, setQuizTitle] = useState('');
  const [passingScore, setPassingScore] = useState(0);
  const [minCorrectInput, setMinCorrectInput] = useState<string | number>(0);
  const [timerMinutes, setTimerMinutes] = useState<string | number>(15);
  const [maxRetries, setMaxRetries] = useState<string | number>(10);
  const [randomizeQuestions, setRandomizeQuestions] = useState(true);

  // Questions within quiz state
  const [questions, setQuestions] = useState<any[]>([]);
  const [editingQuestionIndex, setEditingQuestionIndex] = useState<number | null>(null);
  const [qText, setQText] = useState('');
  const [qType, setQType] = useState<'MCQ' | 'TF' | 'MSQ'>('MCQ');
  const [qOptions, setQOptions] = useState('');
  const [qCorrect, setQCorrect] = useState('');

  // Interactive Question Builder states
  const [customOptions, setCustomOptions] = useState<string[]>(['', '', '', '']);
  const [mcqCorrectIdx, setMcqCorrectIdx] = useState<number>(0);
  const [msqCorrectFlags, setMsqCorrectFlags] = useState<boolean[]>([false, false, false, false]);
  const [tfCorrectVal, setTfCorrectVal] = useState<'True' | 'False'>('True');

  // AI Question Generator states inside Module Checkpoint
  const [aiGenMode, setAiGenMode] = useState<'module' | 'ppt'>('module');
  const [pptFile, setPptFile] = useState<File | null>(null);
  const [customFocusTopic, setCustomFocusTopic] = useState('');
  const [aiCount, setAiCount] = useState<number>(5);
  const [aiDifficulty, setAiDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [isAiGenerating, setIsAiGenerating] = useState<boolean>(false);

  // Upload loaders
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isLessonMediaUploading, setIsLessonMediaUploading] = useState(false);
  const [autoFilledLessonTitle, setAutoFilledLessonTitle] = useState('');
  const [quickUploadingModuleId, setQuickUploadingModuleId] = useState<number | null>(null);
  const [quickUploadText, setQuickUploadText] = useState('');
  const [rowUploadingLessonId, setRowUploadingLessonId] = useState<number | null>(null);

  // Queries
  const { data: courses = [], isLoading: coursesLoading, refetch: refetchCourses } = useQuery<Course[]>({
    queryKey: ['courses-list', isRecordingsMode],
    placeholderData: (prev) => prev,
    staleTime: 10000,
    queryFn: async () => {
      const res = await api.get(`courses/list/?is_mentoring_track=${isRecordingsMode}`);
      return Array.isArray(res.data) ? res.data : (res.data?.results || []);
    }
  });

  const { data: mentors = [] } = useQuery<Mentor[]>({
    queryKey: ['mentors-list'],
    placeholderData: (prev) => prev,
    staleTime: 600000,
    queryFn: async () => {
      const res = await api.get('users/mentors/');
      return Array.isArray(res.data) ? res.data : (res.data?.results || []);
    }
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories-list', isRecordingsMode],
    placeholderData: (prev) => prev,
    staleTime: 600000,
    queryFn: async () => {
      const type = isRecordingsMode ? 'LIVE' : 'COURSE';
      const res = await api.get(`courses/categories/?type=${type}`);
      return Array.isArray(res.data) ? res.data : (res.data?.results || []);
    }
  });

  const { data: modules = [], refetch: refetchModules } = useQuery<Module[]>({
    queryKey: ['modules', selectedCourse?.id],
    placeholderData: (prev) => prev,
    enabled: !!selectedCourse?.id,
    queryFn: async () => {
      if (!selectedCourse?.id) return [];
      const res = await api.get(`modules/?course=${selectedCourse.id}`);
      return Array.isArray(res.data) ? res.data : (res.data?.results || []);
    }
  });

  const currentModName = modules.find((m: any) => m.id === targetModuleId)?.title;

  const { data: lessons = [], refetch: refetchLessons } = useQuery<Lesson[]>({
    queryKey: ['lessons', selectedCourse?.id],
    placeholderData: (prev) => prev,
    enabled: !!selectedCourse?.id,
    queryFn: async () => {
      if (!selectedCourse?.id) return [];
      const res = await api.get(`lessons/?course=${selectedCourse.id}`);
      return Array.isArray(res.data) ? res.data : (res.data?.results || []);
    }
  });

  const { data: assignments = [], refetch: refetchAssignments } = useQuery<Assignment[]>({
    queryKey: ['assignments', selectedCourse?.id],
    placeholderData: (prev) => prev,
    enabled: !!selectedCourse?.id,
    queryFn: async () => {
      if (!selectedCourse?.id) return [];
      const res = await api.get(`assignments/list/?course=${selectedCourse.id}`);
      return Array.isArray(res.data) ? res.data : (res.data?.results || []);
    }
  });

  const { data: quizzes = [], refetch: refetchQuizzes } = useQuery<Quiz[]>({
    queryKey: ['quizzes', selectedCourse?.id],
    placeholderData: (prev) => prev,
    enabled: !!selectedCourse?.id,
    queryFn: async () => {
      if (!selectedCourse?.id) return [];
      const res = await api.get(`quizzes/list/?course=${selectedCourse.id}`);
      return Array.isArray(res.data) ? res.data : (res.data?.results || []);
    }
  });

  // Uploader helper
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, targetField: string) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingField(targetField);
    setUploadProgress(0);
    try {
      const cName = selectedCourse?.title || courseTitle;
      const currentModName = modules.find((m: any) => m.id === targetModuleId)?.title;
      const data = await uploadFileToCloud(file, {
        ...(cName ? { course_name: cName } : {}),
        ...(currentModName ? { module_name: currentModName } : {}),
        ...(lesTitle ? { lesson_name: lesTitle } : {}),
        ...(cName ? { folder: currentModName ? `courses/${cName}/${currentModName}` : `courses/${cName}` } : {}),
        onProgress: (percent) => {
          setUploadProgress(percent);
        },
      });
      const fileUrl = data.url;
      if (targetField === 'thumbnail') setCourseThumb(fileUrl);
      else if (targetField === 'video') setLesVideoUrl(fileUrl);
      else if (targetField === 'pdf') setLesPdf(fileUrl);
      else if (targetField === 'zip') setLesZip(fileUrl);
      else if (targetField === 'attachment') setAssignFileUrl(fileUrl);

      toast.success('Upload complete.');
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to upload file.';
      toast.error(msg);
    } finally {
      setUploadingField(null);
      setUploadProgress(0);
    }
  };

  const handleQuickModuleLessonUpload = async (
    modId: number,
    modTitle: string,
    fileList: FileList | null,
  ) => {
    if (!fileList || fileList.length === 0 || !selectedCourse) return;
    const rawFiles = Array.from(fileList);
    const files = rawFiles.filter((f) => !(f.name.split(/[\\/]/).pop() || f.name).startsWith('._'));
    if (files.length === 0) {
      toast.error('Only hidden 4KB macOS "._" metadata files were selected. Please choose the actual video files.');
      return;
    }
    if (files.length < rawFiles.length) {
      toast(`Skipped ${rawFiles.length - files.length} hidden macOS "._" metadata file(s).`);
    }
    setQuickUploadingModuleId(modId);

    const existingModLessons = lessons.filter((l) => l.module === modId);
    let nextOrder =
      existingModLessons.reduce((max, l) => Math.max(max, Number(l.order) || 0), 0) + 1;
    let uploadedCount = 0;

    try {
      for (let idx = 0; idx < files.length; idx++) {
        const file = files[idx];
        const autoTitle = formatLessonTitleFromFilename(file.name) || `Lesson ${nextOrder}`;
        setQuickUploadText(`Uploading ${idx + 1}/${files.length}: ${autoTitle} (0%)`);

        const res = await uploadFileToCloud(file, {
          course_name: selectedCourse.title,
          module_name: modTitle,
          lesson_name: autoTitle,
          ...(isRecordingsMode
            ? { folder: `live_recordings/${selectedCourse.title || 'live_classes'}` }
            : {}),
          onProgress: (pct) => {
            setQuickUploadText(`Uploading ${idx + 1}/${files.length}: ${autoTitle} (${pct}%)`);
          },
        });

        const fileUrl = res?.cloud_url || res?.file_url || res?.url || res?.local_url || '';
        if (!fileUrl) {
          throw new Error(`Upload succeeded without URL for ${file.name}`);
        }

        await api.post('lessons/', {
          title: autoTitle,
          content: '',
          module: modId,
          video_url: fileUrl,
          cf_stream_id: fileUrl,
          pdf_ppt_url: '',
          zip_source_url: '',
          order: nextOrder,
        });

        nextOrder += 1;
        uploadedCount += 1;
      }

      await refetchLessons();
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
      toast.success(
        uploadedCount === 1
          ? 'Lesson uploaded & saved!'
          : `${uploadedCount} lessons uploaded & saved!`,
      );
    } catch (err: any) {
      await refetchLessons();
      toast.error(err?.response?.data?.message || err?.message || 'Failed to upload lesson.');
    } finally {
      setQuickUploadingModuleId(null);
      setQuickUploadText('');
    }
  };

  const handleQuickLessonRowVideoUpload = async (
    lesson: Lesson,
    modTitle: string,
    file?: File,
  ) => {
    if (!file || !selectedCourse) return;
    setRowUploadingLessonId(lesson.id);
    const cleanTitle =
      lesson.title?.trim() || formatLessonTitleFromFilename(file.name) || 'Lesson';
    const toastId = toast.loading(`Uploading video for "${cleanTitle}"...`);
    try {
      const res = await uploadFileToCloud(file, {
        course_name: selectedCourse.title,
        module_name: modTitle,
        lesson_name: cleanTitle,
        ...(isRecordingsMode
          ? { folder: `live_recordings/${selectedCourse.title || 'live_classes'}` }
          : {}),
        onProgress: (pct) => {
          toast.loading(`Uploading "${cleanTitle}"... ${pct}%`, { id: toastId });
        },
      });
      const fileUrl = res?.cloud_url || res?.file_url || res?.url || res?.local_url || '';
      await api.put(`lessons/${lesson.id}/`, {
        title: cleanTitle,
        video_url: fileUrl,
        cf_stream_id: fileUrl,
      });
      await refetchLessons();
      toast.success(`Video saved to "${cleanTitle}"`, { id: toastId });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Video upload failed.', {
        id: toastId,
      });
    } finally {
      setRowUploadingLessonId(null);
    }
  };

  // Course CRUD
  const saveCourseMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: courseTitle.trim(),
        description: courseDesc.trim(),
        category: courseCategory ? Number(courseCategory) : (categories[0]?.id ?? null),
        mentor: courseMentor || null,
        thumbnail: courseThumb,
        instructor_name: instructorName,
        instructor_role: instructorRole,
        status: courseStatus,
        requirements: courseReqs,
        outcomes: courseOuts,
        slug: courseTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '') || `course-${Date.now()}`,
        is_mentoring_track: isRecordingsMode
      };
      if (selectedCourse) {
        await api.put(`courses/list/${selectedCourse.id}/`, payload);
      } else {
        await api.post('courses/list/', payload);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses-list'] });
      queryClient.invalidateQueries({ queryKey: ['courses-dropdown-list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
      refetchCourses();
      setShowCourseModal(false);
      resetCourseForm();
      toast.success(isRecordingsMode ? 'Mentoring track saved successfully.' : 'Course profile saved.');
    },
    onError: (err: any) => {
      const data = err.response?.data;
      let msg = 'Failed to save course.';
      if (data) {
        if (typeof data === 'string') msg = data;
        else if (data.detail) msg = data.detail;
        else if (data.title) msg = `Title: ${Array.isArray(data.title) ? data.title[0] : data.title}`;
        else if (data.slug) msg = `Slug: ${Array.isArray(data.slug) ? data.slug[0] : data.slug}`;
        else if (data.description) msg = `Description: ${Array.isArray(data.description) ? data.description[0] : data.description}`;
        else if (data.category) msg = `Category: ${Array.isArray(data.category) ? data.category[0] : data.category}`;
      }
      toast.error(msg);
    }
  });

  const deleteCourseMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`courses/list/${id}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses-list'] });
      queryClient.invalidateQueries({ queryKey: ['courses-dropdown-list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
      refetchCourses();
      setSelectedCourse(null);
      toast.success(isRecordingsMode ? 'Mentoring track removed.' : 'Course layout wiped.');
    }
  });

  // Module CRUD
  const saveModuleMutation = useMutation({
    mutationFn: async (payload: { title: string; courseId: number; editingModuleId?: number; isEdit: boolean }) => {
      if (!payload.courseId) return;
      if (payload.isEdit) {
        await api.put(`modules/${payload.editingModuleId}/`, { title: payload.title, course: payload.courseId });
      } else {
        await api.post('modules/', { title: payload.title, course: payload.courseId, order: modules.length + 1 });
      }
    },
    onMutate: async (payload) => {
      if (!payload.title.trim()) return;
      await queryClient.cancelQueries({ queryKey: ['modules', payload.courseId] });
      const previousModules = queryClient.getQueryData(['modules', payload.courseId]);
      
      const newModule = {
        id: payload.isEdit ? payload.editingModuleId! : Math.random(),
        title: payload.title,
        course: payload.courseId,
        order: modules.length + 1
      };
      
      queryClient.setQueryData(['modules', payload.courseId], (old: any) => {
        if (payload.isEdit) {
          return (old || []).map((m: any) => m.id === payload.editingModuleId ? newModule : m);
        } else {
          return [...(old || []), newModule];
        }
      });
      
      setShowModModal(false);
      setModTitle('');
      setEditingModule(null);
      return { previousModules, courseId: payload.courseId };
    },
    onError: (err, variables, context: any) => {
      if (context?.previousModules) {
        queryClient.setQueryData(['modules', context.courseId], context.previousModules);
      }
      toast.error('Failed to save module.');
    },
    onSettled: () => {
      refetchModules();
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
    }
  });

  const deleteModuleMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`modules/${id}/`);
    },
    onMutate: async (id: number) => {
      if (!selectedCourse) return;
      await queryClient.cancelQueries({ queryKey: ['modules', selectedCourse.id] });
      const previousModules = queryClient.getQueryData(['modules', selectedCourse.id]);
      queryClient.setQueryData(['modules', selectedCourse.id], (old: any) => 
        (old || []).filter((m: any) => m.id !== id)
      );
      return { previousModules };
    },
    onError: (err, id, context: any) => {
      if (context?.previousModules && selectedCourse) {
        queryClient.setQueryData(['modules', selectedCourse.id], context.previousModules);
      }
      toast.error('Failed to remove module.');
    },
    onSettled: () => {
      refetchModules();
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
    }
  });

  // Lesson CRUD
  const saveLessonMutation = useMutation({
    mutationFn: async () => {
      if (!selectedCourse || !targetModuleId) {
        throw new Error('Course or module not selected.');
      }
      if (isLessonMediaUploading) {
        throw new Error('Please wait for file upload to finish before saving.');
      }
      const fallbackTitle = lesVideoUrl
        ? formatLessonTitleFromFilename(decodeURIComponent(lesVideoUrl.split('?')[0].split('/').pop() || ''))
        : '';
      const resolvedTitle = lesTitle.trim() || fallbackTitle || 'Untitled Lesson';
      const existingOrder = editingLesson
        ? editingLesson.order
        : lessons.filter(l => l.module === targetModuleId).reduce((m, l) => Math.max(m, Number(l.order) || 0), 0) + 1;

      const payload = {
        title: resolvedTitle,
        content: lesContent || '',
        module: targetModuleId,
        video_url: lesVideoUrl || '',
        cf_stream_id: lesVideoUrl || '',
        pdf_ppt_url: lesPdf || '',
        zip_source_url: isRecordingsMode ? '' : (lesZip || ''),
        additional_notes: lesNotes || undefined,
        order: existingOrder,
      };
      if (editingLesson) {
        await api.put(`lessons/${editingLesson.id}/`, payload);
      } else {
        await api.post('lessons/', payload);
      }
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to save lesson.');
    },
    onSuccess: async () => {
      setShowLesModal(false);
      resetLessonForm();
      await refetchLessons();
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
      toast.success(isRecordingsMode ? 'Recording session saved.' : 'Lesson saved.');
    },
  });

  const deleteLessonMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`lessons/${id}/`);
    },
    onMutate: async (id: number) => {
      if (!selectedCourse) return;
      await queryClient.cancelQueries({ queryKey: ['lessons', selectedCourse.id] });
      const previousLessons = queryClient.getQueryData(['lessons', selectedCourse.id]);
      queryClient.setQueryData(['lessons', selectedCourse.id], (old: any) => 
        (old || []).filter((l: any) => l.id !== id)
      );
      return { previousLessons };
    },
    onError: (err, id, context: any) => {
      if (context?.previousLessons && selectedCourse) {
        queryClient.setQueryData(['lessons', selectedCourse.id], context.previousLessons);
      }
      toast.error('Failed to delete lesson.');
    },
    onSettled: () => {
      refetchLessons();
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
    }
  });

  // Homework Assignment CRUD
  const saveAssignmentMutation = useMutation({
    mutationFn: async () => {
      if (!assignModuleId) return;
      const payload = {
        title: assignTitle,
        description: assignDesc,
        module: assignModuleId,
        due_date: assignDueDate || undefined,
        file_attachment: assignFileUrl || undefined
      };
      if (editingAssignment) {
        await api.put(`assignments/list/${editingAssignment.id}/`, payload);
      } else {
        await api.post('assignments/list/', payload);
      }
    },
    onMutate: async () => {
      if (!selectedCourse || !assignModuleId) return;
      await queryClient.cancelQueries({ queryKey: ['assignments', selectedCourse.id] });
      const previousAssignments = queryClient.getQueryData(['assignments', selectedCourse.id]);
      
      const newAssignment = {
        id: editingAssignment ? editingAssignment.id : Math.random(),
        title: assignTitle,
        description: assignDesc,
        module: assignModuleId,
        due_date: assignDueDate || null,
        file_attachment: assignFileUrl || null,
        course: selectedCourse.id
      };
      
      queryClient.setQueryData(['assignments', selectedCourse.id], (old: any) => {
        if (editingAssignment) {
          return (old || []).map((a: any) => a.id === editingAssignment.id ? newAssignment : a);
        } else {
          return [...(old || []), newAssignment];
        }
      });
      
      setShowAssignModal(false);
      return { previousAssignments };
    },
    onError: (err, variables, context: any) => {
      if (context?.previousAssignments && selectedCourse) {
        queryClient.setQueryData(['assignments', selectedCourse.id], context.previousAssignments);
      }
      toast.error('Failed to save assignment.');
    },
    onSuccess: () => {
      resetAssignForm();
      toast.success('Homework assignment saved.');
    },
    onSettled: () => {
      refetchAssignments();
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
    }
  });

  const deleteAssignmentMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`assignments/list/${id}/`);
    },
    onMutate: async (id: number) => {
      if (!selectedCourse) return;
      await queryClient.cancelQueries({ queryKey: ['assignments', selectedCourse.id] });
      const previousAssignments = queryClient.getQueryData(['assignments', selectedCourse.id]);
      queryClient.setQueryData(['assignments', selectedCourse.id], (old: any) => 
        (old || []).filter((a: any) => a.id !== id)
      );
      return { previousAssignments };
    },
    onError: (err, id, context: any) => {
      if (context?.previousAssignments && selectedCourse) {
        queryClient.setQueryData(['assignments', selectedCourse.id], context.previousAssignments);
      }
      toast.error('Failed to remove assignment.');
    },
    onSettled: () => {
      refetchAssignments();
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
    }
  });

  // Quiz Checkpoints CRUD
  const resetQuestionForm = () => {
    setQText('');
    setQType('MCQ');
    setCustomOptions(['', '', '', '']);
    setMcqCorrectIdx(0);
    setMsqCorrectFlags([false, false, false, false]);
    setTfCorrectVal('True');
  };

  const loadQuizDetails = async (moduleId: number) => {
    setQuizModuleId(moduleId);
    setActiveQuiz(null);
    setQuestions([]);
    setEditingQuestionIndex(null);
    setPptFile(null);
    setCustomFocusTopic('');
    resetQuestionForm();

    const currentMod = modules.find(m => m.id === moduleId);
    setQuizTitle(currentMod?.title ? `${currentMod.title} - Checkpoint Quiz` : '');
    setPassingScore(70);
    setMinCorrectInput(0);
    setTimerMinutes(15);
    setMaxRetries(10);
    setRandomizeQuestions(true);
    setShowQuizModal(true);

    const quiz = quizzes.find((q: any) => q.module === moduleId);
    if (quiz) {
      try {
        const detailRes = await api.get(`quizzes/list/${quiz.id}/`);
        setActiveQuiz(detailRes.data);
        setQuizTitle(detailRes.data.title || (currentMod?.title ? `${currentMod.title} - Checkpoint Quiz` : ''));
        const pScore = detailRes.data.passing_score ?? 70;
        setPassingScore(pScore);
        const qList = detailRes.data.questions || [];
        const calculatedMin = qList.length > 0 ? Math.round((pScore / 100) * qList.length) : Math.ceil(qList.length * 0.7);
        setMinCorrectInput(calculatedMin ?? 0);
        setTimerMinutes(detailRes.data.timer_minutes ?? 15);
        setMaxRetries(detailRes.data.max_retries ?? 10);
        setRandomizeQuestions(detailRes.data.randomize_questions ?? true);
        setQuestions(qList);
      } catch {
        toast.error('Quiz metadata details not found.');
      }
    }
  };

  // Generate questions with AI from Module Lessons or Uploaded PPT / Document
  const handleAiGenerateQuestions = async () => {
    if (aiGenMode === 'ppt') {
      if (!pptFile) {
        toast.error('Please upload a PPT, PDF, or presentation file first.');
        return;
      }
      try {
        setIsAiGenerating(true);
        const formData = new FormData();
        formData.append('file', pptFile);
        formData.append('count', String(aiCount));
        formData.append('difficulty', aiDifficulty);
        if (quizModuleId) formData.append('module_id', String(quizModuleId));
        if (selectedCourse?.id) formData.append('course_id', String(selectedCourse.id));
        if (customFocusTopic.trim()) formData.append('custom_topic', customFocusTopic.trim());

        const res = await api.post('quizzes/ai-generate-from-file', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });

        if (res.data) {
          if (!quizTitle) {
            setQuizTitle(res.data.quiz_title || `${pptFile.name.replace(/\.[^/.]+$/, '')} - Checkpoint Quiz`);
          }

          const newGenerated = (res.data.questions || []).map((q: any, idx: number) => ({
            id: Date.now() + idx,
            question_text: q.question_text,
            question_type: q.question_type || 'multiple_choice',
            options: q.options || [],
            correct_answer: q.correct_answer,
            explanation: q.explanation || '',
            points: q.points || 1,
          }));

          const updatedList = [...questions, ...newGenerated];
          setQuestions(updatedList);

          const total = updatedList.length;
          const defaultMin = Math.max(1, Math.ceil(total * 0.7));
          setMinCorrectInput(defaultMin);
          setPassingScore(Math.round((defaultMin / total) * 100));

          toast.success(`Generated ${newGenerated.length} questions analyzed from ${pptFile.name}.`);
        }
      } catch (err: any) {
        toast.error(err.response?.data?.message || 'Failed to analyze presentation slides.');
      } finally {
        setIsAiGenerating(false);
      }
    } else {
      if (!quizModuleId && !customFocusTopic.trim()) {
        toast.error('Please enter a topic or select a module.');
        return;
      }
      const currentMod = modules.find(m => m.id === quizModuleId);

      try {
        setIsAiGenerating(true);
        const res = await api.post('quizzes/ai-generate', {
          module_id: quizModuleId || undefined,
          course_id: selectedCourse?.id,
          count: aiCount,
          difficulty: aiDifficulty,
          custom_topic: customFocusTopic.trim() || undefined,
        });

        if (res.data) {
          if (!quizTitle) {
            setQuizTitle(res.data.quiz_title || `${customFocusTopic.trim() || currentMod?.title || 'Topic'} - Checkpoint Quiz`);
          }

          const newGenerated = (res.data.questions || []).map((q: any, idx: number) => ({
            id: Date.now() + idx,
            question_text: q.question_text,
            question_type: q.question_type || 'multiple_choice',
            options: q.options || [],
            correct_answer: q.correct_answer,
            explanation: q.explanation || '',
            points: q.points || 1,
          }));

          const updatedList = [...questions, ...newGenerated];
          setQuestions(updatedList);

          const total = updatedList.length;
          const defaultMin = Math.max(1, Math.ceil(total * 0.7));
          setMinCorrectInput(defaultMin);
          setPassingScore(Math.round((defaultMin / total) * 100));

          toast.success(`Generated ${newGenerated.length} ${aiDifficulty.toLowerCase()} questions${customFocusTopic.trim() ? ` for topic: "${customFocusTopic.trim()}"` : ''}.`);
        }
      } catch (err: any) {
        toast.error(err.response?.data?.message || 'Failed to generate questions with AI.');
      } finally {
        setIsAiGenerating(false);
      }
    }
  };

  const handleStartEditQuestion = (index: number) => {
    const q = questions[index];
    if (!q) return;
    setEditingQuestionIndex(index);
    setQText(q.question_text || '');

    const rawType = (q.question_type || 'MCQ').toUpperCase();
    if (rawType.includes('TF') || rawType.includes('TRUE')) {
      setQType('TF');
      setTfCorrectVal(q.correct_answer === 'False' ? 'False' : 'True');
    } else if (rawType.includes('MSQ') || rawType.includes('SELECT')) {
      setQType('MSQ');
      const opts = Array.isArray(q.options) && q.options.length ? q.options : ['', '', '', ''];
      setCustomOptions(opts);
      const correctArr = (q.correct_answer || '').split(',').map((s: string) => s.trim().toLowerCase());
      setMsqCorrectFlags(opts.map((opt: string) => correctArr.includes(opt.toLowerCase())));
    } else {
      setQType('MCQ');
      const opts = Array.isArray(q.options) && q.options.length ? q.options : ['', '', '', ''];
      setCustomOptions(opts);
      const matchIdx = opts.findIndex((opt: string) => opt.trim().toLowerCase() === (q.correct_answer || '').trim().toLowerCase());
      setMcqCorrectIdx(matchIdx >= 0 ? matchIdx : 0);
    }
  };

  const handleCancelEditQuestion = () => {
    setEditingQuestionIndex(null);
    resetQuestionForm();
  };

  const handleSaveOrUpdateQuestion = async () => {
    if (!qText.trim()) {
      toast.error('Please enter question prompt.');
      return;
    }

    let opts: string[] = [];
    let correctAnsVal = '';

    if (qType === 'TF') {
      opts = ['True', 'False'];
      correctAnsVal = tfCorrectVal;
    } else {
      opts = customOptions.map(x => x.trim()).filter(Boolean);
      if (opts.length < 2) {
        toast.error('Please provide at least 2 non-empty options.');
        return;
      }

      if (qType === 'MCQ') {
        if (mcqCorrectIdx < 0 || mcqCorrectIdx >= opts.length) {
          toast.error('Please select a valid correct option.');
          return;
        }
        correctAnsVal = opts[mcqCorrectIdx];
      } else if (qType === 'MSQ') {
        const correctList = opts.filter((_, idx) => msqCorrectFlags[idx]);
        if (correctList.length === 0) {
          toast.error('Please select at least one correct option.');
          return;
        }
        correctAnsVal = correctList.join(', ');
      }
    }

    if (editingQuestionIndex !== null) {
      const existing = questions[editingQuestionIndex];
      const updatedQuestion = {
        ...existing,
        question_text: qText,
        question_type: qType === 'TF' ? 'true_false' : qType === 'MSQ' ? 'multiple_select' : 'multiple_choice',
        options: opts,
        correct_answer: correctAnsVal,
      };

      if (activeQuiz && existing.id && existing.id < 1000000000000) {
        try {
          await api.put(`quizzes/questions/${existing.id}/`, {
            question_text: qText,
            question_type: updatedQuestion.question_type,
            options: opts,
            correct_answer: correctAnsVal,
          });
        } catch {}
      }

      const updatedList = [...questions];
      updatedList[editingQuestionIndex] = updatedQuestion;
      setQuestions(updatedList);
      setEditingQuestionIndex(null);
      resetQuestionForm();
      toast.success('Question updated.');
    } else {
      const newQ = {
        id: Date.now(),
        question_text: qText,
        question_type: qType === 'TF' ? 'true_false' : qType === 'MSQ' ? 'multiple_select' : 'multiple_choice',
        options: opts,
        correct_answer: correctAnsVal,
        points: 1,
      };

      if (activeQuiz) {
        try {
          const res = await api.post('quizzes/questions/', {
            quiz: activeQuiz.id,
            question_text: qText,
            question_type: newQ.question_type,
            options: opts,
            correct_answer: correctAnsVal,
          });
          if (res.data?.id) newQ.id = res.data.id;
        } catch {}
      }

      const updatedList = [...questions, newQ];
      setQuestions(updatedList);
      resetQuestionForm();

      const total = updatedList.length;
      const currentMin = Number(minCorrectInput) || Math.ceil(total * 0.7);
      const clampedMin = Math.min(total, currentMin);
      setMinCorrectInput(clampedMin);
      setPassingScore(Math.round((clampedMin / total) * 100));

      toast.success('Question added.');
    }
  };

  const handleDeleteQuestion = async (index: number) => {
    const q = questions[index];
    if (!q) return;

    if (activeQuiz && q.id && q.id < 1000000000000) {
      try {
        await api.delete(`quizzes/questions/${q.id}/`);
      } catch {}
    }

    const updatedList = questions.filter((_, idx) => idx !== index);
    setQuestions(updatedList);
    if (editingQuestionIndex === index) {
      setEditingQuestionIndex(null);
      resetQuestionForm();
    } else if (editingQuestionIndex !== null && editingQuestionIndex > index) {
      setEditingQuestionIndex(editingQuestionIndex - 1);
    }

    const total = updatedList.length;
    if (total > 0) {
      const cur = Number(minCorrectInput) || 0;
      const nextMin = Math.min(total, cur);
      setMinCorrectInput(nextMin);
      setPassingScore(Math.round((nextMin / total) * 100));
    } else {
      setMinCorrectInput(0);
      setPassingScore(0);
    }

    toast.success('Question removed.');
  };

  const handleSaveQuizSettings = async () => {
    if (!quizModuleId) return;
    try {
      const payload = {
        module: quizModuleId,
        course: selectedCourse?.id,
        title: quizTitle.trim() || 'Module Checkpoint',
        passing_score: Number(passingScore) || 70,
        timer_minutes: Number(timerMinutes) || 15,
        max_retries: Number(maxRetries) || 10,
        randomize_questions: randomizeQuestions,
        questions: questions
      };
      let savedQuiz;
      if (activeQuiz) {
        const res = await api.put(`quizzes/list/${activeQuiz.id}/`, payload);
        savedQuiz = res.data;
        setActiveQuiz(savedQuiz);
      } else {
        const res = await api.post('quizzes/list/', payload);
        savedQuiz = res.data;
        setActiveQuiz(savedQuiz);
      }
      if (selectedCourse) {
        queryClient.setQueryData(['quizzes', selectedCourse.id], (old: any) => {
          const oldList = old || [];
          if (oldList.some((q: any) => q.module === quizModuleId)) {
            return oldList.map((q: any) => q.module === quizModuleId ? savedQuiz : q);
          }
          return [...oldList, savedQuiz];
        });
      }
      refetchQuizzes();
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
      toast.success('Quiz parameters and questions saved.');
      setShowQuizModal(false);
    } catch {
      toast.error('Failed to configure quiz.');
    }
  };

  const handleDeleteQuiz = async () => {
    if (!activeQuiz) return;
    if (!window.confirm('Delete quiz checkpoint?')) return;
    try {
      await api.delete(`quizzes/list/${activeQuiz.id}/`);
      toast.success('Quiz deleted.');
      setShowQuizModal(false);
      refetchQuizzes();
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard-stats'] });
    } catch {
      toast.error('Failed to delete quiz.');
    }
  };

  const resetCourseForm = () => {
    setCourseTitle('');
    setCourseDesc('');
    setCourseCategory(categories[0]?.id || 0);
    setCourseThumb('');
    const myMentor = mentors.find(m => m.email.toLowerCase().trim() === user?.email?.toLowerCase().trim());
    setCourseMentor(myMentor?.id || '');
    setInstructorName(user?.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : (user?.email || ''));
    setInstructorRole('Staff Mentor');
    setCourseStatus('PUBLISHED');
    setCourseReqs('');
    setCourseOuts('');
  };

  const openEditCourse = (course: Course) => {
    setSelectedCourse(course);
    setCourseTitle(course.title);
    setCourseDesc(course.description || '');
    setCourseCategory(course.category);
    setCourseThumb(course.thumbnail || '');
    setCourseMentor(course.mentor || '');
    setInstructorName(course.instructor_name || '');
    setInstructorRole(course.instructor_role || '');
    setCourseStatus(course.status);
    setCourseReqs(course.requirements || '');
    setCourseOuts(course.outcomes || '');
    setShowCourseModal(true);
  };

  const openCreateLesson = (modId: number) => {
    setTargetModuleId(modId);
    setEditingLesson(null);
    resetLessonForm();
    setShowLesModal(true);
  };

  const openEditLesson = (lesson: Lesson) => {
    setTargetModuleId(lesson.module);
    setEditingLesson(lesson);
    setLesTitle(lesson.title);
    setAutoFilledLessonTitle('');
    setLesContent(lesson.content || '');
    setLesVideoUrl(lesson.video_url || lesson.cf_stream_id || '');
    setLesPdf(lesson.pdf_ppt_url || '');
    setLesZip(lesson.zip_source_url || '');
    setLesNotes(lesson.additional_notes || '');
    setShowLesModal(true);
  };

  const resetLessonForm = () => {
    setLesTitle('');
    setAutoFilledLessonTitle('');
    setLesContent('');
    setLesVideoUrl('');
    setLesPdf('');
    setLesZip('');
    setLesNotes('');
    setIsLessonMediaUploading(false);
  };

  const openCreateAssign = (modId: number) => {
    setAssignModuleId(modId);
    setEditingAssignment(null);
    resetAssignForm();
    setShowAssignModal(true);
  };

  const openEditAssign = (assign: Assignment) => {
    setAssignModuleId(assign.module);
    setEditingAssignment(assign);
    setAssignTitle(assign.title);
    setAssignDesc(assign.description || '');
    setAssignDueDate(assign.due_date ? assign.due_date.slice(0, 10) : '');
    setAssignFileUrl(assign.file_attachment || '');
    setShowAssignModal(true);
  };

  const resetAssignForm = () => {
    setAssignTitle('');
    setAssignDesc('');
    setAssignDueDate('');
    setAssignFileUrl('');
  };

  return (
    <div className="space-y-6 text-xs flex flex-col lg:flex-row gap-6 items-start">
      {/* Left Column: Courses list */}
      <div className="w-full lg:w-80 space-y-4 shrink-0">
        <div className="flex justify-between items-center">
          <h2 className="font-extrabold text-base">
            {isRecordingsMode ? 'Mentoring Tracks' : 'Course Tracks'}
          </h2>
          {/* Admins & Mentors can create recorded tracks */}
          {(user?.role === 'SUPER_ADMIN' || isRecordingsMode || (user as any)?.staff_profile?.is_mentor) && (
            <button 
              onClick={() => { resetCourseForm(); setSelectedCourse(null); setShowCourseModal(true); }}
              className="p-2 bg-primary text-primary-foreground rounded-xl"
              title="Create New Track"
            >
              <Plus size={16} />
            </button>
          )}
        </div>

        <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
          {coursesLoading ? (
            <div className="flex justify-center items-center py-10">
              <Loader2 className="animate-spin text-primary" size={20} />
            </div>
          ) : (
            courses.map(c => (
              <div 
                key={c.id}
                onClick={() => setSelectedCourse(c)}
                className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex justify-between items-center gap-3 ${selectedCourse?.id === c.id ? 'bg-primary/10 border-primary shadow-sm' : 'bg-card border-border hover:bg-muted/30'}`}
              >
                <div className="min-w-0 flex-1">
                  <span className={`text-[9px] uppercase font-bold tracking-wider block ${selectedCourse?.id === c.id ? 'text-primary font-extrabold' : 'text-muted-foreground'}`}>{c.category_name}</span>
                  <h4 className="font-extrabold text-sm truncate text-foreground">{c.title}</h4>
                </div>
                <ChevronRight size={14} className={`shrink-0 ${selectedCourse?.id === c.id ? 'text-primary' : 'text-muted-foreground'}`} />
              </div>
            ))
          )}
        </div>
      </div>

      {/* Right Column: Outline Builder */}
      <div className="flex-1 w-full space-y-6">
        {selectedCourse ? (
          <div className="space-y-6">
            <div className="bg-card border border-border p-6 rounded-2xl flex justify-between items-start gap-4">
              <div>
                <span className="text-[9px] px-2.5 py-1 rounded-xl bg-primary/10 border border-primary/20 text-primary font-bold uppercase tracking-wide">
                  {selectedCourse.category_name}
                </span>
                <h2 className="text-2xl font-extrabold mt-3">{selectedCourse.title}</h2>
                <p className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap">{selectedCourse.description}</p>
              </div>

              <div className="flex gap-2">
                {(user?.role === 'SUPER_ADMIN' || isRecordingsMode || (user as any)?.staff_profile?.is_mentor) && (
                  <>
                    <button onClick={() => openEditCourse(selectedCourse)} className="p-2 hover:bg-muted border border-border rounded-xl font-semibold flex items-center gap-1">
                      <Edit3 size={13} />
                      <span>Edit Track</span>
                    </button>
                    <button 
                      onClick={() => { if (window.confirm('Delete this track?')) deleteCourseMutation.mutate(selectedCourse.id); }}
                      className="p-2 hover:bg-destructive/10 border border-border hover:text-destructive rounded-xl"
                    >
                      <Trash2 size={13} />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Modules Outline */}
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-border pb-3">
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Layers size={16} className="text-primary" />
                  <span>{isRecordingsMode ? 'Recorded Sessions Builder' : 'Modules Outline Builder'}</span>
                </h3>
                <button 
                  onClick={() => { setModTitle(''); setEditingModule(null); setShowModModal(true); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground font-bold rounded-xl"
                >
                  <Plus size={12} />
                  <span>{isRecordingsMode ? 'Add Session Group' : 'Add Module'}</span>
                </button>
              </div>

              <div className="space-y-3">
                {modules.map(mod => {
                  const modLessons = lessons.filter(l => l.module === mod.id);
                  const isExpanded = expandedModuleId === mod.id;
                  const modQuiz = quizzes.find(q => q.module === mod.id);
                  const modAssign = assignments.find(a => a.module === mod.id);

                  return (
                    <div key={mod.id} className="rounded-2xl border border-border bg-card overflow-hidden">
                      <div 
                        onClick={() => setExpandedModuleId(isExpanded ? null : mod.id)}
                        className="p-4 flex items-center justify-between gap-4 cursor-pointer hover:bg-muted/10 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-1 bg-muted rounded">
                            {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </div>
                          <div>
                            <h4 className="font-bold text-sm text-foreground">{mod.title}</h4>
                            <span className="text-[10px] text-muted-foreground font-semibold">
                              {isRecordingsMode 
                                ? `${modLessons.length} ${modLessons.length === 1 ? 'recording' : 'recordings'}` 
                                : `${modLessons.length} lessons, ${modQuiz ? '1 quiz' : 'no quiz'}, ${modAssign ? '1 assignment' : 'no assignment'}`}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          <button onClick={() => { setEditingModule(mod); setModTitle(mod.title); setShowModModal(true); }} className="p-1 hover:bg-muted rounded text-muted-foreground hover:text-foreground"><Edit3 size={12} /></button>
                          <button onClick={() => { if (window.confirm('Delete module?')) deleteModuleMutation.mutate(mod.id); }} className="p-1 hover:bg-destructive/10 rounded text-muted-foreground hover:text-destructive"><Trash2 size={12} /></button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-border bg-muted/5 p-4 space-y-4 pl-8">
                          {/* Lessons sub list */}
                          <div className="space-y-2">
                            <div className="flex flex-wrap justify-between items-center gap-2">
                              <span className="font-bold text-muted-foreground block text-[10px] uppercase">
                                {isRecordingsMode ? 'Recorded Sessions List' : 'Lessons List'}
                              </span>
                              <div className="flex items-center gap-3">
                                <label
                                  className={`text-emerald-600 font-bold flex items-center gap-1 cursor-pointer hover:underline ${
                                    quickUploadingModuleId === mod.id ? 'opacity-60 pointer-events-none' : ''
                                  }`}
                                  title="Upload one or more video files directly to create lessons automatically"
                                >
                                  {quickUploadingModuleId === mod.id ? (
                                    <Loader2 size={11} className="animate-spin" />
                                  ) : (
                                    <Upload size={11} />
                                  )}
                                  <span>
                                    {quickUploadingModuleId === mod.id
                                      ? quickUploadText || 'Uploading...'
                                      : isRecordingsMode
                                      ? 'Upload Recording(s)'
                                      : 'Upload Lesson(s)'}
                                  </span>
                                  <input
                                    type="file"
                                    multiple
                                    accept="*/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      handleQuickModuleLessonUpload(mod.id, mod.title, e.target.files);
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                                <button onClick={() => openCreateLesson(mod.id)} className="text-primary font-bold flex items-center gap-0.5 hover:underline cursor-pointer">
                                  <Plus size={11} /> {isRecordingsMode ? 'Add Recording' : 'Add Lesson'}
                                </button>
                              </div>
                            </div>
                            <div className="space-y-2">
                              {modLessons.map(les => {
                                const videoUrl = les.video_url || les.cf_stream_id;
                                const hasVideo = !!videoUrl;
                                const isPlaying = previewVideoLesson?.id === les.id;

                                return (
                                  <div key={les.id} className="bg-card border border-border/80 rounded-xl overflow-hidden transition-all">
                                    <div className="p-3 flex items-center justify-between gap-4">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <Play size={12} className="text-primary shrink-0" />
                                        <span className="font-semibold truncate">{les.title}</span>
                                      </div>
                                      <div className="flex items-center gap-2 shrink-0">
                                        <label
                                          className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-muted hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors cursor-pointer ${
                                            rowUploadingLessonId === les.id ? 'opacity-60 pointer-events-none' : ''
                                          }`}
                                          title={hasVideo ? 'Replace lesson video' : 'Upload lesson video'}
                                        >
                                          {rowUploadingLessonId === les.id ? (
                                            <Loader2 size={11} className="animate-spin" />
                                          ) : (
                                            <Upload size={11} />
                                          )}
                                          <span className="hidden sm:inline">{hasVideo ? 'Replace Video' : 'Upload Video'}</span>
                                          <input
                                            type="file"
                                            accept="*/*"
                                            className="hidden"
                                            onChange={(e) => {
                                              handleQuickLessonRowVideoUpload(les, mod.title, e.target.files?.[0]);
                                              e.target.value = '';
                                            }}
                                          />
                                        </label>
                                        {hasVideo && (
                                          <button 
                                            onClick={() => setPreviewVideoLesson(isPlaying ? null : { id: les.id, title: les.title, url: videoUrl })}
                                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                              isPlaying 
                                                ? 'bg-cyan-500 text-white shadow-sm shadow-cyan-500/30' 
                                                : 'bg-primary/10 text-primary hover:bg-primary/20'
                                            }`}
                                            title="Preview uploaded lesson video"
                                          >
                                            <Video size={11} />
                                            <span>{isPlaying ? 'Hide Player' : 'Watch Video'}</span>
                                          </button>
                                        )}
                                        <button onClick={() => openEditLesson(les)} title="Edit lesson" className="p-1 text-muted-foreground hover:text-foreground hover:bg-muted rounded"><Edit3 size={11} /></button>
                                        <button onClick={() => { if (window.confirm('Delete lesson?')) deleteLessonMutation.mutate(les.id); }} title="Delete lesson" className="p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded"><Trash2 size={11} /></button>
                                      </div>
                                    </div>

                                    {/* Mini Video Preview Box */}
                                    {isPlaying && (
                                      <div className="border-t border-border bg-slate-950 p-3.5 space-y-2">
                                        <div className="flex items-center justify-between text-xs text-slate-300">
                                          <span className="font-bold flex items-center gap-1.5 text-cyan-400">
                                            <Video size={13} /> {les.title} (Video Preview)
                                          </span>
                                          <button 
                                            onClick={() => setPreviewVideoLesson(null)} 
                                            className="px-2 py-0.5 text-[10px] bg-slate-800 text-slate-300 hover:text-white rounded-md flex items-center gap-1"
                                          >
                                            <X size={11} /> Close Player
                                          </button>
                                        </div>
                                        <div className="relative aspect-video max-w-lg mx-auto rounded-xl overflow-hidden bg-black border border-cyan-500/30 shadow-2xl">
                                          <UniversalVideoPlayer src={videoUrl || ''} title={les.title} autoPlay={true} />
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                              {modLessons.length === 0 && <p className="italic text-muted-foreground">No lessons created in this module.</p>}
                            </div>
                          </div>

                          {!isRecordingsMode && (
                            <>
                              {/* Checkpoint Quiz */}
                              <div className="space-y-2 border-t border-border/50 pt-3">
                                <div className="flex justify-between items-center">
                                  <span className="font-bold text-muted-foreground block text-[10px] uppercase">Module Checkpoint Quiz</span>
                                  {!modQuiz && (
                                    <button onClick={() => loadQuizDetails(mod.id)} className="text-primary font-bold flex items-center gap-0.5 hover:underline">
                                      <Plus size={11} /> Create Quiz
                                    </button>
                                  )}
                                </div>
                                {modQuiz ? (
                                  <div className="p-3 bg-card border border-emerald-500/10 rounded-xl flex items-center justify-between gap-4 text-emerald-500">
                                    <div className="flex items-center gap-2">
                                      <HelpCircle size={12} />
                                      <span className="font-semibold">{modQuiz.title} ({modQuiz.passing_score}% Pass)</span>
                                    </div>
                                    <div className="flex gap-2">
                                      <button onClick={() => loadQuizDetails(mod.id)} className="text-muted-foreground hover:text-foreground"><Edit3 size={11} /></button>
                                    </div>
                                  </div>
                                ) : (
                                  <p className="italic text-muted-foreground">No quiz checkpoint scheduled.</p>
                                )}
                              </div>

                              {/* Assignments */}
                              <div className="space-y-2 border-t border-border/50 pt-3">
                                <div className="flex justify-between items-center">
                                  <span className="font-bold text-muted-foreground block text-[10px] uppercase">Homework Assignment</span>
                                  {!modAssign && (
                                    <button onClick={() => openCreateAssign(mod.id)} className="text-primary font-bold flex items-center gap-0.5 hover:underline">
                                      <Plus size={11} /> Create Assignment
                                    </button>
                                  )}
                                </div>
                                {modAssign ? (
                                  <div className="p-3 bg-card border border-border/80 rounded-xl flex items-center justify-between gap-4">
                                    <div className="flex items-center gap-2">
                                      <ClipboardList size={12} className="text-primary" />
                                      <span className="font-semibold">{modAssign.title}</span>
                                    </div>
                                    <div className="flex gap-2">
                                      <button onClick={() => openEditAssign(modAssign)} className="text-muted-foreground hover:text-foreground"><Edit3 size={11} /></button>
                                      <button onClick={() => { if (window.confirm('Delete assignment?')) deleteAssignmentMutation.mutate(modAssign.id); }} className="text-muted-foreground hover:text-destructive"><Trash2 size={11} /></button>
                                    </div>
                                  </div>
                                ) : (
                                  <p className="italic text-muted-foreground">No homework assignment checklist posted.</p>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                {modules.length === 0 && (
                  <div className="py-12 text-center text-muted-foreground border border-dashed border-border rounded-2xl bg-card">
                    No curriculum modules outline established yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="py-24 text-center text-muted-foreground bg-card border border-border rounded-2xl">
            Choose a training track course from the catalog drawer to design its layout.
          </div>
        )}
      </div>

      {/* Course Edit/Create Modal */}
      <AnimatePresence>
        {showCourseModal && (
          <div onClick={() => setShowCourseModal(false)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div onClick={(e) => e.stopPropagation()} initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
              className="bg-card border border-border w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center border-b border-border pb-3">
                <h3 className="font-bold text-sm">{selectedCourse ? 'Modify Course Layout' : 'Create Course Layout'}</h3>
                <button onClick={() => setShowCourseModal(false)}><X size={16} /></button>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); saveCourseMutation.mutate(); }} className="space-y-4">
                <div>
                  <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Course Title *</label>
                  <input type="text" value={courseTitle} onChange={(e) => setCourseTitle(e.target.value)} required placeholder="e.g. Python for Beginners" className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl outline-none" />
                </div>

                <div>
                  <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Course Briefing / Description *</label>
                  <textarea value={courseDesc} onChange={(e) => setCourseDesc(e.target.value)} required rows={3} placeholder="Brief overview of this course/track..." className="w-full p-3 bg-muted/40 border border-border rounded-xl outline-none resize-none" />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] text-muted-foreground uppercase font-bold">{isRecordingsMode ? 'Live Class Banner / Thumbnail' : 'Course Banner / Thumbnail Image'}</label>
                  <DragDropUploader
                    value={courseThumb}
                    onChange={(url) => setCourseThumb(url)}
                    accept="image/*"
                    courseName={courseTitle}
                    folder={isRecordingsMode ? `live_recordings/${courseTitle || 'live_classes'}/images` : (courseTitle ? `courses/${courseTitle}/images` : 'courses/images')}
                    label={isRecordingsMode ? 'Upload Live Class Banner' : 'Upload Course Banner'}
                    helperText="Drag & drop banner image, or click to browse"
                    fileTypeLabel="PNG, JPG, WebP • Unlimited size"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Instructor Name</label>
                    <input type="text" value={instructorName} onChange={(e) => setInstructorName(e.target.value)} placeholder="e.g. John Doe" className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl outline-none" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Instructor Role</label>
                    <input type="text" value={instructorRole} onChange={(e) => setInstructorRole(e.target.value)} placeholder="e.g. Senior Developer" className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl outline-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Catalog Status</label>
                  <select value={courseStatus} onChange={(e) => setCourseStatus(e.target.value as any)} className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl outline-none">
                    <option value="DRAFT">Draft Mode</option>
                    <option value="PUBLISHED">Published Catalog</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Pre-requisites</label>
                  <input type="text" value={courseReqs} onChange={(e) => setCourseReqs(e.target.value)} placeholder="e.g. Basic programming knowledge" className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl outline-none" />
                </div>
                <button type="submit" disabled={saveCourseMutation.isPending} className="w-full py-2.5 bg-primary text-primary-foreground font-bold rounded-xl">Save Track Configuration</button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Module Edit/Create Modal */}
      <AnimatePresence>
        {showModModal && (
          <div onClick={() => setShowModModal(false)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div onClick={(e) => e.stopPropagation()} initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
              className="bg-card border border-border w-full max-w-sm rounded-2xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex justify-between items-center border-b border-border pb-3">
                <h3 className="font-bold text-sm">{editingModule ? 'Modify Module Title' : 'New Outline Module'}</h3>
                <button onClick={() => setShowModModal(false)}><X size={16} /></button>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); if (selectedCourse) saveModuleMutation.mutate({ title: modTitle, courseId: selectedCourse.id, editingModuleId: editingModule?.id, isEdit: !!editingModule }); }} className="space-y-4">
                <div>
                  <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Module Title *</label>
                  <input type="text" value={modTitle} onChange={(e) => setModTitle(e.target.value)} required placeholder="e.g. Introduction to Python" className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl outline-none" />
                </div>
                <button type="submit" disabled={saveModuleMutation.isPending} className="w-full py-2.5 bg-primary text-primary-foreground font-bold rounded-xl">Save Module</button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Lesson Edit/Create Modal */}
      <AnimatePresence>
        {showLesModal && (
          <div onClick={() => setShowLesModal(false)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div onClick={(e) => e.stopPropagation()} initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
              className="bg-card border border-border w-full max-w-2xl rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center border-b border-border pb-3">
                <h3 className="font-bold text-sm">{editingLesson ? (isRecordingsMode ? 'Edit Recording Session' : 'Edit Lesson Parameters') : (isRecordingsMode ? 'Add Recording Session' : 'Add Module Lesson')}</h3>
                <button onClick={() => setShowLesModal(false)}><X size={16} /></button>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); saveLessonMutation.mutate(); }} className="space-y-4">
                <div>
                  <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">{isRecordingsMode ? 'Session Title *' : 'Lesson Name *'}</label>
                  <input 
                    type="text" 
                    value={lesTitle} 
                    onChange={(e) => setLesTitle(e.target.value)} 
                    required 
                    placeholder="Auto-fills from uploaded video or type manually" 
                    className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl outline-none" 
                  />
                </div>
                
                {/* Drag and Drop Video */}
                <div className="space-y-2">
                  <DragDropUploader
                    value={lesVideoUrl}
                    accept="*/*"
                    courseName={selectedCourse?.title}
                    moduleName={currentModName}
                    lessonName={lesTitle}
                    folder={isRecordingsMode ? `live_recordings/${selectedCourse?.title || 'live_classes'}` : undefined}
                    label={isRecordingsMode ? 'Recorded Session Video *' : 'Lesson Video'}
                    helperText={isRecordingsMode ? 'Drag & drop any recorded session video file, or click to browse' : 'Drag & drop any lesson video file, or click to browse'}
                    fileTypeLabel="All video formats supported (.mp4, .mkv, .mov, .webm, .avi, etc.) • Unlimited size"
                    showPreview={false}
                    onUploadingChange={setIsLessonMediaUploading}
                    onFileSelect={(file) => {
                      const autoName = formatLessonTitleFromFilename(file.name);
                      if (autoName && (!lesTitle.trim() || lesTitle === autoFilledLessonTitle)) {
                        setLesTitle(autoName);
                        setAutoFilledLessonTitle(autoName);
                      }
                    }}
                    onChange={(url, fileData) => {
                      setLesVideoUrl(url);
                      if (fileData?.name) {
                        const autoName = formatLessonTitleFromFilename(fileData.name);
                        if (autoName && (!lesTitle.trim() || lesTitle === autoFilledLessonTitle)) {
                          setLesTitle(autoName);
                          setAutoFilledLessonTitle(autoName);
                        }
                      }
                    }}
                  />
                  {lesVideoUrl && (
                    <div className="rounded-2xl bg-card border border-border p-3.5 space-y-2.5 shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                          <Play size={12} className="text-primary fill-primary" /> {isRecordingsMode ? 'Recorded Session Preview' : 'Video Live Preview'}
                        </span>
                        <span className="text-[10px] text-emerald-500 font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                          {isRecordingsMode ? 'HD Session Video Ready' : 'HD Video Stream Ready'}
                        </span>
                      </div>
                      <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-border/50">
                        <UniversalVideoPlayer src={lesVideoUrl} title={lesTitle || 'Lesson Video'} />
                      </div>
                    </div>
                  )}
                </div>

                {/* Slides / Documents */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <DragDropUploader
                      value={lesPdf}
                      onChange={(url) => setLesPdf(url)}
                      onUploadingChange={setIsLessonMediaUploading}
                      accept="*/*"
                      courseName={selectedCourse?.title}
                      moduleName={currentModName}
                      lessonName={lesTitle}
                      label={isRecordingsMode ? 'Session Slides / Notes / Files (Optional)' : 'Lesson Slides / PPT / Files (Optional)'}
                      helperText="Drag & drop slides, PDF, PPT, docs, or any file"
                      fileTypeLabel="Any file format supported (PDF, PPT, PPTX, DOCX, etc.) • Unlimited size"
                    />
                  </div>
                  <div>
                    <DragDropUploader
                      value={lesZip}
                      onChange={(url) => setLesZip(url)}
                      onUploadingChange={setIsLessonMediaUploading}
                      accept="*/*"
                      courseName={selectedCourse?.title}
                      moduleName={currentModName}
                      lessonName={lesTitle}
                      label={isRecordingsMode ? 'Session Code / Resources (Optional)' : 'Project Starter / Extra Resources (Optional)'}
                      helperText="Drag & drop archive or resource file"
                      fileTypeLabel="Any archive or file format supported • Unlimited size"
                    />
                  </div>
                </div>

                <button 
                  type="submit" 
                  disabled={saveLessonMutation.isPending || isLessonMediaUploading} 
                  className="w-full py-2.5 bg-primary text-primary-foreground font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-primary/10 hover:brightness-105 transition-all disabled:opacity-60"
                >
                  {(saveLessonMutation.isPending || isLessonMediaUploading) && <Loader2 size={14} className="animate-spin" />}
                  <span>
                    {isLessonMediaUploading
                      ? 'Uploading file(s)... please wait'
                      : saveLessonMutation.isPending
                      ? 'Saving...'
                      : isRecordingsMode
                      ? editingLesson
                        ? 'Save Recording Session'
                        : 'Add Recording Session'
                      : editingLesson
                      ? 'Update Lesson'
                      : 'Save Lesson'}
                  </span>
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Assignment Edit/Create Modal */}
      <AnimatePresence>
        {showAssignModal && (
          <div onClick={() => setShowAssignModal(false)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div onClick={(e) => e.stopPropagation()} initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
              className="bg-card border border-border w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center border-b border-border pb-3">
                <h3 className="font-bold text-sm">{editingAssignment ? 'Modify Homework details' : 'Post Homework Assignment'}</h3>
                <button onClick={() => setShowAssignModal(false)}><X size={16} /></button>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); saveAssignmentMutation.mutate(); }} className="space-y-4">
                <div>
                  <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Assignment Title *</label>
                  <input type="text" value={assignTitle} onChange={(e) => setAssignTitle(e.target.value)} required placeholder="e.g. Week 1 Practice Assignment" className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Guidelines / Rubrics Instructions *</label>
                  <textarea value={assignDesc} onChange={(e) => setAssignDesc(e.target.value)} required rows={4} placeholder="Describe the task, instructions, and expected outcome..." className="w-full p-3 bg-muted/40 border border-border rounded-xl outline-none resize-none" />
                </div>
                <div>
                  <DragDropUploader
                    value={assignFileUrl}
                    onChange={(url) => setAssignFileUrl(url)}
                    accept="*/*"
                    courseName={selectedCourse?.title}
                    folder={selectedCourse?.title ? `courses/${selectedCourse.title}/assignments` : 'courses/assignments'}
                    label="Guideline file attachment (Optional)"
                    helperText="Drag & drop guidelines, starter zip, or document"
                    fileTypeLabel="PDF, DOCX, ZIP & any file • Unlimited size"
                  />
                </div>
                <button type="submit" disabled={saveAssignmentMutation.isPending} className="w-full py-2.5 bg-primary text-primary-foreground font-bold rounded-xl flex items-center justify-center gap-2">
                  {saveAssignmentMutation.isPending && <Loader2 size={14} className="animate-spin" />}
                  <span>Save Homework Task</span>
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Quiz Checkpoint Modal */}
      <AnimatePresence>
        {showQuizModal && (
          <div onClick={() => setShowQuizModal(false)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              onClick={(e) => e.stopPropagation()} 
              initial={{ scale: 0.97, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }} 
              exit={{ scale: 0.97, opacity: 0 }}
              className="bg-card border border-border w-full max-w-5xl rounded-2xl p-5 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
            >
              {/* Header */}
              <div className="flex justify-between items-center border-b border-border pb-3">
                <div>
                  <h3 className="font-bold text-base text-foreground">Quiz Checkpoint Designer</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Module: <span className="font-semibold text-foreground">{modules.find(m => m.id === quizModuleId)?.title || 'Selected Module'}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {activeQuiz && (
                    <button 
                      type="button" 
                      onClick={handleDeleteQuiz} 
                      className="text-xs text-destructive font-semibold hover:underline cursor-pointer mr-2"
                    >
                      Delete Quiz
                    </button>
                  )}
                  <button 
                    type="button" 
                    onClick={() => setShowQuizModal(false)}
                    className="p-1 hover:bg-muted text-muted-foreground hover:text-foreground rounded-lg transition-colors cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Section 1: Basic Parameters & Pass Target (Clean, Spacious) */}
              <div className="p-3.5 bg-muted/15 border border-border rounded-xl space-y-3">
                <div className="grid gap-3 sm:grid-cols-12 items-center">
                  <div className="sm:col-span-6">
                    <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Quiz Title</label>
                    <input 
                      type="text" 
                      value={quizTitle} 
                      onChange={(e) => setQuizTitle(e.target.value)} 
                      placeholder="e.g. Module Knowledge Checkpoint"
                      className="w-full h-8 px-2.5 bg-card border border-border rounded-lg text-xs font-semibold outline-none focus:border-primary" 
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Timer (Mins)</label>
                    <input 
                      type="number" 
                      min={1}
                      value={timerMinutes} 
                      onChange={(e) => setTimerMinutes(e.target.value === '' ? '' as any : Number(e.target.value))} 
                      onBlur={() => { if (timerMinutes === '' || isNaN(Number(timerMinutes))) setTimerMinutes(15); }}
                      className="w-full h-8 px-2.5 bg-card border border-border rounded-lg font-mono font-bold text-xs outline-none focus:border-primary" 
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Retries Limit</label>
                    <input 
                      type="number" 
                      min={1}
                      value={maxRetries} 
                      onChange={(e) => setMaxRetries(e.target.value === '' ? '' as any : Number(e.target.value))} 
                      onBlur={() => { if (maxRetries === '' || isNaN(Number(maxRetries))) setMaxRetries(10); }}
                      className="w-full h-8 px-2.5 bg-card border border-border rounded-lg font-mono font-bold text-xs outline-none focus:border-primary" 
                    />
                  </div>

                  <div className="sm:col-span-2 pt-4 flex items-center gap-1.5">
                    <input 
                      type="checkbox" 
                      id="rand" 
                      checked={randomizeQuestions} 
                      onChange={(e) => setRandomizeQuestions(e.target.checked)} 
                      className="h-4 w-4 accent-primary cursor-pointer" 
                    />
                    <label htmlFor="rand" className="font-bold text-[11px] text-muted-foreground cursor-pointer select-none">
                      Shuffle
                    </label>
                  </div>
                </div>

                {/* Pass Target Presets */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/40 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase">Pass Target:</span>
                    <span className="font-bold text-foreground">
                      Require <span className="text-primary font-extrabold">{minCorrectInput}</span> of <span className="font-extrabold">{questions.length}</span> correct ({passingScore}%)
                    </span>
                  </div>

                  {questions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {Array.from({ length: questions.length + 1 }, (_, idx) => {
                        const count = idx;
                        const pct = Math.round((count / questions.length) * 100);
                        const isCurrent = Number(minCorrectInput) === count;
                        return (
                          <button
                            key={count}
                            type="button"
                            onClick={() => {
                              setMinCorrectInput(count);
                              setPassingScore(pct);
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                              isCurrent 
                                ? 'bg-primary text-primary-foreground shadow-xs' 
                                : 'bg-card border border-border hover:border-primary text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            {count}/{questions.length} ({pct}%)
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Section 2: AI Question Generator with Source Tabs (Clean, Spacious, Flexible) */}
              <div className="p-3.5 bg-muted/20 border border-border rounded-xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles size={16} className="text-primary shrink-0" />
                    <div>
                      <h4 className="font-bold text-xs text-foreground">AI Question Generator</h4>
                      <p className="text-[11px] text-muted-foreground">
                        Generate questions automatically from module lessons or analyze an uploaded presentation.
                      </p>
                    </div>
                  </div>

                  {/* Mode Selector Tabs */}
                  <div className="inline-flex p-1 bg-card border border-border rounded-lg text-xs shrink-0">
                    <button
                      type="button"
                      onClick={() => setAiGenMode('module')}
                      className={`px-3 py-1 font-bold rounded-md transition-all cursor-pointer ${
                        aiGenMode === 'module'
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      From Topic / Syllabus
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiGenMode('ppt')}
                      className={`px-3 py-1 font-bold rounded-md transition-all cursor-pointer ${
                        aiGenMode === 'ppt'
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      From Uploaded PPT / PDF
                    </button>
                  </div>
                </div>

                {/* Mode Context Input */}
                {aiGenMode === 'ppt' ? (
                  <div>
                    {!pptFile ? (
                      <label className="flex flex-col items-center justify-center p-4 border border-dashed border-border hover:border-primary/50 bg-card rounded-xl cursor-pointer transition-colors group">
                        <Upload size={20} className="text-muted-foreground group-hover:text-primary transition-colors mb-1.5" />
                        <span className="text-xs font-bold text-foreground">Click to upload PPT, PPTX, or PDF lecture slides</span>
                        <span className="text-[10px] text-muted-foreground mt-0.5">AI will parse slides and generate questions directly from presentation content</span>
                        <input
                          type="file"
                          accept=".pptx,.ppt,.pdf,.docx,.txt"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) setPptFile(f);
                          }}
                          className="hidden"
                        />
                      </label>
                    ) : (
                      <div className="flex items-center justify-between p-2.5 bg-card border border-border rounded-xl">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText size={18} className="text-primary shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-foreground truncate">{pptFile.name}</p>
                            <p className="text-[10px] text-muted-foreground">{(pptFile.size / (1024 * 1024)).toFixed(2)} MB • Ready for slide analysis</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPptFile(null)}
                          className="p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors cursor-pointer"
                          title="Remove file"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <input
                      type="text"
                      value={customFocusTopic}
                      onChange={(e) => setCustomFocusTopic(e.target.value)}
                      placeholder="Enter specific topic to generate questions (e.g. Pandas DataFrame, React Hooks, SQL Joins)..."
                      className="w-full h-8 px-3 bg-card border border-border rounded-lg text-xs font-medium outline-none focus:border-primary"
                    />
                  </div>
                )}

                {/* Generator Controls (Custom Count, Level, Action Button) */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-border/40">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <label className="text-[10px] uppercase font-bold text-muted-foreground">Questions Count:</label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={aiCount}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setAiCount(isNaN(val) ? 5 : Math.max(1, Math.min(50, val)));
                        }}
                        className="w-14 h-8 px-2 text-center bg-card border border-border rounded-lg text-xs font-mono font-bold outline-none focus:border-primary"
                        title="Enter any number of questions"
                      />
                      <div className="flex items-center gap-1">
                        {[3, 5, 10, 15].map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => setAiCount(cnt)}
                            className={`px-2 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                              aiCount === cnt
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-card border border-border hover:border-primary text-muted-foreground'
                            }`}
                          >
                            {cnt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <label className="text-[10px] uppercase font-bold text-muted-foreground">Difficulty:</label>
                      <select
                        value={aiDifficulty}
                        onChange={(e) => setAiDifficulty(e.target.value as any)}
                        className="h-8 px-2 bg-card border border-border rounded-lg text-xs font-bold outline-none"
                      >
                        <option value="Beginner">Beginner</option>
                        <option value="Intermediate">Intermediate</option>
                        <option value="Advanced">Advanced</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAiGenerateQuestions}
                    disabled={isAiGenerating || (aiGenMode === 'ppt' && !pptFile)}
                    className="h-8 px-4 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs rounded-lg flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isAiGenerating ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        <span>{aiGenMode === 'ppt' ? 'Analyzing Slides & Generating...' : 'Generating Questions...'}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={13} />
                        <span>Generate with AI</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Section 3: Questions Builder & Questions Database */}
              <div className="grid gap-4 sm:grid-cols-12 pt-1">
                {/* Left 5 Cols: Add / Edit Question Form */}
                <div className="sm:col-span-5 space-y-3 bg-muted/20 p-3.5 border border-border rounded-xl flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-border pb-1.5">
                      <h5 className="font-bold text-xs uppercase text-foreground flex items-center gap-1.5">
                        {editingQuestionIndex !== null ? (
                          <>
                            <Edit3 size={13} className="text-primary" />
                            <span>Edit Question #{editingQuestionIndex + 1}</span>
                          </>
                        ) : (
                          <>
                            <PlusCircle size={13} className="text-primary" />
                            <span>Add Question</span>
                          </>
                        )}
                      </h5>
                      {editingQuestionIndex !== null && (
                        <button
                          type="button"
                          onClick={handleCancelEditQuestion}
                          className="text-[10px] font-bold text-muted-foreground hover:text-foreground hover:underline cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>

                    <div>
                      <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">
                        Question Prompt *
                      </label>
                      <textarea
                        rows={2}
                        value={qText}
                        onChange={(e) => setQText(e.target.value)}
                        placeholder="Enter question prompt..."
                        className="w-full p-2 bg-card border border-border rounded-lg text-xs font-semibold outline-none focus:border-primary resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">
                        Question Type
                      </label>
                      <select 
                        value={qType} 
                        onChange={(e) => setQType(e.target.value as any)} 
                        className="w-full h-8 px-2 bg-card border border-border rounded-lg text-xs font-semibold"
                      >
                        <option value="MCQ">Multiple Choice</option>
                        <option value="TF">True / False</option>
                        <option value="MSQ">Multiple Select</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[10px] text-muted-foreground uppercase font-bold">
                        {qType === 'TF' ? 'Select Correct Answer *' : 'Configure Options & Mark Correct *'}
                      </label>

                      {qType === 'TF' ? (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setTfCorrectVal('True')}
                            className={`py-1.5 text-center rounded-lg font-bold border transition-all text-xs cursor-pointer ${
                              tfCorrectVal === 'True'
                                ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 shadow-sm'
                                : 'border-border bg-card text-muted-foreground hover:bg-muted/5'
                            }`}
                          >
                            True
                          </button>
                          <button
                            type="button"
                            onClick={() => setTfCorrectVal('False')}
                            className={`py-1.5 text-center rounded-lg font-bold border transition-all text-xs cursor-pointer ${
                              tfCorrectVal === 'False'
                                ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 shadow-sm'
                                : 'border-border bg-card text-muted-foreground hover:bg-muted/5'
                            }`}
                          >
                            False
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-[190px] overflow-y-auto pr-1">
                          {customOptions.map((opt, idx) => {
                            const isCorrect = qType === 'MCQ' ? mcqCorrectIdx === idx : msqCorrectFlags[idx];
                            return (
                              <div key={idx} className="flex items-center gap-2">
                                <div className="shrink-0 flex items-center justify-center">
                                  {qType === 'MCQ' ? (
                                    <input 
                                      type="radio" 
                                      name="mcqCorrectInlineCourse" 
                                      checked={mcqCorrectIdx === idx} 
                                      onChange={() => setMcqCorrectIdx(idx)} 
                                      title="Mark as correct answer"
                                      className="h-4 w-4 accent-emerald-600 cursor-pointer"
                                    />
                                  ) : (
                                    <input 
                                      type="checkbox" 
                                      checked={msqCorrectFlags[idx] || false} 
                                      onChange={(e) => {
                                        const copy = [...msqCorrectFlags];
                                        copy[idx] = e.target.checked;
                                        setMsqCorrectFlags(copy);
                                      }} 
                                      title="Mark as correct answer"
                                      className="h-4 w-4 accent-emerald-600 cursor-pointer"
                                    />
                                  )}
                                </div>
                                
                                <input 
                                  type="text" 
                                  value={opt} 
                                  onChange={(e) => {
                                    const copy = [...customOptions];
                                    copy[idx] = e.target.value;
                                    setCustomOptions(copy);
                                  }} 
                                  placeholder={`Option ${String.fromCharCode(65 + idx)}`} 
                                  className={`flex-1 min-w-0 h-8 px-2 bg-card border rounded-lg text-xs font-semibold outline-none transition-all ${
                                    isCorrect 
                                      ? 'border-emerald-500 bg-emerald-500/5 ring-1 ring-emerald-500/20 text-foreground font-bold' 
                                      : 'border-border focus:border-primary text-foreground'
                                  }`}
                                />
                                
                                {customOptions.length > 2 && (
                                  <button 
                                    type="button" 
                                    onClick={() => {
                                      setCustomOptions(customOptions.filter((_, i) => i !== idx));
                                      setMsqCorrectFlags(msqCorrectFlags.filter((_, i) => i !== idx));
                                      if (mcqCorrectIdx >= customOptions.length - 1) {
                                        setMcqCorrectIdx(Math.max(0, customOptions.length - 2));
                                      }
                                    }} 
                                    className="p-1 hover:bg-destructive/10 hover:text-destructive rounded-lg text-muted-foreground cursor-pointer"
                                    title="Remove Option"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                          
                          <button 
                            type="button" 
                            onClick={() => {
                              setCustomOptions([...customOptions, '']);
                              setMsqCorrectFlags([...msqCorrectFlags, false]);
                            }} 
                            className="text-[10px] text-primary hover:underline font-bold flex items-center gap-1 mt-1 cursor-pointer"
                          >
                            <Plus size={10} /> Add Option
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-2">
                    <button 
                      type="button"
                      onClick={handleSaveOrUpdateQuestion} 
                      className="w-full py-2 bg-primary hover:bg-primary/95 text-primary-foreground font-bold rounded-lg flex items-center justify-center gap-1.5 shadow-sm text-xs cursor-pointer transition-all"
                    >
                      {editingQuestionIndex !== null ? (
                        <>
                          <Check size={13} />
                          <span>Update Question #{editingQuestionIndex + 1}</span>
                        </>
                      ) : (
                        <>
                          <PlusCircle size={13} />
                          <span>Push Question</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Right 7 Cols: Questions Database List */}
                <div className="sm:col-span-7 space-y-2.5 flex flex-col">
                  <div className="flex items-center justify-between border-b border-border pb-1.5">
                    <h5 className="font-bold text-xs uppercase text-muted-foreground">
                      Questions Database ({questions.length})
                    </h5>
                    <span className="text-[10px] text-muted-foreground">
                      Click Edit to modify or Delete to remove
                    </span>
                  </div>

                  <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1 flex-1">
                    {questions.map((q, i) => {
                      const isEditingThis = editingQuestionIndex === i;
                      return (
                        <div 
                          key={q.id || i} 
                          className={`p-3 bg-card border rounded-xl flex flex-col gap-2 transition-all shadow-2xs ${
                            isEditingThis 
                              ? 'border-primary bg-primary/5 ring-1 ring-primary/30' 
                              : 'border-border hover:border-border/80'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-0.5 flex-1 min-w-0">
                              <span className="font-mono text-[9px] text-muted-foreground font-bold">
                                #{i + 1} [{q.question_type || 'MCQ'}]
                              </span>
                              <p className="font-bold text-xs text-foreground/90 leading-snug">
                                {q.question_text}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button 
                                type="button" 
                                onClick={() => handleStartEditQuestion(i)} 
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                  isEditingThis 
                                    ? 'bg-primary text-primary-foreground' 
                                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                }`}
                                title="Edit Question"
                              >
                                <Edit3 size={12} />
                              </button>
                              <button 
                                type="button" 
                                onClick={() => handleDeleteQuestion(i)} 
                                className="p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive rounded-lg transition-colors cursor-pointer"
                                title="Delete Question"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>

                          {q.options && q.options.length > 0 && (
                            <div className="grid grid-cols-2 gap-1 pt-0.5">
                              {q.options.map((opt: string, oIdx: number) => {
                                const isCorrect = (q.correct_answer || '')
                                  .toLowerCase()
                                  .split(',')
                                  .map((s: string) => s.trim())
                                  .includes(opt.toLowerCase());
                                return (
                                  <div
                                    key={oIdx}
                                    className={`px-2 py-0.5 rounded text-[10px] font-medium border flex items-center gap-1 ${
                                      isCorrect
                                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold'
                                        : 'bg-muted/30 border-border/50 text-muted-foreground'
                                    }`}
                                  >
                                    <span className="font-mono text-[9px] uppercase opacity-70">
                                      {String.fromCharCode(65 + oIdx)}.
                                    </span>
                                    <span className="truncate flex-1">{opt}</span>
                                    {isCorrect && (
                                      <Check size={10} className="text-emerald-600 shrink-0" />
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {q.explanation && (
                            <p className="text-[10px] text-muted-foreground bg-muted/20 p-1.5 rounded italic">
                              Explanation: {q.explanation}
                            </p>
                          )}
                        </div>
                      );
                    })}

                    {questions.length === 0 && (
                      <div className="py-12 text-center text-muted-foreground bg-muted/10 border border-dashed border-border rounded-xl">
                        <p className="text-xs font-semibold">No questions in this checkpoint quiz.</p>
                        <p className="text-[11px] text-muted-foreground mt-1">
                          Use the AI Question Generator above or enter manual questions on the left.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Footer Action Bar */}
              <div className="flex items-center justify-between border-t border-border pt-3 mt-2">
                <span className="text-xs text-muted-foreground">
                  <span className="font-bold text-foreground">{questions.length} questions</span> configured
                </span>
                <div className="flex items-center gap-2">
                  <button 
                    type="button" 
                    onClick={() => setShowQuizModal(false)}
                    className="px-4 py-2 bg-muted hover:bg-muted/80 text-foreground font-bold rounded-lg text-xs transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                  <button 
                    type="button" 
                    onClick={handleSaveQuizSettings} 
                    className="px-5 py-2 bg-primary hover:bg-primary/95 text-primary-foreground font-bold rounded-lg text-xs shadow transition-all cursor-pointer"
                  >
                    Save Quiz Parameters
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
export default CoursesTab;

