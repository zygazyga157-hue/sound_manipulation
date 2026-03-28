const http = require("http");
const https = require("https");
const { URL } = require("url");

const PORT = Number(process.env.PORT || 7070);

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Range, Content-Type, Accept");
  res.setHeader("Access-Control-Expose-Headers", "Content-Length, Content-Range, Accept-Ranges");
}

function handleProxy(req, res) {
  const reqUrl = new URL(req.url, `http://${req.headers.host}`);
  if (req.method === "OPTIONS") {
    setCorsHeaders(res);
    res.writeHead(204);
    res.end();
    return;
  }
  const target = reqUrl.searchParams.get("url");
  if (!target) {
    setCorsHeaders(res);
    res.writeHead(400, { "Content-Type": "text/plain" });
    res.end("Missing url parameter.");
    return;
  }

  let targetUrl;
  try {
    targetUrl = new URL(target);
  } catch (_error) {
    setCorsHeaders(res);
    res.writeHead(400, { "Content-Type": "text/plain" });
    res.end("Invalid url.");
    return;
  }

  const client = targetUrl.protocol === "https:" ? https : http;
  const headers = {};
  if (req.headers.range) {
    headers.range = req.headers.range;
  }

  const proxyReq = client.request(
    targetUrl,
    { method: "GET", headers },
    (proxyRes) => {
      setCorsHeaders(res);
      const passthroughHeaders = [
        "content-type",
        "content-length",
        "content-range",
        "accept-ranges",
        "cache-control",
      ];
      passthroughHeaders.forEach((name) => {
        const value = proxyRes.headers[name];
        if (value !== undefined) {
          res.setHeader(name, value);
        }
      });
      res.writeHead(proxyRes.statusCode || 502);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on("error", (error) => {
    setCorsHeaders(res);
    res.writeHead(502, { "Content-Type": "text/plain" });
    res.end(`Proxy error: ${error.message}`);
  });

  proxyReq.end();
}

const server = http.createServer((req, res) => {
  if (req.url && req.url.startsWith("/proxy")) {
    handleProxy(req, res);
    return;
  }

  setCorsHeaders(res);
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("CORS proxy running. Use /proxy?url=https://example.com/audio.mp3");
});

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`CORS proxy listening on http://localhost:${PORT}`);
});
