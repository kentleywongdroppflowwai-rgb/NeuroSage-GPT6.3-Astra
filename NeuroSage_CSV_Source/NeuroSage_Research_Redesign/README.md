# Browser CSV edition

Open MindWave and select a 512 Hz CSV or drop it onto the outlined box. Minimum five seconds. The browser reads the file locally. Keep recordings out of GitHub. The existing command-line importer is optional. Run python build.py for standalone HTML or python package_app.py to generate standalone.py, a self-contained Streamlit entry point you can rename to app.py. The modular app.py in this source archive uses the supporting files. Use either the full folder or the generated single file.

# NeuroSage • Signal atlas

Research only. No diagnosis, thought decoding, personalized mental-state assessment or clinical decisions. The public build includes the real 65-person pilot. No model weights, raw recordings, synthetic scores or 24-person test outcomes ship with it.

## Publish the dashboard

In the updated-neurosage repository, upload the contents of this folder into the existing NeuroSage_Research_Redesign directory on a new branch. Keep app.py and requirements.txt side by side. Use NeuroSage_Research_Redesign/app.py as the Streamlit entry point. Review the branch before merging. The older brain_view.html and pilot_summary.json are unused. Do not set NEUROSAGE_LOCAL on a public server.

For local use, open PowerShell in this extracted directory on Python 3.12.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m streamlit run app.py
```

For the public standalone page, run `python build.py` and open NeuroSage.html. The scripts, template and charts are embedded. The browser needs WebGL for 3D. Arrow keys rotate, +/− zoom and Reset restores orientation. The site grid works without WebGL. The surface highlight is approximate anatomy. Opacity is a visual heuristic, never a probability.

## Private MindWave report

Use an extracted local copy outside your GitHub checkout. Adjust the path below. No CSV is transmitted to the website. A local copy of the signal envelope and analysis stays in private.json and private.html until removed. Never publish these files.

```powershell
.\.venv\Scripts\python.exe recording.py "$HOME\OneDrive\Desktop\mindwave_raw_eeg.csv" 512
.\.venv\Scripts\python.exe local_view.py
```

## Architecture

- app.py and build.py serve the same offline HTML. Streamlit has no PyTorch dependency.
- index.html, style.css and dashboard.js implement keyboard-accessible navigation, metrics, intervals and explanatory text.
- brain.js, three.js and cortex.json render the cortical surface and 19 approximate sensor positions.
- recording.py and mindwave_analysis.py read a local raw_eeg column, compute Welch power, normalized PE and heuristic quality flags. No mental state is inferred.
- pilot.py rebuilds pilot.json from the original features.csv. Reproduce with `python pilot.py path/to/features.csv` after installing the research dependencies.
- research.py prepares masked inputs, freezes the Meta encoder and fits downstream estimators. Only evaluation.json is needed to light up the held-out results. Never commit the cache or private files.
- test_lab.py and verify.cjs exercise the pipeline and geometry independently.

## Offline research scaffold

Use a separate Python 3.12 environment with Git, PyTorch and adequate RAM. The model downloads from Hugging Face on first use. The checkpoint is for noncommercial research under CC BY-NC 4.0. Review Meta's current usage terms. Record the model snapshot revision and freeze the environment before a formal run. This scaffold pins the GitHub code, not the downloaded weights.

```powershell
python -m venv .research
.\.research\Scripts\python.exe -m pip install -r research-requirements.txt
.\.research\Scripts\python.exe -m unittest -v
$dataset = Read-Host "Path to the folder containing participants.tsv and derivatives"
.\.research\Scripts\python.exe research.py prepare "$dataset"
.\.research\Scripts\python.exe research.py evaluate "$dataset"
python build.py
```

The input must have all 88 complete derivatives/sub-XXX/eeg/sub-XXX_task-eyesclosed_eeg.set files. The split manifest is in neurosage_cache/split.json. This is a new stratified 40/24/24 proposal. If you already locked a different test cohort, replace split() with that approved manifest before preparing the cache. The pilot previously used overlapping people. These are downstream holdouts only. Pretraining overlap has not been ruled out. Never select hyperparameters on the final 24.

Preparation expects 500 Hz, the standard montage and 192 continuous seconds per person. It builds 12 consecutive context/future pairs and 4 masks per participant (4,224 forward passes). It resumes completed subjects. Start a fresh cache after any change to inputs, model, code or split. Inspect preprocessing logs and check the reference, units, montage and positions on a pilot subject first. Template coordinates are a proxy. No headset transfer has been validated. Preprocessed derivatives can contain information from other electrodes or times through prior filtering, rereferencing or ICA. A prospective causal claim requires a new raw-data experiment. QC across all sensors and future samples defines a retrospective complete-case comparison, unsuitable for real-time selection.

The official base EEG processor handles the 0.1–75 Hz passband, 50/60 Hz notches, 200 Hz resampling, robust scaling and ±20 clipping. It processes isolated 8 s contexts to prevent feeding future samples to the encoder. Check boundary effects, especially at 0.1 Hz. The official position extractor supplies MNI305 coordinates in metres. Each mask removes channels before preprocessing. The code validates dimensions, gross coordinate scale and finite values, but cannot certify registration. Token averaging is a deliberately simple baseline. Spatial heads predict concurrent relative alpha, not missing voltage traces. Ridge uses fixed alpha 100. The 19-channel row has no missing targets. Per-site R² is averaged across people. Negative R² is retained. Glow strength is max(0,min(1,R²))/(1+upper−lower), a display rule for group evidence. Intervals do not give individual prediction coverage.

The temporal head predicts whether the next 8 seconds of Fp1 relative alpha exceed the fit-set median. Logistic regression uses C=0.01 with a separate Platt calibration cohort. Examine calibration empirically before interpreting probabilities. The chart reports the first three eligible pairs per person. Brier scores cover every retained pair with equal weight per person. No stimulus labels or thought labels are available. This is an experimental scaffold, not a completed validation.

## Sources and attribution

- Banville et al. (2026), [Universal Brain Model](https://github.com/facebookresearch/universal-brain), [paper](https://github.com/facebookresearch/universal-brain/blob/main/paper/universal_brain_model.pdf), [model card](https://huggingface.co/facebook/universal-brain-base). Independent project. No endorsement.
- [OpenNeuro ds004504](https://github.com/OpenNeuroDatasets/ds004504), Miltiadous et al., eyes-closed EEG. Pilot numbers from supplied features and metrics.
- [Nilearn fsaverage5 pial surfaces](https://github.com/nilearn/nilearn/tree/main/nilearn/datasets/data/fsaverage5), FreeSurfer average cortical template, converted from GIFTI to rounded JSON. See NILEARN_LICENSE.txt. No participant anatomy.
- [Three.js r160](https://github.com/mrdoob/three.js/tree/r160) bundled under THREE_LICENSE.txt. Hugging Face is linked using its emoji wordmark.
