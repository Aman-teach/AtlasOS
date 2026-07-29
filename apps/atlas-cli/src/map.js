import * as p from '@clack/prompts';
import { C } from './utils.js';
import { listDocs, getLifeAreas } from './api.js';

export async function showGraphMap() {
  p.intro(`${C.brightMagenta}Atlas Neural Graph Explorer${C.reset}`);

  // Fetch everything up front to make interaction instant
  const s = p.spinner();
  s.start('Mapping Neural Connections...');
  
  const [goals, projects, tasks, areasMap] = await Promise.all([
    listDocs('goals', ['limit(500)']).catch(() => []),
    listDocs('projects', ['limit(500)']).catch(() => []),
    listDocs('tasks', ['limit(1000)']).catch(() => []),
    getLifeAreas().catch(() => new Map())
  ]);
  
  s.stop('Neural Graph Ready.');

  while (true) {
    const view = await p.select({
      message: 'Select Graph Entry Point:',
      options: [
        { value: 'goals', label: `🎯 By Goals (${goals.length})` },
        { value: 'projects', label: `📦 By Projects (${projects.length})` },
        { value: 'areas', label: `🧬 By Life Area (${areasMap.size})` },
        { value: 'exit', label: `${C.gray}Exit Map${C.reset}` }
      ]
    });

    if (p.isCancel(view) || view === 'exit') break;

    if (view === 'goals') {
      await exploreGoals(goals, projects, tasks, areasMap);
    } else if (view === 'projects') {
      await exploreProjects(projects, tasks, goals, areasMap);
    } else if (view === 'areas') {
      await exploreAreas(areasMap, goals, projects, tasks);
    }
  }
}

async function exploreGoals(goals, projects, tasks, areasMap) {
  if (!goals.length) return p.note('No goals found.');
  
  while (true) {
    const activeGoals = goals.filter(g => g.status !== 'completed' && g.status !== 'archived');
    const options = activeGoals.map(g => ({
      value: g.$id,
      label: `${C.brightGreen}★${C.reset} ${g.title}`,
      hint: `${projects.filter(pr => pr.goalId === g.$id).length} Projects`
    }));
    options.push({ value: 'back', label: `${C.gray}← Back${C.reset}` });

    const goalId = await p.select({
      message: 'Select a Goal to expand:',
      options,
      maxItems: 15
    });

    if (p.isCancel(goalId) || goalId === 'back') break;

    const selectedGoal = goals.find(g => g.$id === goalId);
    const relatedProjects = projects.filter(pr => pr.goalId === goalId);
    
    // Draw tree
    console.log(`\n🎯 ${C.brightGreen}${selectedGoal.title}${C.reset} ${C.gray}(${areasMap.get(selectedGoal.lifeAreaId) || 'No Area'})${C.reset}`);
    
    if (relatedProjects.length === 0) {
      console.log(` └─ ${C.gray}No connected projects yet.${C.reset}`);
    }

    for (let i = 0; i < relatedProjects.length; i++) {
      const pr = relatedProjects[i];
      const isLastProject = i === relatedProjects.length - 1;
      const branchPr = isLastProject ? '└─' : '├─';
      const pipe = isLastProject ? '  ' : '│ ';
      
      console.log(` ${branchPr} 📦 ${C.brightBlue}${pr.title}${C.reset}`);
      
      const relatedTasks = tasks.filter(t => (t.tagIds || []).includes(`projectId:${pr.$id}`) || t.projectId === pr.$id);
      
      if (relatedTasks.length === 0) {
        console.log(` ${pipe}   └─ ${C.gray}No tasks${C.reset}`);
      }
      
      for (let j = 0; j < relatedTasks.length; j++) {
        const t = relatedTasks[j];
        const isLastTask = j === relatedTasks.length - 1;
        const branchT = isLastTask ? '└─' : '├─';
        const checkbox = t.status === 'done' ? `[${C.green}x${C.reset}]` : '[ ]';
        const titleColor = t.status === 'done' ? C.gray : C.reset;
        console.log(` ${pipe}   ${branchT} ${checkbox} ${titleColor}${t.title}${C.reset}`);
      }
    }
    console.log('');
    
    await p.text({ message: 'Press ENTER to continue...', initialValue: '' });
  }
}

