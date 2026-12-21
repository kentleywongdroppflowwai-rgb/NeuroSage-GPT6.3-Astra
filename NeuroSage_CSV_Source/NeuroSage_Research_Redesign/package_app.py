from build import render,read
import base64,gzip
from pathlib import Path
data=base64.b64encode(gzip.compress(render(False).encode(),mtime=0)).decode()
licenses='\n'.join('# '+line for f in ['THREE_LICENSE.txt','NILEARN_LICENSE.txt'] for line in read(f).splitlines())
Path('standalone.py').write_text('''"""NeuroSage offline browser dashboard. Generated from the accompanying source package.
Three.js r160 and FreeSurfer fsaverage5 pial surfaces via Nilearn.
"""
import gzip
import base64
import streamlit as st
from streamlit.components.v1 import html
st.set_page_config(page_title="NeuroSage",layout="wide")
st.markdown("<style>.stApp{background:#07131e}.block-container{padding:3rem 1rem 0!important}</style>",unsafe_allow_html=True)
# Browser-only CSV analysis. The embedded page contains the public pilot only.
PAGE = (
'''+''.join('    "' + data[i:i+100] + '"\n' for i in range(0,len(data),100))+''')
html(gzip.decompress(base64.b64decode(PAGE)).decode("utf-8"),height=1270,scrolling=True)
'''+licenses+'\n',encoding='utf8')
