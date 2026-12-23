/**
 * Parses host(s) and database name from a MongoDB URL. Never returns credentials.
 */
export function parseMongoTarget(mongoUrl) {
  const withoutProtocol = mongoUrl.replace(/^mongodb(\+srv)?:\/\//i, "");
  const pathStart = withoutProtocol.search(/[/?]/);
  const authority = pathStart === -1 ? withoutProtocol : withoutProtocol.slice(0, pathStart);
  const rest = pathStart === -1 ? "" : withoutProtocol.slice(pathStart);

  const atIndex = authority.lastIndexOf("@");
  const hostPart = atIndex === -1 ? authority : authority.slice(atIndex + 1);

  const dbMatch = rest.match(/^\/([^?]*)/);
  const dbName = dbMatch && dbMatch[1] ? decodeURIComponent(dbMatch[1]) : "(default)";

  const hostnames = hostPart
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      if (entry.startsWith("[")) {
        const end = entry.indexOf("]");
        return end === -1 ? entry : entry.slice(1, end);
      }
      return entry.split(":")[0];
    });

  const isLocal =
    hostnames.length > 0 &&
    hostnames.every((hostname) => {
      const lower = hostname.toLowerCase();
      return lower === "localhost" || lower === "127.0.0.1";
    });

  return { host: hostnames.join(",") || "unknown", dbName, isLocal };
}
