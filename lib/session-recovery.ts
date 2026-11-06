// Only an authentication failure permits one refresh. Outages must remain visible.
export async function recoverSession<T>(
  load: () => Promise<T>,
  refresh: () => Promise<unknown>,
  coordinate?: (operation: () => Promise<T>) => Promise<T>,
): Promise<T> {
  // Recheck /me inside the cross-tab lock before consuming a rotating refresh token.
  if (coordinate) return coordinate(() => recoverSession(load, refresh));
  try {
    return await load();
  } catch (error) {
    if (!(error instanceof Error) || !('status' in error) || error.status !== 401) throw error;
    await refresh();
    return load();
  }
}
