// The host owns the roster, deck transport and role assignments. Audio is tapped before the DJ's local spatial renderer.
(() => {
  const hostId = location.hash.slice(1);
  const joining = /^club-[a-f0-9]{32}$/.test(hostId);
  const uid = () => crypto.randomUUID().replaceAll("-", "");
  const me = joining ? "guest-" + uid() : "club-" + uid();
  const links = new Map();
  let peer,
    upstream,
    live = false,
    dancing = false,
    name = joining ? "Guest" : "DJ",
    operator = joining ? hostId : me;
  let players = [],
    incoming,
    timeout,
    remotePlaying = false;
  const validName = (v) =>
    typeof v === "string"
      ? v
          .replace(/[\x00-\x1F\u202A-\u202E\u2066-\u2069]/g, "")
          .trim()
          .slice(0, 18)
      : "";
  const retry = () => location.reload();
  const status = (s) => ($("network").textContent = s);
  const lights = () => ({
    desk: window.deskState?.(),
    lighting: $("lighting").value,
    style: $("operator").value,
  });
  function applyLights(data) {
    if (!data) return;
    const { lighting, style } = data;
    window.receiveDesk?.(data.desk);
    if (
      !["classic", "fog", "show"].includes(lighting) ||
      !["festival", "cinematic", "disco", "auto", "underground"].includes(style)
    )
      return;
    if ($("lighting").value !== lighting) {
      $("lighting").value = lighting;
      resetLights();
      permissions();
    }
    if ($("operator").value !== style) {
      $("operator").value = style;
      $("operator").onchange();
      permissions();
    }
  }
  function permissions() {
    const allowed = operator === me;
    $("operator").disabled = !allowed;
    $("lxMidi").hidden = $("lxCompact").hidden = !allowed;
    if (!allowed) {
      $("showDialog").classList?.remove("compact");
      $("lxCompact").textContent = "Compact";
    }
    $("lightDesk").disabled = !allowed;
    $("lighting").disabled = !allowed || reduceMotion.matches;
    $("showOptions").textContent = allowed ? "LX desk" : "Flash settings";
  }
  reduceMotion.addEventListener("change", permissions);
  const styles = ["bounce", "shuffle", "pump"],
    reactions = ["👋", "🔥", "❤️", "🙌"];
  let style = styles[0],
    reaction = "",
    timer;
  window.perform = (action) => {
    if (styles.includes(action)) {
      style = action;
      dancing = false;
      $("dance").onclick();
    } else if (reactions.includes(action)) {
      reaction = action;
      clearTimeout(timer);
      timer = setTimeout(() => {
        reaction = "";
        $("toast").textContent = "";
      }, 3000);
    }
    $("toast").textContent = reaction;
  };
  function pose(id, v) {
    if (!v || ![v.x, v.z, v.yaw].every(Number.isFinite)) return;
    const watching = id !== hostId && !!v.watching;
    return {
      watching,
      id,
      name: validName(v.name) || "Guest",
      x: watching
        ? (v.x < 0 ? -1 : 1) * clamp(Math.abs(v.x), 0.85, 3.8)
        : window.venueKey === "arches"
          ? clamp(v.x, -35.5, 20.5)
          : window.venueKey === "market"
            ? clamp(v.x, -11.96, 11.96)
            : window.venueKey === "glade"
              ? clamp(v.x, -18.4, 18.4)
              : clamp(v.x, -8.28, 8.28),
      z: watching
        ? 1.12
        : id === hostId && v.booth
          ? 1.04
          : clamp(
              v.z,
              0.7,
              window.venueKey === "arches"
                ? 52.92
                : window.venueKey === "market"
                  ? 35.4
                  : ["relay", "glade", "tunnel"].includes(window.venueKey)
                    ? 39.2
                    : 26.46,
            ),
      booth: id === hostId && !!v.booth,
      yaw: clamp(v.yaw, -Math.PI, Math.PI),
      outfit: /^([0-5]){5}$/.test(String(v.outfit))
        ? String(v.outfit)
        : "00000",
      seat:
        Number.isInteger(v.seat) &&
        r.chairs[v.seat] &&
        Math.hypot(v.x - r.chairs[v.seat].x, v.z - r.chairs[v.seat].z) < 0.5
          ? v.seat
          : -1,
      drink: [1, 2, 3].includes(v.drink) ? v.drink : 0,
      order: Number.isFinite(v.order) ? v.order : 0,
      serving: [1, 2, 3].includes(v.serving) ? v.serving : 0,
      sip: Number.isFinite(v.sip) ? v.sip : 0,
      flirt: v.flirt===true,
      busy: v.busy !== false,
      dance: !!v.dance,
      style: styles.includes(v.style) ? v.style : styles[0],
      reaction: reactions.includes(v.reaction) ? v.reaction : "",
    };
  }
  function self() {
    return {
      ...window.social,
      flirt: $("flirt")?.checked===true,
      busy:
        inBooth || document.hidden || !!document.querySelector("dialog[open]"),
      id: me,
      watching: !!window.watching,
      x: window.watching ? 1.2 : x,
      z: window.watching ? 1.12 : z,
      yaw,
      dance: dancing,
      style,
      reaction,
      booth: !!window.atDecks,
      name,
    };
  }
  window.localPose = self;
  window.activityPlayers = () => [self(), ...Array.from(links.values(), e => e.player)];
  window.sendActivity = (activity) => {
    if (!joining) window.activities.decide(self(), activity);
    else if (live) send(upstream, { activity, pose: self() });
  };
  const owners = { A: me, B: me };
  const mask = (id) => ["A", "B"].filter((k) => owners[k] === id).join("");
  const mixerOwner = () => (owners.A === owners.B ? owners.A : me);
  function grant(id, keys) {
    for (const k of keys) {
      owners[k] = id;
      window.resetTransfer?.(k);
    }
    window.setDeckRights?.(mask(me), mixerOwner() === me);
    renderRoster();
    tick();
  }
  window.sendDJ = async (command) => {
    if (!joining || !upstream?.open) throw Error();
    const link = upstream;
    for (let i = 0; link.dataChannel?.bufferedAmount > 24000; i++) {
      if (i > 400 || !link.open) throw Error();
      await new Promise((resolve) => setTimeout(resolve, 16));
    }
    link.send({ command });
  };
  function renderRoster() {
    $("list").replaceChildren();
    for (const p of players) {
      const row = document.createElement("p");
      row.textContent =
        p.name +
        (p.id === me ? " (you)" : "") +
        (p.id === (joining ? hostId : me) ? " • Host" : "") +
        (mask(p.id) ? " • DJ " + mask(p.id) : "") +
        (operator === p.id ? " • Lights" : "");
      if (!joining && operator !== p.id) {
        const btn = document.createElement("button");
        btn.textContent = p.id === me ? "Take lights" : "Give lights";
        btn.onclick = () => {
          operator = p.id;
          window.releaseHits?.(true);
          permissions();
          renderRoster();
        };
        row.append(btn);
      }
      if (!joining)
        for (const keys of ["A", "B", "AB"]) {
          if ([...keys].every((k) => owners[k] === p.id)) continue;
          const btn = document.createElement("button");
          btn.textContent =
            (p.id === me ? "Take " : "Give ") + (keys === "AB" ? "DJ" : keys);
          btn.onclick = () => grant(p.id, keys);
          row.append(btn);
        }
      $("list").append(row);
    }
  }
  $("roster").onclick = () => {
    renderRoster();
    $("players").showModal();
  };
  $("leave").onclick = () => location.assign(location.pathname + "?solo");
  $("dance").onclick = () => {
    window.standUp?.();
    dancing = !dancing;
    if (!reaction) $("toast").textContent = "";
    $("dance").setAttribute("aria-pressed", dancing);
    $("dance").textContent = dancing ? style + " ♫" : "Dance ♫";
  };
  $("alias").value = name;
  $("connect").onclick = () => $("party").showModal();
  $("invite").onclick = async () => {
    const url = location.origin + location.pathname + "#" + me;
    try {
      await navigator.clipboard.writeText(url);
      $("invite").textContent = "Copied ✓";
      setTimeout(() => ($("invite").textContent = "Copy invite"), 1800);
    } catch {
      prompt("Share this invite", url);
    }
  };
  function showPlayers(next) {
    const changed =
      players.length !== next.length ||
      next.some(
        (v, i) => players[i]?.id !== v.id || players[i]?.name !== v.name,
      );
    players = next;
    window.others = players.filter((p) => p.id !== me);
    // Resolve simultaneous claims in host roster order. An older roster
    // without our seat claim is still in flight immediately after sitting.
    if (window.social?.seat >= 0) {
      const owner = players.find((p) => p.seat === window.social.seat);
      if (owner && owner.id !== me) window.standUp();
    }
    $("roster").textContent = "Floor · " + players.length;
    if (changed && $("players").open) renderRoster();
    window.syncPeople(
      players
        .filter((p) => p.id !== me)
        .map((p) => ({ ...p, assigned: mask(p.id) })),
      joining ? hostId : me,
      operator,
    );
  }
  window.drawGuests = (m) => {
    for (const p of players)
      if (p.id !== me) {
        m.fillStyle = p.id === (joining ? hostId : me) ? "#ffc466" : "#ff66cd";
        m.fillRect(mapX(p.x) - 5, mapZ(p.z) - 5, 10, 10);
      }
  };
  function send(link, data) {
    if (link?.open && !(link.dataChannel?.bufferedAmount > 32000))
      link.send(data);
  }
  // Estimate host clock offset with the lowest round-trip sample in a
  // rolling window. Lighting frames use host monotonic time, not wall time.
  const seconds = () =>
    globalThis.performance?.now() / 1000 || Date.now() / 1000;
  let nextProbe = 0,
    releaseAt = Infinity;
  const samples = [];
  window.sendLX = () => {
    if (!live || operator !== me) return;
    if (joining) send(upstream, { pose: self(), lights: lights() });
  };
  function tick() {
    if (!live) return;
    if (!joining && operator !== me && seconds() > releaseAt) {
      releaseAt = Infinity;
      window.releaseHits?.(true);
    }
    if (joining) {
      if (seconds() >= nextProbe) {
        send(upstream, { probe: seconds() });
        nextProbe = seconds() + (samples.length < 4 ? 0.35 : 3);
      }
      send(upstream, {
        pose: self(),
        lights: operator === me ? lights() : null,
      });
      return;
    }
    showPlayers([self(), ...Array.from(links.values(), (v) => v.player)]);
    const onAir = !!source && (window.audibleMix?.() ?? true);

    const packet = {
      owners,
      activities: window.activities?.snapshot(),
      reactionTime: window.dropTime,
      equipment: window.mixerState?.(),
      venue: window.venueKey,
      players,
      operator,
      lights: lights(),
      frame: onAir ? window.lxFrame : null,
      playing: onAir,
      title: onAir ? $("name").textContent.slice(0, 72) : "DJ stream",
      crowd: people,
    };
    const snapshot =
      owners.A !== me || owners.B !== me ? window.boothSnapshot?.() : null;
    for (const { link } of links.values()) {
      if (mask(link.peer)) send(link, { ...packet, boothState: snapshot });
      else send(link, packet);
    }
  }
  let failed = false;
  function fail(reason) {
    if (failed) return;
    failed = true;
    clearTimeout(timeout);
    live = false;
    window.liveMusic = false;
    incoming?.disconnect();
    peer?.destroy();
    window.broadcast = null;
    status(reason);
    $("party").showModal();
    $("warning").textContent = reason;
    $("connect").hidden = false;
    $("connect").textContent = "Retry";
    $("connect").onclick = retry;
    $("enter").disabled = false;
    $("enter").textContent = "Reload to retry";
    $("enter").onclick = retry;
    $("invite").hidden = true;
    showPlayers([self()]);
    resetLights();
  }
  function connected() {
    clearTimeout(timeout);
    if (joining && !incoming)
      timeout = setTimeout(
        () => fail("Audio timed out • try a hotspot or TURN relay"),
        35000,
      );
    live = true;
    $("connect").hidden = true;
    $("invite").hidden = joining;
    $("party").close();
    permissions();
    status(joining ? "Connected" : "DJ • Live");
    tick();
  }
  function accept(link) {
    if (
      !live ||
      joining ||
      links.size >= 7 ||
      links.has(link.peer) ||
      !/^guest-[a-f0-9]{32}$/.test(link.peer)
    ) {
      link.close();
      return;
    }
    const entry = { link, player: { ...self(), name: "Guest", id: link.peer } };
    links.set(link.peer, entry);
    link.on("data", (v) => {
      if (Number.isFinite(v?.probe)) {
        send(link, { echo: v.probe, host: seconds() });
        return;
      }
      if (v?.command) {
        const allowed = (id) =>
          links.get(link.peer) === entry &&
          (id === "cross" || id === "middle"
            ? mixerOwner() === link.peer
            : owners[id[0]] === link.peer);
        window.applyDJ?.(link.peer, v.command, allowed, (text) =>
          send(link, { djNote: text }),
        );
        return;
      }
      const p = pose(link.peer, v?.pose);
      if (!p) return;
      p.name = entry.alias ??= p.name;
      if (p.watching) {
        const index = [...links.keys()].indexOf(link.peer);
        p.x = (index % 2 ? -1 : 1) * (0.9 + 0.74 * Math.floor(index / 2));
      }
      entry.player = p;
      if (v.activity && links.get(link.peer) === entry)
        window.activities?.decide(p, v.activity);
      if (link.peer === operator && v.lights) {
        applyLights(v.lights);
        releaseAt = seconds() + 0.8;
      }
    });
    function remove() {
      if (links.get(link.peer) !== entry) return;
      links.delete(link.peer);
      window.activities?.remove(link.peer);
      if (mask(link.peer)) grant(me, mask(link.peer));
      entry.call?.close();
      if (operator === link.peer) {
        operator = me;
        window.releaseHits?.(true);
        permissions();
      }
      tick();
    }
    link.on("close", remove);
    link.on("error", remove);
    entry.call = peer.call(link.peer, window.broadcast.stream);
    entry.call?.on("error", () => link.close());
    tick();
  }
  function receive(packet) {
    if (!packet) return;
    if (typeof packet.djNote === "string") {
      $("mixNote").textContent = packet.djNote.slice(0, 100);
      return;
    }
    if (Number.isFinite(packet.echo) && Number.isFinite(packet.host)) {
      const now = seconds(),
        rt = now - packet.echo;
      if (rt >= 0 && rt < 2) {
        samples.push({ rt, offset: packet.host - (now + packet.echo) / 2 });
        if (samples.length > 12) samples.shift();
        const best = samples.reduce((a, b) => (a.rt < b.rt ? a : b));
        window.lxOffset = best.offset;
        window.lxLatency = Math.min(0.25, best.rt / 2);
      }
      return;
    }
    if (packet.frame && Number.isFinite(packet.frame.now)) {
      window.lxOffset ??= packet.frame.now - seconds();
      window.lxFrame = packet.frame;
    } else if (packet.frame === null) window.lxFrame = null;
    if (!Array.isArray(packet.players)) return;
    const handoff = operator !== packet.operator;
    window.switchClub?.(packet.venue);
    window.activities?.receive(packet.activities);
    window.receiveMixer?.(packet.equipment);
    if (packet.owners) {
      const changed =
        owners.A !== packet.owners.A || owners.B !== packet.owners.B;
      owners.A = packet.owners.A;
      owners.B = packet.owners.B;
      if (changed) {
        window.setDeckRights?.(mask(me), mixerOwner() === me);
        if ($("players").open) renderRoster();
      }
      if (mask(me)) window.receiveBooth?.(packet.boothState);
    }
    if (operator !== packet.operator) {
      operator = packet.operator;
      permissions();
      if ($("players").open) renderRoster();
    }
    if (operator !== me || handoff) applyLights(packet.lights);
    showPlayers(
      packet.players
        .slice(0, 8)
        .map((p) => pose(p.id, p))
        .filter(Boolean),
    );
    $("name").textContent = validName(packet.title) || "DJ stream";
    if (Number.isFinite(packet.reactionTime))
      window.dropTime = packet.reactionTime;
    remotePlaying = !!packet.playing;
    window.liveMusic = !!incoming && remotePlaying;
    status(
      !incoming ? "Linking audio…" : remotePlaying ? "● Live" : "DJ paused",
    );
    if (!window.liveMusic) {
      resetLights();
      permissions();
    }
    const density = clamp(packet.crowd, 0, 1);
    if (Number.isFinite(density) && density !== people) {
      $("crowd").value = Math.round(density * 100);
      $("crowd").oninput();
      $("crowd").onchange();
    }
  }
  function receiveCall(call) {
    if (!joining || call.peer !== hostId || incoming) {
      call.close();
      return;
    }
    call.on("stream", (stream) => {
      if (incoming) return;
      clearTimeout(timeout);
      // Chromium needs the remote track attached to a media element for playout.
      const sink = $("stream");
      sink.srcObject = stream;
      sink.muted = true;
      sink.play().catch(() => {});
      incoming = ctx.createMediaStreamSource(stream);
      analyser = new AnalyserNode(ctx, {
        fftSize: 1024,
        smoothingTimeConstant: 0.26,
        maxDecibels: -6,
      });
      incoming.connect(analyser);
      incoming.connect(bass);
      window.liveMusic = remotePlaying;
    });
    call.on("close", () => {
      if (live) fail("DJ stream ended");
    });
    call.on("error", () => fail("Audio connection failed"));
    call.answer(undefined, {
      sdpTransform: (s) =>
        s.replace(
          /a=fmtp:(\d+) ([^\r\n]*useinbandfec[^\r\n]*)/g,
          "a=fmtp:$1 $2;stereo=1;maxaveragebitrate=192000",
        ),
    });
  }
  function connectionOptions() {
    const options = window.clubSignal || {};
    const config = options.config || {};
    const iceServers = [...(config.iceServers ?? [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun.cloudflare.com:3478" },
    ])];
    const raw = $("turnUrls").value.trim();
    const username = $("turnUser").value.trim();
    const credential = $("turnPass").value;
    if (raw || username || credential) {
      const urls = raw.split(/\s+/);
      if (!username || !credential || urls.some(url => !/^turns?:[^/\s@]+$/i.test(url)))
        throw new Error("Enter TURN URLs, username and temporary password.");
      iceServers.push({ urls, username, credential });
    }
    return { ...options, config: { ...config, iceServers } };
  }
  $("enter").onclick = async () => {
    let options;
    try {
      options = connectionOptions();
    } catch (error) {
      $("warning").textContent = error.message;
      return;
    }
    $("enter").disabled = true;
    $("warning").textContent = "Connecting…";
    name = validName($("alias").value) || name;
    try {
      await ready();
      if (!joining) {
        window.broadcast = ctx.createMediaStreamDestination();
        (window.clubMixer || source)?.connect(window.broadcast);
      }
      timeout = setTimeout(
        () => fail("Signaling timed out • check internet access and retry"),
        25000,
      );
      peer = new Peer(me, options);
      $("turnPass").value = "";
      peer.on("call", receiveCall);
      peer.on("connection", (link) => link.on("open", () => accept(link)));
      peer.on("error", (err) => {
        if (!live || joining)
          fail(
            err.type === "peer-unavailable"
              ? "DJ offline or link expired"
              : "Connection failed • " + err.type,
          );
        else status("Guest link failed");
      });
      peer.on("disconnected", () => {
        if (live) {
          status("Signaling offline");
          $("invite").hidden = true;
        }
      });
      peer.on("open", () => {
        if (!joining) {
          connected();
          return;
        }
        if (upstream) return;
        clearTimeout(timeout);
        timeout = setTimeout(
          () => fail("Couldn’t reach the DJ • check the invite, try a hotspot or configure a TURN relay"),
          35000,
        );
        upstream = peer.connect(hostId, {
          reliable: true,
          serialization: "json",
        });
        upstream.on("data", receive);
        upstream.on("open", connected);
        upstream.on("close", () => {
          if (live) fail("DJ left or floor full");
        });
      });
    } catch (e) {
      fail(e.message);
    }
  };
  if (joining) {
    window.guestMode = true;
    $("partyTitle").textContent = "Join the floor";
    $("enter").textContent = "Join & listen";
    $("connect").textContent = "Join party";
    $("name").textContent = "Waiting for DJ";
    $("type").textContent = "Live stream";
    for (const id of ["play", "upload", "file", "timeline"])
      $(id).hidden = true;
    $("crowd").disabled = true;
    $("leave").textContent = "Leave party";
    permissions();
    move(Math.random() * 4 - 2, 9 + Math.random() * 5);
    $("party").showModal();
  } else {
    $("leave").textContent = "Reset session";
    showPlayers([self()]);
  }
  window.addEventListener("pagehide", () => {
    live = false;
    peer?.destroy();
  });
  setInterval(tick, 100);
  if (!joining)
    setInterval(() => {
      if (
        !live ||
        !source ||
        !window.lxFrame ||
        !links.size ||
        window.audibleMix?.() === false
      )
        return;
      for (const { link } of links.values())
        send(link, { frame: window.lxFrame });
    }, 50);
})();
