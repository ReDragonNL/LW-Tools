import React, { useState, useMemo, useRef, useEffect } from 'react';
import { PlayerData, ToolProps, AdminMessage } from '../types/types';
import AnalyzeView from './DataHub/AnalyzeView'; 
import GlobalDataView from './DataHub/GlobalDataView';
import FourVsFourView from './DataHub/FourVsFourView';
import { generateId } from '../contexts/utils/gridUtils';
import { useAuth } from '../contexts/AuthContext';
import { sounds } from '../utils/sounds';

const MESSAGES_KEY = 'cloud_messages_v8_stable';
const CLOUD_URL_KEY = 'Data_Hub_cloud_url_v2';
const DEFAULT_CLOUD_URL = 'https://script.google.com/macros/s/AKfycbyHTxvgE8ETtevpy_B8z88dH3FO8AsNbZLf3a1kRg4TP9sKa21TjAvVh7CJUCRo-VvM/exec';
const DEFAULT_LOGS_URL = 'https://script.google.com/macros/s/AKfycbykR6UlfjVMjIB7vW4F_cGfb1qtcwtb5Ne0jzMDxRJXXLiJKOtQ4F2CtU4zMrOgbGvV/exec';

let cachedPlayers: PlayerData[] = [];
let cachedCloudStatus: 'disconnected' | 'idle' | 'verified' | 'syncing' | 'error' = 'idle';
let cachedTab: 'search' | 'global' | 'analyze' = 'search';
let cachedSearchTerm = '';
let cachedShowAdvanced = false;
let cachedAdvMinPower = '';
let cachedAdvMaxPower = '';
let cachedAdvServer = '';

