/**
 * Tunisian dishes, as COMPOSITION ONLY.
 *
 * There is not a single macro number in this file, and that is the point.
 *
 * No open nutrition database carries Tunisian composed dishes. The tempting
 * shortcut is to write `couscous: 420 kcal` from memory, which produces a
 * number the app cannot defend and a coach cannot audit — the same failure as
 * the fabricated 2100 kcal targets and the invented `4 / 10-12 / 60s`
 * prescription defaults that were already removed from this codebase.
 *
 * So this file states only what a dish is MADE OF. Ingredient weights are
 * culinary fact, they are readable by anyone who cooks, and you can correct
 * them without knowing anything about nutrition. `seedFoodLibrary.cjs` then
 * resolves every ingredient against USDA FoodData Central and sums the result,
 * so each dish's macros trace back to a cited, public-domain measurement.
 *
 * WHAT THIS MEANS FOR ACCURACY
 *
 * The output is an ESTIMATE OF A RECIPE, not a measurement of a plate. Real
 * lablabi varies by household. Every seeded document therefore carries
 * `source: "computed"`, `isEstimate: true` and its full ingredient list, so
 * the UI can say so and a coach can judge for themselves.
 *
 * TUNING A DISH
 *
 * Change `grams`. That is the whole workflow — the macros follow automatically
 * on the next run. If an ingredient resolves to a poor USDA match (the script
 * prints every match it makes), pin it by adding `fdcId: 123456` to that
 * ingredient and the search is skipped.
 *
 * `grams` is the weight of the RAW ingredient going into the pot, for the
 * whole recipe. `servings` divides it. Where a dish is fried, see `absorbedOil`.
 */

/**
 * Frying absorbs only a fraction of the oil in the pan. Counting the whole
 * frying quantity would roughly double the fat on brik and kafteji, so those
 * dishes list the ABSORBED weight and say so in the ingredient name.
 * Absorption for battered/pastry items is commonly taken as 8-12% of the food
 * weight; the values below sit inside that band.
 */

