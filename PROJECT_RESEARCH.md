# 研究记录 · 2026-12-18

审查固定在下列 Git 快照，使用本地浅克隆阅读实际实现。以下项目只供比较，未引入代码、贴图、模型、训练权重或赛道数据。测试文件计数反映范围，不能当作行覆盖率。微基准来自此机单次运行，不可互相比速。

## [LibreCorsa](https://github.com/librecorsa/librecorsa/tree/0c8c1a1) · AGPL v3 及 ADDITIONAL-TERMS.md

package.json 以 Next 构建，另有 tsx 无头赛跑与 physics-report。src/lib/render 下车身 LOD、探针、喷雾池与 Three 渲染分层。src/lib/sim/f12026-car/brush-tyre.ts 结合载荷、侧偏和松弛，tyre-flash-thermal.ts 独立跟踪闪温与湿地冷却。tyre-pressure.ts 区分绝压和表压。ai/speed-plan.ts 在纵横向预算内求速度包络，weather.ts 对赛程节点插值。脚本名匹配 test/bench/cost 共 22 项，未测整站帧率。Node 24 调用胎压换算百万次约 3.19 ms，含 JIT 优化。借鉴分离短时损失与长期损伤、分频规划，避免把逐帧规划搬到主线程。注意版本分界、署名附加条款及不同资源许可。

## [ApexSim](https://github.com/gdoct/apexsim/tree/8331c16) · Restricted Commercial License 1.0

专有，仅作设计研究。apexsim/server/sim 独立 Cargo 包依赖 serde、tracing、formats 和 YAML。physics.rs 根据燃油位置算前轴配重，拟合接地平面。aero.rs 将触底、速度映射为振荡，hybrid.rs 从油门段提取部署机会，tyre_thermal.rs 有积水响应，engine_heat.rs 用散热能力限制输出，ai_driver.rs 中技能随能见度与地面变化。sim/tests 下 31 个文件，含燃油与温度，尚无整场吞吐实测。把热、质量和功率反馈做成闭环具有价值。禁止把其源码或资源随此仓库分发。

## [Time-discrete race simulator](https://github.com/heilmeiera/time-discrete-race-simulator/tree/a3484f9) · MIT 或 Apache 2.0

Cargo workspace 用 flume 连接 GUI，CLI 引入 Rayon 和 eframe。racesim/src/core/car.rs 以 Rc 关联车手，按圈扣油、按策略条目加油及换人，质量折算时间损失。tireset.rs 支持线性、二次、三次、对数与出站冷胎。helpers 有 21 个 test 标记。时间离散不代表每步求轮胎力，适合作为策略代价基线。保留车龄和胎龄分别计时的思想，不沿用固定每圈油耗。

## [TUMFTM](https://github.com/TUMFTM/race-simulation/tree/96ef2c2) · LGPL v3

Python main_racesim.py 和 basic 入口。依赖文件锁定旧 NumPy 1.18、CVXPY、TensorFlow 2.2 等。opt_strategy_basic.py 以整数 stint 长度最小化二次成本，依赖 ECOS_BB。_race_montecarlo.py 按数量、起点、持续时间分布生成安全车，combustioncar.py 区分 SC、VSC。未找到独立 test*.py。单独运行 helper_funcs/src/calc_tire_degradation.py 的二次向量计算，60 圈 × 10000 次约 39.24 ms。可用于验证策略搜索的边界，历史事件概率需重新估计。

## [FastF1](https://github.com/theOehrly/Fast-F1/tree/b43e7b3) · MIT（库）

