/** Copy of `list` with one item moved, and `ordem` matching the new positions. */
export function reorder<T extends object>(list: Array<T>, from: number, to: number): Array<T> {
  const result = [...list];
  result.splice(to, 0, ...result.splice(from, 1));
  return result.map((item, ordem) => ({ ...item, ordem }));
}

/** Where the item at `index` is after another one (or itself) goes from `from` to `to`. */
export function movedIndex(index: number, from: number, to: number): number {
  if (index == from) {
    return to;
  }
  if (from < index && index <= to) {
    return index - 1;
  }
  return to <= index && index < from ? index + 1 : index;
}

/**
 * Gap (0 = before the first item, n = after the last one) closest to a point, for items that can
 * wrap into several lines, which the CDK's own sorting does not support.
 */
export function closestGap(rects: Array<DOMRect>, x: number, y: number): number {
  let gap = 0;
  let best = Infinity;
  rects.forEach((rect, i) => {
    const line = Math.max(rect.top - y, y - rect.bottom, 0);
    const center = rect.left + rect.width / 2;
    // The line comes first: a far item of the right line wins over a near one of another line.
    const distance = line * 10000 + Math.abs(x - center);
    if (distance < best) {
      best = distance;
      gap = x > center ? i + 1 : i;
    }
  });
  return gap;
}
