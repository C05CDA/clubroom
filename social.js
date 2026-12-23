(() => {
  const key = "clubroom.look.v1";
  let outfit = "01200";
  try {
    const saved = localStorage.getItem(key);
    if (/^[0-5]{5}$/.test(saved)) outfit = saved;
    $("pressure").checked = localStorage.getItem("clubroom.pressure") !== "off";
  } catch {}
  try {
    $("occlusion").checked =
      localStorage.getItem("clubroom.occlusion") !== "off";
  } catch {}
  $("occlusion").onchange = () => {
    try {
      localStorage.setItem(
        "clubroom.occlusion",
        $("occlusion").checked ? "on" : "off",
      );
    } catch {}
    update();
  };
  const state = (window.social = {
    outfit,
    seat: -1,
    drink: 0,
    order: 0,
    sip: 0,
  });
  const labels = ["Skin", "Hair", "Colour", "Top", "Style"];
  const choices = [
    ["Umber", "Bronze", "Honey", "Peach", "Rose", "Espresso"],
    ["Crop", "Bob", "Ponytail", "Curls", "Long", "Buns"],
    ["Ink", "Chestnut", "Copper", "Blonde", "Lilac", "Blue"],
    ["Grape", "Midnight", "Berry", "Lagoon", "Lime", "Pearl"],
    ["Classic", "Flared", "Boxy", "Vest", "Fitted", "Jacket"],
  ];
  const selects = choices.map((list, i) => {
    const el = document.createElement("select"),
      label = document.createElement("label");
    list.forEach((value, j) => el.add(new Option(value, j)));
    el.value = outfit[i];
    label.append(labels[i], el);
    $("options").append(label);
    el.onchange = save;
    return el;
  });
  function save() {
    state.outfit = selects.map((s) => s.value).join("");
    window.previewLook(state.outfit);
    try {
      localStorage.setItem(key, state.outfit);
      $("savedLook").textContent = "Saved in this browser";
    } catch {
      $("savedLook").textContent = "Session only";
    }
  }
  $("closet").onclick = () => {
    $("wardrobe").showModal();
    window.previewLook(state.outfit);
  };
  $("shuffleLook").onclick = () => {
    selects.forEach((el) => (el.selectedIndex = Math.floor(Math.random() * 6)));
    save();
  };
  $("pressure").onchange = () => {
    try {
      localStorage.setItem(
        "clubroom.pressure",
        $("pressure").checked ? "on" : "off",
      );
    } catch {}
  };
  $("perspective").onclick = () => {
    window.thirdPerson = !window.thirdPerson;
    $("perspective").setAttribute("aria-pressed", window.thirdPerson);
    $("perspective").textContent = window.thirdPerson ? "1st · V" : "3rd · V";
    update();
  };
  const drinks = ["", "Spring water", "Citrus fizz", "Berry tonic"];
  let remaining = 0;
  function nearBar() {
    return r.bars.find(
      (b) =>
        Math.abs(x - b.counter) < 1.9 &&
        (b.counter - x) * b.side > 0 &&
        z >= b.from - 0.6 &&
        z <= b.to + 0.6,
    );
  }
  function nearSeat() {
    const taken = new Set((window.others || []).map((p) => p.seat));
    let best = 2.65,
      index = -1;
    r.chairs.forEach((s, i) => {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < best && !taken.has(i) && !window.npcSeats?.has(i)) {
        index = i;
        best = d;
      }
    });
    return index;
  }
  window.standUp = () => {
    const s = r.chairs[state.seat];
    if (!s) return;
    state.seat = -1;
    x = s.frontX;
    z = s.frontZ;
    halt();
    update();
  };
  window.resetSocial = () => {
    state.seat = -1;
    state.order = 0;
    window.npcSeats = new Set();
    $("drinks").close();
  };
  $("useSpot").onclick = () => {
    if (inBooth || state.order) return;
    if (state.seat >= 0) return standUp();
    if (window.activities?.prompt()) {
      halt();
      activities.use();
      return;
    }
    const b = nearBar();
    if (b) {
      halt();
      yaw = (b.side * Math.PI) / 2;
      pitch = -0.31;
      update();
      $("drinks").showModal();
      return;
    }
    const i = nearSeat();
    if (i < 0) return;
    if ($("dance").getAttribute("aria-pressed") === "true") $("dance").click();
    halt();
    state.seat = i;
    const s = r.chairs[i];
    x = s.x;
    z = s.z;
    yaw = s.yaw;
    pitch = 0;
    update();
  };
  drinks.slice(1).forEach((name, i) => {
    const btn = document.createElement("button");
    btn.textContent = "0" + (i + 1) + "   /   " + name;
    btn.style.setProperty("--swatch", ["#69faff", "#ffb142", "#ff548b"][i]);
    btn.onclick = () => {
      $("drinks").close();
      if (!nearBar()) return;
      if (window.activities?.order(i + 1)) return;
      state.serving = i + 1;
      state.order = lxTime();
      state.drink = 0;
      state.sip = 0;
      socialHUD();
    };
    $("drinkList").append(btn);
  });
  window.giveDrink = (type) => {
    state.order = state.sip = 0;
    state.drink = type;
    remaining = type ? 4 : 0;
    socialHUD();
  };
  $("drinkCup").onclick = () => {
    if (!state.drink || remaining <= 0 || lxTime() - state.sip < 1.1) return;
    state.sip = lxTime();
    remaining--;
    socialHUD();
  };
  window.socialHUD = () => {
    const b = $("useSpot"),
      cup = $("drinkCup");
    const label =
      state.seat >= 0
        ? "Stand · E"
        : state.order
          ? "Serving…"
          : window.activities?.prompt() ||
            (nearBar() ? "Order · E" : nearSeat() >= 0 ? "Sit · E" : "");
    b.hidden = !label;
    b.disabled = !!state.order;
    if (b.textContent !== label) b.textContent = label;
    cup.hidden = !state.drink;
    const title = drinks[state.drink] + " · " + remaining + " / G";
    if (cup.textContent !== title) cup.textContent = title;
  };
  addEventListener("keydown", (e) => {
    if (
      e.repeat ||
      inBooth ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      document.querySelector("dialog[open]") ||
      e.target.matches("input,select")
    )
      return;
    const el = { t: "greet", v: "perspective", e: "useSpot", g: "drinkCup" }[
      e.key.toLowerCase()
    ];
    if (el && !$(el).hidden) $(el).click();
  });
  let next = 0;
  window.dropTime = -100;
  window.socialTick = (dt, hit, low) => {
    const now = lxTime();
    if (state.order) {
      if (inBooth || !nearBar()) state.order = 0;
      else if (now - state.order > 3) {
        state.drink = state.serving;
        remaining = 4;
        state.order = 0;
      }
    }
    if (state.drink && remaining <= 0 && now - state.sip > 1) state.drink = 0;
    if (now >= next || next - now > 1) {
      socialHUD();
      next = now + 0.2;
      if (source && !window.guestMode && now - window.dropTime > 24) {
        const age = showState().since;
        if (age >= 0 && age < 0.35) window.dropTime = now - age;
      }
    }
    const proximity = clamp(
      1 - Math.hypot(Math.max(0, Math.abs(x) - 1.9), z - r.sz) / 5,
      0,
      1,
    );
    const pressure =
      !inBooth && $("pressure").checked && !reduceMotion.matches
        ? proximity * low * hit
        : 0;
    window.cameraFX?.(pressure, now);
  };
  window.cameraSpace = (a, b) =>
    Math.abs(a) < (r.arches ? 36 : r.w / 2 - 0.23) &&
    b < r.d - 0.24 &&
    !blocked(a, b);
  $("perspective").textContent = "3rd · V";
  socialHUD();
})();
