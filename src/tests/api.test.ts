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
  process.env.DISABLE_AUTO_TRANSLATE = "true";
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
        slug: "satin-dup-test",
        canonicalCategorySlug: "satin",
        crossLinkedCategories: ["satin"],
        tradeName: "Satin Dup Test",
        sortNumber: 101,
        pattern: "satin",
        translations: { en: { shortSummary: "Satin Dup Test", description: "Satin B2B" } },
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

    // Multilingual seeded product verification (en/fr/ar/es complete)
    const chiffonRes = await fetch(`${baseUrl}/products/hi-multi-chiffon`);
    assert.equal(chiffonRes.status, 200);
    const chiffonJson = (await chiffonRes.json()) as {
      product: { translations: Record<string, { shortSummary?: string }> };
    };
    assert.ok(chiffonJson.product.translations.fr?.shortSummary);
    assert.ok(chiffonJson.product.translations.ar?.shortSummary);
    assert.ok(chiffonJson.product.translations.es?.shortSummary);

    // Enquiries CSV export
    const csvRes = await fetch(`${baseUrl}/admin/enquiries/export`, {
      headers: { Authorization: `Bearer ${loginJson.token}` },
    });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes("Atlas Textiles SARL"));

    // Full JSON backup export (must omit passwordHash)
    const backupRes = await fetch(`${baseUrl}/admin/backup`, {
      headers: { Authorization: `Bearer ${loginJson.token}` },
    });
    assert.equal(backupRes.status, 200);
    const backupJson = (await backupRes.json()) as {
      collections: { products: unknown[]; users: Record<string, unknown>[] };
    };
    assert.ok(backupJson.collections.products.length >= 4);
    assert.ok(backupJson.collections.users.length >= 1);
    assert.equal(backupJson.collections.users[0].passwordHash, undefined);

    // Team User CRUD (OWNER creates, updates & deletes EDITOR)
    const createUserRes = await fetch(`${baseUrl}/admin/users`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        name: "Catalog Editor",
        email: "editor@vaibhavsilks.com",
        role: "EDITOR",
        password: "EditorPass@2026",
      }),
    });
    assert.equal(createUserRes.status, 201);
    const createdUserJson = (await createUserRes.json()) as { user: { _id: string } };

    const listUsersRes = await fetch(`${baseUrl}/admin/users`, {
      headers: { Authorization: `Bearer ${loginJson.token}` },
    });
    const listUsersJson = (await listUsersRes.json()) as { users: { email: string }[] };
    assert.ok(listUsersJson.users.some((u) => u.email === "editor@vaibhavsilks.com"));

    const patchUserRes = await fetch(`${baseUrl}/admin/users/${createdUserJson.user._id}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ role: "ADMIN", isActive: false }),
    });
    assert.equal(patchUserRes.status, 200);

    const delUserRes = await fetch(`${baseUrl}/admin/users/${createdUserJson.user._id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${loginJson.token}` },
    });
    assert.equal(delUserRes.status, 200);

    // Disabling a locale excludes it from public /locales and /company
    const hideFrRes = await fetch(`${baseUrl}/admin/locales/fr`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal(hideFrRes.status, 200);
    const pubLocRes = await fetch(`${baseUrl}/locales`);
    const pubLocJson = (await pubLocRes.json()) as { locales: { code: string }[] };
    assert.equal(
      pubLocJson.locales.some((l) => l.code === "fr"),
      false
    );
    const pubCompRes = await fetch(`${baseUrl}/company`);
    const pubCompJson = (await pubCompRes.json()) as { locales: { code: string }[] };
    assert.equal(
      pubCompJson.locales.some((l) => l.code === "fr"),
      false
    );
    await fetch(`${baseUrl}/admin/locales/fr`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ isActive: true }),
    });

    // Adding a new locale triggers offline-safe auto-translate pipeline and supports manual re-trigger
    const createLocaleRes = await fetch(`${baseUrl}/admin/locales`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        code: "de",
        name: "German",
        nativeName: "Deutsch",
        dir: "ltr",
        hreflang: "de",
        sourceTexts: { "nav.home": "Home", "common.requestQuote": "Request a Quote" },
      }),
    });
    assert.equal(createLocaleRes.status, 201);
    const createLocaleData = (await createLocaleRes.json()) as {
      success: boolean;
      locale: { code: string; isActive: boolean };
      autoTranslation: { locale: string; mode: string; translatedOverrides: number };
    };
    assert.equal(createLocaleData.success, true);
    assert.equal(createLocaleData.locale.code, "de");
    assert.equal(createLocaleData.locale.isActive, true);
    assert.equal(createLocaleData.autoTranslation.locale, "de");
    assert.equal(createLocaleData.autoTranslation.mode, "skipped");
    assert.equal(createLocaleData.autoTranslation.translatedOverrides, 0);

    const retranslateRes = await fetch(`${baseUrl}/admin/locales/de/auto-translate`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        sourceTexts: { "nav.home": "Home" },
      }),
    });
    assert.equal(retranslateRes.status, 200);
    const retranslateData = (await retranslateRes.json()) as {
      success: boolean;
      autoTranslation: { locale: string; mode: string };
    };
    assert.equal(retranslateData.success, true);
    assert.equal(retranslateData.autoTranslation.locale, "de");
    assert.equal(retranslateData.autoTranslation.mode, "skipped");

    const deleteLocaleRes = await fetch(`${baseUrl}/admin/locales/de`, {
      method: "DELETE",
      headers: authHeaders,
    });
    assert.equal(deleteLocaleRes.status, 200);

    // Every single one of the 13 seeded categories has products & Portuguese seed translations exist
    const allCatsJson = (await (await fetch(`${baseUrl}/categories`)).json()) as {
      categories: { slug: string }[];
    };
    const allProdsJson = (await (await fetch(`${baseUrl}/products`)).json()) as {
      products: {
        slug: string;
        canonicalCategory: string;
        crossLinkedCategories: string[];
        translations: Record<string, { shortSummary?: string }>;
      }[];
    };
    assert.ok(allProdsJson.products.length >= 39);
    for (const c of allCatsJson.categories) {
      const count = allProdsJson.products.filter(
        (p) => p.canonicalCategory === c.slug || p.crossLinkedCategories.includes(c.slug)
      ).length;
      assert.ok(count >= 1, `Expected category ${c.slug} to have >= 1 product`);
    }
    const voileProd = allProdsJson.products.find((p) => p.slug === "cotton-feel-voile");
    assert.ok(voileProd?.translations?.pt?.shortSummary);

    // Anti-spam timing guard & link flood rejection
    const botTimingFd = new FormData();
    botTimingFd.append("companyName", "Bot Corp");
    botTimingFd.append("contactPerson", "Bot");
    botTimingFd.append("country", "US");
    botTimingFd.append("email", "bot@example.com");
    botTimingFd.append("fabricQuality", "Chiffon");
    botTimingFd.append("quantity", "100m");
    botTimingFd.append("privacyConsent", "true");
    botTimingFd.append("formElapsedMs", "200");
    const botTimingRes = await fetch(`${baseUrl}/enquiries`, { method: "POST", body: botTimingFd });
    assert.equal(botTimingRes.status, 200);
    const botTimingJson = (await botTimingRes.json()) as { referenceId: string };
    assert.equal(botTimingJson.referenceId, "VS-FILTERED");

    const linkSpamFd = new FormData();
    linkSpamFd.append("companyName", "Spam Co");
    linkSpamFd.append("contactPerson", "Spammer");
    linkSpamFd.append("country", "US");
    linkSpamFd.append("email", "spam@example.com");
    linkSpamFd.append("fabricQuality", "Satin");
    linkSpamFd.append("quantity", "100m");
    linkSpamFd.append("additionalRequirements", "https://a.com https://b.com https://c.com https://d.com");
    linkSpamFd.append("privacyConsent", "true");
    const linkSpamRes = await fetch(`${baseUrl}/enquiries`, { method: "POST", body: linkSpamFd });
    assert.equal(linkSpamRes.status, 400);

    // Bulk URL rule import (301 redirect + 410 spam, rejecting spam->/)
    const bulkRuleRes = await fetch(`${baseUrl}/admin/url-rules/bulk`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        rules: [
          { sourcePath: "/legacy-chiffon", targetPath: "/fabrics/chiffon", statusCode: 301, ruleType: "REDIRECT" },
          { sourcePath: "/spam-slot-link", targetPath: null, statusCode: 410, ruleType: "GONE_SPAM" },
          { sourcePath: "/bad-home-spam", targetPath: "/", statusCode: 410, ruleType: "GONE_SPAM" },
        ],
      }),
    });
    assert.equal(bulkRuleRes.status, 201);
    const bulkRuleData = (await bulkRuleRes.json()) as { savedCount: number; skippedSpamHome: number };
    assert.equal(bulkRuleData.savedCount, 2);
    assert.equal(bulkRuleData.skippedSpamHome, 1);

    // Server snapshot write, download & Owner JSON backup restore round-trip
    const snapCreateRes = await fetch(`${baseUrl}/admin/backups`, {
      method: "POST",
      headers: { Authorization: `Bearer ${loginJson.token}` },
    });
    assert.equal(snapCreateRes.status, 201);
    const snapCreateJson = (await snapCreateRes.json()) as {
      snapshot: { filename: string };
      snapshots: { filename: string }[];
    };
    assert.ok(snapCreateJson.snapshot.filename.endsWith(".json"));
    const snapDlRes = await fetch(
      `${baseUrl}/admin/backups/${encodeURIComponent(snapCreateJson.snapshot.filename)}`,
      { headers: { Authorization: `Bearer ${loginJson.token}` } }
    );
    assert.equal(snapDlRes.status, 200);
    const snapPayload = (await snapDlRes.json()) as Record<string, unknown>;

    const restoreRes = await fetch(`${baseUrl}/admin/backup/restore`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify(snapPayload),
    });
    assert.equal(restoreRes.status, 200);

    const testSnapFile = path.join(env.backupDir, snapCreateJson.snapshot.filename);
    if (fs.existsSync(testSnapFile)) fs.unlinkSync(testSnapFile);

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
