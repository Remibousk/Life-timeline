import { promises as fs } from 'fs';
import path from 'path';
import { Task, Section } from '@/types/goals';

const DATA_DIR = path.join(process.cwd(), 'data');
const TASKS_FILE = path.join(DATA_DIR, 'tasks.json');
const SECTIONS_FILE = path.join(DATA_DIR, 'sections.json');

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
  if (!tasks.some(t => t.id === id)) return false;

  const deletedIds = new Set<string>([id]);
  let added = true;
  while (added) {
    added = false;
    for (const task of tasks) {
      if (task.parentId && deletedIds.has(task.parentId) && !deletedIds.has(task.id)) {
        deletedIds.add(task.id);
        added = true;
      }
    }
  }

  const now = new Date().toISOString();
  const filtered = tasks
    .filter(t => !deletedIds.has(t.id))
    .map(task => {
      if (task.dependencies.some(depId => deletedIds.has(depId))) {
        return {
          ...task,
          dependencies: task.dependencies.filter(depId => !deletedIds.has(depId)),
          updatedAt: now,
        };
      }
      return task;
    });

  await saveTasks(filtered);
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
