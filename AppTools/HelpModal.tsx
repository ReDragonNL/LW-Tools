
import React from 'react';
import { AppMode } from '../types/types';
import AnimatedBackground from '../components/AnimatedBackground';

interface HelpModalProps {
  mode: AppMode;
  onClose: () => void;
}

const HelpModal: React.FC<HelpModalProps> = ({ mode, onClose }) => {
  const renderHivePlannerGuide = () => (
    <div className="space-y-8 animate-fadeIn pb-10">
        {/* Why Use This Tool */}
        <div className="bg-red-950/20 border border-red-900/30 rounded-sm p-6 shadow-lg">
            <h3 className="text-sm font-black text-red-400 uppercase tracking-wide mb-3 flex items-center gap-2">
                <i className="fa-solid fa-circle-info"></i> Why Use Hive Planner?
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed font-medium">
                The Hive Planner is essential for alliance leaders to design optimized base layouts. A well-planned hive ensures maximum defensive coverage, efficient use of space, and a professional look for your alliance territory. It eliminates the guesswork and manual errors associated with in-game placement by allowing you to visualize and arrange everything on a virtual grid before executing in-game.
            </p>
        </div>

        {/* How to Use */}
        <div className="bg-[#0f172a] border border-slate-800 rounded-sm p-6 shadow-lg">
            <h3 className="text-sm font-black text-blue-400 uppercase tracking-wide mb-4 flex items-center gap-2">
                <i className="fa-solid fa-gears"></i> How to Use Hive Planner
            </h3>
            <div className="space-y-6">
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">1. Setup & Settings</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Click the <strong className="text-white">Settings</strong> icon in the sidebar to configure your workspace.</li>
                        <li>Adjust the <strong className="text-white">Grid Size</strong> to match your alliance territory dimensions.</li>
                        <li>Customize the <strong className="text-white">Background Color</strong> or upload a <strong className="text-white">Background Image</strong> (like a screenshot of the map) to trace over.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">2. Design Your Layout</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Select the <strong className="text-white">Brush Tool (B)</strong> to paint standard 3x3 base slots. Click and drag to paint multiple slots quickly.</li>
                        <li>Use the <strong className="text-white">Custom Tool (C)</strong> for unique sizes like the Capitol (21x21), Cities (7x7), or custom dimensions.</li>
                        <li>Switch to the <strong className="text-white">Select Tool (V)</strong> to drag and reposition individual bases or box-select groups of bases.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">3. Refine & Organize</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li><strong className="text-white">Double-click</strong> any element to edit its <strong className="text-white">Coordinates</strong>, add a <strong className="text-white">Label</strong>, or change its color.</li>
                        <li>Use the <strong className="text-white">Arrange</strong> feature in the sidebar to automatically snap messy layouts into a tight, organized grid.</li>
                        <li>Toggle <strong className="text-white">Snap to Grid</strong> on or off for precise placement.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">4. Share Your Plan</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Export as a <strong className="text-white">PNG Image</strong> to share directly on Discord or WhatsApp with your alliance members.</li>
                        <li>Save as a <strong className="text-white">JSON File</strong> to backup your work locally.</li>
                        <li>Use <strong className="text-white">Import JSON</strong> to load a previously saved plan or collaborate with other leaders.</li>
                    </ul>
                </div>
            </div>
        </div>

        {/* Tools & Features */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#0a1120] border border-slate-800 rounded-sm p-5 flex flex-col gap-4 shadow-md hover:border-slate-700 transition-colors">
                <h4 className="text-xs font-black text-white uppercase border-b border-slate-800 pb-2 flex items-center gap-2">
                    <i className="fa-solid fa-toolbox text-amber-500"></i> Toolset Overview
                </h4>
                <div className="space-y-3">
                    <div className="flex items-start gap-3">
                        <div className="w-8 h-8 bg-slate-800 rounded flex items-center justify-center shrink-0 border border-slate-700"><i className="fa-solid fa-paintbrush text-xs text-slate-400"></i></div>
                        <div><span className="text-xs font-bold text-white block">Brush (B)</span><span className="text-[10px] text-slate-500 leading-tight block mt-0.5">Standard 3x3 base painter. Click and drag to paint multiple slots.</span></div>
                    </div>
                    <div className="flex items-start gap-3">
                        <div className="w-8 h-8 bg-slate-800 rounded flex items-center justify-center shrink-0 border border-slate-700"><i className="fa-solid fa-vector-square text-xs text-slate-400"></i></div>
                        <div><span className="text-xs font-bold text-white block">Custom (C)</span><span className="text-[10px] text-slate-500 leading-tight block mt-0.5">Place non-standard sizes like Capitol (21x21), Cities (7x7), or custom dimensions.</span></div>
                    </div>
                    <div className="flex items-start gap-3">
                        <div className="w-8 h-8 bg-slate-800 rounded flex items-center justify-center shrink-0 border border-slate-700"><i className="fa-solid fa-arrow-pointer text-xs text-slate-400"></i></div>
                        <div><span className="text-xs font-bold text-white block">Select (V)</span><span className="text-[10px] text-slate-500 leading-tight block mt-0.5">Box-select multiple items. Drag to move. Press <code className="text-xs bg-slate-900 px-1 rounded">Del</code> to remove.</span></div>
                    </div>
                </div>
            </div>

            <div className="bg-[#0a1120] border border-slate-800 rounded-sm p-5 flex flex-col gap-4 shadow-md hover:border-slate-700 transition-colors">
                <h4 className="text-xs font-black text-white uppercase border-b border-slate-800 pb-2 flex items-center gap-2">
                    <i className="fa-solid fa-keyboard text-emerald-500"></i> Keyboard Shortcuts
                </h4>
                <div className="grid grid-cols-1 gap-2">
                    <div className="flex justify-between items-center bg-slate-900/50 p-2 rounded border border-slate-800/50">
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Copy / Paste</span>
                        <span className="text-xs text-emerald-400 font-mono font-bold bg-emerald-900/20 px-2 py-0.5 rounded border border-emerald-500/30">Ctrl + C / V</span>
                    </div>
                    <div className="flex justify-between items-center bg-slate-900/50 p-2 rounded border border-slate-800/50">
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Undo / Redo</span>
                        <span className="text-xs text-emerald-400 font-mono font-bold bg-emerald-900/20 px-2 py-0.5 rounded border border-emerald-500/30">Ctrl + Z / Y</span>
                    </div>
                    <div className="flex justify-between items-center bg-slate-900/50 p-2 rounded border border-slate-800/50">
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Pan Canvas</span>
                        <span className="text-xs text-emerald-400 font-mono font-bold bg-emerald-900/20 px-2 py-0.5 rounded border border-emerald-500/30">Space + Drag</span>
                    </div>
                    <div className="flex justify-between items-center bg-slate-900/50 p-2 rounded border border-slate-800/50">
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Delete Selected</span>
                        <span className="text-xs text-emerald-400 font-mono font-bold bg-emerald-900/20 px-2 py-0.5 rounded border border-emerald-500/30">Delete / Backspace</span>
                    </div>
                </div>
            </div>
        </div>
    </div>
  );

  const renderDataHubGuide = () => (
    <div className="space-y-8 animate-fadeIn pb-10">
        {/* Why Use This Tool */}
        <div className="bg-blue-950/20 border border-blue-900/30 rounded-sm p-6 shadow-lg">
            <h3 className="text-sm font-black text-blue-400 uppercase tracking-wide mb-3 flex items-center gap-2">
                <i className="fa-solid fa-circle-info"></i> Why Use Data Hub?
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed font-medium">
                The Data Hub is your central intelligence center. It provides a comprehensive view of player power and alliance rankings across multiple servers. Use it to identify high-value targets, monitor enemy growth, run detailed simulations to predict the outcome of SVS or alliance wars, and leverage AI to analyze complex data sets instantly.
            </p>
        </div>

        {/* How to Use */}
        <div className="bg-[#0f172a] border border-slate-800 rounded-sm p-6 shadow-lg">
            <h3 className="text-sm font-black text-purple-400 uppercase tracking-wide mb-4 flex items-center gap-2">
                <i className="fa-solid fa-gears"></i> How to Use Data Hub
            </h3>
            <div className="space-y-6">
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">1. Global Data & Search</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Visit the <strong className="text-white">Global Data</strong> tab to see the top players, alliances, and servers across the entire database.</li>
                        <li>Use the <strong className="text-white">Search Bar</strong> to find players by name, alliance tag, or server.</li>
                        <li>Enable <strong className="text-white">Advanced Filters</strong> to narrow down results by specific power ranges (e.g., finding all players between 100M and 200M).</li>
                        <li>Click the <strong className="text-white">Refresh</strong> icon in the header to ensure you have the absolute latest data from the cloud.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">2. Strategic Analysis</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Switch to the <strong className="text-white">Analyze</strong> tab for head-to-head comparisons.</li>
                        <li>Use <strong className="text-white">1VS1</strong> to compare two specific alliances. Select the server and alliance for both sides to see a breakdown of top players and total power.</li>
                        <li>Use <strong className="text-white">SVS</strong> to simulate a full server vs. server war. Compare the top alliances and overall strength of two servers.</li>
                        <li>Use <strong className="text-white">xVSx</strong> for multi-server group simulations. Add multiple servers to Team A and Team B to see combined statistics.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">3. AI Data Assistant</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>In the <strong className="text-white">xVSx</strong> tab, click the <strong className="text-white">AI Assistant</strong> button to open the chat interface.</li>
                        <li>Ask natural language questions like <strong className="text-white">"Who is the strongest player in Server 677?"</strong> or <strong className="text-white">"Compare the top 10 players of server 677 and 700"</strong>.</li>
                        <li>The AI will analyze the live data currently loaded in the Data Hub and provide detailed insights, summaries, and strategic recommendations.</li>
                    </ul>
                </div>
            </div>
        </div>
    </div>
  );

  const renderDataExtractorGuide = () => (
    <div className="space-y-8 animate-fadeIn pb-10">
        {/* Why Use This Tool */}
        <div className="bg-emerald-950/20 border border-emerald-900/30 rounded-sm p-6 shadow-lg">
            <h3 className="text-sm font-black text-emerald-400 uppercase tracking-wide mb-3 flex items-center gap-2">
                <i className="fa-solid fa-circle-info"></i> Why Use Data Extractor?
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed font-medium">
                Manual data entry is slow and prone to errors. The Data Extractor uses advanced AI vision models to read in-game leaderboard screenshots and convert them into structured data instantly. This allows you to update the entire alliance database in minutes instead of hours, keeping your Data Hub and DS Manager accurate.
            </p>
        </div>

        {/* How to Use */}
        <div className="bg-[#0f172a] border border-slate-800 rounded-sm p-6 shadow-lg">
            <h3 className="text-sm font-black text-blue-400 uppercase tracking-wide mb-4 flex items-center gap-2">
                <i className="fa-solid fa-gears"></i> How to Use Data Extractor
            </h3>
            <div className="space-y-6">
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">1. Upload Screenshots</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Take clear screenshots of the in-game leaderboard (e.g., Alliance Power Rankings, Individual Power Rankings).</li>
                        <li>Drag and drop the images into the <strong className="text-white">Media Upload</strong> zone, or click to select files.</li>
                        <li>Wait for the AI to process the images. It will extract names, alliances, and power values automatically.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">2. Review & Edit</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Review the extracted data in the table below the upload zone.</li>
                        <li>Use the <strong className="text-white">Bulk Edit</strong> tools at the top of the table to quickly assign the correct <strong className="text-white">Server</strong> or <strong className="text-white">Alliance</strong> tags to all extracted rows simultaneously.</li>
                        <li>Manually correct any AI misreads directly by clicking on the table cells.</li>
                        <li>Delete any duplicate or incorrect rows using the trash icon.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">3. Sync to Cloud</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Choose <strong className="text-white">Smart Sync</strong> to update existing records and add new ones without deleting other players.</li>
                        <li>Use <strong className="text-white">Overwrite</strong> ONLY if you want to completely replace all data for the specified server and alliance with the current table data.</li>
                        <li>Click <strong className="text-white">Save to Database</strong> to finalize the update and push it to the cloud.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">Best Practices</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Ensure screenshots are high resolution and text is clearly legible.</li>
                        <li>Avoid overlapping screenshots to prevent duplicate entries.</li>
                        <li>Always double-check the AI output, especially for complex names or numbers, before syncing to the cloud.</li>
                    </ul>
                </div>
            </div>
        </div>
    </div>
  );

  const renderDSManagerGuide = () => (
    <div className="space-y-8 animate-fadeIn pb-10">
        {/* Why Use This Tool */}
        <div className="bg-indigo-950/20 border border-indigo-900/30 rounded-sm p-6 shadow-lg">
            <h3 className="text-sm font-black text-indigo-400 uppercase tracking-wide mb-3 flex items-center gap-2">
                <i className="fa-solid fa-circle-info"></i> Why Use DS Manager?
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed font-medium">
                Desert Storm requires precise coordination and rapid deployment. The DS Manager helps you assign players to specific buildings and rounds, ensuring a balanced distribution of power. It provides a visual representation of your battle plan, tracks participation, and makes it easy to communicate assignments to your alliance members.
            </p>
        </div>

        {/* How to Use */}
        <div className="bg-[#0f172a] border border-slate-800 rounded-sm p-6 shadow-lg">
            <h3 className="text-sm font-black text-white uppercase tracking-wide mb-4 flex items-center gap-2">
                <i className="fa-solid fa-gears"></i> How to Use DS Manager
            </h3>
            <div className="space-y-6">
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">1. Prepare Your Roster</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Go to the <strong className="text-white">Source</strong> tab. Select your Server and Alliance, then click <strong className="text-white">Fetch Data</strong> to load your members from the cloud.</li>
                        <li>Alternatively, use the <strong className="text-white">Import CSV</strong> button to load a roster manually.</li>
                        <li>Select a tag from the top bar (e.g., <strong className="text-white">Team A</strong>, <strong className="text-white">Sub A</strong>) and click on players to assign them to that team.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">2. Assign to Buildings</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Switch to the <strong className="text-white">Team A</strong> or <strong className="text-white">Team B</strong> tab.</li>
                        <li>Select <strong className="text-white">Round 1</strong> or <strong className="text-white">Round 2</strong> to view the available buildings for that phase.</li>
                        <li>Drag players from the roster list on the left and drop them onto specific buildings (Silos, Refineries, Hospitals, etc.).</li>
                        <li>Monitor the <strong className="text-white">Power Sum</strong> displayed on each building to ensure your defense is balanced and strong enough.</li>
                        <li>Use the <strong className="text-white">Clear</strong> button to remove all assignments for the current round if you need to start over.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">3. Track Participation (Result Tab)</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>After the event, go to the <strong className="text-white">Result</strong> tab to track who showed up.</li>
                        <li>Click <strong className="text-white">Check Team A/B</strong> and upload screenshots of the post-match participant list.</li>
                        <li>The AI will analyze the images and automatically mark players as <strong className="text-white">Yes</strong> or <strong className="text-white">No</strong> based on who it finds.</li>
                        <li>Review the results, make manual adjustments if necessary, and click <strong className="text-white">Save History</strong> to log absentees and update participation counts in the cloud.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">4. Export the Plan</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Go to the <strong className="text-white">Export</strong> tab once your plan is complete.</li>
                        <li>Select the <strong className="text-white">Target Plan</strong> (Team A or Team B).</li>
                        <li>Choose <strong className="text-white">Content Options</strong> (Show Power, include Squad info).</li>
                        <li>Generate a <strong className="text-white">Text File</strong> for easy copy-pasting, a <strong className="text-white">JPG Image</strong> for visual sharing, or a <strong className="text-white">Project Backup (JSON)</strong>.</li>
                    </ul>
                </div>
            </div>
        </div>
    </div>
  );

  const renderCSManagerGuide = () => (
    <div className="space-y-8 animate-fadeIn pb-10">
        {/* Why Use This Tool */}
        <div className="bg-purple-950/20 border border-purple-900/30 rounded-sm p-6 shadow-lg">
            <h3 className="text-sm font-black text-purple-400 uppercase tracking-wide mb-3 flex items-center gap-2">
                <i className="fa-solid fa-circle-info"></i> Why Use CS Manager?
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed font-medium">
                The CS (Canyon Storm) Manager is a specialized tool designed to help alliance leaders and R4s organize and plan their Canyon Storm strategies. It allows you to assign members to specific teams (Team A and Team B) and allocate them to different buildings for Round 1 and Round 2 of the siege.
            </p>
        </div>

        {/* How to Use */}
        <div className="bg-[#0f172a] border border-slate-800 rounded-sm p-6 shadow-lg">
            <h3 className="text-sm font-black text-white uppercase tracking-wide mb-4 flex items-center gap-2">
                <i className="fa-solid fa-gears"></i> How to Use CS Manager
            </h3>
            <div className="space-y-6">
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">1. Roster Management</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li><strong>Importing Data:</strong> You can load your alliance roster directly from the cloud database (if configured) or import it via a CSV file.</li>
                        <li><strong>Tagging Members:</strong> In the Roster view, click on a member to assign them a tag. The available tags are <strong>Team A</strong>, <strong>Sub A</strong>, <strong>Team B</strong>, and <strong>Sub B</strong>.</li>
                        <li><strong>Filtering & Sorting:</strong> Use the search bar to find specific members. You can toggle columns (Power, Sq1, Sq2, Sq3) to view detailed stats.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">2. Team Planning (Team A & Team B)</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li><strong>Drag and Drop:</strong> Switch to the Team A or Team B tab. You will see a list of members assigned to that team on the left, and the Canyon Storm buildings on the right. Drag a member from the list and drop them into a building to assign them.</li>
                        <li><strong>Rounds:</strong> Canyon Storm consists of two rounds. Use the "Round 1" and "Round 2" toggle at the top to plan assignments for each phase independently.</li>
                        <li><strong>Main vs. Sub:</strong> Use the "MAIN" and "SUB" toggles to switch between your primary team members and your substitutes.</li>
                        <li><strong>Building Limits:</strong> Each building can hold up to 4 members. The UI will indicate when a building is full.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">3. Exporting & Sharing</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li><strong>Image Export:</strong> Go to the Export tab to generate a visual representation of your plan. You can choose to export Team A or Team B, and toggle the display of Total Hero Power (THP) or specific squad powers.</li>
                        <li><strong>Text Export:</strong> You can also export the assignments as a formatted text list, which is useful for sharing in Discord or in-game chat.</li>
                        <li><strong>JSON Export:</strong> For backup purposes, you can export the raw data as a JSON file.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">4. Cloud Sync (Admins/Leaders)</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>If you have the appropriate permissions, you can save your CS plan directly to the cloud database. This ensures that other leaders in your alliance can view and update the plan. Click the "Save Plan" button in the top right corner to sync your changes.</li>
                    </ul>
                </div>
            </div>
        </div>
    </div>
  );

  const renderControlPanelGuide = () => (
    <div className="space-y-8 animate-fadeIn pb-10">
        {/* Why Use This Tool */}
        <div className="bg-amber-950/20 border border-amber-900/30 rounded-sm p-6 shadow-lg">
            <h3 className="text-sm font-black text-amber-400 uppercase tracking-wide mb-3 flex items-center gap-2">
                <i className="fa-solid fa-circle-info"></i> Why Use Control Panel?
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed font-medium">
                The Control Panel is the administrative backbone of the system. It allows Supervisors and Leaders to manage user access, configure cloud connections, maintain master data rosters, and update the application changelog. This ensures that only authorized users can modify critical information and that the entire system remains synchronized and secure.
            </p>
        </div>

        {/* How to Use */}
        <div className="bg-[#0f172a] border border-slate-800 rounded-sm p-6 shadow-lg">
            <h3 className="text-sm font-black text-blue-400 uppercase tracking-wide mb-4 flex items-center gap-2">
                <i className="fa-solid fa-gears"></i> How to Use Control Panel
            </h3>
            <div className="space-y-6">
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">1. User Management (Supervisors Only)</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Use the <strong className="text-white">Users</strong> tab to create new accounts, edit existing ones, or delete users.</li>
                        <li>Assign roles to control access levels:
                            <ul className="list-circle list-inside ml-4 mt-1 space-y-1 text-slate-500">
                                <li><strong className="text-white">Supervisor:</strong> Full access to all tools and settings.</li>
                                <li><strong className="text-white">Leader:</strong> Can manage DS plans and update data for their assigned Server/Alliance.</li>
                                <li><strong className="text-white">Normal User:</strong> Read-only access to tools. Cannot save to cloud.</li>
                            </ul>
                        </li>
                        <li>For Leaders, ensure you set their <strong className="text-white">Allowed Server</strong> and <strong className="text-white">Allowed Alliance</strong> to restrict their access appropriately.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">2. System Configuration</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Navigate to the <strong className="text-white">Config</strong> tab to update the <strong className="text-white">Google Script URLs</strong>. These URLs connect the app to your Google Sheets database.</li>
                        <li>Use the <strong className="text-white">Get Script Code</strong> button to generate the latest Google Apps Script backend code. Copy this code and deploy it in your Google Sheet to enable cloud functionality.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">3. Master Roster Maintenance (DS OPS)</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Use the <strong className="text-white">DS OPS</strong> tab to maintain the master roster for Desert Storm.</li>
                        <li>Select a Server and Alliance, then fetch the data.</li>
                        <li>Update individual <strong className="text-white">Squad Powers (SQ1, SQ2, SQ3)</strong> and <strong className="text-white">Total Hero Power (THP)</strong> for all alliance members.</li>
                        <li>Click <strong className="text-white">Save Changes</strong> to push updates to the cloud database.</li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-black text-white uppercase mb-2">4. Changelog Management</h4>
                    <ul className="list-disc list-inside text-xs text-slate-400 space-y-2 font-bold marker:text-slate-600">
                        <li>Use the <strong className="text-white">Changelog</strong> tab to add new entries detailing app updates, bug fixes, or new features.</li>
                        <li>These entries will be visible to all users when they click the version number in the main menu.</li>
                    </ul>
                </div>
            </div>
        </div>
    </div>
  );

  const getModeTitle = (mode: AppMode) => {
    switch(mode) {
        case 'hive-planner': return 'Hive Planner';
        case 'data-hub': return 'Data Hub';
        case 'data-extractor': return 'Data Extractor';
        case 'ds-manager': return 'DS Manager';
        case 'cs-manager': return 'CS Manager';
        case 'control-panel': return 'Control Panel';
        default: return 'System Manual';
    }
  };

  const getModeColor = (mode: AppMode) => {
    switch(mode) {
        case 'hive-planner': return 'text-red-600';
        case 'data-hub': return 'text-blue-600';
        case 'data-extractor': return 'text-emerald-600';
        case 'ds-manager': return 'text-indigo-600';
        case 'cs-manager': return 'text-purple-600';
        case 'control-panel': return 'text-amber-600';
        default: return 'text-slate-600';
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/90 backdrop-blur-xl animate-fadeIn p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-[#020617] border border-slate-800 rounded-[2rem] w-full max-w-4xl shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
        {/* Decorative Grid Background */}
        <div className="absolute inset-0 pointer-events-none opacity-20" style={{ backgroundImage: 'linear-gradient(#1e293b 1px, transparent 1px), linear-gradient(90deg, #1e293b 1px, transparent 1px)', backgroundSize: '20px 20px' }}></div>
        
        {/* Header */}
        <div className="h-16 bg-[#1a0505] border-b border-slate-800 flex items-center justify-between px-4 md:px-6 shrink-0 shadow-lg z-50 relative overflow-hidden">
            {/* Header Background Animation - Enhanced visibility & Slower */}
            <div className="absolute inset-0 opacity-100 pointer-events-none">
                <AnimatedBackground speedMultiplier={0.4} />
            </div>
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/40 pointer-events-none"></div>

            <div className="flex items-center space-x-2 md:space-x-3 z-10 relative">
                {/* Manual Icon */}
                <div className="w-10 h-10 landscape:w-8 landscape:h-8 lg:landscape:w-10 lg:landscape:h-10 relative bg-black/40 rounded-sm flex items-center justify-center border border-red-900/30 shadow-[0_0_10px_rgba(220,38,38,0.2)] shrink-0">
                    <i className={`fa-solid fa-book-open text-xl landscape:text-base lg:landscape:text-xl ${getModeColor(mode)}`}></i>
                </div>
                
                {/* Title Block */}
                <div className="flex flex-col justify-center">
                    <h1 className="text-xl landscape:text-base lg:landscape:text-xl font-black text-white uppercase tracking-tighter italic drop-shadow-md whitespace-nowrap leading-none">
                        {getModeTitle(mode)}
                    </h1>
                    <span className={`text-[8px] font-bold ${getModeColor(mode)} uppercase tracking-[0.3em] pl-0.5 leading-none mt-1`}>Manual</span>
                </div>
            </div>

            <button onClick={onClose} className="w-10 h-10 bg-[#2a0808] border border-red-900/30 text-red-400 hover:text-white hover:bg-red-900/40 hover:border-red-500/50 rounded-sm flex items-center justify-center transition-all shadow-lg active:scale-95 group z-10 relative">
                <i className="fa-solid fa-xmark text-lg group-hover:rotate-90 transition-transform duration-300"></i>
            </button>
        </div>

        {/* Content Body */}
        <div className="relative px-6 md:px-8 py-8 overflow-y-auto custom-scrollbar z-10 flex-1">
            {mode === 'hive-planner' && renderHivePlannerGuide()}
            {mode === 'data-hub' && renderDataHubGuide()}
            {mode === 'data-extractor' && renderDataExtractorGuide()}
            {mode === 'ds-manager' && renderDSManagerGuide()}
            {mode === 'cs-manager' && renderCSManagerGuide()}
            {mode === 'control-panel' && renderControlPanelGuide()}
            {mode === 'landing' && (
                <div className="text-center py-20 flex flex-col items-center justify-center h-full opacity-50">
                    <i className="fa-solid fa-circle-question text-6xl text-slate-800 mb-4"></i>
                    <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Select a tool to view its manual.</p>
                </div>
            )}
        </div>

        {/* Footer Bar */}
        <div className="relative bg-[#1a0505] border-t border-red-900/30 p-3 px-6 flex justify-between items-center z-10 shrink-0 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.3)] overflow-hidden">
            {/* Footer Background Animation - Slower */}
            <div className="absolute inset-0 opacity-100 pointer-events-none">
                <AnimatedBackground speedMultiplier={0.3} />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-transparent via-transparent to-black/40 pointer-events-none"></div>

            <div className="flex items-center gap-2 relative z-10">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
                <span className="text-[8px] font-mono text-red-500/60 font-bold tracking-wider">SYSTEM ONLINE</span>
            </div>
            <span className="text-[8px] font-black text-red-900/40 uppercase tracking-widest relative z-10">LWs Tools</span>
        </div>
      </div>
    </div>
  );
};

export default HelpModal;
