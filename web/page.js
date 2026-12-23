// page.js: takes the password from the box, sends it to worker.js and shows the result.
// Nothing is saved and nothing is sent to a server from here.

const get = id => document.getElementById(id);
const worker = new Worker("web/worker.js", { type: "module" });

function showList(list, findings) {
  list.replaceChildren(...findings.map(finding => {
    const item = document.createElement("li");
    item.className = finding.severity;
    item.textContent = finding.ar;   // textContent, so a password can never run as HTML
    return item;
  }));
}

function showResult(result) {
  get("result").className = result.color;
  get("level").textContent = result.level;
  get("score").textContent = result.score;
  get("bar").style.width = result.score + "%";
  for (const attack of ["online", "fast", "slow"]) {
    get(attack).textContent = result.crack_times[attack];
  }

  // problems first, blue notes after them
  const problems = result.findings.filter(finding => finding.severity !== "blue");
  const infos = result.findings.filter(finding => finding.severity === "blue");
  if (problems.length === 0) {
    problems.push({ severity: "green", ar: "لم تُكتشف أي مشكلة واضحة." });
  }
  showList(get("problems"), problems);
  showList(get("infos"), infos);
  get("infoBox").hidden = infos.length === 0;

  get("result").hidden = false;
  get("result").focus();
}

function buttonReady() {
  get("check").disabled = false;
  get("check").textContent = "افحص";
  get("status").textContent = "";
}

worker.onmessage = event => {
  if (event.data.type === "failed") {
    console.error(event.data.error);
    get("check").textContent = "تعذّر";
    get("status").textContent = "تعذّر تشغيل حصن. حدّث الصفحة وجرّب مرة ثانية.";
    return;
  }
  buttonReady();
  if (event.data.type === "result") showResult(event.data.result);
};

worker.onerror = () => {
  get("check").textContent = "تعذّر";
  get("status").textContent = "متصفحك لا يدعم حصن. جرّب متصفحًا أحدث.";
};

get("form").addEventListener("submit", event => {
  event.preventDefault();
  const password = get("password").value;
  if (!password || get("check").disabled) return;
  get("check").disabled = true;
  get("check").textContent = "يفحص…";
  worker.postMessage(password);
});

get("show").addEventListener("click", () => {
  const hidden = get("password").type === "password";
  get("password").type = hidden ? "text" : "password";
  get("show").textContent = hidden ? "إخفاء" : "إظهار";
  get("show").setAttribute("aria-pressed", hidden);
});
