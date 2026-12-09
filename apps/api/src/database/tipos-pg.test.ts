import { describe, expect, it } from "vitest";
import { lerBigint } from "./tipos-pg.ts";

describe("lerBigint", () => {
  it("converte centavos, inclusive negativos", () => {
    expect(lerBigint("123456")).toBe(123456);
    expect(lerBigint("-990")).toBe(-990);
  });

  it("recusa valores que perderiam precisão", () => {
    expect(() => lerBigint("9007199254740993")).toThrow(RangeError);
  });
});