pyproject.toml，Python ≥3.10，Pandas、NumPy、SciPy、requests-cache。core.py 中 Session 按不同源加载圈速、天气、成绩、赛控、车载及定位，Telemetry 可重采样并积分得到距离，插值点和距离不能当作实测内部胎温。发现 24 个路径匹配 *test*.py。本机安装发行版 3.10.0，2026 非测试赛历返回 23 条，缓存读取约 15 ms。首站计时接口提示登录，未提供凭据。依照[数据指南](https://www.formula1.com/en/information/guidelines.4EOKE9RRqevL4niTK9kWyt)，数据仓库与发行物隔离。

## [f1_strategy_engine](https://github.com/dbl04/f1_strategy_engine/tree/f96e7cc) · MIT

扩展检索 Rust 赛车、车辆动力学、赛车 AI、策略与 Three.js 模拟。选取该项目核查批处理。Cargo edition 2024，Axum、Tokio、Rayon。src/engine/monte_carlo.rs 用并行迭代处理独立情形，含单测和 API 集成测试。只在场次之间并行可减少同步成本，赛道资产另列第三方许可。未实测其吞吐。

## 选型

[桌面进程模型](https://v2.tauri.app/concept/process-model/)可把状态保留在 Rust。首版选原生本机进程内嵌静态文件，并用系统浏览器作为视图，避免额外 WebView 打包依赖。独立网页使用 Worker 和单线程 WASM。对单车自由驾驶，六自由度有利于路肩冲击。对策略经营，先采用沿弧长积分、曲率前瞻、四轮分载与能量守恒，保留可观测输出以便校准。

## 后续实测与数据来源

在上述快照额外执行 ApexSim 的 sim 包 cargo test --lib --release，545 项通过、1 项忽略、0 失败，测试阶段 0.57 s。另在 time-discrete-race-simulator 运行 cargo test -p helpers，21 项通过，输出计时小于显示精度。以上都不等同于游戏整场性能。没有计算任一参考项目的完整行覆盖率，未执行其余大项目全量构建。

### 2026 年样本

FastF1 3.10.0 首站 Session 请求提示登录。未使用账户。后续改走 FastF1 Ergast 客户端的 [Jolpica 接口](https://github.com/jolpica/jolpica-f1)，网络超时从 5 s 调到 40 s 后可访问。研究库 data/private/research.sqlite 包含 23 条非测试赛历、第一站 22 条赛车成绩、32 条进站和 1003 条圈时。以车手与圈次去重后仍为 1003 条，与成绩表完赛圈数之和一致。公开圈时有显著离群值，未将其直接作为物理目标。数据包未获公开再分发授权，已排除在 Git、静态网页、程序和源码包之外。

Python 环境运行方式如下。

    python -m pip install -r tools/requirements.txt
    python tools/warehouse.py --year 2026 --round 1
    python tools/analyze.py --year 2026 --round 1

仅在具备相应会话访问条件时可选 --timing。当前未取得分段、胎种、车载遥测、天气、旗帜与赛会消息。其他分站尚未导入。原始成绩与时间记为 observed，赛历为 published_schedule，额外会话如取得会标记为 provider_processed。官方统计与计时条款详见 [Formula 1 指引](https://www.formula1.com/en/information/guidelines.4EOKE9RRqevL4niTK9kWyt)。

分析脚本把第 46 圈作为训练截止点，基于训练时间中位数过滤过慢或过快样本，去掉首圈、进站圈和出站圈。以车手、比赛进度和上次进站后圈数拟合 Huber 回归，训练 684 条、留出 176 条。本样本 MAE 为 0.552 s。进站后圈数的拟合斜率约 +0.0414 s/圈，受燃油、交通、未知胎种与黄旗混杂，不能解释为真实轮胎机械磨耗。该输出仅保存在 fit_2026_1.json，类别 empirical_fit。尚未用独立赛事交叉验证，也没有训练深度模型。

### 参数校准入口

data/tires.json 为人工设定。tools/calibrate_tire.py 输入 CSV 的 compound 取 0 至 4，loss 为未饱和区间内实测归一化胎面损失，exposure 为同区间累计 Tire::advance 中 work 乘以热、压力和已有磨耗修正项的值。每种胎至少 8 个区间，在相同单位下无截距稳健回归。以第二个参数指定新 JSON 路径，检查结果后才能选择是否更新配置并重建。不从圈时反推实测胎面。未获得这类实测样本。
