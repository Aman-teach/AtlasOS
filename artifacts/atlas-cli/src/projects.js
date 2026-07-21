import * as p from '@clack/prompts';
import { selectTask } from './interactive.js';
import { C } from './utils.js';
import { listDocs, getLifeAreas, patchDoc, createDoc, deleteDoc } from './api.js';

export async function listProjects() {
  let projects = [];
  let areas = new Map();
  
  while (true) {
    [projects, areas] = await Promise.all([
      listDocs('projects', ['limit(100)']),
      getLifeAreas()
    ]);

    const activeProjects = projects.filter(pr => pr.status === 'active' || pr.status === 'in_progress');
    const exitLoop = await projectMenu(activeProjects, areas);
    if (exitLoop) break;
  }
}

export async function projectMenu(projects, areas) {
  const options = [
    { value: 'create_new_project', label: '+ Create New Project' },
    ...projects.map(pr => {
      const area = areas.get(pr.lifeAreaId) || '-';
      return {
        value: pr.$id,
        label: `${C.cyan}●${C.reset} ${pr.title} ${C.gray}(${area})${C.reset}`,
        hint: `Due: ${pr.dueDate ? pr.dueDate.split('T')[0] : 'None'} | Status: ${pr.status}`
      };
    }),
    { value: 'exit', label: `${C.gray}Exit${C.reset}` }
  ];

  const selectedId = await p.select({
    message: 'Select a Project:',
    options,
    maxItems: 15
  });

  if (p.isCancel(selectedId) || selectedId === 'exit') return true;

  if (selectedId === 'create_new_project') {
    const goals = await listDocs('goals', ['limit(100)']);
    const payload = await projectDetailsPrompt({}, areas, goals);
    if (payload) {
      try {
        await createDoc('projects', payload);
        p.outro(`${C.green}Project created successfully!${C.reset}`);
      } catch (e) {
        p.outro(`${C.red}Failed to create project: ${e.message}${C.reset}`);
      }
    }
    return false; // loop again
  }

  const selected = projects.find(pr => pr.$id === selectedId);

  const action = await p.select({
    message: `Action for: ${selected.title}`,
    options: [
      { value: 'tasks', label: 'View Tasks for this Project' },
      { value: 'complete', label: 'Mark Complete' },
      { value: 'edit', label: 'Edit Project Details' },
      { value: 'delete', label: 'Delete Project' },
      { value: 'cancel', label: 'Cancel' }
    ]
  });

  if (p.isCancel(action) || action === 'cancel') return false;

  if (action === 'tasks') {
    const allTasks = await listDocs('tasks', ['limit(500)']);
    const projectTasks = allTasks.filter(t => {
      const tags = t.tagIds || [];
      return tags.includes(`projectId:${selected.$id}`) || t.projectId === selected.$id;
    });
    if (projectTasks.length === 0) {
      p.note('No tasks associated with this project.', 'Info');
    } else {
      await selectTask(projectTasks.filter(t => t.status !== 'done'), areas);
    }
  } else if (action === 'complete') {
    await patchDoc('projects', selected.$id, { status: 'completed' });
    p.outro(`${C.green}Project marked as completed!${C.reset}`);
  } else if (action === 'edit') {
    const goals = await listDocs('goals', ['limit(100)']);
    const updates = await projectDetailsPrompt(selected, areas, goals);
    if (updates) {
      try {
        await patchDoc('projects', selected.$id, updates);
        p.outro(`${C.green}Project updated successfully!${C.reset}`);
      } catch (e) {
        p.outro(`${C.red}Failed to update project: ${e.message}${C.reset}`);
      }
    }
  } else if (action === 'delete') {
    const confirm = await p.confirm({ message: `Are you sure you want to delete project: ${selected.title}?` });
    if (confirm && !p.isCancel(confirm)) {
      try {
        await deleteDoc('projects', selected.$id);
        p.outro(`${C.green}Project deleted successfully!${C.reset}`);
      } catch (e) {
        p.outro(`${C.red}Failed to delete project: ${e.message}${C.reset}`);
      }
    }
  }
  return false;
}

export async function projectDetailsPrompt(existing = {}, areas = new Map(), goals = []) {
  const title = await p.text({
    message: 'Project Title',
    initialValue: existing.title || '',
    validate: (value) => {
      if (!value.trim()) return 'Title is required';
    }
  });
  if (p.isCancel(title)) return null;

  const areaOptions = [{ value: 'none', label: 'None' }];
  for (const [id, name] of areas) {
    areaOptions.push({ value: id, label: name });
  }

  const lifeAreaId = await p.select({
    message: 'Life Area',
    initialValue: existing.lifeAreaId || 'none',
    options: areaOptions
  });
  if (p.isCancel(lifeAreaId)) return null;

  const goalOptions = [{ value: 'none', label: 'None' }, ...goals.map(g => ({ value: g.$id, label: g.title }))];
  const goalId = await p.select({
    message: 'Associated Goal',
    initialValue: existing.goalId || 'none',
    options: goalOptions
  });
  if (p.isCancel(goalId)) return null;

  const dueDate = await p.text({
    message: 'Due Date (YYYY-MM-DD or leave blank)',
    initialValue: existing.dueDate ? existing.dueDate.split('T')[0] : '',
  });
  if (p.isCancel(dueDate)) return null;

  const status = await p.select({
    message: 'Status',
    initialValue: existing.status || 'active',
    options: [
      { value: 'active', label: 'Active' },
      { value: 'in_progress', label: 'In Progress' },
      { value: 'completed', label: 'Completed' },
      { value: 'on_hold', label: 'On Hold' }
    ]
  });
  if (p.isCancel(status)) return null;

  const description = await p.text({
    message: 'Description (optional)',
    initialValue: existing.description || '',
  });
  if (p.isCancel(description)) return null;

  const payload = {
    title: title.trim(),
    status,
    description: description.trim()
  };

  if (lifeAreaId !== 'none') payload.lifeAreaId = lifeAreaId;
  if (goalId !== 'none') payload.goalId = goalId;
  if (dueDate.trim()) payload.dueDate = new Date(dueDate.trim()).toISOString();

  return payload;
}
