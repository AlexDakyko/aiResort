import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeScreenState,
  roleForScreen,
  startScreens,
} from "./state.mjs";

test("infers role from role-specific screen", () => {
  assert.equal(roleForScreen("P-01"), "patient");
  assert.equal(roleForScreen("SA-05"), "superadmin");
  assert.equal(roleForScreen("A-03"), "accountant");
  assert.equal(roleForScreen("G-01"), null);
});

test("normalizes mismatched role and role-specific screen", () => {
  assert.deepEqual(
    normalizeScreenState({
      role: "patient",
      screen: "SA-09",
      viewport: "desktop",
      state: "loaded",
      note: "",
    }),
    {
      role: "superadmin",
      screen: "SA-09",
      viewport: "desktop",
      state: "loaded",
      note: "",
    },
  );
});

test("keeps general screens and selects a valid role start screen", () => {
  assert.equal(
    normalizeScreenState({
      role: "accountant",
      screen: "G-01",
      viewport: "mobile",
      state: "empty",
      note: "",
    }).screen,
    "G-01",
  );

  assert.equal(
    normalizeScreenState({
      role: "unknown",
      screen: "UNKNOWN",
      viewport: "mobile",
      state: "loaded",
      note: "",
    }).screen,
    startScreens.patient,
  );
});
