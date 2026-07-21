import * as p from '@clack/prompts';
import { C, shortId } from './utils.js';
import { listDocs, createDoc, patchDoc } from './api.js';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

export async function journalMenu(cfg) {
  p.intro(`${C.brightMagenta}Atlas Journal & Captures${C.reset}`);

  while (true) {
    const action = await p.select({
      message: 'What would you like to do?',
      options: [
        { value: 'text', label: '📝 New Text Capture' },
        { value: 'voice', label: '🎙️ New Voice Capture (Deepgram)' },
        { value: 'process', label: '🧠 Process Inbox (AI)' },
        { value: 'view', label: '📚 View Past Captures' },
        { value: 'exit', label: `${C.gray}Exit${C.reset}` }
      ]
    });

    if (p.isCancel(action) || action === 'exit') break;

    if (action === 'text') await textCapture();
    if (action === 'voice') await voiceCapture(cfg);
    if (action === 'process') await processInbox(cfg);
    if (action === 'view') await viewCaptures();
  }
}

async function textCapture() {
  console.log(`${C.gray}Type your thoughts. Press Enter to submit.${C.reset}`);
  const text = await p.text({
    message: 'Thought:',
  });

  if (p.isCancel(text) || !text.trim()) return;

  const s = p.spinner();
  s.start('Saving capture...');
  
  const doc = await createDoc('captures', {
    rawText: text,
    transcript: null,
    type: 'text',
    status: 'raw',
    summary: text.slice(0, 100),
    extractedTasksJson: null,
    extractedMemoriesJson: null,
  });
  
  s.stop(`Saved: ${shortId(doc.$id)}`);
}

// Simple wrapper for Deepgram Nova-2 transcription
async function transcribeAudio(filePath, apiKey) {
  const audioData = fs.readFileSync(filePath);
  const response = await fetch('https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true', {
    method: 'POST',
    headers: {
      'Authorization': `Token ${apiKey}`,
      'Content-Type': 'audio/wav',
    },
    body: audioData
  });
  
  if (!response.ok) throw new Error(`Deepgram API failed: ${response.status}`);
  const data = await response.json();
  return data.results?.channels[0]?.alternatives[0]?.transcript || '';
}

