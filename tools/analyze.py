"""Fit a local empirical lap-time baseline. Never infer internal rubber state from time alone."""
from pathlib import Path
import argparse
import sqlite3
import json
import pandas as pd
import numpy as np
from sklearn.linear_model import HuberRegressor
from sklearn.metrics import mean_absolute_error

root = Path(__file__).resolve().parents[1] / 'data' / 'private'
parser = argparse.ArgumentParser()
parser.add_argument('--year',type=int,default=2026)
parser.add_argument('--round',type=int,default=1)
args = parser.parse_args()
key = f'{args.year}_{args.round}'
db=sqlite3.connect(root/'research.sqlite')
laps=pd.read_sql(f'SELECT driverId,number,time FROM laps_{key}',db)
stops=pd.read_sql(f'SELECT driverId,lap FROM stops_{key}',db)
laps=laps.drop_duplicates(['driverId','number']).sort_values(['driverId','number'])
laps['age_proxy']=laps.number
laps['pit']=False
for row in stops.itertuples():
    same=laps.driverId.eq(row.driverId)
    laps.loc[same & laps.number.isin([row.lap,row.lap+1]),'pit']=True
    later=same & (laps.number>row.lap)
    laps.loc[later,'age_proxy']=np.minimum(laps.loc[later,'age_proxy'],laps.loc[later,'number']-row.lap)
# Filter heuristically on the training portion only. Neither SC nor tyre changes are assumed observed.
split=int(laps.number.max()*.8)
base=laps[laps.number<=split].time.median()
fit=laps[~laps.pit & (laps.number>1) & laps.time.between(base*.92,base*1.08)].copy()
train=fit.number<=split
if train.sum()<30 or (~train).sum()<5:
    raise SystemExit('Too few clean laps for a held-out fit')
X=pd.get_dummies(fit[['age_proxy','number','driverId']],columns=['driverId'],dtype=float)
model=HuberRegressor(max_iter=3000).fit(X[train],fit.time[train]-base)
pred=model.predict(X[~train])+base
out={'kind':'empirical_fit','input':key,'observations':len(laps),'train':int(train.sum()),'test':int((~train).sum()),
     'split_lap':split,'held_out_mae_sec':float(mean_absolute_error(fit.time[~train],pred)),
     'age_proxy_sec_per_lap':float(model.coef_[0]),'race_progress_sec_per_lap':float(model.coef_[1]),
     'warning':'Age since pit is a proxy. Unknown compound, cautions, traffic and fuel confound it. No change to game parameters.'}
print(json.dumps(out,indent=2))
(root/f'fit_{key}.json').write_text(json.dumps(out,indent=2),encoding='utf8')
