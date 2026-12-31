// relay/http.ts
var HTTP_MAX_HEADER_BYTES = 64 * 1024;
var MAX_CHUNK_LINE = 4096;
var NO_BODY_STATUS = /* @__PURE__ */ new Set([204, 205, 304]);
var SKIP_REQUEST = /* @__PURE__ */ new Set(["connection", "keep-alive", "proxy-connection", "transfer-encoding", "content-length", "upgrade", "te", "trailer"]);
var SKIP_RESPONSE = /* @__PURE__ */ new Set(["connection", "keep-alive", "proxy-connection", "transfer-encoding", "trailer", "upgrade"]);
var TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
var REASON = /^[\t\x20-\x7e\x80-\xff]*$/;
var EMPTY = new Uint8Array(0);
var noop = () => {
};
var malformed = (what) => new TypeError(`fetchOver: malformed response: ${what}`);
function latin1(b) {
  let s = "";
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return s;
}
function latin1Bytes(s) {
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}
function concat(a, b) {
  const out = new Uint8Array(a.length + b.length);
  out.set(a);
  out.set(b, a.length);
  return out;
}
var Input = class {
  #reader;
  #buf = EMPTY;
  eof = false;
  /** Bytes consumed by readLine(). */
  lineBytes = 0;
  constructor(reader) {
    this.#reader = reader;
  }
  get buffered() {
    return this.#buf.length;
  }
  /** Read one more chunk from the connection; false at EOF. */
  async more() {
    while (!this.eof) {
      const { done, value } = await this.#reader.read();
      if (done) {
        this.eof = true;
        break;
      }
      if (!value.length) continue;
      this.#buf = this.#buf.length ? concat(this.#buf, value) : value;
      return true;
    }
    return false;
  }
  /** Up to n buffered bytes. */
  take(n) {
    const b = this.#buf;
    if (n >= b.length) {
      this.#buf = EMPTY;
      return b;
    }
    this.#buf = b.subarray(n);
    return b.subarray(0, n);
  }
  /** The next line without its LF or CRLF, or null at EOF; throws past `max` bytes. */
  async readLine(max) {
    let from = 0;
    for (; ; ) {
      const i = this.#buf.indexOf(10, from);
      if (i > max || i < 0 && this.#buf.length > max) throw new TypeError(`fetchOver: response header block over ${HTTP_MAX_HEADER_BYTES} bytes, or a line too long`);
      if (i >= 0) {
        const line = this.take(i + 1);
        this.lineBytes += line.length;
        const end = line.length >= 2 && line[line.length - 2] === 13 ? line.length - 2 : line.length - 1;
        return latin1(line.subarray(0, end));
      }
      from = this.#buf.length;
      if (!await this.more()) return null;
    }
  }
};
async function readHead(input) {
  const left = () => HTTP_MAX_HEADER_BYTES - input.lineBytes;
  let line = await input.readLine(left());
  while (line === "") line = await input.readLine(left());
  if (line === null) throw new TypeError("fetchOver: the connection closed before a response");
  const m = /^HTTP\/1\.[01] ([1-9]\d\d)(?: (.*))?$/.exec(line);
  if (!m) throw malformed(`status line ${JSON.stringify(line.slice(0, 80))}`);
  const status = Number(m[1]);
  const reason = m[2] ?? "";
  const head = { status, statusText: REASON.test(reason) ? reason : "", headers: [] };
  for (; ; ) {
    line = await input.readLine(left());
    if (line === null) throw new TypeError("fetchOver: the connection closed inside the response headers");
    if (line === "") return head;
    const colon = line.indexOf(":");
    const name = colon > 0 ? line.slice(0, colon) : "";
    if (!TOKEN.test(name)) throw malformed(`header line ${JSON.stringify(line.slice(0, 80))}`);
    head.headers.push([name.toLowerCase(), line.slice(colon + 1).replace(/^[\t ]+|[\t ]+$/g, "")]);
  }
}
function knownLength(body) {
  return typeof body === "string" || body instanceof ArrayBuffer || ArrayBuffer.isView(body) || body instanceof URLSearchParams || typeof Blob !== "undefined" && body instanceof Blob || typeof FormData !== "undefined" && body instanceof FormData;
}
function framing(method, status, headers) {
  if (method === "HEAD" || NO_BODY_STATUS.has(status)) return { kind: "none" };
  const te = headers.filter(([n]) => n === "transfer-encoding").map(([, v]) => v).join(",");
  if (te) {
    const codings = te.split(",").map((c) => c.trim().toLowerCase()).filter(Boolean);
    return codings[codings.length - 1] === "chunked" ? { kind: "chunked" } : { kind: "eof" };
  }
  const cl = headers.filter(([n]) => n === "content-length").flatMap(([, v]) => v.split(",").map((x) => x.trim()));
  if (cl.length) {
    if (!cl.every((v) => /^\d{1,15}$/.test(v) && v === cl[0])) throw malformed(`Content-Length ${JSON.stringify(cl.join(", "))}`);
    return { kind: "length", length: Number(cl[0]) };
  }
  return { kind: "eof" };
}
function signalReason(signal) {
  return signal.reason ?? new DOMException("This operation was aborted", "AbortError");
}
async function fetchOver(connect, input, init) {
  const streaming = init?.body != null && !knownLength(init.body);
  const req = new Request(input, streaming && !("duplex" in init) ? { ...init, duplex: "half" } : init);
  const url = new URL(req.url);
  if (url.protocol !== "http:") throw new TypeError(`fetchOver: only http: URLs are supported, not ${url.protocol}`);
  const port = url.port ? Number(url.port) : 80;
  const method = req.method;
  const signal = req.signal;
  if (signal.aborted) throw signalReason(signal);
  let bodyBytes = null;
  let bodyStream = null;
  if (req.body) {
    if (streaming) bodyStream = req.body;
    else bodyBytes = new Uint8Array(await req.arrayBuffer());
  }
  let head = `${method} ${url.pathname}${url.search} HTTP/1.1\r
Host: ${req.headers.get("host") ?? url.host}\r
`;
  for (const [name, value] of req.headers) {
    if (name === "host" || SKIP_REQUEST.has(name)) continue;
    head += `${name}: ${value}\r
`;
  }
  if (!req.headers.has("accept-encoding")) head += "Accept-Encoding: identity\r\n";
  if (bodyStream) head += "Transfer-Encoding: chunked\r\n";
  else if (bodyBytes) head += `Content-Length: ${bodyBytes.length}\r
`;
  else if (method === "POST" || method === "PUT" || method === "PATCH") head += "Content-Length: 0\r\n";
  head += "Connection: close\r\n\r\n";
  const headBytes = latin1Bytes(head);
  if (signal.aborted) throw signalReason(signal);
  let onConnectAbort = noop;
  const aborted = new Promise((_, reject) => {
    onConnectAbort = () => reject(signalReason(signal));
    signal.addEventListener("abort", onConnectAbort, { once: true });
  });
  const pending = connect(port, { signal });
  let duplex;
  try {
    duplex = await Promise.race([pending, aborted]);
  } catch (e) {
    pending.then((d) => {
      d.writable.abort(e).catch(noop);
      d.readable.cancel(e).catch(noop);
    }, noop);
    throw e;
  } finally {
    signal.removeEventListener("abort", onConnectAbort);
  }
  const writer = duplex.writable.getWriter();
  const reader = duplex.readable.getReader();
  const conn = new Input(reader);
  let failure;
  let finished = false;
  let uploadDone = false;
  let source;
  let failBody = noop;
  const finish = (error) => {
    if (finished) return;
    finished = true;
    signal.removeEventListener("abort", onAbort);
    source?.cancel(error).catch(noop);
    if (error === void 0 && uploadDone) writer.close().catch(noop);
    else writer.abort(error).catch(noop);
    reader.cancel(error).catch(noop);
  };
  const fail = (e) => {
    if (finished) return;
    failure ??= e;
    failBody(e);
    finish(e);
  };
  const onAbort = () => fail(signalReason(signal));
  signal.addEventListener("abort", onAbort, { once: true });
  void (async () => {
    try {
      if (bodyBytes && bodyBytes.length <= 65536) await writer.write(concat(headBytes, bodyBytes));
      else {
        await writer.write(headBytes);
        if (bodyBytes) await writer.write(bodyBytes);
      }
      if (bodyStream) {
        source = bodyStream.getReader();
        if (finished) source.cancel(failure).catch(noop);
        for (; ; ) {
          let r;
          try {
            r = await source.read();
          } catch (e) {
            fail(e);
            return;
          }
          if (r.done) break;
          if (!r.value.length) continue;
          const size = latin1Bytes(`${r.value.length.toString(16)}\r
`);
          const frame2 = new Uint8Array(size.length + r.value.length + 2);
          frame2.set(size);
          frame2.set(r.value, size.length);
          frame2.set([13, 10], frame2.length - 2);
          await writer.write(frame2);
        }
        await writer.write(latin1Bytes("0\r\n\r\n"));
      }
      uploadDone = true;
    } catch {
    }
  })();
  let res;
  let body;
  try {
    for (; ; ) {
      res = await readHead(conn);
      if (res.status === 101) throw new TypeError("fetchOver: 101 Switching Protocols (an upgrade) is not supported");
      if (res.status >= 200) break;
    }
    if (res.status > 599) throw malformed(`status ${res.status}`);
    body = framing(method, res.status, res.headers);
  } catch (e) {
    fail(e);
    throw failure;
  }
  if (finished) throw failure;
  const headers = new Headers();
  const connectionTokens = new Set(res.headers.filter(([n]) => n === "connection").flatMap(([, v]) => v.split(",").map((t) => t.trim().toLowerCase())));
  try {
    for (const [name, value] of res.headers) {
      if (SKIP_RESPONSE.has(name) || connectionTokens.has(name)) continue;
      if (name === "content-length" && body.kind !== "length") continue;
      headers.append(name, value);
    }
  } catch {
    const e = malformed("a header value Headers does not accept");
    fail(e);
    throw e;
  }
  if (body.kind === "none") {
    finish();
    return new Response(null, { status: res.status, statusText: res.statusText, headers });
  }
  let left = body.kind === "length" ? body.length : 0;
  let chunkState = "size";
  let controller;
  const truncated = () => new TypeError("fetchOver: the connection closed before the end of the response body");
  const done = () => {
    finish();
    try {
      controller.close();
    } catch {
    }
  };
  const pull = async () => {
    for (; ; ) {
      if (finished) return;
      switch (body.kind) {
        case "eof":
          if (!conn.buffered && !await conn.more()) return done();
          return controller.enqueue(conn.take(Infinity));
        case "length":
          if (!left) return done();
          if (!conn.buffered && !await conn.more()) throw truncated();
          {
            const piece = conn.take(left);
            left -= piece.length;
            controller.enqueue(piece);
          }
          if (!left) done();
          return;
        case "chunked":
          if (chunkState === "size") {
            const line = await conn.readLine(MAX_CHUNK_LINE);
            if (line === null) throw truncated();
            const m = /^([0-9a-fA-F]{1,13})[\t ]*(?:;.*)?$/.exec(line);
            if (!m) throw malformed(`chunk size line ${JSON.stringify(line.slice(0, 80))}`);
            left = parseInt(m[1], 16);
            chunkState = left ? "data" : "trailers";
            continue;
          }
          if (chunkState === "data") {
            if (!conn.buffered && !await conn.more()) throw truncated();
            const piece = conn.take(left);
            left -= piece.length;
            if (!left) chunkState = "crlf";
            return controller.enqueue(piece);
          }
          if (chunkState === "crlf") {
            const line = await conn.readLine(2);
            if (line === null) throw truncated();
            if (line !== "") throw malformed("no CRLF after a chunk");
            chunkState = "size";
            continue;
          }
          {
            const line = await conn.readLine(HTTP_MAX_HEADER_BYTES);
            if (line === null || line === "") return done();
            continue;
          }
      }
    }
  };
  const stream = new ReadableStream({
    start: (c) => {
      controller = c;
      failBody = (e) => {
        try {
          c.error(e);
        } catch {
        }
      };
    },
    pull: async () => {
      try {
        await pull();
      } catch (e) {
        fail(e);
      }
    },
    cancel: (reason) => {
      failBody = noop;
      finish(reason ?? new DOMException("The response body was cancelled", "AbortError"));
    }
  }, { highWaterMark: 0 });
  return new Response(stream, { status: res.status, statusText: res.statusText, headers });
}

// relay/ws.ts
var GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
var SKIP_REQUEST2 = /* @__PURE__ */ new Set([
  "host",
  "connection",
  "upgrade",
  "content-length",
  "transfer-encoding",
  "keep-alive",
  "te",
  "sec-websocket-key",
  "sec-websocket-version",
  "sec-websocket-protocol",
  "sec-websocket-extensions",
  "sec-websocket-accept"
]);
var TOKEN2 = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
var OP_CONT = 0;
var OP_TEXT = 1;
var OP_BINARY = 2;
var OP_CLOSE = 8;
var OP_PING = 9;
var OP_PONG = 10;
var enc = new TextEncoder();
var noop2 = () => {
};
var b64 = (b) => btoa(String.fromCharCode(...b));
var sendableCloseCode = (code) => code === 1e3 || code >= 3e3 && code <= 4999;
var receivableCloseCode = (code) => code >= 1e3 && code <= 1014 && code !== 1004 && code !== 1005 && code !== 1006 || code >= 3e3 && code <= 4999;
var WebSocketHandshakeError = class extends Error {
  /** The response's status, or 0 if there was none. */
  status;
  constructor(message, status = 0) {
    super(message);
    this.name = "WebSocketHandshakeError";
    this.status = status;
  }
};
var Fail = class extends Error {
  code;
  constructor(code, message) {
    super(message);
    this.code = code;
  }
};
function frame(op, payload) {
  const n = payload.length;
  const ext = n < 126 ? 0 : n < 65536 ? 2 : 8;
  const out = new Uint8Array(2 + ext + 4 + n);
  out[0] = 128 | op;
  if (ext === 0) out[1] = 128 | n;
  else if (ext === 2) {
    out[1] = 128 | 126;
    out[2] = n >> 8;
    out[3] = n & 255;
  } else {
    out[1] = 128 | 127;
    const v = new DataView(out.buffer);
    v.setUint32(2, Math.floor(n / 2 ** 32));
    v.setUint32(6, n >>> 0);
  }
  const key = out.subarray(2 + ext, 6 + ext);
  crypto.getRandomValues(key);
  const p = 6 + ext;
  for (let i = 0; i < n; i++) out[p + i] = payload[i] ^ key[i & 3];
  return out;
}
function closePayload(code, reason) {
  if (code === void 0) return new Uint8Array(0);
  const r = enc.encode(reason);
  const out = new Uint8Array(2 + r.length);
  out[0] = code >> 8;
  out[1] = code & 255;
  out.set(r, 2);
  return out;
}
async function websocketOver(connect, input, opts = {}) {
  const url = new URL(input);
  if (url.protocol !== "ws:" && url.protocol !== "http:") throw new TypeError(`websocketOver: only ws: and http: URLs are supported, not ${url.protocol}`);
  if (url.hash) url.hash = "";
  const port = url.port ? Number(url.port) : 80;
  const protocols = opts.protocols === void 0 ? [] : typeof opts.protocols === "string" ? [opts.protocols] : [...opts.protocols];
  for (const p of protocols) if (!TOKEN2.test(p)) throw new SyntaxError(`websocketOver: invalid subprotocol ${JSON.stringify(p)}`);
  if (new Set(protocols).size !== protocols.length) throw new SyntaxError("websocketOver: a subprotocol is offered twice");
  const maxMessage = opts.maxMessage ?? 64 * 1024 * 1024;
  const closeTimeout = opts.closeTimeout ?? 5e3;
  const signal = opts.signal;
  signal?.throwIfAborted();
  const keyBytes = crypto.getRandomValues(new Uint8Array(16));
  const key = b64(keyBytes);
  let head = `GET ${url.pathname}${url.search} HTTP/1.1\r
Host: ${url.host}\r
Upgrade: websocket\r
Connection: Upgrade\r
Sec-WebSocket-Key: ${key}\r
Sec-WebSocket-Version: 13\r
`;
  if (protocols.length) head += `Sec-WebSocket-Protocol: ${protocols.join(", ")}\r
`;
  for (const [name, value] of new Headers(opts.headers)) if (!SKIP_REQUEST2.has(name)) head += `${name}: ${value}\r
`;
  head += "\r\n";
  const expected = b64(new Uint8Array(await crypto.subtle.digest("SHA-1", enc.encode(key + GUID))));
  const duplex = await connect(port, { signal });
  const writer = duplex.writable.getWriter();
  const reader = duplex.readable.getReader();
  const input$ = new Input(reader);
  const drop = (e) => {
    writer.abort(e).catch(noop2);
    reader.cancel(e).catch(noop2);
  };
  const onAbort = () => drop(signal.reason);
  signal?.addEventListener("abort", onAbort, { once: true });
  let protocol = "";
  try {
    await writer.write(latin1Bytes(head));
    const res = await readHead(input$).catch((e) => {
      throw new WebSocketHandshakeError(`websocketOver: ${e.message.replace(/^fetchOver: /, "")}`);
    });
    signal?.throwIfAborted();
    const get = (n) => res.headers.filter(([k]) => k === n).map(([, v]) => v);
    const tokens = (n) => get(n).flatMap((v) => v.split(",")).map((t) => t.trim().toLowerCase()).filter(Boolean);
    if (res.status !== 101) throw new WebSocketHandshakeError(`websocketOver: the server answered ${res.status} ${res.statusText}`.trimEnd() + " instead of switching to WebSocket", res.status);
    if (!tokens("upgrade").includes("websocket")) throw new WebSocketHandshakeError("websocketOver: the 101 response has no Upgrade: websocket", 101);
    if (!tokens("connection").includes("upgrade")) throw new WebSocketHandshakeError("websocketOver: the 101 response has no Connection: upgrade", 101);
    if (get("sec-websocket-accept").join(",") !== expected) throw new WebSocketHandshakeError("websocketOver: wrong Sec-WebSocket-Accept", 101);
    if (tokens("sec-websocket-extensions").length) throw new WebSocketHandshakeError("websocketOver: the server picked an extension that was not offered", 101);
    const picked = get("sec-websocket-protocol").map((v) => v.trim());
    if (picked.length > 1 || picked.length === 1 && !protocols.includes(picked[0])) throw new WebSocketHandshakeError(`websocketOver: the server picked a subprotocol that was not offered (${picked.join(", ")})`, 101);
    protocol = picked[0] ?? "";
  } catch (e) {
    drop(e);
    throw signal?.aborted ? signal.reason : e;
  } finally {
    signal?.removeEventListener("abort", onAbort);
  }
  let state = "open";
  let resolveClosed;
  const closed = new Promise((r) => {
    resolveClosed = r;
  });
  let closeTimer;
  let ctrl = null;
  let reading = null;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const write = (op, payload) => writer.write(frame(op, payload));
  const finish = (c, clean) => {
    if (state === "closed") return;
    state = "closed";
    clearTimeout(closeTimer);
    if (clean) writer.close().catch(noop2);
    else writer.abort().catch(noop2);
    reader.cancel().catch(noop2);
    try {
      ctrl?.close();
    } catch {
    }
    ctrl = null;
    resolveClosed(c);
  };
  const abnormal = () => finish({ code: 1006, reason: "", wasClean: false }, false);
  const fail = (code, reason) => {
    if (state === "closed") return;
    if (state === "open") write(OP_CLOSE, closePayload(code, reason.slice(0, 120))).catch(noop2);
    abnormal();
  };
  async function exact(n) {
    if (input$.buffered >= n) return input$.take(n).slice();
    const out = new Uint8Array(n);
    let off = 0;
    while (off < n) {
      if (!input$.buffered && !await input$.more()) throw new Fail(1006, "eof");
      const c = input$.take(n - off);
      out.set(c, off);
      off += c.length;
    }
    return out;
  }
  async function readMessage() {
    let op = -1;
    let parts = [];
    let size = 0;
    try {
      for (; ; ) {
        if (state === "closed") return null;
        const h = await exact(2);
        const b0 = h[0], b1 = h[1];
        const fin = (b0 & 128) !== 0;
        const opcode = b0 & 15;
        if (b0 & 112) throw new Fail(1002, "reserved bits set");
        if (b1 & 128) throw new Fail(1002, "a masked frame from the server");
        let len = b1 & 127;
        if (len === 126) {
          const e = await exact(2);
          len = e[0] << 8 | e[1];
        } else if (len === 127) {
          const e = new DataView((await exact(8)).buffer);
          const hi = e.getUint32(0);
          if (hi > 2097151) throw new Fail(1009, "frame too large");
          len = hi * 2 ** 32 + e.getUint32(4);
        }
        if (opcode >= 8) {
          if (!fin || len > 125) throw new Fail(1002, "a fragmented or long control frame");
          const p = await exact(len);
          if (opcode === OP_PING) {
            if (state === "open") await write(OP_PONG, p).catch(noop2);
          } else if (opcode === OP_CLOSE) {
            if (len === 1) throw new Fail(1002, "a close frame of one byte");
            const code = len >= 2 ? p[0] << 8 | p[1] : 1005;
            if (len >= 2 && !receivableCloseCode(code)) throw new Fail(1002, "an invalid close code");
            let reason;
            try {
              reason = decoder.decode(p.subarray(2));
            } catch {
              throw new Fail(1007, "a close reason that is not UTF-8");
            }
            if (state === "open") await write(OP_CLOSE, len >= 2 ? p.subarray(0, 2) : p).catch(noop2);
            finish({ code, reason, wasClean: true }, true);
            return null;
          } else if (opcode !== OP_PONG) throw new Fail(1002, `unknown opcode ${opcode}`);
          continue;
        }
        if (opcode === OP_CONT) {
          if (op < 0) throw new Fail(1002, "a continuation frame with no message");
        } else if (opcode === OP_TEXT || opcode === OP_BINARY) {
          if (op >= 0) throw new Fail(1002, "a new message inside a fragmented one");
          op = opcode;
        } else throw new Fail(1002, `unknown opcode ${opcode}`);
        size += len;
        if (size > maxMessage) throw new Fail(1009, "message too large");
        if (len) parts.push(await exact(len));
        if (!fin) continue;
        const data = parts.length === 1 ? parts[0] : new Uint8Array(size);
        if (parts.length !== 1) {
          let off = 0;
          for (const p of parts) {
            data.set(p, off);
            off += p.length;
          }
        }
        const kind = op;
        op = -1;
        parts = [];
        size = 0;
        if (state !== "open") continue;
        if (kind === OP_BINARY) return data;
        try {
          return decoder.decode(data);
        } catch {
          throw new Fail(1007, "a text message that is not UTF-8");
        }
      }
    } catch (e) {
      if (e instanceof Fail && e.code !== 1006) fail(e.code, e.message);
      else abnormal();
      return null;
    }
  }
  const next = () => {
    reading ??= readMessage().finally(() => {
      reading = null;
    });
    return reading;
  };
  const messages = new ReadableStream({
    start(c) {
      ctrl = c;
    },
    async pull(c) {
      const m = await next();
      if (m === null) {
        try {
          c.close();
        } catch {
        }
        return;
      }
      c.enqueue(m);
    },
    cancel() {
      ctrl = null;
      ws.close();
    }
  }, { highWaterMark: 0 });
  const ws = {
    protocol,
    extensions: "",
    messages,
    closed,
    send(data) {
      if (state !== "open") return Promise.resolve();
      const bytes = typeof data === "string" ? enc.encode(data) : data;
      return write(typeof data === "string" ? OP_TEXT : OP_BINARY, bytes).catch(() => {
        abnormal();
      });
    },
    close(code, reason = "") {
      if (code !== void 0 && !sendableCloseCode(code)) throw new RangeError(`websocketOver: close code ${code} is not 1000 or 3000-4999`);
      if (enc.encode(reason).length > 123) throw new SyntaxError("websocketOver: close reason over 123 bytes");
      if (state !== "open") return;
      state = "closing";
      write(OP_CLOSE, closePayload(code ?? (reason ? 1e3 : void 0), reason)).catch(noop2);
      closeTimer = setTimeout(abnormal, closeTimeout);
      void (async () => {
        while (await next() !== null) {
        }
      })();
    }
  };
  return ws;
}
export {
  fetchOver,
  websocketOver
};
