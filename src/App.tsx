import React, { useState, useEffect } from "react";
import { 
  GraduationCap, Calendar, FileText, Bot, Sparkles, 
  BookOpen, CheckSquare, Settings, Flame, Star, Clock 
} from "lucide-react";
import { StudyResource, ScheduledTask, Message } from "./types";
import TaskScheduler from "./components/TaskScheduler";
import ResourceHub from "./components/ResourceHub";
import StudyAssistant from "./components/StudyAssistant";
import { motion, AnimatePresence } from "motion/react";

export default function App() {
  const [activeTab, setActiveTab] = useState<'scheduler' | 'resources' | 'assistant'>('scheduler');
  const [resources, setResources] = useState<StudyResource[]>([]);
  const [tasks, setTasks] = useState<ScheduledTask[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);

  // Load initial active state from LocalStorage or seed defaults
  useEffect(() => {
    // 1. Fetch server tasks first
    fetch("/api/study/tasks")
      .then(res => {
        if (!res.ok) throw new Error("HTTP error " + res.status);
        const contentType = res.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) {
          throw new Error("Response is not JSON");
        }
        return res.json();
      })
      .then(serverTasks => {
        if (serverTasks && serverTasks.length > 0) {
          setTasks(serverTasks);
          localStorage.setItem("academic_tasks", JSON.stringify(serverTasks));
        } else {
          // If server is empty, check localStorage
          const cachedTasks = localStorage.getItem("academic_tasks");
          if (cachedTasks) {
            const parsed = JSON.parse(cachedTasks);
            setTasks(parsed);
            // Sync local back to server so they stay in step
            fetch("/api/study/tasks", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ tasks: parsed })
            }).catch(err => console.error("Sync error:", err));
          } else {
            // Seed defaults
            const seedTasks: ScheduledTask[] = [
              {
                id: "seed-task-math",
                moduleName: "Calculus 101",
                taskType: "revision",
                deadline: "2026-07-17",
                estimatedHours: 4,
                completed: false,
                notes: "Revise derivatives and chain rule for midterm. Practice Chapter 2 exercises.",
                timetableEntries: [
                  { day: "Monday", startTime: "10:00", endTime: "12:00", hours: 2 },
                  { day: "Wednesday", startTime: "14:00", endTime: "16:00", hours: 2 }
                ],
                priority: "high"
              }
            ];
            setTasks(seedTasks);
            localStorage.setItem("academic_tasks", JSON.stringify(seedTasks));
            fetch("/api/study/tasks", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ tasks: seedTasks })
            }).catch(err => console.error("Seed sync error:", err));
          }
        }
      })
      .catch(err => {
        console.error("Failed to fetch server tasks, using local storage:", err);
        const cachedTasks = localStorage.getItem("academic_tasks");
        if (cachedTasks) {
          setTasks(JSON.parse(cachedTasks));
        }
      });

    // 2. Load resources from server backend
    fetch("/api/study/resources")
      .then(res => {
        if (!res.ok) throw new Error("HTTP error " + res.status);
        const contentType = res.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) {
          throw new Error("Response is not JSON");
        }
        return res.json();
      })
      .then(serverResources => {
        if (serverResources && serverResources.length > 0) {
          setResources(serverResources);
          localStorage.setItem("academic_resources", JSON.stringify(serverResources));
        } else {
          // Fallback if empty
          const cachedResources = localStorage.getItem("academic_resources");
          if (cachedResources) {
            const parsed = JSON.parse(cachedResources);
            setResources(parsed);
            fetch("/api/study/resources", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ resources: parsed })
            }).catch(err => console.error("Sync resources error:", err));
          }
        }
      })
      .catch(err => {
        console.error("Failed to fetch server resources, using local storage:", err);
        const cachedResources = localStorage.getItem("academic_resources");
        if (cachedResources) {
          setResources(JSON.parse(cachedResources));
        }
      });

    // 3. Load tutor chat messages
    const cachedMessages = localStorage.getItem("academic_messages");
    if (cachedMessages) {
      setMessages(JSON.parse(cachedMessages));
    } else {
      const seedMessages: Message[] = [
        {
          id: "seed-msg-1",
          sender: "bot",
          text: "Welcome to your Academic Study Companion! 🎓\n\nI can assist you in scheduling study sessions, summarizing lecture slides/notes, or providing tutoring. Go ahead and ask me a module-related question or upload files to begin!",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ];
      setMessages(seedMessages);
      localStorage.setItem("academic_messages", JSON.stringify(seedMessages));
    }
  }, []);

  // Poll server tasks and resources every 5 seconds to load newly added telegram updates
  useEffect(() => {
    const interval = setInterval(() => {
      // Poll tasks
      fetch("/api/study/tasks")
        .then(res => {
          if (!res.ok) throw new Error("HTTP error " + res.status);
          const contentType = res.headers.get("content-type");
          if (!contentType || !contentType.includes("application/json")) {
            throw new Error("Response is not JSON");
          }
          return res.json();
        })
        .then(serverTasks => {
          if (serverTasks && serverTasks.length > 0) {
            setTasks(serverTasks);
            localStorage.setItem("academic_tasks", JSON.stringify(serverTasks));
          }
        })
        .catch(err => console.error("Error polling server tasks:", err));

      // Poll resources
      fetch("/api/study/resources")
        .then(res => {
          if (!res.ok) throw new Error("HTTP error " + res.status);
          const contentType = res.headers.get("content-type");
          if (!contentType || !contentType.includes("application/json")) {
            throw new Error("Response is not JSON");
          }
          return res.json();
        })
        .then(serverResources => {
          if (serverResources && serverResources.length > 0) {
            setResources(serverResources);
            localStorage.setItem("academic_resources", JSON.stringify(serverResources));
          }
        })
        .catch(err => console.error("Error polling server resources:", err));
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const saveResources = (updated: StudyResource[], syncToN8n?: boolean) => {
    setResources(updated);
    localStorage.setItem("academic_resources", JSON.stringify(updated));
    // Sync resources back to server
    fetch("/api/study/resources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resources: updated, syncToN8n })
    }).catch(err => console.error("Error saving resources to server:", err));
  };

  const saveTasks = (updated: ScheduledTask[]) => {
    setTasks(updated);
    localStorage.setItem("academic_tasks", JSON.stringify(updated));
    // Sync tasks back to server
    fetch("/api/study/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tasks: updated })
    }).catch(err => console.error("Error saving tasks to server:", err));
  };

  const saveMessages = (updated: Message[]) => {
    setMessages(updated);
    localStorage.setItem("academic_messages", JSON.stringify(updated));
  };

  const handleAddResource = (newRes: StudyResource, syncToN8n?: boolean) => {
    const updated = [...resources, newRes];
    saveResources(updated, syncToN8n);
  };

  const handleRemoveResource = (id: string, syncToN8n?: boolean) => {
    const updated = resources.filter(r => r.id !== id);
    saveResources(updated, syncToN8n);
  };

  const handleAddTask = (newTask: ScheduledTask) => {
    const updated = [...tasks, newTask];
    saveTasks(updated);
  };

  const handleToggleTask = (id: string) => {
    const updated = tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t);
    saveTasks(updated);
  };

  const handleRemoveTask = (id: string) => {
    const updated = tasks.filter(t => t.id !== id);
    saveTasks(updated);
  };

  const handleAddMessage = (newMsg: Message) => {
    const updated = [...messages, newMsg];
    saveMessages(updated);
  };

  const handleClearHistory = () => {
    const seedMsg: Message[] = [
      {
        id: crypto.randomUUID(),
        sender: "bot",
        text: "Tutor history cleared. How can I guide your revision today?",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ];
    saveMessages(seedMsg);
  };

  // Callback to auto-schedule a step from file summarizer list
  const handleAutoSchedule = (item: { moduleName: string; title: string; hours: number }) => {
    const newTask: ScheduledTask = {
      id: crypto.randomUUID(),
      moduleName: item.moduleName,
      taskType: "revision",
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10), // 7 days from now
      estimatedHours: item.hours,
      completed: false,
      notes: item.title,
      timetableEntries: [
        { day: "Tuesday", startTime: "11:00", endTime: `${11 + item.hours}:00`, hours: item.hours }
      ],
      priority: "medium"
    };
    handleAddTask(newTask);
    setActiveTab('scheduler');
  };

  // Active study metrics calculations
  const totalStudyHours = tasks.reduce((sum, t) => sum + (t.completed ? 0 : t.estimatedHours), 0);
  const completedTaskCount = tasks.filter(t => t.completed).length;

  return (
    <div className="min-h-screen bg-[#FDFCF8] text-[#5A5A40] font-sans antialiased flex flex-col">
      {/* Visual Navigation Bar */}
      <header className="sticky top-0 z-50 bg-[#F2F0E9]/90 backdrop-blur-md border-b border-[#E5E2D9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            
            {/* Title Identity */}
            <div className="flex items-center space-x-3">
              <div className="p-2.5 bg-[#8A9A5B] rounded-xl text-white shadow-xs">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <span className="font-serif font-bold italic text-xl text-[#5A6A3B] tracking-tight block">StudyHub</span>
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#8A8A70] font-semibold block">Intelligent Companion</span>
              </div>
            </div>

            {/* Navigation Options */}
            <nav className="flex space-x-1 sm:space-x-2">
              <button
                onClick={() => setActiveTab('scheduler')}
                className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === 'scheduler' 
                    ? 'bg-[#8A9A5B]/15 text-[#5A6A3B] font-bold border-b-2 border-[#8A9A5B]' 
                    : 'text-[#8A8A70] hover:bg-[#FDFCF8] hover:text-[#5A6A3B]'
                }`}
              >
                <Calendar className="w-4 h-4" />
                <span className="hidden md:inline">Study Schedule</span>
              </button>

              <button
                onClick={() => setActiveTab('resources')}
                className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === 'resources' 
                    ? 'bg-[#8A9A5B]/15 text-[#5A6A3B] font-bold border-b-2 border-[#8A9A5B]' 
                    : 'text-[#8A8A70] hover:bg-[#FDFCF8] hover:text-[#5A6A3B]'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span className="hidden md:inline font-sans">Materials Hub</span>
                {resources.length > 0 && (
                  <span className="bg-[#8A9A5B]/20 text-[#5A6A3B] px-1.5 py-0.5 rounded-full text-[9px] font-bold">{resources.length}</span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('assistant')}
                className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === 'assistant' 
                    ? 'bg-[#8A9A5B]/15 text-[#5A6A3B] font-bold border-b-2 border-[#8A9A5B]' 
                    : 'text-[#8A8A70] hover:bg-[#FDFCF8] hover:text-[#5A6A3B]'
                }`}
              >
                <Bot className="w-4 h-4" />
                <span className="hidden md:inline">AI Tutor Chat</span>
              </button>

            </nav>
          </div>
        </div>
      </header>

      {/* Hero Header Area / Overview Metrics */}
      <div className="bg-[#FFFBF5] border-b border-[#F2E8D5] py-6 relative overflow-hidden">
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-[#F2F0E9] rounded-full opacity-35"></div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-serif italic text-[#5A5A40] font-bold tracking-tight">Active Academic Dashboard</h1>
              <p className="text-xs text-[#8A8A70] mt-1">Organize study routines, synchronize schedules, and manage integrations.</p>
            </div>

            {/* Quick Metrics Cards */}
            <div className="flex items-center space-x-4">
              <div className="bg-white rounded-2xl px-4 py-2 border border-[#E5E2D9] card-shadow flex items-center space-x-3">
                <div className="p-2 bg-[#F5F7F0] text-[#5A6A3B] rounded-lg">
                  <Flame className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold tracking-wider text-[#8A8A70] block font-mono">Study Hours</span>
                  <span className="text-xs font-bold text-[#5A5A40] font-mono">{totalStudyHours}h Remaining</span>
                </div>
              </div>

              <div className="bg-white rounded-2xl px-4 py-2 border border-[#E5E2D9] card-shadow flex items-center space-x-3">
                <div className="p-2 bg-[#F5F7F0] text-emerald-700 rounded-lg">
                  <CheckSquare className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold tracking-wider text-[#8A8A70] block font-mono">Completed</span>
                  <span className="text-xs font-bold text-[#5A5A40] font-mono">{completedTaskCount} Milestones</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Container Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AnimatePresence mode="wait">
          {activeTab === 'scheduler' && (
            <motion.div
              key="scheduler"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.15 }}
            >
              <TaskScheduler 
                tasks={tasks}
                onAddTask={handleAddTask}
                onToggleTask={handleToggleTask}
                onRemoveTask={handleRemoveTask}
              />
            </motion.div>
          )}

          {activeTab === 'resources' && (
            <motion.div
              key="resources"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.15 }}
            >
              <ResourceHub 
                resources={resources}
                onAddResource={handleAddResource}
                onRemoveResource={handleRemoveResource}
                onAutoSchedule={handleAutoSchedule}
              />
            </motion.div>
          )}

          {activeTab === 'assistant' && (
            <motion.div
              key="assistant"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.15 }}
            >
              <StudyAssistant 
                resources={resources}
                messages={messages}
                onAddMessage={handleAddMessage}
                onClearHistory={handleClearHistory}
              />
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="bg-[#F2F0E9] border-t border-[#E5E2D9] py-4 mt-auto">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-[10px] text-[#8A8A70] font-mono uppercase tracking-widest">
            StudyHub Intelligent Companion • Natural Tones Edition • Full-Stack AI Services Active
          </p>
        </div>
      </footer>
    </div>
  );
}
