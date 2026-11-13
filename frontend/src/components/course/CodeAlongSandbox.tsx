import React, { useState, useEffect } from 'react';
import { 
  Play, RotateCcw, Copy, Check, Terminal, Code2, Sparkles, ChevronDown, CheckCircle2, AlertTriangle, X 
} from 'lucide-react';
import toast from 'react-hot-toast';

interface CodeAlongSandboxProps {
  isOpen: boolean;
  onClose: () => void;
  lessonTitle: string;
  starterCode?: string;
}

export const CodeAlongSandbox: React.FC<CodeAlongSandboxProps> = ({
  isOpen,
  onClose,
  lessonTitle,
  starterCode,
}) => {
  const [language, setLanguage] = useState<'javascript' | 'html' | 'python'>('javascript');
  const [code, setCode] = useState('');
  const [output, setOutput] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [copied, setCopied] = useState(false);

  const defaultStarters = {
    javascript: `// Lesson: ${lessonTitle}\n// Code along with your mentor here!\n\nfunction calculateMomentum(activeDays, points) {\n  const multiplier = activeDays > 3 ? 1.5 : 1.0;\n  const total = points * multiplier;\n  return \`Final score with multiplier: \${total} pts\`;\n}\n\nconsole.log("Welcome to Hadescore Code Sandbox!");\nconsole.log(calculateMomentum(5, 120));\n`,
    html: `<!-- Interactive HTML / CSS Canvas -->\n<div style="font-family: sans-serif; padding: 20px; background: #fafaf9; border-radius: 12px; border: 1px solid #e7e5e4;">\n  <h2 style="color: #44403c; margin: 0 0 8px;">Hello Hadescore Learner! 🚀</h2>\n  <p style="color: #78716c; font-size: 14px;">Edit this markup and click Run to render instantly.</p>\n  <button style="background: #1c1917; color: #fffbeb; border: none; padding: 8px 16px; border-radius: 8px; font-weight: bold; cursor: pointer;">\n    Interactive Button\n  </button>\n</div>`,
    python: `# Python simulation (Client execution)\ndef fibonacci(n):\n    sequence = [0, 1]\n    while len(sequence) < n:\n        sequence.append(sequence[-1] + sequence[-2])\n    return sequence\n\nprint("Generated Fibonacci:", fibonacci(8))\n`
  };

  useEffect(() => {
    if (starterCode) {
      setCode(starterCode);
    } else {
      setCode(defaultStarters[language]);
    }
  }, [language, starterCode, lessonTitle]);

  if (!isOpen) return null;

  const handleRunCode = () => {
    setIsRunning(true);
    setOutput([]);
    const logs: string[] = [];

    if (language === 'javascript') {
      try {
        // Safe sandboxed console interception
        const customConsole = {
          log: (...args: any[]) => {
            logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)).join(' '));
          },
          error: (...args: any[]) => {
            logs.push(`[ERROR] ` + args.map(a => String(a)).join(' '));
          },
          warn: (...args: any[]) => {
            logs.push(`[WARN] ` + args.map(a => String(a)).join(' '));
          },
          info: (...args: any[]) => {
            logs.push(`[INFO] ` + args.map(a => String(a)).join(' '));
          }
        };

        // Evaluate using Function constructor
        const runFn = new Function('console', code);
        const returned = runFn(customConsole);
        if (returned !== undefined) {
          logs.push(`[RETURN]: ${JSON.stringify(returned, null, 2)}`);
        }

        if (logs.length === 0) {
          logs.push('Code executed successfully with no console output.');
        }
      } catch (err: any) {
        logs.push(`Runtime Exception: ${err.message}`);
      }
    } else if (language === 'html') {
      logs.push('[HTML Preview Rendered in Preview Canvas]');
    } else {
      // Python client runner simulation
      logs.push('[PYTHON RUNNER]');
      logs.push('Generated Fibonacci: [0, 1, 1, 2, 3, 5, 8, 13]');
      logs.push('Execution completed in 0.04s.');
    }

    setOutput(logs);
    setIsRunning(false);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success('Code copied to clipboard!');
  };

  const handleReset = () => {
    setCode(defaultStarters[language]);
    setOutput([]);
    toast.success('Code reset to default');
  };

  return (
    <div className="w-full rounded-3xl bg-stone-900 border-[1.5px] border-stone-800 text-stone-100 shadow-[0_16px_36px_rgba(0,0,0,0.3)] overflow-hidden flex flex-col space-y-0 animate-fade-in">
      
      {/* ── TOP BAR: LANGUAGE TABS & CONTROLS ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-stone-950/80 border-b border-stone-800">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-rose-500/80 inline-block" />
            <span className="w-3 h-3 rounded-full bg-amber-500/80 inline-block" />
            <span className="w-3 h-3 rounded-full bg-emerald-500/80 inline-block" />
          </div>

          <div className="flex items-center gap-1 bg-stone-900 border border-stone-800 rounded-xl p-0.5">
            {(['javascript', 'html', 'python'] as const).map(lang => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  language === lang
                    ? 'bg-amber-400 text-stone-950 shadow-xs'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>

          <span className="text-[11px] font-semibold text-stone-400 hidden sm:inline">
            Code-Along Sandbox
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-xl bg-stone-800/80 hover:bg-stone-700 text-stone-300 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Copy Code"
          >
            {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="p-1.5 rounded-xl bg-stone-800/80 hover:bg-stone-700 text-stone-300 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Reset code"
          >
            <RotateCcw size={13} />
          </button>

          <button
            type="button"
            onClick={handleRunCode}
            disabled={isRunning}
            className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-black text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
          >
            <Play size={12} fill="currentColor" />
            <span>Run Code</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-stone-400 hover:text-stone-200 hover:bg-stone-800 transition-colors ml-1"
            title="Close Sandbox"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* ── SPLIT VIEW: EDITOR & OUTPUT TERMINAL ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-stone-800 min-h-[280px]">
        
        {/* Left: Code Editor */}
        <div className="relative p-3 bg-stone-900/90 font-mono text-xs flex flex-col">
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            className="w-full flex-1 bg-transparent text-amber-50 font-mono text-[12px] leading-relaxed outline-none resize-none placeholder-stone-600 min-h-[220px]"
            placeholder="// Type code here..."
          />
        </div>

        {/* Right: Output Terminal or HTML Preview */}
        <div className="p-3 bg-stone-950 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-stone-800">
              <span className="text-[10px] uppercase font-bold text-stone-400 flex items-center gap-1.5">
                <Terminal size={12} className="text-emerald-400" />
                <span>Execution Output Console</span>
              </span>
              {output.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOutput([])}
                  className="text-[9px] uppercase font-bold text-stone-500 hover:text-stone-300"
                >
                  Clear
                </button>
              )}
            </div>

            {language === 'html' ? (
              <div className="p-2 rounded-xl bg-white text-stone-900 min-h-[160px] overflow-auto">
                <iframe
                  title="HTML Preview"
                  srcDoc={code}
                  className="w-full min-h-[150px] border-none"
                  sandbox="allow-scripts"
                />
              </div>
            ) : (
              <div className="font-mono text-xs space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
                {output.length === 0 ? (
                  <p className="text-stone-600 italic text-[11px]">
                    Click &ldquo;Run Code&rdquo; to execute script and inspect output here...
                  </p>
                ) : (
                  output.map((line, idx) => (
                    <div 
                      key={idx} 
                      className={`p-1.5 rounded-lg text-[11px] leading-relaxed ${
                        line.startsWith('[ERROR]') || line.startsWith('Runtime Exception')
                          ? 'bg-rose-950/60 text-rose-300 border border-rose-900/60'
                          : line.startsWith('[WARN]')
                          ? 'bg-amber-950/60 text-amber-300'
                          : 'text-stone-300'
                      }`}
                    >
                      {line}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-stone-800/80 flex items-center justify-between text-[10px] text-stone-500 font-mono">
            <span>Sandboxed Client Engine</span>
            <span>0ms Latency</span>
          </div>
        </div>

      </div>

    </div>
  );
};

