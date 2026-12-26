import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";

test("Students have isolated accounts and persistent placement data", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "campus-test-"));
  let child, base;
  async function start() {
    child = spawn(process.execPath, ["src/server.js"], {
      cwd: new URL(".", import.meta.url),
      env: {
        ...process.env,
        NODE_ENV: "test",
        PORT: "0",
        DATA_DIR: dir,
        MONGO_URI: "",
        ADMIN_ID: "",
        JWT_SECRET: "local-test-only",
      },
      stdio: ["ignore", "pipe", "inherit"],
    });
    for await (const msg of child.stdout) {
      const port = String(msg).match(/API on port (\d+)/);
      if (port) {
        base = "http://127.0.0.1:" + port[1] + "/api/";
        break;
      }
    }
    assert.ok(base);
  }
  async function stop() {
    if (child?.exitCode === null) {
      const end = once(child, "exit");
      child.kill();
      await end;
    }
  }
  t.after(async () => {
    await stop();
    rmSync(dir, { recursive: true, force: true });
  });
  await start();
  async function call(route, body, token = "", status = 200) {
    const res = await fetch(base + route, {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    assert.equal(res.status, status, route);
    return res.json();
  }
  const credentials = {
    name: "Test",
    email: "test@example.com",
    password: "testpassword",
  };
  const { user, token } = await call("auth/register", credentials);
  assert.ok(!user.passwordHash);
  await call("auth/register", credentials, "", 409);
  await call(
    "auth/login",
    { ...credentials, password: "wrongpassword" },
    "",
    401,
  );
  await call("admin", null, token, 403);
  await call("me", null, "", 401);
  const profile = await call(
    "profile",
    { version: 0, name: "Test", branch: "CSE", cgpa: 9, backlogs: 1 },
    token,
  );
  assert.equal(profile.companies.filter((c) => !c.reasons.length).length, 1);
  await call("dsa", { version: 1, title: "Arrays", difficulty: "Easy" }, token);
  await call(
    "dsa",
    { version: 1, title: "Graphs", difficulty: "Hard" },
    token,
    409,
  );
  const other = await call("auth/register", {
    ...credentials,
    email: "other@example.com",
  });
  assert.equal((await call("me", null, other.token)).dsa.length, 0);
  await stop();
  await start();
  const login = await call("auth/login", credentials);
  assert.equal(login.user.dsa[0].title, "Arrays");
});
