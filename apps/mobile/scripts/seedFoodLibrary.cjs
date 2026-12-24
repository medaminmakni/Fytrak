#!/usr/bin/env node
/**
 * Seeds the Firestore `foods` collection with Tunisian dishes.
 *
 * WHERE THE NUMBERS COME FROM
 *
 * Nowhere in this repository is a macro figure typed by hand. `tunisianDishes`
 * states only what each dish is made of, in grams. This script looks every
 * ingredient up in USDA FoodData Central — public domain, citable, per 100 g —
 * sums the recipe, divides by servings, and writes the result.
 *
 * That makes every calorie in the app traceable to a public measurement, and
 * it makes a wrong number a fixable data problem rather than an invented one.
 *
 * The output is still an ESTIMATE OF A RECIPE, not a lab assay of a plate.
 * Every document is written with `isEstimate: true`, its `source`, and the
 * full ingredient breakdown, so the UI can be honest about that and a coach
 * can see exactly what was assumed.
 *
 * SAFETY
 *
 * Dry run unless you pass `--commit`, matching backfillSaasData.cjs. Nothing
 * reaches Firestore until you have read the table it prints. Writes are
 * idempotent: a dish keeps its stable `tn_*` id, so re-running updates in
 * place and never duplicates.
 *
 * USAGE
 *
 *   # 1. Free key, 30 seconds: https://fdc.nal.usda.gov/api-key-signup.html
 *   export FDC_API_KEY=...............
 *   export GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json
 *
 *   node scripts/seedFoodLibrary.cjs                    # dry run, prints everything
 *   node scripts/seedFoodLibrary.cjs --commit           # writes
 *   node scripts/seedFoodLibrary.cjs --only=tn_lablabi  # one dish, while tuning
 *
 * Without FDC_API_KEY the script uses DEMO_KEY, which allows 30 requests an
 * hour. There are 64 distinct ingredients, so DEMO_KEY WILL rate-limit you
 * partway through. It is fine for a first look at one dish; get a real key
 * before a full run.
 */

const fs = require("fs");
const path = require("path");
const { DISHES } = require("./data/tunisianDishes.cjs");

const FDC_SEARCH = "https://api.nal.usda.gov/fdc/v1/foods/search";
const FDC_DETAIL = "https://api.nal.usda.gov/fdc/v1/food";
const CACHE_PATH = path.join(__dirname, ".fdc-cache.json");
const MAX_BATCH_WRITES = 400;

/*
 * USDA nutrient numbers. These are stable identifiers, not names, because
 * nutrient NAMES vary between datasets ("Energy" appears twice, in kcal and
 * kJ) and matching on the name is how you silently import kilojoules.
 */
const NUTRIENT = { ENERGY_KCAL: 1008, PROTEIN: 1003, FAT: 1004, CARBS: 1005 };

/* Foundation and SR Legacy are whole-food reference data. Branded is retail
 * packaging with inconsistent serving bases, so it is deliberately excluded. */
const DATA_TYPES = ["Foundation", "SR Legacy"];

// ---------------------------------------------------------------------------
// Args
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const options = {
    commit: false,
    only: null,
    showMatches: false,
    project: process.env.FIREBASE_PROJECT_ID,
    delayMs: 250,
  };
  argv.forEach((arg) => {
    if (arg === "--commit") options.commit = true;
    if (arg === "--showMatches") options.showMatches = true;
    if (arg.startsWith("--search=")) options.search = arg.slice("--search=".length);
    if (arg.startsWith("--only=")) options.only = arg.split("=")[1];
    if (arg.startsWith("--project=")) options.project = arg.split("=")[1];
    if (arg.startsWith("--delayMs=")) options.delayMs = Number(arg.split("=")[1]) || 0;
  });
  return options;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// USDA lookup, cached on disk
// ---------------------------------------------------------------------------

/*
 * Cached because the ingredient list repeats heavily — olive oil appears in
 * nineteen dishes — and because re-running while tuning gram weights should
 * not burn the hourly quota or change which USDA entry a dish resolved to.
 * Delete scripts/.fdc-cache.json to force a refresh.
 */
