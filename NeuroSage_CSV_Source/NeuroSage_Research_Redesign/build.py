"""Assemble the same self-contained page for static hosting and Streamlit."""
import json
from pathlib import Path
import os

ROOT=Path(__file__).resolve().parent
def read(name):
    return (ROOT/name).read_text(encoding='utf-8')

def render(private=False):
    payload={}
    for name in ['pilot','evaluation','private']:
        if name=='private' and not private:
            continue
        if (ROOT/(name+'.json')).exists():
            payload[name]=json.loads(read(name+'.json'))
    if 'evaluation' in payload and payload['evaluation']['n']!=24:
        raise ValueError('Expected 24 evaluation subjects')
    return (read('index.html').replace('/*STYLE*/',read('style.css'))
            .replace('/*ENGINE*/',read('three.js'))
            .replace('/*MESH*/',read('cortex.json'))
            .replace('/*DATA*/',json.dumps(payload,allow_nan=False).replace('<',r'\u003c'))
            .replace('/*UI*/',read('csv.js')+'\n'+read('dashboard.js')+'\n'+read('picker.js'))
            .replace('/*VIEW*/',read('brain.js')))

if __name__=='__main__':
    local=os.getenv('NEUROSAGE_LOCAL')=='1'
    (ROOT/('private.html' if local else 'NeuroSage.html')).write_text(render(local),encoding='utf-8')
