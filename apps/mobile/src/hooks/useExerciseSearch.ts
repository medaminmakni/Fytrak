import { useCallback, useEffect, useMemo, useState } from "react";
import {
  collection,
  getDocs,
  limit as firestoreLimit,
  orderBy,
  query as firestoreQuery,
  startAfter,
  where,
} from "firebase/firestore";
import { db } from "../config/firebase";
import { searchAscendExercises } from "../services/exerciseMediaService";
import { EXERCISE_LIBRARY, type ExerciseLibraryItem, t as tEx } from "../constants/exercises";
import {
  mergeExerciseSources,
  type SearchFailureScope,
} from "../features/workouts/exerciseSearchState";
import { libraryExerciseNamed } from "../features/workouts/exerciseNames";

type UseExerciseSearchOptions = {
  minQueryLength?: number;
  fetchLimit?: number;
  displayLimit?: number;
  debounceMs?: number;
  includeEquipment?: boolean;
  includeMuscleGroup?: boolean;
  /** Rows added per "load more" while browsing. */
  pageSize?: number;
};

type CacheEntry = {
  results: ExerciseLibraryItem[];
  expiresAt: number;
};

/**
 * Results plus whether any SOURCE failed.
 *
 * The Ascend call had its own `.catch(() => [])` inside this fetch, so losing
 * that source produced a shorter list and no error anywhere — the outer handler
 * never saw it. Partial loss is now carried out rather than swallowed here.
 */
type RemoteFetch = {
  results: ExerciseLibraryItem[];
  failure: SearchFailureScope | null;
};

const CACHE_TTL_MS = 2 * 60 * 1000;
const searchCache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<RemoteFetch>>();

const normalize = (value: string) => value.trim().toLowerCase();

/**
 * One page of the remote library, for BROWSING rather than searching.
 *
 * The search path filters on `nameLower` and never runs below
 * `minQueryLength`, so with an empty box the Firestore library was invisible —
 * the list showed only the bundled exercises. This is the browse counterpart:
 * ordered, cursor-paged, and only ever fetched when the reader asks for more.
 *
 * Paging matters on Spark. The library is well over a thousand entries and
 * fetching it whole on every modal open would spend the 50k daily read
 * allowance in about thirty opens.
 *
 * Ordered by `nameLower` because a cursor needs a stable sort; `startAfter`
 * on an unordered query silently returns overlapping pages.
 */
const fetchExercisePage = async (
  pageSize: number,
  cursor: unknown
): Promise<{ results: ExerciseLibraryItem[]; nextCursor: unknown; reachedEnd: boolean }> => {
  const constraints: any[] = [orderBy("nameLower"), firestoreLimit(pageSize)];
  if (cursor) constraints.splice(1, 0, startAfter(cursor));

  const snapshot = await getDocs(firestoreQuery(collection(db, "exercises"), ...constraints));

  const results: ExerciseLibraryItem[] = [];
  snapshot.forEach((exerciseDoc) => results.push(exerciseDoc.data() as ExerciseLibraryItem));

  return {
    results,
    nextCursor: snapshot.docs[snapshot.docs.length - 1] ?? cursor,
    // A short page means the end. Equal-length pages stay open so the last
    // exact-multiple page is not dropped.
    reachedEnd: snapshot.docs.length < pageSize,
  };
};

const fetchRemoteExercises = async (
  searchText: string,
  fetchLimit: number
): Promise<RemoteFetch> => {
  const q = firestoreQuery(
    collection(db, "exercises"),
    where("nameLower", ">=", searchText),
    where("nameLower", "<=", `${searchText}\uf8ff`),
    firestoreLimit(fetchLimit)
  );

  // Run independently. A Firestore outage must not prevent a healthy media
  // source from returning results, and vice versa.
  const [firestoreResult, apiResult] = await Promise.allSettled([
    getDocs(q).then((snapshot) => {
      const results: ExerciseLibraryItem[] = [];
      snapshot.forEach((exerciseDoc) => results.push(exerciseDoc.data() as ExerciseLibraryItem));
      return results;
    }),
    searchAscendExercises(searchText, fetchLimit),
  ]);

  if (firestoreResult.status === "rejected") {
    console.warn("Firestore exercise search failed:", firestoreResult.reason);
  }
  if (apiResult.status === "rejected") {
    console.warn("AscendAPI search failed:", apiResult.reason);
  }

  return mergeExerciseSources<ExerciseLibraryItem>([
    firestoreResult.status === "fulfilled"
      ? { ok: true, results: firestoreResult.value }
      : { ok: false },
    apiResult.status === "fulfilled"
      ? { ok: true, results: apiResult.value }
      : { ok: false },
  ]);
};

