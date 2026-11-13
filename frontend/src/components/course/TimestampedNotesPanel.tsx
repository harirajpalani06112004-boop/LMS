import React, { useState, useEffect } from 'react';
import { 
  Bookmark, Clock, Download, Plus, Trash2, Edit2, Check, X, FileText, Code2, Sparkles 
} from 'lucide-react';
import toast from 'react-hot-toast';

export interface TimestampedNote {
  id: string;
  timestamp: number;
  formattedTime: string;
  title: string;
  text: string;
  codeSnippet?: string;
  createdAt: string;
}

interface TimestampedNotesPanelProps {
  courseId: number;
  courseTitle: string;
  lessonId: number;
  lessonTitle: string;
  currentVideoTime: number;
  onSeekTo: (seconds: number) => void;
}

export const TimestampedNotesPanel: React.FC<TimestampedNotesPanelProps> = ({
  courseId,
  courseTitle,
  lessonId,
  lessonTitle,
  currentVideoTime,
  onSeekTo,
}) => {
  const storageKey = `hdc_notes_${courseId}_${lessonId}`;
  const [notes, setNotes] = useState<TimestampedNote[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  
  // Note formulation form
  const [noteTitle, setNoteTitle] = useState('');
  const [noteText, setNoteText] = useState('');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [showCodeInput, setShowCodeInput] = useState(false);

  // Load from storage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        setNotes(JSON.parse(saved));
      } else {
        setNotes([]);
      }
    } catch {
      setNotes([]);
    }
  }, [storageKey]);

  // Persist
  const saveNotes = (updated: TimestampedNote[]) => {
    setNotes(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch (e) {
      console.error('Storage error', e);
    }
  };

  const formatSeconds = (sec: number) => {
    const s = Math.floor(sec || 0);
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim() && !noteTitle.trim()) {
      toast.error('Please enter a note');
      return;
    }

    const newNote: TimestampedNote = {
      id: `note-${Date.now()}`,
      timestamp: Math.floor(currentVideoTime),
      formattedTime: formatSeconds(currentVideoTime),
      title: noteTitle.trim() || `Key Concept @ ${formatSeconds(currentVideoTime)}`,
      text: noteText.trim(),
      codeSnippet: showCodeInput && codeSnippet.trim() ? codeSnippet.trim() : undefined,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const updated = [...notes, newNote].sort((a, b) => a.timestamp - b.timestamp);
    saveNotes(updated);
    toast.success(`Note saved at ${newNote.formattedTime}!`);
    
    // Reset form
    setNoteTitle('');
    setNoteText('');
    setCodeSnippet('');
    setShowCodeInput(false);
    setIsAdding(false);
  };

  const handleDelete = (id: string) => {
    const updated = notes.filter(n => n.id !== id);
    saveNotes(updated);
    toast.success('Note removed');
  };

  const handleExportCheatSheet = () => {
    if (notes.length === 0) {
      toast.error('No notes to export yet. Take a few notes first!');
      return;
    }

    const content = [
      `=============================================================`,
      `HADESCORE LEARNING CHEAT SHEET & REVISION NOTES`,
      `Course: ${courseTitle}`,
      `Lesson: ${lessonTitle}`,
      `Exported: ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`,
      `=============================================================\n`,
      ...notes.map((n, idx) => {
        let block = `[#${idx + 1}] ⏱️ [${n.formattedTime}] ${n.title.toUpperCase()}\n`;
        block += `-------------------------------------------------------------\n`;
        block += `${n.text}\n`;
        if (n.codeSnippet) {
          block += `\nCode Snippet:\n\`\`\`\n${n.codeSnippet}\n\`\`\`\n`;
        }
        block += `(Recorded at ${n.createdAt})\n`;
        return block;
      }),
      `\n=============================================================`,
      `Mastered via Hadescore Learning Platform • Verify at hadescore.io`,
      `=============================================================`
    ].join('\n');

    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${lessonTitle.replace(/[^a-zA-Z0-9]/g, '_')}_CheatSheet.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Cheat Sheet downloaded as Markdown!');
  };

  return (
    <div className="space-y-4">
      {/* ── HEADER & ACTIONS ── */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-stone-200/70">
        <div>
          <h4 className="text-xs font-black uppercase tracking-wider text-stone-900 flex items-center gap-1.5">
            <Bookmark size={14} className="text-amber-800" />
            <span>Timestamped Study Notes ({notes.length})</span>
          </h4>
          <p className="text-[11px] text-stone-500 font-medium">
            Jot down thoughts tied to the exact video second. Click any timestamp to rewind.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCheatSheet}
            className="px-3 py-1.5 rounded-xl bg-white/80 hover:bg-stone-100 text-stone-700 border border-stone-200/80 font-bold text-[11px] flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer"
            title="Download formatted revision cheat sheet"
          >
            <Download size={12} />
            <span>Export Cheat Sheet</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAdding(!isAdding)}
            className="px-3.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-50 font-bold text-[11px] flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer"
          >
            <Plus size={13} className="text-amber-300" />
            <span>Note @ {formatSeconds(currentVideoTime)}</span>
          </button>
        </div>
      </div>

      {/* ── ADD NOTE FORM ── */}
      {isAdding && (
        <form onSubmit={handleAddNote} className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-3 animate-fade-in shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-black text-amber-950 px-2 py-0.5 rounded-full bg-amber-100/90 border border-amber-300/80 flex items-center gap-1">
              <Clock size={10} />
              <span>Attaching to timestamp: {formatSeconds(currentVideoTime)}</span>
            </span>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="p-1 rounded-lg text-stone-400 hover:text-stone-700"
            >
              <X size={14} />
            </button>
          </div>

          <input
            type="text"
            placeholder="Note Title or Concept Name (e.g., Async/Await Flow)"
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
            className="w-full h-9 px-3 text-xs rounded-xl bg-white border border-stone-200 text-stone-900 font-semibold outline-none focus:border-stone-400"
          />

          <textarea
            placeholder="Write your explanation, reminder, or insight..."
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            rows={2}
            className="w-full p-3 text-xs rounded-xl bg-white border border-stone-200 text-stone-900 font-medium outline-none focus:border-stone-400 resize-none"
            required
          />

          {showCodeInput ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-bold text-stone-500 uppercase">
                <span>Code Snippet</span>
                <button
                  type="button"
                  onClick={() => setShowCodeInput(false)}
                  className="text-stone-400 hover:text-stone-700"
                >
                  Remove Code
                </button>
              </div>
              <textarea
                placeholder="// Enter code snippet here..."
                value={codeSnippet}
                onChange={(e) => setCodeSnippet(e.target.value)}
                rows={3}
                className="w-full p-3 font-mono text-[11px] rounded-xl bg-stone-900 text-amber-50 border border-stone-800 outline-none resize-none"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowCodeInput(true)}
              className="text-[11px] font-bold text-stone-600 hover:text-stone-900 flex items-center gap-1 cursor-pointer"
            >
              <Code2 size={12} />
              <span>+ Add Code Snippet</span>
            </button>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3 py-1.5 rounded-xl text-stone-600 font-bold text-xs hover:bg-stone-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-50 font-bold text-xs shadow-2xs flex items-center gap-1.5"
            >
              <Check size={13} className="text-amber-300" />
              <span>Save Timestamped Note</span>
            </button>
          </div>
        </form>
      )}

      {/* ── NOTES LIST ── */}
      {notes.length === 0 ? (
        <div className="p-8 text-center rounded-2xl bg-stone-50/60 border border-dashed border-stone-200 text-stone-500 space-y-2">
          <Bookmark size={20} className="mx-auto text-stone-400 opacity-60" />
          <p className="text-xs font-semibold text-stone-700">No timestamped notes taken yet for this lesson.</p>
          <p className="text-[11px] text-stone-500 max-w-sm mx-auto">
            Click &ldquo;Note @ {formatSeconds(currentVideoTime)}&rdquo; to capture key ideas while watching. They will all be compiled into your revision cheat sheet!
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {notes.map((note) => (
            <div
              key={note.id}
              className="p-3.5 rounded-2xl bg-white/80 border border-stone-200/80 shadow-2xs hover:border-stone-300 transition-all flex flex-col gap-2 group"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSeekTo(note.timestamp)}
                    className="px-2 py-0.5 rounded-md bg-stone-900 text-amber-50 hover:bg-stone-800 font-mono font-black text-[10px] flex items-center gap-1 shadow-2xs transition-all cursor-pointer"
                    title="Click to jump video to this exact moment"
                  >
                    <Clock size={10} className="text-amber-300" />
                    <span>{note.formattedTime}</span>
                  </button>
                  <h5 className="font-black text-xs text-stone-900">{note.title}</h5>
                </div>

                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-stone-400 font-medium hidden sm:inline">{note.createdAt}</span>
                  <button
                    type="button"
                    onClick={() => handleDelete(note.id)}
                    className="p-1 rounded-lg text-stone-300 hover:text-rose-600 transition-colors opacity-0 group-hover:opacity-100 cursor-pointer"
                    title="Delete note"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <p className="text-xs text-stone-700 whitespace-pre-wrap leading-relaxed font-normal pl-1">
                {note.text}
              </p>

              {note.codeSnippet && (
                <div className="rounded-xl bg-stone-900 p-2.5 font-mono text-[11px] text-amber-100 overflow-x-auto border border-stone-800 mt-1">
                  <pre>{note.codeSnippet}</pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

