import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import { miniInterrogationMachine } from "./mini-interrogation";

function start() {
  const actor = createActor(miniInterrogationMachine, { input: { correctId: "sunlight" } });
  actor.start();
  return actor;
}

describe("mini interrogation machine", () => {
  it("starts on the lie and ignores picks before a clue is found", () => {
    const a = start();
    expect(a.getSnapshot().value).toBe("lie");
    a.send({ type: "PICK", id: "sunlight" });
    expect(a.getSnapshot().value).toBe("lie");
  });

  it("goes lie → reply → caught with the right reply", () => {
    const a = start();
    a.send({ type: "FIND_CLUE" });
    expect(a.getSnapshot().value).toBe("reply");
    a.send({ type: "PICK", id: "sunlight" });
    expect(a.getSnapshot().value).toBe("caught");
    expect(a.getSnapshot().context.picked).toBe("sunlight");
  });

  it("a wrong reply lands in wrong, records it once, and allows another try", () => {
    const a = start();
    a.send({ type: "FIND_CLUE" });
    a.send({ type: "PICK", id: "soil" });
    expect(a.getSnapshot().value).toBe("wrong");
    a.send({ type: "PICK", id: "soil" });
    a.send({ type: "PICK", id: "water" });
    expect(a.getSnapshot().context.tried).toEqual(["soil", "water"]);
    expect(a.getSnapshot().context.picked).toBe("water");
    a.send({ type: "PICK", id: "sunlight" });
    expect(a.getSnapshot().value).toBe("caught");
  });

  it("reset returns to the lie and clears tries", () => {
    const a = start();
    a.send({ type: "FIND_CLUE" });
    a.send({ type: "PICK", id: "soil" });
    a.send({ type: "RESET" });
    expect(a.getSnapshot().value).toBe("lie");
    expect(a.getSnapshot().context).toMatchObject({ tried: [], picked: null });
  });

  it("caught ignores further picks", () => {
    const a = start();
    a.send({ type: "FIND_CLUE" });
    a.send({ type: "PICK", id: "sunlight" });
    a.send({ type: "PICK", id: "soil" });
    expect(a.getSnapshot().value).toBe("caught");
  });
});
