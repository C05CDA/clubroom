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
