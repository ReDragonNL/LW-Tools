import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { PlayerData } from '../../types/types';
import CustomSelect from '../../components/CustomSelect';
import FourVsFourChat from './FourVsFourChat';
import { sounds } from '../../utils/sounds';

interface FourVsFourViewProps {
  players: PlayerData[];
  serverList: string[];
}

const formatPower = (power: number): string => {
  if (power >= 1_000_000_000) return `${(power / 1_000_000_000).toFixed(2)} G`;
  if (power >= 1_000_000) return `${(power / 1_000_000).toFixed(2)} M`;
  return power.toLocaleString();
};

const formatPercentage = (value: number): string => {
    if (!isFinite(value)) return "N/A";
    return `${(value * 100).toFixed(2)}%`;
}

interface AnalysisMetric {
  value: number;
  winner: string;
  color: 'blue' | 'red';
}

const AnalysisMetricDisplay: React.FC<{
  label: string;
  metric: AnalysisMetric;
}> = ({ label, metric }) => {
    return (
        <div className="bg-[#0f172a]/80 p-1.5 rounded-sm flex flex-col justify-center items-center text-center space-y-0.5 border border-slate-800">
            <span className="font-bold text-slate-500 text-[8px] uppercase tracking-widest">{label}</span>
            <div className="flex items-center space-x-1">
                <span className="font-black text-white text-base tracking-tighter">{formatPercentage(metric.value)}</span>
                <span className={`px-1.5 py-0 rounded text-[8px] font-bold uppercase tracking-wider text-white ${metric.color === 'blue' ? 'bg-blue-600' : 'bg-red-600'}`}>{metric.winner}</span>
            </div>
        </div>
    );
};

let cachedTeamAServers: string[] = ['', ''];
let cachedTeamBServers: string[] = ['', ''];
let cachedSvsTopN: number = 4;

