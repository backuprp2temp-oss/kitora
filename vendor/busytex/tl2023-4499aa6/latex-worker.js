// BusyTeX worker for the Kitora LaTeX editor.
// Protocol expected by the editor client:
//   in:  {type:"init"} | {type:"compile", id, main, engine, files}
//   out: {type:"progress", loaded, total} | {type:"ready"}
//        | {type:"result", id, pdf, exitCode, log, fullLog, ms}
//        | {type:"error", message, id?}
// All engine files are served from the same directory as this worker under
// /vendor/busytex/<version>/; nothing is fetched from a third party at runtime.

/* global BusytexPipeline */
importScripts('busytex_pipeline.js');

const BASE = new URL('./', self.location.href).href;
const ENGINE_DRIVERS = {
  pdflatex: 'pdftex_bibtex8',
  xelatex: 'xetex_bibtex8_dvipdfmx',
  lualatex: 'luahbtex_bibtex8',
};

let pipeline = null;
let readyPromise = null;
let engineManifest = null;
let pgfFilesPromise = null;
let compileChain = Promise.resolve();
let initializing = false;
let progressTotal = 0;
let prefetchedOffset = 0;

function post(msg) {
  self.postMessage(msg);
}

function errorMessage(err) {
  if (!err) return 'Unknown LaTeX engine error';
  return String(err.message || err);
}

