// test/compile.test.js
import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { compile } from "../lib/compile.js";

/* -------------------------------------------------------------------------- */
/*                                BASIC TYPES                                 */
/* -------------------------------------------------------------------------- */

test("string: required, trim, lowercase, allowEmpty false", async () => {
  const validate = compile({
    name: {
      type: "string",
      required: true,
      trim: true,
      lowercase: true,
      allowEmpty: false,
    },
  });

  const result = await validate({ name: "  JOHN  " });
  assert.equal(result.name, "john");

  await assert.rejects(
    () => validate({}),
    err => err.errors.some(e => e.message === "Field is required")
  );

  await assert.rejects(
    () => validate({ name: "" }),
    err => err.errors.some(e => e.message === "Empty string not allowed")
  );
});

test("number and integer with coercion and bounds", async () => {
  const validate = compile({
    age: { type: "integer", minValue: 18, maxValue: 30 },
  });

  const result = await validate({ age: "20" });
  assert.equal(result.age, 20);

  await assert.rejects(() => validate({ age: 17 }));
  await assert.rejects(() => validate({ age: 31 }));
  await assert.rejects(() => validate({ age: 20.5 }));
});

test("boolean with coercion", async () => {
  const validate = compile({
    active: { type: "boolean", coerce: true },
  });

  const result1 = await validate({ active: "true" });
  assert.equal(result1.active, true);

  const result2 = await validate({ active: "1" });
  assert.equal(result2.active, true);

  // Any other string coerces to false per implementation
  const result3 = await validate({ active: "nope" });
  assert.equal(result3.active, false);
});

test("boolean without coercion rejects strings", async () => {
  const validate = compile({
    active: { type: "boolean" },
  });

  await assert.rejects(() => validate({ active: "true" }));
});

test("enum validation", async () => {
  const validate = compile({
    role: { type: "enum", values: ["user", "admin"] },
  });

  await validate({ role: "user" });

  await assert.rejects(() => validate({ role: "other" }));
});

test("date and time validation", async () => {
  const validate = compile({
    dob: { type: "date" },
    meeting: { type: "time" },
  });

  const result = await validate({
    dob: "2024-01-01",
    meeting: "12:30:45",
  });

  assert.ok(result.dob instanceof Date);

  await assert.rejects(() => validate({ dob: "invalid", meeting: "99:99" }));
});

/* -------------------------------------------------------------------------- */
/*                            OBJECTS & ARRAYS                                */
/* -------------------------------------------------------------------------- */

test("nested object with nestedStrict", async () => {
  const validate = compile(
    {
      profile: {
        type: "object",
        schema: {
          email: { type: "string", required: true },
        },
      },
    },
    { nestedStrict: true }
  );

  await validate({ profile: { email: "a@test.com" } });

  await assert.rejects(() =>
    validate({ profile: { email: "a@test.com", extra: 1 } })
  );
});

test("array with item validation", async () => {
  const validate = compile({
    tags: {
      type: "array",
      minItems: 1,
      items: { type: "string", lowercase: true },
    },
  });

  const result = await validate({ tags: ["HELLO"] });
  assert.deepEqual(result.tags, ["hello"]);

  await assert.rejects(() => validate({ tags: [] }));
});

/* -------------------------------------------------------------------------- */
/*                             STRICT MODE                                    */
/* -------------------------------------------------------------------------- */

test("strict mode rejects unknown keys", async () => {
  const validate = compile({
    strict: true,
    name: { type: "string" },
  });

  await assert.rejects(() => validate({ name: "a", extra: 1 }));
});

/* -------------------------------------------------------------------------- */
/*                           DEFAULTS & TRANSFORM                             */
/* -------------------------------------------------------------------------- */

test("default value deep clone", async () => {
  const validate = compile({
    config: {
      type: "object",
      default: { nested: { x: 1 } },
    },
  });

  const result = await validate({});
  assert.deepEqual(result.config, { nested: { x: 1 } });

  result.config.nested.x = 999;

  const result2 = await validate({});
  assert.equal(result2.config.nested.x, 1);
});

test("transform and custom validate hook", async () => {
  const validate = compile({
    value: {
      type: "number",
      transform: async v => v * 2,
      validate: v => (v === 10 ? true : "Must equal 10"),
    },
  });

  await validate({ value: 5 });

  await assert.rejects(() => validate({ value: 3 }));
});

/* -------------------------------------------------------------------------- */
/*                              PASSWORD                                      */
/* -------------------------------------------------------------------------- */

test("password validation rules and hashing", async () => {
  const validate = compile({
    password: {
      type: "password",
      minLength: 8,
      minUpper: 1,
      minLower: 1,
      minDigits: 1,
      minSymbols: 1,
      minStrength: 1,
      hash: true,
    },
  });

  const result = await validate({
    password: "Strong1!",
  });

  assert.notEqual(result.password, "Strong1!");
  const matches = await bcrypt.compare("Strong1!", result.password);
  assert.equal(matches, true);
});

test("password rejects common and blacklisted", async () => {
  const validate = compile({
    password: {
      type: "password",
      blacklist: ["Forbidden1!"],
    },
  });

  await assert.rejects(
    () => validate({ password: "123456" }) // default blacklist
  );

  await assert.rejects(() => validate({ password: "Forbidden1!" }));
});