const FourVsFourView: React.FC<FourVsFourViewProps> = ({ players, serverList }) => {
  const [teamAServers, setTeamAServers] = useState<string[]>(cachedTeamAServers);
  const [teamBServers, setTeamBServers] = useState<string[]>(cachedTeamBServers);
  const [svsTopN, setSvsTopN] = useState(cachedSvsTopN);
  const [detailedMatchupIndex, setDetailedMatchupIndex] = useState<number | null>(null);
  const [customOrderB, setCustomOrderB] = useState<number[]>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [touchDraggedIndex, setTouchDraggedIndex] = useState<number | null>(null);
  const [selectedSwapIndex, setSelectedSwapIndex] = useState<number | null>(null);
  const [modalContent, setModalContent] = useState<{ title: string; items: { label: string; value?: string; subValue?: string }[] } | null>(null);

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchDraggedIndex === null) return;
    const touch = e.changedTouches[0];
    const element = document.elementFromPoint(touch.clientX, touch.clientY);
    const dropTarget = element?.closest('[data-drop-index]');
    if (dropTarget) {
      const targetIndex = parseInt(dropTarget.getAttribute('data-drop-index') || '-1');
      if (targetIndex !== -1) {
        handleDropAllianceB(targetIndex);
      }
    }
    setTouchDraggedIndex(null);
  };
  const [showDetails, setShowDetails] = useState(false);
  const [showAIChat, setShowAIChat] = useState(false);
  const [visibleTables, setVisibleTables] = useState({
    teamATop20: false,
    teamATopAlliances: false,
    teamBTop20: false,
    teamBTopAlliances: false
  });

  // Cache state to persist across unmounts
  React.useEffect(() => { cachedTeamAServers = teamAServers; }, [teamAServers]);
  React.useEffect(() => { cachedTeamBServers = teamBServers; }, [teamBServers]);
  React.useEffect(() => { cachedSvsTopN = svsTopN; }, [svsTopN]);

  const handleServerChange = (team: 'A' | 'B', index: number, value: string) => {
    if (team === 'A') {
      const newServers = [...teamAServers];
      newServers[index] = value;
      setTeamAServers(newServers);
    } else {
      const newServers = [...teamBServers];
      newServers[index] = value;
      setTeamBServers(newServers);
    }
  };

  const teamAPlayers = useMemo(() => {
    const activeServers = teamAServers.filter(s => s !== '');
    if (activeServers.length === 0) return [];
    return players.filter(p => activeServers.includes(p.server)).sort((a, b) => b.power - a.power);
  }, [players, teamAServers]);

  const teamBPlayers = useMemo(() => {
    const activeServers = teamBServers.filter(s => s !== '');
    if (activeServers.length === 0) return [];
    return players.filter(p => activeServers.includes(p.server)).sort((a, b) => b.power - a.power);
  }, [players, teamBServers]);

  const teamAStats = useMemo(() => {
    if (teamAPlayers.length === 0) return null;
    const top20 = teamAPlayers.slice(0, 20);
    const top20Power = top20.reduce((sum, p) => sum + p.power, 0);
    const totalPower = teamAPlayers.reduce((sum, p) => sum + p.power, 0);
    
    // Strongest alliances
    const alliancePowerMap = new Map<string, number>();
    const serverAllianceCount = new Map<string, Set<string>>();
    
    teamAPlayers.forEach(p => {
        if (p.alliance && p.alliance !== 'N/A' && p.alliance !== '-') {
            alliancePowerMap.set(p.alliance, (alliancePowerMap.get(p.alliance) || 0) + p.power);
            if (!serverAllianceCount.has(p.server)) {
                serverAllianceCount.set(p.server, new Set());
            }
            serverAllianceCount.get(p.server)!.add(p.alliance);
        }
    });

    const allianceComparisonData = new Map<string, { totalPowerOfTopN: number, topNPlayers: PlayerData[] }>();
    const sortedAllianceNames = Array.from(alliancePowerMap.keys()).sort((a, b) => (alliancePowerMap.get(b) || 0) - (alliancePowerMap.get(a) || 0));
    
    sortedAllianceNames.forEach(allianceName => {
        const allianceMembers = teamAPlayers.filter(p => p.alliance === allianceName);
        const topNPlayers = allianceMembers.slice(0, svsTopN);
        if (topNPlayers.length > 0) {
            const totalPowerOfTopN = topNPlayers.reduce((sum, p) => sum + p.power, 0);
            allianceComparisonData.set(allianceName, { totalPowerOfTopN, topNPlayers });
        }
    });

    const topAlliances = Array.from(alliancePowerMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12)
        .map(([name, power]) => ({ name, power }));

    const totalAlliances = alliancePowerMap.size;
    const totalPlayers = teamAPlayers.length;
    const serverAlliances = Array.from(serverAllianceCount.entries()).map(([server, alliances]) => ({ server, count: alliances.size }));

    return { top20, top20Power, totalPower, topAlliances, totalAlliances, totalPlayers, serverAlliances, allianceComparisonData };
  }, [teamAPlayers, svsTopN]);

  const teamBStats = useMemo(() => {
    if (teamBPlayers.length === 0) return null;
    const top20 = teamBPlayers.slice(0, 20);
    const top20Power = top20.reduce((sum, p) => sum + p.power, 0);
    const totalPower = teamBPlayers.reduce((sum, p) => sum + p.power, 0);
    
    // Strongest alliances
    const alliancePowerMap = new Map<string, number>();
    const serverAllianceCount = new Map<string, Set<string>>();
    
    teamBPlayers.forEach(p => {
        if (p.alliance && p.alliance !== 'N/A' && p.alliance !== '-') {
            alliancePowerMap.set(p.alliance, (alliancePowerMap.get(p.alliance) || 0) + p.power);
            if (!serverAllianceCount.has(p.server)) {
                serverAllianceCount.set(p.server, new Set());
            }
            serverAllianceCount.get(p.server)!.add(p.alliance);
        }
    });

    const allianceComparisonData = new Map<string, { totalPowerOfTopN: number, topNPlayers: PlayerData[] }>();
    const sortedAllianceNames = Array.from(alliancePowerMap.keys()).sort((a, b) => (alliancePowerMap.get(b) || 0) - (alliancePowerMap.get(a) || 0));
    
    sortedAllianceNames.forEach(allianceName => {
        const allianceMembers = teamBPlayers.filter(p => p.alliance === allianceName);
        const topNPlayers = allianceMembers.slice(0, svsTopN);
        if (topNPlayers.length > 0) {
            const totalPowerOfTopN = topNPlayers.reduce((sum, p) => sum + p.power, 0);
            allianceComparisonData.set(allianceName, { totalPowerOfTopN, topNPlayers });
        }
    });

    const topAlliances = Array.from(alliancePowerMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12)
        .map(([name, power]) => ({ name, power }));

    const totalAlliances = alliancePowerMap.size;
    const totalPlayers = teamBPlayers.length;
    const serverAlliances = Array.from(serverAllianceCount.entries()).map(([server, alliances]) => ({ server, count: alliances.size }));

    return { top20, top20Power, totalPower, topAlliances, totalAlliances, totalPlayers, serverAlliances, allianceComparisonData };
  }, [teamBPlayers, svsTopN]);

  React.useEffect(() => {
    const numRows = Math.max(teamAStats?.topAlliances.length || 0, teamBStats?.topAlliances.length || 0);
    setCustomOrderB(Array.from({ length: numRows }, (_, i) => i));
  }, [teamAStats, teamBStats]);

  const moveAllianceB = (index: number, direction: 'up' | 'down') => {
    setCustomOrderB(prev => {
      const newOrder = [...prev];
      if (direction === 'up' && index > 0) {
        [newOrder[index], newOrder[index - 1]] = [newOrder[index - 1], newOrder[index]];
      } else if (direction === 'down' && index < newOrder.length - 1) {
        [newOrder[index], newOrder[index + 1]] = [newOrder[index + 1], newOrder[index]];
      }
      return newOrder;
    });
  };

  const handleDropAllianceB = (targetIndex: number) => {
    const sourceIndex = draggedIndex !== null ? draggedIndex : touchDraggedIndex;
    if (sourceIndex === null || sourceIndex === targetIndex) return;
    
    setCustomOrderB(prev => {
      const newOrder = [...prev];
      const temp = newOrder[sourceIndex];
      newOrder[sourceIndex] = newOrder[targetIndex];
      newOrder[targetIndex] = temp;
      return newOrder;
    });
    setDraggedIndex(null);
    setTouchDraggedIndex(null);
  };

  const handleAllianceClick = (index: number) => {
    if (selectedSwapIndex === null) {
      setSelectedSwapIndex(index);
    } else {
      if (selectedSwapIndex !== index) {
        setCustomOrderB(prev => {
          const newOrder = [...prev];
          const temp = newOrder[selectedSwapIndex];
          newOrder[selectedSwapIndex] = newOrder[index];
          newOrder[index] = temp;
          return newOrder;
        });
      }
      setSelectedSwapIndex(null);
    }
  };

  const comparisonResult = useMemo(() => {
    if (!teamAStats || !teamBStats) return null;
    
    const totalTop20Power = teamAStats.top20Power + teamBStats.top20Power;
    const winChanceA = totalTop20Power > 0 ? teamAStats.top20Power / totalTop20Power : 0.5;
    const winChanceB = totalTop20Power > 0 ? teamBStats.top20Power / totalTop20Power : 0.5;

    let winner = 'Tie';
    let winPercentage = 0.5;
    if (winChanceA > winChanceB) {
        winner = 'Team A';
        winPercentage = winChanceA;
    } else if (winChanceB > winChanceA) {
        winner = 'Team B';
        winPercentage = winChanceB;
    }

    const matchups = [];
    const maxAlliances = Math.max(teamAStats.topAlliances.length, teamBStats.topAlliances.length);
    
    const createMetric = (logDiff: number, nameA: string, nameB: string) => {
      return {
        value: Math.exp(Math.abs(logDiff)) - 1,
        winner: logDiff >= 0 ? nameA : nameB,
        color: logDiff >= 0 ? 'blue' : 'red' as 'blue' | 'red',
      };
    };
    
    const logRatioDiff = (valA: number, valB: number): number => {
        if (valA <= 0 || valB <= 0) return 0;
        return Math.log(valA / valB);
    };

    for (let i = 0; i < maxAlliances; i++) {
        const allianceA = teamAStats.topAlliances[i];
        const mappedIndex = customOrderB[i] !== undefined ? customOrderB[i] : i;
        const allianceB = teamBStats.topAlliances[mappedIndex];
        
        let matchupWinner = 'Tie';
        let color = 'text-slate-500';
        let winPercentage = 0.5;
        let analysisResult = null;
        
        if (allianceA && allianceB) {
            const membersA = teamAPlayers.filter(p => p.alliance === allianceA.name);
            const membersB = teamBPlayers.filter(p => p.alliance === allianceB.name);
            
            const strongestA = membersA[0];
            const strongestB = membersB[0];
            const weakestA = membersA[membersA.length - 1];
            const weakestB = membersB[membersB.length - 1];
            
            const minCountTop = Math.min(membersA.length, membersB.length);
            const groupAPower = membersA.slice(0, minCountTop).reduce((sum, p) => sum + p.power, 0);
            const groupBPower = membersB.slice(0, minCountTop).reduce((sum, p) => sum + p.power, 0);
            const relativePowerDiff = logRatioDiff(groupAPower, groupBPower);
            
            const strongestDiff = logRatioDiff(strongestA?.power || 0, strongestB?.power || 0);
            const weakestDiff = logRatioDiff(weakestA?.power || 0, weakestB?.power || 0);
            
            // Correction factor logic similar to 1vs1
            const serverAPlayers = players.filter(p => teamAServers.includes(p.server));
            const serverBPlayers = players.filter(p => teamBServers.includes(p.server));
            const weakestOnServerA = serverAPlayers.length > 0 ? Math.min(...serverAPlayers.map(p => p.power)) : (weakestA?.power || 0);
            const weakestOnServerB = serverBPlayers.length > 0 ? Math.min(...serverBPlayers.map(p => p.power)) : (weakestB?.power || 0);

            const minCount = Math.min(membersA.length, membersB.length);
            const knownTailPowerA = membersA.slice(minCount).reduce((sum, p) => sum + p.power, 0);
            const estimatedTailPowerA = Math.max(0, 100 - membersA.length) * weakestOnServerA;
            const totalTailPowerA = knownTailPowerA + estimatedTailPowerA;
            
            const knownTailPowerB = membersB.slice(minCount).reduce((sum, p) => sum + p.power, 0);
            const estimatedTailPowerB = Math.max(0, 100 - membersB.length) * weakestOnServerB;
            const totalTailPowerB = knownTailPowerB + estimatedTailPowerB;
            
            const correctionFactorDiff = logRatioDiff(totalTailPowerA, totalTailPowerB);

            const strongestPlayerMetric = createMetric(strongestDiff, allianceA.name, allianceB.name);
            const weakestPlayerMetric = createMetric(weakestDiff, allianceA.name, allianceB.name);
            const relativePowerMetric = createMetric(relativePowerDiff, allianceA.name, allianceB.name);
            const correctionFactorMetric = createMetric(correctionFactorDiff, allianceA.name, allianceB.name);
            
            const strongestPoints = strongestPlayerMetric.value * 100 * (strongestPlayerMetric.winner === allianceA.name ? 1 : -1);
            const weakestPoints = weakestPlayerMetric.value * 100 * (weakestPlayerMetric.winner === allianceA.name ? 1 : -1);
            const relativePoints = relativePowerMetric.value * 100 * (relativePowerMetric.winner === allianceA.name ? 1 : -1);
            const correctionPoints = correctionFactorMetric.value * 100 * (correctionFactorMetric.winner === allianceA.name ? 1 : -1);

            const totalAdvantagePoints = strongestPoints + weakestPoints + relativePoints + correctionPoints;
            
            let allianceAPercentage = 50 + totalAdvantagePoints;
            allianceAPercentage = Math.max(0.01, Math.min(99.99, allianceAPercentage));
            
            matchupWinner = allianceAPercentage >= 50 ? allianceA.name : allianceB.name;
            color = allianceAPercentage >= 50 ? 'text-blue-400' : 'text-red-400';
            winPercentage = Math.max(allianceAPercentage, 100 - allianceAPercentage) / 100;

            // Top 200 count within the alliance (just count of members here since we don't have full server context per alliance easily available in this loop without re-filtering everything, but membersA is already filtered from teamAPlayers which are top sorted)
            // Actually, let's just use member count as a proxy or if we want strictly top 200 of the server, we'd need to check rank. 
            // But for this view, "Number of players in top 200" usually implies "strong players". 
            // Let's just show total member count available in the data for now, or count > some threshold?
            // The user asked for "number of players in top 200". 
            // In 1vs1 view, it calculates top 200 of the SERVER. 
            // Here we have players from multiple servers. 
            // Let's just count how many members are present in the dataset (which is usually top X from scanner).
            
            analysisResult = {
                strongestPlayerMetric,
                weakestPlayerMetric,
                relativePowerMetric,
                correctionFactorMetric,
                strongestA,
                strongestB,
                weakestA,
                weakestB,
                totalPowerA: membersA.reduce((sum, p) => sum + p.power, 0),
                totalPowerB: membersB.reduce((sum, p) => sum + p.power, 0),
                countA: membersA.length,
                countB: membersB.length,
                winner: matchupWinner,
                winPercentage: winPercentage
            };

        } else if (allianceA && !allianceB) {
            matchupWinner = allianceA.name;
            color = 'text-blue-400';
            winPercentage = 1.0;
        } else if (!allianceA && allianceB) {
            matchupWinner = allianceB.name;
            color = 'text-red-400';
            winPercentage = 1.0;
        }
        
        matchups.push({
            allianceA: allianceA ? allianceA.name : '-',
            allianceB: allianceB ? allianceB.name : '-',
            winner: matchupWinner,
            color,
            winPercentage,
            analysisResult
        });
    }

    return {
        winner,
        winPercentage,
        powerDiff: Math.abs(teamAStats.totalPower - teamBStats.totalPower),
        top20PowerDiff: Math.abs(teamAStats.top20Power - teamBStats.top20Power),
        matchups
    };
  }, [teamAStats, teamBStats, customOrderB, teamAPlayers, teamBPlayers, svsTopN]);

  const renderServerSelects = (team: 'A' | 'B') => {
    const servers = team === 'A' ? teamAServers : teamBServers;
    const setServers = team === 'A' ? setTeamAServers : setTeamBServers;

    return (
      <div className="space-y-1.5">
        <div className="flex justify-between items-center mb-1.5">
            <h3 className={`font-black uppercase tracking-widest text-[10px] ${team === 'A' ? 'text-blue-400' : 'text-red-400'}`}>Team {team}</h3>
            <div className="flex gap-2">
                {servers.length > 1 && (
                    <button 
                        onClick={() => setServers(prev => prev.slice(0, -1))}
                        className={`text-[10px] px-2 py-1 rounded border transition-colors ${team === 'A' ? 'text-blue-400 hover:text-blue-300 bg-blue-950/30 border-blue-900/50' : 'text-red-400 hover:text-red-300 bg-red-950/30 border-red-900/50'}`}
                    >
                        <i className="fa-solid fa-minus mr-1"></i> Remove Server
                    </button>
                )}
                {servers.length < 8 && (
                    <button 
                        onClick={() => setServers(prev => [...prev, ''])}
                        className={`text-[10px] px-2 py-1 rounded border transition-colors ${team === 'A' ? 'text-blue-400 hover:text-blue-300 bg-blue-950/30 border-blue-900/50' : 'text-red-400 hover:text-red-300 bg-red-950/30 border-red-900/50'}`}
                    >
                        <i className="fa-solid fa-plus mr-1"></i> Add Server
                    </button>
                )}
            </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {servers.map((s, i) => (
            <CustomSelect 
              key={i}
              value={s} 
              onChange={val => handleServerChange(team, i, val)} 
              options={[{value: '', label: `Server ${i+1}`}, ...serverList.map(srv => ({value: srv, label: srv}))]}
              placeholder={`Server ${i+1}`}
              searchable={true}
              numericSearchOnly={true}
            />
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="relative animate-fadeIn">
        <div className="w-full p-1 md:p-2">
            {!showAIChat ? (
                <div className="w-full mb-2 bg-indigo-600/20 border border-indigo-500/30 rounded-sm flex items-stretch overflow-hidden shadow-lg">
                    <div className="flex-1 p-3 flex items-center justify-center text-indigo-300">
                        <span className="font-bold text-sm text-center">Consult our AI assistant for group recommendations.</span>
                    </div>
                    <button 
                        onClick={() => {
                            sounds.anythingHelp();
                            setShowAIChat(true);
                        }}
                        className="w-16 md:w-20 bg-indigo-600/40 hover:bg-indigo-600/60 flex items-center justify-center text-indigo-200 border-l border-indigo-500/30 transition-colors cursor-pointer"
                    >
                        <i className="fa-solid fa-robot text-2xl md:text-3xl"></i>
                    </button>
                </div>
            ) : (
                <div className="relative mb-2 h-[500px] md:h-[600px] flex flex-col">
                    <FourVsFourChat players={players} serverList={serverList} />
                    <button 
                        onClick={() => setShowAIChat(false)}
                        className="absolute top-2 right-2 w-6 h-6 flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-full transition-colors z-10"
                    >
                        <i className="fa-solid fa-xmark text-xs"></i>
                    </button>
                </div>
            )}
            <div className="flex flex-col gap-2 mb-2">
                {/* Team A */}
                <div className="p-2 border border-blue-700/50 bg-blue-950/20 rounded-sm space-y-1.5">
                    {renderServerSelects('A')}
                    {teamAStats && (
                        <div className="space-y-1 pt-1.5 border-t border-blue-700/30">
                            <div className="flex justify-between text-xs text-blue-200">
                                <span>Total Power:</span>
                                <span className="font-mono font-bold">{formatPower(teamAStats.totalPower)}</span>
                            </div>
                            <div className="flex justify-between text-xs text-blue-200">
                                <span>Top 20 Power:</span>
                                <span className="font-mono font-bold">{formatPower(teamAStats.top20Power)}</span>
                            </div>
                            <div className="flex justify-between text-xs text-blue-200">
                                <span>Total Players:</span>
                                <span className="font-mono font-bold">{teamAStats.totalPlayers}</span>
                            </div>
                            <div className="flex justify-between text-xs text-blue-200">
                                <span>Total Alliances:</span>
                                <span className="font-mono font-bold">{teamAStats.totalAlliances}</span>
                            </div>
                            {teamAStats.serverAlliances.map(sa => (
                                <div key={sa.server} className="flex justify-between text-[10px] text-blue-300/70 pl-2">
                                    <span>Server {sa.server}:</span>
                                    <span className="font-mono">{sa.count} alliances</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Team B */}
                <div className="p-2 border border-red-700/50 bg-red-950/20 rounded-sm space-y-1.5">
                    {renderServerSelects('B')}
                    {teamBStats && (
                        <div className="space-y-1 pt-1.5 border-t border-red-700/30">
                            <div className="flex justify-between text-xs text-red-200">
                                <span>Total Power:</span>
                                <span className="font-mono font-bold">{formatPower(teamBStats.totalPower)}</span>
                            </div>
                            <div className="flex justify-between text-xs text-red-200">
                                <span>Top 20 Power:</span>
                                <span className="font-mono font-bold">{formatPower(teamBStats.top20Power)}</span>
                            </div>
                            <div className="flex justify-between text-xs text-red-200">
                                <span>Total Players:</span>
                                <span className="font-mono font-bold">{teamBStats.totalPlayers}</span>
                            </div>
                            <div className="flex justify-between text-xs text-red-200">
                                <span>Total Alliances:</span>
                                <span className="font-mono font-bold">{teamBStats.totalAlliances}</span>
                            </div>
                            {teamBStats.serverAlliances.map(sa => (
                                <div key={sa.server} className="flex justify-between text-[10px] text-red-300/70 pl-2">
                                    <span>Server {sa.server}:</span>
                                    <span className="font-mono">{sa.count} alliances</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {comparisonResult && teamAStats && teamBStats && (
                <div className="space-y-1.5">
                    <div className="w-full rounded-sm border bg-[#1c0f13] border-red-500/40 flex overflow-hidden shadow-xl">
                        <div className="flex-1 p-2 flex flex-col items-center justify-center space-y-1">
                            <h2 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Prediction</h2>
                            <div className="flex items-center justify-center flex-wrap gap-x-1 gap-y-1">
                                <span className="px-3 py-0.5 text-xs font-black text-white bg-blue-600 border border-blue-400/50 rounded-sm">Team A</span>
                                <span className="text-slate-500 font-bold text-xs">VS</span>
                                <span className="px-3 py-0.5 text-xs font-black text-white bg-red-600 border border-red-400/50 rounded-sm">Team B</span>
                                <span className="text-slate-600 text-sm font-bold mx-1">=&gt;</span>
                            </div>
                            <div className="text-[10px] md:text-xs text-center whitespace-nowrap">
                                <span className={`font-black ${comparisonResult.winner === 'Team A' ? 'text-blue-400' : 'text-red-400'}`}>{comparisonResult.winner}</span>
                                <span className="text-slate-400 mx-1">favored with</span>
                                <span className="font-black text-white">{formatPercentage(comparisonResult.winPercentage)}</span>
                                <span className="text-slate-400 ml-1">chance</span>
                            </div>
                        </div>
                        <div className="w-16 border-l border-slate-800 flex items-center justify-center bg-yellow-500/10 border-yellow-500/20">
                            <button 
                                onClick={() => setModalContent({
                                    title: 'Prediction Accuracy Guidelines',
                                    items: [
                                        { label: '1. This tool cannot guarantee 100% accuracy, but its reliability improves as more players participate in the comparison.' },
                                        { label: '2. A larger number of participating players produces more stable and meaningful results.' },
                                        { label: '3. When the final percentage is close to 50%, the outcome becomes harder to predict and requires more time to secure a clear advantage.' },
                                        { label: '4. In near-even scenarios, the risk of losing increases and the result depends heavily on how many players your alliance can contribute.' }
                                    ]
                                })}
                                className="w-8 h-8 bg-yellow-400 text-black rounded-sm flex items-center justify-center hover:bg-yellow-300 transition-colors shadow-lg border-2 border-black"
                                title="Accuracy Guidelines"
                            >
                                <i className="fa-solid fa-triangle-exclamation text-lg"></i>
                            </button>
                        </div>
                    </div>

                    <div className="w-full p-1.5 rounded-sm border border-red-500/20 bg-[#1c0f13] flex flex-row items-center justify-between gap-1 shadow-lg overflow-x-auto no-scrollbar">
                        <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider">Top 20 Players</span>
                            <div className="flex gap-1">
                                <button
                                    onClick={() => setVisibleTables(prev => ({...prev, teamATop20: !prev.teamATop20, teamBTop20: false}))}
                                    className={`w-6 h-6 flex items-center justify-center rounded text-[10px] font-black transition-all ${visibleTables.teamATop20 ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50 scale-105' : 'bg-blue-900/10 text-blue-500 border border-blue-900/30 hover:bg-blue-900/30'}`}
                                >
                                    A
                                </button>
                                <button
                                    onClick={() => setVisibleTables(prev => ({...prev, teamBTop20: !prev.teamBTop20, teamATop20: false}))}
                                    className={`w-6 h-6 flex items-center justify-center rounded text-[10px] font-black transition-all ${visibleTables.teamBTop20 ? 'bg-red-600 text-white shadow-lg shadow-red-900/50 scale-105' : 'bg-red-900/10 text-red-500 border border-red-900/30 hover:bg-red-900/30'}`}
                                >
                                    B
                                </button>
                            </div>
                        </div>
                        
                        <div className="w-px h-4 bg-slate-800/50 mx-0.5 shrink-0"></div>

                        <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider">Top 10 Alliances</span>
                            <div className="flex gap-1">
                                <button
                                    onClick={() => setVisibleTables(prev => ({...prev, teamATopAlliances: !prev.teamATopAlliances, teamBTopAlliances: false}))}
                                    className={`w-6 h-6 flex items-center justify-center rounded text-[10px] font-black transition-all ${visibleTables.teamATopAlliances ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50 scale-105' : 'bg-blue-900/10 text-blue-500 border border-blue-900/30 hover:bg-blue-900/30'}`}
                                >
                                    A
                                </button>
                                <button
                                    onClick={() => setVisibleTables(prev => ({...prev, teamBTopAlliances: !prev.teamBTopAlliances, teamATopAlliances: false}))}
                                    className={`w-6 h-6 flex items-center justify-center rounded text-[10px] font-black transition-all ${visibleTables.teamBTopAlliances ? 'bg-red-600 text-white shadow-lg shadow-red-900/50 scale-105' : 'bg-red-900/10 text-red-500 border border-red-900/30 hover:bg-red-900/30'}`}
                                >
                                    B
                                </button>
                            </div>
                        </div>
                    </div>

                    {(visibleTables.teamATop20 || visibleTables.teamATopAlliances || visibleTables.teamBTop20 || visibleTables.teamBTopAlliances) && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5 md:gap-2 animate-fadeIn">
                            {/* Team A Details */}
                            <div className="space-y-1.5">
                                {visibleTables.teamATop20 && (
                                    <div className="bg-[#0f172a]/40 border border-slate-800 rounded-sm overflow-hidden animate-fadeIn">
                                        <div className="p-1.5 border-b border-slate-800 bg-slate-900/50">
                                            <h3 className="font-bold text-blue-400 text-[10px] uppercase tracking-widest text-center">Team A Top 20</h3>
                                        </div>
                                        <table className="w-full text-left text-[10px]">
                                            <thead className="bg-[#0a1120] uppercase font-black text-slate-500">
                                                <tr>
                                                    <th className="p-1 text-center w-6">#</th>
                                                    <th className="p-1">Name</th>
                                                    <th className="p-1 text-center">SVR</th>
                                                    <th className="p-1 text-right">Power</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-800/50">
                                                {teamAStats.top20.map((p, i) => (
                                                    <tr key={i} className="hover:bg-slate-800/30">
                                                        <td className="p-1 text-center font-mono text-slate-500">{i + 1}</td>
                                                        <td className="p-1 font-bold text-white truncate max-w-[100px]">{p.name}</td>
                                                        <td className="p-1 text-center font-mono text-slate-400">{p.server}</td>
                                                        <td className="p-1 text-right font-mono text-emerald-400 font-bold">{formatPower(p.power)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}

                                {visibleTables.teamATopAlliances && (
                                    <div className="bg-[#0f172a]/40 border border-slate-800 rounded-sm overflow-hidden animate-fadeIn">
                                        <div className="p-1.5 border-b border-slate-800 bg-slate-900/50">
                                            <h3 className="font-bold text-blue-400 text-[10px] uppercase tracking-widest text-center">Team A Top 10 Alliances</h3>
                                        </div>
                                        <div className="p-1 space-y-0.5">
                                            {teamAStats.topAlliances.map((a, i) => (
                                                <div key={i} className="flex justify-between items-center p-1.5 bg-slate-800/30 rounded text-[10px]">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-slate-500 font-mono w-3">{i+1}</span>
                                                        <span className="font-bold text-blue-200">{a.name}</span>
                                                    </div>
                                                    <span className="font-mono text-emerald-400">{formatPower(a.power)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Team B Details */}
                            <div className="space-y-1.5">
                                {visibleTables.teamBTop20 && (
                                    <div className="bg-[#0f172a]/40 border border-slate-800 rounded-sm overflow-hidden animate-fadeIn">
                                        <div className="p-1.5 border-b border-slate-800 bg-slate-900/50">
                                            <h3 className="font-bold text-red-400 text-[10px] uppercase tracking-widest text-center">Team B Top 20</h3>
                                        </div>
                                        <table className="w-full text-left text-[10px]">
                                            <thead className="bg-[#0a1120] uppercase font-black text-slate-500">
                                                <tr>
                                                    <th className="p-1 text-center w-6">#</th>
                                                    <th className="p-1">Name</th>
                                                    <th className="p-1 text-center">SVR</th>
                                                    <th className="p-1 text-right">Power</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-800/50">
                                                {teamBStats.top20.map((p, i) => (
                                                    <tr key={i} className="hover:bg-slate-800/30">
                                                        <td className="p-1 text-center font-mono text-slate-500">{i + 1}</td>
                                                        <td className="p-1 font-bold text-white truncate max-w-[100px]">{p.name}</td>
                                                        <td className="p-1 text-center font-mono text-slate-400">{p.server}</td>
                                                        <td className="p-1 text-right font-mono text-emerald-400 font-bold">{formatPower(p.power)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}

                                {visibleTables.teamBTopAlliances && (
                                    <div className="bg-[#0f172a]/40 border border-slate-800 rounded-sm overflow-hidden animate-fadeIn">
                                        <div className="p-1.5 border-b border-slate-800 bg-slate-900/50">
                                            <h3 className="font-bold text-red-400 text-[10px] uppercase tracking-widest text-center">Team B Top 10 Alliances</h3>
                                        </div>
                                        <div className="p-1 space-y-0.5">
                                            {teamBStats.topAlliances.map((a, i) => (
                                                <div key={i} className="flex justify-between items-center p-1.5 bg-slate-800/30 rounded text-[10px]">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-slate-500 font-mono w-3">{i+1}</span>
                                                        <span className="font-bold text-red-200">{a.name}</span>
                                                    </div>
                                                    <span className="font-mono text-emerald-400">{formatPower(a.power)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Alliance Matchups */}
                    <div className="bg-[#0f172a]/40 border border-slate-800 rounded-sm overflow-hidden mt-4">
                        <div className="p-2 border-b border-slate-800 bg-slate-900/50 flex flex-col md:flex-row justify-between items-center gap-2">
                            <h3 className="font-bold text-slate-300 text-xs uppercase tracking-widest">Alliance Matchups</h3>
                            <div className="flex items-center space-x-2">
                                <label className="text-[9px] font-bold text-slate-400">Compare top members</label>
                                <div className="w-20">
                                    <CustomSelect 
                                        value={String(svsTopN)} 
                                        onChange={val => { setSvsTopN(Number(val)); setDetailedMatchupIndex(null); }} 
                                        options={Array.from({ length: 12 }, (_, i) => i + 1).map(n => ({value: String(n), label: `Top ${n}`}))}
                                        placeholder="Top N"
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-[10px]">
                                <thead className="bg-slate-900/50">
                                    <tr className="border-b border-slate-800">
                                        <th className="p-1 text-center">Team A</th>
                                        <th className="p-1 text-center">Team B</th>
                                        <th className="p-1 text-center">Winner</th>
                                        <th className="p-1 text-center">Details</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {comparisonResult.matchups.map((row, i) => (
                                        <React.Fragment key={i}>
                                            <tr className="border-b border-slate-800/50">
                                                <td className="p-1 font-bold text-blue-400 text-center">{row.allianceA || '-'}</td>
                                                <td className="p-1 font-bold text-red-400 transition-colors text-center" data-drop-index={i}>
                                                    <div className="flex items-center justify-center gap-2">
                                                        <div 
                                                            className={`flex items-center gap-2 cursor-pointer active:cursor-grabbing ${draggedIndex === i || touchDraggedIndex === i || selectedSwapIndex === i ? 'opacity-50 scale-105 bg-slate-800/50 rounded px-1 border border-blue-500' : ''} transition-all`}
                                                            onClick={() => handleAllianceClick(i)}
                                                            draggable
                                                            onDragStart={(e) => {
                                                                setDraggedIndex(i);
                                                                e.dataTransfer.effectAllowed = 'move';
                                                            }}
                                                            onDragOver={(e) => {
                                                                e.preventDefault();
                                                                e.dataTransfer.dropEffect = 'move';
                                                            }}
                                                            onDrop={(e) => {
                                                                e.preventDefault();
                                                                handleDropAllianceB(i);
                                                            }}
                                                            onDragEnd={() => setDraggedIndex(null)}
                                                            onTouchStart={() => setTouchDraggedIndex(i)}
                                                            onTouchEnd={handleTouchEnd}
                                                        >
                                                            <i className="fa-solid fa-grip-vertical text-slate-600 text-[10px] mr-1"></i>
                                                            {row.allianceB || '-'}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="p-1 text-center">
                                                    <span className={`px-1 py-0.5 rounded text-white font-bold ${row.winner === row.allianceA ? 'bg-blue-600' : row.winner === row.allianceB ? 'bg-red-600' : 'bg-slate-600'}`}>
                                                        {row.winner}
                                                    </span>
                                                </td>
                                                <td className="p-1 text-center">
                                                    {(row.allianceA || row.allianceB) && (
                                                        <button onClick={() => setDetailedMatchupIndex(prev => prev === i ? null : i)} className={`w-6 h-6 rounded-md text-white text-[10px] transition-colors ${detailedMatchupIndex === i ? 'bg-blue-500' : 'bg-slate-700 hover:bg-slate-600'}`}>
                                                            <i className={`fa-solid ${detailedMatchupIndex === i ? 'fa-minus' : 'fa-plus'}`}></i>
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                            {detailedMatchupIndex === i && (
                                                <tr className="bg-[#020617] animate-fadeIn">
                                                    <td colSpan={4} className="p-0 border-b border-slate-800">
                                                        {row.analysisResult ? (
                                                            <div className="p-2 space-y-2">
                                                                <div className="grid grid-cols-2 gap-2 text-[10px]">
                                                                    <div className="space-y-1 bg-blue-950/20 p-2 rounded-sm border border-blue-900/30">
                                                                        <h4 className="font-bold text-blue-400 text-center uppercase border-b border-blue-900/50 pb-1 mb-1">{row.allianceA} Stats</h4>
                                                                        <div className="flex justify-between"><span className="text-blue-300/70">Total Members:</span><span className="font-mono font-bold text-blue-200">{row.analysisResult.countA}</span></div>
                                                                        <div className="flex justify-between"><span className="text-blue-300/70">Strongest:</span><span className="font-mono font-bold text-emerald-400">{row.analysisResult.strongestA ? formatPower(row.analysisResult.strongestA.power) : 'N/A'}</span></div>
                                                                        <div className="flex justify-between"><span className="text-blue-300/70">Weakest:</span><span className="font-mono font-bold text-red-400">{row.analysisResult.weakestA ? formatPower(row.analysisResult.weakestA.power) : 'N/A'}</span></div>
                                                                        <div className="flex justify-between"><span className="text-blue-300/70">Total Power:</span><span className="font-mono font-bold text-blue-200">{formatPower(row.analysisResult.totalPowerA)}</span></div>
                                                                    </div>
                                                                    <div className="space-y-1 bg-red-950/20 p-2 rounded-sm border border-red-900/30">
                                                                        <h4 className="font-bold text-red-400 text-center uppercase border-b border-red-900/50 pb-1 mb-1">{row.allianceB} Stats</h4>
                                                                        <div className="flex justify-between"><span className="text-red-300/70">Total Members:</span><span className="font-mono font-bold text-red-200">{row.analysisResult.countB}</span></div>
                                                                        <div className="flex justify-between"><span className="text-red-300/70">Strongest:</span><span className="font-mono font-bold text-emerald-400">{row.analysisResult.strongestB ? formatPower(row.analysisResult.strongestB.power) : 'N/A'}</span></div>
                                                                        <div className="flex justify-between"><span className="text-red-300/70">Weakest:</span><span className="font-mono font-bold text-red-400">{row.analysisResult.weakestB ? formatPower(row.analysisResult.weakestB.power) : 'N/A'}</span></div>
                                                                        <div className="flex justify-between"><span className="text-red-300/70">Total Power:</span><span className="font-mono font-bold text-red-200">{formatPower(row.analysisResult.totalPowerB)}</span></div>
                                                                    </div>
                                                                </div>
                                                                <div className="space-y-1.5 p-1.5 md:p-2 bg-[#0f172a]/40 border border-slate-800 rounded-sm mt-2">
                                                                    <h3 className="text-center font-bold uppercase text-slate-400 tracking-[0.3em] text-[9px] mb-1">Analysis Result</h3>
                                                                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 text-xs text-center">
                                                                        <AnalysisMetricDisplay label="Strongest Player" metric={row.analysisResult.strongestPlayerMetric} />
                                                                        <AnalysisMetricDisplay label="Weakest Player" metric={row.analysisResult.weakestPlayerMetric} />
                                                                        <AnalysisMetricDisplay label="Relative Power" metric={row.analysisResult.relativePowerMetric} />
                                                                        <AnalysisMetricDisplay label="Correction Factor" metric={row.analysisResult.correctionFactorMetric} />
                                                                    </div>
                                                                    <div className="flex items-center justify-center flex-wrap pt-2">
                                                                        <div className="w-full rounded-sm border bg-[#1c0f13] border-red-500/40 flex overflow-hidden shadow-xl">
                                                                            <div className="flex-1 p-2 flex flex-col items-center justify-center space-y-1">
                                                                                <div className="flex items-center justify-center flex-wrap gap-x-1 gap-y-1">
                                                                                    <span className="px-3 py-0.5 text-sm font-black text-white bg-blue-600 border border-blue-400/50 rounded-sm">{row.allianceA || 'A'}</span>
                                                                                    <span className="text-slate-500 font-bold text-sm">VS</span>
                                                                                    <span className="px-3 py-0.5 text-sm font-black text-white bg-red-600 border border-red-400/50 rounded-sm">{row.allianceB || 'B'}</span>
                                                                                    <span className="text-slate-600 text-lg font-bold mx-1">=&gt;</span>
                                                                                </div>
                                                                                <div className="text-xs md:text-base text-center whitespace-nowrap">
                                                                                    <span className={`font-black ${row.analysisResult.winner === row.allianceA ? 'text-blue-400' : 'text-red-400'}`}>{row.analysisResult.winner}</span>
                                                                                    <span className="text-slate-400 mx-1">can win with</span>
                                                                                    <span className="font-black text-white">{formatPercentage(row.analysisResult.winPercentage)}</span>
                                                                                    <span className="text-slate-400 ml-1">chance</span>
                                                                                </div>
                                                                            </div>
                                                                            <div className="w-16 border-l border-slate-800 flex items-center justify-center bg-yellow-500/10 border-yellow-500/20">
                                                                                <button 
                                                                                    onClick={() => setModalContent({
                                                                                        title: 'Prediction Accuracy Guidelines',
                                                                                        items: [
                                                                                            { label: '1. This tool cannot guarantee 100% accuracy, but its reliability improves as more players participate in the comparison.' },
                                                                                            { label: '2. A larger number of participating players produces more stable and meaningful results.' },
                                                                                            { label: '3. When the final percentage is close to 50%, the outcome becomes harder to predict and requires more time to secure a clear advantage.' },
                                                                                            { label: '4. In near-even scenarios, the risk of losing increases and the result depends heavily on how many players your alliance can contribute.' }
                                                                                        ]
                                                                                    })}
                                                                                    className="w-8 h-8 bg-yellow-400 text-black rounded-sm flex items-center justify-center hover:bg-yellow-300 transition-colors shadow-lg border-2 border-black"
                                                                                    title="Accuracy Guidelines"
                                                                                >
                                                                                    <i className="fa-solid fa-triangle-exclamation text-lg"></i>
                                                                                </button>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className="flex w-full divide-x divide-slate-800 mt-2">
                                                                    <div className="w-1/2 bg-blue-950/10 p-1 md:p-2 min-w-0">
                                                                        <div className="flex justify-between items-center mb-2 px-1 md:px-2 border-b border-blue-900/30 pb-1">
                                                                            <span className="text-[10px] font-black text-blue-500 uppercase tracking-wider truncate">{row.allianceA || 'N/A'}</span>
                                                                            <span className="text-[9px] text-blue-400/60 font-bold shrink-0 ml-1">TOP {svsTopN}</span>
                                                                        </div>
                                                                        <div className="space-y-0.5">
                                                                            {row.allianceA && teamAStats?.allianceComparisonData.get(row.allianceA)?.topNPlayers.map((p, idx) => (
                                                                                <div key={idx} className="flex justify-between items-center px-1 md:px-2 py-1 hover:bg-blue-900/20 rounded gap-1 md:gap-2">
                                                                                    <div className="flex items-center space-x-1 md:space-x-2 min-w-0">
                                                                                        <span className="text-[9px] font-mono text-blue-600/70 w-3 shrink-0">{idx + 1}</span>
                                                                                        <span className="text-[10px] font-bold text-blue-100 truncate">{p.name}</span>
                                                                                    </div>
                                                                                    <span className="text-[10px] font-mono text-emerald-500 whitespace-nowrap shrink-0">{formatPower(p.power)}</span>
                                                                                </div>
                                                                            ))}
                                                                            {(!row.allianceA || !teamAStats?.allianceComparisonData.get(row.allianceA)) && <div className="text-center text-[10px] text-slate-600 py-2 italic">No Data</div>}
                                                                        </div>
                                                                    </div>
                                                                    <div className="w-1/2 bg-red-950/10 p-1 md:p-2 min-w-0">
                                                                        <div className="flex justify-between items-center mb-2 px-1 md:px-2 border-b border-red-900/30 pb-1">
                                                                            <span className="text-[10px] font-black text-red-500 uppercase tracking-wider truncate">{row.allianceB || 'N/A'}</span>
                                                                            <span className="text-[9px] text-red-400/60 font-bold shrink-0 ml-1">TOP {svsTopN}</span>
                                                                        </div>
                                                                        <div className="space-y-0.5">
                                                                            {row.allianceB && teamBStats?.allianceComparisonData.get(row.allianceB)?.topNPlayers.map((p, idx) => (
                                                                                <div key={idx} className="flex justify-between items-center px-1 md:px-2 py-1 hover:bg-red-900/20 rounded gap-1 md:gap-2">
                                                                                    <div className="flex items-center space-x-1 md:space-x-2 min-w-0">
                                                                                        <span className="text-[9px] font-mono text-red-600/70 w-3 shrink-0">{idx + 1}</span>
                                                                                        <span className="text-[10px] font-bold text-red-100 truncate">{p.name}</span>
                                                                                    </div>
                                                                                    <span className="text-[10px] font-mono text-emerald-500 whitespace-nowrap shrink-0">{formatPower(p.power)}</span>
                                                                                </div>
                                                                            ))}
                                                                            {(!row.allianceB || !teamBStats?.allianceComparisonData.get(row.allianceB)) && <div className="text-center text-[10px] text-slate-600 py-2 italic">No Data</div>}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div className="text-center text-slate-500 py-4 text-xs">No analysis data available for this matchup.</div>
                                                        )}
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {modalContent && createPortal(
                <div className="fixed inset-0 z-[500] flex items-center justify-center bg-black/80 backdrop-blur-md animate-fadeIn p-4" onClick={() => setModalContent(null)}>
                    <div className="bg-[#0a1120] border border-slate-800 rounded-md w-full max-w-sm p-6 shadow-2xl animate-zoomIn" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="font-bold text-white text-lg uppercase tracking-tight">{modalContent.title}</h3>
                            <button onClick={() => setModalContent(null)} className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors"><i className="fa-solid fa-xmark"></i></button>
                        </div>
                        <div className="max-h-[60vh] overflow-y-auto custom-scrollbar space-y-2">
                            {modalContent.items.map((item, idx) => (
                                <div key={idx} className="flex justify-between items-center p-3 bg-slate-900/50 rounded-sm border border-slate-800">
                                    <span className="text-sm font-bold text-slate-200">{item.label}</span>
                                    {(item.value || item.subValue) && (
                                        <div className="flex flex-col items-end ml-2 shrink-0">
                                            {item.value && <span className="text-xs font-mono text-slate-400">{item.value}</span>}
                                            {item.subValue && <span className="text-xs font-mono font-black text-emerald-500">{item.subValue}</span>}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    </div>
  );
};

export default FourVsFourView;
