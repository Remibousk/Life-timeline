import { promises as fs } from 'fs';
import path from 'path';
import { Task, Section, Subtask, Milestone, Goal } from '@/types/goals';

const DATA_DIR = path.join(process.cwd(), 'data');
const TASKS_FILE = path.join(DATA_DIR, 'tasks.json');
const SECTIONS_FILE = path.join(DATA_DIR, 'sections.json');
const SUBTASKS_FILE = path.join(DATA_DIR, 'subtasks.json');
const MILESTONES_FILE = path.join(DATA_DIR, 'milestones.json');
// Legacy file path
const GOALS_FILE = path.join(DATA_DIR, 'goals.json');

async function ensureDataDir() {
  try {
    await fs.access(DATA_DIR);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
}

async function ensureFile(filePath: string) {
  try {
    await fs.access(filePath);
  } catch {
    await fs.writeFile(filePath, JSON.stringify([], null, 2));
  }
}

// ============ Task Functions ============

export async function getTasks(): Promise<Task[]> {
  await ensureDataDir();
  await ensureFile(TASKS_FILE);
  const data = await fs.readFile(TASKS_FILE, 'utf-8');
  return JSON.parse(data);
}

export async function getTaskById(id: string): Promise<Task | null> {
  const tasks = await getTasks();
  return tasks.find(t => t.id === id) || null;
}

export async function saveTasks(tasks: Task[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(TASKS_FILE, JSON.stringify(tasks, null, 2));
}

export async function createTask(task: Task): Promise<Task> {
  const tasks = await getTasks();
  tasks.push(task);
  await saveTasks(tasks);
  return task;
}

export async function updateTask(id: string, updates: Partial<Task>): Promise<Task | null> {
  const tasks = await getTasks();
  const index = tasks.findIndex(t => t.id === id);
  if (index === -1) return null;

  tasks[index] = { ...tasks[index], ...updates, updatedAt: new Date().toISOString() };
  await saveTasks(tasks);
  return tasks[index];
}

export async function deleteTask(id: string): Promise<boolean> {
  const tasks = await getTasks();
  const filtered = tasks.filter(t => t.id !== id);
  if (filtered.length === tasks.length) return false;
  
  await saveTasks(filtered);
  
  // Also delete associated subtasks and milestones
  const subtasks = await getSubtasks();
  const filteredSubtasks = subtasks.filter(s => s.taskId !== id);
  await saveSubtasks(filteredSubtasks);
  
  const milestones = await getMilestones();
  const filteredMilestones = milestones.filter(m => m.taskId !== id);
  await saveMilestones(filteredMilestones);
  
  // Remove this task from other tasks' dependencies
  const updatedTasks = await getTasks();
  let needsSave = false;
  for (const task of updatedTasks) {
    if (task.dependencies.includes(id)) {
      task.dependencies = task.dependencies.filter(d => d !== id);
      task.updatedAt = new Date().toISOString();
      needsSave = true;
    }
  }
  if (needsSave) {
    await saveTasks(updatedTasks);
  }
  
  return true;
}

// ============ Section Functions ============

export async function getSections(): Promise<Section[]> {
  await ensureDataDir();
  await ensureFile(SECTIONS_FILE);
  const data = await fs.readFile(SECTIONS_FILE, 'utf-8');
  return JSON.parse(data);
}

export async function getSectionById(id: string): Promise<Section | null> {
  const sections = await getSections();
  return sections.find(s => s.id === id) || null;
}

export async function saveSections(sections: Section[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(SECTIONS_FILE, JSON.stringify(sections, null, 2));
}

export async function createSection(section: Section): Promise<Section> {
  const sections = await getSections();
  sections.push(section);
  await saveSections(sections);
  return section;
}

export async function updateSection(id: string, updates: Partial<Section>): Promise<Section | null> {
  const sections = await getSections();
  const index = sections.findIndex(s => s.id === id);
  if (index === -1) return null;

  sections[index] = { ...sections[index], ...updates, updatedAt: new Date().toISOString() };
  await saveSections(sections);
  return sections[index];
}

export async function deleteSection(id: string): Promise<boolean> {
  const sections = await getSections();
  const filtered = sections.filter(s => s.id !== id);
  if (filtered.length === sections.length) return false;
  
  await saveSections(filtered);
  
  // Move tasks in this section to no section (null)
  const tasks = await getTasks();
  let needsSave = false;
  for (const task of tasks) {
    if (task.sectionId === id) {
      task.sectionId = null;
      task.updatedAt = new Date().toISOString();
      needsSave = true;
    }
  }
  if (needsSave) {
    await saveTasks(tasks);
  }
  
  return true;
}

// ============ Subtask Functions ============

export async function getSubtasks(): Promise<Subtask[]> {
  await ensureDataDir();
  await ensureFile(SUBTASKS_FILE);
  const data = await fs.readFile(SUBTASKS_FILE, 'utf-8');
  return JSON.parse(data);
}

export async function getSubtaskById(id: string): Promise<Subtask | null> {
  const subtasks = await getSubtasks();
  return subtasks.find(s => s.id === id) || null;
}

export async function getSubtasksByTaskId(taskId: string): Promise<Subtask[]> {
  const subtasks = await getSubtasks();
  return subtasks.filter(s => s.taskId === taskId);
}

export async function saveSubtasks(subtasks: Subtask[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(SUBTASKS_FILE, JSON.stringify(subtasks, null, 2));
}

export async function createSubtask(subtask: Subtask): Promise<Subtask> {
  const subtasks = await getSubtasks();
  subtasks.push(subtask);
  await saveSubtasks(subtasks);
  return subtask;
}

export async function updateSubtask(id: string, updates: Partial<Subtask>): Promise<Subtask | null> {
  const subtasks = await getSubtasks();
  const index = subtasks.findIndex(s => s.id === id);
  if (index === -1) return null;

  subtasks[index] = { ...subtasks[index], ...updates, updatedAt: new Date().toISOString() };
  await saveSubtasks(subtasks);
  return subtasks[index];
}

export async function deleteSubtask(id: string): Promise<boolean> {
  const subtasks = await getSubtasks();
  const filtered = subtasks.filter(s => s.id !== id);
  if (filtered.length === subtasks.length) return false;
  
  await saveSubtasks(filtered);
  return true;
}

// ============ Milestone Functions ============

export async function getMilestones(): Promise<Milestone[]> {
  await ensureDataDir();
  await ensureFile(MILESTONES_FILE);
  const data = await fs.readFile(MILESTONES_FILE, 'utf-8');
  return JSON.parse(data);
}

export async function getMilestoneById(id: string): Promise<Milestone | null> {
  const milestones = await getMilestones();
  return milestones.find(m => m.id === id) || null;
}

export async function getMilestonesByTaskId(taskId: string): Promise<Milestone[]> {
  const milestones = await getMilestones();
  return milestones.filter(m => m.taskId === taskId);
}

export async function saveMilestones(milestones: Milestone[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(MILESTONES_FILE, JSON.stringify(milestones, null, 2));
}

export async function createMilestone(milestone: Milestone): Promise<Milestone> {
  const milestones = await getMilestones();
  milestones.push(milestone);
  await saveMilestones(milestones);
  return milestone;
}

export async function updateMilestone(id: string, updates: Partial<Milestone>): Promise<Milestone | null> {
  const milestones = await getMilestones();
  const index = milestones.findIndex(m => m.id === id);
  if (index === -1) return null;

  milestones[index] = { ...milestones[index], ...updates, updatedAt: new Date().toISOString() };
  await saveMilestones(milestones);
  return milestones[index];
}

export async function deleteMilestone(id: string): Promise<boolean> {
  const milestones = await getMilestones();
  const filtered = milestones.filter(m => m.id !== id);
  if (filtered.length === milestones.length) return false;
  
  await saveMilestones(filtered);
  return true;
}

// ============ Legacy Goal Functions (for backward compatibility) ============

export async function getGoals(): Promise<Goal[]> {
  await ensureDataDir();
  await ensureFile(GOALS_FILE);
  const data = await fs.readFile(GOALS_FILE, 'utf-8');
  return JSON.parse(data);
}

export async function getGoalById(id: string): Promise<Goal | null> {
  const goals = await getGoals();
  return goals.find(g => g.id === id) || null;
}

export async function saveGoals(goals: Goal[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(GOALS_FILE, JSON.stringify(goals, null, 2));
}

export async function createGoal(goal: Goal): Promise<Goal> {
  const goals = await getGoals();
  goals.push(goal);
  await saveGoals(goals);
  return goal;
}

export async function updateGoal(id: string, updates: Partial<Goal>): Promise<Goal | null> {
  const goals = await getGoals();
  const index = goals.findIndex(g => g.id === id);
  if (index === -1) return null;

  const normalizedUpdates = { ...updates };
  if (normalizedUpdates.actualEndDate === null) {
    normalizedUpdates.actualEndDate = undefined;
  }
  
  goals[index] = { ...goals[index], ...normalizedUpdates, updatedAt: new Date().toISOString() };
  await saveGoals(goals);
  return goals[index];
}

export async function deleteGoal(id: string): Promise<boolean> {
  const goals = await getGoals();
  const filtered = goals.filter(g => g.id !== id);
  if (filtered.length === goals.length) return false;
  
  await saveGoals(filtered);
  
  // Also delete associated milestones (using legacy goalId field)
  const milestones = await getMilestones();
  const filteredMilestones = milestones.filter(m => (m as { goalId?: string }).goalId !== id && m.taskId !== id);
  await saveMilestones(filteredMilestones);
  
  return true;
}

// Legacy alias
export async function getMilestonesByGoalId(goalId: string): Promise<Milestone[]> {
  const milestones = await getMilestones();
  return milestones.filter(m => (m as { goalId?: string }).goalId === goalId || m.taskId === goalId);
}
