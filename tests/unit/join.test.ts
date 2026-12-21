import { it, expect } from "vitest";
import { checkCode } from "../../src/demo/join";
it.each([
  [" 482915 ", "valid"],
  ["000000", "expired"],
  ["00000", "invalid"],
  ["", "invalid"],
  ["4829150", "invalid"],
  ["48291a", "invalid"],
])('checks "%s"', (input, result) => expect(checkCode(input)).toBe(result));