const DataHubTool: React.FC<ToolProps> = ({ navigateTo }) => {
  const { currentUser } = useAuth();
  
  // Access Control Logic
  const hasAccessToAnalyze = !!currentUser; // Normal users and above
  const isSupervisor = currentUser?.role === 'Supervisor';
  
  const [players, setPlayers] = useState<PlayerData[]>(cachedPlayers);
  const [messages, setMessages] = useState<AdminMessage[]>([]);

  const [cloudStatus, setCloudStatus] = useState<'disconnected' | 'idle' | 'verified' | 'syncing' | 'error'>(cachedCloudStatus);
  const [isProcessing, setIsProcessing] = useState(false); 
  const [processLogs, setProcessLogs] = useState<string[]>([]);

  const [tab, setTab] = useState<'search' | 'global' | 'analyze'>(cachedTab);
  
  // Search State
  const [searchTerm, setSearchTerm] = useState(cachedSearchTerm);
  const [showAdvanced, setShowAdvanced] = useState(cachedShowAdvanced);
  const [advMinPower, setAdvMinPower] = useState(cachedAdvMinPower);
  const [advMaxPower, setAdvMaxPower] = useState(cachedAdvMaxPower);
  const [advServer, setAdvServer] = useState(cachedAdvServer);
  const [visibleCount, setVisibleCount] = useState(1000); 

  // Cache state to persist across unmounts
  useEffect(() => { cachedPlayers = players; }, [players]);
  useEffect(() => { cachedCloudStatus = cloudStatus; }, [cloudStatus]);
  useEffect(() => { cachedTab = tab; }, [tab]);
  useEffect(() => { cachedSearchTerm = searchTerm; }, [searchTerm]);
  useEffect(() => { cachedShowAdvanced = showAdvanced; }, [showAdvanced]);
  useEffect(() => { cachedAdvMinPower = advMinPower; }, [advMinPower]);
  useEffect(() => { cachedAdvMaxPower = advMaxPower; }, [advMaxPower]);
  useEffect(() => { cachedAdvServer = advServer; }, [advServer]);

  // Supervisor Message
  const [contactForm, setContactForm] = useState({
      name: '',
      server: '',
      alliance: '',
      subject: '',
      message: ''
  });
  const [isMessageModalOpen, setIsMessageModalOpen] = useState(false);
  const [isSendingMessage, setIsSendingMessage] = useState(false);

  const [activePopoverId, setActivePopoverId] = useState<string | null>(null);
  const [notification, setNotification] = useState<{message: string, type: 'success' | 'error'} | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: keyof PlayerData, direction: 'asc' | 'desc' } | null>(null);

  const addProcessLog = (msg: string) => {
      setProcessLogs(prev => [...prev, `[${new Date().toLocaleTimeString().split(' ')[0]}] ${msg}`]);
  };

  const getActiveUrl = () => {
      const stored = localStorage.getItem(CLOUD_URL_KEY);
      return stored && stored.trim() !== '' ? stored : DEFAULT_CLOUD_URL;
  };

  // --- API INTERACTION ---

  // GET Data
  const fetchFromCloud = async (isSilent: boolean = false): Promise<{ success: boolean, data: PlayerData[], error?: string }> => {
      const currentUrl = getActiveUrl();
      if (!currentUrl) return { success: false, data: [], error: "No URL configured" };
      
      setCloudStatus('syncing');
      cachedCloudStatus = 'syncing';
      
      try {
          const res = await fetch(`${currentUrl}?t=${Date.now()}`, { 
              method: 'GET', 
              redirect: 'follow',
              credentials: 'omit' 
          });
          
          if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
          
          const text = await res.text();
          if (text.trim().startsWith('<')) throw new Error("Received HTML. Check Script Deployment.");

          let rawData;
          try {
              rawData = JSON.parse(text);
          } catch (e) {
              throw new Error("Invalid JSON response.");
          }

          if (Array.isArray(rawData)) {
              if(!isSilent) addProcessLog(`Retrieved ${rawData.length} records.`);
              
              const processedData: PlayerData[] = rawData.map((p: any) => ({
                  id: generateId(), 
                  rank: String(p.Rank || '0'),
                  name: String(p.Name || '').trim(),
                  alliance: String(p.Alliance || '').trim(),
                  power: typeof p.Power === 'number' ? p.Power : parseFloat(String(p.Power).replace(/,/g, '') || '0'),
                  originalPower: p.OriginalPower !== undefined ? parseFloat(p.OriginalPower) : (typeof p.Power === 'number' ? p.Power : parseFloat(String(p.Power).replace(/,/g, '') || '0')), 
                  server: String(p.Server || '').trim(),
                  lastUpdated: p.Date || new Date().toISOString()
              }));
              
              setCloudStatus('verified');
              cachedCloudStatus = 'verified';
              cachedPlayers = processedData;
              return { success: true, data: processedData };
          } else {
              throw new Error("Invalid data format.");
          }
      } catch (e: any) {
          if (!isSilent) console.error(e);
          setCloudStatus('error');
          cachedCloudStatus = 'error';
          if (!isSilent) {
              addProcessLog(`ERROR: ${e.message}`);
              setNotification({ message: e.message, type: 'error' });
          }
          return { success: false, data: [], error: e.message };
      } finally {
          if (!isSilent) setTimeout(() => setIsProcessing(false), 1000);
      }
  };

  const executeSync = async () => {
      const result = await fetchFromCloud();
      if (result.success) {
          setPlayers(result.data);
      }
  };

  const handleHeaderRefresh = async () => {
      setCloudStatus('syncing'); 
      const result = await fetchFromCloud(true); 
      if (result.success) {
          setPlayers(result.data);
          setCloudStatus('verified'); 
      } else {
          setCloudStatus('error');
      }
  };

  const isFetchingRef = useRef(false);

  // --- INITIALIZATION ---
  useEffect(() => {
    const initData = async () => {
        const messagesData = localStorage.getItem(MESSAGES_KEY);
        try {
            setMessages(messagesData ? JSON.parse(messagesData) : []);
        } catch (e) { setMessages([]); }

        // Only fetch if we have no players loaded yet and not already fetching
        if (players.length === 0 && cloudStatus !== 'syncing' && !isFetchingRef.current) {
            isFetchingRef.current = true;
            try {
                const result = await fetchFromCloud(true);
                if (result.success) {
                    setPlayers(result.data);
                }
            } catch (e) {} finally {
                isFetchingRef.current = false;
            }
        }
    };
    initData();

    const handleStorageChange = (e: StorageEvent) => {
        try {
            if (e.key === MESSAGES_KEY && e.newValue) setMessages(JSON.parse(e.newValue));
        } catch (err) {}
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  useEffect(() => {
    if (activePopoverId) {
        const timer = setTimeout(() => setActivePopoverId(null), 3000);
        return () => clearTimeout(timer);
    }
  }, [activePopoverId]);

  useEffect(() => {
    if (notification) {
        const timer = setTimeout(() => setNotification(null), 5000);
        return () => clearTimeout(timer);
    }
  }, [notification]);

  const handleTabClick = (t: 'search' | 'global' | 'analyze') => {
    if (t === 'analyze' && !hasAccessToAnalyze) return;
    if (t === 'analyze') sounds.analyzing();
    setTab(t);
    // Removed automatic sync on tab switch
  };

  const handleClearContactForm = () => {
      setContactForm({ name: '', server: '', alliance: '', subject: '', message: '' });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim()) { setNotification({ message: "Name must be filled", type: 'error' }); return; }
    if (!contactForm.message.trim()) { setNotification({ message: "Message content is empty", type: 'error' }); return; }
    
    setIsSendingMessage(true);
    setNotification({ message: "Sending to Admin Panel...", type: 'success' });
    
    try {
        if (DEFAULT_LOGS_URL) {
            await fetch(DEFAULT_LOGS_URL, {
                method: 'POST',
                redirect: 'follow',
                headers: { 'Content-Type': 'text/plain' },
                body: JSON.stringify({ 
                    action: 'add_message', 
                    name: contactForm.name,
                    alliance: contactForm.alliance || 'N/A',
                    server: contactForm.server || 'N/A',
                    subject: contactForm.subject || 'No Subject',
                    message: contactForm.message 
                })
            });
        }
        
        // Optimistic Local Update
        const newMessage: AdminMessage = {
          id: generateId(),
          from: contactForm.name,
          alliance: contactForm.alliance,
          server: contactForm.server,
          subject: contactForm.subject,
          message: contactForm.message,
          timestamp: new Date().toISOString(),
          read: false,
          source: 'local'
        };
        const updatedMessages = [newMessage, ...messages];
        setMessages(updatedMessages);
        localStorage.setItem(MESSAGES_KEY, JSON.stringify(updatedMessages));
        window.dispatchEvent(new StorageEvent('storage', { key: MESSAGES_KEY, newValue: JSON.stringify(updatedMessages) }));
        
        handleClearContactForm();
        setIsMessageModalOpen(false);
        setNotification({ message: "Message Sent Successfully!", type: 'success' });
    } catch (error) {
        console.error("Failed to send message to cloud", error);
        setNotification({ message: "Cloud connection failed. Check internet.", type: 'error' });
    } finally {
        setIsSendingMessage(false);
    }
  };

  // --- Rendering Helpers ---
  const getAgeColor = (dateStr?: string) => {
    if (!dateStr) return 'bg-red-500';
    const now = new Date();
    const date = new Date(dateStr);
    const diffTime = now.getTime() - date.getTime();
    const diffDays = diffTime / (1000 * 3600 * 24);
    
    if (diffDays < 7) return 'bg-emerald-500';
    return 'bg-red-500';
  };

  const formatPopoverDate = (dateStr: string) => {
      const d = new Date(dateStr);
      const day = d.getDate().toString().padStart(2, '0');
      const month = d.toLocaleString('en-US', { month: 'short' });
      const year = d.getFullYear();
      return `${day}-${month}-${year}`;
  };

  const handlePowerClick = (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      setActivePopoverId(id);
  };

  const sortedPlayers = useMemo(() => {
      let filtered = [...players];
      
      if (searchTerm) {
          const lowerTerm = searchTerm.toLowerCase();
          filtered = filtered.filter(p => 
            String(p.name || '').toLowerCase().includes(lowerTerm) || 
            String(p.alliance || '').toLowerCase().includes(lowerTerm) || 
            String(p.server || '').includes(searchTerm)
          );
      }

      if (showAdvanced) {
          if (advMinPower) {
              const minInput = parseFloat(advMinPower.replace(/,/g, ''));
              if (!isNaN(minInput)) {
                  const minVal = minInput * 1000000;
                  filtered = filtered.filter(p => p.power >= minVal);
              }
          }
          if (advMaxPower) {
              const maxInput = parseFloat(advMaxPower.replace(/,/g, ''));
              if (!isNaN(maxInput)) {
                  const maxVal = maxInput * 1000000;
                  filtered = filtered.filter(p => p.power <= maxVal);
              }
          }
          if (advServer) {
              filtered = filtered.filter(p => p.server.includes(advServer));
          }
      }

      return filtered.sort((a, b) => {
            if (sortConfig) {
                const { key, direction } = sortConfig;
                let valA: any = a[key];
                let valB: any = b[key];

                if (key === 'power') {
                    valA = Number(valA);
                    valB = Number(valB);
                } else if (key === 'server') {
                    valA = parseInt(String(valA).replace(/\D/g, '')) || 0;
                    valB = parseInt(String(valB).replace(/\D/g, '')) || 0;
                } else {
                    valA = String(valA).toLowerCase();
                    valB = String(valB).toLowerCase();
                }

                if (valA < valB) return direction === 'asc' ? -1 : 1;
                if (valA > valB) return direction === 'asc' ? 1 : -1;
                return 0;
            }

            const serverA = parseInt(String(a.server || '').replace(/\D/g, '')) || 0;
            const serverB = parseInt(String(b.server || '').replace(/\D/g, '')) || 0;
            if (serverA !== serverB) return serverA - serverB;
            return b.power - a.power;
        });
  }, [players, searchTerm, showAdvanced, advMinPower, advMaxPower, advServer, sortConfig]);

  const handleSort = (key: keyof PlayerData) => {
      setSortConfig(current => {
          if (current && current.key === key) {
              return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
          }
          return { key, direction: 'desc' }; // Default to desc for most metrics
      });
  };

  const sortedServerList = useMemo(() => {
      const uniqueServers = Array.from(new Set(players.map(p => p.server)));
      return uniqueServers.sort((a, b) => {
          const numA = parseInt(String(a).replace(/\D/g, '')) || 0;
          const numB = parseInt(String(b).replace(/\D/g, '')) || 0;
          return numA - numB;
      });
  }, [players]);

  const getStatusColor = () => {
      switch(cloudStatus) {
          case 'verified': return 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)] scale-100';
          case 'syncing': return 'bg-amber-500 animate-pulse shadow-[0_0_12px_rgba(245,158,11,0.8)] scale-110';
          case 'error': return 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]';
          default: return 'bg-slate-500';
      }
  };

  const getStatusTitle = () => {
      switch(cloudStatus) {
          case 'verified': return 'Connection Verified';
          case 'syncing': return 'Syncing...';
          case 'error': return 'Connection Error';
          case 'idle': return 'Connecting...';
          default: return 'Disconnected';
      }
  }

  return (
    <div className="flex flex-col h-full w-full bg-[#020617] text-white font-sans overflow-hidden relative">
        {/* Loading Overlay with Logs */}
        {isProcessing && (
            <div className="absolute inset-0 z-[1000] bg-black/80 backdrop-blur-md flex flex-col items-center justify-center animate-fadeIn p-8">
                <div className="w-20 h-20 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-6"></div>
                <h3 className="text-2xl font-black text-white uppercase tracking-widest animate-pulse mb-6">Processing Data...</h3>
                
                <div className="w-full max-w-2xl bg-[#0a1120] border border-slate-700 rounded-sm p-4 h-64 overflow-y-auto custom-scrollbar font-mono text-xs shadow-2xl">
                    {processLogs.map((log, index) => (
                        <div key={index} className="mb-1 text-slate-300 border-b border-slate-800/50 pb-1 last:border-0">
                            {log.includes('ERROR') ? <span className="text-red-400 font-bold">{log}</span> : 
                             log.includes('SUCCESS') ? <span className="text-emerald-400 font-bold">{log}</span> :
                             <span>{log}</span>}
                        </div>
                    ))}
                </div>
            </div>
        )}

        {/* Navigation Bar */}
        <div className="h-12 bg-[#0a1120] border-b border-slate-800 flex items-center justify-between px-4 shrink-0 shadow-sm z-20">
            <div className="flex items-center space-x-2">
                <button 
                    onClick={() => handleTabClick('search')} 
                    onMouseEnter={() => sounds.hover()}
                    className={`px-4 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-sm transition-all ${tab === 'search' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/30' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/50'}`}
                >
                    Search
                </button>

                <button 
                    onClick={() => handleTabClick('global')} 
                    onMouseEnter={() => sounds.hover()}
                    className={`px-4 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-sm transition-all ${tab === 'global' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/30' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/50'}`}
                >
                    Global Data
                </button>
                
                {hasAccessToAnalyze && (
                    <button 
                        onClick={() => handleTabClick('analyze')} 
                        onMouseEnter={() => sounds.hover()}
                        className={`px-4 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-sm transition-all ${tab === 'analyze' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/30' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/50'}`}
                    >
                        Analyze
                    </button>
                )}
            </div>
            
            <div className="flex items-center space-x-4">
                <button
                    onClick={handleHeaderRefresh}
                    onMouseEnter={() => sounds.hover()}
                    className={`flex items-center gap-2 px-3 py-2 rounded-sm border shadow-sm transition-all active:scale-95 group cursor-pointer ${cloudStatus === 'syncing' ? 'bg-blue-900/20 border-blue-500/30' : 'bg-slate-900 border-slate-800 hover:border-slate-700'}`}
                    title={getStatusTitle()}
                >
                   <i className={`fa-solid fa-cloud text-xs transition-colors ${cloudStatus === 'syncing' ? 'text-blue-400 animate-pulse' : cloudStatus === 'verified' ? 'text-emerald-500' : cloudStatus === 'error' ? 'text-red-400' : 'text-slate-500 group-hover:text-slate-400'}`}></i>
                   <i className={`fa-solid fa-sync text-[10px] transition-all ${cloudStatus === 'syncing' ? 'animate-spin text-blue-400' : cloudStatus === 'verified' ? 'text-emerald-500' : 'text-slate-600'}`}></i>
               </button>
            </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-hidden relative w-full">
            {/* SEARCH VIEW */}
            {tab === 'search' && (
                <div className="h-full w-full flex flex-col landscape:flex-row animate-fadeIn">
                    <div className="p-2 bg-[#0a1120] border-b border-slate-800 w-full shrink-0 landscape:w-64 landscape:h-full landscape:border-b-0 landscape:border-r landscape:overflow-y-auto">
                        <div className="flex items-center landscape:flex-col landscape:items-stretch landscape:space-x-0 landscape:space-y-2 space-x-2 mb-1 w-full">
                            <div className="flex-1 relative group">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <i className="fa-solid fa-magnifying-glass text-slate-600 group-focus-within:text-blue-500 transition-colors text-[10px]"></i>
                                </div>
                                <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full bg-[#050911] border border-slate-700 rounded-sm py-1.5 pl-9 pr-4 text-[10px] font-bold text-white placeholder-slate-600 focus:border-blue-600 outline-none transition-all shadow-inner" placeholder="Search by name, alliance or server..." />
                            </div>
                            <button onClick={() => setShowAdvanced(!showAdvanced)} onMouseEnter={() => sounds.hover()} className={`px-3 py-1.5 rounded-sm text-[9px] font-black uppercase tracking-widest border transition-all flex items-center justify-center space-x-2 ${showAdvanced ? 'bg-blue-600 text-white border-blue-500' : 'bg-[#1e293b] text-slate-300 border-slate-700 hover:bg-[#283548]'}`}>
                                <i className="fa-solid fa-sliders"></i>
                                <span className="hidden md:inline landscape:inline">Advanced</span>
                            </button>
                        </div>
                        {showAdvanced && (
                            <div className="mb-1 grid grid-cols-3 landscape:grid-cols-1 gap-2 animate-fadeIn bg-slate-900/50 p-1.5 rounded-sm border border-slate-800">
                                <div className="flex flex-col space-y-0.5"><label className="text-[8px] font-bold text-slate-500 uppercase">Min Power (M)</label><input type="number" value={advMinPower} onChange={(e) => setAdvMinPower(e.target.value)} className="bg-[#050911] border border-slate-700 rounded px-2 py-0.5 text-[10px] text-white outline-none focus:border-blue-500" placeholder="e.g. 150" /></div>
                                <div className="flex flex-col space-y-0.5"><label className="text-[8px] font-bold text-slate-500 uppercase">Max Power (M)</label><input type="number" value={advMaxPower} onChange={(e) => setAdvMaxPower(e.target.value)} className="bg-[#050911] border border-slate-700 rounded px-2 py-0.5 text-[10px] text-white outline-none focus:border-blue-500" placeholder="e.g. 250" /></div>
                                <div className="flex flex-col space-y-0.5"><label className="text-[8px] font-bold text-slate-500 uppercase">Server</label><input type="text" value={advServer} onChange={(e) => setAdvServer(e.target.value)} className="bg-[#050911] border border-slate-700 rounded px-2 py-0.5 text-[10px] text-white outline-none focus:border-blue-500" placeholder="#" /></div>
                            </div>
                        )}
                        <div className="flex items-center landscape:flex-col landscape:items-start landscape:gap-2 justify-between text-[8px] font-bold w-full bg-slate-900/30 p-1 rounded border border-slate-800/50">
                            <div className="flex items-center gap-2">
                                <div className="w-1.5 h-1.5 rounded-full bg-red-500"></div>
                                <span className="text-slate-400 font-bold uppercase tracking-wide">+1% weekly estimate - Snap date.</span>
                            </div>
                            <div className="flex items-center space-x-3 landscape:space-x-0 landscape:gap-2 landscape:w-full landscape:justify-between uppercase">
                                <span className="flex items-center"><div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1"></div>Fresh</span>
                                <span className="flex items-center"><div className="w-1.5 h-1.5 rounded-full bg-red-500 mr-1"></div>Old</span>
                            </div>
                        </div>
                    </div>
                    <div className="flex-1 overflow-auto custom-scrollbar bg-[#050911] w-full">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-[#0f172a] text-[9px] font-black text-slate-500 uppercase tracking-widest sticky top-0 z-10 shadow-sm">
                                <tr>
                                    <th className="px-1 py-1.5 w-10 text-center border-b border-slate-800">No</th>
                                    <th className="px-1 py-1.5 border-b border-slate-800 cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('name')} onMouseEnter={() => sounds.hover()}>
                                        Name {sortConfig?.key === 'name' && <i className={`fa-solid fa-sort-${sortConfig.direction === 'asc' ? 'up' : 'down'} ml-1 text-blue-500`}></i>}
                                    </th>
                                    <th className="px-1 py-1.5 text-center w-20 border-b border-slate-800 cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('alliance')} onMouseEnter={() => sounds.hover()}>
                                        Alliance {sortConfig?.key === 'alliance' && <i className={`fa-solid fa-sort-${sortConfig.direction === 'asc' ? 'up' : 'down'} ml-1 text-blue-500`}></i>}
                                    </th>
                                    <th className="px-1 py-1.5 text-right w-20 border-b border-slate-800 cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('power')} onMouseEnter={() => sounds.hover()}>
                                        Power {sortConfig?.key === 'power' && <i className={`fa-solid fa-sort-${sortConfig.direction === 'asc' ? 'up' : 'down'} ml-1 text-blue-500`}></i>}
                                    </th>
                                    <th className="px-1 py-1.5 text-center w-12 border-b border-slate-800 cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('server')} onMouseEnter={() => sounds.hover()}>
                                        SVR {sortConfig?.key === 'server' && <i className={`fa-solid fa-sort-${sortConfig.direction === 'asc' ? 'up' : 'down'} ml-1 text-blue-500`}></i>}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/50 text-xs font-bold">
                                {sortedPlayers.slice(0, visibleCount).map((p, idx) => (
                                    <tr key={p.id} className="hover:bg-[#131b2e] transition-colors group" onMouseEnter={() => sounds.hover()}>
                                        <td className="px-1 py-2 text-center font-mono text-slate-600 group-hover:text-white text-[10px]">{idx + 1}</td>
                                        <td className="px-1 py-2 text-white truncate max-w-[100px]">{p.name}</td>
                                        <td className="px-1 py-2 text-center text-slate-400 truncate max-w-[70px] cursor-pointer hover:text-blue-400 hover:bg-slate-800/30 transition-all" onClick={() => setSearchTerm(p.alliance)} title="Filter by Alliance">{p.alliance}</td>
                                        <td className="px-1 py-2 text-right font-mono cursor-pointer hover:bg-slate-800/50 transition-colors relative" onClick={(e) => handlePowerClick(e, p.id)}>
                                            <div className="flex items-center justify-end">
                                                <div className="relative flex items-center gap-2">
                                                    {activePopoverId === p.id && (
                                                        <div className="absolute right-full mr-2.5 top-1/2 -translate-y-1/2 bg-[#0f172a] border border-slate-700 text-white text-[9px] font-bold px-2 py-1 rounded-md shadow-xl whitespace-nowrap z-50 flex items-center animate-fadeIn">
                                                            <span className="text-slate-500 mr-1.5"><i className="fa-solid fa-clock"></i></span>
                                                            <span className="text-slate-300">Snap date:</span>
                                                            <span className="ml-1 text-emerald-400 font-mono">{formatPopoverDate(p.lastUpdated || new Date().toISOString())}</span>
                                                            <div className="absolute top-1/2 -right-[4px] -translate-y-1/2 w-2 h-2 bg-[#0f172a] border-t border-r border-slate-700 transform rotate-45"></div>
                                                        </div>
                                                    )}
                                                    <div className={`w-1.5 h-1.5 rounded-full ${getAgeColor(p.lastUpdated || new Date().toISOString())}`}></div>
                                                    <span>{(p.power || 0) >= 1000000 ? ((p.power || 0) / 1000000).toFixed(1) + 'M' : (p.power || 0).toLocaleString()}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-1 py-2 text-center cursor-pointer hover:opacity-80 transition-opacity" onClick={() => setSearchTerm(p.server)} title="Filter by Server"><span className="bg-slate-800 text-slate-400 px-1 py-0.5 rounded text-[9px] border border-slate-700 group-hover:border-slate-500 group-hover:text-slate-300 transition-colors">S-{p.server}</span></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {sortedPlayers.length > visibleCount && (
                            <div className="p-4 text-center">
                                <button onClick={() => setVisibleCount(c => c + 1000)} onMouseEnter={() => sounds.hover()} className="px-6 py-2 bg-slate-800 text-slate-400 text-xs font-bold uppercase tracking-widest rounded-sm hover:bg-slate-700 transition-colors">Load More</button>
                            </div>
                        )}
                        {sortedPlayers.length === 0 && <div className="p-10 text-center text-slate-600 text-sm font-bold uppercase">Hang tight, we're pulling latest updates now.</div>}
                    </div>
                </div>
            )}

            {/* GLOBAL DATA VIEW */}
            {tab === 'global' && (
                <GlobalDataView players={players} />
            )}

            {/* ANALYZE VIEW */}
            {tab === 'analyze' && (
                hasAccessToAnalyze ? (
                    <AnalyzeView players={players} serverList={sortedServerList} onContactAdmin={() => setIsMessageModalOpen(true)} />
                ) : (
                    // Fallback if somehow reached without access
                    <div className="flex flex-col items-center justify-center h-full animate-fadeIn p-6 bg-[#020617] w-full">
                        <div className="w-16 h-16 bg-slate-900 rounded-md flex items-center justify-center mb-6 shadow-2xl ring-1 ring-slate-800 border border-slate-700"><i className="fa-solid fa-lock text-2xl text-slate-500"></i></div>
                        <h2 className="text-2xl font-black text-white uppercase tracking-tighter mb-2">Restricted Area</h2>
                        <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mb-10">Analysis Tools Locked</p>
                    </div>
                )
            )}
        </div>

        {/* Supervisors Message Modal */}
        {isMessageModalOpen && (
            <div className="fixed inset-0 z-[600] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fadeIn" onClick={() => !isSendingMessage && setIsMessageModalOpen(false)}>
                <div className="bg-[#0a1120] border border-slate-800 rounded-md w-full max-w-md p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
                    <h3 className="text-lg font-black text-white uppercase tracking-widest mb-4">Message Admin</h3>
                    <form onSubmit={handleSendMessage} className="space-y-3">
                        <input value={contactForm.name} onChange={e => setContactForm({...contactForm, name: e.target.value})} placeholder="Your Name" className="w-full bg-[#050911] border border-slate-700 rounded-sm p-2 text-xs text-white outline-none focus:border-blue-500" required disabled={isSendingMessage} />
                        <div className="grid grid-cols-2 gap-3">
                            <input value={contactForm.server} onChange={e => setContactForm({...contactForm, server: e.target.value})} placeholder="Server #" className="w-full bg-[#050911] border border-slate-700 rounded-sm p-2 text-xs text-white outline-none focus:border-blue-500" disabled={isSendingMessage} />
                            <input value={contactForm.alliance} onChange={e => setContactForm({...contactForm, alliance: e.target.value})} placeholder="Alliance" className="w-full bg-[#050911] border border-slate-700 rounded-sm p-2 text-xs text-white outline-none focus:border-blue-500" disabled={isSendingMessage} />
                        </div>
                        <input value={contactForm.subject} onChange={e => setContactForm({...contactForm, subject: e.target.value})} placeholder="Subject" className="w-full bg-[#050911] border border-slate-700 rounded-sm p-2 text-xs text-white outline-none focus:border-blue-500" disabled={isSendingMessage} />
                        <textarea value={contactForm.message} onChange={e => setContactForm({...contactForm, message: e.target.value})} placeholder="Message..." className="w-full bg-[#050911] border border-slate-700 rounded-sm p-2 text-xs text-white outline-none focus:border-blue-500 h-24 resize-none" required disabled={isSendingMessage} />
                        <div className="flex justify-end gap-2 mt-2">
                            <button type="button" onClick={() => setIsMessageModalOpen(false)} className="px-4 py-2 text-xs font-bold text-slate-400 hover:text-white transition-colors" disabled={isSendingMessage}>Cancel</button>
                            <button type="submit" className={`px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-sm text-xs font-black uppercase tracking-widest shadow-lg flex items-center justify-center gap-2 ${isSendingMessage ? 'opacity-50 cursor-not-allowed' : ''}`} disabled={isSendingMessage}>
                                {isSendingMessage && <i className="fa-solid fa-circle-notch animate-spin"></i>}
                                {isSendingMessage ? 'Sending...' : 'Send'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        )}

        {/* Notifications */}
        {notification && (
            <div className={`fixed bottom-4 right-4 z-[800] px-4 py-3 rounded-sm border shadow-2xl flex items-center gap-3 animate-slideUp ${notification.type === 'success' ? 'bg-emerald-900/90 border-emerald-500 text-emerald-100' : 'bg-red-900/90 border-red-500 text-red-100'}`}>
                <i className={`fa-solid ${notification.type === 'success' ? 'fa-circle-check' : 'fa-circle-xmark'}`}></i>
                <span className="text-xs font-bold">{notification.message}</span>
            </div>
        )}
    </div>
  );
};

export default DataHubTool;