"""Use measured tread-loss deltas and integrated work from the same units as Tire::advance."""
import argparse
import json
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.linear_model import HuberRegressor
parser=argparse.ArgumentParser()
parser.add_argument('csv',type=Path,help='columns: compound (0..4), exposure, loss')
parser.add_argument('output',type=Path)
args=parser.parse_args()
spec=json.loads((Path(__file__).resolve().parents[1]/'data/tires.json').read_text())
df=pd.read_csv(args.csv)
for c,group in df.groupby('compound'):
    if c not in range(5) or len(group)<8 or not group.loss.between(0,1).all() or not (group.exposure>0).all():
        raise ValueError('Need at least eight valid independent intervals per fitted compound')
    data=group[['exposure']].to_numpy()/10000
    coef=HuberRegressor(fit_intercept=False,alpha=0).fit(data,group.loss).coef_[0]/10000
    if not np.isfinite(coef) or coef<=0:
        raise ValueError('Invalid fitted coefficient')
    spec[int(c)]['abrasion']=float(coef)
with args.output.open('x',encoding='utf8') as file:
    json.dump(spec,file,indent=2)
