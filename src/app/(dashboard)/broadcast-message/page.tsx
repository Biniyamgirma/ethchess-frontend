"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { getCurrentAdminAccess } from "@/lib/api/admin";
import {
  broadcastClubMessage,
  getActiveClubMessageDistricts,
  getClubMessageBroadcasts,
  previewClubMessageRecipients,
  resumeClubMessageBroadcast,
  type ClubMessageFilters,
} from "@/lib/api/club-messages";

type OptionalBoolean = "any" | "true" | "false";

const booleanFilterValue = (value: OptionalBoolean) =>
  value === "any" ? undefined : value === "true";

const optionalRating = (value: string) =>
  value.trim() === "" ? undefined : Number(value);

const getBroadcastNotification = (appliedFilters: Record<string, unknown>) => {
  const value = appliedFilters.lastNotification;
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const notification = value as Record<string, unknown>;
  if (typeof notification.message !== "string") return null;
  return {
    message: notification.message,
    timestamp:
      typeof notification.timestamp === "string" &&
      !Number.isNaN(Date.parse(notification.timestamp))
        ? notification.timestamp
        : null,
  };
};

export default function BroadcastMessagePage() {
  const [content, setContent] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [district, setDistrict] = useState<number[]>([]);
  const [gender, setGender] = useState<("male" | "female")[]>([]);
  const [joinedFrom, setJoinedFrom] = useState("");
  const [joinedTo, setJoinedTo] = useState("");
  const [ratingType, setRatingType] = useState<ClubMessageFilters["ratingType"]>();
  const [minRating, setMinRating] = useState("");
  const [maxRating, setMaxRating] = useState("");
  const [servicePremium, setServicePremium] = useState<OptionalBoolean>("any");
  const [chessComPremium, setChessComPremium] = useState<OptionalBoolean>("any");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [previewed, setPreviewed] = useState<{
    fingerprint: string;
    count: number;
  } | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const adminAccess = useQuery({
    queryKey: ["current-admin-access"],
    queryFn: getCurrentAdminAccess,
  });
  const canBroadcast = (adminAccess.data?.admin_level ?? 0) > 10;
  const districts = useQuery({
    queryKey: ["active-club-message-districts"],
    queryFn: getActiveClubMessageDistricts,
    enabled: canBroadcast,
  });
  const broadcasts = useQuery({
    queryKey: ["club-message-broadcasts"],
    queryFn: getClubMessageBroadcasts,
    enabled: canBroadcast,
    refetchInterval: (query) =>
      query.state.data?.some((message) => message.status === "sending")
        ? 3000
        : false,
  });

  const filters = useMemo<ClubMessageFilters>(() => {
    const min = optionalRating(minRating);
    const max = optionalRating(maxRating);
    return {
      ...(district.length ? { district } : {}),
      ...(gender.length ? { gender } : {}),
      ...(joinedFrom ? { joinedFrom } : {}),
      ...(joinedTo ? { joinedTo } : {}),
      ...(ratingType ? { ratingType } : {}),
      ...(min !== undefined ? { minRating: min } : {}),
      ...(max !== undefined ? { maxRating: max } : {}),
      ...(servicePremium !== "any"
        ? { servicePremium: booleanFilterValue(servicePremium) }
        : {}),
      ...(chessComPremium !== "any"
        ? { chessComPremium: booleanFilterValue(chessComPremium) }
        : {}),
    };
  }, [
    district,
    gender,
    joinedFrom,
    joinedTo,
    ratingType,
    minRating,
    maxRating,
    servicePremium,
    chessComPremium,
  ]);
  const filterFingerprint = JSON.stringify(filters);
  const hasFreshPreview = previewed?.fingerprint === filterFingerprint;
  const characterLimit = image ? 1024 : 4096;
  const parsedMinRating = optionalRating(minRating);
  const parsedMaxRating = optionalRating(maxRating);
  const hasRatingBound =
    parsedMinRating !== undefined || parsedMaxRating !== undefined;
  const hasInvalidRating =
    (hasRatingBound && !ratingType) ||
    (!!ratingType && !hasRatingBound) ||
    (parsedMinRating !== undefined &&
      (!Number.isInteger(parsedMinRating) || parsedMinRating < 0)) ||
    (parsedMaxRating !== undefined &&
      (!Number.isInteger(parsedMaxRating) || parsedMaxRating < 0)) ||
    (parsedMinRating !== undefined &&
      parsedMaxRating !== undefined &&
      parsedMinRating > parsedMaxRating);
  const imageTooLarge = image !== null && image.size > 10 * 1024 * 1024;
  const canSubmit =
    (!!content.trim() || !!image) &&
    content.trim().length <= characterLimit &&
    !imageTooLarge &&
    !hasInvalidRating &&
    hasFreshPreview &&
    (previewed?.count ?? 0) > 0;

  useEffect(() => {
    if (!image) {
      setImagePreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(image);
    setImagePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const preview = useMutation({
    mutationFn: (input: { filters: ClubMessageFilters; fingerprint: string }) =>
      previewClubMessageRecipients(input.filters),
    onSuccess: (count, input) =>
      setPreviewed({ fingerprint: input.fingerprint, count }),
  });
  const send = useMutation({
    mutationFn: broadcastClubMessage,
    onSuccess: async (result) => {
      setContent("");
      setImage(null);
      if (imageInput.current) imageInput.current.value = "";
      setPreviewed(null);
      setConfirmOpen(false);
      toast.success(`Message ${result.id} queued for ${result.recipient_count} members.`);
      await queryClient.invalidateQueries({ queryKey: ["club-message-broadcasts"] });
      await queryClient.invalidateQueries({
        queryKey: ["club-message-recipient-count"],
      });
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const resume = useMutation({
    mutationFn: resumeClubMessageBroadcast,
    onSuccess: async (result) => {
      toast.success(`Broadcast ${result.id} queued to resume.`);
      await queryClient.invalidateQueries({
        queryKey: ["club-message-broadcasts"],
      });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (adminAccess.isPending) return <Skeleton className="h-80" />;
  if (adminAccess.isError) {
    return (
      <p role="alert" className="rounded-xl border border-destructive/40 p-5 text-sm">
        Could not verify broadcast permissions: {adminAccess.error.message}
      </p>
    );
  }
  if (!canBroadcast) {
    return (
      <p role="alert" className="rounded-xl border p-5 text-sm">
        Broadcast messaging is available only to administrators with a role
        level above 10.
      </p>
    );
  }

  const toggleDistrict = (id: number) => {
    setDistrict((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  };
  const toggleGender = (value: "male" | "female") => {
    setGender((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-bold">Broadcast Message</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Send a saved message to members who have linked Telegram.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Compose a club message</CardTitle>
          <CardDescription>
            Add text, an image, or both. Text is limited to 4096 characters,
            or 1024 characters when an image is attached.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="club-broadcast-content">Message</Label>
            <Textarea
              id="club-broadcast-content"
              value={content}
              maxLength={characterLimit}
              rows={7}
              placeholder="Write an announcement for club members..."
              aria-describedby="club-broadcast-count"
              onChange={(event) => setContent(event.target.value)}
            />
            <p id="club-broadcast-count" className="text-xs text-muted-foreground">
              {content.length} / {characterLimit} characters
            </p>
            {content.trim().length > characterLimit ? (
              <p role="alert" className="text-sm text-destructive">
                Message text must be {characterLimit} characters or fewer
                {image ? " when an image is attached" : ""}.
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="club-broadcast-image">Image (optional)</Label>
            <input
              ref={imageInput}
              id="club-broadcast-image"
              type="file"
              accept="image/jpeg,image/png"
              onChange={(event) => setImage(event.target.files?.[0] ?? null)}
            />
            {image ? (
              <div className="flex flex-wrap items-start gap-3">
                {imagePreviewUrl ? (
                  <img
                    src={imagePreviewUrl}
                    alt="Selected broadcast"
                    className="max-h-48 max-w-full rounded-md border object-contain"
                  />
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setImage(null);
                    if (imageInput.current) imageInput.current.value = "";
                  }}
                >
                  Remove image
                </Button>
              </div>
            ) : null}
            {imageTooLarge ? (
              <p role="alert" className="text-sm text-destructive">
                Image must be 10 MB or smaller.
              </p>
            ) : null}
          </div>

          <fieldset className="space-y-3 rounded-lg border p-4">
            <legend className="px-1 font-medium">Recipient filters</legend>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <p className="text-sm font-medium">District</p>
                {districts.isError ? (
                  <p role="alert" className="text-sm text-destructive">
                    Could not load districts: {districts.error.message}
                  </p>
                ) : districts.isPending ? (
                  <p className="text-sm text-muted-foreground">Loading districts...</p>
                ) : (
                  <div className="flex max-h-36 flex-col gap-2 overflow-auto">
                    {districts.data?.map((item) => (
                      <label key={item.id} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={district.includes(item.id)}
                          onChange={() => toggleDistrict(item.id)}
                        />
                        {item.name ?? `District ${item.id}`}
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Gender</legend>
                {(["female", "male"] as const).map((value) => (
                  <label key={value} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={gender.includes(value)}
                      onChange={() => toggleGender(value)}
                    />
                    {value === "female" ? "Female" : "Male"}
                  </label>
                ))}
              </fieldset>

              <div className="space-y-2">
                <p className="text-sm font-medium">Joined our service</p>
                <div className="flex flex-wrap gap-3">
                  <label className="grid gap-1 text-xs text-muted-foreground">
                    From
                    <input
                      type="date"
                      value={joinedFrom}
                      onChange={(event) => setJoinedFrom(event.target.value)}
                      className="rounded-md border bg-background px-2 py-1 text-sm text-foreground"
                    />
                  </label>
                  <label className="grid gap-1 text-xs text-muted-foreground">
                    To
                    <input
                      type="date"
                      value={joinedTo}
                      onChange={(event) => setJoinedTo(event.target.value)}
                      className="rounded-md border bg-background px-2 py-1 text-sm text-foreground"
                    />
                  </label>
                </div>
                <p className="text-xs text-muted-foreground">
                  Dates include the full day in Africa/Nairobi time.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="club-rating-type">Chess.com rating</Label>
                <select
                  id="club-rating-type"
                  value={ratingType ?? ""}
                  onChange={(event) =>
                    setRatingType(
                      (event.target.value || undefined) as ClubMessageFilters["ratingType"],
                    )
                  }
                  className="block rounded-md border bg-background px-2 py-1 text-sm"
                >
                  <option value="">Choose rating type</option>
                  <option value="rapid">Rapid</option>
                  <option value="blitz">Blitz</option>
                  <option value="bullet">Bullet</option>
                  <option value="daily">Daily</option>
                </select>
                <div className="flex gap-3">
                  <label className="grid gap-1 text-xs text-muted-foreground">
                    Minimum
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={minRating}
                      onChange={(event) => setMinRating(event.target.value)}
                      className="w-28 rounded-md border bg-background px-2 py-1 text-sm text-foreground"
                    />
                  </label>
                  <label className="grid gap-1 text-xs text-muted-foreground">
                    Maximum
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={maxRating}
                      onChange={(event) => setMaxRating(event.target.value)}
                      className="w-28 rounded-md border bg-background px-2 py-1 text-sm text-foreground"
                    />
                  </label>
                </div>
                {hasInvalidRating ? (
                  <p role="alert" className="text-xs text-destructive">
                    Choose a rating type when setting a rating range.
                  </p>
                ) : null}
              </div>

              <label className="grid max-w-sm gap-2 text-sm">
                Our service premium
                <select
                  value={servicePremium}
                  onChange={(event) =>
                    setServicePremium(event.target.value as OptionalBoolean)
                  }
                  className="rounded-md border bg-background px-2 py-1"
                >
                  <option value="any">Any</option>
                  <option value="true">Premium</option>
                  <option value="false">Not premium</option>
                </select>
              </label>

              <label className="grid max-w-sm gap-2 text-sm">
                Chess.com premium
                <select
                  value={chessComPremium}
                  onChange={(event) =>
                    setChessComPremium(event.target.value as OptionalBoolean)
                  }
                  className="rounded-md border bg-background px-2 py-1"
                >
                  <option value="any">Any</option>
                  <option value="true">Premium</option>
                  <option value="false">Not premium</option>
                </select>
              </label>
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={preview.isPending || districts.isError || hasInvalidRating}
              onClick={() =>
                preview.mutate({ filters, fingerprint: filterFingerprint })
              }
            >
              {preview.isPending ? "Counting..." : "Preview matching recipients"}
            </Button>
            {hasFreshPreview ? (
              <p role="status" className="text-sm text-muted-foreground">
                {previewed?.count === 0
                  ? "No Telegram users match these filters."
                  : `${previewed?.count ?? 0} Telegram users match.`}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                {previewed
                  ? "Filters changed; preview the count again before sending."
                  : "Preview the count before sending."}
              </p>
            )}
            {preview.isError ? (
              <p role="alert" className="text-sm text-destructive">
                Could not preview recipients: {preview.error.message}
              </p>
            ) : null}
            <Button
              type="button"
              disabled={!canSubmit || send.isPending}
              onClick={() => setConfirmOpen(true)}
            >
              Send broadcast
            </Button>
          </div>
          {send.isError ? (
            <p role="alert" className="text-sm text-destructive">
              Could not start broadcast: {send.error.message}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <section className="space-y-3" aria-labelledby="broadcast-history-title">
        <div>
          <h2
            id="broadcast-history-title"
            className="font-heading text-xl font-bold"
          >
            Broadcast history
          </h2>
          <p className="text-sm text-muted-foreground">
            Delivery totals update when each broadcast finishes.
          </p>
        </div>
        {broadcasts.isPending ? (
          <div className="space-y-3" aria-label="Loading broadcast history">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        ) : null}
        {broadcasts.isError ? (
          <p role="alert" className="rounded-xl border border-destructive/40 p-5 text-sm">
            Could not load broadcast history: {broadcasts.error.message}
          </p>
        ) : null}
        {broadcasts.data?.length === 0 ? (
          <p className="rounded-xl border p-5 text-sm text-muted-foreground">
            No broadcasts have been sent yet.
          </p>
        ) : null}
        {broadcasts.data?.map((message) => (
          <Card key={message.id}>
            <CardContent className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  {format(new Date(message.createdAt), "PPpp")}
                </p>
                <span className="rounded-full border px-2.5 py-1 text-xs font-medium capitalize">
                  {message.status}
                </span>
              </div>
              {message.image_url ? (
                <img
                  src={message.image_url}
                  alt="Broadcast attachment"
                  className="max-h-48 max-w-full rounded-md border object-contain"
                />
              ) : null}
              <p className="whitespace-pre-wrap break-words">
                {message.content || "Image-only broadcast"}
              </p>
              {(() => {
                const notification = getBroadcastNotification(
                  message.applied_filters,
                );
                return notification ? (
                  <div
                    role="status"
                    className={`rounded-md border p-3 text-sm ${
                      message.status === "failed"
                        ? "border-destructive/40 text-destructive"
                        : "text-muted-foreground"
                    }`}
                  >
                    <p>{notification.message}</p>
                    {notification.timestamp ? (
                      <p className="mt-1 text-xs opacity-80">
                        {format(new Date(notification.timestamp), "PPpp")}
                      </p>
                    ) : null}
                  </div>
                ) : null;
              })()}
              <details>
                <summary className="cursor-pointer text-xs text-muted-foreground">
                  Applied filters
                </summary>
                <pre className="mt-2 overflow-auto whitespace-pre-wrap text-xs">
                  {JSON.stringify(message.applied_filters, null, 2)}
                </pre>
              </details>
              <p className="text-xs text-muted-foreground">
                {message.success_count} sent · {message.failure_count} failed ·{" "}
                {message.total_recipients} recipients
              </p>
              {message.status === "failed" ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={resume.isPending}
                  onClick={() => resume.mutate(message.id)}
                >
                  {resume.isPending && resume.variables === message.id
                    ? "Resuming..."
                    : "Send remaining users"}
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </section>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm this broadcast</AlertDialogTitle>
            <AlertDialogDescription>
              This will send the content below to {previewed?.count ?? 0} Telegram
              accounts. The broadcast will be saved in history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            {imagePreviewUrl ? (
              <img
                src={imagePreviewUrl}
                alt="Broadcast image confirmation"
                className="max-h-56 max-w-full rounded-md border object-contain"
              />
            ) : null}
            <p className="whitespace-pre-wrap break-words text-sm">
              {content.trim() || (image ? "Image-only broadcast" : "")}
            </p>
            <p className="text-xs text-muted-foreground">
              {JSON.stringify(filters)}
            </p>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={send.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={!canSubmit || send.isPending}
              onClick={(event) => {
                event.preventDefault();
                send.mutate({ content: content.trim(), filters, image });
              }}
            >
              {send.isPending ? "Queuing..." : "Confirm send"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
