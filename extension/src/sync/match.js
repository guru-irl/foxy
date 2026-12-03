/** Match by shared URLs, then this device's previous folders, then index. */
export function matchGroups(open, folders, previousOpen = []) {
  const pairs = [], unmatchedGroups = [], used = new Set(), preferred = new Set(previousOpen);
  for (const group of open) {
    const urls = new Set(group.urls);
    let best = null, bestOverlap = -1;
    for (const folder of folders) {
      if (used.has(folder.id) || (group.title ?? "").trim() !== folder.name.trim() || group.color !== folder.color) continue;
      const overlap = [...new Set(folder.bookmarks.map(bookmark => bookmark.url))]
        .filter(url => urls.has(url)).length;
      if (overlap > bestOverlap || (overlap === bestOverlap
        && (Number(preferred.has(folder.id)) > Number(preferred.has(best.id))
          || (preferred.has(folder.id) === preferred.has(best.id) && folder.index < best.index)))) {
        best = folder;
        bestOverlap = overlap;
      }
    }
    if (best) {
      pairs.push({ groupId: group.groupId, folderId: best.id });
      used.add(best.id);
    } else {
      unmatchedGroups.push(group.groupId);
    }
  }
  return { pairs, unmatchedGroups, unmatchedFolders: folders.filter(folder => !used.has(folder.id)).map(folder => folder.id) };
}

/**
 * Preserve input order and consume duplicate URL bookmarks one at a time.
 * seen maps a pin bookmark to the URL this device's pin last showed. Firefox
 * restores a pin on exactly that page, so a tab first pairs with the bookmark
 * this device expects there: its seen URL, else its own URL. A pin that browsed
 * to another pin's URL then keeps its own bookmark.
 */
export function matchTabs(tabs, bookmarks, { seen = null } = {}) {
  const pairs = [], used = new Set();
  const take = (tab, bookmark) => { pairs.push({ tabId: tab.tabId, bookmarkId: bookmark.id }); used.add(bookmark.id); };
  let left = tabs;
  if (seen) {
    left = left.filter(tab => {
      const bookmark = bookmarks.find(candidate => !used.has(candidate.id) && (seen.get(candidate.id) ?? candidate.url) === tab.url);
      if (bookmark) take(tab, bookmark);
      return !bookmark;
    });
  }
  left = left.filter(tab => {
    const bookmark = bookmarks.find(candidate => !used.has(candidate.id) && candidate.url === tab.url);
    if (bookmark) take(tab, bookmark);
    return !bookmark;
  });
  return { pairs, unmatchedTabs: left.map(tab => tab.tabId),
    unmatchedBookmarks: bookmarks.filter(bookmark => !used.has(bookmark.id)).map(bookmark => bookmark.id) };
}
