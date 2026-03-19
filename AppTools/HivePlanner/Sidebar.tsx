
import React, { useState, useEffect, useRef } from 'react';
import { ColorGroup, GridDimensions, Tool } from '../../types/types';
import { COLORS, CUSTOM_TEMPLATES } from './constants';
import { sounds } from '../../utils/sounds';

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  currentColor: string;
  setCurrentColor: (color: string) => void;
  colorGroups: ColorGroup[];
  setColorGroups: (groups: ColorGroup[]) => void;
  usedColors: ColorGroup[];
  activeImages: { data: string; name: string }[];
  onSelectByImage: (data: string) => void;
  onSelectByColor: (color: string) => void;
  gridConfig: GridDimensions;
  setGridConfig: React.Dispatch<React.SetStateAction<GridDimensions>>;
  selectedElementIds: string[];
  onBulkColorChange: (color: string) => void;
  onAlign: (type: 'top' | 'center-h' | 'bottom') => void;
  onArrangeGrid: (rows: number, cols: number, gap?: number) => void;
  onDeleteSelected: () => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  currentTool: Tool;
  setCurrentTool: (tool: Tool) => void;
  onOpenLibrary: () => void;
  customWidth: number;
  setCustomWidth: (w: number) => void;
  customHeight: number;
  setCustomHeight: (h: number) => void;
  customAreaWidth?: number;
  setCustomAreaWidth?: (w: number) => void;
  customAreaHeight?: number;
  setCustomAreaHeight?: (h: number) => void;
  setCustomLabel: (label: string) => void;
  onSaveCheckpoint: () => void;
  onLoadCheckpoint: () => void;
  onExport: () => void;
  onApplyTemplate?: (template: string) => void;
  onAutoGenerateHive?: (members: number) => void;
}

const hslToHex = (h: number, s: number, l: number) => {
  l /= 100;
  const a = s * Math.min(l, 1 - l) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
};

// Helper component to allow clearing input while typing without forcing fallback immediately
const LazyNumberInput = ({ value, onChange, min = 1 }: { value: number, onChange: (val: number) => void, min?: number }) => {
    const [localValue, setLocalValue] = useState<string>(value.toString());
    const [isFocused, setIsFocused] = useState(false);

    useEffect(() => {
        if (!isFocused) {
            setLocalValue(value.toString());
        }
    }, [value, isFocused]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        setLocalValue(val);
        const num = parseInt(val);
        if (!isNaN(num) && num >= min) {
            onChange(num);
        }
    };

    const handleBlur = () => {
        setIsFocused(false);
        const num = parseInt(localValue);
        if (isNaN(num) || num < min) {
            setLocalValue(value.toString());
        } else {
            setLocalValue(num.toString());
        }
    };

    return (
        <input 
            type="number"
            min={min}
            value={localValue} 
            onChange={handleChange}
            onFocus={() => setIsFocused(true)}
            onBlur={handleBlur}
            className="w-full bg-transparent text-center text-[10px] font-black text-white outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none m-0" 
        />
    );
};

const LazyTextInput = ({ value, onChange, placeholder, className }: { value: string, onChange: (val: string) => void, placeholder?: string, className?: string }) => {
    const [localValue, setLocalValue] = useState(value);
    const [isFocused, setIsFocused] = useState(false);

    useEffect(() => {
        if (!isFocused) {
            setLocalValue(value);
        }
    }, [value, isFocused]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setLocalValue(e.target.value);
        onChange(e.target.value);
    };

    return (
        <input 
            type="text" 
            value={localValue} 
            onChange={handleChange}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={placeholder}
            className={className}
        />
    );
};

