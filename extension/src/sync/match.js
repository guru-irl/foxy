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

/** The registrable part of a host, roughly: example.com, or example.co.uk. */
function site(url) {
  let host;
  try { host = new URL(url).hostname; } catch { return null; }
  const labels = host.replace(/^www\./, "").split(".").filter(Boolean);
  if (labels.length < 2) return null;
  const country = labels.length > 2 && labels.at(-1).length === 2 && labels.at(-2).length <= 3;
  return labels.slice(country ? -3 : -2).join(".");
}

/**
 * Preserve input order and consume duplicate URL bookmarks one at a time.
 * With sameSite, tabs left over pair with leftover bookmarks on the same site:
 * a pin restores on whatever page it was showing, not on its bookmark URL.
 */
export function matchTabs(tabs, bookmarks, { sameSite = false } = {}) {
  const pairs = [], used = new Set();
  let left = [];
  for (const tab of tabs) {
    const bookmark = bookmarks.find(candidate => !used.has(candidate.id) && candidate.url === tab.url);
    if (bookmark) {
      pairs.push({ tabId: tab.tabId, bookmarkId: bookmark.id });
      used.add(bookmark.id);
    } else {
      left.push(tab);
    }
  }
  if (sameSite) {
    left = left.filter(tab => {
      const key = site(tab.url);
      const bookmark = key && bookmarks.find(candidate => !used.has(candidate.id) && site(candidate.url) === key);
      if (!bookmark) return true;
      pairs.push({ tabId: tab.tabId, bookmarkId: bookmark.id });
      used.add(bookmark.id);
      return false;
    });
  }
  return { pairs, unmatchedTabs: left.map(tab => tab.tabId),
    unmatchedBookmarks: bookmarks.filter(bookmark => !used.has(bookmark.id)).map(bookmark => bookmark.id) };
}
