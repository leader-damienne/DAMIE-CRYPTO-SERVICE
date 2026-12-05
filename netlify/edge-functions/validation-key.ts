import type { Config, Context } from "@netlify/edge-functions";

/**
 * Pi domain ownership at /validation-key.txt:
 * - Testnet (zasv): test.appdcs.com and *.netlify.app (Pi portal still
 *   checks damie-crypto-service.netlify.app)
 * - Mainnet (kpjr): appdcs.com / www.appdcs.com via static validation-key.txt
 */
function servesTestnetKey(host: string): boolean {
  return host === "test.appdcs.com" || host.endsWith(".netlify.app");
}

export default async (request: Request, context: Context) => {
  const host = (request.headers.get("host") || "").split(":")[0].toLowerCase();

  if (servesTestnetKey(host)) {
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