const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  setIsOpen,
  currentColor,
  setCurrentColor,
  colorGroups,
  setColorGroups,
  usedColors,
  onSelectByColor,
  gridConfig,
  setGridConfig,
  selectedElementIds,
  onBulkColorChange,
  onArrangeGrid,
  onDeleteSelected,
  onSelectAll,
  onDeselectAll,
  currentTool,
  setCurrentTool,
  onOpenLibrary,
  customWidth,
  setCustomWidth,
  customHeight,
  setCustomHeight,
  customAreaWidth,
  setCustomAreaWidth,
  customAreaHeight,
  setCustomAreaHeight,
  setCustomLabel,
  onSaveCheckpoint,
  onLoadCheckpoint,
  onExport,
  onApplyTemplate,
  onAutoGenerateHive,
}) => {
  const [isMounted, setIsMounted] = useState(false);
  const [customHue, setCustomHue] = useState(0);
  const [showColorModal, setShowColorModal] = useState(false);
  const [isTemplateDropdownOpen, setIsTemplateDropdownOpen] = useState(false);
  const [autoGenerateMembers, setAutoGenerateMembers] = useState(50);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Delay setting mounted to ensure initial render doesn't animate
    const timer = setTimeout(() => setIsMounted(true), 100);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsTemplateDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLabelChange = (color: string, label: string) => {
    const lowerColor = color.toLowerCase();
    const existingIndex = colorGroups.findIndex(g => g.color.toLowerCase() === lowerColor);
    
    if (existingIndex >= 0) {
        const nextGroups = [...colorGroups];
        nextGroups[existingIndex] = { ...nextGroups[existingIndex], label };
        setColorGroups(nextGroups);
    } else {
        setColorGroups([...colorGroups, { color, label }]);
    }
  };

  const handleAddColor = (selectedColor: string) => {
    if (!colorGroups.some(g => g.color.toLowerCase() === selectedColor.toLowerCase())) {
        const nextGroups = [...colorGroups, { color: selectedColor, label: '' }];
        setColorGroups(nextGroups);
    }
    
    if (selectedElementIds.length > 0) {
        onBulkColorChange(selectedColor);
    } else {
        setCurrentColor(selectedColor);
        onSelectByColor(selectedColor); 
    }
  };

  const selectTemplate = (t: typeof CUSTOM_TEMPLATES[0]) => {
      setCustomWidth(t.w);
      setCustomHeight(t.h);
      if (setCustomAreaWidth) setCustomAreaWidth(t.aw);
      if (setCustomAreaHeight) setCustomAreaHeight(t.ah);
      setCustomLabel(t.name);
      setCurrentTool('custom');
      setIsTemplateDropdownOpen(false);
      // Auto close sidebar on mobile if needed, though usually template selection is just setting up the tool
      if (window.innerWidth < 768) setIsOpen(false);
  };

  const currentCustomColor = hslToHex(customHue, 100, 50);

  // Only apply transition class after component has mounted to prevent slide-in on load
  const transitionClass = isMounted ? 'transition-transform duration-300' : '';

  return (
    <>
      {isOpen && <div className="fixed top-16 inset-x-0 bottom-0 bg-black/70 z-[200] backdrop-blur-sm md:hidden" onClick={() => setIsOpen(false)} />}

      <div className={`fixed top-16 h-[calc(100dvh-4rem)] md:relative md:top-auto md:h-full z-[250] w-[220px] md:w-[240px] bg-[#0d111a] border-r border-slate-800 flex flex-col ${transitionClass} ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        {/* Mobile Close Button - Outside */}
        <button 
            onClick={() => setIsOpen(false)} 
            className={`md:hidden absolute top-2 -right-10 w-10 h-10 bg-[#0d111a] border border-l-0 border-slate-800 text-slate-400 hover:text-white rounded-r-md flex items-center justify-center shadow-lg z-50 transition-opacity duration-300 ${isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
        >
            <i className="fa-solid fa-xmark text-lg"></i>
        </button>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2">
            <div className="space-y-1 shrink-0">
            <h2 className="text-[9px] font-black text-slate-500 uppercase tracking-widest px-1">Map Settings</h2>
            <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center border border-slate-800 h-8 rounded-sm bg-black overflow-hidden px-2">
                    <span className="text-[8px] font-black text-slate-600 mr-1">W</span>
                    <LazyNumberInput value={gridConfig.cols} onChange={(v) => setGridConfig(p => ({ ...p, cols: v }))} min={1} />
                </div>
                <div className="flex items-center border border-slate-800 h-8 rounded-sm bg-black overflow-hidden px-2">
                    <span className="text-[8px] font-black text-slate-600 mr-1">H</span>
                    <LazyNumberInput value={gridConfig.rows} onChange={(v) => setGridConfig(p => ({ ...p, rows: v }))} min={1} />
                </div>
            </div>
            </div>

            <div className="space-y-1 shrink-0">
                <h2 className="text-[9px] font-black text-slate-500 uppercase tracking-widest px-1">Map Templates</h2>
                <div className="grid grid-cols-1 gap-2">
                    {onApplyTemplate && (
                        <>
                            <button onClick={() => { onApplyTemplate('capital'); setIsOpen(false); }} className="py-2 bg-slate-900/50 border border-slate-800 text-slate-400 rounded-sm text-[9px] font-black uppercase hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"><i className="fa-solid fa-chess-king text-amber-500"></i><span>Capitol War</span></button>
                            <button onClick={() => { onApplyTemplate('trade-post'); setIsOpen(false); }} className="py-2 bg-slate-900/50 border border-slate-800 text-slate-400 rounded-sm text-[9px] font-black uppercase hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"><i className="fa-solid fa-building-columns text-green-500"></i><span>Trade Post War</span></button>
                            <button onClick={() => { onApplyTemplate('outpost'); setIsOpen(false); }} className="py-2 bg-slate-900/50 border border-slate-800 text-slate-400 rounded-sm text-[9px] font-black uppercase hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"><i className="fa-solid fa-shield-halved text-blue-500"></i><span>Outpost War</span></button>
                        </>
                    )}
                    
                    {/* Version Control integrated here */}
                    <div className="grid grid-cols-3 gap-1 pt-1 border-t border-slate-800/50">
                        <button onClick={onSaveCheckpoint} className="py-2 bg-emerald-900/30 border border-emerald-700/50 text-emerald-400 rounded-sm text-[8px] font-black uppercase hover:bg-emerald-900/50 transition-colors" title="Export Project (.json)">Save</button>
                        <button onClick={onLoadCheckpoint} className="py-2 bg-slate-900/50 border border-slate-800 text-slate-300 rounded-sm text-[8px] font-black uppercase hover:bg-slate-800 transition-colors" title="Import Project (.json)">Load</button>
                        <button onClick={onExport} className="py-2 bg-blue-900/30 border border-blue-700/50 text-blue-400 rounded-sm text-[8px] font-black uppercase hover:bg-blue-900/50 transition-colors" title="Export as JPG Image">JPG</button>
                    </div>
                </div>
            </div>

            {onAutoGenerateHive && (
                <div className="space-y-1 shrink-0">
                    <h2 className="text-[9px] font-black text-slate-500 uppercase tracking-widest px-1">Auto-Generate Hive</h2>
                    <div className="flex items-center gap-2">
                        <div className="flex items-center bg-[#1a1a1a] border border-slate-700/50 rounded-sm h-8 flex-1 px-2">
                            <span className="text-[8px] font-black text-slate-600 mr-2">Members</span>
                            <LazyNumberInput value={autoGenerateMembers} onChange={setAutoGenerateMembers} min={1} />
                        </div>
                        <button 
                            onClick={() => { onAutoGenerateHive(autoGenerateMembers); setIsOpen(false); }} 
                            className="h-8 px-3 bg-blue-600 hover:bg-blue-500 text-white rounded-sm text-[9px] font-black uppercase transition-colors"
                        >
                            Generate
                        </button>
                    </div>
                </div>
            )}

            <div className="space-y-1 shrink-0">
            <h2 className="text-[9px] font-black text-slate-500 uppercase tracking-widest px-1">Utilities</h2>
            <div className="grid grid-cols-2 gap-2">
                <button onClick={() => { setCurrentTool('measure'); setIsOpen(false); }} className={`py-2 rounded-sm text-[9px] font-black uppercase transition-all flex items-center justify-center space-x-1 border ${currentTool === 'measure' ? 'bg-yellow-600 border-yellow-400 text-white' : 'bg-slate-900/50 border-slate-800 text-slate-500'}`}><i className="fa-solid fa-ruler-combined"></i><span>Measure</span></button>
                <button onClick={() => { onOpenLibrary(); }} className="py-2 bg-indigo-950/40 border border-indigo-700/50 text-indigo-400 hover:bg-indigo-900/60 rounded-sm text-[9px] font-black uppercase flex items-center justify-center space-x-1 transition-all"><i className="fa-solid fa-images"></i><span>Library</span></button>
            </div>
            </div>

            <div className="space-y-1 bg-black/30 rounded-sm border border-slate-800/50 p-2">
                <h2 className="text-[8px] font-black text-blue-400 uppercase tracking-[0.3em] px-1">Custom Element</h2>
                
                {/* Element Size */}
                <div className="flex items-center gap-2 mb-2">
                    <div className="flex items-center bg-[#1a1a1a] border border-slate-700/50 rounded-sm h-7 w-16 relative shrink-0 px-1.5">
                        <span className="text-[7px] font-black text-slate-600 mr-1">W</span>
                        <LazyNumberInput value={customWidth} onChange={setCustomWidth} min={1} />
                    </div>
                    <div className="flex items-center bg-[#1a1a1a] border border-slate-700/50 rounded-sm h-7 w-16 relative shrink-0 px-1.5">
                        <span className="text-[7px] font-black text-slate-600 mr-1">H</span>
                        <LazyNumberInput value={customHeight} onChange={setCustomHeight} min={1} />
                    </div>
                    <button onClick={() => { setCurrentTool('custom'); setIsOpen(false); }} className={`flex-1 h-7 rounded-sm text-[9px] font-black uppercase transition-all border ${currentTool === 'custom' ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-900/30' : 'bg-slate-900 border-slate-800 text-slate-500 hover:bg-slate-800'}`}>SET</button>
                </div>

                {/* Contaminated Area */}
                {setCustomAreaWidth && setCustomAreaHeight && (
                    <>
                        <div className="flex items-center justify-between px-1 mb-1 mt-3">
                            <span className="text-[7px] font-black text-slate-500 uppercase tracking-widest">Contaminated Zone</span>
                        </div>
                        
                        <div className="flex items-center gap-2 mb-3">
                            <div className="flex items-center bg-[#1a1a1a] border border-slate-700/50 rounded-sm h-7 w-16 relative shrink-0 px-1.5">
                                <span className="text-[7px] font-black text-red-900/80 mr-1">W</span>
                                <LazyNumberInput value={customAreaWidth} onChange={setCustomAreaWidth} min={0} />
                            </div>
                            <div className="flex items-center bg-[#1a1a1a] border border-slate-700/50 rounded-sm h-7 w-16 relative shrink-0 px-1.5">
                                <span className="text-[7px] font-black text-red-900/80 mr-1">H</span>
                                <LazyNumberInput value={customAreaHeight} onChange={setCustomAreaHeight} min={0} />
                            </div>
                        </div>

                        {/* Custom Template Dropdown - Moved to bottom */}
                        <div className="relative pt-2 border-t border-slate-800/50" ref={dropdownRef}>
                            <button 
                                onClick={() => setIsTemplateDropdownOpen(!isTemplateDropdownOpen)}
                                className="w-full bg-[#1a1a1a] border border-slate-700/50 rounded-sm h-8 text-[10px] text-white font-bold px-2 flex items-center justify-between hover:border-slate-500 transition-colors"
                            >
                                <span>Select Template...</span>
                                <i className={`fa-solid fa-chevron-down text-[10px] text-slate-500 transition-transform ${isTemplateDropdownOpen ? 'rotate-180' : ''}`}></i>
                            </button>
                            
                            {isTemplateDropdownOpen && (
                                <div className="absolute top-full left-0 right-0 mt-1 bg-[#0f172a] border border-slate-700 rounded-sm shadow-2xl z-[100] max-h-60 overflow-y-auto custom-scrollbar">
                                    {CUSTOM_TEMPLATES.map((t, i) => (
                                        <div 
                                            key={i} 
                                            onClick={() => selectTemplate(t)}
                                            className="p-3 border-b border-slate-800/50 hover:bg-slate-800 cursor-pointer transition-colors last:border-0 flex flex-col gap-1"
                                        >
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm font-black text-white leading-none">{t.name}</span>
                                                <span className="text-[9px] text-slate-400 font-mono bg-slate-900 px-1.5 py-0.5 rounded border border-slate-700">{t.w} × {t.h}</span>
                                            </div>
                                            <div className="text-[9px] text-orange-400 font-bold leading-tight">
                                                Includes {t.aw} × {t.ah} contaminated area
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>

            <div className="space-y-1 shrink-0">
            <h2 className="text-[9px] font-black text-slate-500 uppercase tracking-widest px-1">Quick Actions</h2>
            <div className="grid grid-cols-3 gap-1">
                <button onClick={onSelectAll} className="py-2 bg-slate-900/50 border border-slate-800 text-slate-300 rounded-sm text-[9px] font-black uppercase hover:bg-slate-800 transition-colors">SEL ALL</button>
                <button onClick={onDeselectAll} className="py-2 bg-slate-900/50 border border-slate-800 text-slate-300 rounded-sm text-[9px] font-black uppercase hover:bg-slate-800 transition-colors">DESEL</button>
                <button onClick={onDeleteSelected} disabled={selectedElementIds.length === 0} className="py-2 bg-red-600/10 border border-red-500/20 text-red-400 rounded-sm text-[9px] font-black uppercase hover:bg-red-600/20 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">DEL ALL</button>
            </div>
            </div>

            <div className="space-y-2 pt-2 mt-auto shrink-0 relative border-t border-slate-800/50">
                <div className="flex items-center justify-between px-1 mb-1">
                    <h2 className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Active Legend</h2>
                    <button
                        onClick={() => setShowColorModal(true)}
                        onMouseEnter={() => sounds.hover()}
                        className="w-6 h-6 bg-red-600 hover:bg-red-500 rounded-md flex items-center justify-center shadow-lg transition-all active:scale-95 border border-red-500"
                    >
                        <i className="fa-solid fa-plus text-[10px] text-white"></i>
                    </button>
                </div>
            
                {/* Active Legend List */}
                <div className="space-y-2 pr-1">
                    {usedColors.length === 0 ? (
                        <p className="text-[9px] text-slate-600 italic px-1">No colors used yet.</p>
                    ) : (
                        usedColors.map((cg) => (
                        <div key={cg.color} className={`flex items-center space-x-2 p-1.5 rounded-sm border transition-all ${currentColor.toLowerCase() === cg.color.toLowerCase() ? 'border-blue-500 bg-blue-500/10' : 'border-transparent bg-black/40'}`}>
                            <button 
                                onClick={() => { 
                                    if (selectedElementIds.length > 0) {
                                        onBulkColorChange(cg.color);
                                    } else {
                                        setCurrentColor(cg.color); 
                                        onSelectByColor(cg.color); 
                                    }
                                }} 
                                onMouseEnter={() => sounds.hover()}
                                className="w-6 h-6 rounded-md border border-white/10 flex-shrink-0"
                                style={{ backgroundColor: cg.color }} 
                            />
                            <div className="flex-1 relative flex items-center bg-transparent border-b border-white/5 hover:border-white/20 transition-colors">
                                <LazyTextInput 
                                    placeholder="Label..." 
                                    value={cg.label || ''} 
                                    onChange={(val) => handleLabelChange(cg.color, val)} 
                                    className="w-full bg-transparent border-none text-[10px] font-bold py-0.5 text-slate-300 outline-none pr-6" 
                                />
                                <button
                                    onClick={(e) => { e.stopPropagation(); onSelectByColor(cg.color); }}
                                    onMouseEnter={() => sounds.hover()}
                                    className="absolute right-0 text-[8px] font-black text-slate-500 hover:text-white cursor-pointer px-1 py-0.5 rounded hover:bg-slate-700 transition-colors"
                                    title="Select All"
                                >
                                    {cg.count || 0}
                                </button>
                            </div>
                        </div>
                        ))
                    )}
                </div>
            </div>
        </div>
      </div>

      {/* Color Selection Modal */}
      {showColorModal && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={() => setShowColorModal(false)}>
            <div className="bg-[#0a1120] border border-slate-700 rounded-sm p-4 w-72 shadow-2xl animate-zoomIn" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-3">
                    <h3 className="text-xs font-black text-white uppercase tracking-wider">Select Color</h3>
                    <button onClick={() => setShowColorModal(false)} onMouseEnter={() => sounds.hover()} className="text-slate-500 hover:text-white transition-colors"><i className="fa-solid fa-xmark"></i></button>
                </div>

                <div className="grid grid-cols-6 gap-1.5 mb-4 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                    {COLORS.map(c => (
                        <button 
                            key={c}
                            onClick={() => { 
                                handleAddColor(c); 
                                setShowColorModal(false); 
                            }}
                            onMouseEnter={() => sounds.hover()}
                            className={`w-full aspect-square rounded-md border-2 transition-transform hover:scale-105 active:scale-95 ${currentColor.toLowerCase() === c.toLowerCase() ? 'border-white ring-2 ring-blue-500/50' : 'border-transparent'}`}
                            style={{ backgroundColor: c }}
                        />
                    ))}
                </div>

                <div className="bg-black/30 rounded-sm p-2.5 border border-slate-800">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Custom</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="flex-1 h-3 relative rounded-full overflow-visible group cursor-pointer">
                             <input 
                                type="range" 
                                min="0" 
                                max="360" 
                                value={customHue} 
                                onChange={(e) => setCustomHue(parseInt(e.target.value))}
                                className="w-full h-full opacity-0 absolute z-20 cursor-pointer"
                            />
                            <div className="w-full h-full absolute z-10 top-0 left-0 rounded-full" style={{ background: 'linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)' }} />
                            <div 
                                className="absolute top-1/2 w-5 h-5 bg-transparent border-2 border-white rounded-full z-30 pointer-events-none shadow-[0_0_5px_rgba(0,0,0,0.5)]" 
                                style={{ 
                                    left: `calc(${(customHue / 360) * 100}% - ${(customHue / 360) * 1.25}rem)`, 
                                    transform: 'translateY(-50%)' 
                                }} 
                            />
                        </div>

                        <button
                            onClick={() => {
                                handleAddColor(currentCustomColor);
                                setShowColorModal(false);
                            }}
                            onMouseEnter={() => sounds.hover()}
                            className="w-10 h-8 rounded-md flex items-center justify-center border border-white/20 shadow-sm transition-transform active:scale-95 group hover:border-white"
                            style={{ backgroundColor: currentCustomColor }}
                        >
                            <i className="fa-solid fa-plus text-xs text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"></i>
                        </button>
                    </div>
                </div>
            </div>
        </div>
      )}
    </>
  );
};

export default Sidebar;
