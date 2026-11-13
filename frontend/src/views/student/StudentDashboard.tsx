import React, { useState, useEffect, Suspense, lazy } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../../services/api';

// Smooth skeleton fallback
const TabFallback: React.FC = () => (
  <div className="w-full space-y-6 animate-pulse p-6">
    <div className="h-8 w-64 bg-slate-200/60 dark:bg-slate-800/60 rounded-xl"></div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="h-32 bg-slate-200/50 dark:bg-slate-800/50 rounded-2xl"></div>
      <div className="h-32 bg-slate-200/50 dark:bg-slate-800/50 rounded-2xl"></div>
      <div className="h-32 bg-slate-200/50 dark:bg-slate-800/50 rounded-2xl"></div>
    </div>
    <div className="h-80 bg-slate-200/40 dark:bg-slate-800/40 rounded-2xl"></div>
  </div>
);

// Dynamic Lazy Student tabs
const DashboardTab = lazy(() => import('./tabs/DashboardTab').then(m => ({ default: m.DashboardTab })));
const CoursesTab = lazy(() => import('./tabs/CoursesTab').then(m => ({ default: m.CoursesTab })));
const CoursePlayer = lazy(() => import('./tabs/CoursePlayer').then(m => ({ default: m.CoursePlayer })));
const AssignmentsTab = lazy(() => import('./tabs/AssignmentsTab').then(m => ({ default: m.AssignmentsTab })));
const CertificatesTab = lazy(() => import('./tabs/CertificatesTab').then(m => ({ default: m.CertificatesTab })));
const DiscussionTab = lazy(() => import('./tabs/DiscussionTab').then(m => ({ default: m.DiscussionTab })));
const CodeSandboxTab = lazy(() => import('./tabs/CodeSandboxTab'));
const AITutorDrawer = lazy(() => import('./tabs/AITutorDrawer').then(m => ({ default: m.AITutorDrawer })));
const StudentMeetingsTab = lazy(() => import('./tabs/StudentMeetingsTab').then(m => ({ default: m.StudentMeetingsTab || m.default })));
const LiveRecordingsTimelineTab = lazy(() => import('./tabs/LiveRecordingsTimelineTab').then(m => ({ default: m.LiveRecordingsTimelineTab || m.default })));

// Reusable components
const StudentProfile = lazy(() => import('../../components/student/StudentProfile'));
const Leaderboard = lazy(() => import('../../components/student/Leaderboard'));
const AchievementsBadges = lazy(() => import('../../components/student/AchievementsBadges'));

interface Course {
  id: number;
  title: string;
  description: string;
}