async function fetchParts(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url} (${res.status})`);
  const parts = [];
  let loaded = 0;
  if (!res.body) {
    const buf = new Uint8Array(await res.arrayBuffer());
    parts.push(buf);
    loaded = buf.byteLength;
    onProgress(loaded);
    return { parts, loaded };
  }
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    loaded += value.byteLength;
    onProgress(loaded);
  }
  return { parts, loaded };
}

async function prefetchChunkedData(manifest) {
  const chunks = manifest && manifest.chunks;
  if (!chunks || typeof chunks !== 'object') return false;
  const sizes = (manifest && manifest.files) || {};
  const wasmSize = Number(sizes['busytex.wasm']) || 0;
  const preload = new Set(Array.isArray(manifest.preload) ? manifest.preload.map(f => f.replace(/\.js$/, '.data')) : []);
  let didPrefetch = false;

  // The preload archive (texlive-basic.data) is imported before the wasm module
  // runs, so its blob URL must exist before the pipeline is constructed.
  for (const [dataName, list] of Object.entries(chunks)) {
    if (!preload.has(dataName) || !Array.isArray(list) || !list.length) continue;
    const dataSize = Number(sizes[dataName]) || 0;
    const total = wasmSize + dataSize;
    progressTotal = total;
    prefetchedOffset = wasmSize;
    let loaded = 0;
    const parts = [];
    for (const name of list) {
      const part = await fetchParts(BASE + name, (n) => {
        post({ type: 'progress', loaded: loaded + n, total: progressTotal });
      });
      for (const p of part.parts) parts.push(p);
      loaded += part.loaded;
      post({ type: 'progress', loaded, total: progressTotal });
    }
    const blobUrl = URL.createObjectURL(new Blob(parts, { type: 'application/octet-stream' }));
    const original = BusytexPipeline.locateFile;
    BusytexPipeline.locateFile = function (remotePackageName, prefix) {
      const base = String(remotePackageName || '').split('/').pop();
      if (base === dataName) return blobUrl;
      return original.call(this, remotePackageName, prefix);
    };
    didPrefetch = true;
  }
  return didPrefetch;
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('This browser cannot unpack the LaTeX package archive (DecompressionStream is unavailable)');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// PGF/TikZ is not part of the Ubuntu TeX Live archives above; it ships as a
// TDS zip. Unpack only its tex/ tree and expose it under /texmf/texmf-dist in
// the engine's virtual filesystem (the pipeline writes passed files relative to
// the project directory, so the relative prefix resolves to that TDS root).
async function loadPgfFiles(manifest) {
  const shaNames = Object.keys((manifest && manifest.sha256) || {});
  const name = shaNames.find(n => n.toLowerCase().endsWith('.zip'))
    || ((manifest && manifest.pgf) ? String(manifest.pgf).split('/').pop() : '');
  if (!name) return [];
  const res = await fetch(BASE + name);
  if (!res.ok) throw new Error(`Could not load ${name} (${res.status})`);
  const zip = new Uint8Array(await res.arrayBuffer());
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let eocd = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('The LaTeX package archive is not a valid zip file');
  const count = view.getUint16(eocd + 10, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  const out = [];
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    if (view.getUint32(p, true) !== 0x02014b50) throw new Error('Corrupt zip central directory');
    const method = view.getUint16(p + 10, true);
    const compSize = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const localOffset = view.getUint32(p + 42, true);
    const entryName = decoder.decode(zip.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (!entryName.startsWith('tex/') || entryName.endsWith('/')) continue;
    const lNameLen = view.getUint16(localOffset + 26, true);
    const lExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const raw = zip.subarray(dataStart, dataStart + compSize);
    let data;
    if (method === 0) data = raw;
    else if (method === 8) data = await inflateRaw(raw);
    else throw new Error(`Unsupported compression in ${entryName}`);
    out.push({
      path: '../../../texmf/texmf-dist/' + entryName,
      contents: decoder.decode(data),
    });
  }
  return out;
}

function getPgfFiles(manifest) {
  if (!pgfFilesPromise) {
    pgfFilesPromise = loadPgfFiles(manifest).catch((err) => {
      pgfFilesPromise = null;
      throw err;
    });
  }
  return pgfFilesPromise;
}

// The upstream dependency resolver splits \usepackage{a, b} without trimming,
// which leaves " b" unresolved and forces every data archive to download. The
// spaces are meaningless to LaTeX, so normalise them on the copy sent to the
// engine to keep package selection accurate and downloads small.
function tidyUsepackage(files, main) {
  return files.map((file) => {
    if (!file || file.path !== main || typeof file.contents !== 'string') return file;
    return {
      ...file,
      contents: file.contents.replace(/(\\usepackage(?:\[[^\]]*\])?\{)([^}]*)\}/g, (m, head, list) =>
        head + list.split(',').map(s => s.trim()).filter(Boolean).join(',') + '}'),
    };
  });
}

async function boot() {
  if (readyPromise) return readyPromise;
  readyPromise = (async () => {
    const manifestRes = await fetch(BASE + 'manifest.json');
    if (!manifestRes.ok) throw new Error(`LaTeX engine manifest is unavailable (${manifestRes.status})`);
    const manifest = await manifestRes.json();
    engineManifest = manifest;
    const preloadFiles = Array.isArray(manifest.preload) ? manifest.preload : ['texlive-basic.js'];
    const packageFiles = Array.isArray(manifest.packages) ? manifest.packages : [];
    const preloadJs = preloadFiles.map(name => new URL(name, BASE).href);
    const packagesJs = packageFiles.map(name => new URL(name, BASE).href);
    // The resolver needs to know which packages can provide requested .sty files,
    // including the preloaded TeX Live base bundle.
    const allDataPackagesJs = [...preloadJs, ...packagesJs];

    initializing = true;
    post({ type: 'progress', loaded: 0, total: 0 });
    await prefetchChunkedData(manifest);

    const print = (text) => {
      if (!initializing) return;
      if (typeof text !== 'string') {
        try { text = String(text); } catch { return; }
      }
      // Emscripten's data-package loader reports aggregate progress through
      // setStatus while the .data archives download.
      const m = /Downloading data\.\.\. \((\d+)\/(\d+)\)/.exec(text);
      if (m) {
        const loaded = Number(m[1]) + prefetchedOffset;
        const total = progressTotal || Number(m[2]);
        post({ type: 'progress', loaded: Math.min(loaded, total), total });
      }
    };

    await new Promise((resolve, reject) => {
      let settled = false;
      const fail = (err) => {
        if (settled) return;
        settled = true;
        reject(err instanceof Error ? err : new Error(errorMessage(err)));
      };
      try {
        pipeline = new BusytexPipeline(
          BASE + 'busytex.js',
          BASE + 'busytex.wasm',
          allDataPackagesJs,
          preloadJs,
          [],
          print,
          () => {
            if (settled) return;
            settled = true;
            resolve();
          },
          true,
          BusytexPipeline.ScriptLoaderWorker,
        );
        Promise.resolve(pipeline.Module).catch(fail);
      } catch (err) {
        fail(err);
      }
    });

    initializing = false;
    post({ type: 'progress', loaded: progressTotal || 1, total: progressTotal || 1 });
    post({ type: 'ready' });
    return pipeline;
  })().catch((err) => {
    initializing = false;
    // Allow a retry after a transient failure (e.g. a dropped fetch).
    readyPromise = null;
    throw err;
  });
  return readyPromise;
}

async function compile(req) {
  const started = performance.now();
  const p = await boot();
  const driver = ENGINE_DRIVERS[req.engine] || ENGINE_DRIVERS.pdflatex;
  const files = Array.isArray(req.files) ? req.files : [];
  const main = typeof req.main === 'string' && req.main ? req.main : 'main.tex';
  const pgfFiles = await getPgfFiles(engineManifest);
  const inputFiles = [...tidyUsepackage(files, main), ...pgfFiles];

  // data_packages_js = null lets the pipeline resolve every \usepackage from
  // the bundled TeX Live collections and fetch only the archives needed.
  const result = await p.compile(inputFiles, main, null, 'silent', driver, null);
  const pdf = result && result.pdf && result.pdf.byteLength ? result.pdf : null;
  const log = (result && result.log) || '';
  return {
    type: 'result',
    id: req.id,
    pdf,
    exitCode: result && typeof result.exit_code === 'number' ? result.exit_code : 1,
    log,
    fullLog: log,
    ms: Math.round(performance.now() - started),
  };
}

self.onmessage = (event) => {
  const req = event.data || {};
  if (req.type === 'init') {
    post({ type: 'progress', loaded: 0, total: 0 });
    boot().catch((err) => post({ type: 'error', message: errorMessage(err) }));
    return;
  }
  if (req.type === 'compile') {
    compileChain = compileChain.then(async () => {
      try {
        const res = await compile(req);
        if (res.pdf && res.pdf.buffer && res.pdf.byteLength === res.pdf.buffer.byteLength) {
          self.postMessage(res, [res.pdf.buffer]);
        } else {
          self.postMessage(res);
        }
      } catch (err) {
        post({ type: 'error', id: req.id, message: errorMessage(err) });
      }
    });
  }
};
