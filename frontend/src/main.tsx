import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Flag,
  Sun,
  CloudRain,
  Cloud,
  Thermometer,
  Settings,
  Save,
  ChartNoAxesCombined,
  Building2,
  CalendarDays,
  Radio,
  Play,
  Pause,
  ChevronDown,
  ChevronRight,
  ChevronsRight,
  Fuel,
  Zap,
  Timer,
  Cctv,
  Activity,
  Maximize,
  Minimize,
  RotateCcw,
  X,
  CircleDot,
  Plus,
  Check,
  Download,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { live, current, send, loop, native } from "./engine";
import { start } from "./world";
import {
  venues,
  skies,
  phases,
  tires,
  tyreNames,
  cameras,
  flags,
  type Action,
  type Game,
} from "./types";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700-italic.css";
import "./style.css";
const clock = (s: number) =>
  Math.floor(s / 60)
    .toString()
    .padStart(2, "0") +
  ":" +
  String(Math.floor(s % 60)).padStart(2, "0");
const lapTime = (s: number) =>
  s ? Math.floor(s / 60) + ":" + (s % 60).toFixed(3).padStart(6, "0") : "—";
const cash = (k: number) => "$" + (k / 1000).toFixed(2) + "M";
const partNames = ["前翼", "后翼", "底板", "侧箱", "悬挂", "制动", "整车气动"];
const modes = [
  ["保胎", "标准", "进攻"],
  ["节油", "均衡", "富油"],
  ["回收", "平衡", "部署"],
];
const groups = [
  "车队总部",
  "车手合同",
  "工作人员",
  "赛车研发",
  "财务与赞助",
  "设施管理",
  "动力部件",
];
const tabs = ["赛事中心", "车队管理", "赛季日历", "数据分析"];
const navIcons = [Radio, Building2, CalendarDays, ChartNoAxesCombined];
const wearNames = ["引擎", "变速箱", "电池", "涡轮", "悬挂", "制动"];
const pct = (x: number) => Math.round(x * 100) + "%";
const paint = (g: Game, id: number) => g.teams[id >> 1].color;
function Tyre({ index }: { index: number }) {
  return (
    <i className="tyre" style={{ color: tires[index] }}>
      {"SMHIW"[index]}
    </i>
  );
}
function TrackMap({ g }: { g: Game }) {
  const pts = live.points;
  const line = React.useMemo(
    () =>
      pts
        .filter((_, i) => !(i % 5))
        .map((p) => p.join(","))
        .join(" "),
    [pts],
  );
  return (
    <svg className="map" viewBox="-725 -75 1380 980">
      <polygon
        points={line}
        fill="none"
        stroke="#0b0f17aa"
        strokeWidth="70"
        strokeLinejoin="round"
      />
      <polygon
        points={line}
        fill="none"
        stroke="#fff"
        opacity=".86"
        strokeWidth="29"
        strokeLinejoin="round"
      />
      {g.order
        .slice()
        .reverse()
        .map((i) => {
          const c = g.cars[i],
            p =
              pts[Math.floor((((c.s % g.length) + g.length) % g.length) / 2)] ||
              pts[0];
          return (
            <circle
              key={i}
              cx={p[0]}
              cy={p[1]}
              r={i === live.focus ? 51 : 30}
              fill={paint(g, i)}
              stroke={i === live.focus ? "white" : "#141822"}
              strokeWidth="12"
            />
          );
        })}
    </svg>
  );
}
function Helmet({ color, id }: { color: string; id: number }) {
  return (
    <svg className="helmet" viewBox="0 0 74 62">
      <defs>
        <linearGradient id={"h" + id} x2=".35" y2="1">
          <stop stopColor="white" />
          <stop offset=".5" stopColor={color} />
          <stop offset="1" stopColor="#252e35" />
        </linearGradient>
      </defs>
      <path
        d="M7 46 Q1 29 12 16 Q23 1 46 7 Q60 10 65 30 L70 50 L41 57 L20 54Z"
        fill={"url(#h" + id + ")"}
        stroke="#080d10"
        strokeWidth="2"
      />
      <path d="M10 20L30 10L19 24L59 17L34 31L21 48L9 42Z" fill="#162232" />
      <path d="M4 31L33 15L15 34L33 28L17 45Z" fill={color} />
      <path
        d="M29 27L63 22L68 36L41 41L32 37Z"
        fill="#0d1420"
        stroke="#667380"
      />
      <path d="M36 29L61 25L63 28L38 33Z" fill="#81b3d3" />
      <path d="M23 53L36 39L45 45L68 40L70 48L41 54Z" fill={color} />
      <path d="M32 51L39 45L65 47Z" fill="#18202c" />
      <circle cx="30" cy="30" r="3.3" fill="#b6bbce" />
    </svg>
  );
}
function Scene({ points }: { points: typeof live.points }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      return start(ref.current!, points);
    } catch (e) {
      console.error(e);
      ref.current!.textContent = "WebGL 2 场景加载失败，请检查硬件加速";
    }
  }, [points]);
  return <div className="scene" ref={ref} />;
}
function App() {
  const [, render] = React.useReducer((x) => x + 1, 0);
  const [page, setPage] = useState(0),
    [section, setSection] = useState(0),
    [modal, setModal] = useState(""),
    [toast, setToast] = useState(""),
    [slots, setSlots] = useState<(string | null)[]>([]),
    [driver, setDriver] = useState(4),
    [full, setFull] = useState(false),
    [speed, setSpeed] = useState(1),
    [team, setTeam] = useState(2),
    [result, setResult] = useState(false);
  const timer = useRef<number>(0);
  const message = (s: unknown) => {
    setToast(String(s));
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(""), 3000);
  };
  useEffect(() => {
    send({ op: "init" }).then(render).catch(message);
    return loop(render, message);
  }, []);
  const list = () => send({ op: "list" }).then(setSlots).catch(message);
  const act = async (a: Action, notice?: string) => {
    try {
      await send(a);
      if (notice) message(notice);
      if (a.op === "save") list();
      if (["load", "new", "next", "skip", "import"].includes(a.op)) {
        setPage(0);
        setModal("");
        setFull(false);
        setResult(false);
        setSpeed(1);
        live.camera = 0;
      }
      render();
    } catch (e) {
      message(e);
    }
  };
  const open = (s: string) => {
    if (s !== "camera") live.speed = 0;
    if (s === "存档管理") list();
    setModal(s);
  };
  const nav = (p: number) => {
    if (p !== 0) live.speed = 0;
    setPage(p);
    setModal("");
    setFull(false);
    live.replay = false;
  };
  const play = () => {
    if (!live.g || live.g.finished || live.replay) return;
    live.speed = live.speed ? 0 : speed;
    render();
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        if (result) setResult(false);
        else if (modal) setModal("");
        else if (full) setFull(false);
        else if (live.replay) live.replay = false;
        else nav(0);
      }
      if (
        modal ||
        page !== 0 ||
        ["INPUT", "SELECT", "BUTTON"].includes(
          (e.target as HTMLElement).tagName,
        )
      )
        return;
      if (e.code === "Space") {
        e.preventDefault();
        play();
      }
      if (e.code === "KeyC") {
        live.camera = (live.camera + 1) % 6;
        render();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  if (!live.g)
    return <div className="loading">{toast || "正在载入赛事引擎…"}</div>;
  const g = current(),
    p = g.player,
    t = g.teams[p],
    focus = live.focus,
    c = g.cars[focus],
    d = g.drivers[focus],
    pos = (id: number) => g.order.indexOf(id) + 1;
  const teamRank = [...g.teams].sort((a, b) => b.points - a.points),
    leaders = [...g.drivers].sort((a, b) => b.points - a.points);
  const weatherIcon = g.rain ? (
    <CloudRain />
  ) : g.weather === 0 ? (
    <Sun />
  ) : (
    <Cloud />
  );
  const selected = g.cars[driver],
    garage = g.ticks === 0;
  const pit = (i: number) => {
    if (live.replay) return;
    setDriver(i);
    open("比赛策略");
  };
  const setCam = (i: number) => {
    live.camera = i;
    setModal("");
    render();
  };
  const finish = async () => {
    live.speed = 0;
    live.frames = [];
    setModal("");
    try {
      while (!live.g!.finished) {
        await send({ op: "tick", n: 50000 });
        render();
      }
      await send({ op: "save", slot: 0 });
      setResult(true);
    } catch (e) {
      message(e);
    }
  };
  const next = () => act({ op: "next" });
  const card = (i: number) => {
    const v = g.cars[i],
      r = g.drivers[i];
    return (
      <section className={"card " + (focus === i ? "active" : "")} key={i}>
        <div className="flex cardtop">
          <button
            className="flex driver"
            onClick={() => {
              live.focus = i;
              render();
            }}
          >
            <Helmet color={i % 2 ? "#85bcff" : t.color} id={i} />
            <i className="num">{r.number}</i>
            <strong>{r.name}</strong>
            <span className="pos">P{pos(i)}</span>
          </button>
          <span className="last">
            <Timer />
            {lapTime(v.last)}
          </span>
          <button
            disabled={live.replay || !!v.finish || !!v.out}
            onClick={() => pit(i)}
            className={"pit " + (v.request !== null ? "lit" : "")}
          >
            <CircleDot />
            {v.pit
              ? "维修中"
              : v.scheduled
                ? "L" + v.scheduled[0] + " 进站"
                : v.request !== null
                  ? "已预约"
                  : v.auto_pit
                    ? "自动策略"
                    : garage
                      ? "起步策略"
                      : "进站策略"}
            <ChevronRight />
          </button>
        </div>
        <div className="metrics">
          {(["pace", "mix", "ers"] as const).map((key, j) => {
            const amount = [
                1 - v.wear,
                v.fuel / (g.laps * g.length * 0.000347 + 1.6),
                v.battery / 4,
              ][j],
              clr = [tires[v.compound], "#64cefc", "#c1f94c"][j];
            return (
              <div className="metric" key={key}>
                <div className="flex">
                  {j === 0 ? (
                    <Tyre index={v.compound} />
                  ) : j === 1 ? (
                    <Fuel style={{ color: clr }} />
                  ) : (
                    <Zap style={{ color: clr }} />
                  )}
                  <span>{[tyreNames[v.compound], "燃油", "ERS"][j]}</span>
                  <b>{j === 1 ? v.fuel.toFixed(1) + " kg" : pct(amount)}</b>
                </div>
                <div className="bar">
                  <i style={{ width: pct(amount), background: clr }} />
                </div>
                <div className="select">
                  <select
                    aria-label={r.name + key}
                    disabled={live.replay || !!v.finish || !!v.out}
                    value={v[key]}
                    onChange={(e) =>
                      act({ op: key, i, v: +e.target.value }, "指令已下达")
                    }
                  >
                    {modes[j].map((m, k) => (
                      <option key={k} value={k}>
                        {["节奏", "油耗", "ERS"][j]} · {m}
                      </option>
                    ))}
                  </select>
                  <ChevronDown />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };
  const ranking = (
    <aside className="timing">
      <div className="flex timingTitle">
        <Activity />
        <strong>实时排名</strong>
        <small>LIVE TIMING</small>
      </div>
      <div className="row labels">
        <span>排名</span>
        <span>车手</span>
        <span>轮胎</span>
        <span title="按领跑车当前速度估算">预计差距</span>
      </div>
      <div className="rows">
        {g.order.map((id, j) => {
          const v = g.cars[id],
            a = g.drivers[id];
          return (
            <button
              key={id}
              style={{ "--team": paint(g, id) } as React.CSSProperties}
              onClick={() => {
                live.focus = id;
                render();
              }}
              className={
                "row " +
                (focus === id ? "selected " : id >> 1 === p ? "mine " : "")
              }
            >
              <em>{j + 1}</em>
              <span className="racer">
                <b>{a.code}</b>
                <span>{a.name}</span>
              </span>
              <Tyre index={v.compound} />
              <span className="delta">
                {v.out
                  ? "OUT"
                  : v.finish
                    ? lapTime(g.stage < 2 ? v.best : v.finish)
                    : v.pit
                      ? "PIT"
                      : !j
                        ? "领先"
                        : garage
                          ? "—"
                          : "+" + v.delta.toFixed(2)}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
  const broadcast = (
    <div className="broadcast">
      <div className="view">
        <Scene points={live.points} />
        <div className="shade" />
        <div className="flex overlaytop">
          <div className="badge">
            <i className={live.speed ? "pulse" : ""} />
            {live.replay
              ? "回放"
              : g.finished
                ? "已结束"
                : live.speed
                  ? "LIVE"
                  : garage
                    ? "等待发车"
                    : "已暂停"}
          </div>
          <span className="tag">
            P{pos(focus)}　{d.code}　
            <span style={{ color: paint(g, focus) }}>#{d.number}</span>
          </span>
          <button
            className="glass"
            onClick={() => setModal(modal === "camera" ? "" : "camera")}
          >
            <Cctv />
            {cameras[live.camera]}视角
            <ChevronDown />
          </button>
          <button
            className="glass"
            title="放大画面"
            onClick={() => setFull(!full)}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
        {modal === "camera" && (
          <div className="camMenu">
            {cameras.map((s, i) => (
              <button key={i} onClick={() => setCam(i)}>
                {s}视角 {i === live.camera && <Check />}
              </button>
            ))}
          </div>
        )}
        <TrackMap g={g} />
        <div className="speed">
          <div className="rpm">
            {Array.from({ length: 18 }, (_, i) => (
              <i
                key={i}
                style={{
                  background:
                    c.rpm / 750 > i
                      ? i > 14
                        ? "#ff5e42"
                        : "var(--green)"
                      : "#f3f6ff48",
                }}
              />
            ))}
          </div>
          <div className="flex">
            <em>{c.v < 0.1 ? "N" : c.gear}</em>
            <b>{Math.round(c.v * 3.6)}</b>
            <small>KM/H</small>
          </div>
          <div className="pedals">
            <i style={{ width: pct(c.throttle) }} />
            <i style={{ width: pct(c.brake) }} />
          </div>
        </div>
      </div>
      <div className="controls flex">
        {live.replay ? (
          <>
            <button
              onClick={() => {
                live.replay = false;
                render();
              }}
            >
              <ArrowLeft />
              返回现场
            </button>
            <button
              onClick={() => {
                if (live.frame === live.frames.length - 1) live.frame = 0;
                live.playing = !live.playing;
                render();
              }}
            >
              {live.playing ? <Pause /> : <Play />}
            </button>
            <input
              type="range"
              min="0"
              max={live.frames.length - 1}
              value={live.frame}
              onChange={(e) => {
                live.playing = false;
                live.frame = +e.target.value;
                render();
              }}
            />
            <span>{clock(g.time)}</span>
          </>
        ) : (
          <>
            {g.finished ? (
              <>
                <button className="primary" onClick={() => setResult(true)}>
                  查看成绩
                </button>
                <button onClick={next}>
                  继续生涯
                  <ArrowRight />
                </button>
              </>
            ) : (
              <>
                <button className="primary" title="空格键" onClick={play}>
                  {live.speed ? (
                    <Pause fill="currentColor" />
                  ) : (
                    <Play fill="currentColor" />
                  )}
                  {live.speed ? "暂停" : garage ? "开始比赛" : "继续比赛"}
                </button>
                <div className="rates">
                  {[1, 2, 4, 8].map((n) => (
                    <button
                      className={n === speed ? "on" : ""}
                      key={n}
                      onClick={() => {
                        setSpeed(n);
                        if (live.speed) live.speed = n;
                      }}
                    >
                      {n}×
                    </button>
                  ))}
                </div>
              </>
            )}
            <span className="timer">
              <Timer />
              {clock(g.time)}
            </span>
            <button
              title="最近片段回放"
              disabled={live.frames.length < 2}
              onClick={() => {
                live.speed = 0;
                live.frame = 0;
                live.replay = true;
                live.playing = true;
                render();
              }}
            >
              <RotateCcw />
              <span>回放</span>
            </button>
            <button title="赛会控制" onClick={() => open("赛会控制")}>
              <Flag />
              <span>赛会</span>
            </button>
            {!g.finished && (
              <button title="模拟至结束" onClick={() => open("赛段快进")}>
                <ChevronsRight />
                <span>快进</span>
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
  const main = (
    <main className="race">
      {!full && ranking}
      <div className="right">
        {broadcast}
        {!full && (
          <div className="cards">
            {card(p * 2)}
            {card(p * 2 + 1)}
          </div>
        )}
      </div>
    </main>
  );

  const panel = (title: string, children: React.ReactNode) => (
    <section className="panel">
      <h3>{title}</h3>
      {children}
    </section>
  );
  const item = (
    title: React.ReactNode,
    value: React.ReactNode,
    action?: React.ReactNode,
  ) => (
    <div className="item">
      <span>{title}</span>
      <b>{value}</b>
      {action}
    </div>
  );
  const choose = () => (
    <div className="flex switchers">
      {[p * 2, p * 2 + 1].map((i) => (
        <button
          key={i}
          className={i === driver ? "lit" : ""}
          onClick={() => setDriver(i)}
        >
          {g.drivers[i].name}
        </button>
      ))}
    </div>
  );
  const office = (
    <div className="office">
      <div className="submenu">
        {groups.map((s, i) => (
          <button
            key={i}
            className={section === i ? "lit" : ""}
            onClick={() => {
              setSection(i);
              setDriver(p * 2);
            }}
          >
            {s}
            <ChevronRight />
          </button>
        ))}
      </div>
      <div className="content">
        <h2>
          {groups[section]}{" "}
          <small>
            {t.name}　/　{cash(t.balance)}
          </small>
        </h2>
        {section === 0 && (
          <>
            <div className="stats">
              {["车队排名", "赛季积分", "车队声望", "可用预算"].map((s, i) => (
                <article key={s}>
                  {s}
                  <b>
                    {
                      [
                        "P" + (teamRank.indexOf(t) + 1),
                        t.points,
                        t.reputation,
                        cash(t.balance),
                      ][i]
                    }
                  </b>
                </article>
              ))}
            </div>
            {panel(
              "董事会目标",
              item("分站最佳完赛名次", "P" + t.target + " 或更高"),
            )}
            {panel(
              "研发计划",
              item(
                t.project ? partNames[t.project.part] : "设计部门空闲",
                t.project ? "剩余 " + t.project.weeks + " 周" : "",
                <button onClick={() => setSection(3)}>
                  赛车研发
                  <ArrowRight />
                </button>,
              ),
            )}
            {panel(
              "车队历史",
              g.history.length ? (
                g.history.map((s, i) => <p key={i}>{s}</p>)
              ) : (
                <p>完成首场正赛后会记录分站成绩。</p>
              ),
            )}
          </>
        )}
        {section === 1 && (
          <>
            {choose()}
            {panel(
              "车手能力 · " + g.drivers[driver].name,
              <>
                <div className="skills">
                  {[
                    "速度",
                    "稳定性",
                    "轮胎管理",
                    "超车",
                    "防守",
                    "雨战",
                    "起步",
                    "经验",
                    "抗压",
                    "学习",
                  ].map((s, i) => (
                    <div key={s}>
                      {s}
                      <b>{pct(g.drivers[driver].skill[i])}</b>
                    </div>
                  ))}
                </div>
                {item(
                  "剩余 " + g.drivers[driver].contract + " 年",
                  cash(g.drivers[driver].salary) + " / 站",
                  <button
                    disabled={!garage}
                    onClick={() => act({ op: "renew", i: driver }, "续约一年")}
                  >
                    续约
                  </button>,
                )}
              </>,
            )}
            {panel(
              "自由车手 · 发车前可签约两年",
              g.drivers.slice(20).map((d, j) => (
                <div key={j}>
                  {item(
                    d.name + " · 速度 " + pct(d.skill[0]),
                    cash(d.salary * 3),
                    <button
                      disabled={!garage}
                      onClick={() =>
                        act({ op: "sign", i: driver, v: 20 + j }, "签约成功")
                      }
                    >
                      替换签约
                    </button>,
                  )}
                </div>
              )),
            )}
          </>
        )}
        {section === 2 &&
          panel(
            "招募与能力提升 · 每次 +4",
            ["技术总监", "赛道工程师", "设计师", "研发人员"].map((s, i) => (
              <div key={s}>
                {item(
                  s,
                  t.staff[i] + "/100",
                  <button
                    disabled={t.staff[i] >= 96}
                    onClick={() => act({ op: "staff", i }, "招募完成")}
                  >
                    招募 $0.85M
                  </button>,
                )}
              </div>
            )),
          )}
        {section === 3 &&
          panel(
            "风洞 " +
              t.wind +
              " h　 /　 CFD " +
              t.cfd +
              " 单位　 /　 设施上限 Lv." +
              t.facilities * 4,
            <>
              {t.project && (
                <p>
                  研发中　{partNames[t.project.part]} · 剩余 {t.project.weeks}{" "}
                  周，每站推进两周
                </p>
              )}
              {partNames.map((s, i) => (
                <div key={i}>
                  {item(
                    s + " · Lv." + t.parts[i],
                    4 + i + " h / " + (8 + 2 * i) + " CFD",
                    <button
                      disabled={!!t.project}
                      onClick={() => act({ op: "research", i }, "已启动研发")}
                    >
                      研发 {cash([1450, 1650, 2400, 1380, 1200, 980, 2800][i])}
                    </button>,
                  )}
                </div>
              ))}
              <p>
                翼片提高下压力并增加阻力。底板增加下压力，侧箱改善散热，悬挂优化抓地，制动提升峰值制动力。所有升级都会增加重量。
              </p>
            </>,
          )}
        {section === 4 && (
          <>
            {panel(
              "主赞助商 · 发车前可调整",
              ["固定回报 + 名次奖", "冲刺目标 · 达标奖 $2.10M"].map((s, i) => (
                <div key={i}>
                  {item(
                    s,
                    i ? "$1.05M 起" : "$1.75M 起",
                    <button
                      disabled={!garage || t.sponsor === i}
                      onClick={() => act({ op: "sponsor", i })}
                    >
                      {t.sponsor === i ? "已签约" : "选择"}
                    </button>,
                  )}
                </div>
              )),
            )}
            {panel(
              "财务流水",
              t.ledger.map(([reason, amount], i) => (
                <div key={i}>
                  {item(
                    reason,
                    (amount > 0 ? "+" : "−") + cash(Math.abs(amount)),
                  )}
                </div>
              )),
            )}
          </>
        )}
        {section === 5 &&
          panel(
            "技术中心",
            item(
              "设施等级 " + t.facilities,
              "部件上限 Lv." + t.facilities * 4,
              <button
                disabled={t.facilities >= 8}
                onClick={() => act({ op: "facility" }, "扩建完成")}
              >
                扩建 {cash(2200 * t.facilities)}
              </button>,
            ),
          )}
        {section === 6 && (
          <>
            {choose()}
            {panel(
              "累计损耗 · 发车前可更换",
              wearNames.map((s, i) => (
                <div key={s}>
                  {item(
                    s,
                    pct(selected.condition[i]),
                    <button
                      disabled={!garage}
                      onClick={() => act({ op: "service", i: driver, v: i })}
                    >
                      更换 $0.35M
                    </button>,
                  )}
                </div>
              )),
            )}
          </>
        )}
      </div>
    </div>
  );
  const season = (
    <div className="content">
      <h2>
        {g.year} 赛季 <small>独立联赛　/　{g.season.length} 站</small>
      </h2>
      <div className="columns">
        {panel(
          "分站赛历",
          g.season.map((a, i) => (
            <div key={i} className={i === g.round ? "bright" : ""}>
              {item(
                "R" + String(i + 1).padStart(2, "0") + "　" + venues[a],
                i < g.round
                  ? "已结束"
                  : i === g.round
                    ? phases[g.stage]
                    : g.sprint && i % 2
                      ? "冲刺周末"
                      : "常规周末",
                i === g.round ? (
                  <button onClick={() => nav(0)}>前往</button>
                ) : null,
              )}
            </div>
          )),
        )}
        {panel(
          "车队积分",
          teamRank.map((a, i) => (
            <div key={i}>{item(i + 1 + "　" + a.name, a.points)}</div>
          )),
        )}
        {panel(
          "车手积分",
          leaders
            .slice(0, 20)
            .map((d, i) => (
              <div key={i}>{item(i + 1 + "　" + d.name, d.points)}</div>
            )),
        )}
      </div>
    </div>
  );
  const analytics = (
    <div className="content">
      <h2>
        遥测分析 <small>模拟数据　 /　{clock(g.time)}</small>
      </h2>
      <select
        value={focus}
        onChange={(e) => {
          live.focus = +e.target.value;
          render();
        }}
      >
        {g.cars.map(({ id }) => (
          <option key={id} value={id}>
            #{g.drivers[id].number} · {g.drivers[id].name}
          </option>
        ))}
      </select>
      <div className="columns">
        {panel(
          "四轮状态",
          c.tires.map((w, i) => (
            <div key={i}>
              {item(
                ["左前", "右前", "左后", "右后"][i],
                w.temp.toFixed(1) + " °C　" + pct(w.wear) + " 损耗",
              )}
              <p>
                {Math.round(w.load)} N　{w.pressure.toFixed(1)} psi
                <br />
                热衰 {pct(w.thermal)}　颗粒 {pct(w.grain)}　起泡{" "}
                {pct(w.blister)}
              </p>
            </div>
          )),
        )}
        {panel(
          "车辆动力学",
          <>
            {item("速度", Math.round(c.v * 3.6) + " km/h")}
            {item("纵向加速度", (c.ax / 9.81).toFixed(2) + " g")}
            {item("横向加速度", (c.ay / 9.81).toFixed(2) + " g")}
            {item("总质量", c.mass.toFixed(1) + " kg")}
            {item("下压力", Math.round(c.down) + " N")}
            {item("阻力", Math.round(c.drag) + " N")}
            {item("水温", Math.round(c.temp) + " °C")}
            {item("DRS", c.drs ? "开启" : "关闭")}
            {item("进站", c.stops + " 次")}
          </>,
        )}
        {panel(
          "单圈记录",
          c.times.length ? (
            c.times.map((s, i) => (
              <div className={c.best === s ? "bright" : ""} key={i}>
                {item("L" + (i + 1), lapTime(s))}
                <small>
                  {c.sectors[i]
                    ?.map((time, j) => "S" + (j + 1) + " " + time.toFixed(3))
                    .join("　")}
                </small>
              </div>
            ))
          ) : (
            <p>首圈完赛后显示圈速。</p>
          ),
        )}
        {panel(
          "赛事日志",
          g.events.map(([s, msg], i) => (
            <div key={i}>{item(clock(s), msg)}</div>
          )),
        )}
      </div>
    </div>
  );
  const results = (
    <>
      {g.order.map((i, j) => (
        <div key={i}>
          {item(
            "P" + (j + 1) + "　" + g.drivers[i].name,
            g.cars[i].out ||
              lapTime(g.stage < 2 ? g.cars[i].best : g.cars[i].finish),
            <small>{g.cars[i].stops} 停</small>,
          )}
        </div>
      ))}
      <button className="primary wide" onClick={next}>
        继续生涯
        <ArrowRight />
      </button>
    </>
  );
  const dialog = (title: string, child: React.ReactNode) => (
    <div
      className="backdrop"
      onClick={() => {
        setModal("");
        setResult(false);
      }}
    >
      <section className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialogTitle flex">
          <h2>{title}</h2>
          <button
            onClick={() => {
              setModal("");
              setResult(false);
            }}
          >
            <X />
          </button>
        </div>
        {child}
      </section>
    </div>
  );
  return (
    <div className={"app " + (full ? "fullscreen" : "")}>
      {!full && (
        <>
          <header>
            <button
              className="brand"
              title="主菜单"
              onClick={() => open("主菜单")}
            >
              <svg viewBox="0 0 54 34">
                <path
                  fill="currentColor"
                  d="M1 31 17 3H26L10 31ZM15 31 31 3H54L49 11H36L33 16H46L41 23H29L24 31Z"
                />
              </svg>
              <span>
                F1 MANAGER <i>WEB</i>
              </span>
            </button>
            <nav>
              {tabs.map((s, i) => {
                const Icon = navIcons[i];
                return (
                  <button
                    className={page === i ? "current" : ""}
                    onClick={() => {
                      setDriver(p * 2);
                      nav(i);
                    }}
                    key={i}
                  >
                    <Icon />
                    {s}
                  </button>
                );
              })}
            </nav>
            <button
              className="team"
              onClick={() => {
                setDriver(p * 2);
                nav(1);
              }}
            >
              <i style={{ background: t.color }} />
              {t.name}
              <ChevronDown />
            </button>
            <button title="存档管理" onClick={() => open("存档管理")}>
              <Save />
            </button>
            <button title="游戏设置" onClick={() => open("游戏设置")}>
              <Settings />
            </button>
          </header>
          {page === 0 && (
            <div className="session flex">
              <span className={"country c" + g.circuit} />
              <h1>{venues[g.circuit]}大奖赛</h1>
              <span className="round">
                R{String(g.round + 1).padStart(2, "0")}　/　{phases[g.stage]}
              </span>
              <span className="lap">
                LAP <b>{Math.min(g.cars[g.order[0]].lap + 1, g.laps)}</b> /{" "}
                {g.laps}
              </span>
              <div className="weather flex">
                <button title="天气设置" onClick={() => open("游戏设置")}>
                  {weatherIcon}
                  {skies[g.weather]}　{Math.round(g.air)}°C
                </button>
                <span>
                  <Thermometer />
                  赛道 {Math.round(g.road)}°C
                </span>
                <button
                  onClick={() => open("赛会控制")}
                  style={{
                    color: [
                      "#54e39a",
                      "#ffdb60",
                      "#ffdb60",
                      "#ffdb60",
                      "#ff6c63",
                    ][g.flag],
                  }}
                >
                  <Flag fill="currentColor" />
                  {flags[g.flag]}
                </button>
              </div>
            </div>
          )}
        </>
      )}
      {page === 0
        ? main
        : page === 1
          ? office
          : page === 2
            ? season
            : analytics}
      {result && dialog(phases[g.stage] + "成绩", results)}
      {modal === "主菜单" &&
        dialog(
          modal,
          <>
            <button className="primary wide" onClick={() => nav(0)}>
              返回比赛
            </button>
            <button className="wide" onClick={() => open("新建生涯")}>
              新建生涯
            </button>
            <button className="wide" onClick={() => open("存档管理")}>
              存档管理
            </button>
            <button className="wide" onClick={() => open("游戏设置")}>
              游戏设置
            </button>
            <p>
              独立赛车经营模拟 ·
              车手、车队、赛道与性能参数均为虚构。点击左上角标志可返回此菜单。
            </p>
          </>,
        )}
      {modal === "新建生涯" &&
        dialog(
          modal,
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              act({
                op: "new",
                i: team,
                v: Number(f.get("laps")),
                weather: Number(f.get("weather")),
                team: f.get("name"),
                names: [f.get("d1"), f.get("d2")],
                full: f.has("full"),
                mandatory: f.has("mandatory"),
                sprint: f.has("sprint"),
                season: String(f.get("season"))
                  .split("")
                  .filter((x) => "123".includes(x))
                  .map((x) => +x - 1),
              });
            }}
          >
            <p>开始后会替换当前进度，已有手动存档保留。</p>
            <label>
              车队
              <select value={team} onChange={(e) => setTeam(+e.target.value)}>
                {g.teams.map((a, i) => (
                  <option key={i} value={i}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <input name="name" placeholder="自定义车队名称（可选）" />
            <input name="d1" placeholder="一号车手姓名（可选）" />
            <input name="d2" placeholder="二号车手姓名（可选）" />
            <label>
              正赛圈数
              <input
                name="laps"
                type="number"
                min="2"
                max="72"
                defaultValue="8"
                required
              />
            </label>
            <label>
              首站天气
              <select name="weather">
                {skies.map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label>
              赛历 · 1 瓦莱 / 2 海岬 / 3 青峦
              <input
                name="season"
                pattern="[123]{1,32}"
                defaultValue="123132"
                required
              />
            </label>
            {[
              ["full", "从练习赛开始"],
              ["mandatory", "干地正赛满 4 圈须进站，否则加罚 25 秒"],
              ["sprint", "偶数分站增加冲刺赛"],
            ].map(([key, s]) => (
              <label key={key}>
                <input type="checkbox" defaultChecked name={key} />
                {s}
              </label>
            ))}
            <button className="primary wide">开始新生涯</button>
          </form>,
        )}

      {modal === "比赛策略" &&
        dialog(
          modal,
          <>
            {choose()}
            {item(
              "进站决策",
              <button
                disabled={!!selected.pit}
                onClick={() =>
                  act({ op: "auto", i: driver, v: !selected.auto_pit })
                }
              >
                {selected.auto_pit ? "自动 · 点击改手动" : "手动 · 点击启用 AI"}
              </button>,
            )}
            <p>
              建议进站窗口　L{selected.window}　·　
              {g.mandatory && g.stage === 3 && g.laps >= 4 && g.weather < 2
                ? "至少一停，未停罚 25 秒"
                : "自由策略"}
            </p>
            {tyreNames.map((name, v) => (
              <div key={name}>
                {item(
                  <span className="flex">
                    <Tyre index={v} />
                    {name}
                  </span>,
                  selected.stock[v] + " 套",
                  <button
                    disabled={
                      !selected.stock[v] ||
                      !!selected.pit ||
                      (garage && selected.compound === v)
                    }
                    className={
                      (garage ? selected.compound : selected.request) === v
                        ? "lit"
                        : ""
                    }
                    onClick={() =>
                      act(
                        { op: "pit", i: driver, v },
                        garage ? "起步轮胎已更换" : "已下达进站指令",
                      )
                    }
                  >
                    {garage
                      ? selected.compound === v
                        ? "使用中"
                        : "换胎"
                      : selected.request === v
                        ? "已预约"
                        : "预约进站"}
                  </button>,
                )}
              </div>
            ))}
            <p>
              积水指数　当前 {pct(g.water)}　/　下一圈预计{" "}
              {pct(g.forecast_water)}
            </p>
            {!selected.pit && selected.lap + 1 < g.laps && (
              <form
                key={driver}
                onSubmit={(e) => {
                  e.preventDefault();
                  const fields = new FormData(e.currentTarget);
                  act(
                    {
                      op: "schedule",
                      i: driver,
                      v: Number(fields.get("rubber")),
                      lap: Number(fields.get("lap")),
                    },
                    "已安排进站",
                  );
                }}
              >
                <div className="flex">
                  <select
                    name="lap"
                    aria-label="计划圈次"
                    defaultValue={selected.scheduled?.[0] ?? selected.window}
                  >
                    {Array.from(
                      { length: g.laps - selected.lap - 1 },
                      (_, i) => i + selected.lap + 1,
                    ).map((lap) => (
                      <option key={lap} value={lap}>
                        第 {lap} 圈
                      </option>
                    ))}
                  </select>
                  <select
                    name="rubber"
                    aria-label="计划轮胎"
                    defaultValue={selected.scheduled?.[1] ?? 1}
                  >
                    {tyreNames.map((name, i) => (
                      <option key={i} disabled={!selected.stock[i]} value={i}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <button>安排进站</button>
                </div>
              </form>
            )}
            {selected.scheduled && (
              <p>
                计划　L{selected.scheduled[0]} 换
                {tyreNames[selected.scheduled[1]]}
              </p>
            )}
            {(selected.request !== null || selected.scheduled) && (
              <button
                className="wide"
                onClick={() => act({ op: "cancel", i: driver })}
              >
                取消预约
              </button>
            )}
            <p>入站指令在终点前 290 至 245 米生效。错过窗口将顺延一圈。</p>
            <button className="primary wide" onClick={() => setModal("")}>
              完成
            </button>
          </>,
        )}
      {modal === "赛会控制" &&
        dialog(
          modal,
          <>
            <p>手动推演赛况。安全车通过全场限速和跟车距离控制。</p>
            {flags.map((s, i) => (
              <button
                key={i}
                className="wide"
                disabled={g.finished || live.replay}
                onClick={() => {
                  act({ op: "flag", i });
                  setModal("");
                }}
              >
                {s} {["", "12 s", "25 s", "40 s", "15 s"][i]}
              </button>
            ))}
            {g.events.slice(0, 6).map(([t, e], i) => (
              <p key={i}>
                {clock(t)}　{e}
              </p>
            ))}
          </>,
        )}
      {modal === "赛段快进" &&
        dialog(
          modal,
          <>
            <p>
              沿用当前指令模拟至方格旗。手动模式下请提前安排两辆车的进站，或在策略面板启用自动决策。
            </p>
            <button className="primary wide" onClick={finish}>
              模拟至结束
            </button>
            {garage && g.stage < 3 && (
              <button className="wide" onClick={() => act({ op: "skip" })}>
                跳至正赛
              </button>
            )}
          </>,
        )}
      {modal === "游戏设置" &&
        dialog(
          modal,
          <>
            {item(
              "运行环境",
              native ? "Rust 原生 · SQLite" : "WASM Worker · IndexedDB",
            )}
            {item(
              "画面质量",
              <select
                value={live.quality}
                onChange={(e) => {
                  live.quality = +e.target.value;
                  render();
                }}
              >
                <option value={1}>高画质</option>
                <option value={0}>性能优先</option>
              </select>,
            )}
            {item(
              "灯光",
              <button
                onClick={() => {
                  live.night = !live.night;
                  render();
                }}
              >
                {live.night ? "切换日间" : "切换夜间"}
              </button>,
            )}
            {item(
              "天气 · 发车前可改",
              <select
                disabled={!garage}
                value={g.weather}
                onChange={(e) => act({ op: "weather", i: +e.target.value })}
              >
                {skies.map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>,
            )}
            <p>
              空格键开始或暂停，C 切换镜头，Esc
              返回。自由视角可用鼠标旋转和缩放。
            </p>
            <button className="wide" onClick={() => open("新建生涯")}>
              <Plus />
              自定义新生涯
            </button>
          </>,
        )}
      {modal === "存档管理" &&
        dialog(
          modal,
          <>
            {[0, 1, 2, 3].map((slot) => (
              <div className="slot" key={slot}>
                <b>{slot ? "存档 " + slot : "自动存档"}</b>
                <p>{slots[slot] || "空存档"}</p>
                <div className="flex">
                  {slot > 0 && (
                    <button
                      onClick={() => act({ op: "save", slot }, "存档成功")}
                    >
                      保存
                    </button>
                  )}
                  <button
                    disabled={!slots[slot]}
                    onClick={() => act({ op: "load", slot }, "读取成功")}
                  >
                    读取
                  </button>
                  <button
                    disabled={!slots[slot + 4]}
                    onClick={() =>
                      act({ op: "load", slot, backup: true }, "备份已恢复")
                    }
                  >
                    恢复备份
                  </button>
                </div>
              </div>
            ))}
            <button
              className="wide"
              onClick={() => {
                const a = document.createElement("a");
                a.href = URL.createObjectURL(
                  new Blob([JSON.stringify(live.g)], {
                    type: "application/json",
                  }),
                );
                a.download =
                  "pitwall-" + g.year + "-R" + (g.round + 1) + ".json";
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 1000);
              }}
            >
              <Download />
              导出当前进度
            </button>
            <label>
              导入 JSON
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file && file.size < 1900000)
                    act({ op: "import", data: await file.text() }, "已导入");
                }}
              />
            </label>
          </>,
        )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
