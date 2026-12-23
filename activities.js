// The host owns the shift clock, tickets and payouts. Clients send actions only.
(() => {
  const names = ["Rae", "Jules", "Sky", "Alex", "Bo", "Kai", "Sam", "Noa"];
  const drinks = ["", "Spring water", "Citrus fizz", "Berry tonic"];
  const recipes = [
    [],
    ["Ice", "Water"],
    ["Ice", "Lime", "Soda", "Stir"],
    ["Berry", "Ice", "Tonic", "Stir"],
  ];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const now = () => performance.now() / 1000;
  const mine = () => localPose().id;
  const door = () => ({ x: r.exit[0], z: r.exit[1] });
  const mika = () => ({
    x: r.exit[0] + (r.arches ? 2 : 1.55),
    z: r.exit[1] - (r.arches ? 1.35 : 1.2),
  });
  const near = (p, t, d = 2.3) =>
    !p.booth && !p.watching && Math.hypot(p.x - t.x, p.z - t.z) < d;
  const barAt = (p) =>
    r.bars.findIndex(
      (b) =>
        (b.counter - p.x) * b.side > 0 &&
        Math.abs(p.x - b.counter) < 1.9 &&
        p.z >= b.from - 0.6 &&
        p.z <= b.to + 0.6,
    );
  const target = [
    { x: 2.6, z: 10 },
    { x: -2.7, z: 6.4 },
  ];
  const fresh = () => ({
    venue: window.venueKey,
    jobs: {},
    orders: {},
    quests: {},
    score: {},
    served: {},
    notes: {},
    arrivals: [],
    clock: now(),
  });
  let s = fresh(),
    serial = 0,
    lastDrink = 0,
    lastPanel = "",
    lastNote = "",
    feedbackUntil = 0,
    lastJob;
  const jobOf = (id) => Object.values(s.jobs).find((j) => j.owner === id);
  const present = (p, k) =>
    k === "door" ? near(p, door(), 3.4) : barAt(p) === Number(k);
  function reward(id, n, msg) {
    s.score[id] = (s.score[id] || 0) + n;
    s.notes[id] = msg + (n ? "  +" + n : "");
  }
  function ticket(k) {
    const j = s.jobs[k];
    j.seq = ++serial;
    j.name = pick(names);
    j.end = now() + 30;
    if (k === "door") {
      const fault = pick(["valid", "valid", "name", "used", "venue", "list"]);
      j.pass =
        fault === "name" ? pick(names.filter((n) => n !== j.name)) : j.name;
      j.used = fault === "used";
      j.club =
        fault === "venue"
          ? Object.keys(clubs).find((c) => c !== s.venue)
          : s.venue;
      j.vip = fault === "list" || Math.random() < 0.35;
      j.list = [...names.filter((n) => n !== j.name).slice(0, 2)];
      if (fault !== "list")
        j.list.splice(Math.floor(Math.random() * 3), 0, j.name);
    } else {
      const order = Object.values(s.orders).find((o) => o.k === k);
      j.customer = order?.id || "";
      j.name = order?.name || j.name;
      j.type = order?.type || pick([1, 2, 3]);
      j.mix = [];
    }
  }
  function release(k) {
    delete s.jobs[k];
    for (const o of Object.values(s.orders))
      if (o.k === k) delete s.orders[o.id];
  }
  function cancel(id) {
    const o = s.orders[id];
    if (!o) return;
    delete s.orders[id];
    if (s.jobs[o.k]?.customer === id) ticket(o.k);
  }
  function decide(p, a) {
    if (!p || a?.venue !== s.venue || s.venue !== window.venueKey) return;
    const id = p.id,
      j = jobOf(id),
      k = String(barAt(p)),
      q = s.quests[id];
    if (a.op === "leave") {
      if (j) release(j.k);
      return;
    }
    if (a.op === "cancel") {
      cancel(id);
      return;
    }
    if (p.booth || p.watching || p.seat >= 0) return;
    if (
      a.op === "order" &&
      !j &&
      s.jobs[k] &&
      !s.orders[id] &&
      [1, 2, 3].includes(a.type)
    ) {
      s.orders[id] = { id, k, name: p.name, type: a.type, end: now() + 50 };
      if (!s.jobs[k].customer && !s.jobs[k].mix.length) ticket(k);
      return;
    }
    if (!j && !s.orders[id] && ["bar", "door"].includes(a.op)) {
      const key = a.op === "door" ? "door" : k;
      if (key === "-1" || !present(p, key) || s.jobs[key]) return;
      s.jobs[key] = { owner: id, k: key };
      reward(id, 0, "Shift started");
      ticket(key);
      return;
    }
    if (j) {
      if (a.seq !== j.seq || !present(p, j.k) || now() > j.end) return;
      if (j.k === "door") {
        if (!["admit", "refuse"].includes(a.op)) return;
        const reason = j.used
          ? "Already scanned"
          : j.club !== s.venue
            ? "Wrong venue"
            : j.pass !== j.name
              ? "Name mismatch"
              : j.vip && !j.list.includes(j.name)
                ? "Missing from list"
                : s.arrivals.length >= 4
                  ? "Guest spots full"
                  : "";
        const ok = (a.op === "admit") === !reason;
        if (a.op === "admit" && s.arrivals.length < 4)
          s.arrivals.push(now() + 60);
        reward(
          id,
          ok ? 3 : 0,
          (ok ? "Correct · " : "Miss · ") + (reason || "Valid ticket"),
        );
        ticket(j.k);
      } else {
        if (a.op === "clear") j.mix = [];
        if (
          a.op === "add" &&
          recipes.flat().includes(a.item) &&
          j.mix.length < 5
        )
          j.mix.push(a.item);
        if (a.op !== "serve") return;
        if (j.mix.join() !== recipes[j.type].join()) {
          j.mix = [];
          reward(id, 0, "Wrong mix · try again");
          return;
        }
        if (j.customer) {
          s.served[j.customer] = { seq: ++serial, type: j.type };
          delete s.orders[j.customer];
        }
        reward(id, j.end - now() > 15 ? 5 : 3, "Served " + j.name);
        ticket(j.k);
      }
      return;
    }
    if (a.op === "drop") {
      delete s.quests[id];
      return;
    }
    if (a.op !== "talk") return;
    if (!q && near(p, mika())) {
      s.quests[id] = { kind: pick([0, 1, 2]), done: false };
      reward(id, 0, "Favor accepted");
    } else if (q && !q.done && q.kind !== 2 && near(p, target[q.kind])) {
      q.done = true;
      reward(id, 0, q.kind ? "Cable delivered" : "Phone found");
    } else if (
      q &&
      near(p, mika()) &&
      (q.done || (q.kind === 2 && p.drink === 1))
    ) {
      if (q.kind === 2) s.served[id] = { seq: ++serial, type: 0 };
      delete s.quests[id];
      reward(id, 10, "Mika · Thanks, you saved my night!");
    }
  }
  function maintain() {
    if (window.guestMode) return;
    s.clock = now();
    const all = window.activityPlayers();
    const find = (id) => all.find((p) => p.id === id);
    s.arrivals = s.arrivals.filter((t) => t > s.clock);
    for (const j of Object.values(s.jobs)) {
      const p = find(j.owner);
      if (!p || !present(p, j.k) || p.booth || p.watching) {
        release(j.k);
        continue;
      }
      if (s.clock >= j.end) {
        reward(p.id, 0, "Time up · next guest");
        if (j.customer) delete s.orders[j.customer];
        ticket(j.k);
      }
    }
    for (const o of Object.values(s.orders)) {
      const p = find(o.id);
      if (!p || !present(p, o.k) || o.end < s.clock) cancel(o.id);
    }
  }
  function act(op, extra = {}) {
    const a = { op, venue: s.venue, seq: jobOf(mine())?.seq, ...extra };
    window.sendActivity(a);
    render();
  }
  window.activities = {
    decide,
    snapshot: () => s,
    receive(v) {
      if (v?.venue === window.venueKey) {
        s = v;
        render();
      }
    },
    remove(id) {
      const j = jobOf(id);
      if (j) release(j.k);
      cancel(id);
      for (const field of ["quests", "notes", "score", "served"])
        delete s[field][id];
    },
    reset() {
      s = { ...fresh(), score: s.score };
      lastDrink = 0;
      lastJob = null;
      $("shift").close();
      render();
    },
    job: jobOf,
    worker(p) {
      const job = jobOf(p.id);
      if (!job) return p;
      const b = r.bars[job.k];
      return b
        ? {
            ...p,
            x: b.staff,
            z: b.from + (b.to - b.from) / (2 * Math.ceil((b.to - b.from) / 5)),
            yaw: (-b.side * Math.PI) / 2,
            dance: false,
          }
        : {
            ...p,
            x: r.exit[0] + (r.arches ? 1.4 : -1.6),
            z: r.exit[1] - 0.65,
            yaw: r.arches ? Math.PI / 2 : 0,
            dance: false,
          };
    },
    mika,
    target,
    order(type) {
      if (!s.jobs[barAt(localPose())]) return false;
      act("order", { type });
      return true;
    },
    prompt() {
      const p = localPose(),
        id = p.id,
        q = s.quests[id];
      if (jobOf(id)) return "Shift · E";
      if (s.orders[id]) return "Cancel order · E";
      if (q && !q.done && q.kind !== 2 && near(p, target[q.kind]))
        return q.kind ? "Give cable · E" : "Pick up phone · E";
      if (near(p, mika())) return "Mika · E";
      if (near(p, door(), 3.4)) return "Door · E";
      return "";
    },
    use() {
      const id = mine(),
        q = s.quests[id];
      if (s.orders[id]) return act("cancel");
      if (
        !jobOf(id) &&
        q &&
        !q.done &&
        q.kind !== 2 &&
        near(localPose(), target[q.kind])
      )
        return act("talk");
      $("shift").showModal();
      render();
    },
  };
  const button = (label, op, item = "") =>
    '<button data-op="' +
    op +
    '" data-item="' +
    item +
    '">' +
    label +
    "</button>";
  const safe = (t) =>
    String(t)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  const title = (k) => (k === "door" ? "Door check" : "Bar shift");
  function objective(q) {
    if (q.done) return "Return to Mika at the entrance";
    return [
      "Find my phone · right side of the floor, 10 m from stage",
      "Give my cable to Sol · front left by the stairs",
      "Bring me spring water from the bar",
    ][q.kind];
  }
  function render() {
    const id = mine(),
      j = jobOf(id),
      q = s.quests[id],
      p = localPose(),
      v = s.served[id];
    if (v && v.seq > lastDrink) {
      lastDrink = v.seq;
      window.giveDrink(v.type);
    }
    if (j && !lastJob && !document.querySelector("dialog[open]"))
      $("shift").showModal();
    if (!j && lastJob) $("shift").close();
    lastJob = j;
    const note = s.notes[id] || "";
    if (note !== lastNote) {
      feedbackUntil = now() + 4;
      lastNote = note;
      $("activityNote").textContent = note;
    }
    const text = j
      ? title(j.k) + " · " + Math.max(0, Math.ceil(j.end - s.clock)) + "s"
      : s.orders[id]
        ? "Waiting for bartender"
        : q
          ? "Mika • " + objective(q)
          : now() < feedbackUntil
            ? note
            : "";
    const hint = $("taskHint");
    hint.hidden = !text;
    if (hint.textContent !== text) hint.textContent = text;
    const bar = s.jobs[barAt(p)];
    $("takeBar").disabled = !!bar || !!s.orders[id];
    $("takeBar").textContent = bar
      ? "Player on shift · orders open"
      : "Work the bar";
    if (!$("shift").open) return;
    let html = "";
    if (j) {
      html =
        "<h2>" +
        title(j.k) +
        " · " +
        safe(j.name) +
        '</h2><progress max="30" id="patience"></progress>';
      if (j.k === "door") {
        html +=
          "<p>Match ID and ticket. Check venue and scan status. VIPs must be listed.</p><div class=slip>ID / " +
          safe(j.name) +
          "<br>PASS / " +
          safe(j.pass) +
          " · " +
          safe(j.club.toUpperCase()) +
          " · " +
          (j.vip ? "VIP" : "Regular") +
          "<br>SCAN / " +
          (j.used ? "Used" : "New") +
          "</div><p>" +
          s.venue.toUpperCase() +
          " · " +
          (4 - s.arrivals.length) +
          " guest spots free<br>VIP list / " +
          safe(j.list.join(" • ")) +
          "</p>" +
          button("Admit", "admit") +
          button("Refuse", "refuse");
      } else {
        html +=
          "<p>" +
          (j.customer ? "PLAYER" : "NPC") +
          " / " +
          drinks[j.type] +
          " · " +
          Object.values(s.orders).filter((o) => o.k === j.k).length +
          " player orders</p><div class=slip>" +
          recipes[j.type].join(" → ") +
          "</div><p>Glass / " +
          safe(j.mix.join(" + ") || "Empty") +
          "</p>" +
          ["Ice", "Water", "Soda", "Tonic", "Lime", "Berry", "Stir"]
            .map((t) => button(t, "add", t))
            .join("") +
          "<hr>" +
          button("Serve", "serve") +
          button("Reset", "clear");
      }
      html += button("End shift", "leave");
    } else {
      const byDoor = near(p, door(), 3.4),
        byMika = near(p, mika());
      html =
        "<h2>Night shift</h2><p>Walk to a station or jump there below. E interacts. Walk away to end a shift.</p>" +
        button("Bar", "go", "bar") +
        button("Entrance", "go", "door") +
        button("Floor", "go", "floor");
      if (byDoor)
        html +=
          "<hr>" +
          (s.jobs.door ? "Door staffed" : button("Work the door", "door"));
      if (q || byMika)
        html +=
          "<hr><div class=slip>Mika / " +
          (q ? objective(q) : "Hey, could you help me out?") +
          "</div>";
      if (byMika && (!q || q.done || (q.kind === 2 && p.drink === 1)))
        html += button(q ? "Hand in" : "Accept favor", "talk");
      if (q) html += button("Abandon favor", "drop");
      if (!byMika && !q)
        html += "<p>Mika has a favor to ask at the entrance.</p>";
    }
    if (lastPanel !== html) {
      $("shiftBody").innerHTML = html;
      lastPanel = html;
    }
    if (j) $("patience").value = Math.max(0, j.end - s.clock);
    $("shiftPoints").textContent = "SESSION / " + (s.score[id] || 0) + " PTS";
  }
  $("shiftBody").onclick = (e) => {
    const { op, item } = e.target.dataset;
    if (!op) return;
    if (op === "go") {
      if (inBooth) return;
      halt();
      standUp();
      const b = r.bars[0];
      [x, z] =
        item === "bar"
          ? [b.counter - b.side * (r.market ? 0.65 : 1.1), (b.from + b.to) / 2]
          : item === "door"
            ? [
                r.exit[0] + (r.arches ? 1 : 0),
                r.exit[1] - (r.arches ? 0.8 : 1.7),
              ]
            : [0, 10];
      yaw = item === "bar" ? (b.side * Math.PI) / 2 : 0;
      update();
      $("shift").close();
      socialHUD();
      return;
    }
    act(op, { item });
    if (op === "talk" || op === "drop") $("shift").close();
  };
  $("takeBar").onclick = () => {
    $("drinks").close();
    act("bar");
  };
  $("nightShift").onclick = () => {
    $("gameMenu").close();
    halt();
    $("shift").showModal();
    render();
  };
  $("taskHint").onclick = () => $("nightShift").click();
  setInterval(() => {
    maintain();
    render();
  }, 150);
})();
