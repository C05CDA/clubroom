// The operator sends controls. Only the host conducts the show.
const lightFields = [
  "pattern",
  "gels",
  "lasers",
  "speed",
  "brightness",
  "blackout",
  "width",
  "fade",
  "beams",
  "wash",
  "laserLevel",
  "pan",
  "tilt",
];
const hits = { fogCue: "", lxStrobe: false, white: false, laserHit: false };
const padLooks = [
  ["Glacier", "fan", "ice", "off", 55, 155],
  ["Orchid", "sweep", "violet", "auto", 90, 115],
  ["Voltage", "chase", "lime", "on", 175, 52],
  ["Embers", "canopy", "sun", "off", 40, 165],
  ["Siren", "cross", "cherry", "off", 125, 65],
  ["Tunnel", "canopy", "ice", "on", 85, 34],
  ["Surge", "chase", "violet", "on", 200, 110],
  ["Sunrise", "fan", "sun", "auto", 115, 185],
];
let queued = null,
  recording = false;
function deskState() {
  return {
    ...Object.fromEntries(
      lightFields.map((k) => [
        k,
        $(k).type === "checkbox" ? $(k).checked : $(k).value,
      ]),
    ),
    ...hits,
  };
}
function receiveDesk(data) {
  if (!data) return;
  for (const id of isolates)
    hits[id] = data.blackout === true && data[id] === true;
  for (const k of lightFields) {
    const el = $(k),
      v = data[k];
    if (el.type === "checkbox") el.checked = v === true;
    else if (el.type === "range" && Number.isFinite(+v)) el.value = +v;
    else if (el.options && Array.from(el.options).some((o) => o.value === v))
      el.value = v;
  }
  if (typeof data.fogCue === "string") hits.fogCue = data.fogCue.slice(0, 48);
  for (const k of ["white", "laserHit", "lxStrobe"]) hits[k] = data[k] === true;
}
function lxTime() {
  return performance.now() / 1000 + (window.lxOffset || 0);
}
function currentBeat() {
  const f = window.lxFrame;
  return f ? f.beat + Math.min(0.5, Math.max(0, lxTime() - f.now)) * f.rate : 0;
}
function changed() {
  if ($("lightDesk").disabled) return;
  window.sendLX?.();
  paintDesk();
}
function engage() {
  if ($("lighting").value === "classic") {
    $("lighting").value = "show";
    resetLights();
  }
}
const pads = padLooks.map(([name, pattern, gels, lasers, speed, width], i) => {
  const btn = document.createElement("button");
  btn.id = "lxPad" + i;
  btn.dataset.midi = "LX · Scene " + (i + 1);
  btn.innerHTML = "<small>" + (i + 1) + "</small>" + name;
  $("pads").append(btn);
  let scene = {
    pattern,
    gels,
    lasers,
    speed,
    width,
    pan: 0,
    tilt: 0,
    beams: 100,
    wash: 100,
    laserLevel: 100,
    fade: 100,
    brightness: 100,
  };
  const key = "clubroom.lx." + i;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved) {
      scene = saved;
      btn.lastChild.textContent = "Saved " + (i + 1);
    }
  } catch {}
  function fire() {
    engage();
    receiveDesk({ ...deskState(), ...scene, blackout: false });
    for (const b of pads) b.classList.toggle("selected", b === btn);
    queued = null;
    changed();
  }
  btn.onclick = () => {
    if (recording) {
      scene = Object.fromEntries(
        lightFields.filter((k) => k !== "blackout").map((k) => [k, $(k).value]),
      );
      btn.lastChild.textContent = "Saved " + (i + 1);
      try {
        localStorage.setItem(key, JSON.stringify(scene));
      } catch {}
      $("storeLook").click();
      return;
    }
    const q = +$("quantize").value,
      f = window.lxFrame;
    if (!q || !f || lxTime() - f.now > 0.6) return fire();
    const beat = currentBeat();
    queued = {
      target: (Math.floor(beat / q) + 1) * q,
      fire,
      btn,
      deadline: lxTime() + q / f.rate + 0.3,
    };
    paintDesk();
  };
  return btn;
});
$("storeLook").onclick = () => {
  recording = !recording;
  $("storeLook").textContent = recording ? "Pick pad…" : "Store";
  $("storeLook").classList.toggle("selected", recording);
  queued = null;
};
$("puff").onclick = () => {
  if ($("blackout").checked) hits.soloFog = true;
  if ($("lighting").value !== "fog") {
    $("lighting").value = "fog";
    resetLights();
  }
  hits.fogCue = crypto.randomUUID();
  changed();
  $("puff").disabled = true;
  setTimeout(() => ($("puff").disabled = false), 4500);
};
const isolates = ["soloHeads", "soloWash", "soloLaser", "soloFog"];
function clearIsolates() {
  for (const id of isolates) hits[id] = false;
}
clearIsolates();
for (const id of isolates) {
  const btn = $(id);
  btn.dataset.midi = "LX · Blackout " + btn.textContent;
  btn.onclick = () => {
    if (!$("blackout").checked) return;
    hits[id] = !hits[id];
    if (id === "soloFog" && hits[id]) $("puff").click();
    changed();
  };
}
function releaseHits(force = false) {
  queued = null;
  if ($("lightDesk").disabled && force !== true) return;
  hits.white = hits.laserHit = hits.lxStrobe = false;
  changed();
}
for (const k of ["white", "laserHit", "lxStrobe"]) {
  const btn = $(k);
  btn.onpointerdown = (e) => {
    btn.setPointerCapture(e.pointerId);
    engage();
    hits[k] = true;
    changed();
  };
  btn.onpointerup =
    btn.onpointercancel =
    btn.onlostpointercapture =
      () => {
        if (!hits[k]) return;
        hits[k] = false;
        changed();
      };
  btn.onkeydown = (e) => {
    if (e.key === " " || e.key === "Enter") {
      engage();
      hits[k] = true;
      changed();
    }
  };
  btn.onkeyup = btn.onblur = () => {
    if (hits[k]) {
      hits[k] = false;
      changed();
    }
  };
}
$("automatic").onclick = () => {
  clearIsolates();
  for (const id of lightFields) {
    const el = $(id);
    if (el.type === "checkbox") el.checked = false;
    else el.value = el.defaultValue || "auto";
  }
  clearIsolates();
  $("operator").value = "auto";
  for (const b of pads) b.classList.remove("selected");
  if (recording) $("storeLook").click();
  releaseHits();
};
$("aim").onpointerdown = (e) => {
  $("aim").setPointerCapture(e.pointerId);
  $("aim").onpointermove(e);
};
$("aim").onpointermove = (e) => {
  const pad = $("aim");
  if (!pad.hasPointerCapture(e.pointerId) || $("lightDesk").disabled) return;
  const b = pad.getBoundingClientRect();
  $("pan").value = (200 * (e.clientX - b.left)) / b.width - 100;
  $("tilt").value = (200 * (e.clientY - b.top)) / b.height - 100;
  changed();
};
$("centerAim").onclick = () => {
  $("pan").value = $("tilt").value = 0;
  changed();
};
$("lightDesk").oninput = (e) => {
  if (e.target.id === "blackout") clearIsolates();
  if (e.target.id === "lasers" && $("blackout").checked)
    hits.soloLaser = e.target.value === "on";
  if (e.target.id !== "quantize") {
    queued = null;
    engage();
    changed();
  }
};
function paintDesk() {
  if (!$("showDialog").open) return;
  const f = window.lxFrame,
    beat = currentBeat(),
    live = f && lxTime() - f.now < 0.7;
  const step = ((Math.floor(beat) % 4) + 4) % 4;
  $("lxStatus").textContent = live
    ? Math.round(f.rate * 60) +
      " BPM  ·  " +
      f.look.toUpperCase() +
      "  ·  " +
      (window.guestMode ? "LINK" : "LIVE")
    : "Standby · start music";
  for (const [i, dot] of [...$("lxBeat").children].entries())
    dot.classList.toggle("lit", !!live && i === step);
  for (const btn of pads) btn.classList.toggle("pending", queued?.btn === btn);
  for (const id of ["white", "laserHit", "lxStrobe"])
    $(id).classList.toggle("selected", hits[id]);
  for (const el of $("faders").querySelectorAll("input")) {
    el.nextElementSibling.textContent = el.value;
    el.style.setProperty(
      "--fill",
      (100 * (el.value - el.min)) / (el.max - el.min) + "%",
    );
  }
  $("aim").style.setProperty("--px", 50 + $("pan").value / 2 + "%");
  $("aim").style.setProperty("--py", 50 + $("tilt").value / 2 + "%");
  $("lxStrobe").disabled = !live && !hits.lxStrobe;
  $("isolates").hidden = !$("blackout").checked;
  for (const id of isolates) {
    $(id).classList.toggle("selected", hits[id]);
    $(id).setAttribute("aria-pressed", String(hits[id]));
  }
}
function deskTick() {
  if ($("lightDesk").disabled) queued = null;
  const lead = (window.lxLatency || 0) * (window.lxFrame?.rate || 0);
  if (
    queued &&
    (currentBeat() + lead >= queued.target || lxTime() > queued.deadline)
  )
    queued.fire();
  paintDesk();
}
$("showDialog").onclose = releaseHits;
window.addEventListener("blur", releaseHits);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) releaseHits();
});
$("showDialog").addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || $("lightDesk").disabled)
    return;
  const key = e.key.toLowerCase();
  const btn =
    pads[+key - 1] ||
    { b: $("blackout"), g: $("puff"), r: $("automatic") }[key];
  if (btn) {
    e.preventDefault();
    btn.click();
  }
});

$("lxCompact").onclick = () => {
  const compact = $("showDialog").classList.toggle("compact");
  $("lxCompact").textContent = compact ? "Expand" : "Compact";
};
for (const id of [
  ...lightFields,
  "automatic",
  "puff",
  "white",
  "laserHit",
  "lxStrobe",
]) {
  const el = $(id);
  if (el.tagName !== "SELECT")
    el.dataset.midi =
      "LX · " +
      ({
        brightness: "Master",
        beams: "Heads",
        width: "Spread",
        laserLevel: "Laser level",
        automatic: "Auto reset",
        puff: "Fog burst",
        laserHit: "Laser hold",
        lxStrobe: "Strobe",
      }[id] || id);
}
