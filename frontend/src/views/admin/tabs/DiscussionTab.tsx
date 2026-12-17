import React, { useState, useRef, useEffect } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../../services/api';
import { uploadFileToCloud } from '../../../utils/uploadHelper';
import toast from 'react-hot-toast';
import { 
  Send, Mic, Paperclip, Smile, CheckCheck, 
  Search, ShieldCheck, User, Trash2, CheckCircle, 
  MessageSquare, RefreshCw, Clock, ArrowLeft, Bot, Sparkles
} from 'lucide-react';
import { 
  VoiceNoteRecorder, 
  WhatsAppMessageBubble,
  WhatsAppDateDivider,
  WhatsAppReplyBar,
  WhatsAppEditBar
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
  reactions?: Record<string, number[]>;
  comments: CommentItem[];
}

interface DiscussionTabProps {
  type?: 'COURSE' | 'LIVE';
}

export const DiscussionTab: React.FC<DiscussionTabProps> = ({ type: propType }) => {
  const queryClient = useQueryClient();
  const { user } = useSelector((state: RootState) => state.auth);
  const currentUserId = (user as any)?.id;
  const isLive = propType
    ? propType === 'LIVE'
    : (
        window.location.pathname.includes('/live') ||
        localStorage.getItem('super_adminLiveMode') === 'true' ||
        localStorage.getItem('live_mode') === 'true'
      );

  const [search, setSearch] = useState('');
  const [selectedStudentPostId, setSelectedStudentPostId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [replyingTo, setReplyingTo] = useState<{ sender: string; text: string } | null>(null);
  const [editingItem, setEditingItem] = useState<{ id: string | number; text: string; isPost: boolean; rawId: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const chatContainerRef = useRef<HTMLDivElement | null>(null);

  // 1. Fetch Student Discussion Threads
  const { data: posts = [], isLoading, refetch } = useQuery<DiscussionPost[]>({
    queryKey: ['admin-discussion-threads', isLive ? 'LIVE' : 'COURSE'],
    refetchInterval: 10000,
    queryFn: async () => {
      const res = await api.get(`courses/discussions/posts/?live_mode=${isLive}&type=${isLive ? 'LIVE' : 'COURSE'}`);
      return res.data;
    }
  });

  // Filter students by name or email
  const filteredPosts = posts.filter(p => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      (p.user_name || '').toLowerCase().includes(q) ||
      (p.user_email || '').toLowerCase().includes(q) ||
      (p.content || '').toLowerCase().includes(q)
    );
  });

  // Automatically select first student if none selected
  const activePost = posts.find(p => p.id === selectedStudentPostId) || (posts.length > 0 ? posts[0] : null);

  // Compile active student thread message sequence
  const activeMessages: Array<{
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
    isAdminReply: boolean;
  }> = [];

  if (activePost) {
    const isPostByMe = Boolean(
      (user?.email && activePost.user_email?.toLowerCase() === user.email.toLowerCase()) ||
      (currentUserId && activePost.user === currentUserId) ||
      activePost.user_role === 'SUPER_ADMIN' ||
      activePost.user_role === 'STAFF' ||
      activePost.user_role === 'ADMIN'
    );

    activeMessages.push({
      id: `post-${activePost.id}`,
      rawId: activePost.id,
      isPost: true,
      user: activePost.user,
      user_name: activePost.user_name,
      user_email: activePost.user_email,
      user_role: activePost.user_role,
      content: activePost.content,
      created_at: activePost.created_at,
      is_edited: activePost.is_edited,
      is_read: (activePost as any).is_read,
      reactions: activePost.reactions,
      isAdminReply: isPostByMe,
    });

    if (activePost.comments && activePost.comments.length > 0) {
      activePost.comments.forEach(c => {
        const isFromAdmin = Boolean(
          (user?.email && c.user_email?.toLowerCase() === user.email.toLowerCase()) ||
          (currentUserId && c.user === currentUserId) ||
          c.user_role === 'SUPER_ADMIN' ||
          c.user_role === 'STAFF' ||
          c.user_role === 'ADMIN'
        );

        activeMessages.push({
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
          is_read: (c as any).is_read,
          reactions: c.reactions,
          isAdminReply: isFromAdmin,
        });
      });
    }
  }

  // Sort strictly chronological ASC
  activeMessages.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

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
  }, [activeMessages.length, activePost?.id]);

  // Mark student thread as read when viewed by Mentor/Admin
  useEffect(() => {
    if (activePost?.id && !(activePost as any).is_read) {
      api.post(`courses/discussions/posts/${activePost.id}/read/`).catch(() => {});
    }
  }, [activePost?.id]);

  // Send Reply Mutation
  const sendReplyMutation = useMutation({
    mutationFn: async (contentToSend: string) => {
      if (!activePost) return;

      let finalContent = contentToSend.trim();
      if (replyingTo) {
        finalContent = `[REPLY_TO:${replyingTo.text}]:${finalContent}`;
      }

      if (editingItem) {
        if (editingItem.isPost) {
          await api.put(`courses/discussions/posts/${editingItem.rawId}/`, { content: finalContent });
        } else {
          await api.put(`courses/discussions/comments/${editingItem.rawId}/`, { content: finalContent });
        }
      } else {
        await api.post('courses/discussions/comments/', {
          post: activePost.id,
          content: finalContent,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-discussion-threads'] });
      setReplyText('');
      setReplyingTo(null);
      setEditingItem(null);
      setIsRecordingVoice(false);
      setShowEmojiPicker(false);
    },
    onError: () => {
      toast.error('Failed to send reply.');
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
      queryClient.invalidateQueries({ queryKey: ['admin-discussion-threads'] });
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
      queryClient.invalidateQueries({ queryKey: ['admin-discussion-threads'] });
    }
  });

  // Delete Post (Resolve thread)
  const deletePostMutation = useMutation({
    mutationFn: async (postId: number) => {
      await api.delete(`courses/discussions/posts/${postId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-discussion-threads'] });
      setSelectedStudentPostId(null);
      toast.success('Conversation resolved and removed.');
    },
    onError: () => {
      toast.error('Failed to remove conversation.');
    }
  });

  const handleSendText = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!replyText.trim()) return;
    sendReplyMutation.mutate(replyText);
  };

  const handleSendVoiceNote = (dataUrl: string, durationStr: string) => {
    const formattedPayload = `[VOICE_NOTE]:${dataUrl}|duration:${durationStr}`;
    sendReplyMutation.mutate(formattedPayload);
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
      sendReplyMutation.mutate(payload);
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
    setReplyText(currentText);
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
    <div className="flex flex-col md:flex-row h-[calc(100vh-140px)] min-h-[520px] rounded-2xl overflow-hidden border border-border bg-card shadow-sm">
      {/* ── Left Sidebar: Student Roster ── */}
      <div className="w-full md:w-80 lg:w-96 border-r border-border flex flex-col bg-card shrink-0">
        {/* Search header */}
        <div className="p-3 bg-[#F0F2F5] dark:bg-card border-b border-border">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-extrabold text-sm text-foreground">Discussions & Q&A</h2>
            <span className="text-[10px] font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
              {filteredPosts.length} Active
            </span>
          </div>
          <div className="relative">
            <Search className="absolute left-3.5 top-2.5 text-muted-foreground pointer-events-none" size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student or question..."
              className="w-full h-9 pl-10 pr-3 rounded-xl bg-white dark:bg-muted border border-border text-xs outline-none focus:border-emerald-600 font-medium"
            />
          </div>
        </div>

        {/* Student thread list */}
        <div className="flex-1 overflow-y-auto divide-y divide-border/50">
          {filteredPosts.map((post) => {
            const isSelected = activePost?.id === post.id;
            const commentsCount = (post.comments || []).length;
            const lastComment = post.comments && post.comments.length > 0 
              ? post.comments[post.comments.length - 1] 
              : null;
            const previewText = lastComment ? lastComment.content : post.content;
            const initial = (post.user_name || 'S').charAt(0).toUpperCase();

            return (
              <div
                key={post.id}
                onClick={() => setSelectedStudentPostId(post.id)}
                className={`p-3 px-3.5 flex items-start gap-3 cursor-pointer transition-all ${
                  isSelected 
                    ? 'bg-[#eff6ff] border-l-4 border-[#0052FF]' 
                    : 'hover:bg-muted/40'
                }`}
              >
                <div className="relative shrink-0">
                  <div className="w-10 h-10 rounded-full bg-[#0052FF] text-white font-bold flex items-center justify-center text-sm shadow-2xs">
                    {initial}
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-xs text-foreground truncate">{post.user_name}</h4>
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {new Date(post.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                    <p className="text-[10px] text-muted-foreground truncate font-mono">{post.user_email}</p>
                    {(post as any).mentor_name && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 truncate max-w-[130px]">
                        Mentor: {(post as any).mentor_name}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-stone-600 dark:text-stone-300 truncate mt-1">
                    {previewText.replace(/\[VOICE_NOTE:.*?\]/g, 'Voice Note').replace(/\[IMAGE:.*?\]/g, 'Photo')}
                  </p>
                </div>
              </div>
            );
          })}

          {filteredPosts.length === 0 && !isLoading && (
            <div className="p-8 text-center text-muted-foreground text-xs">
              No discussion threads found.
            </div>
          )}
        </div>
      </div>

      {/* ── Right: WhatsApp Chat Window ── */}
      {activePost ? (
        <div className="flex-1 flex flex-col min-w-0">
          {/* WhatsApp Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-[#f8fafc] border-b border-[#e2e8f0] shrink-0 select-none">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[#0052FF] text-white font-bold flex items-center justify-center text-sm shadow-2xs shrink-0">
                {(activePost.user_name || 'S').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm text-[#0f172a] truncate">{activePost.user_name}</h3>
                  <span className="px-1.5 py-0.2 rounded-full bg-[#0052FF]/10 text-[#1e293b] font-bold text-[9px] border border-[#0052FF]/20 shrink-0">
                    Student
                  </span>
                  {(activePost as any).mentor_name && (
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[10px] border border-indigo-200 shrink-0">
                      Assigned Mentor: {(activePost as any).mentor_name}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#1e293b] truncate font-mono">{activePost.user_email}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  if (window.confirm('Resolve and remove this discussion thread?')) {
                    deletePostMutation.mutate(activePost.id);
                  }
                }}
                className="px-3 py-1.5 rounded-xl border border-[#cbd5e1] bg-white text-[#0f172a] text-xs font-bold hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-colors flex items-center gap-1 cursor-pointer"
                title="Resolve Thread"
              >
                <CheckCircle size={13} />
                <span>Resolve</span>
              </button>
            </div>
          </div>

          {/* WhatsApp Body */}
          <div 
            ref={chatContainerRef}
            className="flex-1 overflow-y-auto p-4 space-y-1 relative"
            style={{
              backgroundColor: '#f8fafc',
              backgroundImage: `radial-gradient(#cbd5e1 0.75px, transparent 0.75px)`,
              backgroundSize: '16px 16px',
            }}
          >
            {activeMessages.map((msg, idx) => {
              const prevMsg = activeMessages[idx - 1];
              const showDateDivider = !prevMsg || 
                new Date(prevMsg.created_at).toDateString() !== new Date(msg.created_at).toDateString();

              return (
                <React.Fragment key={msg.id}>
                  {showDateDivider && <WhatsAppDateDivider dateStr={msg.created_at} />}
                  <WhatsAppMessageBubble
                    id={msg.id}
                    isMe={msg.isAdminReply}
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
                    canEditDelete={true}
                  />
                </React.Fragment>
              );
            })}

            <div ref={messagesEndRef} />
          </div>

          {/* WhatsApp Footer Input */}
          <div className="p-3 bg-[#f8fafc] border-t border-[#e2e8f0] shrink-0">
            {replyingTo && (
              <WhatsAppReplyBar
                sender={replyingTo.sender}
                text={replyingTo.text}
                onCancel={() => setReplyingTo(null)}
              />
            )}

            {editingItem && (
              <WhatsAppEditBar
                onCancel={() => {
                  setEditingItem(null);
                  setReplyText('');
                }}
              />
            )}

            {isRecordingVoice ? (
              <VoiceNoteRecorder
                onSendVoiceNote={handleSendVoiceNote}
                onCancel={() => setIsRecordingVoice(false)}
              />
            ) : (
              <div className="flex items-center gap-2 relative">
                {/* Emoji trigger */}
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
                            setReplyText((prev) => prev + emoji);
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

                {/* File Attachment */}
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

                {/* Reply Input Field */}
                <form onSubmit={handleSendText} className="flex-1 flex items-center">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={
                      editingItem
                        ? "Edit your message..."
                        : replyingTo
                        ? `Reply to ${replyingTo.sender}...`
                        : `Reply to ${activePost.user_name}...`
                    }
                    className="w-full py-2.5 px-4 bg-white rounded-full border border-[#cbd5e1] text-xs sm:text-[13px] outline-none focus:border-[#0052FF] shadow-2xs font-normal text-[#0f172a] placeholder-[#0052FF]/50"
                  />
                </form>

                {/* Voice Mic or Send Button */}
                {replyText.trim() ? (
                  <button
                    type="button"
                    onClick={handleSendText}
                    disabled={sendReplyMutation.isPending}
                    className="p-2.5 rounded-full bg-[#0052FF] hover:bg-[#0043d9] text-white shadow-xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                    title={editingItem ? "Update Message" : "Send Reply"}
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
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-muted-foreground select-none">
          <div className="w-16 h-16 rounded-3xl bg-muted flex items-center justify-center mb-3">
            <MessageSquare size={28} />
          </div>
          <h3 className="font-bold text-base text-foreground">Select a Student Conversation</h3>
          <p className="text-xs text-muted-foreground max-w-sm mt-1">
            Choose a student discussion from the left sidebar to start or continue real-time mentoring.
          </p>
        </div>
      )}
    </div>
  );
};

export const ForumTab = DiscussionTab;
export default DiscussionTab;
