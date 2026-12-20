import mongoose from "mongoose";

// Returns a trimmed string, or "" for anything that is not a string.
// This also blocks NoSQL-injection payloads such as { "$gt": "" } being
// passed where a string is expected.
export const cleanString = (value) =>
  typeof value === "string" ? value.trim() : "";

export const isValidId = (id) =>
  typeof id === "string" && mongoose.isValidObjectId(id);

// Only http(s) links are accepted (blocks javascript: and data: URLs).
export const isHttpUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};
