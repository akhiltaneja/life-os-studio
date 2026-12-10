const tables = new Set(["accounts", "transactions", "transfers", "finance_categories", "budgets", "investments", "investment_payments", "subscriptions"]);
const methods = new Set(["GET", "HEAD", "POST", "PATCH", "DELETE"]);
const tableSelects = new Map([
  ["transactions", new Set(["*", "*,account:accounts(*)", "tags"])],
]);

export function financeRequestPolicy(method, path, query) {
  const [service, version, resource] = path;
  const reads = method === "GET" || method === "HEAD";
  if (path.length === 3 && service === "rest" && version === "v1" && tables.has(resource) && methods.has(method)) {
    for (const select of query.getAll("select")) {
      const fields = select.replace(/\s+/g, "");
      if (fields !== "*" && !tableSelects.get(resource)?.has(fields)) return 400;
    }
    if (method === "PATCH" || method === "DELETE") {
      const ids = query.getAll("id");
      if (ids.length !== 1 || !/^eq\.[a-z0-9_-]{1,100}$/i.test(ids[0])) return 400;
    }
    return 200;
  }
  const canUseIcon = service === "storage" && version === "v1" && resource === "object" &&
    ((reads && path.length === 6 && path[3] === "authenticated" && path[4] === "icons") ||
      (method === "POST" && path.length === 5 && path[3] === "icons")) &&
    /^[\w.-]+\.(png|jpe?g|webp|gif|ico)$/i.test(path.at(-1) ?? "");
  return canUseIcon ? 200 : 404;
}
