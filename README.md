# Disease name finder

Paste or upload medical text and see the disease names highlighted. The model is a BiLSTM tagger.

## What to upload

- English medical text, such as a research abstract, an article or a case description.
- Paste it into the box, or upload a .txt file. The limit is 50,000 characters, about 8,000 words.
- PDF and Word files do not work. Copy the text out and paste it.
- Remove patient names and other personal details.

## What you will get

- Your text with each disease name highlighted.
- How many disease names it found.
- A graph of how often each name appears in the open dataset.
- A graph comparing your text with published research abstracts.

It finds names only and does not say whether someone has the disease. It was trained on genetics research, so it can miss names from other areas.

## Run it

```
pip install -r requirements.txt
python app.py
```

Then open http://127.0.0.1:5003

## Files

- `app.py`: the Flask site
- `model.pkl`: the trained network (ONNX format), its preprocessing and the open-dataset numbers used in the charts
- `training/`: scripts that trained the model and built `model.pkl` (these also need torch, pandas, scikit-learn, onnx, pyarrow and seqeval)
- `render.yaml`: settings for Render

Only load a `.pkl` file you trust: opening one can run code.

## Data

[NCBI Disease Corpus](https://huggingface.co/datasets/ncbi/ncbi_disease).

## Medical use

This project is open for anyone to try, but a doctor should have the final say. Its results can be wrong. Do not use them to diagnose or treat anyone; ask a qualified doctor.

## Author

Built by Nikhil Srivastava during a summer internship at IIT Jammu.

- LinkedIn: https://www.linkedin.com/in/nikhil-srivastava-b822a8325
- GitHub: https://github.com/nikhilsri8052-a11y
