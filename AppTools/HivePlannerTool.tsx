
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import Sidebar from './HivePlanner/Sidebar';
import GridEditor from './HivePlanner/GridEditor';
import EditModal from './HivePlanner/EditModal';
import GlobalToolbar from './HivePlanner/GlobalToolbar';
import AssetLibraryModal from './HivePlanner/AssetLibraryModal';
import { Tool, MapElement, ColorGroup, GridDimensions, Asset, ToolProps } from '../types/types';
import { COLORS, INITIAL_GRID_CONFIG, BASE_ZOOM_LEVEL } from './HivePlanner/constants';
import { isOccupied, generateId } from '../contexts/utils/gridUtils';
import { PRELOAD_IMAGES } from '../utils/assetManifest';
import { sounds } from '../utils/sounds';

const BUILTIN_ASSETS: Asset[] = [];

const STORAGE_KEY = 'hive_planner_pro_v1_stable';
const CHECKPOINT_KEY = 'hive_planner_checkpoint';

const HivePlannerTool: React.FC<ToolProps> = ({ navigateTo, setHivePlannerActions, isSidebarOpen, setIsSidebarOpen }) => {
  const loadInitialState = () => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error("Restore failed", e); }
    }
    const oldSaved = localStorage.getItem('grid_mapper_pro_v7_stable');
    if (oldSaved) {
        try { return JSON.parse(oldSaved); } catch (e) {}
    }
    return { elements: [], assets: BUILTIN_ASSETS };
  };

  const initialState = loadInitialState();

  const [isAssetLibraryOpen, setIsAssetLibraryOpen] = useState(false);
  const [currentTool, setCurrentTool] = useState<Tool>('brush');
  const [currentColor, setCurrentColor] = useState<string>(initialState?.currentColor || COLORS[0]);
  const [elements, setElements] = useState<MapElement[]>(initialState?.elements || []);
  const [selectedElementIds, setSelectedElementIds] = useState<string[]>([]);
  const [gridConfig, setGridConfig] = useState<GridDimensions>(initialState?.gridConfig || INITIAL_GRID_CONFIG);
  
  // Set default zoom to BASE_ZOOM_LEVEL (0.35) for all devices as requested
  const [zoom, setZoom] = useState(BASE_ZOOM_LEVEL);
  
  const [history, setHistory] = useState<MapElement[][]>([initialState?.elements || []]);
  const [future, setFuture] = useState<MapElement[][]>([]);
  const [editingElementId, setEditingElementId] = useState<string | null>(null);
  const [clipboard, setClipboard] = useState<MapElement[]>([]);
  const [placingElements, setPlacingElements] = useState<MapElement[] | null>(null);
  
  const [assets, setAssets] = useState<Asset[]>(initialState?.assets || BUILTIN_ASSETS);
  const [colorGroups, setColorGroups] = useState<ColorGroup[]>(
    initialState?.colorGroups || COLORS.map(c => ({ color: c, label: '' }))
  );
  
  // Custom Element State - Default to City Template (7x7, Area 15x15)
  const [customWidth, setCustomWidth] = useState(7);
  const [customHeight, setCustomHeight] = useState(7);
  const [customAreaWidth, setCustomAreaWidth] = useState(15);
  const [customAreaHeight, setCustomAreaHeight] = useState(15);
  const [customLabel, setCustomLabel] = useState('City');

  // Derived state for the element being edited
  const editingElement = useMemo(() => 
    elements.find(el => el.id === editingElementId), 
  [elements, editingElementId]);

  useEffect(() => {
    const stateToSave = { elements, assets, gridConfig, colorGroups, currentColor };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToSave));
  }, [elements, assets, gridConfig, colorGroups, currentColor]);

  useEffect(() => {
    const loadPreloadedAssets = async () => {
        const newAssets: Asset[] = [];
        for (const imageName of PRELOAD_IMAGES) {
            if (assets.some(a => a.name === imageName)) continue;
            try {
                const response = await fetch(`./images/${imageName}`);
                if (!response.ok) continue;
                const blob = await response.blob();
                const reader = new FileReader();
                reader.readAsDataURL(blob);
                await new Promise<void>((resolve) => {
                    reader.onloadend = () => {
                        if (reader.result) {
                            newAssets.push({
                                id: 'preload-' + imageName.replace(/\./g, '-'),
                                name: imageName,
                                data: reader.result as string
                            });
                        }
                        resolve();
                    }
                });
            } catch (e) {}
        }
        if (newAssets.length > 0) {
            setAssets(prev => [...prev, ...newAssets]);
        }
    };
    if (PRELOAD_IMAGES.length > 0) loadPreloadedAssets();
  }, []);

  const activePalette = useMemo(() => {
    const paletteMap = new Map<string, { label: string; count: number }>();
    
    // 1. Count usages from elements (Standard bases only)
    elements.forEach(el => {
      // Exclude images AND large custom elements (width/height > 4) from the legend count
      // Standard bases are typically 3x3 or smaller. Templates like Stronghold (5x5) and up are excluded.
      if (!el.image && el.width <= 4 && el.height <= 4) {
        const c = el.color.toLowerCase();
        const existing = paletteMap.get(c);
        if (existing) {
            paletteMap.set(c, { ...existing, count: existing.count + 1 });
        } else {
            const group = colorGroups.find(g => g.color.toLowerCase() === c);
            paletteMap.set(c, { label: group?.label || '', count: 1 });
        }
      }
    });

    // 2. Include currentColor ONLY if we are in 'brush' mode
    // This ensures that when painting, the color is available in the legend.
    // But keeps the legend clean when using Custom tool or navigating.
    if (currentTool === 'brush') {
        const cCurrent = currentColor.toLowerCase();
        if (!paletteMap.has(cCurrent)) {
            const currentGroup = colorGroups.find(g => g.color.toLowerCase() === cCurrent);
            paletteMap.set(cCurrent, { 
                label: currentGroup?.label || '', 
                count: 0 
            });
        }
    }

    return Array.from(paletteMap.entries())
      .map(([color, data]) => ({ color, label: data.label, count: data.count }))
      // Sort: Used colors first, then by count descending
      .sort((a, b) => b.count - a.count);
  }, [elements, colorGroups, currentColor, currentTool]);

  const activeImages = useMemo(() => {
    const imgMap = new Map<string, string>();
    elements.forEach(el => {
      if (el.image) {
        const asset = assets.find(a => a.data === el.image);
        imgMap.set(el.image, asset?.name || 'Asset');
      }
    });
    return Array.from(imgMap.entries()).map(([data, name]) => ({ data, name }));
  }, [elements, assets]);

  const [focusTrigger, setFocusTrigger] = useState(0);

  const updateElements = useCallback((updater: React.SetStateAction<MapElement[]>, commit: boolean = false) => {
    setElements(prevElements => {
      const nextElements = typeof updater === 'function' ? updater(prevElements) : updater;
      if (commit) {
        setHistory(h => [...h, nextElements].slice(-50));
        setFuture([]);
      }
      return nextElements;
    });
  }, []);

  const handleUndo = useCallback(() => {
    if (history.length <= 1) return;
    const previousState = history[history.length - 2];
    setFuture(f => [elements, ...f]);
    setHistory(h => h.slice(0, -1));
    setElements(previousState);
    setSelectedElementIds([]);
  }, [history, elements]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const nextState = future[0];
    setHistory(h => [...h, nextState]);
    setFuture(f => f.slice(1));
    setElements(nextState);
    setSelectedElementIds([]);
  }, [future]);

  const handleDeleteSelected = useCallback(() => {
    updateElements(prev => prev.filter(el => !selectedElementIds.includes(el.id)), true);
    setSelectedElementIds([]);
  }, [selectedElementIds, updateElements]);

  const handleExport = useCallback(async () => {
    if (elements.length === 0) {
      alert('Map is empty. Add some elements to export.');
      return;
    }
    const padding = 2;
    const cellSize = gridConfig.cellSize;
    
    // 1. Calculate Grid Bounds
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    elements.forEach(el => {
      minX = Math.min(minX, el.x); minY = Math.min(minY, el.y);
      maxX = Math.max(maxX, el.x + el.width); maxY = Math.max(maxY, el.y + el.height);
    });
    minX = Math.max(0, minX - padding); minY = Math.max(0, minY - padding);
    maxX = Math.min(gridConfig.cols, maxX + padding); maxY = Math.min(gridConfig.rows, maxY + padding);
    const contentWidth = maxX - minX; const contentHeight = maxY - minY;
    
    // 2. Prepare Canvas
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) { alert('Failed to create export canvas.'); return; }

    // 3. Calculate Legend Dimensions
    const legendPadding = 20;
    const swatchSize = 20;
    const gap = 10;
    const legendItemHeight = 24;
    const legendCols = 3; 
    const paletteItems = activePalette.filter(p => p.label); // Only show labeled colors
    
    let legendHeight = 0;
    if (paletteItems.length > 0) {
        const rows = Math.ceil(paletteItems.length / legendCols);
        legendHeight = (rows * legendItemHeight) + (legendPadding * 2) + 30; // +30 for title
    }

    const gridPixelWidth = contentWidth * cellSize;
    const gridPixelHeight = contentHeight * cellSize;
    
    canvas.width = Math.max(gridPixelWidth, 600); // Ensure min width for legend
    canvas.height = gridPixelHeight + legendHeight;

    // 4. Draw Background
    ctx.fillStyle = '#020617'; 
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // 5. Draw Grid Lines (Only on grid area)
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 1;
    for (let i = 0; i <= contentWidth; i++) { 
        ctx.beginPath(); 
        ctx.moveTo(i * cellSize, 0); 
        ctx.lineTo(i * cellSize, gridPixelHeight); 
        ctx.stroke(); 
    }
    for (let i = 0; i <= contentHeight; i++) { 
        ctx.beginPath(); 
        ctx.moveTo(0, i * cellSize); 
        ctx.lineTo(gridPixelWidth, i * cellSize); 
        ctx.stroke(); 
    }

    // 6. Draw Elements
    const imageElements = elements.filter(el => el.image);
    const imageLoadPromises = imageElements.map(el => {
      return new Promise<{ el: MapElement, img: HTMLImageElement }>((resolve, reject) => {
        const img = new Image(); img.crossOrigin = 'anonymous';
        img.onload = () => resolve({ el, img }); img.onerror = reject; img.src = el.image!;
      });
    });

    // Draw Contaminated Areas First (Underneath)
    elements.forEach(el => {
        if ((el.showContaminatedArea !== false) && el.contaminatedArea && el.x + el.width > minX && el.x < maxX && el.y + el.height > minY && el.y < maxY) {
            const areaW = el.contaminatedArea.width;
            const areaH = el.contaminatedArea.height;
            const left = (el.x - minX + (el.width - areaW) / 2) * cellSize;
            const top = (el.y - minY + (el.height - areaH) / 2) * cellSize;
            const opacity = el.contaminatedAreaOpacity ?? 0.3;
            
            ctx.fillStyle = `rgba(239, 68, 68, ${opacity})`;
            ctx.fillRect(left, top, areaW * cellSize, areaH * cellSize);
            ctx.strokeStyle = `rgba(239, 68, 68, ${Math.min(1, opacity + 0.2)})`;
            ctx.strokeRect(left, top, areaW * cellSize, areaH * cellSize);
        }
    });

    elements.forEach(el => {
      if (!el.image && el.x + el.width > minX && el.x < maxX && el.y + el.height > minY && el.y < maxY) {
        ctx.fillStyle = el.color; ctx.fillRect((el.x - minX) * cellSize, (el.y - minY) * cellSize, el.width * cellSize, el.height * cellSize);
      }
    });

    // 7. Draw Labels
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'white';
    elements.forEach(el => {
        if (el.x + el.width > minX && el.x < maxX && el.y + el.height > minY && el.y < maxY) {
            const label = el.label || (el.image ? '' : (colorGroups.find(g => g.color.toLowerCase() === el.color.toLowerCase())?.label || ''));
            
            // Replicate the visual style from GridEditor for export
            const centerX = (el.x - minX + el.width / 2) * cellSize; 
            const centerY = (el.y - minY + el.height / 2) * cellSize;
            
            // Base font size relative to element size
            const baseFontSize = Math.max(10, Math.min(el.width, el.height) * 6.5);
            
            // 1. Draw Title and Size
            if (label || el.width > 1 || el.height > 1) {
                const titleText = label || '';
                const sizeText = `(${el.width}x${el.height})`;
                
                ctx.font = `900 ${baseFontSize}px sans-serif`;
                const titleWidth = ctx.measureText(titleText).width;
                
                ctx.font = `bold ${baseFontSize * 0.5}px sans-serif`;
                const sizeWidth = ctx.measureText(sizeText).width;
                
                const totalWidth = titleWidth + sizeWidth + 5; // 5px gap
                let startX = centerX - totalWidth / 2;
                
                // Draw Title
                ctx.fillStyle = 'white';
                ctx.font = `900 ${baseFontSize}px sans-serif`;
                ctx.textAlign = 'left';
                if (titleText) {
                    ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 3; 
                    ctx.strokeText(titleText, startX, centerY - (baseFontSize * 0.2)); 
                    ctx.fillText(titleText, startX, centerY - (baseFontSize * 0.2));
                    startX += titleWidth + 5;
                }
                
                // Draw Size
                ctx.fillStyle = '#cbd5e1'; // slate-300
                ctx.font = `bold ${baseFontSize * 0.5}px sans-serif`;
                ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 2;
                ctx.strokeText(sizeText, startX, centerY - (baseFontSize * 0.2));
                ctx.fillText(sizeText, startX, centerY - (baseFontSize * 0.2));
            }
            
            // 2. Draw Contaminated Area Text
            if (el.contaminatedArea) {
                const contText = `Includes ${el.contaminatedArea.width}x${el.contaminatedArea.height} Contaminated Area`;
                const contFontSize = Math.max(8, Math.min(el.width, el.height) * 2.5);
                
                ctx.fillStyle = '#fca5a5'; // red-300
                ctx.font = `bold ${contFontSize}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 2;
                
                const textY = centerY + (baseFontSize * 0.5);
                ctx.strokeText(contText, centerX, textY);
                ctx.fillText(contText, centerX, textY);
            }
        }
    });

    // 8. Draw Images
    try {
      const loadedImages = await Promise.all(imageLoadPromises);
      loadedImages.forEach(({ el, img }) => {
        if (el.x + el.width > minX && el.x < maxX && el.y + el.height > minY && el.y < maxY) {
          ctx.drawImage(img, (el.x - minX) * cellSize, (el.y - minY) * cellSize, el.width * cellSize, el.height * cellSize);
        }
      });
    } catch (error) { alert('Could not load all images for export.'); }

    // 9. Draw Legend (if items exist)
    if (paletteItems.length > 0) {
        const legendStartY = gridPixelHeight;
        
        // Legend Header
        ctx.fillStyle = '#0f172a'; // Darker background for legend
        ctx.fillRect(0, legendStartY, canvas.width, legendHeight);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText("MAP LEGEND", legendPadding, legendStartY + legendPadding + 8);

        // Legend Items
        const itemWidth = (canvas.width - (legendPadding * 2)) / legendCols;
        let startX = legendPadding;
        let startY = legendStartY + legendPadding + 30;

        paletteItems.forEach((item, index) => {
            const col = index % legendCols;
            const row = Math.floor(index / legendCols);
            const x = startX + (col * itemWidth);
            const y = startY + (row * legendItemHeight);

            // Swatch
            ctx.fillStyle = item.color;
            ctx.fillRect(x, y, swatchSize, swatchSize);
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1;
            ctx.strokeRect(x, y, swatchSize, swatchSize);

            // Label
            ctx.fillStyle = '#cbd5e1'; // Slate-300
            ctx.font = '12px sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(item.label, x + swatchSize + gap, y + (swatchSize / 2));
        });
    }

    const link = document.createElement('a'); link.download = 'hive_plan.jpg'; link.href = canvas.toDataURL('image/jpeg', 0.9); link.click();
  }, [elements, gridConfig, colorGroups, activePalette]);

  useEffect(() => {
    if (setHivePlannerActions) {
      setHivePlannerActions({
        onUndo: handleUndo,
        onRedo: handleRedo,
        canUndo: history.length > 1,
        canRedo: future.length > 0,
        onExport: handleExport,
      });
    }
  }, [handleUndo, handleRedo, history, future, handleExport, setHivePlannerActions]);

  const handleCopy = useCallback(() => {
    if (selectedElementIds.length === 0) return;
    setClipboard(elements.filter(el => selectedElementIds.includes(el.id)));
  }, [selectedElementIds, elements]);

  const handlePaste = useCallback(() => {
    if (clipboard.length === 0) return;
    const minX = Math.min(...clipboard.map(e => e.x)); const minY = Math.min(...clipboard.map(e => e.y));
    setPlacingElements(clipboard.map(el => ({ ...el, id: generateId(), x: el.x - minX, y: el.y - minY })));
  }, [clipboard]);

  const handleAlign = useCallback((type: 'top' | 'center-h' | 'bottom') => {
    if (selectedElementIds.length < 2) return;
    updateElements(prev => {
      const selected = [...prev.filter(el => selectedElementIds.includes(el.id))].sort((a, b) => a.y - b.y);
      let targetVal = 0;
      switch (type) {
        case 'top': targetVal = Math.min(...selected.map(e => e.y)); break;
        case 'bottom': targetVal = Math.max(...selected.map(e => e.height + e.y)); break;
        case 'center-h': targetVal = selected.reduce((acc, e) => acc + (e.y + (e.height / 2)), 0) / selected.length; break;
      }
      const others = prev.filter(el => !selectedElementIds.includes(el.id));
      const moved: MapElement[] = [];
      selected.forEach((el) => {
        let ny = type === 'top' ? targetVal : type === 'bottom' ? targetVal - el.height : Math.floor(targetVal - el.height / 2);
        ny = Math.max(0, Math.min(ny, gridConfig.rows - el.height));
        moved.push(!isOccupied(el.x, ny, el.width, el.height, [...others, ...moved]) ? { ...el, y: ny } : el);
      });
      return [...others, ...moved];
    }, true);
  }, [selectedElementIds, gridConfig, updateElements]);

  const handleAutoGenerateHive = useCallback((memberCount: number) => {
    const centerCol = Math.floor(gridConfig.cols / 2);
    const centerRow = Math.floor(gridConfig.rows / 2);
    
    // 1. Place AC
    const capitolWidth = 3;
    const capitolHeight = 3;
    const capitolX = centerCol - Math.floor(capitolWidth / 2);
    const capitolY = centerRow - Math.floor(capitolHeight / 2);
    
    const newElements: MapElement[] = [];
    
    const capitol: MapElement = {
        id: generateId(),
        x: capitolX,
        y: capitolY,
        width: capitolWidth,
        height: capitolHeight,
        color: '#fbbf24', // Amber
        label: 'AC',
        locked: true
    };
    newElements.push(capitol);
    
    // 2. Place Members (3x3 bases)
    const baseSize = 3;
    let placed = 0;
    
    // Helper to check if a 2x2 spot is free
    const isSpotFree = (x: number, y: number) => {
        if (x < 0 || y < 0 || x + baseSize > gridConfig.cols || y + baseSize > gridConfig.rows) return false;
        for (const el of newElements) {
            if (x < el.x + el.width && x + baseSize > el.x && y < el.y + el.height && y + baseSize > el.y) {
                return false;
            }
        }
        return true;
    };

    // Spiral search
    let x = 0;
    let y = 0;
    let dx = 0;
    let dy = -1;
    const gap = 1; // 1 cell gap between bases
    const step = baseSize + gap;
    
    // Max iterations to prevent infinite loop
    const maxIters = Math.pow(Math.max(gridConfig.cols, gridConfig.rows), 2);
    
    for (let i = 0; i < maxIters; i++) {
        if (placed >= memberCount) break;
        
        const checkX = capitolX + Math.floor(capitolWidth/2) + x * step - Math.floor(baseSize/2);
        const checkY = capitolY + Math.floor(capitolHeight/2) + y * step - Math.floor(baseSize/2);
        
        if (isSpotFree(checkX, checkY)) {
            let label = `M${placed + 1}`;
            let color = '#3b82f6'; // Blue
            
            if (placed === 0) {
                label = 'R5';
                color = '#ef4444'; // Red
            } else if (placed <= 10) {
                label = `R4`;
                color = '#f97316'; // Orange
            }

            newElements.push({
                id: generateId(),
                x: checkX,
                y: checkY,
                width: baseSize,
                height: baseSize,
                color: color,
                label: label
            });
            placed++;
        }
        
        if (x === y || (x < 0 && x === -y) || (x > 0 && x === 1 - y)) {
            const temp = dx;
            dx = -dy;
            dy = temp;
        }
        x += dx;
        y += dy;
    }
    
    updateElements(newElements, true);
    sounds.success();
  }, [gridConfig, elements, updateElements]);

  const handleArrangeGrid = useCallback((rows: number, cols: number, gap: number = 0) => {
    if (selectedElementIds.length < 2) return;
    updateElements(prev => {
      const selected = prev.filter(el => selectedElementIds.includes(el.id)).sort((a, b) => a.y !== b.y ? a.y - b.y : a.x - b.x);
      const startX = Math.min(...selected.map(e => e.x)); const startY = Math.min(...selected.map(e => e.y));
      const maxW = Math.max(...selected.map(e => e.width)); const maxH = Math.max(...selected.map(e => e.height));
      const others = prev.filter(el => !selectedElementIds.includes(el.id));
      const moved: MapElement[] = [];
      selected.forEach((el, index) => {
        const r = Math.floor(index / cols); 
        const c = index % cols;
        // Logic change: Auto-wrap based on columns, ignoring row limit
        const nx = Math.max(0, Math.min(startX + c * (maxW + gap), gridConfig.cols - el.width));
        const ny = Math.max(0, Math.min(startY + r * (maxH + gap), gridConfig.rows - el.height));
        moved.push(!isOccupied(nx, ny, el.width, el.height, [...others, ...moved]) ? { ...el, x: nx, y: ny } : el);
      });
      return [...others, ...moved];
    }, true);
  }, [selectedElementIds, gridConfig, updateElements]);
  
  const commitCurrentState = () => {
    setHistory(h => [...h, elements].slice(-50));
    setFuture([]);
  };

  const handleSaveCheckpoint = useCallback(() => {
    const stateToSave = { elements, assets, gridConfig, colorGroups, currentColor };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(stateToSave));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "hive_planner_project.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  }, [elements, assets, gridConfig, colorGroups, currentColor]);

  const handleLoadCheckpoint = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e: any) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          setElements(parsed.elements || []);
          setAssets(parsed.assets || BUILTIN_ASSETS);
          setColorGroups(parsed.colorGroups || COLORS.map(c => ({ color: c, label: '' })));
          setGridConfig(parsed.gridConfig || INITIAL_GRID_CONFIG);
          setCurrentColor(parsed.currentColor || COLORS[0]);
          setHistory(h => [...h, parsed.elements || []]);
          setFuture([]);
          setFocusTrigger(prev => prev + 1);
        } catch (err) {
          alert("Failed to load project file.");
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }, []);

  const handleCommitPlacing = useCallback((newElements: MapElement[]) => {
      updateElements(prev => [...prev, ...newElements], true);
      setPlacingElements(null);
  }, [updateElements]);

  const handleApplyTemplate = useCallback((template: string) => {
    let newElements: MapElement[] = [];
    let newGridConfig = { ...gridConfig };
    const templateColorGroups: { [color: string]: string } = {};

    const addTemplateElement = (el: Omit<MapElement, 'id'>) => {
        const id = generateId();
        // For standard bases (width/height <= 4), we prefer inheriting labels from the legend
        const isStandardBase = el.width <= 4 && el.height <= 4;
        if (isStandardBase && el.label) {
            templateColorGroups[el.color.toLowerCase()] = el.label;
            newElements.push({ ...el, id, label: undefined });
        } else {
            newElements.push({ ...el, id });
        }
    };

    if (template === 'capital') {
        const capitalData = {"elements":[{"id":"2wnk2pji2","x":44,"y":43,"width":21,"height":21,"color":"#334155","label":"Capitol","contaminatedArea":{"width":100,"height":100},"contaminatedAreaOpacity":0.2},{"id":"72douh4fv","x":33,"y":32,"width":3,"height":3,"color":"#ec4899"},{"id":"j7vq166st","x":37,"y":32,"width":3,"height":3,"color":"#ec4899"},{"id":"v5z7xccir","x":41,"y":32,"width":3,"height":3,"color":"#ec4899"},{"id":"8pj15h7u1","x":57,"y":32,"width":3,"height":3,"color":"#22c55e"},{"id":"r9w36nvkl","x":61,"y":32,"width":3,"height":3,"color":"#22c55e"},{"id":"1s7ugn4bx","x":65,"y":32,"width":3,"height":3,"color":"#22c55e"},{"id":"ohdf07ntz","x":69,"y":32,"width":3,"height":3,"color":"#22c55e"},{"id":"hhpigzb1x","x":73,"y":32,"width":3,"height":3,"color":"#22c55e"},{"id":"udgbw5z4t","x":33,"y":36,"width":3,"height":3,"color":"#ec4899"},{"id":"wp9my4nh1","x":37,"y":36,"width":3,"height":3,"color":"#ec4899"},{"id":"8nhc115xk","x":41,"y":36,"width":3,"height":3,"color":"#ec4899"},{"id":"ukmepq7bw","x":57,"y":36,"width":3,"height":3,"color":"#22c55e"},{"id":"o2cukwjnf","x":61,"y":36,"width":3,"height":3,"color":"#22c55e"},{"id":"8z3my29dz","x":65,"y":36,"width":3,"height":3,"color":"#22c55e"},{"id":"u4teuh2jg","x":69,"y":36,"width":3,"height":3,"color":"#22c55e"},{"id":"s1jlyvluu","x":73,"y":36,"width":3,"height":3,"color":"#22c55e"},{"id":"b3i0fruv6","x":33,"y":40,"width":3,"height":3,"color":"#ec4899"},{"id":"1rnu9y8ei","x":37,"y":40,"width":3,"height":3,"color":"#ec4899"},{"id":"9wp9biiqb","x":41,"y":40,"width":3,"height":3,"color":"#ec4899"},{"id":"xjulsjxlx","x":57,"y":40,"width":3,"height":3,"color":"#22c55e"},{"id":"wpv8o4io8","x":61,"y":40,"width":3,"height":3,"color":"#22c55e"},{"id":"wd43vt31m","x":65,"y":40,"width":3,"height":3,"color":"#22c55e"},{"id":"keeb0ngja","x":69,"y":40,"width":3,"height":3,"color":"#22c55e"},{"id":"49umh0lwk","x":73,"y":40,"width":3,"height":3,"color":"#22c55e"},{"id":"dzggsy0t1","x":33,"y":52,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"owrc4lyk4","x":37,"y":52,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"pu3v7dg5w","x":41,"y":52,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"fccwmp63e","x":65,"y":44,"width":3,"height":3,"color":"#22c55e"},{"id":"4g6nfwyc5","x":69,"y":44,"width":3,"height":3,"color":"#22c55e"},{"id":"b889su66y","x":73,"y":44,"width":3,"height":3,"color":"#22c55e"},{"id":"ma36ivctv","x":33,"y":56,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"97jv90seq","x":37,"y":56,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"bujz2d8py","x":41,"y":56,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"969plpyyt","x":65,"y":48,"width":3,"height":3,"color":"#22c55e"},{"id":"fcgnumt0z","x":69,"y":48,"width":3,"height":3,"color":"#22c55e"},{"id":"hs0jdvs63","x":73,"y":48,"width":3,"height":3,"color":"#22c55e"},{"id":"1jwibdkbv","x":33,"y":60,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"kvi3pmahq","x":37,"y":60,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"qctwedupf","x":41,"y":60,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"k4irkl990","x":45,"y":64,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"xoc8u8s88","x":49,"y":64,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"5la0no9it","x":53,"y":64,"width":3,"height":3,"color":"#3b82f6"},{"id":"nn4yg0l8h","x":57,"y":64,"width":3,"height":3,"color":"#3b82f6"},{"id":"ym9zu8935","x":61,"y":64,"width":3,"height":3,"color":"#3b82f6"},{"id":"k4ruz1lko","x":33,"y":64,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"fmfrhm07n","x":37,"y":64,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"w98o0igm9","x":41,"y":64,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"cetf79odi","x":45,"y":68,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"sugkgplet","x":49,"y":68,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"n06c8b6yc","x":53,"y":68,"width":3,"height":3,"color":"#3b82f6"},{"id":"6n7ioukqf","x":57,"y":68,"width":3,"height":3,"color":"#3b82f6"},{"id":"pmmv26i15","x":61,"y":68,"width":3,"height":3,"color":"#3b82f6"},{"id":"trb00i1nu","x":33,"y":68,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"32q8abpjz","x":37,"y":68,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"woep20uem","x":41,"y":68,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"46hngezz2","x":53,"y":72,"width":3,"height":3,"color":"#3b82f6"},{"id":"e2lwnvruh","x":57,"y":72,"width":3,"height":3,"color":"#3b82f6"},{"id":"zhvqret4o","x":61,"y":72,"width":3,"height":3,"color":"#3b82f6"},{"id":"wzr13quyn","x":65,"y":52,"width":3,"height":3,"color":"#22c55e"},{"id":"k74nz052k","x":69,"y":52,"width":3,"height":3,"color":"#22c55e"},{"id":"bidq03o63","x":73,"y":52,"width":3,"height":3,"color":"#22c55e"},{"id":"g4umzb776","x":45,"y":32,"width":3,"height":3,"color":"#ec4899"},{"id":"io9iwyy8y","x":49,"y":32,"width":3,"height":3,"color":"#ec4899"},{"id":"qh8186b83","x":53,"y":32,"width":3,"height":3,"color":"#ec4899"},{"id":"sjhu0db15","x":45,"y":36,"width":3,"height":3,"color":"#ec4899"},{"id":"7lgoyg4ln","x":49,"y":36,"width":3,"height":3,"color":"#ec4899"},{"id":"urvaw43ee","x":53,"y":36,"width":3,"height":3,"color":"#ec4899"},{"id":"zkh5vo04b","x":45,"y":40,"width":3,"height":3,"color":"#ec4899"},{"id":"5n3sw1bts","x":49,"y":40,"width":3,"height":3,"color":"#ec4899"},{"id":"yrx8xrm6q","x":53,"y":40,"width":3,"height":3,"color":"#ec4899"},{"id":"mo0n8tr5k","x":33,"y":44,"width":3,"height":3,"color":"#ec4899"},{"id":"mbs9y5yh0","x":37,"y":44,"width":3,"height":3,"color":"#ec4899"},{"id":"q8ly7isqq","x":41,"y":44,"width":3,"height":3,"color":"#ec4899"},{"id":"j2rn9x2ta","x":33,"y":48,"width":3,"height":3,"color":"#ec4899"},{"id":"vaaeaic75","x":37,"y":48,"width":3,"height":3,"color":"#ec4899"},{"id":"gbxx8er86","x":41,"y":48,"width":3,"height":3,"color":"#ec4899"},{"id":"605h3euip","x":45,"y":72,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"7ovg4sb8e","x":49,"y":72,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"7tdajlp16","x":33,"y":72,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"c8a1zlrza","x":37,"y":72,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"qmtx2s0d7","x":41,"y":72,"width":3,"height":3,"color":"#ef4444","label":"DxL"},{"id":"jkd1mkzf3","x":65,"y":64,"width":3,"height":3,"color":"#3b82f6"},{"id":"oooq9itks","x":69,"y":64,"width":3,"height":3,"color":"#3b82f6"},{"id":"wj1nzwvku","x":73,"y":64,"width":3,"height":3,"color":"#3b82f6"},{"id":"4ljuyxogu","x":65,"y":68,"width":3,"height":3,"color":"#3b82f6"},{"id":"3cazxdisq","x":69,"y":68,"width":3,"height":3,"color":"#3b82f6"},{"id":"y4x7xwlok","x":73,"y":68,"width":3,"height":3,"color":"#3b82f6"},{"id":"piy22jzrh","x":65,"y":72,"width":3,"height":3,"color":"#3b82f6"},{"id":"imws8g58y","x":69,"y":72,"width":3,"height":3,"color":"#3b82f6"},{"id":"1sq9kd7t5","x":73,"y":72,"width":3,"height":3,"color":"#3b82f6"},{"id":"9ynplhbmb","x":65,"y":56,"width":3,"height":3,"color":"#3b82f6"},{"id":"fw0myiu00","x":69,"y":56,"width":3,"height":3,"color":"#3b82f6"},{"id":"risajfq5t","x":73,"y":56,"width":3,"height":3,"color":"#3b82f6"},{"id":"asm1uebcd","x":65,"y":60,"width":3,"height":3,"color":"#3b82f6"},{"id":"g4gagisa1","x":69,"y":60,"width":3,"height":3,"color":"#3b82f6"},{"id":"pozgjzuw1","x":73,"y":60,"width":3,"height":3,"color":"#3b82f6"}],"assets":[],"gridConfig":{"rows":200,"cols":200,"cellSize":32},"colorGroups":[{"color":"#ef4444","label":"DxL"},{"color":"#b91c1c","label":""},{"color":"#f97316","label":"Ultra"},{"color":"#c2410c","label":"DxL"},{"color":"#eab308","label":""},{"color":"#a16207","label":""},{"color":"#84cc16","label":""},{"color":"#4d7c0f","label":"Lpha"},{"color":"#22c55e","label":"zab"},{"color":"#15803d","label":""},{"color":"#14b8a6","label":"zab"},{"color":"#0f766e","label":""},{"color":"#06b6d4","label":""},{"color":"#0e7490","label":""},{"color":"#3b82f6","label":"KLUB"},{"color":"#1d4ed8","label":"DxL"},{"color":"#6366f1","label":""},{"color":"#4338ca","label":""},{"color":"#a855f7","label":""},{"color":"#7e22ce","label":"DxL"},{"color":"#ec4899","label":"fKn"},{"color":"#be185d","label":""},{"color":"#64748b","label":""},{"color":"#334155","label":"Cannon"},{"color":"#ff0000","label":""}],"currentColor":"#ec4899"};

        newElements = capitalData.elements as MapElement[];
        newGridConfig = { ...gridConfig, ...capitalData.gridConfig };
        setAssets(capitalData.assets || []);
        setColorGroups(capitalData.colorGroups || []);
        setCurrentColor(capitalData.currentColor || '#ec4899');
        
        // Center the view on the capitol
        const capitol = newElements.find(e => e.label === 'Capitol');
        if (capitol) {
            setFocusTrigger(prev => prev + 1);
        }
    } else if (template === 'trade-post') {
        newGridConfig = { rows: 100, cols: 100, cellSize: gridConfig.cellSize };
        const tpX = 47;
        const tpY = 47;
        const tpW = 7;
        const tpH = 7;
        
        // Trade Post
        addTemplateElement({
            x: tpX, y: tpY, width: tpW, height: tpH,
            color: '#22c55e', label: 'Trade Post',
            contaminatedArea: { width: 17, height: 17 }, contaminatedAreaOpacity: 0.2
        });

        const b = 3; 
        const g = 2; 
        
        const getCoord = (d: number, centerPos: number, centerSize: number) => {
            if (d < 0) return centerPos - g - b + (d + 1) * (b + g);
            if (d > 0) return centerPos + centerSize + g + (d - 1) * (b + g);
            return centerPos + Math.floor((centerSize - b) / 2);
        };

        const innerOffsets = [
            [-1, -1], [0, -1], [1, -1],
            [-1, 0],           [1, 0],
            [-1, 1],  [0, 1],  [1, 1]
        ];
        innerOffsets.forEach(([dx, dy]) => {
            addTemplateElement({
                x: getCoord(dx, tpX, tpW),
                y: getCoord(dy, tpY, tpH),
                width: b, height: b, color: '#ef4444', label: 'DxL'
            });
        });

        const outerOffsets = [
            [-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2],
            [-2, -1],                             [2, -1],
            [-2, 0],                              [2, 0],
            [-2, 1],                              [2, 1],
            [-2, 2],  [-1, 2],  [0, 2],  [1, 2],  [2, 2]
        ];
        outerOffsets.forEach(([dx, dy]) => {
            addTemplateElement({
                x: getCoord(dx, tpX, tpW),
                y: getCoord(dy, tpY, tpH),
                width: b, height: b, color: '#ef4444', label: 'DxL'
            });
        });
    } else if (template === 'outpost') {
        newGridConfig = { rows: 100, cols: 100, cellSize: gridConfig.cellSize };
        const opX = 47;
        const opY = 47;
        const opW = 7;
        const opH = 7;

        // Outpost
        addTemplateElement({
            x: opX, y: opY, width: opW, height: opH,
            color: '#475569', label: 'Outpost',
            contaminatedArea: { width: 50, height: 50 }, contaminatedAreaOpacity: 0.2
        });

        const b = 3;
        const g = 1;

        const getCoord = (d: number, centerPos: number, centerSize: number) => {
            if (d < 0) return centerPos - g - b + (d + 1) * (b + g);
            if (d > 0) return centerPos + centerSize + g + (d - 1) * (b + g);
            return centerPos + Math.floor((centerSize - b) / 2);
        };

        for (let r = -3; r <= 4; r++) {
            for (let c = -3; c <= 4; c++) {
                if ((r === 0 || r === 1) && (c === 0 || c === 1)) continue;

                let color = '#ef4444'; 
                let label = 'DxL';

                if (r < 0 && c < 0) color = '#ec4899'; 
                else if (r < 0 && c >= 0) color = '#22c55e'; 
                else if (r >= 0 && r <= 1 && c >= 2) color = '#22c55e'; 
                else if (r >= 2 && c >= 2) color = '#3b82f6'; 

                if (r === -1 && c === 2) { color = '#334155'; label = 'Cannon'; }
                if (r === 2 && c === -1) { color = '#334155'; label = 'Cannon'; }

                let dx = c < 0 ? c : c > 1 ? c - 1 : 0;
                let dy = r < 0 ? r : r > 1 ? r - 1 : 0;

                let x = getCoord(dx, opX, opW);
                let y = getCoord(dy, opY, opH);
                
                if (dx === 0) x = opX + (c === 0 ? 0 : b + g);
                if (dy === 0) y = opY + (r === 0 ? 0 : b + g);

                addTemplateElement({
                    x, y,
                    width: b, height: b, color, label
                });
            }
        }
    }

    // Update color groups to match template labels
    setColorGroups(prev => {
        const next = [...prev];
        Object.entries(templateColorGroups).forEach(([color, label]) => {
            const idx = next.findIndex(g => g.color.toLowerCase() === color.toLowerCase());
            if (idx >= 0) {
                // Only update if current label is empty or matches the template's default
                if (!next[idx].label || next[idx].label === 'Label...') {
                    next[idx] = { ...next[idx], label };
                }
            } else {
                next.push({ color, label });
            }
        });
        return next;
    });

    setGridConfig(newGridConfig);
    updateElements(newElements, true);
    setFocusTrigger(prev => prev + 1);
    sounds.holdLine();
  }, [gridConfig, updateElements]);

  // Keyboard Shortcuts Hook
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Do not trigger shortcuts if focusing on input fields
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }

      const isCtrlOrCmd = e.ctrlKey || e.metaKey;

      // Copy: Ctrl+C
      if (isCtrlOrCmd && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        handleCopy();
      }
      
      // Paste: Ctrl+V
      if (isCtrlOrCmd && (e.key === 'v' || e.key === 'V')) {
        e.preventDefault();
        handlePaste();
      }

      // Delete: Delete or Backspace
      if (e.key === 'Delete' || e.key === 'Backspace') {
        // Only capture if elements are selected
        if (selectedElementIds.length > 0) {
          e.preventDefault();
          handleDeleteSelected();
        }
      }

      // Undo: Ctrl+Z
      if (isCtrlOrCmd && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      }

      // Redo: Ctrl+Y
      if (isCtrlOrCmd && (e.key === 'y' || e.key === 'Y')) {
        e.preventDefault();
        handleRedo();
      }
      
      // Select All: Ctrl+A
      if (isCtrlOrCmd && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        setSelectedElementIds(elements.map(el => el.id));
      }

      // Escape: Clear Selection / Cancel Placement
      if (e.key === 'Escape') {
        e.preventDefault();
        if (placingElements) {
          setPlacingElements(null);
        } else {
          setSelectedElementIds([]);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleCopy, handlePaste, handleDeleteSelected, handleUndo, handleRedo, selectedElementIds, elements, placingElements]);

  // Quick Action Helpers
  const selectionColor = useMemo(() => {
      if (selectedElementIds.length > 0) {
          const first = elements.find(e => e.id === selectedElementIds[0]);
          return first?.color || currentColor;
      }
      return currentColor;
  }, [selectedElementIds, elements, currentColor]);

  const selectionLabel = useMemo(() => {
      if (selectedElementIds.length > 0) {
          const first = elements.find(e => e.id === selectedElementIds[0]);
          if (!first) return '';
          // Resolve label using new logic (element label priority -> group label)
          return first.label || (colorGroups.find(g => g.color.toLowerCase() === first.color.toLowerCase())?.label || '');
      }
      return '';
  }, [selectedElementIds, elements, colorGroups]);

  const handleSelectionColorChange = (newColor: string) => {
      if (selectedElementIds.length > 0) {
          updateElements(prev => prev.map(el => {
            if (selectedElementIds.includes(el.id)) {
                return { ...el, color: newColor };
            }
            return el;
          }), true);
      } else {
          setCurrentColor(newColor);
      }
  };

  const handleSelectionLabelChange = (newLabel: string) => {
      if (selectedElementIds.length === 0) return;

      const selectedElements = elements.filter(el => selectedElementIds.includes(el.id));
      
      const firstColor = selectedElements[0].color;
      // Check if all are same color AND not images
      const allSameColor = selectedElements.every(el => el.color === firstColor && !el.image);
      
      // NEW CHECK: Are these standard bases?
      // If we are labeling a specific custom element (e.g. City), we usually want to label just that element, 
      // not the entire color group (which would affect the legend for bases).
      const allStandardBases = selectedElements.every(el => el.width <= 4 && el.height <= 4);

      if (allSameColor && allStandardBases) {
          // Update the global color group label ONLY for standard bases
          setColorGroups(prev => {
              const colorKey = firstColor.toLowerCase();
              const exists = prev.findIndex(g => g.color.toLowerCase() === colorKey);
              if (exists >= 0) {
                  const next = [...prev];
                  next[exists] = { ...next[exists], label: newLabel };
                  return next;
              } else {
                  return [...prev, { color: firstColor, label: newLabel }];
              }
          });
          
          // Clear specific labels on these elements so they inherit the new group label
          updateElements(prev => prev.map(el => selectedElementIds.includes(el.id) ? { ...el, label: undefined } : el), true);
      } else {
          // Mixed selection, images, or large custom elements: Apply as specific label overrides
          updateElements(prev => prev.map(el => selectedElementIds.includes(el.id) ? { ...el, label: newLabel } : el), true);
      }
  };

  return (
    <div className="flex-1 flex overflow-hidden h-full">
      <Sidebar 
        isOpen={isSidebarOpen!} setIsOpen={setIsSidebarOpen!} currentColor={currentColor} setCurrentColor={setCurrentColor}
        colorGroups={colorGroups} setColorGroups={setColorGroups} usedColors={activePalette} activeImages={activeImages}
        onSelectByImage={(img) => setSelectedElementIds(elements.filter(el => el.image === img).map(el => el.id))}
        onSelectByColor={(c) => setSelectedElementIds(elements.filter(el => !el.image && el.color.toLowerCase() === c.toLowerCase()).map(el => el.id))}
        gridConfig={gridConfig} setGridConfig={setGridConfig} selectedElementIds={selectedElementIds}
        onBulkColorChange={handleSelectionColorChange}
        onAlign={handleAlign} onArrangeGrid={handleArrangeGrid} onDeleteSelected={handleDeleteSelected}
        onSelectAll={() => setSelectedElementIds(elements.map(el => el.id))} onDeselectAll={() => setSelectedElementIds([])}
        currentTool={currentTool} setCurrentTool={setCurrentTool} onOpenLibrary={() => setIsAssetLibraryOpen(true)}
        customWidth={customWidth} setCustomWidth={setCustomWidth} customHeight={customHeight} setCustomHeight={setCustomHeight}
        customAreaWidth={customAreaWidth} setCustomAreaWidth={setCustomAreaWidth}
        customAreaHeight={customAreaHeight} setCustomAreaHeight={setCustomAreaHeight}
        setCustomLabel={setCustomLabel}
        onSaveCheckpoint={handleSaveCheckpoint} onLoadCheckpoint={handleLoadCheckpoint}
        onExport={handleExport}
        onApplyTemplate={handleApplyTemplate}
        onAutoGenerateHive={handleAutoGenerateHive}
      />
      <main className="flex-1 flex flex-col relative bg-[#020617] h-full">
        <GlobalToolbar 
            currentTool={currentTool} setCurrentTool={setCurrentTool} 
            onCopy={handleCopy} onPaste={handlePaste} 
            selectedCount={selectedElementIds.length} clipboardSize={clipboard.length} 
            onAlign={handleAlign} onArrangeGrid={handleArrangeGrid} 
            onDeleteSelected={handleDeleteSelected} 
            onUndo={handleUndo} onRedo={handleRedo} 
            canUndo={history.length > 1} canRedo={future.length > 0}
            activeColor={selectionColor} activeLabel={selectionLabel}
            onActiveColorChange={handleSelectionColorChange} onActiveLabelChange={handleSelectionLabelChange}
        />
        <GridEditor 
            currentTool={currentTool} currentColor={currentColor} elements={elements} 
            setElements={(updater) => updateElements(updater, false)} 
            commitToHistory={commitCurrentState} 
            customWidth={customWidth} customHeight={customHeight} 
            customAreaWidth={customAreaWidth} customAreaHeight={customAreaHeight}
            customLabel={customLabel}
            colorGroups={colorGroups} gridConfig={gridConfig} zoom={zoom} setZoom={setZoom} 
            selectedElementIds={selectedElementIds} setSelectedElementIds={setSelectedElementIds} 
            onDoubleClickElement={setEditingElementId} onDeleteSelected={handleDeleteSelected} 
            placingElements={placingElements} onCommitPlacing={handleCommitPlacing} 
            onCancelPlacing={() => setPlacingElements(null)} onExport={handleExport}
            focusTrigger={focusTrigger}
        />
      </main>
      {editingElement && <EditModal element={editingElement} assets={assets} onClose={() => setEditingElementId(null)} onSave={(id, up, lab) => { 
          updateElements(prev => prev.map(el => (selectedElementIds.includes(id) ? selectedElementIds : [id]).includes(el.id) ? { ...el, ...up } : el), true); 
          if (lab) {
              setColorGroups(prev => {
                  const exists = prev.find(g => g.color.toLowerCase() === lab.color.toLowerCase());
                  if (exists) {
                      return prev.map(g => g.color.toLowerCase() === lab.color.toLowerCase() ? { ...g, label: lab.label } : g);
                  }
                  return [...prev, { color: lab.color, label: lab.label }];
              });
          }
          setEditingElementId(null); 
      }} colorGroups={colorGroups} onAddAsset={(a) => setAssets(prev => [...prev, a])} />}
      {isAssetLibraryOpen && <AssetLibraryModal assets={assets} onClose={() => setIsAssetLibraryOpen(false)} onAddAsset={(a) => setAssets(prev => [...prev, a])} onDeleteAsset={(id) => setAssets(prev => prev.filter(a => a.id !== id))} />}
    </div>
  );
};

export default HivePlannerTool;
