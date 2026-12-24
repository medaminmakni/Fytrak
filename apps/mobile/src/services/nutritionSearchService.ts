/**
 * Nutrition Search Service
 * Integrates with Firestore Tunisian Food DB (INNTA) and Open Food Facts API
 */

import { db } from "../config/firebase";
import type { PortionBase } from "../features/nutrition/foodPortion";
import { collection, query, where, getDocs, limit, orderBy, startAt, endAt } from "firebase/firestore";

export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  servingSize?: string;
  /** What the macros above describe: 100 g, or one serving of a dish. */
  per: PortionBase;
  imageUrl?: string;
  isVerified?: boolean;
  source?: string;
}

const USER_AGENT = "FytrakMobile/1.0 (coding-assistant@fytrak.app)";
const OFF_SEARCH_URL = "https://world.openfoodfacts.org/cgi/search.pl";

// Whole products weigh several hundred KB a page; these are the fields used.
const OFF_FIELDS = "code,product_name,product_name_en,brands,nutriments,serving_size,image_front_small_url";
const OFF_TIMEOUT_MS = 10_000;
const OFF_RETRY_DELAY_MS = 700;

/** Open Food Facts answers 503 now and then, and usually recovers at once. */
const fetchProducts = async (url: string, isRetry = false): Promise<any[]> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OFF_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, "Accept": "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Food search answered ${response.status}`);
    return (await response.json()).products ?? [];
  } catch (error) {
    if (isRetry) throw error;
    await new Promise((resolve) => setTimeout(resolve, OFF_RETRY_DELAY_MS));
    return fetchProducts(url, true);
  } finally {
    clearTimeout(timeout);
  }
};

/** Throws only when nothing could be searched, so "no match" stays distinct. */
export const searchFood = async (searchTerm: string): Promise<FoodItem[]> => {
  if (!searchTerm || searchTerm.trim().length < 2) return [];

  const normalizedQuery = searchTerm.toLowerCase().trim();

  // 1. Search Firestore 'foods' collection
  let firestoreResults: FoodItem[] = [];
  try {
    const foodsRef = collection(db, "foods");
    
    // We search by name prefix for better performance in Firestore
    const q = query(
      foodsRef, 
      orderBy("searchName"),
      startAt(normalizedQuery),
      endAt(normalizedQuery + "\uf8ff"),
      limit(10)
    );

    const snapshot = await getDocs(q);
    firestoreResults = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        name: data.name,
        brand: data.nameAr || "Tunisian Dish",
        calories: data.calories,
        protein: data.protein,
        carbs: data.carbs,
        fats: data.fats,
        servingSize: data.serving,
        per: "serving",
        isVerified: true,
        source: data.source
      };
    });
  } catch (err) {
    console.error("[NutritionSearch] Firestore query failed:", err);
  }

  // 2. Search Open Food Facts
  try {
    const url = `${OFF_SEARCH_URL}?search_terms=${encodeURIComponent(searchTerm)}&search_simple=1&action=process&json=1&page_size=20&fields=${OFF_FIELDS}`;

    const products = await fetchProducts(url);

    // A product with no energy value is unknown, not 0 kcal. Offering it let a
    // client log a full meal as nothing.
    const known = products.filter((p: any) => Number(p.nutriments?.["energy-kcal_100g"]) > 0);
    const apiResults: FoodItem[] = known.map((p: any) => ({
      id: p.code,
      name: p.product_name || p.product_name_en || "Unknown Product",
      brand: p.brands,
      calories: Math.round(p.nutriments?.["energy-kcal_100g"] || 0),
      protein: p.nutriments?.protein_100g || 0,
      carbs: p.nutriments?.carbohydrates_100g || 0,
      fats: p.nutriments?.fat_100g || 0,
      servingSize: p.serving_size,
      per: "100g",
      imageUrl: p.image_front_small_url,
      isVerified: false,
      source: "Open Food Facts"
    }));

    // Merge results: Firestore (Tunisian) first, then API
    // Filter out duplicates if any (by name)
    const allResults = [...firestoreResults, ...apiResults];
    const uniqueResults = allResults.filter((v, i, a) => a.findIndex(t => (t.name === v.name)) === i);

    return uniqueResults;
  } catch (error) {
    console.warn("[NutritionSearch] Open Food Facts failed:", error);
    if (firestoreResults.length === 0) throw error;
    return firestoreResults;
  }
};
