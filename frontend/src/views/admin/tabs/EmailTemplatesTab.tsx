import React, { useState, useEffect } from 'react';
import { Mail, Save, Eye, CheckCircle2, Sparkles, Send, X, Loader2 } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import api from '../../../services/api';

const INITIAL_COURSE_STUDENT_SUBJECT = 'Welcome to Hadescore LMS - Student Account Details & Portal Access';
const INITIAL_COURSE_STUDENT_BODY = `Dear {{full_name}},

Welcome to Hadescore LMS. Your Course Student account has been successfully provisioned.

Below are your official account credentials and access details:

ACCOUNT CREDENTIALS
--------------------------------------------------
Student Name: {{full_name}}
Registered Email: {{email}}
Account Role: {{role}}
Temporary Password: {{password}}

PORTAL ACCESS
--------------------------------------------------
Access your course learning dashboard using the link below:
{{login_url}}

GETTING STARTED
--------------------------------------------------
1. Sign in to the student portal using your registered credentials provided above.
2. For account security, update your temporary password under Profile Settings upon initial sign-in.
3. Access your enrolled courses, review syllabus modules, and begin your self-paced learning journey.

SUPPORT & ASSISTANCE
--------------------------------------------------
If you require assistance or have inquiries, please contact our support team at support@hadescoretech.com.

Best regards,

Academic Administration
Hadescore Technologies`;

const INITIAL_LIVE_STUDENT_SUBJECT = 'Welcome to Hadescore LMS - Live Mentoring Student Account Details & Portal Access';
const INITIAL_LIVE_STUDENT_BODY = `Dear {{full_name}},

Welcome to Hadescore LMS. Your Live Mentoring Student account has been successfully provisioned.

Below are your official account credentials and access details:

ACCOUNT CREDENTIALS
--------------------------------------------------
Student Name: {{full_name}}
Registered Email: {{email}}
Account Role: {{role}}
Temporary Password: {{password}}

PORTAL ACCESS
--------------------------------------------------
Access your live student dashboard using the link below:
{{login_url}}

GETTING STARTED
--------------------------------------------------
1. Sign in to the live student portal using your registered credentials provided above.
2. For account security, update your temporary password under Profile Settings upon initial sign-in.
3. Review your live class schedule, join scheduled mentoring sessions, and access course resources.

SUPPORT & ASSISTANCE
--------------------------------------------------
If you require assistance or have inquiries, please contact our support team at support@hadescoretech.com.

Best regards,

Academic Administration
Hadescore Technologies`;

const INITIAL_STAFF_SUBJECT = 'Welcome to Hadescore LMS - Faculty & Mentor Account Details & Portal Access';
const INITIAL_STAFF_BODY = `Dear {{full_name}},

Welcome to Hadescore LMS. Your Staff & Academic Mentor account has been successfully provisioned.

Below are your official account credentials and access details:

ACCOUNT CREDENTIALS
--------------------------------------------------
Mentor Name: {{full_name}}
Registered Email: {{email}}
Account Role: {{role}}
Temporary Password: {{password}}

PORTAL ACCESS
--------------------------------------------------
Access your staff management portal using the link below:
{{login_url}}

GETTING STARTED
--------------------------------------------------
1. Sign in to the staff portal using your registered credentials provided above.
2. For account security, update your temporary password under Profile Settings upon initial sign-in.
3. Review your assigned student batches, schedule live mentoring classes, and evaluate coursework.

SUPPORT & ASSISTANCE
--------------------------------------------------
If you require assistance or have inquiries, please contact our support team at support@hadescoretech.com.

Best regards,

Academic Administration
Hadescore Technologies`;

