// worker.js: runs hisn.py inside the browser, away from the page so it doesn't freeze.
// Pyodide is Python built for the browser. hisn.py is the same file the tests use.

import { loadPyodide } from "./pyodide/pyodide.mjs";

const DATA_FILES = ["muslim_names.csv", "arabic_name_pairs.json", "english_words.txt",
  "nicknames.txt", "families.txt", "religious.txt", "cities.txt", "common_words.txt", "clubs.json"];

// urllib can't open sites from a browser, so hisn.py gets this small version instead.
// It sends the same thing: only the first 5 characters of the hash.
const BROWSER_URLOPEN = `
import io
import urllib.request
from js import XMLHttpRequest

def browser_urlopen(request, timeout=5):
    # the first request can be slow or fail while the page is still warming up, so I try 3 times
    for attempt in range(3):
        try:
            xhr = XMLHttpRequest.new()
            xhr.open("GET", request.full_url, False)
            xhr.timeout = timeout * 1000
            xhr.setRequestHeader("Add-Padding", "true")
            xhr.send()
            if xhr.status == 200:
                return io.BytesIO(xhr.responseText.encode("utf-8"))
        except Exception:
            pass
    raise OSError("the breach check did not answer")

urllib.request.urlopen = browser_urlopen
`;

async function start() {
  const python = await loadPyodide();
  python.FS.mkdir("data");

  async function copyFile(name) {
    const response = await fetch("../" + name);
    if (!response.ok) throw new Error("could not load " + name);
    python.FS.writeFile(name, new Uint8Array(await response.arrayBuffer()));
  }
  await Promise.all(["hisn.py", ...DATA_FILES.map(name => "data/" + name)].map(copyFile));

  python.runPython(BROWSER_URLOPEN);
  python.runPython("import json\nfrom hisn import analyze");
  return python.runPython("lambda password: json.dumps(analyze(password))");
}

const ready = start();
ready.then(() => postMessage({ type: "ready" }),
           error => postMessage({ type: "failed", error: String(error) }));

onmessage = async event => {
  try {
    const analyze = await ready;
    postMessage({ type: "result", result: JSON.parse(analyze(event.data)) });
  } catch (error) {
    postMessage({ type: "failed", error: String(error) });
  }
};
