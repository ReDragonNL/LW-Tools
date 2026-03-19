
import React, { useState, useRef } from 'react';
import { MapElement, ColorGroup, Asset } from '../../types/types';
import { COLORS, CUSTOM_TEMPLATES } from './constants';
import { generateId } from '../../contexts/utils/gridUtils';
import { sounds } from '../../utils/sounds';

interface EditModalProps {
  element: MapElement;
  onClose: () => void;
  onSave: (id: string, updates: Partial<MapElement>, labelUpdate?: { color: string, label: string }) => void;
  colorGroups: ColorGroup[];
  assets: Asset[];
  onAddAsset: (asset: Asset) => void;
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

const EditModal: React.FC<EditModalProps> = ({ element, assets, onClose, onSave, colorGroups, onAddAsset }) => {
  const [width, setWidth] = useState(element.width);
  const [height, setHeight] = useState(element.height);
  const [color, setColor] = useState(element.color);
  const [image, setImage] = useState<string | undefined>(element.image);
  
  const initialLabel = element.label || (element.image ? '' : (colorGroups.find(g => g.color.toLowerCase() === color.toLowerCase())?.label || ''));
  const [label, setLabel] = useState(initialLabel);
  const [locked, setLocked] = useState(element.locked || false);
  
  const [hasContaminatedArea, setHasContaminatedArea] = useState(!!element.contaminatedArea);
  const [areaWidth, setAreaWidth] = useState(element.contaminatedArea?.width || 0);
  const [areaHeight, setAreaHeight] = useState(element.contaminatedArea?.height || 0);
  const [showArea, setShowArea] = useState(element.showContaminatedArea ?? true);
  const [areaOpacity, setAreaOpacity] = useState(element.contaminatedAreaOpacity ?? 0.3);

  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [customHue, setCustomHue] = useState(0);
  const [isTemplateOpen, setIsTemplateOpen] = useState(false);
  const currentCustomColor = hslToHex(customHue, 100, 50);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const allColors = Array.from(new Set([
    ...COLORS,
    ...colorGroups.map(g => g.color)
  ]));

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      Array.from(files).forEach((file: File, index: number) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const newData = reader.result as string;
          const newAsset = { id: generateId(), data: newData, name: file.name };
          onAddAsset(newAsset);
          if (index === 0) setImage(newData);
        };
        reader.readAsDataURL(file);
      });
      e.target.value = '';
    }
  };

  const applyTemplate = (t: typeof CUSTOM_TEMPLATES[0]) => {
    setWidth(t.w);
    setHeight(t.h);
    if (t.aw && t.ah) {
        setHasContaminatedArea(true);
        setAreaWidth(t.aw);
        setAreaHeight(t.ah);
        setShowArea(true);
    }
    setLabel(t.name);
    setIsTemplateOpen(false);
  };

  const handleApply = () => {
    const contaminatedArea = (hasContaminatedArea && areaWidth > 0 && areaHeight > 0) 
        ? { width: areaWidth, height: areaHeight } 
        : undefined;

    const updates: Partial<MapElement> = { 
        width, 
        height, 
        color, 
        image, 
        label, 
        locked,
        contaminatedArea,
        showContaminatedArea: showArea,
        contaminatedAreaOpacity: areaOpacity
    };

    const labelUpdate = label !== initialLabel && !image ? { color, label } : undefined;
    onSave(element.id, updates, labelUpdate);
  };

  return (
    // Adjusted fixed position to start below header (top-16) to ensure header remains accessible and visible
    <div className="fixed top-16 inset-x-0 bottom-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm animate-fadeIn p-2 md:p-4 overflow-y-auto">
      <div className="bg-[#0a1120] border border-slate-800 rounded-md w-full max-w-[95vw] md:max-w-2xl p-4 md:p-8 shadow-2xl ring-1 ring-slate-700/50 my-auto relative" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center">
            <div className="w-10 h-10 bg-blue-600 rounded-sm flex items-center justify-center mr-4 shadow-lg shadow-blue-900/40">
                <i className="fa-solid fa-pen-to-square text-white"></i>
            </div>
            <div>
                <h2 className="text-xl font-bold text-white leading-none">Modify Element</h2>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-1 font-bold">Edit selection properties</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors p-2 bg-slate-800/50 rounded-sm">
            <i className="fa-solid fa-xmark text-xl"></i>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-6">
            {/* Template Selector */}
            <div className="relative z-50">
                <button 
                    onClick={() => setIsTemplateOpen(!isTemplateOpen)}
                    className="w-full bg-slate-900 border border-slate-700/50 rounded-sm p-3 flex items-center justify-between text-xs font-bold text-white hover:bg-slate-800 transition-colors"
                >
                    <span>Apply Template...</span>
                    <i className={`fa-solid fa-chevron-down transition-transform ${isTemplateOpen ? 'rotate-180' : ''}`}></i>
                </button>
                {isTemplateOpen && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-[#0f172a] border border-slate-700 rounded-sm shadow-2xl overflow-hidden max-h-48 overflow-y-auto custom-scrollbar">
                        {CUSTOM_TEMPLATES.map((t, i) => (
                            <button
                                key={i}
                                onClick={() => applyTemplate(t)}
                                className="w-full text-left p-3 hover:bg-slate-800 border-b border-slate-800/50 last:border-0 transition-colors flex flex-col gap-0.5"
                            >
                                <span className="text-xs font-bold text-white">{t.name}</span>
                                <span className="text-[10px] text-slate-400">{t.w}x{t.h} (Area: {t.aw}x{t.ah})</span>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* Label Renaming */}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block pl-1">
                Element Label
              </label>
              <div className="relative">
                <i className="fa-solid fa-tag absolute left-4 top-1/2 -translate-y-1/2 text-slate-600 text-xs"></i>
                <input
                    type="text"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="e.g. Grassland"
                    className="w-full bg-[#0d1425] border border-slate-700/50 rounded-md p-4 pl-12 text-white focus:border-blue-500 outline-none transition-colors text-sm"
                />
              </div>
            </div>

            {/* Dimensions */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block pl-1">Width</label>
                <input
                    type="number"
                    min="1"
                    value={width}
                    onChange={(e) => setWidth(parseInt(e.target.value) || 1)}
                    className="w-full bg-[#0d1425] border border-slate-700/50 rounded-md p-4 text-white font-mono focus:border-blue-500 outline-none transition-colors"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block pl-1">Height</label>
                <input
                    type="number"
                    min="1"
                    value={height}
                    onChange={(e) => setHeight(parseInt(e.target.value) || 1)}
                    className="w-full bg-[#0d1425] border border-slate-700/50 rounded-md p-4 text-white font-mono focus:border-blue-500 outline-none transition-colors"
                />
              </div>
            </div>

            {/* Locked Toggle */}
            <div className="flex items-center justify-between p-4 bg-slate-900/30 rounded-md border border-slate-800">
                <div className="flex flex-col">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Lock Position</span>
                    <span className="text-[9px] text-slate-600">Unelectable except via double-click</span>
                </div>
                <label className="flex items-center cursor-pointer">
                    <input type="checkbox" checked={locked} onChange={e => setLocked(e.target.checked)} className="sr-only peer" />
                    <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600 relative"></div>
                </label>
            </div>

            {/* Color Selection - Hybrid Inline Design */}
            <div className="space-y-3 relative">
              <div className="flex items-center justify-between px-1">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Background Color</label>
                  <button onClick={() => setShowCustomPicker(!showCustomPicker)} className={`w-6 h-6 rounded flex items-center justify-center transition-colors shadow-sm border ${showCustomPicker ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-white'}`}>
                      <i className={`fa-solid ${showCustomPicker ? 'fa-minus' : 'fa-plus'} text-[10px]`}></i>
                  </button>
              </div>
              
              {/* Preset List - Grid 6 Cols x 4 Rows */}
              <div className="grid grid-cols-6 gap-2 p-1 pb-2">
                {allColors.map((c) => (
                  <button 
                    key={c} 
                    onClick={() => setColor(c)} 
                    className={`w-full aspect-square rounded-sm border-2 transition-all ${color.toLowerCase() === c.toLowerCase() ? 'border-white scale-110 shadow-lg ring-1 ring-black/50' : 'border-transparent opacity-80 hover:opacity-100 hover:border-slate-500'}`} 
                    style={{ backgroundColor: c }} 
                  />
                ))}
              </div>

              {/* Inline Expanded Color Picker */}
              {showCustomPicker && (
                  <div className="bg-black/30 rounded-md p-3 border border-slate-800 animate-fadeIn mt-2">
                      <div className="flex items-center justify-between mb-3">
                          <span className="text-[9px] font-bold text-slate-400 uppercase">Custom Hue</span>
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
                              onClick={() => { setColor(currentCustomColor); }}
                              className="w-8 h-8 rounded-md flex items-center justify-center border border-white/20 shadow-sm transition-transform active:scale-95 group hover:border-white"
                              style={{ backgroundColor: currentCustomColor }}
                              title="Apply Custom Color"
                          >
                              {color.toLowerCase() === currentCustomColor.toLowerCase() && <i className="fa-solid fa-check text-xs text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"></i>}
                          </button>
                      </div>
                  </div>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block pl-1">Enable Contaminated Zone</label>
                    <label className="flex items-center cursor-pointer">
                        <input type="checkbox" checked={hasContaminatedArea} onChange={e => setHasContaminatedArea(e.target.checked)} className="sr-only peer" />
                        <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-red-600 relative"></div>
                    </label>
                </div>
                
                {hasContaminatedArea && (
                    <div className="bg-[#0d1425] border border-slate-700/50 rounded-md p-4 space-y-4 animate-fadeIn relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-2 opacity-5 pointer-events-none">
                            <i className="fa-solid fa-biohazard text-6xl"></i>
                        </div>
                        
                        <div className="flex justify-between items-center z-10 relative">
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Contaminated Zone</span>
                            </div>
                            <button 
                                onClick={() => setShowArea(!showArea)} 
                                className={`w-8 h-8 flex items-center justify-center rounded-sm transition-colors border ${showArea ? 'bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-900/20' : 'bg-slate-800 text-slate-500 border-slate-700 hover:text-white'}`}
                                title={showArea ? "Zone Visible" : "Zone Hidden"}
                            >
                                <i className={`fa-solid ${showArea ? 'fa-eye' : 'fa-eye-slash'}`}></i>
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-3 z-10 relative">
                            <div>
                                <span className="text-[8px] font-black text-slate-500 uppercase block mb-1">Zone Width</span>
                                <input type="number" min="0" value={areaWidth} onChange={e => setAreaWidth(parseInt(e.target.value) || 0)} className="w-full bg-[#050911] border border-slate-700 rounded-sm p-2 text-red-200 text-xs font-mono outline-none focus:border-red-500 text-center font-bold" />
                            </div>
                            <div>
                                <span className="text-[8px] font-black text-slate-500 uppercase block mb-1">Zone Height</span>
                                <input type="number" min="0" value={areaHeight} onChange={e => setAreaHeight(parseInt(e.target.value) || 0)} className="w-full bg-[#050911] border border-slate-700 rounded-sm p-2 text-red-200 text-xs font-mono outline-none focus:border-red-500 text-center font-bold" />
                            </div>
                        </div>

                        <div className="mt-3 z-10 relative">
                             <div className="flex justify-between items-center mb-1">
                                <span className="text-[8px] font-black text-slate-500 uppercase">Zone Opacity</span>
                                <span className="text-[8px] font-bold text-red-400">{Math.round(areaOpacity * 100)}%</span>
                             </div>
                             <input 
                                type="range" 
                                min="0.1" 
                                max="0.8" 
                                step="0.05" 
                                value={areaOpacity} 
                                onChange={e => setAreaOpacity(parseFloat(e.target.value))} 
                                className="w-full h-1.5 bg-slate-800 rounded-sm appearance-none cursor-pointer accent-red-600"
                             />
                        </div>
                    </div>
                )}
            </div>

            <div className="space-y-3">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block pl-1">Image Asset</label>
              <div className="p-4 bg-slate-900/50 rounded-md border border-slate-800 flex items-center space-x-4">
                <div className="w-20 h-20 bg-slate-950 rounded-sm border border-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                    {image ? <img src={image} className="w-full h-full object-contain" alt="Preview" /> : <i className="fa-solid fa-image text-slate-800 text-3xl"></i>}
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex flex-col gap-2">
                        <button onClick={() => fileInputRef.current?.click()} className="text-[9px] bg-slate-800 hover:bg-slate-700 text-white py-1.5 px-3 rounded-sm font-bold uppercase transition-colors border border-slate-700">Upload New</button>
                        {image && <button onClick={() => setImage(undefined)} className="text-[9px] bg-red-900/20 hover:bg-red-900/40 text-red-400 py-1.5 px-3 rounded-sm font-bold uppercase transition-colors border border-red-900/30">Remove</button>}
                    </div>
                    <input ref={fileInputRef} type="file" accept="image/png" multiple className="hidden" onChange={handleImageUpload} />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 flex space-x-4">
          <button onClick={onClose} className="flex-1 py-4 bg-slate-800/50 hover:bg-slate-800 text-slate-400 rounded-md text-xs font-bold transition-all">DISCARD</button>
          <button onClick={handleApply} className="flex-[2] py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-md text-xs font-bold shadow-xl shadow-blue-900/30 transition-all active:scale-[0.98] flex items-center justify-center space-x-2">
            <i className="fa-solid fa-floppy-disk"></i>
            <span>SAVE CHANGES</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default EditModal;
