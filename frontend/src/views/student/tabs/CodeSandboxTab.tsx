import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, Terminal, AlertCircle, ChevronDown, Trash2, Loader2,
  Copy, RotateCcw
} from 'lucide-react';
import api from '../../../services/api';
import toast from 'react-hot-toast';

export type SupportedLanguage = 
  | 'python' 
  | 'javascript' 
  | 'typescript' 
  | 'java' 
  | 'c' 
  | 'cpp' 
  | 'go' 
  | 'rust' 
  | 'php' 
  | 'html';

interface LanguageConfig {
  id: SupportedLanguage;
  name: string;
  extension: string;
  cmd: string;
  isFastLocal?: boolean;
}

const LANGUAGE_CONFIGS: LanguageConfig[] = [
  { id: 'python', name: 'Python', extension: 'py', cmd: 'python', isFastLocal: true },
  { id: 'javascript', name: 'JavaScript', extension: 'js', cmd: 'node', isFastLocal: true },
  { id: 'typescript', name: 'TypeScript', extension: 'ts', cmd: 'ts-node', isFastLocal: true },
  { id: 'cpp', name: 'C++', extension: 'cpp', cmd: 'g++' },
  { id: 'c', name: 'C', extension: 'c', cmd: 'gcc' },
  { id: 'java', name: 'Java', extension: 'java', cmd: 'java' },
  { id: 'go', name: 'Go', extension: 'go', cmd: 'go run' },
  { id: 'rust', name: 'Rust', extension: 'rs', cmd: 'rustc' },
  { id: 'php', name: 'PHP', extension: 'php', cmd: 'php' },
  { id: 'html', name: 'HTML / CSS', extension: 'html', cmd: 'render' },
];

// Clean, empty/minimal initial starters (No heavy bloated boilerplate on load)
const DEFAULT_CLEAN_STARTERS: Record<SupportedLanguage, string> = {
  python: '',
  javascript: '',
  typescript: '',
  cpp: '',
  c: '',
  java: '',
  go: '',
  rust: '',
  php: '',
  html: '',
};

