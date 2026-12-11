# remote-lab — 从 shell 建目录到 `git init` 到 SSH 远端到 CI

> 位置：`D:\projects\tools\git-practice\sandbox\remote-lab\`
> 用途：在一个空目录里，先用 shell 把目录建出来，再从零建仓、连 GitHub（SSH）、推到远端、跑通一条 CI。
> 这个目录被 `git-practice\.gitignore` 的 `sandbox/*` 规则忽略，**不会进任何真实仓**，可以随便做实验。
> 卡点记进 `D:\projects\tools\git-practice\LEARNING-LOG.md`（四问格式：现象 / 我试了什么 / 最后怎么过的 / 下次怎么更快）。

---

## 〇、这一课在练什么

| 层 | 你要能回答的问题 |
|---|---|
| shell | 我现在在哪个目录？这个目录是怎么建出来的？删它会不会误伤别处？ |
| 本地仓 | `.git` 在哪个目录？一个文件夹凭什么算“仓”？ |
| 暂存区 | 工作区 → 暂存区 → 提交，三个状态怎么互相转换？ |
| 远端 | `origin` 是什么？一个名字还是一个地址？ |
| 认证 | 为什么 `git@github.com:...` 走密钥，`https://github.com/...` 走令牌？ |
| 推送 | `push -u` 里的 `-u` 到底记下了什么？ |
| CI | 推上去之后，谁在跑？日志在哪？红了怎么定位？ |

全程只用**你自己的私有仓**，不碰任何现有项目。

---

## 第 0 步：shell 起步（PowerShell）

本机用的是 PowerShell 7（`pwsh`）。它的核心特点只有一句：**管道传的是对象，不是文本**。后面所有命令的解释都建立在这上面。

### 0.1 我在哪

```powershell
Get-Location
$PWD.Path
```

| 命令 | 说明 |
|---|---|
| `Get-Location` | 打印当前目录，别名 `pwd`、`gl` |
| `$PWD` | 同名对象，`.Path` 取字符串形式。在拼路径时比字符串拼接可靠 |

期望输出 `D:\projects\tools\git-practice\sandbox` 或类似。**先知道自己在哪，再谈建东西**——这是 shell 里最容易出错的地方，也是后面 git 命令“作用到哪个仓”的决定因素。

### 0.2 建目录

```powershell
New-Item -ItemType Directory -Name scratch
Test-Path scratch
New-Item -ItemType Directory -Name scratch
```

> 练的是 `scratch` 而不是手册所在的 `remote-lab`：本手册就在那个目录里，拿它做删除练习会把手册一起删掉。

| 片段 | 作用 | 注意 |
|---|---|---|
| `New-Item` | 造新东西（文件或目录） | 别名 `mkdir`、`md`、`ni` 都行，但**脚本里写全名** |
| `-ItemType Directory` | 指定类型，不写默认造**文件** | 这是 PowerShell 与 bash `mkdir` 最大的差异 |
| `-Name remote-lab` | 名字。只给名字就在当前目录下建 | 给绝对路径也行，如 `-Name D:\tmp\x` |

第三条会报错：

```
New-Item : An item with the specified name D:\...\remote-lab already exists.
```

这是**好事**：它不会静默覆盖。想要“已存在也不报错”，加 `-Force`：

```powershell
New-Item -ItemType Directory -Name scratch -Force | Out-Null
```

`| Out-Null` 是把返回的对象丢掉，避免屏幕刷出目录信息。`|` 在这里就是管道——传的是对象，`Out-Null` 接住后什么也不输出。

### 0.3 进目录、看内容

```powershell
Set-Location scratch
Get-Location
Get-ChildItem
Get-ChildItem -Force
```

| 命令 | 别名 | 说明 |
|---|---|---|
| `Set-Location remote-lab` | `cd` | 相对路径基于**当前目录**解析 |
| `Get-ChildItem` | `ls`、`dir`、`gci` | 列内容；空目录**什么也不输出**（不报错） |
| `Get-ChildItem -Force` | — | 连隐藏项一起列。`.git` 目录就是隐藏属性的，不加 `-Force` 看不见 |

`cd` 的三种写法，含义完全不同：

```powershell
cd ..            # 上一级
cd \             # 当前盘的根，即 D:\
cd D:\projects   # 绝对路径；跨盘时不需要先切盘符
```

在 cmd 里跨盘要 `D:` 再 `cd`，PowerShell 不需要。**这是 `cd` 报“找不到路径”时最常见的原因之一**：你以为跨盘失败，其实是路径拼错。

### 0.4 建文件、写内容

```powershell
New-Item -ItemType File -Name notes.txt
Set-Content -Path notes.txt -Value '第一行'
Add-Content -Path notes.txt -Value '第二行'
Get-Content notes.txt
```

| 命令 | 行为 |
|---|---|
| `New-Item -ItemType File` | 建空文件；父目录不存在会报错 |
| `Set-Content` | **覆盖**写入。每次调用都从空开始 |
| `Add-Content` | **追加**。不覆盖，末尾换行 |
| `Get-Content` | 逐行读，输出是一个**字符串数组**，不是一个字符串 |

最后一条的输出：

```
第一行
第二行
```

看起来像两行文本，实际是 `@('第一行','第二行')` 这样一个数组。这决定了后面 `Select-Object -First 1`、`Measure-Object -Line` 这类命令能直接作用在它上面。

想连成单个字符串用 `-Raw`：

```powershell
$t = Get-Content notes.txt -Raw
$t.GetType().Name     # String，而不是 Object[]
```

### 0.5 读文件的常用姿势

```powershell
Get-Content notes.txt -TotalCount 1     # 前 1 行
Get-Content notes.txt -Tail 1           # 末 1 行
Select-String -Path notes.txt -Pattern '第二'
```

`Select-String` 是“文件里的 grep”，输出的是**匹配对象**（带行号 `LineNumber`、`Line`、`Path`），不是纯文本。这也是 PowerShell 对象模型的好处：你能直接 `(...).LineNumber` 取值。

### 0.6 判断存在，别猜

```powershell
Test-Path notes.txt
Test-Path -PathType Container remote-lab
```

`Test-Path` 返回 `True`/`False`，`-PathType` 可区分 `Container`（目录）与 `Leaf`（文件）。**任何要删除或覆盖的操作之前，都先 `Test-Path`**，比事后补救省事。

### 0.7 删除，先预演

```powershell
Remove-Item notes.txt -WhatIf
Remove-Item notes.txt
```

| 片段 | 作用 |
|---|---|
| `Remove-Item` | 删；别名 `rm`、`del` |
| `-WhatIf` | **只报告“会删什么”，不真删**。所有支持它的 cmdlet 都该先跑一次 |
| `-Recurse` | 目录 + 内容一起删（删目录必须加） |
| `-Force` | 连隐藏/只读一起删 |

`-WhatIf` 输出类似 `What if: Performing the operation "Remove File" on target "D:\...\notes.txt"`。这是本课唯一一条安全习惯，请养成。

### 0.8 管道传对象（本步最重要）

```powershell
Get-ChildItem | Select-Object -First 3
Get-ChildItem | Where-Object { $_.Name -like '*.txt' }
Get-ChildItem | Measure-Object | Select-Object -ExpandProperty Count
```

| 片段 | 含义 |
|---|---|
| `\|` | 把左边输出的**对象**交给右边 |
| `Select-Object -First 3` | 取前 3 个对象 |
| `Where-Object { $_.Name -like '*.txt' }` | 按条件过滤；`$_` 是“当前这个对象” |
| `Measure-Object` | 计数；`.Count` 在结果对象上 |

这跟 bash 的 `|` 完全不同：bash 传的是**字节流**，所以需要 `grep`/`awk`/`cut` 去切文本；PowerShell 传的是**带属性的对象**，所以能 `$_.Name`、`$_.Length` 直接取字段。**理解这一点，后面读 `gh`、`git` 的输出就不费劲了。**

### 第 0 步判据

| # | 能不看笔记做到 | 验法 |
|---|---|---|
| 1 | 说清 `New-Item` 不加 `-ItemType` 会造什么 | 口述：文件 |
| 2 | 说清 `Set-Content` 与 `Add-Content` 的区别 | 口述：覆盖 vs 追加 |
| 3 | 用 `-WhatIf` 预演一次删除 | 实际操作一次 |
| 4 | 说清 `Get-Content` 的返回类型 | `(...).GetType().Name` 看 |

---

## 第 1 步：建仓（回到 git）

先回到手册目录，把 `scratch` 清干净（这一步本身就是一次删除练习）：

```powershell
Set-Location ..
Remove-Item scratch -Recurse -WhatIf
Remove-Item scratch -Recurse -Force
Get-Location
Test-Path .git
git rev-parse --show-toplevel
ssh -T git@github.com
```

判据：

| 命令 | 期望 |
|---|---|
| `Get-Location` | `...\git-practice\sandbox\remote-lab` |
| `Test-Path .git` | `False`（还没建仓） |
| `git rev-parse --show-toplevel` | 回 **`D:/projects/tools`** —— 父目录 `tools` 是仓，git 一路向上找到了它 |
| `ssh -T git@github.com` | `Hi glassflowersea! ...` |

最后一条报 `Permission denied` 就先回去把 SSH 修好，否则第 8 步会失败。

> **SSH 不通怎么办**：如果 `ssh -T` 报 `Connection closed` 或 `banner exchange timed out`，说明网络层把 SSH 封了（常见于代理节点不放行 `ssh.github.com`）。这时不用卡在这里——第 7、8 步都有 HTTPS 变体，其余步骤完全一样。判断方式：`curl -I https://github.com` 返回 200 就说明 HTTPS 通道是好的。

`git rev-parse --show-toplevel` 回父仓这件事本身就是一课：**在子目录里敲 git 命令，作用对象是最近的祖先仓**。下面 `git init` 之后它会变成 `.../remote-lab`，这个变化是“你已经有了自己的仓”的唯一硬证据。

```powershell
git init -b main
git rev-parse --show-toplevel
git status
```

| 命令 | 逐行解释 | 期望输出 |
|---|---|---|
| `git init -b main` | 建 `.git`，把初始分支命名 `main` | `Initialized empty Git repository in D:/projects/tools/git-practice/sandbox/remote-lab/.git/` |
| `git rev-parse --show-toplevel` | 打印仓根 | `D:/projects/tools/git-practice/sandbox/remote-lab` |
| `git status` | 三区状态 | `On branch main` / `No commits yet` |

**为什么必须 `-b main`**：本机没设 `init.defaultBranch`，不指定就建 `master`。GitHub 上的仓默认是 `main`，本地对不上，每次推送都要额外解释。

---

## 第 2 步：造第一个文件，看清三区

```powershell
Set-Content -Path hello.py -Value 'print("hello from remote-lab")' -Encoding utf8
git status
git status --short
```

期望：

```
On branch main
No commits yet
Untracked files:
        hello.py
```

```
?? hello.py
```

`??` 是 **untracked**：文件在磁盘上，git 完全不知道它。

---

## 第 3 步：暂存，并看清“暂存区里到底有什么”

```powershell
git add hello.py
git status --short
git diff --staged
```

| 命令 | 作用 |
|---|---|
| `git add hello.py` | 把当前内容快照进暂存区（index） |
| `git status --short` | 期望 `A  hello.py`（`A` = added） |
| `git diff --staged` | 比较**暂存区 vs HEAD**；HEAD 还不存在，所以显示“将要提交的全部内容” |

关键认知：`add` 存的是**那一刻的文件内容副本**，不是“文件名登记”。

---

## 第 4 步：第一次提交

```powershell
git commit -m "init: hello 脚本"
git log --oneline
git status
```

期望 `[main (root-commit) 1a2b3c4] init: hello 脚本` 加 `1 file changed, 1 insertion(+)`。`root-commit` 表示根提交（没有父提交）。

---

## 第 5 步：三个区的差异，一次看清

```powershell
Add-Content hello.py 'print("第二行")'
git status --short
git diff
git diff --staged
```

| 命令 | 比较对象 | 结果 |
|---|---|---|
| `git status --short` | 工作区 vs 暂存区 vs HEAD | ` M hello.py`（前导空格 = 改了但没 add） |
| `git diff` | **工作区 vs 暂存区** | 显示 `+print("第二行")` |
| `git diff --staged` | **暂存区 vs HEAD** | 空（还没 add） |

```
工作区  --git add-->  暂存区  --git commit-->  提交(HEAD)
   ↑                     ↑
   └── git diff ─────────┘   （工作区 vs 暂存区）
                         └── git diff --staged ── （暂存区 vs HEAD）
```

### add 的是一次快照

```powershell
git add hello.py
Add-Content hello.py '# 这行在 add 之后写的'
git diff            # 会显示最后这行
git commit -m "feat: 加第二行"   # 提交的是 add 时的内容
```

---

## 第 6 步：建远端仓（只建仓，不推送）

```powershell
gh repo view glassflowersea/remote-lab 2>&1 | Select-Object -First 1
gh repo create remote-lab --private --description "git init → SSH → CI 全链路练习仓"
gh repo view glassflowersea/remote-lab --json name,visibility,defaultBranchRef
```

| 片段 | 作用 | 为什么这么写 |
|---|---|---|
| `gh repo view ...` | 先查名字是否被占用 | 报 `Could not resolve to a Repository` 说明空闲 |
| `--private` | 建私有仓 | 你的规矩：所有仓一律私有 |
| 不加 `--source . --push` | **只建远端仓，不推送** | 加了会自动配好远端并推一次，你会错过第 7 步 |

核对 `visibility` 必须是 `PRIVATE`。这一步只调用 GitHub API，**本地仓毫不知情**——`git remote -v` 仍是空的。

---

## 第 7 步：手动接远端

```powershell
git remote add origin git@github.com:glassflowersea/remote-lab.git
git remote -v
git remote show origin
```

| 片段 | 含义 |
|---|---|
| `origin` | **只是一个本地别名**，不是服务器也不是协议。叫 `upstream`、`apple` 都行 |
| `git@` | SSH 协议 + 登录名 `git`。GitHub 不看这个名字，靠公钥认人 |
| `github.com:owner/repo.git` | 冒号前是主机，冒号后是路径（SCP 风格写法） |

两种地址的差别：

| 地址形态 | 协议 | 认证方式 | 你本机走哪条 |
|---|---|---|---|
| `git@github.com:owner/repo.git` | SSH（22，被墙后经 config 转 443） | 私钥 `~/.ssh/id_ed25519` | 今天新配的这条 |
| `https://github.com/owner/repo.git` | HTTPS（443） | 令牌，由 `gh` 凭据助手提供 | 你现有 45 个仓走这条 |

远端写成哪个，就用哪套认证，互不影响。`git remote show origin` 会真的连一次远端，是验证“通不通”最轻的命令。

### HTTPS 变体（SSH 走不通时用这条）

网络层封了 SSH 时（表现为 `Connection closed` 或 `banner exchange timed out`），远端改用 HTTPS：

```powershell
git remote add origin https://github.com/glassflowersea/remote-lab.git
git remote -v
git -c credential.helper="!D:/Software/gh/bin/gh.exe auth git-credential" ls-remote origin
```

| 片段 | 作用 |
|---|---|
| `-c credential.helper=...` | **只对这一次命令生效**，不写进任何配置文件 |
| 开头的 `!` | 表示后面是一条 shell 命令，而不是 helper 的名字 |
| `gh auth git-credential` | gh 内置的凭据子命令，按 git 的协议输出用户名与令牌 |

为什么要带这一串：本机全局 git 配置里**没有** `credential.helper`（只有 `credential.interactive=false`），凭据平时是由临时 `GIT_CONFIG_GLOBAL` 注入的。不带它，git 会因为没有凭据助手而直接失败，且不会弹窗要密码。

判据：`ls-remote` 退出码为 0，输出 `refs/heads/...`。

---

## 第 8 步：第一次推送

```powershell
git push -u origin main
git branch -vv
git status
```

| 片段 | 作用 |
|---|---|
| `origin` | 推到哪个远端 |
| `main` | 推哪个分支。第一次必须写全 |
| `-u` | 把 `origin/main` 记成 `main` 的 **upstream** |

`git branch -vv` 会显示：

```
* main 1a2b3c4 [origin/main] init: hello 脚本
                ^^^^^^^^^^^^ -u 的产物
```

没有 upstream 时 `git push` 会报 `fatal: The current branch main has no upstream branch`——那条报错就是让你照抄 `push -u origin main` 的提示。

HTTPS 远端要带上凭据助手，其余完全一样：

```powershell
git -c credential.helper="!D:/Software/gh/bin/gh.exe auth git-credential" push -u origin main
```

`-u` 的作用与 SSH 版本一致，只是认证从私钥换成了令牌。

---

## 第 9 步：三层验证

```powershell
gh repo view glassflowersea/remote-lab --json defaultBranchRef,pushedAt
git ls-remote origin
ssh -T git@github.com
```

| 命令 | 验证的是 |
|---|---|
| `gh repo view ...` | 仓存在、默认分支 `main` |
| `git ls-remote origin` | 走 SSH 能读远端 refs（只读，不下载） |
| `ssh -T git@github.com` | 身份是 `glassflowersea` |

---

## 第 10 步：加一条最小 CI

```powershell
New-Item -ItemType Directory -Force .github\workflows | Out-Null
```

新建 `.github\workflows\ci.yml`：

```yaml
name: ci

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

jobs:
  smoke:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-python@v7
        with:
          python-version: "3.13"
      - name: 跑 hello
        run: python hello.py
```

```powershell
git add .github/workflows/ci.yml
git commit -m "ci: 加最小流水线"
git push
gh run list --limit 3
gh run watch
```

`push` 成功后 GitHub 收到 `push` 事件，workflow 随之生效。**CI 不是自启动的，它由事件触发。**

---

## 第 11 步：弄红一次，学会定位

在 `run: python hello.py` 之后加两行：

```yaml
      - name: 故意失败
        run: exit 1
```

```powershell
git add .github/workflows/ci.yml
git commit -m "ci: 故意弄红"
git push
gh run list --limit 3
gh run view <最新run-id> --log-failed
```

`--log-failed` 只打失败 step 的日志，正中间会有：

```
Error: Process completed with exit code 1.
```

**`exit code` 是唯一判据。** 这行是“结果”不是“原因”，原因看它上面几行。

修好：

```powershell
git revert HEAD --no-edit
git push
```

---

## 第 12 步：远端指令收尾

```powershell
git remote show origin
git remote -v
git branch -vv
git fetch --prune
git remote set-url origin https://github.com/glassflowersea/remote-lab.git
git remote -v
git remote set-url origin git@github.com:glassflowersea/remote-lab.git
git remote -v
```

| 命令 | 作用 | 什么时候用 |
|---|---|---|
| `remote show <名>` | 连远端看详情 | 排查“远端认哪套地址” |
| `fetch --prune` | 拉取并删掉远端已删的分支引用 | 远端合了 PR 删了分支，本地还留着 `origin/xxx` |
| `set-url` | 改远端地址 | SSH 与 HTTPS 之间切换 |

`git remote remove origin` 之后若忘记加回来，`push` 会报 `fatal: 'origin' does not appear to be a git repository`。

---

## 判据自查表（全过才算走完）

| # | 判据 | 怎么验 |
|---|---|---|
| 1 | 能用 `New-Item` 造目录与文件，说清不加 `-ItemType` 造什么 | 口述 + 实操 |
| 2 | 删除前会先跑 `-WhatIf` | 实操一次 |
| 3 | 仓根是 `.../sandbox/remote-lab`，不是 `.../tools` | `git rev-parse --show-toplevel` |
| 4 | 至少 3 个提交，历史线性 | `git log --oneline` |
| 5 | 能说清 `git diff` 与 `git diff --staged` 各比哪两个区 | 不看笔记口述 |
| 6 | `git remote -v` 两条都是 `git@github.com:...` | 目视 |
| 7 | `git branch -vv` 里 `main` 后有 `[origin/main]` | 目视 |
| 8 | `gh repo view` 显示 `PRIVATE`、默认分支 `main` | `--json visibility,defaultBranchRef` |
| 9 | Actions 至少一次运行成功 | `gh run list` 的 `CONCLUSION` 为 `success` |
| 10 | 能独立用 `--log-failed` 定位一次失败 | 不看笔记操作 |

---

## 收尾：练习仓怎么处理

```powershell
gh repo delete glassflowersea/remote-lab --yes
```

删除远端仓**没有确认提示，`--yes` 直接执行**，删前先 `gh repo view` 核对仓名。本地目录可直接删（`sandbox/` 本来就不进任何仓）。
