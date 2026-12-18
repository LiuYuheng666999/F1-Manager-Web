# F1 Manager Web

独立的开轮赛车经营模拟，当前为 0.1.0 开发预览。车队、车手、赛道、积分和车辆参数均属虚构。项目未获任何赛事、车队或商业游戏官方背书。历史数据只用于本地独立研究。

## 快速开始

用 Chrome 打开 F1-Manager-Web.html 可离线游玩 WASM 版，全部资源已内嵌。不同浏览器对本地文件存储的处理有差异，建议定期导出 JSON 备份。Windows 原生版使用下列入口。

1. 双击 F1-Manager-Web.exe。程序在本机回环地址打开默认浏览器，保留控制台窗口。在支持 WebGL 2 的 Chrome 或 Edge 中游玩。
2. 点击左上角标志打开主菜单。默认进入 Apex Racing 的八圈正赛。选「新建生涯」可以从练习赛开始，选择车队、修改车队及两位车手姓名、比赛长度、天气和赛历。
3. 发车前分别点击下方两位车手的「起步策略」。中间选择起步胎，下方选择指定进站圈与换上的轮胎，按「安排进站」。也可点击「手动 · 点击启用 AI」，把该车进站交给策略系统。默认两车均由玩家指挥。晴天或阴天四圈以上正赛默认要求至少一停，违例加罚 25 秒。
4. 点「开始比赛」。空格暂停或继续，C 切换镜头。点左侧任一车手跟拍。选择自由镜头后可拖动、缩放。快进会执行当前指令直至结算。比赛时间右侧可回放最近片段。赛会菜单允许手动触发旗帜情境。
5. 赛后点「继续生涯」进入下一阶段。研发按正赛结算，每站推进两周。积分、研发、人员合同、财务和部件使用会影响后续分站。
6. 右上角存档图标提供自动档、三个手动档和上一版备份。原生版把 pitwall.sqlite 写在程序旁，需要可写目录。关闭浏览器后关闭控制台结束服务。再次启动后到存档管理读取。网页与桌面版用 JSON 导入导出互通。

## 源码构建

- 前置环境为 Node.js 22.12+（本机 24）、npm、Rust stable 与 rustup、Git 和 C/C++ 工具链。Windows 用 MSVC 与 Windows SDK。macOS 需 Command Line Tools。Linux 需系统编译器和常用构建工具。
- PowerShell 在项目根目录执行 `./install.ps1`、`./dev.ps1`、`./build.ps1` 或 `./test.ps1`。当前工作区的脚本会查找本次安装在相邻 work 的独立 Rust 工具链。复制到其他位置可直接使用系统 rustup。
- Linux、macOS 分别使用 `./install.sh`、`./dev.sh`、`./build.sh` 和 `./test.sh`。尚未上机验证这两个系统。
- install 按锁文件安装依赖，添加 wasm32 目标并按需编译项目本地 wasm-bindgen CLI。dev 先编译 Rust 再打开 Vite。修改 Rust 后重新执行脚本。build 输出 frontend/dist、离线 HTML 与本机可执行文件。test 重新构建、执行核心单测、百场模拟和一次浏览器冒烟。
- 网页版在 HTTP 服务下运行。可解压 Web 包后在包含 index.html 的目录执行 `python -m http.server 4173 --bind 127.0.0.1`，访问 [本地入口](http://127.0.0.1:4173)。请保持同一浏览器、协议、主机和端口以继续读取 IndexedDB。不要直接双击 index.html。
- 在 engine 目录用 `cargo run --release --bin batch -- 100` 进行并行批测，`cargo run --release --bin batch -- --endurance` 检查 72 圈长赛。设置 RAYON_NUM_THREADS 可限定原生批处理线程数。
- 研究工具另行安装 Python 依赖。详见 [研究记录](PROJECT_RESEARCH.md)。第三方依赖与字体许可见 [声明](THIRD_PARTY_NOTICES.txt)。

[进度](PROJECT_STATUS.md) · [架构](ARCHITECTURE.md) · [实测](TEST_REPORT.md) · [后续计划](ROADMAP.md) · [变更记录](CHANGELOG.md)
