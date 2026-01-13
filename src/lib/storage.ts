import { promises as fs } from 'fs';
import path from 'path';
import { Goal, Milestone } from '@/types/goals';

const DATA_DIR = path.join(process.cwd(), 'data');
const GOALS_FILE = path.join(DATA_DIR, 'goals.json');
const MILESTONES_FILE = path.join(DATA_DIR, 'milestones.json');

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
  
  goals[index] = { ...goals[index], ...updates, updatedAt: new Date().toISOString() };
  await saveGoals(goals);
  return goals[index];
}

export async function deleteGoal(id: string): Promise<boolean> {
  const goals = await getGoals();
  const filtered = goals.filter(g => g.id !== id);
  if (filtered.length === goals.length) return false;
  
  await saveGoals(filtered);
  
  // Also delete associated milestones
  const milestones = await getMilestones();
  const filteredMilestones = milestones.filter(m => m.goalId !== id);
  await saveMilestones(filteredMilestones);
  
  return true;
}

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

export async function getMilestonesByGoalId(goalId: string): Promise<Milestone[]> {
  const milestones = await getMilestones();
  return milestones.filter(m => m.goalId === goalId);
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
