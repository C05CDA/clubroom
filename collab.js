// One transport and one master stream. Delegation changes control rights only.
// The room uses PeerJS JSON serialization. Encode bounded byte slices only.
const encodeDJ = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
function decodeDJ(text, max) {
  if (typeof text !== "string" || text.length > Math.ceil(max / 3) * 4)
    return null;
  try {
    return Uint8Array.from(atob(text), (ch) => ch.charCodeAt(0));
  } catch {
    return null;
  }
}
const panel = $("console");
const deckControls = new Map();
for (const el of panel.querySelectorAll(
  ".deck button,.deck input:not([type=file]),#lineFaders input,#middle,#cross",
)) {
  if (!/Load$|Phones$/.test(el.id)) deckControls.set(el.id, el);
}
const isBus = (id) => id === "cross" || id === "middle";
window.guestDecks = "";
function rights(mask, bus) {
  const change = !DJ && window.guestDecks !== mask;
  if (!DJ) window.guestDecks = mask;
  for (const [id, el] of deckControls)
    el.disabled = isBus(id) ? !bus : !mask.includes(id[0]);
  for (const d of decks) {
    $(d.id + "Phones").disabled = !DJ;
    $(d.id + "Load").disabled = !mask.includes(d.id);
  }
  $("djRights").textContent =
    (mask.split("").join(" + ") || "View only") +
    (bus ? " · Mixer" : " · Decks");
  if (DJ) {
    for (const id of ["play", "file", "upload", "seek"])
      $(id).disabled = mask !== "AB";
  } else if (change) {
    $("booth").textContent = mask ? "DJ booth" : "Watch DJ";
    if (inBooth) booth(true);
    else if (mask) $("booth").textContent = "DJ " + mask + " · Booth";
    note(
      mask
        ? "Deck " + mask + " • Load sends audio to the host • Room monitor only"
        : "Watch DJ",
    );
  }
}
rights(DJ ? "AB" : "", DJ);
function remoteTime(d) {
  if (!d.clip) return 0;
  let t = d.offset + (d.running ? clamp(lxTime() - d.at, 0, 0.4) * d.rate : 0);
  if (d.loop && t >= d.loop.end)
    t = d.loop.start + ((t - d.loop.start) % (d.loop.end - d.loop.start));
  return t % d.clip.duration;
}
window.boothSnapshot = () => ({
  at: lxTime(),
  values: Object.fromEntries(
    [...deckControls]
      .filter(([, el]) => el.type === "range")
      .map(([id, el]) => [id, +el.value]),
  ),
  rows: decks.map((d) => {
    const t = position(d);
    return {
      duration: d.clip?.duration || 0,
      offset: t,
      rate: d.rate,
      running: !!d.node,
      cue: d.cue,
      locked: d.locked,
      hot: d.hot,
      erase: d.erase,
      loop: d.loop,
      effect: d.effect,
      amount: d.amount,
      division: d.division,
      period: d.score?.period,
      origin: d.score?.offset,
      rgb: encodeDJ(rgbStrip(d, t)),
      peaks: encodeDJ(Uint8Array.from(d.peaks, (x) => x * 255)),
    };
  }),
});
window.receiveBooth = (packet) => {
  if (DJ || !packet || !Array.isArray(packet.rows) || packet.rows.length !== 2)
    return;
  for (const [id, el] of deckControls)
    if (
      el.type === "range" &&
      !el.matches(":active") &&
      Number.isFinite(packet.values[id])
    ) {
      el.value = packet.values[id];
      fill(el);
      if ($(id + "Val"))
        $(id + "Val").textContent =
          el.value + (/Tempo|Level|Wet/.test(id) ? "%" : " dB");
    }
  for (const [i, d] of decks.entries()) {
    const row = packet.rows[i];
    if (
      !row ||
      !Array.isArray(row.hot) ||
      row.hot.length !== 8 ||
      !Number.isFinite(row.duration)
    )
      continue;
    for (const k of [
      "offset",
      "rate",
      "running",
      "cue",
      "locked",
      "hot",
      "erase",
      "loop",
      "effect",
      "amount",
      "division",
    ])
      d[k] = row[k];
    d.at = packet.at;
    d.clip = row.duration > 0 ? { duration: row.duration } : null;
    d.score =
      row.period >= 0.15 && row.period <= 2
        ? { period: row.period, offset: row.origin }
        : null;
    d.rgb = decodeDJ(row.rgb, 1800);
    d.peaks = Array.from(decodeDJ(row.peaks, 320) || [], (v) => v / 255);
    const id = d.id,
      t = remoteTime(d),
      p = d.clip ? t / row.duration : 0;
    $(id + "Name").textContent = d.clip ? "Room track " + id : "Empty deck";
    $(id + "Time").textContent = time(t) + " / " + time(row.duration);
    $(id + "Bpm").textContent = d.score
      ? ((60 * d.rate) / d.score.period).toFixed(1) + " BPM"
      : "— BPM";
    $(id + "Play").textContent = d.running ? "Pause" : "Play";
    $(id + "Play").classList.toggle("lit", !!d.running);
    $(id + "Sync").classList.toggle("lit", !!d.locked);
    if (!$(id + "Seek").matches(":active")) $(id + "Seek").value = p * 1000;
    paintPads(d);
    scope($(id + "Wave"), d, p);
  }
  for (const [i, d] of decks.entries()) {
    const ref = decks[1 - i],
      out = $(d.id + "Delta");
    out.textContent = "";
    if (d.score && ref.score) {
      const beat = (a) => (remoteTime(a) - a.score.offset) / a.score.period;
      const delta = beat(d) - beat(ref);
      out.textContent =
        Math.round(
          (((delta - Math.round(delta)) * d.score.period) / d.rate) * 1000,
        ) + " ms";
    }
  }
  $("masterMeter").value = energy;
};
const transferLimit = 48 * 1024 * 1024;
const transfers = new Map();
window.resetTransfer = (id) => transfers.delete(id);
window.applyDJ = async (peer, msg, allowed, reply) => {
  if (!DJ || !msg || typeof msg.id !== "string" || !allowed(msg.id)) return;
  const id = msg.id;
  if (msg.file && ["A", "B"].includes(id)) {
    const d = decks[id === "A" ? 0 : 1];
    const error = (text) => {
      transfers.delete(id);
      reply(text);
    };
    if (msg.file === "start") {
      if (
        d.node ||
        !Number.isInteger(msg.size) ||
        msg.size < 1 ||
        msg.size > transferLimit
      )
        return error("Pause the destination deck first • 48 MiB max");
      transfers.set(id, { peer, size: msg.size, received: 0, parts: [] });
      return;
    }
    const job = transfers.get(id);
    if (!job || job.peer !== peer || job.decoding) return;
    if (msg.file === "data") {
      const bytes = decodeDJ(msg.bytes, 8192)?.buffer;
      if (
        !(bytes instanceof ArrayBuffer) ||
        bytes.byteLength < 1 ||
        bytes.byteLength > 8192 ||
        job.received + bytes.byteLength > job.size
      )
        return error("Invalid transfer");
      job.parts.push(bytes);
      job.received += bytes.byteLength;
      return;
    }
    if (msg.file !== "end" || job.received !== job.size)
      return error("Incomplete transfer");
    job.decoding = true;
    try {
      await ensureMixer();
      const clip = await ctx.decodeAudioData(
        await new Blob(job.parts).arrayBuffer(),
      );
      if (transfers.get(id) !== job || !allowed(id)) return;
      if (d.node || clip.numberOfChannels > 2)
        return error("Cannot replace playing deck or load multichannel audio");
      assign(d, clip, "Guest track " + id);
      transfers.delete(id);
      reply("Deck " + id + " ready");
    } catch {
      if (transfers.get(id) === job) error("Could not decode track");
    }
    return;
  }
  const el = deckControls.get(id);
  if (!el) return;
  if (el.type === "range") {
    if (!Number.isFinite(msg.value)) return;
    el.value = msg.value;
    el.oninput?.({ target: el });
  } else if (el.onclick) {
    if (id.endsWith("Play") && !decks[id[0] === "A" ? 0 : 1].clip)
      return reply("Load the deck first");
    await el.onclick({ shiftKey: msg.shift === true });
  }
};
if (!DJ) {
  $("floor").onclick = () => booth(false);
  $("boothVol").oninput = (e) => {
    $("vol").value = e.target.value;
    $("vol").dispatchEvent(new Event("input"));
  };
  for (const d of decks) {
    $(d.id + "File").onchange = async (e) => {
      const file = e.target.files[0];
      e.target.value = "";
      if (!file || !window.guestDecks.includes(d.id)) return;
      if (d.running || file.size > transferLimit)
        return note("Pause the destination deck first • 48 MiB max");
      if (
        !confirm(
          "Send this audio file to the room host for playback on deck " +
            d.id +
            "?",
        )
      )
        return;
      const send = async (data) => {
        if (!window.guestDecks.includes(d.id)) throw Error();
        await window.sendDJ({ id: d.id, ...data });
      };
      try {
        await send({ file: "start", size: file.size });
        for (let i = 0; i < file.size; i += 8192) {
          await send({
            file: "data",
            bytes: encodeDJ(await file.slice(i, i + 8192).arrayBuffer()),
          });
          note(
            "Sending " + d.id + " • " + Math.floor((100 * i) / file.size) + "%",
          );
        }
        note("Decoding on host…");
        await send({ file: "end" });
      } catch {
        note("Transfer interrupted");
      }
    };
  }
  for (const [id, el] of deckControls) {
    el.ondblclick = null;
    const send = (e) => {
      if (!el.disabled)
        window
          .sendDJ({ id, value: +el.value, shift: e?.shiftKey })
          .catch(() => note("Connection busy"));
    };
    if (el.type === "range") el.oninput = send;
    else el.onclick = send;
  }
}
window.setDeckRights = rights;
