"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Link2Off } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { unlinkMemberTelegram } from "@/lib/api/members";
import type { Member } from "@/types/api";

type UnlinkMemberTelegramDialogProps = {
  members: Member[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function UnlinkMemberTelegramDialog({
  members,
  open,
  onOpenChange,
}: UnlinkMemberTelegramDialogProps) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [matchedMember, setMatchedMember] = useState<Member | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const clearForm = () => {
    setSearch("");
    setMatchedMember(null);
    setHasSearched(false);
    setErrorMessage(null);
  };

  const changeOpen = (nextOpen: boolean) => {
    if (!nextOpen) {
      if (isSubmitting) return;
      clearForm();
    }
    onOpenChange(nextOpen);
  };

  const searchMember = () => {
    const term = search.trim();
    setErrorMessage(null);
    setHasSearched(true);
    setMatchedMember(
      members.find(
        (member) =>
          !member.is_deleted &&
          (member.id.toLowerCase() === term.toLowerCase() ||
            member.phone === term),
      ) ?? null,
    );
  };

  const handleUnlink = async () => {
    if (!matchedMember) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await unlinkMemberTelegram({ memberId: matchedMember.id });
      await queryClient.invalidateQueries({ queryKey: ["members"] });
      await queryClient.invalidateQueries({
        queryKey: ["admin-member-details", matchedMember.id],
      });
      toast.success("Telegram account unlinked.");
      clearForm();
      onOpenChange(false);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not unlink Telegram.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const fullName =
    `${matchedMember?.f_name ?? ""} ${matchedMember?.l_name ?? ""}`.trim();

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Unlink Telegram account</DialogTitle>
          <DialogDescription>
            Search by the member’s exact ID or registered phone number. Confirm
            the account details before unlinking.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="telegram-member-search">Member ID or phone</Label>
            <div className="flex gap-2">
              <Input
                id="telegram-member-search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setMatchedMember(null);
                  setHasSearched(false);
                  setErrorMessage(null);
                }}
                placeholder="e.g. U123 or 0912345678"
                autoComplete="off"
                disabled={isSubmitting}
              />
              <Button
                type="button"
                variant="outline"
                onClick={searchMember}
                disabled={isSubmitting || !search.trim()}
              >
                Search
              </Button>
            </div>
          </div>
          {hasSearched && !matchedMember ? (
            <p role="status" className="text-sm text-muted-foreground">
              No member matched that ID or phone number.
            </p>
          ) : null}
          {matchedMember ? (
            <section className="space-y-2 rounded-xl border p-4">
              <h3 className="font-medium">{fullName || "EthChess member"}</h3>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Member ID</dt>
                  <dd className="break-all">{matchedMember.id}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Phone</dt>
                  <dd>{matchedMember.phone ?? "—"}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">
                    Current Telegram username
                  </dt>
                  <dd>
                    {matchedMember.telegram_username
                      ? matchedMember.telegram_username.startsWith("@")
                        ? matchedMember.telegram_username
                        : `@${matchedMember.telegram_username}`
                      : "No username set"}
                  </dd>
                </div>
              </dl>
              <p className="text-sm text-muted-foreground">
                Confirm to remove this member’s Telegram account link.
              </p>
            </section>
          ) : null}
          {errorMessage ? (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => changeOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleUnlink}
              disabled={!matchedMember || isSubmitting}
            >
              <Link2Off />
              {isSubmitting ? "Unlinking..." : "Confirm unlink"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
