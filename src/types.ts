export interface StudyResource {
  id: string;
  name: string;
  type: 'pdf' | 'doc' | 'slides' | 'notes' | 'brief' | 'text';
  contentText: string;
  uploadedAt: string;
  size?: string;
}

export type TaskType = 'assignment' | 'project' | 'revision' | 'exam_prep' | 'lab';

export interface ScheduledTask {
  id: string;
  moduleName: string;
  taskType: TaskType;
  deadline: string; // YYYY-MM-DD
  estimatedHours: number;
  completed: boolean;
  priority: 'low' | 'medium' | 'high';
  notes?: string;
  timetableEntries: TimetableEntry[];
}

export interface TimetableEntry {
  day: string; // e.g. "Monday" or "2026-07-13"
  startTime: string; // e.g. "10:00"
  endTime: string; // e.g. "12:00"
  hours: number;
}

export interface Message {
  id: string;
  sender: 'student' | 'bot';
  text: string;
  timestamp: string;
  referencedResourceId?: string;
  suggestedActions?: string[];
  timetable?: ScheduledTask[];
}
