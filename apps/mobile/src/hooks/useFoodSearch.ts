import { useState, useCallback, useEffect } from "react";
import { searchFood, type FoodItem } from "../services/nutritionSearchService";

type UseFoodSearchOptions = {
  debounceMs?: number;
};

export function useFoodSearch(options: UseFoodSearchOptions = {}) {
  const { debounceMs = 400 } = options;
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FoodItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  /** Why the list is empty. Null while typing, searching, or with results. */
  const [emptyReason, setEmptyReason] = useState<"noMatch" | "failed" | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    setEmptyReason(null);
    if (trimmed.length < 2) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    // `isActive` prevents a slow in-flight search from resolving after the
    // component unmounted (setState-after-unmount warning) or, worse, after a
    // newer query already returned — which would overwrite fresh results with
    // stale ones.
    let isActive = true;

    const handler = setTimeout(async () => {
      setIsSearching(true);
      try {
        const found = await searchFood(trimmed);
        if (isActive) {
          setResults(found);
          if (found.length === 0) setEmptyReason("noMatch");
        }
      } catch (e) {
        console.warn("Food search failed:", e);
        if (isActive) {
          setResults([]);
          setEmptyReason("failed");
        }
      } finally {
        if (isActive) setIsSearching(false);
      }
    }, debounceMs);

    return () => {
      isActive = false;
      clearTimeout(handler);
    };
  }, [query, debounceMs]);

  return {
    query,
    setQuery,
    results,
    isSearching,
    emptyReason,
  };
}
