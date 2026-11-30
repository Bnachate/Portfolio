import { HttpError } from '../http';

/**
 * Optimistic concurrency: an edit form sends back the `updatedAt` it was opened with
 * (`expectedUpdatedAt`). If the row changed since (another tab, a reorder, a script),
 * saving would silently overwrite that change with the form's stale copy: refuse with a 409.
 * Requests without `expectedUpdatedAt` (scripts, older clients) are not checked.
 * Compared at millisecond precision: what the JSON round trip keeps of a Postgres timestamp.
 */
export function assertUnchanged(current: Date | null, expected: string | null | undefined, changed: string): void {
  if (expected === undefined) return;
  const expectedTime = expected === null ? null : new Date(expected).getTime();
  const currentTime = current === null ? null : current.getTime();
  if (expectedTime !== currentTime) {
    // `changed` agrees in gender: "Ce projet a été modifié", "Cette expérience a été modifiée"...
    throw new HttpError(409, `${changed} entre-temps (dans un autre onglet ?). Rien n'a été enregistré : rechargez la page pour repartir de la dernière version.`);
  }
}
