import React, { useState, useRef, useEffect } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api';
import { uploadFileToCloud } from '../../../utils/uploadHelper';
import toast from 'react-hot-toast';
import { 
  Send, Mic, Paperclip, Smile, CheckCheck, 
  Clock, ShieldCheck, User, Sparkles, MessageSquare, 
  HelpCircle, RefreshCw, Bot, ChevronDown
} from 'lucide-react';
import { 
  VoiceNoteRecorder, 
  WhatsAppMessageBubble,
  WhatsAppDateDivider,
  WhatsAppReplyBar,
  WhatsAppEditBar,
  QUICK_EMOJIS
} from '../../../components/shared/WhatsAppChatComponents';

interface CommentItem {
  id: number;
  user: number;
  user_name: string;
  user_email?: string;
  user_role?: string;
  content: string;
  created_at: string;
  is_edited?: boolean;
  is_read?: boolean;
  reactions?: Record<string, number[]>;
}

interface DiscussionPost {
  id: number;
  course: number;
  user: number;
  user_name: string;
  user_email?: string;
  user_role?: string;
  title: string;
  content: string;
  created_at: string;
  is_edited?: boolean;
  is_read?: boolean;
  reactions?: Record<string, number[]>;
  comments: CommentItem[];
}

interface CourseItem {
  id: number;
  title: string;
}

