#!/usr/bin/env node
/**
 * Seeds the Firestore `exercises` collection from wger.
 *
 * WHY THIS AND NOT MORE OF THE SAME
 *
 * `src/constants/expanded_exercises.json` already holds 873 exercises from
 * free-exercise-db. wger is worth adding for one reason above raw count: it
 * carries real translations. Every `name.fr` and `name.ar` in the bundled file
 * is an empty string, which for Tunisian coaches and trainees is a bigger gap
 * than the exercise count.
 *
 * So this script pulls wger's exercises INCLUDING their French and Arabic
 * translations, and skips anything already present in the bundled file by
 * normalized English name. Nothing is duplicated, and existing entries are
 * left exactly as they are.
 *
 * SHAPE
 *
 * Documents are written in the same shape as expanded_exercises.json — id,
 * name {en,fr,ar}, muscleGroup, equipment, defaultType, mechanicsType,
 * thumbnailUrl, instructions[] — so nothing downstream needs to learn a
 * second format.
 *
 * LICENCE
 *
 * wger's exercise database is contributed under CC-BY-SA. Each document keeps
 * `source: "wger"`, `sourceId` and `licence`, which is what attribution
 * requires and what lets you remove it cleanly if you ever need to.
 *
 * SAFETY
 *
 * Dry run unless `--commit`, like backfillSaasData.cjs. Stable ids mean
 * re-running updates in place.
 *
 * USAGE
 *
 *   export GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json
 *
 *   node scripts/seedExerciseLibrary.cjs                # dry run
 *   node scripts/seedExerciseLibrary.cjs --commit       # write
 *   node scripts/seedExerciseLibrary.cjs --max=50       # small slice first
 *   node scripts/seedExerciseLibrary.cjs --includeExisting
 */

const path = require("path");
const WGER = "https://wger.de/api/v2";
const MAX_BATCH_WRITES = 400;
const PAGE_SIZE = 100;

/*
 * wger identifies languages numerically and the ids are NOT guessable, so they
 * are fetched at run time and mapped by short_name. Hard-coding "French is 12"
 * is the kind of assumption that silently imports the wrong language.
 */
const WANTED_LANGS = ["en", "fr", "ar"];

/*
 * `ExerciseLibraryItem` in src/constants/exercises.ts constrains muscleGroup
 * and equipment to CLOSED unions. Anything outside them is not a new option,
 * it is a value the filters cannot match and the UI may not render — so both
 * maps below clamp into the union rather than inventing vocabulary.
 *
 * The original wger string is preserved separately on each document, so
 * clamping loses nothing and can be revisited if the unions ever widen.
 */
const MUSCLE_GROUPS = ["Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Cardio", "Full Body"];
const EQUIPMENT = ["Barbell", "Dumbbell", "Machine", "Cable", "Bodyweight", "Kettlebell", "None"];

const CATEGORY_TO_MUSCLE_GROUP = {
  Abs: "Core",
  Arms: "Arms",
  Back: "Back",
  Calves: "Legs",
  Cardio: "Cardio",
  Chest: "Chest",
  Legs: "Legs",
  Shoulders: "Shoulders",
};

const EQUIPMENT_MAP = {
  Barbell: "Barbell",
  "SZ-Bar": "Barbell",
  Dumbbell: "Dumbbell",
  Kettlebell: "Kettlebell",
  // A pull-up bar or a mat does not change that the load is the body.
  "Pull-up bar": "Bodyweight",
  "Gym mat": "Bodyweight",
  "none (bodyweight exercise)": "Bodyweight",
  "Swiss Ball": "Bodyweight",
  // No band or bench member exists in the union; "None" is the honest
  // placeholder, and `equipmentSource` keeps what wger actually said.
  "Resistance band": "None",
  Bench: "None",
  "Incline bench": "None",
};

