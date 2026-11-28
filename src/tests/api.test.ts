import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { MongoMemoryServer } from "mongodb-memory-server";
import { env } from "../config/env.js";
import { connectMongo, disconnectMongo } from "../db/mongo.js";
import { seedDatabase } from "../db/seed-data.js";
import { EnquiryModel } from "../models/Enquiry.js";
import { EmailLogModel } from "../models/EmailLog.js";
import { createApp } from "../app.js";

async function runTests() {
  const mongod = await MongoMemoryServer.create();
  await connectMongo(mongod.getUri());
  await seedDatabase();

  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  try {
    // 1. Health check reports MongoDB connected
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { success: boolean; database: string };
    assert.equal(health.success, true);
    assert.equal(health.database, "mongodb-connected");

    // 2. Categories (13 seeded) & Canonical product lookup
    const catsRes = await fetch(`${baseUrl}/categories`);
    const catsJson = (await catsRes.json()) as { categories: unknown[] };
    assert.equal(catsJson.categories.length, 13);

    const prodRes = await fetch(`${baseUrl}/products/japanese-satin-crepe`);
    assert.equal(prodRes.status, 200);
    const prodJson = (await prodRes.json()) as { product: { canonicalCategory: string } };
    assert.equal(prodJson.product.canonicalCategory, "satin");

    // 3. Enquiry validation (rejects missing fields)
    const badFd = new FormData();
    badFd.append("companyName", "Test Co");
    const badEnq = await fetch(`${baseUrl}/enquiries`, { method: "POST", body: badFd });
    assert.equal(badEnq.status, 400);

    // 4. Full 15-field Enquiry with attachment persisted in MongoDB + email logs
    const goodFd = new FormData();
    goodFd.append("locale", "fr");
    goodFd.append("companyName", "Atlas Textiles SARL");
    goodFd.append("contactPerson", "Karim Benali");
    goodFd.append("country", "Morocco");
    goodFd.append("email", "karim@atlastextiles.ma");
    goodFd.append("phoneWhatsapp", "+212600000000");
    goodFd.append("businessType", "Importer");
    goodFd.append("fabricQuality", "Japanese Satin Crepe");
    goodFd.append("quantity", "1x20ft Container");
    goodFd.append("gsm", "110 GSM");
    goodFd.append("width", "58 in");
    goodFd.append("colourDesign", "Ivory & Emerald");
    goodFd.append("application", "Caftan");
    goodFd.append("destinationPort", "Casablanca");
    goodFd.append("additionalRequirements", "Roll packing");
    goodFd.append("privacyConsent", "true");
    goodFd.append("attachment", new Blob(["sample-spec"], { type: "application/pdf" }), "spec.pdf");

    const goodEnq = await fetch(`${baseUrl}/enquiries`, { method: "POST", body: goodFd });
    assert.equal(goodEnq.status, 201);
    const goodJson = (await goodEnq.json()) as {
      success: boolean;
      referenceId: string;
      routedTo: string[];
    };
    assert.equal(goodJson.success, true);
    assert.ok(goodJson.referenceId.startsWith("VS-"));
    assert.deepEqual(goodJson.routedTo, ["sales@vaibhavsilks.com", "vaibhav@vaibhavsilks.com"]);

    const savedDoc = await EnquiryModel.findOne({ referenceId: goodJson.referenceId }).lean();
    assert.ok(savedDoc);
    const logs = await EmailLogModel.find({ enquiryId: savedDoc._id }).lean();
    assert.equal(logs.length, 3);

    // 5. Admin auth + manual translation override + duplicate sort warning + spam 410 safeguard
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: env.adminDefaultEmail,
        password: env.adminDefaultPassword,
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginJson = (await loginRes.json()) as { token: string };
    assert.ok(loginJson.token);

    const authHeaders = {
      Authorization: `Bearer ${loginJson.token}`,
      "Content-Type": "application/json",
    };

    const transPut = await fetch(`${baseUrl}/admin/translations`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify({
        locale: "pt",
        keyPath: "home.heroH1",
        value: "Fabricante e Exportador de Tecidos na Índia",
      }),
    });
    assert.equal(transPut.status, 200);

    const transGet = await fetch(`${baseUrl}/translations/pt`);
    const transJson = (await transGet.json()) as { overrides: Record<string, string> };
    assert.equal(
      transJson.overrides["home.heroH1"],
      "Fabricante e Exportador de Tecidos na Índia"
    );

    const dupProdRes = await fetch(`${baseUrl}/admin/products`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        slug: "moss-satin",
        canonicalCategorySlug: "satin",
        crossLinkedCategories: ["satin"],
        tradeName: "Moss Satin",
        sortNumber: 101,
        pattern: "satin",
        translations: { en: { shortSummary: "Moss Satin", description: "Moss Satin B2B" } },
      }),
    });
    assert.equal(dupProdRes.status, 201);
    const dupProdJson = (await dupProdRes.json()) as { duplicateSortWarning: string | null };
    assert.ok(dupProdJson.duplicateSortWarning?.includes("101"));

    // Reject redirecting spam URLs to homepage
    const badSpamRule = await fetch(`${baseUrl}/admin/url-rules`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        sourcePath: "/bad-casino-page",
        targetPath: "/",
        statusCode: 410,
        ruleType: "GONE_SPAM",
      }),
    });
    assert.equal(badSpamRule.status, 400);

    // Built-in Admin UI loads cleanly
    const adminHtmlRes = await fetch(`http://127.0.0.1:${port}/admin/`);
    assert.equal(adminHtmlRes.status, 200);

    const enqUploadDir = path.join(env.uploadDir, "enquiries");
    if (fs.existsSync(enqUploadDir)) {
      for (const f of fs.readdirSync(enqUploadDir)) {
        if (f.startsWith("spec-")) {
          fs.unlinkSync(path.join(enqUploadDir, f));
        }
      }
    }

    console.log("ALL MONGODB BACKEND API & ADMIN TESTS PASSED!");
  } finally {
    server.close();
    await disconnectMongo();
    await mongod.stop();
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