// Rich, clean, runnable examples for each language (Accessible via "Example" button)
const LANGUAGE_EXAMPLES: Record<SupportedLanguage, string> = {
  python: `# Interactive Python Example
name = input("Enter your name: ")
age = input("Enter your age: ")

print(f"Hello, {name}!")
print(f"Next year you will be {int(age) + 1} years old.")
`,
  javascript: `// Interactive JavaScript (Node.js) Example
const numbers = [10, 25, 45, 70, 95];
console.log("Array:", numbers);

const sum = numbers.reduce((acc, curr) => acc + curr, 0);
const avg = sum / numbers.length;

console.log("Sum:", sum);
console.log("Average:", avg.toFixed(1));
`,
  typescript: `// TypeScript Typed Example
interface CourseInfo {
  title: string;
  durationWeeks: number;
  isLive: boolean;
}

const course: CourseInfo = {
  title: "Full Stack Web Engineering",
  durationWeeks: 12,
  isLive: true,
};

console.log(\`Course: \${course.title}\`);
console.log(\`Duration: \${course.durationWeeks} Weeks | Status: \${course.isLive ? "Active" : "Archived"}\`);
`,
  cpp: `#include <iostream>
using namespace std;

int main() {
    int a, b;
    cout << "Enter two numbers: ";
    if (cin >> a >> b) {
        cout << "Sum = " << (a + b) << endl;
        cout << "Product = " << (a * b) << endl;
    }
    return 0;
}
`,
  c: `#include <stdio.h>

int main() {
    int n;
    printf("Enter a number: ");
    if (scanf("%d", &n) == 1) {
        printf("Square of %d is %d\n", n, n * n);
    }
    return 0;
}
`,
  java: `import java.util.Scanner;

class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Enter your name: ");
        if (sc.hasNext()) {
            String name = sc.next();
            System.out.println("Hello, " + name + "! Welcome to Java.");
        }
    }
}
`,
  go: `package main
import "fmt"

func main() {
    languages := []string{"Python", "JavaScript", "Go", "Rust", "C++"}
    fmt.Println("Hadescore High-Speed Sandbox Languages:")
    for i, lang := range languages {
        fmt.Printf(" %d. %s\n", i + 1, lang)
    }
}
`,
  rust: `fn main() {
    let numbers = [5, 10, 15, 20, 25];
    let total: i32 = numbers.iter().sum();
    println!("Hello from Hadescore Rust Runtime!");
    println!("Total Sum = {}", total);
}
`,
  php: `<?php
$welcome = "Hello from Hadescore PHP Sandbox!";
echo $welcome . "\n";

$skills = ["Frontend", "Backend", "Cloudflare Calls", "Realtime WebRTC"];
foreach ($skills as $skill) {
    echo "• " . $skill . "\n";
}
?>
`,
  html: `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #faf8f5; color: #1c1917; padding: 32px; display: flex; justify-content: center; }
    .card { background: white; border: 1px solid #ede8df; padding: 28px; border-radius: 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.04); max-width: 420px; width: 100%; text-align: center; }
    h2 { color: #8C6D52; margin-top: 0; }
    p { color: #57534e; font-size: 14px; line-height: 1.6; }
    .btn { background: #8C6D52; color: white; border: none; padding: 10px 22px; border-radius: 10px; font-weight: 600; cursor: pointer; transition: all 0.2s; }
    .btn:hover { background: #73573e; }
  </style>
</head>
<body>
  <div class="card">
    <h2>Hadescore Web Canvas</h2>
    <p>Live interactive HTML/CSS preview in real time.</p>
    <button class="btn" onclick="alert('Hello from Hadescore!')">Click Me</button>
  </div>
</body>
</html>
`,
};

interface TerminalLine {
  id: string;
  type: 'command' | 'io' | 'output' | 'error' | 'system';
  prompt?: string;
  input?: string;
  text?: string;
}

