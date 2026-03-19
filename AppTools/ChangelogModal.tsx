import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import AnimatedBackground from '../components/AnimatedBackground';

interface ChangelogModalProps {
  onClose: () => void;
}

const ChangelogModal: React.FC<ChangelogModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" onClick={onClose}>
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="bg-[#0f172a] border border-slate-700 w-full max-w-2xl max-h-[80vh] rounded-md shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-slate-700 flex items-center justify-between bg-[#1e293b] relative overflow-hidden">
          {/* Header Background Animation - Enhanced visibility & Slower */}
          <div className="absolute inset-0 opacity-100 pointer-events-none">
            <AnimatedBackground speedMultiplier={0.4} />
          </div>
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/40 pointer-events-none"></div>
          
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-12 h-12 bg-red-900/20 rounded-sm flex items-center justify-center border border-red-500/30">
              <i className="fa-solid fa-code-branch text-red-500 text-xl"></i>
            </div>
            <div>
              <h2 className="text-xl font-black text-white uppercase tracking-wider">Changelog</h2>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Version History & Updates</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          <div className="space-y-8">
            
            {/* Version 1.2.1 */}
            <div className="relative pl-8 border-l-2 border-slate-700 pb-8 last:pb-0 last:border-l-0">
              <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-red-500 border-4 border-[#0f172a]"></div>
              
              <div className="mb-4">
                <div className="flex items-center gap-3 mb-1">
                  <span className="text-lg font-black text-white">v.1.2.1</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-900/50 text-emerald-400 border border-emerald-500/30 uppercase tracking-wide">Current Release</span>
                  <span className="text-xs text-slate-500 font-mono">2026-03-19</span>
                </div>
                <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wide">New Features & Layout Fixes</h3>
              </div>

              <div className="space-y-4">
                <div className="bg-[#1e293b]/50 rounded-sm p-4 border border-slate-700/50">
                  <h4 className="text-xs font-black text-blue-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <i className="fa-solid fa-star"></i> New Features
                  </h4>
                  <ul className="space-y-2">
                    <li className="flex items-start gap-2 text-sm text-slate-300">
                      <i className="fa-solid fa-check text-emerald-500 mt-1 text-xs"></i>
                      <span>Added <strong>CS Manager</strong> tool.</span>
                    </li>
                    <li className="flex items-start gap-2 text-sm text-slate-300">
                      <i className="fa-solid fa-check text-emerald-500 mt-1 text-xs"></i>
                      <span>Added an extra game button for future features.</span>
                    </li>
                  </ul>
                </div>

                <div className="bg-[#1e293b]/50 rounded-sm p-4 border border-slate-700/50">
                  <h4 className="text-xs font-black text-amber-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <i className="fa-solid fa-wrench"></i> Improvements & Fixes
                  </h4>
                  <ul className="space-y-2">
                    <li className="flex items-start gap-2 text-sm text-slate-300">
                      <i className="fa-solid fa-angle-right text-slate-500 mt-1 text-xs"></i>
                      <span>Fixed some layout issues in the Hive Planner.</span>
                    </li>
                    <li className="flex items-start gap-2 text-sm text-slate-300">
                      <i className="fa-solid fa-angle-right text-slate-500 mt-1 text-xs"></i>
                      <span>Updated the Authenticate button styling for better visibility (solid red, removed shadow).</span>
                    </li>
                    <li className="flex items-start gap-2 text-sm text-slate-300">
                      <i className="fa-solid fa-angle-right text-slate-500 mt-1 text-xs"></i>
                      <span>Improved layout and responsiveness across various components.</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Version 1.0.1 */}
            <div className="relative pl-8 border-l-2 border-slate-700 pb-8 last:pb-0 last:border-l-0">
              <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-slate-600 border-4 border-[#0f172a]"></div>
              
              <div className="mb-4">
                <div className="flex items-center gap-3 mb-1">
                  <span className="text-lg font-black text-white">v1.0.1</span>
                  <span className="text-xs text-slate-500 font-mono">2025-03-04</span>
                </div>
                <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wide">Initial Public Release</h3>
              </div>

              <div className="space-y-4">
                <div className="bg-[#1e293b]/50 rounded-sm p-4 border border-slate-700/50">
                  <h4 className="text-xs font-black text-blue-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <i className="fa-solid fa-star"></i> New Features
                  </h4>
                  <ul className="space-y-2">
                    <li className="flex items-start gap-2 text-sm text-slate-300">
                      <i className="fa-solid fa-check text-emerald-500 mt-1 text-xs"></i>
                      <span><strong>Hive Planner:</strong> Complete grid editor with drag-and-drop, asset library, and export capabilities.</span>
                    </li>
                    <li className="flex items-start gap-2 text-sm text-slate-300">
                      <i className="fa-solid fa-check text-emerald-500 mt-1 text-xs"></i>
                      <span><strong>Data Hub:</strong> Centralized database access for player information and alliance stats.</span>
                    </li>
                    <li className="flex items-start gap-2 text-sm text-slate-300">
                      <i className="fa-solid fa-check text-emerald-500 mt-1 text-xs"></i>
                      <span><strong>Data Extractor:</strong> OCR-powered tool to extract player data from screenshots.</span>
                    </li>
                    <li className="flex items-start gap-2 text-sm text-slate-300">
                      <i className="fa-solid fa-check text-emerald-500 mt-1 text-xs"></i>
                      <span><strong>DS Manager:</strong> Desert Storm planning tool with lane assignments and strategy mapping.</span>
                    </li>
                    <li className="flex items-start gap-2 text-sm text-slate-300">
                      <i className="fa-solid fa-check text-emerald-500 mt-1 text-xs"></i>
                      <span><strong>Control Panel:</strong> Admin interface for user management and system logs.</span>
                    </li>
                  </ul>
                </div>

                <div className="bg-[#1e293b]/50 rounded-sm p-4 border border-slate-700/50">
                  <h4 className="text-xs font-black text-amber-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <i className="fa-solid fa-wrench"></i> Improvements
                  </h4>
                  <ul className="space-y-2">
                    <li className="flex items-start gap-2 text-sm text-slate-300">
                      <i className="fa-solid fa-angle-right text-slate-500 mt-1 text-xs"></i>
                      <span>Implemented secure authentication system with role-based access control.</span>
                    </li>
                    <li className="flex items-start gap-2 text-sm text-slate-300">
                      <i className="fa-solid fa-angle-right text-slate-500 mt-1 text-xs"></i>
                      <span>Enhanced UI responsiveness for mobile and landscape modes.</span>
                    </li>
                    <li className="flex items-start gap-2 text-sm text-slate-300">
                      <i className="fa-solid fa-angle-right text-slate-500 mt-1 text-xs"></i>
                      <span>Added animated backgrounds and smooth transitions for better UX.</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#1e293b] border-t border-slate-700 text-center relative overflow-hidden">
          {/* Footer Background Animation - Slower */}
          <div className="absolute inset-0 opacity-100 pointer-events-none">
            <AnimatedBackground speedMultiplier={0.3} />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-transparent via-transparent to-black/40 pointer-events-none"></div>
          <p className="text-[10px] text-slate-500 font-mono relative z-10">LWs Tools • Developed by ReDragon</p>
        </div>
      </motion.div>
    </div>
  );
};

export default ChangelogModal;