async function voiceCapture(cfg) {
  const apiKey = cfg.deepgramApiKey;
  if (!apiKey) {
    return p.note('DEEPGRAM_API_KEY is not set in your .env file.', 'Error');
  }

  // To record on windows easily without knowing the dshow device name, we can use a tiny PowerShell script to record audio via Win32 APIs, or use ffmpeg with 'default' device if available.
  // Actually, a PowerShell script using `mciSendString` is extremely reliable for built-in microphone on Windows.
  
  const tempFile = path.join(process.cwd(), `atlas_voice_${Date.now()}.wav`);
  const psScript = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class Audio {
    [DllImport("winmm.dll")]
    public static extern long mciSendString(string command, string returnString, int returnLength, IntPtr hwndCallback);
}
'@
[Audio]::mciSendString("open new Type waveaudio Alias recsound", $null, 0, [IntPtr]::Zero)
[Audio]::mciSendString("record recsound", $null, 0, [IntPtr]::Zero)
Write-Host "RECORDING"
Read-Host
[Audio]::mciSendString("save recsound \`"$($args[0])\`"", $null, 0, [IntPtr]::Zero)
[Audio]::mciSendString("close recsound", $null, 0, [IntPtr]::Zero)
  `;
  
  const psPath = path.join(process.cwd(), 'record.ps1');
  fs.writeFileSync(psPath, psScript);

  console.log(`\n${C.brightRed}🔴 RECORDING STARTED${C.reset}`);
  console.log(`${C.gray}Speak your mind... Press ENTER to stop recording.${C.reset}`);
  
  await new Promise((resolve) => {
    const child = spawn('powershell', ['-ExecutionPolicy', 'Bypass', '-File', psPath, tempFile], { stdio: ['inherit', 'pipe', 'pipe'] });
    child.stdout.on('data', (d) => {
      if (d.toString().includes('RECORDING')) {
        // Ready to receive enter
      }
    });
    child.on('close', resolve);
  });

  if (fs.existsSync(psPath)) fs.unlinkSync(psPath);

  if (!fs.existsSync(tempFile)) {
    return p.note('Failed to record audio.', 'Error');
  }

  const s = p.spinner();
  s.start('Transcribing with Deepgram Nova-2...');
  
  try {
    const transcript = await transcribeAudio(tempFile, apiKey);
    s.stop('Transcribed successfully!');
    
    console.log(`\n${C.cyan}Transcript:${C.reset} "${transcript}"\n`);
    
    const action = await p.select({
      message: 'Save this capture?',
      options: [
        { value: 'save', label: 'Save' },
        { value: 'discard', label: 'Discard' }
      ]
    });
    
    if (action === 'save') {
      const doc = await createDoc('captures', {
        rawText: null,
        transcript: transcript,
        type: 'voice',
        status: 'raw',
        summary: transcript.slice(0, 100),
        extractedTasksJson: null,
        extractedMemoriesJson: null,
      });
      p.outro(`Saved Voice Capture: ${shortId(doc.$id)}`);
    }
  } catch (err) {
    s.stop('Error during transcription');
    console.error(err);
  } finally {
    if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
  }
}

async function viewCaptures() {
  const s = p.spinner();
  s.start('Fetching captures...');
  const captures = await listDocs('captures', ['limit(50)', 'orderDesc("$createdAt")']).catch(() => []);
  s.stop('Ready.');

  if (!captures.length) return p.note('No captures found.');

  while (true) {
    const options = captures.map(c => {
      const icon = c.type === 'voice' ? '🎙️' : '📝';
      const status = c.status === 'processed' ? '[Processed]' : '[Raw]';
      const date = new Date(c.$createdAt || Date.now()).toLocaleString();
      const rawString = c.summary || c.transcript || c.rawText || '';
      const textPreview = String(rawString).replace(/\n/g, ' ').slice(0, 40);
      
      return {
        value: c.$id,
        label: `${icon} ${textPreview}...`,
        hint: `${date} ${status}`
      };
    });
    
    options.push({ value: 'exit', label: `${C.gray}← Back to Menu${C.reset}` });
    
    const captureId = await p.select({
      message: 'Past Captures (Select to read):',
      options,
      maxItems: 15
    });
    
    if (p.isCancel(captureId) || captureId === 'exit') break;
    
    const selected = captures.find(c => c.$id === captureId);
    console.log(`\n${C.cyan}Full Transcript / Text:${C.reset}`);
    console.log(selected.transcript || selected.rawText || 'No text content.');
    console.log('');
    
    await p.text({ message: 'Press ENTER to go back...', initialValue: '' });
  }
}

async function processInbox(cfg) {
  const s = p.spinner();
  s.start('Fetching raw inbox items...');
  const captures = await listDocs('captures', ['limit(50)', 'orderDesc("$createdAt")']).catch(() => []);
  const rawCaptures = captures.filter(c => c.status === 'raw' || !c.status);
  s.stop(`Found ${rawCaptures.length} unprocessed captures.`);

  if (!rawCaptures.length) return p.note('Inbox is zero! All captures processed.', 'Inbox Zero');

  // Let user pick which one to process to save GPU
  const options = rawCaptures.map(c => {
    const text = c.transcript || c.rawText || '';
    return {
      value: c.$id,
      label: `${c.type === 'voice' ? '🎙️' : '📝'} ${text.slice(0, 50).replace(/\n/g, ' ')}...`
    };
  });
  options.push({ value: 'exit', label: `${C.gray}Cancel${C.reset}` });

  const captureId = await p.select({
    message: 'Select a capture to process:',
    options,
    maxItems: 10
  });

  if (p.isCancel(captureId) || captureId === 'exit') return;

  const target = rawCaptures.find(c => c.$id === captureId);
  const textContent = target.transcript || target.rawText;
  
  console.log(`\n${C.cyan}Processing:${C.reset} "${textContent}"\n`);
  
  const ollamaSpinner = p.spinner();
  ollamaSpinner.start(`Waking up ${cfg.ollamaModel}...`);
  
  const prompt = `You are an AI assistant parsing a user's raw brain dump journal entry.
Extract actionable TASKS from the text.
Return ONLY valid JSON in this exact format:
{
  "tasks": [
    { "title": "Task title here", "priority": "medium" }
  ]
}
If no tasks are found, return { "tasks": [] }.
Do not include any markdown formatting, markdown code blocks, or conversational text. Just the raw JSON object.

Text to process:
"""
${textContent}
"""`;

  try {
    const res = await fetch(`${cfg.ollamaUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: cfg.ollamaModel, prompt, stream: false, options: { temperature: 0 } }),
    });
    
    if (!res.ok) throw new Error(`Ollama failed: ${res.status}`);
    const data = await res.json();
    
    ollamaSpinner.stop('Inference complete.');
    
    let jsonStr = data.response;
    // Strip markdown code block if ollama ignored the prompt
    if (jsonStr.includes('\`\`\`json')) {
      jsonStr = jsonStr.split('\`\`\`json')[1].split('\`\`\`')[0].trim();
    } else if (jsonStr.includes('\`\`\`')) {
      jsonStr = jsonStr.split('\`\`\`')[1].split('\`\`\`')[0].trim();
    }
    
    const parsed = JSON.parse(jsonStr);
    
    if (!parsed.tasks || parsed.tasks.length === 0) {
      console.log(`${C.gray}No actionable tasks found in this capture.${C.reset}`);
      await patchDoc('captures', target.$id, { status: 'processed' });
      return;
    }
    
    console.log(`\n${C.brightGreen}Extracted Tasks:${C.reset}`);
    parsed.tasks.forEach((t, i) => console.log(`${i+1}. ${t.title} [${t.priority}]`));
    console.log('');
    
    const action = await p.select({
      message: 'Approve these tasks?',
      options: [
        { value: 'approve', label: '✅ Approve & Add to Tasks' },
        { value: 'discard', label: '❌ Discard Tasks' },
        { value: 'cancel', label: 'Cancel' }
      ]
    });
    
    if (action === 'approve') {
      const saveSpinner = p.spinner();
      saveSpinner.start('Saving tasks...');
      for (const t of parsed.tasks) {
        await createDoc('tasks', {
          title: t.title,
          status: 'todo',
          priority: t.priority || 'medium',
          lifeAreaId: '2', // Default to generic area, can be enhanced later
          notes: `Extracted from capture: ${target.$id}`
        });
      }
      await patchDoc('captures', target.$id, { status: 'processed' });
      saveSpinner.stop('Tasks saved to Atlas!');
    } else if (action === 'discard') {
      await patchDoc('captures', target.$id, { status: 'processed' });
      console.log(`${C.gray}Marked capture as processed without saving tasks.${C.reset}`);
    }
    
  } catch (err) {
    ollamaSpinner.stop('Failed to process with AI.');
    console.error(err);
  }
}

export async function interactiveEod(cfg) {
  const today = new Date().toISOString().slice(0, 10);
  const [taskDocs, sessionDocs, habitLogDocs, habitDocs] = await Promise.all([
    listDocs('tasks').catch(() => []),
    listDocs('focus_sessions').catch(() => []),
    listDocs('habit_logs', ['limit(500)']).catch(() => []),
    listDocs('habits').catch(() => []),
  ]);
  
  const doneToday = taskDocs.filter(t => t.status === 'done' && t.completedAt && t.completedAt.startsWith(today));
  const focusToday = sessionDocs.filter(s => s.startedAt && s.startedAt.startsWith(today)).reduce((sum, s) => sum + (Number(s.actualMin) || Number(s.plannedMin) || 0), 0);
  const habitsDone = habitLogDocs.filter(l => l.date && l.date.startsWith(today) && ['completed', 'done'].includes(l.completionStatus || l.status));

  console.log('\n' + C.brightMagenta + '=== END OF DAY REFLECTION ===' + C.reset);
  console.log(C.gray + 'Focus Time Today: ' + C.reset + focusToday + ' minutes');
  
  if (doneToday.length > 0) {
    console.log(C.brightGreen + '\nTasks Completed:' + C.reset);
    doneToday.forEach(t => console.log(C.gray + ' - ' + C.reset + t.title));
  } else {
    console.log(C.gray + '\nTasks Completed: 0' + C.reset);
  }

  if (habitsDone.length > 0) {
    console.log(C.brightBlue + '\nHabits Logged:' + C.reset);
    habitsDone.forEach(h => {
        const hDoc = (habitDocs.find(t => t.$id === h.habitId) || h);
        const disp = hDoc.habitName || hDoc.title || h.habitId || 'Unknown';
        console.log(C.gray + ' - ' + C.reset + disp + C.green + ' [Completed]' + C.reset);
    });
  } else {
    console.log(C.gray + '\nHabits Logged: 0' + C.reset);
  }
  console.log('');

  let transcript = '';
  
  console.log(C.cyan + 'Brain dump your thoughts about today (What went well? What didn\'t?)' + C.reset);
  let dump = await p.text({ message: 'Journal:' });
  if (p.isCancel(dump) || !dump.trim()) return;
  transcript += 'Me: ' + dump + '\n';
  
  while (true) {
    const action = await p.select({
      message: 'What next?',
      options: [
        { value: 'dig', label: '🧠 Dig Deeper (AI Questions)' },
        { value: 'finish', label: '✅ Finish & Save to Atlas' }
      ]
    });
    
    if (p.isCancel(action) || action === 'finish') break;
    
    const s = p.spinner();
    s.start('Atlas is thinking...');
    
    const prompt = `Based on this journal entry, ask 3 probing, unique, and deep psychological or strategic questions to help the user reflect further on their day. Provide ONLY a JSON array of strings containing the questions, like ["Q1", "Q2", "Q3"]. No other text.\n\nJournal Transcript:\n${transcript}`;
    
    try {
      const res = await fetch(`${cfg.ollamaUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: cfg.ollamaModel, prompt, stream: false, options: { temperature: 0.7 } }),
      });
      const data = await res.json();
      let raw = data.response.trim();
      if (raw.includes('[')) {
        raw = raw.slice(raw.indexOf('['), raw.lastIndexOf(']') + 1);
      }
      const questions = JSON.parse(raw);
      s.stop('Questions generated.');
      
      const qOptions = questions.map(q => ({ value: q, label: q }));
      qOptions.push({ value: 'cancel', label: C.gray + 'Cancel' + C.reset });
      
      const chosenQ = await p.select({ message: 'Choose a question to answer:', options: qOptions });
      if (p.isCancel(chosenQ) || chosenQ === 'cancel') continue;
      
      transcript += 'Atlas: ' + chosenQ + '\n';
      
      const answer = await p.text({ message: 'Answer:' });
      if (p.isCancel(answer)) continue;
      transcript += 'Me: ' + answer + '\n';
      
    } catch (err) {
      s.stop('Failed to generate questions.');
      console.error(err.message);
    }
  }
  
  const s2 = p.spinner();
  s2.start('Saving to cloud...');
  
  try {
    await createDoc('reviews', {
      type: 'daily',
      date: today,
      periodStart: today,
      periodEnd: today,
      title: 'Daily Reflection ' + today,
      atlasRecap: 'Generated via CLI',
      journalContent: transcript,
      aiAnalysis: '',
      status: 'approved',
      mood: 3
    });
    s2.stop('Successfully saved to Atlas Reviews collection!');
  } catch (err) {
    s2.stop('Failed to save.');
    console.error(err);
  }
}
