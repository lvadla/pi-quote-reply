import assert from "node:assert/strict";
import test from "node:test";
import { AssistantMessageComponent, createHarness } from "./helpers.mjs";

test("Inactive quote mode leaves normal transcript rendering unchanged", async (t) => {
  const h = createHarness();
  t.after(() => h.stop());
  const normal = new AssistantMessageComponent(undefined, true);
  const update = (message, streaming = false) => {
    normal.updateContent(message, streaming);
    h.latest.updateContent(message, streaming);
    h.tui.renderNow();
    h.events.get("tool_execution_start")();
    h.events.get("turn_end")();
  };
  const assertInactive = () => {
    const width = h.terminal.columns - 1;
    assert.deepEqual(h.latest.render(width), normal.render(width));
    assert.deepEqual(h.widgets.render(width), []);
  };
  for (let i = 0; i < 6; i++) {
    h.terminal.columns = i % 2 ? 100 : 72;
    update(h.message(`Ordinary response ${i}.\n\n- Item one\n- Item two`), i < 5);
    assertInactive();
  }
  for (const event of ["session_compact", "session_before_switch", "session_before_tree"])
    h.events.get(event)();
  assertInactive();
  await h.commands.get("quote").handler("", h.ctx);
  h.input("\r");
  h.input("\t"); // Queue a selection frame, then close before it runs.
  h.input("\x03");
  update(h.message("An ordinary message after quoting."));
  await new Promise(resolve => setTimeout(resolve, 30));
  assertInactive();
});
