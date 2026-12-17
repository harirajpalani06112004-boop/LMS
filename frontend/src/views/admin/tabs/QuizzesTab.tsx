import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import { 
  HelpCircle, Search, ArrowLeft, 
  Trash2, Users
} from 'lucide-react';
import { formatDisplayDateTime } from '../../../utils/dateTimeUtils';

interface QuizAttempt {
  id: number;
  student_email: string;
  student_first_name?: string;
  student_last_name?: string;
  student_name?: string;
  quiz_title: string;
  score: number;
  passed: boolean;
  completed_at: string;
}

export const QuizzesTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedStudentEmail, setSelectedStudentEmail] = useState<string | null>(null);

  const [liveMode, setLiveMode] = React.useState(localStorage.getItem('super_adminLiveMode') === 'true');
  React.useEffect(() => {
    const handleStorage = () => setLiveMode(localStorage.getItem('super_adminLiveMode') === 'true');
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Fetch Student Quiz Attempts
  const { data: attempts = [], refetch: refetchAttempts } = useQuery<QuizAttempt[]>({
    queryKey: ['staff-quiz-attempts-list', liveMode],
    queryFn: async () => {
      const res = await api.get('quizzes/attempts/?live_mode=false');
      return res.data;
    },
    refetchInterval: 30000
  });

  // Mutation to Delete Quiz Attempt
  const deleteAttemptMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`quizzes/attempts/${id}/`);
    },
    onSuccess: () => {
      refetchAttempts();
      queryClient.invalidateQueries({ queryKey: ['staff-quiz-attempts-list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      toast.success('Quiz attempt record deleted.');
    },
    onError: () => {
      toast.error('Failed to delete attempt.');
    }
  });

  const deleteStudentAttemptsMutation = useMutation({
    mutationFn: async (email: string) => {
      await api.delete(`quizzes/attempts/delete_student/?email=${encodeURIComponent(email)}`);
    },
    onSuccess: () => {
      refetchAttempts();
      queryClient.invalidateQueries({ queryKey: ['staff-quiz-attempts-list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      setSelectedStudentEmail(null);
      toast.success('Student quiz attempts deleted.');
    },
    onError: (err: any) => {
      const errMsg = err.response?.data?.error || 'Failed to delete student attempts.';
      toast.error(errMsg);
    }
  });

  const handleDeleteStudentAttempts = (email: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete all quiz attempts for ${name}?`)) {
      deleteStudentAttemptsMutation.mutate(email);
    }
  };

  // Group attempts by student email
  const studentMap = new Map<string, {
    email: string;
    name: string;
    attempts: QuizAttempt[];
  }>();

  attempts.forEach(att => {
    const email = att.student_email;
    if (!email) return;
    const name = att.student_first_name || att.student_last_name 
      ? `${att.student_first_name || ''} ${att.student_last_name || ''}`.trim()
      : att.student_name || 'Student';
    
    if (!studentMap.has(email)) {
      studentMap.set(email, {
        email,
        name,
        attempts: []
      });
    }
    studentMap.get(email)!.attempts.push(att);
  });

  const studentsList = Array.from(studentMap.values());

  // Filter student attempts based on search
  let filteredStudents = studentsList;
  const selectedStudentData = selectedStudentEmail ? studentMap.get(selectedStudentEmail) : null;
  let filteredAttemptsForStudent: QuizAttempt[] = [];

  if (selectedStudentEmail && selectedStudentData) {
    filteredAttemptsForStudent = selectedStudentData.attempts.filter(att =>
      att.quiz_title?.toLowerCase().includes(search.toLowerCase())
    );
  } else {
    filteredStudents = studentsList.filter(stu =>
      stu.name.toLowerCase().includes(search.toLowerCase()) ||
      stu.email.toLowerCase().includes(search.toLowerCase())
    );
  }

  return (
    <div className="space-y-6 text-xs animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Quiz Attempts & Results Ledger</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Monitor student quiz submissions, completion scores, retry counts, and pass rates across all courses.
          </p>
          <span className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/25 text-primary text-[10px] font-extrabold uppercase tracking-wider">
            <Users size={11} />
            All Students — Global Assessment View
          </span>
        </div>
      </div>

      {/* Filter and search */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-muted/20 border border-border/50 p-4 rounded-2xl">
        <span className="font-bold text-muted-foreground block">
          {selectedStudentData 
            ? `Student: ${selectedStudentData.name} (${filteredAttemptsForStudent.length} attempts recorded)`
            : `Total Students: ${studentsList.length} with recorded attempts`}
        </span>
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3.5 top-3 text-muted-foreground" size={14} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              selectedStudentData 
                ? "Search checkpoint quiz title..." 
                : "Search student by name or email..."
            }
            className="w-full h-10 pl-10 pr-4 bg-background border border-border rounded-xl outline-none focus:border-primary/45"
          />
        </div>
      </div>

      {/* Attempts Ledger View */}
      {selectedStudentData ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <button
              onClick={() => { setSelectedStudentEmail(null); setSearch(''); }}
              className="flex items-center gap-1 text-primary font-bold hover:underline cursor-pointer"
            >
              <ArrowLeft size={13} />
              <span>Back to Student Roster</span>
            </button>
            <button
              onClick={() => handleDeleteStudentAttempts(selectedStudentData.email, selectedStudentData.name)}
              className="flex items-center gap-1 text-xs font-bold text-destructive hover:bg-destructive/10 px-3 py-1.5 rounded-xl border border-destructive/20 transition-colors w-fit cursor-pointer"
              title="Delete all attempts for this student"
            >
              <Trash2 size={13} />
              <span>Delete All Attempts</span>
            </button>
          </div>

          <div className="rounded-2xl border border-border bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border text-muted-foreground uppercase font-bold text-[10px] tracking-wider bg-muted/20">
                    <th className="py-3 px-4">Checkpoint Quiz</th>
                    <th className="py-3 px-4">Score</th>
                    <th className="py-3 px-4">Outcome</th>
                    <th className="py-3 px-4">Completed At</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredAttemptsForStudent.map(att => (
                    <tr key={att.id} className="hover:bg-muted/10 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-foreground/80">{att.quiz_title}</td>
                      <td className="py-3.5 px-4 font-mono font-bold text-xs">{att.score}%</td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1 text-[9px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${att.passed ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-500' : 'bg-destructive/10 border-destructive/25 text-destructive'}`}>
                          <span>{att.passed ? 'Passed' : 'Failed'}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-muted-foreground">
                        {formatDisplayDateTime(att.completed_at)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => { if (window.confirm('Delete this quiz attempt record?')) deleteAttemptMutation.mutate(att.id); }}
                          className="p-1.5 hover:bg-destructive/10 hover:text-destructive rounded-lg text-muted-foreground transition-colors cursor-pointer"
                          title="Delete Attempt Record"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredAttemptsForStudent.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-muted-foreground font-medium">
                        No quiz attempts matched your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStudents.map(stu => {
            const totalAtts = stu.attempts.length;
            const passedAtts = stu.attempts.filter(a => a.passed).length;
            const passRate = totalAtts > 0 ? Math.round((passedAtts / totalAtts) * 100) : 0;
            const avgScore = totalAtts > 0 ? Math.round(stu.attempts.reduce((acc, a) => acc + (a.score || 0), 0) / totalAtts) : 0;
            const initial = (stu.name || 'S').charAt(0).toUpperCase();

            return (
              <div
                key={stu.email}
                className="p-4 bg-card border border-border hover:border-primary/50 hover:shadow-md rounded-2xl flex flex-col justify-between space-y-4 transition-all duration-300 group cursor-pointer"
                onClick={() => { setSelectedStudentEmail(stu.email); setSearch(''); }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-primary/10 to-accent/15 border border-primary/10 flex items-center justify-center text-primary font-bold text-sm shadow-sm group-hover:scale-105 transition-transform duration-300 shrink-0">
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-foreground truncate group-hover:text-primary transition-colors">{stu.name}</h4>
                      <p className="text-[10px] text-muted-foreground truncate font-mono">{stu.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-extrabold text-primary bg-primary/5 border border-primary/15 px-2.5 py-1 rounded-xl">
                      {totalAtts} {totalAtts === 1 ? 'Att' : 'Atts'}
                    </span>
                    {totalAtts > 0 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteStudentAttempts(stu.email, stu.name);
                        }}
                        className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors cursor-pointer"
                        title="Delete all attempts"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/40 text-[10px]">
                  <div className="p-2 bg-muted/20 rounded-lg">
                    <span className="text-muted-foreground block text-[9px] uppercase font-extrabold tracking-wider">Pass Rate</span>
                    <span className={`text-xs font-bold block mt-0.5 ${passRate >= 50 ? 'text-emerald-500' : 'text-destructive'}`}>{passRate}%</span>
                  </div>
                  <div className="p-2 bg-muted/20 rounded-lg">
                    <span className="text-muted-foreground block text-[9px] uppercase font-extrabold tracking-wider">Avg Score</span>
                    <span className="text-xs font-bold text-foreground block mt-0.5">{avgScore}%</span>
                  </div>
                </div>
              </div>
            );
          })}
          {filteredStudents.length === 0 && (
            <div className="sm:col-span-2 lg:col-span-3 py-16 text-center text-muted-foreground bg-card border border-dashed border-border rounded-2xl">
              No student quiz attempts found matching your search.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const QuizTab = QuizzesTab;
export default QuizzesTab;
