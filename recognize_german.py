"""Transcribe a short mono PCM take locally with the installed German model."""

import json
import os
from pathlib import Path
import sys

ROOT = Path(os.environ.get('DEUTSCHWEG_CONTENT_DIR', Path(__file__).resolve().parent))
sys.path.insert(0, str(ROOT / ".narration-deps"))

from vosk import KaldiRecognizer, Model, SetLogLevel

SetLogLevel(-1)
recognizer = KaldiRecognizer(Model(str(ROOT / "narration-models" / "vosk-model-small-de-0.15")), 16000)
recognizer.SetWords(True)
words = []
for block in iter(lambda: sys.stdin.buffer.read(8000), b""):
    if recognizer.AcceptWaveform(block):
        words.extend(json.loads(recognizer.Result()).get("result", []))
words.extend(json.loads(recognizer.FinalResult()).get("result", []))
print(json.dumps({"text": " ".join(word["word"] for word in words),
                  "words": words}, ensure_ascii=True))
