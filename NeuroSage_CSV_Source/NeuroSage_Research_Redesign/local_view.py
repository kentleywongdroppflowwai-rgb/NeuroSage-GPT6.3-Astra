import webbrowser
from build import render, ROOT
if not (ROOT/'private.json').exists():
    raise SystemExit('Run python recording.py mindwave_raw_eeg.csv first.')
path=ROOT/'private.html'
path.write_text(render(True),encoding='utf-8')
webbrowser.open(path.as_uri())
