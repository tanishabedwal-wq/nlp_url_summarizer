# "TL;DR" for online articles
### Text summarizer for online articles using web crawling and NLP (written in Python 3.x)

## Getting started
### 1. Install dependencies
```bash
pip install -r requirements.txt
```

### 2. Download required NLTK data
```bash
python -c "import nltk; nltk.download('stopwords'); nltk.download('punkt_tab')"
```

### 3. Run the web app (recommended)
```bash
python app.py
```
Then open `http://127.0.0.1:5000` in your browser.

### Or run from the command line
Pass any article URL directly:
```bash
python url_summarizer.py "https://en.wikipedia.org/wiki/Natural_language_processing"
```

Choose the number of sentences with `-n` (default is `5`):
```bash
python url_summarizer.py "https://en.wikipedia.org/wiki/Natural_language_processing" -n 3
```

Or run it with no URL to be prompted interactively:
```bash
python url_summarizer.py
```
