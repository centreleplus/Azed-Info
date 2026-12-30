import { autoGlobalMigration } from './autoGlobalMigration';

export interface DatabaseSchema {
  users?: any[];
  courses?: any[];
  interactiveQuizzes?: any[];
  ebooks?: any[];
  todoEvents?: any[];
  signUpOffers?: any[];
  products?: any[];
  [key: string]: any;
}

/**
 * Idempotent canonical badge migration delegate backed by autoGlobalMigration.
 * Strictly normalizes to: FREEMIUM | ESSENTIEL | LIVE+ | REVISION+ | INTEGRAL
 */
export const autoMigrateBadges = (db: DatabaseSchema): boolean => {
  const count = autoGlobalMigration(db, { force: true });
  return count > 0;
};

export default autoMigrateBadges;
