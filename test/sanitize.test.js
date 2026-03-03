// test/sanitize.test.js

import test from "node:test";
import assert from "node:assert/strict";
import sanitize from "../lib/sanitize.js";

/* -------------------------------------------------------------------------- */
/*                          BASIC SANITIZATION                                */
/* -------------------------------------------------------------------------- */

test("sanitize applies transformations and returns cleaned object", async () => {
  const schema = {
    name: {
      type: "string",
      trim: true,
      lowercase: true,
    },
    age: {
      type: "integer",
    },
  };

  const result = await sanitize({ name: "  JOHN  ", age: "25" }, schema);

  assert.equal(result.name, "john");
  assert.equal(result.age, 25);
});

/* -------------------------------------------------------------------------- */
/*                               DEFAULTS                                     */
/* -------------------------------------------------------------------------- */

test("sanitize applies default values", async () => {
  const schema = {
    role: {
      type: "string",
      default: "user",
    },
  };

  const result = await sanitize({}, schema);

  assert.equal(result.role, "user");
});

/* -------------------------------------------------------------------------- */
/*                              VALIDATION ERRORS                             */
/* -------------------------------------------------------------------------- */

test("sanitize throws with error.errors array on validation failure", async () => {
  const schema = {
    email: {
      type: "string",
      required: true,
    },
  };

  await assert.rejects(
    () => sanitize({}, schema),
    err => {
      assert.equal(err.message, "Validation failed");
      assert.ok(Array.isArray(err.errors));
      assert.equal(err.errors[0].path, "email");
      return true;
    }
  );
});

/* -------------------------------------------------------------------------- */
/*                          NESTED STRUCTURES                                 */
/* -------------------------------------------------------------------------- */

test("sanitize validates nested objects", async () => {
  const schema = {
    profile: {
      type: "object",
      schema: {
        email: { type: "string", required: true },
      },
    },
  };

  const result = await sanitize({ profile: { email: "a@test.com" } }, schema);

  assert.equal(result.profile.email, "a@test.com");

  await assert.rejects(() => sanitize({ profile: {} }, schema));
});

/* -------------------------------------------------------------------------- */
/*                         PASSWORD SUPPORT                                   */
/* -------------------------------------------------------------------------- */

test("sanitize supports password hashing via compile", async () => {
  const schema = {
    password: {
      type: "password",
      minLength: 6,
      hash: true,
    },
  };

  const result = await sanitize({ password: "Strong1!" }, schema);

  assert.notEqual(result.password, "Strong1!");
  assert.equal(typeof result.password, "string");
});

/* -------------------------------------------------------------------------- */
/*                          ARRAY SANITIZATION                                */
/* -------------------------------------------------------------------------- */

test("sanitize validates and transforms array items", async () => {
  const schema = {
    tags: {
      type: "array",
      items: {
        type: "string",
        lowercase: true,
      },
    },
  };

  const result = await sanitize({ tags: ["HELLO", "WORLD"] }, schema);

  assert.deepEqual(result.tags, ["hello", "world"]);
});

/* -------------------------------------------------------------------------- */
/*                         MULTIPLE CALLS (NO CACHE)                          */
/* -------------------------------------------------------------------------- */

test("sanitize compiles schema per call (no shared state)", async () => {
  const schema = {
    config: {
      type: "object",
      default: { nested: { x: 1 } },
    },
  };

  const result1 = await sanitize({}, schema);
  result1.config.nested.x = 999;

  const result2 = await sanitize({}, schema);

  // Should not retain mutation from previous call
  assert.equal(result2.config.nested.x, 1);
});
