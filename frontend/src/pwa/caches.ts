/** Offline copies of API answers belong to one person and one school: remove them on sign-out and when switching school. */
export async function wipeApiCaches(): Promise<void> {
  if (typeof caches === 'undefined') return;
  const names = await caches.keys();
  await Promise.all(names.filter((n) => n.startsWith('api-')).map((n) => caches.delete(n)));
}
