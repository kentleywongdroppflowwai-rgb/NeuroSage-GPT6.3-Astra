"""Rebuild anonymous paired bootstrap summaries from the original features.csv."""
import json
import sys
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

def run(path):
    df = pd.read_csv(path)
    assert len(df)==65 and df.participant_id.is_unique and set(df.group)=={'A','C'}
    y = (df.group=='A').to_numpy().astype(int)
    rng = np.random.default_rng(42)
    ix = [rng.choice(g,(5000,len(g))) for g in (np.where(y==1)[0],np.where(y==0)[0])]
    out, scores = {}, []
    for key, extra in [('spectral',[]),('combined',['pe'])]:
        cols = ['delta','theta','alpha','beta']+extra
        model = make_pipeline(StandardScaler(),LogisticRegression(max_iter=2000,class_weight='balanced'))
        p = cross_val_predict(model,df[cols],y,cv=StratifiedKFold(5,shuffle=True,random_state=42),method='predict_proba')[:,1]
        ok = (p>=.5)==y
        boot = np.mean([ok[i].mean(1) for i in ix],axis=0)
        scores.append(boot)
        out[key] = dict(score=np.mean([ok[y==k].mean() for k in [0,1]]),
                        ci=np.quantile(boot,[.025,.975]).tolist(), correct=int(ok.sum()))
    out['gain']=np.quantile(scores[1]-scores[0],[.025,.975]).tolist()
    out['pe']={}
    for k in ['A','C']:
        pe=df.loc[df.group==k,'pe']
        out['pe'][k]=dict(n=len(pe),median=float(pe.median()),low=float(pe.min()),high=float(pe.max()))
    Path(__file__).with_name('pilot.json').write_text(json.dumps(out))
    print({k:v for k,v in out.items() if k!='pe'})

if __name__=='__main__':
    run(sys.argv[1])
