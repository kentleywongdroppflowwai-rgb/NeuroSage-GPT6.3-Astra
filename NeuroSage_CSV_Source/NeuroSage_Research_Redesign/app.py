import os
import streamlit as st
from streamlit.components.v1 import html
from build import render

st.set_page_config(page_title='NeuroSage · EEG lab',layout='wide',initial_sidebar_state='collapsed')
st.markdown('<style>.stApp{background:#07131e}.block-container{padding:1rem!important}header[data-testid="stHeader"]{background:transparent;pointer-events:none}header button{pointer-events:auto}</style>',unsafe_allow_html=True)
html(render(os.getenv('NEUROSAGE_LOCAL')=='1'),height=1270,scrolling=True)
