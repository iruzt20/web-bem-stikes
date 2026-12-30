// test:api writes rows and toggles one ormawa, so it runs only against a server
// on this machine that uses the testing project.
const TESTING_HOST = "hjevzpnifguewwqdupzt.supabase.co";
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

export function assertLocalTarget(apiUrl, supabaseUrl) {
  const api = URL.canParse(apiUrl) ? new URL(apiUrl) : null;
  if (!api || !LOCAL_HOSTS.includes(api.hostname)) {
    throw new Error("test:api only runs against a server on localhost.");
  }
  if (!URL.canParse(supabaseUrl ?? "") || new URL(supabaseUrl).host !== TESTING_HOST) {
    throw new Error("test:api only runs against the testing Supabase project.");
  }
  return api.origin;
}
