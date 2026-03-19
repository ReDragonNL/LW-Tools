
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { PlayerData, ToolProps } from '../types/types';
import { generateId } from '../contexts/utils/gridUtils';
import { useAuth } from '../contexts/AuthContext';

const DB_KEY = 'cloud_database_v8_stable';
const LOGS_KEY = 'cloud_logs_v8_stable';
// Duplicate constant to ensure standalone functionality
const CLOUD_URL_KEY = 'Data_Hub_cloud_url_v2';
const DEFAULT_CLOUD_URL = 'https://script.google.com/macros/s/AKfycbyHTxvgE8ETtevpy_B8z88dH3FO8AsNbZLf3a1kRg4TP9sKa21TjAvVh7CJUCRo-VvM/exec';
const DS_CLOUD_URL = 'https://script.google.com/macros/s/AKfycbypZL4Uj5p-TbBRfKKUg0v27I88TlH6u7znJ1r9dQpljtpU1mSCELQwcM3_-QMYbkU3/exec';

const TIPS = [
    "Tip: Overlap screenshots! Ensure the bottom row of one image appears at the top of the next.",
    "Tip: When recording video, scroll slowly and consistently without pausing.",
    "Tip: Avoid system notifications or volume bars covering the leaderboard names.",
    "Tip: Ensure 'Rank', 'Name', and 'Power' columns are clearly visible.",
    "Tip: Verify the 'Server' column is populated correctly before syncing."
];

// Helper to parse text lines (simple CSV/TSV)
const parseTextData = (text: string): PlayerData[] => {
    const lines = text.trim().split('\n');
    const data: PlayerData[] = [];
    
    const separator = text.includes('\t') ? '\t' : ',';

    for (const line of lines) {
        if (!line.trim()) continue;
        const parts = line.split(separator).map(p => p.trim().replace(/^"|"$/g, ''));
        
        let rank = '0', name = 'Unknown', alliance = 'N/A', power = 0, server = 'Unknown';

        if (parts.length >= 4) {
             rank = parts[0] || '0';
             name = parts[1] || 'Unknown';
             alliance = parts[2] || 'N/A';
             const powerStr = parts[3]?.replace(/,/g, '') || '0';
             power = parseInt(powerStr) || 0;
             server = parts[4] || 'Unknown';
        } else if (parts.length === 2) {
             name = parts[0];
             const powerStr = parts[1]?.replace(/,/g, '') || '0';
             power = parseInt(powerStr) || 0;
        }

        if (power > 0) {
            data.push({
                id: generateId(),
                rank,
                name,
                alliance,
                power,
                originalPower: power,
                server,
                lastUpdated: new Date().toISOString()
            });
        }
    }
    return data;
};

