"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowUpRight } from "lucide-react";
import { MemberHero } from "@/components/layout/member-shell";
import { BrilliantMoveCard } from "@/components/brilliant-moves/brilliant-move-card";
import {
  MemberEmpty,
  MemberError,
  MemberLoading,
} from "@/components/shared/member-states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getBrilliantMoveSubmissionStatus } from "@/lib/api/brilliant-moves";
import {
  useBrilliantMoves,
  useSubmitBrilliantMove,
  useVoteForBrilliantMove,
} from "@/hooks/use-member-data";

const moveSchema = z.object({
  move_url: z.string().trim().url("Add a valid link to your move."),
});
type MoveValues = z.infer<typeof moveSchema>;

export default function BrilliantMovesPage() {
  const submissionStatus = useQuery({
    queryKey: ["brilliant-move-submission-status"],
    queryFn: getBrilliantMoveSubmissionStatus,
    refetchInterval: 60_000,
  });
  const moves = useBrilliantMoves();
  const activeMoves = moves.data?.filter((move) => move.is_deleted !== 1);
  const submit = useSubmitBrilliantMove();
  const vote = useVoteForBrilliantMove();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<MoveValues>({ resolver: zodResolver(moveSchema) });

  function submitMove(values: MoveValues) {
    submit.mutate(values, { onSuccess: () => reset() });
  }

  return (
    <>
      <MemberHero
        eyebrow="The community board"
        title="Show us that move."
        description="Drop a link to your brilliant move, cheer on another player, and keep the community inspired."
      />
      <Card className="mb-8 shadow-none">
        <CardContent className="p-5 sm:p-7">
          <h2 className="font-heading text-lg font-bold">Share a move</h2>
          {submissionStatus.data?.submissions_open === false ? (
            <p
              role="status"
              className="mt-3 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm"
            >
              {submissionStatus.data.message ??
                "Submissions are closed, save this link and submit again on Monday to Friday."}
            </p>
          ) : null}
          <form
            className="mt-4 flex flex-col gap-3 sm:flex-row"
            onSubmit={handleSubmit(submitMove)}
          >
            <div className="flex-1">
              <Input
                type="url"
                className="h-12"
                placeholder="Paste your Chess.com or Lichess game link"
                aria-label="Link to your chess move"
                aria-invalid={Boolean(errors.move_url)}
                {...register("move_url")}
              />
              {errors.move_url ? (
                <p role="alert" className="mt-2 text-xs text-destructive">
                  {errors.move_url.message}
                </p>
              ) : null}
            </div>
            <Button
              type="submit"
              className="min-h-12"
              disabled={
                submit.isPending ||
                submissionStatus.data?.submissions_open === false
              }
            >
              {submit.isPending ? "Sharing..." : "Share your move"}{" "}
              <ArrowUpRight />
            </Button>
          </form>
        </CardContent>
      </Card>

      <section>
        <div className="mb-4">
          <p className="font-heading text-xs font-bold uppercase tracking-[0.16em] text-[#E2725B]">
            All eyes on the board
          </p>
          <h2 className="mt-1 font-heading text-2xl font-bold">
            Moves from the crew
          </h2>
        </div>
        {moves.isLoading ? (
          <MemberLoading label="Loading the community moves..." />
        ) : null}
        {moves.isError ? <MemberError message={moves.error.message} /> : null}
        {activeMoves?.length === 0 ? (
          <MemberEmpty
            title="Nothing here yet. Go make some moves."
            description="Be the first to share a link with the community."
          />
        ) : null}
        {activeMoves && activeMoves.length > 0 ? (
          <div className="grid gap-3">
            {activeMoves.map((move) => (
              <BrilliantMoveCard
                key={move.id}
                move={move}
                isPending={vote.isPending}
                onVote={() =>
                  vote.mutate({
                    id: move.id,
                    hasVoted: move.current_user_voted,
                  })
                }
              />
            ))}
          </div>
        ) : null}
      </section>
    </>
  );
}
