/**
 * Where a notification should take the reader.
 *
 * Notifications are stored with the link they were given at the time, and some
 * older ones point at a list page or a page that does not exist. When the stored
 * record also says who or what it is about, send the reader straight there.
 */
export function notificationHref(n: {
  link?: string | null;
  type?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  actorId?: string | null;
}): string | undefined {
  const link = n.link || undefined;
  if (!link) return undefined;
  const id = (value?: string | null) => (value && /^[a-f0-9]{24}$/i.test(value) ? value : null);
  const type = (n.type ?? "").toUpperCase();
  const entity = (n.entityType ?? "").toUpperCase();

  if (link === "/admin/ai-interviews" && entity === "AI_INTERVIEW" && id(n.entityId)) {
    return `${link}/${n.entityId}`;
  }
  if (link === "/admin/instructors") return "/admin/tutors";
  if (link === "/admin/students") {
    if (type === "USER_SIGNUP" && id(n.entityId)) return `${link}/${n.entityId}`;
    // For an enrolment the actor is the student who enrolled.
    if (type === "COURSE_ENROLLMENT" && id(n.actorId)) return `${link}/${n.actorId}`;
  }
  return link;
}
