export async function purchaseRequest(url, options = {}) {
  const response = await fetch(url, { cache: "no-store", ...options });
  let result;
  try { result = await response.json(); } catch { throw new Error("The server did not respond. Retry your submission to check whether it was saved."); }
  if (!response.ok || !result.success) throw new Error(result.error || "Request failed");
  return result.data;
}

export const fieldClass = "w-full rounded border border-zinc-300 bg-white px-3 py-2 text-zinc-900 focus:outline-none focus:ring-2 focus:ring-black";
export const buttonClass = "rounded bg-black px-4 py-2 text-white hover:bg-zinc-800 disabled:opacity-50";
