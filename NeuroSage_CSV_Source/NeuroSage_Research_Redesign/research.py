"""Offline research scaffold. Fit heads only on embeddings of visible channels."""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import numpy as np
from scipy.signal import welch
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from recording import flags

HF = "hf://facebook/universal-brain-base"
CH = "Fp1 Fp2 Cz O1 Pz F7 F3 Fz F4 F8 T7 C3 C4 T8 P7 P3 P4 P8 O2".split()
MASKS = [1,3,5,19]
ALIASES = dict(T3='T7',T4='T8',T5='P7',T6='P8')
ROOT = Path(__file__).resolve().parent

def split(ids,labels):
    if len(set(ids))!=88 or len(ids)!=88:
        raise ValueError('Expected 88 unique subjects')
    idx=np.arange(len(ids))
    traincal,test=train_test_split(idx,test_size=24,stratify=labels,random_state=42)
    train,cal=train_test_split(traincal,test_size=24,stratify=np.asarray(labels)[traincal],random_state=43)
    return dict(fit=train.tolist(),cal=cal.tolist(),test=test.tolist())

def alpha(x,fs):
    f,p=welch(x,fs,nperseg=int(2*fs))
    def power(a,b):
        return p[..., (f>=a)&(f<b)].sum(-1)
    return power(8,13)/np.maximum(power(1,30),1e-30)

def prepare(dataset,cache):
    import mne
    import torch
    import pandas as pd
    from universal_brain import load_processor,load_encoder
    torch.manual_seed(42)
    df=pd.read_csv(dataset/'participants.tsv',sep='\t').sort_values('participant_id')
    ids=df.participant_id.tolist()
    groups=split(ids,df.Group)
    cache.mkdir(parents=True,exist_ok=True)
    manifest=dict(ids=ids,groups=groups,model=HF,channels=CH)
    manifest['schema']=1
    manifest_path=cache/'split.json'
    if manifest_path.exists() and json.loads(manifest_path.read_text())!=manifest:
        raise ValueError('Use a fresh cache for a new protocol')
    manifest_path.write_text(json.dumps(manifest,indent=2))
    proc=load_processor('base',device='eeg')
    model=load_encoder('base',device='eeg').eval()
    for i,pid in enumerate(ids):
        if not (pid.startswith('sub-') and pid[4:].isdigit()):
            raise ValueError('Invalid participant ID')
        if (cache/f'{i}.npz').exists():
            continue
        print(pid,flush=True)
        path=dataset/'derivatives'/pid/'eeg'/f'{pid}_task-eyesclosed_eeg.set'
        raw=mne.io.read_raw_eeglab(path,preload=True,verbose=False)
        names={k.upper():k for k in CH}
        raw.rename_channels({k:names.get(ALIASES.get(k.upper(),k.upper()),k) for k in raw.ch_names})
        raw.pick(CH).reorder_channels(CH)
        raw.set_montage('standard_1020',on_missing='raise')
        fs=int(raw.info['sfreq'])
        if fs!=500 or raw.n_times<192*fs or raw.info['bads']:
            raise ValueError(f'Check rate, duration or bad channels for {pid}')
        # Twelve independent 16 s blocks. Future samples never enter our encoder.
        blocks=raw.get_data(stop=192*fs,reject_by_annotation='NaN').reshape(19,12,16*fs).transpose(1,0,2)
        if not np.isfinite(blocks).all():
            raise ValueError(f'Nonfinite or annotated samples in {pid}')
        past,future=np.split(blocks,2,axis=2)
        state=np.array([[flags(x) for x in block] for block in past])
        future_ok=np.array([flags(x)=='No flag' for x in future[:,0]])
        arrays=dict(y=alpha(past,fs),next_alpha=alpha(future[:,0],fs),state=state,future_ok=future_ok)
        with TemporaryDirectory() as tmp, torch.inference_mode():
            for k in MASKS:
                feats=[]
                for j,w in enumerate(past):
                    # Select BEFORE processing to avoid leakage via scaling or rereferencing.
                    piece=mne.io.RawArray(w[:k],mne.pick_info(raw.info,list(range(k))),verbose=False)
                    file=Path(tmp)/f'context_{k}_{j}_raw.fif'
                    piece.save(file,overwrite=True,verbose=False)
                    inputs=proc(file,starts=[0],duration=8)
                    x=inputs['x']
                    pos=inputs['channel_positions']
                    if tuple(x.shape)!=(1,k,1600) or not torch.isfinite(x).all() or x.abs().max()>20.01:
                        raise ValueError('Check processor version and EEG scaling')
                    if pos.shape[-2:]!=(k,3) or not torch.isfinite(pos).all() or pos.abs().max()>.3 or (pos.norm(dim=-1)<.01).any():
                        raise ValueError('Check MNI305 positions in metres')
                    if (x.std(dim=-1)<1e-6).any():
                        raise ValueError('Flat processor output. Check single-channel referencing.')
                    tokens=model(**inputs)
                    if tuple(tokens.shape)!=(1,k*16,768) or not torch.isfinite(tokens).all():
                        raise ValueError('Unexpected base encoder output')
                    feats.append(tokens.mean(1)[0].cpu().float().numpy())
                arrays[str(k)]=np.stack(feats)
        np.savez_compressed(cache/'writing.npz',**arrays)
        (cache/'writing.npz').replace(cache/f'{i}.npz')

