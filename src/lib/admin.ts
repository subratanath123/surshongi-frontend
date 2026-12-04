export const ADMIN_EMAIL = "shuvra.dev9@gmail.com";

export function isAdminEmail(email: string | null | undefined) {
  return (email ?? "").trim().toLowerCase() === ADMIN_EMAIL;
}

/** The main admin, plus anyone the main admin has made an admin. */
export function isAdminUser(user: { email?: string | null; isAdmin?: boolean } | null | undefined) {
  return Boolean(user && (isAdminEmail(user.email) || user.isAdmin));
}