async function exploreProjects(projects, tasks, goals, areasMap) {
  if (!projects.length) return p.note('No projects found.');
  
  while (true) {
    const activeProjects = projects.filter(pr => pr.status !== 'completed' && pr.status !== 'archived');
    const options = activeProjects.map(pr => {
      const g = goals.find(g => g.$id === pr.goalId);
      return {
        value: pr.$id,
        label: `📦 ${pr.title}`,
        hint: g ? `Goal: ${g.title}` : `Orphaned`
      };
    });
    options.push({ value: 'back', label: `${C.gray}← Back${C.reset}` });

    const projId = await p.select({
      message: 'Select a Project to expand:',
      options,
      maxItems: 15
    });

    if (p.isCancel(projId) || projId === 'back') break;

    const pr = projects.find(p => p.$id === projId);
    const relatedTasks = tasks.filter(t => (t.tagIds || []).includes(`projectId:${pr.$id}`) || t.projectId === pr.$id);
    const parentGoal = goals.find(g => g.$id === pr.goalId);
    
    console.log(`\n📦 ${C.brightBlue}${pr.title}${C.reset}`);
    if (parentGoal) console.log(` ├─ 🎯 Parent Goal: ${C.brightGreen}${parentGoal.title}${C.reset}`);
    
    if (relatedTasks.length === 0) {
      console.log(` └─ ${C.gray}No tasks${C.reset}`);
    } else {
      console.log(` ├─ Tasks:`);
      for (let j = 0; j < relatedTasks.length; j++) {
        const t = relatedTasks[j];
        const isLastTask = j === relatedTasks.length - 1;
        const branchT = isLastTask ? '└─' : '├─';
        const checkbox = t.status === 'done' ? `[${C.green}x${C.reset}]` : '[ ]';
        const titleColor = t.status === 'done' ? C.gray : C.reset;
        console.log(` │   ${branchT} ${checkbox} ${titleColor}${t.title}${C.reset}`);
      }
    }
    console.log('');
    await p.text({ message: 'Press ENTER to continue...', initialValue: '' });
  }
}

async function exploreAreas(areasMap, goals, projects, tasks) {
  if (areasMap.size === 0) return p.note('No life areas found.');
  
  while (true) {
    const options = Array.from(areasMap.entries()).map(([id, name]) => ({
      value: id,
      label: `🧬 ${name}`
    }));
    options.push({ value: 'back', label: `${C.gray}← Back${C.reset}` });

    const areaId = await p.select({
      message: 'Select a Life Area:',
      options,
      maxItems: 15
    });

    if (p.isCancel(areaId) || areaId === 'back') break;

    const areaGoals = goals.filter(g => g.lifeAreaId === areaId);
    
    console.log(`\n🧬 ${C.magenta}${areasMap.get(areaId)}${C.reset}`);
    
    if (areaGoals.length === 0) {
      console.log(` └─ ${C.gray}No goals in this area yet.${C.reset}`);
    }
    
    for (let i = 0; i < areaGoals.length; i++) {
      const g = areaGoals[i];
      const isLastGoal = i === areaGoals.length - 1;
      const branchG = isLastGoal ? '└─' : '├─';
      const pipeG = isLastGoal ? '  ' : '│ ';
      
      console.log(` ${branchG} 🎯 ${C.brightGreen}${g.title}${C.reset}`);
      
      const relatedProjects = projects.filter(pr => pr.goalId === g.$id);
      for (let j = 0; j < relatedProjects.length; j++) {
        const pr = relatedProjects[j];
        const isLastProject = j === relatedProjects.length - 1;
        const branchPr = isLastProject ? '└─' : '├─';
        const pipePr = isLastProject ? '  ' : '│ ';
        console.log(` ${pipeG}   ${branchPr} 📦 ${C.brightBlue}${pr.title}${C.reset}`);
      }
    }
    console.log('');
    await p.text({ message: 'Press ENTER to continue...', initialValue: '' });
  }
}
