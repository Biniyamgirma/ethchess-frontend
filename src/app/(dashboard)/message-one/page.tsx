"use client";

import { AlertCircle, BadgeCheck, LoaderCircle, Search, X } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { getCurrentAdminAccess } from "@/lib/api/admin";
import { sendMessageToUser } from "@/lib/api/messages";
import {
  searchUsers,
  type UserSearchResult,
} from "@/lib/api/user-search";

const highlightMatch = (text: string, query: string) => {
  const terms = query
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const lowerText = text.toLowerCase();
  const ranges: Array<[number, number]> = [];
  for (const term of terms) {
    let start = 0;
    while (start < lowerText.length) {
      const index = lowerText.indexOf(term, start);
      if (index < 0) break;
      ranges.push([index, index + term.length]);
      start = index + term.length;
    }
  }
  if (ranges.length === 0) return text;
  ranges.sort((left, right) => left[0] - right[0]);
  const merged: Array<[number, number]> = [];
  for (const range of ranges) {
    const previous = merged.at(-1);
    if (previous && range[0] <= previous[1]) {
      previous[1] = Math.max(previous[1], range[1]);
    } else {
      merged.push([...range]);
    }
  }
  const fragments: React.ReactNode[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (cursor < start) fragments.push(text.slice(cursor, start));
    fragments.push(
      <mark key={`${start}-${end}`} className="rounded bg-primary/15 text-inherit">
        {text.slice(start, end)}
      </mark>,
    );
    cursor = end;
  }
  if (cursor < text.length) fragments.push(text.slice(cursor));
  return fragments;
};

const countryLabel = (country: string | null) => {
  if (!country) return null;
  const lastPart = country.split("/").filter(Boolean).at(-1);
  return lastPart ?? country;
};

