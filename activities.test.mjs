import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

let clock = 0,
  tick,
  random = 0;
const bartender = { id: "barista", x: 1, z: 2 },
  guest = { id: "visitor", name: "Guest", x: 1, z: 2 };
const guard = { id: "guard", x: 0, z: 20 };
const context = {
  $: () => ({}),
  setInterval: (fn) => (tick = fn),
  performance: { now: () => clock },
  giveDrink: () => {},
  localPose: () => guest,
  activityPlayers: () => [guest, guard, bartender],
  Math: Object.assign(Object.create(Math), { random: () => random }),
  clubs: { pulse: {}, tunnel: {} },
  venueKey: "pulse",
  r: { exit: [0, 20], bars: [{ counter: 2, side: 1, from: 1, to: 3 }] },
};
context.window = context;
context.blocked = () => false;
vm.runInNewContext(
  readFileSync(new URL("./chatter.js", import.meta.url), "utf8"),
  context,
);
vm.runInNewContext(
  readFileSync(new URL("./activities.js", import.meta.url), "utf8"),
  context,
);
const game = context.activities,
  state = game.snapshot();
const run = (p, op, extra = {}) =>
  game.decide(p, { op, venue: "pulse", seq: game.job(p.id)?.seq, ...extra });
run(guard, "bar");
assert.equal(game.job(guard.id), undefined);
run(bartender, "bar");
run(guest, "bar");
assert.equal(state.jobs[0].owner, bartender.id);
run(guard, "door");
const seq = state.jobs.door.seq;
run(guard, "admit");
run(guard, "admit", { seq });
assert.equal(state.arrivals.length, 1);
assert.equal(state.score.guard, 3);
run(guest, "order", { type: 1 });
run(bartender, "serve");
assert.equal(state.served.visitor, undefined);
for (const item of ["Ice", "Water"]) run(bartender, "add", { item });
run(bartender, "serve");
assert.equal(state.served.visitor.type, 1);
assert.equal(state.score.barista, 5);
clock = 31000;
tick();
assert.match(state.notes.guard, /Time up/);
game.remove(bartender.id);
assert.equal(state.jobs[0], undefined);
for (let kind = 0; kind < 3; kind++) {
  random = (kind + 0.1) / 3;
  Object.assign(guest, game.mika());
  run(guest, "talk");
  assert.equal(state.quests.visitor.kind, kind);
  run(guest, "talk");
  assert.ok(state.quests.visitor);
  if (kind === 2) guest.drink = 1;
  else {
    Object.assign(guest, game.target[kind]);
    run(guest, "talk");
    assert.ok(state.quests.visitor.done);
    Object.assign(guest, game.mika());
  }
  run(guest, "talk");
  assert.equal(state.quests.visitor, undefined);
}
assert.equal(state.score.visitor, 30);
assert.equal(state.served.visitor.type, 0);
console.log(
  "Shift ownership, service, timeouts, admission replay and all favors passed.",
);

// A passing dancer may ask only after a quiet interval and a physical approach.
random = 0.5;
context.activityPlayers = () => [guest];
Object.assign(guest, { x: 0, z: 13, yaw: 0, drink: 0, busy: true });
const dancer = { x: 2, z: 9, i: 0, activity: "dance" };
context.nightCrowd = { people: [dancer], clear: () => true };
function advance(seconds) {
  clock += seconds * 1000;
  tick();
}
advance(0);
advance(310);
assert.equal(state.offers.visitor, undefined);
guest.busy = false;
advance(4);
assert.equal(state.offers.visitor, undefined);
advance(3);
const offer = state.offers.visitor;
assert.equal(offer.ready, false);
run(guest, "accept", { seq: offer.seq });
assert.equal(state.quests.visitor, undefined);
Object.assign(dancer, { x: offer.x, z: offer.z });
advance(1);
assert.ok(offer.ready);
run(guest, "decline", { seq: offer.seq });
assert.equal(state.offers.visitor, undefined);
dancer.x = 3;
advance(60);
assert.equal(state.offers.visitor, undefined);
advance(245);
const next = state.offers.visitor;
Object.assign(dancer, { x: next.x, z: next.z });
advance(1);
run(guest, "accept", { seq: next.seq });
assert.equal(state.quests.visitor.npc, 0);
Object.assign(guest, game.target[1]);
run(guest, "talk");
Object.assign(guest, { x: 0, z: 13 });
run(guest, "talk");
assert.equal(state.score.visitor, 40);
console.log(
  "Idle gate, arrival, decline, cooldown and walk-up hand-in passed.",
);
Object.assign(dancer, { x: 0, z: 11.5 });
run(guest, "greet", { npc: 0 });
const chat = state.offers.visitor;
assert.ok(chat.chat);
const rival = { ...guest, id: "other" };
run(rival, "greet", { npc: 0 });
assert.equal(state.offers.other, undefined);
run(guest, "accept", { seq: chat.seq });
assert.equal(state.quests.visitor, undefined);
run(guest, "reply", { seq: chat.seq, choice: 1 });
assert.equal(chat.choice, 1);
const old = chat.topic;
run(guest, "more", { seq: chat.seq });
assert.notEqual(chat.topic, old);
run(guest, "bye", { seq: chat.seq });
assert.equal(state.offers.visitor, undefined);
random = 0.1;
dancer.x = 3;
advance(320);
const visit = state.offers.visitor;
assert.ok(visit.chat);
assert.ok(!context.chatter.cards[visit.topic][5]);
Object.assign(dancer, { x: visit.x, z: visit.z });
advance(1);
assert.ok(visit.ready);
advance(19);
assert.equal(state.offers.visitor, undefined);
assert.equal(state.quests.visitor, undefined);
console.log(
  "Dialogue branches, exclusive chats, unprompted chat and expiry passed.",
);
