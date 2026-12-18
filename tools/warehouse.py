"""Local research warehouse. No race data is read by the released game."""
import argparse
import sqlite3
from pathlib import Path
import fastf1
import fastf1.ergast.interface as ergast
import pandas as pd

root = Path(__file__).resolve().parents[1] / "data" / "private"
root.mkdir(parents=True, exist_ok=True)
parser = argparse.ArgumentParser()
parser.add_argument("--year", type=int, default=2026)
parser.add_argument("--round", type=int, default=1)
parser.add_argument("--timing", action="store_true", help="Use authorized FastF1 session access")
args = parser.parse_args()
ergast.TIMEOUT = 40
api = ergast.Ergast()
db = sqlite3.connect(root / "research.sqlite")
db.execute("CREATE TABLE IF NOT EXISTS sources(name TEXT PRIMARY KEY, source TEXT, kind TEXT, updated TEXT, rows INTEGER)")
tag = f"{args.year}_{args.round}"

def store(name, frame, source, kind="observed"):
    df = pd.DataFrame(frame).copy()
    if df.empty:
        raise ValueError("Empty frame")
    for c in df.columns:
        if str(df[c].dtype) == "object":
            df[c] = df[c].astype("string")
        if pd.api.types.is_timedelta64_dtype(df[c]):
            df[c] = df[c].dt.total_seconds()
    df.to_sql(name, db, if_exists="replace", index=False)
    db.execute("INSERT OR REPLACE INTO sources VALUES (?,?,?,datetime('now'),?)",
               (name, source, kind, len(df)))
    db.commit()
    print(name, len(df), flush=True)

store("schedule_"+str(args.year), fastf1.get_event_schedule(args.year, include_testing=False),
      "FastF1 "+fastf1.__version__, "published_schedule")
for name, getter in [("results",api.get_race_results),("stops",api.get_pit_stops),("laps",api.get_lap_times)]:
    try:
        offset, frames = 0, []
        while True:
            res = getter(season=args.year, round=args.round, limit=100, offset=offset)
            if not res.content:
                break
            table = res.content[0]
            frames.append(table)
            offset += len(table)
            if len(table)<100 or offset>=int(res.total_results):
                break
        store(name+"_"+tag,pd.concat(frames,ignore_index=True),"FastF1 Ergast / Jolpica")
    except Exception as exc:
        print(name, "unavailable", str(exc)[:160], flush=True)
if args.timing:
    session = fastf1.get_session(args.year,args.round,"R")
    session.load()
    for name in ("laps","weather_data","track_status","race_control_messages","results"):
        store("timing_"+name+"_"+tag,getattr(session,name),"FastF1 session","provider_processed")
    for code, tel in session.car_data.items():
        store("telemetry_"+tag+"_"+code,tel,"FastF1 car_data","provider_processed")
db.close()