const INITIAL_LIVE_CLASS_SUBJECT = 'Live Session Notification: {{session_title}}';
const INITIAL_LIVE_CLASS_BODY = `Dear {{student_name}},

A live mentoring session has been scheduled for your learning program.

Below are the session details and access information:

SESSION DETAILS
--------------------------------------------------
Session Topic: {{session_title}}
Instructor / Mentor: {{mentor_name}}
Scheduled Date & Time: {{scheduled_time}}

SESSION ACCESS
--------------------------------------------------
Join the live session directly using the link below:
{{meeting_link}}

IMPORTANT GUIDELINES
--------------------------------------------------
1. Please join the meeting room 5 minutes prior to the scheduled start time.
2. Ensure your audio and video equipment are tested and functioning properly.
3. Keep your questions and course materials prepared for interactive discussion.

SUPPORT & ASSISTANCE
--------------------------------------------------
If you experience connectivity issues or cannot attend, please notify your mentor or email support@hadescoretech.com.

Best regards,

Academic Administration
Hadescore Technologies`;

const INITIAL_LIVE_CLASS_REMINDER_SUBJECT = '[Reminder] Starting in 5 Minutes: {{session_title}} with {{mentor_name}}';
const INITIAL_LIVE_CLASS_REMINDER_BODY = `Dear {{student_name}},

Your scheduled live mentoring session is starting in 5 minutes!

SESSION DETAILS
--------------------------------------------------
Session Topic: {{session_title}}
Instructor / Mentor: {{mentor_name}}
Scheduled Time: {{scheduled_time}}
Meeting ID: {{meeting_id}}

DIRECT ROOM ACCESS
--------------------------------------------------
Click the link below to enter the live meeting room directly:
{{meeting_link}}

IMPORTANT PREPARATION
--------------------------------------------------
1. Please ensure your camera and microphone are tested and ready.
2. Join the session promptly to avoid missing introductory briefings and live code checkpoints.
3. Keep your questions and relevant project files open for interactive mentoring.

SUPPORT & ASSISTANCE
--------------------------------------------------
If you experience connectivity issues, please notify your mentor or email support@hadescoretech.com.

Best regards,

Academic Operations
Hadescore Technologies`;

const INITIAL_COURSE_COMPLETED_SUBJECT = 'Course Completion Certificate - {{course_title}}';
const INITIAL_COURSE_COMPLETED_BODY = `Dear {{student_name}},

Congratulations on successfully completing 100% of your course program, {{course_title}}.

Your official Certificate of Completion has been verified and issued by Hadescore Technologies. Below are your certification details:

CERTIFICATION DETAILS
--------------------------------------------------
Student Name: {{student_name}}
Course Completed: {{course_title}}
Certificate Code: {{certificate_code}}
Date of Issue: {{completion_date}}

CERTIFICATE ACCESS
--------------------------------------------------
Access and download your verified certificate using the link below:
{{login_url}}

NEXT STEPS
--------------------------------------------------
1. Sign in to your student dashboard using the link provided above.
2. Navigate to the Certificates section in your student portal.
3. Download your high-resolution verified PDF certificate for your portfolio and credentials.

SUPPORT & ASSISTANCE
--------------------------------------------------
For certificate verification inquiries or additional assistance, please contact us at support@hadescoretech.com.

Best regards,

Academic Administration
Hadescore Technologies`;

type EmailTemplateKey = 'STUDENT' | 'LIVE_STUDENT' | 'STAFF' | 'LIVE_CLASS' | 'LIVE_CLASS_REMINDER' | 'COURSE_COMPLETED';

