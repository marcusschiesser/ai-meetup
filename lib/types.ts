export type Topic = {
  id: string;
  firstName: string;
  description: string;
  createdAt: string;
  voteCount: number;
  voted: boolean;
};
export type Board = {
  topics: Topic[];
  organizer: boolean;
};
export type ActionResult =
  { ok: true } | { ok: false; error: string; fields?: Record<string, string> };
