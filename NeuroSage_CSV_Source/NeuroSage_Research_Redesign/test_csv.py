import subprocess,json,tempfile,unittest
import pandas as pd
import numpy as np
from recording import analyze
from pathlib import Path
class CSV(unittest.TestCase):
 def test_parity(self):
    with tempfile.TemporaryDirectory() as temp:
        path=Path(temp)/'test.csv'
        i=np.arange(512*15)
        x=np.random.default_rng(42).integers(-150,151,len(i))
        x[:2560]=np.round(500*np.sin(i[:2560]*2*np.pi*10/512))
        x[-2560:]=0
        df=pd.DataFrame(dict(sample_number=i+1,time_seconds=(i/512).round(6),raw_eeg=x))
        df.to_csv(path,index=False,encoding='utf-8-sig')
        cmd=['node','-e',"console.log(JSON.stringify(require('./csv.js')(require('fs').readFileSync(process.argv[1],'utf8'))))",str(path)]
        js=json.loads(subprocess.check_output(cmd))
        for a,b in zip(js['rows'],analyze(path)['rows']):
            self.assertAlmostEqual(a['PE'],b['PE'])
            self.assertEqual(a['flag'],b['flag'])
            np.testing.assert_allclose(a['power'],b['power'],atol=1e-8)
        for bad in [df.drop(index=300),df.iloc[:100],df.drop(columns='raw_eeg')]:
            bad.to_csv(path,index=False)
            self.assertNotEqual(subprocess.run(cmd,capture_output=True).returncode,0)
