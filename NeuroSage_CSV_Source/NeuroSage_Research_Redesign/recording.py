"""Local only. Import a MindWave recording into a private dashboard."""
import sys,json
from pathlib import Path
import numpy as np
import pandas as pd
from mindwave_analysis import validate_recording, spectral_power, permutation_windows

def flags(x):
    med=np.median(x)
    mad=np.median(abs(x-med))
    if mad==0 or np.mean(np.diff(x)==0)>.5:
        return 'Flat / repeated'
    if np.max(abs(x-med))>8*1.4826*mad:
        return 'Large transient'
    return 'No flag'

def analyze(path,fs=512):
    df=pd.read_csv(path)
    if not 200<=fs<=2048:
        raise ValueError('Expected 200–2048 Hz')
    x=validate_recording(df,fs)
    if len(x)<5*fs:
        raise ValueError('Record at least five seconds')
    for col in df:
        if col.startswith('sample_n') and not np.all(np.diff(df[col])==1):
            raise ValueError('Sample gap detected. Split into continuous segments.')
        if col.startswith('time_sec') and not np.allclose(np.diff(df[col]),1/fs,rtol=.02):
            raise ValueError('Check the sample rate and timestamps.')
    rows=permutation_windows(x,fs).to_dict('records')
    for i,row in enumerate(rows):
        w=x[i*5*fs:(i+1)*5*fs]
        row['flag']=flags(w)
        row['power']=list(spectral_power(w,fs)[2].values())
        if not np.isfinite(row['PE']):
            row['PE']=None
    # Min/max envelope keeps narrow spikes visible.
    chunks=np.array_split(x,min(700,len(x)))
    trace=[[float(v.min()),float(v.max())] for v in chunks]
    return dict(fs=fs,n=len(x),rows=rows,trace=trace)

if __name__=='__main__':
    result=analyze(sys.argv[1],int(sys.argv[2]) if len(sys.argv)>2 else 512)
    Path(__file__).with_name('private.json').write_text(json.dumps(result,allow_nan=False))
    print('Local report ready. Keep private.json and any private HTML off GitHub.')
