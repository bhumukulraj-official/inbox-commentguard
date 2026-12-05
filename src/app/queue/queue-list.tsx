"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ModerationCard, type QueueItem } from "./moderation-card";

interface Props {
  items: QueueItem[];
  csrfToken: string;
  emptyMessage: string;
  canDecide: boolean;
}

// Stays mounted when the view empties, so the last decision's announcement is not lost.
export function QueueList({ items, csrfToken, emptyMessage, canDecide }: Props) {
  const router = useRouter();
  const [announcement, setAnnouncement] = useState<string | null>(null);

  function onDone(message: string) {
    setAnnouncement(message);
    router.refresh();
  }

  return (
    <>
      <p role="status" className="status-text">
        {announcement}
      </p>
      {items.length === 0 ? <p className="empty-state">{emptyMessage}</p> : null}
      {canDecide
        ? items.map((item) => (
            <ModerationCard key={item.id} item={item} csrfToken={csrfToken} onDone={onDone} />
          ))
        : null}
    </>
  );
}
