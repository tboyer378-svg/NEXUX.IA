import React, { useState, useRef, useEffect } from 'react';
import { 
  Gamepad2, 
  Send, 
  User, 
  Terminal, 
  Cpu, 
  Sparkles,
  ChevronRight,
  Monitor,
  Zap,
  LogIn,
  LogOut,
  HelpCircle,
  Languages,
  X,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { getGamingAdvice, type Message } from './lib/gemini';
import { cn } from './lib/utils';
import { auth, db, signInWithGoogle, logout, OperationType, handleFirestoreError } from './lib/firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, updateDoc } from 'firebase/firestore';

type GamingMode = 'general' | 'strategy' | 'lore' | 'recommender';

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [activeMode, setActiveMode] = useState<GamingMode>('general');
  const [isTyping, setIsTyping] = useState(false);
  const [latency, setLatency] = useState(12);
  const [batteryLevel, setBatteryLevel] = useState(100);
  const [showSecret, setShowSecret] = useState(false);
  const [showBooster, setShowBooster] = useState(false);
  const [isBoosting, setIsBoosting] = useState(false);
  const [boostLevel, setBoostLevel] = useState(0);
  const [showCommands, setShowCommands] = useState(false);
  const [language, setLanguage] = useState<'fr' | 'en'>('fr');
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isMobile, setIsMobile] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    if (messages.length === 0) {
      setMessages([
        { role: 'model', content: language === 'fr' 
          ? "SYSTÈME INITIALISÉ. Je suis Nexus AI. Votre compagnon de jeu ultime." 
          : "SYSTEM INITIALIZED. I am Nexus AI. Your ultimate gaming companion." 
        }
      ]);
    }
  }, [language]);

  const t = {
    fr: {
      welcome: "SYSTÈME INITIALISÉ. Je suis Nexus AI. Votre compagnon de jeu ultime.",
      loginRequest: "SYSTÈME INITIALISÉ. Je suis Nexus AI. Veuillez vous connecter pour sauvegarder votre historique.",
      syncProfile: "Synchroniser le profil",
      newChat: "Nouvelle discussion",
      howCanHelp: "Que voulez-vous accomplir aujourd'hui ?",
      suggestionsTitle: "Idées de requêtes",
      latency: "Latence",
      power: "Énergie",
      support: "Soutenir Nexus",
      typing: "Nexus AI analyse...",
      placeholder: "Posez votre question sur n'importe quel jeu...",
      requestingData: "Récupération des données...",
      localSignal: "Signal_Local",
      remoteServer: "Serveur_Distant",
      executeBoost: "Exécuter Boost",
      stopBoost: "Arrêter Boost",
      boosting: "BOOST EN COURS...",
      nominal: "NOMINAL",
      commands: "Commandes",
      installPC: "Installer sur PC",
      languageName: "Langue",
      secretActive: "Protocole Secret Actif",
      secretDesc: "Overlay Admin Nexus // Accès Illimité Accordé",
      terminate: "CLIQUEZ POUR TERMINER LA CONNEXION",
      install: "Installer l'App",
      shortcuts: [
        { key: "Alt + S", desc: "Toggle Mode Secret" },
        { key: "Alt + B", desc: "Toggle Overlay Boost" },
        { key: "Shift + Alt + L", desc: "Changer Langue" },
        { key: "Shift + Enter", desc: "Nouvelle ligne" },
      ]
    },
    en: {
      welcome: "SYSTEM INITIALIZED. I am Nexus AI. Your ultimate gaming companion.",
      loginRequest: "SYSTEM INITIALIZED. I am Nexus AI. Please log in to save your quest history.",
      syncProfile: "Sync Gaming Profile",
      newChat: "New Chat",
      howCanHelp: "What do you want to achieve today?",
      suggestionsTitle: "Suggested Prompts",
      latency: "Latency",
      power: "Power",
      support: "Support Nexus",
      typing: "Nexus AI analyzing...",
      placeholder: "Ask any game-related question...",
      requestingData: "Requesting data...",
      localSignal: "Local_Signal",
      remoteServer: "Remote_Server",
      executeBoost: "Execute Boost",
      stopBoost: "Stop Boost",
      boosting: "BOOSTING...",
      nominal: "NOMINAL",
      commands: "Commands",
      languageName: "Language",
      secretActive: "Secret Protocol Active",
      secretDesc: "Nexus Admin Overlay // Unrestriced Access Granted",
      terminate: "CLICK TO TERMINATE CONNECTION",
      install: "Install App",
      shortcuts: [
        { key: "Alt + S", desc: "Toggle Secret Mode" },
        { key: "Alt + B", desc: "Toggle Boost Overlay" },
        { key: "Shift + Alt + L", desc: "Change Language" },
        { key: "Shift + Enter", desc: "New line" },
      ]
    }
  };

  const suggestions = {
    fr: [
      { title: "⚔️ Stratégie Pro", desc: "Astuces tactiques et mécaniques avancées pour s'améliorer en jeu", prompt: "Donne-moi des stratégies pour améliorer ma visée et mon positionnement dans les FPS tactiques." },
      { title: "📜 Lore & Secrets", desc: "Exploration des mystères et révélations d'un univers de jeu", prompt: "Entre dans les détails du lore secret d'Elden Ring." },
      { title: "🧭 Découvertes", desc: "Recommandations de jeux selon tes goûts et styles favoris", prompt: "Propose-moi 5 pépites indépendantes atmosphériques du moment." },
      { title: "⚡ Optimisation", desc: "Astuces matérielles pour réduire la latence et booster les FPS", prompt: "Comment optimiser mon système pour un minimum d'input lag ?" },
      { title: "🎲 Guide Deck / Build", desc: "Meilleures synergies de builds pour dominer vos adversaires", prompt: "Donne-moi des exemples de builds d'armes dévastateurs pour Hades 2." },
      { title: "🏃 Speedrun Tricks", desc: "Raccourcis légendaires et contournements de niveaux", prompt: "Quels sont les raccourcis et glitches les plus impressionnants utilisables en speedrun ?" }
    ],
    en: [
      { title: "⚔️ Pro Strategy", desc: "Combat tips and mechanics guides to level up your gaming", prompt: "Give me tactical strategies to improve my aim and positioning in tactical shooters." },
      { title: "📜 Deep Lore & Secrets", desc: "Unveil fascinating mysteries of a virtual universe", prompt: "Deep dive into the hidden lore of Elden Ring's Outer Gods." },
      { title: "🧭 Game Discoveries", desc: "Uncover fresh indie titles styled perfectly to your taste", prompt: "Recommend 5 atmospheric indie game gems that everyone should try." },
      { title: "⚡ Hardware Boost", desc: "Drop input latency and squeeze extra FPS instantly", prompt: "How do I optimize my system software config for ultra-low input lag?" },
      { title: "🎲 Build Synergy Guide", desc: "Learn maximum synergies and broken setups", prompt: "Give me some broken and fun weapon setups and builds for Hades 2." },
      { title: "🏃 Speedrun Glitches", desc: "Legacy routes and skips explained step-by-step", prompt: "What are some of the most famous skips and glitches used in games like Portal?" }
    ]
  };

  const currentT = t[language];

  // PWA Install Logic
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // SW Registration
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js');
    }

    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  // Secret Protocol Listener (Alt + S) & Booster (Alt + B)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 's') {
        setShowSecret(prev => !prev);
      }
      if (e.altKey && e.key.toLowerCase() === 'b') {
        setShowBooster(prev => !prev);
      }
      if (e.shiftKey && e.altKey && e.key.toLowerCase() === 'l') {
        setLanguage(prev => prev === 'fr' ? 'en' : 'fr');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Auth & Data Persistence
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // Load messages for general mode (consistently)
        await loadConversation(currentUser.uid, 'general');
      } else {
        // Reset if logged out
        setMessages([{ role: 'model', content: currentT.loginRequest }]);
      }
    });
    return () => unsubscribe();
  }, [language]);

  const loadConversation = async (uid: string, mode: string) => {
    try {
      const convId = `${uid}_${mode}`;
      const docRef = doc(db, 'conversations', convId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.messages && data.messages.length > 0) {
          setMessages(data.messages);
        }
      } else {
        setMessages([{ role: 'model', content: language === 'fr' ? t.fr.welcome : t.en.welcome }]);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `conversations/${uid}_${mode}`);
    }
  };

  const saveConversation = async (uid: string, mode: string, newMessages: Message[]) => {
    try {
      const convId = `${uid}_${mode}`;
      const docRef = doc(db, 'conversations', convId);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        await updateDoc(docRef, {
          messages: newMessages,
          updatedAt: serverTimestamp()
        });
      } else {
        await setDoc(docRef, {
          userId: uid,
          mode: mode,
          messages: newMessages,
          updatedAt: serverTimestamp()
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `conversations/${uid}_${mode}`);
    }
  };

  // HUD Dynamic Values logic with Boost influence
  useEffect(() => {
    // Battery
    if ('getBattery' in navigator) {
      (navigator as any).getBattery().then((battery: any) => {
        const updateBattery = () => {
          const base = Math.round(battery.level * 100);
          setBatteryLevel(isBoosting ? Math.min(100, base + 5) : base);
        };
        updateBattery();
        battery.addEventListener('levelchange', updateBattery);
      });
    }

    // Ping Simulation modified by boost
    const interval = setInterval(() => {
      const baseLat = 10 + Math.floor(Math.random() * 20);
      const reducedLat = Math.max(2, baseLat - (boostLevel * 4));
      setLatency(reducedLat);
    }, 3000);

    return () => clearInterval(interval);
  }, [isBoosting, boostLevel]);

  const triggerBoost = () => {
    if (isBoosting) {
      setIsBoosting(false);
      setBoostLevel(0);
    } else {
      setIsBoosting(true);
      setBoostLevel(3);
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const triggerSubmitWithText = async (textToSubmit: string) => {
    if (!textToSubmit.trim() || isTyping) return;

    const userMessage: Message = { role: 'user', content: textToSubmit };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setIsTyping(true);

    try {
      const response = await getGamingAdvice(newMessages.slice(-15), 'general');
      const finalMessages = [...newMessages, { role: 'model', content: response } as Message];
      setMessages(finalMessages);
      
      if (user) {
        await saveConversation(user.uid, 'general', finalMessages);
      }
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: 'model', content: "ERROR: Connection interrupted. Re-establishing link..." }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSuggestionClick = async (promptText: string) => {
    await triggerSubmitWithText(promptText);
  };

  const startNewChat = async () => {
    const initialText = language === 'fr' 
      ? "SYSTÈME INITIALISÉ. Je suis Nexus AI. Votre compagnon de jeu ultime." 
      : "SYSTEM INITIALIZED. I am Nexus AI. Your ultimate gaming companion.";
    const initialMsg: Message = { role: 'model', content: initialText };
    setMessages([initialMsg]);
    setInput('');
    if (user) {
      await saveConversation(user.uid, 'general', [initialMsg]);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await triggerSubmitWithText(input);
  };

  return (
    <div className="flex h-screen bg-[#050505] text-gray-300 font-sans selection:bg-cyan-500/30 overflow-hidden relative">
      {/* Background glow effects */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-cyan-500/5 blur-[120px] rounded-full -translate-y-1/2 translate-x-1/3 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-fuchsia-500/5 blur-[100px] rounded-full translate-y-1/3 -translate-x-1/4 pointer-events-none" />

      {/* Sidebar Panel - Desktop Only */}
      <aside className="hidden lg:flex w-72 border-r border-white/10 flex-col bg-[#080808] z-20">
        <div className="p-6 border-b border-white/10">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-cyan-500/20 rounded-lg">
              <Cpu className="w-6 h-6 text-cyan-400" />
            </div>
            <h1 className="text-xl font-bold tracking-tighter text-white">NEXUS AI</h1>
          </div>
          <p className="text-[10px] uppercase tracking-widest text-cyan-500/60 font-mono">v1.2.4-STABLE</p>
        </div>

        {/* ChatGPT New Chat Button */}
        <div className="p-4">
          <button
            onClick={startNewChat}
            className="w-full flex items-center justify-center gap-2 p-3 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 hover:border-cyan-500/50 rounded-xl transition-all font-mono text-xs uppercase font-bold tracking-wider"
          >
            <Sparkles className="w-4 h-4" />
            <span>{currentT.newChat}</span>
          </button>
        </div>

        {/* Sidebar Suggestions & Prompt Ideas */}
        <div className="flex-1 px-4 py-2 space-y-4 overflow-y-auto">
          <div>
            <span className="text-[10px] uppercase tracking-wider font-mono text-gray-500 px-2 block mb-2">{currentT.suggestionsTitle}</span>
            <div className="space-y-1">
              {(language === 'fr' ? suggestions.fr : suggestions.en).map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSuggestionClick(item.prompt)}
                  className="w-full text-left p-2.5 rounded-lg hover:bg-white/5 border border-transparent hover:border-white/5 transition-all text-xs text-gray-400 hover:text-white flex items-center gap-2"
                >
                  <ChevronRight className="w-3.5 h-3.5 text-cyan-500/60 flex-shrink-0" />
                  <span className="truncate">{item.title}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* User profile bottom item */}
        <div className="p-6 border-t border-white/10 space-y-4">
          {user ? (
            <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/10">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-fuchsia-500 to-cyan-500 p-[1px]">
                <div className="w-full h-full rounded-lg bg-[#080808] flex items-center justify-center overflow-hidden">
                  {user.photoURL ? (
                    <img src={user.photoURL} alt="User" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <User className="w-5 h-5 text-gray-300" />
                  )}
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white truncate">{user.displayName || user.email}</p>
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <p className="text-[10px] text-gray-500">Authenticated</p>
                </div>
              </div>
              <button 
                onClick={logout}
                className="p-1 hover:bg-white/10 rounded transition-colors group"
                title="Logout"
              >
                <LogOut className="w-4 h-4 text-gray-600 group-hover:text-red-400" />
              </button>
            </div>
          ) : (
            <button 
              onClick={signInWithGoogle}
              className="w-full flex items-center justify-center gap-2 p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-all group"
            >
              <LogIn className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-medium text-gray-300">{currentT.syncProfile}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Workspace Frame */}
      <main className="flex-1 flex flex-col relative overflow-hidden h-full">
        {/* Laptop / Desktop Header (lg and above) */}
        <header className="hidden lg:flex h-20 border-b border-white/10 items-center justify-between px-8 bg-[#050505]/80 backdrop-blur-md z-10 w-full">
          <div className="flex items-center gap-3">
            <Gamepad2 className="w-5 h-5 text-cyan-400" />
            <span className="text-sm font-mono tracking-widest text-[#555] uppercase">
              NEXUS CHAT INTERFACE // ONLINE
            </span>
          </div>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-4 text-[10px] font-mono text-gray-500 uppercase tracking-widest">
              <span className="flex items-center gap-1"><Monitor className="w-3 h-3" /> {currentT.latency}: {latency}ms</span>
              <span className="flex items-center gap-1">
                <Zap className={cn("w-3 h-3", (batteryLevel < 20 && !showSecret) ? "text-red-500" : "text-yellow-500/60")} /> 
                {currentT.power}: {showSecret ? "∞" : `${batteryLevel}%`}
              </span>
            </div>
            <div className="flex items-center gap-2 border-l border-white/10 pl-4 h-8">
              <button 
                onClick={() => setLanguage(language === 'fr' ? 'en' : 'fr')}
                className="p-2 text-gray-500 hover:text-white transition-colors"
                title={currentT.languageName}
              >
                <Languages className="w-4 h-4" />
              </button>
              <button 
                onClick={() => setShowCommands(true)}
                className="p-2 text-gray-500 hover:text-white transition-colors"
                title={currentT.commands}
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>
            <button 
              onClick={() => setShowBooster(!showBooster)}
              className={cn(
                "p-2 rounded-lg border transition-all",
                showBooster ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-400" : "bg-white/5 border-white/10 text-gray-500 hover:text-white"
              )}
              title="Toggle Performance Booster"
            >
              <Cpu className="w-4 h-4" />
            </button>
            {deferredPrompt && (
              <button 
                onClick={handleInstallClick}
                className="px-4 py-1.5 bg-white/5 hover:bg-white/10 text-white text-[11px] font-bold uppercase rounded-sm border border-white/10 transition-all flex items-center gap-2"
              >
                <Monitor className="w-3 h-3 text-cyan-400" />
                {currentT.install}
              </button>
            )}
            <button 
              onClick={() => {
                const mailBody = language === 'fr' 
                  ? "Bonjour, je souhaite soutenir le projet Nexus AI..." 
                  : "Hello, I want to support the Nexus AI project...";
                window.location.href = `mailto:support@nexusai.com?subject=Support%20Request&body=${encodeURIComponent(mailBody)}`;
              }}
              className="px-4 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-black text-[11px] font-bold uppercase rounded-sm transition-all transform hover:scale-105 active:scale-95 shadow-[0_0_15px_rgba(34,211,238,0.4)]"
            >
              {currentT.support}
            </button>
          </div>
        </header>

        {/* Mobile Header (below lg) */}
        <header className="flex lg:hidden h-16 border-b border-white/10 items-center justify-between px-4 bg-[#080808]/90 backdrop-blur-md z-30">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-cyan-500/10 rounded-lg">
              <Cpu className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white leading-none">NEXUS AI</h1>
              <span className="text-[8px] font-mono text-cyan-500/60 uppercase">v1.2.4-STABLE</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* New Chat Trigger on mobile top bar */}
            <button
              onClick={startNewChat}
              className="p-1.5 text-cyan-400 hover:text-white transition-colors bg-cyan-500/10 border border-cyan-500/30 rounded-lg"
              title={currentT.newChat}
            >
              <Sparkles className="w-4 h-4" />
            </button>

            {/* Performance Widget Button */}
            <button 
              onClick={() => setShowBooster(true)}
              className={cn(
                "p-1.5 rounded-lg border text-xs flex items-center gap-1.5 transition-all bg-white/5 border-white/10 text-gray-400",
                isBoosting && "bg-cyan-500/10 border-cyan-500/30 text-cyan-400"
              )}
            >
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              <span className="font-mono text-[9px]">{latency}ms</span>
            </button>

            {/* Language switch */}
            <button 
              onClick={() => setLanguage(language === 'fr' ? 'en' : 'fr')}
              className="p-1.5 text-gray-400 hover:text-white transition-colors bg-white/5 border border-white/10 rounded-lg"
              title={currentT.languageName}
            >
              <Languages className="w-4 h-4" />
            </button>

            {/* Help/Commands */}
            <button 
              onClick={() => setShowCommands(true)}
              className="p-1.5 text-gray-400 hover:text-white transition-colors bg-white/5 border border-white/10 rounded-lg"
              title={currentT.commands}
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            {/* Profile Action / Login */}
            {user ? (
              <button 
                onClick={() => {
                  if (confirm(language === 'fr' ? 'Voulez-vous vous déconnecter ?' : 'Do you want to logout?')) {
                    logout();
                  }
                }}
                className="w-8 h-8 rounded-lg bg-gradient-to-br from-fuchsia-500 to-cyan-500 p-[1px] overflow-hidden"
                title="Profile"
              >
                <div className="w-full h-full rounded-[7px] bg-[#080808] flex items-center justify-center overflow-hidden">
                  {user.photoURL ? (
                    <img src={user.photoURL} alt="User" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <User className="w-4 h-4 text-gray-300" />
                  )}
                </div>
              </button>
            ) : (
              <button 
                onClick={signInWithGoogle}
                className="p-1.5 bg-cyan-500 text-black rounded-lg hover:bg-cyan-400 transition-colors pointer-events-auto"
                title={currentT.syncProfile}
              >
                <LogIn className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Chat Area - Scroll Frame */}
        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 md:space-y-8 scroll-smooth pb-24"
        >
          {messages.length <= 1 ? (
            <div className="max-w-3xl mx-auto py-10 md:py-20 flex flex-col items-center text-center space-y-8 md:space-y-12">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="relative"
              >
                <div className="absolute -inset-1.5 bg-cyan-500/20 blur-md rounded-2xl animate-pulse" />
                <div className="relative p-5 bg-cyan-500/10 border border-cyan-400/30 rounded-2xl flex items-center justify-center">
                  <Cpu className="w-12 h-12 md:w-14 md:h-14 text-cyan-400" />
                </div>
              </motion.div>

              <div className="space-y-3">
                <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-cyan-100 to-cyan-400 font-sans">
                  NEXUS AI
                </h2>
                <p className="text-gray-400 font-mono text-[11px] md:text-xs uppercase tracking-wider max-w-sm mx-auto px-4 leading-relaxed">
                  {currentT.welcome}
                </p>
                <p className="text-cyan-500 font-mono text-[10px] md:text-sm uppercase tracking-widest font-semibold">
                  {currentT.howCanHelp}
                </p>
              </div>

              {/* Suggestions Grid */}
              <div className="w-full max-w-3xl grid grid-cols-1 md:grid-cols-2 gap-3 text-left px-2">
                {(language === 'fr' ? suggestions.fr : suggestions.en).map((item, idx) => (
                  <motion.button
                    initial={{ y: 15, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: idx * 0.05 }}
                    key={idx}
                    onClick={() => handleSuggestionClick(item.prompt)}
                    className="p-4 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.06] hover:border-cyan-500/40 transition-all duration-300 flex flex-col gap-1.5 group select-none text-left"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white font-mono uppercase tracking-wider group-hover:text-cyan-400 transition-colors">
                        {item.title}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-gray-600 group-hover:text-cyan-400 transition-colors transform group-hover:translate-x-0.5" />
                    </div>
                    <span className="text-[11px] text-gray-500 group-hover:text-gray-400 transition-colors font-sans">
                      {item.desc}
                    </span>
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, i) => (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                key={i}
                className={cn(
                  "flex gap-3 md:gap-4 max-w-4xl",
                  msg.role === 'user' ? "ml-auto flex-row-reverse" : ""
                )}
              >
                <div className={cn(
                  "w-8 h-8 md:w-10 md:h-10 rounded-lg flex-shrink-0 flex items-center justify-center border",
                  msg.role === 'user' ? "bg-white/5 border-white/10" : "bg-cyan-500/10 border-cyan-500/30"
                )}>
                  {msg.role === 'user' ? (
                    <User className="w-4 h-4 md:w-5 md:h-5 text-gray-400" />
                  ) : (
                    <Cpu className="w-4 h-4 md:w-5 md:h-5 text-cyan-400" />
                  )}
                </div>
                <div className={cn(
                  "flex flex-col gap-2",
                  msg.role === 'user' ? "items-end" : "items-start"
                )}>
                  <div className={cn(
                    "p-3.5 md:p-5 rounded-2xl leading-relaxed text-xs md:text-sm",
                    msg.role === 'user' 
                      ? "bg-white/5 text-gray-200 border border-white/5 rounded-tr-none" 
                      : "bg-[#0a0a0a] text-gray-300 border border-white/5 rounded-tl-none shadow-xl"
                  )}>
                    {msg.role === 'model' ? (
                      <div className="prose prose-invert prose-sm max-w-none prose-p:leading-relaxed prose-pre:bg-black/50 prose-pre:border prose-pre:border-white/10 prose-code:text-cyan-400">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    ) : (
                      msg.content
                    )}
                  </div>
                  <span className="text-[8px] md:text-[10px] font-mono text-gray-600 uppercase tracking-tighter">
                    {msg.role === 'user' ? currentT.localSignal : currentT.remoteServer} @ {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </motion.div>
            ))
          )}
          {isTyping && (
            <div className="flex gap-3 md:gap-4 max-w-4xl items-center">
              <div className="w-8 h-8 md:w-10 md:h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center">
                <Cpu className="w-4 h-4 md:w-5 md:h-5 text-cyan-400 animate-pulse" />
              </div>
              <div className="flex gap-1.5 p-3.5 md:p-4 bg-[#0a0a0a] rounded-2xl rounded-tl-none border border-white/5">
                <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce" />
              </div>
            </div>
          )}
        </div>

        {/* Unified Input Panel (bottom and sticky) */}
        <div className="p-4 md:p-8 border-t border-white/10 bg-[#050505] z-10">
          <form 
            id="chat-form"
            onSubmit={handleSubmit}
            className="max-w-4xl mx-auto relative group"
          >
            <div className="absolute -inset-0.5 bg-gradient-to-r from-cyan-500/20 via-fuchsia-500/20 to-cyan-500/20 rounded-2xl blur opacity-0 group-focus-within:opacity-100 transition duration-500 pointer-events-none" />
            <div className="relative flex items-center gap-2 bg-[#0a0a0a] border border-white/10 rounded-2xl p-1.5 md:p-2 pl-4 md:pl-6 shadow-2xl overflow-hidden">
              <Sparkles className="w-4 h-4 md:w-5 md:h-5 text-cyan-500/40" />
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={currentT.placeholder}
                className="flex-1 bg-transparent py-3 md:py-4 text-xs md:text-sm text-gray-200 placeholder:text-gray-600 focus:outline-none"
              />
              <div className="flex gap-1.5 items-center">
                <button
                  id="send-button"
                  disabled={isTyping}
                  className="bg-cyan-500 hover:bg-cyan-400 text-black p-2.5 md:p-3.5 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed group"
                >
                  <Send className={cn("w-4 h-4 md:w-5 md:h-5 transition-transform", isTyping ? "" : "group-hover:translate-x-0.5 group-hover:-translate-y-0.5")} />
                </button>
              </div>
            </div>
          </form>
        </div>
      </main>

      {/* Secret Protocol Overlay */}
      <AnimatePresence>
        {showSecret && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-2xl flex items-center justify-center cursor-pointer overflow-hidden"
            onClick={() => setShowSecret(false)}
          >
            {/* Binary Rain Effect Placeholder */}
            <div className="absolute inset-0 opacity-10 pointer-events-none">
              <div className="flex justify-around text-[8px] font-mono whitespace-nowrap overflow-hidden rotate-12">
                {Array.from({ length: 20 }).map((_, i) => (
                  <div key={i} className="animate-bounce" style={{ animationDelay: `${i * 0.1}s` }}>
                    1010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010
                  </div>
                ))}
              </div>
            </div>

            <div className="text-center relative z-10 space-y-8 p-12 border border-cyan-500/20 bg-black/50 rounded-3xl">
              <div className="flex justify-center mb-6">
                <div className="p-4 bg-cyan-500/10 rounded-full border border-cyan-500/30">
                  <Terminal className="w-12 h-12 text-cyan-400" />
                </div>
              </div>
              <motion.h2 
                animate={{ 
                  scale: [1, 1.05, 1],
                  filter: ["brightness(1)", "brightness(1.5)", "brightness(1)"],
                  textShadow: ["0 0 10px rgba(34,211,238,0.5)", "0 0 30px rgba(34,211,238,1)", "0 0 10px rgba(34,211,238,0.5)"]
                }}
                transition={{ repeat: Infinity, duration: 1.5 }}
                className="text-9xl font-black tracking-tighter text-white font-mono italic"
              >
                TOZOD84
              </motion.h2>
              <div className="space-y-2">
                <p className="text-cyan-500 font-mono text-sm tracking-[0.5em] uppercase animate-pulse">{currentT.secretActive}</p>
                <p className="text-gray-600 font-mono text-[10px] uppercase">{currentT.secretDesc}</p>
              </div>
              <p className="pt-8 text-gray-400 text-xs font-mono animate-bounce opacity-50">{currentT.terminate}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Performance Booster */}
      <AnimatePresence>
        {showBooster && (
          <motion.div
            drag
            dragMomentum={false}
            initial={{ opacity: 0, scale: 0.9, x: 20, y: 20 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="fixed top-24 right-8 w-64 z-50 bg-[#0a0a0a]/90 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl p-4 cursor-move"
          >
            <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-2">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-cyan-400" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-white">Perf_Booster</span>
              </div>
              <button onClick={() => setShowBooster(false)} className="text-gray-600 hover:text-white">
                <LogOut className="w-3 h-3 rotate-90" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="bg-black/40 p-3 rounded-lg border border-white/5">
                <div className="flex justify-between text-[9px] text-gray-500 mb-1">
                  <span>SYSTEM LOAD</span>
                  <span className={cn(isBoosting ? "text-cyan-400" : "")}>{isBoosting ? currentT.boosting : currentT.nominal}</span>
                </div>
                <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                  <motion.div 
                    animate={{ width: isBoosting ? "100%" : "30%" }}
                    className="h-full bg-cyan-500 shadow-[0_0_8px_rgba(34,211,238,0.5)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="p-2 bg-white/5 rounded-lg border border-white/5 text-center">
                  <p className="text-[8px] text-gray-600 uppercase">{currentT.latency}</p>
                  <p className="text-sm font-mono text-cyan-400">{latency}ms</p>
                </div>
                <div className="p-2 bg-white/5 rounded-lg border border-white/5 text-center">
                  <p className="text-[8px] text-gray-600 uppercase">{currentT.power}</p>
                  <p className="text-sm font-mono text-cyan-400">{batteryLevel}%</p>
                </div>
              </div>

              <button
                onClick={triggerBoost}
                className={cn(
                  "w-full py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all",
                  isBoosting 
                    ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/50 animate-pulse" 
                    : "bg-cyan-500 text-black hover:bg-cyan-400 border border-cyan-400"
                )}
              >
                {isBoosting ? currentT.stopBoost : currentT.executeBoost}
              </button>

              <div className="pt-2">
                <p className="text-[8px] text-gray-700 uppercase tracking-tighter text-center">Alt + B to toggle overlay</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Commands Modal */}
      <AnimatePresence>
        {showCommands && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
            onClick={() => setShowCommands(false)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="w-full max-w-md bg-[#0a0a0a] border border-white/10 rounded-3xl overflow-hidden shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-6 border-b border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Terminal className="w-5 h-5 text-cyan-400" />
                  <h3 className="text-sm font-bold uppercase tracking-widest text-white">{currentT.commands}</h3>
                </div>
                <button onClick={() => setShowCommands(false)} className="text-gray-500 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 space-y-4">
                {currentT.shortcuts.map((s, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
                    <span className="text-xs text-gray-400">{s.desc}</span>
                    <kbd className="px-2 py-1 bg-black rounded border border-white/10 text-[10px] font-mono text-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.1)]">
                      {s.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