function loadCache() {
  try {
    return JSON.parse(fs.readFileSync(CACHE_PATH, "utf8"));
  } catch {
    return {};
  }
}

function saveCache(cache) {
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2));
}

/**
 * USDA parses the query as Lucene, so punctuation is SYNTAX, not text.
 * "chickpea flour (besan)" came back HTTP 400 because the parentheses are a
 * grouping operator. Stripped here rather than in the recipe file, so a dish
 * can be written the way a cook would write it and any future ingredient with
 * brackets, a slash or a colon keeps working.
 */
const sanitizeQuery = (query) =>
  String(query)
    .replace(/[+\-&|!(){}\[\]^"~*?:\\/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function per100g(food) {
  const out = { calories: null, protein: null, carbs: null, fats: null };
  for (const n of food.foodNutrients ?? []) {
    // The search endpoint and the detail endpoint name this field differently.
    const id = n.nutrientId ?? n.nutrient?.id;
    const value = n.value ?? n.amount;
    if (typeof value !== "number") continue;
    if (id === NUTRIENT.ENERGY_KCAL) out.calories = value;
    if (id === NUTRIENT.PROTEIN) out.protein = value;
    if (id === NUTRIENT.CARBS) out.carbs = value;
    if (id === NUTRIENT.FAT) out.fats = value;
  }
  return out;
}

async function lookupIngredient(ingredient, apiKey, cache, delayMs) {
  const key = ingredient.fdcId ? `id:${ingredient.fdcId}` : `q:${ingredient.query}`;
  if (cache[key]) return cache[key];

  // A pinned id skips search entirely — that is the whole point of pinning.
  if (ingredient.fdcId) {
    const detailUrl = `${FDC_DETAIL}/${ingredient.fdcId}?api_key=${encodeURIComponent(apiKey)}`;
    const detail = await fetch(detailUrl);
    if (!detail.ok) throw new Error(`USDA lookup failed for pinned fdcId ${ingredient.fdcId}: HTTP ${detail.status}`);
    const food = await detail.json();
    cache[key] = {
      ok: true,
      fdcId: food.fdcId,
      description: food.description,
      dataType: food.dataType,
      pinned: true,
      per100g: per100g(food),
    };
    await sleep(delayMs);
    return cache[key];
  }

  const url =
    `${FDC_SEARCH}?api_key=${encodeURIComponent(apiKey)}` +
    `&query=${encodeURIComponent(sanitizeQuery(ingredient.query))}` +
    `&dataType=${encodeURIComponent(DATA_TYPES.join(","))}` +
    `&pageSize=5`;

  const response = await fetch(url);
  if (response.status === 429) {
    throw new Error(
      "USDA rate limit hit (HTTP 429). DEMO_KEY allows 30 requests/hour.\n" +
        "Get a free key at https://fdc.nal.usda.gov/api-key-signup.html and set FDC_API_KEY."
    );
  }
  /*
   * One bad query used to abort the whole run. It is now recorded as
   * unresolved and the remaining ingredients still resolve — the dish that
   * needed it is rejected later, which is the correct blast radius.
   */
  if (!response.ok) {
    console.warn(`  HTTP ${response.status} for "${ingredient.query}" — treating as unresolved`);
    // NOT cached: an HTTP error can be transient, and writing it to disk would
    // make one bad moment permanent for every future run.
    await sleep(delayMs);
    return { ok: false, query: ingredient.query, httpStatus: response.status };
  }

  const body = await response.json();
  const candidates = body.foods ?? [];

  // Prefer an entry that actually carries all four macros; a hit with a
  // missing protein field would quietly contribute zero to the dish total.
  const usable = candidates.find((food) => {
    const m = per100g(food);
    return m.calories !== null && m.protein !== null && m.carbs !== null && m.fats !== null;
  });

  if (!usable) {
    cache[key] = { ok: false, query: ingredient.query, candidates: candidates.map((c) => c.description) };
    await sleep(delayMs);
    return cache[key];
  }

  cache[key] = {
    ok: true,
    fdcId: usable.fdcId,
    description: usable.description,
    dataType: usable.dataType,
    per100g: per100g(usable),
  };
  await sleep(delayMs);
  return cache[key];
}

// ---------------------------------------------------------------------------
// Recipe maths
// ---------------------------------------------------------------------------

const round = (value, dp = 1) => Math.round(value * 10 ** dp) / 10 ** dp;

/**
 * Strips accents so "salade méchouia" is reachable by typing "mechouia".
 * ̀-ͯ is the combining-diacritics block, written as escapes rather
 * than literal marks so the range survives any editor's encoding.
 */
const normalize = (text) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

function computeDish(dish, resolved) {
  const totals = { calories: 0, protein: 0, carbs: 0, fats: 0 };
  const breakdown = [];
  const unresolved = [];
  const forbidden = [];

  for (const ingredient of dish.ingredients) {
    const hit = resolved.get(ingredient.query);
    if (!hit || !hit.ok) {
      unresolved.push(ingredient.name);
      continue;
    }

    const banned = screenMatch(hit.description);
    if (banned) {
      forbidden.push(`${ingredient.name} -> "${hit.description}" (${banned})`);
      continue;
    }
    const factor = ingredient.grams / 100;
    totals.calories += hit.per100g.calories * factor;
    totals.protein += hit.per100g.protein * factor;
    totals.carbs += hit.per100g.carbs * factor;
    totals.fats += hit.per100g.fats * factor;

    breakdown.push({
      name: ingredient.name,
      grams: ingredient.grams,
      fdcId: hit.fdcId,
      matched: hit.description,
      ...(ingredient.absorbedOil ? { absorbedOil: true } : {}),
    });
  }

  const s = dish.servings;
  return {
    perServing: {
      calories: Math.round(totals.calories / s),
      protein: round(totals.protein / s),
      carbs: round(totals.carbs / s),
      fats: round(totals.fats / s),
    },
    breakdown,
    unresolved,
    forbidden,
  };
}

/**
 * Atwater cross-check: 4 kcal/g protein, 4 kcal/g carbohydrate, 9 kcal/g fat.
 *
 * If the summed macros disagree badly with the summed energy, an ingredient
 * resolved to the wrong food and the dish should not be published. This
 * catches the failure that a human reading a table would not.
 */
/**
 * Ingredients that must never enter a dish by accident.
 *
 * A query naming lamb resolved to "Pork, fresh, shoulder" — it scored well on
 * "shoulder, whole, separable lean and fat, raw" and USDA ranks on words, not
 * meaning. Every numeric check passed it, because pork is a perfectly
 * self-consistent food; it is simply the wrong one, and shipping it into a
 * Tunisian app would be a serious error rather than an inaccuracy.
 *
 * Matched DESCRIPTIONS are screened, not the queries, because the query is
 * exactly the thing that turned out to be untrustworthy. A dish that trips
 * this is rejected outright — never silently rounded away.
 */
const FORBIDDEN_IN_MATCH = /\b(pork|bacon|ham|lard|prosciutto|pancetta|chorizo|salami|gelatin|wine|beer|rum|liqueur|brandy)\b/i;

function screenMatch(description) {
  const hit = FORBIDDEN_IN_MATCH.exec(String(description || ""));
  return hit ? hit[0] : null;
}

function atwaterDelta(m) {
  const predicted = m.protein * 4 + m.carbs * 4 + m.fats * 9;
  if (!m.calories) return { predicted: Math.round(predicted), pct: Infinity };
  return { predicted: Math.round(predicted), pct: Math.abs(predicted - m.calories) / m.calories };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const apiKey = process.env.FDC_API_KEY || "DEMO_KEY";

  if (apiKey === "DEMO_KEY") {
    console.warn("! FDC_API_KEY not set — using DEMO_KEY (30 requests/hour).");
    console.warn("  A full run needs 64 lookups and will rate-limit.\n");
  }

  /*
   * Candidate browser.
   *
   * USDA ranks on word overlap, not meaning. "tomato paste" returned "Nuts,
   * almond paste" and a query naming lamb returned PORK — both scored well on
   * the words and were completely wrong foods. Rewriting the query string is
   * guessing; this prints the actual candidates with their ids so an
   * ingredient can be pinned to one that has been looked at.
   */
  if (options.search) {
    const url =
      `${FDC_SEARCH}?api_key=${encodeURIComponent(apiKey)}` +
      `&query=${encodeURIComponent(sanitizeQuery(options.search))}` +
      `&dataType=${encodeURIComponent(DATA_TYPES.join(","))}` +
      `&pageSize=25`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`USDA search failed: HTTP ${response.status}`);
    const body = await response.json();

    console.log(`Candidates for "${options.search}":\n`);
    console.log("FDC ID".padEnd(10) + "DESCRIPTION".padEnd(68) + "KCAL  PROT  CARB   FAT");
    console.log("-".repeat(104));
    for (const food of body.foods ?? []) {
      const m = per100g(food);
      if (m.calories === null) continue;
      console.log(
        String(food.fdcId).padEnd(10) +
          String(food.description).slice(0, 67).padEnd(68) +
          String(Math.round(m.calories)).padStart(4) +
          String(m.protein).padStart(6) +
          String(m.carbs).padStart(6) +
          String(m.fats).padStart(6)
      );
    }
    console.log('\nPin one by adding `fdcId: <id>` to that ingredient in data/tunisianDishes.cjs.');
    return;
  }

  const dishes = options.only ? DISHES.filter((d) => d.id === options.only) : DISHES;
  if (dishes.length === 0) {
    console.error(`No dish matches --only=${options.only}`);
    process.exit(1);
  }

  // ---- resolve every distinct ingredient once ----
  const cache = loadCache();

  /*
   * Deduplicated by query, but carrying the whole ingredient so an `fdcId`
   * pin is honoured. Keying on the query string alone would have silently
   * dropped every pin — the one feature that exists to fix a bad match.
   */
  const byQuery = new Map();
  for (const dish of dishes) {
    for (const ingredient of dish.ingredients) {
      if (!byQuery.has(ingredient.query)) byQuery.set(ingredient.query, ingredient);
    }
  }
  const resolved = new Map();

  console.log(`Resolving ${byQuery.size} ingredients against USDA FoodData Central...`);
  let fromCache = 0;
  for (const [query, ingredient] of byQuery) {
    const cacheKey = ingredient.fdcId ? `id:${ingredient.fdcId}` : `q:${query}`;
    const cached = Boolean(cache[cacheKey]);
    if (cached) fromCache += 1;
    const hit = await lookupIngredient(ingredient, apiKey, cache, cached ? 0 : options.delayMs);
    resolved.set(query, hit);
    if (!hit.ok) console.warn(`  UNRESOLVED  ${query}`);
  }
  saveCache(cache);
  console.log(`  ${fromCache} from cache, ${byQuery.size - fromCache} fetched\n`);

  /*
   * The point of deriving macros from a cited source is that the citation can
   * be checked. Without this the run is just as unauditable as typed-in
   * numbers would have been — you would be trusting a search you never saw.
   */
  if (options.showMatches) {
    console.log("REQUESTED".padEnd(46) + "MATCHED USDA ENTRY".padEnd(52) + "KCAL  PROT  CARB   FAT");
    console.log("-".repeat(128));
    for (const [query] of byQuery) {
      const hit = resolved.get(query);
      if (!hit?.ok) {
        console.log(query.slice(0, 45).padEnd(46) + "*** UNRESOLVED ***");
        continue;
      }
      const p = hit.per100g;
      console.log(
        query.slice(0, 45).padEnd(46) +
          `${hit.description}`.slice(0, 51).padEnd(52) +
          String(Math.round(p.calories)).padStart(4) +
          String(p.protein).padStart(6) +
          String(p.carbs).padStart(6) +
          String(p.fats).padStart(6)
      );
    }
    console.log();
  }

  // ---- compute and validate ----
  const documents = [];
  const rejected = [];

  for (const dish of dishes) {
    const { perServing, breakdown, unresolved, forbidden } = computeDish(dish, resolved);
    const atwater = atwaterDelta(perServing);

    // Checked before anything else: a wrong-ingredient match is not a
    // question of accuracy and must not be weighed against one.
    if (forbidden.length > 0) {
      rejected.push({ dish, reason: `FORBIDDEN INGREDIENT MATCH — ${forbidden.join("; ")}` });
      continue;
    }
    if (unresolved.length > 0) {
      rejected.push({ dish, reason: `unresolved ingredients: ${unresolved.join(", ")}` });
      continue;
    }
    if (!(perServing.calories > 0)) {
      rejected.push({ dish, reason: "computed zero calories" });
      continue;
    }
    if (atwater.pct > 0.15) {
      rejected.push({
        dish,
        reason: `Atwater mismatch: macros predict ${atwater.predicted} kcal vs ${perServing.calories} computed`,
      });
      continue;
    }

    documents.push({
      id: dish.id,
      data: {
        name: dish.name.fr,
        nameEn: dish.name.en,
        nameAr: dish.name.ar,
        // Prefix-searched by nutritionSearchService via orderBy/startAt.
        searchName: normalize(dish.name.fr),
        calories: perServing.calories,
        protein: perServing.protein,
        carbs: perServing.carbs,
        fats: perServing.fats,
        serving: dish.servingLabel,
        servings: dish.servings,
        category: dish.category,
        cuisine: "Tunisian",
        // Honesty fields. The UI can surface these; the data cannot pretend.
        isEstimate: true,
        source: "computed:USDA-FoodData-Central",
        method: "Recipe composition summed from USDA per-100g values, divided by servings.",
        ingredients: breakdown,
        ...(dish.note ? { note: dish.note } : {}),
      },
      atwater,
    });
  }

  // ---- report ----
  console.log("DISH".padEnd(26) + "KCAL".padStart(6) + "PROT".padStart(7) + "CARB".padStart(7) + "FAT".padStart(7) + "   ATWATER");
  console.log("-".repeat(72));
  for (const doc of documents) {
    const d = doc.data;
    console.log(
      d.searchName.slice(0, 25).padEnd(26) +
        String(d.calories).padStart(6) +
        String(d.protein).padStart(7) +
        String(d.carbs).padStart(7) +
        String(d.fats).padStart(7) +
        "   " +
        (doc.atwater.pct * 100).toFixed(1) + "%"
    );
  }

  if (rejected.length > 0) {
    console.log(`\n${rejected.length} dish(es) NOT written:`);
    for (const r of rejected) console.log(`  ${r.dish.id}: ${r.reason}`);
  }

  console.log(`\n${documents.length} dish(es) ready, ${rejected.length} rejected.`);

  if (!options.commit) {
    console.log("\nDry run. Nothing written. Re-run with --commit to write to Firestore.");
    return;
  }

  // ---- write ----
  const admin = require("firebase-admin");
  if (admin.apps.length === 0) {
    /*
     * "Unable to detect a Project Id in the current environment" is what the
     * admin SDK says when there are no credentials, which sends people
     * hunting for a project id they already have. Named here instead.
     */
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
      // merge:true so a hand-corrected field in the console is not clobbered
      // by a later re-run that only meant to refresh the macros.
      batch.set(db.collection("foods").doc(doc.id), {
        ...doc.data,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });
    }
    await batch.commit();
    written += slice.length;
    console.log(`  committed ${written}/${documents.length}`);
  }

  console.log(`\nWrote ${written} dishes to foods/.`);
}

main().catch((error) => {
  console.error("\n" + error.message);
  process.exit(1);
});
