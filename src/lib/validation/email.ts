const LOCAL_PART = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const DOMAIN = /^([A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/;

/**
 * Why an email address is badly formed, or null when it is fine. An empty value
 * is left to the field's own "required" rule.
 */
export function emailProblem(value: string): string | null {
  const email = value.trim();
  if (!email) return null;
  const parts = email.split("@");
  if (parts.length === 2 && LOCAL_PART.test(parts[0]) && DOMAIN.test(parts[1])) return null;
  return "Enter a valid email address, like name@example.com.";
}
