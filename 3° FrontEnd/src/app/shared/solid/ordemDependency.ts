export class OrdemDependency{
  /**
   * Returns a new array sorted by `ordem` (numeric, stable).
   *
   * The previous implementation used `Array.prototype.sort()` without a comparator, which
   * sorts numbers as strings (10 came before 2), and it matched elements by `ordem`, so
   * two entities sharing the same `ordem` produced a duplicate and dropped the other one.
   */
  public static ordenar<T extends { ordem?: number }>(child: Array<T> | null | undefined): Array<T>{
    if (!child) {
      return [];
    }
    return [...child].sort((a, b) => (a?.ordem ?? 0) - (b?.ordem ?? 0));
  }
}
