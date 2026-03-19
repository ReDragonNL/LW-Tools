import React, { useState, useEffect } from 'react';
import { Tool } from '../../types/types';
import { COLORS } from './constants';
import { sounds } from '../../utils/sounds';

interface GlobalToolbarProps {
  currentTool: Tool;
  setCurrentTool: (tool: Tool) => void;
  onCopy: () => void;
  onPaste: () => void;
  selectedCount: number;
  clipboardSize: number;
  onAlign: (type: 'top' | 'center-h' | 'bottom') => void;
  onArrangeGrid: (rows: number, cols: number, gap?: number) => void;
  onDeleteSelected: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  activeColor?: string;
  activeLabel?: string;
  onActiveColorChange?: (color: string) => void;
  onActiveLabelChange?: (label: string) => void;
}

const ArrangementControls = ({ 
    selectedCount, 
    onArrangeGrid,
    arrangeCols,
    setArrangeCols,
    gap,
    setGap
}: { 
    selectedCount: number, 
    onArrangeGrid: (rows: number, cols: number, gap?: number) => void,
    arrangeCols: string | number,
    setArrangeCols: React.Dispatch<React.SetStateAction<string | number>>,
    gap: string | number,
    setGap: React.Dispatch<React.SetStateAction<string | number>>
}) => {
    const increment = (setter: React.Dispatch<React.SetStateAction<string | number>>) => {
        setter(prev => (Number(prev) || 0) + 1);
    };

    const decrement = (setter: React.Dispatch<React.SetStateAction<string | number>>, min: number = 0) => {
        setter(prev => Math.max(min, (Number(prev) || 0) - 1));
    };

    return (
        <>
            <div className="flex items-center bg-slate-900 border border-slate-700/50 rounded-sm overflow-hidden h-7 shrink-0">
                <button onClick={() => decrement(setArrangeCols, 1)} className="px-1 h-full flex items-center justify-center text-slate-500 active:text-white hover:bg-slate-800"><i className="fa-solid fa-minus text-[8px]"></i></button>
                <div className="flex flex-col items-center justify-center w-7 text-center h-full bg-[#0a1120] border-x border-slate-800">
                    <span className="text-[7px] text-slate-500 uppercase font-black leading-none mb-[1px]">Cols</span>
                    <input type="number" value={arrangeCols} onChange={e => setArrangeCols(e.target.value)} className="w-full bg-transparent text-center text-[9px] text-white outline-none font-bold leading-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none m-0" />
                </div>
                <button onClick={() => increment(setArrangeCols)} className="px-1 h-full flex items-center justify-center text-slate-500 active:text-white hover:bg-slate-800"><i className="fa-solid fa-plus text-[8px]"></i></button>
            </div>

            <div className="flex items-center bg-slate-900 border border-slate-700/50 rounded-sm overflow-hidden h-7 shrink-0">
                <button onClick={() => decrement(setGap, 0)} className="px-1 h-full flex items-center justify-center text-slate-500 active:text-white hover:bg-slate-800"><i className="fa-solid fa-minus text-[8px]"></i></button>
                <div className="flex flex-col items-center justify-center w-7 text-center h-full bg-[#0a1120] border-x border-slate-800">
                    <span className="text-[7px] text-slate-500 uppercase font-black leading-none mb-[1px]">Gap</span>
                    <input type="number" value={gap} onChange={e => setGap(e.target.value)} className="w-full bg-transparent text-center text-[9px] text-white outline-none font-bold leading-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none m-0" />
                </div>
                <button onClick={() => increment(setGap)} className="px-1 h-full flex items-center justify-center text-slate-500 active:text-white hover:bg-slate-800"><i className="fa-solid fa-plus text-[8px]"></i></button>
            </div>

            <button 
                onClick={() => onArrangeGrid(1, Number(arrangeCols) || 1, Number(gap) || 0)}
                disabled={selectedCount < 2}
                onMouseEnter={() => sounds.hover()}
                className={`h-7 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-md text-[9px] font-black uppercase transition-all active:scale-95 flex items-center justify-center px-2 shrink-0 ${selectedCount >= 2 ? 'shadow-lg shadow-blue-900/40' : ''}`}
            >
                Arrange
            </button>
        </>
    );
};

