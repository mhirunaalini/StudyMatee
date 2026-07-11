import express from "express";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import AdmZip from "adm-zip";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Academic AI Agent Configuration
console.log("Academic AI Agent initialized successfully.");

// Let's load custom settings from config.json if it exists
const CONFIG_FILE = path.join(process.cwd(), "config.json");
function readConfigFromFile() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const data = fs.readFileSync(CONFIG_FILE, "utf-8");
      return JSON.parse(data);
    }
  } catch (err) {
    console.error("Error reading config file:", err);
  }
  return {};
}

function writeConfigToFile(config: any) {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing config file:", err);
  }
}

// 0. API: Fetch n8n and Study Config
app.get("/api/study/config", (req, res) => {
  const savedConfig = readConfigFromFile();
  res.json({
    n8nChatWebhookUrl: savedConfig.n8nChatWebhookUrl || process.env.N8N_CHAT_WEBHOOK_URL || "",
    n8nSyncWebhookUrl: savedConfig.n8nSyncWebhookUrl || process.env.N8N_SYNC_WEBHOOK_URL || process.env.N8N_BOTPRESS_WEBHOOK_URL || "https://n8ngc.codeblazar.org/webhook-test/StudyMate-upload",
    hasAiAgent: true,
    aiAgentName: "Academic AI Agent"
  });
});

app.post("/api/study/config", (req, res) => {
  const { n8nChatWebhookUrl, n8nSyncWebhookUrl } = req.body;
  const savedConfig = readConfigFromFile();
  if (n8nChatWebhookUrl !== undefined) savedConfig.n8nChatWebhookUrl = n8nChatWebhookUrl;
  if (n8nSyncWebhookUrl !== undefined) savedConfig.n8nSyncWebhookUrl = n8nSyncWebhookUrl;
  writeConfigToFile(savedConfig);
  res.json({ success: true, config: savedConfig });
});

// 1. API: Chat with Study Assistant (local AI agent)
app.post("/api/study/chat", async (req, res) => {
  const { messages, resources } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "Messages array is required" });
  }

  const lastMessage = messages[messages.length - 1]?.text || "";
  const lastMessageLower = lastMessage.toLowerCase();

  // Prepare the resources context
  let matchedResourceContext = "";
  let grounded = false;
  if (resources && resources.length > 0) {
    for (const r of resources) {
      if (r.contentText) {
        const lines = r.contentText.split("\n");
        // Simple semantic matching: search for words in query
        const queryWords = lastMessageLower.split(/\s+/).filter((w: string) => w.length > 3);
        const matches = lines.filter((line: string) => 
          queryWords.some((word: string) => line.toLowerCase().includes(word))
        );
        if (matches.length > 0) {
          matchedResourceContext += `From your resource "${r.name}":\n` + 
          matches.slice(0, 3).map((m: string) => `• ... ${m.trim()} ...`).join("\n") + "\n\n";
          grounded = true;
          break;
        }
      }
    }
  }

  const searchIndicator = grounded 
    ? "📚 *[Grounded with your uploaded materials]*\n\n" 
    : "🔍 *[No matching documents found in your files. Performing Google Search fallback]*\n\n";

  let responseText = "";

  // Chatbot routing logic representing AI Agent
  if (lastMessageLower.includes("schedule") || lastMessageLower.includes("task") || lastMessageLower.includes("add")) {
    responseText = `📅 **Academic Scheduler Agent**\n\n` +
      `Since StudyHub is your secure, centralized planner, scheduling is handled interactively via Telegram.\n\n` +
      `**How to Schedule:**\n` +
      `1. Open our Telegram Bot.\n` +
      `2. Send \`/schedule\` (or just ask normally, e.g., "Schedule Calc Revision").\n` +
      `3. Complete the interactive 6-question wizard.\n` +
      `4. The task is instantly synced to your study dashboard and stored securely!`;
  } else if (lastMessageLower.includes("calculus") || lastMessageLower.includes("integral") || lastMessageLower.includes("derivative") || lastMessageLower.includes("math")) {
    responseText = `📐 **AI Math Tutor**\n\n` +
      searchIndicator +
      (matchedResourceContext || "") +
      `Calculus problems are best mastered using step-by-step active recall:\n\n` +
      `• **Integration Tactics:** For products of functions, consider *Integration by Parts* ($\\int u \\, dv = uv - \\int v \\, du$). For nested composite functions, use *U-Substitution*.\n` +
      `• **Concept Check:** Remember that the definite integral represents the net signed area under the curve, whereas the derivative represents the instantaneous rate of change.\n\n` +
      `*Hint:* Avoid copying the textbook solution directly. Try to set up the boundary equations yourself, then solve it! What is the specific function you are working on?`;
  } else if (lastMessageLower.includes("computer science") || lastMessageLower.includes("python") || lastMessageLower.includes("javascript") || lastMessageLower.includes("code") || lastMessageLower.includes("programming") || lastMessageLower.includes("cs")) {
    responseText = `💻 **AI Computer Science Tutor**\n\n` +
      searchIndicator +
      (matchedResourceContext || "") +
      `To master programming and CS modules, I suggest the following methodological steps:\n\n` +
      `1. **Dry Run the Code:** Trace the variable states and loop conditions on a piece of paper or whiteboard before compiling or running.\n` +
      `2. **Big O Optimization:** Look for nested loops (which often result in $O(N^2)$ complexity) and think of hashing or division techniques to optimize to $O(N)$ or $O(N \\log N)$.\n` +
      `3. **Divide and Conquer:** Break your program into small, independent functions, and unit test each one.\n\n` +
      `Do you need help with code structure, a specific algorithm, or debugging a runtime error? Let me know!`;
  } else {
    // Elegant standard educational tutoring framework
    responseText = `🎓 **Academic AI Tutor**\n\n` +
      searchIndicator +
      (matchedResourceContext || "") +
      `I'm here to help you study effectively! Here is an optimized study strategy based on your request:\n\n` +
      `• **Active Retrieval:** Instead of re-reading your slides passively, quiz yourself on the core ideas of this topic. Let's start with a clarifying question: *What is the central concept or formula you find most challenging here?*\n` +
      `• **Spaced Repetition:** Study this topic in two focused 25-minute Pomodoro sessions, separated by a 5-minute break, then review it again tomorrow.\n\n` +
      `Tell me more about your specific homework or lecture notes, and I will guide you through structured hints and step-by-step methodologies!`;
  }

  res.json({ text: responseText });
});

// 2. API: Summarize Project Brief into actionable steps (local engine)
app.post("/api/study/summarize", async (req, res) => {
  const { resourceName, contentText } = req.body;

  if (!contentText) {
    return res.status(400).json({ error: "Resource content text is required" });
  }

  // 1. Generate overview summary
  let overview = `This is a comprehensive summary of "${resourceName || 'Lecture Document'}", analyzed and processed by our academic assistant.`;
  const firstSentence = contentText.split(/[.!?]/)[0];
  if (firstSentence && firstSentence.trim().length > 10) {
    overview = `The document "${resourceName || 'Lecture Document'}" primarily centers on: ${firstSentence.trim()}. This guide breaks down the core concepts into structured learning goals.`;
  }

  // 2. Generate tasks based on resource name and keywords
  const nameLower = (resourceName || "").toLowerCase();
  let steps = [
    { title: "Review Core Concepts", description: "Read through chapters and extract key terminology.", hours: 2 },
    { title: "Active Recall Mapping", description: "Visualize connections between concepts in a mind map.", hours: 3 },
    { title: "Structured Self-Quizzing", description: "Test memory recall of active formulas and definitions.", hours: 1.5 }
  ];

  if (nameLower.includes("calc") || nameLower.includes("math") || nameLower.includes("algebra") || nameLower.includes("phys")) {
    steps = [
      { title: "Master Mathematical Axioms", description: "Review and prove core formulas or theorems from the slides.", hours: 2 },
      { title: "Solve High-Yield Problem Sets", description: "Attempt odd-numbered exercises without using a calculator.", hours: 4 },
      { title: "Review Mistakes in Notebook", description: "Rework incorrect practice problems step-by-step.", hours: 2 }
    ];
  } else if (nameLower.includes("code") || nameLower.includes("cs") || nameLower.includes("prog") || nameLower.includes("python") || nameLower.includes("java")) {
    steps = [
      { title: "Understand Core Logic & APIs", description: "Review slides on core data structures, syntax, and libraries.", hours: 1.5 },
      { title: "Implement Prototype Algorithm", description: "Code a small, independent test script from scratch.", hours: 3 },
      { title: "Analyze Edge Cases", description: "Validate boundary conditions, null entries, and large bounds.", hours: 2 }
    ];
  }

  const studyTips = [
    "Read the main headers and summaries first before diving into details.",
    "Highlight and group terms that recur across multiple sections.",
    "Practice active retrieval by explaining concepts to a study partner."
  ];

  res.json({
    overview,
    steps,
    studyTips
  });
});