export const EmailTemplatesTab: React.FC = () => {
  const [liveMode, setLiveMode] = useState(localStorage.getItem('super_adminLiveMode') === 'true');
  const [activeRole, setActiveRole] = useState<EmailTemplateKey>(() => {
    const isLive = localStorage.getItem('super_adminLiveMode') === 'true';
    return isLive ? 'LIVE_STUDENT' : 'STUDENT';
  });

  const [subject, setSubject] = useState(INITIAL_COURSE_STUDENT_SUBJECT);
  const [body, setBody] = useState(INITIAL_COURSE_STUDENT_BODY);
  const [previewMode, setPreviewMode] = useState(false);
  const [isSaved, setIsSaved] = useState(true);
  
  const [subjectSettingId, setSubjectSettingId] = useState<number | null>(null);
  const [bodySettingId, setBodySettingId] = useState<number | null>(null);
  const [, setLoading] = useState(true);
  const [showTestModal, setShowTestModal] = useState(false);
  const [testEmailAddress, setTestEmailAddress] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  useEffect(() => {
    const handleStorage = () => {
      const isLive = localStorage.getItem('super_adminLiveMode') === 'true';
      setLiveMode(isLive);
      setActiveRole(isLive ? 'LIVE_STUDENT' : 'STUDENT');
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const getTemplateKeys = (role: EmailTemplateKey) => {
    switch (role) {
      case 'LIVE_STUDENT':
        return {
          subjectKey: 'welcome_email_live_student_subject',
          bodyKey: 'welcome_email_live_student_body',
          defaultSubject: INITIAL_LIVE_STUDENT_SUBJECT,
          defaultBody: INITIAL_LIVE_STUDENT_BODY,
        };
      case 'STAFF':
        return {
          subjectKey: 'welcome_email_staff_subject',
          bodyKey: 'welcome_email_staff_body',
          defaultSubject: INITIAL_STAFF_SUBJECT,
          defaultBody: INITIAL_STAFF_BODY,
        };
      case 'LIVE_CLASS':
        return {
          subjectKey: 'live_class_email_subject',
          bodyKey: 'live_class_email_body',
          defaultSubject: INITIAL_LIVE_CLASS_SUBJECT,
          defaultBody: INITIAL_LIVE_CLASS_BODY,
        };
      case 'LIVE_CLASS_REMINDER':
        return {
          subjectKey: 'live_class_reminder_email_subject',
          bodyKey: 'live_class_reminder_email_body',
          defaultSubject: INITIAL_LIVE_CLASS_REMINDER_SUBJECT,
          defaultBody: INITIAL_LIVE_CLASS_REMINDER_BODY,
        };
      case 'COURSE_COMPLETED':
        return {
          subjectKey: 'course_completion_email_subject',
          bodyKey: 'course_completion_email_body',
          defaultSubject: INITIAL_COURSE_COMPLETED_SUBJECT,
          defaultBody: INITIAL_COURSE_COMPLETED_BODY,
        };
      case 'STUDENT':
      default:
        return {
          subjectKey: 'welcome_email_student_subject',
          bodyKey: 'welcome_email_student_body',
          defaultSubject: INITIAL_COURSE_STUDENT_SUBJECT,
          defaultBody: INITIAL_COURSE_STUDENT_BODY,
        };
    }
  };

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setLoading(true);
        const res = await api.get('core/settings/');
        const settingsList = res.data || [];
        
        const { subjectKey, bodyKey, defaultSubject, defaultBody } = getTemplateKeys(activeRole);

        const subj = settingsList.find((s: any) => s.key === subjectKey);
        const bdy = settingsList.find((s: any) => s.key === bodyKey);

        if (subj) {
          setSubject(subj.value);
          setSubjectSettingId(subj.id);
        } else {
          setSubject(defaultSubject);
          setSubjectSettingId(null);
        }

        if (bdy) {
          setBody(bdy.value);
          setBodySettingId(bdy.id);
        } else {
          setBody(defaultBody);
          setBodySettingId(null);
        }
        setIsSaved(true);
      } catch (err) {
        toast.error('Failed to load email template settings.');
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, [activeRole]);

  const handleBodyChange = (val: string) => {
    setBody(val);
    setIsSaved(false);
  };

  const handleSubjectChange = (val: string) => {
    setSubject(val);
    setIsSaved(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const { subjectKey, bodyKey } = getTemplateKeys(activeRole);

    try {
      // Save subject setting
      if (subjectSettingId !== null) {
        await api.put(`core/settings/${subjectSettingId}/`, {
          key: subjectKey,
          value: subject
        });
      } else {
        const res = await api.post('core/settings/', {
          key: subjectKey,
          value: subject
        });
        setSubjectSettingId(res.data.id);
      }

      // Save body setting
      if (bodySettingId !== null) {
        await api.put(`core/settings/${bodySettingId}/`, {
          key: bodyKey,
          value: body
        });
      } else {
        const res = await api.post('core/settings/', {
          key: bodyKey,
          value: body
        });
        setBodySettingId(res.data.id);
      }

      setIsSaved(true);
      toast.success('Email template saved successfully.');
    } catch (err) {
      toast.error('Failed to save email template.');
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const recipient = testEmailAddress.trim();
    if (!recipient || !recipient.includes('@')) {
      toast.error('Please enter a valid recipient email address.');
      return;
    }
    try {
      setSendingTest(true);
      const res = await api.post('core/test-email/', {
        to: recipient,
        subject,
        body,
        template: activeRole,
      });
      if (res.data?.status === 'success') {
        toast.success(res.data?.message || `Test email dispatched to ${recipient}!`);
        setShowTestModal(false);
      } else {
        toast.error(res.data?.message || 'Failed to dispatch test email.');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'SMTP delivery failed. Please verify credentials.');
    } finally {
      setSendingTest(false);
    }
  };

  const previewText = activeRole === 'LIVE_CLASS'
    ? body
        .replace(/\{\{\s*student_name\s*\}\}/g, 'John Doe')
        .replace(/\{\{\s*full_name\s*\}\}/g, 'John Doe')
        .replace(/\{\{\s*session_title\s*\}\}/g, 'Python & React Live Mentoring Session')
        .replace(/\{\{\s*mentor_name\s*\}\}/g, 'Raj Hariraj')
        .replace(/\{\{\s*scheduled_time\s*\}\}/g, 'Aug 10, 2026 at 10:00 AM')
        .replace(/\{\{\s*meeting_link\s*\}\}/g, 'https://meet.google.com/abc-defg-hij')
    : activeRole === 'LIVE_CLASS_REMINDER'
    ? body
        .replace(/\{\{\s*student_name\s*\}\}/g, 'John Doe')
        .replace(/\{\{\s*full_name\s*\}\}/g, 'John Doe')
        .replace(/\{\{\s*session_title\s*\}\}/g, 'Python & React Live Mentoring Session')
        .replace(/\{\{\s*mentor_name\s*\}\}/g, 'Raj Hariraj')
        .replace(/\{\{\s*scheduled_time\s*\}\}/g, 'Aug 10, 2026 at 10:00 AM')
        .replace(/\{\{\s*meeting_id\s*\}\}/g, 'MTG-882-910')
        .replace(/\{\{\s*meeting_link\s*\}\}/g, 'https://meet.google.com/abc-defg-hij')
    : activeRole === 'COURSE_COMPLETED'
    ? body
        .replace(/\{\{\s*student_name\s*\}\}/g, 'John Doe')
        .replace(/\{\{\s*full_name\s*\}\}/g, 'John Doe')
        .replace(/\{\{\s*course_title\s*\}\}/g, 'Full Stack Web Development')
        .replace(/\{\{\s*course_name\s*\}\}/g, 'Full Stack Web Development')
        .replace(/\{\{\s*certificate_code\s*\}\}/g, 'HC-CERT-100892')
        .replace(/\{\{\s*certificate_url\s*\}\}/g, 'https://lms-student-v2lg.onrender.com/media/certificates/HC-CERT-100892.pdf')
        .replace(/\{\{\s*download_url\s*\}\}/g, 'https://lms-student-v2lg.onrender.com/media/certificates/HC-CERT-100892.pdf')
        .replace(/\{\{\s*completion_date\s*\}\}/g, 'Aug 10, 2026')
    : activeRole === 'LIVE_STUDENT'
    ? body
        .replace(/\{\{\s*full_name\s*\}\}/g, 'Kavitha S')
        .replace(/\{\{\s*email\s*\}\}/g, 'kavitha@gmail.com')
        .replace(/\{\{\s*password\s*\}\}/g, 'hadescore123')
        .replace(/\{\{\s*login_url\s*\}\}/g, 'http://localhost:5173/student/live-login')
        .replace(/\{\{\s*role\s*\}\}/g, 'Live Student')
    : activeRole === 'STAFF'
    ? body
        .replace(/\{\{\s*full_name\s*\}\}/g, 'Raj Hariraj')
        .replace(/\{\{\s*email\s*\}\}/g, 'rajhariraj@gmail.com')
        .replace(/\{\{\s*password\s*\}\}/g, 'hadescore123')
        .replace(/\{\{\s*login_url\s*\}\}/g, 'http://localhost:5173/staff/login')
        .replace(/\{\{\s*role\s*\}\}/g, 'Staff / Mentor')
    : body
        .replace(/\{\{\s*full_name\s*\}\}/g, 'John Doe')
        .replace(/\{\{\s*email\s*\}\}/g, 'john.doe@gmail.com')
        .replace(/\{\{\s*password\s*\}\}/g, 'hadescore123')
        .replace(/\{\{\s*login_url\s*\}\}/g, 'http://localhost:5173/student/login')
        .replace(/\{\{\s*role\s*\}\}/g, 'Course Student');

  const availableTabs: { label: string; value: EmailTemplateKey }[] = [
    { label: 'Course Student Welcome', value: 'STUDENT' },
    { label: 'Live Student Welcome', value: 'LIVE_STUDENT' },
    { label: 'Staff / Mentor Welcome', value: 'STAFF' },
    { label: 'Live Session Scheduled', value: 'LIVE_CLASS' },
    { label: 'Live Class 5-Min Reminder', value: 'LIVE_CLASS_REMINDER' },
    { label: 'Certificate & Completion', value: 'COURSE_COMPLETED' },
  ];

  const currentVariables = activeRole === 'LIVE_CLASS'
    ? ['{{student_name}}', '{{session_title}}', '{{mentor_name}}', '{{scheduled_time}}', '{{meeting_link}}']
    : activeRole === 'LIVE_CLASS_REMINDER'
    ? ['{{student_name}}', '{{session_title}}', '{{mentor_name}}', '{{scheduled_time}}', '{{meeting_id}}', '{{meeting_link}}']
    : activeRole === 'COURSE_COMPLETED'
    ? ['{{student_name}}', '{{course_title}}', '{{certificate_code}}', '{{completion_date}}', '{{login_url}}', '{{download_url}}']
    : activeRole === 'STAFF'
    ? ['{{full_name}}', '{{email}}', '{{role}}', '{{password}}', '{{login_url}}']
    : ['{{full_name}}', '{{email}}', '{{role}}', '{{password}}', '{{login_url}}', '{{duration}}', '{{end_date}}'];

  return (
    <div className="space-y-6 text-xs max-w-5xl animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-card p-6 rounded-2xl border border-slate-200/90 dark:border-border shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-800 dark:text-foreground">System Email Templates</h1>
            <span className={`text-[10px] font-extrabold px-3 py-1 rounded-full uppercase tracking-wider shadow-xs ${
              liveMode ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700'
            }`}>
              {liveMode ? 'Live Mentoring Mode' : 'Course Portal Mode'}
            </span>
          </div>
          <p className="text-slate-500 dark:text-muted-foreground text-xs">
            {liveMode 
              ? 'Configure automated transactional emails for Live Mentoring students, scheduled sessions, and staff mentors.'
              : 'Configure automated transactional emails for Course students, doubt clearing sessions, and verified certificates.'}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          {isSaved && (
            <span className="flex items-center gap-1 text-[10px] px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/40 font-bold shadow-xs">
              <CheckCircle2 size={12} />
              <span>Saved & Active</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => setPreviewMode(p => !p)}
            className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 dark:bg-muted hover:bg-slate-200 dark:hover:bg-muted/80 text-slate-700 dark:text-foreground rounded-xl font-bold border border-slate-200 dark:border-border shadow-xs transition-all active:scale-95 cursor-pointer text-xs"
          >
            <Eye size={13} />
            <span>{previewMode ? 'Switch to Editor' : 'Live Email Preview'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowTestModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-xs transition-all active:scale-95 cursor-pointer"
          >
            <Send size={13} />
            <span>Send Test Email</span>
          </button>
        </div>
      </div>

      {/* Role Tabs */}
      <div className="flex flex-wrap gap-2 p-1.5 bg-slate-100/80 dark:bg-muted/60 border border-slate-200 dark:border-border/80 rounded-2xl w-fit">
        {availableTabs.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setActiveRole(tab.value)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs transition-all duration-200 ${
              activeRole === tab.value
                ? 'bg-white dark:bg-card text-slate-900 dark:text-foreground shadow-sm shadow-slate-200/50 scale-[1.02]'
                : 'text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-foreground hover:bg-white/60 dark:hover:bg-card/50'
            }`}
          >
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Template Editor Card */}
      <motion.div
        key={activeRole}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="bg-white dark:bg-card border border-slate-200/90 dark:border-border rounded-2xl shadow-sm overflow-hidden"
      >
        {/* Card header */}
        <div className="flex items-center gap-3.5 px-6 py-4 border-b border-slate-200/80 dark:border-border bg-slate-50/50 dark:bg-muted/20">
          <div className="p-2.5 bg-primary/10 text-primary rounded-xl shrink-0">
            <Mail size={18} />
          </div>
          <div>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-foreground">
              {activeRole === 'LIVE_CLASS' ? 'Live Mentoring Session Scheduled Notification Email' :
               activeRole === 'LIVE_CLASS_REMINDER' ? 'Live Class 5-Minute Reminder Email' :
               activeRole === 'LIVE_STUDENT' ? 'Live Class Student Welcome & Login Email' :
               activeRole === 'STAFF' ? 'Staff & Mentor Account Welcome Email' :
               activeRole === 'COURSE_COMPLETED' ? 'Course Completion & Certificate Email' :
               'Course Student Welcome & Login Email'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-muted-foreground mt-0.5">
              {activeRole === 'LIVE_CLASS' ? 'Dispatched via SMTP to assigned students when a mentor schedules a Live Mentoring Session' :
               activeRole === 'LIVE_CLASS_REMINDER' ? 'Dispatched via SMTP 5 minutes before scheduled start time directly to enrolled students' :
               activeRole === 'LIVE_STUDENT' ? 'Dispatched automatically when a Live Mentoring student is enrolled with Live Student Portal link' :
               activeRole === 'STAFF' ? 'Dispatched automatically when a Staff / Mentor account is created with Staff Portal link' :
               activeRole === 'COURSE_COMPLETED' ? 'Dispatched via SMTP directly to student inbox upon 100% course completion / certificate issuance' :
               'Dispatched automatically when a Course student is enrolled with Course Portal link'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-6">
          {/* Subject line */}
          <div className="space-y-1.5">
            <label className="block text-[11px] text-slate-600 dark:text-muted-foreground uppercase font-extrabold tracking-wider">
              Email Subject Line *
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => handleSubjectChange(e.target.value)}
              required
              className="w-full h-11 px-4 bg-slate-50/80 dark:bg-muted/40 border border-slate-200 dark:border-border rounded-xl outline-none focus:border-primary focus:bg-white dark:focus:bg-card font-semibold text-xs text-slate-800 dark:text-foreground transition-all shadow-xs"
              placeholder="Enter subject line"
            />
          </div>

          {/* Body / Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-[11px] text-slate-600 dark:text-muted-foreground uppercase font-extrabold tracking-wider">
                {previewMode ? 'Live Rendered Email Preview' : 'Email Content / Body Template *'}
              </label>
              <span className="text-[10px] text-slate-400 font-medium">
                Plain Text Delivery Format (Anti-Spam Optimized)
              </span>
            </div>

            {previewMode ? (
              <div className="rounded-2xl border border-slate-200 dark:border-border overflow-hidden shadow-xs bg-slate-900 text-slate-100">
                <div className="px-5 py-3 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">Subject:</span>
                    <span className="font-bold text-white">{subject}</span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 bg-emerald-950 text-emerald-400 border border-emerald-800 rounded-md font-bold">
                    Direct Inbox Delivery
                  </span>
                </div>
                <div className="p-6 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-200 bg-slate-900/90 max-h-[380px] overflow-y-auto">
                  {previewText}
                </div>
              </div>
            ) : (
              <textarea
                value={body}
                onChange={(e) => handleBodyChange(e.target.value)}
                required
                rows={13}
                className="w-full p-4 text-xs font-mono bg-slate-50/80 dark:bg-muted/40 border border-slate-200 dark:border-border rounded-xl outline-none resize-y focus:border-primary focus:bg-white dark:focus:bg-card text-slate-800 dark:text-foreground leading-relaxed transition-all shadow-xs"
                placeholder="Enter email body template"
              />
            )}
          </div>

          {/* Available placeholders info */}
          <div className="bg-slate-50/90 dark:bg-muted/30 border border-slate-200/80 dark:border-border/70 rounded-xl p-4 space-y-2">
            <p className="font-extrabold text-[10px] text-slate-600 dark:text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles size={12} className="text-primary" />
              <span>Available Dynamic Placeholders</span>
            </p>
            <div className="flex flex-wrap gap-2 pt-0.5">
              {currentVariables.map(v => (
                <button
                  type="button"
                  key={v}
                  onClick={() => {
                    handleBodyChange(body + ' ' + v);
                    toast.success(`Inserted ${v}`);
                  }}
                  className="font-mono text-[10px] px-2.5 py-1 rounded-lg bg-white dark:bg-card border border-slate-200 dark:border-border text-primary font-bold shadow-2xs hover:border-primary hover:bg-primary/5 transition-all"
                  title="Click to insert at end of body"
                >
                  {v}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-slate-400 dark:text-muted-foreground leading-relaxed pt-1">
              Click any variable chip to insert it. These will be automatically substituted with real student/session details upon dispatch.
            </p>
          </div>

          {/* Save button */}
          <button
            type="submit"
            className="w-full py-3 bg-primary text-primary-foreground font-bold rounded-xl flex items-center justify-center gap-2 shadow-md shadow-primary/20 hover:brightness-110 active:scale-98 transition-all text-xs cursor-pointer"
          >
            <Save size={15} />
            <span>Save Email Template</span>
          </button>
        </form>
      </motion.div>

      {/* Send Test Email Modal */}
      <AnimatePresence>
        {showTestModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white dark:bg-card border border-slate-200 dark:border-border rounded-2xl shadow-xl w-full max-w-md overflow-hidden"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-border/80 bg-slate-50/50 dark:bg-muted/20">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 rounded-lg">
                    <Send size={16} />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm text-slate-800 dark:text-foreground">Send Test Email</h3>
                    <p className="text-[11px] text-slate-400">Verify email layout and SMTP delivery</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTestModal(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-foreground hover:bg-slate-100 dark:hover:bg-muted transition-all cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSendTestEmail} className="p-6 space-y-4">
                <div className="p-3 bg-slate-50 dark:bg-muted/40 rounded-xl border border-slate-100 dark:border-border text-xs text-slate-600 dark:text-muted-foreground space-y-1">
                  <span className="font-bold text-slate-800 dark:text-foreground block">
                    Active Template: {availableTabs.find(t => t.value === activeRole)?.label}
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    Dynamic placeholders (e.g. &#123;&#123;full_name&#125;&#125;, &#123;&#123;login_url&#125;&#125;) will be replaced with realistic preview data.
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-extrabold text-slate-700 dark:text-muted-foreground uppercase tracking-wider">
                    Recipient Email Address *
                  </label>
                  <input
                    type="email"
                    value={testEmailAddress}
                    onChange={(e) => setTestEmailAddress(e.target.value)}
                    placeholder="e.g. your-email@gmail.com"
                    required
                    autoFocus
                    className="w-full h-11 px-4 bg-slate-50/80 dark:bg-muted/40 border border-slate-200 dark:border-border rounded-xl text-xs font-semibold outline-none focus:border-primary focus:bg-white dark:focus:bg-card transition-all"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowTestModal(false)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-border text-slate-600 dark:text-muted-foreground font-bold text-xs hover:bg-slate-100 dark:hover:bg-muted transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sendingTest}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 disabled:opacity-50 transition-all cursor-pointer"
                  >
                    {sendingTest ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <Send size={14} />
                        <span>Send Now</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
export default EmailTemplatesTab;
