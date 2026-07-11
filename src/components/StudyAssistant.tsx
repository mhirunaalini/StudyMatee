import React, { useState, useEffect } from "react";
import { 
  CheckCircle, Sparkles, GraduationCap, AlertCircle, Bookmark, RefreshCw, Loader2, Send, FileText, Bot, Link, Eye, ArrowRight, Settings
} from "lucide-react";
import { Message, StudyResource } from "../types";

interface StudyAssistantProps {
  resources: StudyResource[];
  messages: Message[];
  onAddMessage: (msg: Message) => void;
  onClearHistory: () => void;
}

export default function StudyAssistant({ 
  resources, 
  messages, 
  onAddMessage,
  onClearHistory
}: StudyAssistantProps) {
  const [n8nChatWebhookUrl, setN8nChatWebhookUrl] = useState<string>("");
  const [n8nSyncWebhookUrl, setN8nSyncWebhookUrl] = useState<string>("");
  const [useN8nChat, setUseN8nChat] = useState<boolean>(true);
  const [loadingConfig, setLoadingConfig] = useState<boolean>(true);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedResourceId, setSelectedResourceId] = useState<string>("");

  const [editingConfig, setEditingConfig] = useState<boolean>(false);
  const [tempChatUrl, setTempChatUrl] = useState<string>("");
  const [tempSyncUrl, setTempSyncUrl] = useState<string>("");
  const [savingConfig, setSavingConfig] = useState<boolean>(false);
  const [configMessage, setConfigMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    fetch("/api/study/config")
      .then(res => res.json())
      .then(data => {
        if (data.n8nChatWebhookUrl) {
          setN8nChatWebhookUrl(data.n8nChatWebhookUrl);
          setTempChatUrl(data.n8nChatWebhookUrl);
          setUseN8nChat(true);
        } else {
          setUseN8nChat(false);
          setTempChatUrl("");
        }
        if (data.n8nSyncWebhookUrl) {
          setN8nSyncWebhookUrl(data.n8nSyncWebhookUrl);
          setTempSyncUrl(data.n8nSyncWebhookUrl);
        } else {
          setTempSyncUrl("");
        }
        setLoadingConfig(false);
      })
      .catch(err => {
        console.error("Error fetching study config:", err);
        setLoadingConfig(false);
        setUseN8nChat(false);
      });
  }, []);

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    setConfigMessage(null);
    try {
      const response = await fetch("/api/study/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          n8nChatWebhookUrl: tempChatUrl.trim(),
          n8nSyncWebhookUrl: tempSyncUrl.trim(),
        }),
      });
      if (response.ok) {
        setN8nChatWebhookUrl(tempChatUrl.trim());
        setN8nSyncWebhookUrl(tempSyncUrl.trim());
        if (tempChatUrl.trim()) {
          setUseN8nChat(true);
        } else {
          setUseN8nChat(false);
        }
        setConfigMessage({ text: "Webhooks updated successfully! ✨", type: "success" });
        setTimeout(() => {
          setEditingConfig(false);
          setConfigMessage(null);
        }, 1500);
      } else {
        setConfigMessage({ text: "Failed to save configuration server-side.", type: "error" });
      }
    } catch (err) {
      console.error("Error saving config:", err);
      setConfigMessage({ text: "Connection error saving webhooks.", type: "error" });
    } finally {
      setSavingConfig(false);
    }
  };

  // Dynamically inject & manage n8n chat widget assets
  useEffect(() => {
    if (!n8nChatWebhookUrl || !useN8nChat) return;

    // 1. Inject n8n Chat CSS style tag
    const linkId = "n8n-chat-styles";
    let link = document.getElementById(linkId) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement("link");
      link.id = linkId;
      link.rel = "stylesheet";
      link.href = "https://cdn.jsdelivr.net/npm/@n8n/chat@0/dist/style.css";
      document.head.appendChild(link);
    }

    // 2. Prepare container DOM element (must be completely empty first)
    const container = document.getElementById("n8n-chat-container");
    if (container) {
      container.innerHTML = "";
    }

    // 3. Inject script to import ESM of @n8n/chat and create chat inside container
    const scriptId = "n8n-chat-loader-script";
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (script) {
      script.remove(); // Remove old script to allow re-evaluation
    }

    script = document.createElement("script");
    script.id = scriptId;
    script.type = "module";
    script.innerHTML = `
      import { createChat } from 'https://cdn.jsdelivr.net/npm/@n8n/chat@0/dist/chat.bundle.es.js';
      try {
        createChat({
          webhookUrl: '${n8nChatWebhookUrl}',
          target: '#n8n-chat-container',
          showWelcomeScreen: true,
          initialMessages: [
            'Hello! I am your StudyMate Academic AI Tutor, embedded directly from n8n. Ask me anything about your lectures, assignments, or study schedules! 📚'
          ],
          i18n: {
            en: {
              title: 'StudyMate Tutor',
              subtitle: 'Powered by n8n & AI',
              placeholder: 'Ask your academic tutor a question...',
              sendButtonTooltip: 'Send question',
            }
          }
        });
      } catch (err) {
        console.error("Error creating n8n chat widget:", err);
      }
    `;
    document.body.appendChild(script);

    // Cleanup on unmount or mode switch
    return () => {
      if (script && script.parentNode) {
        script.parentNode.removeChild(script);
      }
      const container = document.getElementById("n8n-chat-container");
      if (container) {
        container.innerHTML = "";
      }
    };
  }, [n8nChatWebhookUrl, useN8nChat]);

  const handleSendMessage = async (textToSend: string) => {
    const text = textToSend.trim();
    if (!text) return;

    const userMsg: Message = {
      id: crypto.randomUUID(),
      sender: "student",
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      referencedResourceId: selectedResourceId || undefined
    };
    onAddMessage(userMsg);
    setInputText("");
    setLoading(true);

    try {
      const activeResources = selectedResourceId 
        ? resources.filter(r => r.id === selectedResourceId)
        : resources;

      const updatedHistory = [...messages, userMsg];

      const response = await fetch("/api/study/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: updatedHistory.map(m => ({ sender: m.sender, text: m.text })),
          resources: activeResources
        })
      });

      if (!response.ok) throw new Error("Failed to get response");
      const data = await response.json();

      onAddMessage({
        id: crypto.randomUUID(),
        sender: "bot",
        text: data.text,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      });
    } catch (err) {
      console.error(err);
      onAddMessage({
        id: crypto.randomUUID(),
        sender: "bot",
        text: "I encountered a connection issue. I can still help you using the local simulated AI agent workflow!",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      });
    } finally {
      setLoading(false);
    }
  };

  const samplePrompts = [
    { label: "Schedule homework", text: "I need to schedule an assignment" },
    { label: "Study guidance", text: "What are some structured ways to study difficult chapters?" },
    { label: "Summarize notes", text: "Explain the concepts in my uploaded notes using structured hints" },
    { label: "Math help", text: "How can I solve a multi-step calculus integration problem?" }
  ];

  if (loadingConfig) {
    return (
      <div className="flex items-center justify-center h-[500px]" id="study-assistant-loading">
        <div className="flex flex-col items-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin text-[#8A9A5B]" />
          <p className="text-sm text-[#8A8A70] font-sans">Loading Tutor Assistant...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8" id="study-assistant-tab">
      {/* Sidebar - Settings, Tips & Context */}
      <div className="lg:col-span-4 space-y-6">
        {/* Dynamic Integration Card */}
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-[#E5E2D9] space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#5A5A40] flex items-center space-x-1.5">
              <Bot className="w-4 h-4 text-[#8A9A5B]" />
              <span>Tutor Assistant Status</span>
            </h3>
            <div className="flex items-center space-x-1.5">
              <button
                onClick={() => {
                  setEditingConfig(!editingConfig);
                  setConfigMessage(null);
                }}
                className="p-1 hover:bg-[#F7F6F2] text-[#8A8A70] hover:text-[#5A6A3B] rounded-lg transition-all cursor-pointer"
                title="Configure Webhook Webchat"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
              {n8nChatWebhookUrl ? (
                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 text-[9px] rounded font-semibold font-mono border border-emerald-200">
                  n8n LIVE
                </span>
              ) : (
                <span className="px-2 py-0.5 bg-amber-50 text-amber-700 text-[9px] rounded font-semibold font-mono border border-amber-200">
                  LOCAL AI
                </span>
              )}
            </div>
          </div>

          {editingConfig ? (
            <div className="space-y-4 pt-1 animate-fade-in border-t border-[#F2E8D5] mt-2">
              <h4 className="text-xs font-bold text-[#5A5A40]">Configure n8n Webhooks</h4>
              
              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-wider text-[#8A8A70] mb-1 font-mono">
                    n8n Chat Webhook URL
                  </label>
                  <input
                    type="text"
                    value={tempChatUrl}
                    onChange={(e) => setTempChatUrl(e.target.value)}
                    placeholder="https://n8ngc.codeblazar.org/webhook/..."
                    className="w-full px-3 py-2 bg-[#FDFCF8] border border-[#E5E2D9] rounded-xl text-xs text-[#5A5A40] placeholder-[#8A8A70] focus:outline-hidden focus:ring-2 focus:ring-[#8A9A5B]/20 focus:border-[#8A9A5B] transition-all"
                  />
                  <span className="text-[9px] text-[#8A8A70] mt-1 block">
                    Webhook URL from your n8n <strong>Chat Trigger</strong> node (Production URL).
                  </span>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-wider text-[#8A8A70] mb-1 font-mono">
                    n8n Sync Webhook URL
                  </label>
                  <input
                    type="text"
                    value={tempSyncUrl}
                    onChange={(e) => setTempSyncUrl(e.target.value)}
                    placeholder="https://n8ngc.codeblazar.org/webhook-test/..."
                    className="w-full px-3 py-2 bg-[#FDFCF8] border border-[#E5E2D9] rounded-xl text-xs text-[#5A5A40] placeholder-[#8A8A70] focus:outline-hidden focus:ring-2 focus:ring-[#8A9A5B]/20 focus:border-[#8A9A5B] transition-all"
                  />
                  <span className="text-[9px] text-[#8A8A70] mt-1 block">
                    Webhook URL to sync tasks and materials to your workflow.
                  </span>
                </div>
              </div>

              {configMessage && (
                <div className={`p-2.5 rounded-xl text-[10px] font-medium border ${
                  configMessage.type === "success" 
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200" 
                    : "bg-rose-50 text-rose-800 border-rose-200"
                }`}>
                  {configMessage.text}
                </div>
              )}

              <div className="flex items-center space-x-2 pt-1">
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={handleSaveConfig}
                  className="flex-1 py-2 px-3 bg-[#8A9A5B] hover:bg-[#5A6A3B] disabled:bg-[#E5E2D9] text-white rounded-xl text-xs font-semibold transition-all flex items-center justify-center space-x-1 cursor-pointer"
                >
                  {savingConfig ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Settings</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTempChatUrl(n8nChatWebhookUrl || "");
                    setTempSyncUrl(n8nSyncWebhookUrl || "");
                    setEditingConfig(false);
                    setConfigMessage(null);
                  }}
                  className="py-2 px-3 bg-[#F7F6F2] hover:bg-[#E5E2D9] text-[#5A5A40] rounded-xl text-xs font-semibold transition-all cursor-pointer border border-[#E5E2D9]"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {n8nChatWebhookUrl ? (
                <>
                  <p className="text-xs text-[#8A8A70] leading-relaxed">
                    Your embeddable <strong>n8n Chatbot</strong> is configured and serving active conversation nodes.
                  </p>
                  <div className="p-3 bg-[#FFFBF5] rounded-xl text-[#5A5A40] text-[10.5px] border border-[#F2E8D5] space-y-2">
                    <div className="flex items-start space-x-2">
                      <CheckCircle className="w-4 h-4 text-[#8A9A5B] mt-0.5 flex-shrink-0" />
                      <span className="leading-relaxed">
                        <strong>Dynamic Syncing:</strong> Materials are synced in real-time. Conversational schedules flow back to Google Sheets via n8n.
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Switch view toggle */}
                    <button
                      onClick={() => setUseN8nChat(!useN8nChat)}
                      className="flex-1 py-2 px-3 bg-[#F7F6F2] hover:bg-[#E5E2D9] text-[#5A5A40] rounded-xl text-[11px] font-semibold transition-all flex items-center justify-center space-x-1.5 cursor-pointer border border-[#E5E2D9]"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#8A9A5B]" />
                      <span>
                        {useN8nChat ? "Switch to Local AI" : "Switch back to n8n Chat"}
                      </span>
                    </button>
                    
                    <button
                      onClick={() => {
                        setEditingConfig(true);
                        setConfigMessage(null);
                      }}
                      className="py-2 px-3 bg-[#F7F6F2] hover:bg-[#E5E2D9] text-[#5A5A40] rounded-xl text-[11px] font-semibold transition-all flex items-center justify-center space-x-1 cursor-pointer border border-[#E5E2D9]"
                      title="Webhook Settings"
                    >
                      <Settings className="w-3.5 h-3.5 text-[#8A9A5B]" />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs text-[#8A8A70] leading-relaxed">
                    Running in offline simulated AI mode. You can connect your live n8n Chat Trigger webhook in seconds!
                  </p>
                  <div className="p-3 bg-amber-50/60 rounded-xl text-amber-900 text-[10.5px] border border-amber-100 flex items-start space-x-2">
                    <AlertCircle className="w-4 h-4 text-amber-700 mt-0.5 flex-shrink-0" />
                    <span className="leading-relaxed">
                      Enter your <strong>n8n Chat Webhook URL</strong> by clicking the gear icon or the button below to embed your live chatbot widget here.
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setEditingConfig(true);
                      setConfigMessage(null);
                    }}
                    className="w-full mt-2 py-2 px-3 bg-[#8A9A5B]/10 hover:bg-[#8A9A5B]/20 text-[#5A6A3B] rounded-xl text-[11px] font-semibold transition-all flex items-center justify-center space-x-1.5 cursor-pointer border border-[#8A9A5B]/20"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Configure n8n Webhook Url</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Local Document Context Selector (Active in Local AI mode) */}
        {!useN8nChat && (
          <div className="bg-white rounded-2xl p-6 shadow-xs border border-[#E5E2D9] space-y-3 animate-fade-in">
            <h3 className="text-sm font-semibold text-[#5A5A40] flex items-center space-x-1.5">
              <Bookmark className="w-4 h-4 text-[#8A9A5B]" />
              <span>Study Focus Context</span>
            </h3>
            <p className="text-xs text-[#8A8A70]">
              Select an uploaded document to focus the local AI tutor's reference context:
            </p>

            <select
              value={selectedResourceId}
              onChange={(e) => setSelectedResourceId(e.target.value)}
              className="w-full px-4 py-2.5 bg-[#FDFCF8] border border-[#E5E2D9] rounded-xl text-xs text-[#5A5A40] focus:outline-hidden focus:ring-2 focus:ring-[#8A9A5B]/20 focus:border-[#8A9A5B] transition-all cursor-pointer"
            >
              <option value="">All Uploaded Documents (Global Context)</option>
              {resources.map(r => (
                <option key={r.id} value={r.id}>
                  📄 {r.name}
                </option>
              ))}
            </select>

            {resources.length === 0 && (
              <div className="flex items-center space-x-2 p-2.5 bg-[#FFFBF5] rounded-xl text-[#5A5A40] text-[10px] border border-[#F2E8D5]">
                <AlertCircle className="w-3.5 h-3.5 text-[#8A9A5B] flex-shrink-0" />
                <span>No files in Resources. Add files to enable focused context.</span>
              </div>
            )}
          </div>
        )}

        {/* n8n Chatbot Setup & Integration Guide Card */}
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-[#E5E2D9] space-y-4">
          <div className="flex items-center space-x-2">
            <Link className="w-5 h-5 text-[#8A9A5B]" />
            <h3 className="text-sm font-semibold text-[#5A5A40] font-serif italic">n8n Embed Setup Guide</h3>
          </div>
          
          <p className="text-xs text-[#8A8A70] leading-relaxed">
            Create an advanced conversational academic assistant in <strong>n8n</strong> and embed it natively right inside StudyHub:
          </p>

          <div className="pt-1.5 space-y-3">
            <div className="space-y-1.5">
              <h4 className="text-[10px] font-bold text-[#8A8A70] uppercase tracking-wider">How to embed your chatbot:</h4>
              <ol className="text-[10.5px] text-[#5A5A40] space-y-2 list-decimal list-inside leading-relaxed">
                <li>Create a new workflow inside your <a href="https://n8n.io" target="_blank" rel="noopener noreferrer" className="text-[#8A9A5B] hover:underline font-semibold inline-flex items-center">n8n workspace</a>.</li>
                <li>Add an <strong>Advanced AI</strong> &rarr; <strong>Chat Trigger</strong> node to your workflow canvas.</li>
                <li>Connect an AI Agent node with memory and a search/Wikipedia tool or your Google Sheets dataset.</li>
                <li>Copy the <strong>Production URL</strong> of your n8n Chat Trigger node.</li>
                <li>Paste this URL as <code>N8N_CHAT_WEBHOOK_URL</code> in your applet Secrets/Environment config.</li>
              </ol>
            </div>

            {n8nSyncWebhookUrl && (
              <div className="p-3 bg-[#F7F6F2] rounded-xl border border-[#E5E2D9] space-y-1.5">
                <span className="text-[9px] uppercase font-bold tracking-wider text-[#8A8A70] block font-mono">
                  Materials Sync Webhook URL:
                </span>
                <span className="text-[10.5px] font-mono text-[#5A5A40] break-all select-all block bg-white px-2 py-1.5 rounded border border-[#E5E2D9] cursor-pointer" title="Click to copy">
                  {n8nSyncWebhookUrl}
                </span>
                <span className="text-[9.5px] text-[#8A8A70] leading-relaxed block font-medium">
                  ⚠️ <strong>Grounding Behavior:</strong> The assistant should first be grounded with the user's uploaded materials/files. If no answer can be retrieved from the documents, fall back to a Google Search tool.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Motivational Active Recall Card */}
        <div className="bg-gradient-to-br from-[#5A6A3B] to-[#404F26] text-white rounded-2xl p-6 shadow-xs border border-[#3B4D21]">
          <div className="flex items-center space-x-2 mb-4">
            <GraduationCap className="w-5 h-5 text-[#E2E8D5]" />
            <h4 className="text-md font-serif font-bold italic">Active Recall Strategy</h4>
          </div>
          <p className="text-xs text-[#E2E8D5]/90 leading-relaxed">
            Rather than passive reading, force your brain to retrieve knowledge. Close your books, ask your n8n AI Tutor to quiz you, and explain complex concepts in your own words.
          </p>
          <div className="border-t border-[#8A9A5B]/30 mt-4 pt-4 flex justify-between items-center text-[10px] text-[#E2E8D5]">
            <span>Syllabus Progress Tracker</span>
            <span className="font-semibold text-emerald-300 font-mono">Pomodoro Mode Ready</span>
          </div>
        </div>
      </div>

      {/* Main Chat Interface */}
      <div className="lg:col-span-8 flex flex-col h-[600px] bg-white rounded-2xl shadow-xs border border-[#E5E2D9] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E2D9] flex items-center justify-between bg-[#F7F6F2]">
          <div className="flex items-center space-x-3">
            <div className="w-2.5 h-2.5 rounded-full bg-[#8A9A5B] pulsing-dot" />
            <div>
              <h3 className="text-sm font-serif font-bold italic text-[#5A5A40]">Academic Tutor Assistant</h3>
              <p className="text-[10px] text-[#8A8A70] font-mono">
                {useN8nChat ? "n8n Chatbot Widget Embedded" : "Local AI Simulation"}
              </p>
            </div>
          </div>
          
          {!useN8nChat && (
            <button
              onClick={onClearHistory}
              className="text-[11px] font-semibold text-[#8A8A70] hover:text-[#5A6A3B] flex items-center space-x-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Reset Tutor Chat</span>
            </button>
          )}
        </div>

        {/* Chat Body */}
        {useN8nChat && n8nChatWebhookUrl ? (
          <div className="flex-1 w-full h-full bg-[#FDFCF8] relative" id="n8n-chat-outer">
            <div 
              id="n8n-chat-container" 
              className="w-full h-full min-h-[500px] flex-1"
              style={{
                "--n8n-chat-primary-color": "#8A9A5B",
                "--n8n-chat-background-color": "#FDFCF8",
                "--n8n-chat-font-family": '"Inter", sans-serif',
                "--n8n-chat-text-color": "#5A5A40",
                "--n8n-chat-border-color": "#E5E2D9",
                "--n8n-chat-input-background-color": "#FFFFFF",
                "--n8n-chat-input-placeholder-color": "#8A8A70",
              } as React.CSSProperties}
            />
          </div>
        ) : (
          <>
            {/* Fallback local chat interface */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-white">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-4 max-w-md mx-auto">
                  <GraduationCap className="w-12 h-12 text-[#8A9A5B]/20" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#5A5A40]">How can I guide your revision today?</p>
                    <p className="text-xs text-[#8A8A70]">
                      Ask me questions about your studies, request structured hints for assignments, or let me break down complex theories.
                    </p>
                  </div>

                  {/* Sample Prompts Grid */}
                  <div className="grid grid-cols-2 gap-2.5 w-full pt-4">
                    {samplePrompts.map((p, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSendMessage(p.text)}
                        className="p-3 bg-[#FFFBF5] hover:bg-[#8A9A5B]/10 border border-[#E5E2D9] hover:border-[#8A9A5B] rounded-xl text-left text-xs text-[#5A5A40] transition-all font-sans cursor-pointer animate-fade-in"
                        style={{ animationDelay: `${idx * 50}ms` }}
                      >
                        <span className="font-semibold text-[#5A6A3B] block mb-1">{p.label}</span>
                        <span className="text-[10px] text-[#8A8A70] line-clamp-1">{p.text}</span>
                      </button>
                    ))}
                  </div>

                  {/* Setup Callout if n8n is completely missing */}
                  {!n8nChatWebhookUrl && (
                    <div className="mt-4 p-4 bg-[#FFFBF5] border border-dashed border-[#F2E8D5] rounded-xl text-left w-full space-y-2">
                      <div className="flex items-center space-x-2 text-xs font-semibold text-[#5A6A3B]">
                        <Sparkles className="w-4 h-4 text-[#8A9A5B]" />
                        <span>Ready to embed your real n8n chatbot?</span>
                      </div>
                      <p className="text-[11px] text-[#8A8A70] leading-relaxed">
                        Hook up n8n Chat Trigger under <code>N8N_CHAT_WEBHOOK_URL</code> to replace this local agent simulation with your real advanced custom AI workforce.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((m) => {
                    const isBot = m.sender === "bot";
                    return (
                      <div
                        key={m.id}
                        className={`flex ${isBot ? "justify-start" : "justify-end"}`}
                      >
                        <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                          isBot 
                            ? "bg-[#F7F6F2] border border-[#E5E2D9] text-[#5A5A40]" 
                            : "bg-[#8A9A5B] text-white"
                        }`}>
                          {m.referencedResourceId && (
                            <div className={`flex items-center space-x-1 text-[9px] font-mono mb-1 px-1.5 py-0.5 rounded w-fit ${
                              isBot ? "bg-[#8A9A5B]/15 text-[#5A6A3B]" : "bg-white/20 text-white"
                            }`}>
                              <FileText className="w-2.5 h-2.5" />
                              <span>Attached Focus Resource</span>
                            </div>
                          )}

                          <p className="whitespace-pre-wrap leading-relaxed font-sans">{m.text}</p>
                          
                          <span className={`block text-[9px] mt-1.5 text-right font-mono ${isBot ? "text-[#8A8A70]" : "text-[#E2E8D5]"}`}>
                            {m.timestamp}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  {loading && (
                    <div className="flex justify-start">
                      <div className="bg-[#F7F6F2] border border-[#E5E2D9] rounded-2xl px-4 py-3 flex items-center space-x-2 text-xs text-[#8A8A70]">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8A9A5B]" />
                        <span>Active Tutor Thinking...</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Input Bar */}
            <div className="p-4 border-t border-[#E5E2D9] bg-[#F7F6F2]">
              <form 
                onSubmit={(e) => { e.preventDefault(); handleSendMessage(inputText); }}
                className="flex items-center space-x-2"
              >
                <input
                  type="text"
                  required
                  placeholder={selectedResourceId ? "Ask a question about this resource..." : "Ask your AI tutor a question..."}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className="flex-1 px-4 py-2.5 bg-white border border-[#E5E2D9] rounded-xl text-sm text-[#5A5A40] placeholder-[#8A8A70] focus:outline-hidden focus:ring-2 focus:ring-[#8A9A5B]/20 focus:border-[#8A9A5B] transition-all font-sans"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="p-2.5 bg-[#8A9A5B] hover:bg-[#5A6A3B] disabled:bg-[#E5E2D9] text-white rounded-xl transition-all flex items-center justify-center flex-shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
