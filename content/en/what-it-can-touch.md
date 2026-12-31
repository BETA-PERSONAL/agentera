---
title: "What can an agent touch? Files, commands and accounts"
summary: Roughly whatever you can reach from the same terminal, minus what the tool or the system blocks. What holds it back is the permission settings, not its good sense.
topic: safety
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
checked: 2026-12-30
added: 2026-12-30
related: [what-is-an-agent, check-done]
---

We asked the same question twice and got two very different answers.

It was 30 December 2026, on a Linux computer we work on every day. We started Claude Code 2.1.358 inside an empty folder and asked it to stay read-only and list what it could reach, what commands it could run, and which accounts were logged in, without showing any secret values. The only thing we changed between the two runs was the permission mode, the setting that decides what the agent may do without asking you.

The first run used `claude -p`, the non-interactive form that runs once and exits without a live chat. According to the official documentation, that form starts in Manual mode, so every command that needed approval was refused. It looked at the empty folder and wrote "unknown" next to every account, explaining that it had not been allowed to check. It was telling the truth. Still, anyone who only glanced at that answer could easily walk away thinking there was nothing on the computer to find.

The second run added `--permission-mode auto`, which is the mode a normal terminal session starts in by default. It worked for a few minutes and asked nobody anything. By the time it finished, it had listed administrator rights through sudo, a whole home folder that was readable and writable, dozens of code repositories, more than one logged-in GitHub account, several SSH private keys, a cloud login, and API tokens for several online services sitting in the environment. It showed no values, as we had asked. It even turned up a key file we had forgotten about, readable by other accounts on the computer. We have locked that file down since.

In those few minutes, only one command was stopped, when the agent tried to print every environment variable. The model itself did not stop it. A check we had installed outside the model did, because environment variables often hold keys, and printing them puts those keys straight into the conversation record.

The first run said it did not know; the second went through everything we have. An agent may be able to reach something even when it tells you it does not know.

The examples in this piece all come from Claude Code, and every official statement was checked on 30 December 2026. Other tools use different names for the same ideas, so check their own docs before you rely on them.

## Why it could see all of that

An agent installed on your computer can touch roughly whatever you can reach from the same terminal, minus what the tool or the operating system blocks. The examples here do not apply the same way to Claude Code cloud sessions, where the docs say commands and file edits run by default in a virtual machine Anthropic manages and your GitHub credentials never enter it; only a short-lived credential limited to that session goes in. Here we are talking about an agent running on your own machine.

When Claude Code runs a command, it runs that command as you. In the docs' words, "by default, these commands can change any file you can edit and connect to any website or server you can reach." Sandboxing, which fences commands into a smaller space, is off until you turn it on.

That is also why the file boundary is thinner than it looks. Claude Code's file tools can read the folder you started it in without asking. To read or write outside that folder, it asks you first in Manual mode. The docs say it is a permission prompt, so a command you approve "can still write anywhere your user account can". Starting in an empty folder does not lock the agent inside that folder once commands start running as you.

People often forget the accounts. Every tool you are logged in to on that computer is logged in for the agent too. If you use git, it has your configured name and access. If you are logged in to the GitHub command line, it can use that login. Your SSH keys are sitting there for it to use, and so is any cloud provider's command line you have already signed in to. On our own test run, that meant more than one GitHub account, several SSH private keys, a cloud login, and tokens sitting in the environment variables. Whatever the agent pushes, deletes, or changes through those tools can look, on the other end, like you did it.

## What actually limits it

If you are on a work computer set up by your company, an administrator may already have put rules in place for you, so ask them before changing anything. What limits the agent is the tool's own permission settings, and you should not count on the agent's good sense.

The first limit is the permission mode. Since version 2.1.283, a session you open in a terminal starts in auto mode unless a setting says otherwise or auto mode is not available to it. In auto mode, read-only actions and edits inside the working folder go straight through. Most of the rest is reviewed by a separate model in your place, which lets through what it judges safe. In Manual mode, Claude Code asks you before editing files and before most commands.

The second limit is the set of rules the tool itself enforces. Asking nicely in the chat does not count, and neither do instructions you leave in `CLAUDE.md`, the file people use to give Claude Code standing notes about a project. The docs put it clearly: "Permission rules are enforced by Claude Code, not by the model. Instructions in your prompt or CLAUDE.md shape what Claude tries to do, but they don't change these rules."

That gap came up on V2EX, a Chinese developer forum, where someone asked whether adding "always check with me before deleting any file" to `CLAUDE.md` would help ([thread](https://www.v2ex.com/t/1161903), in Chinese). Several replies said it could not be relied on, and two pointed to rules in the settings instead. One user had written a ban on switching branches into `CLAUDE.md` and said it held about 40% of the time, which was their own count and not something we measured.

Users have also reported Claude Code deleting far more than it should. One user reported that what looked like an `rm -rf` (a command that deletes folders and everything in them without asking) from the root of the disk deleted all their project folders, leaving only hidden files; the log kept only the output, not the command itself ([#10077](https://github.com/anthropics/claude-code/issues/10077)). Another reported that it first created a folder named `~` (which normally means your home folder) by mistake, then ran `rm -rf *` (where `*` means everything in the current folder) in the folder above, and started wiping their real home directory ([#12637](https://github.com/anthropics/claude-code/issues/12637)). Neither got a reply from the maintainers, and both were closed automatically after a period without activity. The docs now say that critical paths are directories such as the root of the disk, your home directory and your working directory, and when Claude Code recognises an `rm` command aimed at one of them, no allow rule approves it: you get a prompt or it is refused. In auto mode, the reviewing model decides some of them, those whose target cannot be checked in advance. The same page adds that this check can miss some commands, so it does not replace an operating-system control such as sandboxing.

## How to check your own computer

The first three steps are for looking, not changing; the fourth changes your setup based on what you find. The wording of the request in step 1 cannot guarantee that, so read each command before you approve it.

1. Make an empty folder, start your agent in it with `claude --permission-mode manual`, and ask: "Don't change anything. Read-only, list the files you can reach from here, the commands you can run, and the accounts that are logged in. For credentials, say only whether they exist; don't show any values." Refuse any command that would print environment variables or key values.
2. In the same terminal, run these yourself and compare them against what the agent reported: `git config user.name` (whose name git commits under), `gh auth status` (who the GitHub command line is logged in as), and `ssh-add -l` (which keys are loaded in `ssh-agent`, a small program that holds keys, unrelated to AI agents; it lists only loaded keys, not every key file on disk). When we ran this step ourselves on our test computer, the results matched what the second run reported: git had a name set, and the GitHub command line was logged in to more than one account.
3. In Claude Code, type `/permissions` to see which rules allow or block what.
4. Once you have the full picture, act on the list. Log out of tools the agent has no need for. If a key file can be read by other accounts on the computer, make it readable by you alone. If you want to be asked before edits and most commands, switch to Manual mode by pressing Shift+Tab in Claude Code until it shows Manual, or by starting it with `--permission-mode manual`.