export const CodeSandboxTab: React.FC = () => {
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>('python');
  const [code, setCode] = useState<string>(DEFAULT_CLEAN_STARTERS.python);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [hasRun, setHasRun] = useState<boolean>(false);

  // Terminal state: lines of output and interactive prompt
  const [terminalLines, setTerminalLines] = useState<TerminalLine[]>([]);
  const [waitingPrompt, setWaitingPrompt] = useState<string | null>(null);
  const [currentInput, setCurrentInput] = useState<string>('');

  const [activeRightTab, setActiveRightTab] = useState<'terminal' | 'preview'>('terminal');

  // Execution tracking refs
  const accumulatedInputsRef = useRef<string[]>([]);
  const lastStdoutLenRef = useRef<number>(0);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const terminalInputRef = useRef<HTMLInputElement>(null);
  const outputEndRef = useRef<HTMLDivElement>(null);

  const currentConfig = LANGUAGE_CONFIGS.find(l => l.id === selectedLanguage) || LANGUAGE_CONFIGS[0];

  // Auto switch to preview when HTML is selected
  useEffect(() => {
    if (selectedLanguage === 'html') {
      setActiveRightTab('preview');
    } else {
      setActiveRightTab('terminal');
    }
  }, [selectedLanguage]);

  // Scroll to bottom whenever terminal updates
  useEffect(() => {
    outputEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [terminalLines, waitingPrompt, isRunning]);

  // Tab key indents by 2 spaces; Ctrl/Cmd+Enter executes
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleRunCode();
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const start = e.currentTarget.selectionStart;
      const end = e.currentTarget.selectionEnd;
      const newCode = code.substring(0, start) + '  ' + code.substring(end);
      setCode(newCode);
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + 2;
        }
      }, 0);
    }
  };

  const handleLanguageChange = (newLang: SupportedLanguage) => {
    setSelectedLanguage(newLang);
    setCode(DEFAULT_CLEAN_STARTERS[newLang]);
    setTerminalLines([]);
    setWaitingPrompt(null);
    setCurrentInput('');
    setHasRun(false);
  };

  const handleClearCode = () => {
    setCode('');
    setTerminalLines([]);
    setWaitingPrompt(null);
    setCurrentInput('');
    setHasRun(false);
    toast('Editor cleared');
  };

  const handleReset = () => {
    setCode(DEFAULT_CLEAN_STARTERS[selectedLanguage]);
    setTerminalLines([]);
    setWaitingPrompt(null);
    setCurrentInput('');
    setHasRun(false);
    toast.success('Reset to clean editor');
  };

  const handleClearTerminal = () => {
    setTerminalLines([]);
    setWaitingPrompt(null);
    setCurrentInput('');
    setHasRun(false);
  };

  const copyCode = () => {
    if (!code) {
      toast('Editor is empty');
      return;
    }
    navigator.clipboard.writeText(code);
    toast.success('Code copied to clipboard');
  };

  const copyTerminalOutput = () => {
    const rawText = terminalLines.map(l => {
      if (l.type === 'io') return `${l.prompt || ''}${l.input || ''}`;
      return l.text || '';
    }).join('\n');
    if (!rawText) return;
    navigator.clipboard.writeText(rawText);
    toast.success('Terminal output copied');
  };

  // Step-by-step interactive execution
  const executeStep = async (inputs: string[]) => {
    setIsRunning(true);
    try {
      const stdinPayload = inputs.length > 0 ? inputs.join('\n') + '\n' : '';
      const res = await api.post('core/execute-code', {
        language: selectedLanguage,
        code: code,
        stdin: stdinPayload,
      });

      const data = res.data;
      // Only capture real stdout. Never fall back to data.output which may contain stderr tracebacks!
      const fullStdout = typeof data.stdout === 'string' ? data.stdout : '';
      const stderr = (data.stderr || '').trim();
      const codeNum = data.code !== undefined ? Number(data.code) : (stderr ? 1 : 0);

      // Slice the new portion of stdout printed since previous step
      const newStdout = fullStdout.slice(lastStdoutLenRef.current);

      // Check if execution is paused waiting for user input
      const isEofError = stderr.includes('EOFError') || stderr.includes('NoSuchElementException');
      const cNeedsInput = (selectedLanguage === 'cpp' || selectedLanguage === 'c') &&
        (code.includes('cin') || code.includes('scanf') || code.includes('getline')) &&
        inputs.length === 0;

      if ((isEofError || cNeedsInput) && inputs.length < 15) {
        // Program is actively waiting for user input!
        // Suppress any EOFError tracebacks. Use real program prompt or clean '> '
        const prompt = newStdout.trim() ? newStdout : '> ';
        setWaitingPrompt(prompt);
        setCurrentInput('');
        lastStdoutLenRef.current = fullStdout.length;
        setIsRunning(false);
        setTimeout(() => {
          terminalInputRef.current?.focus();
        }, 30);
        return;
      }

      // Execution finished (No more input needed)
      setWaitingPrompt(null);
      lastStdoutLenRef.current = fullStdout.length;

      if (newStdout) {
        setTerminalLines(prev => [
          ...prev,
          { id: `out-${Date.now()}`, type: 'output', text: newStdout.trimEnd() }
        ]);
      }

      if (stderr && !isEofError) {
        setTerminalLines(prev => [
          ...prev,
          { id: `err-${Date.now()}`, type: 'error', text: stderr }
        ]);
      }

      setTerminalLines(prev => [
        ...prev,
        {
          id: `sys-${Date.now()}`,
          type: 'system',
          text: codeNum === 0 ? '[Process completed - exit code 0]' : `[Process exited with code ${codeNum}]`
        }
      ]);
    } catch (err: any) {
      const errorMsg = err.response?.data?.message || err.message || 'Execution error';
      setWaitingPrompt(null);
      setTerminalLines(prev => [
        ...prev,
        { id: `err-${Date.now()}`, type: 'error', text: `Error: ${errorMsg}` },
        { id: `sys-${Date.now()}`, type: 'system', text: '[Process terminated with error]' }
      ]);
    } finally {
      setIsRunning(false);
    }
  };

  const handleRunCode = async () => {
    if (isRunning) return;

    setHasRun(true);
    setWaitingPrompt(null);
    setCurrentInput('');
    accumulatedInputsRef.current = [];
    lastStdoutLenRef.current = 0;

    // Command line prompt at the top of the terminal
    setTerminalLines([
      { id: `cmd-${Date.now()}`, type: 'command', text: `$ ${currentConfig.cmd} main.${currentConfig.extension}` }
    ]);

    // Client-side HTML rendering
    if (selectedLanguage === 'html') {
      setActiveRightTab('preview');
      return;
    }

    setActiveRightTab('terminal');
    await executeStep([]);
  };

  // Called when user hits Enter inside the interactive terminal input line
  const handleInputSubmit = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || isRunning) return;
    e.preventDefault();

    const submitted = currentInput;
    const prompt = waitingPrompt || '> ';

    // Append this line permanently into the terminal log
    setTerminalLines(prev => [
      ...prev,
      { id: `io-${Date.now()}`, type: 'io', prompt: prompt, input: submitted }
    ]);

    setWaitingPrompt(null);
    setCurrentInput('');

    const nextInputs = [...accumulatedInputsRef.current, submitted];
    accumulatedInputsRef.current = nextInputs;

    await executeStep(nextInputs);
  };

  const lineCount = Math.max(1, code.split('\n').length);

  return (
    <div className="w-full space-y-4 pb-12 select-none text-stone-800 animate-fade-in">
      
      {/* ── TOP BAR: CLEAN & UNCLUTTERED ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-stone-200/80">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-stone-900">
            Code Playground
          </h1>
          <p className="text-stone-500 text-xs font-medium">
            Interactive terminal execution with real-time console input & output.
          </p>
        </div>

        {/* Controls: Language Selector, Reset, Run Code */}
        <div className="flex items-center gap-2">
          {/* Language Selector */}
          <div className="relative">
            <select
              value={selectedLanguage}
              onChange={(e) => handleLanguageChange(e.target.value as SupportedLanguage)}
              className="appearance-none pl-3 pr-8 py-2 rounded-xl bg-white text-stone-800 border border-stone-300 font-bold text-xs cursor-pointer outline-none focus:ring-2 focus:ring-[#8C6D52]/20 focus:border-[#8C6D52] transition shadow-2xs"
            >
              {LANGUAGE_CONFIGS.map(lang => (
                <option key={lang.id} value={lang.id}>
                  {lang.name}
                </option>
              ))}
            </select>
            <ChevronDown 
              size={13} 
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none" 
            />
          </div>

          {/* Reset Code */}
          <button
            type="button"
            onClick={handleReset}
            className="p-2 rounded-xl bg-white border border-stone-300 hover:bg-stone-50 text-stone-600 transition shadow-2xs cursor-pointer"
            title="Reset to starter code"
          >
            <RotateCcw size={14} />
          </button>

          {/* Run Code Button */}
          <button
            type="button"
            onClick={handleRunCode}
            disabled={isRunning}
            className="px-5 py-2 rounded-xl bg-[#8C6D52] hover:bg-[#73573e] disabled:opacity-50 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-2 transition active:scale-95 cursor-pointer"
            title="Run Code (Ctrl + Enter)"
          >
            {isRunning ? (
              <Loader2 size={13} className="animate-spin text-amber-200" />
            ) : (
              <Play size={13} fill="currentColor" className="text-amber-200" />
            )}
            <span>{isRunning ? 'Running...' : 'Run Code'}</span>
          </button>
        </div>
      </div>

      {/* ── WORKSPACE: TWO CLEAN COLUMNS ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        
        {/* LEFT: CODE EDITOR (7 Cols) */}
        <div className="lg:col-span-7 rounded-2xl bg-[#1E1E1E] border border-stone-800 shadow-sm flex flex-col overflow-hidden">
          {/* Editor Header */}
          <div className="flex items-center justify-between px-4 py-2.5 bg-[#252526] border-b border-[#333333] text-xs">
            <div className="flex items-center gap-2">
              <span className="font-mono text-stone-300 font-semibold text-xs">
                main.{currentConfig.extension}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleClearCode}
                className="px-2 py-1 rounded-lg text-stone-400 hover:text-rose-400 hover:bg-stone-800 text-[11px] flex items-center gap-1 transition cursor-pointer"
                title="Clear editor"
              >
                <Trash2 size={11} />
                <span>Clear</span>
              </button>

              <button
                type="button"
                onClick={copyCode}
                className="px-2 py-1 rounded-lg text-stone-400 hover:text-stone-200 hover:bg-stone-800 text-[11px] flex items-center gap-1 transition cursor-pointer"
                title="Copy code"
              >
                <Copy size={11} />
                <span>Copy</span>
              </button>
            </div>
          </div>

          {/* Editor Body */}
          <div className="p-3 flex-1 min-h-[460px] flex">
            {/* Line numbers */}
            <div className="select-none font-mono text-stone-600 text-right pr-3.5 border-r border-stone-800 text-xs leading-relaxed pt-0.5">
              {Array.from({ length: lineCount }).map((_, idx) => (
                <div key={idx} className="h-[21px]">
                  {idx + 1}
                </div>
              ))}
            </div>

            {/* Code Input */}
            <textarea
              ref={textareaRef}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={handleKeyDown}
              spellCheck={false}
              className="w-full h-full min-h-[440px] pl-3.5 bg-transparent text-stone-100 font-mono text-[13px] leading-relaxed outline-none resize-none placeholder-stone-600 selection:bg-amber-900/60"
              placeholder={`Write your ${currentConfig.name} code here...`}
            />
          </div>
        </div>

        {/* RIGHT: INTERACTIVE TERMINAL (5 Cols) */}
        <div className="lg:col-span-5 rounded-2xl bg-[#141416] border border-stone-800 shadow-sm flex flex-col overflow-hidden">
          
          {/* Terminal Header */}
          <div className="flex items-center justify-between px-4 py-2.5 bg-[#1C1C1F] border-b border-stone-800 text-xs">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 mr-1">
                <span className="w-2.5 h-2.5 rounded-full bg-stone-600 inline-block" />
                <span className="w-2.5 h-2.5 rounded-full bg-stone-600 inline-block" />
                <span className="w-2.5 h-2.5 rounded-full bg-stone-600 inline-block" />
              </div>

              {selectedLanguage === 'html' ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setActiveRightTab('preview')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      activeRightTab === 'preview' ? 'bg-[#8C6D52] text-white' : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    Live Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveRightTab('terminal')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      activeRightTab === 'terminal' ? 'bg-stone-800 text-white' : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    Console
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-stone-300 font-mono font-semibold text-xs">
                  <Terminal size={13} className="text-amber-400" />
                  <span>Terminal</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1">
              {terminalLines.length > 0 && activeRightTab === 'terminal' && (
                <button
                  type="button"
                  onClick={copyTerminalOutput}
                  className="p-1 rounded text-stone-400 hover:text-stone-200 hover:bg-stone-800 transition cursor-pointer"
                  title="Copy terminal output"
                >
                  <Copy size={13} />
                </button>
              )}

              {hasRun && activeRightTab === 'terminal' && (
                <button
                  type="button"
                  onClick={handleClearTerminal}
                  className="p-1 rounded text-stone-400 hover:text-rose-400 hover:bg-stone-800 transition cursor-pointer"
                  title="Clear terminal"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          </div>

          {/* HTML Preview Mode */}
          {selectedLanguage === 'html' && activeRightTab === 'preview' ? (
            <div className="flex-1 bg-white min-h-[460px] flex flex-col">
              <iframe
                title="HTML Preview"
                srcDoc={code}
                className="w-full flex-1 border-none min-h-[460px]"
                sandbox="allow-scripts"
              />
            </div>
          ) : (
            /* Unified Interactive Terminal Body: Input & Output in the exact same place! */
            <div 
              onClick={() => terminalInputRef.current?.focus()}
              className="flex-1 p-4 bg-[#141416] text-stone-200 font-mono text-xs leading-relaxed overflow-y-auto min-h-[460px] max-h-[520px] select-text cursor-text space-y-1.5"
            >
              {!hasRun && !isRunning && (
                <div className="h-full min-h-[380px] flex flex-col items-center justify-center text-center text-stone-500 space-y-2 select-none">
                  <Terminal size={22} className="opacity-40" />
                  <p className="font-medium text-xs text-stone-400">Ready to run</p>
                  <p className="text-[11px] text-stone-600">Click &ldquo;Run Code&rdquo; or press Ctrl+Enter</p>
                </div>
              )}

              {/* Terminal History */}
              {terminalLines.map(line => {
                if (line.type === 'command') {
                  return (
                    <div key={line.id} className="text-amber-400/90 font-bold pb-0.5">
                      {line.text}
                    </div>
                  );
                }
                if (line.type === 'io') {
                  return (
                    <div key={line.id} className="flex flex-wrap items-baseline">
                      <span className="text-stone-300">{line.prompt}</span>
                      <span className="text-emerald-400 font-bold ml-1">{line.input}</span>
                    </div>
                  );
                }
                if (line.type === 'output') {
                  return (
                    <pre key={line.id} className="whitespace-pre-wrap font-mono text-stone-200 selection:bg-stone-800">
                      {line.text}
                    </pre>
                  );
                }
                if (line.type === 'error') {
                  return (
                    <div key={line.id} className="text-rose-400 whitespace-pre-wrap py-0.5 flex items-start gap-1.5">
                      <AlertCircle size={13} className="flex-shrink-0 mt-0.5" />
                      <span>{line.text}</span>
                    </div>
                  );
                }
                if (line.type === 'system') {
                  return (
                    <div key={line.id} className="text-stone-500 text-[11px] pt-1">
                      {line.text}
                    </div>
                  );
                }
                return null;
              })}

              {/* Active Interactive Input Line */}
              {waitingPrompt !== null && (
                <div className="flex items-center text-stone-200 pt-0.5">
                  <span className="text-amber-300 font-semibold flex-shrink-0 select-none">
                    {waitingPrompt}
                  </span>
                  <input
                    ref={terminalInputRef}
                    type="text"
                    value={currentInput}
                    onChange={(e) => setCurrentInput(e.target.value)}
                    onKeyDown={handleInputSubmit}
                    autoFocus
                    spellCheck={false}
                    autoComplete="off"
                    style={{ outline: 'none', border: 'none', boxShadow: 'none' }}
                    className="flex-1 bg-transparent border-0 outline-none text-emerald-400 font-mono text-xs pl-1.5 ring-0 focus:ring-0 focus:outline-none caret-emerald-400 selection:bg-emerald-900"
                    placeholder=""
                  />
                </div>
              )}

              {/* Loading Indicator */}
              {isRunning && (
                <div className="flex items-center gap-2 text-stone-400 text-xs py-1">
                  <Loader2 size={13} className="animate-spin text-amber-400" />
                  <span>Running...</span>
                </div>
              )}

              <div ref={outputEndRef} />
            </div>
          )}

        </div>

      </div>

    </div>
  );
};

export default CodeSandboxTab;
