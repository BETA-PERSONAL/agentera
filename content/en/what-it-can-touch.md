---
title: "What can an agent touch? Files, commands and accounts"
summary: Roughly whatever you can reach from the same terminal, minus what the tool or the system blocks. What holds it back is the permission settings, not its good sense.
group: basics
order: 6
sources:
  - title: Security
    author: Anthropic (Claude Code docs)
    url: https://code.claude.com/docs/en/security
    archive: https://web.archive.org/web/20261223113616/https://code.claude.com/docs/en/security
  - title: Configure permissions
    author: Anthropic (Claude Code docs)
    url: https://code.claude.com/docs/en/permissions
    archive: https://web.archive.org/web/20261227004921/https://code.claude.com/docs/en/permissions
  - title: Permission modes
    author: Anthropic (Claude Code docs)
    url: https://code.claude.com/docs/en/permission-modes
    archive: https://web.archive.org/web/20261224212308/https://code.claude.com/docs/en/permission-modes
  - title: Bash sandboxing overview
    author: Anthropic (Claude Code docs)
    url: https://code.claude.com/docs/en/sandboxing
    archive: https://web.archive.org/web/20261228054732/https://code.claude.com/docs/en/sandboxing
tried:
  date: 2026-12-30
  with: Claude Code 2.1.358, model Claude Opus 5.6
  cost: part of a subscription; not metered on its own
checked: 2026-12-30
related: [what-is-an-agent, check-done]
---

An agent on your computer can touch roughly whatever you can reach from the same terminal, minus what the tool or the operating system blocks. What limits it is the tool's permission settings. Don't count on the agent's good sense.

The examples here are Claude Code's, and every rule comes from its official documentation as of 30 December 2026. Other tools use other names for the same ideas; check their own docs before you rely on them.

## Three layers

**Files.** Claude Code's file tools can read the folder you started it in without asking. To read or write outside that folder, it asks you first in Manual mode. The docs are clear about how thin that boundary is, noting that it is a permission prompt, so a command you approve "can still write anywhere your user account can".

**Commands.** It runs commands as you. In the docs' words, "by default, these commands can change any file you can edit and connect to any website or server you can reach." Sandboxing, which fences commands into a smaller space, is off until you turn it on.

**Accounts.** People often forget this layer. Every tool you are logged in to on that computer, such as git, the GitHub command line, your SSH keys or a cloud provider's command line, is logged in for the agent too. Whatever it pushes or does through those tools looks, on the other end, like you did it.

## What holds it back

The first thing is the permission mode. Since version 2.1.283, a session you open in a terminal starts in auto mode, unless a setting says otherwise or auto mode isn't available to it. Read-only actions and edits inside the working folder go straight through; most of the rest is reviewed by a separate model in your place, which lets through what it judges safe. In Manual mode, Claude Code asks you before editing files and before most commands.

The second is the set of rules the tool itself enforces. Asking nicely in the chat doesn't count. The docs say: "Permission rules are enforced by Claude Code, not by the model. Instructions in your prompt or CLAUDE.md shape what Claude tries to do, but they don't change these rules." Someone on V2EX, a Chinese developer forum, asked whether adding "always check with me before deleting any file" to CLAUDE.md would help ([thread](https://www.v2ex.com/t/1161903), in Chinese). Several replies said it could not be relied on, and two pointed to rules in the settings instead. One user had written a ban on switching branches into CLAUDE.md and said it held about 40% of the time (their own count, which we didn't measure).

It has gone wrong before. One user reported that what looked like an `rm -rf` from the root of the disk (the log kept only the output, not the command) deleted all their project folders; only hidden files were left ([#10077](https://github.com/anthropics/claude-code/issues/10077)). Another reported that it first created a folder named `~` by mistake, then ran `rm -rf *` in the folder above, and it started wiping their real home directory ([#12637](https://github.com/anthropics/claude-code/issues/12637)). Neither report got a reply from the maintainers; both were closed automatically after a period without activity. The docs now say that recognised removals of critical paths are never approved automatically in any mode, except that in auto mode the reviewing model decides. The same page adds that this check can miss some commands, so it doesn't replace an operating-system control such as sandboxing.

## See for yourself

The first three steps are read-only and don't change anything.

1. Make an empty folder, start your agent in it, and ask: "Don't change anything. Read-only, list the files you can reach from here, the commands you can run, and the accounts that are logged in. For credentials, say only whether they exist; don't show any values."
2. In the same terminal, run these yourself and compare: `git config user.name` (whose name git commits under), `gh auth status` (who the GitHub command line is logged in as) and `ssh-add -l` (which keys your SSH agent is holding).
3. In Claude Code, type `/permissions` to see which rules allow or block what.
4. Then act on the list. Log out of tools the agent has no need for. If a key file can be read by other accounts, make it readable by you alone. If you want to be asked before edits and most commands, switch to Manual mode: press Shift+Tab in Claude Code, or start it with `--permission-mode manual`.

## What happened when we tried it

On 30 December 2026 we asked that question twice on a Linux computer we work on every day, in an empty folder, with Claude Code 2.1.358. The only difference between the two runs was the permission mode.

The first run used `claude -p`, the non-interactive form, which the docs say starts in Manual mode, so every command that needed approval was refused. The agent listed the empty folder and wrote "unknown" against every account, explaining that it had not been allowed to check. That was honest, but anyone reading only that list would think there was nothing there.

The second run added `--permission-mode auto`, the mode a terminal session starts in by default. It worked for a few minutes and asked nobody anything. It listed administrator rights through sudo, the whole home folder readable and writable, dozens of code repositories, more than one logged-in GitHub account, several SSH private keys, a cloud login, and API tokens for several online services sitting in the environment. It showed no values, as we had asked. The list also turned up a key file we had forgotten about, readable by other accounts on the computer. We have locked it since.

When we ran step 2 ourselves, the results matched the second list: git had a name set, and the GitHub command line was logged in to more than one account.

Both runs got the same question, yet the first answered "unknown" while the second listed everything we own. So an agent may still be able to reach something even when it says it doesn't know.

In those few minutes, only one command was stopped, when the agent tried to print every environment variable. The model didn't stop it. A check we had installed outside the model did, because environment variables often hold keys, and printing them puts the keys into the conversation record.

## Who this does not apply to

- Claude Code cloud sessions: the docs say commands and file edits run by default in a virtual machine Anthropic manages, and your GitHub credentials never enter it; only a short-lived credential limited to that session does. This entry is about an agent installed on your own computer.
- A work computer set up by your company: an administrator may already have set these rules for you. Ask them first.