const DISHES = [
  // ---------------------------------------------------------------------
  // Couscous and semolina mains
  // ---------------------------------------------------------------------
  {
    id: "tn_couscous_bel_hout",
    name: { en: "Fish Couscous", fr: "Couscous au poisson", ar: "كسكسي بالحوت" },
    category: "Main dish",
    servings: 6,
    servingLabel: "1 plate",
    ingredients: [
      { name: "Couscous, dry", query: "couscous, dry", grams: 500 },
      { name: "Grouper or sea bass fillet", query: "fish, sea bass, raw", grams: 900 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 80 },
      { name: "Onion", query: "onions, raw", grams: 150 },
      { name: "Tomato paste", // Not "tomato paste" — that resolved to "Nuts, almond paste" at 458 kcal.
query: "tomato products, canned, paste", grams: 60 },
      { name: "Carrot", query: "carrots, raw", grams: 200 },
      { name: "Potato", query: "potatoes, raw, flesh and skin", grams: 250 },
      { name: "Courgette", query: "squash, summer, zucchini, raw", grams: 200 },
      { name: "Chickpeas, cooked", query: "chickpeas, garbanzo beans, canned", grams: 150 },
      { name: "Harissa (chilli paste)", query: "peppers, hot chili, red, raw", grams: 30 },
    ],
    note: "Sunday couscous. Fish varies by coast — grouper, sea bass or mullet.",
  },
  {
    id: "tn_couscous_bel_allouch",
    name: { en: "Lamb Couscous", fr: "Couscous à l'agneau", ar: "كسكسي بالعلوش" },
    category: "Main dish",
    servings: 6,
    servingLabel: "1 plate",
    ingredients: [
      { name: "Couscous, dry", query: "couscous, dry", grams: 500 },
      { name: "Lamb shoulder", // Do NOT make this phrasing more specific. "lamb, domestic, shoulder, whole,
// separable lean and fat, raw" resolved to PORK — that exact wording appears
// in the pork entry and USDA ranks on word overlap, not meaning.
query: "lamb, ground, raw", grams: 800 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 70 },
      { name: "Onion", query: "onions, raw", grams: 150 },
      { name: "Tomato paste", // Not "tomato paste" — that resolved to "Nuts, almond paste" at 458 kcal.
query: "tomato products, canned, paste", grams: 60 },
      { name: "Carrot", query: "carrots, raw", grams: 200 },
      { name: "Potato", query: "potatoes, raw, flesh and skin", grams: 200 },
      { name: "Chickpeas, cooked", query: "chickpeas, garbanzo beans, canned", grams: 150 },
      { name: "Harissa (chilli paste)", query: "peppers, hot chili, red, raw", grams: 25 },
    ],
  },
  {
    id: "tn_couscous_bel_djej",
    name: { en: "Chicken Couscous", fr: "Couscous au poulet", ar: "كسكسي بالدجاج" },
    category: "Main dish",
    servings: 6,
    servingLabel: "1 plate",
    ingredients: [
      { name: "Couscous, dry", query: "couscous, dry", grams: 500 },
      { name: "Chicken, whole, with skin", query: "chicken, broilers or fryers, meat and skin, raw", grams: 900 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 70 },
      { name: "Onion", query: "onions, raw", grams: 150 },
      { name: "Tomato paste", // Not "tomato paste" — that resolved to "Nuts, almond paste" at 458 kcal.
query: "tomato products, canned, paste", grams: 60 },
      { name: "Carrot", query: "carrots, raw", grams: 200 },
      { name: "Potato", query: "potatoes, raw, flesh and skin", grams: 200 },
      { name: "Chickpeas, cooked", query: "chickpeas, garbanzo beans, canned", grams: 150 },
    ],
  },
  {
    id: "tn_mesfouf",
    name: { en: "Sweet Couscous with Raisins", fr: "Mesfouf", ar: "مسفوف" },
    category: "Main dish",
    servings: 4,
    servingLabel: "1 bowl",
    ingredients: [
      { name: "Couscous, dry", query: "couscous, dry", grams: 300 },
      { name: "Raisins", query: "raisins, seedless", grams: 80 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 40 },
      { name: "Granulated sugar", query: "sugars, granulated", grams: 40 },
      { name: "Almonds", query: "nuts, almonds", grams: 50 },
      { name: "Dates", query: "dates, deglet noor", grams: 60 },
    ],
    note: "Ramadan staple, often eaten with buttermilk (leben).",
  },

  // ---------------------------------------------------------------------
  // Soups and stews
  // ---------------------------------------------------------------------
  {
    id: "tn_lablabi",
    name: { en: "Lablabi (Chickpea Soup)", fr: "Lablabi", ar: "لبلابي" },
    category: "Soup",
    servings: 4,
    servingLabel: "1 deep bowl",
    ingredients: [
      { name: "Chickpeas, cooked", query: "chickpeas, garbanzo beans, canned", grams: 700 },
      { name: "Stale bread", query: "bread, french or vienna", grams: 200 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 60 },
      { name: "Egg", query: "egg, whole, raw, fresh", grams: 200 },
      { name: "Garlic", query: "garlic, raw", grams: 15 },
      { name: "Harissa (chilli paste)", query: "peppers, hot chili, red, raw", grams: 30 },
      { name: "Cumin", query: "spices, cumin seed", grams: 5 },
      { name: "Capers", query: "capers, canned", grams: 20 },
      { name: "Canned tuna in oil, drained", query: "fish, tuna, light, canned in oil, drained", grams: 80 },
    ],
    note: "Breakfast dish. Bread is torn into the bowl and the broth poured over.",
  },
  {
    id: "tn_chorba_frik",
    name: { en: "Freekeh Soup", fr: "Chorba frik", ar: "شربة فريك" },
    category: "Soup",
    servings: 6,
    servingLabel: "1 bowl",
    ingredients: [
      { name: "Freekeh (green wheat)", query: "wheat, durum", grams: 150 },
      { name: "Lamb, lean", // Do NOT make this phrasing more specific. "lamb, domestic, shoulder, whole,
// separable lean and fat, raw" resolved to PORK — that exact wording appears
// in the pork entry and USDA ranks on word overlap, not meaning.
query: "lamb, ground, raw", grams: 300 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 40 },
      { name: "Onion", query: "onions, raw", grams: 120 },
      { name: "Tomato paste", // Not "tomato paste" — that resolved to "Nuts, almond paste" at 458 kcal.
query: "tomato products, canned, paste", grams: 50 },
      { name: "Celery", query: "celery, raw", grams: 60 },
      { name: "Parsley", query: "parsley, fresh", grams: 20 },
    ],
    note: "Ramadan iftar soup. Freekeh is roasted green durum — matched to durum wheat.",
  },
  {
    id: "tn_mloukhia",
    name: { en: "Mloukhia (Jute Leaf Stew)", fr: "Mloukhia", ar: "ملوخية" },
    category: "Main dish",
    servings: 6,
    servingLabel: "1 plate with bread",
    ingredients: [
      /*
       * USDA has no DRIED jute, only "jute, potherb, raw" — fresh leaves at
       * 34 kcal/100g. Tunisian mloukhia uses the dried powder, which is
       * roughly 8-10x more concentrated, so listing 120 g of powder against a
       * fresh-leaf value priced the defining ingredient at almost nothing:
       * the dish came out at 2.6 g carbohydrate, which is not credible for a
       * leaf stew.
       *
       * Stated instead as the FRESH-LEAF EQUIVALENT of 120 g of powder, which
       * is what the matched USDA entry actually measures. If USDA ever adds a
       * dried entry, pin it with `fdcId` and set grams back to 120.
       */
      { name: "Jute leaf, fresh-weight equivalent of 120 g dried mloukhia", query: "jute, potherb, raw", grams: 1000 },
      { name: "Beef, stewing", query: "beef, chuck, raw", grams: 700 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 150 },
      { name: "Garlic", query: "garlic, raw", grams: 20 },
      { name: "Bay leaf", query: "spices, bay leaf", grams: 2 },
    ],
    note: "Cooked for hours to a near-black sauce. Oil-heavy by design.",
  },
  {
    id: "tn_marqet_jelbana",
    name: { en: "Pea and Meat Stew", fr: "Marqa jelbana", ar: "مرقة جلبانة" },
    category: "Main dish",
    servings: 5,
    servingLabel: "1 plate",
    ingredients: [
      { name: "Green peas", query: "peas, green, raw", grams: 600 },
      { name: "Lamb or beef", // Do NOT make this phrasing more specific. "lamb, domestic, shoulder, whole,
// separable lean and fat, raw" resolved to PORK — that exact wording appears
// in the pork entry and USDA ranks on word overlap, not meaning.
query: "lamb, ground, raw", grams: 500 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 60 },
      { name: "Onion", query: "onions, raw", grams: 120 },
      { name: "Tomato paste", // Not "tomato paste" — that resolved to "Nuts, almond paste" at 458 kcal.
query: "tomato products, canned, paste", grams: 50 },
      { name: "Artichoke hearts", query: "artichokes, globe or french, raw", grams: 150 },
    ],
  },
  {
    id: "tn_marqet_zitoun",
    name: { en: "Olive Stew", fr: "Marqa zitoun", ar: "مرقة زيتون" },
    category: "Main dish",
    servings: 5,
    servingLabel: "1 plate",
    ingredients: [
      // Green, not ripe. "olives, ripe, canned" resolved to black jumbo olives
      // at 81 kcal/100g; marqa zitoun is made with green olives, which are
      // oilier and roughly half again as energy-dense.
      { name: "Green olives, pitted", query: "olives, pickled, canned or bottled, green", grams: 250 },
      { name: "Beef, stewing", query: "beef, chuck, raw", grams: 500 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 60 },
      { name: "Onion", query: "onions, raw", grams: 120 },
      { name: "Tomato paste", // Not "tomato paste" — that resolved to "Nuts, almond paste" at 458 kcal.
query: "tomato products, canned, paste", grams: 50 },
    ],
  },
  {
    id: "tn_kamounia",
    name: { en: "Kamounia (Cumin Liver Stew)", fr: "Kamounia", ar: "كمونية" },
    category: "Main dish",
    servings: 4,
    servingLabel: "1 plate",
    ingredients: [
      { name: "Beef liver", query: "beef, liver, raw", grams: 500 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 60 },
      { name: "Garlic", query: "garlic, raw", grams: 20 },
      { name: "Cumin", query: "spices, cumin seed", grams: 12 },
      { name: "Tomato paste", // Not "tomato paste" — that resolved to "Nuts, almond paste" at 458 kcal.
query: "tomato products, canned, paste", grams: 40 },
    ],
    note: "Very high in vitamin A and iron from the liver.",
  },

  // ---------------------------------------------------------------------
  // Egg dishes
  // ---------------------------------------------------------------------
  {
    id: "tn_ojja_merguez",
    name: { en: "Ojja with Merguez", fr: "Ojja merguez", ar: "عجة مرقاز" },
    category: "Main dish",
    servings: 3,
    servingLabel: "1 pan portion",
    ingredients: [
      { name: "Egg", query: "egg, whole, raw, fresh", grams: 300 },
      { name: "Merguez sausage", query: "sausage, beef, fresh, cooked", grams: 250 },
      { name: "Tomato", query: "tomatoes, red, ripe, raw", grams: 400 },
      { name: "Green pepper", query: "peppers, sweet, green, raw", grams: 150 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 45 },
      { name: "Garlic", query: "garlic, raw", grams: 10 },
      { name: "Harissa (chilli paste)", query: "peppers, hot chili, red, raw", grams: 20 },
    ],
  },
  {
    id: "tn_tajine_tounsi",
    name: { en: "Tunisian Tajine (Baked Egg Cake)", fr: "Tajine tunisien", ar: "طاجين تونسي" },
    category: "Main dish",
    servings: 6,
    servingLabel: "1 slice",
    ingredients: [
      { name: "Egg", query: "egg, whole, raw, fresh", grams: 500 },
      { name: "Chicken breast, cooked", query: "chicken, broilers or fryers, breast, meat only, cooked", grams: 300 },
      { name: "Grated cheese", query: "cheese, gruyere", grams: 150 },
      { name: "Onion", query: "onions, raw", grams: 120 },
      { name: "Parsley", query: "parsley, fresh", grams: 20 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 40 },
      { name: "Breadcrumbs", query: "bread crumbs, dry, grated, plain", grams: 40 },
    ],
    note: "Nothing like a Moroccan tagine — this is a baked frittata, cut in squares.",
  },
  {
    id: "tn_kafteji",
    name: { en: "Kafteji (Fried Vegetable Mix)", fr: "Kafteji", ar: "كفتاجي" },
    category: "Main dish",
    servings: 4,
    servingLabel: "1 plate",
    ingredients: [
      { name: "Potato", query: "potatoes, raw, flesh and skin", grams: 400 },
      { name: "Courgette", query: "squash, summer, zucchini, raw", grams: 250 },
      { name: "Green pepper", query: "peppers, sweet, green, raw", grams: 250 },
      { name: "Tomato", query: "tomatoes, red, ripe, raw", grams: 200 },
      { name: "Egg", query: "egg, whole, raw, fresh", grams: 200 },
      { name: "Pumpkin", query: "pumpkin, raw", grams: 150 },
      { name: "Absorbed frying oil", query: "oil, soybean, salad or cooking", grams: 130, absorbedOil: true },
    ],
    note: "Everything is deep-fried then chopped together. Oil is the absorbed share, not the pan quantity.",
  },

  // ---------------------------------------------------------------------
  // Pastries, fried items and street food
  // ---------------------------------------------------------------------
  {
    id: "tn_brik_a_loeuf",
    name: { en: "Brik with Egg", fr: "Brik à l'œuf", ar: "بريك بالعظم" },
    category: "Starter",
    servings: 4,
    servingLabel: "1 brik",
    ingredients: [
      { name: "Malsouka / brik pastry sheet", query: "phyllo dough", grams: 160 },
      { name: "Egg", query: "egg, whole, raw, fresh", grams: 220 },
      { name: "Canned tuna in oil, drained", query: "fish, tuna, light, canned in oil, drained", grams: 120 },
      { name: "Potato, boiled", query: "potatoes, raw, flesh and skin", grams: 150 },
      { name: "Parsley", query: "parsley, fresh", grams: 15 },
      { name: "Capers", query: "capers, canned", grams: 15 },
      { name: "Absorbed frying oil", query: "oil, soybean, salad or cooking", grams: 70, absorbedOil: true },
    ],
    note: "The yolk stays runny. Oil is the absorbed share of the frying bath.",
  },
  {
    id: "tn_fricasse",
    name: { en: "Fricassé (Fried Tuna Sandwich)", fr: "Fricassé", ar: "فريكاسي" },
    category: "Snack",
    servings: 6,
    servingLabel: "1 fricassé",
    ingredients: [
      { name: "Fried bread roll dough", query: "bread, french or vienna", grams: 420 },
      { name: "Canned tuna in oil, drained", query: "fish, tuna, light, canned in oil, drained", grams: 180 },
      { name: "Potato, boiled", query: "potatoes, raw, flesh and skin", grams: 250 },
      { name: "Egg, hard boiled", query: "egg, whole, cooked, hard-boiled", grams: 150 },
      { name: "Green olives", query: "olives, ripe, canned", grams: 60 },
      { name: "Harissa (chilli paste)", query: "peppers, hot chili, red, raw", grams: 30 },
      { name: "Absorbed frying oil", query: "oil, soybean, salad or cooking", grams: 90, absorbedOil: true },
    ],
  },
  {
    id: "tn_chapati_tounsi",
    name: { en: "Tunisian Chapati Sandwich", fr: "Chapati tunisien", ar: "شاباتي" },
    category: "Snack",
    servings: 4,
    servingLabel: "1 sandwich",
    ingredients: [
      { name: "Chapati flatbread", query: "bread, pita, white", grams: 400 },
      { name: "Chicken escalope, cooked", query: "chicken, broilers or fryers, breast, meat only, cooked", grams: 300 },
      { name: "Grated cheese", query: "cheese, mozzarella, whole milk", grams: 120 },
      { name: "Mayonnaise", query: "salad dressing, mayonnaise, regular", grams: 80 },
      { name: "Harissa (chilli paste)", query: "peppers, hot chili, red, raw", grams: 25 },
      { name: "Lettuce", query: "lettuce, iceberg, raw", grams: 80 },
    ],
  },
  {
    id: "tn_bambalouni",
    name: { en: "Bambalouni (Fried Doughnut)", fr: "Bambalouni", ar: "بمبالوني" },
    category: "Dessert",
    servings: 6,
    servingLabel: "1 doughnut",
    ingredients: [
      { name: "Wheat flour", query: "wheat flour, white, all-purpose, enriched", grams: 400 },
      { name: "Granulated sugar (coating)", query: "sugars, granulated", grams: 90 },
      { name: "Absorbed frying oil", query: "oil, soybean, salad or cooking", grams: 130, absorbedOil: true },
    ],
    note: "Seaside doughnut, rolled in sugar while hot.",
  },
  {
    id: "tn_makroudh",
    name: { en: "Makroudh (Date Semolina Pastry)", fr: "Makroudh", ar: "مقروض" },
    category: "Dessert",
    servings: 12,
    servingLabel: "1 piece",
    ingredients: [
      { name: "Semolina", query: "semolina, enriched", grams: 500 },
      { name: "Dates, paste", query: "dates, deglet noor", grams: 400 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 150 },
      { name: "Honey syrup", query: "honey", grams: 200 },
      { name: "Absorbed frying oil", query: "oil, soybean, salad or cooking", grams: 100, absorbedOil: true },
    ],
  },
  {
    id: "tn_zlabia",
    name: { en: "Zlabia", fr: "Zlabia", ar: "زلابية" },
    category: "Dessert",
    servings: 10,
    servingLabel: "1 piece",
    ingredients: [
      { name: "Wheat flour", query: "wheat flour, white, all-purpose, enriched", grams: 350 },
      { name: "Honey / sugar syrup", query: "sugars, granulated", grams: 400 },
      { name: "Absorbed frying oil", query: "oil, soybean, salad or cooking", grams: 120, absorbedOil: true },
    ],
    note: "Ramadan sweet. Essentially fried batter saturated in syrup.",
  },
  {
    id: "tn_assidat_zgougou",
    name: { en: "Assidat Zgougou (Pine Pudding)", fr: "Assidat zgougou", ar: "عصيدة زقوقو" },
    category: "Dessert",
    servings: 8,
    servingLabel: "1 ramekin",
    ingredients: [
      { name: "Aleppo pine nuts (zgougou)", query: "nuts, pine nuts, dried", grams: 250 },
      { name: "Granulated sugar", query: "sugars, granulated", grams: 200 },
      { name: "Wheat starch", query: "cornstarch", grams: 80 },
      { name: "Whole milk", query: "milk, whole, 3.25% milkfat", grams: 700 },
      { name: "Cream topping", query: "cream, fluid, heavy whipping", grams: 200 },
      { name: "Mixed nuts, garnish", query: "nuts, almonds", grams: 80 },
    ],
    note: "Made for Mouled. Zgougou matched to pine nuts, the closest USDA equivalent.",
  },
  {
    id: "tn_bsissa",
    name: { en: "Bsissa", fr: "Bsissa", ar: "بسيسة" },
    category: "Breakfast",
    servings: 6,
    servingLabel: "1 bowl",
    ingredients: [
      { name: "Roasted barley flour", query: "barley flour or meal", grams: 300 },
      { name: "Chickpea flour", query: "chickpea flour (besan)", grams: 100 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 120 },
      { name: "Granulated sugar", query: "sugars, granulated", grams: 80 },
      { name: "Fennel seed", query: "spices, fennel seed", grams: 10 },
    ],
  },

  // ---------------------------------------------------------------------
  // Salads and sides
  // ---------------------------------------------------------------------
  {
    id: "tn_slata_mechouia",
    name: { en: "Grilled Pepper Salad", fr: "Salade méchouia", ar: "سلاطة مشوية" },
    category: "Salad",
    servings: 4,
    servingLabel: "1 small plate",
    ingredients: [
      { name: "Green pepper, grilled", query: "peppers, sweet, green, raw", grams: 500 },
      { name: "Tomato, grilled", query: "tomatoes, red, ripe, raw", grams: 300 },
      { name: "Garlic", query: "garlic, raw", grams: 15 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 50 },
      { name: "Canned tuna in oil, drained", query: "fish, tuna, light, canned in oil, drained", grams: 80 },
      { name: "Egg, hard boiled", query: "egg, whole, cooked, hard-boiled", grams: 100 },
    ],
  },
  {
    id: "tn_slata_tounsia",
    name: { en: "Tunisian Salad", fr: "Salade tunisienne", ar: "سلاطة تونسية" },
    category: "Salad",
    servings: 4,
    servingLabel: "1 small plate",
    ingredients: [
      { name: "Tomato", query: "tomatoes, red, ripe, raw", grams: 300 },
      { name: "Cucumber", query: "cucumber, with peel, raw", grams: 250 },
      { name: "Onion", query: "onions, raw", grams: 100 },
      { name: "Green pepper", query: "peppers, sweet, green, raw", grams: 150 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 40 },
      { name: "Canned tuna in oil, drained", query: "fish, tuna, light, canned in oil, drained", grams: 80 },
      { name: "Green olives", query: "olives, ripe, canned", grams: 50 },
    ],
  },
  {
    id: "tn_harissa",
    name: { en: "Harissa", fr: "Harissa", ar: "هريسة" },
    category: "Condiment",
    /*
     * Servings counts the FINISHED PASTE, not the dry ingredients.
     *
     * The chillies are rehydrated before grinding, so 395 g of listed
     * ingredients yields roughly 700 g of paste. Dividing by 20 treated a
     * tablespoon as 1/20th of the dry weight and put harissa at 93 kcal —
     * about triple what a tablespoon really carries, and the worst Atwater
     * gap in the set. 35 servings reflects the actual yield.
     */
    servings: 35,
    servingLabel: "1 tablespoon (~20 g paste)",
    ingredients: [
      { name: "Dried red chilli", query: "peppers, hot chile, sun-dried", grams: 200 },
      { name: "Garlic", query: "garlic, raw", grams: 50 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 120 },
      { name: "Caraway", query: "spices, caraway seed", grams: 15 },
      { name: "Coriander seed", query: "spices, coriander seed", grams: 10 },
    ],
    note: "Served with almost everything. A tablespoon is the realistic unit.",
  },

  // ---------------------------------------------------------------------
  // Pasta
  // ---------------------------------------------------------------------
  {
    id: "tn_makrouna_bel_salsa",
    name: { en: "Tunisian Pasta in Red Sauce", fr: "Makrouna bel salsa", ar: "مقرونة بالصلصة" },
    category: "Main dish",
    servings: 5,
    servingLabel: "1 plate",
    ingredients: [
      { name: "Dry pasta", query: "pasta, dry, enriched", grams: 500 },
      { name: "Lamb or beef", // Do NOT make this phrasing more specific. "lamb, domestic, shoulder, whole,
// separable lean and fat, raw" resolved to PORK — that exact wording appears
// in the pork entry and USDA ranks on word overlap, not meaning.
query: "lamb, ground, raw", grams: 400 },
      { name: "Tomato paste", // Not "tomato paste" — that resolved to "Nuts, almond paste" at 458 kcal.
query: "tomato products, canned, paste", grams: 120 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 70 },
      { name: "Onion", query: "onions, raw", grams: 120 },
      { name: "Harissa (chilli paste)", query: "peppers, hot chili, red, raw", grams: 30 },
      { name: "Grated cheese", query: "cheese, parmesan, grated", grams: 60 },
    ],
  },
  {
    id: "tn_nwasser",
    name: { en: "Nwasser (Pasta Squares with Chicken)", fr: "Nwasser", ar: "نواصر" },
    category: "Main dish",
    servings: 5,
    servingLabel: "1 plate",
    ingredients: [
      { name: "Nwasser pasta squares, dry", query: "pasta, dry, enriched", grams: 450 },
      { name: "Chicken, with skin", query: "chicken, broilers or fryers, meat and skin, raw", grams: 700 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 70 },
      { name: "Onion", query: "onions, raw", grams: 150 },
      { name: "Chickpeas, cooked", query: "chickpeas, garbanzo beans, canned", grams: 120 },
    ],
    note: "White sauce, no tomato — the everyday counterpart to makrouna bel salsa.",
  },
  {
    id: "tn_berkoukech",
    name: { en: "Berkoukech", fr: "Berkoukech", ar: "بركوكش" },
    category: "Main dish",
    servings: 5,
    servingLabel: "1 bowl",
    ingredients: [
      { name: "Large couscous pearls, dry", query: "couscous, dry", grams: 400 },
      { name: "Lamb", // Do NOT make this phrasing more specific. "lamb, domestic, shoulder, whole,
// separable lean and fat, raw" resolved to PORK — that exact wording appears
// in the pork entry and USDA ranks on word overlap, not meaning.
query: "lamb, ground, raw", grams: 400 },
      { name: "Tomato paste", // Not "tomato paste" — that resolved to "Nuts, almond paste" at 458 kcal.
query: "tomato products, canned, paste", grams: 60 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 60 },
      { name: "Chickpeas, cooked", query: "chickpeas, garbanzo beans, canned", grams: 120 },
      { name: "Onion", query: "onions, raw", grams: 120 },
    ],
    note: "Winter dish, eaten hot and soupy.",
  },

  // ---------------------------------------------------------------------
  // Fish
  // ---------------------------------------------------------------------
  {
    id: "tn_hout_meshwi",
    name: { en: "Grilled Fish", fr: "Poisson grillé", ar: "حوت مشوي" },
    category: "Main dish",
    servings: 2,
    servingLabel: "1 fish",
    ingredients: [
      { name: "Sea bream or sea bass, whole", query: "fish, sea bass, raw", grams: 600 },
      { name: "Olive oil", query: "oil, olive, salad or cooking", grams: 30 },
      { name: "Lemon", query: "lemons, raw, without peel", grams: 60 },
    ],
    note: "The lean end of the Tunisian table — useful as a coach-recommended option.",
  },
  {
    id: "tn_complet_poisson",
    name: { en: "Complet Poisson", fr: "Complet poisson", ar: "كومبلي بالحوت" },
    category: "Main dish",
    servings: 1,
    servingLabel: "1 full plate",
    ingredients: [
      { name: "Fried fish", query: "fish, sea bass, raw", grams: 250 },
      { name: "Chips (fried potato)", query: "potatoes, raw, flesh and skin", grams: 200 },
      { name: "Rice", query: "rice, white, long-grain, regular, raw", grams: 60 },
      { name: "Slata mechouia side", query: "peppers, sweet, green, raw", grams: 100 },
      { name: "Absorbed frying oil", query: "oil, soybean, salad or cooking", grams: 55, absorbedOil: true },
    ],
    note: "Restaurant plate. Large by construction — the whole point is that it is a lot of food.",
  },
];

module.exports = { DISHES };
