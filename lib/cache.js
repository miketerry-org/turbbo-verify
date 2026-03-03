// lib/cache.js

import bcrypt from "bcryptjs";

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export class Cache {
  #cache = new Map();

  constructor() {}

  add(key, schema) {
    if (typeof schema !== "object" || schema === null) {
      throw new Error("Schema must be an object");
    }

    if (typeof key !== "string" || key.trim() === "") {
      throw new Error("Schema key must be a non-empty string");
    }

    if (this[key] !== undefined) {
      throw new Error(`Schema key "${key}" conflicts with existing property`);
    }

    if (this.#cache.has(key)) {
      throw new Error(`Schema key "${key}" already exists`);
    }

    this.#cache.set(key, schema);

    // Attach validator method
    this[key] = async input => {
      return this.sanitize(schema, input);
    };

    return this; // support chaining
  }

  get(key) {
    return this.#cache.get(key);
  }

  has(key) {
    return this.#cache.has(key);
  }

  keys() {
    return Array.from(this.#cache.keys());
  }

  async sanitize(schema, input) {
    if (typeof input !== "object" || input === null) {
      throw new Error("Input must be an object");
    }

    const output = {};

    for (const [propKey, propSchema] of Object.entries(schema)) {
      let value = input[propKey];

      // Apply default
      if (value === undefined && propSchema.default !== undefined) {
        value = deepClone(propSchema.default);
      }

      // Required
      if (propSchema.required && (value === undefined || value === null)) {
        throw new Error(`Missing required property "${propKey}"`);
      }

      // Transform
      if (propSchema.transform && value !== undefined) {
        value = propSchema.transform(value);
      }

      // Enum
      if (propSchema.enum && !propSchema.enum.includes(value)) {
        throw new Error(`Invalid value for "${propKey}"`);
      }

      // Type checks
      if (propSchema.type === "string" && value !== undefined) {
        if (typeof value !== "string")
          throw new Error(`Property "${propKey}" must be string`);
        if (propSchema.trim) value = value.trim();
        if (propSchema.lowercase) value = value.toLowerCase();
        if (!propSchema.allowEmpty && value === "") {
          throw new Error(`Property "${propKey}" cannot be empty`);
        }
      }

      if (propSchema.type === "number" && value !== undefined) {
        value = Number(value);
        if (isNaN(value))
          throw new Error(`Property "${propKey}" must be number`);
        if (propSchema.min !== undefined && value < propSchema.min)
          throw new Error(`Property "${propKey}" too small`);
        if (propSchema.max !== undefined && value > propSchema.max)
          throw new Error(`Property "${propKey}" too large`);
      }

      if (propSchema.type === "boolean" && value !== undefined) {
        if (propSchema.coerce) value = Boolean(value);
        else if (typeof value !== "boolean")
          throw new Error(`Property "${propKey}" must be boolean`);
      }

      // Password hashing
      if (propSchema.type === "password" && value !== undefined) {
        if (propSchema.blacklist?.includes(value)) {
          throw new Error(`Password "${propKey}" is blacklisted`);
        }
        if (propSchema.minLength && value.length < propSchema.minLength) {
          throw new Error(`Password "${propKey}" too short`);
        }
        value = await bcrypt.hash(value, 10);
      }

      output[propKey] = value;
    }

    return output;
  }
}

// Global singleton
export const cache = new Cache();