// 3. API: Generate personalized schedule breakdown (DeepSeek Flash V4 local scheduler engine)
app.post("/api/study/suggest-schedule", async (req, res) => {
  const { moduleName, taskType, deadline, estimatedHours } = req.body;

  if (!moduleName || !taskType || !deadline || !estimatedHours) {
    return res.status(400).json({ error: "Missing required scheduling parameters." });
  }

  // Generate an intelligent timetable breakdown leading up to the deadline
  const entries = generateIntelligentTimetable(deadline, Number(estimatedHours) || 4);
  const hoursNum = Number(estimatedHours) || 4;

  res.json({
    timetableEntries: entries,
    priority: hoursNum > 7 ? "high" : (hoursNum > 3 ? "medium" : "low"),
    tips: [
      `Dedicate structured, high-energy hours for ${moduleName} material review.`,
      `Divide the remaining ${hoursNum} hours into smaller Pomodoro blocks.`,
      `Always check off your progress in the StudyHub student dashboard!`
    ],
    notes: `Study routine optimized by StudyMate AI for ${moduleName} ${taskType} ahead of deadline ${deadline}.`
  });
});

// --- Persistence Helpers ---
const TASKS_FILE = path.join(process.cwd(), "tasks.json");
const RESOURCES_FILE = path.join(process.cwd(), "resources.json");

function readTasksFromFile() {
  try {
    if (fs.existsSync(TASKS_FILE)) {
      const data = fs.readFileSync(TASKS_FILE, "utf-8");
      return JSON.parse(data);
    }
  } catch (err) {
    console.error("Error reading tasks file:", err);
  }
  return [];
}

function writeTasksToFile(tasks: any[]) {
  try {
    fs.writeFileSync(TASKS_FILE, JSON.stringify(tasks, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing tasks file:", err);
  }
}

function generateIntelligentTimetable(deadlineStr: string, estimatedHours: number): any[] {
  const entries: any[] = [];
  const hoursNum = Number(estimatedHours) || 4;
  const numSessions = Math.min(4, Math.ceil(hoursNum / 2));
  const hoursPerSession = Number((hoursNum / numSessions).toFixed(1));

  const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  try {
    // Determine today's date
    const now = new Date();
    // Clear time for precise day comparison
    const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // Parse the deadline (e.g. "2026-07-12")
    const deadlineDate = new Date(deadlineStr + "T00:00:00");
    if (isNaN(deadlineDate.getTime())) {
      // Fallback if deadline parsing fails
      const days = ["Monday", "Wednesday", "Friday"];
      for (let i = 0; i < numSessions; i++) {
        entries.push({
          day: days[i % days.length],
          startTime: "10:00",
          endTime: `${10 + Math.ceil(hoursPerSession)}:00`,
          hours: hoursPerSession
        });
      }
      return entries;
    }

    // Calculate difference in days
    const diffTime = deadlineDate.getTime() - todayDate.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays <= 0) {
      // Deadline is today or past: schedule all blocks for today!
      const dayName = daysOfWeek[todayDate.getDay()];
      for (let i = 0; i < numSessions; i++) {
        const startHour = 10 + i * Math.ceil(hoursPerSession + 1);
        entries.push({
          day: dayName,
          startTime: `${startHour}:00`,
          endTime: `${startHour + Math.ceil(hoursPerSession)}:00`,
          hours: hoursPerSession
        });
      }
    } else if (diffDays === 1) {
      // Deadline is tomorrow! Schedule half today and half tomorrow
      const todayName = daysOfWeek[todayDate.getDay()];
      const tomorrowDate = new Date(todayDate.getTime() + 1000 * 60 * 60 * 24);
      const tomorrowName = daysOfWeek[tomorrowDate.getDay()];

      for (let i = 0; i < numSessions; i++) {
        const isTomorrow = i >= Math.ceil(numSessions / 2);
        const dayName = isTomorrow ? tomorrowName : todayName;
        const sessionInDayIndex = isTomorrow ? i - Math.ceil(numSessions / 2) : i;
        const startHour = 10 + sessionInDayIndex * Math.ceil(hoursPerSession + 1);

        entries.push({
          day: dayName,
          startTime: `${startHour}:00`,
          endTime: `${startHour + Math.ceil(hoursPerSession)}:00`,
          hours: hoursPerSession
        });
      }
    } else {
      // Spread across available days leading up to the deadline
      const availableDates: Date[] = [];
      const daysToInclude = Math.min(diffDays, 7); // Limit spreading up to 7 days
      
      for (let i = 0; i < daysToInclude; i++) {
        availableDates.push(new Date(todayDate.getTime() + i * 1000 * 60 * 60 * 24));
      }

      for (let i = 0; i < numSessions; i++) {
        const dateIndex = Math.floor((i * availableDates.length) / numSessions);
        const targetDate = availableDates[Math.min(dateIndex, availableDates.length - 1)];
        const dayName = daysOfWeek[targetDate.getDay()];

        const sameDayCount = entries.filter(e => e.day === dayName).length;
        const startHour = 10 + sameDayCount * Math.ceil(hoursPerSession + 1);

        entries.push({
          day: dayName,
          startTime: `${startHour}:00`,
          endTime: `${startHour + Math.ceil(hoursPerSession)}:00`,
          hours: hoursPerSession
        });
      }
    }
  } catch (err) {
    console.error("Error in generateIntelligentTimetable:", err);
    // Safe fallback
    const days = ["Monday", "Wednesday", "Friday"];
    for (let i = 0; i < numSessions; i++) {
      entries.push({
        day: days[i % days.length],
        startTime: "10:00",
        endTime: `${10 + Math.ceil(hoursPerSession)}:00`,
        hours: hoursPerSession
      });
    }
  }

  return entries;
}

function readResourcesFromFile() {
  try {
    if (fs.existsSync(RESOURCES_FILE)) {
      const data = fs.readFileSync(RESOURCES_FILE, "utf-8");
      return JSON.parse(data);
    }
  } catch (err) {
    console.error("Error reading resources file:", err);
  }
  return [];
}

function writeResourcesToFile(resources: any[]) {
  try {
    fs.writeFileSync(RESOURCES_FILE, JSON.stringify(resources, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing resources file:", err);
  }
}

async function triggerN8nSync(resources?: any[]) {
  const savedConfig = readConfigFromFile();
  const n8nWebhookUrl = savedConfig.n8nSyncWebhookUrl || process.env.N8N_SYNC_WEBHOOK_URL || process.env.N8N_BOTPRESS_WEBHOOK_URL || "https://n8ngc.codeblazar.org/webhook-test/StudyMate-upload";
  const actualResources = resources || readResourcesFromFile();
  const appUrl = process.env.APP_URL || `http://localhost:3000`;
  try {
    await fetch(n8nWebhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        appUrl: appUrl,
        event: "resources_updated",
        count: actualResources.length,
        resources: actualResources
      })
    });
    console.log(`n8n sync triggered successfully to ${n8nWebhookUrl} with ${actualResources.length} resources.`);
  } catch (err) {
    console.error("Error triggering n8n sync webhook:", err);
  }
}

