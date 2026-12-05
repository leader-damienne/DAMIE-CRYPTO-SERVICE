import type { Config, Context } from "@netlify/edge-functions";

/**
 * Pi domain ownership: only test.appdcs.com serves the Testnet (zasv) key
 * at /validation-key.txt. Apex / www / *.netlify.app keep Mainnet (kpjr)
 * via the static validation-key.txt (context.next).
 */
export default async (request: Request, context: Context) => {
  const host = (request.headers.get("host") || "").split(":")[0].toLowerCase();

  if (host === "test.appdcs.com") {
    const upstream = await fetch(
      new URL("/validation-key-testnet.txt", request.url)
    );
    const body = await upstream.text();
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  return context.next();
};

export const config: Config = {
  path: "/validation-key.txt",
};
