export type Actor =
  | { role: "moderator"; id: string; businessId: string; label: string }
  | { role: "worker"; businessId: string; label: "worker" };

export function moderatorActor(id: string, businessId: string): Actor {
  return { role: "moderator", id, businessId, label: `moderator:${id}` };
}

// GAP-02: the worker is an in-app actor assumed by the classification service. It is never built from a request.
export function workerActor(businessId: string): Actor {
  return { role: "worker", businessId, label: "worker" };
}