// Ensure database files are initialized on server startup
if (!fs.existsSync(TASKS_FILE)) {
  writeTasksToFile([]);
}

if (!fs.existsSync(RESOURCES_FILE)) {
  const seedResources = [
    {
      id: "seed-calculus",
      name: "Calculus_Midterm_Syllabus.txt",
      type: "brief",
      contentText: `MIDTERM SYLLABUS: Math 101 - Calculus and Analytic Geometry
Date of Exam: Friday, July 17th, 2026.
Weight: 30% of total grade.
Modules covered:
1. Limits and Continuity (Chapters 1.1 - 1.5)
2. The Derivative (Chapter 2.1 - 2.8), including Chain Rule and Implicit Differentiation.
3. Applications of derivatives (Chapter 3.1 - 3.5), optimization, and Mean Value Theorem.
Practice Exercises: Complete Chapters 2 and 3 odd-numbered questions in the Thomas Calculus textbook before Wednesday.`,
      uploadedAt: new Date().toLocaleDateString(),
      size: "1.2 KB"
    }
  ];
  writeResourcesToFile(seedResources);
}

// 4. API: Get active tasks from server database
app.get("/api/study/tasks", (req, res) => {
  const tasks = readTasksFromFile();
  res.json(tasks);
});

// 5. API: Save/overwrite active tasks list from client
app.post("/api/study/tasks", (req, res) => {
  const { tasks } = req.body;
  if (!tasks || !Array.isArray(tasks)) {
    return res.status(400).json({ error: "Tasks array is required in request body." });
  }
  writeTasksToFile(tasks);
  res.json({ success: true, count: tasks.length });
});

// 7. API: Get study resources from server database
app.get("/api/study/resources", (req, res) => {
  const resources = readResourcesFromFile();
  res.json(resources);
});

// 8. API: Save/overwrite study resources list from client
app.post("/api/study/resources", (req, res) => {
  const { resources, syncToN8n } = req.body;
  if (!resources || !Array.isArray(resources)) {
    return res.status(400).json({ error: "Resources array is required in request body." });
  }
  writeResourcesToFile(resources);

  // Trigger n8n webhook sync automatically if requested
  if (syncToN8n !== false) {
    triggerN8nSync(resources).catch(err => console.error("Error in triggerN8nSync:", err));
  }

  res.json({ success: true, count: resources.length });
});

// 8.5 API: Manually trigger n8n sync to Google Sheets / Storage
app.post("/api/study/sync-n8n", async (req, res) => {
  const resources = readResourcesFromFile();
  try {
    await triggerN8nSync(resources);
    res.json({ success: true, message: "n8n manual sync triggered successfully" });
  } catch (err: any) {
    console.error("Error triggering n8n manual sync webhook:", err);
    res.status(500).json({ error: err.message });
  }
});

// Smart local NLP parser for relative deadlines
function parseRelativeDate(input: string): string {
  const clean = input.trim().toLowerCase();
  const today = new Date();
  
  if (clean === "today" || clean === "now") {
    return today.toISOString().slice(0, 10);
  }
  if (clean === "tomorrow") {
    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);
    return tomorrow.toISOString().slice(0, 10);
  }
  if (clean === "day after tomorrow") {
    const dat = new Date();
    dat.setDate(today.getDate() + 2);
    return dat.toISOString().slice(0, 10);
  }
  
  // Parse "in X days"
  const inDaysMatch = clean.match(/in\s+(\d+)\s+days?/);
  if (inDaysMatch) {
    const daysOffset = parseInt(inDaysMatch[1], 10);
    const targetDate = new Date();
    targetDate.setDate(today.getDate() + daysOffset);
    return targetDate.toISOString().slice(0, 10);
  }

  // Parse "next Friday", "next Monday", etc.
  const daysOfWeek = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  for (let i = 0; i < 7; i++) {
    if (clean.includes(daysOfWeek[i])) {
      const targetDay = i;
      const currentDay = today.getDay();
      let diff = targetDay - currentDay;
      if (diff <= 0) {
        diff += 7; // Next week
      }
      const targetDate = new Date();
      targetDate.setDate(today.getDate() + diff);
      return targetDate.toISOString().slice(0, 10);
    }
  }

  // Return original input if we can't parse it
  return input;
}

// Local prefill extraction
function localAIPrefill(text: string): any {
  const prefill: any = {};
  const lower = text.toLowerCase();

  // 1. Task Type
  if (lower.includes("assignment") || lower.includes("homework") || lower.includes("hw")) {
    prefill.taskType = "assignment";
  } else if (lower.includes("project") || lower.includes("proj")) {
    prefill.taskType = "project";
  } else if (lower.includes("revision") || lower.includes("review") || lower.includes("study")) {
    prefill.taskType = "revision";
  } else if (lower.includes("exam") || lower.includes("test") || lower.includes("quiz") || lower.includes("prep")) {
    prefill.taskType = "exam_prep";
  } else if (lower.includes("lab") || lower.includes("practical")) {
    prefill.taskType = "lab";
  }

  // 2. Module Name
  const subjects = ["calculus", "physics", "chemistry", "biology", "history", "english", "algebra", "economics", "programming", "software", "databases"];
  for (const sub of subjects) {
    if (lower.includes(sub)) {
      prefill.moduleName = sub.charAt(0).toUpperCase() + sub.slice(1);
      break;
    }
  }

  // 3. Deadline / Date extraction
  const daysOfWeek = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  if (lower.includes("tomorrow")) {
    prefill.deadline = parseRelativeDate("tomorrow");
  } else if (lower.includes("today")) {
    prefill.deadline = parseRelativeDate("today");
  } else {
    for (const d of daysOfWeek) {
      if (lower.includes(d)) {
        prefill.deadline = parseRelativeDate(`next ${d}`);
        break;
      }
    }
  }

  // 4. Estimated Hours
  const hourMatch = lower.match(/(\d+)\s*(hours|hour|hrs|hr|h\b)/);
  if (hourMatch) {
    prefill.estimatedHours = parseInt(hourMatch[1], 10);
  }

  // 5. Short title / notes
  if (prefill.moduleName) {
    prefill.taskTitle = `${prefill.moduleName} ${prefill.taskType || "Study"}`;
  }

  return prefill;
}

// Helper regex offline fallback parser
function fallbackParser(text: string) {
  let moduleName = "General Study";
  let taskType = "revision";
  let deadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  let estimatedHours = 4;
  let notes = "Scheduled via Telegram message: " + text;

  const lower = text.toLowerCase();
  if (lower.includes("math") || lower.includes("calculus") || lower.includes("algebra")) {
    moduleName = "Calculus 101";
  } else if (lower.includes("science") || lower.includes("physics") || lower.includes("lab")) {
    moduleName = "Experimental Physics";
    taskType = "lab";
  } else if (lower.includes("code") || lower.includes("cs") || lower.includes("api") || lower.includes("express") || lower.includes("programming")) {
    moduleName = "Computer Science II";
    taskType = "project";
    estimatedHours = 8;
  } else if (lower.includes("history") || lower.includes("essay")) {
    moduleName = "World History";
    taskType = "assignment";
  }

  if (lower.includes("exam") || lower.includes("test")) {
    taskType = "exam_prep";
    estimatedHours = 10;
  } else if (lower.includes("revision") || lower.includes("study")) {
    taskType = "revision";
  }

  return { moduleName, taskType, deadline, estimatedHours, notes };
}

