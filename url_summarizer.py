# -*- coding: utf8 -*-

import argparse
import sys
import requests
from bs4 import BeautifulSoup
from text_summarizer import FrequencySummarizer


def extract_article(url):
	headers = {"User-Agent": "nlp-url-summarizer/1.0 (https://github.com/tanishabedwal-wq/nlp_url_summarizer)"}
	r = requests.get(url, headers=headers, timeout=15)
	r.raise_for_status()
	soup = BeautifulSoup(r.content, "html.parser")

	title = ""
	if soup.title and soup.title.string:
		title = soup.title.string.strip()
	h1 = soup.find("h1")
	if h1:
		h1_text = h1.get_text(" ", strip=True)
		if h1_text:
			title = h1_text

	container = soup.find("article") or soup.find("main") or soup
	for tag in container.find_all(["script", "style", "noscript", "nav", "footer", "header", "aside"]):
		tag.decompose()

	paragraphs = [p.get_text(" ", strip=True) for p in container.find_all("p")]
	paragraphs = [p for p in paragraphs if p]
	if not paragraphs and container is not soup:
		for tag in soup.find_all(["script", "style", "noscript", "nav", "footer", "header", "aside"]):
			tag.decompose()
		paragraphs = [p.get_text(" ", strip=True) for p in soup.find_all("p")]
		paragraphs = [p for p in paragraphs if p]

	return title, " ".join(paragraphs)


def getTextFromURL(url):
	_, text = extract_article(url)
	return text


def summarizeURL(url, total_pars):
	url_text = getTextFromURL(url)
	if not url_text.strip():
		return ""

	fs = FrequencySummarizer()
	final_summary = fs.summarize(url_text.replace("\n", " "), total_pars)
	return " ".join(final_summary)


def main():
	parser = argparse.ArgumentParser(description="Summarize an online article from its URL.")
	parser.add_argument("url", nargs="?", help="URL of the article to summarize")
	parser.add_argument("-n", "--sentences", type=int, default=5, help="Number of sentences in the summary (default: 5)")
	args = parser.parse_args()

	if args.sentences < 1:
		parser.error("--sentences must be at least 1")

	url = args.url if args.url else input("Enter an article URL: ").strip()
	if not url:
		print("No URL provided.", file=sys.stderr)
		sys.exit(1)

	try:
		final_summary = summarizeURL(url, args.sentences)
	except requests.RequestException as exc:
		print(f"Failed to fetch URL: {exc}", file=sys.stderr)
		sys.exit(1)

	if not final_summary:
		print("No article text could be extracted from that URL.", file=sys.stderr)
		sys.exit(1)

	print(final_summary)


if __name__ == "__main__":
	main()

