"""Exploratory analysis of one-channel MindWave CSV recordings."""
import math
import numpy as np
import pandas as pd
from scipy.signal import welch


def validate_recording(df, fs):
    if 'raw_eeg' not in df.columns:
        raise ValueError('The CSV must have a column named raw_eeg.')
    values = pd.to_numeric(df['raw_eeg'], errors='coerce').to_numpy(dtype=float)
    if not np.isfinite(values).all():
        raise ValueError('raw_eeg contains missing, non-numeric, or infinite values.')
    if len(values) < 2 * fs:
        raise ValueError('At least 2 seconds of samples are required.')
    return values


def spectral_power(values, fs):
    frequency, psd = welch(values, fs=fs, nperseg=min(len(values), int(4 * fs)), detrend='constant')
    bands = {'Delta (1–4 Hz)': (1, 4), 'Theta (4–8 Hz)': (4, 8), 'Alpha (8–13 Hz)': (8, 13), 'Beta (13–30 Hz)': (13, 30)}
    step = frequency[1] - frequency[0]
    return frequency, psd, {name: float(psd[(frequency >= lo) & (frequency < hi)].sum() * step) for name, (lo, hi) in bands.items()}


def permutation_windows(values, fs, window_seconds=5, m=3, tau=1):
    size = int(fs * window_seconds)
    output = []
    for start in range(0, len(values) - size + 1, size):
        x = values[start:start + size]
        count = size - (m - 1) * tau
        motifs = np.column_stack([x[j * tau:j * tau + count] for j in range(m)])
        sorted_values = np.sort(motifs, axis=1)
        tied = np.any(np.diff(sorted_values, axis=1) == 0, axis=1)
        valid = motifs[~tied]
        pe = float('nan')
        if len(valid):
            patterns = np.argsort(valid, axis=1)
            _, counts = np.unique(patterns, axis=0, return_counts=True)
            probabilities = counts / counts.sum()
            pe = float(-(probabilities * np.log(probabilities)).sum() / math.log(math.factorial(m)))
        output.append({'Window': len(output) + 1, 'Start (s)': start / fs, 'PE': pe, 'Tied motifs (%)': 100 * float(tied.mean()), 'Valid motifs': len(valid)})
    return pd.DataFrame(output, columns=['Window', 'Start (s)', 'PE', 'Tied motifs (%)', 'Valid motifs'])