function parseArgs(argv) {
  const options = {
    commit: false,
    max: Infinity,
    includeExisting: false,
    strictDedupe: false,
    project: process.env.FIREBASE_PROJECT_ID,
  };
  argv.forEach((arg) => {
    if (arg === "--commit") options.commit = true;
    if (arg === "--includeExisting") options.includeExisting = true;
    if (arg === "--strictDedupe") options.strictDedupe = true;
    if (arg.startsWith("--max=")) options.max = Number(arg.split("=")[1]) || Infinity;
    if (arg.startsWith("--project=")) options.project = arg.split("=")[1];
  });
  return options;
}

/** Same normalization on both sides, or the dedupe silently does nothing. */
const normalizeName = (text) =>
  String(text || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** wger descriptions are HTML. The app renders plain strings. */
const stripHtml = (html) =>
  String(html || "")
    .replace(/<li[^>]*>/gi, "\n")
    .replace(/<\/(p|div|li|ul|ol)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

async function getJson(url) {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`wger request failed: ${url} -> HTTP ${response.status}`);
  return response.json();
}

async function fetchAllPages(startUrl, max) {
  const results = [];
  let url = startUrl;
  while (url && results.length < max) {
    const page = await getJson(url);
    results.push(...(page.results ?? []));
    url = page.next;
    process.stdout.write(`\r  fetched ${results.length}...`);
  }
  process.stdout.write("\n");
  return results.slice(0, max);
}

/** The bundled 873, so wger only contributes what is genuinely new. */
function loadExistingNames() {
  const bundled = require(path.join(__dirname, "..", "src", "constants", "expanded_exercises.json"));
  const items = Array.isArray(bundled) ? bundled : Object.values(bundled)[0];
  const names = new Set();
  for (const item of items) {
    const en = typeof item.name === "string" ? item.name : item.name?.en;
    if (en) names.add(normalizeName(en));
  }
  return names;
}

/**
 * Near-duplicates, REPORTED rather than silently dropped or silently added.
 *
 * Exact-name matching catches almost nothing here, because free-exercise-db
 * names are specific ("Barbell Bench Press - Medium Grip") while wger's are
 * generic ("Bench Press"). Twenty-one bench press variants are already
 * bundled, and none of them matches the string "bench press" exactly.
 *
 * Both automatic answers are wrong. Skipping every containment match would
 * drop legitimately distinct exercises. Adding them regardless litters the
 * library with generic entries sitting next to twenty specific ones.
 *
 * So the dry run PRINTS them and you decide: keep the default and they are
 * added, or pass --strictDedupe and every one is skipped.
 */
function findNearDuplicates(candidateName, existingNames) {
  const key = normalizeName(candidateName);
  if (key.length < 4) return [];
  const hits = [];
  for (const existing of existingNames) {
    if (existing === key) continue;
    if (existing.includes(key) || key.includes(existing)) hits.push(existing);
  }
  return hits;
}

function defaultTypeFor(categoryName, equipment) {
  if (categoryName === "Cardio") return "TIME";
  if (equipment === "Bodyweight") return "BODYWEIGHT";
  return "WEIGHT_REPS";
}

async function main() {
  const options = parseArgs(process.argv.slice(2));

  console.log("Resolving wger language ids...");
  const languages = await getJson(`${WGER}/language/?format=json&limit=200`);
  const langIdByCode = {};
  for (const lang of languages.results ?? []) {
    if (WANTED_LANGS.includes(lang.short_name)) langIdByCode[lang.short_name] = lang.id;
  }
  const codeByLangId = Object.fromEntries(Object.entries(langIdByCode).map(([code, id]) => [id, code]));
  console.log("  " + JSON.stringify(langIdByCode));
  if (!langIdByCode.en) throw new Error("wger did not return an English language id — aborting rather than guessing.");

  console.log("\nFetching wger exercises...");
  const raw = await fetchAllPages(`${WGER}/exerciseinfo/?format=json&limit=${PAGE_SIZE}`, Infinity);

  const existing = options.includeExisting ? new Set() : loadExistingNames();
  console.log(`\n${raw.length} wger entries, ${existing.size} names already bundled locally.`);

  const documents = [];
  const skipped = { noEnglish: 0, duplicate: 0, nearDuplicate: 0 };
  const nearDuplicates = [];

  for (const item of raw) {
    const translations = item.translations ?? [];
    const byCode = {};
    for (const t of translations) {
      const code = codeByLangId[t.language];
      if (code && t.name && !byCode[code]) byCode[code] = t;
    }

    // No English name means nothing to dedupe against and nothing most of the
    // app can display. Skipped rather than guessed at.
    if (!byCode.en) {
      skipped.noEnglish += 1;
      continue;
    }

    const key = normalizeName(byCode.en.name);
    if (existing.has(key)) {
      skipped.duplicate += 1;
      continue;
    }

    const near = findNearDuplicates(byCode.en.name, existing);
    if (near.length > 0) {
      nearDuplicates.push({ name: byCode.en.name, matches: near });
      if (options.strictDedupe) {
        skipped.nearDuplicate += 1;
        continue;
      }
    }

    existing.add(key);

    const categoryName = item.category?.name ?? "";
    const equipmentRaw = item.equipment?.[0]?.name ?? "none (bodyweight exercise)";

    const mappedEquipment = EQUIPMENT_MAP[equipmentRaw] ?? equipmentRaw;
    const equipment = EQUIPMENT.includes(mappedEquipment) ? mappedEquipment : "None";

    const mappedGroup = CATEGORY_TO_MUSCLE_GROUP[categoryName] ?? categoryName;
    const muscleGroup = MUSCLE_GROUPS.includes(mappedGroup) ? mappedGroup : "Full Body";

    const englishName = byCode.en.name.trim();

    documents.push({
      id: `wg_${item.id}`,
      data: {
        id: `wg_${item.id}`,
        name: {
          en: englishName,
          fr: byCode.fr?.name?.trim() ?? "",
          ar: byCode.ar?.name?.trim() ?? "",
        },
        /*
         * REQUIRED, not decorative. useExerciseSearch queries
         * where("nameLower", ">=", ...) — without this field every seeded
         * document is invisible to the app no matter how good the data is.
         */
        nameLower: englishName.toLowerCase(),
        muscleGroup,
        equipment,
        // What wger actually said, kept because the clamp above is lossy.
        equipmentSource: equipmentRaw,
        categorySource: categoryName,
        defaultType: defaultTypeFor(categoryName, equipment),
        mechanicsType: (item.muscles?.length ?? 0) > 1 ? "Compound" : "Isolation",
        thumbnailUrl: item.images?.find((img) => img.is_main)?.image ?? item.images?.[0]?.image ?? "",
        // LocalizedString[], matching ExerciseLibraryItem. `t()` tolerates a
        // bare string, but writing the declared shape keeps fr/ar available.
        instructions: stripHtml(byCode.en.description).map((line, index) => ({
          en: line,
          fr: stripHtml(byCode.fr?.description)[index] ?? "",
          ar: stripHtml(byCode.ar?.description)[index] ?? "",
        })),
        primaryMuscles: (item.muscles ?? []).map((m) => m.name_en || m.name).filter(Boolean),
        secondaryMuscles: (item.muscles_secondary ?? []).map((m) => m.name_en || m.name).filter(Boolean),
        source: "wger",
        sourceId: item.id,
        licence: "CC-BY-SA",
      },
    });

    if (documents.length >= options.max) break;
  }

  /*
   * Conformance gate.
   *
   * The first run of this script wrote 807 documents the app could not see:
   * useExerciseSearch queries on `nameLower`, which was simply absent, and
   * muscleGroup/equipment carried values outside the closed unions in
   * ExerciseLibraryItem. Everything reported "success". Nothing was readable.
   *
   * A seeder that cannot state its output matches the consumer's contract is
   * only guessing, so the contract is asserted here and a violation aborts.
   */
  const violations = [];
  for (const doc of documents) {
    const d = doc.data;
    if (!d.nameLower) violations.push(`${doc.id}: missing nameLower`);
    if (!MUSCLE_GROUPS.includes(d.muscleGroup)) violations.push(`${doc.id}: muscleGroup "${d.muscleGroup}"`);
    if (!EQUIPMENT.includes(d.equipment)) violations.push(`${doc.id}: equipment "${d.equipment}"`);
    if (!d.name?.en) violations.push(`${doc.id}: missing name.en`);
  }
  if (violations.length > 0) {
    console.error(`\n${violations.length} document(s) violate ExerciseLibraryItem:`);
    violations.slice(0, 20).forEach((v) => console.error("  " + v));
    throw new Error("Refusing to write documents the app cannot read.");
  }
  console.log(`\nConformance: ${documents.length}/${documents.length} match ExerciseLibraryItem (nameLower, muscleGroup, equipment).`);

  const withFr = documents.filter((d) => d.data.name.fr).length;
  const withAr = documents.filter((d) => d.data.name.ar).length;

  console.log(`\nNew exercises:        ${documents.length}`);
  console.log(`  with French name:   ${withFr}`);
  console.log(`  with Arabic name:   ${withAr}`);
  console.log(`Skipped (exact dup):  ${skipped.duplicate}`);
  console.log(`Skipped (near dup):   ${skipped.nearDuplicate}${options.strictDedupe ? "" : "   (--strictDedupe to skip these)"}`);
  console.log(`Skipped (no English): ${skipped.noEnglish}`);

  if (nearDuplicates.length > 0) {
    console.log(`\n${nearDuplicates.length} name(s) overlap something already bundled${options.strictDedupe ? " and were SKIPPED" : " and WILL be added"}:`);
    for (const n of nearDuplicates.slice(0, 20)) {
      console.log(`  "${n.name}"  ~  ${n.matches.length} existing (e.g. "${n.matches[0]}")`);
    }
    if (nearDuplicates.length > 20) console.log(`  ...and ${nearDuplicates.length - 20} more`);
  }

  console.log("\nFirst 15:");
  for (const doc of documents.slice(0, 15)) {
    const n = doc.data.name;
    console.log(
      "  " + n.en.slice(0, 34).padEnd(35) +
      (n.fr || "—").slice(0, 26).padEnd(27) +
      doc.data.muscleGroup.padEnd(11) +
      doc.data.equipment
    );
  }

  if (!options.commit) {
    console.log("\nDry run. Nothing written. Re-run with --commit to write to Firestore.");
    return;
  }

  const admin = require("firebase-admin");
  if (admin.apps.length === 0) {
    // See seedFoodLibrary.cjs — the SDK's own message names the wrong problem.
    if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      throw new Error(
        "No Firebase credentials.\n\n" +
          "  1. Firebase Console -> Project settings -> Service accounts\n" +
          "  2. Generate new private key (downloads a .json)\n" +
          "  3. Save it OUTSIDE the repo, then:\n\n" +
          '     $env:GOOGLE_APPLICATION_CREDENTIALS="C:\\path\\to\\serviceAccount.json"\n\n' +
          "  That key bypasses every Firestore security rule. Never commit it."
      );
    }
    admin.initializeApp(options.project ? { projectId: options.project } : undefined);
  }
  const db = admin.firestore();

  let written = 0;
  for (let i = 0; i < documents.length; i += MAX_BATCH_WRITES) {
    const slice = documents.slice(i, i + MAX_BATCH_WRITES);
    const batch = db.batch();
    for (const doc of slice) {
      batch.set(db.collection("exercises").doc(doc.id), {
        ...doc.data,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });
    }
    await batch.commit();
    written += slice.length;
    console.log(`  committed ${written}/${documents.length}`);
  }

  console.log(`\nWrote ${written} exercises to exercises/.`);
}

main().catch((error) => {
  console.error("\n" + error.message);
  process.exit(1);
});