const StudentDashboard: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useSelector((state: RootState) => state.auth);

  const [activeCourse, setActiveCourse] = useState<Course | null>(null);

  // AI Tutor Drawer States
  const [aiTutorOpen, setAiTutorOpen] = useState(false);
  const [aiTutorLessonId, setAiTutorLessonId] = useState<number | null>(null);
  const [aiTutorCourseId, setAiTutorCourseId] = useState<number | null>(null);

  React.useEffect(() => {
    // Preload student tab chunks in background for 0ms transitions
    import('./tabs/DashboardTab');
    import('./tabs/CoursesTab');
    import('./tabs/LiveRecordingsTimelineTab');
    import('./tabs/CoursePlayer');
    import('./tabs/StudentMeetingsTab');
    import('./tabs/AssignmentsTab');
    import('./tabs/CertificatesTab');
    import('./tabs/DiscussionTab');
    import('./tabs/AITutorDrawer');
    import('../../components/student/StudentProfile');
    import('../../components/student/Leaderboard');
    import('../../components/student/AchievementsBadges');
  }, []);

  // Strict track logic: Course students only have course data, Live students only have live data
  const isLiveRoute = location.pathname.startsWith('/live-student') || location.pathname.startsWith('/live');
  const studentType = (user as any)?.student_type || (user as any)?.student_profile?.student_type;

  const isLive = 
    studentType === 'LIVE' || 
    studentType === 'LIVE_CLASS' || 
    Boolean((user as any)?.enrolled_categories?.length) ||
    Boolean((user as any)?.student_profile?.enrolled_categories?.length) ||
    localStorage.getItem('studentLiveMode') === 'true' ||
    isLiveRoute;

  const handleNavigate = (path: string) => {
    const prefix = isLive ? '/live-student' : '/student';
    if (path === 'courses' || path === 'videos') {
      navigate(`${prefix}/courses`);
    } else if (path === 'live' || path === 'doubts' || path === 'sessions' || path === 'meetings') {
      navigate(`${prefix}/meetings`);
    } else if (path === 'assignments') {
      navigate(`${prefix}/assignments`);
    } else if (path === 'certificates') {
      if (isLive) {
        navigate('/live-student');
      } else {
        navigate('/student/certificates');
      }
    } else if (path === 'sandbox' || path === 'ide') {
      navigate(`${prefix}/sandbox`);
    } else if (path === 'forum' || path === 'community') {
      navigate(`${prefix}/forum`);
    } else if (path === 'profile') {
      navigate(`${prefix}/profile`);
    } else if (path === 'leaderboard') {
      navigate(`${prefix}/leaderboard`);
    } else if (path === 'achievements') {
      navigate(`${prefix}/achievements`);
    } else {
      navigate(`${prefix}/${path.replace(/^\//, '')}`);
    }
  };

  const handleOpenAITutor = (lessonId: number | null, courseId: number) => {
    setAiTutorLessonId(lessonId);
    setAiTutorCourseId(courseId);
    setAiTutorOpen(true);
  };

  const renderActiveTab = () => {
    const path = location.pathname.replace(/\/$/, '');
    
    switch (path) {
      // Course Player & Video Replays
      case '/student/courses':
      case '/live-student/videos':
      case '/live-student/courses':
        // Live Mode Student strictly sees Chronological Session Replay Timeline
        if (isLive) {
          return <LiveRecordingsTimelineTab />;
        }
        if (activeCourse) {
          return (
            <CoursePlayer 
              course={activeCourse} 
              onBack={() => setActiveCourse(null)}
              onOpenAITutor={handleOpenAITutor}
            />
          );
        }
        return <CoursesTab onOpenCourse={(c) => setActiveCourse(c)} />;
      
      // Hadescore Meet & Doubt Clearing Sessions
      case '/student/meetings':
      case '/live-student/meetings':
      case '/student/doubts':
      case '/student/live':
      case '/live-student/sessions':
        return <StudentMeetingsTab />;
      
      // Assignments
      case '/student/assignments':
      case '/live-student/assignments':
        return <AssignmentsTab />;
      
      // Certificates (Course students)
      case '/student/certificates':
      case '/live-student/certificates':
        return isLive ? (
          <DashboardTab 
            onNavigate={handleNavigate}
            onOpenCourse={(cId) => {
              api.get(`courses/list/${cId}/`).then(res => {
                setActiveCourse(res.data);
                navigate('/student/courses');
              });
            }}
          />
        ) : <CertificatesTab />;

      // Interactive Multi-Language Code Sandbox & IDE
      case '/sandbox':
      case '/student/sandbox':
      case '/live-student/sandbox':
        return <CodeSandboxTab />;
      
      // Profile & Settings
      case '/student/profile':
      case '/live-student/profile':
        return <StudentProfile />;
      
      // Achievements
      case '/student/achievements':
      case '/live-student/achievements':
        return <AchievementsBadges />;
      
      // Leaderboard
      case '/student/leaderboard':
      case '/live-student/leaderboard':
        return <Leaderboard />;
      
      // Q&A Discussion Forum
      case '/student/forum':
      case '/live-student/forum':
        return <DiscussionTab />;
      
      // Dashboard Home
      case '/student':
      case '/live-student':
      case '/live-student/dashboard':
      default:
        return (
          <DashboardTab 
            onNavigate={handleNavigate}
            onOpenCourse={(cId) => {
              api.get(`courses/list/${cId}/`).then(res => {
                setActiveCourse(res.data);
                navigate('/student/courses');
              });
            }}
          />
        );
    }
  };

  return (
    <div className="relative">
      <Suspense fallback={<TabFallback />}>
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname + (activeCourse ? `-course-${activeCourse.id}` : '')}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {renderActiveTab()}
          </motion.div>
        </AnimatePresence>

        {/* AI Tutor Drawer slide-out */}
        {aiTutorCourseId && (
          <AITutorDrawer 
            isOpen={aiTutorOpen}
            onClose={() => setAiTutorOpen(false)}
            lessonId={aiTutorLessonId}
            courseId={aiTutorCourseId}
          />
        )}
      </Suspense>
    </div>
  );
};

export default StudentDashboard;
