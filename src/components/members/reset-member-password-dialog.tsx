"use client";

import { Eye, EyeOff } from "lucide-react";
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
import { resetMemberPassword } from "@/lib/api/members";
import type { Member } from "@/types/api";

type ResetMemberPasswordDialogProps = {
  member: Member | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ResetMemberPasswordDialog({
  member,
  open,
  onOpenChange,
}: ResetMemberPasswordDialogProps) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const clearForm = () => {
    setNewPassword("");
    setConfirmation("");
    setShowPasswords(false);
    setErrorMessage(null);
  };

  const changeOpen = (nextOpen: boolean) => {
    if (!nextOpen) {
      if (isSubmitting) return;
      clearForm();
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    if (!member) return;
    if (newPassword.length < 8 || newPassword.length > 128) {
      setErrorMessage("Password must be 8 to 128 characters.");
      return;
    }
    if (confirmation !== newPassword) {
      setErrorMessage("The passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      await resetMemberPassword(member.id, newPassword);
      toast.success(
        "Member password reset. They must change it after their next Telegram login.",
      );
      clearForm();
      onOpenChange(false);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not reset the password.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const fullName = `${member?.f_name ?? ""} ${member?.l_name ?? ""}`.trim();

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reset member password</DialogTitle>
          <DialogDescription>
            Set a temporary password for {fullName || "this member"}. They will
            be asked to change it after their next Telegram login.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="member-new-password">New password</Label>
            <div className="flex gap-2">
              <Input
                id="member-new-password"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={newPassword}
                onChange={(event) => {
                  setNewPassword(event.target.value);
                  setErrorMessage(null);
                }}
                disabled={isSubmitting}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={showPasswords ? "Hide passwords" : "Show passwords"}
                onClick={() => setShowPasswords((shown) => !shown)}
                disabled={isSubmitting}
              >
                {showPasswords ? <EyeOff /> : <Eye />}
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="member-password-confirmation">
              Confirm password
            </Label>
            <Input
              id="member-password-confirmation"
              type={showPasswords ? "text" : "password"}
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              value={confirmation}
              onChange={(event) => {
                setConfirmation(event.target.value);
                setErrorMessage(null);
              }}
              disabled={isSubmitting}
            />
          </div>
          {confirmation && confirmation !== newPassword ? (
            <p className="text-sm text-destructive">
              The passwords do not match.
            </p>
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
              type="submit"
              disabled={
                isSubmitting ||
                newPassword.length < 8 ||
                newPassword.length > 128 ||
                confirmation !== newPassword
              }
            >
              {isSubmitting ? "Resetting..." : "Confirm reset"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
