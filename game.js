$("venue").disabled = !DJ;
$("venue").onchange = (e) => {
  if (DJ) window.switchClub(e.target.value);
  $("gameMenu").close();
};
$("menu").onclick = () => $("gameMenu").showModal();
$("moves").onclick = () => $("gestures").showModal();
const actions = ["bounce", "shuffle", "pump", "👋", "🔥", "❤️", "🙌"];
actions.forEach((action, i) => {
  const b = document.createElement("button");
  b.textContent = action;
  b.title =
    ["Bounce", "Shuffle", "Pump", "Wave", "Fire", "Love", "Cheer"][i] +
    " (" +
    (i + 1) +
    ")";
  b.setAttribute("aria-label", b.title);
  b.onclick = () => {
    window.perform(action);
    $("gestures").close();
  };
  $(i < 3 ? "steps" : "emotes").append(b);
});
function fullState() {
  const active =
    !!document.fullscreenElement ||
    document.body.classList.contains("immersive");
  $("full").textContent = active ? "×" : "⛶";
  $("full").ariaLabel = active ? "Exit fullscreen" : "Fullscreen";
}
document.addEventListener("fullscreenchange", fullState);
$("full").onclick = async () => {
  if (document.fullscreenElement) return document.exitFullscreen();
  try {
    await document.documentElement.requestFullscreen();
  } catch {
    document.body.classList.toggle("immersive");
    fullState();
  }
};
addEventListener("keydown", (e) => {
  if (
    e.repeat ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    document.querySelector("dialog[open]") ||
    e.target.matches("input,select")
  )
    return;
  const k = e.key.toLowerCase();
  if (k === "f") $("full").click();
  if (k === "m") $("menu").click();
  if (!inBooth && actions[k - 1]) window.perform(actions[k - 1]);
  if (k === "escape") {
    document.body.classList.remove("immersive");
    fullState();
  }
});

// Consent belongs to this browser, including when opening an invitation.
(() => {
  const key = "clubroom.flashChoice.v1";
  const prompt = $("flashChoice"),
    toggle = $("flashes");
  let choice;
  try {
    choice = localStorage.getItem(key);
  } catch {}
  function apply() {
    toggle.checked = choice === "on" && !reduceMotion.matches;
    $("allowFlash").disabled = reduceMotion.matches;
    $("motionHint").hidden = !reduceMotion.matches;
  }
  function save(on) {
    choice = on && !reduceMotion.matches ? "on" : "off";
    try {
      localStorage.setItem(key, choice);
    } catch {}
    apply();
  }
  toggle.onchange = () => save(toggle.checked);
  $("keepDark").onclick = () => {
    save(false);
    prompt.close();
  };
  $("allowFlash").onclick = () => {
    save(true);
    prompt.close();
  };
  prompt.oncancel = () => save(false);
  reduceMotion.addEventListener("change", apply);
  addEventListener("storage", (e) => {
    if (e.key === key || e.key === null) {
      choice = e.newValue;
      apply();
    }
  });
  apply();
  if (choice !== "off" && choice !== "on") prompt.showModal();
})();
