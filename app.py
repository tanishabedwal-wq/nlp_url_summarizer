from urllib.parse import urlparse

import requests
from flask import Flask, jsonify, render_template, request

from text_summarizer import FrequencySummarizer
from url_summarizer import extract_article

app = Flask(__name__)

MIN_SENTENCES = 1
MAX_SENTENCES = 15
DEFAULT_SENTENCES = 5
AVG_WORDS_PER_MINUTE = 220


def is_valid_http_url(url):
    parsed = urlparse(url)
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/summarize", methods=["POST"])
def api_summarize():
    payload = request.get_json(silent=True) or {}
    raw_url = str(payload.get("url", "")).strip()
    if not raw_url:
        return jsonify({"error": "Please enter an article URL."}), 400

    if "://" not in raw_url:
        raw_url = "https://" + raw_url

    if not is_valid_http_url(raw_url):
        return jsonify({"error": "Please enter a valid http:// or https:// URL."}), 400

    try:
        sentences = int(payload.get("sentences", DEFAULT_SENTENCES))
    except (TypeError, ValueError):
        return jsonify({"error": "Sentence count must be a whole number."}), 400

    sentences = max(MIN_SENTENCES, min(MAX_SENTENCES, sentences))

    try:
        title, article_text = extract_article(raw_url)
    except requests.Timeout:
        return jsonify({"error": "The site took too long to respond. Please try another URL."}), 504
    except requests.HTTPError as exc:
        status = exc.response.status_code if exc.response is not None else "error"
        return jsonify({"error": f"Could not access that page (HTTP {status})."}), 502
    except requests.RequestException:
        return jsonify({"error": "Could not reach that URL. Check the link and try again."}), 502

    cleaned_text = article_text.replace("\n", " ").strip()
    if not cleaned_text:
        return jsonify({"error": "No readable article text was found on that page."}), 422

    summarizer = FrequencySummarizer()
    summary_sentences = summarizer.summarize(cleaned_text, sentences)
    if not summary_sentences:
        return jsonify({"error": "Could not generate a summary from that page."}), 422

    summary_text = " ".join(summary_sentences)
    original_words = len(cleaned_text.split())
    summary_words = len(summary_text.split())
    reduction_pct = 0
    if original_words > 0:
        reduction_pct = max(0, round((1 - summary_words / original_words) * 100))
    saved_words = max(0, original_words - summary_words)
    read_time_saved_min = round(saved_words / AVG_WORDS_PER_MINUTE, 1)

    return jsonify(
        {
            "title": title or urlparse(raw_url).netloc,
            "url": raw_url,
            "domain": urlparse(raw_url).netloc,
            "summary": summary_sentences,
            "summary_text": summary_text,
            "original_words": original_words,
            "summary_words": summary_words,
            "reduction_pct": reduction_pct,
            "read_time_saved_min": read_time_saved_min,
        }
    )


if __name__ == "__main__":
    app.run(debug=False, host="127.0.0.1", port=5000)
