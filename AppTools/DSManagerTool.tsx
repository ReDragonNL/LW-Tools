
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { motion, AnimatePresence } from 'framer-motion';
import { ToolProps, DSMember, DSTag, DSBuilding, PlayerData } from '../types/types';
import { generateId } from '../contexts/utils/gridUtils';
import CustomSelect from '../components/CustomSelect';
import { useAuth } from '../contexts/AuthContext';
import { logAction } from '../utils/logger';
import { sounds } from '../utils/sounds';

const STORAGE_KEY = 'ds_manager_data_v3'; 
const DEFAULT_DS_CLOUD_URL = 'https://script.google.com/macros/s/AKfycbypZL4Uj5p-TbBRfKKUg0v27I88TlH6u7znJ1r9dQpljtpU1mSCELQwcM3_-QMYbkU3/exec';
const DS_CLOUD_URL = localStorage.getItem('DS_Manager_cloud_url_v1') || DEFAULT_DS_CLOUD_URL;

// --- CONSTANTS ---

const BUILDINGS_R1: DSBuilding[] = [
    { id: 'r1_oil1', name: 'Oil Refinery 1', type: 'refinery', label: 'Oil Refinery 1', round: 1 },
    { id: 'r1_oil2', name: 'Oil Refinery 2', type: 'refinery', label: 'Oil Refinery 2', round: 1 },
    { id: 'r1_hosp1', name: 'Hospital 1', type: 'hospital', label: 'Hospital 1', round: 1 },
    { id: 'r1_hosp2', name: 'Hospital 2', type: 'hospital', label: 'Hospital 2', round: 1 },
    { id: 'r1_hosp3', name: 'Hospital 3', type: 'hospital', label: 'Hospital 3', round: 1 },
    { id: 'r1_hosp4', name: 'Hospital 4', type: 'hospital', label: 'Hospital 4', round: 1 },
    { id: 'r1_sci', name: 'Science Hub', type: 'science', label: 'Science Hub', round: 1 },
    { id: 'r1_info', name: 'Info Center', type: 'info', label: 'Info Center', round: 1 },
];

const BUILDINGS_R2: DSBuilding[] = [
    { id: 'r2_silo', name: 'Nuclear Silo', type: 'silo', label: 'Nuclear Silo', round: 2 },
    { id: 'r2_arsenal', name: 'Arsenal', type: 'arsenal', label: 'Arsenal', round: 2 },
    { id: 'r2_merc', name: 'Mercenary Factory', type: 'mercenary', label: 'Mercenary', round: 2 },
    { id: 'r2_oil1', name: 'Oil Refinery 1', type: 'refinery', label: 'Oil Refinery 1', round: 2 },
    { id: 'r2_oil2', name: 'Oil Refinery 2', type: 'refinery', label: 'Oil Refinery 2', round: 2 },
    { id: 'r2_sci', name: 'Science Hub', type: 'science', label: 'Science Hub', round: 2 },
    { id: 'r2_info', name: 'Info Center', type: 'info', label: 'Info Center', round: 2 },
    { id: 'r2_hosp1', name: 'Hospital 1', type: 'hospital', label: 'Hospital 1', round: 2 },
    { id: 'r2_hosp2', name: 'Hospital 2', type: 'hospital', label: 'Hospital 2', round: 2 },
    { id: 'r2_hosp3', name: 'Hospital 3', type: 'hospital', label: 'Hospital 3', round: 2 },
    { id: 'r2_hosp4', name: 'Hospital 4', type: 'hospital', label: 'Hospital 4', round: 2 },
];

const getBuildingStyle = (type: string) => {
    switch (type) {
        case 'refinery': return { bg: 'bg-amber-500', icon: 'fa-gas-pump', border: 'border-amber-600', hex: '#f59e0b' };
        case 'hospital': return { bg: 'bg-emerald-500', icon: 'fa-kit-medical', border: 'border-emerald-600', hex: '#10b981' };
        case 'science': return { bg: 'bg-blue-500', icon: 'fa-flask', border: 'border-blue-600', hex: '#3b82f6' };
        case 'info': return { bg: 'bg-violet-500', icon: 'fa-satellite-dish', border: 'border-violet-600', hex: '#8b5cf6' };
        case 'silo': return { bg: 'bg-yellow-500', icon: 'fa-radiation', border: 'border-yellow-600', hex: '#eab308' };
        case 'arsenal': return { bg: 'bg-red-500', icon: 'fa-person-rifle', border: 'border-red-600', hex: '#ef4444' };
        case 'mercenary': return { bg: 'bg-slate-500', icon: 'fa-industry', border: 'border-slate-600', hex: '#64748b' };
        default: return { bg: 'bg-slate-600', icon: 'fa-building', border: 'border-slate-700', hex: '#475569' };
    }
};

const getIconUnicode = (iconClass: string) => {
    switch (iconClass) {
        case 'fa-gas-pump': return '\uf52f';
        case 'fa-kit-medical': return '\uf47f';
        case 'fa-flask': return '\uf0c3';
        case 'fa-satellite-dish': return '\uf2ba';
        case 'fa-radiation': return '\uf7b9';
        case 'fa-person-rifle': return '\ue54e';
        case 'fa-industry': return '\uf275';
        default: return '\uf1ad';
    }
};

const formatPower = (val: number) => {
    if (!val) return '0';
    return (val / 1000000).toFixed(2) + 'm';
};

