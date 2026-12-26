import mongoose from "mongoose";
import fs from "node:fs";
import path from "node:path";

const directory = process.env.DATA_DIR || path.resolve("uploads", "accounts");
let users;
export async function connectDB() {
  if (process.env.MONGO_URI) {
    await mongoose.connect(process.env.MONGO_URI);
    users = mongoose.connection.collection("campus_students");
    await users.createIndex({ email: 1 }, { unique: true });
  } else {
    if (process.env.NODE_ENV === "production")
      throw Error("Configure MONGO_URI for production");
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    console.log("Local accounts in", directory);
  }
}
const file = (id) => path.join(directory, id + ".data");
function read(id) {
  return JSON.parse(fs.readFileSync(file(id), "utf8"));
}
function ids() {
  return fs
    .readdirSync(directory)
    .filter((n) => n.endsWith(".data"))
    .map((n) => n.slice(0, -5));
}
export async function find(query) {
  if (users) return users.findOne(query);
  if (query._id) return fs.existsSync(file(query._id)) ? read(query._id) : null;
  for (const id of ids()) {
    const user = read(id);
    if (user.email === query.email) return user;
  }
  return null;
}
export async function save(user, create = false) {
  if (users) {
    if (create) return users.insertOne(user);
    const result = await users.replaceOne(
      { _id: user._id, version: user.version - 1 },
      user,
    );
    if (!result.matchedCount) throw conflict();
  } else {
    if (create && ids().some((id) => read(id).email === user.email))
      throw Object.assign(Error(), { code: 11000 });
    if (!create && read(user._id).version !== user.version - 1)
      throw conflict();
    const target = file(user._id);
    fs.writeFileSync(target + ".tmp", JSON.stringify(user), { mode: 0o600 });
    fs.renameSync(target + ".tmp", target);
  }
}
function conflict() {
  return Object.assign(Error("Data changed. Refresh and retry."), {
    status: 409,
  });
}
export async function stats() {
  const list = users
    ? await users.find({}, { projection: { attempts: 1, jobs: 1 } }).toArray()
    : ids().map(read);
  return {
    students: list.length,
    applications: list.reduce((n, u) => n + u.jobs.length, 0),
    attempts: list.reduce((n, u) => n + u.attempts.length, 0),
  };
}
