type KeyStore = Pick<Storage, "length" | "key" | "getItem" | "removeItem">;

const keys = (storage: KeyStore) =>
  Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((key) => key !== null);

/** What this device keeps for one account: favourites, weight, reminders, unsent changes. */
export function readLocalAccountData(storage: KeyStore, userId: string): Record<string, unknown> {
  return Object.fromEntries(
    keys(storage)
      .filter((key) => key.includes(userId) || key.startsWith("chaps-shopping-"))
      .map((key) => {
        const raw = storage.getItem(key) ?? "";
        try {
          return [key.replace(`:${userId}`, ""), JSON.parse(raw)];
        } catch {
          return [key.replace(`:${userId}`, ""), raw];
        }
      }),
  );
}

export function clearLocalAccountData(storage: KeyStore, userId: string) {
  for (const key of keys(storage))
    if (key.includes(userId) || key.startsWith("chaps-shopping-")) storage.removeItem(key);
}
