# PriceLens AI

A Persian RTL dashboard for checking a Digikala product. It starts empty. Paste a product URL to load the price, seller offers, original buyer reviews, and available price history.

## Run locally

Requires Node.js 22 or newer.

```sh
npm start
```

Open [localhost](http://localhost). The app listens on port 80 by default. Set `PORT` to use another port, for example `PORT=5555 npm start`. On Linux, a non-root user cannot open port 80.

```sh
npm test
```

## Run with Docker

```sh
docker build -t pricelens-ai .
docker run --rm -p 80:80 -e api_key -e api_endpoint -e api_model pricelens-ai
```

Open [localhost](http://localhost). Export `api_key`, `api_endpoint` and `api_model` in your shell first. `-e name` with no value copies each one from your shell into the container, so the key never appears in the command or in the image. Leave the `-e` options out to run without AI.

## Enable AI (ArvanCloud, OpenAI-compatible)

Export `api_key`, `api_endpoint` and `api_model` in your shell, or copy `.env.example` to `.env` in the project root. Exported values take priority over `.env`. Set `api_key` (an ArvanCloud key in `apikey <key>` form, or a plain key sent as `Bearer`), `api_endpoint` (the OpenAI-compatible base URL, ending before `/chat/completions`), and `api_model`. `.env` is excluded from Git. Product lookup, reviews, and history work without the key.

The AI receives the product title, current price, your question, and up to 100 of the most helpful review texts (the first 5 review pages). Each response is based on that sample. The AI route uses the deployment owner's API quota.

## Deploy on Replit

Import the project and run it using the included `.replit` configuration. It sets `PORT=5555` for the Node server and maps that port to the public deployment. Set `api_key`, `api_endpoint`, and `api_model` as Replit secrets to enable AI there.

## Digikala data

Product details, reviews, and chart history use JSON endpoints on `api.digikala.com`. Offer prices and chart values are displayed in tomans. Shipping fees are outside the comparison. External marketplace offers require a verified match and are outside the current integration.

Digikala can restrict access to its chart endpoint. When history is unavailable, the dashboard shows the service status and displays the prices observed during product lookups in the current browser. Those observations start with the first lookup and track the default seller variant separately. The review controls support the first 100 pages when Digikala returns that many.
