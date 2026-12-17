const MINUTE = 60_000;

/** An explicit offset keeps model wall-clock calculations independent of the server's timezone. */
export function clockHour(at: Date, offsetMinutes?: number): number {
  if (offsetMinutes === undefined) return at.getHours() + at.getMinutes() / 60 + at.getSeconds() / 3600;
  const wall = new Date(+at + offsetMinutes * MINUTE);
  return wall.getUTCHours() + wall.getUTCMinutes() / 60 + wall.getUTCSeconds() / 3600;
}

export function clockDayStart(at: Date, offsetMinutes?: number): Date {
  if (offsetMinutes === undefined) return new Date(at.getFullYear(), at.getMonth(), at.getDate());
  const wall = new Date(+at + offsetMinutes * MINUTE);
  wall.setUTCHours(0, 0, 0, 0);
  return new Date(+wall - offsetMinutes * MINUTE);
}

export function clockDateKey(at: Date, offsetMinutes?: number): string {
  if (offsetMinutes !== undefined) return new Date(+at + offsetMinutes * MINUTE).toISOString().slice(0, 10);
  return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;
}
