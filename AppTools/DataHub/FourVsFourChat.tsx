import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Type, FunctionDeclaration } from "@google/genai";
import { PlayerData } from '../../types/types';

interface FourVsFourChatProps {
    players: PlayerData[];
    serverList: string[];
}

const formatPower = (power: number): string => {
    if (power >= 1_000_000_000) return `${(power / 1_000_000_000).toFixed(2)}G`;
    if (power >= 1_000_000) return `${(power / 1_000_000).toFixed(2)}M`;
    return power.toLocaleString();
};

const FourVsFourChat: React.FC<FourVsFourChatProps> = ({ players, serverList }) => {
    const [messages, setMessages] = useState<{role: 'user' | 'ai', text: string}[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const chatRef = useRef<any>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    useEffect(() => {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        
        const tools = [{
            functionDeclarations: [
                {
                    name: "searchPlayer",
                    description: "Search for a player by name to get their server, alliance, and power.",
                    parameters: {
                        type: Type.OBJECT,
                        properties: {
                            name: { type: Type.STRING, description: "The name or partial name of the player" }
                        },
                        required: ["name"]
                    }
                },
                {
                    name: "compareAlliances",
                    description: "Compare two alliances to see which one is stronger and get their stats.",
                    parameters: {
                        type: Type.OBJECT,
                        properties: {
                            allianceA: { type: Type.STRING },
                            allianceB: { type: Type.STRING }
                        },
                        required: ["allianceA", "allianceB"]
                    }
                },
                {
                    name: "compareServers",
                    description: "Compare two servers to see which one is stronger and get their stats.",
                    parameters: {
                        type: Type.OBJECT,
                        properties: {
                            serverA: { type: Type.STRING },
                            serverB: { type: Type.STRING }
                        },
                        required: ["serverA", "serverB"]
                    }
                },
                {
                    name: "compareServerGroups",
                    description: "Compare two groups of servers to see which group is stronger.",
                    parameters: {
                        type: Type.OBJECT,
                        properties: {
                            groupA: { type: Type.ARRAY, items: { type: Type.STRING } },
                            groupB: { type: Type.ARRAY, items: { type: Type.STRING } }
                        },
                        required: ["groupA", "groupB"]
                    }
                },
                {
                    name: "getTopServers",
                    description: "Get a list of the strongest servers ranked by total power.",
                    parameters: {
                        type: Type.OBJECT,
                        properties: { limit: { type: Type.NUMBER, description: "Number of servers to return (default 5)" } }
                    }
                },
                {
                    name: "getTopAlliances",
                    description: "Get a list of the strongest alliances ranked by total power.",
                    parameters: {
                        type: Type.OBJECT,
                        properties: { limit: { type: Type.NUMBER, description: "Number of alliances to return (default 5)" } }
                    }
                },
                {
                    name: "getTopPlayers",
                    description: "Get a list of the strongest players ranked by power.",
                    parameters: {
                        type: Type.OBJECT,
                        properties: { limit: { type: Type.NUMBER, description: "Number of players to return (default 5)" } }
                    }
                },
                {
                    name: "searchPlayersByPowerRange",
                    description: "Search for players within a specific power range. ALWAYS pass raw numbers (e.g., 200000000 for 200M).",
                    parameters: {
                        type: Type.OBJECT,
                        properties: {
                            minPower: { type: Type.NUMBER, description: "Minimum power in raw numbers (e.g., 200000000 for 200M)" },
                            maxPower: { type: Type.NUMBER, description: "Maximum power in raw numbers (e.g., 400000000 for 400M)" },
                            limit: { type: Type.NUMBER, description: "Max results to return (default 10)" }
                        },
                        required: ["minPower", "maxPower"]
                    }
                }
            ]
        }];

        chatRef.current = ai.chats.create({
            model: "gemini-2.5-flash",
            config: {
                systemInstruction: "You are an AI assistant for a game analytics tool. You can answer questions about players, alliances, and servers. Use the provided tools to fetch data. Keep your answers short, concise, and helpful. Always display power values exactly as provided by the tools (e.g., 300M, 1.5G).",
                tools: tools
            }
        });
    }, []);

    const searchPlayer = (name: string) => {
        const lowerName = name.toLowerCase();
        const matches = players.filter(p => p.name.toLowerCase().includes(lowerName)).slice(0, 5);
        if (matches.length === 0) return { result: "No players found matching that name." };
        return {
            players: matches.map(p => ({
                name: p.name,
                server: p.server,
                alliance: p.alliance,
                power: formatPower(p.power)
            }))
        };
    };

    const calculateWinPercentage = (powerA: number, powerB: number, countA: number, countB: number) => {
        if (powerA === 0 && powerB === 0) return 50;
        
        const baseRatio = powerA / (powerA + powerB);
        const baseWinChance = baseRatio * 100;
        
        const totalPlayers = countA + countB;
        let correctionFactor = 0;
        
        if (totalPlayers > 0) {
            const playerRatioA = countA / totalPlayers;
            correctionFactor = (playerRatioA - 0.5) * 20 * Math.min(1, totalPlayers / 100);
        }
        
        let finalWinChance = baseWinChance + correctionFactor;
        finalWinChance = Math.max(1, Math.min(99, finalWinChance));
        
        return finalWinChance;
    };

    const compareAlliances = (allianceA: string, allianceB: string) => {
        const membersA = players.filter(p => p.alliance === allianceA).sort((a, b) => b.power - a.power);
        const membersB = players.filter(p => p.alliance === allianceB).sort((a, b) => b.power - a.power);
        
        if (membersA.length === 0 && membersB.length === 0) return { result: "Neither alliance found." };
        
        const powerA = membersA.reduce((sum, p) => sum + p.power, 0);
        const powerB = membersB.reduce((sum, p) => sum + p.power, 0);
        
        const winChanceA = calculateWinPercentage(powerA, powerB, membersA.length, membersB.length);
        const winChanceB = 100 - winChanceA;
        
        return {
            allianceA: {
                name: allianceA,
                totalPower: formatPower(powerA),
                memberCount: membersA.length,
                strongestPlayer: membersA[0] ? { name: membersA[0].name, power: formatPower(membersA[0].power) } : null,
                weakestPlayer: membersA[membersA.length - 1] ? { name: membersA[membersA.length - 1].name, power: formatPower(membersA[membersA.length - 1].power) } : null,
                winChance: `${winChanceA.toFixed(2)}%`
            },
            allianceB: {
                name: allianceB,
                totalPower: formatPower(powerB),
                memberCount: membersB.length,
                strongestPlayer: membersB[0] ? { name: membersB[0].name, power: formatPower(membersB[0].power) } : null,
                weakestPlayer: membersB[membersB.length - 1] ? { name: membersB[membersB.length - 1].name, power: formatPower(membersB[membersB.length - 1].power) } : null,
                winChance: `${winChanceB.toFixed(2)}%`
            }
        };
    };

    const compareServers = (serverA: string, serverB: string) => {
        const membersA = players.filter(p => p.server === serverA).sort((a, b) => b.power - a.power);
        const membersB = players.filter(p => p.server === serverB).sort((a, b) => b.power - a.power);
        
        const powerA = membersA.reduce((sum, p) => sum + p.power, 0);
        const powerB = membersB.reduce((sum, p) => sum + p.power, 0);
        
        const winChanceA = calculateWinPercentage(powerA, powerB, membersA.length, membersB.length);
        const winChanceB = 100 - winChanceA;
        
        return {
            serverA: {
                name: serverA,
                totalPower: formatPower(powerA),
                memberCount: membersA.length,
                strongestPlayer: membersA[0] ? { name: membersA[0].name, power: formatPower(membersA[0].power) } : null,
                weakestPlayer: membersA[membersA.length - 1] ? { name: membersA[membersA.length - 1].name, power: formatPower(membersA[membersA.length - 1].power) } : null,
                winChance: `${winChanceA.toFixed(2)}%`
            },
            serverB: {
                name: serverB,
                totalPower: formatPower(powerB),
                memberCount: membersB.length,
                strongestPlayer: membersB[0] ? { name: membersB[0].name, power: formatPower(membersB[0].power) } : null,
                weakestPlayer: membersB[membersB.length - 1] ? { name: membersB[membersB.length - 1].name, power: formatPower(membersB[membersB.length - 1].power) } : null,
                winChance: `${winChanceB.toFixed(2)}%`
            }
        };
    };

    const compareServerGroups = (groupA: string[], groupB: string[]) => {
        const membersA = players.filter(p => groupA.includes(p.server)).sort((a, b) => b.power - a.power);
        const membersB = players.filter(p => groupB.includes(p.server)).sort((a, b) => b.power - a.power);
        
        const powerA = membersA.reduce((sum, p) => sum + p.power, 0);
        const powerB = membersB.reduce((sum, p) => sum + p.power, 0);
        
        const winChanceA = calculateWinPercentage(powerA, powerB, membersA.length, membersB.length);
        const winChanceB = 100 - winChanceA;
        
        return {
            groupA: {
                servers: groupA,
                totalPower: formatPower(powerA),
                memberCount: membersA.length,
                winChance: `${winChanceA.toFixed(2)}%`
            },
            groupB: {
                servers: groupB,
                totalPower: formatPower(powerB),
                memberCount: membersB.length,
                winChance: `${winChanceB.toFixed(2)}%`
            }
        };
    };

    const getTopServers = (limit: number = 5) => {
        const serverMap = new Map<string, number>();
        players.forEach(p => {
            serverMap.set(p.server, (serverMap.get(p.server) || 0) + p.power);
        });
        const sorted = Array.from(serverMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, limit);
        return {
            servers: sorted.map(([server, power]) => ({ server, totalPower: formatPower(power) }))
        };
    };

    const getTopAlliances = (limit: number = 5) => {
        const allianceMap = new Map<string, number>();
        players.forEach(p => {
            if (p.alliance && p.alliance !== 'N/A' && p.alliance !== '-') {
                allianceMap.set(p.alliance, (allianceMap.get(p.alliance) || 0) + p.power);
            }
        });
        const sorted = Array.from(allianceMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, limit);
        return {
            alliances: sorted.map(([alliance, power]) => ({ alliance, totalPower: formatPower(power) }))
        };
    };

    const getTopPlayers = (limit: number = 5) => {
        const sorted = [...players].sort((a, b) => b.power - a.power).slice(0, limit);
        return {
            players: sorted.map(p => ({ name: p.name, server: p.server, alliance: p.alliance, power: formatPower(p.power) }))
        };
    };

    const searchPlayersByPowerRange = (minPower: number, maxPower: number, limit: number = 10) => {
        const matches = players.filter(p => p.power >= minPower && p.power <= maxPower).sort((a, b) => b.power - a.power).slice(0, limit);
        if (matches.length === 0) return { result: "No players found in that power range." };
        return {
            players: matches.map(p => ({ name: p.name, server: p.server, alliance: p.alliance, power: formatPower(p.power) }))
        };
    };

    const handleSend = async () => {
        if (!input.trim() || isLoading || !chatRef.current) return;

        const userMsg = input.trim();
        setInput('');
        setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
        setIsLoading(true);

        try {
            let response = await chatRef.current.sendMessage({ message: userMsg });
            let depth = 0;

            while (response.functionCalls && response.functionCalls.length > 0 && depth < 3) {
                const functionResponses = response.functionCalls.map((call: any) => {
                    let result;
                    try {
                        if (call.name === "searchPlayer") {
                            result = searchPlayer(call.args.name);
                        } else if (call.name === "compareAlliances") {
                            result = compareAlliances(call.args.allianceA, call.args.allianceB);
                        } else if (call.name === "compareServers") {
                            result = compareServers(call.args.serverA, call.args.serverB);
                        } else if (call.name === "compareServerGroups") {
                            result = compareServerGroups(call.args.groupA, call.args.groupB);
                        } else if (call.name === "getTopServers") {
                            result = getTopServers(call.args.limit);
                        } else if (call.name === "getTopAlliances") {
                            result = getTopAlliances(call.args.limit);
                        } else if (call.name === "getTopPlayers") {
                            result = getTopPlayers(call.args.limit);
                        } else if (call.name === "searchPlayersByPowerRange") {
                            result = searchPlayersByPowerRange(call.args.minPower, call.args.maxPower, call.args.limit);
                        } else {
                            result = { error: "Unknown function" };
                        }
                    } catch (e: any) {
                        result = { error: e.message };
                    }
                    return {
                        functionResponse: {
                            name: call.name,
                            response: result
                        }
                    };
                });
                
                response = await chatRef.current.sendMessage({ message: functionResponses });
                depth++;
            }

            setMessages(prev => [...prev, { role: 'ai', text: response.text || 'No response.' }]);
        } catch (error) {
            console.error("AI Chat Error:", error);
            setMessages(prev => [...prev, { role: 'ai', text: 'Sorry, I encountered an error while processing your request.' }]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="bg-[#0a1120] border border-slate-800 rounded-sm flex flex-col flex-1 w-full shadow-lg overflow-hidden">
            <div className="bg-slate-900/80 border-b border-slate-800 p-2 flex items-center gap-2">
                <i className="fa-solid fa-robot text-emerald-400"></i>
                <h3 className="text-xs font-black text-white uppercase tracking-widest">AI Data Assistant</h3>
            </div>
            
            <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
                {messages.length === 0 && (
                    <div className="text-center text-slate-500 text-xs italic mt-4">
                        Ask me anything about the server data! For example:<br/>
                        "Find player Redragon"<br/>
                        "Who is the strongest player?"<br/>
                        "What is the strongest alliance?"<br/>
                        "List players between 200m and 400m power"<br/>
                        "Compare server 677 and 700"
                    </div>
                )}
                {messages.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] rounded-sm p-2 text-xs ${msg.role === 'user' ? 'bg-blue-600/20 border border-blue-500/30 text-blue-100' : 'bg-slate-800/50 border border-slate-700 text-slate-300'}`}>
                            {msg.text}
                        </div>
                    </div>
                ))}
                {isLoading && (
                    <div className="flex justify-start">
                        <div className="bg-slate-800/50 border border-slate-700 rounded-sm p-2 text-xs text-slate-400 flex items-center gap-2">
                            <i className="fa-solid fa-circle-notch animate-spin"></i> Thinking...
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>
            
            <div className="p-2 bg-slate-900/50 border-t border-slate-800 flex gap-2 items-end">
                <textarea 
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSend();
                        }
                    }}
                    placeholder="Ask about the data... (Shift+Enter for new line)"
                    rows={6}
                    className="flex-1 bg-[#050911] border border-slate-700 rounded-sm px-3 py-2 text-xs text-white outline-none focus:border-emerald-500/50 resize-none custom-scrollbar"
                />
                <button 
                    onClick={handleSend}
                    disabled={isLoading || !input.trim()}
                    className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white px-3 h-10 rounded-sm transition-colors flex items-center justify-center shrink-0"
                >
                    <i className="fa-solid fa-paper-plane text-xs"></i>
                </button>
            </div>
        </div>
    );
};

export default FourVsFourChat;
