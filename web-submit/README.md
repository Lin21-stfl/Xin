# 网页作品提交平台

适用于中学信息科技课堂的单页 HTML 练习。学生可以描述想法、上传图片，在本机生成网页，点击代码逐行学习，修改并提交。也可直接粘贴 HTML。教师在同一个网址发布任务、批改、退回和导出。代码位于 [Lin21-stfl/Xin](https://github.com/Lin21-stfl/Xin) 的 `web-submit/`。以下命令均在此目录执行。

[15 项验收清单](docs/验收清单.md) · [逐文件说明](docs/文件职责.md) · [M1](docs/M1.md) · [M2](docs/M2.md) · [M3](docs/M3.md) · [M4](docs/M4.md) · [M5](docs/M5.md) · [M6](docs/M6.md) · [M7–M10 创作与讲解](docs/创作与讲解.md) · [M11–M14 方舟创作](docs/方舟创作.md)

![生成带图网页并点击图片路径查看讲解](docs/screens/generated.png)

## 先体验网页创作

1. 启动后点右上角“学生端”，选择“网页创作”。未加入班级也可点“先试做一个网页”。
2. 选择“校园介绍”或输入自己的描述，拖入图片，按“预览草稿”或“生成网页”。可选图文、画廊、海报、互动和六套配色。选择“知识问答”试做折叠卡片，或点“体验太阳系图鉴”浏览八颗行星。本地生成与批注均在浏览器中运行。
3. 点击代码或行号。试试在同一行依次点击 `img`、`src`、`alt`，再修改标题或背景颜色，观察右侧变化。手机可以在“代码”和“预览”间切换。
4. 点下载按钮得到带图片的单文件网页。试做区可选择“加入班级并带入作品”，选好任务后确认导入再提交。

[打开完整示例 HTML](docs/examples/spring.html) · [生成结果截图](docs/screens/webpage.png) · [手机版讲解](docs/screens/mobile-lesson.png) · [教师建号界面](docs/screens/teacher-register.png)

## 使用已购的方舟 Agent Plan

学生端点“方舟创作”，填写需求、添加图片，点“准备提示词”。任务单只列出图片编号和扩展名。先核对文字，再由套餐持有人把提示词粘贴到自己已配置的受支持编程工具。回到页面，点击“导入生成结果”，拖入 `index.html` 或粘贴回复。确认预览后再替换，可撤销，也可点“方舟修改”继续完善。

**平台不会调用模型，学生端和服务器都不需要方舟密钥。** 只有个人编程工具生成时需要网络和套餐额度。已装 Claude Code 的持有人可运行 `.\agent-plan.bat --check` 自检，或双击 `agent-plan.bat` 打开独立的交互会话。Linux 使用 `sh agent-plan.sh`。请勿共享个人密钥。

[操作指南与常见问题](docs/方舟创作.md) · [准备提示词](docs/screens/ark.png) · [导入效果](docs/screens/import.png) · [太阳系图鉴](docs/screens/solar.png)

## 先选运行方式

| 使用场景 | Windows | Linux | 数据位置 |
|---|---|---|---|
| 单机离线答辩 | 双击 `start.bat` | `sh start.sh demo` | 当前浏览器的 localStorage 与 IndexedDB |
| 校园网多人使用 | 双击 `start-lan.bat` | `sh start.sh lan` | 服务器 backend/data |
| 配置或更换教师建号口令 | 双击 `setup-teacher.bat` 或执行 `.\start.bat init` | `sh start.sh init` | 仅 backend/.env |
| 备份正式数据 | 双击 `backup.bat` | `sh backup.sh` | backups/manual-日期-时间 |
| 启动自检后自动退出 | `.\start.bat demo --check` | `sh start.sh demo --check` | 检查首页和真实健康接口 |

**Windows 离线包**适用于 Windows x64、Python 3.11 x64、Node.js 18+ 与 npm。完整解压到可写目录，进入 web-submit 双击启动，勿在压缩包中直接运行。包内带经校验的 Caddy、两套已编译页面和 Python 离线依赖，无需外网或原电脑的 npm 缓存。发行包优先加载 offline/ 下的页面，开发请使用源码目录。

**重复双击演示启动器**会核对同一端口的首页和健康接口。若同版演示已在运行，直接重新打开[本机首页](http://127.0.0.1:3000/)，保留原服务。第二个命令窗口正常退出，首次启动的窗口仍负责运行服务。此时执行 `.\start.bat demo --check` 也不会停止原进程。

**从 Git 获取的源码**需要 Python 3.11+、Node.js 18+、npm，Linux 还需 venv。第一次启动请联网，脚本会准备独立 Python 环境、安装锁定的前端依赖并构建，优先使用已有 Caddy 2，缺少时自动获取支持平台的 Caddy 并校验 SHA-512。预先跑一次自检即可在相同电脑上断网演示。源码、依赖或运行模式变更时可能需要重新构建。停止服务用 Ctrl+C，避免同一目录同时运行两个模式。

### 创建教师账号

首次在新电脑使用自建账号，先在服务器设置一次建号口令，启动服务后点右上角“教师端” → “创建账号”。填写建号口令、新账号和个人登录密码，确认后直接进入教师工作台。账号为 4–24 位英文字母、数字或下划线，不区分大小写。个人密码为 8–128 位，与建号口令分开，日后凭账号和个人密码登录即可。**持有建号口令的人可创建具备全部班级批改权限的教师账号**，仅向任课教师提供。切回学生端会退出当前教师会话。

本机已有配置时继续使用。新解压的通用发行包不附带口令或哈希。第一回运行正式服务时也可按提示设置。单机演示保留“进入模拟教师端”，它只操作浏览器示例数据。单机演示下自建教师账号由本机后端校验，与正式教师账号独立。

## 三分钟演示

1. 启动单机演示，看到“离线演示 已就绪”和“健康检查通过”。浏览器打开 [本机首页](http://127.0.0.1:3000/)。如未自动打开，可手动访问。演示时两个模式开关均为 1，仅绑定本机。
2. 点击页面上的演示邀请码，初始为 `WebClass`，点“下一步”，填入测试姓名进入七年级一班。邀请码刷新后使用页面显示的新码。
3. 粘贴下方代码，拖入一张名为 campus.jpg 的 JPEG。按文件名匹配后检查预览，故意保留缺失的 alt 验证提醒不阻断提交。代码草稿在停笔约 800 ms 后保存，未提交的图片只在内存中，切换任务前先提交。
4. 点击“提交作品”。进入“教师端”并选择“进入模拟教师端”，在作品批改中查看代码、预览和检查快照。选“优秀”，填评语并保存。重新打开作品，填写退回原因并退回。
5. 退出教师端，进入“我的提交”，点击“修改作品”，补上 alt 后重新提交。状态回到待批改，仍为一条记录，次数变为 2。可再次登录教师端，按班级、姓名、任务、状态筛选并导出 CSV。

```html
<!doctype html>
<html lang="zh-CN">
<head><title>校园一角</title></head>
<body style="background-color:#f2f7fb">
  <h1>我的校园</h1>
  <p>这是我们的教学楼。</p>
  <img src="./images/campus.jpg" width="300">
  <p>我最喜欢星期三的信息科技课。</p>
  <a href="#week">看课程表</a>
  <table id="week" border="1" style="opacity:0.9">
    <tr><th>星期</th><th>课程</th></tr>
    <tr><td>三</td><td>信息科技</td></tr>
  </table>
</body>
</html>
```

![学生编辑、预览、图片和检查](docs/screens/submit.png)

演示数据只在相同浏览器、相同站点和端口内共享。免密入口只用于模拟，禁止用它收集正式作业。演示的后端健康服务使用隔离目录 state/demo，模拟作品不会写入该库，也不在正式备份里。更换浏览器或清理站点数据会失去本地身份与草稿。

## 校园局域网部署

1. 在服务器上启动 lan。首次运行按本机提示设置至少 8 位的教师建号口令。脚本将加盐 PBKDF2-SHA256 哈希和签名密钥保存到 backend/.env。旧版教师仍可登录，升级后要开放建号，可先运行 init。不要把 .env 放在静态目录。
2. 浏览器打开服务器的 HTTP 地址。默认同域入口 80 端口，Caddy 只托管构建产物，并把 /api/* 交给绑定 127.0.0.1 的单进程 Uvicorn。用 `ipconfig` 或 `hostname -I` 找到与学生同网的网卡地址，避开虚拟网卡。若本机为 192.168.3.17，示例地址为 `http://192.168.3.17/`。实际地址取决于现场网卡。Linux 普通用户无法绑定 80 时可设 WEB_PORT=8080，网址相应加 :8080。
3. 仅在受信的教学内网放行所选 Web 端口，学生与服务器在同一可互访网络。HTTP 不加密传输，避免在开放网络输入真实凭证。无需域名、HTTPS 或 GitHub Pages。代码仓库用于归档，运行服务仍需要一台开机的电脑。
4. 教师在网页创建账号，或手动填写已有账号、密码登录。创建班级，复制 8 位区分大小写的邀请码。创建任务并启用。任务按 V3 的全局任务表向各班开放，默认最新启用任务；没有时使用 id=0 的课堂练习。截止时间按课堂当地时间显示，作为提示，教师用停用控制收件。已有提交的任务可以停用，避免删除成绩。
5. 用另一台同网设备访问 `http://服务器IP/api/health`，预期返回 `{"code":0,"message":"ok","data":{"status":"ok"}}`。再访问首页完成一次入班、带图提交与批改。脚本可加 `--no-browser` 用于无桌面服务器，保持启动进程运行。
6. 每名学生同一任务只保留最新作品和累计次数。已批改后学生无法改代码和图片，教师退回才可重新提交；重交会清空旧评分和退回原因。不同班级的姓名可相同，班内按姓名唯一，不设同名口令。切换身份会移除当前学生会话，保留本机的身份 UUID 和独立代码草稿供再次加入。

![教师只读代码、图片预览与评分](docs/screens/review.png)

手机布局可查看 [首页](docs/screens/mobile-home.png) 和 [代码与预览切换](docs/screens/mobile.png)。

### 配置与安全边界

| backend/.env 字段 | 用途 |
|---|---|
| TEACHER_REGISTRATION_HASH | 教师建号口令的服务端加盐哈希。用 init 设置，重启生效。新账号存入数据目录的 teachers.env |
| TEACHER_ACCOUNT、TEACHER_PASSWORD_HASH | 可选，兼容旧版单教师身份。只在服务端校验。账号不区分大小写，密码区分 |
| ASSET_SIGN_SECRET | 自动生成的强随机密钥，至少 32 个字符。更换后旧链接失效 |
| PI_AUTH_TOKEN_TTL_HOURS | 默认 12 小时，0 表示直至注销或进程退出。重启后教师重新登录 |
| PI_DATA_DIR | 正式数据路径，默认相对 backend 的 ./data。图片在其 uploads 子目录 |
| PI_DEMO_USERS_ENABLED、VITE_DEMO_MODE | 启动器按 demo 或 lan 同时指定，生产均为 0。手动开发时后者在 Vite 构建环境指定 |
| DEMO_ACCOUNT、DEMO_PASSWORD_HASH | 本机演示后端独立生成，浏览器模拟入口无需填写 |
| WEB_PORT、DEMO_PORT、API_PORT | 裸机正式入口 80、演示入口 3000、后端 8000 |

- 技术栈采用 React 18、TypeScript、Vite 5、Ant Design 5、CodeMirror 6、FastAPI、sqlite3 和 Caddy。参考项目只读，保留 @ 别名、开发代理、Axios Bearer 拦截器和鉴权语义。教师令牌为内存 UUID v4，浏览器只持有会话令牌，生产不预填也不保存教师口令。教师或管理员角色才可访问教师接口。
- 学生用服务端随机 token 和浏览器 UUID 联合鉴权。GET 使用 X-Student-Token 和 X-Client-Id，避免凭据出现在 URL。邀请码、教师登录和建号按 IP 限流。署名和等级等由服务端决定，检查结果仅作教学参考。
- 仅接收 JPEG、PNG、GIF、WebP，单张至多 5 MiB，每人每任务至多 20 张。首次提交可用 multipart 的 payload 和 files 同步保存，图片在库中映射原名，磁盘按班级、学生、提交、内容摘要分隔。读取时重新签发 24 小时 HMAC 地址。签名地址到期前可用于读取图片，勿对外分享。
- 预览使用空 sandbox、srcdoc 和限制脚本、样式与图片来源的 CSP。外链与脚本不执行，链接只展示，授权图片转成 data URL 后进入沙箱。只支持单页 HTML。不提供多人协作、AI 评分或历史版本回看。

### Docker 方式

先运行 `sh start.sh init` 或 `.\start.bat init`，准备 backend/.env。使用支持 env_file 的 raw 格式的 Docker Compose，避免哈希中的 $ 被插值。请在宿主机保留默认 backend/data 路径，停止同端口的裸机服务。

```sh
docker compose -f deploy/compose.yaml config --quiet
docker compose -f deploy/compose.yaml up -d --build
docker compose -f deploy/compose.yaml ps
docker compose -f deploy/compose.yaml restart
```

数据库、teachers.env 与 uploads 共同挂载到宿主机 backend/data。只有 Caddy 暴露 80 端口。若要换端口，修改 compose 文件的宿主机映射。容器运行时可在宿主机执行备份脚本，确保对数据目录有权限。此交付在 Windows 上实际验证了原生进程，容器需在有 Docker 的主机上再验。

## 备份与回退

- 升级前执行 `.\start.bat backup` 或 `sh backup.sh`。预期 backups/manual-时间 下有 data.db 和 uploads。启用自建账号后还包含私有的 teachers.env。备份使用 SQLite 在线备份，复制图片期间暂时阻止并发写入。只把通过完整性检查的目录作为完成的备份。裸机 LAN 启动器每天自动保存一份并保留最近 7 天，手工备份不自动删除。Docker 可在宿主机定时调用 `backend/backup.py` 或备份脚本。
- 正式使用前按人数、任务数和备份天数估算磁盘，每名学生每任务的原图最多约 100 MiB。另行安全保管 .env，勿将备份提交 Git。备份在同一磁盘，重要副本需另存到安全位置。
- **恢复**时先停止服务，给当前数据目录改名留底，把选定备份中的 data.db、uploads 和 teachers.env（如有）一起复制到配置的数据目录。恢复对应配置，启动自检，再核对班级、提交次数、评语和图片。若失败，停服并换回留底目录。内存令牌不会恢复。
- **代码回退**可在仓库根执行 `git log --oneline -- web-submit`，找到所需阶段，使用 `git worktree add --detach ../Xin-restore 阶段提交号` 在独立目录检出。配套恢复数据与配置，先在独立目录验收。M1–M4 只适合开发回看，真实部署从 M5 开始。避免把高版本运行数据直接覆盖到旧版。

## 常见问题

| 现象 | 处理 |
|---|---|
| 启动时提示缺依赖或下载失败 | 核对 Python、Node、npm 和 venv。完全断网请使用匹配的离线包。源码首次构建需访问 PyPI、npm 和 Caddy 下载站点 |
| 页面可打开但另一台电脑看不到记录 | 核对是否使用 lan，是否访问同一个服务器地址和端口，页面不应有离线演示标志 |
| 显示端口已占用或无权限 | 先确认原服务是否正常。`No broken requirements found.` 表示依赖检查通过。演示入口为 DEMO_PORT，正式入口为 WEB_PORT，后端为 API_PORT。需要切换模式时在原窗口按 Ctrl+C 停止。其他程序占用时只调整冲突的配置项。换演示端口会使用另一份浏览器本地数据，切回原地址即可查看旧数据 |
| IP 访问不到 | 检查主机的 Web 端口、校园网客户端隔离、防火墙及代理。先测服务器本机，再测同网设备 |
| 名字已被使用 | 回到原浏览器、原网址和原端口。新设备不会凭姓名接管旧身份。第一版没有自助换机恢复 |
| 预览缺图 | 核对文件名和格式，重新上传损坏图片。旧链接到期时刷新授权页面。外链不会下载 |
| 401、403 或 429 | 教师重启后需重新登录。学生检查浏览器身份和作品状态。尝试过多时稍等一分钟 |
| 忘记教师密码 | 已授权教师可用建号口令创建新账号。init 只更换建号口令，原教师账号仍然有效，不提供个人密码找回 |
| 草稿保存失败 | 检查站点存储权限和可用空间，先复制代码到本地。清空站点数据会丢失学生身份 |

## 开发和验收

在 frontend 中执行 `npm ci` 和 `npm run dev`，打开 http://127.0.0.1:3000 。正式联调时先在 backend 的虚拟环境执行 `python -m uvicorn app:app --host 127.0.0.1 --port 8000 --no-access-log`。演示开发，在启动 Vite 前设置 `VITE_DEMO_MODE=1`。避免把任何密钥放进 VITE_ 变量。

自动测试命令、已验证范围、复验条件见 [M6](docs/M6.md)、[新增功能](docs/创作与讲解.md) 与 [验收清单](docs/验收清单.md)。重新打包 Windows 离线版可在干净的 Git 工作区运行 `py -3.11 tools/package_windows.py ../web-submit-offline.zip`，需预先装好 frontend 的依赖。脚本仅收录 Git 跟踪的源码和文档、官方 Caddy、Python 离线依赖及两个构建目录。
