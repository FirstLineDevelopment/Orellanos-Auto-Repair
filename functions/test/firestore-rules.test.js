import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { initializeTestEnvironment, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc } from "firebase/firestore";

const projectId = process.env.FIREBASE_RULES_PROJECT_ID;
const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!projectId?.startsWith("demo-") || !host) throw new Error("Rules tests require an explicit demo project and FIRESTORE_EMULATOR_HOST");
const [hostname, port] = host.split(":");
const rules = await readFile(new URL("../../firestore.rules", import.meta.url), "utf8");
const environment = await initializeTestEnvironment({ projectId, firestore: { host: hostname, port: Number(port), rules } });

test("deny-all Firestore rules reject unauthenticated and authenticated client reads and writes", async (context) => {
  context.after(async () => environment.cleanup());
  for (const client of [environment.unauthenticatedContext(), environment.authenticatedContext("test-user")]) {
    const database = client.firestore(); const reference = doc(database, "serviceRequests", "client-probe");
    await assertFails(setDoc(reference, { probe: true }));
    await assertFails(getDoc(reference));
  }
});
