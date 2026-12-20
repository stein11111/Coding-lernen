/* Runs Python code with Pyodide (real CPython in WebAssembly). */
const PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
importScripts(PYODIDE_URL + "pyodide.js");

let py = null;
let out = "";
let stdinLines = [];

const ready = (async () => {
  py = await loadPyodide({ indexURL: PYODIDE_URL });
  py.setStdout({ raw: (c) => { out += String.fromCharCode(c); if (out.length > 60000) throw new Error("__TOO_MUCH_OUTPUT__"); } });
  py.setStderr({ raw: (c) => { out += String.fromCharCode(c); } });
  py.setStdin({ stdin: () => (stdinLines.length ? stdinLines.shift() : undefined) });
  py.runPython("import builtins\n_ORIG_INPUT = builtins.input");
  self.postMessage({ ready: true });
})().catch((e) => self.postMessage({ loadError: String(e) }));

self.onmessage = async (e) => {
  const { id, code, input, check } = e.data;
  await ready;
  out = "";
  stdinLines = (input || "").replace(/\r/g, "").split("\n");
  if (stdinLines.length && stdinLines[stdinLines.length - 1] === "") stdinLines.pop();
  try {
    // In "Prüfen"-Modus werden Eingabe-Texte wie input("Zahl: ") nicht ausgegeben
    py.runPython(check ? "builtins.input = lambda p='': _ORIG_INPUT()" : "builtins.input = _ORIG_INPUT");
    const ns = py.globals.get("dict")();
    py.runPython(code, { globals: ns });
    ns.destroy();
    // Pyodide's raw stdout delivers bytes – decode UTF-8 for umlauts
    self.postMessage({ id, out: decode(out) });
  } catch (err) {
    self.postMessage({ id, out: decode(out), error: String((err && err.message) || err) });
  }
};

function decode(s) {
  try {
    const bytes = new Uint8Array([...s].map((ch) => ch.charCodeAt(0) & 255));
    return new TextDecoder("utf-8").decode(bytes);
  } catch (e) {
    return s;
  }
}
