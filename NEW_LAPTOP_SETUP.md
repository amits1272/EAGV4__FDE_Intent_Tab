# New laptop setup guide (EAG V4)

A checklist for moving your EAG V4 work to the new laptop next Tuesday. It takes about 30 minutes.

## 0. Before you start: what lives where

| Thing | Where it lives | Do you need to move it? |
|---|---|---|
| Code (Tab Intent Agent) | GitHub: `github.com/amits1272/EAGV4__FDE_Intent_Tab` | No, just clone it |
| Other project (AgenticAI) | GitHub: `github.com/amits1272/AgenticAI` | No, just clone it |
| Gemini API key | aistudio.google.com/apikey (your Google account) | No. Copy it from there when needed, or make a new one |
| Axiom course progress | axiom.theschoolofai.in (your Google sign-in) | No, it's online |
| Claude projects and this chat | claude.ai (your account) | No, it's online |

Nothing important is only on the old laptop, as long as everything is pushed to GitHub. Check that with step 1.

## 1. On the OLD laptop (before Tuesday)

Open PowerShell in each repo folder and run:

```powershell
git status        # should say "nothing to commit, working tree clean"
git push          # sends anything not yet on GitHub
```

If `git status` lists changed files you want to keep, run `git add -A`, then `git commit -m "save before laptop move"`, then `git push`.

## 2. Install the basics on the NEW laptop

Install these in order. Accept the defaults unless noted.

1. **Google Chrome**: google.com/chrome. Sign in with your Google account.
2. **Git**: git-scm.com/download/win
3. **VS Code**: code.visualstudio.com. Tick **"Add to PATH"** during install.
4. **Node.js LTS**: nodejs.org. Some Claude plugins (like Desktop Commander) need it.
5. **Python 3.12+**: python.org. Tick **"Add python.exe to PATH"**.
6. **Claude desktop app**: claude.ai/download. Sign in.
7. **Claude Code**: open **Windows PowerShell** and run:
   ```powershell
   irm https://claude.ai/install.ps1 | iex
   ```
   Close PowerShell, open a new one, and check it with `claude --version`.

After installing, close and reopen PowerShell so the new commands are found.

## 3. Set up your folders and clone the code

Your naming rule: everything goes in `Documents\eagv4\`, all lowercase.

> **Watch out for OneDrive.** On many laptops, "Documents" is really `C:\Users\<you>\OneDrive\Documents`. Keep git repos **out of OneDrive**, because syncing can corrupt the `.git` folder. The commands below use the local path explicitly.

```powershell
mkdir $HOME\Documents\eagv4
cd $HOME\Documents\eagv4
git clone https://github.com/amits1272/EAGV4__FDE_Intent_Tab.git eagv4_fde_intent_tab
git clone https://github.com/amits1272/AgenticAI.git agenticai
dir
```

You should see two folders, `eagv4_fde_intent_tab` and `agenticai`. Open one in VS Code with:

```powershell
code $HOME\Documents\eagv4\eagv4_fde_intent_tab
```

The first time you push from the new laptop, Git opens a browser window to sign in to GitHub. Approve it.

## 4. Install the Tab Intent Agent extension in Chrome

1. Go to `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and pick `C:\Users\<you>\Documents\eagv4\eagv4_fde_intent_tab`.
3. On the Tab Intent Agent card, click **Details**, then **Extension options**. Paste your Gemini key from aistudio.google.com/apikey and click **Save**.
4. Click the puzzle icon, pin **Tab Intent Agent**, open some tabs, and press **Find my missions**.

When you change the code later: run `git pull` in the folder, then click the reload icon on the extension's card.

## 5. Reconnect Claude to the new laptop

1. In the Claude desktop app, sign in, then go to **Settings** and turn on **Computer use** if you want Claude to see your apps.
2. Reinstall any plugins you added (browser-use, Desktop Commander).
3. In this project's thread, ask Claude to connect to your computer and approve the card. Claude will then see the new laptop's name. Check that it matches.

## 6. Quick check that everything works

- [ ] `git --version`, `node --version`, `python --version` and `claude --version` all print a version
- [ ] `Documents\eagv4\` holds `eagv4_fde_intent_tab` and `agenticai`
- [ ] The extension runs and groups your tabs
- [ ] You can sign in to axiom.theschoolofai.in
- [ ] Claude can connect to the new laptop from this project

## Old laptop: after you're done

Once everything works on the new one, you can sign out of Chrome, GitHub and Claude on the old laptop. Delete `%TEMP%\tab-intent-agent-test` and `%TEMP%\tab-intent-agent-profile` there too. Those were temporary test copies.
