
import React, { useRef } from 'react';
import { Asset } from '../../types/types';
import { generateId } from '../../contexts/utils/gridUtils';
import { sounds } from '../../utils/sounds';

interface AssetLibraryModalProps {
  assets: Asset[];
  onClose: () => void;
  onAddAsset: (asset: Asset) => void;
  onDeleteAsset: (id: string) => void;
}

const AssetLibraryModal: React.FC<AssetLibraryModalProps> = ({ assets, onClose, onAddAsset, onDeleteAsset }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAssetUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      // Explicitly type the file parameter as File to resolve 'unknown' type issues in some environments.
      Array.from(files).forEach((file: File) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          onAddAsset({
            id: generateId(),
            data: reader.result as string,
            name: file.name
          });
        };
        reader.readAsDataURL(file);
      });
      // Clear input so same file can be uploaded again if deleted
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/90 backdrop-blur-xl animate-fadeIn p-4 overflow-y-auto">
      <div className="bg-[#0a1120] border border-slate-800 rounded-md w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl ring-1 ring-slate-700/50 animate-zoomIn">
        
        {/* Header */}
        <div className="p-8 border-b border-slate-800 flex justify-between items-center shrink-0">
          <div className="flex items-center">
            <div className="w-12 h-12 bg-indigo-600 rounded-md flex items-center justify-center mr-5 shadow-xl shadow-indigo-900/40">
                <i className="fa-solid fa-images text-white text-xl"></i>
            </div>
            <div>
                <h2 className="text-2xl font-bold text-white leading-none tracking-tight">Image Library</h2>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-1.5 font-black">Manage and upload PNG assets</p>
            </div>
          </div>
          <button onClick={onClose} onMouseEnter={() => sounds.hover()} className="text-slate-500 hover:text-white transition-all p-3 bg-slate-800/50 rounded-md active:scale-95">
            <i className="fa-solid fa-xmark text-xl"></i>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
            {/* Upload Button */}
            <button 
              onClick={() => fileInputRef.current?.click()}
              onMouseEnter={() => sounds.hover()}
              className="aspect-square flex flex-col items-center justify-center rounded-md border-2 border-dashed border-slate-800 hover:border-indigo-600 hover:bg-indigo-600/5 transition-all group"
            >
              <div className="w-12 h-12 bg-slate-800 group-hover:bg-indigo-600 rounded-md flex items-center justify-center mb-3 transition-colors">
                <i className="fa-solid fa-cloud-arrow-up text-slate-500 group-hover:text-white text-lg"></i>
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 group-hover:text-indigo-400">Add PNGs</span>
              <input ref={fileInputRef} type="file" accept="image/png" multiple className="hidden" onChange={handleAssetUpload} />
            </button>

            {/* Assets Grid */}
            {assets.map((asset) => (
              <div key={asset.id} className="relative aspect-square bg-[#0d1425] rounded-md border border-slate-800 flex items-center justify-center p-4 overflow-hidden group shadow-lg transition-all hover:scale-[1.02] hover:shadow-indigo-900/20">
                <img src={asset.data} className="w-full h-full object-contain drop-shadow-2xl" alt={asset.name} />
                <div className="absolute inset-0 bg-indigo-950/90 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-opacity p-4 text-center">
                   <p className="text-[9px] text-indigo-300 font-bold truncate w-full mb-3 uppercase tracking-tighter">{asset.name}</p>
                   <button 
                    onClick={(e) => { e.stopPropagation(); onDeleteAsset(asset.id); }}
                    onMouseEnter={() => sounds.hover()}
                    className="w-10 h-10 bg-red-600 hover:bg-red-500 text-white rounded-sm shadow-lg transition-all active:scale-90"
                   >
                    <i className="fa-solid fa-trash-can"></i>
                   </button>
                </div>
              </div>
            ))}
          </div>

          {assets.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-center opacity-40">
                <i className="fa-solid fa-box-open text-6xl mb-6"></i>
                <p className="text-sm font-medium">Your library is empty.</p>
                <p className="text-[10px] uppercase tracking-widest mt-2">Upload your first PNG to get started.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-8 border-t border-slate-800 flex items-center justify-between shrink-0 bg-slate-900/30 rounded-b-md">
           <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
              Total Assets: <span className="text-white ml-1">{assets.length}</span>
           </span>
           <button 
             onClick={onClose}
             onMouseEnter={() => sounds.hover()}
             className="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-md text-[10px] font-black uppercase tracking-widest shadow-xl shadow-indigo-900/30 transition-all active:scale-95"
           >
             Close Library
           </button>
        </div>
      </div>
    </div>
  );
};

export default AssetLibraryModal;