const DSManagerTool: React.FC<ToolProps> = () => {
    const { currentUser } = useAuth();
    const [view, setView] = useState<'roster' | 'teamA' | 'teamB' | 'result' | 'export' | 'help'>('roster');
    const [round, setRound] = useState<1 | 2>(1);
    const [members, setMembers] = useState<DSMember[]>([]); // Start empty, user must fetch
    // Helper to get upcoming Fridays
    const getFridays = () => {
        const fridays = [];
        const today = new Date();
        // Start from today
        const start = new Date(today);
        
        // Find first Friday (if today is Friday, include it)
        while (start.getDay() !== 5) {
            start.setDate(start.getDate() + 1);
        }

        // Generate 12 weeks of Fridays
        for (let i = 0; i < 12; i++) {
            const d = new Date(start);
            d.setDate(start.getDate() + (i * 7));
            fridays.push(d.toISOString().split('T')[0]);
        }
        return fridays;
    };

    const fridayOptions = useMemo(() => getFridays(), []);

    const [dsDate, setDsDate] = useState(() => {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (parsed.dsDate) return parsed.dsDate;
            } catch {}
        }
        // Default to first upcoming Friday
        return getFridays()[0];
    });
    const [draggedMemberId, setDraggedMemberId] = useState<string | null>(null);
    const [selectedServer, setSelectedServer] = useState<string>('');
    const [selectedAlliance, setSelectedAlliance] = useState<string>('');
    const [activeTag, setActiveTag] = useState<DSTag>(null);
    const [rosterFilter, setRosterFilter] = useState<'Main' | 'Sub'>('Main');
    const [sortMode, setSortMode] = useState<'thp' | 'name'>('thp');
    const imgInputRef = useRef<HTMLInputElement>(null);
    const csvInputRef = useRef<HTMLInputElement>(null);
    const jsonInputRef = useRef<HTMLInputElement>(null);
    const showImportCSV = !currentUser || currentUser.role === 'Normal User';

    const [notification, setNotification] = useState<{message: string, type: 'success' | 'error'} | null>(null);

    const showNotification = (message: string, type: 'success' | 'error') => {
        setNotification({ message, type });
        setTimeout(() => setNotification(null), 3000);
    };

    const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target?.result as string;
            if (!text) return;

            try {
                const data = JSON.parse(text);
                if (data.members && Array.isArray(data.members)) {
                    setMembers(data.members);
                    showNotification("Project backup loaded successfully.", 'success');
                } else {
                    showNotification("Invalid JSON format. Expected 'members' array.", 'error');
                }
            } catch (error) {
                console.error("Error parsing JSON:", error);
                showNotification("Failed to parse JSON file.", 'error');
            }
        };
        reader.readAsText(file);
        if (jsonInputRef.current) jsonInputRef.current.value = '';
    };

    const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target?.result as string;
            if (!text) return;

            try {
                const lines = text.split(/\r?\n/);
                const newMembers: DSMember[] = [];
                
                lines.forEach(line => {
                    const parts = line.split(',');
                    if (parts.length >= 1) {
                        const name = parts[0].trim();
                        if (!name || name.toLowerCase() === 'name' || name.startsWith('Name')) return; 
                        
                        let power = 0;
                        if (parts.length >= 2) {
                            const pStr = parts[1].trim().toLowerCase().replace(/,/g, '');
                            if (pStr.endsWith('m')) {
                                power = parseFloat(pStr) * 1000000;
                            } else if (pStr.endsWith('k')) {
                                power = parseFloat(pStr) * 1000;
                            } else {
                                power = parseFloat(pStr) || 0;
                            }
                        }
                        
                        if (name) {
                            newMembers.push({
                                id: generateId(),
                                name,
                                thp: power || 0,
                                sq1: 0, sq2: 0, sq3: 0,
                                tag: null,
                                assignments: { r1: null, r2: null },
                                server: selectedServer || 'Imported',
                                alliance: selectedAlliance || 'Imported',
                                participationCount: 0
                            });
                        }
                    }
                });

                if (newMembers.length > 0) {
                    setMembers(newMembers);
                    showNotification(`Imported ${newMembers.length} members.`, 'success');
                } else {
                    showNotification("No valid members found.", 'error');
                }
            } catch (err) {
                showNotification("Failed to parse CSV.", 'error');
            }
        };
        reader.readAsText(file);
        e.target.value = '';
    };

    const [isCloudLoading, setIsCloudLoading] = useState(false);
    const [cloudError, setCloudError] = useState('');
    
    // Result View State
    const [participationCheck, setParticipationCheck] = useState<{
        active: boolean;
        team: 'A' | 'B' | null;
        date: string;
        results: Record<string, 'Yes' | 'No'>; // MemberID -> Joined Status
        checkedA: boolean;
        checkedB: boolean;
    }>({ active: false, team: null, date: '', results: {}, checkedA: false, checkedB: false });

    const [historyModal, setHistoryModal] = useState<{
        isOpen: boolean;
        loading: boolean;
        data: any[];
    }>({ isOpen: false, loading: false, data: [] });

    const [hiddenColumns, setHiddenColumns] = useState<Record<string, boolean>>({
        power: true,
        sq1: true,
        sq2: true,
        sq3: true
    });

    // Store all fetched data to populate dropdowns
    const [allSourceData, setAllSourceData] = useState<any[]>([]);

    // Export State
    const [exportConfig, setExportConfig] = useState({
        team: 'A' as 'A' | 'B',
        showTHP: true,
        squadDisplay: 'none' as 'none' | 'sq1' | 'sq1-3',
        format: 'jpg' as 'text' | 'jpg' | 'json'
    });

    const [confirmModal, setConfirmModal] = useState<{
        isOpen: boolean;
        message: string;
        onConfirm: () => void;
    }>({ isOpen: false, message: '', onConfirm: () => {} });

    useEffect(() => {
        const dataToSave = { members, dsDate, selectedServer, selectedAlliance };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
    }, [members, dsDate, selectedServer, selectedAlliance]);

    useEffect(() => {
        if (view !== 'export') {
            setRosterFilter('Main');
        }
    }, [view]);

    const [searchTerm, setSearchTerm] = useState('');
    const [searchInput, setSearchInput] = useState('');

    useEffect(() => {
        const timer = setTimeout(() => {
            setSearchTerm(searchInput);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    // --- COMPUTED VALUES ---

    const sortedMembers = useMemo(() => {
        let list = [...members];
        if (searchTerm) {
            list = list.filter(m => m.name.toLowerCase().includes(searchTerm.toLowerCase()));
        }

        if (sortMode === 'name') {
            return list.sort((a, b) => a.name.localeCompare(b.name));
        }

        return list.sort((a, b) => {
            // If in roster view, sort STRICTLY by THP to prevent jumping when tagging
            if (view === 'roster') {
                return (b.thp || 0) - (a.thp || 0);
            }

            // For planning views, sort by tag priority then THP
            const getTagPriority = (tag: DSTag) => {
                if (tag === 'Team A') return 1;
                if (tag === 'Sub A') return 2;
                if (tag === 'Team B') return 3;
                if (tag === 'Sub B') return 4;
                return 5;
            };
            const pA = getTagPriority(a.tag);
            const pB = getTagPriority(b.tag);
            if (pA !== pB) return pA - pB;
            return b.thp - a.thp;
        });
    }, [members, view, searchTerm, sortMode]);

    const activeBuildings = useMemo(() => round === 1 ? BUILDINGS_R1 : BUILDINGS_R2, [round]);

    const filteredPlanningMembers = useMemo(() => {
        if (view === 'teamA') {
            return members.filter(m => m.tag === 'Team A' || m.tag === 'Sub A');
        } else if (view === 'teamB') {
            return members.filter(m => m.tag === 'Team B' || m.tag === 'Sub B');
        }
        return [];
    }, [members, view]);

    const availableServers = useMemo(() => {
        const rawServers = allSourceData.map((p: any) => String(p.server || '').trim()).filter((s: string) => !!s);
        const s = new Set<string>(rawServers);
        return Array.from(s).sort((a, b) => parseInt(a) - parseInt(b));
    }, [allSourceData]);

    const availableAlliances = useMemo(() => {
        if (!selectedServer) return [];
        const rawAlliances = allSourceData
            .filter((p: any) => String(p.server || '').trim() === selectedServer)
            .map((p: any) => String(p.alliance || '').trim())
            .filter((a: string) => !!a);
        const a = new Set<string>(rawAlliances);
        return Array.from(a).sort();
    }, [allSourceData, selectedServer]);

    // --- ACTIONS ---

    const handleFetchAllData = async () => {
        // --- RBAC CHECK ---
        if (!currentUser) return;
        if (currentUser.role === 'Normal User') {
            showNotification("Access Denied: Cloud access is restricted to authorized personnel only.", 'error');
            return;
        }

        setIsCloudLoading(true);
        setCloudError('');
        try {
            if (!DS_CLOUD_URL) throw new Error("DS_CLOUD_URL is not configured.");
            
            // Fetch all members without filtering
            const url = `${DS_CLOUD_URL}?action=get_members`;
            const res = await fetch(url);
            const data = await res.json();
            
            if (Array.isArray(data)) {
                let processedData = data;

                // --- RESTRICTED ADMIN FILTER ---
                if (currentUser.role === 'Leader' && currentUser.allowedServer && currentUser.allowedAlliance) {
                    processedData = data.filter((p: any) => 
                        String(p.server || '').trim() === currentUser.allowedServer && 
                        String(p.alliance || '').trim() === currentUser.allowedAlliance
                    );
                    
                    // Force selection for restricted admin
                    setSelectedServer(currentUser.allowedServer);
                    setSelectedAlliance(currentUser.allowedAlliance);
                }

                setAllSourceData(processedData);
                
                // If we already have selected server/alliance (or just forced it), refresh the roster
                const targetServer = (currentUser.role === 'Leader' && currentUser.allowedServer) ? currentUser.allowedServer : selectedServer;
                const targetAlliance = (currentUser.role === 'Leader' && currentUser.allowedAlliance) ? currentUser.allowedAlliance : selectedAlliance;

                if (targetServer && targetAlliance) {
                    const filtered = processedData.filter((p: any) => 
                        String(p.server || '').trim() === targetServer && 
                        String(p.alliance || '').trim() === targetAlliance
                    );
                    
                    filtered.sort((a: any, b: any) => (Number(b.thp) || 0) - (Number(a.thp) || 0));
                    
                    // Update existing members with fetched data (preserving IDs if names match, else new)
                    const updatedMembers: DSMember[] = filtered.slice(0, 100).map((p: any) => {
                        return {
                            id: generateId(),
                            name: String(p.name),
                            thp: Number(p.thp) || 0,
                            sq1: Number(p.sq1) || 0,
                            sq2: Number(p.sq2) || 0,
                            sq3: Number(p.sq3) || 0,
                            tag: p.tag || null,
                            assignments: { r1: p.r1 || null, r2: p.r2 || null },
                            server: String(p.server),
                            alliance: String(p.alliance),
                            participationCount: Number(p.participationCount) || 0
                        };
                    });
                    setMembers(updatedMembers);
                }
            } else {
                setCloudError("Invalid data format received.");
            }
        } catch (e: any) {
            setCloudError(e.message || "Fetch failed");
        } finally {
            setIsCloudLoading(false);
        }
    };

    const handleServerChange = (val: string) => {
        setSelectedServer(val);
        setSelectedAlliance('');
        setMembers([]); 
    };

    const handleAllianceChange = (newAlliance: string) => {
        setSelectedAlliance(newAlliance);
        
        if (newAlliance && selectedServer) {
            const filtered = allSourceData.filter(p => 
                String(p.server || '').trim() === selectedServer && 
                String(p.alliance || '').trim() === newAlliance
            );
            filtered.sort((a, b) => (Number(b.thp) || 0) - (Number(a.thp) || 0));
            const top100 = filtered.slice(0, 100);
            
            const newMembers: DSMember[] = top100.map((p: any) => ({
                id: generateId(),
                name: String(p.name),
                thp: Number(p.thp) || 0,
                sq1: Number(p.sq1) || 0,
                sq2: Number(p.sq2) || 0,
                sq3: Number(p.sq3) || 0,
                tag: p.tag || null,
                assignments: { r1: p.r1 || null, r2: p.r2 || null },
                server: String(p.server),
                alliance: String(p.alliance),
                participationCount: Number(p.participationCount) || 0
            }));
            
            setMembers(newMembers);
        } else {
            setMembers([]);
        }
    };

    const handleSaveTeamsToCloud = async () => {
        // --- RBAC CHECK ---
        if (!currentUser) return;
        if (currentUser.role === 'Normal User') {
            showNotification("Access Denied: You do not have permission to save to cloud.", 'error');
            return;
        }

        if (currentUser.role === 'Leader' && currentUser.allowedServer && currentUser.allowedAlliance) {
            if (selectedServer !== currentUser.allowedServer || selectedAlliance !== currentUser.allowedAlliance) {
                showNotification(`Access Denied: You can only save data for Server ${currentUser.allowedServer} Alliance ${currentUser.allowedAlliance}.`, 'error');
                return;
            }
        }

        if (!selectedServer || !selectedAlliance || !dsDate) {
            showNotification("Please set Date, Server, and Alliance.", 'error');
            return;
        }
        setIsCloudLoading(true);
        try {
            // Prepare updates payload
            const updates = members.map(m => ({
                name: m.name,
                tag: m.tag,
                r1: m.assignments.r1,
                r2: m.assignments.r2,
                date: dsDate
            }));
            
            const payload = {
                action: 'save_plan',
                planType: 'ds',
                server: selectedServer,
                alliance: selectedAlliance,
                updates
            };
            
            if (!DS_CLOUD_URL) throw new Error("DS_CLOUD_URL is not configured.");

            await fetch(DS_CLOUD_URL, {
                method: 'POST',
                redirect: 'follow',
                headers: { 'Content-Type': 'text/plain' },
                body: JSON.stringify(payload)
            });
            showNotification("Plan saved to Members sheet successfully.", 'success');
            logAction(currentUser.name, `Saved DS plan for Server ${selectedServer} Alliance ${selectedAlliance}`);
        } catch (e) {
            showNotification("Failed to save plan.", 'error');
        } finally {
            setIsCloudLoading(false);
        }
    };

    const startCheckParticipation = (team: 'A' | 'B') => {
        if (dsDate === '') {
            showNotification("Please set a DS Date first.", 'error');
            return;
        }
        // Don't set active: true yet to avoid stuck state on cancel
        // Preserve existing results and checked status
        setParticipationCheck(prev => ({ 
            ...prev, 
            active: false, 
            team, 
            date: dsDate 
        }));
        
        // Use a small timeout to let state update before clicking input
        setTimeout(() => imgInputRef.current?.click(), 100);
    };

    const handleScreenshotAnalysis = async (files: FileList) => {
        // If no files selected (should be caught by onChange not firing, but just in case)
        if (files.length === 0) {
            showNotification("No files selected.", 'error');
            return;
        }
        
        // Now set active to true to show processing UI
        setParticipationCheck(prev => ({ ...prev, active: true }));
        
        setIsCloudLoading(true);
        try {
            const apiKey = process.env.API_KEY;
            if (!apiKey) throw new Error("API Key missing");
            const ai = new GoogleGenAI({ apiKey });
            
            let allNames: string[] = [];
            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                const base64 = await new Promise<string>((resolve) => {
                    const r = new FileReader();
                    r.onload = (e) => resolve((e.target?.result as string).split(',')[1]);
                    r.readAsDataURL(file);
                });
                
                let response;
                let retries = 0;
                const maxRetries = 3;
                while (true) {
                    try {
                        response = await ai.models.generateContent({
                            model: 'gemini-3-flash-preview',
                            contents: { 
                                parts: [
                                    { text: "Extract all player names from this image list. Return a JSON array of strings." },
                                    { inlineData: { mimeType: 'image/jpeg', data: base64 } }
                                ] 
                            },
                            config: { responseMimeType: "application/json" }
                        });
                        break;
                    } catch (e: any) {
                        const isRateLimit = e?.status === 'RESOURCE_EXHAUSTED' || e?.status === 429 || (e?.message && e.message.includes('429')) || (e?.error?.code === 429);
                        if (isRateLimit && retries < maxRetries) {
                            const delay = Math.pow(2, retries) * 2000 + Math.random() * 1000;
                            console.log(`Rate limited. Retrying in ${Math.round(delay/1000)}s...`);
                            await new Promise(resolve => setTimeout(resolve, delay));
                            retries++;
                            continue;
                        }
                        
                        console.error("API Error:", e);
                        let errorMessage = "API Error occurred.";
                        if (e.message) {
                            errorMessage = e.message;
                        } else if (e.error && e.error.message) {
                            errorMessage = e.error.message;
                        } else if (typeof e === 'object') {
                            try {
                                errorMessage = JSON.stringify(e);
                            } catch (stringifyError) {
                                errorMessage = "Unknown API Error";
                            }
                        }
                        throw new Error(errorMessage);
                    }
                }
                
                let names = [];
                try {
                    names = JSON.parse(response.text || '[]');
                } catch (e) {
                    console.error("JSON Parse Error:", e);
                }
                if (Array.isArray(names)) allNames.push(...names);
            }

            if (allNames.length === 0) {
                showNotification("No names detected in screenshots. Images might be unclear or format is wrong.", 'error');
                setParticipationCheck(prev => ({ ...prev, active: false })); // Reset on failure
                return;
            }
            
            const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
            const normalizedFound = allNames.map(normalize);
            
            const newResults = { ...participationCheck.results };
            
            // Check against relevant members
            // Use state team or fallback if not set (though it should be set)
            const currentTeam = participationCheck.team; 
            if (!currentTeam) return;

            const targetTagMain = currentTeam === 'A' ? 'Team A' : 'Team B';
            const targetTagSub = currentTeam === 'A' ? 'Sub A' : 'Sub B';
            
            members.forEach(m => {
                if (m.tag === targetTagMain || m.tag === targetTagSub) {
                    const norm = normalize(m.name);
                    const match = normalizedFound.find(n => n.includes(norm) || norm.includes(n));
                    if (match) {
                        newResults[m.id] = 'Yes';
                    } else if (!newResults[m.id]) {
                        newResults[m.id] = 'No';
                    }
                }
            });
            
            setParticipationCheck(prev => ({ 
                ...prev, 
                results: newResults,
                active: false, // Done processing
                checkedA: currentTeam === 'A' ? true : prev.checkedA,
                checkedB: currentTeam === 'B' ? true : prev.checkedB
            }));
            showNotification(`Analysis Complete for Team ${currentTeam}.`, 'success');
            
        } catch (e: any) {
            console.error(e);
            showNotification(`AI Analysis failed: ${e.message || "Unknown error"}`, 'error');
            setParticipationCheck(prev => ({ ...prev, active: false })); // Reset on error
        } finally {
            setIsCloudLoading(false);
        }
    };

    const handleSaveHistory = async () => {
        if (!selectedServer || !selectedAlliance) return;
        
        setIsCloudLoading(true);
        try {
            const absentees: string[] = [];
            const participants: string[] = [];
            
            // Iterate through the results
            Object.entries(participationCheck.results).forEach(([id, status]) => {
                const member = members.find(m => m.id === id);
                if (member) {
                    if (status === 'No') absentees.push(member.name);
                    if (status === 'Yes') participants.push(member.name);
                }
            });
            
            const payload = {
                action: 'process_results',
                date: participationCheck.date,
                server: selectedServer,
                alliance: selectedAlliance,
                absentees,
                participants
            };
            
            if (!DS_CLOUD_URL) throw new Error("DS_CLOUD_URL is not configured.");

            await fetch(DS_CLOUD_URL, {
                method: 'POST',
                redirect: 'follow',
                headers: { 'Content-Type': 'text/plain' },
                body: JSON.stringify(payload)
            });
            
            // Locally update participation counts
            setMembers(prev => prev.map(m => {
                if (participants.includes(m.name)) {
                    return { ...m, participationCount: (m.participationCount || 0) + 1 };
                }
                return m;
            }));

            showNotification("History Saved: Absentees logged, participation counts updated.", 'success');
            logAction(currentUser.name, `Saved DS history for Server ${selectedServer} Alliance ${selectedAlliance}`);
            setParticipationCheck({ active: false, team: null, date: '', results: {}, checkedA: false, checkedB: false });

        } catch (e) {
            showNotification("Failed to save history.", 'error');
        } finally {
            setIsCloudLoading(false);
        }
    };

    const handleViewHistory = async () => {
        if (!selectedServer || !selectedAlliance) {
            showNotification("Server and Alliance must be selected to view history.", 'error');
            return;
        }

        setHistoryModal({ isOpen: true, loading: true, data: [] });
        try {
            if (!DS_CLOUD_URL) throw new Error("DS_CLOUD_URL is not configured.");

            const payload = {
                action: 'get_history',
                server: selectedServer,
                alliance: selectedAlliance
            };
            const res = await fetch(DS_CLOUD_URL, {
                method: 'POST',
                redirect: 'follow',
                headers: { 'Content-Type': 'text/plain' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (Array.isArray(data)) {
                setHistoryModal({ isOpen: true, loading: false, data });
            } else {
                setHistoryModal({ isOpen: true, loading: false, data: [] });
                showNotification("Failed to load history.", 'error');
            }
        } catch (err) {
            console.error(err);
            setHistoryModal({ isOpen: true, loading: false, data: [] });
            showNotification("Failed to load history.", 'error');
        }
    };

    const handleApplyTag = (id: string) => {
        if (!activeTag) return;
        
        // Check limits
        const limitMap: Record<string, number> = {
            'Team A': 20,
            'Sub A': 10,
            'Team B': 20,
            'Sub B': 10
        };
        const limit = limitMap[activeTag] || 999;
        const currentCount = members.filter(m => m.tag === activeTag).length;
        
        setMembers(prev => prev.map(m => {
            if (m.id === id) {
                // If member already has a different tag, do not allow changing it directly
                if (m.tag && m.tag !== activeTag) {
                    return m;
                }
                
                // If we are applying the tag (not removing it)
                if (m.tag !== activeTag) {
                    if (currentCount >= limit) {
                        // Don't apply if limit reached
                        return m; 
                    }
                    return { ...m, tag: activeTag };
                } else {
                    // Removing tag is always allowed
                    return { ...m, tag: null };
                }
            }
            return m;
        }));
    };

    const handleClearAllTags = () => {
        setConfirmModal({
            isOpen: true,
            message: "Are you sure you want to clear ALL team tags?",
            onConfirm: () => {
                setMembers(prev => prev.map(m => ({ ...m, tag: null })));
                setActiveTag(null);
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
            }
        });
    };

    const clearAssignments = (team: 'A' | 'B', r: 1 | 2) => {
        setConfirmModal({
            isOpen: true,
            message: `Clear all Round ${r} assignments for Team ${team}?`,
            onConfirm: () => {
                setMembers(prev => prev.map(m => {
                    const isTeamA = m.tag === 'Team A' || m.tag === 'Sub A';
                    const isTeamB = m.tag === 'Team B' || m.tag === 'Sub B';
                    
                    if (team === 'A' && isTeamA) {
                        return { ...m, assignments: { ...m.assignments, [r === 1 ? 'r1' : 'r2']: null } };
                    }
                    if (team === 'B' && isTeamB) {
                        return { ...m, assignments: { ...m.assignments, [r === 1 ? 'r1' : 'r2']: null } };
                    }
                    return m;
                }));
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
            }
        });
    };

    const handleDropMember = (buildingId: string | null, r: 1 | 2, memberId?: string) => {
        const targetId = memberId || draggedMemberId;
        if (!targetId) return;
        
        setMembers(prev => prev.map(m => {
            if (m.id === targetId) {
                const newAssignments = { ...m.assignments };
                if (r === 1) newAssignments.r1 = buildingId;
                else newAssignments.r2 = buildingId;
                return { ...m, assignments: newAssignments };
            }
            return m;
        }));
        setDraggedMemberId(null);
    };

    const handleGenerateExport = () => {
        if (exportConfig.format === 'text') {
            const teamFilter = exportConfig.team === 'A' ? ['Team A', 'Sub A'] : ['Team B', 'Sub B'];
            const targetMembers = members.filter(m => teamFilter.includes(m.tag as string));
            
            let text = `🔥 DESERT STORM PLAN - TEAM ${exportConfig.team} 🔥\n`;
            text += `Date: ${dsDate}\n`;
            text += `Let's fight with honor and crush our enemies! ⚔️\n\n`;
            
            [1, 2].forEach(r => {
                text += `--- ROUND ${r} ---\n`;
                const buildings = r === 1 ? BUILDINGS_R1 : BUILDINGS_R2;
                const activeBuildings = buildings.filter(b => targetMembers.some(m => (r === 1 ? m.assignments.r1 : m.assignments.r2) === b.id));
                
                if (activeBuildings.length === 0) {
                    text += `No assignments for Round ${r}\n`;
                } else {
                    activeBuildings.forEach(b => {
                        const assigned = targetMembers.filter(m => (r === 1 ? m.assignments.r1 : m.assignments.r2) === b.id);
                        text += `${b.name}: ${assigned.map(m => m.name).join(', ')}\n`;
                    });
                }
                text += '\n';
            });

            const subTag = exportConfig.team === 'A' ? 'Sub A' : 'Sub B';
            const subs = members.filter(m => m.tag === subTag);
            if (subs.length > 0) {
                text += `--- SUBSTITUTES ---\n`;
                text += subs.map(m => m.name).join(', ') + '\n\n';
            }

            text += `Victory is ours! 🏆\n`;
            
            const blob = new Blob([text], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `DS_Plan_Team${exportConfig.team}_${dsDate}.txt`;
            a.click();
        } else if (exportConfig.format === 'json') {
             const dataStr = JSON.stringify({
                 members,
                 dsDate,
                 selectedServer,
                 selectedAlliance
             });
             const blob = new Blob([dataStr], { type: 'application/json' });
             const url = URL.createObjectURL(blob);
             const a = document.createElement('a');
             a.href = url;
             a.download = `DS_Project_Backup_${dsDate}.json`;
             a.click();
        } else {
            const teamFilter = exportConfig.team === 'A' ? ['Team A', 'Sub A'] : ['Team B', 'Sub B'];
            const targetMembers = members.filter(m => teamFilter.includes(m.tag as string));

            const r1Active = BUILDINGS_R1.filter(b => targetMembers.some(m => m.assignments.r1 === b.id));
            const r2Active = BUILDINGS_R2.filter(b => targetMembers.some(m => m.assignments.r2 === b.id));

            const cols = 3;
            const rowHeight = 350;
            const r1Rows = Math.ceil((r1Active.length + 1) / cols);
            const r2Rows = Math.ceil((r2Active.length + 1) / cols);

            const requiredHeight = 150 + 80 + (r1Rows * (rowHeight + 30)) + 40 + 80 + (r2Rows * (rowHeight + 30)) + 100;
            
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            
            const width = 1800;
            const height = Math.max(2000, requiredHeight); 
            
            canvas.width = width;
            canvas.height = height;
            
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, width, height);
            
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 50px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`Desert Storm Plan - Team ${exportConfig.team}`, width / 2, 70);
            ctx.font = '30px sans-serif';
            ctx.fillStyle = '#94a3b8';
            ctx.fillText(`${dsDate} | Server ${selectedServer} | [${selectedAlliance}]`, width / 2, 110);
            
            const drawRound = (roundNum: number, startY: number, activeBuildings: DSBuilding[]) => {
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(50, startY, width - 100, 60);
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 36px sans-serif';
                ctx.textAlign = 'left';
                ctx.fillText(`ROUND ${roundNum}`, 80, startY + 42);
                
                const colWidth = (width - 150) / cols;
                
                activeBuildings.forEach((b, i) => {
                    const r = Math.floor(i / cols);
                    const c = i % cols;
                    const x = 50 + c * (colWidth + 25);
                    const y = startY + 90 + r * (rowHeight + 30);
                    
                    // Main Box
                    ctx.fillStyle = '#0a1120';
                    ctx.strokeStyle = '#334155';
                    ctx.lineWidth = 3;
                    ctx.fillRect(x, y, colWidth, rowHeight);
                    ctx.strokeRect(x, y, colWidth, rowHeight);
                    
                    const style = getBuildingStyle(b.type);
                    
                    const topHeight = rowHeight * 0.2;
                    const iconWidth = colWidth * 0.3;
                    
                    // Top Section (20%)
                    ctx.fillStyle = style.hex;
                    ctx.fillRect(x, y, colWidth, topHeight);
                    
                    // Icon Background (30% of top section)
                    ctx.fillStyle = 'rgba(0,0,0,0.2)';
                    ctx.fillRect(x, y, iconWidth, topHeight);
                    
                    // Icon
                    ctx.fillStyle = '#ffffff';
                    ctx.font = '900 42px "Font Awesome 6 Free", "FontAwesome", sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(getIconUnicode(style.icon), x + iconWidth / 2, y + topHeight / 2);
                    
                    // Title
                    ctx.font = 'bold 32px sans-serif';
                    ctx.textAlign = 'left';
                    ctx.fillText(b.label.toUpperCase(), x + iconWidth + 15, y + topHeight / 2);
                    
                    // Reset text baseline for names
                    ctx.textBaseline = 'alphabetic';
                    
                    // Bottom Section (80%)
                    const assigned = targetMembers.filter(m => (roundNum === 1 ? m.assignments.r1 : m.assignments.r2) === b.id);
                    const nameHeight = (rowHeight * 0.8) / 4; // 20% each
                    
                    assigned.forEach((m, idx) => {
                        if (idx >= 4) return; // Max 4 names
                        
                        const nameY = y + topHeight + (idx * nameHeight);
                        
                        // Separator line
                        if (idx > 0) {
                            ctx.strokeStyle = '#1e293b';
                            ctx.lineWidth = 2;
                            ctx.beginPath();
                            ctx.moveTo(x, nameY);
                            ctx.lineTo(x + colWidth, nameY);
                            ctx.stroke();
                        }
                        
                        // Member Stats
                        let stats = "";
                        if (exportConfig.showTHP) {
                            stats += `P: ${(m.thp/1000000).toFixed(1)}M `;
                        }
                        if (exportConfig.squadDisplay === 'sq1') {
                            stats += `SQ1: ${(m.sq1/1000000).toFixed(1)}M`;
                        } else if (exportConfig.squadDisplay === 'sq1-3') {
                            stats += `S1:${(m.sq1/1000000).toFixed(1)} S2:${(m.sq2/1000000).toFixed(1)} S3:${(m.sq3/1000000).toFixed(1)}`;
                        }
                        
                        ctx.font = 'bold 24px sans-serif';
                        const statsWidth = stats ? ctx.measureText(stats).width : 0;
                        
                        ctx.fillStyle = '#94a3b8';
                        ctx.textAlign = 'right';
                        if (stats) {
                            ctx.fillText(stats, x + colWidth - 10, nameY + (nameHeight / 2) + 10);
                        }
                        
                        // Member Name
                        ctx.fillStyle = '#ffffff';
                        ctx.font = 'bold 36px sans-serif';
                        ctx.textAlign = 'left';
                        let text = `${idx + 1}. ${m.name}`;
                        
                        const maxNameWidth = colWidth - 20 - statsWidth - 10;
                        ctx.fillText(text, x + 10, nameY + (nameHeight / 2) + 12, Math.max(50, maxNameWidth));
                    });
                });
                
                // --- Draw Subs Box ---
                const subsIndex = activeBuildings.length;
                const sRow = Math.floor(subsIndex / cols);
                const sCol = subsIndex % cols;
                const sX = 50 + sCol * (colWidth + 25);
                const sY = startY + 90 + sRow * (rowHeight + 30);

                // Main Box
                ctx.fillStyle = '#0a1120';
                ctx.strokeStyle = '#334155';
                ctx.lineWidth = 3;
                ctx.fillRect(sX, sY, colWidth, rowHeight);
                ctx.strokeRect(sX, sY, colWidth, rowHeight);
                
                const sTopHeight = rowHeight * 0.2;
                const sIconWidth = colWidth * 0.3;
                
                // Top Section (20%)
                ctx.fillStyle = '#475569'; // slate-600
                ctx.fillRect(sX, sY, colWidth, sTopHeight);
                
                // Icon Background (30% of top section)
                ctx.fillStyle = 'rgba(0,0,0,0.2)';
                ctx.fillRect(sX, sY, sIconWidth, sTopHeight);
                
                // Icon
                ctx.fillStyle = '#ffffff';
                ctx.font = '900 42px "Font Awesome 6 Free", "FontAwesome", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('\uf0c0', sX + sIconWidth / 2, sY + sTopHeight / 2); // fa-users
                
                // Title
                ctx.font = 'bold 32px sans-serif';
                ctx.textAlign = 'left';
                ctx.fillText('SUBSTITUTES', sX + sIconWidth + 15, sY + sTopHeight / 2);
                
                // Reset text baseline for names
                ctx.textBaseline = 'alphabetic';
                
                // Bottom Section (80%)
                const subs = targetMembers.filter(m => m.tag === `Sub ${exportConfig.team}`);
                const sNameHeight = (rowHeight * 0.8) / 5; // 20% each (5 rows)
                const halfWidth = colWidth / 2;
                
                // Vertical separator for columns
                ctx.strokeStyle = '#1e293b';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(sX + halfWidth, sY + sTopHeight);
                ctx.lineTo(sX + halfWidth, sY + rowHeight);
                ctx.stroke();

                subs.forEach((m, idx) => {
                    if (idx >= 10) return; // Max 10 names
                    
                    const isRightCol = idx >= 5;
                    const rowIdx = idx % 5;
                    
                    const nameX = sX + (isRightCol ? halfWidth : 0);
                    const nameY = sY + sTopHeight + (rowIdx * sNameHeight);
                    
                    // Separator line (horizontal)
                    if (rowIdx > 0) {
                        ctx.strokeStyle = '#1e293b';
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.moveTo(nameX, nameY);
                        ctx.lineTo(nameX + halfWidth, nameY);
                        ctx.stroke();
                    }
                    
                    // Member Stats
                    let stats = "";
                    if (exportConfig.showTHP) {
                        stats += `P: ${(m.thp/1000000).toFixed(1)}M `;
                    }
                    if (exportConfig.squadDisplay === 'sq1') {
                        stats += `SQ1: ${(m.sq1/1000000).toFixed(1)}M`;
                    } else if (exportConfig.squadDisplay === 'sq1-3') {
                        stats += `S1:${(m.sq1/1000000).toFixed(1)} S2:${(m.sq2/1000000).toFixed(1)} S3:${(m.sq3/1000000).toFixed(1)}`;
                    }
                    
                    ctx.font = 'bold 18px sans-serif';
                    const statsWidth = stats ? ctx.measureText(stats).width : 0;
                    
                    ctx.fillStyle = '#94a3b8';
                    ctx.textAlign = 'right';
                    if (stats) {
                        ctx.fillText(stats, nameX + halfWidth - 5, nameY + (sNameHeight / 2) + 6);
                    }
                    
                    // Member Name
                    ctx.fillStyle = '#ffffff';
                    ctx.font = 'bold 22px sans-serif';
                    ctx.textAlign = 'left';
                    let text = `${idx + 1}. ${m.name}`;
                    
                    const maxNameWidth = halfWidth - 15 - statsWidth - 5;
                    ctx.fillText(text, nameX + 10, nameY + (sNameHeight / 2) + 8, Math.max(30, maxNameWidth));
                });
                
                return startY + 90 + (Math.ceil((activeBuildings.length + 1) / cols) * (rowHeight + 30));
            };
            
            let nextY = drawRound(1, 150, r1Active);
            drawRound(2, nextY + 40, r2Active);
            
            const link = document.createElement('a');
            link.download = `DS_Plan_Team${exportConfig.team}_${dsDate}.jpg`;
            link.href = canvas.toDataURL('image/jpeg');
            link.click();
        }
    };

    const getTagShort = (tag: DSTag) => {
        if (!tag) return '-';
        if (tag === 'Team A') return 'A';
        if (tag === 'Sub A') return 'As';
        if (tag === 'Team B') return 'B';
        if (tag === 'Sub B') return 'Bs';
        return '-';
    };

    const renderTagButton = (label: string, tag: DSTag, limit: number) => {
        const count = members.filter(m => m.tag === tag).length;
        const isActive = activeTag === tag;
        
        let colorClass = 'bg-slate-800 text-slate-500 border-slate-700';
        if (tag === 'Team A') colorClass = isActive ? 'bg-blue-600 text-white border-blue-500' : 'bg-blue-900/30 text-blue-400 border-blue-900/50';
        if (tag === 'Sub A') colorClass = isActive ? 'bg-blue-800 text-blue-100 border-blue-600' : 'bg-blue-900/20 text-blue-500 border-blue-900/30';
        if (tag === 'Team B') colorClass = isActive ? 'bg-red-600 text-white border-red-500' : 'bg-red-900/30 text-red-400 border-red-900/50';
        if (tag === 'Sub B') colorClass = isActive ? 'bg-red-800 text-red-100 border-red-600' : 'bg-red-900/20 text-red-500 border-red-900/30';

        return (
            <button 
                onClick={() => { sounds.click(); setActiveTag(isActive ? null : tag); }}
                onMouseEnter={() => sounds.hover()}
                className={`h-7 landscape:h-8 w-full rounded-sm border text-[8px] md:text-[9px] font-black uppercase tracking-wide flex flex-col items-center justify-center transition-all shrink-0 ${colorClass} ${isActive ? 'scale-100 shadow-md ring-1 ring-white/20 z-10' : 'hover:opacity-80'}`}
            >
                <span>{label}</span>
                <span className={`text-[7px] md:text-[8px] ${count > limit ? 'text-red-400 animate-pulse' : 'opacity-70'}`}>{count}/{limit}</span>
            </button>
        );
    };

    // --- RENDER SECTIONS ---

    const renderRoster = () => {
        const isNormalUser = currentUser?.role === 'Normal User';
        const isRestrictedAdmin = currentUser?.role === 'Leader' && !!currentUser.allowedServer;

        return (
        <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="flex-1 min-h-0 flex flex-col landscape:flex-row bg-[#050911] rounded-md border border-slate-800 shadow-xl m-1 md:m-2 relative overflow-visible"
        >
            <div className="p-1.5 border-b landscape:border-b-0 landscape:border-r border-slate-800 bg-slate-900/50 flex flex-col gap-1.5 shrink-0 z-30 rounded-t-md landscape:rounded-l-md landscape:rounded-tr-none landscape:w-[200px] landscape:h-full landscape:overflow-y-auto landscape:p-1">
                <div className="flex items-center gap-1.5 flex-nowrap pb-0 landscape:flex-col landscape:items-stretch landscape:gap-1">
                    <div className="flex gap-1.5 landscape:gap-1 w-full">
                        {showImportCSV ? (
                             <button 
                                onClick={() => { sounds.click(); csvInputRef.current?.click(); }} 
                                onMouseEnter={() => sounds.hover()}
                                className="w-8 h-8 rounded-sm flex items-center justify-center shrink-0 shadow-lg border transition-all active:scale-95 bg-blue-600 hover:bg-blue-500 text-white border-blue-500" 
                                title="Import CSV"
                            >
                                <i className="fa-solid fa-file-csv text-sm"></i>
                            </button>
                        ) : (
                            <button 
                                onClick={() => { sounds.click(); handleFetchAllData(); }} 
                                onMouseEnter={() => sounds.hover()}
                                className="w-8 h-8 rounded-sm flex items-center justify-center shrink-0 shadow-lg border transition-all active:scale-95 bg-blue-600 hover:bg-blue-500 text-white border-blue-500" 
                                title="Fetch Cloud Data"
                            >
                                {isCloudLoading ? <i className="fa-solid fa-circle-notch animate-spin text-sm"></i> : <i className="fa-solid fa-cloud-arrow-down text-sm"></i>}
                            </button>
                        )}
                        <button 
                            onClick={() => { sounds.click(); jsonInputRef.current?.click(); }} 
                            onMouseEnter={() => sounds.hover()}
                            className="w-8 h-8 rounded-sm flex items-center justify-center shrink-0 shadow-lg border transition-all active:scale-95 bg-purple-600 hover:bg-purple-500 text-white border-purple-500" 
                            title="Load Project Backup (.json)"
                        >
                            <i className="fa-solid fa-file-import text-sm"></i>
                        </button>
                        <input ref={csvInputRef} type="file" accept=".csv,.txt" onChange={handleImportCSV} className="hidden" />
                        <input ref={jsonInputRef} type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
                        
                        <div className="flex-1 min-w-0">
                            <CustomSelect 
                                value={dsDate} 
                                onChange={val => setDsDate(val)}
                                options={fridayOptions.map(date => ({value: date, label: date.split('-').slice(1).join('/')}))}
                                placeholder="Date"
                            />
                        </div>
                    </div>
                    
                    <div className="flex gap-1.5 landscape:gap-1 w-full">
                        <div className="flex-1 min-w-0">
                            <CustomSelect 
                                value={selectedServer} 
                                onChange={handleServerChange} 
                                disabled={isRestrictedAdmin}
                                options={[{value: '', label: 'SVR'}, ...availableServers.map(s => ({value: s, label: s}))]}
                                placeholder="SVR"
                            />
                        </div>
                        
                        <div className="flex-1 min-w-0">
                            <CustomSelect 
                                value={selectedAlliance} 
                                onChange={handleAllianceChange} 
                                disabled={!selectedServer || isRestrictedAdmin} 
                                options={[{value: '', label: 'ALLIANCE'}, ...availableAlliances.map(a => ({value: a, label: a}))]}
                                placeholder="ALLIANCE"
                            />
                        </div>
                    </div>
                </div>
                {cloudError && <p className="text-[9px] text-red-400 font-bold px-1">{cloudError}</p>}

                <div className="flex flex-col gap-1.5 mt-1">
                    <div className="grid grid-cols-4 landscape:grid-cols-2 gap-1.5">
                        {renderTagButton('MAIN A', 'Team A', 20)}
                        {renderTagButton('MAIN B', 'Team B', 20)}
                        {renderTagButton('SUB A', 'Sub A', 10)}
                        {renderTagButton('SUB B', 'Sub B', 10)}
                    </div>
                    
                    <div className="grid grid-cols-3 landscape:grid-cols-2 gap-1.5">
                        <button 
                            onClick={() => { sounds.click(); setSortMode(sortMode === 'thp' ? 'name' : 'thp'); }}
                            onMouseEnter={() => sounds.hover()}
                            className={`h-8 landscape:h-9 w-full flex items-center justify-center border rounded-sm transition-all ${sortMode === 'name' ? 'bg-blue-600 text-white border-blue-500' : 'bg-slate-800 text-slate-500 border-slate-700 hover:bg-slate-700'}`}
                            title="Toggle Sort (THP / A-Z)"
                        >
                            <i className={`fa-solid ${sortMode === 'name' ? 'fa-sort-alpha-down' : 'fa-arrow-down-9-1'} text-[10px] mr-1`}></i>
                            <span className="text-[8px] md:text-[9px] font-bold uppercase">{sortMode === 'name' ? 'A-Z' : 'THP'}</span>
                        </button>

                        <button onClick={() => { sounds.click(); handleClearAllTags(); }} onMouseEnter={() => sounds.hover()} className="h-8 landscape:h-9 w-full flex items-center justify-center bg-slate-800 border border-slate-700 text-slate-500 hover:text-red-400 hover:bg-slate-700 rounded-sm transition-colors shadow-sm" title="Clear All Tags">
                            <i className="fa-solid fa-eraser text-[10px] mr-1"></i> <span className="text-[8px] md:text-[9px] font-bold uppercase">Clear</span>
                        </button>

                        <button 
                            onClick={() => { sounds.click(); handleSaveTeamsToCloud(); }} 
                            onMouseEnter={() => sounds.hover()}
                            disabled={showImportCSV}
                            className={`landscape:col-span-2 h-8 landscape:h-9 w-full flex items-center justify-center rounded-sm transition-colors shadow-sm border ${showImportCSV ? 'bg-slate-800 border-slate-700 text-slate-600 cursor-not-allowed' : 'bg-emerald-900/30 border-emerald-700/50 text-emerald-500 hover:text-white hover:bg-emerald-600'}`} 
                            title={showImportCSV ? "Cloud Save Restricted" : "Save Plan"}
                        >
                            <i className="fa-solid fa-cloud-arrow-up text-[10px] mr-1"></i> <span className="text-[8px] md:text-[9px] font-bold uppercase">Save Plan</span>
                        </button>
                    </div>
                </div>
            </div>

            <div className="flex-1 flex flex-col min-w-0 bg-[#0a1120] rounded-b-md landscape:rounded-r-md landscape:rounded-bl-none overflow-hidden z-10">
                <div className="p-1.5 border-b border-slate-800 bg-slate-900/80 shrink-0">
                    <div className="relative">
                        <input
                            type="text"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Search name..."
                            className="w-full bg-slate-950/50 border border-slate-800 rounded-sm py-1.5 pl-8 pr-3 text-[11px] text-white placeholder-slate-500 focus:border-blue-500/50 outline-none transition-colors"
                        />
                        <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-500"></i>
                        {searchInput && (
                            <button onClick={() => { setSearchInput(''); setSearchTerm(''); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white">
                                <i className="fa-solid fa-xmark text-[10px]"></i>
                            </button>
                        )}
                    </div>
                </div>
                
                <div className="flex-1 overflow-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse table-fixed">
                    <thead className="bg-[#0f172a] text-[9px] md:text-[10px] font-black text-slate-500 uppercase sticky top-0 z-10 shadow-md">
                        <tr>
                            <th className="p-0.5 text-center w-[22px] border-b border-slate-800">Rank</th>
                            <th className="p-0.5 border-b border-slate-800 w-[95px] md:w-[150px]">Name</th>
                            <th className={`p-0.5 text-center border-b border-slate-800 cursor-pointer hover:bg-slate-800 transition-colors ${hiddenColumns.power ? 'w-[20px]' : 'w-[48px]'}`} onClick={() => setHiddenColumns(prev => ({...prev, power: !prev.power}))} title="Toggle Power">
                                {hiddenColumns.power ? 'P' : 'Power'}
                            </th>
                            <th className={`p-0.5 text-center border-b border-slate-800 text-blue-400 cursor-pointer hover:bg-slate-800 transition-colors ${hiddenColumns.sq1 ? 'w-[20px]' : 'w-[36px]'}`} onClick={() => setHiddenColumns(prev => ({...prev, sq1: !prev.sq1}))} title="Toggle Sq1">
                                {hiddenColumns.sq1 ? '1' : 'Sq 1'}
                            </th>
                            <th className={`p-0.5 text-center border-b border-slate-800 text-blue-300 cursor-pointer hover:bg-slate-800 transition-colors ${hiddenColumns.sq2 ? 'w-[20px]' : 'w-[36px]'}`} onClick={() => setHiddenColumns(prev => ({...prev, sq2: !prev.sq2}))} title="Toggle Sq2">
                                {hiddenColumns.sq2 ? '2' : 'Sq 2'}
                            </th>
                            <th className={`p-0.5 text-center border-b border-slate-800 text-blue-200 cursor-pointer hover:bg-slate-800 transition-colors ${hiddenColumns.sq3 ? 'w-[20px]' : 'w-[36px]'}`} onClick={() => setHiddenColumns(prev => ({...prev, sq3: !prev.sq3}))} title="Toggle Sq3">
                                {hiddenColumns.sq3 ? '3' : 'Sq 3'}
                            </th>
                            <th className="p-0.5 text-center w-[32px] border-b border-slate-800">Tag</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50 text-[10px] md:text-xs font-bold text-slate-300">
                        {sortedMembers.map((m, idx) => {
                            const isDisabled = activeTag && m.tag && m.tag !== activeTag;
                            return (
                            <tr key={m.id} onClick={() => !isDisabled && handleApplyTag(m.id)} onMouseEnter={() => sounds.hover()} className={`transition-colors h-9 overflow-hidden ${isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer group hover:bg-slate-800/30'} ${m.tag ? (m.tag.includes('A') ? 'bg-blue-900/10' : 'bg-red-900/10') : ''}`}>
                                <td className="p-0 text-center font-mono text-slate-600 text-[9px] h-9 leading-9">{m.rank || idx + 1}</td>
                                <td className="p-0 px-1 text-white truncate max-w-0 h-9 leading-9">{m.name}</td>
                                <td className="p-0 text-center text-emerald-400 font-mono text-[9px] md:text-[11px] h-9 leading-9">
                                    {!hiddenColumns.power && formatPower(m.thp)}
                                </td>
                                <td className="p-0 text-center text-blue-400 font-mono text-[9px] md:text-[11px] opacity-80 h-9 leading-9">
                                    {!hiddenColumns.sq1 && (formatPower(m.sq1) || '-')}
                                </td>
                                <td className="p-0 text-center text-blue-300 font-mono text-[9px] md:text-[11px] opacity-80 h-9 leading-9">
                                    {!hiddenColumns.sq2 && (formatPower(m.sq2) || '-')}
                                </td>
                                <td className="p-0 text-center text-blue-200 font-mono text-[9px] md:text-[11px] opacity-80 h-9 leading-9">
                                    {!hiddenColumns.sq3 && (formatPower(m.sq3) || '-')}
                                </td>
                                <td className="p-0 text-center h-9">
                                    <div className="flex items-center justify-center h-full">
                                        {m.tag && (
                                            <div className={`inline-flex items-center justify-center w-5 h-5 rounded-[4px] text-[10px] border font-black uppercase shadow-sm ${
                                                m.tag === 'Team A' ? 'bg-blue-600 border-blue-500 text-white' :
                                                m.tag === 'Sub A' ? 'bg-blue-900/50 border-blue-500 text-blue-200' :
                                                m.tag === 'Team B' ? 'bg-red-600 border-red-500 text-white' :
                                                'bg-red-900/50 border-red-500 text-red-200'
                                            }`}>{getTagShort(m.tag)}</div>
                                        )}
                                    </div>
                                </td>
                            </tr>
                            );
                        })}
                        {sortedMembers.length === 0 && <tr className="h-20"><td colSpan={7} className="text-center text-[10px] text-slate-600 font-bold uppercase tracking-widest">No data loaded or selected</td></tr>}
                    </tbody>
                </table>
            </div>
            </div>
        </motion.div>
    );
    };

    const renderDraggableMember = (member: DSMember) => {
        const isSelected = draggedMemberId === member.id;
        return (
            <div 
                key={member.id}
                draggable 
                onDragStart={(e) => { setDraggedMemberId(member.id); e.dataTransfer.effectAllowed = 'move'; }}
                onClick={(e) => { e.stopPropagation(); setDraggedMemberId(isSelected ? null : member.id); }}
                onMouseEnter={() => sounds.hover()}
                className={`flex items-center justify-between px-2 py-1 bg-[#0f172a] border rounded hover:border-slate-600 cursor-grab active:cursor-grabbing group shadow-sm h-7 select-none transition-all ${isSelected ? 'border-blue-500 ring-1 ring-blue-500 bg-blue-900/20' : 'border-slate-800'}`}
            >
                <span className="text-[10px] font-bold text-slate-200 truncate pr-2 pointer-events-none">{member.name}</span>
                <span className="text-[9px] font-mono text-emerald-500 whitespace-nowrap pointer-events-none">{(member.thp/1000000).toFixed(2)}M</span>
            </div>
        );
    };

    const renderPlanning = () => {
        const currentTeamTagMain = view === 'teamA' ? 'Team A' : 'Team B';
        const currentTeamTagSub = view === 'teamA' ? 'Sub A' : 'Sub B';
        const listTag = rosterFilter === 'Main' ? currentTeamTagMain : currentTeamTagSub;
        const listMembers = members.filter(m => m.tag === listTag && (round === 1 ? !m.assignments.r1 : !m.assignments.r2)).sort((a, b) => b.thp - a.thp);

        return (
            <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                className="flex-1 flex flex-col landscape:flex-row overflow-hidden h-full bg-[#020617] p-2 space-y-2 landscape:space-y-0 landscape:space-x-2"
            >
                <div className="bg-[#0a1120] border border-slate-800 rounded-sm flex flex-col shrink-0 shadow-lg landscape:w-[35%]" onDragOver={(e) => e.preventDefault()} onDrop={() => handleDropMember(null, round)}>
                    <div className="flex items-center justify-center p-2 border-b border-slate-800 gap-2">
                        <button onClick={() => setRosterFilter('Main')} className={`flex-1 py-2 rounded-sm text-[10px] font-black uppercase tracking-widest transition-all ${rosterFilter === 'Main' ? (view === 'teamA' ? 'bg-blue-600 text-white shadow-lg' : 'bg-red-600 text-white shadow-lg') : 'bg-slate-800 text-slate-500 hover:bg-slate-700'}`}>{view === 'teamA' ? 'MAIN A' : 'MAIN B'}</button>
                        <button onClick={() => setRosterFilter('Sub')} className={`flex-1 py-2 rounded-sm text-[10px] font-black uppercase tracking-widest transition-all ${rosterFilter === 'Sub' ? (view === 'teamA' ? 'bg-blue-900 text-blue-200 border border-blue-700' : 'bg-red-900 text-red-200 border border-red-700') : 'bg-slate-800 text-slate-500 hover:bg-slate-700'}`}>{view === 'teamA' ? 'SUB A' : 'SUB B'}</button>
                    </div>
                    <div className="overflow-y-auto custom-scrollbar p-2 h-[112px] md:h-[144px]">
                        <div className="grid grid-cols-2 gap-1.5">
                            {listMembers.map(m => renderDraggableMember(m))}
                            {listMembers.length === 0 && <div className="col-span-2 text-center text-[10px] text-slate-600 py-8 italic uppercase tracking-wider">No available units</div>}
                        </div>
                    </div>
                </div>

                <div className="flex-1 bg-[#0a1120] border border-slate-800 rounded-sm flex flex-col overflow-hidden shadow-lg">
                    <div className="flex items-center justify-between p-2 border-b border-slate-800 shrink-0 bg-slate-900/50 gap-2">
                        <div className="flex bg-slate-900 p-1 rounded-sm border border-slate-800 shrink-0">
                            <button onClick={() => setRound(1)} className={`px-4 py-1 rounded text-[10px] font-black uppercase transition-all ${round === 1 ? 'bg-slate-700 text-white shadow' : 'text-slate-500 hover:text-slate-300'}`}>Round 1</button>
                            <button onClick={() => setRound(2)} className={`px-4 py-1 rounded text-[10px] font-black uppercase transition-all ${round === 2 ? 'bg-slate-700 text-white shadow' : 'text-slate-500 hover:text-slate-300'}`}>Round 2</button>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                             <div className="flex flex-col items-end"><span className="text-[8px] text-slate-500 font-bold uppercase tracking-wider">Active Power</span><span className="text-xs font-mono text-emerald-400 font-bold">{(members.filter(m => (view === 'teamA' ? m.tag?.includes('A') : m.tag?.includes('B')) && (round === 1 ? m.assignments.r1 : m.assignments.r2)).reduce((sum, m) => sum + m.thp, 0) / 1000000).toFixed(1)}M</span></div>
                            <button onClick={() => clearAssignments(view === 'teamA' ? 'A' : 'B', round)} className="w-8 h-8 flex items-center justify-center bg-slate-800 hover:bg-red-900/30 text-slate-500 hover:text-red-400 rounded-sm transition-colors border border-slate-700"><i className="fa-solid fa-trash-can text-xs"></i></button>
                        </div>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto custom-scrollbar p-3">
                        <div className="grid grid-cols-2 gap-3 pb-10">
                            {activeBuildings.map(b => {
                                const assignedMembers = filteredPlanningMembers.filter(m => (round === 1 ? m.assignments.r1 : m.assignments.r2) === b.id);
                                const style = getBuildingStyle(b.type);
                                const isFull = assignedMembers.length >= 4;
                                return (
                                    <div key={b.id} data-building-id={b.id} onDragOver={(e) => e.preventDefault()} onDrop={() => handleDropMember(b.id, round)} onClick={() => { if(draggedMemberId) handleDropMember(b.id, round); }} onMouseEnter={() => sounds.hover()} className={`bg-[#0f172a] border rounded-sm p-2 flex flex-col gap-2 shadow-lg relative transition-all group ${isFull ? 'border-red-900/30' : 'border-slate-700'} ${draggedMemberId && !isFull ? 'ring-2 ring-yellow-500/50 border-yellow-500/50 cursor-pointer hover:bg-yellow-900/10' : 'hover:border-slate-500'}`}>
                                        <div className="flex items-center gap-3 border-b border-slate-800/50 pb-2">
                                            <div className={`w-10 h-10 rounded-sm ${style.bg} ${style.border} border flex items-center justify-center shrink-0 shadow-md`}><i className={`fa-solid ${style.icon} text-lg text-white drop-shadow-sm`}></i></div>
                                            <div className="flex-1 min-w-0 flex flex-col"><span className="text-[10px] font-black text-white uppercase truncate tracking-tight leading-tight">{b.label}</span><span className={`text-[9px] font-bold ${isFull ? 'text-red-400' : 'text-slate-500'}`}>{assignedMembers.length}/4 Units</span></div>
                                        </div>
                                        <div className="flex-1 bg-slate-950/30 rounded-sm space-y-1 min-h-[80px] p-1">
                                            {assignedMembers.map(m => (
                                                <div key={m.id} draggable onDragStart={(e) => { setDraggedMemberId(m.id); e.dataTransfer.effectAllowed='move'; }} onClick={(e) => { e.stopPropagation(); handleDropMember(null, round, m.id); }} onMouseEnter={() => sounds.hover()} className="flex justify-between items-center bg-slate-900/80 p-1 rounded border border-slate-800 hover:bg-slate-800 cursor-pointer active:cursor-grabbing group/item h-6">
                                                    <div className="flex items-center gap-1.5 min-w-0 flex-1"><span className={`w-1 h-3 rounded-sm shrink-0 ${m.tag?.includes('Sub') ? 'bg-slate-500' : 'bg-blue-500'}`}></span><span className="text-[9px] text-slate-200 font-bold truncate">{m.name}</span><span className="text-[8px] font-mono text-emerald-500 ml-auto mr-1">{(m.thp / 1000000).toFixed(2)}M</span></div>
                                                    <div className="flex items-center gap-1 shrink-0"><button onClick={(e) => { e.stopPropagation(); handleDropMember(null, round, m.id); }} className="text-slate-600 hover:text-red-400 px-1 transition-opacity"><i className="fa-solid fa-xmark text-[9px]"></i></button></div>
                                                </div>
                                            ))}
                                            {assignedMembers.length === 0 && <div className="h-full flex items-center justify-center text-[8px] text-slate-700 uppercase font-bold tracking-widest pointer-events-none">Empty</div>}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </motion.div>
        );
    };

    const renderResultView = () => {
        // Sorting: Main First, Then Sub, Then by THP
        const sortResult = (list: DSMember[], teamTag: string) => {
            return list.sort((a, b) => {
                const aIsMain = a.tag === teamTag;
                const bIsMain = b.tag === teamTag;
                if (aIsMain && !bIsMain) return -1;
                if (!aIsMain && bIsMain) return 1;
                return b.thp - a.thp;
            });
        };

        const teamAMembers = sortResult(members.filter(m => m.tag === 'Team A' || m.tag === 'Sub A'), 'Team A');
        const teamBMembers = sortResult(members.filter(m => m.tag === 'Team B' || m.tag === 'Sub B'), 'Team B');

        const renderTable = (teamList: DSMember[], teamName: string, colorClass: string, bgClass: string) => (
            <div className="bg-[#0a1120] border border-slate-800 rounded-sm overflow-hidden flex flex-col h-full">
                <div className={`p-2 border-b border-slate-800 ${bgClass} flex justify-between`}>
                    <h4 className={`text-xs font-black ${colorClass} uppercase`}>{teamName}</h4>
                    <span className="text-[10px] text-slate-500">{teamList.length} Members</span>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    <table className="w-full text-left table-fixed">
                        <thead className="bg-[#0f172a] text-[8px] md:text-[10px] font-black text-slate-500 uppercase sticky top-0 z-10">
                            <tr>
                                <th className="p-1 w-8 text-center">Type</th>
                                <th className="p-1">Name</th>
                                <th className={`p-1 text-center cursor-pointer hover:bg-slate-800 transition-colors ${hiddenColumns.power ? 'w-4 md:w-6' : 'w-12 md:w-16'}`} onClick={() => setHiddenColumns(prev => ({...prev, power: !prev.power}))} title="Toggle Power">
                                    {hiddenColumns.power ? 'P' : 'Power'}
                                </th>
                                <th className={`p-1 text-center text-blue-400 cursor-pointer hover:bg-slate-800 transition-colors ${hiddenColumns.sq1 ? 'w-4 md:w-6' : 'w-10 md:w-14'}`} onClick={() => setHiddenColumns(prev => ({...prev, sq1: !prev.sq1}))} title="Toggle Sq1">
                                    {hiddenColumns.sq1 ? '1' : 'Sq1'}
                                </th>
                                <th className={`p-1 text-center text-blue-300 cursor-pointer hover:bg-slate-800 transition-colors ${hiddenColumns.sq2 ? 'w-4 md:w-6' : 'w-10 md:w-14'}`} onClick={() => setHiddenColumns(prev => ({...prev, sq2: !prev.sq2}))} title="Toggle Sq2">
                                    {hiddenColumns.sq2 ? '2' : 'Sq2'}
                                </th>
                                <th className={`p-1 text-center text-blue-200 cursor-pointer hover:bg-slate-800 transition-colors ${hiddenColumns.sq3 ? 'w-4 md:w-6' : 'w-10 md:w-14'}`} onClick={() => setHiddenColumns(prev => ({...prev, sq3: !prev.sq3}))} title="Toggle Sq3">
                                    {hiddenColumns.sq3 ? '3' : 'Sq3'}
                                </th>
                                <th className="p-1 w-16 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/50 text-[10px] md:text-xs">
                            {teamList.map((p, i) => (
                                <tr key={i} className="hover:bg-slate-800/30">
                                    <td className="p-1 text-center">
                                        <span className={`text-[8px] px-1 rounded font-bold ${p.tag?.includes('Sub') ? 'bg-slate-700 text-slate-300' : (teamName.includes('A') ? 'bg-blue-600 text-white' : 'bg-red-600 text-white')}`}>
                                            {p.tag?.includes('Sub') ? 'SUB' : 'MAIN'}
                                        </span>
                                    </td>
                                    <td className="p-1 font-bold text-white truncate">{p.name}</td>
                                    <td className="p-1 text-center font-mono text-emerald-400 text-[9px] md:text-[11px]">
                                        {!hiddenColumns.power && formatPower(p.thp)}
                                    </td>
                                    <td className="p-1 text-center font-mono text-slate-500 text-[9px] md:text-[11px]">
                                        {!hiddenColumns.sq1 && (formatPower(p.sq1) || '-')}
                                    </td>
                                    <td className="p-1 text-center font-mono text-slate-500 text-[9px] md:text-[11px]">
                                        {!hiddenColumns.sq2 && (formatPower(p.sq2) || '-')}
                                    </td>
                                    <td className="p-1 text-center font-mono text-slate-500 text-[9px] md:text-[11px]">
                                        {!hiddenColumns.sq3 && (formatPower(p.sq3) || '-')}
                                    </td>
                                    <td className="p-1 text-center">
                                        {participationCheck.results[p.id] && (
                                            <span className={`text-[8px] font-black px-1.5 py-0.5 rounded ${participationCheck.results[p.id] === 'Yes' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                                                {participationCheck.results[p.id] === 'Yes' ? 'JOINED' : 'ABSENT'}
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {teamList.length === 0 && <tr><td colSpan={7} className="text-center text-slate-600 italic py-4">No members assigned.</td></tr>}
                        </tbody>
                    </table>
                </div>
            </div>
        );

        return (
            <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                className="flex-1 p-1 md:p-2 bg-[#020617] overflow-y-auto flex flex-col gap-2"
            >
                {/* Header Actions */}
                <div className="bg-[#0a1120] border border-slate-800 rounded-md p-1.5 flex flex-wrap gap-1.5 items-center justify-between shrink-0">
                    <div className="flex gap-2">
                        {participationCheck.active ? (
                            <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-sm border border-blue-500/50 animate-pulse">
                                <span className="text-[10px] font-bold text-blue-400 uppercase">Checking Team {participationCheck.team}...</span>
                            </div>
                        ) : (
                            <>
                                {participationCheck.checkedA ? (
                                    <div className="px-2 py-1 bg-blue-900/20 text-blue-500 border border-blue-900/50 rounded-sm text-[10px] font-black uppercase tracking-widest flex items-center gap-2 opacity-70">
                                        <i className="fa-solid fa-check"></i> Team A Checked
                                    </div>
                                ) : (
                                    <button onClick={() => startCheckParticipation('A')} className="px-2 py-1 bg-blue-900/30 text-blue-400 border border-blue-800 hover:bg-blue-900/50 rounded-sm text-[10px] font-black uppercase tracking-widest transition-all">
                                        Check Team A
                                    </button>
                                )}

                                {participationCheck.checkedB ? (
                                    <div className="px-2 py-1 bg-red-900/20 text-red-500 border border-red-900/50 rounded-sm text-[10px] font-black uppercase tracking-widest flex items-center gap-2 opacity-70">
                                        <i className="fa-solid fa-check"></i> Team B Checked
                                    </div>
                                ) : (
                                    <button onClick={() => startCheckParticipation('B')} className="px-2 py-1 bg-red-900/30 text-red-400 border border-red-800 hover:bg-red-900/50 rounded-sm text-[10px] font-black uppercase tracking-widest transition-all">
                                        Check Team B
                                    </button>
                                )}
                            </>
                        )}
                        <input ref={imgInputRef} type="file" multiple accept="image/*" onChange={e => e.target.files && handleScreenshotAnalysis(e.target.files)} className="hidden" />
                    </div>
                    <div className="flex gap-2">
                        <button onClick={handleViewHistory} className="px-2 py-1 bg-purple-900/30 text-purple-400 border border-purple-800 hover:bg-purple-900/50 rounded-sm text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2">
                            <i className="fa-solid fa-clock-rotate-left"></i> View History
                        </button>
                        {participationCheck.checkedA && participationCheck.checkedB && (
                            <button onClick={handleSaveHistory} className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-sm text-[10px] font-black uppercase tracking-widest shadow-lg flex items-center gap-2 animate-bounce">
                                <i className="fa-solid fa-floppy-disk"></i> Save History
                            </button>
                        )}
                    </div>
                </div>

                {/* Tables Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 landscape:grid-cols-2 gap-1 flex-1 min-h-0">
                    {renderTable(teamAMembers, "Team A & Sub A", "text-blue-400", "bg-blue-900/10")}
                    {renderTable(teamBMembers, "Team B & Sub B", "text-red-400", "bg-red-900/10")}
                </div>
            </motion.div>
        );
    };

    const renderExportView = () => (
        <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="flex-1 p-2 md:p-6 flex flex-col items-center justify-center bg-[#020617] overflow-y-auto overflow-x-hidden landscape:flex-row landscape:items-stretch landscape:justify-start landscape:overflow-hidden"
        >
            {/* Same Export Logic as previous code block */}
            <div className="w-full max-w-lg bg-[#0a1120] border border-slate-800 rounded-md shadow-2xl p-4 md:p-8 space-y-4 md:space-y-8 animate-fadeIn landscape:w-full landscape:max-w-none landscape:h-full landscape:flex landscape:flex-row landscape:gap-2 landscape:space-y-0 landscape:p-2">
                <div className="space-y-4 md:space-y-6 landscape:w-1/2 landscape:flex landscape:flex-col landscape:justify-start landscape:space-y-0 landscape:gap-2">
                    <div className="space-y-2 md:space-y-3 landscape:space-y-1">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block pl-1">Target Plan</label>
                        <div className="grid grid-cols-2 gap-2 md:gap-3 landscape:gap-1">
                            <button onClick={() => setExportConfig({...exportConfig, team: 'A'})} onMouseEnter={() => sounds.hover()} className={`py-2 md:py-3 landscape:py-1 rounded-sm border-2 transition-all text-[10px] md:text-xs font-bold uppercase ${exportConfig.team === 'A' ? 'border-blue-500 bg-blue-500/10 text-white shadow-lg shadow-blue-900/20' : 'border-slate-800 bg-slate-900/50 text-slate-500 hover:border-slate-600'}`}>Team A Plan</button>
                            <button onClick={() => setExportConfig({...exportConfig, team: 'B'})} onMouseEnter={() => sounds.hover()} className={`py-2 md:py-3 landscape:py-1 rounded-sm border-2 transition-all text-[10px] md:text-xs font-bold uppercase ${exportConfig.team === 'B' ? 'border-red-500 bg-red-500/10 text-white shadow-lg shadow-red-900/20' : 'border-slate-800 bg-slate-900/50 text-slate-500 hover:border-slate-600'}`}>Team B Plan</button>
                        </div>
                    </div>

                    <div className="space-y-2 md:space-y-3 landscape:space-y-1">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block pl-1">Content Options</label>
                        <div className="grid grid-cols-2 gap-2 md:gap-3 mb-2 landscape:gap-1 landscape:mb-0">
                            <button onClick={() => setExportConfig({...exportConfig, showTHP: !exportConfig.showTHP})} onMouseEnter={() => sounds.hover()} className={`py-2 landscape:py-1 rounded-sm border transition-all text-[10px] font-black uppercase ${exportConfig.showTHP ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400' : 'border-slate-800 bg-slate-900/50 text-slate-500'}`}>
                                {exportConfig.showTHP ? <i className="fa-solid fa-check mr-1"></i> : <i className="fa-solid fa-xmark mr-1"></i>} Show Power
                            </button>
                            <div className="grid grid-cols-3 gap-1 bg-slate-900/50 p-1 rounded-sm border border-slate-800">
                                <button onClick={() => setExportConfig({...exportConfig, squadDisplay: 'none'})} onMouseEnter={() => sounds.hover()} className={`rounded text-[9px] font-bold uppercase transition-all ${exportConfig.squadDisplay === 'none' ? 'bg-slate-700 text-white shadow' : 'text-slate-500 hover:text-slate-300'}`}>None</button>
                                <button onClick={() => setExportConfig({...exportConfig, squadDisplay: 'sq1'})} onMouseEnter={() => sounds.hover()} className={`rounded text-[9px] font-bold uppercase transition-all ${exportConfig.squadDisplay === 'sq1' ? 'bg-blue-600 text-white shadow' : 'text-slate-500 hover:text-slate-300'}`}>SQ1</button>
                                <button onClick={() => setExportConfig({...exportConfig, squadDisplay: 'sq1-3'})} onMouseEnter={() => sounds.hover()} className={`rounded text-[9px] font-bold uppercase transition-all ${exportConfig.squadDisplay === 'sq1-3' ? 'bg-purple-600 text-white shadow' : 'text-slate-500 hover:text-slate-300'}`}>SQ1-3</button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="space-y-4 md:space-y-6 landscape:w-1/2 landscape:flex landscape:flex-col landscape:justify-between landscape:space-y-0 landscape:gap-2">
                    <div className="space-y-2 md:space-y-3 landscape:flex-1 landscape:space-y-1">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block pl-1">Output Format</label>
                        <div className="grid grid-cols-3 gap-2 landscape:h-auto landscape:grid-cols-3 landscape:grid-rows-1 landscape:gap-1">
                            <button onClick={() => setExportConfig({...exportConfig, format: 'text'})} onMouseEnter={() => sounds.hover()} className={`flex flex-col items-center justify-center space-y-1 py-2 md:py-3 landscape:py-1 rounded-sm border-2 transition-all ${exportConfig.format === 'text' ? 'border-emerald-500 bg-emerald-500/10 text-white shadow-lg shadow-emerald-900/20' : 'border-slate-800 bg-slate-900/50 text-slate-500 hover:border-slate-600'}`}><i className="fa-solid fa-file-lines text-sm"></i><span className="text-[9px] font-black uppercase">Text File</span></button>
                            <button onClick={() => setExportConfig({...exportConfig, format: 'jpg'})} onMouseEnter={() => sounds.hover()} className={`flex flex-col items-center justify-center space-y-1 py-2 md:py-3 landscape:py-1 rounded-sm border-2 transition-all ${exportConfig.format === 'jpg' ? 'border-purple-500 bg-purple-500/10 text-white shadow-lg shadow-purple-900/20' : 'border-slate-800 bg-slate-900/50 text-slate-500 hover:border-slate-600'}`}><i className="fa-solid fa-image text-sm"></i><span className="text-[9px] font-black uppercase">JPG Image</span></button>
                            <button onClick={() => setExportConfig({...exportConfig, format: 'json'})} onMouseEnter={() => sounds.hover()} className={`flex flex-col items-center justify-center space-y-1 py-2 md:py-3 landscape:py-1 rounded-sm border-2 transition-all ${exportConfig.format === 'json' ? 'border-amber-500 bg-amber-500/10 text-white shadow-lg shadow-amber-900/20' : 'border-slate-800 bg-slate-900/50 text-slate-500 hover:border-slate-600'}`}><i className="fa-solid fa-file-code text-sm"></i><span className="text-[9px] font-black uppercase">Project Backup</span></button>
                        </div>
                    </div>
                    <button onClick={handleGenerateExport} onMouseEnter={() => sounds.hover()} className="w-full py-3 md:py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-sm text-xs md:text-sm font-black uppercase tracking-[0.2em] shadow-xl shadow-emerald-900/30 transition-all active:scale-[0.98] flex items-center justify-center space-x-3 shrink-0 landscape:h-8 landscape:py-0"><span>Do It</span><i className="fa-solid fa-bolt"></i></button>
                </div>
            </div>
        </motion.div>
    );

    return (
        <div className="flex flex-col h-full w-full bg-[#020617] text-white">
            <div className="h-10 bg-[#0a1120] border-b border-slate-800 grid grid-cols-5 gap-1 px-1 shrink-0 shadow-sm z-20 items-center overflow-x-auto no-scrollbar">
                {[
                    { id: 'roster', label: 'Source', color: 'bg-cyan-700' },
                    { id: 'teamA', label: 'Team A', color: 'bg-blue-700' },
                    { id: 'teamB', label: 'Team B', color: 'bg-red-700' },
                    { id: 'result', label: 'Result', icon: 'fa-square-check', color: 'bg-purple-700' },
                    { id: 'export', label: 'Export', icon: 'fa-file-export', color: 'bg-emerald-700' }
                ].map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setView(tab.id as any)}
                        onMouseEnter={() => sounds.hover()}
                        className={`relative w-full h-7 rounded-sm text-[9px] font-black uppercase tracking-widest transition-all whitespace-nowrap flex items-center justify-center gap-1 z-10 ${view === tab.id ? 'text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}
                    >
                        {view === tab.id && (
                            <motion.div
                                layoutId="activeViewTab"
                                className={`absolute inset-0 rounded-sm -z-10 ${tab.color}`}
                                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                            />
                        )}
                        {tab.icon && <i className={`fa-solid ${tab.icon} hidden md:inline`}></i>}
                        {tab.label}
                    </button>
                ))}
            </div>
            
            <AnimatePresence mode="wait">
                {view === 'roster' ? (
                    <React.Fragment key="roster">{renderRoster()}</React.Fragment>
                ) : view === 'result' ? (
                    <React.Fragment key="result">{renderResultView()}</React.Fragment>
                ) : view === 'export' ? (
                    <React.Fragment key="export">{renderExportView()}</React.Fragment>
                ) : (
                    <React.Fragment key="planning">{renderPlanning()}</React.Fragment>
                )}
            </AnimatePresence>

            {confirmModal.isOpen && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fadeIn" onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}>
                    <div className="bg-[#0a1120] border border-slate-700 rounded-md w-full max-w-sm p-6 shadow-2xl transform transition-all scale-100" onClick={e => e.stopPropagation()}>
                        <div className="w-12 h-12 bg-amber-900/30 rounded-full flex items-center justify-center mx-auto mb-4 border border-amber-500/50 text-amber-500">
                            <i className="fa-solid fa-triangle-exclamation text-xl"></i>
                        </div>
                        <h3 className="text-lg font-black text-white text-center uppercase tracking-widest mb-2">Confirm Action</h3>
                        <p className="text-xs text-slate-400 text-center font-bold mb-6 leading-relaxed">{confirmModal.message}</p>
                        <div className="flex gap-3">
                            <button onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))} className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-sm text-[10px] font-black uppercase tracking-widest transition-all">Cancel</button>
                            <button onClick={confirmModal.onConfirm} className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white rounded-sm text-[10px] font-black uppercase tracking-widest shadow-lg transition-all">Confirm</button>
                        </div>
                    </div>
                </div>
            )}

            {historyModal.isOpen && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fadeIn" onClick={() => setHistoryModal(prev => ({ ...prev, isOpen: false }))}>
                    <div className="bg-[#0a1120] border border-slate-700 rounded-md w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl transform transition-all scale-100" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-center p-4 border-b border-slate-800">
                            <h3 className="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2">
                                <i className="fa-solid fa-clock-rotate-left text-purple-500"></i>
                                History: {selectedAlliance} (Server {selectedServer})
                            </h3>
                            <button onClick={() => setHistoryModal(prev => ({ ...prev, isOpen: false }))} className="text-slate-500 hover:text-white transition-colors">
                                <i className="fa-solid fa-xmark text-xl"></i>
                            </button>
                        </div>
                        <div className="p-4 overflow-y-auto custom-scrollbar flex-1">
                            {historyModal.loading ? (
                                <div className="flex justify-center items-center h-32">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500"></div>
                                </div>
                            ) : historyModal.data.length === 0 ? (
                                <div className="text-center text-slate-500 italic py-8 text-xs">No history found for this alliance.</div>
                            ) : (
                                <div className="space-y-4">
                                    {Object.entries(
                                        historyModal.data.reduce((acc: any, curr: any) => {
                                            const date = new Date(curr.date).toLocaleDateString();
                                            if (!acc[date]) acc[date] = [];
                                            acc[date].push(curr.name);
                                            return acc;
                                        }, {})
                                    ).sort((a: any, b: any) => new Date(b[0]).getTime() - new Date(a[0]).getTime()).map(([date, names]: any) => (
                                        <div key={date} className="bg-slate-900/50 border border-slate-800 rounded-sm p-3">
                                            <h4 className="text-xs font-black text-purple-400 mb-2 border-b border-slate-800 pb-1">{date}</h4>
                                            <div className="flex flex-wrap gap-1.5">
                                                {names.map((name: string, i: number) => (
                                                    <span key={i} className="px-2 py-0.5 bg-red-900/20 border border-red-900/50 text-red-400 rounded text-[10px] font-bold">
                                                        {name}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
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

export default DSManagerTool;
