import * as p from '@clack/prompts';
import { C } from './utils.js';
import { listDocs, getLifeAreas, patchDoc, createDoc, deleteDoc } from './api.js';
import { projectMenu } from './projects.js';

export async function listGoals() {
  let goals = [];
  let areas = new Map();

  while (true) {
    [goals, areas] = await Promise.all([
      listDocs('goals', ['limit(100)']),
      getLifeAreas()
    ]);

    const activeGoals = goals.filter(g => g.status === 'active' || g.status === 'in_progress');
    
    const options = [
      { value: 'create_new_goal', label: '+ Create New Goal' },
      ...activeGoals.map(g => {
        const area = areas.get(g.lifeAreaId) || '-';
        return {
          value: g.$id,
          label: `${C.brightGreen}★${C.reset} ${g.title} ${C.gray}(${area})${C.reset}`,
          hint: `Target: ${g.targetDate ? g.targetDate.split('T')[0] : 'None'} | Status: ${g.status}`
        };
      }),
      { value: 'exit', label: `${C.gray}Exit${C.reset}` }
    ];

  
    const selectedId = await p.select({
      message: 'Active Goals:',
      options,
      maxItems: 15
    });

    if (p.isCancel(selectedId) || selectedId === 'exit') break;

    if (selectedId === 'create_new_goal') {
      const payload = await goalDetailsPrompt({}, areas);
      if (payload) {
        try {
          await createDoc('goals', payload);
          p.outro(`${C.green}Goal created successfully!${C.reset}`);
        } catch (e) {
          p.outro(`${C.red}Failed to create goal: ${e.message}${C.reset}`);
        }
      }
      continue;
    }

    const selected = activeGoals.find(g => g.$id === selectedId);

    const action = await p.select({
      message: `Action for: ${selected.title}`,
      options: [
        { value: 'projects', label: 'View Associated Projects' },
        { value: 'view', label: 'View Details' },
        { value: 'edit', label: 'Edit Goal Details' },
        { value: 'delete', label: 'Delete Goal' },
        { value: 'cancel', label: 'Cancel' }
      ]
    });

    if (p.isCancel(action) || action === 'cancel') continue;

    if (action === 'projects') {
      const allProjects = await listDocs('projects', ['limit(500)']);
      const associatedProjects = allProjects.filter(pr => pr.goalId === selected.$id);
      if (associatedProjects.length === 0) {
        p.note('No projects associated with this goal.', 'Info');
      } else {
        await projectMenu(associatedProjects, areas);
      }
    } else if (action === 'view') {
      console.log(`\n${C.bold}${C.brightGreen}${selected.title}${C.reset}`);
      console.log(`${C.gray}Area:${C.reset} ${areas.get(selected.lifeAreaId) || '-'}`);
      console.log(`${C.gray}Target Date:${C.reset} ${selected.targetDate ? selected.targetDate.split('T')[0] : 'None'}`);
      console.log(`\n${selected.description || 'No description provided.'}\n`);
    } else if (action === 'edit') {
      const updates = await goalDetailsPrompt(selected, areas);
      if (updates) {
        try {
          await patchDoc('goals', selected.$id, updates);
          p.outro(`${C.green}Goal updated successfully!${C.reset}`);
        } catch (e) {
          p.outro(`${C.red}Failed to update goal: ${e.message}${C.reset}`);
        }
      }
    } else if (action === 'delete') {
      const confirm = await p.confirm({ message: `Are you sure you want to delete goal: ${selected.title}?` });
      if (confirm && !p.isCancel(confirm)) {
        try {
          await deleteDoc('goals', selected.$id);
          p.outro(`${C.green}Goal deleted successfully!${C.reset}`);
        } catch (e) {
          p.outro(`${C.red}Failed to delete goal: ${e.message}${C.reset}`);
        }
      }
    }
  }
}

export async function goalDetailsPrompt(existing = {}, areas = new Map()) {
  const title = await p.text({
    message: 'Goal Title',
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

  const targetDate = await p.text({
    message: 'Target Date (YYYY-MM-DD or leave blank)',
    initialValue: existing.targetDate ? existing.targetDate.split('T')[0] : '',
  });
  if (p.isCancel(targetDate)) return null;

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
  if (targetDate.trim()) payload.targetDate = new Date(targetDate.trim()).toISOString();

  return payload;
}