def interval(values):
    a=np.asarray(values,float)
    if len(a)!=24 or not np.isfinite(a).all():
        raise ValueError('All 24 subject estimates required')
    draws=np.random.default_rng(17).choice(a,(3000,len(a))).mean(1)
    return [float(a.mean()),*np.quantile(draws,[.025,.975]).tolist()]

def evaluate(data,groups):
    flat=sum(groups.values(),[])
    if sorted(flat)!=list(range(88)) or [len(groups[k]) for k in ('fit','cal','test')]!=[40,24,24]:
        raise ValueError('Split collision or wrong counts')
    # Use identical windows across masks. QC on all channels is for benchmark inclusion only.
    def pool(part,key):
        chunks=[]
        for i in groups[part]:
            d=data[i]
            good=(d['state']=='No flag').all(1)&d['future_ok']
            if good.sum()<3:
                raise ValueError(f'Insufficient clean windows for participant index {i}')
            chunks.append(d[key][good])
        return chunks
    def join(part,key):
        return np.concatenate(pool(part,key))
    yt=pool('test','y')
    result=dict(n=24,windows=sum(map(len,yt)),sites={},ladder={},temporal={},model=HF)
    for k in MASKS:
        key=str(k)
        train=join('fit',key)
        test=pool('test',key)
        cal=join('cal',key)
        if k<19:
            # Predict only the withheld relative alpha values. Same 14 targets for comparison.
            spatial=make_pipeline(StandardScaler(),Ridge(alpha=100))
            spatial.fit(train,join('fit','y')[:,k:])
            scores=[]
            for x,y in zip(test,yt):
                t=y[:,k:]
                den=((t-t.mean(0))**2).sum(0)
                if np.any(den<1e-14):
                    raise ValueError('Constant target, R² undefined')
                scores.append(1-((spatial.predict(x)-t)**2).sum(0)/den)
            scores=np.stack(scores)
            result['ladder'][key]=interval(scores[:,5-k:].mean(1))
            if k==1:
                result['sites']={name:interval(scores[:,j]) for j,name in enumerate(CH[1:])}
        else:
            result['ladder'][key]=None
        # Is next Fp1 relative alpha above the training median?
        threshold=float(np.median(join('fit','next_alpha')))
        decoder=make_pipeline(StandardScaler(),LogisticRegression(C=.01,max_iter=1500))
        decoder.fit(train,join('fit','next_alpha')>threshold)
        logit=lambda x:decoder.decision_function(x).reshape(-1,1)
        platt=LogisticRegression().fit(logit(cal),join('cal','next_alpha')>threshold)
        prob=[platt.predict_proba(logit(x))[:,1] for x in test]
        truth=[x>threshold for x in pool('test','next_alpha')]
        brier=interval([np.mean((p-t)**2) for p,t in zip(prob,truth)])
        # Pair first three eligible contexts per person for the plot.
        result['temporal'][key]=dict(brier=brier,threshold=threshold,
            points=[interval([p[j] for p in prob]) for j in range(3)],
            observed=[interval([t[j] for t in truth]) for j in range(3)],
            baseline=interval([np.mean((.5-t)**2) for t in truth]))
    return result

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('action',choices=['prepare','evaluate'])
    p.add_argument('folder',type=Path)
    args=p.parse_args()
    cache=args.folder/'neurosage_cache'
    if args.action=='prepare':
        prepare(args.folder,cache)
    else:
        meta=json.loads((cache/'split.json').read_text())
        if meta['channels']!=CH or meta['model']!=HF:
            raise ValueError('Incompatible cache')
        data=[]
        for i in range(88):
            with np.load(cache/f'{i}.npz',allow_pickle=False) as f:
                data.append(dict(f))
        report=evaluate(data,meta['groups'])
        (ROOT/'evaluation.json').write_text(json.dumps(report,allow_nan=False,indent=2))
