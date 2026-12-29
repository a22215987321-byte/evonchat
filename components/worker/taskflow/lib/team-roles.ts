import type { ID, User } from "@worker/types";

export interface TeamRoleGroup {
  id: "strategy" | "creative" | "post" | "growth";
  label: string;
  description: string;
  userIds: readonly ID[];
}

export const CORE_DEMO_USERS: User[] = [
  { id: "user_alex", name: "Alex Chen", email: "alex@taskflow.local", initials: "AC", color: "#2563eb", title: "Product Manager" },
  { id: "user_maya", name: "Maya Patel", email: "maya@taskflow.local", initials: "MP", color: "#7c3aed", title: "Software Engineer" },
  { id: "user_jordan", name: "Jordan Lee", email: "jordan@taskflow.local", initials: "JL", color: "#db2777", title: "Product Designer" },
  { id: "user_sam", name: "Sam Rivera", email: "sam@taskflow.local", initials: "SR", color: "#ea580c", title: "Marketing Lead" },
  { id: "user_priya", name: "Priya Nair", email: "priya@taskflow.local", initials: "PN", color: "#0d9488", title: "QA Engineer" },
];

export const YOUTUBE_TEAM_USERS: User[] = [
  { id: "user_olivia", name: "Olivia Park", email: "olivia@taskflow.local", initials: "OP", color: "#4f46e5", title: "Channel Producer / Project Manager" },
  { id: "user_ethan", name: "Ethan Wu", email: "ethan@taskflow.local", initials: "EW", color: "#7c3aed", title: "YouTube SEO / Data Analyst" },
  { id: "user_chloe", name: "Chloe Lin", email: "chloe@taskflow.local", initials: "CL", color: "#db2777", title: "Scriptwriter / Content Planner" },
  { id: "user_daniel", name: "Daniel Kim", email: "daniel@taskflow.local", initials: "DK", color: "#dc2626", title: "Director" },
  { id: "user_leo", name: "Leo Wong", email: "leo@taskflow.local", initials: "LW", color: "#ea580c", title: "Cinematographer / Camera Operator" },
  { id: "user_nina", name: "Nina Chen", email: "nina@taskflow.local", initials: "NC", color: "#d97706", title: "Video Editor" },
  { id: "user_victor", name: "Victor Lam", email: "victor@taskflow.local", initials: "VL", color: "#16a34a", title: "VFX Artist / Colorist" },
  { id: "user_sophie", name: "Sophie Chang", email: "sophie@taskflow.local", initials: "SC", color: "#0d9488", title: "Thumbnail Designer" },
  { id: "user_zoe", name: "Zoe Huang", email: "zoe@taskflow.local", initials: "ZH", color: "#0891b2", title: "Community Manager" },
  { id: "user_ryan", name: "Ryan Cheng", email: "ryan@taskflow.local", initials: "RC", color: "#2563eb", title: "Business Development / Sales" },
];

export const DEMO_USERS: User[] = [...CORE_DEMO_USERS, ...YOUTUBE_TEAM_USERS];
const DEMO_USER_IDS = new Set(DEMO_USERS.map((user) => user.id));

export const YOUTUBE_TEAM_GROUPS: readonly TeamRoleGroup[] = [
  {
    id: "strategy",
    label: "Management & strategy",
    description: "Channel direction, schedules, budgets and performance decisions.",
    userIds: ["user_olivia", "user_ethan"],
  },
  {
    id: "creative",
    label: "Content creation",
    description: "Ideas, scripts, direction and high-quality capture.",
    userIds: ["user_chloe", "user_daniel", "user_leo"],
  },
  {
    id: "post",
    label: "Post-production",
    description: "Editing, motion, colour and click-worthy visual packaging.",
    userIds: ["user_nina", "user_victor", "user_sophie"],
  },
  {
    id: "growth",
    label: "Community & business",
    description: "Audience relationships, brand partnerships and revenue.",
    userIds: ["user_zoe", "user_ryan"],
  },
];

export function isDemoWorkspaceUsers(users: Record<ID, User>): boolean {
  return (
    CORE_DEMO_USERS.every((user) => users[user.id]?.email === user.email) &&
    Object.values(users).every((user) => DEMO_USER_IDS.has(user.id))
  );
}
