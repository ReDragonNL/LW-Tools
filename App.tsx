import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppMode, HivePlannerActions } from './types/types';
import HivePlannerTool from './AppTools/HivePlannerTool';
import DataHubTool from './AppTools/DataHubTool';
import DataExtractorTool from './AppTools/DataExtractorTool';
import DSManagerTool from './AppTools/DSManagerTool';
import ControlPanelTool from './AppTools/ControlPanelTool';
import CSManagerTool from './AppTools/CSManagerTool';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import HelpModal from './AppTools/HelpModal';
import ChangelogModal from './AppTools/ChangelogModal';
import AnimatedBackground from './components/AnimatedBackground';
import BulletHole from './components/BulletHole';
import { sounds } from './utils/sounds';

// Use simple relative path for the logo
const LOCAL_LOGO = './logo.png';
const REMOTE_LOGO_URL = 'https://i.ibb.co/fzcv4mVG/logo.png';

const SplashScreen: React.FC<{ ready: boolean; onStart: () => void }> = ({ ready, onStart }) => {
  const [logoSrc, setLogoSrc] = useState(LOCAL_LOGO);

  return (
    <div className="fixed inset-0 z-[9999] bg-[#042204] flex flex-col items-center justify-center overflow-hidden last-war-bg">
        {/* Background Effect - Same as Main Screen */}
        <AnimatedBackground />
        <div className="absolute inset-0 bg-gradient-to-b from-red-900/10 via-transparent to-black/80 pointer-events-none z-[1]" />
        
        <div className="relative z-10 flex flex-col items-center">
            <div className="relative w-48 h-48 md:w-64 md:h-64 mb-4 md:mb-8 landscape:w-32 landscape:h-32 landscape:mb-2 lg:landscape:w-64 lg:landscape:h-64 lg:landscape:mb-8 flex items-center justify-center">
                {/* Outer Ring - Behind */}
                <div className="absolute inset-0 border-4 border-red-900/20 rounded-full z-0"></div>
                {/* Spinning Ring - Behind */}
                <div className="absolute inset-0 border-4 border-red-600 rounded-full border-t-transparent border-l-transparent animate-spin z-0"></div>
                
                {/* Inner Logo - On Top */}
                <div className="w-36 h-36 md:w-48 md:h-48 landscape:w-24 landscape:h-24 lg:landscape:w-48 lg:landscape:h-48 relative flex items-center justify-center z-10">
                    <img 
                        src={logoSrc} 
                        onError={() => {
                            if (logoSrc === LOCAL_LOGO) setLogoSrc(REMOTE_LOGO_URL);
                        }}
                        alt="Loading" 
                        className="w-full h-full object-contain drop-shadow-[0_0_25px_rgba(220,38,38,0.8)] animate-pulse"
                    />
                </div>
            </div>
            
            <h1 className="text-2xl md:text-5xl landscape:text-xl lg:landscape:text-5xl font-black text-white uppercase tracking-tighter italic mb-4 md:mb-8 landscape:mb-2 lg:landscape:mb-8 drop-shadow-xl z-10">
                LWs <span className="text-red-600">Tools</span>
            </h1>
            
            <div className="flex flex-col items-center space-y-4 min-h-[60px] z-10">
                {!ready ? (
                    <>
                        <div className="h-1 w-64 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                            <div className="h-full bg-red-600 animate-[loading_1.5s_ease-in-out_infinite] w-full origin-left transform scale-x-0"></div>
                        </div>
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] mt-2">Initializing System</p>
                    </>
                ) : (
                    <button 
                        onClick={onStart}
                        className="group relative px-6 py-2 bg-[#1a0505] hover:bg-red-950 border border-red-600/50 hover:border-red-500 text-red-500 hover:text-white font-black uppercase tracking-[0.2em] text-xs rounded-sm shadow-[0_0_15px_rgba(220,38,38,0.3)] hover:shadow-[0_0_25px_rgba(220,38,38,0.6)] transition-all animate-fadeIn active:scale-95 overflow-hidden"
                    >
                        <span className="relative z-10 flex items-center gap-2">
                            <i className="fa-solid fa-power-off"></i> Engage System
                        </span>
                        <div className="absolute inset-0 bg-red-600/10 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
                    </button>
                )}
            </div>
        </div>
        
        <style>{`
            @keyframes loading {
                0% { transform: scaleX(0); transform-origin: left; }
                50% { transform: scaleX(1); transform-origin: left; }
                51% { transform: scaleX(1); transform-origin: right; }
                100% { transform: scaleX(0); transform-origin: right; }
            }
        `}</style>
    </div>
  );
};