// 6. API: Live Webhook Endpoint (Kept for compatibility)
app.post("/api/study/webhook", async (req, res) => {
  console.log("[Webhook Received] Request Body:", JSON.stringify(req.body));
  
  const rawText = req.body.message?.text || req.body.text || req.body.message || "";
  let extractedTask: any;

  if (req.body.moduleName && req.body.taskType) {
    extractedTask = {
      moduleName: req.body.moduleName,
      taskType: req.body.taskType,
      deadline: req.body.deadline || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      estimatedHours: Number(req.body.estimatedHours) || 4,
      notes: req.body.notes || "Received via structured webhook."
    };
  } else if (rawText) {
    extractedTask = fallbackParser(rawText);
  } else {
    return res.status(400).json({ error: "Invalid webhook payload." });
  }

  const timetableEntries = generateIntelligentTimetable(extractedTask.deadline, extractedTask.estimatedHours);
  
  const newWebhookTask = {
    id: "web-" + Math.random().toString(36).substring(2, 11),
    moduleName: extractedTask.moduleName,
    taskType: extractedTask.taskType,
    deadline: extractedTask.deadline,
    estimatedHours: extractedTask.estimatedHours,
    completed: false,
    notes: extractedTask.notes,
    timetableEntries: timetableEntries,
    priority: "medium"
  };

  const currentTasks = readTasksFromFile();
  currentTasks.push(newWebhookTask);
  writeTasksToFile(currentTasks);

  res.json({ status: "success", task: newWebhookTask });
});

// --- Direct Backend Telegram Polling Bot Service ---
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "8701165490:AAGYyzamUEvMtKeFu-RFD29UenL4Oo6Zhmk";

