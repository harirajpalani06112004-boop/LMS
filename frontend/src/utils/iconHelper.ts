import {
  // Navigation & UI
  Home, Menu, X, ChevronDown, ChevronRight, ChevronLeft, ArrowUpRight, ArrowLeft,
  MoreVertical, MoreHorizontal, Settings, HelpCircle, Search, Filter,
  
  // Learning & Education
  BookOpen, BookMarked, GraduationCap, Lightbulb, Brain, Award, Trophy,
  Medal, Star, Sparkles, Zap, Flame, TrendingUp, BarChart3, LineChart,
  
  // Courses & Content
  Video, PlayCircle, Play, Pause, SkipForward, Volume2, VolumeX,
  Layers, Grid, List, FileText, File, FileCheck, Clipboard, ClipboardList,
  
  // User & Profile
  User, Users, UserPlus, UserCheck, LogOut, LogIn, Lock, Unlock,
  Eye, EyeOff, Shield, ShieldCheck, ShieldAlert, Key, KeyRound,
  
  // Actions & Status
  Check, CheckCircle2, CheckCheck, XCircle, AlertCircle, AlertTriangle,
  Info, Loader2, Loader, RefreshCw, RotateCcw, Download, Upload, Share2,
  
  // Communication
  Bell, Mail, MessageSquare, Send, Reply, Trash2,
  Clock, Calendar, CalendarDays, Timer, StopCircle,
  
  // Status & Badges
  Radio, Wifi, WifiOff, Activity, Target, Rocket,
  
  // Media & Files
  Image, ImagePlus, Paperclip, Plus, PlusCircle, Minus, Edit, Edit3,
  Copy, ExternalLink,
  
  // Development & Tech
  Code, Terminal, Wrench, Cpu, Database, Server,
  
  // Others
  MapPin, Navigation, Phone, Globe, Link, Unlink,
  Sun, Moon, LayoutGrid, LayoutList, Maximize, Minimize, PictureInPicture2,
  type LucideIcon
} from 'lucide-react';

export const iconCategories: Record<string, Record<string, LucideIcon>> = {
  navigation: {
    home: Home,
    menu: Menu,
    close: X,
    back: ArrowLeft,
    next: ChevronRight,
    moreVertical: MoreVertical,
    moreHorizontal: MoreHorizontal,
    chevronDown: ChevronDown,
    chevronRight: ChevronRight,
    chevronLeft: ChevronLeft,
  },
  learning: {
    book: BookOpen,
    bookmark: BookMarked,
    graduation: GraduationCap,
    idea: Lightbulb,
    brain: Brain,
    award: Award,
    trophy: Trophy,
    medal: Medal,
    star: Star,
    sparkles: Sparkles,
    energy: Zap,
    streak: Flame,
    trending: TrendingUp,
    chart: BarChart3,
    analytics: LineChart,
  },
  content: {
    video: Video,
    playCircle: PlayCircle,
    play: Play,
    pause: Pause,
    skip: SkipForward,
    volume: Volume2,
    mute: VolumeX,
    layers: Layers,
    grid: Grid,
    list: List,
    fileText: FileText,
    file: File,
    fileCheck: FileCheck,
    clipboard: Clipboard,
    checklist: ClipboardList,
  },
  user: {
    user: User,
    users: Users,
    userPlus: UserPlus,
    userCheck: UserCheck,
    logout: LogOut,
    login: LogIn,
    lock: Lock,
    unlock: Unlock,
    eye: Eye,
    eyeOff: EyeOff,
    shield: Shield,
    shieldCheck: ShieldCheck,
    shieldAlert: ShieldAlert,
    key: Key,
    keyRound: KeyRound,
  },
  actions: {
    check: Check,
    checkCircle: CheckCircle2,
    checkAll: CheckCheck,
    closeCircle: XCircle,
    alert: AlertCircle,
    warning: AlertTriangle,
    info: Info,
    loading: Loader2,
    spinner: Loader,
    refresh: RefreshCw,
    reset: RotateCcw,
    download: Download,
    upload: Upload,
    share: Share2,
  },
  communication: {
    notification: Bell,
    email: Mail,
    message: MessageSquare,
    chat: MessageSquare,
    send: Send,
    reply: Reply,
    delete: Trash2,
    clock: Clock,
    calendar: Calendar,
    calendarDays: CalendarDays,
    timer: Timer,
    stop: StopCircle,
  },
  status: {
    live: Radio,
    wifi: Wifi,
    offline: WifiOff,
    activity: Activity,
    flash: Zap,
    fire: Flame,
    target: Target,
    launch: Rocket,
  },
  media: {
    image: Image,
    imageAdd: ImagePlus,
    attachment: Paperclip,
    add: Plus,
    addCircle: PlusCircle,
    remove: Minus,
    edit: Edit,
    pencil: Edit3,
    copy: Copy,
    external: ExternalLink,
  },
  tech: {
    code: Code,
    terminal: Terminal,
    tools: Wrench,
    cpu: Cpu,
    database: Database,
    server: Server,
  },
  others: {
    location: MapPin,
    compass: Navigation,
    phone: Phone,
    globe: Globe,
    link: Link,
    unlink: Unlink,
    sun: Sun,
    moon: Moon,
    layoutGrid: LayoutGrid,
    layoutList: LayoutList,
    fullscreen: Maximize,
    exitFullscreen: Minimize,
    pip: PictureInPicture2,
  }
};

export const getIcon = (category: string, name: string): LucideIcon => {
  const cat = iconCategories[category];
  if (cat && cat[name]) {
    return cat[name];
  }
  return Sparkles;
};

export default iconCategories;
