import { afterEach, describe, expect, it, vi } from "vitest";
import { hoje } from "./datas.ts";

describe("hoje", () => {
  afterEach(() => vi.useRealTimers());

  it("usa o horário de Brasília mesmo quando já é outro dia em UTC", () => {
    // 23h30 de 10/12 em Brasília = 02h30 de 11/12 em UTC.
    vi.useFakeTimers({ now: new Date("2026-12-11T02:30:00Z") });
    expect(hoje()).toBe("2026-12-10");
  });
});