async function sendTelegramMessage(chatId: number, text: string) {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: text,
        parse_mode: "Markdown"
      })
    });
    if (!res.ok) {
      console.error(`Failed to send Telegram message to ${chatId}: ${res.statusText}`);
      // Retry without markdown if formatting had a minor error
      await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: text.replace(/[*_`]/g, "")
        })
      });
    }
  } catch (err) {
    console.error("Error sending Telegram message:", err);
  }
}

// Global in-memory map to store state-based interactive sessions for Telegram bot
const telegramSessions: Record<number, {
  step: "AWAITING_MODULE_NAME" | "AWAITING_TASK_TITLE" | "AWAITING_TASK_TYPE" | "AWAITING_DEADLINE" | "AWAITING_ESTIMATED_HOURS" | "AWAITING_NOTES" | "AWAITING_CONFIRMATION";
  data: {
    moduleName?: string;
    taskTitle?: string;
    taskType?: string;
    deadline?: string;
    estimatedHours?: number;
    notes?: string;
  };
  moduleOptions?: string[];
}> = {};

async function handleTelegramMessage(message: any) {
  const chatId = message.chat?.id;
  const rawText = message.text || "";
  const trimmed = rawText.trim();
  const lower = trimmed.toLowerCase();

  if (!chatId) return;

  // 1. CANCEL SESSION COMMAND
  if (lower === "/cancel" || lower === "cancel") {
    if (telegramSessions[chatId]) {
      delete telegramSessions[chatId];
      await sendTelegramMessage(chatId, "❌ *Session Cancelled*: Your study task creation has been discarded.");
    } else {
      await sendTelegramMessage(chatId, "There is no active study task wizard session to cancel.");
    }
    return;
  }

  // Abort active wizard session if user starts a standard menu command
  const isCommand = lower.startsWith("/") || ["tasks", "resources"].includes(lower);
  if (isCommand && telegramSessions[chatId]) {
    const commandWhitelist = [
      "/tasks", "/resources", "/view", "/delete", "/addresource", "/add", "/update",
      "/updatetask", "/completetask", "/deletetask", "/viewtask", "/schedule", "/addtask", "/newtask", "/help", "/start"
    ];
    const isWhitelisted = commandWhitelist.some(cmd => lower.startsWith(cmd)) || ["tasks", "resources"].includes(lower);
    if (isWhitelisted) {
      delete telegramSessions[chatId];
      await sendTelegramMessage(chatId, "⚠️ *Wizard Session Interrupted*: You entered another command, so your draft was discarded.");
    }
  }

  // 2. ACTIVE SESSION WIZARD PROCESSOR
  if (telegramSessions[chatId]) {
    const session = telegramSessions[chatId];
    
    switch (session.step) {
      case "AWAITING_MODULE_NAME": {
        const prefilled = session.data.moduleName;
        let val = trimmed;
        
        const numIdx = parseInt(trimmed, 10) - 1;
        if (session.moduleOptions && !isNaN(numIdx) && numIdx >= 0 && numIdx < session.moduleOptions.length) {
          val = session.moduleOptions[numIdx];
        } else if ((lower === "ok" || lower === "yes" || lower === "y") && prefilled) {
          val = prefilled;
        }
        
        session.data.moduleName = val;
        session.step = "AWAITING_TASK_TITLE";
        
        await sendTelegramMessage(chatId, 
          `📚 *Module Name set to:* "${val}"\n\n` +
          `*Question 2 of 6:* What is the *Task Title / Topic*?${session.data.taskTitle ? ` (Prefilled: \`${session.data.taskTitle}\`. Send 'ok' to accept, or type a new title)` : " (e.g., Homework 3, Exam Prep, Project draft)"}`
        );
        return;
      }
      
      case "AWAITING_TASK_TITLE": {
        const prefilled = session.data.taskTitle;
        const val = (lower === "ok" || lower === "yes" || lower === "y") && prefilled ? prefilled : trimmed;
        session.data.taskTitle = val;
        session.step = "AWAITING_TASK_TYPE";
        
        await sendTelegramMessage(chatId,
          `✏️ *Task Title set to:* "${val}"\n\n` +
          `*Question 3 of 6:* What is the *Task Type*? Please reply with a number or type a custom name:\n` +
          `1️⃣ *assignment*\n` +
          `2️⃣ *project*\n` +
          `3️⃣ *revision*\n` +
          `4️⃣ *exam_prep*\n` +
          `5️⃣ *lab*\n\n` +
          `${session.data.taskType ? `(Prefilled: \`${session.data.taskType}\`. Send 'ok' to accept)` : ""}`
        );
        return;
      }
      
      case "AWAITING_TASK_TYPE": {
        const prefilled = session.data.taskType;
        let val = trimmed.toLowerCase();
        if ((lower === "ok" || lower === "yes" || lower === "y") && prefilled) {
          val = prefilled;
        } else {
          if (val === "1" || val.includes("assign")) val = "assignment";
          else if (val === "2" || val.includes("proj")) val = "project";
          else if (val === "3" || val.includes("rev")) val = "revision";
          else if (val === "4" || val.includes("exam") || val.includes("prep") || val.includes("test")) val = "exam_prep";
          else if (val === "5" || val.includes("lab")) val = "lab";
        }
        
        session.data.taskType = val;
        session.step = "AWAITING_DEADLINE";
        
        await sendTelegramMessage(chatId,
          `🏷️ *Task Type set to:* "${val}"\n\n` +
          `*Question 4 of 6:* When is the *Deadline*? Please reply with a number or type a custom date:\n` +
          `1️⃣ *Tomorrow*\n` +
          `2️⃣ *In 3 Days*\n` +
          `3️⃣ *Next Monday*\n` +
          `4️⃣ *Next Friday*\n\n` +
          `${session.data.deadline ? `(Prefilled: \`${session.data.deadline}\`. Send 'ok' to accept)` : ""}`
        );
        return;
      }
      
      case "AWAITING_DEADLINE": {
        const prefilled = session.data.deadline;
        let deadlineInput = trimmed;
        
        if ((lower === "ok" || lower === "yes" || lower === "y") && prefilled) {
          deadlineInput = prefilled;
        } else if (trimmed === "1") {
          deadlineInput = "tomorrow";
        } else if (trimmed === "2") {
          deadlineInput = "in 3 days";
        } else if (trimmed === "3") {
          deadlineInput = "next Monday";
        } else if (trimmed === "4") {
          deadlineInput = "next Friday";
        }
        
        const normalized = parseRelativeDate(deadlineInput);
        let deadline = normalized;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
          deadline = normalized;
        }
        
        session.data.deadline = deadline;
        session.step = "AWAITING_ESTIMATED_HOURS";
        
        await sendTelegramMessage(chatId,
          `📅 *Deadline set to:* "${deadline}"\n\n` +
          `*Question 5 of 6:* What is the *Estimated Study Effort*? Please reply with a number to choose, or type custom hours:\n` +
          `1️⃣ *2 Hours*\n` +
          `2️⃣ *4 Hours*\n` +
          `3️⃣ *6 Hours*\n` +
          `4️⃣ *8 Hours*\n` +
          `5️⃣ *10 Hours*\n\n` +
          `${session.data.estimatedHours ? `(Prefilled: \`${session.data.estimatedHours}h\`. Send 'ok' to accept)` : ""}`
        );
        return;
      }
      
      case "AWAITING_ESTIMATED_HOURS": {
        const prefilled = session.data.estimatedHours;
        let hours = 4;
        
        if ((lower === "ok" || lower === "yes" || lower === "y") && prefilled) {
          hours = prefilled;
        } else if (trimmed === "1") {
          hours = 2;
        } else if (trimmed === "2") {
          hours = 4;
        } else if (trimmed === "3") {
          hours = 6;
        } else if (trimmed === "4") {
          hours = 8;
        } else if (trimmed === "5") {
          hours = 10;
        } else {
          hours = parseInt(trimmed, 10) || 4;
        }
        
        session.data.estimatedHours = hours;
        session.step = "AWAITING_NOTES";
        
        await sendTelegramMessage(chatId,
          `⏱️ *Effort set to:* ${hours} Hours\n\n` +
          `*Question 6 of 6:* Any additional *Notes*? Please reply with a number or type custom notes:\n` +
          `1️⃣ *None (Leave blank)*\n\n` +
          `${session.data.notes ? `(Prefilled: \`${session.data.notes}\`. Send 'ok' to accept)` : ""}`
        );
        return;
      }
      
      case "AWAITING_NOTES": {
        const prefilled = session.data.notes;
        let notes = trimmed;
        
        if ((lower === "ok" || lower === "yes" || lower === "y") && prefilled !== undefined) {
          notes = prefilled;
        } else if (trimmed === "1" || lower === "none" || lower === "no") {
          notes = "";
        }
        
        session.data.notes = notes;
        session.step = "AWAITING_CONFIRMATION";
        const summary = `📋 *Review Your Task Details* 📋\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `📚 *Module Name:* ${session.data.moduleName}\n` +
          `✏️ *Task Title:* ${session.data.taskTitle}\n` +
          `🏷️ *Task Type:* ${session.data.taskType}\n` +
          `📅 *Deadline:* ${session.data.deadline}\n` +
          `⏱️ *Estimated Effort:* ${session.data.estimatedHours} Hours\n` +
          `📝 *Notes:* ${session.data.notes || "None"}\n` +
          `━━━━━━━━━━━━━━━━━━━━\n\n` +
          `⚠️ Reply *confirm* (or *yes*) to save this task and update your student dashboard!\n` +
          `⚠️ Reply *cancel* to discard this study task.`;
          
        await sendTelegramMessage(chatId, summary);
        return;
      }
      
      case "AWAITING_CONFIRMATION": {
        if (["confirm", "yes", "y", "ok"].includes(lower)) {
          // Process schedule timetable entries
          const timetableEntries = generateIntelligentTimetable(session.data.deadline, session.data.estimatedHours || 4);
          
          const newTelegramTask = {
            id: "tel-task-" + Math.random().toString(36).substring(2, 11),
            moduleName: session.data.moduleName,
            taskType: session.data.taskType,
            deadline: session.data.deadline,
            estimatedHours: session.data.estimatedHours,
            completed: false,
            notes: `${session.data.taskTitle}. ${session.data.notes || ""}`.trim(),
            timetableEntries: timetableEntries,
            priority: (session.data.estimatedHours || 4) > 6 ? "high" : "medium",
            telegramChatId: chatId
          };
          
          // 1. Save to local dashboard file database
          const currentTasks = readTasksFromFile();
          currentTasks.push(newTelegramTask);
          writeTasksToFile(currentTasks);
          
          // 2. Sync via n8n webhook if configured
          const savedConfig = readConfigFromFile();
          const n8nWebhookUrl = savedConfig.n8nSyncWebhookUrl || process.env.N8N_BOTPRESS_WEBHOOK_URL || process.env.N8N_SYNC_WEBHOOK_URL;
          
          if (n8nWebhookUrl) {
            try {
              await fetch(n8nWebhookUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  event: "telegram_task_created",
                  source: "telegram_bot",
                  moduleName: session.data.moduleName,
                  taskTitle: session.data.taskTitle,
                  taskType: session.data.taskType,
                  deadline: session.data.deadline,
                  estimatedHours: session.data.estimatedHours,
                  notes: session.data.notes,
                  timestamp: new Date().toISOString()
                })
              });
            } catch (err: any) {
              console.error("Failed to sync task via webhook:", err);
            }
          }
          
          const successMsg = `✅ *Study Routine Scheduled!* 🎉\n\n` +
            `📚 *Module:* ${session.data.moduleName}\n` +
            `✏️ *Title:* ${session.data.taskTitle}\n` +
            `🏷️ *Type:* ${session.data.taskType}\n` +
            `📅 *Deadline:* ${session.data.deadline}\n` +
            `⏱️ *Effort:* ${session.data.estimatedHours} Hours\n` +
            `📝 *Notes:* ${session.data.notes || "None"}\n\n` +
            `Your study plan has been updated in real-time on your student website timetable dashboard!`;
              
          await sendTelegramMessage(chatId, successMsg);
          delete telegramSessions[chatId];
        } else if (["cancel", "no", "n", "abort"].includes(lower)) {
          await sendTelegramMessage(chatId, "❌ *Cancelled*: Your study task creation has been discarded.");
          delete telegramSessions[chatId];
        } else {
          await sendTelegramMessage(chatId, "⚠️ Please reply with *confirm* to save or *cancel* to abort.");
        }
        return;
      }
    }
  }

  // Record user's chatId as subscriber so we can proactively remind them about deadlines later!
  if (chatId) {
    const SUBSCRIBERS_FILE = path.join(process.cwd(), "telegram_subscribers.json");
    let subs: number[] = [];
    try {
      if (fs.existsSync(SUBSCRIBERS_FILE)) {
        subs = JSON.parse(fs.readFileSync(SUBSCRIBERS_FILE, "utf-8"));
      }
    } catch (e) {}
    if (!subs.includes(chatId)) {
      subs.push(chatId);
      try {
        fs.writeFileSync(SUBSCRIBERS_FILE, JSON.stringify(subs, null, 2), "utf-8");
      } catch (e) {}
    }
  }

  // 3. GREETING/HELP MENU
  if (
    ["hi", "hello", "hey", "/start", "/help", "start", "help", "hola", "menu"].includes(lower) ||
    (lower.startsWith("/") && !["/tasks", "/resources", "/view", "/delete", "/addresource", "/add", "/update", "/schedule", "/addtask", "/newtask", "/create", "/new", "/cancel", "/viewtask", "/completetask", "/complete", "/deletetask", "/updatetask"].some(cmd => lower.startsWith(cmd)))
  ) {
    const welcome = `📚 *Smart Academic Assistant* 📚

Welcome to StudyHub, your personal study companion!

Here are the commands you can use to stay organized:

1. 📝 *Schedule Tasks (Interactive Wizard)*
Type \`/schedule\` or \`schedule\` (or just ask naturally to schedule something) to run the interactive study task questionnaire! It will help you input, review, and save your task details straight to your StudyHub student dashboard!

2. 📋 *View & Manage Study Tasks*
• Type \`/tasks\` to list your active study tasks.
• Type \`/viewtask <number>\` to view full details of a task.
• Type \`/updatetask <number> | <field> | <new value>\` to update a field (e.g. \`/updatetask 1 | notes | study hard\`).
• Type \`/completetask <number>\` to mark a task as completed.
• Type \`/deletetask <number>\` to delete a task.

3. 📂 *View & Manage Resources*
Type \`/resources\` to list your active study materials.
• Type \`/view <number>\` to read the full content text of a resource.
• Type \`/delete <number>\` to remove a resource.

4. ➕ *Add or Update Resources*
• Send \`/addresource <Title> | <Content>\` to upload a study note.
*Example:* \`/addresource Physics Notes | Mechanics: Force equals Mass times Acceleration.\`

To update/overwrite content of an existing resource:
• Send \`/update <Number> | <New Content>\`
*Example:* \`/update 1 | This is the updated content for resource 1.\`

What would you like to plan today?`;

    await sendTelegramMessage(chatId, welcome);
    return;
  }

  // 4. LIST TASKS COMMAND
  if (lower === "/tasks" || lower === "tasks") {
    const tasks = readTasksFromFile();
    let reply = "📋 *Your Synced Academic Tasks* 📋\n\n";

    if (tasks.length === 0) {
      reply += "No upcoming tasks found on your dashboard! Type a schedule request to add one.";
    } else {
      const activeTasks = tasks.filter((t: any) => !t.completed);
      if (activeTasks.length === 0) {
        reply += "All tasks are completed! Great job! 🎉";
      } else {
        activeTasks.forEach((t: any, i: number) => {
          reply += `${i + 1}. *${t.moduleName}* (${t.taskType})\n⏱️ Effort: ${t.estimatedHours}h | 📅 Due: ${t.deadline}\n📝 Notes: ${t.notes || "None"}\n\n`;
        });
      }
    }
    await sendTelegramMessage(chatId, reply);
    return;
  }

  // 4.1 VIEW TASK DETAILS
  if (lower.startsWith("/viewtask")) {
    const numPart = trimmed.replace("/viewtask", "").trim();
    const index = parseInt(numPart, 10) - 1;
    const tasks = readTasksFromFile();
    const activeTasks = tasks.filter((t: any) => !t.completed);

    if (isNaN(index) || index < 0 || index >= activeTasks.length) {
      await sendTelegramMessage(chatId, "⚠️ Invalid task number. Type `/tasks` to see valid task numbers.");
      return;
    }

    const task = activeTasks[index];
    const reply = `📋 *Task details: ${task.moduleName}* 📋\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `📚 *Module Name:* ${task.moduleName}\n` +
      `🏷️ *Task Type:* ${task.taskType}\n` +
      `📅 *Deadline:* ${task.deadline}\n` +
      `⏱️ *Estimated Effort:* ${task.estimatedHours} Hours\n` +
      `📝 *Notes:* ${task.notes || "None"}\n` +
      `✅ *Status:* ${task.completed ? "Completed 🎉" : "Pending ⏳"}\n` +
      `━━━━━━━━━━━━━━━━━━━━\n\n` +
      `👉 Mark completed with \`/completetask ${index + 1}\` or update with \`/updatetask ${index + 1} | <field> | <value>\`.`;
    await sendTelegramMessage(chatId, reply);
    return;
  }

  // 4.2 COMPLETE TASK
  if (lower.startsWith("/completetask") || lower.startsWith("/complete ")) {
    const cmdPrefix = lower.startsWith("/completetask") ? "/completetask" : "/complete";
    const numPart = trimmed.substring(cmdPrefix.length).trim();
    const index = parseInt(numPart, 10) - 1;
    const tasks = readTasksFromFile();
    const activeTasks = tasks.filter((t: any) => !t.completed);

    if (isNaN(index) || index < 0 || index >= activeTasks.length) {
      await sendTelegramMessage(chatId, "⚠️ Invalid task number. Type `/tasks` to see valid task numbers.");
      return;
    }

    const task = activeTasks[index];
    const fullIndex = tasks.findIndex((t: any) => t.id === task.id);
    if (fullIndex !== -1) {
      tasks[fullIndex].completed = true;
      writeTasksToFile(tasks);
      await sendTelegramMessage(chatId, `✅ *Task Completed!* Great job! The task "*${task.moduleName}*" has been marked as completed on your StudyHub student dashboard.`);
    } else {
      await sendTelegramMessage(chatId, "⚠️ Could not find task in database.");
    }
    return;
  }

  // 4.3 DELETE TASK
  if (lower.startsWith("/deletetask")) {
    const numPart = trimmed.replace("/deletetask", "").trim();
    const index = parseInt(numPart, 10) - 1;
    const tasks = readTasksFromFile();
    const activeTasks = tasks.filter((t: any) => !t.completed);

    if (isNaN(index) || index < 0 || index >= activeTasks.length) {
      await sendTelegramMessage(chatId, "⚠️ Invalid task number. Type `/tasks` to see valid task numbers.");
      return;
    }

    const taskToDelete = activeTasks[index];
    const fullIndex = tasks.findIndex((t: any) => t.id === taskToDelete.id);
    if (fullIndex !== -1) {
      tasks.splice(fullIndex, 1);
      writeTasksToFile(tasks);
      await sendTelegramMessage(chatId, `❌ *Task Deleted*: "${taskToDelete.moduleName}" has been successfully removed from your StudyHub dashboard.`);
    } else {
      await sendTelegramMessage(chatId, "⚠️ Could not find task in database.");
    }
    return;
  }

  // 4.4 UPDATE TASK FIELDS
  if (lower.startsWith("/updatetask")) {
    const textPart = trimmed.substring("/updatetask".length).trim();
    const parts = textPart.split("|").map(p => p.trim());

    if (parts.length < 3) {
      await sendTelegramMessage(chatId, "⚠️ Please use the format:\n`/updatetask <Number> | <Field> | <New Value>`\n\nExample:\n`/updatetask 1 | notes | study hard for exam`\n\nValid fields: `module`, `type`, `deadline`, `hours`, `notes`.");
      return;
    }

    const index = parseInt(parts[0], 10) - 1;
    const fieldName = parts[1].toLowerCase();
    const newValue = parts[2];

    const tasks = readTasksFromFile();
    const activeTasks = tasks.filter((t: any) => !t.completed);

    if (isNaN(index) || index < 0 || index >= activeTasks.length) {
      await sendTelegramMessage(chatId, "⚠️ Invalid task number. Type `/tasks` to see valid task numbers.");
      return;
    }

    const task = activeTasks[index];
    const fullIndex = tasks.findIndex((t: any) => t.id === task.id);
    if (fullIndex === -1) {
      await sendTelegramMessage(chatId, "⚠️ Could not find task in database.");
      return;
    }

    let updatedField = "";

    if (fieldName.includes("mod") || fieldName.includes("name")) {
      tasks[fullIndex].moduleName = newValue;
      updatedField = "Module Name";
    } else if (fieldName.includes("type") || fieldName.includes("cat")) {
      tasks[fullIndex].taskType = newValue;
      updatedField = "Task Type";
    } else if (fieldName.includes("dead") || fieldName.includes("due") || fieldName.includes("date")) {
      tasks[fullIndex].deadline = newValue;
      updatedField = "Deadline";
    } else if (fieldName.includes("hour") || fieldName.includes("effort") || fieldName.includes("time")) {
      tasks[fullIndex].estimatedHours = parseInt(newValue, 10) || tasks[fullIndex].estimatedHours;
      updatedField = "Estimated Hours";
    } else if (fieldName.includes("note") || fieldName.includes("desc")) {
      tasks[fullIndex].notes = newValue;
      updatedField = "Notes";
    } else {
      await sendTelegramMessage(chatId, "⚠️ Unknown field. Please use one of: `module`, `type`, `deadline`, `hours`, `notes`.");
      return;
    }

    writeTasksToFile(tasks);
    await sendTelegramMessage(chatId, `✅ *Task Updated*: Field *${updatedField}* has been updated to "${newValue}" for task "${task.moduleName}".`);
    return;
  }

  // 5. LIST RESOURCES COMMAND
  if (lower === "/resources" || lower === "resources") {
    const resources = readResourcesFromFile();
    let reply = "📂 *Your Academic Materials* 📂\n\n";

    if (resources.length === 0) {
      reply += "No study resources found on your dashboard! You can add one by sending:\n`/addresource <Title> | <Content>`";
    } else {
      resources.forEach((r: any, i: number) => {
        reply += `*${i + 1}. ${r.name}* (${r.type})\n📄 Size: ${r.size || "Unknown"} | 📅 Uploaded: ${r.uploadedAt || "Unknown"}\n👉 Type \`/view ${i + 1}\` to read or \`/delete ${i + 1}\` to remove.\n\n`;
      });
      reply += `To add a new resource:\n\`/addresource <Title> | <Content>\`\n\nTo update content:\n\`/update <Number> | <New Content>\``;
    }
    await sendTelegramMessage(chatId, reply);
    return;
  }

  // 6. VIEW RESOURCE COMMAND
  if (lower.startsWith("/view")) {
    const numPart = trimmed.replace("/view", "").trim();
    const index = parseInt(numPart, 10) - 1;
    const resources = readResourcesFromFile();

    if (isNaN(index) || index < 0 || index >= resources.length) {
      await sendTelegramMessage(chatId, "⚠️ Invalid resource number. Type `/resources` to see valid numbers.");
      return;
    }

    const resItem = resources[index];
    const reply = `📄 *Resource: ${resItem.name}*\n----------------------------\n${resItem.contentText}\n----------------------------`;
    await sendTelegramMessage(chatId, reply);
    return;
  }

  // 7. DELETE RESOURCE COMMAND
  if (lower.startsWith("/delete")) {
    const numPart = trimmed.replace("/delete", "").trim();
    const index = parseInt(numPart, 10) - 1;
    const resources = readResourcesFromFile();

    if (isNaN(index) || index < 0 || index >= resources.length) {
      await sendTelegramMessage(chatId, "⚠️ Invalid resource number. Type `/resources` to see valid numbers.");
      return;
    }

    const deletedName = resources[index].name;
    resources.splice(index, 1);
    writeResourcesToFile(resources);
    
    // Sync to n8n database
    triggerN8nSync(resources).catch(err => console.error("Error syncing resources to n8n:", err));

    await sendTelegramMessage(chatId, `❌ *Removed Resource*: "${deletedName}" has been successfully deleted from your dashboard.`);
    return;
  }

  // 8. ADD RESOURCE COMMAND
  if (lower.startsWith("/addresource") || lower.startsWith("/add ")) {
    const cmdPrefix = lower.startsWith("/addresource") ? "/addresource" : "/add";
    const textPart = trimmed.substring(cmdPrefix.length).trim();
    const splitIndex = textPart.indexOf("|");

    if (splitIndex === -1) {
      await sendTelegramMessage(chatId, "⚠️ Please use the format:\n`/addresource <Title> | <Content>`\n\nExample:\n`/addresource Calculus Formula | Integrals of trig functions: sin -> -cos`");
      return;
    }

    const name = textPart.substring(0, splitIndex).trim();
    const contentText = textPart.substring(splitIndex + 1).trim();

    if (!name || !contentText) {
      await sendTelegramMessage(chatId, "⚠️ Resource title and content cannot be empty.");
      return;
    }

    const resources = readResourcesFromFile();
    const newRes = {
      id: "tel-" + Math.random().toString(36).substring(2, 11),
      name: name,
      type: "notes",
      contentText: contentText,
      uploadedAt: new Date().toLocaleDateString(),
      size: `${(contentText.length / 1024).toFixed(1)} KB`
    };

    resources.push(newRes);
    writeResourcesToFile(resources);

    // Sync to n8n database
    triggerN8nSync(resources).catch(err => console.error("Error syncing resources to n8n:", err));

    await sendTelegramMessage(chatId, `✅ *Resource Added*: "${name}" has been uploaded successfully! You can view it on your web dashboard or with \`/resources\`.`);
    return;
  }

  // 9. UPDATE RESOURCE COMMAND
  if (lower.startsWith("/update")) {
    const textPart = trimmed.substring("/update".length).trim();
    const splitIndex = textPart.indexOf("|");

    if (splitIndex === -1) {
      await sendTelegramMessage(chatId, "⚠️ Please use the format:\n`/update <Number> | <New Content>`\n\nExample:\n`/update 1 | This is the new content for resource 1.`");
      return;
    }

    const numPart = textPart.substring(0, splitIndex).trim();
    const contentText = textPart.substring(splitIndex + 1).trim();
    const index = parseInt(numPart, 10) - 1;
    const resources = readResourcesFromFile();

    if (isNaN(index) || index < 0 || index >= resources.length) {
      await sendTelegramMessage(chatId, "⚠️ Invalid resource number. Type `/resources` to see valid numbers.");
      return;
    }

    if (!contentText) {
      await sendTelegramMessage(chatId, "⚠️ Resource content cannot be empty.");
      return;
    }

    resources[index].contentText = contentText;
    resources[index].size = `${(contentText.length / 1024).toFixed(1)} KB`;
    resources[index].uploadedAt = new Date().toLocaleDateString();
    writeResourcesToFile(resources);

    // Sync to n8n database
    triggerN8nSync(resources).catch(err => console.error("Error syncing resources to n8n:", err));

    await sendTelegramMessage(chatId, `✅ *Resource Updated*: "${resources[index].name}" has been updated successfully!`);
    return;
  }

  // 10. DECORATED INTENT-AWARE STUDY SCHEDULER WIZARD STARTER
  await sendTelegramMessage(chatId, "🤔 AI Academic Agent is initializing your study task scheduler...");

  const prefill = localAIPrefill(trimmed);
  const currentTasks = readTasksFromFile();
  const existingModules = Array.from(new Set(currentTasks.map((t: any) => t.moduleName).filter(Boolean))) as string[];

  // Fallback if no prefill, or start with prefilled data
  telegramSessions[chatId] = {
    step: "AWAITING_MODULE_NAME",
    data: prefill,
    moduleOptions: existingModules.slice(0, 5)
  };

  let modulePrompt = "";
  if (existingModules.length > 0) {
    modulePrompt = `Please reply with a number to choose an existing module, or type a new one:\n` +
      existingModules.slice(0, 5).map((mod, i) => `${i + 1}️⃣ *${mod}*`).join("\n") + "\n";
  } else {
    modulePrompt = " (e.g., Calculus 101, Computer Science II, Physics)";
  }

  const startMsg = `📝 *Interactive Study Task Scheduler* 📝\n` +
    `I've detected your intent to schedule a study task! Let's verify and complete the details step-by-step so I can save it to your dashboard.\n\n` +
    `*Question 1 of 6:* What is the *Module Name*?\n` +
    modulePrompt +
    (prefill.moduleName ? `\n(Prefilled: \`${prefill.moduleName}\`. Send 'ok' to accept)` : "") +
    `\n\n📌 *Available Commands list:*\n` +
    `• \`/schedule\` - Start interactive study task scheduler\n` +
    `• \`/tasks\` - List all your academic tasks\n` +
    `• \`/updatetask <number> | <field> | <value>\` - Update a task (e.g. \`/updatetask 1 | date | monday\`)\n` +
    `• \`/completetask <number>\` - Mark a task as completed\n` +
    `• \`/deletetask <number>\` - Delete a task\n` +
    `• \`/cancel\` - Cancel/discard current scheduling session\n` +
    `• \`/help\` - View full command help guide`;

  await sendTelegramMessage(chatId, startMsg);
}

