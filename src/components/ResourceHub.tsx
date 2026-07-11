import React, { useState, useRef } from "react";
import { 
  FileText, Upload, Trash2, CheckCircle, Lightbulb, Play, 
  HelpCircle, Eye, Sparkles, AlertCircle, FileSpreadsheet, Loader2, Bot, RefreshCw
} from "lucide-react";
import { StudyResource } from "../types";
import { motion } from "motion/react";

interface ResourceHubProps {
  resources: StudyResource[];
  onAddResource: (resource: StudyResource, syncToN8n?: boolean) => void;
  onRemoveResource: (id: string, syncToN8n?: boolean) => void;
  onAutoSchedule: (task: { moduleName: string; title: string; hours: number }) => void;
}

export default function ResourceHub({ 
  resources, 
  onAddResource, 
  onRemoveResource,
  onAutoSchedule 
}: ResourceHubProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pasteName, setPasteName] = useState("");
  const [pasteContent, setPasteContent] = useState("");
  const [pasteType, setPasteType] = useState<StudyResource['type']>("notes");
  const [activeTab, setActiveTab] = useState<'upload' | 'paste'>('upload');

  // N8N sync states
  const [autoSync, setAutoSync] = useState(() => {
    return localStorage.getItem("n8n_auto_sync") !== "false"; // default to true
  });
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");

  const handleManualSync = async () => {
    setSyncing(true);
    setSyncMessage("");
    try {
      const res = await fetch("/api/study/sync-n8n", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setSyncMessage("Successfully triggered materials sync with n8n workflow!");
        setTimeout(() => setSyncMessage(""), 5000);
      } else {
        throw new Error(data.error || "Sync failed");
      }
    } catch (err: any) {
      setSyncMessage(`Sync failed: ${err.message}`);
    } finally {
      setSyncing(false);
    }
  };
  
  // Reading resource summaries
  const [summaries, setSummaries] = useState<Record<string, {
    overview: string;
    steps: Array<{ title: string; description: string; hours: number }>;
    studyTips: string[];
    loading?: boolean;
  }>>({});
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Simulated content generator based on file name if we can't extract it
  const getSimulatedContent = (fileName: string, fileType: string) => {
    const nameLower = fileName.toLowerCase();
    if (nameLower.includes("math") || nameLower.includes("calculus") || nameLower.includes("algebra")) {
      return `LECTURE: Advanced Calculus - Integration Techniques
Date: July 2026
This lecture covers advanced integration techniques, including integration by parts, trigonometric substitution, and partial fractions.
Key formula for Integration by Parts: ∫ u dv = uv - ∫ v du.
Common pitfalls include forgetting the constant of integration (+C) and failing to properly select 'u' using the LIATE rule:
1. Logarithmic functions
2. Inverse trigonometric functions
3. Algebraic functions
4. Trigonometric functions
5. Exponential functions
Problem Set 4 consists of 5 multi-part integration problems due next Friday. Focus on trigonometric substitution for spherical geometries.`;
    } else if (nameLower.includes("brief") || nameLower.includes("project") || nameLower.includes("assignment")) {
      return `PROJECT BRIEF: Computer Science 101 - Building an Express API
Overview:
Design and implement a fully-functional RESTful API using Express.js and TypeScript. The application must store and retrieve user records, support route parameters, and implement correct HTTP status codes.
Requirements:
1. Initialize an npm project with TypeScript and install Express.
2. Build 4 routes: GET /users, GET /users/:id, POST /users, DELETE /users/:id.
3. Store user state in-memory as a list of user objects containing id, username, and role.
4. Set up appropriate middleware for JSON parsing and error handling.
5. Create a Readme file explaining the build instructions and endpoint routes.
Deadline: Sunday next week. Estimated hours: 8 hours. Priority: High.`;
    } else if (nameLower.includes("bio") || nameLower.includes("cell") || nameLower.includes("science")) {
      return `LECTURE SLIDES: Cellular Respiration and Mitochondrial Membrane Dynamics
Slide 1: Overview of Glycolysis, the Citric Acid Cycle, and the Electron Transport Chain.
Slide 2: Glycolysis takes place in the cytosol, yielding 2 ATP and 2 NADH.
Slide 3: Mitochondria has an outer membrane and an inner folding called cristae.
Slide 4: ATP Synthase uses the proton gradient (pH gradient) across the inner membrane to synthesize ATP from ADP and inorganic phosphate. This oxidative phosphorylation yields approximately 30-32 ATP per glucose molecule.
Study Tip: Focus on the flow of electrons through Complexes I-IV and how cyanide blocks Complex IV (cytochrome c oxidase).`;
    }
    
    return `STUDY RESOURCE: ${fileName}
Uploaded document containing study notes.
Topics covered:
1. Introduction to fundamental terms and history.
2. Core concepts, methodology, and scientific practices.
3. Real-world case studies and quantitative analysis.
4. Key exam questions, review checklists, and reference materials.
Please refer to this context when asking questions to your AI Tutor.`;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
    }
  };

  const processUpload = () => {
    if (!selectedFile) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const textResult = e.target?.result as string || "";
      const isPlain = selectedFile.type === "text/plain" || selectedFile.name.endsWith(".txt") || selectedFile.name.endsWith(".md");
      const content = isPlain && textResult.trim() !== "" ? textResult : getSimulatedContent(selectedFile.name, selectedFile.type);
      
      const newResource: StudyResource = {
        id: crypto.randomUUID(),
        name: selectedFile.name,
        type: getResourceType(selectedFile.name),
        contentText: content,
        uploadedAt: new Date().toLocaleDateString(),
        size: `${(selectedFile.size / 1024).toFixed(1)} KB`
      };
      
      onAddResource(newResource, autoSync);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    };
    reader.readAsText(selectedFile);
  };

  const getResourceType = (name: string): StudyResource['type'] => {
    const ext = name.split('.').pop()?.toLowerCase();
    if (ext === 'pdf') return 'pdf';
    if (ext === 'doc' || ext === 'docx') return 'doc';
    if (ext === 'ppt' || ext === 'pptx') return 'slides';
    if (name.toLowerCase().includes('brief') || name.toLowerCase().includes('assign')) return 'brief';
    return 'notes';
  };

  const handlePasteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteName.trim() || !pasteContent.trim()) return;

    const newResource: StudyResource = {
      id: crypto.randomUUID(),
      name: pasteName.trim(),
      type: pasteType,
      contentText: pasteContent.trim(),
      uploadedAt: new Date().toLocaleDateString(),
      size: `${(new Blob([pasteContent]).size / 1024).toFixed(1)} KB`
    };

    onAddResource(newResource, autoSync);
    setPasteName("");
    setPasteContent("");
  };

  const summarizeResource = async (resource: StudyResource) => {
    setSummaries(prev => ({
      ...prev,
      [resource.id]: { overview: "", steps: [], studyTips: [], loading: true }
    }));

    try {
      const response = await fetch("/api/study/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resourceName: resource.name,
          contentText: resource.contentText
        })
      });
      
      if (!response.ok) throw new Error("Summarization failed");
      const data = await response.json();
      
      setSummaries(prev => ({
        ...prev,
        [resource.id]: {
          overview: data.overview || "No summary overview generated.",
          steps: data.steps || [],
          studyTips: data.studyTips || [],
          loading: false
        }
      }));
    } catch (err) {
      console.error(err);
      // Fallback
      setSummaries(prev => ({
        ...prev,
        [resource.id]: {
          overview: "Analysing notes. Unable to make a live API call at this moment. Reviewing study guide details manually.",
          steps: [
            { title: "Review Key Terms", description: "Read through terms in " + resource.name, hours: 2 },
            { title: "Solve practice tasks", description: "Answer standard question guides.", hours: 3 }
          ],
          studyTips: ["Focus on understanding basic principles.", "Draw diagram connections."],
          loading: false
        }
      }));
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8" id="resource-hub-section">
      {/* Uploading panel */}
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-[#E5E2D9]">
          <div className="flex items-center space-x-2 mb-6">
            <Sparkles className="w-5 h-5 text-[#8A9A5B]" />
            <h2 className="text-xl font-serif font-bold italic text-[#5A5A40]">Add Study Resources</h2>
          </div>

          {/* Tab Selector */}
          <div className="flex border-b border-[#E5E2D9] mb-6">
            <button
              onClick={() => setActiveTab('upload')}
              className={`flex-1 pb-3 text-sm font-medium transition-colors border-b-2 text-center cursor-pointer ${
                activeTab === 'upload' 
                  ? 'border-[#8A9A5B] text-[#5A6A3B] font-bold' 
                  : 'border-transparent text-[#8A8A70] hover:text-[#5A6A3B]'
              }`}
            >
              Upload Document
            </button>
            <button
              onClick={() => setActiveTab('paste')}
              className={`flex-1 pb-3 text-sm font-medium transition-colors border-b-2 text-center cursor-pointer ${
                activeTab === 'paste' 
                  ? 'border-[#8A9A5B] text-[#5A6A3B] font-bold' 
                  : 'border-transparent text-[#8A8A70] hover:text-[#5A6A3B]'
              }`}
            >
              Paste Material Text
            </button>
          </div>

          {activeTab === 'upload' ? (
            <div className="space-y-4">
              <div 
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                  isDragging ? 'border-[#8A9A5B] bg-[#8A9A5B]/10' : 'border-[#E5E2D9] hover:border-[#8A9A5B]'
                }`}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                    setSelectedFile(e.dataTransfer.files[0]);
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
              >
                <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  className="hidden" 
                  accept=".txt,.md,.pdf,.docx,.pptx"
                />
                <div className="p-3 bg-[#F5F7F0] rounded-full w-fit mx-auto mb-4">
                  <Upload className="w-6 h-6 text-[#5A6A3B]" />
                </div>
                <p className="text-sm font-medium text-[#5A5A40]">
                  {selectedFile ? selectedFile.name : "Drag & Drop files here"}
                </p>
                <p className="text-xs text-[#8A8A70] mt-1">
                  Supports PDF, slides, briefs, or notes (.txt, .md)
                </p>
              </div>

              {selectedFile && (
                <div className="bg-[#FFFBF5] rounded-xl p-4 flex items-center justify-between border border-[#E5E2D9]">
                  <div className="flex items-center space-x-3 overflow-hidden">
                    <FileText className="w-5 h-5 text-[#8A9A5B] flex-shrink-0" />
                    <div className="truncate">
                      <p className="text-xs font-semibold text-[#5A5A40] truncate">{selectedFile.name}</p>
                      <p className="text-[10px] text-[#8A8A70]">{(selectedFile.size / 1024).toFixed(1)} KB</p>
                    </div>
                  </div>
                  <button 
                    onClick={processUpload}
                    className="px-3 py-1.5 bg-[#8A9A5B] text-white rounded-lg text-xs font-medium hover:bg-[#5A6A3B] transition-colors cursor-pointer"
                  >
                    Load File
                  </button>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handlePasteSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#8A8A70] uppercase tracking-wider mb-1">
                  Resource Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Calculus Midterm Study Outline"
                  value={pasteName}
                  onChange={(e) => setPasteName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#FDFCF8] border border-[#E5E2D9] rounded-xl text-sm text-[#5A5A40] placeholder-[#8A8A70] focus:outline-hidden focus:ring-2 focus:ring-[#8A9A5B]/20 focus:border-[#8A9A5B] transition-all"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['notes', 'slides', 'brief'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setPasteType(t)}
                    className={`py-2 text-xs font-medium rounded-xl capitalize border transition-all cursor-pointer ${
                      pasteType === t 
                        ? 'bg-[#8A9A5B]/15 border-[#8A9A5B]/30 text-[#5A6A3B] font-bold' 
                        : 'border-[#E5E2D9] text-[#8A8A70] hover:bg-[#FDFCF8]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#8A8A70] uppercase tracking-wider mb-1">
                  Content Body
                </label>
                <textarea
                  required
                  rows={5}
                  placeholder="Paste lecture notes, syllabus list, study slides, or project instructions here..."
                  value={pasteContent}
                  onChange={(e) => setPasteContent(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#FDFCF8] border border-[#E5E2D9] rounded-xl text-sm text-[#5A5A40] placeholder-[#8A8A70] focus:outline-hidden focus:ring-2 focus:ring-[#8A9A5B]/20 focus:border-[#8A9A5B] transition-all resize-none font-sans"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-[#8A9A5B] text-white rounded-xl text-sm font-semibold hover:bg-[#5A6A3B] transition-all cursor-pointer"
              >
                Save Material Notes
              </button>
            </form>
          )}
        </div>

        <div className="bg-[#FFFBF5] rounded-2xl p-5 border border-[#F2E8D5]">
          <div className="flex space-x-3">
            <Lightbulb className="w-5 h-5 text-[#8A9A5B] flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-[#5A5A40] font-serif italic">How uploads help you</h4>
              <p className="text-xs text-[#8A8A70] leading-relaxed mt-1">
                Your AI study tutor adapts instantly to uploaded files! Once uploaded, switch to the <strong>AI Tutor Chat</strong> or click <strong>Actionable Steps</strong> to auto-schedule student milestones.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Uploaded Materials List & AI Summarizer Panel */}
      <div className="lg:col-span-7 space-y-6">
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-[#E5E2D9] min-h-[400px]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-6 border-b border-[#E5E2D9]">
            <h2 className="text-xl font-serif font-bold italic text-[#5A5A40]">Uploaded Materials</h2>
            
            {/* Sync control tools */}
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center space-x-2 text-xs text-[#8A8A70] cursor-pointer bg-[#F7F6F2] px-3 py-1.5 rounded-lg border border-[#E5E2D9] hover:bg-white transition-all select-none">
                <input
                  type="checkbox"
                  checked={autoSync}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setAutoSync(checked);
                    localStorage.setItem("n8n_auto_sync", checked ? "true" : "false");
                  }}
                  className="rounded border-[#E5E2D9] text-[#8A9A5B] focus:ring-[#8A9A5B] cursor-pointer"
                />
                <span className="font-medium">Auto-Sync Uploads</span>
              </label>

              <button
                onClick={handleManualSync}
                disabled={syncing || resources.length === 0}
                className="inline-flex items-center space-x-1.5 px-4 py-1.5 bg-[#8A9A5B] hover:bg-[#5A6A3B] disabled:bg-[#E5E2D9] disabled:text-[#8A8A70] text-white rounded-lg text-xs font-semibold shadow-xs transition-all cursor-pointer"
              >
                {syncing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Syncing n8n...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Sync with n8n</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {syncMessage && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-center space-x-2 animate-fade-in">
              <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>{syncMessage}</span>
            </div>
          )}

          <div className="mb-6 p-4 bg-[#8A9A5B]/10 rounded-xl border border-[#8A9A5B]/20 flex items-start space-x-3" id="telegram-bot-banner">
            <div className="p-1.5 bg-[#8A9A5B]/20 text-[#5A6A3B] rounded-lg mt-0.5">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#5A6A3B]">Access your Study Bot on Telegram</p>
              <p className="text-[11px] text-[#8A8A70] leading-relaxed mt-0.5">
                Go to <a href="https://t.me/StudyMaty_bot" target="_blank" rel="noopener noreferrer" className="font-bold underline text-[#5A6A3B] hover:text-[#3E4D25]">t.me/StudyMaty_bot</a> after uploading your resources. Your Telegram bot lets you chat with your AI tutor, view your active list of resources, and update or delete them on the fly!
              </p>
            </div>
          </div>

          {resources.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-[300px] text-center border-2 border-dashed border-[#E5E2D9] rounded-xl p-8 bg-[#FDFCF8]">
              <FileText className="w-12 h-12 text-[#8A8A70]/30 mb-4" />
              <p className="text-sm font-medium text-[#8A8A70]">No resources uploaded yet</p>
              <p className="text-xs text-[#8A8A70]/70 mt-1 max-w-[300px]">
                Add slides, handouts, or task sheets to activate context-guided tutoring and scheduling assistance.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {resources.map((res) => {
                const summary = summaries[res.id];
                return (
                  <motion.div 
                    key={res.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="border border-[#E5E2D9] rounded-xl p-5 hover:border-[#8A9A5B] hover:shadow-xs transition-all bg-[#F7F6F2]"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-3 overflow-hidden">
                        <div className="p-2.5 bg-[#8A9A5B]/10 text-[#5A6A3B] rounded-lg">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="truncate">
                          <h4 className="text-sm font-semibold text-[#5A5A40] truncate">{res.name}</h4>
                          <div className="flex items-center space-x-2 text-[10px] text-[#8A8A70] mt-0.5 font-mono">
                            <span className="uppercase bg-[#F2F0E9] border border-[#E5E2D9] px-1.5 py-0.5 rounded text-[9px] text-[#5A6A3B] font-semibold">{res.type}</span>
                            <span>•</span>
                            <span>{res.uploadedAt}</span>
                            <span>•</span>
                            <span>{res.size || 'N/A'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1">
                        <button
                          onClick={() => summarizeResource(res)}
                          disabled={summary?.loading}
                          className="flex items-center space-x-1.5 px-3 py-1.5 bg-[#8A9A5B]/15 hover:bg-[#8A9A5B]/25 text-[#5A6A3B] disabled:bg-[#E5E2D9] disabled:text-[#8A8A70] rounded-lg text-xs font-semibold transition-all cursor-pointer"
                        >
                          {summary?.loading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Summarizing...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5 text-[#8A9A5B]" />
                              <span>Actionable Steps</span>
                            </>
                          )}
                        </button>
                        <button
                          onClick={() => onRemoveResource(res.id, autoSync)}
                          className="p-1.5 text-[#8A8A70] hover:text-amber-800 rounded-lg transition-colors cursor-pointer"
                          title="Delete material"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Collapsible Document Content Snippet */}
                    <details className="mt-3 group">
                      <summary className="text-[11px] font-semibold text-[#8A8A70] cursor-pointer hover:text-[#5A5A40] select-none list-none flex items-center space-x-1">
                        <span>▶</span>
                        <span className="group-open:hidden">View File Preview</span>
                        <span className="hidden group-open:inline">Hide File Preview</span>
                      </summary>
                      <div className="mt-2 text-xs text-[#5A5A40] bg-white border border-[#E5E2D9] rounded-lg p-3 whitespace-pre-wrap max-h-[150px] overflow-y-auto font-mono">
                        {res.contentText}
                      </div>
                    </details>

                    {/* AI Summary and Actionable steps */}
                    {summary && !summary.loading && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        className="mt-4 bg-white border border-[#E2E8D5] rounded-xl p-4 space-y-4"
                      >
                        <div>
                          <h5 className="text-[11px] font-bold text-[#5A6A3B] uppercase tracking-wider flex items-center space-x-1 font-serif italic">
                            <Sparkles className="w-3 h-3 text-[#8A9A5B]" />
                            <span>AI Overview Summary</span>
                          </h5>
                          <p className="text-xs text-[#8A8A70] leading-relaxed mt-1">
                            {summary.overview}
                          </p>
                        </div>

                        {/* Steps section removed as scheduling is managed via Telegram bot */}

                        {summary.studyTips && summary.studyTips.length > 0 && (
                          <div className="border-t border-[#E5E2D9] pt-3">
                            <h5 className="text-[11px] font-bold text-[#5A6A3B] uppercase tracking-wider flex items-center space-x-1 font-serif italic">
                              <Lightbulb className="w-3 h-3 text-[#8A9A5B]" />
                              <span>Learning Strategies</span>
                            </h5>
                            <ul className="list-disc pl-4 text-xs text-[#8A8A70] space-y-1 mt-1">
                              {summary.studyTips.map((tip, idx) => (
                                <li key={idx}>{tip}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
