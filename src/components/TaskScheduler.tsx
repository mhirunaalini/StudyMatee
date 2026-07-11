import React, { useState } from "react";
import { 
  Calendar, Clock, CheckSquare, Plus, Check, Loader2, Sparkles, 
  Trash2, AlertTriangle, ListFilter, Play, CheckCircle2, Bookmark,
  Bot, Copy
} from "lucide-react";
import { ScheduledTask, TaskType, TimetableEntry } from "../types";
import { motion } from "motion/react";

interface TaskSchedulerProps {
  tasks: ScheduledTask[];
  onAddTask: (task: ScheduledTask) => void;
  onToggleTask: (id: string) => void;
  onRemoveTask: (id: string) => void;
}

export default function TaskScheduler({ 
  tasks, 
  onAddTask, 
  onToggleTask, 
  onRemoveTask 
}: TaskSchedulerProps) {
  const [moduleName, setModuleName] = useState("");
  const [taskType, setTaskType] = useState<TaskType>("project");
  const [deadline, setDeadline] = useState("");
  const [estimatedHours, setEstimatedHours] = useState(4);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [filterType, setFilterType] = useState<"all" | "active" | "completed">("all");

  const [webhookCopied, setWebhookCopied] = useState(false);
  const [testMessage, setTestMessage] = useState("");
  const [testLoading, setTestLoading] = useState(false);
  const [testStatus, setTestStatus] = useState("");

  const handleSendTestWebhook = async () => {
    if (!testMessage.trim()) return;
    setTestLoading(true);
    setTestStatus("");
    try {
      const res = await fetch("/api/study/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: testMessage.trim() })
      });
      const data = await res.json();
      if (data.status === "success") {
        setTestStatus(`Scheduled: ${data.task.moduleName} (${data.task.estimatedHours}h)!`);
        setTestMessage("");
        setTimeout(() => setTestStatus(""), 3500);
      } else {
        setTestStatus("Failed to schedule task.");
      }
    } catch (err) {
      console.error(err);
      setTestStatus("Webhook post error.");
    } finally {
      setTestLoading(false);
    }
  };

  const taskTypeColors: Record<TaskType, { bg: string; text: string; border: string; accent: string }> = {
    assignment: { bg: "bg-[#FFFBF5]", text: "text-amber-900 border-amber-200", border: "border-[#F2E8D5]", accent: "bg-amber-600" },
    project: { bg: "bg-[#F5F7F0]", text: "text-[#5A6A3B] border-[#E2E8D5]", border: "border-[#E2E8D5]", accent: "bg-[#8A9A5B]" },
    revision: { bg: "bg-[#F7F6F2]", text: "text-[#5A5A40] border-[#E5E2D9]", border: "border-[#E5E2D9]", accent: "bg-[#8A9A5B]" },
    exam_prep: { bg: "bg-[#FFFBF5]", text: "text-amber-800 border-amber-200", border: "border-[#F2E8D5]", accent: "bg-amber-700" },
    lab: { bg: "bg-[#F2F0E9]", text: "text-[#5A5A40] border-[#E5E2D9]", border: "border-[#E5E2D9]", accent: "bg-[#8A8A70]" }
  };

  const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moduleName.trim() || !deadline) return;

    setLoading(true);

    try {
      const response = await fetch("/api/study/suggest-schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          moduleName: moduleName.trim(),
          taskType,
          deadline,
          estimatedHours
        })
      });

      const data = await response.json();

      const newTask: ScheduledTask = {
        id: crypto.randomUUID(),
        moduleName: moduleName.trim(),
        taskType,
        deadline,
        estimatedHours,
        completed: false,
        notes: data.notes || notes || `Study routine scheduled for ${moduleName}`,
        timetableEntries: data.timetableEntries || [
          { day: "Monday", startTime: "10:00", endTime: "12:00", hours: 2 },
          { day: "Wednesday", startTime: "14:00", endTime: "16:00", hours: 2 }
        ],
        priority: data.priority || (estimatedHours > 8 ? "high" : "medium")
      };

      onAddTask(newTask);
      
      // Reset form
      setModuleName("");
      setDeadline("");
      setEstimatedHours(4);
      setNotes("");
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filteredTasks = tasks.filter(t => {
    if (filterType === "active") return !t.completed;
    if (filterType === "completed") return t.completed;
    return true;
  });

  // Organize timetables by day of week
  const weeklyTimetable: Record<string, Array<{ task: ScheduledTask; entry: TimetableEntry }>> = {};
  daysOfWeek.forEach(day => { weeklyTimetable[day] = []; });

  tasks.forEach(task => {
    if (task.completed) return; // Don't show completed items in the active timetable
    task.timetableEntries.forEach(entry => {
      // Clean target day (capitalized, matches a dayOfWeek or can be generalized)
      const targetDay = daysOfWeek.find(d => d.toLowerCase() === entry.day.toLowerCase()) || "Monday";
      weeklyTimetable[targetDay].push({ task, entry });
    });
  });

  // Calculate upcoming deadline indicators
  const getDeadlineDaysLeft = (targetDate: string) => {
    const diff = new Date(targetDate).getTime() - new Date().getTime();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return days;
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8" id="scheduler-tab-section">
      {/* Schedule Form */}
      <div className="xl:col-span-4 space-y-6">
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-[#E5E2D9]">
          <div className="flex items-center space-x-2 mb-6">
            <Sparkles className="w-5 h-5 text-[#8A9A5B]" />
            <h2 className="text-xl font-serif font-bold italic text-[#5A5A40]">Schedule Study Task</h2>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#8A8A70] uppercase tracking-wider mb-1">
                Module Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Advanced Mathematics"
                value={moduleName}
                onChange={(e) => setModuleName(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#FDFCF8] border border-[#E5E2D9] rounded-xl text-sm text-[#5A5A40] placeholder-[#8A8A70] focus:outline-hidden focus:ring-2 focus:ring-[#8A9A5B]/20 focus:border-[#8A9A5B] transition-all font-sans"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#8A8A70] uppercase tracking-wider mb-1">
                Task Category
              </label>
              <select
                value={taskType}
                onChange={(e) => setTaskType(e.target.value as TaskType)}
                className="w-full px-4 py-2.5 bg-[#FDFCF8] border border-[#E5E2D9] rounded-xl text-sm text-[#5A5A40] focus:outline-hidden focus:ring-2 focus:ring-[#8A9A5B]/20 focus:border-[#8A9A5B] transition-all"
              >
                <option value="assignment">Assignment / Homework</option>
                <option value="project">Course Project Brief</option>
                <option value="revision">Module Revision</option>
                <option value="exam_prep">Exam Preparation</option>
                <option value="lab">Lab Report Review</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#8A8A70] uppercase tracking-wider mb-1">
                  Deadline Date
                </label>
                <input
                  type="date"
                  required
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#FDFCF8] border border-[#E5E2D9] rounded-xl text-sm text-[#5A5A40] focus:outline-hidden focus:ring-2 focus:ring-[#8A9A5B]/20 focus:border-[#8A9A5B] transition-all font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#8A8A70] uppercase tracking-wider mb-1">
                  Effort (Hours)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={60}
                  value={estimatedHours}
                  onChange={(e) => setEstimatedHours(parseInt(e.target.value) || 0)}
                  className="w-full px-4 py-2.5 bg-[#FDFCF8] border border-[#E5E2D9] rounded-xl text-sm text-[#5A5A40] focus:outline-hidden focus:ring-2 focus:ring-[#8A9A5B]/20 focus:border-[#8A9A5B] transition-all font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#8A8A70] uppercase tracking-wider mb-1">
                Additional Notes
              </label>
              <textarea
                rows={3}
                placeholder="Optional study notes, syllabus pages, chapters..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#FDFCF8] border border-[#E5E2D9] rounded-xl text-sm text-[#5A5A40] placeholder-[#8A8A70] focus:outline-hidden focus:ring-2 focus:ring-[#8A9A5B]/20 focus:border-[#8A9A5B] transition-all resize-none font-sans"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#8A9A5B] hover:bg-[#5A6A3B] text-white rounded-xl text-sm font-semibold transition-all shadow-xs flex items-center justify-center space-x-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating Study Timetable...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Auto-Schedule Study Plan</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Urgency List */}
        {tasks.some(t => !t.completed) && (
          <div className="bg-white rounded-2xl p-6 shadow-xs border border-[#E5E2D9]">
            <h3 className="text-sm font-bold text-[#5A5A40] mb-4 flex items-center">
              <span className="w-2 h-2 bg-[#8A9A5B] rounded-full mr-2"></span>
              Upcoming Deadlines
            </h3>
            <div className="space-y-3">
              {tasks
                .filter(t => !t.completed)
                .sort((a,b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
                .slice(0,3)
                .map(t => {
                  const daysLeft = getDeadlineDaysLeft(t.deadline);
                  const isOverdue = daysLeft < 0;
                  const isUrgent = daysLeft >= 0 && daysLeft <= 3;
                  
                  return (
                    <div 
                      key={t.id}
                      className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                        isOverdue 
                          ? 'bg-rose-50/60 border-rose-100 text-rose-800' 
                          : isUrgent 
                            ? 'bg-amber-50/60 border-amber-100 text-amber-800' 
                            : 'bg-[#F7F6F2] border-[#E5E2D9] text-[#5A5A40]'
                      }`}
                    >
                      <div>
                        <p className="font-semibold">{t.moduleName}</p>
                        <p className="text-[10px] text-[#8A8A70] mt-0.5 capitalize">{t.taskType}</p>
                      </div>
                      <div className="text-right font-mono font-semibold">
                        {isOverdue ? (
                          <span className="text-rose-600">Overdue</span>
                        ) : isUrgent ? (
                          <span className="text-amber-600">{daysLeft} days left!</span>
                        ) : (
                          <span className="text-[#5A6A3B]">{daysLeft} days left</span>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </div>

      {/* Grid Timetable & Active List */}
      <div className="xl:col-span-8 space-y-8">
        {/* Active Grid Timetable */}
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-[#E5E2D9]">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-2">
              <Calendar className="w-5 h-5 text-[#8A9A5B]" />
              <h2 className="text-xl font-serif font-bold italic text-[#5A5A40]">Student Study Timetable</h2>
            </div>
            <span className="text-xs font-mono text-[#5A6A3B] bg-[#F2F0E9] border border-[#E2E8D5] px-2 py-1 rounded">Active Slots</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
            {daysOfWeek.map(day => {
              const entries = weeklyTimetable[day];
              return (
                <div key={day} className="bg-[#F7F6F2] rounded-xl p-3 border border-[#E5E2D9] min-h-[140px] flex flex-col">
                  <span className="text-[11px] font-bold text-[#8A8A70] uppercase tracking-wider mb-2 block">{day.slice(0,3)}</span>
                  <div className="space-y-2 flex-1">
                    {entries.length === 0 ? (
                      <div className="h-full flex items-center justify-center">
                        <span className="text-[10px] text-[#8A8A70]/60 italic">No classes</span>
                      </div>
                    ) : (
                      entries.map(({ task, entry }, idx) => {
                        const style = taskTypeColors[task.taskType];
                        return (
                          <div 
                            key={`${task.id}-${idx}`}
                            className={`${style.bg} ${style.border} ${style.text} p-2 rounded-lg border text-left text-[11px] font-medium flex flex-col space-y-1`}
                          >
                            <span className="font-semibold truncate">{task.moduleName}</span>
                            <div className="flex items-center justify-between text-[9px] text-[#8A8A70] font-mono mt-1">
                              <span className="flex items-center"><Clock className="w-2.5 h-2.5 mr-0.5 text-[#8A9A5B]" />{entry.startTime}</span>
                              <span>{entry.hours}h</span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Tasks List */}
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-[#E5E2D9]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <h3 className="text-lg font-serif font-bold italic text-[#5A5A40]">Comprehensive Revision Tasks</h3>
            
            <div className="flex items-center space-x-2">
              <ListFilter className="w-4 h-4 text-[#8A8A70]" />
              <div className="bg-[#F2F0E9] p-1 rounded-lg flex space-x-1 border border-[#E5E2D9]">
                {(['all', 'active', 'completed'] as const).map(f => (
                  <button
                    key={f}
                    onClick={() => setFilterType(f)}
                    className={`px-3 py-1 text-xs font-semibold rounded-md capitalize transition-all cursor-pointer ${
                      filterType === f 
                        ? 'bg-[#8A9A5B] text-white shadow-xs' 
                        : 'text-[#8A8A70] hover:text-[#5A6A3B]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-[#E5E2D9] rounded-xl bg-[#FDFCF8]">
              <CheckSquare className="w-10 h-10 text-[#8A8A70]/40 mx-auto mb-3" />
              <p className="text-sm font-medium text-[#8A8A70]">No matching study tasks found</p>
              <p className="text-xs text-[#8A8A70]/75 mt-1">Schedule your tasks above or extract steps from your resources.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTasks.map(t => {
                const colors = taskTypeColors[t.taskType];
                return (
                  <motion.div 
                    key={t.id}
                    layout
                    className={`border border-[#E5E2D9] rounded-xl p-4 transition-all ${
                      t.completed ? 'bg-[#F2F0E9]/50 opacity-70' : 'bg-[#FFFBF5] hover:border-[#8A9A5B]'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start space-x-3">
                        <button
                          onClick={() => onToggleTask(t.id)}
                          className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center transition-all cursor-pointer ${
                            t.completed 
                              ? 'bg-[#8A9A5B] border-[#8A9A5B] text-white' 
                              : 'border-[#C5C2B9] hover:border-[#8A9A5B] bg-white'
                          }`}
                        >
                          {t.completed && <Check className="w-3.5 h-3.5" />}
                        </button>
                        <div>
                          <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                            <h4 className={`text-sm font-semibold ${t.completed ? 'text-[#8A8A70] line-through' : 'text-[#5A5A40]'}`}>
                              {t.moduleName}
                            </h4>
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md capitalize border ${colors.text} ${colors.bg}`}>
                              {t.taskType.replace('_', ' ')}
                            </span>
                            {t.priority === 'high' && (
                              <span className="text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded-md uppercase tracking-wider">
                                Urgent
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#8A8A70] mt-1 leading-relaxed">
                            {t.notes}
                          </p>
                          <div className="flex items-center space-x-4 text-[11px] text-[#8A8A70] mt-2 font-mono">
                            <span>Deadline: {t.deadline}</span>
                            <span>•</span>
                            <span>Effort: {t.estimatedHours} Hours</span>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => onRemoveTask(t.id)}
                        className="p-1 text-[#8A8A70] hover:text-amber-800 rounded-md transition-colors cursor-pointer"
                        title="Delete schedule"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Schedule Sessions breakdown inside each task details */}
                    {!t.completed && t.timetableEntries && t.timetableEntries.length > 0 && (
                      <div className="mt-4 border-t border-[#E5E2D9] pt-3">
                        <span className="text-[10px] font-bold text-[#8A8A70] uppercase tracking-wider block mb-2">Allocated Session Blocks</span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {t.timetableEntries.map((entry, eIdx) => (
                            <div key={eIdx} className="bg-[#F2F0E9] p-2 rounded-lg border border-[#E5E2D9] flex items-center justify-between text-[11px] font-medium text-[#5A5A40]">
                              <span className="truncate">{entry.day}</span>
                              <span className="text-[#8A8A70] font-mono text-[10px]">{entry.startTime} ({entry.hours}h)</span>
                            </div>
                          ))}
                        </div>
                      </div>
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
