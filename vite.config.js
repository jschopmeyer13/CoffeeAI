import { access, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { createEmptyJournal, normalizeJournal } from "./src/lib/journal.js";

function writeJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk;
    });

    req.on("end", () => {
      if (!body.trim()) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON body."));
      }
    });

    req.on("error", (error) => {
      reject(error);
    });
  });
}

async function proxyJsonRequest(req, res, targetUrl, extraHeaders = {}) {
  let body;

  if (req.method !== "GET" && req.method !== "HEAD") {
    body = JSON.stringify(await readJsonBody(req));
  }

  const upstreamResponse = await fetch(targetUrl, {
    method: req.method,
    headers: {
      "Content-Type": "application/json",
      ...extraHeaders,
    },
    body,
  });

  const responseText = await upstreamResponse.text();
  res.statusCode = upstreamResponse.status;
  res.setHeader("Content-Type", upstreamResponse.headers.get("content-type") || "application/json");
  res.end(responseText);
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function resolveJournalPath(env) {
  return path.resolve(process.cwd(), env.ROASTI_DATA_PATH || "./data/roasti-journal.json");
}

async function readJournalFile(filePath) {
  const exists = await fileExists(filePath);

  if (!exists) {
    const journal = createEmptyJournal();
    await writeJournalFile(filePath, journal);

    return {
      source: "empty",
      journal,
    };
  }

  const raw = await readFile(filePath, "utf8");

  try {
    return {
      source: "file",
      journal: normalizeJournal(JSON.parse(raw)),
    };
  } catch {
    throw new Error(`The shared journal file is not valid JSON: ${filePath}`);
  }
}

async function writeJournalFile(filePath, journal) {
  const nextJournal = normalizeJournal(journal);
  const dirPath = path.dirname(filePath);
  const tempPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;

  await mkdir(dirPath, { recursive: true });
  await writeFile(tempPath, `${JSON.stringify(nextJournal, null, 2)}\n`, "utf8");
  await rename(tempPath, filePath);

  return nextJournal;
}

function createJournalMiddleware(env) {
  const journalPath = resolveJournalPath(env);

  return async (req, res, next) => {
    const requestPath = (req.url || "").split("?")[0];

    if (requestPath !== "/api/journal") {
      next();
      return;
    }

    if (req.method === "GET") {
      try {
        await mkdir(path.dirname(journalPath), { recursive: true });
        const { source, journal } = await readJournalFile(journalPath);
        res.setHeader("x-roasti-journal-source", source);
        writeJson(res, 200, journal);
      } catch (error) {
        writeJson(res, 500, {
          error: error instanceof Error ? error.message : "Unable to read the shared journal file.",
        });
      }
      return;
    }

    if (req.method === "PUT") {
      let requestBody;

      try {
        requestBody = await readJsonBody(req);
      } catch (error) {
        writeJson(res, 400, {
          error: error instanceof Error ? error.message : "Invalid journal request body.",
        });
        return;
      }

      try {
        const savedJournal = await writeJournalFile(journalPath, requestBody);
        res.setHeader("x-roasti-journal-source", "file");
        writeJson(res, 200, savedJournal);
      } catch (error) {
        writeJson(res, 500, {
          error: error instanceof Error ? error.message : "Unable to write the shared journal file.",
        });
      }
      return;
    }

    writeJson(res, 405, {
      error: "Method not allowed for /api/journal.",
    });
  };
}

function normalizeHost(value) {
  return String(value || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
}

function parseHostList(value) {
  return String(value || "")
    .split(",")
    .map((entry) => normalizeHost(entry))
    .filter(Boolean);
}

function readOriginHost(req, headerName) {
  const raw = req.headers[headerName];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return "";

  try {
    return normalizeHost(new URL(value).host);
  } catch {
    return normalizeHost(value);
  }
}

function createGeminiMiddleware(env, runtime) {
  const backendBaseUrl = (env.ROASTI_GEMINI_BACKEND_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

  return async (req, res, next) => {
    const requestPath = (req.url || "").split("?")[0];
    const apiKey = env.GEMINI_API_KEY || "";
    const model = env.COFFEE_GRAPH_MODEL || "gemini-2.5-flash";
    const expectedPasscode = (env.ROASTI_SHARED_PASSCODE || "wilma").trim();
    const requestHost = normalizeHost(req.headers.host || "");
    const originHost = readOriginHost(req, "origin");
    const refererHost = readOriginHost(req, "referer");
    const allowedHosts = new Set([
      requestHost,
      normalizeHost(runtime.publicHost),
      "localhost",
      "127.0.0.1",
      ...parseHostList(env.ROASTI_ALLOWED_HOSTS),
    ].filter(Boolean));

    const sendStatus = (statusCode, extra = {}) => {
      writeJson(res, statusCode, {
        enabled: Boolean(apiKey),
        model,
        networkExposed: runtime.networkExposed,
        requiresPasscode: Boolean(expectedPasscode),
        authenticated: false,
        ...extra,
      });
    };

    const hasTrustedOrigin = !originHost || allowedHosts.has(originHost);
    const hasTrustedReferer = !refererHost || allowedHosts.has(refererHost);

    if (req.method === "GET" && requestPath === "/api/gemini/status") {
      if (!hasTrustedOrigin || !hasTrustedReferer) {
        sendStatus(403, {
          error: "Blocked Gemini request from an untrusted origin.",
        });
        return;
      }

      if (expectedPasscode) {
        const providedPasscode = String(req.headers["x-roasti-passcode"] || "");

        if (providedPasscode !== expectedPasscode) {
          sendStatus(401, {
            error: "Gemini passcode required.",
          });
          return;
        }
      }

      try {
        await proxyJsonRequest(
          req,
          res,
          `${backendBaseUrl}${requestPath}`,
          {
            ...(req.headers["x-roasti-passcode"] ? { "x-roasti-passcode": String(req.headers["x-roasti-passcode"]) } : {}),
            ...(req.headers.origin ? { origin: String(req.headers.origin) } : {}),
            ...(req.headers.referer ? { referer: String(req.headers.referer) } : {}),
            "x-roasti-network-exposed": runtime.networkExposed ? "true" : "false",
            ...(runtime.publicHost ? { "x-roasti-public-host": runtime.publicHost } : {}),
          },
        );
      } catch (error) {
        sendStatus(502, {
          enabled: false,
          authenticated: false,
          error: error instanceof Error
            ? `Unable to reach the Roasti FastAPI Gemini backend at ${backendBaseUrl}: ${error.message}`
            : `Unable to reach the Roasti FastAPI Gemini backend at ${backendBaseUrl}.`,
        });
      }
      return;
    }

    if (req.method !== "POST" || !["/api/gemini/generate-content", "/api/gemini/chat"].includes(requestPath)) {
      next();
      return;
    }

    if (!hasTrustedOrigin || !hasTrustedReferer) {
      writeJson(res, 403, {
        error: "Blocked Gemini request from an untrusted origin.",
      });
      return;
    }

    if (expectedPasscode) {
      const providedPasscode = String(req.headers["x-roasti-passcode"] || "");

      if (providedPasscode !== expectedPasscode) {
        writeJson(res, 401, {
          error: "Gemini passcode required.",
          requiresPasscode: true,
          authenticated: false,
        });
        return;
      }
    }

    if (!apiKey) {
      writeJson(res, 503, {
        error: "Missing GEMINI_API_KEY in your server environment.",
      });
      return;
    }

    try {
      await proxyJsonRequest(
        req,
        res,
        `${backendBaseUrl}${requestPath}`,
        {
          ...(req.headers["x-roasti-passcode"] ? { "x-roasti-passcode": String(req.headers["x-roasti-passcode"]) } : {}),
          ...(req.headers.origin ? { origin: String(req.headers.origin) } : {}),
          ...(req.headers.referer ? { referer: String(req.headers.referer) } : {}),
          "x-roasti-network-exposed": runtime.networkExposed ? "true" : "false",
          ...(runtime.publicHost ? { "x-roasti-public-host": runtime.publicHost } : {}),
        },
      );
    } catch (error) {
      writeJson(res, 502, {
        error: error instanceof Error
          ? `Unable to reach the Roasti FastAPI Gemini backend at ${backendBaseUrl}: ${error.message}`
          : `Unable to reach the Roasti FastAPI Gemini backend at ${backendBaseUrl}.`,
      });
    }
  };
}

function geminiProxyPlugin(env) {
  const runtime = {
    networkExposed: false,
    publicHost: "",
  };
  const journalMiddleware = createJournalMiddleware(env);
  const middleware = createGeminiMiddleware(env, runtime);

  return {
    name: "roasti-gemini-proxy",
    configureServer(server) {
      runtime.networkExposed = Boolean(server.config.server.host);
      runtime.publicHost = server.config.server.host === true ? "" : String(server.config.server.host || "");
      server.middlewares.use(journalMiddleware);
      server.middlewares.use(middleware);

      if (env.GEMINI_API_KEY && runtime.networkExposed) {
        server.httpServer?.once("listening", () => {
          console.warn("[Roasti] Gemini is enabled and the Vite server is exposed on your local network.");
          console.warn("[Roasti] Anyone who can reach this app can attempt to use Gemini unless you configure ROASTI_SHARED_PASSCODE.");
        });
      }
    },
    configurePreviewServer(server) {
      runtime.networkExposed = Boolean(server.config.preview.host);
      runtime.publicHost = server.config.preview.host === true ? "" : String(server.config.preview.host || "");
      server.middlewares.use(journalMiddleware);
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [react(), geminiProxyPlugin(env)],
  };
});