export default function MessageOnePage() {
  const access = useQuery({
    queryKey: ["current-admin-access"],
    queryFn: getCurrentAdminAccess,
  });
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserSearchResult[]>([]);
  const [resultsQuery, setResultsQuery] = useState("");
  const [selected, setSelected] = useState<UserSearchResult | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchingQuery, setSearchingQuery] = useState("");
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchErrorQuery, setSearchErrorQuery] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const normalizedQuery = query.trim();
  const visibleResults =
    !selected && resultsQuery === normalizedQuery ? results : [];
  const visibleSearchError =
    searchErrorQuery === normalizedQuery ? searchError : null;
  const isSearchingQuery = isSearching && searchingQuery === normalizedQuery;
  const isSearchLoading =
    !selected &&
    normalizedQuery.length >= 2 &&
    (resultsQuery !== normalizedQuery || isSearchingQuery);

  useEffect(() => {
    if (selected || normalizedQuery.length < 2) return;

    const controller = new AbortController();
    let isCurrent = true;
    const timeout = window.setTimeout(() => {
      setResults([]);
      setResultsQuery(normalizedQuery);
      setSearchError(null);
      setSearchErrorQuery(normalizedQuery);
      setIsOpen(true);
      setIsSearching(true);
      setSearchingQuery(normalizedQuery);
      setActiveIndex(-1);
      void searchUsers(normalizedQuery, controller.signal)
        .then((users) => {
          if (!isCurrent) return;
          setResults(users);
          setIsOpen(true);
        })
        .catch((error: unknown) => {
          if (!isCurrent || controller.signal.aborted) return;
          setSearchError(
            error instanceof Error ? error.message : "Could not search users.",
          );
          setSearchErrorQuery(normalizedQuery);
        })
        .finally(() => {
          if (isCurrent) setIsSearching(false);
        });
    }, 300);

    return () => {
      isCurrent = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [normalizedQuery, retryKey, selected]);

  const send = useMutation({
    mutationFn: sendMessageToUser,
    onSuccess: () => {
      setText("");
      toast.success("Message sent.");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const selectUser = (user: UserSearchResult) => {
    setSelected(user);
    setQuery("");
    setResults([]);
    setIsOpen(false);
    setActiveIndex(-1);
    setSearchError(null);
  };

  const handleSearchKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (event.key === "ArrowDown" && visibleResults.length > 0) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((current) => (current + 1) % visibleResults.length);
      return;
    }
    if (event.key === "ArrowUp" && visibleResults.length > 0) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((current) =>
        current <= 0 ? visibleResults.length - 1 : current - 1,
      );
      return;
    }
    if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      const user = visibleResults[activeIndex];
      if (user) selectUser(user);
    }
  };

  if (access.isPending) return <Skeleton className="h-80" />;
  if (access.isError) {
    return (
      <p role="alert" className="rounded-xl border border-destructive/40 p-5 text-sm">
        Could not verify permissions: {access.error.message}
      </p>
    );
  }
  if ((access.data?.admin_level ?? 0) <= 10) {
    return (
      <p role="alert" className="rounded-xl border p-5 text-sm">
        Messaging one person is available only to administrators with a role
        level above 10.
      </p>
    );
  }

  const hasValidText = text.trim().length > 0 && text.trim().length <= 4096;
  const resultListId = "message-one-user-options";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-bold">Message one person</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Search for a club member and send a private Telegram message.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Find a recipient</CardTitle>
          <CardDescription>
            Search by name, Chess.com username, member ID, phone, or Telegram ID.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!selected ? (
            <div className="relative space-y-2">
              <Label htmlFor="message-one-user-search">Search people</Label>
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  ref={inputRef}
                  id="message-one-user-search"
                  type="search"
                  role="combobox"
                  value={query}
                  autoComplete="off"
                  aria-autocomplete="list"
                  aria-expanded={isOpen && normalizedQuery.length >= 2 && !selected}
                  aria-controls={resultListId}
                  aria-activedescendant={
                    activeIndex >= 0 ? `message-one-user-${activeIndex}` : undefined
                  }
                  placeholder="Name, username, phone, or ID"
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  onFocus={() => {
                    if (normalizedQuery.length >= 2 && visibleResults.length > 0) {
                      setIsOpen(true);
                    }
                  }}
                  className="h-11 w-full rounded-md border bg-background pl-10 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
              {normalizedQuery.length > 0 && normalizedQuery.length < 2 ? (
                <p className="text-xs text-muted-foreground">
                  Enter at least 2 characters to search.
                </p>
              ) : null}
              {isOpen && normalizedQuery.length >= 2 && !selected ? (
                <ul
                  id={resultListId}
                  role="listbox"
                  className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-lg"
                >
                  {visibleResults.map((user, index) => {
                    const country = countryLabel(user.country);
                    const secondary = [
                      user.username ? `@${user.username.replace(/^@/, "")}` : null,
                      country,
                      user.maskedPhone,
                    ].filter(Boolean).join(" · ");
                    return (
                      <li
                        key={user.id}
                        id={`message-one-user-${index}`}
                        role="option"
                        aria-selected={activeIndex === index}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => selectUser(user)}
                        className={`flex cursor-pointer items-start justify-between gap-3 rounded-sm px-3 py-2 ${
                          activeIndex === index
                            ? "bg-accent text-accent-foreground"
                            : "hover:bg-accent/60"
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">
                            {highlightMatch(user.fullName, normalizedQuery)}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                            {highlightMatch(secondary || user.id, normalizedQuery)}
                          </span>
                        </span>
                        {user.isPremium ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-700 dark:text-amber-300">
                            <BadgeCheck aria-hidden="true" className="size-3.5" />
                            Premium
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                  {isSearchLoading ? (
                    <li role="presentation" className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground">
                      <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                      Searching...
                    </li>
                  ) : null}
                  {!isSearchLoading &&
                  !visibleSearchError &&
                  visibleResults.length === 0 ? (
                    <li role="presentation" className="px-3 py-2 text-sm text-muted-foreground">
                      No people found.
                    </li>
                  ) : null}
                </ul>
              ) : null}
              {visibleSearchError ? (
                <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
                  <AlertCircle aria-hidden="true" className="size-4" />
                  <span>{visibleSearchError}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setRetryKey((current) => current + 1)}
                  >
                    Retry
                  </Button>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex items-start justify-between gap-3 rounded-lg border p-4">
              <div className="min-w-0">
                <p className="font-medium">{selected.fullName}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {[
                    selected.username
                      ? `@${selected.username.replace(/^@/, "")}`
                      : null,
                    countryLabel(selected.country),
                    selected.maskedPhone,
                  ].filter(Boolean).join(" · ") || selected.id}
                </p>
                {selected.isPremium ? (
                  <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-700 dark:text-amber-300">
                    <BadgeCheck aria-hidden="true" className="size-3.5" />
                    Chess.com Premium
                  </span>
                ) : null}
                {!selected.hasTelegram ? (
                  <p role="alert" className="mt-2 text-sm text-destructive">
                    This person has no linked Telegram chat and cannot be messaged.
                  </p>
                ) : null}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Clear selected person"
                onClick={() => {
                  setSelected(null);
                  setText("");
                  setTimeout(() => inputRef.current?.focus(), 0);
                }}
              >
                <X aria-hidden="true" className="size-4" />
              </Button>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="message-one-text">Message</Label>
            <Textarea
              id="message-one-text"
              value={text}
              maxLength={4096}
              rows={6}
              placeholder="Write a private message..."
              aria-describedby="message-one-count"
              onChange={(event) => setText(event.target.value)}
            />
            <p
              id="message-one-count"
              className="text-right text-xs text-muted-foreground"
            >
              {text.length} / 4096
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              disabled={
                !selected ||
                !selected.hasTelegram ||
                !hasValidText ||
                send.isPending
              }
              onClick={() => {
                if (!selected || !hasValidText) return;
                send.mutate({ userId: selected.id, text: text.trim() });
              }}
            >
              {send.isPending ? (
                <>
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                  Sending...
                </>
              ) : (
                "Send message"
              )}
            </Button>
            {send.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {send.error.message}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
