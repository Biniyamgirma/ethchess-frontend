"use client";

import Image from "next/image";
import { useState } from "react";
import { ExternalLink, ImageOff, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { BrilliantMove } from "@/types/member";

export function BrilliantMoveCard({
  move,
  isPending,
  onVote,
}: {
  move: BrilliantMove;
  isPending: boolean;
  onVote: () => void;
}) {
  const gameUrl = safeHttpUrl(move.move_url);
  const imageUrl = safeHttpUrl(move.image_url);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const isRemoved = move.is_deleted === 1;
  const disabled = move.is_own || isRemoved || isPending;
  const details = [
    { label: "Full name", value: move.user_full_name?.trim() || "N/A" },
    {
      label: "Submitted",
      value: formatSubmittedAt(move.submitted_date ?? move.createdAt),
    },
    { label: "Total votes", value: String(move.total_votes) },
    { label: "Is own", value: move.is_own ? "Yes" : "No" },
    { label: "Platform", value: move.platform || "unknown" },
    { label: "User ID", value: move.user_id || "N/A" },
    {
      label: "Week number",
      value: move.week_number == null ? "N/A" : String(move.week_number),
    },
    { label: "Admin votes", value: String(move.admin_votes) },
  ];

  return (
    <Card className="overflow-hidden shadow-none">
      {imageUrl && !imageFailed ? (
        <a
          href={gameUrl ?? imageUrl}
          target="_blank"
          rel="noreferrer"
          className="group relative block aspect-[16/9] overflow-hidden bg-muted"
          aria-label={`Open ${move.platform || "brilliant move"} image`}
        >
          {!imageLoaded ? (
            <Skeleton className="absolute inset-0 z-10 h-full w-full rounded-none" />
          ) : null}
          <Image
            src={imageUrl}
            alt={`${move.platform || "Brilliant move"} submission`}
            fill
            unoptimized
            loading="lazy"
            referrerPolicy="no-referrer"
            sizes="(max-width: 768px) 100vw, 768px"
            onLoad={() => setImageLoaded(true)}
            onError={() => setImageFailed(true)}
            className={`object-contain transition-opacity ${
              imageLoaded ? "opacity-100" : "opacity-0"
            }`}
          />
          {gameUrl && imageLoaded ? (
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-3 py-1.5 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
              Open game <ExternalLink className="size-3" />
            </span>
          ) : null}
        </a>
      ) : (
        <div className="flex aspect-[16/9] flex-col items-center justify-center gap-2 bg-muted text-sm text-muted-foreground">
          <ImageOff aria-hidden="true" className="size-5" />
          <span>Move image unavailable</span>
        </div>
      )}
      <CardContent className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-lg font-bold">Brilliant Move</h3>
          {move.is_winner ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Trophy aria-hidden="true" className="size-3.5" />
              Weekly winner
            </span>
          ) : move.is_featured ? (
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              Featured
            </span>
          ) : null}
        </div>

        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {details.map(({ label, value }) => (
            <div key={label} className="flex min-w-0 gap-1">
              <dt className="shrink-0 font-semibold">{label}:</dt>
              <dd className="min-w-0 break-words text-muted-foreground">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          {gameUrl ? (
            <a
              href={gameUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-w-0 items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Move: Open move
              <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
            </a>
          ) : (
            <span className="text-sm text-muted-foreground">Move: N/A</span>
          )}
          <Button
            type="button"
            variant={
              move.current_user_voted || move.is_own ? "secondary" : "outline"
            }
            className="min-h-11 shrink-0"
            disabled={disabled}
            aria-label={
              move.is_own
                ? "You cannot vote on your own move"
                : isRemoved
                  ? "Voting is unavailable for a removed move"
                  : move.current_user_voted
                    ? `Remove your vote from ${move.platform || "this move"}`
                    : `Vote for ${move.platform || "this move"}`
            }
            aria-pressed={move.current_user_voted}
            onClick={onVote}
          >
            {move.is_own
              ? "Your move"
              : isRemoved
                ? "Removed"
                : move.current_user_voted
                  ? "Remove vote"
                  : "Vote"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function formatSubmittedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")} (EAT)`;
}

function safeHttpUrl(value: string | null) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}