const DataExtractorTool: React.FC<ToolProps> = ({ navigateTo }) => {
    const { currentUser, login } = useAuth();
    const isAdmin = currentUser?.role === 'Admin';
    
    const [mode, setMode] = useState<'media' | 'text'>('media');
    const [extractedData, setExtractedData] = useState<PlayerData[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [progress, setProgress] = useState({ percent: 0, message: '' });
    const [error, setError] = useState<string | null>(null); // Keep for internal logic if needed, but mainly use notification
    const [notification, setNotification] = useState<{ type: 'error' | 'success' | 'info', message: string } | null>(null);
    const [currentTipIndex, setCurrentTipIndex] = useState(0);
    const [pasteInput, setPasteInput] = useState('');

    // Auto-dismiss notification
    useEffect(() => {
        if (notification) {
            const timer = setTimeout(() => setNotification(null), 5000);
            return () => clearTimeout(timer);
        }
    }, [notification]);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [bulkAlliance, setBulkAlliance] = useState('');
    const [bulkServer, setBulkServer] = useState('');

    // Login Modal
    const [isLoginOpen, setIsLoginOpen] = useState(false);
    const [loginUser, setLoginUser] = useState('');
    const [loginPass, setLoginPass] = useState('');

    // Sync Confirmation Modal
    const [syncModalOpen, setSyncModalOpen] = useState(false);
    const [syncDestination, setSyncDestination] = useState<'datahub' | 'dsmanager' | null>(null);

    // CSV Import
    const csvInputRef = useRef<HTMLInputElement>(null);

    const handleCSVImport = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target?.result as string;
            const data = parseTextData(text);
            if (data.length > 0) {
                if (extractedData.length > 0) {
                    setPendingData(data);
                    setMergeModalOpen(true);
                } else {
                    setExtractedData(data);
                }
            } else {
                setNotification({ type: 'error', message: "No valid data found in CSV." });
            }
        };
        reader.readAsText(file);
        e.target.value = ''; // Reset input
    };

    // Stop Processing State
    const abortControllerRef = useRef<AbortController | null>(null);

    // Merge/Deduplicate State
    const [mergeModalOpen, setMergeModalOpen] = useState(false);
    const [pendingData, setPendingData] = useState<PlayerData[]>([]);
    const [showAllModes, setShowAllModes] = useState(false);

    // Sorting State
    const [sortConfig, setSortConfig] = useState<{ key: keyof PlayerData; direction: 'asc' | 'desc' } | null>(null);

    const handleSort = (key: keyof PlayerData) => {
        let direction: 'asc' | 'desc' = 'asc';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const sortedData = useMemo(() => {
        if (!sortConfig) return extractedData;
        return [...extractedData].sort((a, b) => {
            if (a[sortConfig.key] < b[sortConfig.key]) {
                return sortConfig.direction === 'asc' ? -1 : 1;
            }
            if (a[sortConfig.key] > b[sortConfig.key]) {
                return sortConfig.direction === 'asc' ? 1 : -1;
            }
            return 0;
        });
    }, [extractedData, sortConfig]);

    useEffect(() => {
        let interval: any;
        if (isLoading) {
            interval = setInterval(() => {
                setCurrentTipIndex(prev => (prev + 1) % TIPS.length);
            }, 8000);
        }
        return () => clearInterval(interval);
    }, [isLoading]);

    const stopProcessing = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
        }
        setIsLoading(false);
        setProgress({ percent: 0, message: '' });
        setNotification({ type: 'info', message: "Processing stopped by user." });
    };

    const addLogEntry = (message: string) => {
        if (!isAdmin) return;
        const newLog = {
          id: generateId(),
          message: `${message} by ${currentUser?.name || 'System'}.`,
          timestamp: new Date().toISOString()
        };
        let currentLogs = [];
        try {
            currentLogs = JSON.parse(localStorage.getItem(LOGS_KEY) || '[]');
        } catch (e) {
            currentLogs = [];
        }
        const updatedLogs = [newLog, ...currentLogs].slice(0, 100);
        localStorage.setItem(LOGS_KEY, JSON.stringify(updatedLogs));
        window.dispatchEvent(new StorageEvent('storage', { key: LOGS_KEY, newValue: JSON.stringify(updatedLogs) }));
    };

    const getActiveUrl = () => {
        const stored = localStorage.getItem(CLOUD_URL_KEY);
        return stored && stored.trim() !== '' ? stored : DEFAULT_CLOUD_URL;
    };

    const sendToCloud = async (action: string, payload: any, targetUrl?: string) => {
        const currentUrl = targetUrl || getActiveUrl();
        if (!currentUrl) throw new Error("No URL configured for sync.");
        const body = JSON.stringify({ action, ...payload });
        const res = await fetch(currentUrl, {
            method: 'POST',
            redirect: 'follow',
            headers: { 'Content-Type': 'text/plain' },
            body: body
        });
        if (!res.ok) throw new Error(`Action ${action} failed.`);
    };

    const handleSmartSyncClick = () => {
        if (extractedData.length === 0) return;
        if (!isAdmin) {
            setIsLoginOpen(true);
            return;
        }
        setSyncDestination(null); // Reset destination
        setSyncModalOpen(true);
    };

    const executeSmartSync = async () => {
        if (!syncDestination) return;
        
        setSyncModalOpen(false);
        setIsLoading(true);
        const destName = syncDestination === 'datahub' ? 'Data Hub' : 'DS Manager';
        setProgress({ percent: 10, message: `Initiating sync to ${destName}...` });

        const targetUrl = syncDestination === 'datahub' ? getActiveUrl() : DS_CLOUD_URL;

        try {
            // Group Extracted Data by Server
            const extractedByServer: Record<string, PlayerData[]> = {};
            extractedData.forEach(p => {
                const s = String(p.server || 'Unknown').trim();
                if (!extractedByServer[s]) extractedByServer[s] = [];
                extractedByServer[s].push(p);
            });

            const servers = Object.keys(extractedByServer);
            let processedServers = 0;

            for (const server of servers) {
                const serverNewData = extractedByServer[server];
                
                // Validation for DS Manager: Single Alliance per Server
                if (syncDestination === 'dsmanager') {
                    const uniqueAlliances = Array.from(new Set(serverNewData.map(p => p.alliance?.trim()).filter(Boolean)));
                    if (uniqueAlliances.length > 1) {
                        throw new Error(`DS Manager sync requires data from a single alliance per server. Server '${server}' has multiple: ${uniqueAlliances.join(', ')}.`);
                    }
                    if (uniqueAlliances.length === 0) {
                         throw new Error(`No alliance found for Server '${server}'. DS Manager sync requires an alliance.`);
                    }
                }

                setProgress({ 
                    percent: 10 + (processedServers / servers.length) * 80, 
                    message: `Syncing Server ${server} to ${destName}...` 
                });

                if (syncDestination === 'dsmanager') {
                    // DS Manager: Bulk Sync (Update existing, Add new)
                    const bulkPayload = serverNewData.map(p => ({
                        rank: p.rank,
                        name: String(p.name).trim(),
                        alliance: String(p.alliance).trim(),
                        thp: p.power, // Script expects 'thp'
                        server: String(p.server).trim()
                    }));
                    
                    await sendToCloud('bulk_sync_members', { members: bulkPayload }, targetUrl);
                    addLogEntry(`synced (merged) ${bulkPayload.length} members for Server '${server}' in DS Manager`);
                } else {
                    // Data Hub: Overwrite Server Level
                    await sendToCloud('delete_server', { server }, targetUrl);
                    addLogEntry(`overwrote Server '${server}' in Data Hub`);

                    // Data Hub: Sequential Add (Script doesn't support bulk)
                    const runConcurrent = async <T,>(items: T[], fn: (item: T) => Promise<void>, limit: number) => {
                        const results = [];
                        const executing = new Set();
                        for (const item of items) {
                            const p = fn(item).then(() => executing.delete(p));
                            results.push(p);
                            executing.add(p);
                            if (executing.size >= limit) {
                                await Promise.race(executing);
                            }
                        }
                        return Promise.all(results);
                    };

                    await runConcurrent(serverNewData, async (p) => {
                        await sendToCloud('add', { 
                            rank: p.rank, 
                            name: String(p.name).trim(), 
                            alliance: String(p.alliance).trim(), 
                            power: p.power, 
                            server: String(p.server).trim() 
                        }, targetUrl);
                        // Add delay to prevent rate limits
                        await new Promise(resolve => setTimeout(resolve, 200));
                    }, 1);
                }
                
                processedServers++;
            }

            setProgress({ percent: 100, message: 'Sync Complete!' });
            setNotification({ type: 'success', message: `Sync Successful. The ${destName} has been updated.` });
            setExtractedData([]); // Clear after success
            setSyncDestination(null);

        } catch (e: any) {
            console.error(e);
            setNotification({ type: 'error', message: "Sync failed: " + e.message });
        } finally {
            setIsLoading(false);
        }
    };

    // --- GENAI & UI LOGIC ---

    const processBatch = async (ai: GoogleGenAI, frames: string[]): Promise<any[]> => {
        const imageParts = frames.map(data => ({ inlineData: { mimeType: 'image/jpeg', data } }));
        const prompt = `Analyze this leaderboard screenshot and extract EVERY single player row visible.
Output JSON array: [{ rank, name, alliance, power, server }].
STRICT REQUIREMENTS:
1. Extract ALL rows, including those cut off at the very top or bottom.
2. Maintain exact special characters in names (e.g. "Mɛɛlo", "SpeedFl*w").
3. Do not omit any data.
4. If a value is missing/obscured, use "Unknown" or 0.`;
        const responseSchema = {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    rank: { type: Type.STRING },
                    name: { type: Type.STRING },
                    alliance: { type: Type.STRING },
                    power: { type: Type.NUMBER },
                    server: { type: Type.STRING },
                },
                required: ["name", "power"],
            },
        };

        let response;
        let retries = 0;
        const maxRetries = 3;
        while (true) {
            try {
                response = await ai.models.generateContent({
                    model: 'gemini-3-flash-preview',
                    contents: { parts: [{ text: prompt }, ...imageParts] },
                    config: { 
                        responseMimeType: "application/json", 
                        responseSchema: responseSchema, 
                        temperature: 0.1,
                        maxOutputTokens: 8192
                    }
                });
                break;
            } catch (e: any) {
                const isRateLimit = e?.status === 'RESOURCE_EXHAUSTED' || e?.status === 429 || (e?.message && e.message.includes('429')) || (e?.error?.code === 429);
                if (isRateLimit) {
                    throw new Error("Daily API limit reached. Please try again tomorrow.");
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
        
        try {
            let text = response.text || '';
            text = text.trim();
            if (!text) return [];
            
            // Remove markdown formatting if present
            if (text.startsWith('```json')) {
                text = text.replace(/^```json\n/, '').replace(/\n```$/, '');
            } else if (text.startsWith('```')) {
                text = text.replace(/^```\n/, '').replace(/\n```$/, '');
            }
            
            // Basic attempt to fix truncated JSON array
            if (text.startsWith('[') && !text.endsWith(']')) {
                const lastBrace = text.lastIndexOf('}');
                if (lastBrace !== -1) {
                    text = text.substring(0, lastBrace + 1) + ']';
                } else {
                    text = '[]';
                }
            }
            
            return JSON.parse(text);
        } catch (e) {
            console.error("JSON Parse Error:", e);
            return [];
        }
    };

    const handleFileProcessing = async (files: FileList) => {
        if (!files || files.length === 0) return;
        
        if (files.length > 50) {
            setNotification({ type: 'error', message: "Limit exceeded: Please upload a maximum of 50 files at a time." });
            return;
        }

        abortControllerRef.current = new AbortController();
        const signal = abortControllerRef.current.signal;

        setIsLoading(true);
        setError(null);
        
        try {
            const apiKey = process.env.GEMINI_API_KEY;
            if (!apiKey) throw new Error("Intelligence link severed: API Key missing.");

            const ai = new GoogleGenAI({ apiKey });
            let allFrames: string[] = [];
            
            for (let i = 0; i < files.length; i++) {
                if (signal.aborted) throw new Error("Processing stopped by user.");
                const file = files[i];
                if (file.type.startsWith('image/')) {
                    const dataUrl = await new Promise<string>((resolve) => {
                        const reader = new FileReader();
                        reader.onload = (e) => resolve(e.target?.result as string);
                        reader.readAsDataURL(file);
                    });
                    const base64 = dataUrl.split(',')[1];
                    allFrames.push(base64);
                } else if (file.type.startsWith('video/')) {
                    setProgress({ percent: 5, message: 'Extracting frames from video...' });
                    const video = document.createElement('video');
                    video.src = URL.createObjectURL(file);
                    video.muted = true;
                    video.playsInline = true;
                    await new Promise((resolve) => {
                        video.onloadeddata = resolve;
                    });
                    const canvas = document.createElement('canvas');
                    const ctx = canvas.getContext('2d');
                    canvas.width = video.videoWidth;
                    canvas.height = video.videoHeight;
                    
                    const duration = video.duration;
                    const frameRate = 1; // 1 frame per second
                    for (let t = 0; t < duration; t += 1 / frameRate) {
                        if (signal.aborted) throw new Error("Processing stopped by user.");
                        video.currentTime = t;
                        await new Promise((resolve) => {
                            video.onseeked = resolve;
                        });
                        ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
                        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
                        allFrames.push(dataUrl.split(',')[1]);
                    }
                    URL.revokeObjectURL(video.src);
                }
            }

            if (allFrames.length === 0) throw new Error("No valid image frames found.");

            setProgress({ percent: 10, message: 'Analyzing strategic data...' });
            
            // Batch size 1 ensures the AI focuses entirely on a single image
            const batchSize = 1;
            const concurrencyLimit = 10; // Process 10 images concurrently to maintain speed
            let results: any[] = [];
            
            const batches = [];
            for (let i = 0; i < allFrames.length; i += batchSize) {
                batches.push(allFrames.slice(i, i + batchSize));
            }

            const runBatches = async () => {
                const executing = new Set();
                let completed = 0;

                for (const batch of batches) {
                    if (signal.aborted) throw new Error("Processing stopped by user.");
                    
                    const p = processBatch(ai, batch).then(res => {
                        executing.delete(p);
                        completed++;
                        const progress = Math.round((completed / batches.length) * 80) + 10;
                        setProgress({ percent: progress, message: `Analyzing sector ${completed}/${batches.length}...` });
                        return res;
                    });
                    
                    executing.add(p);
                    results.push(p); // Store promise to await later

                    if (executing.size >= concurrencyLimit) {
                        await Promise.race(executing);
                    }
                }
                return Promise.all(results);
            };

            const batchResults = await runBatches();
            results = batchResults.flat();

            if (signal.aborted) throw new Error("Processing stopped by user.");

            setProgress({ percent: 100, message: 'Processing complete.' });

            const formattedData: PlayerData[] = results.map(item => {
                const pwr = typeof item.power === 'number' ? item.power : parseInt(item.power?.toString().replace(/,/g, '') || '0');
                return {
                    id: generateId(),
                    rank: item.rank || '0',
                    name: String(item.name || 'Unknown'),
                    alliance: String(item.alliance || 'N/A'),
                    power: pwr,
                    originalPower: pwr,
                    server: String(item.server || 'Unknown'),
                    lastUpdated: new Date().toISOString()
                };
            });

            if (extractedData.length > 0) {
                setPendingData(formattedData);
                setMergeModalOpen(true);
            } else {
                setExtractedData(formattedData);
            }

        } catch (err: any) {
            if (err.message !== "Processing stopped by user.") {
                setNotification({ type: 'error', message: err.message || "Extraction failed." });
            }
        } finally {
            setIsLoading(false);
            abortControllerRef.current = null;
        }
    };

    const handleTextProcessing = () => {
        if (!pasteInput.trim()) {
            setNotification({ type: 'error', message: "Input field is empty." });
            return;
        }
        setIsLoading(true);
        setError(null);
        try {
            const data = parseTextData(pasteInput);
            if (data.length === 0) throw new Error("No valid data found in text.");
            
            if (extractedData.length > 0) {
                setPendingData(data);
                setMergeModalOpen(true);
            } else {
                setExtractedData(data);
            }
            setPasteInput('');
        } catch (err: any) {
            setNotification({ type: 'error', message: err.message });
        } finally {
            setIsLoading(false);
        }
    };

    const handleDataChange = (id: string, field: keyof PlayerData, value: string | number) => {
        setExtractedData(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p));
    };

    const toggleSelect = (id: string) => {
        setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    };

    const toggleSelectAll = () => {
        if (selectedIds.length === extractedData.length) setSelectedIds([]);
        else setSelectedIds(extractedData.map(p => p.id));
    };

    const handleBulkApply = () => {
        if (selectedIds.length === 0) return;
        setExtractedData(prev => prev.map(p => {
            if (selectedIds.includes(p.id)) {
                return {
                    ...p,
                    alliance: bulkAlliance || p.alliance,
                    server: bulkServer || p.server
                };
            }
            return p;
        }));
        setSelectedIds([]);
        setBulkAlliance('');
        setBulkServer('');
    };

    // Delete Confirmation State
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<{ type: 'single' | 'bulk', id?: string } | null>(null);

    const handleDelete = (id: string) => {
        setDeleteTarget({ type: 'single', id });
        setDeleteModalOpen(true);
    };

    const handleBulkDelete = () => {
        if (selectedIds.length === 0) return;
        setDeleteTarget({ type: 'bulk' });
        setDeleteModalOpen(true);
    };

    const confirmDelete = () => {
        if (!deleteTarget) return;

        if (deleteTarget.type === 'single' && deleteTarget.id) {
            setExtractedData(prev => prev.filter(p => p.id !== deleteTarget.id));
            setSelectedIds(prev => prev.filter(sid => sid !== deleteTarget.id));
        } else if (deleteTarget.type === 'bulk') {
            setExtractedData(prev => prev.filter(p => !selectedIds.includes(p.id)));
            setSelectedIds([]);
        }
        setDeleteModalOpen(false);
        setDeleteTarget(null);
    };

    const handleAutoRank = () => {
        if (extractedData.length === 0) return;
        
        // Sort by power descending
        const sorted = [...extractedData].sort((a, b) => b.power - a.power);
        
        // Re-assign ranks
        const ranked = sorted.map((p, index) => ({
            ...p,
            rank: (index + 1).toString()
        }));
        
        setExtractedData(ranked);
    };

    const handleDownloadCSV = () => {
        const csvContent = "Rank,Name,Alliance,Power,Server\n" + 
            extractedData.map(p => `${p.rank},${p.name},${p.alliance},"${p.power}",${p.server}`).join("\n");
        // Add BOM for Excel compatibility
        const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        if (link.download !== undefined) {
            const url = URL.createObjectURL(blob);
            link.setAttribute("href", url);
            link.setAttribute("download", `Extracted_Data_${new Date().toISOString().split('T')[0]}.csv`);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    };

    const handleMerge = (strategy: 'append' | 'replace' | 'deduplicate') => {
        if (strategy === 'replace') {
            setExtractedData(pendingData);
        } else if (strategy === 'append') {
            setExtractedData(prev => [...prev, ...pendingData]);
        } else if (strategy === 'deduplicate') {
            setExtractedData(prev => {
                // Deduplicate based on Name only (case-insensitive)
                const existingNames = new Set(prev.map(p => p.name.toLowerCase().trim()));
                const uniqueNew = pendingData.filter(p => !existingNames.has(p.name.toLowerCase().trim()));
                return [...prev, ...uniqueNew];
            });
        }
        setMergeModalOpen(false);
        setPendingData([]);
    };

    const handleLogin = (e: React.FormEvent) => {
        e.preventDefault();
        if (login(loginUser, loginPass)) {
            setIsLoginOpen(false);
            setLoginUser('');
            setLoginPass('');
        } else {
            alert('Invalid credentials');
        }
    };

    return (
        <div className="flex flex-col h-full w-full bg-[#020617] text-white p-2 md:p-4 overflow-hidden relative">
            {/* Notification Toast */}
            {notification && (
                <div className={`absolute bottom-4 right-4 z-[100] px-4 py-3 max-w-[300px] rounded-sm shadow-2xl border flex items-center gap-3 animate-slideInRight ${
                    notification.type === 'error' ? 'bg-red-900/90 border-red-500 text-white' : 
                    notification.type === 'success' ? 'bg-emerald-900/90 border-emerald-500 text-white' : 
                    'bg-slate-800/90 border-slate-500 text-white'
                }`}>
                    <i className={`fa-solid ${
                        notification.type === 'error' ? 'fa-circle-exclamation' : 
                        notification.type === 'success' ? 'fa-circle-check' : 
                        'fa-circle-info'
                    } text-lg shrink-0`}></i>
                    <span className="text-xs font-bold uppercase tracking-wide leading-tight break-words">{notification.message}</span>
                    <button onClick={() => setNotification(null)} className="ml-auto hover:opacity-70 shrink-0"><i className="fa-solid fa-xmark"></i></button>
                </div>
            )}

            <div className="flex-1 flex flex-col landscape:flex-row md:flex-row gap-2 md:gap-4 overflow-hidden w-full min-h-0">
                
                {/* Left Column: Controls & Input */}
                <div className={`w-full landscape:w-1/3 md:w-1/3 flex flex-col gap-2 shrink-0 ${extractedData.length > 0 && !showAllModes && !isLoading ? 'min-h-0' : 'min-h-[180px] landscape:min-h-0 md:min-h-0'}`}>
                    {/* Mode Toggle */}
                    {!isLoading && (
                    <div className="flex items-center justify-start shrink-0 z-10">
                        <div className="flex bg-slate-900 p-1 rounded-sm shadow-lg border border-slate-800">
                            {(showAllModes || !(mode === 'text' && (extractedData.length > 0 || isLoading))) && (
                                <button onClick={() => setMode('media')} className={`px-4 py-1.5 rounded-sm text-[10px] font-bold uppercase transition-all ${mode === 'media' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}>Media Upload</button>
                            )}
                            {(showAllModes || !(mode === 'media' && (extractedData.length > 0 || isLoading))) && (
                                <button onClick={() => setMode('text')} className={`px-4 py-1.5 rounded-sm text-[10px] font-bold uppercase transition-all ${mode === 'text' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}>Text Parse</button>
                            )}
                        </div>
                        {(showAllModes || extractedData.length === 0) && (
                            <>
                                <input type="file" ref={csvInputRef} accept=".csv" className="hidden" onChange={handleCSVImport} />
                                <button onClick={() => csvInputRef.current?.click()} className="ml-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-sm text-[10px] font-bold uppercase transition-all border border-slate-700 shadow-lg flex items-center h-[34px]">
                                    <i className="fa-solid fa-file-csv mr-1.5"></i> CSV
                                </button>
                            </>
                        )}
                        {extractedData.length > 0 && !isLoading && !showAllModes && (
                            <button onClick={() => setShowAllModes(true)} className="ml-2 text-[10px] font-bold text-slate-400 hover:text-white uppercase transition-colors">
                                <i className="fa-solid fa-plus mr-1"></i> Add More
                            </button>
                        )}
                    </div>
                    )}

                    {/* Input Area */}
                    {(extractedData.length === 0 || showAllModes || isLoading) && (
                        <div className="flex-1 flex flex-col min-h-0 bg-[#0a1120] border border-slate-800 rounded-md relative overflow-hidden group shadow-xl">
                        {mode === 'media' ? (
                            <>
                                <input 
                                    type="file" 
                                    multiple 
                                    accept="image/*,video/*" 
                                    onChange={(e) => e.target.files && handleFileProcessing(e.target.files)}
                                    className="absolute inset-0 w-full h-full opacity-0 z-10 cursor-pointer"
                                />
                                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none group-hover:scale-105 transition-transform duration-500">
                                    <div className="w-12 h-12 bg-slate-800 rounded-full flex items-center justify-center mb-4 group-hover:bg-emerald-900/30 transition-colors shadow-xl border border-slate-700">
                                        <i className="fa-solid fa-cloud-arrow-up text-xl text-slate-500 group-hover:text-emerald-400"></i>
                                    </div>
                                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1 group-hover:text-white transition-colors">Drop Intelligence Here</h3>
                                    <p className="text-[9px] text-slate-600 font-bold uppercase tracking-wider">Max 50 Files per Upload</p>
                                </div>
                            </>
                        ) : (
                            <div className="flex flex-col h-full">
                                <textarea 
                                    value={pasteInput}
                                    onChange={(e) => setPasteInput(e.target.value)}
                                    className="flex-1 bg-transparent border-none outline-none text-xs font-mono text-slate-300 resize-none p-4 placeholder-slate-600"
                                    placeholder="Paste CSV or raw text data here (Rank, Name, Alliance, Power, Server)..."
                                />
                                <div className="p-2 border-t border-slate-800 bg-slate-900/30">
                                    <button onClick={handleTextProcessing} className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-sm text-[10px] font-black uppercase tracking-widest shadow-lg transition-all active:scale-[0.98]">
                                        Process Text Data
                                    </button>
                                </div>
                            </div>
                        )}
                        
                        {isLoading && (
                            <div className={`absolute inset-0 bg-black/90 backdrop-blur-sm z-20 flex flex-col items-center justify-center p-2 text-center ${progress.message.toLowerCase().includes('sync') ? 'overflow-hidden' : 'overflow-y-auto'}`}>
                                {progress.message.toLowerCase().includes('sync') ? (
                                    // Compact Sync View
                                    <>
                                        <div className="relative w-4 h-4 mb-2 shrink-0">
                                            <div className="absolute inset-0 border border-emerald-500/30 rounded-full"></div>
                                            <div className="absolute inset-1 border border-emerald-500/20 rounded-full"></div>
                                            <div className="absolute inset-0 rounded-full border-t-2 border-emerald-400 animate-spin" style={{ animationDuration: '2s' }}></div>
                                            <div className="absolute inset-0 flex items-center justify-center">
                                                <i className="fa-solid fa-satellite-dish text-emerald-500 text-[10px] animate-pulse"></i>
                                            </div>
                                        </div>
                                        <h4 className="text-[10px] font-black text-white uppercase tracking-widest mb-1 animate-pulse leading-tight max-w-[90%]">{progress.message || 'Processing...'}</h4>
                                        <div className="w-full max-w-[100px] h-0.5 bg-slate-800 rounded-full overflow-hidden mb-2 shrink-0">
                                            <div className="h-full bg-emerald-500 transition-all duration-300" style={{ width: `${progress.percent || 100}%` }}></div>
                                        </div>
                                        <button onClick={stopProcessing} className="mt-1 px-3 py-1 bg-red-900/50 hover:bg-red-900 border border-red-700 text-red-200 rounded text-[9px] font-black uppercase tracking-widest transition-all">
                                            Stop
                                        </button>
                                    </>
                                ) : (
                                    // Large Analysis View
                                    <>
                                        <div className="relative w-12 h-12 landscape:w-8 landscape:h-8 mb-3 landscape:mb-1 shrink-0">
                                            <div className="absolute inset-0 border border-emerald-500/30 rounded-full"></div>
                                            <div className="absolute inset-2 border border-emerald-500/20 rounded-full"></div>
                                            <div className="absolute inset-4 border border-emerald-500/10 rounded-full"></div>
                                            <div className="absolute inset-0 rounded-full border-t-2 border-emerald-400 animate-spin" style={{ animationDuration: '2s' }}></div>
                                            <div className="absolute inset-0 flex items-center justify-center">
                                                <i className="fa-solid fa-satellite-dish text-emerald-500 text-lg landscape:text-sm animate-pulse"></i>
                                            </div>
                                        </div>
                                        <h4 className="text-xs landscape:text-[10px] font-black text-white uppercase tracking-widest mb-3 landscape:mb-1 animate-pulse px-2">{progress.message || 'Processing...'}</h4>
                                        <div className="w-full max-w-[200px] h-1.5 bg-slate-800 rounded-full overflow-hidden mb-3 landscape:mb-1 shrink-0">
                                            <div className="h-full bg-emerald-500 transition-all duration-300" style={{ width: `${progress.percent || 100}%` }}></div>
                                        </div>
                                        <div className="flex flex-row items-center justify-between w-full max-w-[90%] gap-2 mb-3 landscape:mb-1 px-2">
                                            <p className="text-[8px] text-slate-500 font-bold uppercase tracking-widest animate-fadeIn leading-relaxed text-left flex-1 min-h-[2.5em] landscape:min-h-0 flex items-center">{TIPS[currentTipIndex]}</p>
                                            <button onClick={stopProcessing} className="px-3 py-1 bg-red-900/50 hover:bg-red-900 border border-red-700 text-red-200 rounded text-[9px] font-black uppercase tracking-widest transition-all shrink-0 whitespace-nowrap">
                                                Stop
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>
                        )}
                        </div>
                    )}

                    {/* Action Buttons */}
                    {extractedData.length > 0 && (
                        <div className="flex flex-row gap-2 shrink-0">
                            <button onClick={handleAutoRank} className="flex-1 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-sm text-[9px] font-black uppercase tracking-widest shadow-lg transition-all active:scale-[0.98]">
                                <i className="fa-solid fa-arrow-down-1-9 mr-1"></i> Auto Rank
                            </button>
                            <button onClick={handleDownloadCSV} className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-sm text-[9px] font-black uppercase tracking-widest shadow-lg transition-all active:scale-[0.98]">
                                <i className="fa-solid fa-download mr-1"></i> Download CSV
                            </button>
                            {isAdmin ? (
                                <button onClick={handleSmartSyncClick} className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-sm text-[9px] font-black uppercase tracking-widest shadow-lg shadow-emerald-900/30 transition-all active:scale-[0.98]">
                                    <i className="fa-solid fa-cloud-arrow-up mr-1"></i> Sync & Overwrite
                                </button>
                            ) : (
                                <button onClick={() => setIsLoginOpen(true)} className="flex-1 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-sm text-[9px] font-black uppercase tracking-widest border border-slate-600 transition-all active:scale-[0.98]">
                                    <i className="fa-solid fa-lock mr-1"></i> Login to Sync
                                </button>
                            )}
                        </div>
                    )}
                </div>

            {/* Results Area */}
            <div className="flex-[2] w-full landscape:w-2/3 md:w-2/3 flex flex-col min-h-0 bg-[#0a1120] border border-slate-800 rounded-md overflow-hidden shadow-xl">
                    <div className="p-2 border-b border-slate-800 bg-slate-900/50 flex flex-col gap-2 shrink-0">
                         <div className="flex justify-between items-center">
                             <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center"><i className="fa-solid fa-table-list mr-2"></i>Extracted Data Preview</h3>
                             <span className="text-[9px] font-bold text-emerald-500 bg-emerald-900/20 px-2 py-1 rounded">{extractedData.length} Records</span>
                         </div>
                         {extractedData.length > 0 && (
                             <div className="flex flex-wrap gap-2 items-center bg-blue-900/20 p-2 rounded-sm border border-blue-800/50 animate-fadeIn">
                                 {selectedIds.length > 0 ? (
                                     <span className="text-[10px] font-bold text-blue-300 uppercase whitespace-nowrap min-w-[70px]">
                                        {selectedIds.length} Selected
                                     </span>
                                 ) : (
                                     <button 
                                        onClick={toggleSelectAll} 
                                        className="text-[10px] font-bold text-blue-400 hover:text-blue-300 uppercase whitespace-nowrap min-w-[70px] bg-blue-900/30 px-2 py-1 rounded transition-colors"
                                     >
                                        SELECT ALL
                                     </button>
                                 )}
                                 <input value={bulkAlliance} onChange={e => setBulkAlliance(e.target.value)} placeholder="Set Alliance" className="flex-1 min-w-[60px] bg-[#050911] border border-slate-700 rounded px-2 py-1 text-[10px] text-white outline-none" />
                                 <input value={bulkServer} onChange={e => setBulkServer(e.target.value)} placeholder="Set Server" className="flex-1 min-w-[60px] bg-[#050911] border border-slate-700 rounded px-2 py-1 text-[10px] text-white outline-none" />
                                 <button onClick={handleBulkApply} disabled={selectedIds.length === 0} className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-500 text-white px-2 py-1 rounded text-[10px] font-bold uppercase transition-colors shrink-0">Apply</button>
                                 <button onClick={handleBulkDelete} disabled={selectedIds.length === 0} className="bg-red-900/50 hover:bg-red-900 disabled:bg-slate-700 disabled:text-slate-500 text-red-200 px-2 py-1 rounded text-[10px] font-bold uppercase transition-colors shrink-0 border border-red-800 disabled:border-transparent">
                                     <i className="fa-solid fa-trash"></i>
                                 </button>
                             </div>
                         )}
                    </div>
                    <div className="flex-1 overflow-auto custom-scrollbar bg-[#050911]">
                        {error ? (
                            <div className="h-full flex flex-col items-center justify-center text-center p-8">
                                <i className="fa-solid fa-circle-exclamation text-4xl text-red-500 mb-4"></i>
                                <p className="text-red-400 font-bold uppercase tracking-widest">{error}</p>
                            </div>
                        ) : extractedData.length > 0 ? (
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-[#0f172a] text-[9px] font-black text-slate-500 uppercase sticky top-0 shadow-md z-10">
                                    <tr>
                                        <th className="p-1 w-6 text-center"><input type="checkbox" checked={selectedIds.length === extractedData.length && extractedData.length > 0} onChange={toggleSelectAll} className="cursor-pointer" /></th>
                                        <th className="p-1 w-8 cursor-pointer hover:text-white transition-colors text-center" onClick={() => handleSort('rank')}>
                                            Rank {sortConfig?.key === 'rank' && <i className={`fa-solid fa-sort-${sortConfig.direction === 'asc' ? 'up' : 'down'} ml-1 text-blue-500`}></i>}
                                        </th>
                                        <th className="p-1 w-auto cursor-pointer hover:text-white transition-colors text-left" onClick={() => handleSort('name')}>
                                            Name {sortConfig?.key === 'name' && <i className={`fa-solid fa-sort-${sortConfig.direction === 'asc' ? 'up' : 'down'} ml-1 text-blue-500`}></i>}
                                        </th>
                                        <th className="p-1 w-12 cursor-pointer hover:text-white transition-colors text-center" onClick={() => handleSort('alliance')}>
                                            Alliance {sortConfig?.key === 'alliance' && <i className={`fa-solid fa-sort-${sortConfig.direction === 'asc' ? 'up' : 'down'} ml-1 text-blue-500`}></i>}
                                        </th>
                                        <th className="p-1 w-18 cursor-pointer hover:text-white transition-colors text-center" onClick={() => handleSort('power')}>
                                            Power {sortConfig?.key === 'power' && <i className={`fa-solid fa-sort-${sortConfig.direction === 'asc' ? 'up' : 'down'} ml-1 text-blue-500`}></i>}
                                        </th>
                                        <th className="p-1 w-10 cursor-pointer hover:text-white transition-colors text-center" onClick={() => handleSort('server')}>
                                            Server {sortConfig?.key === 'server' && <i className={`fa-solid fa-sort-${sortConfig.direction === 'asc' ? 'up' : 'down'} ml-1 text-blue-500`}></i>}
                                        </th>
                                        <th className="p-1 w-6 text-center"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/50 text-[10px] font-bold">
                                    {sortedData.map((row) => (
                                        <tr key={row.id} className={`hover:bg-slate-800/30 transition-colors ${selectedIds.includes(row.id) ? 'bg-blue-900/10' : ''}`}>
                                            <td className="p-1 text-center"><input type="checkbox" checked={selectedIds.includes(row.id)} onChange={() => toggleSelect(row.id)} className="cursor-pointer" /></td>
                                            <td className="p-1"><input value={row.rank} onChange={e => handleDataChange(row.id, 'rank', e.target.value)} className="bg-transparent text-slate-500 font-mono w-full outline-none border-b border-transparent focus:border-slate-600 text-center" /></td>
                                            <td className="p-1"><input value={row.name} onChange={e => handleDataChange(row.id, 'name', e.target.value)} className="bg-transparent text-white w-full outline-none border-b border-transparent focus:border-blue-500" /></td>
                                            <td className="p-1"><input value={row.alliance} onChange={e => handleDataChange(row.id, 'alliance', e.target.value)} className="bg-transparent text-slate-400 w-full outline-none border-b border-transparent focus:border-blue-500 text-center" /></td>
                                            <td className="p-1"><input type="number" value={row.power} onChange={e => handleDataChange(row.id, 'power', parseInt(e.target.value))} className="bg-transparent text-emerald-400 font-mono w-full outline-none border-b border-transparent focus:border-emerald-500 text-right" /></td>
                                            <td className="p-1"><input value={row.server} onChange={e => handleDataChange(row.id, 'server', e.target.value)} className="bg-transparent text-slate-500 w-full outline-none border-b border-transparent focus:border-blue-500 text-center" /></td>
                                            <td className="p-1 text-center">
                                                <button onClick={(e) => { e.stopPropagation(); handleDelete(row.id); }} className="text-slate-600 hover:text-red-400 transition-colors">
                                                    <i className="fa-solid fa-trash-can"></i>
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                             <div className="h-full flex flex-col items-center justify-center text-center p-8 opacity-30">
                                <i className="fa-solid fa-microscope text-4xl mb-4 text-slate-600"></i>
                                <p className="font-bold uppercase tracking-widest text-slate-500">No data extracted yet</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {isLoginOpen && (
                <div className="fixed inset-0 z-[500] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fadeIn" onClick={() => setIsLoginOpen(false)}>
                    <div className="bg-[#0a1120] border border-slate-800 rounded-md w-full max-w-sm p-8 shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div className="w-12 h-12 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-6 border border-slate-700">
                            <i className="fa-solid fa-user-lock text-slate-400"></i>
                        </div>
                        <h3 className="text-lg font-black text-white text-center uppercase tracking-widest mb-6">Operator Access</h3>
                        <form onSubmit={handleLogin} className="space-y-4">
                            <input autoFocus type="text" value={loginUser} onChange={e => setLoginUser(e.target.value)} placeholder="Username" className="w-full bg-[#050911] border border-slate-700 rounded-sm p-3 text-xs text-white outline-none focus:border-blue-500 font-bold" />
                            <input type="password" value={loginPass} onChange={e => setLoginPass(e.target.value)} placeholder="Password" className="w-full bg-[#050911] border border-slate-700 rounded-sm p-3 text-xs text-white outline-none focus:border-blue-500 font-bold" />
                            <button type="submit" className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-sm text-[10px] font-black uppercase tracking-widest shadow-lg mt-2">Authorize</button>
                        </form>
                    </div>
                </div>
            )}

            {syncModalOpen && (
                <div className="fixed inset-0 z-[600] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-fadeIn" onClick={() => setSyncModalOpen(false)}>
                    <div className="bg-[#0a1120] border border-slate-800 rounded-md w-full max-w-md p-6 shadow-2xl animate-zoomIn" onClick={e => e.stopPropagation()}>
                        <div className="w-12 h-12 bg-amber-900/30 rounded-full flex items-center justify-center mx-auto mb-4 border border-amber-500 text-amber-500">
                            <i className="fa-solid fa-triangle-exclamation text-lg"></i>
                        </div>
                        <h3 className="text-xl font-black text-white text-center uppercase italic mb-2 tracking-tight">Sync Confirmation</h3>
                        
                        {!syncDestination ? (
                            <div className="space-y-4">
                                <p className="text-center text-xs font-bold text-slate-400 mb-4">Select the destination for this data:</p>
                                <div className="grid grid-cols-2 gap-3">
                                    <button onClick={() => setSyncDestination('datahub')} className="flex flex-col items-center justify-center p-4 bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-blue-500 rounded-sm transition-all group">
                                        <i className="fa-solid fa-database text-2xl mb-2 text-slate-500 group-hover:text-blue-400"></i>
                                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-300 group-hover:text-white">Data Hub</span>
                                        <span className="text-[8px] text-slate-500 mt-1">Main Database</span>
                                    </button>
                                    <button onClick={() => setSyncDestination('dsmanager')} className="flex flex-col items-center justify-center p-4 bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-emerald-500 rounded-sm transition-all group">
                                        <i className="fa-solid fa-chess-board text-2xl mb-2 text-slate-500 group-hover:text-emerald-400"></i>
                                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-300 group-hover:text-white">DS Manager</span>
                                        <span className="text-[8px] text-slate-500 mt-1">Event Planning</span>
                                    </button>
                                </div>
                                <button onClick={() => setSyncModalOpen(false)} className="w-full py-3 mt-2 bg-slate-900 hover:bg-slate-800 text-slate-400 rounded-sm text-[10px] font-black uppercase tracking-widest transition-all">Cancel</button>
                            </div>
                        ) : (
                            <>
                                <div className="text-center text-xs font-bold text-slate-400 mb-6 leading-relaxed">
                                    <p>You are about to sync to <span className="text-white">{syncDestination === 'datahub' ? 'Data Hub' : 'DS Manager'}</span>.</p>
                                    <div className="my-3 p-3 bg-red-900/20 border border-red-900/50 rounded-sm">
                                        <p className="text-red-400 mb-1">⚠️ WARNING: OVERWRITE ACTION</p>
                                        {syncDestination === 'dsmanager' ? (
                                            <>
                                                <p>This will <span className="text-red-400 underline">DELETE ALL</span> existing records for Alliance:</p>
                                                <p className="text-white my-1 font-mono text-sm">{Array.from(new Set(extractedData.map(p => p.alliance))).filter(Boolean).join(', ') || 'Unknown'}</p>
                                                <p>on Server(s): {Array.from(new Set(extractedData.map(p => p.server))).filter(Boolean).join(', ')}</p>
                                            </>
                                        ) : (
                                            <>
                                                <p>This will <span className="text-red-400 underline">DELETE ALL</span> existing records for Server(s):</p>
                                                <p className="text-white my-1 font-mono text-sm">{Array.from(new Set(extractedData.map(p => p.server))).filter(Boolean).join(', ') || 'Unknown'}</p>
                                            </>
                                        )}
                                        <p className="mt-2">and replace them with these {extractedData.length} new records.</p>
                                    </div>
                                </div>
                                <div className="flex gap-3">
                                    <button onClick={() => setSyncDestination(null)} className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-sm text-[10px] font-black uppercase tracking-widest transition-all">Back</button>
                                    <button onClick={executeSmartSync} className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-sm text-[10px] font-black uppercase tracking-widest shadow-lg transition-all">Confirm & Sync</button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
            {deleteModalOpen && (
                <div className="fixed inset-0 z-[600] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-fadeIn" onClick={() => setDeleteModalOpen(false)}>
                    <div className="bg-[#0a1120] border border-slate-800 rounded-md w-full max-w-sm p-6 shadow-2xl animate-zoomIn" onClick={e => e.stopPropagation()}>
                        <div className="w-12 h-12 bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500 text-red-500">
                            <i className="fa-solid fa-trash-can text-base"></i>
                        </div>
                        <h3 className="text-xl font-black text-white text-center uppercase italic mb-2 tracking-tight">Confirm Deletion</h3>
                        <div className="text-center text-xs font-bold text-slate-400 mb-6 leading-relaxed">
                            <p>Are you sure you want to delete {deleteTarget?.type === 'bulk' ? `${selectedIds.length} selected records` : 'this record'}?</p>
                            <p className="text-red-400 mt-2">This action cannot be undone.</p>
                        </div>
                        <div className="flex gap-3">
                            <button onClick={() => setDeleteModalOpen(false)} className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-sm text-[10px] font-black uppercase tracking-widest transition-all">Cancel</button>
                            <button onClick={confirmDelete} className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white rounded-sm text-[10px] font-black uppercase tracking-widest shadow-lg transition-all">Delete</button>
                        </div>
                    </div>
                </div>
            )}
            {mergeModalOpen && (
                <div className="fixed inset-0 z-[600] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-fadeIn" onClick={() => setMergeModalOpen(false)}>
                    <div className="bg-[#0a1120] border border-slate-800 rounded-md w-full max-w-md p-6 shadow-2xl animate-zoomIn" onClick={e => e.stopPropagation()}>
                        <div className="w-12 h-12 bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4 border border-blue-500 text-blue-500">
                            <i className="fa-solid fa-layer-group text-lg"></i>
                        </div>
                        <h3 className="text-xl font-black text-white text-center uppercase italic mb-2 tracking-tight">New Data Extracted</h3>
                        <p className="text-center text-xs font-bold text-slate-400 mb-6 leading-relaxed">
                            We found {pendingData.length} new records. How would you like to handle them?
                        </p>
                        <div className="flex flex-col gap-2">
                            <button onClick={() => handleMerge('replace')} className="w-full py-3 bg-red-900/50 hover:bg-red-900 text-red-200 rounded-sm text-[10px] font-black uppercase tracking-widest transition-all border border-red-800">
                                Replace Existing Data
                            </button>
                            <button onClick={() => handleMerge('append')} className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-sm text-[10px] font-black uppercase tracking-widest transition-all border border-slate-700">
                                Append All (Keep Duplicates)
                            </button>
                            <button onClick={() => handleMerge('deduplicate')} className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-sm text-[10px] font-black uppercase tracking-widest shadow-lg transition-all">
                                Append & Remove Duplicates
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DataExtractorTool;
