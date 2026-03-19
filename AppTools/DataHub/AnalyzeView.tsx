
import React, { useState, useMemo, useEffect } from 'react';
import { PlayerData } from '../../types/types';
import CustomSelect from '../../components/CustomSelect';
import FourVsFourView from './FourVsFourView';
import { sounds } from '../../utils/sounds';

interface AnalyzeViewProps {
  players: PlayerData[];
  serverList: string[];
  onContactAdmin: () => void;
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

const StatRow: React.FC<{ label: string; value: string | number; color?: 'blue' | 'red' | 'gray'; onClick?: () => void }> = ({ label, value, color = 'gray', onClick }) => {
    const colorClasses = {
        blue: 'bg-blue-900/50 border-blue-700/50 text-blue-300',
        red: 'bg-red-900/50 border-red-700/50 text-red-300',
        gray: 'bg-slate-800/50 border-slate-700/50 text-slate-300'
    };
    return (
        <div 
            onClick={onClick}
            className={`flex justify-between items-center text-[10px] py-0.5 px-1.5 bg-slate-900/50 border border-slate-800/50 rounded-md ${onClick ? 'cursor-pointer hover:bg-slate-800 hover:border-slate-600 transition-all active:scale-[0.99]' : ''}`}
        >
            <span className={`font-semibold ${onClick ? 'text-white underline decoration-dotted underline-offset-2 decoration-slate-600 group-hover:text-blue-200' : 'text-slate-400'}`}>{label}</span>
            <span className={`font-black tracking-tight px-1 py-0 rounded ${colorClasses[color]}`}>{value}</span>
        </div>
    );
};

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


let cachedAnalyzeMode: '1vs1' | 'svs' | 'xvsx' = '1vs1';
let cachedSelectedServerA = '';
let cachedSelectedAllianceA = '';
let cachedSelectedServerB = '';
let cachedSelectedAllianceB = '';

const AnalyzeView: React.FC<AnalyzeViewProps> = ({ players, serverList, onContactAdmin }) => {
  const [analyzeMode, setAnalyzeMode] = useState<'1vs1' | 'svs' | 'xvsx'>(cachedAnalyzeMode);
  
  const [selectedServerA, setSelectedServerA] = useState(cachedSelectedServerA);
  const [selectedAllianceA, setSelectedAllianceA] = useState(cachedSelectedAllianceA);
  const [selectedServerB, setSelectedServerB] = useState(cachedSelectedServerB);
  const [selectedAllianceB, setSelectedAllianceB] = useState(cachedSelectedAllianceB);
  
  const [viewingMembersOf, setViewingMembersOf] = useState<'A' | 'B' | null>(null);
  const [modalContent, setModalContent] = useState<{ title: string; items: { label: string; value?: string; subValue?: string }[] } | null>(null);

  // Cache state to persist across unmounts
  React.useEffect(() => { cachedAnalyzeMode = analyzeMode; }, [analyzeMode]);
  React.useEffect(() => { cachedSelectedServerA = selectedServerA; }, [selectedServerA]);
  React.useEffect(() => { cachedSelectedAllianceA = selectedAllianceA; }, [selectedAllianceA]);
  React.useEffect(() => { cachedSelectedServerB = selectedServerB; }, [selectedServerB]);
  React.useEffect(() => { cachedSelectedAllianceB = selectedAllianceB; }, [selectedAllianceB]);

  // --- 1vs1 LOGIC ---
  const alliancesInServerA = useMemo(() => {
    if (!selectedServerA) return [];
    const serverPlayers = players.filter(p => p.server === selectedServerA);
    const allianceNames = Array.from(new Set(serverPlayers.map(p => p.alliance)));

    const alliancesWithPower = allianceNames.map(allianceName => {
      const top200Power = serverPlayers
        .filter(p => p.alliance === allianceName)
        .sort((a, b) => b.power - a.power)
        .slice(0, 200)
        .reduce((sum, p) => sum + p.power, 0);
      return { name: allianceName, power: top200Power };
    });

    return alliancesWithPower.sort((a, b) => b.power - a.power).map(a => a.name);
  }, [players, selectedServerA]);

  const alliancesInServerB = useMemo(() => {
    if (!selectedServerB) return [];
    const serverPlayers = players.filter(p => p.server === selectedServerB);
    const allianceNames = Array.from(new Set(serverPlayers.map(p => p.alliance)));

    const alliancesWithPower = allianceNames.map(allianceName => {
      const top200Power = serverPlayers
        .filter(p => p.alliance === allianceName)
        .sort((a, b) => b.power - a.power)
        .slice(0, 200)
        .reduce((sum, p) => sum + p.power, 0);
      return { name: allianceName, power: top200Power };
    });
    
    return alliancesWithPower.sort((a, b) => b.power - a.power).map(a => a.name);
  }, [players, selectedServerB]);

  const allianceDataA = useMemo(() => {
    if (!selectedServerA || !selectedAllianceA) return null;
    const members = players.filter(p => p.server === selectedServerA && p.alliance === selectedAllianceA).sort((a,b) => b.power - a.power);
    if (members.length === 0) return null;
    return {
      members,
      count: members.length,
      strongest: members[0].power,
      strongestPlayer: members[0],
      weakest: members[members.length - 1].power,
      weakestPlayer: members[members.length - 1],
      totalPower: members.reduce((sum, p) => sum + p.power, 0),
    };
  }, [players, selectedServerA, selectedAllianceA]);

  const allianceDataB = useMemo(() => {
    if (!selectedServerB || !selectedAllianceB) return null;
    const members = players.filter(p => p.server === selectedServerB && p.alliance === selectedAllianceB).sort((a,b) => b.power - a.power);
    if (members.length === 0) return null;
    return {
      members,
      count: members.length,
      strongest: members[0].power,
      strongestPlayer: members[0],
      weakest: members[members.length - 1].power,
      weakestPlayer: members[members.length - 1],
      totalPower: members.reduce((sum, p) => sum + p.power, 0),
    };
  }, [players, selectedServerB, selectedAllianceB]);
  
  const oneVsOneComparisonResults = useMemo(() => {
    if (!allianceDataA || !allianceDataB || !selectedServerA || !selectedAllianceB) return null;

    const createMetric = (logDiff: number, nameA: string, nameB: string): AnalysisMetric => {
      return {
        value: Math.exp(Math.abs(logDiff)) - 1,
        winner: logDiff >= 0 ? nameA : nameB,
        color: logDiff >= 0 ? 'blue' : 'red',
      };
    };
    
    const logRatioDiff = (valA: number, valB: number): number => {
        if (valA <= 0 || valB <= 0) return 0;
        return Math.log(valA / valB);
    };

    const strongestDiff = logRatioDiff(allianceDataA.strongest, allianceDataB.strongest);
    const weakestDiff = logRatioDiff(allianceDataA.weakest, allianceDataB.weakest);

    const minCountTop = Math.min(allianceDataA.count, allianceDataB.count);
    const groupAPower = allianceDataA.members.slice(0, minCountTop).reduce((sum, p) => sum + p.power, 0);
    const groupBPower = allianceDataB.members.slice(0, minCountTop).reduce((sum, p) => sum + p.power, 0);
    const relativePowerDiff = logRatioDiff(groupAPower, groupBPower);
    
    const serverAPlayers = players.filter(p => p.server === selectedServerA);
    const serverBPlayers = players.filter(p => p.server === selectedServerB);
    const weakestOnServerA = serverAPlayers.length > 0 ? Math.min(...serverAPlayers.map(p => p.power)) : allianceDataA.weakest;
    const weakestOnServerB = serverBPlayers.length > 0 ? Math.min(...serverBPlayers.map(p => p.power)) : allianceDataB.weakest;
    const minCount = Math.min(allianceDataA.count, allianceDataB.count);
    const knownTailPowerA = allianceDataA.members.slice(minCount).reduce((sum, p) => sum + p.power, 0);
    const estimatedTailPowerA = Math.max(0, 100 - allianceDataA.count) * weakestOnServerA;
    const totalTailPowerA = knownTailPowerA + estimatedTailPowerA;
    const knownTailPowerB = allianceDataB.members.slice(minCount).reduce((sum, p) => sum + p.power, 0);
    const estimatedTailPowerB = Math.max(0, 100 - allianceDataB.count) * weakestOnServerB;
    const totalTailPowerB = knownTailPowerB + estimatedTailPowerB;
    const correctionFactorDiff = logRatioDiff(totalTailPowerA, totalTailPowerB);
    
    const strongestPlayerMetric = createMetric(strongestDiff, selectedAllianceA, selectedAllianceB);
    const weakestPlayerMetric = createMetric(weakestDiff, selectedAllianceA, selectedAllianceB);
    const relativePowerMetric = createMetric(relativePowerDiff, selectedAllianceA, selectedAllianceB);
    const correctionFactorMetric = createMetric(correctionFactorDiff, selectedAllianceA, selectedAllianceB);
    
    const strongestPoints = strongestPlayerMetric.value * 100 * (strongestPlayerMetric.winner === selectedAllianceA ? 1 : -1);
    const weakestPoints = weakestPlayerMetric.value * 100 * (weakestPlayerMetric.winner === selectedAllianceA ? 1 : -1);
    const relativePoints = relativePowerMetric.value * 100 * (relativePowerMetric.winner === selectedAllianceA ? 1 : -1);
    const correctionPoints = correctionFactorMetric.value * 100 * (correctionFactorMetric.winner === selectedAllianceA ? 1 : -1);

    const totalAdvantagePoints = strongestPoints + weakestPoints + relativePoints + correctionPoints;
    
    let allianceAPercentage = 50 + totalAdvantagePoints;
    allianceAPercentage = Math.max(0.01, Math.min(99.99, allianceAPercentage));
    const allianceBPercentage = 100 - allianceAPercentage;

    return {
        strongestPlayerMetric,
        weakestPlayerMetric,
        relativePowerMetric,
        correctionFactorMetric,
        winner: allianceAPercentage >= allianceBPercentage ? selectedAllianceA : selectedAllianceB,
        winPercentage: Math.max(allianceAPercentage, allianceBPercentage) / 100,
    }
  }, [allianceDataA, allianceDataB, selectedAllianceA, selectedAllianceB, selectedServerA, selectedServerB, players]);
  
  const membersToShow = useMemo(() => {
    if (viewingMembersOf === 'A') return allianceDataA?.members;
    if (viewingMembersOf === 'B') return allianceDataB?.members;
    return null;
  }, [viewingMembersOf, allianceDataA, allianceDataB]);

  const allianceNameToShow = useMemo(() => {
    if (viewingMembersOf === 'A') return selectedAllianceA;
    if (viewingMembersOf === 'B') return selectedAllianceB;
    return '';
  }, [viewingMembersOf, selectedAllianceA, selectedAllianceB]);
  
  // --- SVS LOGIC ---
  const [svsTopN, setSvsTopN] = useState(4); // Default to Top 4 for SVS details
  const [detailedMatchupIndex, setDetailedMatchupIndex] = useState<number | null>(null);
  
  const calculateServerStats = (serverName: string) => {
    if (!serverName) return null;
    const serverPlayers = players.filter(p => p.server === serverName && p.alliance && p.alliance !== 'N/A' && p.alliance.trim() !== '-' && p.alliance.trim() !== '').sort((a,b) => b.power - a.power);
    if (serverPlayers.length === 0) return null;

    const top200Players = serverPlayers.slice(0, 200);
    const top3Players = serverPlayers.slice(0, 3);
    const top3PlayerPower = top3Players.reduce((sum, p) => sum + p.power, 0);

    const alliancePowerMap = new Map<string, number>();
    serverPlayers.forEach(p => {
        alliancePowerMap.set(p.alliance, (alliancePowerMap.get(p.alliance) || 0) + p.power);
    });
    
    const uniqueAllianceNamesInTop200: string[] = Array.from(new Set(top200Players.map(p => p.alliance)));
    const sortedAllianceNames = uniqueAllianceNamesInTop200.sort((a, b) => (alliancePowerMap.get(b) || 0) - (alliancePowerMap.get(a) || 0));

    const topPlayersFromTopAlliances: (PlayerData & { allianceRank: number })[] = [];
    const allianceComparisonData = new Map<string, { 
        totalPowerOfTopN: number, 
        topNPlayers: PlayerData[],
        allMembers: PlayerData[],
        strongest: PlayerData,
        weakest: PlayerData,
        totalPower: number,
        count: number
    }>();

    sortedAllianceNames.forEach(allianceName => {
        const allianceMembers = serverPlayers.filter(p => p.alliance === allianceName);
        const topNPlayers = allianceMembers.slice(0, svsTopN);
        
        if (allianceMembers.length > 0) {
            topNPlayers.forEach((player, index) => {
                topPlayersFromTopAlliances.push({ ...player, allianceRank: index + 1 });
            });
            const totalPowerOfTopN = topNPlayers.reduce((sum, p) => sum + p.power, 0);
            const totalPower = allianceMembers.reduce((sum, p) => sum + p.power, 0);
            const strongest = allianceMembers[0];
            const weakest = allianceMembers[allianceMembers.length - 1];

            allianceComparisonData.set(allianceName, { 
                totalPowerOfTopN, 
                topNPlayers,
                allMembers: allianceMembers,
                strongest,
                weakest,
                totalPower,
                count: allianceMembers.length
            });
        }
    });
    
    const top12AllianceNames = Array.from(alliancePowerMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 12).map(a => a[0]);
    const totalPowerTop12Alliances = top12AllianceNames.reduce((sum, name) => sum + (alliancePowerMap.get(name) || 0), 0);

    return {
        serverName,
        totalPowerTop200: top200Players.reduce((sum, p) => sum + p.power, 0),
        strongestPlayerPower: top200Players[0]?.power || 0,
        strongestPlayer: top200Players[0] || null,
        weakestPlayerTop200Power: top200Players.length > 0 ? top200Players[top200Players.length - 1].power : 0,
        weakestPlayer: top200Players.length > 0 ? top200Players[top200Players.length - 1] : null,
        uniqueAlliancesInTop200: uniqueAllianceNamesInTop200.length,
        totalPowerTop12Alliances,
        topPlayersFromTopAlliances,
        allianceComparisonData,
        sortedAllianceNames,
        top3PlayerPower,
    };
  }

  const serverStatsA = useMemo(() => calculateServerStats(selectedServerA), [players, selectedServerA, svsTopN]);
  const serverStatsB = useMemo(() => calculateServerStats(selectedServerB), [players, selectedServerB, svsTopN]);
  
  const [svsCustomOrderB, setSvsCustomOrderB] = useState<number[]>([]);
  const [draggedSvsIndex, setDraggedSvsIndex] = useState<number | null>(null);
  const [touchDraggedSvsIndex, setTouchDraggedSvsIndex] = useState<number | null>(null);
  const [selectedSwapIndex, setSelectedSwapIndex] = useState<number | null>(null);

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchDraggedSvsIndex === null) return;
    const touch = e.changedTouches[0];
    const element = document.elementFromPoint(touch.clientX, touch.clientY);
    const dropTarget = element?.closest('[data-drop-index]');
    if (dropTarget) {
      const targetIndex = parseInt(dropTarget.getAttribute('data-drop-index') || '-1');
      if (targetIndex !== -1) {
        handleDropSvsAllianceB(targetIndex);
      }
    }
    setTouchDraggedSvsIndex(null);
  };

  useEffect(() => {
    const numRows = Math.max(serverStatsA?.sortedAllianceNames.length || 0, serverStatsB?.sortedAllianceNames.length || 0);
    setSvsCustomOrderB(Array.from({ length: numRows }, (_, i) => i));
  }, [serverStatsA, serverStatsB]);

  const moveSvsAllianceB = (index: number, direction: 'up' | 'down') => {
    setSvsCustomOrderB(prev => {
      const newOrder = [...prev];
      if (direction === 'up' && index > 0) {
        [newOrder[index], newOrder[index - 1]] = [newOrder[index - 1], newOrder[index]];
      } else if (direction === 'down' && index < newOrder.length - 1) {
        [newOrder[index], newOrder[index + 1]] = [newOrder[index + 1], newOrder[index]];
      }
      return newOrder;
    });
  };

  const handleDropSvsAllianceB = (targetIndex: number) => {
    const sourceIndex = draggedSvsIndex !== null ? draggedSvsIndex : touchDraggedSvsIndex;
    if (sourceIndex === null || sourceIndex === targetIndex) return;
    
    setSvsCustomOrderB(prev => {
      const newOrder = [...prev];
      const temp = newOrder[sourceIndex];
      newOrder[sourceIndex] = newOrder[targetIndex];
      newOrder[targetIndex] = temp;
      return newOrder;
    });
    setDraggedSvsIndex(null);
    setTouchDraggedSvsIndex(null);
  };

  const handleAllianceClick = (index: number) => {
    if (selectedSwapIndex === null) {
      setSelectedSwapIndex(index);
    } else {
      if (selectedSwapIndex !== index) {
        setSvsCustomOrderB(prev => {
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

  const svsComparisonResults = useMemo(() => {
    if (!serverStatsA || !serverStatsB) return null;

    const createMetric = (valA: number, valB: number, higherIsBetter = true) => {
        const total = valA + valB;
        if (total === 0) return { value: 0, winner: 'Tie'};
        const value = Math.abs(valA - valB) / (total / 2);
        let winner;
        if (valA === valB) {
            winner = 'Tie';
        } else if (higherIsBetter) {
            winner = valA > valB ? serverStatsA.serverName : serverStatsB.serverName;
        } else {
            winner = valA < valB ? serverStatsA.serverName : serverStatsB.serverName;
        }
        return { value, winner };
    };
    
    let matchupScoreA = 0;
    let matchupScoreB = 0;
    const points = [10, 5, 3];
    const numAllianceRows = Math.max(serverStatsA.sortedAllianceNames.length, serverStatsB.sortedAllianceNames.length);

    for (let i = 0; i < numAllianceRows; i++) {
        const allianceAName = serverStatsA.sortedAllianceNames[i];
        const mappedIndex = svsCustomOrderB[i] !== undefined ? svsCustomOrderB[i] : i;
        const allianceBName = serverStatsB.sortedAllianceNames[mappedIndex];
        let winner: 'A' | 'B' | 'Tie' = 'Tie';

        if (allianceAName && !allianceBName) {
            winner = 'A';
        } else if (!allianceAName && allianceBName) {
            winner = 'B';
        } else if (allianceAName && allianceBName) {
            const powerA = serverStatsA.allianceComparisonData.get(allianceAName)?.totalPowerOfTopN || 0;
            const powerB = serverStatsB.allianceComparisonData.get(allianceBName)?.totalPowerOfTopN || 0;
            if (powerA > powerB) winner = 'A';
            if (powerB > powerA) winner = 'B';
        }
        
        const pointValue = points[i] ?? 2;
        if (winner === 'A') matchupScoreA += pointValue;
        else if (winner === 'B') matchupScoreB += pointValue;
    }

    const matchupScoreMetric = {
        value: Math.abs(matchupScoreA - matchupScoreB) / 100,
        winner: matchupScoreA > matchupScoreB ? serverStatsA.serverName : (matchupScoreB > matchupScoreA ? serverStatsB.serverName : 'Tie')
    };

    let rawMetricsData = [
        // Ensure only one server power metric is used. 'Top 12 Alliances Power' removed as it's duplicate/redundant in this dataset.
        { label: 'Server Power (Top 200)', ...createMetric(serverStatsA.totalPowerTop200, serverStatsB.totalPowerTop200) },
        { label: 'Alliance Representation Gap', ...createMetric(serverStatsA.uniqueAlliancesInTop200, serverStatsB.uniqueAlliancesInTop200) },
        { label: 'Strongest Player Power Difference', ...createMetric(serverStatsA.strongestPlayerPower, serverStatsB.strongestPlayerPower) },
        { label: 'Weakest Player Power Difference', ...createMetric(serverStatsA.weakestPlayerTop200Power, serverStatsB.weakestPlayerTop200Power) },
        { label: 'Server Matchup Score', ...matchupScoreMetric }
    ];

    const totalTop3Power = serverStatsA.top3PlayerPower + serverStatsB.top3PlayerPower;
    if (totalTop3Power > 0) {
        const top3PowerDiff = Math.abs(serverStatsA.top3PlayerPower - serverStatsB.top3PlayerPower) / (totalTop3Power / 2);
        const applyMultiplier = top3PowerDiff > 0.10;

        if (applyMultiplier) {
            rawMetricsData = rawMetricsData.map(metric => {
                if (metric.label === 'Strongest Player Power Difference') {
                    return { ...metric, value: metric.value * 1.5 };
                }
                return metric;
            });
        }
    }

    let totalA = 0;
    let totalB = 0;
    rawMetricsData.forEach(m => {
        if (m.winner === serverStatsA.serverName) totalA += m.value * 100;
        else if (m.winner === serverStatsB.serverName) totalB += m.value * 100;
    });

    const advantagePoints = totalA - totalB;
    let serverAChance = 50 + advantagePoints;
    serverAChance = Math.max(0, Math.min(100, serverAChance));
    const serverBChance = 100 - serverAChance;

    const winnerName = totalA >= totalB ? serverStatsA.serverName : serverStatsB.serverName;
    const winChance = Math.max(serverAChance, serverBChance) / 100;

    return {
        metrics: rawMetricsData.map(m => ({...m, value: formatPercentage(m.value)})),
        totalA, totalB,
        winner: winnerName,
        winPercentage: winChance,
    };
  }, [serverStatsA, serverStatsB, svsTopN, svsCustomOrderB]);

  const svsComparisonTableData = useMemo(() => {
    if (!serverStatsA || !serverStatsB) return [];
    const results = [];
    const numRows = Math.max(serverStatsA.sortedAllianceNames.length, serverStatsB.sortedAllianceNames.length);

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

    for (let i = 0; i < numRows; i++) {
        const allianceAName = serverStatsA.sortedAllianceNames[i] || '-';
        const mappedIndex = svsCustomOrderB[i] !== undefined ? svsCustomOrderB[i] : i;
        const allianceBName = serverStatsB.sortedAllianceNames[mappedIndex] || '-';
        let winner = 'Tie';
        let color = 'text-slate-500';
        let analysisResult = null;

        const dataA = serverStatsA.allianceComparisonData.get(allianceAName);
        const dataB = serverStatsB.allianceComparisonData.get(allianceBName);

        if (allianceAName !== '-' && allianceBName === '-') {
            winner = allianceAName;
            color = 'text-blue-400';
        } else if (allianceAName === '-' && allianceBName !== '-') {
            winner = allianceBName;
            color = 'text-red-400';
        } else if (dataA && dataB) {
            const strongestDiff = logRatioDiff(dataA.strongest.power, dataB.strongest.power);
            const weakestDiff = logRatioDiff(dataA.weakest.power, dataB.weakest.power);
            const minCountTop = Math.min(dataA.count, dataB.count);
            const groupAPower = dataA.allMembers.slice(0, minCountTop).reduce((sum, p) => sum + p.power, 0);
            const groupBPower = dataB.allMembers.slice(0, minCountTop).reduce((sum, p) => sum + p.power, 0);
            const relativePowerDiff = logRatioDiff(groupAPower, groupBPower);
            
            // Correction factor logic
            const serverAPlayers = players.filter(p => p.server === serverStatsA.serverName);
            const serverBPlayers = players.filter(p => p.server === serverStatsB.serverName);
            const weakestOnServerA = serverAPlayers.length > 0 ? Math.min(...serverAPlayers.map(p => p.power)) : dataA.weakest.power;
            const weakestOnServerB = serverBPlayers.length > 0 ? Math.min(...serverBPlayers.map(p => p.power)) : dataB.weakest.power;
            
            const minCount = Math.min(dataA.count, dataB.count);
            const knownTailPowerA = dataA.allMembers.slice(minCount).reduce((sum, p) => sum + p.power, 0);
            const estimatedTailPowerA = Math.max(0, 100 - dataA.count) * weakestOnServerA;
            const totalTailPowerA = knownTailPowerA + estimatedTailPowerA;
            
            const knownTailPowerB = dataB.allMembers.slice(minCount).reduce((sum, p) => sum + p.power, 0);
            const estimatedTailPowerB = Math.max(0, 100 - dataB.count) * weakestOnServerB;
            const totalTailPowerB = knownTailPowerB + estimatedTailPowerB;
            
            const correctionFactorDiff = logRatioDiff(totalTailPowerA, totalTailPowerB);

            const strongestPlayerMetric = createMetric(strongestDiff, allianceAName, allianceBName);
            const weakestPlayerMetric = createMetric(weakestDiff, allianceAName, allianceBName);
            const relativePowerMetric = createMetric(relativePowerDiff, allianceAName, allianceBName);
            const correctionFactorMetric = createMetric(correctionFactorDiff, allianceAName, allianceBName);
            
            const strongestPoints = strongestPlayerMetric.value * 100 * (strongestPlayerMetric.winner === allianceAName ? 1 : -1);
            const weakestPoints = weakestPlayerMetric.value * 100 * (weakestPlayerMetric.winner === allianceAName ? 1 : -1);
            const relativePoints = relativePowerMetric.value * 100 * (relativePowerMetric.winner === allianceAName ? 1 : -1);
            const correctionPoints = correctionFactorMetric.value * 100 * (correctionFactorMetric.winner === allianceAName ? 1 : -1);

            const totalAdvantagePoints = strongestPoints + weakestPoints + relativePoints + correctionPoints;
            
            let allianceAPercentage = 50 + totalAdvantagePoints;
            allianceAPercentage = Math.max(0.01, Math.min(99.99, allianceAPercentage));
            
            winner = allianceAPercentage >= 50 ? allianceAName : allianceBName;
            color = allianceAPercentage >= 50 ? 'text-blue-400' : 'text-red-400';
            
            analysisResult = {
                strongestPlayerMetric,
                weakestPlayerMetric,
                relativePowerMetric,
                correctionFactorMetric,
                strongestA: dataA.strongest,
                strongestB: dataB.strongest,
                weakestA: dataA.weakest,
                weakestB: dataB.weakest,
                totalPowerA: dataA.totalPower,
                totalPowerB: dataB.totalPower,
                countA: dataA.count,
                countB: dataB.count,
                winner: winner,
                winPercentage: Math.max(allianceAPercentage, 100 - allianceAPercentage) / 100
            };
        }
        
        results.push({ allianceA: allianceAName, allianceB: allianceBName, winner, color, analysisResult });
    }
    return results;
  }, [serverStatsA, serverStatsB, svsTopN, svsCustomOrderB]);


  return (
    <div className="h-full flex flex-col landscape:flex-row overflow-hidden relative">
        <div className="shrink-0 p-2 md:p-8 pb-2 flex justify-center space-x-2 landscape:flex-col landscape:space-x-0 landscape:space-y-2 landscape:w-48 landscape:justify-start landscape:p-4 bg-[#020617] relative z-10 landscape:border-r border-slate-800">
            <div className="flex landscape:flex-col items-center landscape:items-stretch bg-slate-900/50 p-1 rounded-sm border border-slate-800">
                <button onClick={() => setAnalyzeMode('1vs1')} className={`h-9 px-6 text-[10px] font-black uppercase rounded-sm transition-all ${analyzeMode === '1vs1' ? 'bg-slate-700 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}>1VS1</button>
                <button onClick={() => setAnalyzeMode('svs')} className={`h-9 px-6 text-[10px] font-black uppercase rounded-sm transition-all ${analyzeMode === 'svs' ? 'bg-slate-700 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}>SVS</button>
                <button onClick={() => setAnalyzeMode('xvsx')} className={`h-9 px-6 text-[10px] font-black rounded-sm transition-all ${analyzeMode === 'xvsx' ? 'bg-slate-700 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}>xVSx</button>
                <div className="w-px h-6 landscape:w-full landscape:h-px bg-slate-700/50 my-auto mx-1 landscape:my-1"></div>
                <button 
                    onClick={onContactAdmin}
                    className="h-9 px-3 rounded-sm transition-all hover:bg-slate-800 flex items-center gap-2 group active:scale-95"
                >
                    <div className="w-6 h-6 bg-blue-600 rounded-md flex items-center justify-center shadow-lg shadow-blue-500/20 group-hover:scale-110 transition-transform">
                        <i className="fa-solid fa-paper-plane text-white text-xs"></i>
                    </div>
                    <div className="flex flex-col items-start justify-center">
                        <span className="text-[9px] font-black uppercase tracking-widest leading-none text-slate-300 group-hover:text-white">Contact</span>
                        <span className="text-[7px] font-bold text-blue-500 uppercase tracking-widest leading-none mt-0.5 group-hover:text-blue-400">Admins</span>
                    </div>
                </button>
            </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar w-full relative flex flex-col">
            <div className={`p-1 md:p-3 pt-1 space-y-1 md:space-y-2 ${analyzeMode === 'xvsx' ? 'flex-1 flex flex-col' : ''}`}>
                {analyzeMode === '1vs1' && (
                    <div className="animate-fadeIn space-y-1 md:space-y-2">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-1 md:gap-2">
                            {/* Alliance A */}
                           <div className="p-1.5 md:p-2 border border-blue-700/50 bg-blue-950/20 rounded-sm space-y-1">
    {/* Removed the Alliance A title row. 
        If you still need the 'Members' button, you could place it inside the stat rows below. */}
    
    <div className="flex flex-row gap-1">
        <div className="flex-1">
            <CustomSelect 
                value={selectedServerA} 
                onChange={val => { setSelectedServerA(val); setSelectedAllianceA(''); }} 
                options={[{value: '', label: 'Select Server A'}, ...serverList.map(s => ({value: s, label: s}))]}
                placeholder="Select Server A"
                searchable={true}
                numericSearchOnly={true}
            />
        </div>

        <div className="flex-1">
            <CustomSelect 
                value={selectedAllianceA} 
                onChange={val => setSelectedAllianceA(val)} 
                disabled={!selectedServerA} 
                options={[{value: '', label: 'Select Alliance A'}, ...alliancesInServerA.map(a => ({value: a, label: a}))]}
                placeholder="Select Alliance A"
                searchable={true}
            />
        </div>
    </div>

    {allianceDataA && (
        <div className="space-y-0.5 pt-1 border-t border-blue-700/30">
            <StatRow 
                label="Number of players" 
                value={allianceDataA.count} 
                color="blue" 
                onClick={() => setViewingMembersOf('A')} 
            />
            <StatRow 
                label="Strongest player" 
                value={formatPower(allianceDataA.strongest)} 
                color="blue" 
                onClick={() => setModalContent({
                    title: `Strongest Player (${selectedAllianceA})`,
                    items: [{ label: allianceDataA.strongestPlayer.name, value: `Rank: ${allianceDataA.strongestPlayer.rank}`, subValue: formatPower(allianceDataA.strongestPlayer.power) }]
                })}
            />
            <StatRow 
                label="Weakest player" 
                value={formatPower(allianceDataA.weakest)} 
                color="blue" 
                onClick={() => setModalContent({
                    title: `Weakest Player (${selectedAllianceA})`,
                    items: [{ label: allianceDataA.weakestPlayer.name, value: `Rank: ${allianceDataA.weakestPlayer.rank}`, subValue: formatPower(allianceDataA.weakestPlayer.power) }]
                })}
            />
            <StatRow label="Total power" value={formatPower(allianceDataA.totalPower)} color="blue" />
        </div>
    )}
</div>
                            {/* Alliance B */}
                            <div className="p-1.5 md:p-2 border border-red-700/50 bg-red-950/20 rounded-sm space-y-1">
    {/* Removed Alliance B title row */}

    <div className="flex flex-row gap-1">
        <div className="flex-1">
            <CustomSelect 
                value={selectedServerB} 
                onChange={val => { setSelectedServerB(val); setSelectedAllianceB(''); }} 
                options={[{value: '', label: 'Select Server B'}, ...serverList.map(s => ({value: s, label: s}))]}
                placeholder="Select Server B"
                searchable={true}
                numericSearchOnly={true}
            />
        </div>

        <div className="flex-1">
            <CustomSelect 
                value={selectedAllianceB} 
                onChange={val => setSelectedAllianceB(val)} 
                disabled={!selectedServerB} 
                options={[{value: '', label: 'Select Alliance B'}, ...alliancesInServerB.map(a => ({value: a, label: a}))]}
                placeholder="Select Alliance B"
                searchable={true}
            />
        </div>
    </div>

    {allianceDataB && (
        <div className="space-y-0.5 pt-1 border-t border-red-700/30">
            <StatRow 
                label="Number of players" 
                value={allianceDataB.count} 
                color="red" 
                onClick={() => setViewingMembersOf('B')} 
            />
            <StatRow 
                label="Strongest player" 
                value={formatPower(allianceDataB.strongest)} 
                color="red" 
                onClick={() => setModalContent({
                    title: `Strongest Player (${selectedAllianceB})`,
                    items: [{ label: allianceDataB.strongestPlayer.name, value: `Rank: ${allianceDataB.strongestPlayer.rank}`, subValue: formatPower(allianceDataB.strongestPlayer.power) }]
                })}
            />
            <StatRow 
                label="Weakest player" 
                value={formatPower(allianceDataB.weakest)} 
                color="red" 
                onClick={() => setModalContent({
                    title: `Weakest Player (${selectedAllianceB})`,
                    items: [{ label: allianceDataB.weakestPlayer.name, value: `Rank: ${allianceDataB.weakestPlayer.rank}`, subValue: formatPower(allianceDataB.weakestPlayer.power) }]
                })}
            />
            <StatRow label="Total power" value={formatPower(allianceDataB.totalPower)} color="red" />
        </div>
    )}
</div>
                        </div>

                        {oneVsOneComparisonResults && (
                            <div className="space-y-1.5 p-1.5 md:p-2 bg-[#0f172a]/40 border border-slate-800 rounded-sm">
                                <h3 className="text-center font-bold uppercase text-slate-400 tracking-[0.3em] text-[9px] mb-1">Analysis Result</h3>
                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 text-xs text-center">
                                   <AnalysisMetricDisplay label="Strongest Player" metric={oneVsOneComparisonResults.strongestPlayerMetric} />
                                   <AnalysisMetricDisplay label="Weakest Player" metric={oneVsOneComparisonResults.weakestPlayerMetric} />
                                   <AnalysisMetricDisplay label="Relative Power" metric={oneVsOneComparisonResults.relativePowerMetric} />
                                   <AnalysisMetricDisplay label="Correction Factor" metric={oneVsOneComparisonResults.correctionFactorMetric} />
                                </div>
                                <div className="flex items-center justify-center flex-wrap pt-2">
                                    <div className="w-full rounded-sm border bg-[#1c0f13] border-red-500/40 flex overflow-hidden shadow-xl">
                                        <div className="flex-1 p-2 flex flex-col items-center justify-center space-y-1">
                                            <div className="flex items-center justify-center flex-wrap gap-x-1 gap-y-1">
                                                <span className="px-3 py-0.5 text-sm font-black text-white bg-blue-600 border border-blue-400/50 rounded-sm">{selectedAllianceA || 'A'}</span>
                                                <span className="text-slate-500 font-bold text-sm">VS</span>
                                                <span className="px-3 py-0.5 text-sm font-black text-white bg-red-600 border border-red-400/50 rounded-sm">{selectedAllianceB || 'B'}</span>
                                                <span className="text-slate-600 text-lg font-bold mx-1">=&gt;</span>
                                            </div>
                                            <div className="text-xs md:text-base text-center whitespace-nowrap">
                                                <span className={`font-black ${oneVsOneComparisonResults.winner === selectedAllianceA ? 'text-blue-400' : 'text-red-400'}`}>{oneVsOneComparisonResults.winner}</span>
                                                <span className="text-slate-400 mx-1">can win with</span>
                                                <span className="font-black text-white">{formatPercentage(oneVsOneComparisonResults.winPercentage)}</span>
                                                <span className="text-slate-400 ml-1">chance</span>
                                            </div>
                                        </div>
                                        <div className="w-16 border-l border-slate-800 flex items-center justify-center bg-yellow-500/10 border-yellow-500/20">
                                            <button 
                                                onClick={() => {
                                                    if (Math.random() < 0.5) sounds.voxWarning();
                                                    setModalContent({
                                                        title: 'Prediction Accuracy Guidelines',
                                                        items: [
                                                            { label: '1. This tool cannot guarantee 100% accuracy, but its reliability improves as more players participate in the comparison.' },
                                                            { label: '2. A larger number of participating players produces more stable and meaningful results.' },
                                                            { label: '3. When the final percentage is close to 50%, the outcome becomes harder to predict and requires more time to secure a clear advantage.' },
                                                            { label: '4. In near-even scenarios, the risk of losing increases and the result depends heavily on how many players your alliance can contribute.' }
                                                        ]
                                                    });
                                                }}
                                                className="w-8 h-8 bg-yellow-400 text-black rounded-sm flex items-center justify-center hover:bg-yellow-300 transition-colors shadow-lg border-2 border-black"
                                                title="Accuracy Guidelines"
                                            >
                                                <i className="fa-solid fa-triangle-exclamation text-lg"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                                
                                <div className="flex w-full divide-x divide-slate-800 mt-4 border border-slate-800 rounded-sm overflow-hidden">
                                    <div className="w-1/2 bg-blue-950/10 p-1 md:p-2 min-w-0">
                                        <div className="flex justify-between items-center mb-2 px-1 md:px-2 border-b border-blue-900/30 pb-1">
                                            <span className="text-[10px] font-black text-blue-500 uppercase tracking-wider truncate">{selectedAllianceA || 'N/A'}</span>
                                            <span className="text-[9px] text-blue-400/60 font-bold shrink-0 ml-1">MEMBERS</span>
                                        </div>
                                        <div className="space-y-0.5 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                                            {allianceDataA?.members.map((p, idx) => (
                                                <div key={`a-${idx}`} className="flex justify-between items-center px-1 md:px-2 py-1 hover:bg-blue-900/20 rounded gap-1 md:gap-2">
                                                    <div className="flex items-center space-x-1 md:space-x-2 min-w-0">
                                                        <span className="text-[9px] font-mono text-blue-600/70 w-3 shrink-0">{p.rank}</span>
                                                        <span className="text-[10px] font-bold text-blue-100 truncate">{p.name}</span>
                                                    </div>
                                                    <span className="text-[10px] font-mono text-emerald-500 whitespace-nowrap shrink-0">{formatPower(p.power)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="w-1/2 bg-red-950/10 p-1 md:p-2 min-w-0">
                                        <div className="flex justify-between items-center mb-2 px-1 md:px-2 border-b border-red-900/30 pb-1">
                                            <span className="text-[10px] font-black text-red-500 uppercase tracking-wider truncate">{selectedAllianceB || 'N/A'}</span>
                                            <span className="text-[9px] text-red-400/60 font-bold shrink-0 ml-1">MEMBERS</span>
                                        </div>
                                        <div className="space-y-0.5 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                                            {allianceDataB?.members.map((p, idx) => (
                                                <div key={`b-${idx}`} className="flex justify-between items-center px-1 md:px-2 py-1 hover:bg-red-900/20 rounded gap-1 md:gap-2">
                                                    <div className="flex items-center space-x-1 md:space-x-2 min-w-0">
                                                        <span className="text-[9px] font-mono text-red-600/70 w-3 shrink-0">{p.rank}</span>
                                                        <span className="text-[10px] font-bold text-red-100 truncate">{p.name}</span>
                                                    </div>
                                                    <span className="text-[10px] font-mono text-emerald-500 whitespace-nowrap shrink-0">{formatPower(p.power)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {analyzeMode === 'svs' && (
                    <div className="animate-fadeIn space-y-1.5">
                        <div className="grid grid-cols-2 gap-1.5">
                            <CustomSelect 
                                value={selectedServerA} 
                                onChange={val => { setSelectedServerA(val); setDetailedMatchupIndex(null); }} 
                                options={[{value: '', label: 'Select Server A'}, ...serverList.map(s => ({value: s, label: s}))]}
                                placeholder="Select Server A"
                                searchable={true}
                                numericSearchOnly={true}
                            />
                            <CustomSelect 
                                value={selectedServerB} 
                                onChange={val => { setSelectedServerB(val); setDetailedMatchupIndex(null); }} 
                                options={[{value: '', label: 'Select Server B'}, ...serverList.map(s => ({value: s, label: s}))]}
                                placeholder="Select Server B"
                                searchable={true}
                                numericSearchOnly={true}
                            />
                        </div>
                        
                        {serverStatsA && serverStatsB && svsComparisonResults && (
                            <div className="space-y-1.5">
                                <div className="w-full rounded-sm border bg-[#1c0f13] border-red-500/40 flex overflow-hidden shadow-xl">
                                    <div className="flex-1 p-2 flex flex-col items-center justify-center space-y-1">
                                        <div className="flex items-center justify-center flex-wrap gap-x-1 gap-y-1">
                                            <span className="px-3 py-0.5 text-xs font-black text-white bg-blue-600 border border-blue-400/50 rounded-sm">{serverStatsA.serverName}</span>
                                            <span className="text-slate-500 font-bold text-xs">VS</span>
                                            <span className="px-3 py-0.5 text-xs font-black text-white bg-red-600 border border-red-400/50 rounded-sm">{serverStatsB.serverName}</span>
                                            <span className="text-slate-600 text-sm font-bold mx-1">=&gt;</span>
                                        </div>
                                        <div className="text-[10px] md:text-xs text-center whitespace-nowrap">
                                            <span className={`font-black ${svsComparisonResults.winner === serverStatsA.serverName ? 'text-blue-400' : 'text-red-400'}`}>{svsComparisonResults.winner}</span>
                                            <span className="text-slate-400 mx-1">favored with</span>
                                            <span className="font-black text-white">{formatPercentage(svsComparisonResults.winPercentage)}</span>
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
                                
                                <div className="grid grid-cols-1 xl:grid-cols-2 gap-1.5 items-start">
                                    <div className="p-1.5 bg-blue-950/20 border border-blue-700/50 rounded-sm space-y-1">
                                        <h3 className="font-bold text-blue-400 text-center text-xs">{serverStatsA.serverName}</h3>
                                        <StatRow label="Total heroes power Top 200" value={formatPower(serverStatsA.totalPowerTop200)} color="blue" />
                                        <StatRow 
                                            label="Alliances in Top 200" 
                                            value={serverStatsA.uniqueAlliancesInTop200} 
                                            color="blue" 
                                            onClick={() => setModalContent({
                                                title: `Alliances in Top 200 (${serverStatsA.serverName})`,
                                                items: serverStatsA.sortedAllianceNames.map((name, i) => ({ label: `${i + 1}. ${name}` }))
                                            })}
                                        />
                                        <StatRow 
                                            label="Strongest player" 
                                            value={formatPower(serverStatsA.strongestPlayerPower)} 
                                            color="blue" 
                                            onClick={() => serverStatsA.strongestPlayer && setModalContent({
                                                title: `Strongest Player (${serverStatsA.serverName})`,
                                                items: [{ label: serverStatsA.strongestPlayer.name, value: `[${serverStatsA.strongestPlayer.alliance}]`, subValue: formatPower(serverStatsA.strongestPlayer.power) }]
                                            })}
                                        />
                                        <StatRow 
                                            label="Weakest player in Top 200" 
                                            value={formatPower(serverStatsA.weakestPlayerTop200Power)} 
                                            color="blue" 
                                            onClick={() => serverStatsA.weakestPlayer && setModalContent({
                                                title: `Weakest Player in Top 200 (${serverStatsA.serverName})`,
                                                items: [{ label: serverStatsA.weakestPlayer.name, value: `[${serverStatsA.weakestPlayer.alliance}]`, subValue: formatPower(serverStatsA.weakestPlayer.power) }]
                                            })}
                                        />
                                    </div>
                                    <div className="p-1.5 bg-red-950/20 border border-red-700/50 rounded-sm space-y-1">
                                        <h3 className="font-bold text-red-400 text-center text-xs">{serverStatsB.serverName}</h3>
                                        <StatRow label="Total heroes power Top 200" value={formatPower(serverStatsB.totalPowerTop200)} color="red" />
                                        <StatRow 
                                            label="Alliances in Top 200" 
                                            value={serverStatsB.uniqueAlliancesInTop200} 
                                            color="red" 
                                            onClick={() => setModalContent({
                                                title: `Alliances in Top 200 (${serverStatsB.serverName})`,
                                                items: serverStatsB.sortedAllianceNames.map((name, i) => ({ label: `${i + 1}. ${name}` }))
                                            })}
                                        />
                                        <StatRow 
                                            label="Strongest player" 
                                            value={formatPower(serverStatsB.strongestPlayerPower)} 
                                            color="red" 
                                            onClick={() => serverStatsB.strongestPlayer && setModalContent({
                                                title: `Strongest Player (${serverStatsB.serverName})`,
                                                items: [{ label: serverStatsB.strongestPlayer.name, value: `[${serverStatsB.strongestPlayer.alliance}]`, subValue: formatPower(serverStatsB.strongestPlayer.power) }]
                                            })}
                                        />
                                        <StatRow 
                                            label="Weakest player in Top 200" 
                                            value={formatPower(serverStatsB.weakestPlayerTop200Power)} 
                                            color="red" 
                                            onClick={() => serverStatsB.weakestPlayer && setModalContent({
                                                title: `Weakest Player in Top 200 (${serverStatsB.serverName})`,
                                                items: [{ label: serverStatsB.weakestPlayer.name, value: `[${serverStatsB.weakestPlayer.alliance}]`, subValue: formatPower(serverStatsB.weakestPlayer.power) }]
                                            })}
                                        />
                                    </div>
                                </div>
                                
                                <div className="space-y-1.5">
                                    <div className="p-1.5 bg-slate-900/40 border border-slate-800 rounded-sm space-y-0.5 w-full">
                                        <h3 className="font-bold text-slate-400 text-center text-sm mb-2">Metrics Breakdown</h3>
                                        {svsComparisonResults.metrics.map((m, i) => (
                                            <div key={i} className={`flex justify-between items-center p-1.5 text-xs rounded ${i % 2 === 0 ? 'bg-slate-800/30' : ''}`}>
                                                <span className="text-slate-400 text-[10px]">{m.label}</span>
                                                <div className="flex items-center space-x-2">
                                                    <span className="font-bold text-white text-[11px]">{m.value}</span>
                                                    <span className={`w-12 text-center font-bold px-2 py-0.5 rounded text-white text-[9px] ${m.winner === serverStatsA.serverName ? 'bg-blue-600' : m.winner === 'Tie' ? 'bg-slate-600' : 'bg-red-600'}`}>{m.winner}</span>
                                                </div>
                                            </div>
                                        ))}
                                        <div className="flex justify-between p-2 text-xs font-bold border-t-2 border-slate-700 mt-1 pt-2">
                                            <div className="text-slate-400 flex items-center space-x-2">
                                                <span>Total:</span>
                                                <span className="text-white font-black">{svsComparisonResults.totalA.toFixed(2)}%</span>
                                                <span className="font-bold px-2 py-0.5 rounded text-white text-[9px] bg-blue-600">{serverStatsA.serverName}</span>
                                            </div>
                                            <div className="text-slate-400 flex items-center space-x-2">
                                                <span>Total:</span>
                                                <span className="text-white font-black">{svsComparisonResults.totalB.toFixed(2)}%</span>
                                                <span className="font-bold px-2 py-0.5 rounded text-white text-[9px] bg-red-600">{serverStatsB.serverName}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex flex-col md:flex-row items-center justify-center gap-2 p-1.5 bg-slate-900/40 border border-slate-800 rounded-sm w-full">
                                        <div className="flex items-center space-x-2">
                                            <label className="text-[9px] font-bold text-slate-300">Compare top members for each alliance</label>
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
                                </div>

                                <div className="overflow-x-auto">
                                <table className="w-full text-[10px]"><thead className="bg-slate-900/50">
                                <tr className="border-b border-slate-800">
                                <th className="p-1 text-center">{serverStatsA.serverName}</th>
                                <th className="p-1 text-center">{serverStatsB.serverName}</th><th className="p-1 text-center">Winner</th>
                                <th className="p-1 text-center">Details</th>
                                </tr></thead>
                                    <tbody>
                                        {svsComparisonTableData.map((row, i) => (
                                            <React.Fragment key={i}>
                                                <tr className="border-b border-slate-800/50">
                                                    <td className="p-1 font-bold text-blue-400 text-center">{row.allianceA}</td>
                                                    <td className="p-1 font-bold text-red-400 transition-colors text-center" data-drop-index={i}>
                                                        <div className="flex items-center justify-center gap-2">
                                                            <div 
                                                                className={`flex items-center gap-1 cursor-pointer active:cursor-grabbing ${draggedSvsIndex === i || touchDraggedSvsIndex === i || selectedSwapIndex === i ? 'opacity-50 scale-105 bg-slate-800/50 rounded px-1 border border-blue-500' : ''} transition-all`}
                                                                onClick={() => handleAllianceClick(i)}
                                                                draggable
                                                                onDragStart={(e) => {
                                                                    setDraggedSvsIndex(i);
                                                                    e.dataTransfer.effectAllowed = 'move';
                                                                }}
                                                                onDragOver={(e) => {
                                                                    e.preventDefault();
                                                                    e.dataTransfer.dropEffect = 'move';
                                                                }}
                                                                onDrop={(e) => {
                                                                    e.preventDefault();
                                                                    handleDropSvsAllianceB(i);
                                                                }}
                                                                onDragEnd={() => setDraggedSvsIndex(null)}
                                                                onTouchStart={() => setTouchDraggedSvsIndex(i)}
                                                                onTouchEnd={handleTouchEnd}
                                                            >
                                                                <i className="fa-solid fa-grip-vertical text-slate-600 text-[10px] mr-1"></i>
                                                                {row.allianceB}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="p-1 text-center">
                                                        <span className={`px-1 py-0.5 rounded text-white font-bold ${row.winner === row.allianceA ? 'bg-blue-600' : row.winner === row.allianceB ? 'bg-red-600' : 'bg-slate-600'}`}>
                                                            {row.winner}
                                                        </span>
                                                    </td>
                                                    <td className="p-1 text-center"><button onClick={() => setDetailedMatchupIndex(prev => prev === i ? null : i)} className={`w-6 h-6 rounded-md text-white text-[10px] transition-colors ${detailedMatchupIndex === i ? 'bg-blue-500' : 'bg-slate-700 hover:bg-slate-600'}`}><i className={`fa-solid ${detailedMatchupIndex === i ? 'fa-minus' : 'fa-plus'}`}></i></button></td>
                                                </tr>
                                                {detailedMatchupIndex === i && row.analysisResult && (
                                                    <tr className="bg-[#020617] animate-fadeIn">
                                                        <td colSpan={4} className="p-0 border-b border-slate-800">
                                                            <div className="p-2 space-y-2">
                                                                <div className="grid grid-cols-2 gap-2 text-[10px]">
                                                                     {/* Team A Stats */}
                                                                     <div className="space-y-1 bg-blue-950/20 p-2 rounded-sm border border-blue-900/30">
                                                                        <h4 className="font-bold text-blue-400 text-center uppercase border-b border-blue-900/50 pb-1 mb-1">{row.allianceA} Stats</h4>
                                                                        <div className="flex justify-between"><span className="text-blue-300/70">Total Members:</span><span className="font-mono font-bold text-blue-200">{row.analysisResult.countA}</span></div>
                                                                        <div className="flex justify-between"><span className="text-blue-300/70">Strongest:</span><span className="font-mono font-bold text-emerald-400">{formatPower(row.analysisResult.strongestA.power)}</span></div>
                                                                        <div className="flex justify-between"><span className="text-blue-300/70">Weakest:</span><span className="font-mono font-bold text-red-400">{formatPower(row.analysisResult.weakestA.power)}</span></div>
                                                                        <div className="flex justify-between"><span className="text-blue-300/70">Total Power:</span><span className="font-mono font-bold text-blue-200">{formatPower(row.analysisResult.totalPowerA)}</span></div>
                                                                     </div>

                                                                     {/* Team B Stats */}
                                                                     <div className="space-y-1 bg-red-950/20 p-2 rounded-sm border border-red-900/30">
                                                                        <h4 className="font-bold text-red-400 text-center uppercase border-b border-red-900/50 pb-1 mb-1">{row.allianceB} Stats</h4>
                                                                        <div className="flex justify-between"><span className="text-red-300/70">Total Members:</span><span className="font-mono font-bold text-red-200">{row.analysisResult.countB}</span></div>
                                                                        <div className="flex justify-between"><span className="text-red-300/70">Strongest:</span><span className="font-mono font-bold text-emerald-400">{formatPower(row.analysisResult.strongestB.power)}</span></div>
                                                                        <div className="flex justify-between"><span className="text-red-300/70">Weakest:</span><span className="font-mono font-bold text-red-400">{formatPower(row.analysisResult.weakestB.power)}</span></div>
                                                                        <div className="flex justify-between"><span className="text-red-300/70">Total Power:</span><span className="font-mono font-bold text-red-200">{formatPower(row.analysisResult.totalPowerB)}</span></div>
                                                                     </div>
                                                                </div>

                                                                <div className="space-y-1 p-1 md:p-1 bg-[#0f172a]/40 border border-slate-800 rounded-sm mt-2">
                                                                    <h3 className="text-center font-bold uppercase text-slate-400 tracking-[0.3em] text-[9px] mb-1">Analysis Result</h3>
                                                                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 text-xs text-center mb-2">
                                                                        <AnalysisMetricDisplay label="Strongest Player" metric={row.analysisResult.strongestPlayerMetric} />
                                                                        <AnalysisMetricDisplay label="Weakest Player" metric={row.analysisResult.weakestPlayerMetric} />
                                                                        <AnalysisMetricDisplay label="Relative Power" metric={row.analysisResult.relativePowerMetric} />
                                                                        <AnalysisMetricDisplay label="Correction Factor" metric={row.analysisResult.correctionFactorMetric} />
                                                                    </div>
                                                                    <div className="flex items-center justify-center flex-wrap pt-2">
                                                                        <div className="w-full rounded-sm border bg-[#1c0f13] border-red-500/40 flex overflow-hidden shadow-xl">
                                                                            <div className="flex-1 p-2 flex flex-col items-center justify-center space-y-1">
                                                                                <div className="flex items-center justify-center flex-wrap gap-x-1 gap-y-1">
                                                                                    <span className="px-3 py-0.5 text-xs font-black text-white bg-blue-600 border border-blue-400/50 rounded-sm">{row.allianceA || 'A'}</span>
                                                                                    <span className="text-slate-500 font-bold text-xs">VS</span>
                                                                                    <span className="px-3 py-0.5 text-xs font-black text-white bg-red-600 border border-red-400/50 rounded-sm">{row.allianceB || 'B'}</span>
                                                                                    <span className="text-slate-600 text-sm font-bold mx-1">=&gt;</span>
                                                                                </div>
                                                                                <div className="text-[10px] md:text-sm text-center whitespace-nowrap">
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
                                                                    <div className="flex w-full divide-x divide-slate-800 mt-2">
                                                                        <div className="w-1/2 bg-blue-950/10 p-1 md:p-2 min-w-0">
                                                                            <div className="flex justify-between items-center mb-2 px-1 md:px-2 border-b border-blue-900/30 pb-1">
                                                                                <span className="text-[10px] font-black text-blue-500 uppercase tracking-wider truncate">{row.allianceA || 'N/A'}</span>
                                                                                <span className="text-[9px] text-blue-400/60 font-bold shrink-0 ml-1">TOP {svsTopN}</span>
                                                                            </div>
                                                                            <div className="space-y-0.5">
                                                                                {row.allianceA && serverStatsA?.allianceComparisonData.get(row.allianceA)?.topNPlayers.map((p, idx) => (
                                                                                    <div key={idx} className="flex justify-between items-center px-1 md:px-2 py-1 hover:bg-blue-900/20 rounded gap-1 md:gap-2">
                                                                                        <div className="flex items-center space-x-1 md:space-x-2 min-w-0">
                                                                                            <span className="text-[9px] font-mono text-blue-600/70 w-3 shrink-0">{idx + 1}</span>
                                                                                            <span className="text-[10px] font-bold text-blue-100 truncate">{p.name}</span>
                                                                                        </div>
                                                                                        <span className="text-[10px] font-mono text-emerald-500 whitespace-nowrap shrink-0">{formatPower(p.power)}</span>
                                                                                    </div>
                                                                                ))}
                                                                                {(!row.allianceA || !serverStatsA?.allianceComparisonData.get(row.allianceA)) && <div className="text-center text-[10px] text-slate-600 py-2 italic">No Data</div>}
                                                                            </div>
                                                                        </div>
                                                                        <div className="w-1/2 bg-red-950/10 p-1 md:p-2 min-w-0">
                                                                            <div className="flex justify-between items-center mb-2 px-1 md:px-2 border-b border-red-900/30 pb-1">
                                                                                <span className="text-[10px] font-black text-red-500 uppercase tracking-wider truncate">{row.allianceB || 'N/A'}</span>
                                                                                <span className="text-[9px] text-red-400/60 font-bold shrink-0 ml-1">TOP {svsTopN}</span>
                                                                            </div>
                                                                            <div className="space-y-0.5">
                                                                                {row.allianceB && serverStatsB?.allianceComparisonData.get(row.allianceB)?.topNPlayers.map((p, idx) => (
                                                                                    <div key={idx} className="flex justify-between items-center px-1 md:px-2 py-1 hover:bg-red-900/20 rounded gap-1 md:gap-2">
                                                                                        <div className="flex items-center space-x-1 md:space-x-2 min-w-0">
                                                                                            <span className="text-[9px] font-mono text-red-600/70 w-3 shrink-0">{idx + 1}</span>
                                                                                            <span className="text-[10px] font-bold text-red-100 truncate">{p.name}</span>
                                                                                        </div>
                                                                                        <span className="text-[10px] font-mono text-emerald-500 whitespace-nowrap shrink-0">{formatPower(p.power)}</span>
                                                                                    </div>
                                                                                ))}
                                                                                {(!row.allianceB || !serverStatsB?.allianceComparisonData.get(row.allianceB)) && <div className="text-center text-[10px] text-slate-600 py-2 italic">No Data</div>}
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </React.Fragment>
                                        ))}
                                    </tbody>
                                </table></div>
                            </div>
                        )}
                    </div>
                )}

                {analyzeMode === 'xvsx' && (
                    <div className="animate-fadeIn flex-1 flex flex-col">
                        <FourVsFourView players={players} serverList={serverList} />
                    </div>
                )}
            </div>
        </div>
        
        {membersToShow && (
            <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/80 backdrop-blur-md animate-fadeIn p-4">
                <div className="bg-[#0a1120] border border-slate-800 rounded-md w-full max-w-lg max-h-[80vh] flex flex-col shadow-2xl animate-zoomIn">
                    <div className="p-4 border-b border-slate-800 flex justify-between items-center shrink-0">
                        <h3 className="font-bold text-white">Members of <span className="text-emerald-400">{allianceNameToShow}</span></h3>
                        <button onClick={() => setViewingMembersOf(null)} className="w-8 h-8 flex items-center justify-center text-slate-500 hover:text-white hover:bg-slate-800 rounded-full transition-colors"><i className="fa-solid fa-xmark text-lg"></i></button>
                    </div>
                    <div className="overflow-y-auto custom-scrollbar p-4">
                        <table className="w-full text-left text-xs"><thead className="sticky top-0 bg-[#0a1120]"><tr className="border-b border-slate-700"><th className="p-2 text-slate-500 font-bold uppercase tracking-wider">Rank</th><th className="p-2 text-slate-500 font-bold uppercase tracking-wider">Name</th><th className="p-2 text-slate-500 font-bold uppercase tracking-wider text-right">Power</th></tr></thead>
                            <tbody>{membersToShow.map((member, index) => (<tr key={index} className="border-b border-slate-800/50"><td className="p-2 text-slate-400 font-mono">{member.rank}</td><td className="p-2 text-white font-semibold">{member.name}</td><td className="p-2 text-emerald-400 font-mono text-right">{formatPower(member.power)}</td></tr>))}</tbody>
                        </table>
                    </div>
                </div>
            </div>
        )}

        {modalContent && (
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
            </div>
        )}
    </div>
  );
};

export default AnalyzeView;
