/**
 * Web shim for useReadingRepo – returns the in-memory repository without
 * importing expo-sqlite or requiring a SQLiteProvider.
 */
import { readingRepo } from '@/db/readingRepo.web';

const webRepo = readingRepo(null);

/** Returns the singleton in-memory reading repository on web. */
export function useReadingRepo() {
  return webRepo;
}
