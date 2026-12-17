import React, { useState, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api';
import { uploadFileToCloud } from '../../../utils/uploadHelper';
import toast from 'react-hot-toast';
import { 
  HelpCircle, Upload, Download, Trash2, 
  FileText, Award, BookOpen, Bookmark, Edit3,
  ClipboardList, Loader2, X, AlertCircle, Layers, CheckCircle2,
  Bot, Lightbulb, Lock, Play, Clock, Star, Sparkles, RotateCcw, Trophy, Paperclip, ArrowRight
} from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { HadescoreAITutorCore } from '../../../components/HadescoreAITutorCore';
import { UniversalVideoPlayer } from '../../../components/UniversalVideoPlayer';
import { downloadFileDirectly } from '../../../utils/downloadHelper';
import { formatDisplayDateTime } from '../../../utils/dateTimeUtils';
import { TimestampedNotesPanel } from '../../../components/course/TimestampedNotesPanel';
import { CourseCompletionModal } from '../../../components/course/CourseCompletionModal';
import { CourseReviewModal } from '../../../components/course/CourseReviewModal';

interface Course {
  id: number;
  title: string;
  description: string;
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
  thumbnail?: string;
  video_url?: string;
  cf_stream_id?: string;
  video_status?: string;
  pdf_ppt_url?: string;
  zip_source_url?: string;
  external_links?: string[];
  additional_notes?: string;
  faqs?: { q: string; a: string }[];
  estimated_duration?: number;
  order?: number;
  locked?: boolean;
  completed?: boolean;
  resume_time?: number;
}

interface Quiz {
  id: number;
  module: number;
  title: string;
  passing_score: number;
  max_retries?: number;
  questions: { id: number; question_text: string; question_type: string; options: string[] }[];
}

interface Assignment {
  id: number;
  module: number;
  category: number;
  title: string;
  description: string;
  file_attachment?: string;
  due_date?: string;
}

interface CoursePlayerProps {
  course: Course;
  onBack: () => void;
  onOpenAITutor: (lessonId: number | null, courseId: number) => void;
}

export const CoursePlayer: React.FC<CoursePlayerProps> = ({ course, onBack, onOpenAITutor }) => {
  const queryClient = useQueryClient();
  const videoRef = useRef<HTMLVideoElement>(null);
  const maxTimeWatchedRef = useRef(0);

  const authUser = useSelector((state: RootState) => state.auth.user);
  const storedUser = localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user') || '{}') : null;
  const userObj = authUser || storedUser;

  const isLiveStudent = 
    userObj?.student_type === 'LIVE_CLASS' ||
    userObj?.student_type === 'BOTH' ||
    userObj?.student_profile?.student_type === 'LIVE_CLASS' ||
    userObj?.student_profile?.student_type === 'BOTH' ||
    (course as any)?.is_mentoring_track === true;

  // States
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(null);

  useEffect(() => {
    if (activeLesson) {
      if (activeLesson.completed || isLiveStudent) {
        maxTimeWatchedRef.current = 999999;
      } else {
        maxTimeWatchedRef.current = activeLesson.resume_time || 0;
      }
    }
  }, [activeLesson, isLiveStudent]);
  
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [quizResult, setQuizResult] = useState<any>(null);
  const [quizTimeLeft, setQuizTimeLeft] = useState<number | null>(null);
  const [forceRetakeQuizId, setForceRetakeQuizId] = useState<number | null>(null);

  const [fileUrl, setFileUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [submittingFile, setSubmittingFile] = useState(false);

  const [activeTab, setActiveTab] = useState<'content' | 'study-notes' | 'bookmarks'>('content');
  const [rightPanelTab, setRightPanelTab] = useState<'playlist' | 'ai-tutor'>('playlist');
  const [playbackSpeed, setPlaybackSpeed] = useState(1);

  const [videoProgress, setVideoProgress] = useState(0);
  const [videoDuration, setVideoDuration] = useState(100);

  const [newBookmarkNote, setNewBookmarkNote] = useState('');
  const [newNoteText, setNewNoteText] = useState('');

  // Course Completion & Rating Modals
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);

  // Auto-Play Next Lesson State & Countdown
  const [autoPlayNext, setAutoPlayNext] = useState<boolean>(() => {
    return localStorage.getItem('hadescore_autoplay_next') !== 'false';
  });
  const [autoPlayCountdown, setAutoPlayCountdown] = useState<number | null>(null);
  const [autoPlayNextItem, setAutoPlayNextItem] = useState<{ type: string; title: string; item: any } | null>(null);

  // Inline AI Tutor State
  const [aiMessages, setAiMessages] = useState<{ id: string; sender: 'student' | 'ai'; text: string; timestamp: string }[]>([
    {
      id: 'init-1',
      sender: 'ai',
      text: 'Hello! I am your **Hadescore AI Tutor**. I am directly connected to this video lesson context. Ask me questions or tap a quick action below to summarize, test yourself, or build flashcards!',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [aiInput, setAiInput] = useState('');
  const [copiedAiId, setCopiedAiId] = useState<string | null>(null);

  // 1. Fetch Course Modules
  const { data: modules = [] } = useQuery<Module[]>({
    queryKey: ['modules', course.id],
    refetchInterval: 60000,
    queryFn: async () => {
      const res = await api.get(`modules/?course=${course.id}`);
      return res.data;
    }
  });

  // 2. Fetch Lessons
  const { data: lessons = [], refetch: refetchLessons } = useQuery<Lesson[]>({
    queryKey: ['lessons', course.id],
    refetchInterval: 60000,
    queryFn: async () => {
      const res = await api.get(`lessons/?course=${course.id}`);
      return res.data;
    }
  });

  // 3. Fetch Quizzes
  const { data: courseQuizzes = [] } = useQuery<Quiz[]>({
    queryKey: ['quizzes', course.id],
    refetchInterval: 60000,
    queryFn: async () => {
      const res = await api.get(`quizzes/list/?course=${course.id}`);
      return res.data;
    }
  });

  // 4. Fetch Quiz Attempts
  const { data: quizAttempts = [], refetch: refetchAttempts } = useQuery<any[]>({
    queryKey: ['quiz-attempts'],
    queryFn: async () => {
      const res = await api.get('quizzes/attempts/');
      return res.data;
    }
  });

  // 5. Fetch Assignments
  const { data: assignments = [] } = useQuery<Assignment[]>({
    queryKey: ['assignments', course.id],
    refetchInterval: 60000,
    queryFn: async () => {
      const res = await api.get(`assignments/list/?course=${course.id}`);
      return res.data;
    }
  });

  // 6. Fetch Submissions
  const { data: submissions = [], refetch: refetchSubmissions } = useQuery<any[]>({
    queryKey: ['submissions'],
    queryFn: async () => {
      const res = await api.get('assignments/submissions/');
      return res.data;
    }
  });

  // 7. Fetch Lesson Bookmarks
  const { data: bookmarks = [], refetch: refetchBookmarks } = useQuery<any[]>({
    queryKey: ['bookmarks', activeLesson?.id],
    enabled: !!activeLesson,
    queryFn: async () => {
      const res = await api.get(`lessons/bookmarks/?lesson=${activeLesson?.id}`);
      return res.data;
    }
  });

  // 8. Fetch Lesson Study Notes
  const { data: notesList = [], refetch: refetchNotes } = useQuery<any[]>({
    queryKey: ['lesson-notes', activeLesson?.id],
    enabled: !!activeLesson,
    queryFn: async () => {
      const res = await api.get(`lessons/notes/?lesson=${activeLesson?.id}`);
      return res.data;
    }
  });

  // 9. Fetch Certificates
  const { data: userCerts = [] } = useQuery<any[]>({
    queryKey: ['certificates'],
    queryFn: async () => {
      const res = await api.get('certificates/');
      return res.data;
    }
  });

  const currentCourseCert = (userCerts || []).find((c: any) => Number(c.course ?? c.course_id) === Number(course.id));
  const currentCertCode = currentCourseCert?.certificate_code;

  const studentDisplayName = (userObj?.first_name || userObj?.last_name)
    ? `${userObj.first_name || ''} ${userObj.last_name || ''}`.trim()
    : userObj?.name || userObj?.email?.split('@')[0] || 'Student';

  // Overall course completion status
  const totalCourseItems = lessons.length + courseQuizzes.length + assignments.length;
  const completedLessonsCount = lessons.filter(l => Boolean(l.completed)).length;
  const passedQuizzesCount = courseQuizzes.filter(q => quizAttempts.some(att => att.quiz === q.id && att.passed)).length;
  const submittedAssignmentsCount = assignments.filter(a => submissions.some(s => s.assignment === a.id)).length;
  const totalCompletedItems = completedLessonsCount + passedQuizzesCount + submittedAssignmentsCount;
  const isCourseFullyCompleted = totalCourseItems > 0 && totalCompletedItems >= totalCourseItems;
  const completionPercentage = totalCourseItems > 0 ? Math.round((totalCompletedItems / totalCourseItems) * 100) : 0;

  // Memoized sequential progression and lock maps for course mode students
  const { moduleLockStatus, lessonLockStatus, quizLockStatus, assignmentLockStatus } = React.useMemo(() => {
    const modLockMap: Record<number, { isLocked: boolean; lockReason?: string }> = {};
    const lesLockMap: Record<number, { isLocked: boolean; lockReason?: string; prevLessonTitle?: string }> = {};
    const quizLockMap: Record<number, { isLocked: boolean; lockReason?: string }> = {};
    const assignLockMap: Record<number, { isLocked: boolean; lockReason?: string }> = {};

    if (isLiveStudent) {
      return { moduleLockStatus: modLockMap, lessonLockStatus: lesLockMap, quizLockStatus: quizLockMap, assignmentLockStatus: assignLockMap };
    }

    let allPreviousModulesCompleted = true;
    let prevModuleName = '';

    modules.forEach((mod, modIdx) => {
      const isModLocked = modIdx === 0 ? false : !allPreviousModulesCompleted;
      modLockMap[mod.id] = {
        isLocked: isModLocked,
        lockReason: isModLocked ? `Complete all lessons & checkpoints in "${prevModuleName}" to unlock this module.` : undefined,
      };

      const modLessons = lessons.filter(l => {
        const mId = (l as any).module_id ?? (typeof l.module === 'object' ? (l.module as any)?.id : l.module);
        return Number(mId) === Number(mod.id);
      }).sort((a, b) => (a.order || 0) - (b.order || 0));

      const modQuizzes = courseQuizzes.filter(q => {
        const mId = (q as any).module_id ?? (typeof q.module === 'object' ? (q.module as any)?.id : q.module);
        return Number(mId) === Number(mod.id);
      });

      const modAssignments = assignments.filter(a => {
        const mId = (a as any).module_id ?? (typeof a.module === 'object' ? (a.module as any)?.id : a.module);
        return Number(mId) === Number(mod.id);
      });

      let prevLessonDone = !isModLocked;
      let prevLessonTitle = '';

      modLessons.forEach((les, lesIdx) => {
        if (isModLocked) {
          lesLockMap[les.id] = {
            isLocked: true,
            lockReason: `Module "${mod.title}" is locked. Complete previous modules first.`,
          };
        } else if (lesIdx === 0) {
          lesLockMap[les.id] = { isLocked: false };
        } else {
          const isLesLocked = !prevLessonDone;
          lesLockMap[les.id] = {
            isLocked: isLesLocked,
            lockReason: isLesLocked ? `Complete "${prevLessonTitle}" first to unlock this lesson.` : undefined,
            prevLessonTitle,
          };
        }

        prevLessonDone = prevLessonDone && Boolean(les.completed);
        prevLessonTitle = les.title;
      });

      const allLessonsCompleted = modLessons.length === 0 || modLessons.every(l => Boolean(l.completed));

      modQuizzes.forEach(quiz => {
        const isQuizLocked = isModLocked || !allLessonsCompleted;
        quizLockMap[quiz.id] = {
          isLocked: isQuizLocked,
          lockReason: isQuizLocked ? `Complete all lessons in "${mod.title}" to unlock this checkpoint quiz.` : undefined,
        };
      });

      const allQuizzesPassed = modQuizzes.length === 0 || modQuizzes.every(q => quizAttempts.some(att => att.quiz === q.id && att.passed));

      modAssignments.forEach(assign => {
        const isAssignLocked = isModLocked || !allLessonsCompleted || !allQuizzesPassed;
        assignLockMap[assign.id] = {
          isLocked: isAssignLocked,
          lockReason: isAssignLocked ? `Complete lessons & checkpoint quiz in "${mod.title}" to unlock this assignment.` : undefined,
        };
      });

      const allAssignmentsSubmitted = modAssignments.length === 0 || modAssignments.every(a => submissions.some(s => s.assignment === a.id));

      const isModuleFullyComplete = allLessonsCompleted && allQuizzesPassed && allAssignmentsSubmitted;
      if (!isModuleFullyComplete) {
        allPreviousModulesCompleted = false;
      }
      prevModuleName = mod.title;
    });

    return { moduleLockStatus: modLockMap, lessonLockStatus: lesLockMap, quizLockStatus: quizLockMap, assignmentLockStatus: assignLockMap };
  }, [modules, lessons, courseQuizzes, assignments, quizAttempts, submissions, isLiveStudent]);

  // Auto-select resume lesson from saved progress or first uncompleted unlocked lesson
  useEffect(() => {
    if (lessons.length > 0 && !activeLesson && !activeQuiz && !activeAssignment) {
      try {
        const stored = localStorage.getItem('hadescore_last_watched');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && Number(parsed.course_id) === Number(course.id) && parsed.lesson_id) {
            const resumeLes = lessons.find(l => Number(l.id) === Number(parsed.lesson_id));
            if (resumeLes && !lessonLockStatus[resumeLes.id]?.isLocked) {
              const withResume = { 
                ...resumeLes, 
                resume_time: parsed.current_time && parsed.current_time > 0 ? parsed.current_time : (resumeLes.resume_time || 0) 
              };
              setActiveLesson(withResume);
              return;
            }
          }
        }
      } catch (e) {}

      const nextUnlocked = lessons.find(l => !l.completed && !lessonLockStatus[l.id]?.isLocked);
      setActiveLesson(nextUnlocked || lessons[0]);
    }
  }, [lessons, lessonLockStatus, activeLesson, activeQuiz, activeAssignment, course.id]);

  // Quiz timer count down
  useEffect(() => {
    if (quizTimeLeft === null) return;
    if (quizTimeLeft <= 0) {
      toast.error('Quiz timer expired! Auto-submitting.');
      handleQuizSubmit();
      return;
    }
    const timer = setTimeout(() => setQuizTimeLeft(quizTimeLeft - 1), 1000);
    return () => clearTimeout(timer);
  }, [quizTimeLeft]);

  // Sync Progress Mutation
  const syncProgressMutation = useMutation({
    mutationFn: async ({ current, pct, completed }: { current: number; pct: number; completed: boolean }) => {
      if (!activeLesson) return;
      await api.post(`lessons/${activeLesson.id}/progress/`, {
        completed,
        resume_time: current,
        watch_percentage: pct,
        watch_time: Math.floor(current)
      });
    },
    onSuccess: (_, variables) => {
      if (variables.completed) {
        setActiveLesson(prev => prev ? { ...prev, completed: true } : null);
        queryClient.setQueryData(['lessons', course.id], (old: any) => 
          (old || []).map((l: any) => l.id === activeLesson?.id ? { ...l, completed: true } : l)
        );
        refetchLessons();
        queryClient.invalidateQueries({ queryKey: ['lessons', course.id] });
        queryClient.invalidateQueries({ queryKey: ['certificates'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
        queryClient.invalidateQueries({ queryKey: ['user-achievements'] });
        queryClient.invalidateQueries({ queryKey: ['student-achievements-tab'] });
        queryClient.invalidateQueries({ queryKey: ['enrolled-courses-preview'] });
        queryClient.invalidateQueries({ queryKey: ['courses-list'] });
      }
    }
  });

  const handleTimeUpdate = () => {
    if (!videoRef.current || !activeLesson) return;
    const currentTime = videoRef.current.currentTime;
    const duration = videoRef.current.duration || 1;
    const pct = (currentTime / duration) * 100;
    
    // Update maximum time watched
    maxTimeWatchedRef.current = Math.max(maxTimeWatchedRef.current, currentTime);

    setVideoProgress(currentTime);
    if (duration > 1) {
      setVideoDuration(duration);
    }

    // Persist real-time progress for Instant Resume Playback on Dashboard
    if (Math.floor(currentTime) % 4 === 0) {
      try {
        localStorage.setItem('hadescore_last_watched', JSON.stringify({
          course_id: course.id,
          course_title: course.title,
          lesson_id: activeLesson.id,
          lesson_title: activeLesson.title,
          current_time: currentTime,
          duration: duration,
          completed: Boolean(activeLesson.completed),
          updated_at: Date.now()
        }));
      } catch {}
    }
    
    // Auto-mark complete when reaching near the end (>= 90% or remaining <= 3s) (Only for Course Mode Students)
    if (!isLiveStudent && duration > 4 && (pct >= 90 || duration - currentTime <= 3) && !activeLesson.completed) {
      toast.success('Marked as completed! Next lesson unlocked!', { id: `lesson-complete-${activeLesson.id}` });
      setActiveLesson(prev => prev ? { ...prev, completed: true } : null);
      queryClient.setQueryData(['lessons', course.id], (old: any) => 
        (old || []).map((l: any) => l.id === activeLesson?.id ? { ...l, completed: true } : l)
      );
      syncProgressMutation.mutate({ current: duration, pct: 100, completed: true });
      return;
    }

    if (Math.floor(currentTime) % 10 === 0) {
      syncProgressMutation.mutate({ current: currentTime, pct, completed: false });
    }
  };

  const handleNextItem = () => {
    const courseItems: { type: 'lesson' | 'quiz' | 'assignment', id: number, item: any, title: string }[] = [];
    modules.forEach((mod) => {
      lessons
        .filter(l => {
          const mId = (l as any).module_id ?? (typeof l.module === 'object' ? (l.module as any)?.id : l.module);
          return Number(mId) === Number(mod.id);
        })
        .sort((a, b) => (a.order || 0) - (b.order || 0))
        .forEach(l => courseItems.push({ type: 'lesson', id: l.id, item: l, title: l.title }));

      courseQuizzes
        .filter(q => {
          const mId = (q as any).module_id ?? (typeof q.module === 'object' ? (q.module as any)?.id : q.module);
          return Number(mId) === Number(mod.id);
        })
        .forEach(q => courseItems.push({ type: 'quiz', id: q.id, item: q, title: q.title }));

      if (!isLiveStudent) {
        assignments
          .filter(a => {
            const mId = (a as any).module_id ?? (typeof a.module === 'object' ? (a.module as any)?.id : a.module);
            return Number(mId) === Number(mod.id);
          })
          .forEach(a => courseItems.push({ type: 'assignment', id: a.id, item: a, title: a.title }));
      }
    });

    let currentIdx = -1;
    if (activeLesson) currentIdx = courseItems.findIndex(i => i.type === 'lesson' && i.id === activeLesson.id);
    else if (activeQuiz) currentIdx = courseItems.findIndex(i => i.type === 'quiz' && i.id === activeQuiz.id);
    else if (activeAssignment) currentIdx = courseItems.findIndex(i => i.type === 'assignment' && i.id === activeAssignment.id);

    if (currentIdx !== -1 && currentIdx + 1 < courseItems.length) {
      const nextItem = courseItems[currentIdx + 1];
      if (!isLiveStudent) {
        if (nextItem.type === 'lesson' && lessonLockStatus[nextItem.id]?.isLocked) {
          toast.error(lessonLockStatus[nextItem.id]?.lockReason || 'Next lesson is locked.', { id: 'next-lock' });
          return;
        }
        if (nextItem.type === 'quiz' && quizLockStatus[nextItem.id]?.isLocked) {
          toast.error(quizLockStatus[nextItem.id]?.lockReason || 'Checkpoint quiz is locked.', { id: 'next-lock' });
          return;
        }
        if (nextItem.type === 'assignment' && assignmentLockStatus[nextItem.id]?.isLocked) {
          toast.error(assignmentLockStatus[nextItem.id]?.lockReason || 'Assignment is locked.', { id: 'next-lock' });
          return;
        }
      }
      toast.loading(`Next up: ${nextItem.title}`, { duration: 1500 });
      setTimeout(() => {
        if (nextItem.type === 'lesson') {
          setActiveLesson(nextItem.item);
          setActiveQuiz(null);
          setActiveAssignment(null);
        } else if (nextItem.type === 'quiz') {
          setActiveQuiz(nextItem.item);
          setActiveLesson(null);
          setActiveAssignment(null);
          setQuizTimeLeft(15 * 60);
        } else if (nextItem.type === 'assignment') {
          setActiveAssignment(nextItem.item);
          setActiveLesson(null);
          setActiveQuiz(null);
        }
      }, 500);
    } else {
      toast.success('Congratulations! You completed all lessons in this course!');
      setShowCompletionModal(true);
    }
  };

  // Auto-play Next Countdown timer
  useEffect(() => {
    if (autoPlayCountdown === null) return;
    if (autoPlayCountdown <= 0) {
      setAutoPlayCountdown(null);
      setAutoPlayNextItem(null);
      handleNextItem();
      return;
    }
    const timer = setTimeout(() => {
      setAutoPlayCountdown(prev => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [autoPlayCountdown]);

  const handlePlayNowAutoPlay = () => {
    setAutoPlayCountdown(null);
    setAutoPlayNextItem(null);
    handleNextItem();
  };

  const handleCancelAutoPlay = () => {
    setAutoPlayCountdown(null);
    setAutoPlayNextItem(null);
  };

  const handleToggleAutoPlay = () => {
    setAutoPlayNext(prev => {
      const nextVal = !prev;
      localStorage.setItem('hadescore_autoplay_next', String(nextVal));
      toast.success(nextVal ? 'Auto-play Next Lesson Enabled' : 'Auto-play Disabled', { id: 'autoplay-toast' });
      return nextVal;
    });
  };

  const handleVideoEnded = () => {
    if (!activeLesson) return;
    if (!isLiveStudent && !activeLesson.completed) {
      toast.success('Marked as completed! Next lesson unlocked!', { id: `lesson-complete-${activeLesson.id}` });
      setActiveLesson(prev => prev ? { ...prev, completed: true } : null);
      queryClient.setQueryData(['lessons', course.id], (old: any) => 
        (old || []).map((l: any) => l.id === activeLesson?.id ? { ...l, completed: true } : l)
      );
      syncProgressMutation.mutate({ current: videoDuration || 100, pct: 100, completed: true });
    }

    // Auto-Play Next logic
    if (autoPlayNext) {
      const courseItems: any[] = [];
      modules.forEach(mod => {
        lessons
          .filter(l => {
            const mId = (l as any).module_id ?? (typeof l.module === 'object' ? (l.module as any)?.id : l.module);
            return Number(mId) === Number(mod.id);
          })
          .sort((a, b) => (a.order || 0) - (b.order || 0))
          .forEach(l => courseItems.push({ type: 'lesson', id: l.id, item: l, title: l.title }));

        courseQuizzes
          .filter(q => {
            const mId = (q as any).module_id ?? (typeof q.module === 'object' ? (q.module as any)?.id : q.module);
            return Number(mId) === Number(mod.id);
          })
          .forEach(q => courseItems.push({ type: 'quiz', id: q.id, item: q, title: q.title }));

        if (!isLiveStudent) {
          assignments
            .filter(a => {
              const mId = (a as any).module_id ?? (typeof a.module === 'object' ? (a.module as any)?.id : a.module);
              return Number(mId) === Number(mod.id);
            })
            .forEach(a => courseItems.push({ type: 'assignment', id: a.id, item: a, title: a.title }));
        }
      });

      const currentIdx = courseItems.findIndex(i => i.type === 'lesson' && i.id === activeLesson.id);
      if (currentIdx !== -1 && currentIdx + 1 < courseItems.length) {
        const nextItem = courseItems[currentIdx + 1];
        const isLocked = !isLiveStudent && (
          (nextItem.type === 'lesson' && lessonLockStatus[nextItem.id]?.isLocked) ||
          (nextItem.type === 'quiz' && quizLockStatus[nextItem.id]?.isLocked) ||
          (nextItem.type === 'assignment' && assignmentLockStatus[nextItem.id]?.isLocked)
        );
        if (!isLocked) {
          setAutoPlayNextItem(nextItem);
          setAutoPlayCountdown(5);
        }
      } else {
        setShowCompletionModal(true);
      }
    }
  };

  const handleSelectLesson = (lesson: Lesson) => {
    const lockInfo = lessonLockStatus[lesson.id];
    if (!isLiveStudent && (lockInfo?.isLocked || lesson.locked)) {
      toast.error(lockInfo?.lockReason || 'This lesson is currently locked. Complete previous lessons first to unlock!', {
        id: `locked-lesson-${lesson.id}`
      });
      return;
    }
    setActiveLesson(lesson);
    setActiveQuiz(null);
    setActiveAssignment(null);
    if (lesson.completed || isLiveStudent) {
      maxTimeWatchedRef.current = 999999;
    } else {
      maxTimeWatchedRef.current = lesson.resume_time || 0;
    }
  };

  // Bookmark Mutation
  const addBookmarkMutation = useMutation({
    mutationFn: async () => {
      if (!activeLesson) return;
      await api.post('lessons/bookmarks/', {
        lesson: activeLesson.id,
        position_seconds: videoProgress,
        note: newBookmarkNote || 'Bookmark Point'
      });
    },
    onSuccess: () => {
      refetchBookmarks();
      setNewBookmarkNote('');
      toast.success('Bookmark saved.');
    }
  });

  // Note Mutation
  const addNoteMutation = useMutation({
    mutationFn: async () => {
      if (!activeLesson) return;
      await api.post('lessons/notes/', {
        lesson: activeLesson.id,
        text: newNoteText
      });
    },
    onSuccess: () => {
      refetchNotes();
      setNewNoteText('');
      toast.success('Note saved.');
    }
  });

  const deleteNoteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`lessons/notes/${id}/`);
    },
    onSuccess: () => {
      refetchNotes();
      toast.success('Note removed.');
    }
  });

  // Inline AI Tutor Mutation
  const inlineTutorMutation = useMutation({
    mutationFn: async ({ prompt, action }: { prompt: string; action: string }) => {
      const res = await api.post('courses/ai-tutor/', {
        action,
        prompt,
        lesson_id: activeLesson?.id,
        course_id: course.id
      });
      return res.data;
    },
    onSuccess: (data) => {
      setAiMessages(prev => [...prev, {
        id: Math.random().toString(36).substring(2),
        sender: 'ai',
        text: data.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
    },
    onError: (err: any) => {
      const errMsg = err.response?.data?.error || 'Failed to communicate with AI Tutor.';
      toast.error(errMsg);
      setAiMessages(prev => [...prev, {
        id: Math.random().toString(36).substring(2),
        sender: 'ai',
        text: `**Error:** ${errMsg}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
    }
  });

  
  const handleInlineQuickAction = (action: 'summarize' | 'notes' | 'flashcards' | 'quiz' | 'explain') => {
    if (inlineTutorMutation.isPending) return;
    let actionLabel = '';
    if (action === 'summarize') actionLabel = 'Summarize lesson in bullet points';
    else if (action === 'notes') actionLabel = 'Generate structured study notes';
    else if (action === 'flashcards') actionLabel = 'Build practice flashcards';
    else if (action === 'quiz') actionLabel = 'Create 3-question practice quiz';
    else if (action === 'explain') actionLabel = 'Explain key technical concepts';

    setAiMessages(prev => [...prev, {
      id: Math.random().toString(36).substring(2),
      sender: 'student',
      text: actionLabel,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }]);
    inlineTutorMutation.mutate({ prompt: '', action });
  };

  
  const handleSaveAiToNotes = async (text: string) => {
    if (!activeLesson) return;
    try {
      await api.post('lessons/notes/', {
        lesson: activeLesson.id,
        text: `[AI Insight] ${text.substring(0, 400)}${text.length > 400 ? '...' : ''}`
      });
      refetchNotes();
      toast.success('Saved to your Study Notes!');
    } catch {
      toast.error('Failed to save to study notes.');
    }
  };

  // Quiz submission
  const handleQuizSubmit = async () => {
    if (!activeQuiz) return;
    try {
      const answersMap: Record<string, string> = {};
      const formattedAnswers = activeQuiz.questions.map(q => {
        const val = quizAnswers[q.id] || "";
        answersMap[String(q.id)] = val;
        return {
          question_id: q.id,
          answer: val
        };
      });

      const res = await api.post(`quizzes/list/${activeQuiz.id}/submit/`, {
        answers: answersMap,
        answers_list: formattedAnswers
      });

      const finalScore = res.data.percentage ?? res.data.score ?? 0;
      const targetScore = res.data.passing_score ?? activeQuiz.passing_score ?? 70;
      const isPassed = Boolean(res.data.passed);

      setQuizResult({
        quizId: activeQuiz.id,
        correct: res.data.correct_count ?? 0,
        total: res.data.total_questions ?? activeQuiz.questions.length,
        passed: isPassed,
        score: finalScore,
        passingScore: targetScore,
        results: res.data.results || []
      });

      queryClient.setQueryData(['quiz-attempts'], (old: any) => [
        ...(old || []),
        { quiz: activeQuiz.id, passed: isPassed, score: finalScore }
      ]);

      refetchAttempts();
      refetchLessons();
      setQuizTimeLeft(null);
      setForceRetakeQuizId(null);
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['user-achievements'] });
      queryClient.invalidateQueries({ queryKey: ['certificates'] });
      queryClient.invalidateQueries({ queryKey: ['enrolled-courses-preview'] });
      queryClient.invalidateQueries({ queryKey: ['courses-list'] });

      if (isPassed) {
        toast.success(`Checkpoint Cleared! Score: ${finalScore}% (Target: ${targetScore}%)`);
      } else {
        toast.error(`Checkpoint score: ${finalScore}% (Pass Target: ${targetScore}%). Please review your answers.`);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to submit quiz.');
    }
  };

  // Assignment upload deliverable
  const handleAssignmentSubmit = async () => {
    if (!activeAssignment || !fileUrl.trim()) {
      toast.error('Please upload a file first.');
      return;
    }
    setSubmittingFile(true);
    try {
      await api.post('assignments/submissions/', {
        assignment: activeAssignment.id,
        file_submission: fileUrl,
        notes: notes
      });
      toast.success('Assignment submitted!');
      setFileUrl('');
      setNotes('');
      queryClient.setQueryData(['submissions'], (old: any) => [
        ...(old || []),
        { assignment: activeAssignment.id }
      ]);
      refetchSubmissions();
      refetchLessons();
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['user-achievements'] });
      queryClient.invalidateQueries({ queryKey: ['enrolled-courses-preview'] });
      queryClient.invalidateQueries({ queryKey: ['courses-list'] });
    } catch {
      toast.error('Failed to submit assignment.');
    } finally {
      setSubmittingFile(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubmittingFile(true);
    try {
      const res = await uploadFileToCloud(file, {
        folder: `courses/${course.title}/submissions`,
      });
      setFileUrl(res.url);
      toast.success('File uploaded.');
    } catch {
      toast.error('Failed to upload file.');
    } finally {
      setSubmittingFile(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in text-xs">
      {/* Breadcrumb & Player Quick Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-slate-700 border-b border-slate-200/80 pb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={onBack} className="hover:text-teal-600 transition-colors font-bold">{course.title}</button>
          <span className="text-slate-400">/</span>
          <span className="text-slate-500">{isLiveStudent ? 'Recorded Session Player' : 'Course Player'}</span>
          <span className="text-slate-400">/</span>
          <span className="text-teal-600 font-extrabold max-w-[200px] sm:max-w-xs truncate">
            {activeQuiz ? `Quiz: ${activeQuiz.title}` : activeAssignment ? `Homework: ${activeAssignment.title}` : (activeLesson ? activeLesson.title : (isLiveStudent ? 'Session Stream' : 'Lesson Stream'))}
          </span>
          <span className="ml-2 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-50 text-teal-800 border border-teal-200 shadow-2xs">
            {completionPercentage}% Progress
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* 100% Certificate Claim Badge */}
          {!isLiveStudent && isCourseFullyCompleted && (
            <button
              onClick={() => setShowCompletionModal(true)}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-500 hover:to-yellow-500 text-amber-950 font-black text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-95 cursor-pointer animate-pulse"
            >
              <Award size={14} className="text-amber-950 fill-amber-950/20" />
              <span>Certificate Ready</span>
            </button>
          )}

          {/* Rate & Review Button - Only in Course Mode */}
          {!isLiveStudent && (
            <button
              onClick={() => setShowReviewModal(true)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-muted dark:hover:bg-muted/80 text-slate-700 dark:text-foreground font-bold text-xs flex items-center gap-1.5 border border-slate-200 dark:border-border shadow-2xs transition-all active:scale-95 cursor-pointer"
            >
              <Star size={13} className="text-amber-500 fill-amber-400" />
              <span>Rate Course</span>
            </button>
          )}

          {/* Auto-Play Next Toggle */}
          <button
            onClick={handleToggleAutoPlay}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border shadow-2xs transition-all cursor-pointer ${
              autoPlayNext
                ? 'bg-teal-50 hover:bg-teal-100 text-teal-800 border-teal-300'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-300'
            }`}
            title="Automatically play the next lesson when video completes"
          >
            <Play size={11} className={autoPlayNext ? 'text-teal-600 fill-teal-600' : 'text-slate-400 fill-slate-400'} />
            <span>Auto-play: {autoPlayNext ? 'ON' : 'OFF'}</span>
          </button>

          {(activeQuiz || activeAssignment) && (
            <button
              onClick={() => {
                setActiveQuiz(null);
                setActiveAssignment(null);
                if (lessons.length > 0) setActiveLesson(activeLesson || lessons[0]);
              }}
              className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm hover:bg-slate-800 transition-all cursor-pointer"
            >
              <Play size={11} className="fill-white" />
              <span>{isLiveStudent ? 'Back to Recorded Session' : 'Back to Video Lesson'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Column: Player & Detail panel */}
        <div className="flex-1 w-full space-y-6">
          {activeQuiz ? (() => {
            const attempts = quizAttempts.filter(att => att.quiz === activeQuiz.id);
            const passAttempt = attempts.find(att => att.passed);
            
            // 1. Fresh quiz submission results (displayed directly inline on the page!)
            if (quizResult && quizResult.quizId === activeQuiz.id) {
              const isPassed = Boolean(quizResult.passed);
              return (
                <div className="rounded-3xl border border-slate-200/90 bg-white/95 backdrop-blur-2xl p-6 sm:p-8 shadow-md space-y-6 text-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500">Evaluation Result</span>
                      <h4 className="font-black text-base text-slate-900">{activeQuiz.title}</h4>
                    </div>
                    <button 
                      onClick={() => {
                        setQuizResult(null);
                        setActiveQuiz(null);
                        if (lessons.length > 0) setActiveLesson(activeLesson || lessons[0]);
                      }} 
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-600 hover:text-slate-900 font-bold hover:bg-slate-100 transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      <Play size={11} className="shrink-0 text-slate-500" />
                      <span>{isLiveStudent ? 'Back to Session' : 'Back to Lesson'}</span>
                    </button>
                  </div>

                  {/* Status Banner */}
                  <div className={`p-6 rounded-2xl border text-center space-y-2.5 ${
                    isPassed 
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950' 
                      : 'bg-rose-50 border-rose-200 text-rose-950'
                  }`}>
                    <div className={`inline-flex items-center justify-center w-14 h-14 rounded-full border shadow-sm mx-auto ${
                      isPassed 
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-600' 
                        : 'bg-rose-500/20 border-rose-500/40 text-rose-600'
                    }`}>
                      {isPassed ? <CheckCircle2 size={30} /> : <X size={30} />}
                    </div>
                    <h3 className="text-xl font-black flex items-center justify-center gap-2">
                      {isPassed ? (
                        <>
                          <Trophy size={20} className="text-amber-500" />
                          <span>Checkpoint Passed!</span>
                        </>
                      ) : (
                        <span>Checkpoint Needs Revision</span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                      {isPassed 
                        ? `Congratulations! You scored ${quizResult.score}% (Pass target: ${quizResult.passingScore}%) and cleared this milestone.`
                        : `You scored ${quizResult.score}%. The pass requirement is ${quizResult.passingScore}%. Review your questions below and retake anytime.`
                      }
                    </p>
                  </div>

                  {/* Score breakdown metrics */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-center">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Your Score</span>
                      <span className={`text-2xl font-black ${isPassed ? 'text-emerald-600' : 'text-rose-600'}`}>{quizResult.score}%</span>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-center">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Pass Target</span>
                      <span className="text-2xl font-black text-slate-800">{quizResult.passingScore}%</span>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-center">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Correct</span>
                      <span className="text-2xl font-black text-slate-800">{quizResult.correct} / {quizResult.total}</span>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-center">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Outcome</span>
                      <span className={`text-xs font-black uppercase px-2.5 py-1 rounded-lg inline-block mt-1 ${isPassed ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                        {isPassed ? 'Cleared' : 'Retry'}
                      </span>
                    </div>
                  </div>

                  {/* Question-by-question review */}
                  {quizResult.results && quizResult.results.length > 0 && (
                    <div className="space-y-3 pt-2">
                      <h5 className="font-extrabold text-xs text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                        <span>Detailed Question Review</span>
                      </h5>
                      <div className="space-y-3">
                        {quizResult.results.map((res: any, idx: number) => (
                          <div 
                            key={res.question_id || idx} 
                            className={`p-4 rounded-2xl border text-xs space-y-2 transition-all ${
                              res.is_correct ? 'bg-emerald-50/60 border-emerald-200' : 'bg-rose-50/60 border-rose-200'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <p className="font-bold text-slate-900 leading-snug">{idx + 1}. {res.question_text}</p>
                              <span className={`shrink-0 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                                res.is_correct ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                              }`}>
                                {res.is_correct ? 'Correct' : 'Incorrect'}
                              </span>
                            </div>
                            <div className="text-slate-700 space-y-1 pt-1">
                              <div>
                                <span className="text-[10px] text-slate-500 font-bold uppercase mr-1.5">Your Choice:</span>
                                <span className={`font-bold ${res.is_correct ? 'text-emerald-800' : 'text-rose-800'}`}>
                                  {res.given_answer || '(No response)'}
                                </span>
                              </div>
                              {!res.is_correct && res.correct_answer && (
                                <div>
                                  <span className="text-[10px] text-emerald-700 font-bold uppercase mr-1.5">Correct Answer:</span>
                                  <span className="font-extrabold text-emerald-900 bg-emerald-100/70 px-1.5 py-0.5 rounded">{res.correct_answer}</span>
                                </div>
                              )}
                              {res.explanation && (
                                <p className="text-[11px] text-slate-600 pt-1.5 italic border-t border-slate-200/50 mt-1.5 flex items-start gap-1.5">
                                  <Lightbulb size={13} className="text-amber-500 shrink-0 mt-0.5" />
                                  <span>{res.explanation}</span>
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
                    <button 
                      onClick={() => {
                        setQuizResult(null);
                        setQuizAnswers({});
                        setForceRetakeQuizId(activeQuiz.id);
                        setQuizTimeLeft(15 * 60);
                      }} 
                      className="px-5 py-2.5 bg-slate-900 text-white font-bold rounded-xl text-xs hover:bg-slate-800 shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      <RotateCcw size={13} className="shrink-0" />
                      <span>Retake Checkpoint</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => {
                          setQuizResult(null);
                          setActiveQuiz(null);
                          if (lessons.length > 0) setActiveLesson(activeLesson || lessons[0]);
                        }}
                        className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-100 transition-all cursor-pointer flex items-center gap-1.5"
                      >
                        <Play size={11} className="shrink-0 text-slate-500" />
                        <span>{isLiveStudent ? 'Back to Session' : 'Back to Lesson'}</span>
                      </button>
                      {isPassed && (
                        <button 
                          onClick={() => {
                            setQuizResult(null);
                            setActiveQuiz(null);
                            handleNextItem();
                          }} 
                          className="px-5 py-2.5 bg-emerald-600 text-white font-bold rounded-xl text-xs hover:bg-emerald-700 shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
                        >
                          <span>{isLiveStudent ? 'Next Session' : 'Next Lesson'}</span>
                          <ArrowRight size={13} className="shrink-0" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            }
            
            // 2. Previously passed view
            if (passAttempt && forceRetakeQuizId !== activeQuiz.id) {
              return (
                <div className="rounded-3xl border border-emerald-200/80 bg-white/85 backdrop-blur-2xl p-6 sm:p-8 shadow-sm space-y-5 text-center text-slate-900">
                  <div className="flex justify-between items-center border-b border-slate-200/70 pb-3 text-left">
                    <h4 className="font-extrabold text-sm text-slate-900">Checkpoint: {activeQuiz.title}</h4>
                    <button onClick={() => { setActiveQuiz(null); setQuizTimeLeft(null); setForceRetakeQuizId(null); }} className="text-xs text-slate-500 hover:text-slate-900 font-semibold cursor-pointer">Exit</button>
                  </div>
                  
                  <div className="py-6 space-y-4">
                    <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-500/15 text-emerald-600 border border-emerald-500/30 shadow-sm">
                      <CheckCircle2 size={28} />
                    </div>
                    
                    <div className="space-y-1">
                      <h3 className="text-lg font-black text-emerald-700">Checkpoint Passed!</h3>
                      <p className="text-[11px] text-slate-600">You have successfully cleared this curriculum checkpoint.</p>
                    </div>

                    <div className="max-w-sm mx-auto grid grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50/80 border border-slate-200 mt-4 text-left">
                      <div>
                        <span className="block text-[9px] text-slate-500 font-bold uppercase tracking-wider">Your Score</span>
                        <span className="text-base font-black text-slate-900">{passAttempt.score}%</span>
                      </div>
                      <div>
                        <span className="block text-[9px] text-slate-500 font-bold uppercase tracking-wider">Pass Requirement</span>
                        <span className="text-sm font-bold text-emerald-700">
                          {Math.ceil((activeQuiz.passing_score / 100) * activeQuiz.questions.length)} / {activeQuiz.questions.length} Correct ({activeQuiz.passing_score}%)
                        </span>
                      </div>
                    </div>

                    <div className="pt-4">
                      <button 
                        onClick={() => {
                          setQuizAnswers({});
                          setForceRetakeQuizId(activeQuiz.id);
                          setQuizTimeLeft(15 * 60);
                        }}
                        className="px-6 py-2.5 bg-slate-900 text-white font-bold rounded-xl text-xs hover:bg-slate-800 shadow-sm transition-all cursor-pointer"
                      >
                        Retake Checkpoint
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div className="rounded-3xl border border-white/90 bg-white/85 backdrop-blur-2xl p-6 sm:p-8 shadow-sm space-y-5 text-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3">
                  <div>
                    <h4 className="font-extrabold text-sm text-slate-900">Required Checkpoint: {activeQuiz.title}</h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Pass Target: <span className="font-extrabold text-teal-600">{Math.ceil((activeQuiz.passing_score / 100) * activeQuiz.questions.length)} out of {activeQuiz.questions.length}</span> correct answers ({activeQuiz.passing_score}%)
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {quizTimeLeft !== null && (
                      <div className="px-2.5 py-1 rounded bg-rose-50 border border-rose-200 text-rose-700 font-bold font-mono">
                        {Math.floor(quizTimeLeft / 60)}:{(quizTimeLeft % 60).toString().padStart(2, '0')}
                      </div>
                    )}
                    <button onClick={() => { setActiveQuiz(null); setQuizTimeLeft(null); setForceRetakeQuizId(null); }} className="text-xs text-slate-500 hover:text-slate-900 font-semibold cursor-pointer">Exit</button>
                  </div>
                </div>
                <div className="space-y-4">
                  {activeQuiz.questions.map((q, idx) => {
                    const isMsq = q.question_type === 'MSQ';
                    const currentVal = quizAnswers[q.id] || '';
                    const currentList = currentVal.split(',').map(x => x.trim()).filter(Boolean);

                    return (
                      <div key={q.id} className="space-y-2">
                        <p className="font-bold text-slate-800">{idx + 1}. {q.question_text}</p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {q.options.map((opt, oIdx) => {
                            const isChecked = isMsq ? currentList.includes(opt) : currentVal === opt;
                            return (
                              <label key={oIdx} className={`flex items-center gap-3 p-3 rounded-xl border text-xs cursor-pointer transition-all ${isChecked ? 'border-teal-500 bg-teal-50 text-teal-900 font-bold' : 'border-slate-200 hover:bg-slate-50'}`}>
                                {isMsq ? (
                                  <div className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 transition-colors ${isChecked ? 'border-teal-600 bg-teal-600' : 'border-slate-400'}`}>
                                    {isChecked && <div className="h-1.5 w-1.5 bg-white rounded-sm" />}
                                  </div>
                                ) : (
                                  <div className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${isChecked ? 'border-teal-600' : 'border-slate-400'}`}>
                                    {isChecked && <div className="h-2 w-2 rounded-full bg-teal-600" />}
                                  </div>
                                )}
                                <input
                                  type={isMsq ? 'checkbox' : 'radio'}
                                  name={`question-${q.id}`}
                                  value={opt}
                                  checked={isChecked}
                                  onChange={(e) => {
                                    if (isMsq) {
                                      const checked = e.target.checked;
                                      const list = checked ? [...currentList, opt] : currentList.filter(x => x !== opt);
                                      setQuizAnswers(prev => ({ ...prev, [q.id]: list.sort().join(', ') }));
                                    } else {
                                      setQuizAnswers(prev => ({ ...prev, [q.id]: opt }));
                                    }
                                  }}
                                  className="sr-only"
                                />
                                <span>{opt}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                  <div className="flex justify-end gap-3 pt-3 border-t border-slate-200/70">
                    <button onClick={handleQuizSubmit} className="px-5 py-2.5 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 cursor-pointer transition-all">Submit Quiz Checkpoint</button>
                  </div>
                </div>
              </div>
            );
          })() : activeAssignment ? (
            <div className="rounded-3xl border border-white/90 bg-white/85 backdrop-blur-2xl p-6 sm:p-8 shadow-sm space-y-5 text-slate-900">
              <div className="flex justify-between items-center border-b border-slate-200/70 pb-3">
                <h4 className="font-extrabold text-sm text-slate-900">Homework Checklist: {activeAssignment.title}</h4>
                <button onClick={() => setActiveAssignment(null)} className="text-slate-500 hover:text-slate-900 cursor-pointer">Exit</button>
              </div>
              <p className="text-xs text-slate-600 whitespace-pre-wrap">{activeAssignment.description}</p>
              
              {activeAssignment.file_attachment && (
                <button 
                  type="button"
                  onClick={() => downloadFileDirectly(activeAssignment.file_attachment!, `${activeAssignment.title || 'Homework'}_Guidelines.pdf`)}
                  className="inline-flex items-center gap-1.5 bg-teal-50 text-teal-800 border border-teal-200 px-3 py-1.5 rounded-xl font-bold hover:bg-teal-100 transition-all cursor-pointer text-xs"
                >
                  <Download size={12} />
                  <span>Download Guidelines</span>
                </button>
              )}

              <div className="space-y-4 pt-3 border-t border-slate-200/70">
                {(() => {
                  const sub = submissions.find(s => s.assignment === activeAssignment.id);
                  if (sub) {
                    const submittedTime = sub.submitted_at ? new Date(sub.submitted_at).getTime() : Date.now();
                    const minutesSinceSubmit = (Date.now() - submittedTime) / (60 * 1000);
                    const isUnderReview = (sub as any).evaluation_status === 'UNDER_REVIEW' ||
                      ((sub as any).evaluation_remaining_minutes !== undefined && (sub as any).evaluation_remaining_minutes > 0) ||
                      ((sub as any).student_delay_remaining_minutes !== undefined && (sub as any).student_delay_remaining_minutes > 0) ||
                      minutesSinceSubmit < 60;
                    const remainingMins = Math.max(1, Math.ceil(60 - minutesSinceSubmit));

                    return (
                      <div className="space-y-4">
                        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 rounded-xl">
                          <p className="font-bold">Assignment submitted successfully.</p>
                        </div>
                        
                        {!isUnderReview && sub.status === 'GRADED' && (
                          <div className="p-5 bg-card border border-border shadow-sm rounded-2xl space-y-3">
                            <h5 className="font-extrabold text-sm border-b border-border pb-2">Instructor Feedback</h5>
                            <div className="flex gap-4 items-center">
                              <div className="flex-1 bg-muted/30 p-3 rounded-xl border border-border">
                                <span className="block text-[10px] uppercase font-bold text-muted-foreground mb-1">Grade / Score</span>
                                <span className="text-xl font-black text-primary">{sub.grade || 'N/A'}</span>
                              </div>
                              <div className="flex-1 bg-muted/30 p-3 rounded-xl border border-border">
                                <span className="block text-[10px] uppercase font-bold text-muted-foreground mb-1">Status</span>
                                <span className="text-sm font-bold text-emerald-500">Graded</span>
                              </div>
                            </div>
                            {sub.feedback && (
                              <div className="bg-primary/5 p-4 rounded-xl border border-primary/10 mt-2">
                                <span className="block text-[10px] uppercase font-bold text-primary mb-1">Comments</span>
                                <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap">{sub.feedback}</p>
                              </div>
                            )}
                          </div>
                        )}
                        
                        {!isUnderReview && sub.status === 'REJECTED' && (
                          <div className="p-5 bg-destructive/5 border border-destructive/20 text-destructive rounded-2xl space-y-3">
                            <h5 className="font-extrabold text-sm border-b border-destructive/20 pb-2">Needs Revision</h5>
                            <p className="text-xs font-semibold">Your submission requires changes. Please review the feedback below:</p>
                            {sub.feedback && (
                              <div className="bg-destructive/10 p-3 rounded-xl mt-2">
                                <p className="text-xs leading-relaxed whitespace-pre-wrap">{sub.feedback}</p>
                              </div>
                            )}
                          </div>
                        )}
                        
                        {(isUnderReview || sub.status === 'PENDING') && (
                          <div className="p-5 bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 rounded-2xl space-y-3">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300 bg-amber-500/20 px-3 py-1 rounded-full border border-amber-500/30">
                                <Clock size={12} />
                                Under Academic Review
                              </span>
                              <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 bg-amber-500/15 px-2.5 py-0.5 rounded-lg border border-amber-500/25">
                                Results release in ~{remainingMins} min{remainingMins > 1 ? 's' : ''}
                              </span>
                            </div>
                            <p className="text-xs text-foreground/80 leading-relaxed">
                              {(sub as any).evaluation_message || 'Your deliverable has been securely logged and is undergoing comprehensive evaluation by the academic mentoring panel. Official marks, rubric score, and mentor feedback will be published within 1 hour.'}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  }
                  return (
                  <div className="space-y-3 bg-muted/20 p-4 border border-border rounded-xl">
                    <div>
                      <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Upload Deliverable</label>
                      {fileUrl ? (
                        <div className="flex items-center gap-2 h-10 px-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 rounded-xl">
                          <span className="truncate flex-1">{fileUrl.split('/').pop()}</span>
                          <button onClick={() => setFileUrl('')}><X size={12} /></button>
                        </div>
                      ) : (
                        <label className="flex items-center justify-center gap-2 h-10 px-3 bg-card border border-dashed border-border rounded-xl cursor-pointer hover:border-primary/40 transition-all">
                          {submittingFile ? <Loader2 className="animate-spin text-primary" size={14} /> : <Upload size={14} />}
                          <span>Upload homework file</span>
                          <input type="file" onChange={handleFileUpload} className="hidden" />
                        </label>
                      )}
                    </div>
                    <div>
                      <label className="block text-[10px] text-muted-foreground uppercase mb-1 font-bold">Student Notes</label>
                      <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Enter your solution description" className="w-full h-10 px-3 bg-card border border-border rounded-xl outline-none" />
                    </div>
                    <button onClick={handleAssignmentSubmit} disabled={!fileUrl} className="w-full py-2.5 bg-primary text-primary-foreground font-semibold rounded-xl">Submit Homework</button>
                  </div>
                  );
                })()}
              </div>
            </div>
          ) : activeLesson ? (
            <div className="space-y-6">
              {/* Custom secured stream player */}
              <div className="relative aspect-video rounded-2xl bg-black overflow-hidden border border-cyan-500/30 shadow-2xl shadow-cyan-950/40">
                {(activeLesson.video_url || activeLesson.cf_stream_id) ? (
                  <UniversalVideoPlayer
                    videoRef={videoRef}
                    src={(activeLesson.video_url || activeLesson.cf_stream_id) || ''}
                    title={activeLesson.title}
                    poster={activeLesson.thumbnail || (course as any)?.thumbnail || undefined}
                    className="w-full h-full object-cover"
                    onTimeUpdate={handleTimeUpdate}
                    onEnded={handleVideoEnded}
                    disableForwardSeeking={false}
                    initialResumeTime={activeLesson.resume_time || 0}
                    onLoadedMetadata={() => {
                      if (videoRef.current) {
                        const dur = videoRef.current.duration || 1;
                        if (activeLesson.completed) {
                          if (activeLesson.resume_time && activeLesson.resume_time >= dur - 2) {
                            videoRef.current.currentTime = 0;
                          } else if (activeLesson.resume_time) {
                            videoRef.current.currentTime = activeLesson.resume_time;
                          }
                        } else if (activeLesson.resume_time) {
                          videoRef.current.currentTime = activeLesson.resume_time;
                        }
                      }
                    }}
                    playbackSpeed={playbackSpeed}
                    onSpeedChange={setPlaybackSpeed}
                    onNextLesson={autoPlayNextItem ? handleNextItem : undefined}
                    hasNextLesson={Boolean(autoPlayNextItem)}
                    nextLessonTitle={autoPlayNextItem?.title}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground gap-4">
                    <div className="flex flex-col items-center gap-2">
                      <AlertCircle size={30} className="text-muted-foreground/60" />
                      <span>No video file matches this lesson segment.</span>
                    </div>
                    {!isLiveStudent && !activeLesson.completed && (
                      <button 
                        onClick={() => {
                          toast.success('Lesson completed!');
                          syncProgressMutation.mutate({ current: 0, pct: 100, completed: true });
                        }}
                        className="px-6 py-2.5 bg-primary text-primary-foreground font-bold rounded-xl shadow-lg hover:brightness-110"
                      >
                        Mark as Completed
                      </button>
                    )}
                  </div>
                )}

                {/* Auto-Play Next Lesson Countdown Overlay */}
                {autoPlayCountdown !== null && autoPlayNextItem && (
                  <div className="absolute inset-0 z-40 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center text-center p-6 text-white animate-fade-in select-none">
                    <div className="relative flex items-center justify-center mb-3">
                      <div className="w-16 h-16 rounded-full border-4 border-teal-500/30 border-t-teal-400 animate-spin" />
                      <span className="absolute text-2xl font-black text-teal-300 font-mono">{autoPlayCountdown}</span>
                    </div>
                    <span className="text-[10px] uppercase tracking-widest text-teal-400 font-bold mb-1">Up Next</span>
                    <h3 className="text-sm sm:text-base font-black max-w-md truncate mb-4 text-slate-100">{autoPlayNextItem.title}</h3>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={handleCancelAutoPlay}
                        className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/20 transition-all cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handlePlayNowAutoPlay}
                        className="px-5 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs shadow-lg transition-all cursor-pointer flex items-center gap-1.5"
                      >
                        <Play size={13} fill="currentColor" />
                        <span>Play Now</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Video Player Meta & Action Bar */}
              <div className="p-3.5 px-5 rounded-2xl flex flex-wrap items-center justify-between gap-3 bg-white/80 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_8px_20px_-4px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] text-stone-900">
                <div className="flex items-center gap-3">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100/90 text-amber-950 border border-amber-300/80 shadow-2xs">
                    Active Stream
                  </span>
                  <h3 className="text-xs sm:text-sm font-black text-stone-900 truncate max-w-xs sm:max-w-md">
                    {activeLesson.title}
                  </h3>
                </div>
                
                <div className="flex items-center gap-3">
                  {/* Status / Mark Completed Action (Hidden for Live Students) */}
                  {!isLiveStudent && (
                    activeLesson.completed ? (
                      <span className="px-3 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-2xs">
                        <CheckCircle2 size={13} className="text-emerald-700" /> Completed
                      </span>
                    ) : (
                      <button
                        onClick={() => {
                          toast.success('Lesson marked as completed!');
                          syncProgressMutation.mutate({ current: videoDuration || 100, pct: 100, completed: true });
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-50 font-bold text-[11px] shadow-2xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                      >
                        <CheckCircle2 size={13} className="text-amber-300" />
                        <span>Mark as Completed</span>
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Prominent Slides & Guides Bar (Directly Below Video Action Bar) */}
              {(activeLesson.pdf_ppt_url || activeLesson.zip_source_url) && (
                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 px-4 rounded-2xl bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-sky-500/10 border border-blue-500/20 shadow-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-blue-500/15 text-primary flex items-center justify-center shrink-0">
                      <FileText size={16} />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-foreground">Slides & Lesson Guides</span>
                      <p className="text-[10px] text-muted-foreground">Download lecture presentation slides and project resources</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeLesson.pdf_ppt_url && (
                      <button
                        type="button"
                        onClick={() => downloadFileDirectly(activeLesson.pdf_ppt_url!, `${activeLesson.title || 'Lesson'}_Slides`)}
                        className="px-3 py-1.5 rounded-xl bg-card hover:bg-primary text-foreground hover:text-primary-foreground border border-border hover:border-primary text-xs font-bold transition-all flex items-center gap-2 cursor-pointer active:scale-95 group shadow-2xs"
                      >
                        <FileText size={13} className="text-primary group-hover:text-primary-foreground transition-colors" />
                        <span>Presentation Slides</span>
                        <Download size={12} className="text-muted-foreground group-hover:text-primary-foreground ml-0.5" />
                      </button>
                    )}

                    {activeLesson.zip_source_url && (
                      <button
                        type="button"
                        onClick={() => downloadFileDirectly(activeLesson.zip_source_url!, `${activeLesson.title || 'Lesson'}_SourceCode.zip`)}
                        className="px-3 py-1.5 rounded-xl bg-card hover:bg-indigo-600 text-foreground hover:text-white border border-border hover:border-indigo-600 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer active:scale-95 group shadow-2xs"
                      >
                        <Paperclip size={13} className="text-indigo-500 group-hover:text-white transition-colors" />
                        <span>Practice Code (.zip)</span>
                        <Download size={12} className="text-muted-foreground group-hover:text-white ml-0.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Lesson Info Tabs Drawer */}
              <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap gap-2 border-b border-border/50 pb-3">
                  {[
                    { id: 'content', label: 'Lesson Content', icon: BookOpen },
                    { id: 'study-notes', label: 'Lesson Study Notes', icon: Edit3 },
                    { id: 'bookmarks', label: 'Saved Bookmarks', icon: Bookmark }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as any)}
                      className={`px-3.5 py-2 rounded-xl border text-[11px] font-bold tracking-wide uppercase transition-all flex items-center gap-1.5 ${activeTab === tab.id ? 'bg-primary border-transparent text-primary-foreground shadow-md' : 'bg-muted/40 border-border text-muted-foreground hover:bg-muted'}`}
                    >
                      <tab.icon size={13} />
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>

                <div className="text-xs leading-relaxed space-y-4">
                  {activeTab === 'content' && (
                    <div className="prose prose-sm max-w-none">
                      <h4 className="text-sm font-extrabold text-foreground mb-2">{activeLesson.title}</h4>
                      {activeLesson.content?.trim() ? (
                        <p className="whitespace-pre-wrap text-muted-foreground leading-relaxed">{activeLesson.content}</p>
                      ) : (
                        <p className="text-muted-foreground text-xs">Watch the lesson video above and use the attached slides, resources, or AI Tutor tab for help.</p>
                      )}
                    </div>
                  )}

                  {activeTab === 'bookmarks' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Saved Video Bookmarks</span>
                        <span className="text-[10px] font-semibold text-primary">{bookmarks.length} saved</span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newBookmarkNote}
                          onChange={(e) => setNewBookmarkNote(e.target.value)}
                          placeholder="Enter bookmark description"
                          className="h-9 px-3 text-[11px] bg-muted/50 border border-border rounded-xl outline-none flex-1 focus:border-primary"
                        />
                        <button onClick={() => addBookmarkMutation.mutate()} className="px-4 h-9 bg-primary text-primary-foreground font-bold rounded-xl text-[10px] shadow-sm hover:brightness-110">
                          Save at {Math.floor(videoProgress)}s
                        </button>
                      </div>
                      <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pt-1">
                        {bookmarks.map((bm: any) => (
                          <div key={bm.id} className="flex items-center justify-between bg-card p-3 border border-border/80 rounded-xl text-[11px] shadow-2xs hover:border-primary/40 transition-colors">
                            <span className="font-medium text-foreground">
                              Bookmark: <button onClick={() => { if (videoRef.current) videoRef.current.currentTime = bm.position_seconds; }} className="text-primary hover:underline font-extrabold font-mono bg-primary/10 px-2 py-0.5 rounded-md border border-primary/20">{Math.floor(bm.position_seconds)}s</button> — {bm.note}
                            </span>
                          </div>
                        ))}
                        {bookmarks.length === 0 && (
                          <p className="text-[11px] italic text-muted-foreground py-4 text-center">No video bookmarks saved yet for this lesson.</p>
                        )}
                      </div>
                    </div>
                  )}

                  {activeTab === 'study-notes' && activeLesson && (
                    <TimestampedNotesPanel
                      courseId={course.id}
                      courseTitle={course.title}
                      lessonId={activeLesson.id}
                      lessonTitle={activeLesson.title}
                      currentVideoTime={videoRef.current?.currentTime || videoProgress || 0}
                      onSeekTo={(sec) => {
                        if (videoRef.current) {
                          videoRef.current.currentTime = sec;
                          videoRef.current.play();
                        }
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="relative rounded-3xl p-10 sm:p-14 text-center bg-white/85 backdrop-blur-2xl border border-white/90 shadow-[0_20px_45px_-15px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] space-y-5 overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-400/10 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-64 h-64 bg-emerald-400/10 rounded-full blur-3xl pointer-events-none" />
              
              <div className="relative z-10 max-w-md mx-auto space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-500/20 to-emerald-500/20 border border-cyan-400/30 flex items-center justify-center mx-auto text-teal-600 shadow-sm">
                  <Play size={28} className="fill-teal-600 ml-1" />
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">Ready to stream video lessons?</h3>
                <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
                  Select a video lesson from the course playlist on the right, or click below to launch the first lesson.
                </p>
                {lessons.length > 0 && (() => {
                  const resumeTarget = lessons.find(l => !l.completed && !lessonLockStatus[l.id]?.isLocked) || lessons[0];
                  return (
                    <button
                      onClick={() => handleSelectLesson(resumeTarget)}
                      className="px-6 py-3 rounded-2xl bg-gradient-to-r from-teal-500 to-emerald-500 text-white font-extrabold text-xs sm:text-sm shadow-md hover:scale-105 active:scale-95 transition-all inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Play size={14} className="fill-white" />
                      <span>{resumeTarget.completed ? 'Review Lesson 1' : `Resume: ${resumeTarget.title}`}</span>
                    </button>
                  );
                })()}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Module & Lessons Playlist Panel / AI Tutor Panel */}
        <div className="w-full lg:w-96 space-y-6 shrink-0">
          <div className="rounded-3xl bg-white/85 backdrop-blur-2xl border border-white/90 p-5 shadow-[0_15px_35px_-10px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] space-y-4">
            {/* Right Panel View Selector */}
            <div className="flex bg-slate-100/90 p-1 rounded-2xl border border-slate-200/60 gap-1">
              <button
                onClick={() => setRightPanelTab('playlist')}
                className={`flex-1 py-2 rounded-xl text-[10px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                  rightPanelTab === 'playlist'
                    ? 'bg-white text-slate-900 border border-slate-200/80 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Layers size={12} className={rightPanelTab === 'playlist' ? 'text-teal-600' : ''} />
                <span>Course Playlist</span>
              </button>

              <button
                onClick={() => setRightPanelTab('ai-tutor')}
                className={`flex-1 py-2 rounded-xl text-[10px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                  rightPanelTab === 'ai-tutor'
                    ? 'bg-white text-purple-700 border border-purple-200/80 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Bot size={12} className={rightPanelTab === 'ai-tutor' ? 'text-purple-600' : ''} />
                <span>Hadescore AI Tutor</span>
              </button>
            </div>

            {rightPanelTab === 'playlist' ? (
              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                <h3 className="font-extrabold text-[11px] uppercase tracking-wider text-slate-700 border-b border-slate-200/70 pb-2">Modules & Lessons</h3>
                {modules.map((mod) => {
                  const modLock = moduleLockStatus[mod.id];
                  const isModLocked = isLiveStudent ? false : Boolean(modLock?.isLocked);

                  const modLessons = lessons.filter(l => {
                    const mId = (l as any).module_id ?? (typeof l.module === 'object' ? (l.module as any)?.id : l.module);
                    return Number(mId) === Number(mod.id);
                  }).sort((a, b) => (a.order || 0) - (b.order || 0));

                  const modQuizzes = courseQuizzes.filter(q => {
                    const mId = (q as any).module_id ?? (typeof q.module === 'object' ? (q.module as any)?.id : q.module);
                    return Number(mId) === Number(mod.id);
                  });

                  const modAssignments = assignments.filter(a => {
                    const mId = (a as any).module_id ?? (typeof a.module === 'object' ? (a.module as any)?.id : a.module);
                    return Number(mId) === Number(mod.id);
                  });

                  return (
                    <div key={mod.id} className={`space-y-1.5 ${isModLocked ? 'opacity-60' : ''}`}>
                      <h4 
                        className={`text-[11px] font-black uppercase tracking-wider border-l-2 pl-2.5 py-1.5 rounded-r-xl flex items-center justify-between border ${
                          isModLocked
                            ? 'text-stone-500 border-l-stone-400 bg-stone-50/60 border-stone-200/60'
                            : 'text-stone-900 border-l-amber-500 bg-amber-50/40 border-amber-200/40'
                        }`}
                        title={isModLocked ? (modLock?.lockReason || 'Module locked') : undefined}
                      >
                        <span className="truncate pr-2">{mod.title}</span>
                        {isModLocked ? (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold text-stone-600 bg-stone-200/80 px-1.5 py-0.5 rounded-full shrink-0">
                            <Lock size={9} />
                            <span>Locked</span>
                          </span>
                        ) : null}
                      </h4>
                      <div className="space-y-1 pl-1">
                        {modLessons.map((les, i) => {
                          const isCurrent = activeLesson?.id === les.id;
                          const lesLock = lessonLockStatus[les.id];
                          const buttonLocked = isLiveStudent ? false : Boolean(lesLock?.isLocked || les.locked);
                          return (
                            <button
                              key={les.id}
                              disabled={buttonLocked}
                              onClick={() => handleSelectLesson(les)}
                              title={buttonLocked ? (lesLock?.lockReason || 'Locked') : les.title}
                              className={`w-full text-left p-2.5 rounded-xl text-[11px] flex items-center gap-2.5 border transition-all ${
                                isCurrent 
                                  ? 'bg-amber-500/10 border-amber-500/40 text-stone-900 font-bold shadow-xs' 
                                  : buttonLocked 
                                  ? 'opacity-45 cursor-not-allowed border-transparent text-stone-400 bg-stone-50/50' 
                                  : 'hover:bg-amber-50/50 border-transparent text-stone-700 cursor-pointer'
                              }`}
                            >
                              <span className="font-mono text-[10px] text-stone-400 w-4 shrink-0">{i + 1}.</span>
                              <span className="truncate flex-1 font-semibold">{les.title}</span>
                              {!isLiveStudent && les.completed ? (
                                <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-emerald-800 bg-emerald-100/90 px-2 py-0.5 rounded-full border border-emerald-300/60 shrink-0">
                                  <CheckCircle2 size={10} className="text-emerald-700" />
                                  <span>Completed</span>
                                </span>
                              ) : isCurrent ? (
                                <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-amber-900 bg-amber-100/90 px-2 py-0.5 rounded-full border border-amber-300/80 shrink-0 animate-pulse">
                                  <Play size={8} className="fill-amber-700 text-amber-700" />
                                  <span>Watching</span>
                                </span>
                              ) : buttonLocked ? (
                                <Lock size={10} className="shrink-0 text-stone-400" />
                              ) : null}
                            </button>
                          );
                        })}

                        {/* Quizzes list inside modules */}
                        {modQuizzes.map(quiz => {
                          const attempts = quizAttempts.filter(att => att.quiz === quiz.id);
                          const hasPassed = attempts.some(att => att.passed);
                          const attemptsCount = attempts.length;
                          const quizLock = quizLockStatus[quiz.id];
                          const quizLocked = isLiveStudent ? false : Boolean(quizLock?.isLocked);
                          return (
                            <button
                              key={quiz.id}
                              disabled={quizLocked}
                              title={quizLocked ? (quizLock?.lockReason || 'Checkpoint quiz locked') : quiz.title}
                              onClick={() => {
                                if (quizLocked) {
                                  toast.error(quizLock?.lockReason || 'Complete all lessons to unlock checkpoint quiz!', { id: `locked-quiz-${quiz.id}` });
                                  return;
                                }
                                setQuizResult(null);
                                setActiveQuiz(quiz);
                                setActiveLesson(null);
                                setActiveAssignment(null);
                                setForceRetakeQuizId(null);
                                if (!hasPassed) {
                                  setQuizAnswers({});
                                  setQuizTimeLeft(15 * 60);
                                } else {
                                  setQuizTimeLeft(null);
                                }
                              }}
                              className={`w-full text-left p-2 rounded-xl text-[11px] flex items-center gap-2 border transition-all ${
                                hasPassed 
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80 hover:bg-emerald-100/80 font-bold' 
                                  : quizLocked 
                                  ? 'opacity-45 cursor-not-allowed text-slate-400 border-transparent bg-slate-50/50' 
                                  : 'text-amber-800 bg-amber-50 border-amber-200 hover:bg-amber-100/80 font-semibold cursor-pointer'
                              }`}
                            >
                              <HelpCircle size={11} className="shrink-0" />
                              <span className="truncate flex-1 font-semibold">
                                {hasPassed 
                                  ? `Checkpoint: ${quiz.title} - Passed (${attempts.find(att => att.passed)?.score}%)` 
                                  : `Checkpoint: ${quiz.title} (Pass Target: ${quiz.passing_score || 70}%)`
                                }
                              </span>
                              {hasPassed ? (
                                <CheckCircle2 size={12} className="text-emerald-600 shrink-0" />
                              ) : quizLocked ? (
                                <Lock size={10} className="shrink-0 text-slate-400" />
                              ) : null}
                            </button>
                          );
                        })}

                        {/* Assignments list inside modules */}
                        {!isLiveStudent && modAssignments.map(assign => {
                          const hasSub = submissions.some(s => s.assignment === assign.id);
                          const assignLock = assignmentLockStatus[assign.id];
                          const assignLocked = isLiveStudent ? false : Boolean(assignLock?.isLocked);
                          return (
                            <button
                              key={assign.id}
                              disabled={assignLocked}
                              title={assignLocked ? (assignLock?.lockReason || 'Assignment locked') : assign.title}
                              onClick={() => {
                                if (assignLocked) {
                                  toast.error(assignLock?.lockReason || 'Complete module lessons and quiz to unlock homework assignment!', { id: `locked-assign-${assign.id}` });
                                  return;
                                }
                                setActiveAssignment(assign);
                                setActiveLesson(null);
                                setActiveQuiz(null);
                                setForceRetakeQuizId(null);
                              }}
                              className={`w-full text-left p-2 rounded-xl text-[11px] flex items-center gap-2 border transition-all ${
                                hasSub 
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80 hover:bg-emerald-100/80 font-bold' 
                                  : assignLocked 
                                  ? 'opacity-45 cursor-not-allowed text-slate-400 border-transparent bg-slate-50/50' 
                                  : 'text-sky-800 bg-sky-50 border-sky-200 hover:bg-sky-100/80 font-semibold cursor-pointer'
                              }`}
                            >
                              <ClipboardList size={11} className={hasSub ? 'text-emerald-600 shrink-0' : 'shrink-0'} />
                              <span className="truncate flex-1 font-semibold">{hasSub ? `Homework: ${assign.title} - Submitted` : `Homework: ${assign.title}`}</span>
                              {hasSub ? (
                                <CheckCircle2 size={12} className="text-emerald-600 shrink-0" />
                              ) : assignLocked ? (
                                <Lock size={10} className="shrink-0 text-slate-400" />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Embedded AI Tutor Interface in Right Sidebar */
              <div className="h-[430px] border border-border/80 rounded-2xl overflow-hidden shadow-sm">
                <HadescoreAITutorCore
                  lessonId={activeLesson?.id || null}
                  courseId={course.id}
                  lessonTitle={activeLesson?.title || course.title}
                  compact={true}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom spacing */}

      {/* Course 100% Completion Celebration Modal */}
      <CourseCompletionModal
        isOpen={showCompletionModal}
        onClose={() => setShowCompletionModal(false)}
        courseTitle={course.title}
        studentName={studentDisplayName}
        certificateCode={currentCertCode}
        onOpenReview={() => setShowReviewModal(true)}
      />

      {/* Course Star Rating & Review Modal */}
      <CourseReviewModal
        isOpen={showReviewModal}
        onClose={() => setShowReviewModal(false)}
        courseId={course.id}
        courseTitle={course.title}
      />
    </div>
  );
};
