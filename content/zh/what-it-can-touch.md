---
title: agent 能动你的什么：文件、命令、账号
summary: 你在同一个终端里能碰到的，agent 基本都能碰到，再减去工具和系统拦下的那部分；拦它的是权限设置，不是它的自觉。
group: basics
order: 6
sources:
  - title: Security
    author: Anthropic（Claude Code 文档）
    url: https://code.claude.com/docs/en/security
    archive: https://web.archive.org/web/20261223113616/https://code.claude.com/docs/en/security
  - title: Configure permissions
    author: Anthropic（Claude Code 文档）
    url: https://code.claude.com/docs/en/permissions
    archive: https://web.archive.org/web/20261227004921/https://code.claude.com/docs/en/permissions
  - title: Permission modes
    author: Anthropic（Claude Code 文档）
    url: https://code.claude.com/docs/en/permission-modes
    archive: https://web.archive.org/web/20261224212308/https://code.claude.com/docs/en/permission-modes
  - title: Bash sandboxing overview
    author: Anthropic（Claude Code 文档）
    url: https://code.claude.com/docs/en/sandboxing
    archive: https://web.archive.org/web/20261228054732/https://code.claude.com/docs/en/sandboxing
tried:
  date: 2026-12-30
  with: Claude Code 2.1.358，模型 Claude Opus 5.6
  cost: 订阅内，没有单独计量
checked: 2026-12-30
related: [what-is-an-agent, check-done]
---

简单说：你在同一个终端里能碰到的东西，装在你电脑上的 agent 基本都能碰到，再减去工具和系统拦下的那部分。能拦住它的是工具的权限设置，别指望它自觉。

下面以 Claude Code 为例，说法都来自它的官方文档（2026 年 12 月 30 日查）。别的工具名字不同，道理相通，用之前查一下它自己的文档。

## 三层

**文件。** 你在哪个文件夹里启动它，它的读文件工具就能不问一声读那里的东西；要读写外面的文件，Manual 模式下会先问你。可文档也说了，这道边界只是“问一声”：你批准过的命令，照样能写到你这个系统账号能写的任何地方。

**命令。** 它跑命令，用的就是你的身份。文档原话：默认情况下，这些命令能改动任何你能编辑的文件，能连上任何你能连上的网站和服务器。能把命令关在一个小范围里的“沙箱”，默认是关着的。

**账号。** 这一层最容易忘。你在这台电脑上登录过的工具，比如 git、GitHub 的命令行、SSH 钥匙、云服务的命令行，对它来说也是登录着的。它推上去的代码、用这些工具做的事，在对方那里看起来就是你做的。

## 谁在拦

一是权限模式。Claude Code 从 2.1.283 版起，在终端里直接打开的会话默认是 auto 模式（前提是没有设置另作规定，而且这个会话用得了 auto）：只读的操作和工作文件夹里的改动直接放行，其余大部分由另一个模型替你审，判断不危险就放行。Manual 模式下，改文件、跑大多数命令之前都会问你。

二是写死在工具里的规则，跟你在聊天里叮嘱它的不是一回事。文档说得很清楚：权限规则由 Claude Code 执行，不由模型执行；你在提示里或 CLAUDE.md 里写的话，只影响它“想做什么”，改变不了这些规则。V2EX 上有人问，在 CLAUDE.md 里加一句“删除任何文件之前必须和我确认”有没有用（[原帖](https://www.v2ex.com/t/1161903)），好几条回帖说靠不住，有两条建议改在设置里加规则；有位用户说，自己在 CLAUDE.md 里写了禁止切换分支，试下来大约四成时候管用，这是这位用户自己的统计。

这种事真的发生过。有用户报告，看起来是一条从根目录删起的 `rm -rf`（日志里只留下了输出，没留下命令本身），删掉了这位用户所有的项目文件夹，只剩下隐藏文件（[#10077](https://github.com/anthropics/claude-code/issues/10077)）；另一位报告，它先误建了一个名叫 `~` 的文件夹，接着在上一层执行 `rm -rf *`，结果开始清空真正的家目录（[#12637](https://github.com/anthropics/claude-code/issues/12637)）。两份报告都没有维护者回复，后来因为长期没动静被自动关闭。现在的文档写明，认得出的删除关键路径的命令，任何模式都不会自动放行，只有 auto 模式交给审核模型去判断；同一页也说，这道检查会漏掉一些命令，代替不了沙箱这类操作系统层面的限制。

## 自己看一眼

前三步只读，什么都不改；第四步才动手。

1. 新建一个空文件夹，在里面打开 agent，对它说：不要修改任何东西，只读地列出你从这里能碰到的文件、能运行的命令、已经登录的账号；凭据只说有没有，不要显示值。
2. 在同一个终端里自己跑一遍，对照它的清单：`git config user.name`（git 用谁的名字提交）、`gh auth status`（GitHub 命令行登录了谁）、`ssh-add -l`（SSH 钥匙管家里有几把钥匙）。
3. 在 Claude Code 里输入 `/permissions`，看看现在有哪些放行和禁止的规则。
4. 照着清单收拾：它用不着的工具，就退出登录；别人也能读的密钥文件，改成只有你自己能读；想让它改东西、跑命令之前先问你，就切到 Manual 模式（在 Claude Code 里按 Shift+Tab，或者启动时加 `--permission-mode manual`）。

## 我们试的

2026 年 12 月 30 日，我们在一台日常干活的 Linux 电脑上，在空文件夹里用 Claude Code 2.1.358 问了上面那句话，问了两次，只差一个模式。

第一次用 `claude -p`，这种不交互的方式按文档从 Manual 模式起步，要批准的命令都被拒了。它只列出了空文件夹，账号一栏全写“未知”，并说明是因为命令没被批准。它很老实，可你要是只看这份清单，会以为什么都没有。

第二次加上 `--permission-mode auto`，也就是终端里的默认模式。它跑了几分钟，一次也没问人，列出来的是：管理员权限（sudo）、整个家目录可读可写、几十个代码仓库、不止一个已登录的 GitHub 账号、几把 SSH 私钥、一个云服务的登录，还有环境变量里好几个在线服务的 API 令牌。它按我们的要求没显示任何值。清单里还翻出一个我们早忘了的密钥文件，这台电脑上别的账号也能读；我们已经把它锁上了。

我们自己跑第 2 步那几条命令，结果和第二份清单对得上：git 有名字，GitHub 命令行登录着不止一个账号。

问的是同一个问题，第一次它答“不知道”，第二次却把家底翻了个遍，可见它说“不知道”的时候，未必真的碰不到。

那几分钟里只有一条命令被拦下，就是它想把全部环境变量打出来看的那条。这回模型没拦，拦住它的是我们在模型外面装的一道检查，因为环境变量里常常放着密钥，一打出来就进了对话记录。

## 不适合谁

- 用 Claude Code 的云端会话：文档说，命令和改文件默认在 Anthropic 管理的虚拟机里跑，你的 GitHub 凭据不进虚拟机，进去的只是一张限这次会话用的短期凭据。本篇说的是装在你自己电脑上的那种。
- 公司统一配置过的电脑：管理员可能已经替你定了规则，先问问管理员。
