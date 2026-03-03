import assert from "assert";
import { test } from "node:test";
import { Cache, cache } from "../lib/cache.js";

// --------------------------
// Basic add / get / has / keys
// --------------------------
test("cache.add registers schema and attaches callable method", async () => {
  const fresh = new Cache();
  fresh.add("userSchema", { name: { type: "string" } });
  assert.ok(typeof fresh.userSchema === "function");
});

test("cache.add supports chaining", () => {
  const fresh = new Cache();
  const result = fresh.add("one", {}).add("two", {});
  assert.strictEqual(result, fresh);
});

test("cache.get, has, keys work correctly", () => {
  const fresh = new Cache();
  fresh.add("testSchema", {});
  assert.ok(fresh.get("testSchema"));
  assert.ok(fresh.has("testSchema"));
  assert.deepStrictEqual(fresh.keys(), ["testSchema"]);
});

// --------------------------
// Validation errors
// --------------------------
test("attached validator throws on validation failure", async () => {
  const fresh = new Cache();
  fresh.add("userSchema", { name: { type: "string" } });
  await assert.rejects(async () => fresh.userSchema({ name: 123 }));
});

test("adding duplicate key throws error", () => {
  const fresh = new Cache();
  fresh.add("dup", {});
  assert.throws(() => fresh.add("dup", {}));
});

// Continue converting all other tests in the same style...
// Use `test("description", async () => {...})`
// Use `assert.throws` for sync errors and `await assert.rejects` for async errors
// Use `assert.strictEqual` / `assert.deepStrictEqual` for value comparisons
