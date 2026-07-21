import * as p from '@clack/prompts';
import { C } from './utils.js';
import { listDocs, patchDoc } from './api.js';

export async function connectWizard() {
  p.intro(`${C.brightMagenta}Atlas Connect Wizard${C.reset}`);

  const connectionType = await p.select({
    message: 'What do you want to link together?',
    options: [
      { value: 'task_project', label: 'Link Task ➔ Project' },
      { value: 'task_goal', label: 'Link Task ➔ Goal' },
      { value: 'project_goal', label: 'Link Project ➔ Goal' },
      { value: 'exit', label: `${C.gray}Cancel${C.reset}` }
    ]
  });

  if (p.isCancel(connectionType) || connectionType === 'exit') return;

  const s = p.spinner();
  s.start('Fetching items...');
  const [tasks, projects, goals] = await Promise.all([
    listDocs('tasks', ['limit(500)']).catch(() => []),
    listDocs('projects', ['limit(500)']).catch(() => []),
    listDocs('goals', ['limit(500)']).catch(() => [])
  ]);
  s.stop('Ready.');

  if (connectionType === 'task_project') {
    await linkTaskToProject(tasks, projects);
  } else if (connectionType === 'task_goal') {
    await linkTaskToGoal(tasks, goals);
  } else if (connectionType === 'project_goal') {
    await linkProjectToGoal(projects, goals);
  }
}

async function linkTaskToProject(tasks, projects) {
  const activeTasks = tasks.filter(t => t.status !== 'done');
  if (!activeTasks.length) return p.note('No active tasks found.');
  if (!projects.length) return p.note('No projects found.');

  const taskId = await p.select({
    message: 'Select the Task:',
    options: activeTasks.map(t => ({ value: t.$id, label: t.title })),
    maxItems: 10
  });
  if (p.isCancel(taskId)) return;

  const projectId = await p.select({
    message: 'Select the Project to link it to:',
    options: projects.filter(pr => pr.status !== 'completed').map(pr => ({ value: pr.$id, label: pr.title })),
    maxItems: 10
  });
  if (p.isCancel(projectId)) return;

  const task = tasks.find(t => t.$id === taskId);
  const tagIds = Array.isArray(task.tagIds) ? [...task.tagIds] : [];
  
  // Remove any existing project tag if it exists so we don't have duplicates
  const newTagIds = tagIds.filter(t => !t.startsWith('projectId:'));
  newTagIds.push(`projectId:${projectId}`);

  await patchDoc('tasks', taskId, { tagIds: newTagIds, projectId: projectId });
  p.outro(`${C.brightGreen}Success! Task linked to Project.${C.reset}`);
}

async function linkTaskToGoal(tasks, goals) {
  const activeTasks = tasks.filter(t => t.status !== 'done');
  if (!activeTasks.length) return p.note('No active tasks found.');
  if (!goals.length) return p.note('No goals found.');

  const taskId = await p.select({
    message: 'Select the Task:',
    options: activeTasks.map(t => ({ value: t.$id, label: t.title })),
    maxItems: 10
  });
  if (p.isCancel(taskId)) return;

  const goalId = await p.select({
    message: 'Select the Goal to link it to:',
    options: goals.filter(g => g.status !== 'completed').map(g => ({ value: g.$id, label: g.title })),
    maxItems: 10
  });
  if (p.isCancel(goalId)) return;

  const task = tasks.find(t => t.$id === taskId);
  const tagIds = Array.isArray(task.tagIds) ? [...task.tagIds] : [];
  
  const newTagIds = tagIds.filter(t => !t.startsWith('goalId:'));
  newTagIds.push(`goalId:${goalId}`);

  await patchDoc('tasks', taskId, { tagIds: newTagIds });
  p.outro(`${C.brightGreen}Success! Task linked to Goal.${C.reset}`);
}

async function linkProjectToGoal(projects, goals) {
  const activeProjects = projects.filter(pr => pr.status !== 'completed');
  if (!activeProjects.length) return p.note('No active projects found.');
  if (!goals.length) return p.note('No goals found.');

  const projectId = await p.select({
    message: 'Select the Project:',
    options: activeProjects.map(pr => ({ value: pr.$id, label: pr.title })),
    maxItems: 10
  });
  if (p.isCancel(projectId)) return;

  const goalId = await p.select({
    message: 'Select the Goal to link it to:',
    options: goals.filter(g => g.status !== 'completed').map(g => ({ value: g.$id, label: g.title })),
    maxItems: 10
  });
  if (p.isCancel(goalId)) return;

  await patchDoc('projects', projectId, { goalId: goalId });
  p.outro(`${C.brightGreen}Success! Project linked to Goal.${C.reset}`);
}