const AppContent: React.FC = () => {
  const { currentUser, login, logout, fetchUsers } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [isReady, setIsReady] = useState(false); // Assets loaded
  const [activeMode, setActiveMode] = useState<AppMode>('landing');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isChangelogOpen, setIsChangelogOpen] = useState(false);

  const [isBgmEnabled, setIsBgmEnabled] = useState(sounds.isBgmEnabled());
  const [isSfxEnabled, setIsSfxEnabled] = useState(sounds.isSfxEnabled());
  const [isAppVisible, setIsAppVisible] = useState(true);
  
  // Login State
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [bulletHoles, setBulletHoles] = useState<Record<string, {x: number, y: number}[]>>({});

  const addBulletHole = (id: string, e: React.MouseEvent) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setBulletHoles(prev => ({
          ...prev,
          [id]: [...(prev[id] || []), { x, y }]
      }));
      sounds.click();
  };
  const [loginError, setLoginError] = useState('');

  // Global Notification
  const [notification, setNotification] = useState<{message: string, type: 'success' | 'error'} | null>(null);

  const showNotification = (message: string, type: 'success' | 'error') => {
      setNotification({ message, type });
      setTimeout(() => setNotification(null), 3000);
  };

  const [hivePlannerActions, setHivePlannerActions] = useState<HivePlannerActions>({
    onUndo: () => {},
    onRedo: () => {},
    canUndo: false,
    canRedo: false,
  });
  
  // Logo state management for robust fallback
  const [logoSrc, setLogoSrc] = useState(LOCAL_LOGO);

  // Loading Logic
  useEffect(() => {
    const initApp = async () => {
        // 1. Fetch latest user data from cloud in background
        fetchUsers().catch(e => console.error("Initialization warning:", e));

        // 2. Preload sounds
        await sounds.preloadAll();

        // 3. Mark as ready for user interaction
        // Short delay to ensure minimum splash time
        setTimeout(() => {
            setIsReady(true);
        }, 800);
    };

    initApp();
  }, []);

  useEffect(() => {
    history.replaceState({ mode: 'landing' }, '');
    
    const handlePopState = (event: PopStateEvent) => {
      if (event.state && event.state.mode) {
        setActiveMode(event.state.mode);
        if (event.state.mode === 'landing') {
            setBulletHoles({});
        }
      } else {
        setActiveMode('landing');
        setBulletHoles({});
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleStart = () => {
      setIsLoading(false);
      sounds.welcome();
  };

  const toggleBgm = () => {
      const enabled = sounds.toggleBgm();
      setIsBgmEnabled(enabled);
  };

  const toggleSfx = () => {
      const enabled = sounds.toggleSfx();
      setIsSfxEnabled(enabled);
  };

  const toggleMute = () => {
      const isBgmEnabled = sounds.isBgmEnabled();
      const isSfxEnabled = sounds.isSfxEnabled();
      
      // If either is enabled, mute both. If both are muted, unmute both.
      if (isBgmEnabled || isSfxEnabled) {
          if (isBgmEnabled) toggleBgm();
          if (isSfxEnabled) toggleSfx();
      } else {
          toggleBgm();
          toggleSfx();
      }
  };

  const isAnySoundEnabled = isBgmEnabled || isSfxEnabled;

  // Scan Sound Effect Loop
  useEffect(() => {
    if (activeMode === 'landing' && isAppVisible) {
        // Initial scan sound play delayed by 2.5s
        const timeout = setTimeout(() => {
            sounds.scan();
        }, 2500);
        
        // Loop every 4 seconds to match the binary-scan animation
        const interval = setInterval(() => {
            sounds.scan();
        }, 4000);
        
        return () => {
            clearTimeout(timeout);
            clearInterval(interval);
        };
    }
  }, [activeMode, isAppVisible]);

  // Handle visibility change to pause/resume BGM
  useEffect(() => {
    const handleVisibilityChange = () => {
        setIsAppVisible(!document.hidden);
        if (document.hidden) {
            sounds.pauseBgm();
        } else {
            sounds.resumeBgm();
        }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  const navigateTo = (mode: AppMode) => {
    sounds.click();
    if (mode === activeMode) return;
    
    // Play specific sounds based on mode
    if (mode === 'data-hub') sounds.searchDestroy();
    if (mode === 'data-extractor') sounds.dataScanned();
    if (mode === 'ds-manager') sounds.action();
    if (mode === 'hive-planner') {
        sounds.citadelPrompt01();
        setTimeout(() => sounds.citadelPrompt04(), 4500);
    }
    
    // Clear bullet holes when navigating
    setBulletHoles({});
    
    if (mode === 'landing') {
        history.replaceState({ mode: 'landing' }, '');
    } else {
        history.pushState({ mode }, '');
    }
    setActiveMode(mode);
  };

  const handleGoHome = () => {
      sounds.welcome();
      if (activeMode === 'landing') return;
      navigateTo('landing');
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (login(loginUser, loginPass)) {
          sounds.success();
          sounds.eveConnected(); // Add login sound
          setIsLoginModalOpen(false);
          setLoginUser('');
          setLoginPass('');
          setLoginError('');
          showNotification("Logged in successfully", 'success');
      } else {
          sounds.error();
          setLoginError('Access Denied: Invalid Credentials');
      }
  };

  const handleLogout = () => {
      sounds.click();
      sounds.disconnected(); // Add logout sound
      logout();
      showNotification("Logged out successfully", 'success');
  };
  
  const ToolTitle: React.FC<{mode: AppMode, isMobile?: boolean}> = ({ mode, isMobile }) => {
    const baseStyle = `font-black italic uppercase tracking-tighter drop-shadow-md truncate inline-block align-middle ${isMobile ? 'text-base' : 'text-xl landscape:text-base lg:landscape:text-lg'}`;
    
    if (mode === 'hive-planner') {
        return <span className={baseStyle}><span className="text-white">Hive</span> <span className="text-red-600">Planner</span></span>;
    }
    if (mode === 'data-hub') {
        return <span className={baseStyle}><span className="text-white">Data</span> <span className="text-red-600">Hub</span></span>;
    }
    if (mode === 'data-extractor') {
        return <span className={baseStyle}><span className="text-white">Data</span> <span className="text-red-600">Extractor</span></span>;
    }
    if (mode === 'ds-manager') {
        return <span className={baseStyle}><span className="text-white">DS</span> <span className="text-red-600">Manager</span></span>;
    }
    if (mode === 'cs-manager') {
        return <span className={baseStyle}><span className="text-white">CS</span> <span className="text-red-600">Manager</span></span>;
    }
    if (mode === 'control-panel') {
        return <span className={baseStyle}><span className="text-white">Control</span> <span className="text-amber-500">Panel</span></span>;
    }
    return null;
  };

  const ToolIcon: React.FC<{mode: AppMode}> = ({ mode }) => {
    let icon = "fa-shield-cat"; // Fallback
    if (mode === 'hive-planner') icon = "fa-map-location-dot";
    if (mode === 'data-hub') icon = "fa-database";
    if (mode === 'data-extractor') icon = "fa-file-invoice";
    if (mode === 'ds-manager') icon = "fa-chess-rook";
    if (mode === 'cs-manager') icon = "fa-chess-knight";
    if (mode === 'control-panel') icon = "fa-user-gear";

    return (
        <div className="w-10 h-10 landscape:w-8 landscape:h-8 lg:landscape:w-10 lg:landscape:h-10 relative bg-black/40 rounded-sm flex items-center justify-center border border-red-900/30 shadow-[0_0_10px_rgba(220,38,38,0.2)]">
            <i className={`fa-solid ${icon} text-xl landscape:text-base lg:landscape:text-lg ${mode === 'control-panel' ? 'text-amber-500' : 'text-red-500'}`}></i>
        </div>
    );
  };

  if (isLoading) {
      return <SplashScreen ready={isReady} onStart={handleStart} />;
  }

  // --- LANDING PAGE ---
  if (activeMode === 'landing') {
    return (
      <div className="relative w-full h-[100dvh] overflow-y-auto overflow-x-hidden bg-[#042204] flex flex-col items-center justify-start md:justify-center p-2 md:p-4 landscape:p-2 last-war-bg custom-scrollbar">
        <div className="fixed inset-0 pointer-events-none z-0">
            <AnimatedBackground />
            <div className="absolute inset-0 bg-gradient-to-b from-red-900/10 via-transparent to-black/80" />
        </div>
        
        {/* Mute Buttons (Fixed Top Right) */}
        <div className="fixed top-4 right-4 z-50 flex gap-2">
            <button 
                onClick={toggleBgm}
                onMouseEnter={() => sounds.hover()}
                className={`w-10 h-10 border rounded-sm flex items-center justify-center transition-all shadow-lg active:scale-95 group ${isBgmEnabled ? 'bg-[#2a0808] border-red-900/30 text-red-400 hover:text-white hover:bg-red-900/40 hover:border-red-500/50' : 'bg-slate-900 border-slate-800 text-slate-600 hover:text-slate-400'}`}
                title={isBgmEnabled ? "Mute Music" : "Unmute Music"}
            >
                <i className={`fa-solid ${isBgmEnabled ? 'fa-music' : 'fa-circle-play'} group-hover:scale-110 transition-transform`}></i>
            </button>
            <button 
                onClick={toggleSfx}
                onMouseEnter={() => sounds.hover()}
                className={`w-10 h-10 border rounded-sm flex items-center justify-center transition-all shadow-lg active:scale-95 group ${isSfxEnabled ? 'bg-[#2a0808] border-red-900/30 text-red-400 hover:text-white hover:bg-red-900/40 hover:border-red-500/50' : 'bg-slate-900 border-slate-800 text-slate-600 hover:text-slate-400'}`}
                title={isSfxEnabled ? "Mute SFX" : "Unmute SFX"}
            >
                <i className={`fa-solid ${isSfxEnabled ? 'fa-volume-high' : 'fa-volume-xmark'} group-hover:scale-110 transition-transform`}></i>
            </button>
        </div>

        <div className="relative z-10 flex flex-col items-center justify-center gap-4 md:gap-8 w-full max-w-6xl py-4 h-full min-h-0">
          
          <div className="text-center animate-fadeIn flex-none flex flex-col items-center justify-center w-full max-w-5xl">
            {/* Logo Section */}
          {/* Container: Logo and Title side-by-side in landscape, stacked in portrait */}
<div className="flex flex-col landscape:flex-row items-center justify-center gap-0 md:gap-4 landscape:gap-8 h-full min-h-0 w-full">
    
    {/* Logo: Flex-1 to take up maximum available space while fitting */}
    <div className="w-full max-w-[220px] sm:max-w-[280px] md:max-w-[380px] landscape:max-w-[200px] lg:landscape:max-w-[384px] flex items-center justify-center relative shrink">
        {/* Ambient Glow */}
        <div className="absolute inset-4 bg-red-600/20 blur-[50px] rounded-full animate-pulse z-0"></div>
        
        {/* Floating Image with Tactical Binary Overlay */}
        <div className="relative w-full h-full z-10 overflow-hidden group cursor-pointer" onClick={() => sounds.logo()} onMouseEnter={() => sounds.hover()}>
            <img 
                src={logoSrc} 
                onError={() => {
                    if (logoSrc === LOCAL_LOGO) setLogoSrc(REMOTE_LOGO_URL);
                }}
                alt="Last War Survival Tools" 
                className="w-full h-auto object-contain drop-shadow-[0_0_25px_rgba(220,38,38,0.4)] animate-[logo-glitch_5s_infinite]"
            />
            
            {/* Binary Scanline Overlay (Kept Green to match Rain) - MASKED TO LOGO ONLY */}
            <div 
                className="absolute inset-0 pointer-events-none"
                style={{
                    WebkitMaskImage: `url(${logoSrc})`,
                    maskImage: `url(${logoSrc})`,
                    WebkitMaskSize: 'contain',
                    maskSize: 'contain',
                    WebkitMaskRepeat: 'no-repeat',
                    maskRepeat: 'no-repeat',
                    WebkitMaskPosition: 'center',
                    maskPosition: 'center'
                }}
            >
                <div className="absolute inset-0 flex flex-col items-center justify-start animate-[binary-scan_4s_linear_infinite]">
                    <div className="w-full h-[2px] bg-red-500 shadow-[0_0_15px_rgba(239,68,68,1)]"></div>
                    <div className="text-[10px] font-mono text-red-500/80 leading-none tracking-tighter w-full text-center font-bold">
                        {Array.from({ length: 12 }).map(() => Math.round(Math.random())).join('')}
                    </div>
                </div>
            </div>

            {/* Random Binary Flicker */}
            <div className="absolute top-2 left-2 text-[6px] font-mono text-red-500/40 animate-pulse">
                01011001
            </div>
            <div className="absolute bottom-2 right-2 text-[6px] font-mono text-red-500/40 animate-pulse">
                11001010
            </div>
        </div>
        
        <style>{`
            @keyframes logo-glitch {
                0%, 90%, 100% { transform: translate(0); filter: drop-shadow(0 0 25px rgba(220,38,38,0.4)); }
                91% { transform: translate(-2px, 1px); filter: drop-shadow(-2px 0 #ff0000) drop-shadow(2px 0 #00ffff); }
                93% { transform: translate(2px, -1px); filter: drop-shadow(2px 0 #ff0000) drop-shadow(-2px 0 #00ffff); }
                95% { transform: translate(0); }
            }
            @keyframes binary-scan {
                0% { transform: translateY(-10%); }
                100% { transform: translateY(110%); }
            }
        `}</style>
    </div>
    
    <div className="flex flex-col items-center landscape:items-start lg:landscape:items-center shrink-0">
        {/* Title Row: Split into 2 lines */}
        <div className="flex flex-col items-center landscape:items-start lg:landscape:items-center mb-1 md:mb-2 leading-none">
            <h1 className="text-3xl sm:text-5xl md:text-8xl landscape:text-4xl lg:landscape:text-8xl font-black text-white tracking-tighter uppercase italic drop-shadow-xl">
                Last War
            </h1>
            <div className="flex items-baseline gap-2">
                <h2 className="text-xl sm:text-3xl md:text-6xl landscape:text-2xl lg:landscape:text-6xl font-black text-red-600 text-shadow-red tracking-tighter uppercase italic drop-shadow-xl">
                    Survival Tools
                </h2>
                {/* Version: Adjusted to "stick" better to the title */}
                <button 
                    onClick={() => setIsChangelogOpen(true)}
                    className="text-red-500/70 hover:text-red-400 font-black uppercase tracking-widest text-[8px] md:text-sm landscape:text-[7px] lg:landscape:text-sm transition-colors cursor-pointer group relative"
                    title="View Changelog"
                >
                    v.1.2.1
                    <span className="absolute -bottom-1 left-0 w-full h-[1px] bg-red-500/50 scale-x-0 group-hover:scale-x-100 transition-transform origin-left"></span>
                </button>
            </div>
        </div>
        
        {/* Subtitle */}
        <p className="text-slate-400 text-[9px] md:text-[10px] landscape:text-[8px] lg:landscape:text-[10px] font-bold uppercase tracking-wide max-w-md mx-auto leading-relaxed text-center landscape:text-left lg:landscape:text-center">
            Advanced utilities built to help others and support intelligence gathering
        </p>
    </div>
</div>
          </div>
          
          <div className="relative w-full px-2 md:px-0 shrink-0 max-w-3xl lg:landscape:max-w-6xl mb-1 md:mb-2 flex items-center justify-center">
            
            <div className="grid grid-cols-2 md:grid-cols-3 landscape:grid-cols-3 gap-2 md:gap-3 landscape:gap-2 lg:landscape:gap-3 w-full max-w-5xl mx-auto">
            
            {/* Hive Planner */}
            <button 
                onClick={(e) => {
                    addBulletHole('hive-planner', e);
                    setTimeout(() => navigateTo('hive-planner'), 100);
                }} 
                onMouseEnter={() => sounds.hover()} 
                className="group relative w-full h-auto min-h-[50px] sm:min-h-[60px] md:h-auto md:min-h-[120px] landscape:h-16 lg:landscape:h-auto lg:landscape:min-h-[120px] bg-[#1a0505]/90 border-2 border-[#3a0a0a] rounded-md flex flex-row landscape:flex-row lg:landscape:flex-col md:flex-col items-center justify-start md:justify-center landscape:justify-start lg:landscape:justify-center p-2 md:p-4 landscape:p-2 landscape:px-4 lg:landscape:p-4 transition-all hover:border-red-600 hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(220,38,38,0.2)] shadow-xl gap-2 md:gap-0 landscape:gap-4 lg:landscape:gap-0"
            >
              {bulletHoles['hive-planner']?.map((hole, i) => <BulletHole key={i} x={hole.x} y={hole.y} />)}
              <div className="w-8 h-8 sm:w-10 sm:h-10 md:w-16 md:h-16 landscape:w-10 landscape:h-10 lg:landscape:w-16 lg:landscape:h-16 bg-black/40 rounded-sm md:rounded-md flex items-center justify-center md:mb-2 landscape:mb-0 lg:landscape:mb-2 group-hover:bg-red-600 transition-colors shadow-lg border border-[#3a0a0a] group-hover:border-red-500 shrink-0">
                 <i className="fa-solid fa-map-location-dot text-base sm:text-lg md:text-3xl landscape:text-xl lg:landscape:text-3xl text-red-500 group-hover:text-white transition-colors"></i>
              </div>
              <div className="flex flex-col items-start md:items-center landscape:items-start lg:landscape:items-center text-left md:text-center landscape:text-left lg:landscape:text-center min-w-0">
                  <div className="flex items-baseline space-x-2 mb-0.5 md:mb-1">
                      <h2 className="text-[10px] sm:text-xs md:text-lg landscape:text-sm lg:landscape:text-lg font-black text-white uppercase tracking-tight italic group-hover:text-red-100 transition-colors truncate">Hive Planner</h2>
                  </div>
                  <p className="text-slate-500 text-[6px] sm:text-[7px] md:text-[9px] landscape:text-[8px] lg:landscape:text-[9px] font-bold leading-tight group-hover:text-white transition-colors uppercase tracking-wide truncate w-full">
                      Plan precise layouts
                  </p>
              </div>
            </button>

            {/* Data Hub */}
            <button 
                onClick={(e) => {
                    addBulletHole('data-hub', e);
                    setTimeout(() => navigateTo('data-hub'), 100);
                }} 
                onMouseEnter={() => sounds.hover()} 
                className="group relative w-full h-auto min-h-[50px] sm:min-h-[60px] md:h-auto md:min-h-[120px] landscape:h-16 lg:landscape:h-auto lg:landscape:min-h-[120px] bg-[#1a0505]/90 border-2 border-[#3a0a0a] rounded-md flex flex-row landscape:flex-row lg:landscape:flex-col md:flex-col items-center justify-start md:justify-center landscape:justify-start lg:landscape:justify-center p-2 md:p-4 landscape:p-2 landscape:px-4 lg:landscape:p-4 transition-all hover:border-red-600 hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(220,38,38,0.2)] shadow-xl gap-2 md:gap-0 landscape:gap-4 lg:landscape:gap-0"
            >
              {bulletHoles['data-hub']?.map((hole, i) => <BulletHole key={i} x={hole.x} y={hole.y} />)}
              <div className="w-8 h-8 sm:w-10 sm:h-10 md:w-16 md:h-16 landscape:w-10 landscape:h-10 lg:landscape:w-16 lg:landscape:h-16 bg-black/40 rounded-sm md:rounded-md flex items-center justify-center md:mb-2 landscape:mb-0 lg:landscape:mb-2 group-hover:bg-red-600 transition-colors shadow-lg border border-[#3a0a0a] group-hover:border-red-500 shrink-0">
                 <i className="fa-solid fa-database text-base sm:text-lg md:text-3xl landscape:text-xl lg:landscape:text-3xl text-red-500 group-hover:text-white transition-colors"></i>
              </div>
              <div className="flex flex-col items-start md:items-center landscape:items-start lg:landscape:items-center text-left md:text-center landscape:text-left lg:landscape:text-center min-w-0">
                  <div className="flex items-baseline space-x-2 mb-0.5 md:mb-1">
                      <h2 className="text-[10px] sm:text-xs md:text-lg landscape:text-sm lg:landscape:text-lg font-black text-white uppercase tracking-tight italic group-hover:text-red-100 transition-colors truncate">Data Hub</h2>
                  </div>
                  <p className="text-slate-500 text-[6px] sm:text-[7px] md:text-[9px] landscape:text-[8px] lg:landscape:text-[9px] font-bold leading-tight group-hover:text-white transition-colors uppercase tracking-wide truncate w-full">
                      Cloud Database Access
                  </p>
              </div>
            </button>

            {/* Data Extractor */}
            <button 
                onClick={(e) => {
                    addBulletHole('data-extractor', e);
                    setTimeout(() => navigateTo('data-extractor'), 100);
                }} 
                onMouseEnter={() => sounds.hover()} 
                className="group relative w-full h-auto min-h-[50px] sm:min-h-[60px] md:h-auto md:min-h-[120px] landscape:h-16 lg:landscape:h-auto lg:landscape:min-h-[120px] bg-[#1a0505]/90 border-2 border-[#3a0a0a] rounded-md flex flex-row landscape:flex-row lg:landscape:flex-col md:flex-col items-center justify-start md:justify-center landscape:justify-start lg:landscape:justify-center p-2 md:p-4 landscape:p-2 landscape:px-4 lg:landscape:p-4 transition-all hover:border-red-600 hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(220,38,38,0.2)] shadow-xl gap-2 md:gap-0 landscape:gap-4 lg:landscape:gap-0"
            >
              {bulletHoles['data-extractor']?.map((hole, i) => <BulletHole key={i} x={hole.x} y={hole.y} />)}
              <div className="w-8 h-8 sm:w-10 sm:h-10 md:w-16 md:h-16 landscape:w-10 landscape:h-10 lg:landscape:w-16 lg:landscape:h-16 bg-black/40 rounded-sm md:rounded-md flex items-center justify-center md:mb-2 landscape:mb-0 lg:landscape:mb-2 group-hover:bg-red-600 transition-colors shadow-lg border border-[#3a0a0a] group-hover:border-red-500 shrink-0">
                 <i className="fa-solid fa-file-invoice text-base sm:text-lg md:text-3xl landscape:text-xl lg:landscape:text-3xl text-red-500 group-hover:text-white transition-colors"></i>
              </div>
              <div className="flex flex-col items-start md:items-center landscape:items-start lg:landscape:items-center text-left md:text-center landscape:text-left lg:landscape:text-center min-w-0">
                  <div className="flex items-baseline space-x-2 mb-0.5 md:mb-1">
                      <h2 className="text-[10px] sm:text-xs md:text-lg landscape:text-sm lg:landscape:text-lg font-black text-white uppercase tracking-tight italic group-hover:text-red-100 transition-colors truncate">Data Extractor</h2>
                  </div>
                  <p className="text-slate-500 text-[6px] sm:text-[7px] md:text-[9px] landscape:text-[8px] lg:landscape:text-[9px] font-bold leading-tight group-hover:text-white transition-colors uppercase tracking-wide truncate w-full">
                      OCR Image to Data
                  </p>
              </div>
            </button>

            {/* DS Manager */}
            <button 
                onClick={(e) => {
                    addBulletHole('ds-manager', e);
                    setTimeout(() => navigateTo('ds-manager'), 100);
                }} 
                onMouseEnter={() => sounds.hover()} 
                className="group relative w-full h-auto min-h-[50px] sm:min-h-[60px] md:h-auto md:min-h-[120px] landscape:h-16 lg:landscape:h-auto lg:landscape:min-h-[120px] bg-[#1a0505]/90 border-2 border-[#3a0a0a] rounded-md flex flex-row landscape:flex-row lg:landscape:flex-col md:flex-col items-center justify-start md:justify-center landscape:justify-start lg:landscape:justify-center p-2 md:p-4 landscape:p-2 landscape:px-4 lg:landscape:p-4 transition-all hover:border-red-600 hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(220,38,38,0.2)] shadow-xl gap-2 md:gap-0 landscape:gap-4 lg:landscape:gap-0"
            >
              {bulletHoles['ds-manager']?.map((hole, i) => <BulletHole key={i} x={hole.x} y={hole.y} />)}
              <div className="w-8 h-8 sm:w-10 sm:h-10 md:w-16 md:h-16 landscape:w-10 landscape:h-10 lg:landscape:w-16 lg:landscape:h-16 bg-black/40 rounded-sm md:rounded-md flex items-center justify-center md:mb-2 landscape:mb-0 lg:landscape:mb-2 group-hover:bg-red-600 transition-colors shadow-lg border border-[#3a0a0a] group-hover:border-red-500 shrink-0">
                 <i className="fa-solid fa-chess-rook text-base sm:text-lg md:text-3xl landscape:text-xl lg:landscape:text-3xl text-red-500 group-hover:text-white transition-colors"></i>
              </div>
              <div className="flex flex-col items-start md:items-center landscape:items-start lg:landscape:items-center text-left md:text-center landscape:text-left lg:landscape:text-center min-w-0">
                  <div className="flex items-baseline space-x-2 mb-0.5 md:mb-1">
                      <h2 className="text-[10px] sm:text-xs md:text-lg landscape:text-sm lg:landscape:text-lg font-black text-white uppercase tracking-tight italic group-hover:text-red-100 transition-colors truncate">DS Manager</h2>
                  </div>
                  <p className="text-slate-500 text-[6px] sm:text-[7px] md:text-[9px] landscape:text-[8px] lg:landscape:text-[9px] font-bold leading-tight group-hover:text-white transition-colors uppercase tracking-wide truncate w-full">
                      Desert Storm Planner
                  </p>
              </div>
            </button>

            {/* CS Manager */}
            <button 
                onClick={(e) => {
                    addBulletHole('cs-manager', e);
                    setTimeout(() => navigateTo('cs-manager'), 100);
                }} 
                onMouseEnter={() => sounds.hover()} 
                className="group relative w-full h-auto min-h-[50px] sm:min-h-[60px] md:h-auto md:min-h-[120px] landscape:h-16 lg:landscape:h-auto lg:landscape:min-h-[120px] bg-[#1a0505]/90 border-2 border-[#3a0a0a] rounded-md flex flex-row landscape:flex-row lg:landscape:flex-col md:flex-col items-center justify-start md:justify-center landscape:justify-start lg:landscape:justify-center p-2 md:p-4 landscape:p-2 landscape:px-4 lg:landscape:p-4 transition-all hover:border-red-600 hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(220,38,38,0.2)] shadow-xl gap-2 md:gap-0 landscape:gap-4 lg:landscape:gap-0"
            >
              {bulletHoles['cs-manager']?.map((hole, i) => <BulletHole key={i} x={hole.x} y={hole.y} />)}
              <div className="w-8 h-8 sm:w-10 sm:h-10 md:w-16 md:h-16 landscape:w-10 landscape:h-10 lg:landscape:w-16 lg:landscape:h-16 bg-black/40 rounded-sm md:rounded-md flex items-center justify-center md:mb-2 landscape:mb-0 lg:landscape:mb-2 group-hover:bg-red-600 transition-colors shadow-lg border border-[#3a0a0a] group-hover:border-red-500 shrink-0">
                 <i className="fa-solid fa-chess-knight text-base sm:text-lg md:text-3xl landscape:text-xl lg:landscape:text-3xl text-red-500 group-hover:text-white transition-colors"></i>
              </div>
              <div className="flex flex-col items-start md:items-center landscape:items-start lg:landscape:items-center text-left md:text-center landscape:text-left lg:landscape:text-center min-w-0">
                  <div className="flex items-baseline space-x-2 mb-0.5 md:mb-1">
                      <h2 className="text-[10px] sm:text-xs md:text-lg landscape:text-sm lg:landscape:text-lg font-black text-white uppercase tracking-tight italic group-hover:text-red-100 transition-colors truncate">CS Manager</h2>
                  </div>
                  <p className="text-slate-500 text-[6px] sm:text-[7px] md:text-[9px] landscape:text-[8px] lg:landscape:text-[9px] font-bold leading-tight group-hover:text-white transition-colors uppercase tracking-wide truncate w-full">
                      Canyon Storm Planner
                  </p>
              </div>
            </button>

            {/* Game */}
            <button 
                onClick={(e) => {
                    addBulletHole('game', e);
                    sounds.error();
                    showNotification("Game is under construction and not finished yet.", "error");
                }} 
                onMouseEnter={() => sounds.hover()} 
                className="group relative w-full h-auto min-h-[50px] sm:min-h-[60px] md:h-auto md:min-h-[120px] landscape:h-16 lg:landscape:h-auto lg:landscape:min-h-[120px] bg-[#1a0505]/90 border-2 border-[#3a0a0a] rounded-md flex flex-row landscape:flex-row lg:landscape:flex-col md:flex-col items-center justify-start md:justify-center landscape:justify-start lg:landscape:justify-center p-2 md:p-4 landscape:p-2 landscape:px-4 lg:landscape:p-4 transition-all hover:border-red-600 hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(220,38,38,0.2)] shadow-xl gap-2 md:gap-0 landscape:gap-4 lg:landscape:gap-0"
            >
              {bulletHoles['game']?.map((hole, i) => <BulletHole key={i} x={hole.x} y={hole.y} />)}
              <div className="w-8 h-8 sm:w-10 sm:h-10 md:w-16 md:h-16 landscape:w-10 landscape:h-10 lg:landscape:w-16 lg:landscape:h-16 bg-black/40 rounded-sm md:rounded-md flex items-center justify-center md:mb-2 landscape:mb-0 lg:landscape:mb-2 group-hover:bg-red-600 transition-colors shadow-lg border border-[#3a0a0a] group-hover:border-red-500 shrink-0">
                 <i className="fa-solid fa-gamepad text-base sm:text-lg md:text-3xl landscape:text-xl lg:landscape:text-3xl text-red-500 group-hover:text-white transition-colors"></i>
              </div>
              <div className="flex flex-col items-start md:items-center landscape:items-start lg:landscape:items-center text-left md:text-center landscape:text-left lg:landscape:text-center min-w-0">
                  <div className="flex items-baseline space-x-2 mb-0.5 md:mb-1">
                      <h2 className="text-[10px] sm:text-xs md:text-lg landscape:text-sm lg:landscape:text-lg font-black text-white uppercase tracking-tight italic group-hover:text-red-100 transition-colors truncate">Game</h2>
                  </div>
                  <p className="text-slate-500 text-[6px] sm:text-[7px] md:text-[9px] landscape:text-[8px] lg:landscape:text-[9px] font-bold leading-tight group-hover:text-white transition-colors uppercase tracking-wide truncate w-full">
                      Under Construction
                  </p>
              </div>
            </button>

            </div>



          </div>
          
          {/* Centered Auth Section */}
          <div className="w-full max-w-sm mx-auto mb-1 animate-fadeIn delay-300 shrink-0">
    {currentUser ? (
        /* Added 'overflow-hidden' to ensure the button corners match the parent radius */
        <div className="bg-[#1a0505]/90 border border-red-900/50 rounded-md flex items-stretch justify-between shadow-xl shadow-red-900/10 gap-0 overflow-hidden">
            
            {/* Left Content Section */}
            <div className="flex items-center gap-3 min-w-0 flex-1 p-3">
                <div className="w-10 h-10 bg-gradient-to-br from-red-800 to-red-600 rounded-sm flex items-center justify-center shadow-lg border border-red-500/30 shrink-0">
                    <i className="fa-solid fa-user-shield text-white"></i>
                </div>
                <div className="flex flex-col min-w-0">
                    <span className="text-[10px] font-black uppercase text-red-400 tracking-wider">Welcome Back</span>
                    <span className="text-sm font-bold text-white truncate">{currentUser.name}</span>
                </div>
            </div>

            {/* Action Buttons Group */}
            <div className="flex shrink-0 items-stretch">
                {['Admin', 'Leader', 'Supervisor'].includes(currentUser.role) && (
                    <div className="py-2 pr-2 flex items-center">
                        <button onClick={() => navigateTo('control-panel')} className="flex items-center gap-2 bg-[#1a0505] hover:bg-[#2a0808] border border-amber-900/30 px-3 py-2 rounded-sm shadow-lg transition-all group h-full">
                            <div className="w-8 h-8 rounded-md bg-amber-500/10 flex items-center justify-center border border-amber-500/20 group-hover:border-amber-500/50 transition-colors shrink-0">
                                <i className="fa-solid fa-user-gear text-amber-500 text-sm"></i>
                            </div>
                            <div className="flex flex-col items-start leading-none">
                                <span className="text-[10px] font-bold text-white uppercase tracking-wider">Control</span>
                                <span className="text-[10px] font-black text-amber-500 uppercase tracking-wider">Panel</span>
                            </div>
                        </button>
                    </div>
                )}

                {/* Vertical Logout Button */}
                <button 
                    onClick={handleLogout} 
                    className="bg-red-900/30 hover:bg-red-800/60 text-red-400 hover:text-white px-4 transition-all border-l border-red-900/50 flex items-center justify-center group" 
                    title="Logout"
                >
                    <i className="fa-solid fa-arrow-right-from-bracket transition-transform group-hover:translate-x-0.5"></i>
                </button>
            </div>
        </div>
    ) : (
        <button 
            onClick={() => setIsLoginModalOpen(true)}
            className="w-full bg-[#1a0505]/90 hover:bg-[#2a0808] border border-red-900/50 rounded-md p-2 flex items-center justify-center gap-3 shadow-xl shadow-red-900/10 transition-all group"
        >
            <div className="w-6 h-6 sm:w-8 sm:h-8 bg-slate-800 rounded-md flex items-center justify-center group-hover:bg-red-600 transition-colors">
                <i className="fa-solid fa-right-to-bracket text-white text-[10px] sm:text-xs"></i>
            </div>
            <span className="text-[10px] sm:text-xs font-bold text-slate-400 group-hover:text-white uppercase tracking-widest">System Login</span>
        </button>
    )}
</div>

          <div className="text-center animate-fadeIn delay-500 shrink-0">
            <p className="text-[9px] text-slate-500 font-bold tracking-wider">
                <span className="uppercase">THIS APP DEVELOPED BY</span> <span className="text-slate-400">ReDragon [DxL-677]</span>
            </p>
          </div>
        </div>

        {/* Improved Login Modal */}
        {isLoginModalOpen && (
            <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-fadeIn" onClick={() => setIsLoginModalOpen(false)}>
                <div className="bg-[#050911] border border-slate-800 rounded-md w-full max-w-sm p-0 shadow-2xl relative overflow-hidden group" onClick={e => e.stopPropagation()}>
                    {/* Header Decoration */}
                    <div className="h-1 bg-gradient-to-r from-green-600 via-emerald-600 to-teal-600"></div>
                    <div className="p-8">
                        <button onClick={() => setIsLoginModalOpen(false)} className="absolute top-4 right-4 text-slate-600 hover:text-white transition-colors w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-800"><i className="fa-solid fa-xmark text-lg"></i></button>
                        
                        <div className="text-center mb-8">
                            <div className="w-20 h-20 bg-slate-900/50 rounded-md flex items-center justify-center mx-auto mb-4 border border-slate-700 shadow-inner group-hover:border-red-500/50 transition-colors relative overflow-hidden">
                                <div className="absolute inset-0 bg-red-500/10 animate-pulse opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                <i className="fa-solid fa-fingerprint text-4xl text-slate-500 group-hover:text-red-500 transition-colors relative z-10"></i>
                            </div>
                            <h3 className="text-xl font-black text-white uppercase tracking-widest">Security Clearance</h3>
                            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em] mt-1">Identify Yourself</p>
                        </div>

                        <form onSubmit={handleLoginSubmit} className="space-y-5">
                            <div className="relative group/input">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <i className="fa-solid fa-user-astronaut text-slate-500 group-focus-within/input:text-blue-500 transition-colors"></i>
                                </div>
                                <input 
                                    autoFocus
                                    type="text" 
                                    value={loginUser} 
                                    onChange={e => setLoginUser(e.target.value)} 
                                    className="w-full bg-[#0a1120] border border-slate-700 rounded-sm py-3.5 pl-11 pr-4 text-sm font-bold text-white outline-none focus:border-blue-500 focus:bg-slate-900 transition-all placeholder-slate-600"
                                    placeholder="Operative ID"
                                />
                            </div>
                            <div className="relative group/input">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <i className="fa-solid fa-key text-slate-500 group-focus-within/input:text-blue-500 transition-colors"></i>
                                </div>
                                <input 
                                    type="password" 
                                    value={loginPass} 
                                    onChange={e => setLoginPass(e.target.value)} 
                                    className="w-full bg-[#0a1120] border border-slate-700 rounded-sm py-3.5 pl-11 pr-4 text-sm font-bold text-white outline-none focus:border-blue-500 focus:bg-slate-900 transition-all placeholder-slate-600"
                                    placeholder="Passcode"
                                />
                            </div>
                            
                            {loginError && (
                                <div className="bg-red-900/20 border border-red-500/30 rounded-sm p-2 flex items-center justify-center gap-2 animate-shake">
                                    <i className="fa-solid fa-triangle-exclamation text-red-500 text-xs"></i>
                                    <p className="text-[10px] font-bold text-red-400 uppercase tracking-wide">{loginError}</p>
                                </div>
                            )}

                            <button type="submit" className="w-full py-4 bg-red-600 hover:bg-red-500 text-white rounded-sm text-xs font-black uppercase tracking-[0.2em] transition-all active:scale-[0.98] mt-2 relative overflow-hidden group/btn">
                                <span className="relative z-10 flex items-center justify-center gap-2">
                                    Authenticate <i className="fa-solid fa-arrow-right group-hover/btn:translate-x-1 transition-transform"></i>
                                </span>
                            </button>
                        </form>
                    </div>
                    <div className="bg-[#0a1120] p-3 text-center border-t border-slate-800">
                        <p className="text-[8px] text-slate-600 font-mono uppercase flex items-center justify-center gap-1">
                            Authorized Personnel Only • LWs Tools 
                            <button onClick={() => setIsChangelogOpen(true)} className="hover:text-red-500 transition-colors cursor-pointer">v.1.2.1</button>
                        </p>
                    </div>
                </div>
            </div>
        )}

        {/* Help Modal Overlay */}
        {isHelpOpen && (
            <HelpModal mode={activeMode} onClose={() => setIsHelpOpen(false)} />
        )}

        {/* Changelog Modal Overlay */}
        {isChangelogOpen && (
            <ChangelogModal onClose={() => setIsChangelogOpen(false)} />
        )}
      </div>
    );
  }

  // --- TOOL LAYOUT ---
  return (
    <div className="flex flex-col h-[100dvh] bg-[#020617] text-white font-sans overflow-hidden">
      {/* Header */}
      <div className="h-16 bg-[#1a0505] border-b border-slate-800 flex items-center justify-between px-2 md:px-6 shrink-0 shadow-lg z-50 relative overflow-hidden">
        {/* Header Background Animation - Enhanced visibility & Slower */}
        <div className="absolute inset-0 opacity-100 pointer-events-none">
            <AnimatedBackground speedMultiplier={0.4} />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/40 pointer-events-none"></div>

        <div className="flex items-center space-x-2 md:space-x-3 z-10 relative min-w-0 flex-1">
            <ToolIcon mode={activeMode} />
            <div className="truncate min-w-0">
                <ToolTitle mode={activeMode} isMobile={true} />
            </div>
        </div>

        <div className="flex items-center space-x-1 md:space-x-4 z-50 relative shrink-0">
          {/* Mute Button */}
          <button 
            onClick={toggleMute}
            onMouseEnter={() => sounds.hover()}
            className={`w-10 h-10 border rounded-sm flex items-center justify-center transition-all shadow-lg active:scale-95 group bg-[#2a0808] border-red-900/30 hover:bg-red-900/40 hover:border-red-500/50 ${isAnySoundEnabled ? 'text-red-500 hover:text-white' : 'text-red-500/50 hover:text-red-400'}`}
            title={isAnySoundEnabled ? "Mute All" : "Unmute All"}
          >
            <i className={`fa-solid ${isAnySoundEnabled ? 'fa-volume-high' : 'fa-volume-xmark'} group-hover:scale-110 transition-transform`}></i>
          </button>

          {activeMode === 'hive-planner' && (
            <button 
                onClick={() => setIsSidebarOpen(!isSidebarOpen)} 
                onMouseEnter={() => sounds.hover()}
                className={`md:hidden w-10 h-10 rounded-sm flex items-center justify-center border transition-all ${isSidebarOpen ? 'bg-red-900/40 border-red-500 text-white shadow-lg shadow-red-900/20' : 'bg-[#2a0808] border-red-900/30 text-red-400 hover:text-white'}`}
            >
                <i className="fa-solid fa-bars"></i>
            </button>
          )}
          
          <button 
            onClick={() => setIsHelpOpen(true)}
            onMouseEnter={() => sounds.hover()}
            className="w-10 h-10 bg-[#2a0808] border border-red-900/30 text-red-400 hover:text-white hover:bg-red-900/40 hover:border-red-500/50 rounded-sm flex items-center justify-center transition-all shadow-lg active:scale-95 group"
            title="Help Manual"
          >
            <i className="fa-solid fa-question group-hover:scale-110 transition-transform"></i>
          </button>

          {activeMode !== 'hive-planner' && !currentUser && (
            <button 
              onClick={() => setIsLoginModalOpen(true)}
              onMouseEnter={() => sounds.hover()}
              className="w-10 h-10 bg-[#2a0808] border border-red-900/30 text-red-400 hover:text-white hover:bg-red-900/40 hover:border-red-500/50 rounded-sm flex items-center justify-center transition-all shadow-lg active:scale-95 group"
              title="Login"
            >
              <i className="fa-solid fa-right-to-bracket group-hover:scale-110 transition-transform"></i>
            </button>
          )}

          <button 
            onClick={handleGoHome}
            onMouseEnter={() => sounds.hover()}
            className="w-10 h-10 bg-[#2a0808] border border-red-900/30 text-red-400 hover:text-white hover:bg-red-900/40 hover:border-red-500/50 rounded-sm flex items-center justify-center transition-all shadow-lg active:scale-95 group"
            title="Home"
          >
            <i className="fa-solid fa-house group-hover:scale-110 transition-transform"></i>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden relative w-full">
        {activeMode === 'hive-planner' && <HivePlannerTool navigateTo={navigateTo} setHivePlannerActions={setHivePlannerActions} isSidebarOpen={isSidebarOpen} setIsSidebarOpen={setIsSidebarOpen} />}
        {activeMode === 'data-hub' && <DataHubTool navigateTo={navigateTo} />}
        {activeMode === 'data-extractor' && <DataExtractorTool navigateTo={navigateTo} />}
        {activeMode === 'ds-manager' && <DSManagerTool navigateTo={navigateTo} />}
        {activeMode === 'cs-manager' && <CSManagerTool navigateTo={navigateTo} />}
        {activeMode === 'control-panel' && <ControlPanelTool navigateTo={navigateTo} />}
      </div>

      {/* Help Modal Overlay */}
      {isHelpOpen && (
          <HelpModal mode={activeMode} onClose={() => setIsHelpOpen(false)} />
      )}

      {/* Changelog Modal Overlay */}
      {isChangelogOpen && (
          <ChangelogModal onClose={() => setIsChangelogOpen(false)} />
      )}

      {/* Improved Login Modal */}
      {isLoginModalOpen && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-fadeIn" onClick={() => setIsLoginModalOpen(false)}>
              <div className="bg-[#050911] border border-slate-800 rounded-md w-full max-w-sm p-0 shadow-2xl relative overflow-hidden group" onClick={e => e.stopPropagation()}>
                  {/* Header Decoration */}
                  <div className="h-1 bg-gradient-to-r from-red-600 via-purple-600 to-blue-600"></div>
                  <div className="p-8">
                      <button onClick={() => setIsLoginModalOpen(false)} className="absolute top-4 right-4 text-slate-600 hover:text-white transition-colors w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-800"><i className="fa-solid fa-xmark text-lg"></i></button>
                      
                      <div className="text-center mb-8">
                          <div className="w-20 h-20 bg-slate-900/50 rounded-md flex items-center justify-center mx-auto mb-4 border border-slate-700 shadow-inner group-hover:border-red-500/50 transition-colors relative overflow-hidden">
                              <div className="absolute inset-0 bg-red-500/10 animate-pulse opacity-0 group-hover:opacity-100 transition-opacity"></div>
                              <i className="fa-solid fa-fingerprint text-4xl text-slate-500 group-hover:text-red-500 transition-colors relative z-10"></i>
                          </div>
                          <h3 className="text-xl font-black text-white uppercase tracking-widest">Security Clearance</h3>
                          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em] mt-1">Identify Yourself</p>
                      </div>

                      <form onSubmit={handleLoginSubmit} className="space-y-5">
                          <div className="relative group/input">
                              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                  <i className="fa-solid fa-user-astronaut text-slate-500 group-focus-within/input:text-blue-500 transition-colors"></i>
                              </div>
                              <input 
                                  autoFocus
                                  type="text" 
                                  value={loginUser} 
                                  onChange={e => setLoginUser(e.target.value)} 
                                  className="w-full bg-[#0a1120] border border-slate-700 rounded-sm py-3.5 pl-11 pr-4 text-sm font-bold text-white outline-none focus:border-blue-500 focus:bg-slate-900 transition-all placeholder-slate-600"
                                  placeholder="Operative ID"
                              />
                          </div>
                          <div className="relative group/input">
                              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                  <i className="fa-solid fa-key text-slate-500 group-focus-within/input:text-blue-500 transition-colors"></i>
                              </div>
                              <input 
                                  type="password" 
                                  value={loginPass} 
                                  onChange={e => setLoginPass(e.target.value)} 
                                  className="w-full bg-[#0a1120] border border-slate-700 rounded-sm py-3.5 pl-11 pr-4 text-sm font-bold text-white outline-none focus:border-blue-500 focus:bg-slate-900 transition-all placeholder-slate-600"
                                  placeholder="Passcode"
                              />
                          </div>
                          
                          {loginError && (
                              <div className="bg-red-900/20 border border-red-500/30 rounded-sm p-2 flex items-center justify-center gap-2 animate-shake">
                                  <i className="fa-solid fa-triangle-exclamation text-red-500 text-xs"></i>
                                  <p className="text-[10px] font-bold text-red-400 uppercase tracking-wide">{loginError}</p>
                              </div>
                          )}

                          <button type="submit" className="w-full py-4 bg-red-600 hover:bg-red-500 text-white rounded-sm text-xs font-black uppercase tracking-[0.2em] transition-all active:scale-[0.98] mt-2 relative overflow-hidden group/btn">
                              <span className="relative z-10 flex items-center justify-center gap-2">
                                  Authenticate <i className="fa-solid fa-arrow-right group-hover/btn:translate-x-1 transition-transform"></i>
                              </span>
                          </button>
                      </form>
                  </div>
                  <div className="bg-[#0a1120] p-3 text-center border-t border-slate-800">
                      <p className="text-[8px] text-slate-600 font-mono uppercase flex items-center justify-center gap-1">
                          Authorized Personnel Only • LWs Tools 
                          <button onClick={() => setIsChangelogOpen(true)} className="hover:text-red-500 transition-colors cursor-pointer">v.1.2.1</button>
                      </p>
                  </div>
              </div>
          </div>
      )}

      {/* Global Notifications */}
      {notification && (
          <div className={`fixed bottom-4 right-4 z-[3000] px-4 py-3 rounded-sm border shadow-2xl flex items-center gap-3 animate-slideUp ${notification.type === 'success' ? 'bg-emerald-900/90 border-emerald-500 text-emerald-100' : 'bg-red-900/90 border-red-500 text-red-100'}`}>
              <i className={`fa-solid ${notification.type === 'success' ? 'fa-circle-check' : 'fa-circle-xmark'}`}></i>
              <span className="text-xs font-bold">{notification.message}</span>
          </div>
      )}
    </div>
  );
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
};

export default App;