import React, { useMemo, useState } from 'react';
import { PlayerData } from '../../types/types';
import { sounds } from '../../utils/sounds';

interface GlobalDataViewProps {
  players: PlayerData[];
}

const formatPower = (power: number): string => {
  if (power >= 1_000_000_000) return `${(power / 1_000_000_000).toFixed(2)} G`;
  if (power >= 1_000_000) return `${(power / 1_000_000).toFixed(2)} M`;
  return power.toLocaleString();
};

const GlobalDataView: React.FC<GlobalDataViewProps> = ({ players }) => {
  const [activeTab, setActiveTab] = useState<'players' | 'alliances' | 'servers'>('players');

  const globalAllianceRanking = useMemo(() => {
    const map = new Map<string, { name: string; server: string; power: number; count: number }>();
    players.forEach(p => {
        if (!p.alliance || p.alliance === 'N/A' || p.alliance.trim() === '-') return;
        const key = `${p.server}-${p.alliance}`;
        if (!map.has(key)) map.set(key, { name: p.alliance, server: p.server, power: 0, count: 0 });
        const entry = map.get(key)!;
        entry.power += p.power;
        entry.count += 1;
    });
    return Array.from(map.values()).sort((a, b) => b.power - a.power).slice(0, 50);
  }, [players]);

  const globalServerRanking = useMemo(() => {
    const map = new Map<string, { server: string; power: number; count: number }>();
    players.forEach(p => {
        if (!map.has(p.server)) map.set(p.server, { server: p.server, power: 0, count: 0 });
        const entry = map.get(p.server)!;
        entry.power += p.power;
        entry.count += 1;
    });
    return Array.from(map.values()).sort((a, b) => b.power - a.power).slice(0, 50);
  }, [players]);

  const globalPlayerRanking = useMemo(() => {
    return [...players].sort((a, b) => b.power - a.power).slice(0, 50);
  }, [players]);

  return (
    <div className="h-full flex flex-col landscape:flex-row overflow-hidden relative animate-fadeIn">
        <div className="shrink-0 p-2 md:p-4 flex justify-center space-x-2 landscape:flex-col landscape:space-x-0 landscape:space-y-2 landscape:w-48 landscape:justify-start landscape:border-b-0 landscape:border-r bg-[#020617] relative z-10 border-b border-slate-800">
            <div className="flex landscape:flex-col bg-slate-900/50 p-1 rounded-sm border border-slate-800">
                <button onClick={() => setActiveTab('players')} className={`py-2 px-6 text-[10px] font-black uppercase rounded-sm transition-all whitespace-nowrap flex items-center ${activeTab === 'players' ? 'bg-slate-700 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}>
                    <i className="fa-solid fa-trophy mr-2"></i> Top Players
                </button>
                <button onClick={() => setActiveTab('alliances')} className={`py-2 px-6 text-[10px] font-black uppercase rounded-sm transition-all whitespace-nowrap flex items-center ${activeTab === 'alliances' ? 'bg-slate-700 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}>
                    <i className="fa-solid fa-users mr-2"></i> Top Alliances
                </button>
                <button onClick={() => setActiveTab('servers')} className={`py-2 px-6 text-[10px] font-black uppercase rounded-sm transition-all whitespace-nowrap flex items-center ${activeTab === 'servers' ? 'bg-slate-700 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}>
                    <i className="fa-solid fa-server mr-2"></i> Top Servers
                </button>
            </div>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar w-full p-2 md:p-4">
            <div className="max-w-4xl mx-auto">
                {/* Alliances Table */}
                {activeTab === 'alliances' && (
                    <div className="bg-[#0f172a]/40 border border-slate-800 rounded-sm flex flex-col overflow-hidden h-auto max-h-none animate-fadeIn">
                        <div className="p-2 md:p-3 border-b border-slate-800 bg-slate-900/50 shrink-0">
                            <h3 className="font-bold text-white text-xs uppercase tracking-widest flex items-center gap-2">
                                <i className="fa-solid fa-users text-blue-500"></i> Top Alliances
                            </h3>
                        </div>
                        <div className="overflow-visible flex-1 p-0 relative">
                            <table className="w-full text-left text-[10px]">
                                <thead className="bg-[#0a1120] uppercase font-black text-slate-500 shadow-xl">
                                    <tr>
                                        <th className="p-2 text-center w-12 bg-[#0a1120]">#</th>
                                        <th className="p-2 bg-[#0a1120]">Alliance</th>
                                        <th className="p-2 text-center bg-[#0a1120]">Server</th>
                                        <th className="p-2 text-right bg-[#0a1120]">Power</th>
                                        <th className="p-2 text-center bg-[#0a1120]">Members</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/50">
                                    {globalAllianceRanking.map((a, i) => (
                                        <tr key={`${a.server}-${a.name}-${i}`} className="hover:bg-slate-800/30">
                                            <td className="p-2 text-center font-mono text-slate-500">{i + 1}</td>
                                            <td className="p-2 font-bold text-blue-200 whitespace-normal break-words">{a.name}</td>
                                            <td className="p-2 text-center font-mono text-slate-400">{a.server}</td>
                                            <td className="p-2 text-right font-mono text-emerald-400 font-bold">{formatPower(a.power)}</td>
                                            <td className="p-2 text-center font-mono text-slate-500">{a.count}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Servers Table */}
                {activeTab === 'servers' && (
                    <div className="bg-[#0f172a]/40 border border-slate-800 rounded-sm flex flex-col overflow-hidden h-auto max-h-none animate-fadeIn">
                        <div className="p-2 md:p-3 border-b border-slate-800 bg-slate-900/50 shrink-0">
                            <h3 className="font-bold text-white text-xs uppercase tracking-widest flex items-center gap-2">
                                <i className="fa-solid fa-server text-violet-500"></i> Top Servers
                            </h3>
                        </div>
                        <div className="overflow-visible flex-1 p-0 relative">
                            <table className="w-full text-left text-[10px]">
                                <thead className="bg-[#0a1120] uppercase font-black text-slate-500 shadow-xl">
                                    <tr>
                                        <th className="p-2 text-center w-12 bg-[#0a1120]">#</th>
                                        <th className="p-2 bg-[#0a1120]">Server</th>
                                        <th className="p-2 text-right bg-[#0a1120]">Total Power</th>
                                        <th className="p-2 text-center bg-[#0a1120]">Data Points</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/50">
                                    {globalServerRanking.map((s, i) => (
                                        <tr key={`${s.server}-${i}`} className="hover:bg-slate-800/30">
                                            <td className="p-2 text-center font-mono text-slate-500">{i + 1}</td>
                                            <td className="p-2 font-bold text-violet-200">Server {s.server}</td>
                                            <td className="p-2 text-right font-mono text-emerald-400 font-bold">{formatPower(s.power)}</td>
                                            <td className="p-2 text-center font-mono text-slate-500">{s.count}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Top Players Table */}
                {activeTab === 'players' && (
                    <div className="bg-[#0f172a]/40 border border-slate-800 rounded-sm flex flex-col overflow-hidden h-auto max-h-none animate-fadeIn">
                        <div className="p-2 md:p-3 border-b border-slate-800 bg-slate-900/50 shrink-0">
                            <h3 className="font-bold text-white text-xs uppercase tracking-widest flex items-center gap-1">
                                <i className="fa-solid fa-trophy text-yellow-500"></i> Top Players
                            </h3>
                        </div>
                        <div className="overflow-x-auto flex-1 p-0 relative">
                            <table className="w-full text-left text-[10px]">
                                <thead className="bg-[#0a1120] uppercase font-black text-slate-500 shadow-xl">
                                    <tr>
                                        <th className="p-2 text-center w-6 bg-[#0a1120] whitespace-nowrap">#</th>
                                        <th className="p-2 bg-[#0a1120] whitespace-nowrap">Name</th>
                                        <th className="p-2 text-center bg-[#0a1120] whitespace-nowrap">Alliance</th>
                                        <th className="p-2 text-center bg-[#0a1120] whitespace-nowrap">SVR</th>
                                        <th className="p-2 text-center bg-[#0a1120] whitespace-nowrap">Power</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/50">
                                    {globalPlayerRanking.map((p, i) => (
                                        <tr key={`${p.server}-${p.name}-${i}`} className="hover:bg-slate-800/30">
                                            <td className="p-2 text-center font-mono text-slate-500 whitespace-nowrap">{i + 1}</td>
                                            <td className="p-2 font-bold text-white truncate max-w-[100px] whitespace-nowrap" title={p.name}>{p.name}</td>
                                            <td className="p-2 text-center font-bold text-slate-400 whitespace-nowrap">{p.alliance}</td>
                                            <td className="p-2 text-center font-mono text-slate-500 whitespace-nowrap">{p.server}</td>
                                            <td className="p-2 text-center font-mono text-emerald-400 font-bold whitespace-nowrap">{formatPower(p.power)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </div>
    </div>
  );
};

export default GlobalDataView;