export const DiscussionTab: React.FC = () => {
  const queryClient = useQueryClient();
  const { user, accessToken } = useSelector((state: RootState) => state.auth);
  const currentUserId = (user as any)?.id;

  const [messageText, setMessageText] = useState('');
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [replyingTo, setReplyingTo] = useState<{ sender: string; text: string } | null>(null);
  const [editingItem, setEditingItem] = useState<{ id: string | number; text: string; isPost: boolean; rawId: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const chatContainerRef = useRef<HTMLDivElement | null>(null);

  const isLive = window.location.pathname.includes('/live') || 
    (user as any)?.student_profile?.student_type === 'LIVE' || 
    (user as any)?.student_profile?.student_type === 'LIVE_CLASS' || 
    (user as any)?.student_type === 'LIVE_CLASS';

  // 1. Fetch Enrolled Courses for linking the primary post
  const { data: courses = [] } = useQuery<CourseItem[]>({
    queryKey: ['courses-dropdown-chat'],
    enabled: Boolean(accessToken && user),
    queryFn: async () => {
      const res = await api.get('courses/list/');
      return res.data;
    }
  });

  // 2. Fetch all Discussion Posts (Auto-refresh every 1.5s for real-time messaging)
  const { data: posts = [], isLoading, refetch } = useQuery<DiscussionPost[]>({
    queryKey: ['student-mentor-chat-thread', isLive ? 'LIVE' : 'COURSE'],
    enabled: Boolean(accessToken && user),
    refetchInterval: 1500,
    queryFn: async () => {
      const res = await api.get(`courses/discussions/posts/?live_mode=${isLive}&type=${isLive ? 'LIVE' : 'COURSE'}`);
      return res.data;
    }
  });

  // Find all posts belonging to this student (by email or user ID)
  const studentPosts = posts.filter(
    (p) =>
      (user?.email && p.user_email?.toLowerCase() === user.email.toLowerCase()) ||
      (currentUserId && p.user === currentUserId)
  );

  // Active 1-on-1 thread with Mentor
  const myThread = studentPosts.length > 0 ? studentPosts[0] : null;

  // Find latest mentor reply timestamp in thread
  let latestMentorTime = 0;
  studentPosts.forEach(post => {
    (post.comments || []).forEach(c => {
      if (c.user_role !== 'STUDENT') {
        const t = new Date(c.created_at).getTime();
        if (t > latestMentorTime) latestMentorTime = t;
      }
    });
  });

  // Compile full message sequence
  const allMessages: Array<{
    id: string;
    rawId: number;
    isPost: boolean;
    user: number;
    user_name: string;
    user_email?: string;
    user_role?: string;
    content: string;
    created_at: string;
    is_edited?: boolean;
    is_read?: boolean;
    reactions?: Record<string, number[]>;
    isStudent: boolean;
  }> = [];

  studentPosts.forEach((post) => {
    const isPostRead = Boolean(
      post.is_read || 
      (latestMentorTime > 0 && new Date(post.created_at).getTime() <= latestMentorTime)
    );

    allMessages.push({
      id: `post-${post.id}`,
      rawId: post.id,
      isPost: true,
      user: post.user,
      user_name: post.user_name,
      user_email: post.user_email,
      user_role: post.user_role,
      content: post.content,
      created_at: post.created_at,
      is_edited: post.is_edited,
      is_read: isPostRead,
      reactions: post.reactions,
      isStudent: true,
    });

    if (post.comments && post.comments.length > 0) {
      post.comments.forEach((c) => {
        const isFromStudent = Boolean(
          (user?.email && c.user_email?.toLowerCase() === user.email.toLowerCase()) ||
          (currentUserId && c.user === currentUserId) ||
          c.user_role === 'STUDENT'
        );

        const isCommentRead = Boolean(
          c.is_read ||
          (latestMentorTime > 0 && new Date(c.created_at).getTime() <= latestMentorTime)
        );

        allMessages.push({
          id: `comment-${c.id}`,
          rawId: c.id,
          isPost: false,
          user: c.user,
          user_name: c.user_name,
          user_email: c.user_email,
          user_role: c.user_role,
          content: c.content,
          created_at: c.created_at,
          is_edited: c.is_edited,
          is_read: isCommentRead,
          reactions: c.reactions,
          isStudent: isFromStudent,
        });
      });
    }
  });

  // Sort strictly chronological ASC
  allMessages.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  // Auto-scroll to bottom whenever messages update
  useEffect(() => {
    const scrollToBottom = () => {
      if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
      }
    };
    scrollToBottom();
    const t = setTimeout(scrollToBottom, 150);
    return () => clearTimeout(t);
  }, [allMessages.length]);

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (contentToSend: string) => {
      if (!contentToSend.trim()) return;

      let finalContent = contentToSend.trim();
      if (replyingTo) {
        finalContent = `[REPLY_TO:${replyingTo.text}]:${finalContent}`;
      }

      if (editingItem) {
        // Edit existing message
        if (editingItem.isPost) {
          await api.put(`courses/discussions/posts/${editingItem.rawId}/`, { content: finalContent });
        } else {
          await api.put(`courses/discussions/comments/${editingItem.rawId}/`, { content: finalContent });
        }
      } else if (!myThread) {
        // First message: Create the 1-on-1 direct mentor thread
        const primaryCourseId = (courses && courses.length > 0) ? courses[0]?.id : null;
        await api.post('courses/discussions/posts/', {
          title: `Direct Mentor Chat - ${user?.name || user?.email}`,
          content: finalContent,
          course: primaryCourseId || null,
        });
      } else {
        // Ongoing chat: Append comment
        await api.post('courses/discussions/comments/', {
          post: myThread.id,
          content: finalContent,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-mentor-chat-thread'] });
      setMessageText('');
      setReplyingTo(null);
      setEditingItem(null);
      setIsRecordingVoice(false);
      setShowEmojiPicker(false);
    },
    onError: () => {
      toast.error('Failed to send message. Please try again.');
    }
  });

  // Delete message mutation
  const deleteMessageMutation = useMutation({
    mutationFn: async ({ rawId, isPost }: { rawId: number; isPost: boolean }) => {
      if (isPost) {
        await api.delete(`courses/discussions/posts/${rawId}/`);
      } else {
        await api.delete(`courses/discussions/comments/${rawId}/`);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-mentor-chat-thread'] });
      toast.success('Message deleted.');
    },
    onError: () => {
      toast.error('Failed to delete message.');
    }
  });

  // Reaction mutation
  const reactMutation = useMutation({
    mutationFn: async ({ rawId, isPost, emoji }: { rawId: number; isPost: boolean; emoji: string }) => {
      if (isPost) {
        await api.post(`courses/discussions/posts/${rawId}/react/`, { emoji });
      } else {
        await api.post(`courses/discussions/comments/${rawId}/react/`, { emoji });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-mentor-chat-thread'] });
    }
  });

  const handleSendText = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!messageText.trim()) return;
    sendMessageMutation.mutate(messageText);
  };

  const handleSendVoiceNote = (dataUrl: string, durationStr: string) => {
    const formattedPayload = `[VOICE_NOTE]:${dataUrl}|duration:${durationStr}`;
    sendMessageMutation.mutate(formattedPayload);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const toastId = toast.loading(`Uploading ${file.name}...`);
    try {
      const uploaded = await uploadFileToCloud(file, {
        folder: 'discussion',
        onProgress: (pct) => {
          toast.loading(`Uploading ${file.name}... ${pct}%`, { id: toastId });
        },
      });
      const fileUrl = uploaded.cloud_url || uploaded.file_url || uploaded.url;
      const isImg = file.type.startsWith('image/');
      const payload = isImg ? `[IMAGE]:${fileUrl}` : `[FILE]:${file.name}|data:${fileUrl}`;
      toast.dismiss(toastId);
      sendMessageMutation.mutate(payload);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to upload file.', { id: toastId });
    } finally {
      e.target.value = '';
    }
  };

  const handleStartReply = (sender: string, text: string) => {
    setEditingItem(null);
    setReplyingTo({ sender, text });
  };

  const handleStartEdit = (id: string | number, currentText: string) => {
    const strId = String(id);
    const isPost = strId.startsWith('post-');
    const rawId = Number(strId.replace('post-', '').replace('comment-', ''));
    setReplyingTo(null);
    setEditingItem({ id, text: currentText, isPost, rawId });
    setMessageText(currentText);
  };

  const handleDeleteMessage = (id: string | number) => {
    if (!window.confirm('Delete this message?')) return;
    const strId = String(id);
    const isPost = strId.startsWith('post-');
    const rawId = Number(strId.replace('post-', '').replace('comment-', ''));
    deleteMessageMutation.mutate({ rawId, isPost });
  };

  const handleReact = (id: string | number, emoji: string) => {
    const strId = String(id);
    const isPost = strId.startsWith('post-');
    const rawId = Number(strId.replace('post-', '').replace('comment-', ''));
    reactMutation.mutate({ rawId, isPost, emoji });
  };

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] sm:h-[calc(100vh-160px)] min-h-[480px] sm:min-h-[520px] rounded-2xl sm:rounded-3xl overflow-hidden border border-slate-200/80 bg-white/95 shadow-sm backdrop-blur-xl">
      {/* ── Chat Header Bar (Clean Modern Glass) ── */}
      <div className="flex items-center justify-between px-3 sm:px-4 py-2 sm:py-3 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shrink-0 select-none">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 rounded-full bg-[#0052FF] flex items-center justify-center text-white font-bold text-sm shadow-xs">
              <ShieldCheck size={20} />
            </div>
            <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full"></span>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-sm text-[#0f172a]">Mentor Support & Discussion</h2>
              <span className="px-2 py-0.5 rounded-full bg-[#0052FF]/10 text-[#1e293b] font-extrabold text-[10px] border border-[#0052FF]/25">
                Official Helpdesk
              </span>
            </div>
            <p className="text-[11px] text-[#1e293b]/80 flex items-center gap-1 font-medium">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Online • Response within 24 hours</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            className="p-2 rounded-xl text-[#1e293b] hover:text-[#0f172a] hover:bg-[#0052FF]/10 transition-colors cursor-pointer"
            title="Refresh Chat"
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* ── Chat Body with Matching Modern LMS Background ── */}
      <div 
        ref={chatContainerRef}
        className="flex-1 overflow-y-auto p-4 space-y-1 relative"
        style={{
          backgroundColor: '#f8fafc',
          backgroundImage: `radial-gradient(#cbd5e1 0.75px, transparent 0.75px)`,
          backgroundSize: '16px 16px',
        }}
      >
        {/* Welcome Notice */}
        <div className="max-w-md mx-auto my-3 text-center select-none">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/90 border border-slate-200 text-slate-700 text-xs font-semibold shadow-2xs">
            <ShieldCheck size={13} className="text-[#0052FF] shrink-0" />
            <span>Messages are end-to-end secured. Your mentor receives instant notifications.</span>
          </div>
        </div>

        {/* Message Stream */}
        {allMessages.map((msg, idx) => {
          const prevMsg = allMessages[idx - 1];
          const showDateDivider = !prevMsg || 
            new Date(prevMsg.created_at).toDateString() !== new Date(msg.created_at).toDateString();

          const isMe = msg.isStudent;
          const canEditDelete = isMe || ['SUPER_ADMIN', 'ADMIN', 'STAFF'].includes(user?.role?.toUpperCase() || '');

          return (
            <React.Fragment key={msg.id}>
              {showDateDivider && <WhatsAppDateDivider dateStr={msg.created_at} />}
              <WhatsAppMessageBubble
                id={msg.id}
                isMe={isMe}
                senderName={msg.user_name}
                senderRole={msg.user_role}
                content={msg.content}
                createdAt={msg.created_at}
                isEdited={msg.is_edited}
                isRead={msg.is_read}
                reactions={msg.reactions}
                currentUserId={currentUserId}
                onReply={handleStartReply}
                onEdit={handleStartEdit}
                onDelete={handleDeleteMessage}
                onReact={handleReact}
                canEditDelete={canEditDelete}
              />
            </React.Fragment>
          );
        })}

        {allMessages.length === 0 && !isLoading && (
          <div className="flex flex-col items-center justify-center h-full text-center p-8 select-none">
            <div className="w-16 h-16 rounded-3xl bg-white shadow-xs flex items-center justify-center text-[#0052FF] mb-3 border border-[#e2e8f0]">
              <ShieldCheck size={32} />
            </div>
            <h3 className="font-bold text-base text-[#0f172a]">No messages yet</h3>
            <p className="text-xs text-[#1e293b] max-w-sm mt-1">
              Ask any question regarding your lessons, code, or assignments below. Your mentor will contact you and resolve your query within 24 hours.
            </p>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* ── Footer Input Area (Clean Modern Glass) ── */}
      <div className="p-3 bg-white/95 backdrop-blur-md border-t border-slate-200/80 shrink-0">
        {/* Reply Preview Bar */}
        {replyingTo && (
          <WhatsAppReplyBar
            sender={replyingTo.sender}
            text={replyingTo.text}
            onCancel={() => setReplyingTo(null)}
          />
        )}

        {/* Edit Preview Bar */}
        {editingItem && (
          <WhatsAppEditBar
            onCancel={() => {
              setEditingItem(null);
              setMessageText('');
            }}
          />
        )}

        {/* Voice Recording View */}
        {isRecordingVoice ? (
          <VoiceNoteRecorder
            onSendVoiceNote={handleSendVoiceNote}
            onCancel={() => setIsRecordingVoice(false)}
          />
        ) : (
          <div className="flex items-center gap-2 relative">
            {/* Emoji Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                className="p-2.5 rounded-full text-[#1e293b] hover:text-[#0f172a] hover:bg-[#0052FF]/10 transition-colors cursor-pointer"
                title="Insert Emoji"
              >
                <Smile size={20} />
              </button>

              {showEmojiPicker && (
                <div 
                  className="absolute bottom-full left-0 mb-2 z-50 flex items-center gap-1.5 p-2 bg-white border border-[#e2e8f0] rounded-2xl shadow-xl animate-fade-in"
                  onMouseLeave={() => setShowEmojiPicker(false)}
                >
                  {['👍', '❤️', '😂', '🔥', '🎉', '💡', '❓', '✅', '🙏'].map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        setMessageText((prev) => prev + emoji);
                        setShowEmojiPicker(false);
                      }}
                      className="text-lg p-1.5 hover:scale-125 transition-transform rounded-lg hover:bg-[#f8fafc] cursor-pointer"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Attachment Button */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              className="hidden"
              accept="image/*,.pdf,.doc,.docx,.zip,.txt"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2.5 rounded-full text-[#1e293b] hover:text-[#0f172a] hover:bg-[#0052FF]/10 transition-colors cursor-pointer"
              title="Attach File or Image"
            >
              <Paperclip size={20} />
            </button>

            {/* Chat Input Field */}
            <form onSubmit={handleSendText} className="flex-1 flex items-center">
              <input
                type="text"
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder={
                  editingItem
                    ? "Edit your message..."
                    : replyingTo
                    ? `Reply to ${replyingTo.sender}...`
                    : "Type a message or doubt here..."
                }
                className="w-full py-2.5 px-4 bg-slate-50/70 hover:bg-white focus:bg-white rounded-full border border-slate-200 text-xs sm:text-[13px] outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/10 shadow-2xs font-normal text-[#0f172a] placeholder-slate-400 transition-all"
              />
            </form>

            {/* Voice Mic or Send Button */}
            {messageText.trim() ? (
              <button
                type="button"
                onClick={handleSendText}
                disabled={sendMessageMutation.isPending}
                className="p-2.5 rounded-full bg-[#0052FF] hover:bg-[#0043d9] text-white shadow-xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                title={editingItem ? "Update Message" : "Send Message"}
              >
                <Send size={18} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsRecordingVoice(true)}
                className="p-2.5 rounded-full bg-[#0052FF] hover:bg-[#0043d9] text-white shadow-xs transition-all active:scale-95 cursor-pointer"
                title="Record Voice Note"
              >
                <Mic size={18} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default DiscussionTab;
