# Atlas CLI

Fast terminal controls for AtlasOS.

## Quick use

```powershell
cd artifacts\atlas-cli
.\atlas.cmd tasks
.\atlas.cmd now
.\atlas.cmd start 1
.\atlas.cmd done 1
.\atlas.cmd capture "idea or note"
.\atlas.cmd habits
.\atlas.cmd habit log 1
.\atlas.cmd ask "what should I focus on?"
```

Short aliases:

```powershell
.\atlas.cmd t
.\atlas.cmd n
.\atlas.cmd s 1
.\atlas.cmd done 1
.\atlas.cmd c "idea"
.\atlas.cmd h
```

Run `tasks`, use the number in the first column, then run `s 1` or `done 1`. `now` starts the first task immediately. `start` records a focus session and adds focus minutes to the task. It does not mark the task done unless you pass `--complete`.
