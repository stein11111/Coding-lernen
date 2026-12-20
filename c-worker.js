/* Runs C code with the JSCPP interpreter (patched for scanf/strcmp/printf). */
importScripts("jscpp.js");
const R = JSCPP.default || JSCPP;

self.onmessage = (e) => {
  const { id, code, input } = e.data;
  let out = "";
  try {
    R.run(code, input || "", {
      stdio: {
        write: (s) => {
          out += s;
          if (out.length > 60000) throw new Error("__TOO_MUCH_OUTPUT__");
        },
      },
    });
    self.postMessage({ id, out });
  } catch (err) {
    self.postMessage({ id, out, error: String((err && err.message) || err) });
  }
};
