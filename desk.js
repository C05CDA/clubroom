const lightFields = [
  "pattern",
  "gels",
  "lasers",
  "speed",
  "brightness",
  "blackout",
];
let fogCue = "";
function deskState() {
  return Object.fromEntries([
    ...lightFields.map((k) => [
      k,
      $(k).type === "checkbox" ? $(k).checked : $(k).value,
    ]),
    ["fogCue", fogCue],
  ]);
}
function receiveDesk(data) {
  if (!data) return;
  for (const k of lightFields) {
    const el = $(k),
      v = data[k];
    if (el.type === "checkbox") el.checked = v === true;
    else if (el.type === "range" && Number.isFinite(+v)) el.value = +v;
    else if (el.options && Array.from(el.options).some((o) => o.value === v))
      el.value = v;
  }
  if (typeof data.fogCue === "string") fogCue = data.fogCue.slice(0, 48);
}
$("puff").onclick = () => {
  $("lighting").value = "fog";
  resetLights();
  fogCue = crypto.randomUUID();
  $("puff").disabled = true;
  setTimeout(() => ($("puff").disabled = false), 4500);
};
$("automatic").onclick = () => {
  for (const id of lightFields) {
    const el = $(id);
    if (el.type === "checkbox") el.checked = false;
    else el.value = el.defaultValue || "auto";
  }
};