const LazyInput = ({ value, onChange, className, placeholder }: { value: string, onChange: (val: string) => void, className?: string, placeholder?: string }) => {
    const [localValue, setLocalValue] = useState(value);
    const [isFocused, setIsFocused] = useState(false);
    
    useEffect(() => {
        if (!isFocused) {
            setLocalValue(value || '');
        }
    }, [value, isFocused]);

    const handleBlur = () => {
        setIsFocused(false);
        if (localValue !== value) {
            onChange(localValue);
        }
    };

    const handleFocus = () => {
        setIsFocused(true);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.currentTarget.blur(); 
        }
    };

    return (
        <input 
            type="text" 
            value={localValue} 
            onChange={(e) => setLocalValue(e.target.value)}
            onBlur={handleBlur}
            onFocus={handleFocus}
            onKeyDown={handleKeyDown}
            className={className}
            placeholder={placeholder}
            autoComplete="off"
            autoCorrect="off"
            spellCheck="false"
        />
    );
};

const GlobalToolbar: React.FC<GlobalToolbarProps> = ({
  currentTool,
  setCurrentTool,
  onCopy,
  onPaste,
  selectedCount,
  clipboardSize,
  onArrangeGrid,
  onDeleteSelected,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  activeColor,
  activeLabel,
  onActiveColorChange,
  onActiveLabelChange,
}) => {
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [pickerPos, setPickerPos] = useState({ top: 0, left: 0 });
  const [arrangeCols, setArrangeCols] = useState<string | number>(5);
  const [gap, setGap] = useState<string | number>(0);

  const tools = [
    { id: 'brush', icon: 'fa-brush', label: 'Base' },
    { id: 'custom', icon: 'fa-vector-square', label: 'Custom' },
    { id: 'select', icon: 'fa-arrow-pointer', label: 'Select' },
    { id: 'hand', icon: 'fa-arrows-up-down-left-right', label: 'Pan' },
  ];

  const handleToolClick = (toolId: string) => {
    setCurrentTool(toolId as Tool);
  };

  // Improved positioning using the click event instead of a shared Ref
  const toggleColorPicker = (e?: React.MouseEvent<HTMLButtonElement>) => {
      if (!showColorPicker && e) {
          const rect = e.currentTarget.getBoundingClientRect();
          let left = rect.left;
          // Prevent horizontal overflow
          if (left + 200 > window.innerWidth) {
              left = window.innerWidth - 210; 
          }
          setPickerPos({ top: rect.bottom + 8, left: left });
      }
      setShowColorPicker(!showColorPicker);
  };

  return (
    <div className="w-full bg-[#0a1120] flex flex-col shrink-0 z-[70] border-b border-slate-800/50">
      {/* Desktop Toolbar */}
      <div className="h-14 flex items-center pl-2 pr-2 lg:pr-12 space-x-1 md:space-x-2 overflow-x-auto custom-scrollbar">
        <div className="flex space-x-1 md:space-x-2">
          {tools.map((tool) => (
            <button key={tool.id} onClick={() => handleToolClick(tool.id)} className={`min-w-[42px] md:min-w-[70px] h-10 flex flex-col items-center justify-center rounded-sm transition-all border ${currentTool === tool.id ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-900/40' : 'bg-slate-800/30 border-slate-800 text-slate-500 hover:border-slate-600 hover:bg-slate-800/70 hover:text-slate-300'}`}>
              <i className={`fa-solid ${tool.icon} text-sm`}></i>
              <span className="text-[7px] md:text-[9px] font-black uppercase mt-0.5 tracking-tighter block">{tool.label}</span>
            </button>
          ))}
        </div>
        <div className="w-px h-6 bg-slate-800 mx-1 shrink-0 md:mx-2" />
        <div className="flex space-x-1 md:space-x-2">
          <button disabled={selectedCount === 0} onClick={onCopy} title="Copy (Ctrl+C)" className="w-12 md:w-20 h-10 flex flex-col items-center justify-center rounded-sm bg-slate-800/30 border border-slate-800 text-slate-500 disabled:opacity-40 transition-all hover:bg-slate-800/70 active:scale-95">
            <i className="fa-solid fa-copy text-sm"></i><span className="text-[7px] md:text-[9px] font-black uppercase mt-0.5 tracking-tighter block">Copy</span>
          </button>
          <button disabled={clipboardSize === 0} onClick={onPaste} title="Paste (Ctrl+V)" className="w-12 md:w-20 h-10 flex flex-col items-center justify-center rounded-sm bg-slate-800/30 border border-slate-800 text-slate-500 disabled:opacity-40 transition-all hover:bg-slate-800/70 active:scale-95">
            <div className="relative"><i className="fa-solid fa-paste text-sm"></i>{clipboardSize > 0 && <span className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-blue-500 rounded-full text-[6px] flex items-center justify-center text-white font-bold border border-[#0a1120]">{clipboardSize}</span>}</div>
            <span className="text-[7px] md:text-[9px] font-black uppercase mt-0.5 tracking-tighter block">Paste</span>
          </button>
          <button disabled={selectedCount === 0} onClick={onDeleteSelected} title="Delete Selected (Del)" className="w-12 md:w-20 h-10 flex flex-col items-center justify-center rounded-sm bg-red-900/20 border border-red-900/50 text-red-500 disabled:opacity-40 disabled:bg-slate-800/30 disabled:border-slate-800 disabled:text-slate-500 transition-all hover:bg-red-900/40 active:scale-95">
            <i className="fa-solid fa-trash text-sm"></i><span className="text-[7px] md:text-[9px] font-black uppercase mt-0.5 tracking-tighter block">Delete</span>
          </button>
        </div>
        
        {/* Extra controls Desktop */}
        <div className="hidden md:flex items-center space-x-1 ml-2 pl-2 border-l border-slate-800 shrink-0">
            <ArrangementControls 
                selectedCount={selectedCount} 
                onArrangeGrid={onArrangeGrid} 
                arrangeCols={arrangeCols}
                setArrangeCols={setArrangeCols}
                gap={gap}
                setGap={setGap}
            />
            <div className="w-px h-6 bg-slate-800 mx-2 shrink-0" />
            {(onActiveColorChange || onActiveLabelChange) && (
                 <div className="flex items-center space-x-1 shrink-0">
                    {onActiveLabelChange && (
                        <LazyInput 
                            value={activeLabel || ''} 
                            onChange={(val) => onActiveLabelChange(val)}
                            placeholder="txt"
                            className="w-20 h-7 bg-slate-900 border border-slate-700 rounded-sm text-[9px] text-white text-center outline-none focus:border-blue-500 font-bold placeholder-slate-600"
                        />
                    )}
                    {onActiveColorChange && (
                        <button 
                            onClick={(e) => toggleColorPicker(e)}
                            className="w-7 h-7 rounded-sm border border-slate-700 shadow-sm shrink-0 transition-transform active:scale-95 overflow-hidden"
                            style={{ backgroundColor: activeColor || '#ffffff' }}
                        />
                    )}
                </div>
            )}
        </div>

        <div className="flex-1 min-w-[10px]" />
        <div className="flex items-center space-x-2 hidden md:flex shrink-0">
            <div className="text-[10px] text-slate-500 font-bold uppercase mr-4 whitespace-nowrap">{selectedCount > 0 && `${selectedCount} Selected`}</div>
            {onUndo && (
                <button onClick={onUndo} disabled={!canUndo} onMouseEnter={() => sounds.hover()} className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-white bg-slate-800/50 hover:bg-slate-800 rounded-sm disabled:opacity-30 transition-all active:scale-95 border border-slate-800">
                    <i className="fa-solid fa-rotate-left text-base"></i>
                </button>
            )}
            {onRedo && (
                <button onClick={onRedo} disabled={!canRedo} onMouseEnter={() => sounds.hover()} className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-white bg-slate-800/50 hover:bg-slate-800 rounded-sm disabled:opacity-30 transition-all active:scale-95 border border-slate-800">
                    <i className="fa-solid fa-rotate-right text-base"></i>
                </button>
            )}
        </div>
      </div>
      
      {/* Mobile/Tablet Portrait Toolbar (Bottom Row) */}
      <div className="md:hidden flex items-center bg-[#0d1425] border-t border-slate-800 h-10 w-full px-1 overflow-hidden">
          <div className="flex items-center space-x-1 w-full justify-between">
             <div className="flex items-center space-x-1 shrink-0">
                <div className="flex items-center bg-slate-900 border border-slate-700/50 rounded-sm overflow-hidden h-7 shrink-0">
                <button onClick={() => setArrangeCols(prev => Math.max(1, (Number(prev) || 0) - 1))} className="px-0.5 h-full flex items-center justify-center text-slate-500 active:text-white hover:bg-slate-800"><i className="fa-solid fa-minus text-[8px]"></i></button>
                    <div className="flex flex-col items-center justify-center w-6 text-center h-full bg-[#0a1120] border-x border-slate-800">
                        <span className="text-[6px] text-slate-500 uppercase font-black leading-none mb-[1px]">Cols</span>
                        <input type="number" value={arrangeCols} onChange={e => setArrangeCols(e.target.value)} className="w-full bg-transparent text-center text-[8px] text-white outline-none font-bold leading-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none m-0" />
                    </div>
                    <button onClick={() => setArrangeCols(prev => (Number(prev) || 0) + 1)} className="px-0.5 h-full flex items-center justify-center text-slate-500 active:text-white hover:bg-slate-800"><i className="fa-solid fa-plus text-[8px]"></i></button>
                </div>

                <div className="flex items-center bg-slate-900 border border-slate-700/50 rounded-sm overflow-hidden h-7 shrink-0">
                    <button onClick={() => setGap(prev => Math.max(0, (Number(prev) || 0) - 1))} className="px-0.5 h-full flex items-center justify-center text-slate-500 active:text-white hover:bg-slate-800"><i className="fa-solid fa-minus text-[8px]"></i></button>
                    <div className="flex flex-col items-center justify-center w-6 text-center h-full bg-[#0a1120] border-x border-slate-800">
                        <span className="text-[6px] text-slate-500 uppercase font-black leading-none mb-[1px]">Gap</span>
                        <input type="number" value={gap} onChange={e => setGap(e.target.value)} className="w-full bg-transparent text-center text-[8px] text-white outline-none font-bold leading-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none m-0" />
                    </div>
                    <button onClick={() => setGap(prev => (Number(prev) || 0) + 1)} className="px-0.5 h-full flex items-center justify-center text-slate-500 active:text-white hover:bg-slate-800"><i className="fa-solid fa-plus text-[8px]"></i></button>
                </div>

                <button 
                    onClick={() => onArrangeGrid(1, Number(arrangeCols) || 1, Number(gap) || 0)}
                    disabled={selectedCount < 2}
                    className={`h-7 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-md text-[8px] font-black uppercase transition-all active:scale-95 flex items-center justify-center px-1 shrink-0 ${selectedCount >= 2 ? 'shadow-lg shadow-blue-900/40' : ''}`}
                >
                    Arrange
                </button>
             </div>

             <div className="w-px h-5 bg-slate-800 shrink-0 mx-0.5" />

             <div className="flex items-center space-x-1 shrink-0">
                 {onUndo && (
                     <button onClick={onUndo} disabled={!canUndo} className="w-6 h-7 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-sm flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-all active:scale-95">
                        <i className="fa-solid fa-rotate-left text-[10px]"></i>
                     </button>
                 )}
                 {onRedo && (
                     <button onClick={onRedo} disabled={!canRedo} className="w-6 h-7 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-sm flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-all active:scale-95">
                        <i className="fa-solid fa-rotate-right text-[10px]"></i>
                     </button>
                 )}
                 
                 {(onActiveColorChange || onActiveLabelChange) && (
                     <>
                        <div className="w-px h-5 bg-slate-800 shrink-0 mx-0.5" />
                        <div className="flex items-center space-x-1 flex-1 min-w-0">
                            {onActiveColorChange && (
                                <button 
                                    onClick={(e) => toggleColorPicker(e)}
                                    className="w-5 h-6 rounded-sm border border-slate-700 shadow-sm shrink-0 transition-transform active:scale-95 overflow-hidden"
                                    style={{ backgroundColor: activeColor || '#ffffff' }}
                                />
                            )}
                            {onActiveLabelChange && (
                                <LazyInput 
                                    value={activeLabel || ''} 
                                    onChange={(val) => onActiveLabelChange(val)}
                                    placeholder="txt"
                                    className="flex-1 min-w-[30px] max-w-[80px] h-7 bg-slate-900 border border-slate-700 rounded-sm text-[9px] text-white text-center outline-none focus:border-blue-500 font-bold placeholder-slate-600"
                                />
                            )}
                        </div>
                     </>
                 )}
             </div>
          </div>
      </div>

      {/* Color Picker Portal */}
      {showColorPicker && onActiveColorChange && (
        <>
            <div className="fixed inset-0 z-[90]" onClick={() => setShowColorPicker(false)}></div>
            <div 
                className="fixed p-2 bg-[#0d1425] border border-slate-700 rounded-sm shadow-2xl z-[100] grid grid-cols-6 gap-1.5 w-[200px] animate-fadeIn"
                style={{ top: pickerPos.top, left: pickerPos.left }}
            >
                {COLORS.map((c) => (
                    <button 
                        key={c}
                        onClick={() => { onActiveColorChange(c); setShowColorPicker(false); }}
                        className={`w-6 h-6 rounded-md hover:scale-110 transition-transform border border-white/10 ${activeColor === c ? 'ring-1 ring-white' : ''}`}
                        style={{ backgroundColor: c }}
                    />
                ))}
            </div>
        </>
      )}
    </div>
  );
};

export default GlobalToolbar;