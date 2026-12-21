import pickle, re
from collections import Counter
from pathlib import Path

import numpy as np
import onnxruntime as ort
from flask import Flask, jsonify, render_template, request

ROOT = Path(__file__).parent
M = pickle.loads((ROOT / "model.pkl").read_bytes())
opts = ort.SessionOptions()
opts.intra_op_num_threads = 1
net = ort.InferenceSession(M["onnx"], opts, providers=["CPUExecutionProvider"])
SAMPLE = (ROOT / "static" / "sample.txt").read_text()

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 2 * 1024 * 1024
TOKEN = re.compile(r"[^\W_]+|[^\w\s]|_")
BREAK = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9])|\n+")


def fail(message, code=400):
    return jsonify(error=message), code


@app.errorhandler(413)
def too_big(_):
    return fail("That file is larger than 2 MB.", 413)


def sentences(text):
    start = 0
    for b in BREAK.finditer(text):
        yield start, b.start()
        start = b.end()
    yield start, len(text)


def find(text):
    """Return the token count and the (start, end) span of each disease mention."""
    spans, words = [], 0
    for a, b in sentences(text):
        toks = [(m.start(), m.end()) for m in TOKEN.finditer(text, a, b)]
        words += sum(text[s].isalnum() for s, _ in toks)
        for i in range(0, len(toks), 400):
            part = toks[i:i + 400]
            ids = np.array([[M["vocab"].get(text[s:e].lower(), 1) for s, e in part]], np.int64)
            tags = net.run(None, {"tokens": ids})[0][0, :, 1:].argmax(1)   # 0 = O, 1 = B, 2 = I
            open_ = False
            for (s, e), t in zip(part, tags):
                if t == 2 and open_:
                    spans[-1][1] = e
                elif t:
                    spans.append([s, e])
                open_ = t > 0
    return words, spans


@app.get("/")
def index():
    return render_template("index.html", **M["metrics"])


@app.get("/health")
def health():
    return "ok"


@app.post("/api/predict")
def predict():
    f = request.files.get("file")
    if request.form.get("sample"):
        text = SAMPLE
    elif f and f.filename:
        try:
            text = f.read().decode("utf-8-sig")
        except UnicodeDecodeError:
            return fail("That file is not plain text. Save it as .txt and try again.")
    else:
        text = request.form.get("text", "")
    text = text.strip()
    if not text:
        return fail("Paste some text or choose a file first.")
    if len(text) > 50_000:
        return fail("That text is longer than 50,000 characters. Try a shorter section.")

    words, spans = find(text)
    if not words:
        return fail("No words were found in that text.")
    parts, at = [], 0
    for s, e in spans:
        parts += [[text[at:s], False], [text[s:e], True]]
        at = e
    parts.append([text[at:], False])
    names = Counter(" ".join(TOKEN.findall(text[s:e])).lower() for s, e in spans)
    shown = {" ".join(TOKEN.findall(text[s:e])).lower(): " ".join(text[s:e].split()) for s, e in reversed(spans)}
    return jsonify(
        words=words, mentions=len(spans), parts=parts, rate=len(spans) / words * 100, hist=M["hist"],
        found=[[shown[k], c, M["known"].get(k, 0)] for k, c in names.most_common()],
    )


if __name__ == "__main__":
    app.run(port=5003)