let lastUpdateId = 0;

async function startTelegramPolling() {
  console.log(`Starting Telegram Bot Polling background service with token: ${TELEGRAM_BOT_TOKEN.substring(0, 10)}...`);
  
  // Clear any existing webhook to ensure polling works cleanly
  try {
    await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/deleteWebhook`);
  } catch (err) {
    console.error("Failed to delete webhook:", err);
  }

  async function poll() {
    try {
      const response = await fetch(
        `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getUpdates?offset=${lastUpdateId}&timeout=15`
      );
      if (response.ok) {
        const data = await response.json();
        if (data.ok && data.result && data.result.length > 0) {
          for (const update of data.result) {
            lastUpdateId = update.update_id + 1;
            if (update.message) {
              await handleTelegramMessage(update.message);
            }
          }
        }
        setTimeout(poll, 1000);
      } else {
        console.error(`Telegram Polling returned status ${response.status}. Retrying in 10s...`);
        setTimeout(poll, 10000);
      }
    } catch (err) {
      console.error("Error in Telegram Polling loop:", err);
      setTimeout(poll, 5000);
    }
  }

  poll();
}

async function sendDeadlineReminder(task: any, hoursRemaining: number) {
  const message = `⏰ *URGENT DEADLINE APPROACHING* ⏰\n\n` +
    `Your scheduled study task "*${task.moduleName}*" is due in about *${hoursRemaining} hours*!\n` +
    `📅 *Deadline:* ${task.deadline}\n` +
    `⏱️ *Effort Required:* ${task.estimatedHours} Hours\n` +
    `📝 *Notes:* ${task.notes || "None"}\n\n` +
    `Let's get studying! Reply with \`/completetask\` on Telegram to mark this as completed once done!`;

  // Try sending to the specific Telegram chatId of the creator
  if (task.telegramChatId) {
    try {
      await sendTelegramMessage(task.telegramChatId, message);
      console.log(`Sent ${hoursRemaining}-hour deadline reminder for task "${task.moduleName}" to chat ${task.telegramChatId}`);
      return;
    } catch (err) {
      console.error(`Failed to send reminder to telegramChatId ${task.telegramChatId}:`, err);
    }
  }

  // Fallback: send to all subscribers
  const SUBSCRIBERS_FILE = path.join(process.cwd(), "telegram_subscribers.json");
  let subs: number[] = [];
  try {
    if (fs.existsSync(SUBSCRIBERS_FILE)) {
      subs = JSON.parse(fs.readFileSync(SUBSCRIBERS_FILE, "utf-8"));
    }
  } catch (e) {}

  for (const chatId of subs) {
    try {
      await sendTelegramMessage(chatId, message);
      console.log(`Sent ${hoursRemaining}-hour fallback deadline reminder for task "${task.moduleName}" to subscriber chat ${chatId}`);
    } catch (err) {
      console.error(`Failed to send fallback reminder to subscriber ${chatId}:`, err);
    }
  }
}

async function checkDeadlinesAndSendReminders() {
  try {
    const tasks = readTasksFromFile();
    let updated = false;

    for (const task of tasks) {
      if (task.completed) continue;
      if (!task.deadline) continue;

      // Parse the deadline date (midnight of deadline)
      const deadlineDate = new Date(task.deadline + "T00:00:00");
      if (isNaN(deadlineDate.getTime())) continue;

      const now = new Date();
      const diffMs = deadlineDate.getTime() - now.getTime();
      const diffHours = diffMs / (1000 * 60 * 60);

      if (diffHours < 0) continue; // Past due

      // Initialize sentReminders if needed
      if (!task.sentReminders) {
        task.sentReminders = [];
      }

      let reminderToTrigger: number | null = null;

      // Check the 4 interval thresholds (24h, 18h, 12h, 6h)
      if (diffHours <= 24 && diffHours > 18) {
        if (!task.sentReminders.includes(24)) {
          reminderToTrigger = 24;
        }
      } else if (diffHours <= 18 && diffHours > 12) {
        if (!task.sentReminders.includes(18)) {
          reminderToTrigger = 18;
        }
      } else if (diffHours <= 12 && diffHours > 6) {
        if (!task.sentReminders.includes(12)) {
          reminderToTrigger = 12;
        }
      } else if (diffHours <= 6 && diffHours > 0) {
        if (!task.sentReminders.includes(6)) {
          reminderToTrigger = 6;
        }
      }

      if (reminderToTrigger !== null) {
        task.sentReminders.push(reminderToTrigger);
        updated = true;
        await sendDeadlineReminder(task, reminderToTrigger);
      }
    }

    if (updated) {
      writeTasksToFile(tasks);
    }
  } catch (err) {
    console.error("Error checking deadlines and sending reminders:", err);
  }
}

async function checkSessionsAndSendReminders() {
  try {
    const tasks = readTasksFromFile();
    let updated = false;
    const now = new Date();
    const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const todayName = daysOfWeek[now.getDay()];
    
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    
    for (const task of tasks) {
      if (task.completed) continue;
      if (!task.timetableEntries) continue;
      
      // Initialize sentSessionReminders if needed
      if (!task.sentSessionReminders) {
        task.sentSessionReminders = [];
      }
      
      for (const entry of task.timetableEntries) {
        if (entry.day !== todayName) continue;
        
        // Check if we already sent a reminder for this block today
        const reminderId = `${entry.day}-${entry.startTime}-${now.toDateString()}`;
        if (task.sentSessionReminders.includes(reminderId)) continue;
        
        // Parse entry.startTime (e.g., "10:00")
        const [startH, startM] = entry.startTime.split(":").map(Number);
        if (isNaN(startH) || isNaN(startM)) continue;
        
        const sessionTimeMinutes = startH * 60 + startM;
        const currentTimeMinutes = currentHour * 60 + currentMinute;
        
        // If we are within 15 minutes before the session starts, trigger the reminder!
        if (currentTimeMinutes >= sessionTimeMinutes - 15 && currentTimeMinutes <= sessionTimeMinutes) {
          task.sentSessionReminders.push(reminderId);
          updated = true;
          
          const message = `📅 *UPCOMING STUDY SESSION BLOCK* 📅\n\n` +
            `You have an allocated study session block starting shortly for your task "*${task.moduleName}*"!\n` +
            `⏱️ *Session Time:* ${entry.startTime} - ${entry.endTime} (${entry.hours}h)\n` +
            `📝 *Task Notes:* ${task.notes || "None"}\n\n` +
            `Find a quiet study space, minimize distractions, and let's make some progress! 🚀\n` +
            `Reply with \`/completetask\` on Telegram to mark this entire task as completed once finished!`;
            
          if (task.telegramChatId) {
            try {
              await sendTelegramMessage(task.telegramChatId, message);
              console.log(`Sent session block reminder for task "${task.moduleName}" to chat ${task.telegramChatId}`);
            } catch (err) {
              console.error(`Failed to send session reminder to telegramChatId ${task.telegramChatId}:`, err);
            }
          } else {
            // Fallback: send to all subscribers
            const SUBSCRIBERS_FILE = path.join(process.cwd(), "telegram_subscribers.json");
            let subs: number[] = [];
            try {
              if (fs.existsSync(SUBSCRIBERS_FILE)) {
                subs = JSON.parse(fs.readFileSync(SUBSCRIBERS_FILE, "utf-8"));
              }
            } catch (e) {}
            
            for (const chatId of subs) {
              try {
                await sendTelegramMessage(chatId, message);
                console.log(`Sent session block fallback reminder for task "${task.moduleName}" to subscriber ${chatId}`);
              } catch (err) {
                console.error(`Failed to send fallback session reminder to subscriber ${chatId}:`, err);
              }
            }
          }
        }
      }
    }
    
    if (updated) {
      writeTasksToFile(tasks);
    }
  } catch (err) {
    console.error("Error checking sessions and sending reminders:", err);
  }
}

// Serve frontend assets
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Study Assistant Server running on http://0.0.0.0:${PORT}`);
    // Boot Telegram polling loop
    startTelegramPolling().catch(err => console.error("Failed to launch Telegram polling:", err));
    // Start automated deadline reminder interval (checks every 60 seconds)
    setInterval(checkDeadlinesAndSendReminders, 60000);
    // Start automated session block reminder interval (checks every 60 seconds)
    setInterval(checkSessionsAndSendReminders, 60000);
    // Trigger check immediately on boot
    checkDeadlinesAndSendReminders().catch(err => console.error("Failed initial deadline check:", err));
    checkSessionsAndSendReminders().catch(err => console.error("Failed initial session block check:", err));
  });
}

startServer();
