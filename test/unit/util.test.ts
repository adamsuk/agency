import { afterEach, describe, expect, it, vi } from "vitest";
import { addDays, dayKey, daysBetween, fmtDay, fmtMins, parseDay, parseMins, plural, relDay } from "../../src/scripts/lib/util.js";

afterEach(() => { vi.useRealTimers(); });

describe("plural", () => {
  it("uses the singular for one only", () => {
    expect(plural(1, "chunk")).toBe("1 chunk");
    expect(plural(0, "chunk")).toBe("0 chunks");
    expect(plural(2, "chunk")).toBe("2 chunks");
    expect(plural(3, "day", "days!")).toBe("3 days!");
  });
});

describe("day keys", () => {
  it("round trip through parseDay", () => {
    for (const k of ["2026-01-01", "2026-02-28", "2026-12-31", "2028-02-29"]) expect(dayKey(parseDay(k))).toBe(k);
  });
  it("pad months and days", () => {
    expect(dayKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
  it("add days across months, years and leap days", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-05-10", 0)).toBe("2026-05-10");
  });
  it("count whole days, even across a clock change", () => {
    // The clocks change in late March and late October in Europe, early March and November in the US.
    expect(daysBetween("2026-03-27", "2026-03-30")).toBe(3);
    expect(daysBetween("2026-10-24", "2026-10-27")).toBe(3);
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
    expect(addDays("2026-03-28", 2)).toBe("2026-03-30");
    expect(daysBetween("2026-01-10", "2026-01-01")).toBe(-9);
  });
  it("format as day and short month", () => {
    expect(fmtDay("2026-12-21")).toBe("21 Dec");
    expect(fmtDay("2026-01-02")).toBe("2 Jan");
  });
  it("describe a day relative to today", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 21, 12));
    expect(relDay("2026-12-21")).toBe("today");
    expect(relDay("2026-12-20")).toBe("overdue");
    expect(relDay("2026-12-22")).toBe("tomorrow");
    expect(relDay("2026-12-24")).toBe("in 3 days");
    expect(relDay("2027-01-03")).toBe("in 13 days");
    expect(relDay("2027-01-04")).toBe("4 Jan");
  });
});

describe("durations", () => {
  it("read a chunk's time as minutes", () => {
    expect(parseMins("30 to 40 minutes")).toBe(35);
    expect(parseMins("60 to 75 minutes")).toBe(67.5);
    expect(parseMins("90 minutes, possibly two sittings")).toBe(90);
    expect(parseMins("about 45 minutes")).toBe(45);
    expect(parseMins("")).toBe(60);
  });
  it("format minutes as hours and minutes", () => {
    expect(fmtMins(35)).toBe("35m");
    expect(fmtMins(59.6)).toBe("1h");
    expect(fmtMins(60)).toBe("1h");
    expect(fmtMins(95)).toBe("1h 35m");
    expect(fmtMins(2472)).toBe("41h 12m");
  });
});
