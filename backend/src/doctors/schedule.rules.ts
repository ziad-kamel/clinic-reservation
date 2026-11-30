export type ScheduleWindow = { weekday: number; startMinute: number; endMinute: number };

/**
 * Checks one doctor's weekly windows. Returns an error message, or null when they are valid (D-148).
 * Each window must start before it ends. Windows on the same weekday must not overlap; touching is allowed.
 */
export function checkScheduleWindows(windows: ScheduleWindow[]): string | null {
  for (const w of windows) {
    if (w.startMinute >= w.endMinute) {
      return 'Each working window must end after it starts.';
    }
  }
  for (let weekday = 0; weekday <= 6; weekday++) {
    const day = windows.filter((w) => w.weekday === weekday).sort((a, b) => a.startMinute - b.startMinute);
    for (let i = 1; i < day.length; i++) {
      if (day[i].startMinute < day[i - 1].endMinute) {
        return 'Working windows on the same day must not overlap.';
      }
    }
  }
  return null;
}
