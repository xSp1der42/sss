import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";

/** Returns the signed-in user, or null for guests. */
export async function currentUser() {
  const session = await getServerSession(authOptions);
  return session?.user?.id ? session.user : null;
}
