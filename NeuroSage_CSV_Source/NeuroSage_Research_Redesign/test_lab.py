import unittest
import tempfile
from pathlib import Path
import numpy as np
import pandas as pd
from research import split,evaluate,alpha, MASKS
from recording import analyze
from build import render

class LabTest(unittest.TestCase):
    def test_local(self):
        with tempfile.TemporaryDirectory() as directory:
            file=Path(directory)/'x.csv'
            wave=np.sin(2*np.pi*10*np.arange(5120)/512)
            pd.DataFrame({'raw_eeg':wave}).to_csv(file,index=False)
            a=analyze(file)
            self.assertEqual(len(a['rows']),2)
            self.assertEqual(np.argmax(a['rows'][0]['power']),2)
            self.assertGreater(alpha(wave,512),.99)
            pd.DataFrame({'raw_eeg':np.zeros(2560)}).to_csv(file,index=False)
            self.assertIsNone(analyze(file)['rows'][0]['PE'])
    def test_benchmark(self):
        rng=np.random.default_rng(9)
        groups=split(range(88),list('A'*36+'C'*29+'F'*23))
        data=[]
        for _ in range(88):
            x=rng.normal(size=(12,5))
            d={str(k):x for k in MASKS}
            d.update(y=rng.random((12,19)),next_alpha=rng.random(12),
                     state=np.full((12,19),'No flag'),future_ok=np.ones(12,bool))
            data.append(d)
        out=evaluate(data,groups)
        self.assertEqual(len(out['sites']),18)
        self.assertEqual(out['windows'],288)
        self.assertIsNone(out['ladder']['19'])
        self.assertTrue(all(0<=v['brier'][0]<=1 for v in out['temporal'].values()))
        groups['test'][0]=groups['fit'][0]
        with self.assertRaises(ValueError):
            evaluate(data,groups)
    def test_static(self):
        page=render()
        self.assertNotIn('/*MESH*/',page)
        self.assertNotIn('"private":',page)
        self.assertIn('0.595306',page)
