export interface ParticipantRoles {
	isOwner?: boolean;
	role?: string;
	roles?: Record<string, boolean>;
}

/**
 * Whether a guest runs the event. Stalwart 1.4 (JSCalendar draft 25) says so
 * with `isOwner` and a single `role`; servers before it use the `roles` map.
 */
export const isOrganizer = (person: ParticipantRoles): boolean =>
	Boolean(person.isOwner || person.role === 'chair' || person.roles?.owner || person.roles?.chair);
