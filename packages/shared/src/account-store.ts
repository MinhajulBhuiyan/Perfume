// What a logged in customer reads and saves, with their own login. The database looks at the login itself: nothing here says whose data it is.
// Everything throws when the database cannot be reached, and gives nothing when the login is over.
import type { Account, MyOrder, MyOrders, Saved } from "./accounts.ts";
import type { Invoice } from "./invoice.ts";
import { failed, shopClient, userClient } from "./supabase.ts";

/** The login is not valid any more, or too old. */
export const loginOver = (error: unknown) => /^PGRST30[0-3]$/.test((error as { code?: string })?.code ?? "");

async function ask<T>(token: string, name: string, values: object = {}): Promise<T | undefined> {
  const { data, error } = await userClient(token).rpc(name, values);
  if (error && !loginOver(error)) throw failed(error);
  return (data as T | null) ?? undefined;
}

export const myAccount = (token: string) => ask<Account>(token, "my_account");
export const myOrders = (token: string, page: number) => ask<MyOrders>(token, "my_orders", { page });
export const myInvoice = (token: string, number: string) => ask<Invoice>(token, "my_invoice", { the_number: number });
export const myOrder = (token: string, number: string) => ask<MyOrder>(token, "my_order", { the_number: number });
const save = async (token: string, name: string, values: object): Promise<Saved> => (await ask<Saved>(token, name, values)) ?? { out: true };
export const saveProfile = (token: string, name: string, phone: string) => save(token, "save_profile", { the_name: name, the_phone: phone });
export const saveAddress = (token: string, id: number | null, address: object) => save(token, "save_address", { the_id: id, o: address });
export const removeAddress = (token: string, id: number) => save(token, "remove_address", { the_id: id });

/** Counts an attempt. False: too many already. */
export async function accountTry(kind: "login" | "visitor" | "email" | "inbox", who: string): Promise<boolean> {
  const { data, error } = await shopClient().rpc("account_try", { the_kind: kind, the_who: who });
  if (error) throw failed(error);
  return data === true;
}
