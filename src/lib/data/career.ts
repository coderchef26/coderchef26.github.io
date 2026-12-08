/**
 * Career stream — terminal-log shaped (plan §4: Experience workspace).
 * TODO(prismic): replace with the `experience` custom type once modelled.
 */
export type CareerEntry = {
	year: string;
	org: string;
	role: string;
	state: "ESTABLISHED" | "ACTIVE" | "SYN_SENT";
};

export const CAREER_LOG: CareerEntry[] = [
	{ year: "2023", org: "CRV", role: "senior-engineer", state: "ACTIVE" },
	{
		year: "2023",
		org: "Bupa",
		role: "analyst-programmer",
		state: "ESTABLISHED",
	},
	{
		year: "2021",
		org: "GuestTraction",
		role: "full-stack",
		state: "ESTABLISHED",
	},
	{ year: "2017", org: "FDB", role: "developer", state: "ESTABLISHED" },
	{ year: "2014", org: "USP", role: "developer", state: "ESTABLISHED" },
	{ year: "2013", org: "DHL", role: "analyst", state: "ESTABLISHED" },
];

export const SYSTEM_STATUS = [
	{ label: "Role", values: ["Senior", "Engineer"] },
	{ label: "Stack", values: ["TS/React", "C#/.NET"] },
	{ label: "Data", values: ["SQL", "Python"] },
	{ label: "Availability", values: ["---", "YES"] },
];