export function useExerciseSearch(options: UseExerciseSearchOptions = {}) {
  const {
    minQueryLength = 2,
    fetchLimit = 20,
    displayLimit = 30,
    debounceMs = 500,
    includeEquipment = false,
    includeMuscleGroup = true,
    pageSize = 100,
  } = options;

  const [query, setQuery] = useState("");
  const [remoteExercises, setRemoteExercises] = useState<ExerciseLibraryItem[]>([]);

  /*
   * Browse paging. Kept apart from the search state above because the two
   * answer different questions and must not clear one another: typing resets
   * paging, but a page fetch must never disturb a search in flight.
   */
  const [browsePages, setBrowsePages] = useState<ExerciseLibraryItem[]>([]);
  const [browseCursor, setBrowseCursor] = useState<unknown>(null);
  const [browseExhausted, setBrowseExhausted] = useState(false);
  const [extraRows, setExtraRows] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  /**
   * Null when the last search reached every source.
   *
   * Without this an outage was indistinguishable from "no matches", because the
   * local library still merged in and produced a short-but-plausible list.
   */
  const [searchFailure, setSearchFailure] = useState<SearchFailureScope | null>(null);
  /** Bumped by `retry()` to re-run the effect for the current query. */
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    const normalizedQuery = normalize(query);

    if (normalizedQuery.length < minQueryLength) {
      setRemoteExercises([]);
      setIsSearching(false);
      setSearchFailure(null);
      return;
    }

    let isActive = true;
    const cacheKey = `${normalizedQuery}|${fetchLimit}`;
    const cached = searchCache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      setRemoteExercises(cached.results);
      setIsSearching(false);
      // Only complete results are cached, so a hit is known-good.
      setSearchFailure(null);
      return;
    }

    const debounceTimer = setTimeout(() => {
      setIsSearching(true);

      let pending = inFlight.get(cacheKey);
      if (!pending) {
        pending = fetchRemoteExercises(normalizedQuery, fetchLimit);
        inFlight.set(cacheKey, pending);
      }

      pending
        .then(({ results, failure }) => {
          if (!isActive) return;
          inFlight.delete(cacheKey);
          /*
           * A partial result is NOT cached. Caching it would freeze an outage
           * into the next two minutes of searches, long after the source came
           * back, and the coach would have no way to tell.
           */
          if (!failure) {
            searchCache.set(cacheKey, {
              results,
              expiresAt: Date.now() + CACHE_TTL_MS,
            });
          }
          setRemoteExercises(results);
          setSearchFailure(failure);
          setIsSearching(false);
        })
        .catch((error) => {
          if (!isActive) return;
          console.error("Exercise search failed:", error);
          inFlight.delete(cacheKey);
          setRemoteExercises([]);
          setSearchFailure("all");
          setIsSearching(false);
        });
    }, debounceMs);

    return () => {
      isActive = false;
      clearTimeout(debounceTimer);
    };
  }, [query, minQueryLength, fetchLimit, debounceMs, retryToken]);

  const isBrowsing = normalize(query).length < minQueryLength;

  /* A new query invalidates paging: page 3 of "browse everything" says nothing
   * about the results for "squat". Fetched pages are kept, so returning to an
   * empty box does not re-read what was already paid for. */
  useEffect(() => {
    setExtraRows(0);
  }, [query]);

  /**
   * Reveals another `pageSize` rows, fetching from Firestore only when the
   * locally bundled library has actually run out.
   *
   * Ordering is local-first on purpose: those 873 are already in memory, cost
   * nothing and cover the common case, so a reader usually never triggers a
   * read at all.
   */
  const loadMore = useCallback(async () => {
    const nextExtra = extraRows + pageSize;
    setExtraRows(nextExtra);

    if (!isBrowsing || browseExhausted || isLoadingMore) return;

    const localCount = EXERCISE_LIBRARY.length;
    const needed = displayLimit + nextExtra - localCount - browsePages.length;
    if (needed <= 0) return;

    setIsLoadingMore(true);
    try {
      const page = await fetchExercisePage(pageSize, browseCursor);
      const seen = new Set([
        ...EXERCISE_LIBRARY.map((item) => item.id),
        ...browsePages.map((item) => item.id),
      ]);
      setBrowsePages((current) => [...current, ...page.results.filter((item) => !seen.has(item.id))]);
      setBrowseCursor(page.nextCursor);
      setBrowseExhausted(page.reachedEnd);
    } catch (error) {
      // Surfaced as "no more to load" rather than a crash; the rows already
      // on screen remain valid and the reader can retry by tapping again.
      console.warn("Exercise page fetch failed:", error);
    } finally {
      setIsLoadingMore(false);
    }
  }, [extraRows, pageSize, isBrowsing, browseExhausted, isLoadingMore, displayLimit, browsePages, browseCursor]);

  const filteredExercises = useMemo(() => {
    const normalizedQuery = normalize(query);

    const matchesLibrary = EXERCISE_LIBRARY.filter((exercise) => {
      // Any language: people type the gym name they know, not the app's.
      const nameMatch = Object.values(exercise.name).some((name) => name.toLowerCase().includes(normalizedQuery));
      const muscleMatch =
        includeMuscleGroup &&
        exercise.muscleGroup?.toLowerCase().includes(normalizedQuery);
      const equipmentMatch =
        includeEquipment &&
        exercise.equipment?.toLowerCase().includes(normalizedQuery);

      return nameMatch || muscleMatch || equipmentMatch;
    });

    const seen = new Set(matchesLibrary.map((exercise) => exercise.id));
    const merged = [
      ...matchesLibrary,
      ...remoteExercises.filter((exercise) => !seen.has(exercise.id)),
      // Browse pages only; while searching, `remoteExercises` is the answer
      // and paged rows would reintroduce entries the query excluded.
      ...(isBrowsing ? browsePages.filter((exercise) => !seen.has(exercise.id)) : []),
    ];

    /* `displayLimit` remains the first page, so any consumer that never calls
     * `loadMore` behaves exactly as before this was added. */
    return merged.slice(0, displayLimit + extraRows);
  }, [
    query,
    remoteExercises,
    browsePages,
    isBrowsing,
    includeEquipment,
    includeMuscleGroup,
    displayLimit,
    extraRows,
  ]);

  /**
   * True when another page could exist.
   *
   * While browsing this stays true until Firestore returns a short page, so
   * the control does not vanish before the remote library is exhausted.
   */
  const hasMore = useMemo(() => {
    const shown = displayLimit + extraRows;
    if (isBrowsing) return !browseExhausted || shown < EXERCISE_LIBRARY.length + browsePages.length;
    return shown < EXERCISE_LIBRARY.length + remoteExercises.length;
  }, [displayLimit, extraRows, isBrowsing, browseExhausted, browsePages.length, remoteExercises.length]);

  const findExerciseInfo = useCallback(
    (lookup: { id?: string; name?: string } | string) => {
      const id = typeof lookup === "string" ? undefined : lookup.id;
      const name = typeof lookup === "string" ? lookup : lookup.name;
      const known = libraryExerciseNamed(name);
      if (known && !id) return known;
      const normalizedName = name ? normalize(name) : "";

      return (
        [...EXERCISE_LIBRARY, ...remoteExercises].find((candidate) => {
          if (id && candidate.id === id) return true;
          if (!normalizedName) return false;
          return normalize(tEx(candidate.name)) === normalizedName;
        }) ?? known
      );
    },
    [remoteExercises]
  );

  /**
   * Re-runs the current query.
   *
   * Drops the cached entry first so a retry actually reaches the network
   * rather than replaying whatever was stored before the outage.
   */
  const retry = useCallback(() => {
    searchCache.delete(`${normalize(query)}|${fetchLimit}`);
    setSearchFailure(null);
    setRetryToken((token) => token + 1);
  }, [query, fetchLimit]);

  return {
    query,
    setQuery,
    isSearching,
    remoteExercises,
    filteredExercises,
    findExerciseInfo,
    /** Additive: existing consumers that ignore these are unaffected. */
    searchFailure,
    retry,
    loadMore,
    hasMore,
    isLoadingMore,
  };
}
