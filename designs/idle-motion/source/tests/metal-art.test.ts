import { expect, test } from "bun:test";
import { ARTS } from "../src/metal-art/arts.js";

test("eleven pieces of metal art, each named, described and grouped", () => {
  expect(Object.keys(ARTS)).toEqual(["wind", "clouds", "near", "wide", "beach", "ruffled", "night", "dust", "ashes", "rock", "hall"]);
  for (const { set, name, say, make } of Object.values(ARTS)) {
    expect(set && name && say).toBeTruthy();
    expect(typeof make).toBe("function");
  }
});
